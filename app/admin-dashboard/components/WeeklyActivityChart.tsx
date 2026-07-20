'use client';

import React from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';

// Mock data — Backend integration point: fetch from /api/admin/analytics/weekly
const data = [
  { day: 'E Hën', attempts: 28, active: 19 },
  { day: 'E Mar', attempts: 42, active: 27 },
  { day: 'E Mër', attempts: 35, active: 23 },
  { day: 'E Enj', attempts: 51, active: 31 },
  { day: 'E Pre', attempts: 63, active: 38 },
  { day: 'E Sht', attempts: 43, active: 28 },
  { day: 'E Die', attempts: 18, active: 12 },
];

const CustomTooltip = ({ active, payload, label }: { active?: boolean; payload?: { value: number; name: string; color: string }[]; label?: string }) => {
  if (!active || !payload) return null;
  return (
    <div className="card-elevated px-4 py-3 text-xs space-y-1.5 shadow-elevated">
      <p className="font-semibold text-foreground mb-2">{label}</p>
      {payload.map((entry, i) => (
        <div key={`tooltip-entry-${i}`} className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: entry.color }} />
          <span className="text-muted-foreground">{entry.name}:</span>
          <span className="font-semibold text-foreground font-tabular">{entry.value}</span>
        </div>
      ))}
    </div>
  );
};

export default function WeeklyActivityChart() {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
        <defs>
          <linearGradient id="gradAttempts" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.25} />
            <stop offset="95%" stopColor="var(--primary)" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="gradActive" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#a855f7" stopOpacity={0.2} />
            <stop offset="95%" stopColor="#a855f7" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
        <XAxis dataKey="day" tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} axisLine={false} tickLine={false} />
        <YAxis tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} axisLine={false} tickLine={false} />
        <Tooltip content={<CustomTooltip />} />
        <Legend
          wrapperStyle={{ fontSize: '12px', color: 'var(--muted-foreground)', paddingTop: '8px' }}
        />
        <Area type="monotone" dataKey="attempts" name="Tentativa" stroke="var(--primary)" strokeWidth={2} fill="url(#gradAttempts)" dot={false} />
        <Area type="monotone" dataKey="active" name="Aktiv" stroke="#a855f7" strokeWidth={2} fill="url(#gradActive)" dot={false} />
      </AreaChart>
    </ResponsiveContainer>
  );
}