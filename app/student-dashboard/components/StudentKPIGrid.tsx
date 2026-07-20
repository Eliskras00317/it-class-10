'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { supabase } from '@/lib/supabase';

const SparklineChart = dynamic(() => import('./SparklineChart'), { ssr: false });

interface KpiData {
  totalPoints: number;
  pointsTrend: number[];
  pointsThisWeek: number;
  rank: number;
  totalStudents: number;
  rankTrend: number[];
  accuracy: number;
  accuracyTrend: number[];
  accuracyDeltaFromLastWeek: number;
  streak: number;
  quizzesCompleted: number;
  quizzesAvailable: number;
}

interface Props {
  studentId: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export default function StudentKPIGrid({ studentId }: Props) {
  const [kpi, setKpi] = useState<KpiData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);

      // 1. Rreshti i studentit
      const { data: student } = await supabase
        .from('students')
        .select('xp, streak')
        .eq('id', studentId)
        .single();

      const totalPoints = student?.xp ?? 0;
      const streak = student?.streak ?? 0;

      // 2. Renditja gjithëkohë sipas XP — VETËM studentët e aprovuar, njësoj si Leaderboard-i
      const { data: allStudents } = await supabase
        .from('students')
        .select('id, xp')
        .eq('status', 'approved')
        .order('xp', { ascending: false });
      const totalStudents = allStudents?.length ?? 0;
      const rank = allStudents ? allStudents.findIndex((s: any) => s.id === studentId) + 1 : 0;

      // 3. Tentativat e studentit (për saktësi + numër quiz të kryera)
      const { data: attempts } = await supabase
        .from('quiz_attempts')
        .select('accuracy, created_at')
        .eq('student_name', (await supabase.from('students').select('full_name').eq('id', studentId).single()).data?.full_name ?? '')
        .order('created_at', { ascending: true });
      const attemptRows = attempts ?? [];

      const accuracy =
        attemptRows.length > 0
          ? Math.round(attemptRows.reduce((s: number, a: any) => s + a.accuracy, 0) / attemptRows.length)
          : 0;

      // Trendi i fundit i saktësisë — deri në 7 tentativat e fundit, kronologjike
      const accuracyTrend = attemptRows.slice(-7).map((a: any) => a.accuracy);
      if (accuracyTrend.length === 0) accuracyTrend.push(0);

      // Saktësia javën e kaluar (7-14 ditë më parë) vs këtë javë (0-7 ditë), për të treguar delta
      const now = Date.now();
      const thisWeek = attemptRows.filter((a: any) => now - new Date(a.created_at).getTime() <= 7 * DAY_MS);
      const lastWeek = attemptRows.filter((a: any) => {
        const diff = now - new Date(a.created_at).getTime();
        return diff > 7 * DAY_MS && diff <= 14 * DAY_MS;
      });
      const avgOf = (rows: any[]) =>
        rows.length > 0 ? rows.reduce((s, a) => s + a.accuracy, 0) / rows.length : null;
      const thisWeekAvg = avgOf(thisWeek);
      const lastWeekAvg = avgOf(lastWeek);
      const accuracyDeltaFromLastWeek =
        thisWeekAvg !== null && lastWeekAvg !== null ? Math.round((thisWeekAvg - lastWeekAvg) * 10) / 10 : 0;

      // 4. Quiz-et gjithsej (për "X mbetur") — nëse ke fushë statusi/publikimi te 'quizzes',
      //    ndrysho .select() këtu për të filtruar vetëm ato të publikuara.
      const { count: quizzesAvailable } = await supabase
        .from('quizzes')
        .select('id', { count: 'exact', head: true });

      const quizzesCompleted = attemptRows.length;

      // 5. Trendi i pikëve — bazuar te xp_log (nëse ekziston tabela); përndryshe
      //    tregon vetëm vlerën aktuale si vijë e sheshtë.
      let pointsTrend: number[] = [totalPoints];
      let pointsThisWeek = 0;
      try {
        const { data: xpLogRows } = await supabase
          .from('xp_log')
          .select('amount, created_at')
          .eq('student_id', studentId)
          .order('created_at', { ascending: true });

        if (xpLogRows && xpLogRows.length > 0) {
          const totalLogged = xpLogRows.reduce((s, r: any) => s + r.amount, 0);
          const baseline = totalPoints - totalLogged;

          const days: number[] = [];
          for (let i = 6; i >= 0; i--) {
            const dayEnd = now - i * DAY_MS;
            const cumulative =
              baseline + xpLogRows.filter((r: any) => new Date(r.created_at).getTime() <= dayEnd).reduce((s, r: any) => s + r.amount, 0);
            days.push(cumulative);
          }
          pointsTrend = days;

          pointsThisWeek = xpLogRows
            .filter((r: any) => now - new Date(r.created_at).getTime() <= 7 * DAY_MS)
            .reduce((s, r: any) => s + r.amount, 0);
        }
      } catch {
        // xp_log mund të mos ekzistojë ende — s'ka problem, mbetet vija e sheshtë
      }

      // Renditja s'ka histori (asnjë tabelë snapshot) — vijë e sheshtë me pozicionin aktual
      const rankTrend = new Array(7).fill(totalStudents > 0 ? totalStudents - rank + 1 : 0);

      setKpi({
        totalPoints,
        pointsTrend,
        pointsThisWeek,
        rank,
        totalStudents,
        rankTrend,
        accuracy,
        accuracyTrend,
        accuracyDeltaFromLastWeek,
        streak,
        quizzesCompleted,
        quizzesAvailable: quizzesAvailable ?? 0,
      });
      setLoading(false);
    };

    load();
  }, [studentId]);

  if (loading || !kpi) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 2xl:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="card-elevated p-5 h-36 animate-pulse" style={{ background: 'var(--secondary)' }} />
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 2xl:grid-cols-4 gap-4">
      {/* Hero: Total Points */}
      <div
        className="sm:col-span-2 xl:col-span-1 card-elevated card-hover p-5 relative overflow-hidden"
        style={{ background: 'linear-gradient(135deg, #0f1f3d 0%, #1a2d52 100%)', borderColor: 'rgba(59,130,246,0.3)' }}
      >
        <div
          className="absolute top-0 right-0 w-32 h-32 rounded-full opacity-10 pointer-events-none"
          style={{ background: 'radial-gradient(circle, #3b82f6, transparent)', transform: 'translate(30%, -30%)' }}
        />
        <div className="flex items-start justify-between mb-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-1">Pikët Totale</p>
            <p className="text-4xl font-bold font-tabular text-foreground">{kpi.totalPoints.toLocaleString()}</p>
          </div>
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ background: 'rgba(59,130,246,0.2)', color: 'var(--accent)' }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
            </svg>
          </div>
        </div>
        <div className="h-12">
          <SparklineChart data={kpi.pointsTrend} color="var(--primary)" />
        </div>
        <p className="text-xs text-muted-foreground mt-2">
          <span style={{ color: 'var(--positive)' }}>+{kpi.pointsThisWeek}</span> këtë javë
        </p>
      </div>

      {/* Rank */}
      <div className="card-elevated card-hover p-5">
        <div className="flex items-start justify-between mb-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-1">Renditja</p>
            <div className="flex items-baseline gap-1.5">
              <p className="text-4xl font-bold font-tabular text-foreground">#{kpi.rank || '—'}</p>
              <p className="text-sm text-muted-foreground">/ {kpi.totalStudents}</p>
            </div>
          </div>
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ background: 'rgba(168,85,247,0.15)', color: '#c084fc' }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M8 21H5a2 2 0 0 1-2-2v-1a5 5 0 0 1 5-5h8a5 5 0 0 1 5 5v1a2 2 0 0 1-2 2h-3" />
              <circle cx="12" cy="7" r="4" />
              <line x1="12" y1="3" x2="12" y2="1" />
            </svg>
          </div>
        </div>
        <div className="h-12">
          <SparklineChart data={kpi.rankTrend} color="#a855f7" />
        </div>
        <p className="text-xs text-muted-foreground mt-2">Renditja gjithëkohë sipas XP</p>
      </div>

      {/* Accuracy */}
      <div className="card-elevated card-hover p-5">
        <div className="flex items-start justify-between mb-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-1">Saktësia</p>
            <p className="text-4xl font-bold font-tabular text-foreground">{kpi.accuracy}%</p>
          </div>
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ background: 'rgba(34,197,94,0.12)', color: '#4ade80' }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>
        </div>
        <div className="h-12">
          <SparklineChart data={kpi.accuracyTrend} color="var(--positive)" />
        </div>
        <p className="text-xs text-muted-foreground mt-2">
          <span style={{ color: kpi.accuracyDeltaFromLastWeek >= 0 ? 'var(--positive)' : '#f87171' }}>
            {kpi.accuracyDeltaFromLastWeek >= 0 ? '+' : ''}
            {kpi.accuracyDeltaFromLastWeek}%
          </span>{' '}
          nga java kaluar
        </p>
      </div>

      {/* Streak + Quiz Progress */}
      <div className="card-elevated card-hover p-5">
        <div className="flex items-start justify-between mb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-1">Streak</p>
            <div className="flex items-baseline gap-1.5">
              <p className="text-4xl font-bold font-tabular text-foreground">{kpi.streak}</p>
              <p className="text-sm text-muted-foreground">ditë</p>
            </div>
          </div>
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ background: 'rgba(245,158,11,0.12)', color: '#fbbf24' }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
            </svg>
          </div>
        </div>
        <div className="space-y-2">
          <div className="flex justify-between text-xs">
            <span className="text-muted-foreground">Quiz-et</span>
            <span className="text-foreground font-medium font-tabular">
              {kpi.quizzesCompleted}/{kpi.quizzesAvailable}
            </span>
          </div>
          <div className="progress-bar">
            <div
              className="progress-fill"
              style={{
                width: `${kpi.quizzesAvailable > 0 ? Math.min((kpi.quizzesCompleted / kpi.quizzesAvailable) * 100, 100) : 0}%`,
              }}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            {Math.max(kpi.quizzesAvailable - kpi.quizzesCompleted, 0)} quiz ende pa bërë
          </p>
        </div>
      </div>
    </div>
  );
}