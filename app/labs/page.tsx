'use client';

import React, { useState, useEffect, useRef } from 'react';
import AppLayout from '@/components/ui/AppLayout';
import { supabase } from '@/lib/supabase';
import { toast } from 'sonner';

const htmlTemplate = `<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: sans-serif; background: #1a1a2e; color: #e0e0ff; padding: 20px; }
    h1 { color: #a78bfa; }
    .card { background: #16213e; border: 1px solid #2d2952; border-radius: 8px; padding: 16px; margin: 10px 0; }
    button { background: #7c3aed; color: white; border: none; padding: 8px 16px; border-radius: 6px; cursor: pointer; }
    button:hover { background: #6d28d9; }
  </style>
</head>
<body>
  <h1>HTML/CSS Playground</h1>
  <div class="card">
    <p>Ndrysho kodin dhe shiko rezultatin!</p>
    <button onClick="alert('Buton u klikua!')">Kliko mua</button>
  </div>
</body>
</html>`;

// Grup i vogël të dhënash mock, mbi të cilin "xhirohen" pyetjet SQL të thjeshta
const mockStudents = [
  { id: 1, name: 'Andi Leka', grade: 10, xp: 2840 },
  { id: 2, name: 'Besa Kola', grade: 10, xp: 3120 },
  { id: 3, name: 'Drin Hoxha', grade: 10, xp: 1950 },
];

function interpretSql(raw: string): { result: Record<string, unknown>[] | null; error: string | null } {
  const q = raw.replace(/;/g, '').trim();
  const lower = q.toLowerCase();

  if (!lower.includes('from students')) {
    return { result: null, error: 'Tabela e njohur është vetëm "students" — kontrollo emrin e tabelës.' };
  }

  const countMatch = lower.match(/^select\s+count\(\*\)\s*(?:as\s+(\w+))?\s+from\s+students\s*$/);
  if (countMatch) {
    const alias = countMatch[1] || 'total_students';
    return { result: [{ [alias]: mockStudents.length }], error: null };
  }

  if (/^select\s+\*\s+from\s+students\s*$/.test(lower)) {
    return { result: mockStudents, error: null };
  }

  const filterMatch = lower.match(
    /^select\s+name\s*,\s*xp\s+from\s+students(?:\s+where\s+xp\s*([<>]=?)\s*(\d+))?(?:\s+order\s+by\s+xp\s*(asc|desc)?)?\s*$/
  );
  if (filterMatch) {
    const [, op, valueStr, dir] = filterMatch;
    let rows = mockStudents.map((s) => ({ name: s.name, xp: s.xp }));
    if (op && valueStr) {
      const value = parseInt(valueStr, 10);
      rows = rows.filter((r) => {
        if (op === '>') return r.xp > value;
        if (op === '>=') return r.xp >= value;
        if (op === '<') return r.xp < value;
        if (op === '<=') return r.xp <= value;
        return true;
      });
    }
    if (dir) {
      rows = [...rows].sort((a, b) => (dir === 'asc' ? a.xp - b.xp : b.xp - a.xp));
    }
    return { result: rows, error: null };
  }

  return {
    result: null,
    error: 'Kjo strukturë pyetjeje nuk njihet nga simulimi — provo një nga shembujt majtas, ose një variacion të lehtë të tyre (p.sh. ndrysho pragun e WHERE, ose emrin e alias-it te COUNT).',
  };
}

const sqlQueries = [
  { id: 'q1', label: 'SELECT të gjithë studentët', query: 'SELECT * FROM students;', result: [{ id: 1, name: 'Andi Leka', grade: 10, xp: 2840 }, { id: 2, name: 'Besa Kola', grade: 10, xp: 3120 }, { id: 3, name: 'Drin Hoxha', grade: 10, xp: 1950 }] },
  { id: 'q2', label: 'Filtro sipas XP', query: 'SELECT name, xp FROM students\nWHERE xp > 2000\nORDER BY xp DESC;', result: [{ name: 'Besa Kola', xp: 3120 }, { name: 'Andi Leka', xp: 2840 }] },
  { id: 'q3', label: 'COUNT studentët', query: 'SELECT COUNT(*) as total_students\nFROM students;', result: [{ total_students: 3 }] },
];

const difficultyStyle: Record<string, { bg: string; text: string }> = {
  Fillestar: { bg: 'rgba(34,197,94,0.15)', text: '#4ade80' },
  Mesatar: { bg: 'rgba(245,158,11,0.15)', text: '#fbbf24' },
  Avancuar: { bg: 'rgba(239,68,68,0.15)', text: '#f87171' },
};

const getLevel = (xp: number) => {
  if (xp >= 3000) return 'Advanced';
  if (xp >= 1500) return 'Intermediate';
  return 'Beginner';
};

const HTML_PUBLISH_XP = 30;

interface Lab {
  id: string;
  title: string;
  description: string;
  icon: string;
  difficulty: string;
  xp_value: number;
  is_published: boolean;
}

interface LabTask {
  id: string;
  lab_id: string;
  title: string;
  xp_value: number;
}

interface LabSubmission {
  id: string;
  task_id: string;
  student_name: string;
  photo_url: string;
  status: 'pending' | 'approved' | 'rejected';
  submitted_at: string;
}

const CodeIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <polyline points="16 18 22 12 16 6" />
    <polyline points="8 6 2 12 8 18" />
  </svg>
);
const DatabaseIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <ellipse cx="12" cy="5" rx="9" ry="3" />
    <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" />
    <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
  </svg>
);
const NetworkIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="9" y="2" width="6" height="6" rx="1" />
    <rect x="2" y="16" width="6" height="6" rx="1" />
    <rect x="16" y="16" width="6" height="6" rx="1" />
    <path d="M12 8v4M12 12H5v4M12 12h7v4" />
  </svg>
);
const PlayIcon = ({ size = 14 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <polygon points="5 3 19 12 5 21 5 3" />
  </svg>
);
const ResetIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M21 12a9 9 0 1 1-3-6.7" />
    <polyline points="21 3 21 9 15 9" />
  </svg>
);
const ChevronRightIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <polyline points="9 18 15 12 9 6" />
  </svg>
);
const FlaskIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M9 2v6.5L4.5 17a2 2 0 0 0 1.8 3h11.4a2 2 0 0 0 1.8-3L15 8.5V2" />
    <line x1="9" y1="2" x2="15" y2="2" />
    <line x1="7" y1="14" x2="17" y2="14" />
  </svg>
);
const UploadIcon = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="17 8 12 3 7 8" />
    <line x1="12" y1="3" x2="12" y2="15" />
  </svg>
);
const CameraIcon = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
    <circle cx="12" cy="13" r="4" />
  </svg>
);

export default function LabsPage() {
  const [activeTab, setActiveTab] = useState<'html' | 'sql' | 'network'>('html');
  const [htmlCode, setHtmlCode] = useState(htmlTemplate);
  const [previewCode, setPreviewCode] = useState(htmlTemplate);
  const [sqlCode, setSqlCode] = useState(sqlQueries[0].query);
  const [sqlResult, setSqlResult] = useState<Record<string, unknown>[] | null>(null);
  const [sqlError, setSqlError] = useState<string | null>(null);
  const [selectedQuery, setSelectedQuery] = useState('q1');

  const [studentInfo, setStudentInfo] = useState({
    id: null as string | null,
    fullName: 'Duke u ngarkuar...',
    level: 'Beginner',
    xp: 0,
  });

  const [labs, setLabs] = useState<Lab[]>([]);
  const [labsLoading, setLabsLoading] = useState(true);
  const [completedLabIds, setCompletedLabIds] = useState<Set<string>>(new Set());

  // ── Detyra + submetime foto (workflow i ri) ─────────────────────────────────
  const [tasks, setTasks] = useState<LabTask[]>([]);
  const [mySubmissions, setMySubmissions] = useState<LabSubmission[]>([]);
  const [uploadingTaskId, setUploadingTaskId] = useState<string | null>(null);
  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const [hasPublishedSite, setHasPublishedSite] = useState(false);
  const [publishing, setPublishing] = useState(false);

  useEffect(() => {
    const init = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: student } = await supabase
        .from('students')
        .select('id, full_name, xp')
        .eq('auth_id', user.id)
        .single();

      if (student) {
        setStudentInfo({
          id: student.id,
          fullName: student.full_name,
          level: getLevel(student.xp ?? 0),
          xp: student.xp ?? 0,
        });

        const { data: progress } = await supabase
          .from('student_lab_progress')
          .select('lab_id')
          .eq('student_id', student.id);
        if (progress) setCompletedLabIds(new Set(progress.map((p) => p.lab_id)));

        const { data: site } = await supabase
          .from('student_websites')
          .select('html_content')
          .eq('student_id', student.id)
          .maybeSingle();

        if (site) {
          setHasPublishedSite(true);
          setHtmlCode(site.html_content);
          setPreviewCode(site.html_content);
        }

        // Submetimet e mia (të gjitha, sipas emrit — njësoj si te quiz_attempts)
        const { data: subs } = await supabase
          .from('lab_submissions')
          .select('*')
          .eq('student_name', student.full_name)
          .order('submitted_at', { ascending: false });
        setMySubmissions(subs ?? []);
      }
    };
    init();
  }, []);

  const fetchLabs = async () => {
    setLabsLoading(true);
    const { data } = await supabase
      .from('labs')
      .select('*')
      .eq('is_published', true)
      .order('created_at', { ascending: true });
    setLabs(data ?? []);

    // Detyrat për të gjitha laboratorët e publikuar
    if (data && data.length > 0) {
      const { data: taskRows } = await supabase
        .from('lab_tasks')
        .select('*')
        .in('lab_id', data.map((l) => l.id))
        .order('created_at', { ascending: true });
      setTasks(taskRows ?? []);
    } else {
      setTasks([]);
    }

    setLabsLoading(false);
  };

  useEffect(() => {
    fetchLabs();

    const channel = supabase
      .channel('labs-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'labs' }, () => fetchLabs())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'lab_submissions' }, async () => {
        // Rifresko statuset e submetimeve kur admin-i aprovon/refuzon
        if (studentInfo.fullName && studentInfo.fullName !== 'Duke u ngarkuar...') {
          const { data: subs } = await supabase
            .from('lab_submissions')
            .select('*')
            .eq('student_name', studentInfo.fullName)
            .order('submitted_at', { ascending: false });
          setMySubmissions(subs ?? []);

          // Kur një submetim bëhet "approved" për herë të parë, XP-ja tashmë i është
          // shtuar nga admin-i te 'students' — thjesht rifreskojmë vlerën lokale.
          if (studentInfo.id) {
            const { data: fresh } = await supabase
              .from('students')
              .select('xp')
              .eq('id', studentInfo.id)
              .single();
            if (fresh) {
              setStudentInfo((prev) => ({ ...prev, xp: fresh.xp ?? prev.xp, level: getLevel(fresh.xp ?? prev.xp) }));
            }
          }
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studentInfo.fullName, studentInfo.id]);

  const tasksFor = (labId: string) => tasks.filter((t) => t.lab_id === labId);

  // Merr submetimin më të fundit të studentit për një detyrë specifike
  const latestSubmissionFor = (taskId: string): LabSubmission | undefined =>
    mySubmissions.find((s) => s.task_id === taskId);

  const handleUploadPhoto = async (task: LabTask, file: File) => {
    if (!studentInfo.id) {
      toast.error('Nuk je i loguar');
      return;
    }
    if (!file.type.startsWith('image/')) {
      toast.error('Duhet të ngarkosh një foto (jpg/png)');
      return;
    }

    setUploadingTaskId(task.id);

    const ext = file.name.split('.').pop() || 'jpg';
    const path = `${studentInfo.id}/${task.id}-${Date.now()}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from('lab-submissions')
      .upload(path, file);

    if (uploadError) {
      toast.error('Ngarkimi dështoi: ' + uploadError.message);
      setUploadingTaskId(null);
      return;
    }

    const { data: urlData } = supabase.storage.from('lab-submissions').getPublicUrl(path);

    const { data: inserted, error: insertError } = await supabase
      .from('lab_submissions')
      .insert({
        task_id: task.id,
        student_name: studentInfo.fullName,
        photo_url: urlData.publicUrl,
        status: 'pending',
      })
      .select()
      .single();

    if (insertError || !inserted) {
      toast.error('Dërgimi dështoi: ' + insertError?.message);
      setUploadingTaskId(null);
      return;
    }

    setMySubmissions((prev) => [inserted, ...prev]);
    toast.success('Foto u dërgua! Prit aprovimin nga mësuesi.');
    setUploadingTaskId(null);
  };

  const completeLab = async (lab: Lab) => {
    if (!studentInfo.id) return;
    if (completedLabIds.has(lab.id)) return;

    setCompletedLabIds((prev) => new Set(prev).add(lab.id));

    const { error: insertError } = await supabase.from('student_lab_progress').insert({
      student_id: studentInfo.id,
      lab_id: lab.id,
      xp_awarded: lab.xp_value ?? 0,
    });
    if (insertError) return;

    const newXp = (studentInfo.xp ?? 0) + (lab.xp_value ?? 0);
    const { error: updateError } = await supabase
      .from('students')
      .update({ xp: newXp })
      .eq('id', studentInfo.id);

    if (!updateError) {
      await supabase.from('xp_log').insert({
        student_id: studentInfo.id,
        amount: lab.xp_value ?? 0,
        source: 'lab',
      });
      setStudentInfo((prev) => ({ ...prev, xp: newXp, level: getLevel(newXp) }));
      toast.success(`+${lab.xp_value ?? 0} XP për "${lab.title}"!`);
    }
  };

  const runHtml = () => setPreviewCode(htmlCode);

  // Publikon (ose ripublikon) webfaqen e studentit — herën e parë jep XP, herët tjera vetëm përditëson
  const publishSite = async () => {
    if (!studentInfo.id) return;
    setPublishing(true);

    const { error: upsertError } = await supabase
      .from('student_websites')
      .upsert(
        { student_id: studentInfo.id, html_content: htmlCode, updated_at: new Date().toISOString() },
        { onConflict: 'student_id' }
      );

    if (upsertError) {
      toast.error('Publikimi dështoi: ' + upsertError.message);
      setPublishing(false);
      return;
    }

    setPreviewCode(htmlCode);

    if (!hasPublishedSite) {
      setHasPublishedSite(true);
      const newXp = (studentInfo.xp ?? 0) + HTML_PUBLISH_XP;
      const { error: xpError } = await supabase
        .from('students')
        .update({ xp: newXp })
        .eq('id', studentInfo.id);

      if (!xpError) {
        await supabase.from('xp_log').insert({
          student_id: studentInfo.id,
          amount: HTML_PUBLISH_XP,
          source: 'website',
        });
        setStudentInfo((prev) => ({ ...prev, xp: newXp, level: getLevel(newXp) }));
        toast.success(`Webfaqja u publikua! +${HTML_PUBLISH_XP} XP`);
      }
    } else {
      toast.success('Webfaqja u përditësua!');
    }

    setPublishing(false);
  };

  const siteUrl = studentInfo.id ? `/site/${studentInfo.id}` : null;

  const runSql = () => {
    const { result, error } = interpretSql(sqlCode);
    setSqlResult(result);
    setSqlError(error);
  };

  const tabs = [
    { id: 'html' as const, label: 'HTML/CSS Playground', icon: <CodeIcon /> },
    { id: 'sql' as const, label: 'SQL Playground', icon: <DatabaseIcon /> },
    { id: 'network' as const, label: 'Networking Labs', icon: <NetworkIcon /> },
  ];

  return (
    <AppLayout role="student" userName={studentInfo.fullName} userLevel={studentInfo.level} userPoints={studentInfo.xp}>
      <div className="px-4 sm:px-6 py-6 max-w-6xl mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ background: 'rgba(59,130,246,0.15)', color: 'var(--accent)' }}
          >
            <FlaskIcon />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">Laboratorët Praktikë</h1>
            <p className="text-sm text-muted-foreground">Praktiko me kod real dhe simulime interaktive</p>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 rounded-xl p-1 mb-6 w-fit overflow-x-auto" style={{ background: 'var(--secondary)', border: '1px solid var(--border)' }}>
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all whitespace-nowrap ${
                activeTab === tab.id ? 'bg-primary text-white' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {tab.icon}
              <span className="hidden sm:inline">{tab.label}</span>
            </button>
          ))}
        </div>

        {/* HTML/CSS Tab */}
        {activeTab === 'html' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="card-elevated rounded-xl overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3 border-b border-border" style={{ background: 'var(--secondary)' }}>
                  <span className="text-sm font-bold text-foreground flex items-center gap-2">
                    <CodeIcon /> Editor
                  </span>
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => { setHtmlCode(htmlTemplate); setPreviewCode(htmlTemplate); }}
                      className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
                    >
                      <ResetIcon /> Reset
                    </button>
                    <button
                      onClick={runHtml}
                      className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors"
                    >
                      <PlayIcon size={12} /> Ekzekuto
                    </button>
                  </div>
                </div>
                <textarea
                  value={htmlCode}
                  onChange={(e) => setHtmlCode(e.target.value)}
                  className="w-full h-96 bg-[#0d0b1a] text-green-400 font-mono text-xs p-4 resize-none focus:outline-none scrollbar-thin"
                  spellCheck={false}
                />
              </div>
              <div className="card-elevated rounded-xl overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3 border-b border-border" style={{ background: 'var(--secondary)' }}>
                  <span className="text-sm font-bold text-foreground flex items-center gap-2">
                    <span style={{ color: '#4ade80' }}><PlayIcon /></span> Preview
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {previewCode === htmlCode ? 'Përditësuar' : 'Ka ndryshime — shtyp Ekzekuto'}
                  </span>
                </div>
                <iframe
                  srcDoc={previewCode}
                  className="w-full h-96 bg-white"
                  title="HTML Preview"
                  sandbox="allow-scripts allow-modals"
                />
              </div>
            </div>

            {/* Publish bar */}
            <div className="card-elevated rounded-xl p-4 flex items-center justify-between flex-wrap gap-3">
              <div>
                <p className="text-sm font-bold text-foreground">
                  {hasPublishedSite ? 'Webfaqja jote është e publikuar' : 'Publiko webfaqen tënde'}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {hasPublishedSite
                    ? 'Çdo herë që ribotoj, webfaqja jote publike përditësohet menjëherë.'
                    : `Merr +${HTML_PUBLISH_XP} XP herën e parë që publikon.`}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {hasPublishedSite && siteUrl && (
                  <a
                    href={siteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg transition-colors"
                    style={{ background: 'var(--secondary)', color: 'var(--accent)' }}
                  >
                    Shiko faqen tënde ↗
                  </a>
                )}
                <button
                  onClick={publishSite}
                  disabled={publishing || !studentInfo.id}
                  className="flex items-center gap-1.5 bg-primary hover:opacity-90 text-white text-xs font-bold px-4 py-2 rounded-lg transition-all disabled:opacity-50"
                >
                  <UploadIcon /> {publishing ? 'Duke publikuar...' : hasPublishedSite ? 'Ripublikо' : 'Publiko'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* SQL Tab */}
        {activeTab === 'sql' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="space-y-2">
              <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-3">Shembuj</p>
              {sqlQueries.map((q) => (
                <button
                  key={q.id}
                  onClick={() => { setSelectedQuery(q.id); setSqlCode(q.query); setSqlResult(null); setSqlError(null); }}
                  className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-all flex items-center justify-between"
                  style={
                    selectedQuery === q.id
                      ? { background: 'rgba(59,130,246,0.15)', color: 'var(--accent)', border: '1px solid rgba(59,130,246,0.3)' }
                      : { background: 'var(--secondary)', color: 'var(--muted-foreground)', border: '1px solid var(--border)' }
                  }
                >
                  {q.label}
                  <ChevronRightIcon />
                </button>
              ))}
            </div>
            <div className="lg:col-span-2 space-y-4">
              <div className="card-elevated rounded-xl overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3 border-b border-border" style={{ background: 'var(--secondary)' }}>
                  <span className="text-sm font-bold text-foreground flex items-center gap-2">
                    <DatabaseIcon /> SQL Editor
                  </span>
                  <button
                    onClick={runSql}
                    className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors"
                  >
                    <PlayIcon size={12} /> Ekzekuto
                  </button>
                </div>
                <textarea
                  value={sqlCode}
                  onChange={(e) => setSqlCode(e.target.value)}
                  className="w-full h-40 bg-[#0d0b1a] text-green-400 font-mono text-sm p-4 resize-none focus:outline-none scrollbar-thin"
                  spellCheck={false}
                />
              </div>
              {sqlError && (
                <div
                  className="rounded-xl p-4 text-sm"
                  style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)', color: '#f87171' }}
                >
                  {sqlError}
                </div>
              )}
              {sqlResult && sqlResult.length === 0 && (
                <div
                  className="rounded-xl p-4 text-sm text-center"
                  style={{ background: 'var(--secondary)', color: 'var(--muted-foreground)' }}
                >
                  Pyetja u ekzekutua me sukses, por s&apos;u gjet asnjë rresht.
                </div>
              )}
              {sqlResult && sqlResult.length > 0 && (
                <div className="card-elevated rounded-xl overflow-hidden">
                  <div className="px-4 py-3 border-b border-border" style={{ background: 'var(--secondary)' }}>
                    <span className="text-sm font-bold text-foreground">Rezultati ({sqlResult.length} rreshta)</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border">
                          {Object.keys(sqlResult[0]).map((k) => (
                            <th key={k} className="text-left px-4 py-2 text-xs font-bold text-muted-foreground uppercase">{k}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {sqlResult.map((row, i) => (
                          <tr key={i} className="border-b border-border/50 hover:bg-white/5">
                            {Object.values(row).map((v, j) => (
                              <td key={j} className="px-4 py-2 text-foreground font-tabular">{String(v)}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Network Tab */}
        {activeTab === 'network' && (
          <>
            {labsLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="card-elevated rounded-xl p-5 h-48 animate-pulse" style={{ background: 'var(--secondary)' }} />
                ))}
              </div>
            ) : labs.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-12">Ende s'ka laboratorë të publikuar.</p>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {labs.map((lab) => {
                  const done = completedLabIds.has(lab.id);
                  const diffStyle = difficultyStyle[lab.difficulty] ?? difficultyStyle.Fillestar;
                  const labTasks = tasksFor(lab.id);

                  return (
                    <div
                      key={lab.id}
                      className="card-elevated rounded-xl p-5"
                      style={done ? { borderColor: 'rgba(34,197,94,0.4)' } : undefined}
                    >
                      <div className="text-3xl mb-3">{lab.icon}</div>
                      <h3 className="font-bold text-foreground mb-1">{lab.title}</h3>
                      <p className="text-xs text-muted-foreground mb-4 leading-relaxed">{lab.description}</p>
                      <div className="flex items-center justify-between mb-3">
                        <span
                          className="text-xs px-2 py-0.5 rounded-full font-semibold"
                          style={{ background: diffStyle.bg, color: diffStyle.text }}
                        >
                          {lab.difficulty}
                        </span>
                        <span className="text-xs font-bold" style={{ color: '#fbbf24' }}>+{lab.xp_value} XP</span>
                      </div>

                      {labTasks.length > 0 ? (
                        // ── Workflow i ri: detyra individuale me foto ─────────────
                        <div className="space-y-3 pt-1 border-t border-border">
                          {labTasks.map((task) => {
                            const sub = latestSubmissionFor(task.id);
                            const isUploading = uploadingTaskId === task.id;

                            return (
                              <div key={task.id} className="pt-3">
                                <div className="flex items-start justify-between gap-2 mb-1.5">
                                  <p className="text-xs font-semibold text-foreground leading-snug">{task.title}</p>
                                  <span className="text-[10px] font-bold flex-shrink-0" style={{ color: '#fbbf24' }}>
                                    +{task.xp_value} XP
                                  </span>
                                </div>

                                {!sub && (
                                  <>
                                    <input
                                      ref={(el) => { fileInputRefs.current[task.id] = el; }}
                                      type="file"
                                      accept="image/*"
                                      className="hidden"
                                      onChange={(e) => {
                                        const file = e.target.files?.[0];
                                        if (file) handleUploadPhoto(task, file);
                                        e.target.value = '';
                                      }}
                                    />
                                    <button
                                      onClick={() => fileInputRefs.current[task.id]?.click()}
                                      disabled={isUploading || !studentInfo.id}
                                      className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-bold transition-all disabled:opacity-50"
                                      style={{ background: '#2563eb', color: 'white' }}
                                    >
                                      <CameraIcon /> {isUploading ? 'Duke dërguar...' : 'Dërgo Foto'}
                                    </button>
                                  </>
                                )}

                                {sub && sub.status === 'pending' && (
                                  <div
                                    className="flex items-center gap-2 py-1.5 px-2.5 rounded-lg text-xs font-semibold"
                                    style={{ background: 'rgba(245,158,11,0.1)', color: '#fbbf24' }}
                                  >
                                    ⏳ Në pritje të aprovimit
                                  </div>
                                )}

                                {sub && sub.status === 'approved' && (
                                  <div
                                    className="flex items-center gap-2 py-1.5 px-2.5 rounded-lg text-xs font-semibold"
                                    style={{ background: 'rgba(34,197,94,0.1)', color: '#4ade80' }}
                                  >
                                    ✓ Aprovuar — mora +{task.xp_value} XP
                                  </div>
                                )}

                                {sub && sub.status === 'rejected' && (
                                  <div className="space-y-1.5">
                                    <div
                                      className="flex items-center gap-2 py-1.5 px-2.5 rounded-lg text-xs font-semibold"
                                      style={{ background: 'rgba(239,68,68,0.1)', color: '#f87171' }}
                                    >
                                      ✕ Refuzuar — provo sërish
                                    </div>
                                    <input
                                      ref={(el) => { fileInputRefs.current[task.id] = el; }}
                                      type="file"
                                      accept="image/*"
                                      className="hidden"
                                      onChange={(e) => {
                                        const file = e.target.files?.[0];
                                        if (file) handleUploadPhoto(task, file);
                                        e.target.value = '';
                                      }}
                                    />
                                    <button
                                      onClick={() => fileInputRefs.current[task.id]?.click()}
                                      disabled={isUploading || !studentInfo.id}
                                      className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-bold transition-all disabled:opacity-50"
                                      style={{ background: '#2563eb', color: 'white' }}
                                    >
                                      <CameraIcon /> {isUploading ? 'Duke dërguar...' : 'Dërgo Sërish'}
                                    </button>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        // ── Rasti i vjetër: laborator pa detyra — buton i vetëm ──────
                        <button
                          onClick={() => completeLab(lab)}
                          disabled={done}
                          className="w-full py-2 rounded-lg text-xs font-bold transition-all"
                          style={
                            done
                              ? { background: 'rgba(34,197,94,0.15)', color: '#4ade80', border: '1px solid rgba(34,197,94,0.3)' }
                              : { background: '#2563eb', color: 'white' }
                          }
                        >
                          {done ? '✓ Përfunduar' : 'Fillo Laboratorin'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </AppLayout>
  );
}