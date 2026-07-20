'use client';
import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { supabase } from '@/lib/supabase';

const WeeklyActivityChart = dynamic(() => import('./WeeklyActivityChart'), { ssr: false });
const SubjectCompletionChart = dynamic(() => import('./SubjectCompletionChart'), { ssr: false });

interface ScoreBand {
  id: string;
  label: string;
  count: number;
  color: string;
  bg: string;
}

interface TopStudent {
  id: string;
  name: string;
  section: string;
  points: number;
  accuracy: number;
  quizzes: number;
}

const getLevel = (xp: number) => {
  if (xp >= 3000) return 'Advanced';
  if (xp >= 1500) return 'Intermediate';
  return 'Beginner';
};

export default function AdminAnalytics() {
  const [scoreBands, setScoreBands] = useState<ScoreBand[] | null>(null);
  const [topStudents, setTopStudents] = useState<TopStudent[] | null>(null);

  const fetchAnalytics = async () => {
    const { data: students } = await supabase
      .from('students')
      .select('id, full_name, class, xp')
      .eq('status', 'approved');

    const { data: attempts } = await supabase
      .from('quiz_attempts')
      .select('student_id, accuracy');

    const allStudents = students ?? [];
    const allAttempts = attempts ?? [];

    // Shpërndarja e rezultateve sipas intervaleve të saktësisë (mbi tërë tentativat)
    let band90 = 0, band75 = 0, band55 = 0, bandLow = 0;
    allAttempts.forEach((a) => {
      const acc = a.accuracy ?? 0;
      if (acc >= 90) band90++;
      else if (acc >= 75) band75++;
      else if (acc >= 55) band55++;
      else bandLow++;
    });

    setScoreBands([
      { id: 'score-90', label: '90–100%', count: band90, color: '#4ade80', bg: 'rgba(34,197,94,0.1)' },
      { id: 'score-75', label: '75–89%', count: band75, color: '#60a5fa', bg: 'rgba(59,130,246,0.1)' },
      { id: 'score-55', label: '55–74%', count: band55, color: '#fbbf24', bg: 'rgba(245,158,11,0.1)' },
      { id: 'score-low', label: 'Nën 55%', count: bandLow, color: '#f87171', bg: 'rgba(239,68,68,0.1)' },
    ]);

    // Agregimi i tentativave për student: numri i quiz-eve dhe saktësia mesatare
    const perStudent: Record<string, { total: number; count: number }> = {};
    allAttempts.forEach((a) => {
      if (!a.student_id) return;
      if (!perStudent[a.student_id]) perStudent[a.student_id] = { total: 0, count: 0 };
      perStudent[a.student_id].total += a.accuracy ?? 0;
      perStudent[a.student_id].count += 1;
    });

    const ranked = [...allStudents]
      .sort((a, b) => (b.xp ?? 0) - (a.xp ?? 0))
      .slice(0, 5)
      .map((s) => {
        const agg = perStudent[s.id];
        return {
          id: s.id,
          name: s.full_name,
          section: s.class,
          points: s.xp ?? 0,
          accuracy: agg ? Math.round(agg.total / agg.count) : 0,
          quizzes: agg ? agg.count : 0,
        };
      });

    setTopStudents(ranked);
  };

  useEffect(() => {
    fetchAnalytics();

    const channel = supabase
      .channel('admin-analytics-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'students' }, () => {
        fetchAnalytics();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'quiz_attempts' }, () => {
        fetchAnalytics();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const currentMonthLabel = new Date().toLocaleDateString('sq-AL', { month: 'long', year: 'numeric' });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-base font-bold text-foreground">Analitika e Platformës</h2>
        <p className="text-sm text-muted-foreground mt-0.5">Aktiviteti i nxënësve dhe progresi sipas lëndëve</p>
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-2 2xl:grid-cols-2 gap-6">
        {/* Weekly Activity */}
        <div className="card-elevated p-5">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-foreground">Aktiviteti Javor</h3>
            <p className="text-xs text-muted-foreground mt-0.5">Quiz tentativa dhe nxënës aktiv — 7 ditët e fundit</p>
          </div>
          <div className="h-64">
            <WeeklyActivityChart />
          </div>
        </div>

        {/* Subject Completion */}
        <div className="card-elevated p-5">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-foreground">Progresi sipas Lëndës</h3>
            <p className="text-xs text-muted-foreground mt-0.5">Mesatarja e përfundimit të moduleve për klasë</p>
          </div>
          <div className="h-64">
            <SubjectCompletionChart />
          </div>
        </div>
      </div>

      {/* Score Distribution */}
      <div className="card-elevated p-5">
        <div className="mb-5">
          <h3 className="text-sm font-bold text-foreground">Shpërndarja e Rezultateve</h3>
          <p className="text-xs text-muted-foreground mt-0.5">Sa tentativa quiz-esh kanë arritur çdo nivel saktësie</p>
        </div>
        {!scoreBands ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={`band-skeleton-${i}`} className="rounded-xl p-4 h-24 animate-pulse" style={{ background: 'var(--secondary)' }} />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {scoreBands.map((band) => (
              <div
                key={band.id}
                className="rounded-xl p-4 text-center"
                style={{ background: band.bg, border: `1px solid ${band.color}30` }}
              >
                <p className="text-3xl font-bold font-tabular mb-1" style={{ color: band.color }}>{band.count}</p>
                <p className="text-xs font-semibold text-foreground">{band.label}</p>
                <p className="text-xs text-muted-foreground mt-0.5">tentativa</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Top Performers */}
      <div className="card-elevated p-5">
        <div className="mb-4">
          <h3 className="text-sm font-bold text-foreground">Nxënësit më të Mirë këtë Muaj</h3>
          <p className="text-xs text-muted-foreground mt-0.5">Bazuar në pikë totale dhe saktësi · {currentMonthLabel}</p>
        </div>
        {!topStudents ? (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={`top-skeleton-${i}`} className="h-14 rounded-xl animate-pulse" style={{ background: 'var(--secondary)' }} />
            ))}
          </div>
        ) : topStudents.length === 0 ? (
          <p className="text-sm text-muted-foreground py-6 text-center">Ende s'ka të dhëna të mjaftueshme.</p>
        ) : (
          <div className="space-y-3">
            {topStudents.map((student, idx) => (
              <div key={student.id} className="flex items-center gap-4 p-3 rounded-xl hover:bg-white/5 transition-colors">
                <div
                  className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0"
                  style={{
                    background: idx === 0 ? 'rgba(245,158,11,0.2)' : idx === 1 ? 'rgba(156,163,175,0.2)' : idx === 2 ? 'rgba(180,83,9,0.2)' : 'var(--secondary)',
                    color: idx === 0 ? '#fbbf24' : idx === 1 ? '#d1d5db' : idx === 2 ? '#d97706' : 'var(--muted-foreground)',
                  }}
                >
                  {idx + 1}
                </div>
                <div
                  className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0"
                  style={{ background: 'var(--secondary)', color: 'var(--accent)' }}
                >
                  {student.name?.charAt(0)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-foreground">{student.name}</p>
                  <p className="text-xs text-muted-foreground">{student.section} · {getLevel(student.points)}</p>
                </div>
                <div className="hidden sm:flex items-center gap-6 flex-shrink-0">
                  <div className="text-right">
                    <p className="text-sm font-bold font-tabular text-foreground">{student.points.toLocaleString()}</p>
                    <p className="text-xs text-muted-foreground">pikë</p>
                  </div>
                  <div className="text-right">
                    <p
                      className="text-sm font-bold font-tabular"
                      style={{ color: student.accuracy >= 85 ? '#4ade80' : student.accuracy >= 70 ? '#fbbf24' : '#f87171' }}
                    >
                      {student.accuracy}%
                    </p>
                    <p className="text-xs text-muted-foreground">saktësi</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold font-tabular text-foreground">{student.quizzes}</p>
                    <p className="text-xs text-muted-foreground">quiz</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}