'use client';

import React, { useEffect, useState, useCallback } from 'react';
import AppLayout from '@/components/ui/AppLayout';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabase';

interface Lab {
  id: string;
  title: string;
  description: string;
  icon: string;
  difficulty: string;
  xp_value: number;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

interface LabTask {
  id: string;
  lab_id: string;
  title: string;
  xp_value: number;
  created_at: string;
}

interface LabSubmission {
  id: string;
  task_id: string;
  student_name: string;
  photo_url: string;
  status: 'pending' | 'approved' | 'rejected';
  submitted_at: string;
  reviewed_at: string | null;
}

const DIFFICULTIES = ['Fillestar', 'Mesatar', 'Avancuar'];
const DEFAULT_ICON = '🌐';
const DEFAULT_XP = 50;

const diffStyle: Record<string, { bg: string; text: string }> = {
  Fillestar: { bg: 'rgba(34,197,94,0.1)', text: '#4ade80' },
  Mesatar: { bg: 'rgba(245,158,11,0.1)', text: '#fbbf24' },
  Avancuar: { bg: 'rgba(239,68,68,0.1)', text: '#f87171' },
};

const monthsAL = ['Jan', 'Shk', 'Mar', 'Pri', 'Maj', 'Qer', 'Kor', 'Gush', 'Sht', 'Tet', 'Nën', 'Dhj'];
const formatDate = (iso: string) => {
  const d = new Date(iso);
  return `${d.getDate()} ${monthsAL[d.getMonth()]} ${d.getFullYear()}`;
};

export default function AdminLabsPage() {
  const [labs, setLabs] = useState<Lab[]>([]);
  const [tasks, setTasks] = useState<LabTask[]>([]);
  const [submissions, setSubmissions] = useState<LabSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [expandedLabId, setExpandedLabId] = useState<string | null>(null);

  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newIcon, setNewIcon] = useState(DEFAULT_ICON);
  const [newDifficulty, setNewDifficulty] = useState('Fillestar');
  const [newXp, setNewXp] = useState(String(DEFAULT_XP));

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editIcon, setEditIcon] = useState(DEFAULT_ICON);
  const [editDifficulty, setEditDifficulty] = useState('Fillestar');
  const [editXp, setEditXp] = useState(String(DEFAULT_XP));

  // ── Task creation state (per lab) ─────────────────────────────────────────
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskXp, setNewTaskXp] = useState('10');
  const [addingTaskForLab, setAddingTaskForLab] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);

    const { data: labsData, error: labsError } = await supabase
      .from('labs')
      .select('*')
      .order('created_at', { ascending: false });
    if (labsError) toast.error('Gabim gjatë ngarkimit të laboratorëve');

    const { data: tasksData, error: tasksError } = await supabase
      .from('lab_tasks')
      .select('*')
      .order('created_at', { ascending: true });
    if (tasksError) toast.error('Gabim gjatë ngarkimit të detyrave');

    const { data: subsData, error: subsError } = await supabase
      .from('lab_submissions')
      .select('*')
      .order('submitted_at', { ascending: false });
    if (subsError) toast.error('Gabim gjatë ngarkimit të submetimeve');

    setLabs(labsData ?? []);
    setTasks(tasksData ?? []);
    setSubmissions(subsData ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  // ── Lab CRUD (unchanged logic) ──────────────────────────────────────────────
  const resetAddForm = () => {
    setNewTitle('');
    setNewDesc('');
    setNewIcon(DEFAULT_ICON);
    setNewDifficulty('Fillestar');
    setNewXp(String(DEFAULT_XP));
  };

  const handleAdd = async () => {
    if (!newTitle.trim() || !newDesc.trim()) {
      toast.error('Titulli dhe përshkrimi janë të detyrueshëm');
      return;
    }
    const xpNum = parseInt(newXp, 10);
    if (isNaN(xpNum) || xpNum < 0) {
      toast.error('XP duhet të jetë numër 0 ose më i madh');
      return;
    }

    const { data, error } = await supabase
      .from('labs')
      .insert({
        title: newTitle.trim(),
        description: newDesc.trim(),
        icon: newIcon.trim() || DEFAULT_ICON,
        difficulty: newDifficulty,
        xp_value: xpNum,
        is_published: false,
      })
      .select()
      .single();

    if (error || !data) {
      toast.error('Gabim gjatë shtimit të laboratorit: ' + (error?.message ?? 'e panjohur'));
      console.error('Insert lab error:', error);
      return;
    }

    setLabs((prev) => [data, ...prev]);
    toast.success(`Laboratori "${newTitle}" u shtua si draft`);
    resetAddForm();
    setShowAddForm(false);
  };

  const handleTogglePublish = async (lab: Lab) => {
    const { data, error } = await supabase
      .from('labs')
      .update({ is_published: !lab.is_published, updated_at: new Date().toISOString() })
      .eq('id', lab.id)
      .select()
      .single();

    if (error || !data) {
      toast.error('Gabim gjatë ndryshimit të statusit');
      return;
    }
    setLabs((prev) => prev.map((l) => (l.id === lab.id ? data : l)));
    toast.success(data.is_published ? `"${lab.title}" u publikua` : `"${lab.title}" u çpublikua`);
  };

  const handleDelete = async (lab: Lab) => {
    const { error } = await supabase.from('labs').delete().eq('id', lab.id);
    if (error) {
      toast.error('Gabim gjatë fshirjes');
      return;
    }
    setLabs((prev) => prev.filter((l) => l.id !== lab.id));
    toast.error(`"${lab.title}" u fshi`);
  };

  const startEdit = (lab: Lab) => {
    setEditingId(lab.id);
    setEditTitle(lab.title);
    setEditDesc(lab.description);
    setEditIcon(lab.icon);
    setEditDifficulty(lab.difficulty);
    setEditXp(String(lab.xp_value));
  };

  const handleSaveEdit = async (lab: Lab) => {
    if (!editTitle.trim() || !editDesc.trim()) {
      toast.error('Titulli dhe përshkrimi janë të detyrueshëm');
      return;
    }
    const xpNum = parseInt(editXp, 10);
    if (isNaN(xpNum) || xpNum < 0) {
      toast.error('XP duhet të jetë numër 0 ose më i madh');
      return;
    }

    const { data, error } = await supabase
      .from('labs')
      .update({
        title: editTitle.trim(),
        description: editDesc.trim(),
        icon: editIcon.trim() || DEFAULT_ICON,
        difficulty: editDifficulty,
        xp_value: xpNum,
        updated_at: new Date().toISOString(),
      })
      .eq('id', lab.id)
      .select()
      .single();

    if (error || !data) {
      toast.error('Gabim gjatë ruajtjes');
      return;
    }
    setLabs((prev) => prev.map((l) => (l.id === lab.id ? data : l)));
    toast.success('Ndryshimet u ruajtën');
    setEditingId(null);
  };

  // ── Task CRUD ────────────────────────────────────────────────────────────────
  const handleAddTask = async (labId: string) => {
    if (!newTaskTitle.trim()) {
      toast.error('Titulli i detyrës është i detyrueshëm');
      return;
    }
    const xpNum = parseInt(newTaskXp, 10);
    if (isNaN(xpNum) || xpNum < 0) {
      toast.error('XP duhet të jetë numër 0 ose më i madh');
      return;
    }

    const { data, error } = await supabase
      .from('lab_tasks')
      .insert({ lab_id: labId, title: newTaskTitle.trim(), xp_value: xpNum })
      .select()
      .single();

    if (error || !data) {
      toast.error('Gabim gjatë shtimit të detyrës: ' + error?.message);
      return;
    }

    setTasks((prev) => [...prev, data]);
    toast.success(`Detyra "${newTaskTitle}" u shtua`);
    setNewTaskTitle('');
    setNewTaskXp('10');
    setAddingTaskForLab(null);
  };

  const handleDeleteTask = async (task: LabTask) => {
    if (!confirm(`Fshi detyrën "${task.title}"? Kjo do t'i fshijë edhe submetimet e lidhura.`)) return;
    const { error } = await supabase.from('lab_tasks').delete().eq('id', task.id);
    if (error) {
      toast.error('Gabim gjatë fshirjes: ' + error.message);
      return;
    }
    setTasks((prev) => prev.filter((t) => t.id !== task.id));
    setSubmissions((prev) => prev.filter((s) => s.task_id !== task.id));
    toast.success('Detyra u fshi');
  };

  // ── Submission review: approve auto-awards XP, reject just marks it ─────────
  const handleApprove = async (sub: LabSubmission, task: LabTask) => {
    const nowIso = new Date().toISOString();

    const { error: subError } = await supabase
      .from('lab_submissions')
      .update({ status: 'approved', reviewed_at: nowIso })
      .eq('id', sub.id);

    if (subError) {
      toast.error('Gabim gjatë aprovimit: ' + subError.message);
      return;
    }

    // Gjej studentin (me emrin, njësoj si te quiz_attempts) dhe jepi XP-në
    const { data: student, error: studentError } = await supabase
      .from('students')
      .select('id, xp')
      .eq('full_name', sub.student_name)
      .single();

    if (studentError || !student) {
      toast.error(`Submetimi u aprovua, por s'u gjet studenti "${sub.student_name}" për t'i dhënë XP.`);
    } else {
      const { error: xpError } = await supabase
        .from('students')
        .update({ xp: (student.xp ?? 0) + task.xp_value })
        .eq('id', student.id);

      if (xpError) {
        toast.error('Submetimi u aprovua, por XP s\'u shtua: ' + xpError.message);
      } else {
        // Ruaj edhe në xp_log, që leaderboard-i javor/mujor ta llogarisë saktë
        const { error: logError } = await supabase
          .from('xp_log')
          .insert({ student_id: student.id, amount: task.xp_value, source: 'lab' });
        if (logError) console.error('xp_log insert failed:', logError.message);

        toast.success(`Aprovuar! ${sub.student_name} mori +${task.xp_value} XP`);
      }
    }

    setSubmissions((prev) =>
      prev.map((s) => (s.id === sub.id ? { ...s, status: 'approved', reviewed_at: nowIso } : s))
    );
  };

  const handleReject = async (sub: LabSubmission) => {
    const nowIso = new Date().toISOString();
    const { error } = await supabase
      .from('lab_submissions')
      .update({ status: 'rejected', reviewed_at: nowIso })
      .eq('id', sub.id);

    if (error) {
      toast.error('Gabim gjatë refuzimit: ' + error.message);
      return;
    }

    setSubmissions((prev) =>
      prev.map((s) => (s.id === sub.id ? { ...s, status: 'rejected', reviewed_at: nowIso } : s))
    );
    toast('Submetimi u refuzua', { icon: '✕' });
  };

  const tasksFor = (labId: string) => tasks.filter((t) => t.lab_id === labId);
  const submissionsFor = (taskId: string) => submissions.filter((s) => s.task_id === taskId);
  const pendingCountFor = (labId: string) =>
    tasksFor(labId).reduce((sum, t) => sum + submissionsFor(t.id).filter((s) => s.status === 'pending').length, 0);

  const totalPublished = labs.filter((l) => l.is_published).length;
  const totalDraft = labs.filter((l) => !l.is_published).length;
  const totalPending = submissions.filter((s) => s.status === 'pending').length;

  return (
    <AppLayout role="admin" userName="Msc. Erion Hoxha" userLevel="Pro" userPoints={0}>
      <div className="p-6 max-w-5xl mx-auto">
        <div className="mb-8 flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Laboratorët e Rrjetit</h1>
            <p className="text-sm text-muted-foreground mt-1">Menaxho laboratorët, detyrat, dhe aprovo submetimet</p>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground flex-shrink-0">
            <span className="px-2 py-1 rounded-md" style={{ background: 'rgba(34,197,94,0.1)', color: '#4ade80' }}>
              {totalPublished} publikuar
            </span>
            <span className="px-2 py-1 rounded-md" style={{ background: 'rgba(245,158,11,0.1)', color: '#fbbf24' }}>
              {totalDraft} draft
            </span>
            {totalPending > 0 && (
              <span className="px-2 py-1 rounded-md font-semibold" style={{ background: 'rgba(239,68,68,0.15)', color: '#f87171' }}>
                {totalPending} për review
              </span>
            )}
          </div>
        </div>

        {/* Add lab form toggle */}
        {!showAddForm ? (
          <button
            onClick={() => setShowAddForm(true)}
            className="mb-6 px-5 py-2.5 rounded-lg font-semibold text-sm text-white bg-blue-600 hover:bg-blue-500 shadow-md shadow-blue-950/40 transition-colors"
          >
            + Shto Laborator të Ri
          </button>
        ) : (
          <div className="card-elevated rounded-xl p-5 mb-6 flex flex-col gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-[80px_1fr_140px_100px] gap-3">
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1.5">Ikonë</label>
                <input
                  type="text"
                  value={newIcon}
                  onChange={(e) => setNewIcon(e.target.value)}
                  className="input-field w-full text-sm text-center"
                  placeholder="🌐"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1.5">Titulli</label>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="input-field w-full text-sm"
                  placeholder="p.sh. Adresimi IP"
                  autoFocus
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1.5">Vështirësia</label>
                <select
                  value={newDifficulty}
                  onChange={(e) => setNewDifficulty(e.target.value)}
                  className="input-field w-full text-sm cursor-pointer"
                >
                  {DIFFICULTIES.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1.5">XP</label>
                <input
                  type="number"
                  min={0}
                  value={newXp}
                  onChange={(e) => setNewXp(e.target.value)}
                  className="input-field w-full text-sm"
                  placeholder="50"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1.5">Përshkrimi</label>
              <textarea
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                className="input-field w-full text-sm min-h-[70px]"
                placeholder="Përshkrim i shkurtër i laboratorit..."
              />
            </div>
            <div className="flex gap-2 pt-1">
              <button onClick={handleAdd} className="btn-primary px-5 py-2.5 text-sm font-semibold rounded-lg">
                Shto Laboratorin
              </button>
              <button
                onClick={() => { setShowAddForm(false); resetAddForm(); }}
                className="btn-secondary px-5 py-2.5 text-sm font-semibold rounded-lg"
              >
                Anulo
              </button>
            </div>
          </div>
        )}

        {loading ? (
          <div className="text-sm text-muted-foreground">Duke ngarkuar laboratorët...</div>
        ) : labs.length === 0 ? (
          <div className="card-elevated rounded-xl p-8 text-center text-sm text-muted-foreground">
            Ende s'ka laboratorë. Shto të parin me butonin sipër.
          </div>
        ) : (
          <div className="space-y-3">
            {labs.map((lab) => {
              const labTasks = tasksFor(lab.id);
              const pendingCount = pendingCountFor(lab.id);
              const isExpanded = expandedLabId === lab.id;

              return (
                <div key={lab.id} className="card-elevated rounded-xl p-5">
                  {editingId === lab.id ? (
                    <div className="flex flex-col gap-3">
                      <div className="grid grid-cols-1 sm:grid-cols-[80px_1fr_140px_100px] gap-3">
                        <div>
                          <label className="block text-xs font-medium text-muted-foreground mb-1.5">Ikonë</label>
                          <input
                            type="text"
                            value={editIcon}
                            onChange={(e) => setEditIcon(e.target.value)}
                            className="input-field w-full text-sm text-center"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-muted-foreground mb-1.5">Titulli</label>
                          <input
                            type="text"
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            className="input-field w-full text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-muted-foreground mb-1.5">Vështirësia</label>
                          <select
                            value={editDifficulty}
                            onChange={(e) => setEditDifficulty(e.target.value)}
                            className="input-field w-full text-sm cursor-pointer"
                          >
                            {DIFFICULTIES.map((d) => (
                              <option key={d} value={d}>{d}</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-muted-foreground mb-1.5">XP</label>
                          <input
                            type="number"
                            min={0}
                            value={editXp}
                            onChange={(e) => setEditXp(e.target.value)}
                            className="input-field w-full text-sm"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-muted-foreground mb-1.5">Përshkrimi</label>
                        <textarea
                          value={editDesc}
                          onChange={(e) => setEditDesc(e.target.value)}
                          className="input-field w-full text-sm min-h-[70px]"
                        />
                      </div>
                      <div className="flex gap-2">
                        <button onClick={() => handleSaveEdit(lab)} className="btn-primary px-4 py-2 text-xs font-semibold rounded-lg">
                          Ruaj
                        </button>
                        <button onClick={() => setEditingId(null)} className="btn-secondary px-4 py-2 text-xs font-semibold rounded-lg">
                          Anulo
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-start gap-4 flex-wrap">
                        <span className="text-2xl flex-shrink-0">{lab.icon}</span>
                        <div className="flex-1 min-w-[180px]">
                          <p className="text-sm font-bold text-foreground">{lab.title}</p>
                          <p className="text-xs text-muted-foreground mt-0.5">{lab.description}</p>
                          <p className="text-xs text-muted-foreground mt-1">Përditësuar: {formatDate(lab.updated_at)}</p>
                        </div>
                        <span
                          className="text-xs font-semibold px-2 py-0.5 rounded-md flex-shrink-0"
                          style={{
                            background: (diffStyle[lab.difficulty] ?? diffStyle.Fillestar).bg,
                            color: (diffStyle[lab.difficulty] ?? diffStyle.Fillestar).text,
                          }}
                        >
                          {lab.difficulty}
                        </span>
                        <span
                          className="text-xs font-semibold px-2 py-0.5 rounded-md flex-shrink-0"
                          style={{ background: 'rgba(59,130,246,0.1)', color: 'var(--accent)' }}
                        >
                          +{lab.xp_value} XP
                        </span>
                        <span className={`text-xs font-semibold px-2 py-0.5 rounded-md flex-shrink-0 ${lab.is_published ? 'status-approved' : 'status-pending'}`}>
                          {lab.is_published ? 'Publikuar' : 'Draft'}
                        </span>
                        <div className="flex items-center gap-1 flex-shrink-0 ml-auto">
                          <button
                            title="Modifiko"
                            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-white/10 transition-all"
                            onClick={() => startEdit(lab)}
                          >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                            </svg>
                          </button>
                          <button
                            title={lab.is_published ? 'Çpubliko' : 'Publiko'}
                            className="p-1.5 rounded-lg text-muted-foreground hover:text-accent hover:bg-primary/10 transition-all"
                            onClick={() => handleTogglePublish(lab)}
                          >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              {lab.is_published
                                ? <><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" /><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" /><line x1="1" y1="1" x2="23" y2="23" /></>
                                : <><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></>
                              }
                            </svg>
                          </button>
                          <button
                            title="Fshi"
                            className="p-1.5 rounded-lg text-muted-foreground hover:text-negative hover:bg-negative/10 transition-all"
                            onClick={() => handleDelete(lab)}
                          >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <polyline points="3 6 5 6 21 6" />
                              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                              <path d="M10 11v6M14 11v6" />
                            </svg>
                          </button>
                        </div>
                      </div>

                      {/* Toggle: Detyrat & Submetimet */}
                      <button
                        onClick={() => setExpandedLabId(isExpanded ? null : lab.id)}
                        className="mt-3 flex items-center gap-2 text-xs font-semibold text-accent hover:underline"
                      >
                        <svg
                          width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
                          style={{ transform: isExpanded ? 'rotate(90deg)' : 'rotate(0deg)', transition: 'transform 150ms' }}
                        >
                          <polyline points="9 18 15 12 9 6" />
                        </svg>
                        Detyrat ({labTasks.length})
                        {pendingCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full text-[10px]" style={{ background: 'rgba(239,68,68,0.15)', color: '#f87171' }}>
                            {pendingCount} për review
                          </span>
                        )}
                      </button>

                      {isExpanded && (
                        <div className="mt-4 space-y-3">
                          {labTasks.map((task) => {
                            const taskSubs = submissionsFor(task.id);
                            const pending = taskSubs.filter((s) => s.status === 'pending');
                            const reviewed = taskSubs.filter((s) => s.status !== 'pending');
                            const approvedCount = reviewed.filter((s) => s.status === 'approved').length;
                            const rejectedCount = reviewed.filter((s) => s.status === 'rejected').length;

                            return (
                              <div
                                key={task.id}
                                className="rounded-xl overflow-hidden"
                                style={{ background: 'var(--secondary)', border: '1px solid var(--border)' }}
                              >
                                <div className="flex items-center gap-3 px-4 py-3 flex-wrap">
                                  <p className="text-sm font-semibold text-foreground flex-1 min-w-[160px]">{task.title}</p>
                                  <span
                                    className="text-[11px] font-bold px-2 py-0.5 rounded-full flex-shrink-0"
                                    style={{ background: 'rgba(59,130,246,0.12)', color: 'var(--accent)' }}
                                  >
                                    +{task.xp_value} XP
                                  </span>
                                  {(approvedCount > 0 || rejectedCount > 0) && (
                                    <div className="flex items-center gap-1.5 flex-shrink-0">
                                      {approvedCount > 0 && (
                                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full" style={{ background: 'rgba(16,185,129,0.12)', color: '#34d399' }}>
                                          ✓ {approvedCount}
                                        </span>
                                      )}
                                      {rejectedCount > 0 && (
                                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full" style={{ background: 'rgba(244,63,94,0.12)', color: '#fb7185' }}>
                                          ✕ {rejectedCount}
                                        </span>
                                      )}
                                    </div>
                                  )}
                                  <button
                                    onClick={() => handleDeleteTask(task)}
                                    title="Fshi detyrën"
                                    className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-negative hover:bg-negative/10 transition-all flex-shrink-0"
                                  >
                                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                      <polyline points="3 6 5 6 21 6" />
                                      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                                      <path d="M10 11v6M14 11v6" />
                                    </svg>
                                  </button>
                                </div>

                                {/* Pending submissions — needs review */}
                                {pending.length > 0 && (
                                  <div className="px-4 pb-4 pt-1 space-y-2 border-t border-border">
                                    {pending.map((sub) => (
                                      <div
                                        key={sub.id}
                                        className="flex items-center gap-3 p-3 mt-2 rounded-lg"
                                        style={{ background: 'var(--card)', border: '1px solid rgba(251,191,36,0.25)' }}
                                      >
                                        <a href={sub.photo_url} target="_blank" rel="noopener noreferrer" className="flex-shrink-0">
                                          <img
                                            src={sub.photo_url}
                                            alt="submission"
                                            className="w-16 h-16 rounded-lg object-cover shadow-sm"
                                            style={{ border: '1px solid var(--border)' }}
                                          />
                                        </a>
                                        <div className="flex-1 min-w-0">
                                          <p className="text-sm font-semibold text-foreground truncate">{sub.student_name}</p>
                                          <p className="text-[11px] text-muted-foreground mt-0.5">
                                            ⏳ Dërguar: {formatDate(sub.submitted_at)}
                                          </p>
                                        </div>
                                        <div className="flex items-center gap-2 flex-shrink-0">
                                          <button
                                            onClick={() => handleApprove(sub, task)}
                                            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all"
                                            style={{ background: 'rgba(16,185,129,0.12)', color: '#34d399', border: '1px solid rgba(16,185,129,0.3)' }}
                                            onMouseEnter={(e) => { e.currentTarget.style.background = '#10b981'; e.currentTarget.style.color = 'white'; }}
                                            onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(16,185,129,0.12)'; e.currentTarget.style.color = '#34d399'; }}
                                          >
                                            ✓ Aprovo
                                          </button>
                                          <button
                                            onClick={() => handleReject(sub)}
                                            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all"
                                            style={{ background: 'rgba(244,63,94,0.10)', color: '#fb7185', border: '1px solid rgba(244,63,94,0.25)' }}
                                            onMouseEnter={(e) => { e.currentTarget.style.background = '#e11d48'; e.currentTarget.style.color = 'white'; }}
                                            onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(244,63,94,0.10)'; e.currentTarget.style.color = '#fb7185'; }}
                                          >
                                            ✕ Refuzo
                                          </button>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                )}

                                {pending.length === 0 && reviewed.length === 0 && (
                                  <p className="text-[11px] text-muted-foreground px-4 pb-3 pt-1 border-t border-border">
                                    Ende s'ka submetime
                                  </p>
                                )}

                                {/* Submetimet e shqyrtuara — historia e aprovimeve/refuzimeve */}
                                {reviewed.length > 0 && (
                                  <div className={`px-4 pb-4 pt-1 space-y-2 ${pending.length > 0 ? '' : 'border-t border-border'}`}>
                                    <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide pt-1">
                                      Të shqyrtuara ({reviewed.length})
                                    </p>
                                    {reviewed
                                      .slice()
                                      .sort((a, b) => (b.reviewed_at ?? '').localeCompare(a.reviewed_at ?? ''))
                                      .map((sub) => {
                                        const isApproved = sub.status === 'approved';
                                        return (
                                          <div
                                            key={sub.id}
                                            className="flex items-center gap-3 p-3 rounded-lg"
                                            style={{
                                              background: 'var(--card)',
                                              border: `1px solid ${isApproved ? 'rgba(16,185,129,0.2)' : 'rgba(244,63,94,0.2)'}`,
                                            }}
                                          >
                                            <a href={sub.photo_url} target="_blank" rel="noopener noreferrer" className="flex-shrink-0">
                                              <img
                                                src={sub.photo_url}
                                                alt="submission"
                                                className="w-12 h-12 rounded-lg object-cover"
                                                style={{ border: '1px solid var(--border)', opacity: 0.85 }}
                                              />
                                            </a>
                                            <div className="flex-1 min-w-0">
                                              <p className="text-sm font-medium text-foreground truncate">{sub.student_name}</p>
                                              <p className="text-[11px] text-muted-foreground mt-0.5">
                                                {sub.reviewed_at ? `Shqyrtuar: ${formatDate(sub.reviewed_at)}` : ''}
                                              </p>
                                            </div>
                                            <span
                                              className="text-[11px] font-semibold px-2.5 py-1 rounded-full flex-shrink-0"
                                              style={
                                                isApproved
                                                  ? { background: 'rgba(16,185,129,0.12)', color: '#34d399' }
                                                  : { background: 'rgba(244,63,94,0.12)', color: '#fb7185' }
                                              }
                                            >
                                              {isApproved ? '✓ Aprovuar' : '✕ Refuzuar'}
                                            </span>
                                          </div>
                                        );
                                      })}
                                  </div>
                                )}
                              </div>
                            );
                          })}

                          {/* Add task form */}
                          {addingTaskForLab === lab.id ? (
                            <div className="rounded-xl p-4" style={{ background: 'var(--secondary)', border: '1px solid var(--border)' }}>
                              <div className="flex flex-col sm:flex-row gap-2.5">
                                <input
                                  type="text"
                                  value={newTaskTitle}
                                  onChange={(e) => setNewTaskTitle(e.target.value)}
                                  placeholder='p.sh. "Shkruaj ipconfig në CMD dhe dërgo screenshot"'
                                  className="input-field flex-1 text-sm"
                                  autoFocus
                                />
                                <input
                                  type="number"
                                  min={0}
                                  value={newTaskXp}
                                  onChange={(e) => setNewTaskXp(e.target.value)}
                                  className="input-field w-full sm:w-24 text-sm"
                                  placeholder="XP"
                                />
                              </div>
                              <div className="flex gap-2 mt-3">
                                <button onClick={() => handleAddTask(lab.id)} className="btn-primary px-4 py-2 text-xs font-semibold rounded-lg">
                                  Shto Detyrën
                                </button>
                                <button
                                  onClick={() => { setAddingTaskForLab(null); setNewTaskTitle(''); setNewTaskXp('10'); }}
                                  className="btn-secondary px-4 py-2 text-xs font-semibold rounded-lg"
                                >
                                  Anulo
                                </button>
                              </div>
                            </div>
                          ) : (
                            <button
                              onClick={() => setAddingTaskForLab(lab.id)}
                              className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-semibold text-accent transition-colors"
                              style={{ background: 'rgba(59,130,246,0.06)', border: '1px dashed rgba(59,130,246,0.3)' }}
                            >
                              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                <line x1="12" y1="5" x2="12" y2="19" />
                                <line x1="5" y1="12" x2="19" y2="12" />
                              </svg>
                              Shto Detyrë të Re
                            </button>
                          )}
                        </div>
                      )}
                    </>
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