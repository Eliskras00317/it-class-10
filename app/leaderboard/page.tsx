'use client';

import React, { useEffect, useState, useCallback } from 'react';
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

export default function LeaderboardPage() {
  const [period, setPeriod] = useState<'weekly' | 'monthly'>('weekly');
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
      .eq('status', 'approved');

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
        section: s.class,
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
            {/* My rank card */}
            {myEntry && myRank > 0 && (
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

            {/* Period tabs */}
            <div
              className="flex gap-1 p-1 rounded-xl mb-6 w-fit"
              style={{ background: 'var(--secondary)' }}
            >
              {(['weekly', 'monthly'] as const).map((p) => (
                <button
                  key={p}
                  onClick={() => {
                    setIsLoading(true);
                    setPeriod(p);
                  }}
                  className={`py-2 px-5 rounded-lg text-sm font-semibold transition-all duration-150 ${
                    period === p
                      ? 'bg-primary text-white shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {p === 'weekly' ? '📅 Javore' : '📆 Mujore'}
                </button>
              ))}
            </div>

            {data.length === 0 ? (
              <div className="card-elevated p-12 text-center">
                <p className="text-sm text-muted-foreground">
                  Ende s&apos;ka të dhëna për këtë periudhë.
                </p>
              </div>
            ) : (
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
                          <p className="text-xs text-muted-foreground">
                            {entry?.points?.toLocaleString()} pt
                          </p>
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

                {/* Full rankings */}
                <div className="card-elevated overflow-hidden">
                  <div className="overflow-x-auto scrollbar-thin">
                    <table className="w-full text-sm">
                      <thead>
                        <tr
                          style={{
                            background: 'var(--secondary)',
                            borderBottom: '1px solid var(--border)',
                          }}
                        >
                          <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground w-12">
                            #
                          </th>
                          <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                            Nxënësi
                          </th>
                          <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground hidden md:table-cell">
                            Klasa
                          </th>
                          <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground hidden lg:table-cell">
                            Niveli
                          </th>
                          <th className="text-right px-4 py-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                            Pikët
                          </th>
                          <th className="text-right px-4 py-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground hidden xl:table-cell">
                            Saktësia
                          </th>
                          <th className="text-right px-4 py-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground hidden xl:table-cell">
                            Streak
                          </th>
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
                                  <p
                                    className={`font-semibold ${entry.isMe ? 'text-primary' : 'text-foreground'}`}
                                  >
                                    {entry.name}{' '}
                                    {entry.isMe && (
                                      <span className="text-xs text-muted-foreground font-normal">
                                        (ti)
                                      </span>
                                    )}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3 hidden md:table-cell">
                              <span
                                className="text-xs font-semibold px-2 py-0.5 rounded-md"
                                style={{ background: 'rgba(59,130,246,0.1)', color: 'var(--accent)' }}
                              >
                                {entry.section}
                              </span>
                            </td>
                            <td className="px-4 py-3 hidden lg:table-cell">
                              <span
                                className={`text-xs font-semibold px-2 py-0.5 rounded-md ${levelColors[entry.level]}`}
                              >
                                {entry.level}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right font-bold font-tabular text-foreground">
                              {entry.points.toLocaleString()}
                            </td>
                            <td
                              className="px-4 py-3 text-right font-tabular hidden xl:table-cell"
                              style={{
                                color:
                                  entry.accuracy >= 80
                                    ? '#4ade80'
                                    : entry.accuracy >= 65
                                      ? '#fbbf24'
                                      : '#f87171',
                              }}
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
            )}
          </>
        )}
      </div>
    </AppLayout>
  );
}