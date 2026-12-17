'use client';

import React from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Cell } from 'recharts';
import type { AdminAnalyticsData } from '../hooks/useAdminAnalytics';

const COLORS = ['var(--primary)', '#a855f7', '#22c55e', '#f59e0b', '#ef4444', '#06b6d4'];

export default function SubjectCompletionChart({ data }: { data: AdminAnalyticsData['subjects'] }) {
  if (data.length === 0) {
    return <div className="h-full flex items-center justify-center text-sm text-muted-foreground">Nuk ka materiale tÃ« publikuara ende</div>;
  }
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: -12 }} barSize={28}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
        <XAxis dataKey="subject" tick={{ fill: 'var(--muted-foreground)', fontSize: 10 }} axisLine={false} tickLine={false} />
        <YAxis domain={[0, 100]} tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(value) => `${value}%`} />
        <Tooltip formatter={(value) => [`${value}%`, 'PÃ«rfundim']} contentStyle={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12 }} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
        <Bar dataKey="progress" radius={[4, 4, 0, 0]}>
          {data.map((_, index) => <Cell key={`subject-${index}`} fill={COLORS[index % COLORS.length]} fillOpacity={0.85} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
