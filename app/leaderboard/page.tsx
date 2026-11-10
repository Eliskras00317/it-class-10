'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import AppLayout from '@/components/ui/AppLayout';
import { supabase } from '@/lib/supabase';

interface LeaderboardEntry {
  id: string;
  authId: string | null;
  name: string;
  points: number;
  level: string;
  streak: number;
  section: string;
  accuracy: number;
  quizzes: number;
  isMe: boolean;
}

interface ClassEntry {
  section: string;
  totalPoints: number;
  avgPoints: number;
  avgAccuracy: number;
  studentCount: number;
  topStudentName: string | null;
  topStudentPoints: number;
  isMyClass: boolean;
}

const getLevel = (xp: number) => {
  if (xp >= 3000) return 'Advanced';
  if (xp >= 1500) return 'Intermediate';
  return 'Beginner';
};

const levelColors: Record<string, string> = {
  Beginner: 'badge-beginner',
  Intermediate: 'badge-intermediate',
  Advanced: 'badge-advanced',
  Pro: 'badge-pro',
};

const rankDisplay = (rank: number) => {
  if (rank === 1) return <span className="text-xl">🥇</span>;
  if (rank === 2) return <span className="text-xl">🥈</span>;
  if (rank === 3) return <span className="text-xl">🥉</span>;
  return <span className="text-sm font-bold text-muted-foreground font-tabular">#{rank}</span>;
};

// "10-1" dhe "10/1" janë e njëjta klasë, thjesht të shkruajtura ndryshe — i bashkojmë
// nën një formë të vetme (kanonike) para se t'i grupojmë, që të mos dalin si klasa të ndara.
const normalizeSection = (raw: string) => raw.trim().replace(/\s+/g, '').replace(/\//g, '-');

export default function LeaderboardPage() {
  const [period, setPeriod] = useState<'weekly' | 'monthly'>('weekly');
  const [viewMode, setViewMode] = useState<'students' | 'classes'>('students');
  const [data, setData] = useState<LeaderboardEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [userName, setUserName] = useState('Nxënës');

  const fetchLeaderboard = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { data: students, error: studentsError } = await supabase
      .from('students')
      .select('id, auth_id, full_name, class, xp, streak')
      .eq('status', 'approved')
      .eq('role', 'student'); // përjashto admin/teacher nga leaderboard-i

    if (studentsError || !students) {
      setIsLoading(false);
      return;
    }

    const daysBack = period === 'weekly' ? 7 : 30;
    const sinceDate = new Date();
    sinceDate.setDate(sinceDate.getDate() - daysBack);

    // XP-ja e periudhës (nga quiz-et DHE materialet) — sipas student_id, jo emrit
    const { data: xpEntries } = await supabase
      .from('xp_log')
      .select('student_id, amount')
      .gte('created_at', sinceDate.toISOString());

    const pointsByStudentId = new Map<string, number>();
    (xpEntries ?? []).forEach((e) => {
      pointsByStudentId.set(e.student_id, (pointsByStudentId.get(e.student_id) ?? 0) + (e.amount ?? 0));
    });

    // Saktësia/numri i quiz-eve mbetet nga quiz_attempts (vetëm quiz-et kanë "saktësi")
    const { data: attempts } = await supabase
      .from('quiz_attempts')
      .select('student_name, accuracy')
      .gte('created_at', sinceDate.toISOString());

    const statsByName = new Map<string, { accuracySum: number; count: number }>();
    (attempts ?? []).forEach((a) => {
      const prev = statsByName.get(a.student_name) ?? { accuracySum: 0, count: 0 };
      statsByName.set(a.student_name, {
        accuracySum: prev.accuracySum + (a.accuracy ?? 0),
        count: prev.count + 1,
      });
    });

    const me = students.find((s) => s.auth_id === user?.id);
    if (me) setUserName(me.full_name);

    const entries: LeaderboardEntry[] = students.map((s) => {
      const stats = statsByName.get(s.full_name);
      return {
        id: s.id,
        authId: s.auth_id,
        name: s.full_name,
        points: pointsByStudentId.get(s.id) ?? 0,
        level: getLevel(s.xp ?? 0),
        streak: s.streak ?? 0,
        section: normalizeSection(s.class ?? ''),
        accuracy: stats && stats.count > 0 ? Math.round(stats.accuracySum / stats.count) : 0,
        quizzes: stats?.count ?? 0,
        isMe: s.auth_id === user?.id,
      };
    });

    entries.sort((a, b) => b.points - a.points);

    setData(entries);
    setIsLoading(false);
  }, [period]);

  useEffect(() => {
    fetchLeaderboard();

    const channel = supabase
      .channel('leaderboard-full-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'quiz_attempts' }, () => {
        fetchLeaderboard();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'xp_log' }, () => {
        fetchLeaderboard();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'students' }, () => {
        fetchLeaderboard();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchLeaderboard]);

  const myEntry = data.find((e) => e.isMe);
  const myRank = data.findIndex((e) => e.isMe) + 1;

  // ── Grupimi sipas klasës (tashmë e normalizuar më sipër, "10-1" === "10/1") ──
  const classData: ClassEntry[] = useMemo(() => {
    const bySection = new Map<string, LeaderboardEntry[]>();
    data.forEach((e) => {
      const list = bySection.get(e.section) ?? [];
      list.push(e);
      bySection.set(e.section, list);
    });

    const built: ClassEntry[] = Array.from(bySection.entries()).map(([section, members]) => {
      const totalPoints = members.reduce((s, m) => s + m.points, 0);
      const accuracyMembers = members.filter((m) => m.quizzes > 0);
      const avgAccuracy =
        accuracyMembers.length > 0
          ? Math.round(accuracyMembers.reduce((s, m) => s + m.accuracy, 0) / accuracyMembers.length)
          : 0;
      const top = [...members].sort((a, b) => b.points - a.points)[0];

      return {
        section,
        totalPoints,
        avgPoints: members.length > 0 ? Math.round(totalPoints / members.length) : 0,
        avgAccuracy,
        studentCount: members.length,
        topStudentName: top?.name ?? null,
        topStudentPoints: top?.points ?? 0,
        isMyClass: members.some((m) => m.isMe),
      };
    });

    built.sort((a, b) => b.totalPoints - a.totalPoints);
    return built;
  }, [data]);

  const myClassRank = classData.findIndex((c) => c.isMyClass) + 1;

  return (
    <AppLayout role="student" userName={userName} userLevel={myEntry?.level ?? 'Beginner'} userPoints={myEntry?.points ?? 0}>
      <div className="p-6 max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-foreground">Leaderboard</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Renditja e nxënësve sipas pikëve — IT Klasa 10
          </p>
        </div>

        {isLoading ? (
          <div className="py-16 text-center">
            <svg
              className="animate-spin mx-auto mb-3"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              style={{ color: 'var(--accent)' }}
            >
              <path d="M21 12a9 9 0 1 1-6.219-8.56" />
            </svg>
            <p className="text-sm text-muted-foreground">Duke ngarkuar leaderboard-in...</p>
          </div>
        ) : (
          <>
            {/* My rank card — ndryshon sipas view-it aktual (student/klasë) */}
            {viewMode === 'students' && myEntry && myRank > 0 && (
              <div
                className="card-elevated p-5 mb-6 flex items-center gap-4"
                style={{
                  background: 'linear-gradient(135deg, #0f1f3d 0%, #1a2d52 100%)',
                  borderColor: 'rgba(59,130,246,0.4)',
                }}
              >
                <div
                  className="w-12 h-12 rounded-full flex items-center justify-center text-lg font-bold flex-shrink-0"
                  style={{ background: 'var(--primary)', color: 'white' }}
                >
                  {myEntry.name.charAt(0)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-foreground">
                    Pozicioni yt këtë {period === 'weekly' ? 'javë' : 'muaj'}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {myEntry.section} · Streak: 🔥 {myEntry.streak} ditë
                  </p>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-3xl font-bold font-tabular" style={{ color: 'var(--primary)' }}>
                    #{myRank}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {myEntry.points.toLocaleString()} pikë
                  </p>
                </div>
              </div>
            )}

            {viewMode === 'classes' && myEntry && myClassRank > 0 && (
              <div
                className="card-elevated p-5 mb-6 flex items-center gap-4"
                style={{
                  background: 'linear-gradient(135deg, #1f0f3d 0%, #2d1a52 100%)',
                  borderColor: 'rgba(168,85,247,0.4)',
                }}
              >
                <div
                  className="w-12 h-12 rounded-full flex items-center justify-center text-lg font-bold flex-shrink-0"
                  style={{ background: '#a855f7', color: 'white' }}
                >
                  🏫
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-foreground">
                    Klasa jote ({myEntry.section}) këtë {period === 'weekly' ? 'javë' : 'muaj'}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {classData[myClassRank - 1]?.studentCount ?? 0} nxënës
                  </p>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-3xl font-bold font-tabular" style={{ color: '#c084fc' }}>
                    #{myClassRank}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {classData[myClassRank - 1]?.totalPoints.toLocaleString() ?? 0} pikë gjithsej
                  </p>
                </div>
              </div>
            )}

            {/* Tabs: periudha + view mode */}
            <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
              <div className="flex gap-1 p-1 rounded-xl w-fit" style={{ background: 'var(--secondary)' }}>
                {(['weekly', 'monthly'] as const).map((p) => (
                  <button
                    key={p}
                    onClick={() => {
                      setIsLoading(true);
                      setPeriod(p);
                    }}
                    className={`py-2 px-5 rounded-lg text-sm font-semibold transition-all duration-150 ${
                      period === p ? 'bg-primary text-white shadow-sm' : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {p === 'weekly' ? '📅 Javore' : '📆 Mujore'}
                  </button>
                ))}
              </div>

              <div className="flex gap-1 p-1 rounded-xl w-fit" style={{ background: 'var(--secondary)' }}>
                {([
                  { key: 'students' as const, label: '🧑‍🎓 Nxënës' },
                  { key: 'classes' as const, label: '🏫 Klasa vs Klasa' },
                ]).map((v) => (
                  <button
                    key={v.key}
                    onClick={() => setViewMode(v.key)}
                    className={`py-2 px-5 rounded-lg text-sm font-semibold transition-all duration-150 ${
                      viewMode === v.key ? 'bg-primary text-white shadow-sm' : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
            </div>

            {data.length === 0 ? (
              <div className="card-elevated p-12 text-center">
                <p className="text-sm text-muted-foreground">Ende s&apos;ka të dhëna për këtë periudhë.</p>
              </div>
            ) : viewMode === 'students' ? (
              <>
                {/* Top 3 podium */}
                {data.length >= 3 && (
                  <div className="grid grid-cols-3 gap-3 mb-6">
                    {[data[1], data[0], data[2]].map((entry, i) => {
                      const podiumRank = i === 0 ? 2 : i === 1 ? 1 : 3;
                      const heights = ['h-24', 'h-32', 'h-20'];
                      const colors = ['#9ca3af', '#fbbf24', '#d97706'];
                      return (
                        <div key={entry?.id} className="flex flex-col items-center gap-2">
                          <div
                            className="w-12 h-12 rounded-full flex items-center justify-center text-lg font-bold"
                            style={{
                              background: `${colors[i]}20`,
                              border: `2px solid ${colors[i]}40`,
                              color: colors[i],
                            }}
                          >
                            {entry?.name?.charAt(0)}
                          </div>
                          <p className="text-xs font-semibold text-foreground text-center truncate w-full px-1">
                            {entry?.name}
                          </p>
                          <p className="text-xs text-muted-foreground">{entry?.points?.toLocaleString()} pt</p>
                          <div
                            className={`w-full ${heights[i]} rounded-t-xl flex items-center justify-center text-2xl`}
                            style={{ background: `${colors[i]}15`, border: `1px solid ${colors[i]}30` }}
                          >
                            {rankDisplay(podiumRank)}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Full rankings — nxënës */}
                <div className="card-elevated overflow-hidden">
                  <div className="overflow-x-auto scrollbar-thin">
                    <table className="w-full text-sm">
                      <thead>
                        <tr style={{ background: 'var(--secondary)', borderBottom: '1px solid var(--border)' }}>
                          <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground w-12">#</th>
                          <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">Nxënësi</th>
                          <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground hidden md:table-cell">Klasa</th>
                          <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground hidden lg:table-cell">Niveli</th>
                          <th className="text-right px-4 py-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">Pikët</th>
                          <th className="text-right px-4 py-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground hidden xl:table-cell">Saktësia</th>
                          <th className="text-right px-4 py-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground hidden xl:table-cell">Streak</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.map((entry, idx) => (
                          <tr
                            key={entry.id}
                            className={`border-t border-border transition-colors ${entry.isMe ? 'ring-inset ring-1 ring-primary/30' : 'hover:bg-white/3'}`}
                            style={entry.isMe ? { background: 'rgba(59,130,246,0.06)' } : {}}
                          >
                            <td className="px-4 py-3 text-center">{rankDisplay(idx + 1)}</td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-3">
                                <div
                                  className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
                                  style={{
                                    background: entry.isMe ? 'var(--primary)' : 'var(--secondary)',
                                    color: entry.isMe ? 'white' : 'var(--muted-foreground)',
                                  }}
                                >
                                  {entry.name.charAt(0)}
                                </div>
                                <div>
                                  <p className={`font-semibold ${entry.isMe ? 'text-primary' : 'text-foreground'}`}>
                                    {entry.name} {entry.isMe && <span className="text-xs text-muted-foreground font-normal">(ti)</span>}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3 hidden md:table-cell">
                              <span className="text-xs font-semibold px-2 py-0.5 rounded-md" style={{ background: 'rgba(59,130,246,0.1)', color: 'var(--accent)' }}>
                                {entry.section}
                              </span>
                            </td>
                            <td className="px-4 py-3 hidden lg:table-cell">
                              <span className={`text-xs font-semibold px-2 py-0.5 rounded-md ${levelColors[entry.level]}`}>{entry.level}</span>
                            </td>
                            <td className="px-4 py-3 text-right font-bold font-tabular text-foreground">{entry.points.toLocaleString()}</td>
                            <td
                              className="px-4 py-3 text-right font-tabular hidden xl:table-cell"
                              style={{ color: entry.accuracy >= 80 ? '#4ade80' : entry.accuracy >= 65 ? '#fbbf24' : '#f87171' }}
                            >
                              {entry.quizzes > 0 ? `${entry.accuracy}%` : '—'}
                            </td>
                            <td className="px-4 py-3 text-right text-muted-foreground hidden xl:table-cell">
                              {entry.streak > 0 ? `🔥 ${entry.streak}` : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            ) : (
              <>
                {/* Podium — klasa: 3+ klasa → podium me 3 kolona; saktësisht 2 klasa → layout i veçantë */}
                {classData.length >= 3 && (
                  <div className="grid grid-cols-3 gap-3 mb-6">
                    {[classData[1], classData[0], classData[2]].map((cls, i) => {
                      const podiumRank = i === 0 ? 2 : i === 1 ? 1 : 3;
                      const heights = ['h-24', 'h-32', 'h-20'];
                      const colors = ['#9ca3af', '#fbbf24', '#d97706'];
                      return (
                        <div key={cls?.section} className="flex flex-col items-center gap-2">
                          <div
                            className="w-12 h-12 rounded-full flex items-center justify-center text-lg"
                            style={{ background: `${colors[i]}20`, border: `2px solid ${colors[i]}40`, color: colors[i] }}
                          >
                            🏫
                          </div>
                          <p className="text-xs font-semibold text-foreground text-center truncate w-full px-1">{cls?.section}</p>
                          <p className="text-xs text-muted-foreground">{cls?.totalPoints?.toLocaleString()} pt</p>
                          <div
                            className={`w-full ${heights[i]} rounded-t-xl flex items-center justify-center text-2xl`}
                            style={{ background: `${colors[i]}15`, border: `1px solid ${colors[i]}30` }}
                          >
                            {rankDisplay(podiumRank)}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {classData.length === 2 && (
                  <div className="flex justify-center gap-5 mb-8">
                    {[classData[1], classData[0]].map((cls, i) => {
                      // i=0 → 2nd place, i=1 → 1st place (winner, rendered larger + glowing)
                      const isFirst = i === 1;
                      const color = isFirst ? '#fbbf24' : '#9ca3af';

                      return (
                        <div
                          key={cls.section}
                          className={`relative flex flex-col items-center gap-2 rounded-2xl transition-transform duration-200 ${
                            isFirst ? 'w-52 px-6 py-7 -mt-2' : 'w-44 px-5 py-6'
                          }`}
                          style={{
                            background: isFirst
                              ? 'linear-gradient(160deg, rgba(251,191,36,0.14) 0%, rgba(251,191,36,0.03) 100%)'
                              : 'var(--card)',
                            border: `1px solid ${isFirst ? 'rgba(251,191,36,0.35)' : 'var(--border)'}`,
                            boxShadow: isFirst ? '0 8px 28px -8px rgba(251,191,36,0.35)' : 'none',
                          }}
                        >
                          {isFirst && <span className="absolute -top-4 text-2xl">👑</span>}

                          <div
                            className="rounded-full flex items-center justify-center flex-shrink-0"
                            style={{
                              width: isFirst ? '56px' : '46px',
                              height: isFirst ? '56px' : '46px',
                              background: `${color}18`,
                              border: `2px solid ${color}45`,
                              fontSize: isFirst ? '22px' : '18px',
                            }}
                          >
                            🏫
                          </div>

                          <p className={`font-bold text-foreground text-center ${isFirst ? 'text-base' : 'text-sm'}`}>
                            {cls.section}
                          </p>
                          {cls.isMyClass && (
                            <span className="text-[10px] text-muted-foreground -mt-1.5">klasa jote</span>
                          )}

                          <p
                            className="font-bold font-tabular leading-none mt-1"
                            style={{ fontSize: isFirst ? '28px' : '20px', color }}
                          >
                            {cls.totalPoints.toLocaleString()}
                          </p>
                          <p className="text-[11px] text-muted-foreground -mt-0.5">
                            pikë · {cls.studentCount} nxënës
                          </p>

                          {cls.topStudentName && (
                            <div
                              className="mt-2 w-full text-center rounded-lg py-1.5 px-2"
                              style={{ background: 'rgba(255,255,255,0.03)' }}
                            >
                              <p className="text-[11px] text-muted-foreground truncate">
                                🏆 <span className="text-foreground font-medium">{cls.topStudentName}</span>
                              </p>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Full rankings — klasa */}
                <div className="card-elevated overflow-hidden">
                  <div className="overflow-x-auto scrollbar-thin">
                    <table className="w-full text-sm">
                      <thead>
                        <tr style={{ background: 'var(--secondary)', borderBottom: '1px solid var(--border)' }}>
                          <th className="text-left px-5 py-3.5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground w-14">#</th>
                          <th className="text-left px-5 py-3.5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Klasa</th>
                          <th className="text-left px-5 py-3.5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground hidden md:table-cell">Nxënësi Kryesues</th>
                          <th className="text-right px-5 py-3.5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground hidden lg:table-cell">Nxënës</th>
                          <th className="text-right px-5 py-3.5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Pikë Gjithsej</th>
                          <th className="text-right px-5 py-3.5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground hidden xl:table-cell">Mesatarja/Nxënës</th>
                          <th className="text-right px-5 py-3.5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground hidden xl:table-cell">Saktësia Mesatare</th>
                        </tr>
                      </thead>
                      <tbody>
                        {classData.map((cls, idx) => {
                          const rankColor = idx === 0 ? '#fbbf24' : idx === 1 ? '#9ca3af' : idx === 2 ? '#d97706' : 'var(--muted-foreground)';
                          return (
                            <tr
                              key={cls.section}
                              className="transition-colors hover:bg-white/[0.03]"
                              style={{
                                borderTop: '1px solid var(--border)',
                                background: cls.isMyClass
                                  ? 'linear-gradient(90deg, rgba(168,85,247,0.10) 0%, rgba(168,85,247,0.02) 100%)'
                                  : 'transparent',
                                borderLeft: cls.isMyClass ? '3px solid #a855f7' : '3px solid transparent',
                              }}
                            >
                              <td className="px-5 py-4 text-center">{rankDisplay(idx + 1)}</td>
                              <td className="px-5 py-4">
                                <div className="flex items-center gap-3">
                                  <div
                                    className="w-9 h-9 rounded-full flex items-center justify-center text-sm flex-shrink-0"
                                    style={{
                                      background: `${rankColor}20`,
                                      border: `1.5px solid ${rankColor}45`,
                                    }}
                                  >
                                    🏫
                                  </div>
                                  <div className="flex flex-col gap-1 flex-shrink-0">
                                    <p className="font-bold text-foreground leading-tight whitespace-nowrap">{cls.section}</p>
                                    {cls.isMyClass && (
                                      <span
                                        className="text-[10px] font-semibold px-2 py-0.5 rounded-full w-fit whitespace-nowrap"
                                        style={{ background: 'rgba(168,85,247,0.15)', color: '#c084fc' }}
                                      >
                                        klasa jote
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </td>
                              <td className="px-5 py-4 hidden md:table-cell text-muted-foreground">
                                {cls.topStudentName ? (
                                  <span>
                                    🏆 <span className="text-foreground font-medium">{cls.topStudentName}</span>
                                    <span className="text-xs ml-1">({cls.topStudentPoints.toLocaleString()} pt)</span>
                                  </span>
                                ) : '—'}
                              </td>
                              <td className="px-5 py-4 text-right font-tabular text-muted-foreground hidden lg:table-cell">{cls.studentCount}</td>
                              <td className="px-5 py-4 text-right">
                                <span className="text-base font-bold font-tabular" style={{ color: cls.isMyClass ? '#c084fc' : 'var(--foreground)' }}>
                                  {cls.totalPoints.toLocaleString()}
                                </span>
                              </td>
                              <td className="px-5 py-4 text-right font-tabular text-muted-foreground hidden xl:table-cell">{cls.avgPoints.toLocaleString()}</td>
                              <td
                                className="px-5 py-4 text-right font-tabular font-semibold hidden xl:table-cell"
                                style={{ color: cls.avgAccuracy >= 80 ? '#4ade80' : cls.avgAccuracy >= 65 ? '#fbbf24' : '#f87171' }}
                              >
                                {cls.avgAccuracy > 0 ? `${cls.avgAccuracy}%` : '—'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </AppLayout>
  );
}