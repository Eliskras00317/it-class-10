'use client';

import React from 'react';
import { Activity, Clock, HelpCircle, Smile, Star, Users } from 'lucide-react';
import type { AdminAnalyticsData } from '../hooks/useAdminAnalytics';

interface AdminKPIGridProps {
  data: AdminAnalyticsData | null;
  loading: boolean;
}

export default function AdminKPIGrid({ data, loading }: AdminKPIGridProps) {
  if (loading && !data) {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 2xl:grid-cols-6 gap-4">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={`kpi-skeleton-${index}`} className="card-elevated p-4 h-32 animate-pulse" style={{ background: 'var(--secondary)' }} />
        ))}
      </div>
    );
  }
  if (!data) return null;

  const activePct = data.students.total > 0 ? Math.round((data.students.active_today / data.students.total) * 100) : 0;
  const cards = [
    { Icon: Users, color: 'var(--accent)', label: 'Nxënës total', value: data.students.total.toLocaleString(), sub: 'Nxënës të aprovuar' },
    { Icon: Clock, color: '#fbbf24', label: 'Në pritje', value: data.students.pending.toLocaleString(), sub: 'Nxënës pa miratim', note: data.students.pending ? 'Kërkon vëmendje' : 'Gjithçka e shqyrtuar', noteColor: data.students.pending ? 'var(--warning)' : 'var(--positive)' },
    { Icon: HelpCircle, color: '#c084fc', label: 'Quiz completions', value: data.quiz.completions.toLocaleString(), sub: `Sot: ${data.quiz.today} tentativa` },
    { Icon: Activity, color: '#4ade80', label: 'Mesatarja e klasës', value: `${data.quiz.avg_accuracy}%`, sub: 'Saktësi mesatare' },
    { Icon: Smile, color: '#22d3ee', label: 'Aktiv sot', value: data.students.active_today.toLocaleString(), sub: 'Nxënës aktivë sot', note: `${activePct}% e nxënësve të aprovuar`, noteColor: 'var(--positive)' },
    { Icon: Star, color: '#fbbf24', label: 'Rezultati më i lartë', value: (data.top_student?.xp ?? 0).toLocaleString(), sub: data.top_student ? `${data.top_student.full_name} · ${data.top_student.class_name}` : 'Ende pa të dhëna' },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 2xl:grid-cols-6 gap-4">
      {cards.map(({ Icon, color, label, value, sub, note, noteColor }) => (
        <div key={label} className="card-elevated card-hover p-4 rounded-xl border border-border bg-card">
          <div className="w-9 h-9 rounded-xl bg-white/5 flex items-center justify-center mb-3" style={{ color }}><Icon size={18} /></div>
          <p className="text-2xl font-bold font-tabular text-foreground">{value}</p>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mt-1">{label}</p>
          <p className="text-xs text-muted-foreground">{sub}</p>
          {note && <p className="text-xs font-medium mt-2" style={{ color: noteColor }}>{note}</p>}
        </div>
      ))}
    </div>
  );
}
