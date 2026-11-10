'use client';

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabase';

interface StudentRow {
  id: string;
  fullName: string;
  email: string;
  classSection: string;
  status: 'active' | 'inactive';
  level: string;
  points: number;
  quizzesDone: number;
  lastActiveRaw: string | null; // Ndryshova këtë për të ruajtur datën origjinale
  joinDate: string;
}

type SortKey = 'fullName' | 'points' | 'quizzesDone' | 'lastActiveRaw';
type SortDir = 'asc' | 'desc';

const levelColors: Record<string, string> = {
  Beginner: 'badge-beginner',
  Intermediate: 'badge-intermediate',
  Advanced: 'badge-advanced',
  Pro: 'badge-pro',
};

const getLevel = (xp: number) => {
  if (xp >= 3000) return 'Advanced';
  if (xp >= 1500) return 'Intermediate';
  return 'Beginner';
};

const monthsSq = [
  'Jan', 'Shk', 'Mar', 'Pri', 'Maj', 'Qer',
  'Kor', 'Gus', 'Sht', 'Tet', 'Nën', 'Dhj',
];

function formatDateSq(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return `${d.getDate()} ${monthsSq[d.getMonth()]} ${d.getFullYear()}`;
}

// Funksioni i ri që llogarit sekondat/minutat/orët
function timeAgo(iso: string | null): string {
  if (!iso) return 'Asnjëherë';
  const date = new Date(iso);
  const now = new Date();
  const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (seconds < 10) return 'Tani';
  if (seconds < 60) return `${seconds} sekonda më parë`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} minuta më parë`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} orë më parë`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} ditë më parë`;
  
  // Nëse është më shumë se një javë, shfaq datën normale
  return `${date.getDate()} ${monthsSq[date.getMonth()]} ${date.getFullYear()}`;
}

export default function UserManagementTable() {
  const [allUsers, setAllUsers] = useState<StudentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [sectionFilter, setSectionFilter] = useState('all');
  const [sortKey, setSortKey] = useState<SortKey>('points');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [page, setPage] = useState(1);
  const perPage = 8;

  // State për të detyruar faqen të përditësohet çdo 30 sekonda
  const [, setTick] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setTick((t) => t + 1);
    }, 30000); // 30 sekonda
    return () => clearInterval(timer);
  }, []);

  const fetchUsers = useCallback(async () => {
    setLoading(true);

    const { data: students, error } = await supabase
      .from('students')
      .select('id, full_name, email, class, xp, last_active_date, created_at')
      .eq('status', 'approved')
      .eq('role', 'student'); // përjashto admin/teacher nga lista e nxënësve

    if (error) {
      toast.error('Nuk u ngarkuan nxënësit: ' + error.message);
      setLoading(false);
      return;
    }

    const { data: attempts } = await supabase.from('quiz_attempts').select('student_name');

    const quizCountByName = new Map<string, number>();
    (attempts ?? []).forEach((a) => {
      quizCountByName.set(a.student_name, (quizCountByName.get(a.student_name) ?? 0) + 1);
    });

    const mapped: StudentRow[] = (students ?? []).map((s) => {
      // Logjika e re: Njihet si aktiv vetëm nëse ka qenë aktiv në 3 minutat e fundit (180 sekonda)
      const lastActiveDate = s.last_active_date ? new Date(s.last_active_date) : null;
      const now = new Date();
      const diffSeconds = lastActiveDate ? (now.getTime() - lastActiveDate.getTime()) / 1000 : 9999;
      const isActive = diffSeconds <= 180; // 3 minuta

      return {
        id: s.id,
        fullName: s.full_name,
        email: s.email,
        classSection: s.class,
        status: isActive ? 'active' : 'inactive',
        level: getLevel(s.xp ?? 0),
        points: s.xp ?? 0,
        quizzesDone: quizCountByName.get(s.full_name) ?? 0,
        lastActiveRaw: s.last_active_date, // Ruajmë datën origjinale
        joinDate: formatDateSq(s.created_at),
      };
    });

    setAllUsers(mapped);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchUsers();

    const channel = supabase
      .channel('admin-users-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'students' }, () => {
        fetchUsers();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'quiz_attempts' }, () => {
        fetchUsers();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchUsers]);

  const filtered = useMemo(() => {
    let data = [...allUsers];
    if (search) {
      const q = search.toLowerCase();
      data = data.filter(
        (u) =>
          u.fullName.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.classSection.toLowerCase().includes(q)
      );
    }
    if (statusFilter !== 'all') data = data.filter((u) => u.status === statusFilter);
    if (sectionFilter !== 'all') data = data.filter((u) => u.classSection === sectionFilter);
    data.sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (typeof av === 'number' && typeof bv === 'number') {
        return sortDir === 'asc' ? av - bv : bv - av;
      }
      // Për lastActiveRaw (që është string datë), localeCompare punon mrekull
      return sortDir === 'asc'
        ? String(av).localeCompare(String(bv))
        : String(bv).localeCompare(String(av));
    });
    return data;
  }, [allUsers, search, statusFilter, sectionFilter, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const paginated = filtered.slice((page - 1) * perPage, page * perPage);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else { setSortKey(key); setSortDir('desc'); }
    setPage(1);
  };

  const handleResetPassword = async (email: string, name: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email);
    if (error) {
      toast.error('Dështoi dërgimi: ' + error.message);
      return;
    }
    toast.success(`Email i rivendosjes u dërgua te ${name}`);
  };

  const handleDeactivate = async (id: string, name: string) => {
    const { error } = await supabase.from('students').update({ status: 'rejected' }).eq('id', id);
    if (error) {
      toast.error('Dështoi çaktivizimi: ' + error.message);
      return;
    }
    setAllUsers((prev) => prev.filter((u) => u.id !== id));
    toast.error(`Llogaria e ${name} u çaktivizua`);
  };

  const SortIcon = ({ k }: { k: SortKey }) => (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
      className={sortKey === k ? 'opacity-100' : 'opacity-30'}>
      {sortKey === k && sortDir === 'asc'
        ? <path d="M12 19V5M5 12l7-7 7 7" />
        : <path d="M12 5v14M5 12l7 7 7-7" />}
    </svg>
  );

  if (loading) {
    return (
      <div className="card-elevated p-12 text-center">
        <svg
          className="animate-spin mx-auto mb-3"
          width="24" height="24" viewBox="0 0 24 24" fill="none"
          stroke="currentColor" strokeWidth="2.5" style={{ color: 'var(--accent)' }}
        >
          <path d="M21 12a9 9 0 1 1-6.219-8.56" />
        </svg>
        <p className="text-sm text-muted-foreground">Duke ngarkuar nxënësit...</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="text"
            placeholder="Kërko nxënës..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            className="input-field pl-9"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value as typeof statusFilter); setPage(1); }}
          className="input-field w-auto cursor-pointer"
        >
          <option value="all">Të gjithë</option>
          <option value="active">Në Linjë</option>
          <option value="inactive">Joaktiv</option>
        </select>

        <select
          value={sectionFilter}
          onChange={(e) => { setSectionFilter(e.target.value); setPage(1); }}
          className="input-field w-auto cursor-pointer"
        >
          <option value="all">Të gjitha klasat</option>
          {['10-A IT', '10-B IT', '10-C IT', '10-D IT'].map((s) => (
            <option key={`sec-${s}`} value={s}>{s}</option>
          ))}
        </select>

        <span className="text-xs text-muted-foreground ml-auto">
          {filtered.length} nxënës
        </span>
      </div>

      {/* Table */}
      <div className="card-elevated overflow-hidden">
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ background: 'var(--secondary)', borderBottom: '1px solid var(--border)' }}>
                <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                  <button className="flex items-center gap-1.5 hover:text-foreground transition-colors" onClick={() => toggleSort('fullName')}>
                    Nxënësi <SortIcon k="fullName" />
                  </button>
                </th>
                <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground hidden md:table-cell">
                  Klasa
                </th>
                <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                  Statusi
                </th>
                <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground hidden lg:table-cell">
                  Niveli
                </th>
                <th className="text-right px-4 py-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                  <button className="flex items-center gap-1.5 ml-auto hover:text-foreground transition-colors" onClick={() => toggleSort('points')}>
                    Pikët <SortIcon k="points" />
                  </button>
                </th>
                <th className="text-right px-4 py-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground hidden xl:table-cell">
                  <button className="flex items-center gap-1.5 ml-auto hover:text-foreground transition-colors" onClick={() => toggleSort('quizzesDone')}>
                    Quiz <SortIcon k="quizzesDone" />
                  </button>
                </th>
                <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground hidden xl:table-cell">
                  <button className="flex items-center gap-1.5 hover:text-foreground transition-colors" onClick={() => toggleSort('lastActiveRaw')}>
                    Aktiv Herën e Fundit <SortIcon k="lastActiveRaw" />
                  </button>
                </th>
                <th className="text-center px-4 py-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                  Veprimet
                </th>
              </tr>
            </thead>
            <tbody>
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-sm text-muted-foreground">
                    Asnjë nxënës nuk u gjet me këto filtra.
                  </td>
                </tr>
              ) : (
                paginated.map((user, idx) => (
                  <tr
                    key={user.id}
                    className="border-t border-border transition-colors hover:bg-white/3 group"
                    style={{ background: idx % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.01)' }}
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div
                          className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
                          style={{ background: 'var(--secondary)', color: 'var(--accent)' }}
                        >
                          {user.fullName.charAt(0)}
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-foreground truncate">{user.fullName}</p>
                          <p className="text-xs text-muted-foreground truncate">{user.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell">
                      <span
                        className="text-xs font-semibold px-2 py-0.5 rounded-md"
                        style={{ background: 'rgba(59,130,246,0.1)', color: 'var(--accent)' }}
                      >
                        {user.classSection}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-md ${user.status === 'active' ? 'status-approved' : 'status-rejected'}`}>
                        {user.status === 'active' ? 'Në Linjë' : 'Joaktiv'}
                      </span>
                    </td>
                    <td className="px-4 py-3 hidden lg:table-cell">
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-md ${levelColors[user.level]}`}>
                        {user.level}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-tabular font-semibold text-foreground">
                      {user.points.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-right font-tabular text-muted-foreground hidden xl:table-cell">
                      {user.quizzesDone}
                    </td>
                    <td className="px-4 py-3 text-sm text-muted-foreground hidden xl:table-cell">
                      {timeAgo(user.lastActiveRaw)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          title="Rivendos fjalëkalimin"
                          className="p-1.5 rounded-lg text-muted-foreground hover:text-accent hover:bg-primary/10 transition-all"
                          onClick={() => handleResetPassword(user.email, user.fullName)}
                        >
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4" />
                          </svg>
                        </button>
                        <button
                          title="Çaktivizo llogarinë"
                          className="p-1.5 rounded-lg text-muted-foreground hover:text-negative hover:bg-negative/10 transition-all"
                          onClick={() => handleDeactivate(user.id, user.fullName)}
                        >
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <circle cx="12" cy="12" r="10" />
                            <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
                          </svg>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div
            className="flex items-center justify-between px-4 py-3 border-t border-border"
            style={{ background: 'var(--secondary)' }}
          >
            <p className="text-xs text-muted-foreground">
              Duke shfaqur {(page - 1) * perPage + 1}–{Math.min(page * perPage, filtered.length)} nga {filtered.length}
            </p>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="px-3 py-1.5 rounded-lg text-xs font-medium btn-secondary disabled:opacity-40 disabled:cursor-not-allowed"
              >
                ← Para
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                <button
                  key={`page-${p}`}
                  onClick={() => setPage(p)}
                  className={`w-8 h-8 rounded-lg text-xs font-semibold transition-all ${
                    page === p ? 'bg-primary text-primary-foreground' : 'btn-secondary'
                  }`}
                >
                  {p}
                </button>
              ))}
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="px-3 py-1.5 rounded-lg text-xs font-medium btn-secondary disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Pas →
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}