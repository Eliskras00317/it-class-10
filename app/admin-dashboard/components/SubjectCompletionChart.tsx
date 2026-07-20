'use client';

import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts';

// Mock data — Backend integration point: fetch from /api/admin/analytics/subjects
const data = [
  { name: 'Kodimi', completion: 72, color: 'var(--primary)' },
  { name: 'Networking', completion: 58, color: '#a855f7' },
  { name: 'Programim', completion: 44, color: '#22c55e' },
  { name: 'Puna Ekipore', completion: 91, color: '#f59e0b' },
  { name: 'Databaza', completion: 31, color: '#ef4444' },
  { name: 'Sisteme Op.', completion: 67, color: '#06b6d4' },
];

const CustomTooltip = ({ active, payload, label }: { active?: boolean; payload?: { value: number }[]; label?: string }) => {
  if (!active || !payload) return null;
  return (
    <div className="card-elevated px-3 py-2.5 text-xs shadow-elevated">
      <p className="font-semibold text-foreground mb-1">{label}</p>
      <p className="text-muted-foreground">
        Përfundim: <span className="font-bold text-foreground font-tabular">{payload[0]?.value}%</span>
      </p>
    </div>
  );
};

export default function SubjectCompletionChart() {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: -20 }} barSize={28}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
        <XAxis dataKey="name" tick={{ fill: 'var(--muted-foreground)', fontSize: 10 }} axisLine={false} tickLine={false} />
        <YAxis domain={[0, 100]} tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}%`} />
        <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
        <Bar dataKey="completion" radius={[4, 4, 0, 0]}>
          {data.map((entry, index) => (
            <Cell key={`cell-subj-${index}`} fill={entry.color} fillOpacity={0.85} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}