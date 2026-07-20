'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

interface Attempt {
  id: string;
  quizName: string;
  subject: string;
  difficulty: string;
  score: number;
  maxScore: number;
  accuracy: number;
  date: string;
  timeTaken: string | null;
}

interface Props {
  studentId: string;
}

const MONTHS_SQ = ['Jan', 'Shk', 'Mar', 'Pri', 'Maj', 'Qer', 'Kor', 'Gus', 'Sht', 'Tet', 'Nën', 'Dhj'];
function formatDateSq(iso: string): string {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS_SQ[d.getMonth()]} ${d.getFullYear()}`;
}
function formatTime(seconds: number | null): string | null {
  if (seconds == null) return null;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

const difficultyStyle: Record<string, { bg: string; color: string; label: string }> = {
  beginner: { bg: 'rgba(34,197,94,0.1)', color: '#4ade80', label: 'Easy' },
  intermediate: { bg: 'rgba(245,158,11,0.1)', color: '#fbbf24', label: 'Medium' },
  advanced: { bg: 'rgba(239,68,68,0.1)', color: '#f87171', label: 'Hard' },
};

export default function RecentQuizActivity({ studentId }: Props) {
  const router = useRouter();
  const [attempts, setAttempts] = useState<Attempt[] | null>(null);

  useEffect(() => {
    const load = async () => {
      const { data: student } = await supabase.from('students').select('full_name').eq('id', studentId).single();
      if (!student) return;

      const { data: rows } = await supabase
        .from('quiz_attempts')
        .select('id, score, max_score, accuracy, created_at, time_taken_seconds, quizzes(title, subject, difficulty)')
        .eq('student_name', student.full_name)
        .order('created_at', { ascending: false })
        .limit(5);

      const built: Attempt[] = (rows ?? []).map((r: any) => ({
        id: r.id,
        quizName: r.quizzes?.title ?? 'Quiz i fshirë',
        subject: r.quizzes?.subject ?? '—',
        difficulty: r.quizzes?.difficulty ?? 'intermediate',
        score: r.score ?? 0,
        maxScore: r.max_score ?? 0,
        accuracy: r.accuracy ?? 0,
        date: formatDateSq(r.created_at),
        timeTaken: formatTime(r.time_taken_seconds),
      }));

      setAttempts(built);
    };

    load();
  }, [studentId]);

  if (!attempts) {
    return (
      <div className="card-elevated p-5">
        <p className="text-sm text-muted-foreground">Duke ngarkuar aktivitetin...</p>
      </div>
    );
  }

  return (
    <div className="card-elevated p-5">
      <div className="flex items-center justify-between mb-5">
        <div>
          <h2 className="text-base font-bold text-foreground">Aktiviteti i Fundit</h2>
          <p className="text-xs text-muted-foreground mt-0.5">Quiz-et e fundit që ke bërë</p>
        </div>
        <button
          onClick={() => router.push('/quizzes')}
          className="text-xs text-primary hover:text-accent transition-colors font-medium"
        >
          Shiko të gjitha →
        </button>
      </div>

      <div className="space-y-3">
        {attempts.map((att) => {
          const pct = att.maxScore > 0 ? Math.round((att.score / att.maxScore) * 100) : 0;
          const isGood = att.accuracy >= 75;
          const diffStyle = difficultyStyle[att.difficulty] ?? difficultyStyle.intermediate;
          return (
            <div
              key={att.id}
              className="flex items-center gap-4 p-3 rounded-xl transition-all duration-150 hover:bg-white/5 cursor-pointer"
              style={{ border: '1px solid transparent' }}
            >
              {/* Score circle */}
              <div
                className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 font-bold text-sm font-tabular"
                style={{
                  background: isGood ? 'rgba(34,197,94,0.1)' : att.accuracy < 60 ? 'rgba(239,68,68,0.1)' : 'rgba(245,158,11,0.1)',
                  color: isGood ? '#4ade80' : att.accuracy < 60 ? '#f87171' : '#fbbf24',
                  border: `1px solid ${isGood ? 'rgba(34,197,94,0.2)' : att.accuracy < 60 ? 'rgba(239,68,68,0.2)' : 'rgba(245,158,11,0.2)'}`,
                }}
              >
                {pct}%
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-foreground truncate mb-0.5">{att.quizName}</p>
                <div className="flex items-center gap-3 text-xs text-muted-foreground flex-wrap">
                  <span>{att.subject}</span>
                  <span>·</span>
                  <span>{att.score}/{att.maxScore} pikë</span>
                  {att.timeTaken && (
                    <>
                      <span>·</span>
                      <span>⏱ {att.timeTaken}</span>
                    </>
                  )}
                </div>
              </div>

              {/* Right */}
              <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
                <span className="text-xs font-semibold px-2 py-0.5 rounded-md" style={{ background: diffStyle.bg, color: diffStyle.color }}>
                  {diffStyle.label}
                </span>
                <span className="text-xs text-muted-foreground">{att.date}</span>
              </div>
            </div>
          );
        })}
        {attempts.length === 0 && (
          <p className="text-sm text-muted-foreground">Ende s'ke kryer asnjë quiz.</p>
        )}
      </div>
    </div>
  );
}