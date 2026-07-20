'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import AppLayout from '@/components/ui/AppLayout';
import { supabase } from '@/lib/supabase';
import { toast } from 'sonner';

type MaterialType = 'text' | 'video' | 'pdf' | 'link';

interface Material {
  id: string;
  subject: string;
  title: string;
  type: MaterialType;
  content: string;
  xp_value: number;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

const materialIcon: Record<MaterialType, string> = {
  text: '📄',
  video: '🎥',
  pdf: '📋',
  link: '🔗',
};

const subjects = [
  {
    id: 'subj-kodimi',
    name: 'Kodimi dhe Kompresimi i të Dhënave',
    dbSubject: 'Kodimi dhe Kompresimi i të Dhënave',
    icon: '💾',
    color: 'var(--primary)',
    description: 'Mëso algoritmet e kompresimit si Huffman, Run-Length Encoding dhe bazat e teorisë së informacionit.',
  },
  {
    id: 'subj-networking',
    name: 'Pajisjet dhe Infrastruktura (Networking)',
    dbSubject: 'Pajisjet dhe Infrastruktura',
    icon: '🌐',
    color: '#a855f7',
    description: 'Bazat e rrjeteve kompjuterike, protokollet TCP/IP dhe konfigurimi me Cisco Packet Tracer.',
  },
  {
    id: 'subj-programim',
    name: 'Implementimi i Programeve Procedurale',
    dbSubject: 'Programimi Procedural',
    icon: '⌨️',
    color: '#22c55e',
    description: 'Programimi procedural me Python — variabla, kushte, cikle dhe funksione.',
  },
  {
    id: 'subj-pune',
    name: 'Puna e Pavarur dhe Ekipore',
    dbSubject: 'Puna e Pavarur dhe Ekipore',
    icon: '👥',
    color: '#f59e0b',
    description: 'Metodologjitë e punës ekipore, menaxhimi i projekteve dhe komunikimi profesional.',
  },
  {
    id: 'subj-db',
    name: 'Databazat dhe Web Development',
    dbSubject: 'Databazat dhe Web Development',
    icon: '🗄️',
    color: '#ef4444',
    description: 'SQL, relacionet e databazave, HTML/CSS dhe bazat e web development.',
  },
  {
    id: 'subj-os',
    name: 'Sistemet Operative',
    dbSubject: 'Sistemet Operative',
    icon: '🖥️',
    color: '#06b6d4',
    description: 'Instalimi dhe konfigurimi i Windows 10/11, menaxhimi i diskut dhe CMD.',
  },
];

const getLevel = (xp: number) => {
  if (xp >= 3000) return 'Advanced';
  if (xp >= 1500) return 'Intermediate';
  return 'Beginner';
};

function toEmbeddableVideoUrl(url: string): string {
  try {
    const u = new URL(url);
    if (u.hostname.includes('youtu.be')) {
      const id = u.pathname.replace('/', '');
      return `https://www.youtube.com/embed/${id}`;
    }
    if (u.hostname.includes('youtube.com')) {
      const id = u.searchParams.get('v');
      if (id) return `https://www.youtube.com/embed/${id}`;
      if (u.pathname.startsWith('/embed/')) return url;
    }
    return url;
  } catch {
    return url;
  }
}

function isDirectVideoFile(url: string): boolean {
  return /\.(mp4|webm|ogg)(\?.*)?$/i.test(url);
}

function extractYouTubeVideoId(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname.includes('youtu.be')) return u.pathname.replace('/', '') || null;
    if (u.hostname.includes('youtube.com')) {
      const id = u.searchParams.get('v');
      if (id) return id;
      const embedMatch = u.pathname.match(/\/embed\/([^/?]+)/);
      if (embedMatch) return embedMatch[1];
    }
    return null;
  } catch {
    return null;
  }
}

const VIDEO_COMPLETE_RATIO = 0.9;
const MIN_VIEW_SECONDS = 20;

function YouTubeTracker({ videoId, onComplete }: { videoId: string; onComplete: () => void }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<any>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const doneRef = useRef(false);

  useEffect(() => {
    let cancelled = false;

    const createPlayer = () => {
      if (cancelled || !containerRef.current) return;
      playerRef.current = new (window as any).YT.Player(containerRef.current, {
        videoId,
        events: {
          onReady: () => {
            intervalRef.current = setInterval(() => {
              const p = playerRef.current;
              if (!p || doneRef.current) return;
              const duration = p.getDuration?.();
              const current = p.getCurrentTime?.();
              if (duration && current && current / duration >= VIDEO_COMPLETE_RATIO) {
                doneRef.current = true;
                onComplete();
                if (intervalRef.current) clearInterval(intervalRef.current);
              }
            }, 1000);
          },
        },
      });
    };

    if ((window as any).YT && (window as any).YT.Player) {
      createPlayer();
    } else {
      const existingScript = document.getElementById('youtube-iframe-api');
      if (!existingScript) {
        const tag = document.createElement('script');
        tag.id = 'youtube-iframe-api';
        tag.src = 'https://www.youtube.com/iframe_api';
        document.body.appendChild(tag);
      }
      const prevCallback = (window as any).onYouTubeIframeAPIReady;
      (window as any).onYouTubeIframeAPIReady = () => {
        prevCallback?.();
        createPlayer();
      };
    }

    return () => {
      cancelled = true;
      if (intervalRef.current) clearInterval(intervalRef.current);
      playerRef.current?.destroy?.();
    };
  }, [videoId]);

  return <div className="w-full aspect-video"><div ref={containerRef} className="w-full h-full" /></div>;
}

function PdfViewer({ url, done, onComplete }: { url: string; done: boolean; onComplete: () => void }) {
  const [elapsedSec, setElapsedSec] = useState(0);

  // Interval-i vetëm numëron sekondat — s'bën asnjë side-effect tjetër
  useEffect(() => {
    if (done) return;
    const interval = setInterval(() => {
      setElapsedSec((prev) => (prev < MIN_VIEW_SECONDS ? prev + 1 : prev));
    }, 1000);
    return () => clearInterval(interval);
  }, [done]);

  // Kur elapsedSec arrin pragun, thirret onComplete() jashtë ciklit të setState
  useEffect(() => {
    if (!done && elapsedSec >= MIN_VIEW_SECONDS) {
      onComplete();
    }
  }, [elapsedSec, done, onComplete]);

  const pct = Math.min(100, Math.round((elapsedSec / MIN_VIEW_SECONDS) * 100));

  return (
    <div className="mt-1 rounded-xl overflow-hidden border border-border">
      <iframe
        src={url}
        className="w-full"
        style={{ height: '70vh', background: '#fff' }}
      />
      <div className="p-2" style={{ background: 'var(--secondary)' }}>
        {!done && (
          <div className="w-full h-1.5 rounded-full overflow-hidden mb-2" style={{ background: 'var(--border)' }}>
            <div
              className="h-full transition-all duration-500"
              style={{ width: `${pct}%`, background: 'var(--accent)' }}
            />
          </div>
        )}
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">
            {done ? '✓ E fituar' : `Mbaje hapur edhe ${MIN_VIEW_SECONDS - elapsedSec}s për XP...`}
          </span>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-medium"
            style={{ color: 'var(--accent)' }}
          >
            Hape në tab të re ↗
          </a>
        </div>
      </div>
    </div>
  );
}

export default function SubjectsPage() {
  const [expanded, setExpanded] = useState<string | null>(null);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [loading, setLoading] = useState(true);
  const [openMaterialId, setOpenMaterialId] = useState<string | null>(null);

  const [studentInfo, setStudentInfo] = useState({
    id: null as string | null,
    fullName: 'Duke u ngarkuar...',
    level: 'Beginner',
    xp: 0,
  });

  const [completedIds, setCompletedIds] = useState<Set<string>>(new Set());

  const pendingLinkRef = useRef<{ mat: Material; hiddenSince: number | null; accumulatedMs: number } | null>(null);

  useEffect(() => {
    const init = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: studentData } = await supabase
        .from('students')
        .select('id, full_name, xp')
        .eq('auth_id', user.id)
        .single();

      if (studentData) {
        setStudentInfo({
          id: studentData.id,
          fullName: studentData.full_name,
          level: getLevel(studentData.xp ?? 0),
          xp: studentData.xp ?? 0,
        });

        const { data: progress } = await supabase
          .from('student_material_progress')
          .select('material_id')
          .eq('student_id', studentData.id);

        if (progress) {
          setCompletedIds(new Set(progress.map((p) => p.material_id)));
        }
      }
    };

    init();
  }, []);

  useEffect(() => {
    const fetchMaterials = async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from('materials')
        .select('*')
        .eq('is_published', true)
        .order('created_at', { ascending: false });

      if (!error && data) setMaterials(data);
      setLoading(false);
    };
    fetchMaterials();
  }, []);

  // Shënon materialin si "të përfunduar" dhe i shton XP studentit — vetëm herën e parë
  const completeMaterial = useCallback(async (mat: Material) => {
    if (!studentInfo.id) return;
    if (completedIds.has(mat.id)) return;

    setCompletedIds((prev) => new Set(prev).add(mat.id));

    const { error: insertError } = await supabase
      .from('student_material_progress')
      .insert({
        student_id: studentInfo.id,
        material_id: mat.id,
        xp_awarded: mat.xp_value ?? 0,
      });

    if (insertError) return;

    const newXp = (studentInfo.xp ?? 0) + (mat.xp_value ?? 0);
    const { error: updateError } = await supabase
      .from('students')
      .update({ xp: newXp })
      .eq('id', studentInfo.id);

    if (!updateError) {
      setStudentInfo((prev) => ({ ...prev, xp: newXp, level: getLevel(newXp) }));
      toast.success(`+${mat.xp_value ?? 0} XP për "${mat.title}"!`);

      // Regjistro në xp_log që leaderboard-i (javor/mujor) ta shohë këtë XP me kohën e saktë
      await supabase.from('xp_log').insert({
        student_id: studentInfo.id,
        source: 'material',
        amount: mat.xp_value ?? 0,
      });
    }
  }, [studentInfo.id, studentInfo.xp, completedIds]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      const pending = pendingLinkRef.current;
      if (!pending) return;

      if (document.hidden) {
        pending.hiddenSince = Date.now();
      } else if (pending.hiddenSince) {
        pending.accumulatedMs += Date.now() - pending.hiddenSince;
        pending.hiddenSince = null;
        if (pending.accumulatedMs >= MIN_VIEW_SECONDS * 1000) {
          completeMaterial(pending.mat);
          pendingLinkRef.current = null;
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [completeMaterial]);

  const materialsFor = (dbSubject: string) =>
    materials.filter((m) => m.subject === dbSubject);

  const toggle = (id: string) => setExpanded((prev) => (prev === id ? null : id));

  const totalMaterials = materials.length;
  const subjectsWithMaterials = subjects.filter((s) => materialsFor(s.dbSubject).length > 0).length;

  return (
    <AppLayout role="student" userName={studentInfo.fullName} userLevel={studentInfo.level} userPoints={studentInfo.xp}>
      <div className="p-6 max-w-5xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-foreground">Lëndët</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {subjectsWithMaterials}/{subjects.length} lëndë me materiale · Klasa 10-A IT
          </p>
        </div>

        {/* Overall summary */}
        <div className="card-elevated p-5 mb-6">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-foreground">Materiale Gjithsej</span>
            <span className="text-sm font-bold font-tabular" style={{ color: 'var(--primary)' }}>
              {totalMaterials}
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-2">
            {subjectsWithMaterials} nga {subjects.length} lëndë kanë materiale të publikuara.
          </p>
        </div>

        {loading ? (
          <div className="text-sm text-muted-foreground">Duke ngarkuar lëndët...</div>
        ) : (
          <div className="space-y-3">
            {subjects.map((subj) => {
              const subjMaterials = materialsFor(subj.dbSubject);
              return (
                <div
                  key={subj.id}
                  className="card-elevated overflow-hidden transition-all duration-200"
                  style={{ borderColor: expanded === subj.id ? `${subj.color}40` : 'var(--border)' }}
                >
                  {/* Card header */}
                  <button
                    className="w-full text-left p-5 flex items-center gap-4 hover:bg-white/3 transition-colors"
                    onClick={() => toggle(subj.id)}
                  >
                    <span className="text-2xl leading-none flex-shrink-0">{subj.icon}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <p className="text-sm font-bold text-foreground">{subj.name}</p>
                        <span
                          className="text-xs font-semibold px-2 py-0.5 rounded-md"
                          style={{
                            background: subjMaterials.length > 0 ? 'rgba(34,197,94,0.12)' : 'var(--border)',
                            color: subjMaterials.length > 0 ? '#4ade80' : 'var(--muted-foreground)',
                          }}
                        >
                          {subjMaterials.length} materiale
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-1">{subj.description}</p>
                    </div>
                    <svg
                      width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                      className="flex-shrink-0 text-muted-foreground transition-transform duration-200"
                      style={{ transform: expanded === subj.id ? 'rotate(180deg)' : 'rotate(0deg)' }}
                    >
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  </button>

                  {/* Expanded content */}
                  {expanded === subj.id && (
                    <div className="px-5 pb-5 border-t border-border">
                      <p className="text-sm text-muted-foreground mt-4 mb-4">{subj.description}</p>

                      {subjMaterials.length === 0 ? (
                        <div className="text-xs text-muted-foreground p-3 rounded-xl" style={{ background: 'var(--secondary)' }}>
                          S'ka ende materiale të publikuara për këtë lëndë.
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {subjMaterials.map((mat) => {
                            const done = completedIds.has(mat.id);
                            const xpBadge = (
                              <span
                                className="text-xs font-semibold px-2 py-0.5 rounded-md flex-shrink-0 flex items-center gap-1"
                                style={{
                                  background: done ? 'rgba(34,197,94,0.12)' : 'rgba(59,130,246,0.1)',
                                  color: done ? '#4ade80' : 'var(--accent)',
                                }}
                              >
                                {done ? '✓' : '+'}{mat.xp_value ?? 0} XP
                              </span>
                            );

                            return (
                              <div key={mat.id}>
                                {mat.type === 'link' ? (
                                  <>
                                    <a
                                      href={mat.content}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-white/5 transition-colors"
                                      style={{ background: 'var(--secondary)' }}
                                      onClick={() => {
                                        if (!done) {
                                          pendingLinkRef.current = { mat, hiddenSince: null, accumulatedMs: 0 };
                                        }
                                      }}
                                    >
                                      <span className="text-base flex-shrink-0">{materialIcon[mat.type]}</span>
                                      <span className="text-sm text-foreground flex-1">{mat.title}</span>
                                      {xpBadge}
                                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-muted-foreground flex-shrink-0">
                                        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                                        <polyline points="15 3 21 3 21 9" />
                                        <line x1="10" y1="14" x2="21" y2="3" />
                                      </svg>
                                    </a>
                                    {!done && (
                                      <p className="text-xs text-muted-foreground mt-1 px-1">
                                        Qëndro në atë faqe të paktën {MIN_VIEW_SECONDS}s dhe kthehu këtu për të fituar XP-të.
                                      </p>
                                    )}
                                  </>
                                ) : (
                                  <button
                                    className="w-full flex items-center gap-3 p-3 rounded-xl text-left hover:bg-white/5 transition-colors"
                                    style={{ background: 'var(--secondary)' }}
                                    onClick={() => {
                                      const isOpen = openMaterialId === mat.id;
                                      setOpenMaterialId(isOpen ? null : mat.id);
                                    }}
                                  >
                                    <span className="text-base flex-shrink-0">{materialIcon[mat.type]}</span>
                                    <span className="text-sm text-foreground flex-1">{mat.title}</span>
                                    {xpBadge}
                                    <svg
                                      width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                                      className="text-muted-foreground transition-transform duration-200 flex-shrink-0"
                                      style={{ transform: openMaterialId === mat.id ? 'rotate(180deg)' : 'rotate(0deg)' }}
                                    >
                                      <polyline points="6 9 12 15 18 9" />
                                    </svg>
                                  </button>
                                )}

                                {openMaterialId === mat.id && mat.type === 'text' && (
                                  <div
                                    className="mt-1 p-3 rounded-xl text-sm text-muted-foreground whitespace-pre-wrap max-h-72 overflow-y-auto"
                                    style={{ background: 'rgba(59,130,246,0.04)' }}
                                    onScroll={(e) => {
                                      if (done) return;
                                      const el = e.currentTarget;
                                      const reachedEnd = el.scrollTop + el.clientHeight >= el.scrollHeight - 16;
                                      if (reachedEnd) completeMaterial(mat);
                                    }}
                                  >
                                    {mat.content}
                                    {!done && (
                                      <p className="text-xs mt-3 pt-2 border-t border-border opacity-70">
                                        Ritho deri në fund për të fituar XP-të.
                                      </p>
                                    )}
                                  </div>
                                )}

                                {openMaterialId === mat.id && mat.type === 'video' && (
                                  <div className="mt-1 rounded-xl overflow-hidden" style={{ background: '#000' }}>
                                    {isDirectVideoFile(mat.content) ? (
                                      <video
                                        src={mat.content}
                                        controls
                                        className="w-full aspect-video"
                                        onTimeUpdate={(e) => {
                                          if (done) return;
                                          const el = e.currentTarget;
                                          if (el.duration && el.currentTime / el.duration >= VIDEO_COMPLETE_RATIO) {
                                            completeMaterial(mat);
                                          }
                                        }}
                                      />
                                    ) : extractYouTubeVideoId(mat.content) ? (
                                      <YouTubeTracker
                                        videoId={extractYouTubeVideoId(mat.content)!}
                                        onComplete={() => completeMaterial(mat)}
                                      />
                                    ) : (
                                      <iframe
                                        src={toEmbeddableVideoUrl(mat.content)}
                                        className="w-full aspect-video"
                                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                        allowFullScreen
                                      />
                                    )}
                                    {!done && (
                                      <p className="text-xs text-muted-foreground p-2 text-center" style={{ background: 'var(--secondary)' }}>
                                        Shiko të paktën {Math.round(VIDEO_COMPLETE_RATIO * 100)}% të videos për të fituar XP-të.
                                      </p>
                                    )}
                                  </div>
                                )}

                                {openMaterialId === mat.id && mat.type === 'pdf' && (
                                  <PdfViewer
                                    url={mat.content}
                                    done={done}
                                    onComplete={() => completeMaterial(mat)}
                                  />
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppLayout>
  );
}