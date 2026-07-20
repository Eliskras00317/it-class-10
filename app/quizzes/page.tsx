'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import AppLayout from '@/components/ui/AppLayout';
import { supabase } from '@/lib/supabase';

// ─── Types ────────────────────────────────────────────────────────────────────

interface AvailableQuiz {
  id: string;
  title: string;
  subject: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  questions: number;
  timeLimit: string;
  points: number;
  icon: string;
  color: string;
}

interface CompletedAttempt {
  id: string;
  quizId: string;
  title: string;
  subject: string;
  score: number;
  maxScore: number;
  accuracy: number;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  date: string;
  icon: string;
}

const diffStyle: Record<string, { bg: string; color: string; label: string }> = {
  Easy: { bg: 'rgba(34,197,94,0.1)', color: '#4ade80', label: 'Easy' },
  Medium: { bg: 'rgba(245,158,11,0.1)', color: '#fbbf24', label: 'Medium' },
  Hard: { bg: 'rgba(239,68,68,0.1)', color: '#f87171', label: 'Hard' },
};

const difficultyToDisplay: Record<string, keyof typeof diffStyle> = {
  beginner: 'Easy',
  intermediate: 'Medium',
  advanced: 'Hard',
};

const subjectStyle: Record<string, { icon: string; color: string }> = {
  Databases: { icon: '🗄️', color: '#ef4444' },
  Networking: { icon: '🌐', color: '#a855f7' },
  'Operating Systems': { icon: '🖥️', color: '#06b6d4' },
  Programming: { icon: '⌨️', color: '#22c55e' },
  'Web Development': { icon: '💻', color: '#f59e0b' },
  'Data Encoding': { icon: '💾', color: 'var(--primary)' },
};

const monthsSq = [
  'Jan', 'Shk', 'Mar', 'Pri', 'Maj', 'Qer',
  'Kor', 'Gus', 'Sht', 'Tet', 'Nën', 'Dhj',
];

function formatDateSq(iso: string): string {
  const d = new Date(iso);
  return `${d.getDate()} ${monthsSq[d.getMonth()]} ${d.getFullYear()}`;
}

export default function QuizzesPage() {
  const [tab, setTab] = useState<'available' | 'completed'>('available');
  const [availableQuizzes, setAvailableQuizzes] = useState<AvailableQuiz[]>([]);
  const [completedQuizzes, setCompletedQuizzes] = useState<CompletedAttempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [studentName, setStudentName] = useState('Nxënës');
  const router = useRouter();

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      let currentFullName = '';
      if (user) {
        const { data: student } = await supabase
          .from('students')
          .select('full_name')
          .eq('auth_id', user.id)
          .single();
        if (student) {
          currentFullName = student.full_name;
          setStudentName(student.full_name);
        }
      }

      const { data: quizRows, error: quizError } = await supabase
        .from('quizzes')
        .select('*')
        .eq('status', 'published')
        .order('created_at', { ascending: false });

      if (quizError) {
        toast.error('Nuk u arrit të ngarkohen quiz-et: ' + quizError.message);
        setLoading(false);
        return;
      }

      const { data: questionRows } = await supabase.from('questions').select('quiz_id');
      const counts: Record<string, number> = {};
      (questionRows ?? []).forEach((r: any) => {
        counts[r.quiz_id] = (counts[r.quiz_id] ?? 0) + 1;
      });

      const { data: attemptRows, error: attemptError } = await supabase
        .from('quiz_attempts')
        .select('*, quizzes(title, subject, difficulty)')
        .eq('student_name', currentFullName)
        .order('created_at', { ascending: false });

      let completedQuizIds = new Set<string>();

      if (attemptError) {
        toast.error('Nuk u arrit të ngarkohet historiku: ' + attemptError.message);
      } else {
        const mappedCompleted: CompletedAttempt[] = (attemptRows ?? [])
          .filter((row: any) => row.quizzes)
          .map((row: any) => {
            const style = subjectStyle[row.quizzes.subject] ?? { icon: '📘', color: 'var(--primary)' };
            return {
              id: row.id,
              quizId: row.quiz_id,
              title: row.quizzes.title,
              subject: row.quizzes.subject,
              score: row.score,
              maxScore: row.max_score,
              accuracy: row.accuracy,
              difficulty: row.quizzes.difficulty,
              date: formatDateSq(row.created_at),
              icon: style.icon,
            };
          });
        setCompletedQuizzes(mappedCompleted);
        completedQuizIds = new Set(mappedCompleted.map((c) => c.quizId));
      }

      const mappedAvailable: AvailableQuiz[] = (quizRows ?? [])
        .filter((row: any) => !completedQuizIds.has(row.id))
        .map((row: any) => {
          const style = subjectStyle[row.subject] ?? { icon: '📘', color: 'var(--primary)' };
          return {
            id: row.id,
            title: row.title,
            subject: row.subject,
            difficulty: row.difficulty,
            questions: counts[row.id] ?? 0,
            timeLimit: `${row.time_limit} min`,
            points: row.xp_reward,
            icon: style.icon,
            color: style.color,
          };
        });
      setAvailableQuizzes(mappedAvailable);
    } catch (err: any) {
      toast.error('Gabim lidhjeje: ' + (err.message ?? 'Unknown error'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const totalCompleted = completedQuizzes.length;
  const totalPoints = completedQuizzes.reduce((sum, a) => sum + a.score, 0);
  const avgAccuracy =
    totalCompleted > 0
      ? Math.round(completedQuizzes.reduce((sum, a) => sum + a.accuracy, 0) / totalCompleted)
      : 0;

  return (
    <AppLayout role="student" userName={studentName} userLevel="Intermediate" userPoints={totalPoints}>
      <div className="p-6 max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-foreground">Quiz-et</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {availableQuizzes.length} quiz disponueshëm · {totalCompleted} të kryera
          </p>
        </div>

        {/* Stats row */}
        <div className="grid grid-cols-3 gap-4 mb-6">
          {[
            { label: 'Quiz të Kryera', value: String(totalCompleted), color: 'var(--primary)', icon: '✅' },
            { label: 'Pikë Totale', value: totalPoints.toLocaleString(), color: '#a855f7', icon: '⭐' },
            { label: 'Saktësia Mesatare', value: `${avgAccuracy}%`, color: '#22c55e', icon: '🎯' },
          ].map((stat) => (
            <div key={stat.label} className="card-elevated p-4 text-center">
              <div className="text-xl mb-1">{stat.icon}</div>
              <p className="text-xl font-bold font-tabular" style={{ color: stat.color }}>{stat.value}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{stat.label}</p>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div className="flex gap-1 p-1 rounded-xl mb-6" style={{ background: 'var(--secondary)' }}>
          {(['available', 'completed'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`flex-1 py-2 px-4 rounded-lg text-sm font-semibold transition-all duration-150 ${
                tab === t ? 'bg-primary text-white shadow-sm' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {t === 'available' ? `Disponueshëm (${availableQuizzes.length})` : `Të Kryera (${totalCompleted})`}
            </button>
          ))}
        </div>

        {/* Available quizzes */}
        {tab === 'available' && (
          <div className="space-y-4">
            {loading && (
              <p className="text-sm text-muted-foreground text-center py-10">Duke ngarkuar quiz-et...</p>
            )}

            {!loading && availableQuizzes.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-10">
                I ke kryer të gjitha quiz-et e disponueshme! Kthehu më vonë për quiz-e të reja.
              </p>
            )}

            {!loading &&
              availableQuizzes.map((quiz) => {
                const display = difficultyToDisplay[quiz.difficulty] ?? 'Medium';
                return (
                  <div key={quiz.id} className="card-elevated p-5 flex items-center gap-4">
                    <div
                      className="w-12 h-12 rounded-xl flex items-center justify-center text-2xl flex-shrink-0"
                      style={{ background: `${quiz.color}15`, border: `1px solid ${quiz.color}30` }}
                    >
                      {quiz.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <p className="text-sm font-bold text-foreground">{quiz.title}</p>
                        <span
                          className="text-xs font-semibold px-2 py-0.5 rounded-md"
                          style={diffStyle[display]}
                        >
                          {display}
                        </span>
                      </div>
                      <div className="flex items-center gap-4 text-xs text-muted-foreground">
                        <span>{quiz.subject}</span>
                        <span>·</span>
                        <span>{quiz.questions} pyetje</span>
                        <span>·</span>
                        <span>⏱ {quiz.timeLimit}</span>
                        <span>·</span>
                        <span style={{ color: '#fbbf24' }}>⭐ deri {quiz.points} pikë</span>
                      </div>
                    </div>
                    <button
                      onClick={() => router.push(`/quizzes/${quiz.id}`)}
                      className="btn-primary px-4 py-2 text-sm flex-shrink-0"
                    >
                      Fillo →
                    </button>
                  </div>
                );
              })}
          </div>
        )}

        {/* Completed quizzes */}
        {tab === 'completed' && (
          <div className="space-y-3">
            {loading && (
              <p className="text-sm text-muted-foreground text-center py-10">Duke ngarkuar historikun...</p>
            )}

            {!loading && completedQuizzes.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-10">
                Ende s'ke kryer asnjë quiz.
              </p>
            )}

            {!loading &&
              completedQuizzes.map((att) => {
                const pct = att.maxScore > 0 ? Math.round((att.score / att.maxScore) * 100) : 0;
                const isGood = att.accuracy >= 75;
                const display = difficultyToDisplay[att.difficulty] ?? 'Medium';
                return (
                  <div key={att.id} className="card-elevated p-4 flex items-center gap-4">
                    <div
                      className="w-12 h-12 rounded-xl flex items-center justify-center font-bold text-sm font-tabular flex-shrink-0"
                      style={{
                        background: isGood ? 'rgba(34,197,94,0.1)' : att.accuracy < 60 ? 'rgba(239,68,68,0.1)' : 'rgba(245,158,11,0.1)',
                        color: isGood ? '#4ade80' : att.accuracy < 60 ? '#f87171' : '#fbbf24',
                        border: `1px solid ${isGood ? 'rgba(34,197,94,0.2)' : att.accuracy < 60 ? 'rgba(239,68,68,0.2)' : 'rgba(245,158,11,0.2)'}`,
                      }}
                    >
                      {pct}%
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                        <p className="text-sm font-semibold text-foreground">{att.title}</p>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        <span>{att.subject}</span>
                        <span>·</span>
                        <span>{att.score}/{att.maxScore} pikë</span>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-md" style={diffStyle[display]}>
                        {display}
                      </span>
                      <span className="text-xs text-muted-foreground">{att.date}</span>
                    </div>
                  </div>
                );
              })}
          </div>
        )}
      </div>
    </AppLayout>
  );
}