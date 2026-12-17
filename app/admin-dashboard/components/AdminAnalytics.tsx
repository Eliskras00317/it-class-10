'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import type { AdminAnalyticsData } from '../hooks/useAdminAnalytics';

const WeeklyActivityChart = dynamic(() => import('./WeeklyActivityChart'), { ssr: false });
const SubjectCompletionChart = dynamic(() => import('./SubjectCompletionChart'), { ssr: false });

interface AdminAnalyticsProps {
  data: AdminAnalyticsData | null;
  loading: boolean;
  error: string | null;
  realtimeStatus: string;
}

function RealtimeBadge({ status }: { status: string }) {
  const live = status === 'SUBSCRIBED';
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs ${live ? 'text-green-400 bg-green-500/10' : 'text-yellow-400 bg-yellow-500/10'}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${live ? 'bg-green-400' : 'bg-yellow-400'}`} />
      {live ? 'Live' : 'Lidhja live po bëhet…'}
    </span>
  );
}

export default function AdminAnalytics({ data, loading, error, realtimeStatus }: AdminAnalyticsProps) {
  if (loading && !data) return <div className="p-8 text-sm text-muted-foreground">Duke ngarkuar analitikën…</div>;
  if (!data) {
    return <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-5 text-sm text-red-300">Nuk u ngarkuan të dhënat e panelit: {error ?? 'Kontrollo lidhjen me Supabase dhe politikat e leximit (RLS).'}</div>;
  }
  const topStudents = data.top_students;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-foreground">Analitika e Platformës</h2>
          <p className="text-sm text-muted-foreground mt-0.5">Aktiviteti i nxënësve dhe progresi sipas lëndëve</p>
        </div>
        <RealtimeBadge status={realtimeStatus} />
      </div>
      {error && <p className="rounded-lg border border-yellow-500/20 bg-yellow-500/5 p-3 text-xs text-yellow-300">Rifreskimi i fundit pati gabim; po shfaqen të dhënat e fundit të ngarkuara. {error}</p>}

      <div className="grid grid-cols-1 xl:grid-cols-2 2xl:grid-cols-2 gap-6">
        <div className="card-elevated p-5">
          <div className="mb-4"><h3 className="text-sm font-bold text-foreground">Aktiviteti Javor</h3><p className="text-xs text-muted-foreground mt-0.5">Tentativa quiz dhe nxënës aktivë — 7 ditët e fundit</p></div>
          <div className="h-64">{data.weekly.some((point) => point.attempts > 0) ? <WeeklyActivityChart data={data.weekly} /> : <div className="h-full flex items-center justify-center text-sm text-muted-foreground">Nuk ka tentativa në 7 ditët e fundit</div>}</div>
        </div>
        <div className="card-elevated p-5">
          <div className="mb-4"><h3 className="text-sm font-bold text-foreground">Progresi sipas Lëndës</h3><p className="text-xs text-muted-foreground mt-0.5">Përfundimi mesatar i materialeve të publikuara për nxënësit e aprovuar</p></div>
          <div className="h-64"><SubjectCompletionChart data={data.subjects} /></div>
        </div>
      </div>

      <div className="card-elevated p-5">
        <div className="mb-5"><h3 className="text-sm font-bold text-foreground">Shpërndarja e Rezultateve</h3><p className="text-xs text-muted-foreground mt-0.5">Tentativat e quiz-eve sipas nivelit të saktësisë</p></div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { id: 'score-90', label: '90–100%', value: data.distribution.excellent, color: '#4ade80', bg: 'rgba(34,197,94,0.1)' },
            { id: 'score-75', label: '75–89%', value: data.distribution.good, color: '#60a5fa', bg: 'rgba(59,130,246,0.1)' },
            { id: 'score-55', label: '55–74%', value: data.distribution.ok, color: '#fbbf24', bg: 'rgba(245,158,11,0.1)' },
            { id: 'score-low', label: 'Nën 55%', value: data.distribution.low, color: '#f87171', bg: 'rgba(239,68,68,0.1)' },
          ].map((band) => <div key={band.id} className="rounded-xl p-4 text-center" style={{ background: band.bg, border: `1px solid ${band.color}30` }}><p className="text-3xl font-bold font-tabular mb-1" style={{ color: band.color }}>{band.value.toLocaleString()}</p><p className="text-xs font-semibold text-foreground">{band.label}</p><p className="text-xs text-muted-foreground mt-0.5">tentativa</p></div>)}
        </div>
      </div>

      <div className="card-elevated p-5">
        <div className="mb-4"><h3 className="text-sm font-bold text-foreground">Nxënësit më të mirë</h3><p className="text-xs text-muted-foreground mt-0.5">Renditur sipas pikëve totale dhe saktësisë mesatare</p></div>
        {topStudents.length === 0 ? <p className="text-sm text-muted-foreground py-6 text-center">Ende s’ka të dhëna të mjaftueshme.</p> : (
          <div className="space-y-3">
            {topStudents.map((student, index) => (
              <div key={student.id} className="flex items-center gap-4 p-3 rounded-xl hover:bg-white/5 transition-colors">
                <div className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0" style={{ background: index === 0 ? 'rgba(245,158,11,0.2)' : index === 1 ? 'rgba(156,163,175,0.2)' : index === 2 ? 'rgba(180,83,9,0.2)' : 'var(--secondary)', color: index === 0 ? '#fbbf24' : index === 1 ? '#d1d5db' : index === 2 ? '#d97706' : 'var(--muted-foreground)' }}>{index + 1}</div>
                <div className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0" style={{ background: 'var(--secondary)', color: 'var(--accent)' }}>{student.name.charAt(0)}</div>
                <div className="flex-1 min-w-0"><p className="text-sm font-semibold text-foreground">{student.name}</p><p className="text-xs text-muted-foreground">{student.section}</p></div>
                <div className="hidden sm:flex items-center gap-6 flex-shrink-0">
                  <div className="text-right"><p className="text-sm font-bold font-tabular text-foreground">{student.points.toLocaleString()}</p><p className="text-xs text-muted-foreground">pikë</p></div>
                  <div className="text-right"><p className="text-sm font-bold font-tabular" style={{ color: student.accuracy >= 85 ? '#4ade80' : student.accuracy >= 70 ? '#fbbf24' : '#f87171' }}>{student.accuracy}%</p><p className="text-xs text-muted-foreground">saktësi</p></div>
                  <div className="text-right"><p className="text-sm font-bold font-tabular text-foreground">{student.quizzes}</p><p className="text-xs text-muted-foreground">quiz</p></div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
