'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { toast } from 'sonner';
import AppLayout from '@/components/ui/AppLayout';

interface Announcement {
  id: string;
  title: string;
  message: string;
  category: string;
  target_type: string;
  student_id: string | null;
  created_at: string;
}

interface Student {
  id: string;
  full_name: string;
}

const CATEGORY_META: Record<string, { label: string; bg: string; border: string; text: string; dot: string }> = {
  success: { label: 'Sukses', bg: 'bg-green-500/10', border: 'border-green-500', text: 'text-green-400', dot: 'bg-green-400' },
  warning: { label: 'Kujdes', bg: 'bg-yellow-500/10', border: 'border-yellow-500', text: 'text-yellow-400', dot: 'bg-yellow-400' },
  fixed: { label: 'Fixuar', bg: 'bg-blue-500/10', border: 'border-blue-500', text: 'text-blue-400', dot: 'bg-blue-400' },
  info: { label: 'Info', bg: 'bg-gray-500/10', border: 'border-gray-500', text: 'text-gray-300', dot: 'bg-gray-400' },
};

function getCategoryMeta(cat: string) {
  return CATEGORY_META[cat] ?? CATEGORY_META.info;
}

function formatDate(iso: string) {
  try {
    return new Date(iso).toLocaleDateString('sq-AL', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export default function AnnouncementsManager() {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [filter, setFilter] = useState<string>('all');

  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [category, setCategory] = useState('info');
  const [targetType, setTargetType] = useState<'all' | 'individual'>('all');
  const [studentName, setStudentName] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [students, setStudents] = useState<Student[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [showStudentDropdown, setShowStudentDropdown] = useState(false);

  const fetchAnnouncements = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('announcements')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Gabim ne fetch:', error);
      toast.error('Gabim gjatë ngarkimit të njoftimeve');
    } else {
      setAnnouncements(data || []);
    }
    setLoading(false);
  };

  const fetchStudents = async () => {
    const { data, error } = await supabase
      .from('students')
      .select('id, full_name')
      .order('full_name', { ascending: true });

    if (error) {
      console.error('Gabim ne fetch studentesh:', error);
    } else {
      setStudents(data || []);
    }
  };

  useEffect(() => {
    fetchAnnouncements();
    fetchStudents();

    const channel = supabase
      .channel('admin-announcements')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'announcements' }, () => {
        fetchAnnouncements();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();

    if (targetType === 'individual' && !selectedStudentId) {
      toast.error('Zgjidh nxënësin nga lista, mos shkruaj vetëm emrin.');
      return;
    }

    setSubmitting(true);

    const { error } = await supabase.from('announcements').insert({
      title,
      message,
      category,
      target_type: targetType,
      student_id: targetType === 'individual' ? selectedStudentId : null,
    }).select();

    setSubmitting(false);

    if (error) {
      console.error('Gabim nga Supabase:', error);
      toast.error('Dështoi publikimi: ' + error.message);
    } else {
      toast.success('Njoftimi u publikua me sukses!');
      setTitle('');
      setMessage('');
      setStudentName('');
      setSelectedStudentId(null);
      setCategory('info');
      setTargetType('all');
      setShowForm(false);
      fetchAnnouncements();
    }
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from('announcements').delete().eq('id', id);
    if (error) {
      toast.error('Gabim gjatë fshirjes');
    } else {
      toast.success('Njoftimi u fshi');
      fetchAnnouncements();
    }
  };

  const stats = useMemo(() => {
    const total = announcements.length;
    const individual = announcements.filter((a) => a.target_type === 'individual').length;
    const byCategory = announcements.reduce<Record<string, number>>((acc, a) => {
      acc[a.category] = (acc[a.category] || 0) + 1;
      return acc;
    }, {});
    const last7Days = announcements.filter((a) => {
      const diff = Date.now() - new Date(a.created_at).getTime();
      return diff <= 7 * 24 * 60 * 60 * 1000;
    }).length;
    return { total, individual, byCategory, last7Days };
  }, [announcements]);

  const filteredAnnouncements = useMemo(() => {
    if (filter === 'all') return announcements;
    return announcements.filter((a) => a.category === filter);
  }, [announcements, filter]);

  const filteredStudents = useMemo(() => {
    const q = studentName.trim().toLowerCase();
    if (!q) return students.slice(0, 8);
    return students.filter((s) => s.full_name.toLowerCase().includes(q)).slice(0, 8);
  }, [students, studentName]);

  return (
    <AppLayout
      role="admin"
      userName="Msc. Erion Hoxha"
      userLevel="Pro"
      userPoints={0}
    >
    <div className="max-w-5xl mx-auto w-full px-4 sm:px-6 py-6">

      {/* Header */}
      <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Njoftimet</h2>
          <p className="text-sm text-muted-foreground">
            Menaxho njoftimet për nxënësit dhe stafin
          </p>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="flex items-center gap-2 shrink-0 px-5 py-2.5 rounded-lg font-semibold text-sm text-white bg-blue-600 hover:bg-blue-500 active:bg-blue-700 shadow-md shadow-blue-950/40 transition-colors"
        >
          {showForm ? 'Mbyll' : '+ Shto Njoftim'}
        </button>
      </div>

      {/* Statistika */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        <div className="card-elevated rounded-xl p-4">
          <p className="text-xs text-muted-foreground uppercase tracking-wide">Total</p>
          <p className="text-2xl font-bold text-foreground mt-1">{stats.total}</p>
        </div>
        <div className="card-elevated rounded-xl p-4">
          <p className="text-xs text-muted-foreground uppercase tracking-wide">Këtë javë</p>
          <p className="text-2xl font-bold text-foreground mt-1">{stats.last7Days}</p>
        </div>
        <div className="card-elevated rounded-xl p-4">
          <p className="text-xs text-muted-foreground uppercase tracking-wide">Individuale</p>
          <p className="text-2xl font-bold text-foreground mt-1">{stats.individual}</p>
        </div>
        <div className="card-elevated rounded-xl p-4">
          <p className="text-xs text-muted-foreground uppercase tracking-wide">Për të gjithë</p>
          <p className="text-2xl font-bold text-foreground mt-1">{stats.total - stats.individual}</p>
        </div>
      </div>

      {/* Formulari */}
      {showForm && (
        <form onSubmit={handlePublish} className="space-y-4 mb-6 p-5 card-elevated rounded-xl">
          <div className="flex flex-col sm:flex-row gap-4">
            <input
              type="text"
              placeholder="Titulli i njoftimit"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="input-field flex-1"
              required
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="input-field w-full sm:w-auto"
            >
              <option value="success">Sukses</option>
              <option value="warning">Kujdes</option>
              <option value="info">Info</option>
              <option value="fixed">Fixuar</option>
            </select>
          </div>

          <textarea
            placeholder="Përmbajtja e njoftimit..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="input-field w-full"
            rows={3}
            required
          />

          <div className="flex flex-col sm:flex-row gap-4 sm:items-center">
            <select
              value={targetType}
              onChange={(e) => {
                const val = e.target.value as 'all' | 'individual';
                setTargetType(val);
                if (val === 'all') {
                  setStudentName('');
                  setSelectedStudentId(null);
                }
              }}
              className="input-field w-full sm:w-auto"
            >
              <option value="all">Për të gjithë</option>
              <option value="individual">Për 1 nxënës</option>
            </select>

            {targetType === 'individual' && (
              <div className="relative flex-1">
                <input
                  type="text"
                  placeholder="Kërko nxënësin..."
                  value={studentName}
                  onChange={(e) => {
                    setStudentName(e.target.value);
                    setSelectedStudentId(null);
                    setShowStudentDropdown(true);
                  }}
                  onFocus={() => setShowStudentDropdown(true)}
                  onBlur={() => setTimeout(() => setShowStudentDropdown(false), 150)}
                  className={`input-field w-full ${selectedStudentId ? 'ring-1 ring-green-500' : ''}`}
                  autoComplete="off"
                  required
                />
                {showStudentDropdown && filteredStudents.length > 0 && (
                  <div className="absolute z-10 top-full left-0 right-0 mt-1 max-h-56 overflow-y-auto rounded-lg border border-border bg-background shadow-lg">
                    {filteredStudents.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          setStudentName(s.full_name);
                          setSelectedStudentId(s.id);
                          setShowStudentDropdown(false);
                        }}
                        className="w-full text-left px-3 py-2 text-sm text-foreground hover:bg-white/5 transition-colors"
                      >
                        {s.full_name}
                      </button>
                    ))}
                  </div>
                )}
                {showStudentDropdown && studentName && filteredStudents.length === 0 && (
                  <div className="absolute z-10 top-full left-0 right-0 mt-1 rounded-lg border border-border bg-background shadow-lg px-3 py-2 text-sm text-muted-foreground">
                    Asnjë nxënës nuk u gjet
                  </div>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="sm:ml-auto px-6 py-2.5 rounded-lg font-semibold text-sm text-white bg-blue-600 hover:bg-blue-500 active:bg-blue-700 shadow-md shadow-blue-950/40 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {submitting ? 'Duke publikuar...' : 'Publiko'}
            </button>
          </div>
        </form>
      )}

      {/* Filtrat sipas kategorisë */}
      <div className="flex flex-wrap gap-2 mb-4">
        <button
          onClick={() => setFilter('all')}
          className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
            filter === 'all'
              ? 'bg-foreground text-background border-foreground'
              : 'border-border text-muted-foreground hover:text-foreground'
          }`}
        >
          Të gjitha ({announcements.length})
        </button>
        {Object.entries(CATEGORY_META).map(([key, meta]) => (
          <button
            key={key}
            onClick={() => setFilter(key)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors flex items-center gap-1.5 ${
              filter === key
                ? `${meta.bg} ${meta.border} ${meta.text}`
                : 'border-border text-muted-foreground hover:text-foreground'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
            {meta.label} ({stats.byCategory[key] || 0})
          </button>
        ))}
      </div>

      {/* Lista e Njoftimeve */}
      {loading ? (
        <p className="text-center text-muted-foreground py-8">Duke ngarkuar...</p>
      ) : filteredAnnouncements.length === 0 ? (
        <p className="text-center text-muted-foreground py-8">Asnjë njoftim ende.</p>
      ) : (
        <div className="space-y-3">
          {filteredAnnouncements.map((ann) => {
            const meta = getCategoryMeta(ann.category);
            return (
              <div
                key={ann.id}
                className={`p-5 rounded-xl border-l-4 ${meta.bg} ${meta.border} flex justify-between items-start gap-4 hover:brightness-110 transition`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-3 mb-2 flex-wrap">
                    <span className={`text-xs font-bold uppercase tracking-wider ${meta.text}`}>
                      {meta.label}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {ann.target_type === 'all' ? 'Për të gjithë' : 'Individuale'}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {formatDate(ann.created_at)}
                    </span>
                  </div>
                  <h3 className="font-bold text-foreground break-words">{ann.title}</h3>
                  <p className="text-sm text-muted-foreground mt-1 break-words">{ann.message}</p>
                </div>
                <button
                  onClick={() => handleDelete(ann.id)}
                  className="text-muted-foreground hover:text-red-500 transition-colors shrink-0"
                  title="Fshi njoftimin"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                  </svg>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
    </AppLayout>
  );
}