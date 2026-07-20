'use client';

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

interface KPIStat {
  id: string;
  label: string;
  value: string;
  sub: string;
  icon: React.ReactNode;
  trend: string;
  trendPositive: boolean;
  bg: string;
  iconBg: string;
  iconColor: string;
  alert?: boolean;
}

const ICONS: Record<string, React.ReactNode> = {
  total: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  ),
  pending: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  ),
  quizzes: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="10" />
      <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
      <line x1="12" y1="17" x2="12.01" y2="17" strokeWidth="3" strokeLinecap="round" />
    </svg>
  ),
  avg: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
    </svg>
  ),
  active: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="10" />
      <path d="M8 14s1.5 2 4 2 4-2 4-2" />
      <line x1="9" y1="9" x2="9.01" y2="9" strokeWidth="3" strokeLinecap="round" />
      <line x1="15" y1="9" x2="15.01" y2="9" strokeWidth="3" strokeLinecap="round" />
    </svg>
  ),
  topscore: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
    </svg>
  ),
};

const getLevel = (xp: number) => {
  if (xp >= 3000) return 'Advanced';
  if (xp >= 1500) return 'Intermediate';
  return 'Beginner';
};

export default function AdminKPIGrid() {
  const [stats, setStats] = useState<KPIStat[] | null>(null);

  const fetchStats = async () => {
    // Studentë të aprovuar
    const { data: approvedStudents } = await supabase
      .from('students')
      .select('id, full_name, class, xp, last_active_date')
      .eq('status', 'approved');

    // Kërkesa në pritje
    const { count: pendingCount } = await supabase
      .from('students')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'pending');

    // Tentativat e quiz-eve (të gjitha, për total + sot)
    const { data: attempts } = await supabase
      .from('quiz_attempts')
      .select('accuracy, created_at');

    const students = approvedStudents ?? [];
    const allAttempts = attempts ?? [];

    const todayStr = new Date().toISOString().slice(0, 10);

    const totalStudents = students.length;
    const totalPending = pendingCount ?? 0;
    const totalQuizCompletions = allAttempts.length;
    const attemptsToday = allAttempts.filter((a) => a.created_at?.slice(0, 10) === todayStr).length;
    const avgAccuracy =
      allAttempts.length > 0
        ? Math.round(allAttempts.reduce((sum, a) => sum + (a.accuracy ?? 0), 0) / allAttempts.length)
        : 0;
    const activeToday = students.filter((s) => s.last_active_date === todayStr).length;
    const activePct = totalStudents > 0 ? Math.round((activeToday / totalStudents) * 100) : 0;

    const topStudent = [...students].sort((a, b) => (b.xp ?? 0) - (a.xp ?? 0))[0];

    setStats([
      {
        id: 'kpi-total',
        label: 'Nxënës Total',
        value: String(totalStudents),
        sub: 'Nxënës të aprovuar',
        icon: ICONS.total,
        trend: '',
        trendPositive: true,
        bg: 'rgba(59,130,246,0.08)',
        iconBg: 'rgba(59,130,246,0.15)',
        iconColor: 'var(--accent)',
      },
      {
        id: 'kpi-pending',
        label: 'Në Pritje',
        value: String(totalPending),
        sub: 'Nxënës pa miratim',
        icon: ICONS.pending,
        trend: totalPending > 0 ? 'Kërkon vëmendje' : 'Gjithçka e shqyrtuar',
        trendPositive: totalPending === 0,
        bg: 'rgba(245,158,11,0.06)',
        iconBg: 'rgba(245,158,11,0.15)',
        iconColor: '#fbbf24',
        alert: totalPending > 0,
      },
      {
        id: 'kpi-quizzes',
        label: 'Quiz Completions',
        value: String(totalQuizCompletions),
        sub: `Sot: ${attemptsToday} tentativa`,
        icon: ICONS.quizzes,
        trend: '',
        trendPositive: true,
        bg: 'rgba(168,85,247,0.06)',
        iconBg: 'rgba(168,85,247,0.15)',
        iconColor: '#c084fc',
      },
      {
        id: 'kpi-avg',
        label: 'Mesatarja e Klasës',
        value: `${avgAccuracy}%`,
        sub: 'Saktësi mesatare',
        icon: ICONS.avg,
        trend: '',
        trendPositive: avgAccuracy >= 60,
        bg: 'rgba(34,197,94,0.06)',
        iconBg: 'rgba(34,197,94,0.12)',
        iconColor: '#4ade80',
      },
      {
        id: 'kpi-active',
        label: 'Aktiv Sot',
        value: String(activeToday),
        sub: 'Nxënës të kyçur sot',
        icon: ICONS.active,
        trend: `${activePct}% e klasës totale`,
        trendPositive: true,
        bg: 'rgba(6,182,212,0.06)',
        iconBg: 'rgba(6,182,212,0.15)',
        iconColor: '#22d3ee',
      },
      {
        id: 'kpi-topscore',
        label: 'Rezultati Më i Lartë',
        value: topStudent ? (topStudent.xp ?? 0).toLocaleString() : '0',
        sub: topStudent ? `${topStudent.full_name} · ${topStudent.class}` : 'Ende pa të dhëna',
        icon: ICONS.topscore,
        trend: topStudent ? `Nivel: ${getLevel(topStudent.xp ?? 0)}` : '',
        trendPositive: true,
        bg: 'rgba(245,158,11,0.06)',
        iconBg: 'rgba(245,158,11,0.15)',
        iconColor: '#fbbf24',
      },
    ]);
  };

  useEffect(() => {
    fetchStats();

    const channel = supabase
      .channel('admin-kpi-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'students' }, () => {
        fetchStats();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'quiz_attempts' }, () => {
        fetchStats();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  if (!stats) {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 2xl:grid-cols-6 gap-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={`kpi-skeleton-${i}`} className="card-elevated p-4 h-32 animate-pulse" style={{ background: 'var(--secondary)' }} />
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 2xl:grid-cols-6 gap-4">
      {stats.map((stat) => (
        <div
          key={stat.id}
          className="card-elevated card-hover p-4 relative overflow-hidden"
          style={{ background: stat.bg }}
        >
          {stat.alert && (
            <span
              className="absolute top-2 right-2 w-2 h-2 rounded-full animate-pulse"
              style={{ background: 'var(--warning)' }}
            />
          )}
          <div className="flex items-start justify-between mb-3">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
              style={{ background: stat.iconBg, color: stat.iconColor }}
            >
              {stat.icon}
            </div>
          </div>
          <p className="text-2xl font-bold font-tabular text-foreground mb-0.5">{stat.value}</p>
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">{stat.label}</p>
          <p className="text-xs text-muted-foreground leading-tight">{stat.sub}</p>
          {stat.trend && (
            <p
              className="text-xs font-medium mt-2"
              style={{ color: stat.trendPositive ? 'var(--positive)' : 'var(--warning)' }}
            >
              {stat.trend}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}