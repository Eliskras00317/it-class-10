'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

interface Entry {
  id: string;
  name: string;
  points: number;
  level: string;
  section: string;
  isMe: boolean;
}

interface Props {
  studentId: string;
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
  if (rank === 1) return <span className="text-base font-bold rank-gold">🥇</span>;
  if (rank === 2) return <span className="text-base font-bold rank-silver">🥈</span>;
  if (rank === 3) return <span className="text-base font-bold rank-bronze">🥉</span>;
  return <span className="text-sm font-bold text-muted-foreground font-tabular">#{rank}</span>;
};

const DAY_MS = 24 * 60 * 60 * 1000;

export default function LeaderboardPreview({ studentId }: Props) {
  const router = useRouter();
  const [entries, setEntries] = useState<Entry[] | null>(null);

  useEffect(() => {
    const load = async () => {
      const { data: students } = await supabase
        .from('students')
        .select('id, full_name, class, xp')
        .eq('status', 'approved');
      const studentRows = students ?? [];

      const sinceDate = new Date(Date.now() - 7 * DAY_MS).toISOString();
      const pointsByStudent = new Map<string, number>();

      // Përdor xp_log për javore nëse ekziston (më i saktë sipas kohës reale);
      // përndryshe bie mbrapa te agregimi nga quiz_attempts (sipas emrit).
      try {
        const { data: xpLogRows, error } = await supabase
          .from('xp_log')
          .select('student_id, amount, created_at')
          .gte('created_at', sinceDate);
        if (error) throw error;
        (xpLogRows ?? []).forEach((r: any) => {
          pointsByStudent.set(r.student_id, (pointsByStudent.get(r.student_id) ?? 0) + r.amount);
        });
      } catch {
        const { data: attempts } = await supabase
          .from('quiz_attempts')
          .select('student_name, score, created_at')
          .gte('created_at', sinceDate);
        const byName = new Map<string, number>();
        (attempts ?? []).forEach((a: any) => {
          byName.set(a.student_name, (byName.get(a.student_name) ?? 0) + (a.score ?? 0));
        });
        studentRows.forEach((s: any) => {
          if (byName.has(s.full_name)) pointsByStudent.set(s.id, byName.get(s.full_name)!);
        });
      }

      const built: Entry[] = studentRows.map((s: any) => ({
        id: s.id,
        name: s.full_name,
        points: pointsByStudent.get(s.id) ?? 0,
        level: getLevel(s.xp ?? 0),
        section: s.class,
        isMe: s.id === studentId,
      }));

      built.sort((a, b) => b.points - a.points);
      setEntries(built.slice(0, 10));
    };

    load();
  }, [studentId]);

  if (!entries) {
    return (
      <div className="card-elevated p-5">
        <p className="text-sm text-muted-foreground">Duke ngarkuar leaderboard-in...</p>
      </div>
    );
  }

  return (
    <div className="card-elevated p-5">
      <div className="flex items-center justify-between mb-5">
        <div>
          <h2 className="text-base font-bold text-foreground">Leaderboard</h2>
          <p className="text-xs text-muted-foreground mt-0.5">Top 10 nxënës këtë javë</p>
        </div>
        <span
          className="text-xs font-semibold px-2 py-1 rounded-lg"
          style={{ background: 'rgba(59,130,246,0.1)', color: 'var(--accent)' }}
        >
          Javore
        </span>
      </div>

      <div className="space-y-2">
        {entries.map((entry, idx) => {
          const rank = idx + 1;
          return (
            <div
              key={entry.id}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-150 ${
                entry.isMe ? 'ring-1 ring-primary/40' : 'hover:bg-white/5'
              }`}
              style={entry.isMe ? { background: 'rgba(59,130,246,0.08)' } : {}}
            >
              <div className="w-7 text-center flex-shrink-0">{rankDisplay(rank)}</div>

              <div
                className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
                style={{ background: entry.isMe ? 'var(--primary)' : 'var(--secondary)', color: entry.isMe ? 'white' : 'var(--muted-foreground)' }}
              >
                {entry.name.charAt(0)}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className={`text-sm font-semibold truncate ${entry.isMe ? 'text-primary' : 'text-foreground'}`}>
                    {entry.name}
                  </p>
                  {entry.isMe && <span className="text-xs text-muted-foreground font-normal">(ti)</span>}
                </div>
                <p className="text-xs text-muted-foreground">{entry.section}</p>
              </div>

              <div className="flex flex-col items-end gap-1 flex-shrink-0">
                <span className="text-sm font-bold font-tabular text-foreground">{entry.points.toLocaleString()}</span>
                <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${levelColors[entry.level]}`}>{entry.level}</span>
              </div>
            </div>
          );
        })}
        {entries.length === 0 && <p className="text-sm text-muted-foreground">Ende s'ka të dhëna.</p>}
      </div>

      <div className="mt-4 pt-4 border-t border-border">
        <button
          onClick={() => router.push('/leaderboard')}
          className="w-full text-center text-sm text-primary hover:text-accent transition-colors font-medium py-1"
        >
          Shiko leaderboard të plotë →
        </button>
      </div>
    </div>
  );
}