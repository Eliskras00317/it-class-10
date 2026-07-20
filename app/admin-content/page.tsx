'use client';

import React, { useEffect, useState } from 'react';
import AppLayout from '@/components/ui/AppLayout';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabase';

type MaterialType = 'text' | 'video' | 'pdf' | 'link';

interface Material {
  id: string;
  subject: string;
  title: string;
  type: MaterialType;
  content: string;
  xp_value: number;
  view_requirement: number;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

const subjectConfig = [
  { id: 'subj-kodimi', name: 'Kodimi dhe Kompresimi i të Dhënave', icon: '💾', color: 'var(--primary)' },
  { id: 'subj-networking', name: 'Pajisjet dhe Infrastruktura', icon: '🌐', color: '#a855f7' },
  { id: 'subj-programim', name: 'Programimi Procedural', icon: '⌨️', color: '#22c55e' },
  { id: 'subj-db', name: 'Databazat dhe Web Development', icon: '🗄️', color: '#ef4444' },
  { id: 'subj-os', name: 'Sistemet Operative', icon: '🖥️', color: '#06b6d4' },
  { id: 'subj-pune', name: 'Puna e Pavarur dhe Ekipore', icon: '👥', color: '#f59e0b' },
];

const typeIcon: Record<MaterialType, string> = {
  text: '📄',
  video: '🎥',
  pdf: '📋',
  link: '🔗',
};

const DEFAULT_XP = 10;

// Default sipas llojit: video → 90%, pdf/link → 20 sekonda, tekst → s'përdoret
const defaultViewRequirement = (type: MaterialType) => (type === 'video' ? 90 : type === 'text' ? 0 : 20);

const viewRequirementLabel = (type: MaterialType) => {
  if (type === 'video') return '% e videos që duhet parë';
  if (type === 'pdf' || type === 'link') return 'Sekonda minimum qëndrimi';
  return null; // 'text' — bazohet te scroll, s'ka nevojë për fushë
};

const monthsAL = ['Jan', 'Shk', 'Mar', 'Pri', 'Maj', 'Qer', 'Kor', 'Gush', 'Sht', 'Tet', 'Nën', 'Dhj'];
const formatDate = (iso: string) => {
  const d = new Date(iso);
  return `${d.getDate()} ${monthsAL[d.getMonth()]} ${d.getFullYear()}`;
};

export default function AdminContentPage() {
  const [materials, setMaterials] = useState<Material[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<string | null>('subj-kodimi');

  const [showAddForm, setShowAddForm] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newType, setNewType] = useState<MaterialType>('text');
  const [newContent, setNewContent] = useState('');
  const [newXp, setNewXp] = useState(String(DEFAULT_XP));
  const [newViewReq, setNewViewReq] = useState(String(defaultViewRequirement('text')));

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editXp, setEditXp] = useState(String(DEFAULT_XP));
  const [editViewReq, setEditViewReq] = useState(String(defaultViewRequirement('text')));

  useEffect(() => {
    fetchMaterials();
  }, []);

  const fetchMaterials = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('materials')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      toast.error('Gabim gjatë ngarkimit të materialeve');
    } else {
      setMaterials(data || []);
    }
    setLoading(false);
  };

  const materialsFor = (subjectName: string) =>
    materials.filter((m) => m.subject === subjectName);

  const handleAdd = async (subjName: string) => {
    if (!newTitle.trim()) {
      toast.error('Titulli është i detyrueshëm');
      return;
    }
    if (!newContent.trim()) {
      toast.error(newType === 'text' ? 'Përmbajtja është e detyrueshme' : 'URL është e detyrueshme');
      return;
    }
    const xpNum = parseInt(newXp, 10);
    if (isNaN(xpNum) || xpNum < 0) {
      toast.error('XP duhet të jetë një numër 0 ose më i madh');
      return;
    }
    const viewReqNum = parseInt(newViewReq, 10);
    if (newType !== 'text' && (isNaN(viewReqNum) || viewReqNum < 0)) {
      toast.error('Kërkesa e shikimit duhet të jetë një numër 0 ose më i madh');
      return;
    }

    const { data, error } = await supabase
      .from('materials')
      .insert({
        subject: subjName,
        title: newTitle.trim(),
        type: newType,
        content: newContent.trim(),
        xp_value: xpNum,
        view_requirement: newType === 'text' ? 0 : viewReqNum,
        is_published: false,
      })
      .select()
      .single();

    if (error || !data) {
      toast.error('Gabim gjatë shtimit të materialit');
      return;
    }

    setMaterials((prev) => [data, ...prev]);
    toast.success(`Material "${newTitle}" u shtua si draft (${xpNum} XP)`);
    setNewTitle('');
    setNewContent('');
    setNewType('text');
    setNewXp(String(DEFAULT_XP));
    setNewViewReq(String(defaultViewRequirement('text')));
    setShowAddForm(null);
  };

  const handleTogglePublish = async (mat: Material) => {
    const { data, error } = await supabase
      .from('materials')
      .update({ is_published: !mat.is_published, updated_at: new Date().toISOString() })
      .eq('id', mat.id)
      .select()
      .single();

    if (error || !data) {
      toast.error('Gabim gjatë ndryshimit të statusit');
      return;
    }

    setMaterials((prev) => prev.map((m) => (m.id === mat.id ? data : m)));
    toast.success(data.is_published ? `"${mat.title}" u publikua` : `"${mat.title}" u çpublikua`);
  };

  const handleDelete = async (mat: Material) => {
    const { error } = await supabase.from('materials').delete().eq('id', mat.id);
    if (error) {
      toast.error('Gabim gjatë fshirjes');
      return;
    }
    setMaterials((prev) => prev.filter((m) => m.id !== mat.id));
    toast.error(`"${mat.title}" u fshi`);
  };

  const startEdit = (mat: Material) => {
    setEditingId(mat.id);
    setEditTitle(mat.title);
    setEditContent(mat.content);
    setEditXp(String(mat.xp_value ?? DEFAULT_XP));
    setEditViewReq(String(mat.view_requirement ?? defaultViewRequirement(mat.type)));
  };

  const handleSaveEdit = async (mat: Material) => {
    if (!editTitle.trim()) {
      toast.error('Titulli është i detyrueshëm');
      return;
    }
    const xpNum = parseInt(editXp, 10);
    if (isNaN(xpNum) || xpNum < 0) {
      toast.error('XP duhet të jetë një numër 0 ose më i madh');
      return;
    }
    const viewReqNum = parseInt(editViewReq, 10);
    if (mat.type !== 'text' && (isNaN(viewReqNum) || viewReqNum < 0)) {
      toast.error('Kërkesa e shikimit duhet të jetë një numër 0 ose më i madh');
      return;
    }

    const { data, error } = await supabase
      .from('materials')
      .update({
        title: editTitle.trim(),
        content: editContent.trim(),
        xp_value: xpNum,
        view_requirement: mat.type === 'text' ? 0 : viewReqNum,
        updated_at: new Date().toISOString(),
      })
      .eq('id', mat.id)
      .select()
      .single();

    if (error || !data) {
      toast.error('Gabim gjatë ruajtjes');
      return;
    }

    setMaterials((prev) => prev.map((m) => (m.id === mat.id ? data : m)));
    toast.success('Ndryshimet u ruajtën');
    setEditingId(null);
  };

  const totalPublished = materials.filter((m) => m.is_published).length;
  const totalDraft = materials.filter((m) => !m.is_published).length;

  return (
    <AppLayout role="admin" userName="Msc. Erion Hoxha" userLevel="Pro" userPoints={0}>
      <div className="p-6 max-w-5xl mx-auto">
        <div className="mb-8 flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Materialet Mësimore</h1>
            <p className="text-sm text-muted-foreground mt-1">Menaxho materialet për secilën lëndë</p>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground flex-shrink-0">
            <span className="px-2 py-1 rounded-md" style={{ background: 'rgba(34,197,94,0.1)', color: '#4ade80' }}>
              {totalPublished} publikuar
            </span>
            <span className="px-2 py-1 rounded-md" style={{ background: 'rgba(245,158,11,0.1)', color: '#fbbf24' }}>
              {totalDraft} draft
            </span>
          </div>
        </div>

        {loading ? (
          <div className="text-sm text-muted-foreground">Duke ngarkuar materialet...</div>
        ) : (
          <div className="space-y-3">
            {subjectConfig.map((subj) => {
              const subjMaterials = materialsFor(subj.name);
              return (
                <div
                  key={subj.id}
                  className="card-elevated overflow-hidden"
                  style={{ borderColor: expanded === subj.id ? `${subj.color}40` : 'var(--border)' }}
                >
                  <button
                    className="w-full text-left p-5 flex items-center gap-4 hover:bg-white/3 transition-colors"
                    onClick={() => setExpanded((p) => (p === subj.id ? null : subj.id))}
                  >
                    <span className="text-xl flex-shrink-0">{subj.icon}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-foreground">{subj.name}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {subjMaterials.length} materiale · {subjMaterials.filter((m) => m.is_published).length} publikuar
                      </p>
                    </div>
                    <svg
                      width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                      className="flex-shrink-0 text-muted-foreground transition-transform duration-200"
                      style={{ transform: expanded === subj.id ? 'rotate(180deg)' : 'rotate(0deg)' }}
                    >
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  </button>

                  {expanded === subj.id && (
                    <div className="border-t border-border">
                      {subjMaterials.length === 0 && (
                        <div className="px-5 py-4 text-xs text-muted-foreground">
                          S'ka ende materiale për këtë lëndë.
                        </div>
                      )}

                      {subjMaterials.map((mat) => (
                        <div
                          key={mat.id}
                          className="px-5 py-3 border-b border-border last:border-b-0 hover:bg-white/3 transition-colors group"
                        >
                          {editingId === mat.id ? (
                            <div className="flex flex-col gap-3 py-1">
                              <div className={`grid grid-cols-1 ${mat.type === 'text' ? 'sm:grid-cols-[1fr_120px]' : 'sm:grid-cols-[1fr_100px_160px]'} gap-3`}>
                                <div>
                                  <label className="block text-xs font-medium text-muted-foreground mb-1.5">
                                    Titulli
                                  </label>
                                  <input
                                    type="text"
                                    value={editTitle}
                                    onChange={(e) => setEditTitle(e.target.value)}
                                    className="input-field text-sm w-full"
                                    placeholder="Titulli i materialit"
                                  />
                                </div>
                                <div>
                                  <label className="block text-xs font-medium text-muted-foreground mb-1.5">
                                    XP
                                  </label>
                                  <input
                                    type="number"
                                    min={0}
                                    value={editXp}
                                    onChange={(e) => setEditXp(e.target.value)}
                                    className="input-field text-sm w-full"
                                    placeholder="10"
                                  />
                                </div>
                                {viewRequirementLabel(mat.type) && (
                                  <div>
                                    <label className="block text-xs font-medium text-muted-foreground mb-1.5">
                                      {viewRequirementLabel(mat.type)}
                                    </label>
                                    <input
                                      type="number"
                                      min={0}
                                      value={editViewReq}
                                      onChange={(e) => setEditViewReq(e.target.value)}
                                      className="input-field text-sm w-full"
                                      placeholder={String(defaultViewRequirement(mat.type))}
                                    />
                                  </div>
                                )}
                              </div>
                              <div>
                                <label className="block text-xs font-medium text-muted-foreground mb-1.5">
                                  {mat.type === 'text' ? 'Përmbajtja' : 'URL'}
                                </label>
                                {mat.type === 'text' ? (
                                  <textarea
                                    value={editContent}
                                    onChange={(e) => setEditContent(e.target.value)}
                                    className="input-field text-sm w-full min-h-[90px]"
                                    placeholder="Përmbajtja e materialit"
                                  />
                                ) : (
                                  <input
                                    type="text"
                                    value={editContent}
                                    onChange={(e) => setEditContent(e.target.value)}
                                    className="input-field text-sm w-full"
                                    placeholder="URL"
                                  />
                                )}
                              </div>
                              <div className="flex gap-2 pt-1">
                                <button onClick={() => handleSaveEdit(mat)} className="btn-primary px-4 py-2 text-xs font-semibold rounded-lg">
                                  Ruaj ndryshimet
                                </button>
                                <button onClick={() => setEditingId(null)} className="btn-secondary px-4 py-2 text-xs font-semibold rounded-lg">
                                  Anulo
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center gap-3 flex-wrap">
                              <span className="text-lg flex-shrink-0">{typeIcon[mat.type]}</span>
                              <div className="flex-1 min-w-[160px]">
                                <p className="text-sm font-medium text-foreground">{mat.title}</p>
                                <p className="text-xs text-muted-foreground mt-0.5">
                                  {mat.type.toUpperCase()} · Përditësuar: {formatDate(mat.updated_at)}
                                </p>
                              </div>
                              <span
                                className="text-xs font-semibold px-2 py-0.5 rounded-md flex-shrink-0"
                                style={{ background: 'rgba(59,130,246,0.1)', color: 'var(--accent)' }}
                                title="XP që fiton studenti duke hapur këtë material"
                              >
                                +{mat.xp_value ?? 0} XP
                              </span>
                              {viewRequirementLabel(mat.type) && (
                                <span
                                  className="text-xs font-semibold px-2 py-0.5 rounded-md flex-shrink-0"
                                  style={{ background: 'rgba(168,85,247,0.1)', color: '#c084fc' }}
                                  title={viewRequirementLabel(mat.type) ?? undefined}
                                >
                                  {mat.type === 'video' ? `${mat.view_requirement ?? 90}%` : `${mat.view_requirement ?? 20}s`}
                                </span>
                              )}
                              <span className={`text-xs font-semibold px-2 py-0.5 rounded-md flex-shrink-0 ${mat.is_published ? 'status-approved' : 'status-pending'}`}>
                                {mat.is_published ? 'Publikuar' : 'Draft'}
                              </span>
                              <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0 ml-auto">
                                <button
                                  title="Modifiko"
                                  className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-white/10 transition-all"
                                  onClick={() => startEdit(mat)}
                                >
                                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                                    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                                  </svg>
                                </button>
                                <button
                                  title={mat.is_published ? 'Çpubliko' : 'Publiko'}
                                  className="p-1.5 rounded-lg text-muted-foreground hover:text-accent hover:bg-primary/10 transition-all"
                                  onClick={() => handleTogglePublish(mat)}
                                >
                                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    {mat.is_published
                                      ? <><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" /><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" /><line x1="1" y1="1" x2="23" y2="23" /></>
                                      : <><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></>
                                    }
                                  </svg>
                                </button>
                                <button
                                  title="Fshi"
                                  className="p-1.5 rounded-lg text-muted-foreground hover:text-negative hover:bg-negative/10 transition-all"
                                  onClick={() => handleDelete(mat)}
                                >
                                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <polyline points="3 6 5 6 21 6" />
                                    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                                    <path d="M10 11v6M14 11v6" />
                                  </svg>
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      ))}

                      {showAddForm === subj.id ? (
                        <div className="px-5 py-5 border-t border-border flex flex-col gap-4" style={{ background: 'rgba(59,130,246,0.04)' }}>
                          <div className={`grid grid-cols-1 ${newType === 'text' ? 'sm:grid-cols-[140px_1fr_100px]' : 'sm:grid-cols-[130px_1fr_90px_160px]'} gap-3`}>
                            <div>
                              <label className="block text-xs font-medium text-muted-foreground mb-1.5">
                                Lloji
                              </label>
                              <select
                                value={newType}
                                onChange={(e) => {
                                  const t = e.target.value as MaterialType;
                                  setNewType(t);
                                  setNewViewReq(String(defaultViewRequirement(t)));
                                }}
                                className="input-field w-full cursor-pointer text-sm"
                              >
                                <option value="text">📄 Tekst</option>
                                <option value="video">🎥 Video</option>
                                <option value="pdf">📋 PDF</option>
                                <option value="link">🔗 Link</option>
                              </select>
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-muted-foreground mb-1.5">
                                Titulli
                              </label>
                              <input
                                type="text"
                                placeholder="Titulli i materialit..."
                                value={newTitle}
                                onChange={(e) => setNewTitle(e.target.value)}
                                className="input-field w-full text-sm"
                                autoFocus
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-muted-foreground mb-1.5">
                                XP
                              </label>
                              <input
                                type="number"
                                min={0}
                                placeholder="10"
                                value={newXp}
                                onChange={(e) => setNewXp(e.target.value)}
                                className="input-field w-full text-sm"
                              />
                            </div>
                            {viewRequirementLabel(newType) && (
                              <div>
                                <label className="block text-xs font-medium text-muted-foreground mb-1.5">
                                  {viewRequirementLabel(newType)}
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  placeholder={String(defaultViewRequirement(newType))}
                                  value={newViewReq}
                                  onChange={(e) => setNewViewReq(e.target.value)}
                                  className="input-field w-full text-sm"
                                />
                              </div>
                            )}
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-muted-foreground mb-1.5">
                              {newType === 'text' ? 'Përmbajtja' : 'URL'}
                            </label>
                            {newType === 'text' ? (
                              <textarea
                                placeholder="Shkruaj përmbajtjen e materialit..."
                                value={newContent}
                                onChange={(e) => setNewContent(e.target.value)}
                                className="input-field text-sm w-full min-h-[100px]"
                              />
                            ) : (
                              <input
                                type="text"
                                placeholder="URL (p.sh. https://...)"
                                value={newContent}
                                onChange={(e) => setNewContent(e.target.value)}
                                className="input-field text-sm w-full"
                                onKeyDown={(e) => e.key === 'Enter' && handleAdd(subj.name)}
                              />
                            )}
                          </div>
                          <div className="flex gap-2 pt-1">
                            <button onClick={() => handleAdd(subj.name)} className="btn-primary px-5 py-2.5 text-sm font-semibold rounded-lg">
                              Shto material
                            </button>
                            <button
                              onClick={() => { setShowAddForm(null); setNewTitle(''); setNewContent(''); setNewType('text'); setNewXp(String(DEFAULT_XP)); setNewViewReq(String(defaultViewRequirement('text'))); }}
                              className="btn-secondary px-5 py-2.5 text-sm font-semibold rounded-lg"
                            >
                              Anulo
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          className="w-full px-5 py-3 text-sm text-muted-foreground hover:text-foreground hover:bg-white/3 transition-colors flex items-center gap-2"
                          onClick={() => { setShowAddForm(subj.id); setNewTitle(''); setNewContent(''); setNewType('text'); setNewXp(String(DEFAULT_XP)); setNewViewReq(String(defaultViewRequirement('text'))); }}
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                            <line x1="12" y1="5" x2="12" y2="19" />
                            <line x1="5" y1="12" x2="19" y2="12" />
                          </svg>
                          Shto material të ri
                        </button>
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