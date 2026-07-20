'use client';

import { useEffect, useState, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { toast } from 'sonner';
import AppLayout from '@/components/ui/AppLayout';
import { supabase } from '@/lib/supabase';
import { checkAndAwardBadges, NewlyEarnedBadge } from '@/lib/badges';

// ─── Types ────────────────────────────────────────────────────────────────────

interface Question {
  id: string;
  type: 'mcq' | 'truefalse' | 'multiselect';
  text: string;
  options: string[];
  correctAnswer: string | string[];
  explanation: string;
  points: number;
}

interface QuizInfo {
  id: string;
  title: string;
  subject: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  xpReward: number;
  coinReward: number;
  timeLimit: number;
  passingScore: number;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

function dbRowToQuestion(row: any): Question {
  return {
    id: row.id,
    type: row.type,
    text: row.text,
    options: row.options as string[],
    correctAnswer: row.correct_answer as string | string[],
    explanation: row.explanation ?? '',
    points: row.points ?? 10,
  };
}

export default function TakeQuizPage() {
  const params = useParams();
  const router = useRouter();
  const quizId = params?.quizId as string;

  const [quiz, setQuiz] = useState<QuizInfo | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [selected, setSelected] = useState<string | string[] | null>(null);
  const [answers, setAnswers] = useState<Record<string, string | string[]>>({});
  const [finished, setFinished] = useState(false);
  const attemptSaved = useRef(false);

  // Badge-t e sapo-fituara nga ky quiz (shfaqen te ekrani i rezultateve)
  const [newBadges, setNewBadges] = useState<NewlyEarnedBadge[]>([]);
  const [badgesChecked, setBadgesChecked] = useState(false);

  useEffect(() => {
    if (!quizId) return;

    // Guard: if Supabase env vars aren't set yet, fail fast with a clear message
    // instead of letting createClient/fetch hang or throw an uncaught error.
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!supabaseUrl || !supabaseKey) {
      setErrorMsg(
        'Supabase ende s\'është lidhur (mungojnë NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY në .env.local).'
      );
      setLoading(false);
      return;
    }

    const load = async () => {
      setLoading(true);
      setErrorMsg(null);

      try {
        const { data: quizRow, error: quizError } = await supabase
          .from('quizzes')
          .select('*')
          .eq('id', quizId)
          .single();

        if (quizError || !quizRow) {
          setErrorMsg('Quiz-i nuk u gjet ose ende s\'është publikuar.');
          setLoading(false);
          return;
        }

        const { data: qRows, error: qError } = await supabase
          .from('questions')
          .select('*')
          .eq('quiz_id', quizId)
          .order('created_at', { ascending: true });

        if (qError) {
          setErrorMsg('Nuk u arrit të ngarkohen pyetjet e quiz-it.');
          setLoading(false);
          return;
        }

        // ── Blloko rihapjen: nëse studenti e ka bërë tashmë këtë quiz ─────────
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (user) {
          const { data: student } = await supabase
            .from('students')
            .select('full_name')
            .eq('auth_id', user.id)
            .single();

          if (student) {
            const { data: existingAttempt } = await supabase
              .from('quiz_attempts')
              .select('id')
              .eq('quiz_id', quizId)
              .eq('student_name', student.full_name)
              .limit(1)
              .maybeSingle();

            if (existingAttempt) {
              toast.error('E ke kryer tashmë këtë quiz.');
              router.push('/quizzes');
              return;
            }
          }
        }

        setQuiz({
          id: quizRow.id,
          title: quizRow.title,
          subject: quizRow.subject,
          difficulty: quizRow.difficulty,
          xpReward: quizRow.xp_reward,
          coinReward: quizRow.coin_reward,
          timeLimit: quizRow.time_limit,
          passingScore: quizRow.passing_score,
        });
        setQuestions((qRows ?? []).map(dbRowToQuestion));
        setLoading(false);
      } catch (err) {
        // Network / connection errors (e.g. invalid Supabase URL) land here
        setErrorMsg(
          'Nuk u arrit lidhja me bazën e të dhënave. Kontrollo që Supabase është konfiguruar saktë në .env.local.'
        );
        setLoading(false);
      }
    };

    load();
  }, [quizId]);

  const currentQuestion = questions[currentIndex];
  const totalQuestions = questions.length;
  const progressPct = totalQuestions > 0 ? ((currentIndex + 1) / totalQuestions) * 100 : 0;

  const isSelected = (letter: string) => {
    if (!selected) return false;
    if (Array.isArray(selected)) return selected.includes(letter);
    return selected === letter;
  };

  const handleSelect = (letter: string) => {
    if (!currentQuestion) return;
    if (currentQuestion.type === 'multiselect') {
      setSelected((prev) => {
        const arr = Array.isArray(prev) ? prev : [];
        return arr.includes(letter) ? arr.filter((l) => l !== letter) : [...arr, letter];
      });
    } else {
      setSelected(letter);
    }
  };

  const handleNext = () => {
    if (!currentQuestion) return;
    if (selected === null || (Array.isArray(selected) && selected.length === 0)) {
      toast.error('Zgjidh një përgjigje para se të vazhdosh');
      return;
    }

    setAnswers((prev) => ({ ...prev, [currentQuestion.id]: selected }));

    if (currentIndex + 1 < totalQuestions) {
      setCurrentIndex((i) => i + 1);
      setSelected(null);
    } else {
      setFinished(true);
    }
  };

  // ── Helpers: turn a letter/letters into human-readable option text ─────────
  const letterToText = (q: Question, letter: string): string => {
    if (q.type === 'truefalse') return letter === 'T' ? 'E Vërtetë' : 'E Pavërtetë';
    const idx = OPTION_LETTERS.indexOf(letter);
    return q.options[idx] ?? letter;
  };

  const correctAnswerDisplay = (q: Question): string => {
    if (Array.isArray(q.correctAnswer)) {
      return q.correctAnswer.map((l) => letterToText(q, l)).join(', ');
    }
    return letterToText(q, q.correctAnswer);
  };

  const isQuestionCorrect = (q: Question): boolean => {
    const given = answers[q.id];
    if (given === undefined) return false;
    if (q.type === 'multiselect') {
      const correct = Array.isArray(q.correctAnswer) ? [...q.correctAnswer].sort() : [];
      const givenArr = Array.isArray(given) ? [...given].sort() : [];
      return JSON.stringify(correct) === JSON.stringify(givenArr);
    }
    return given === q.correctAnswer;
  };

  // ── Score + per-question breakdown ──────────────────────────────────────────
  const computeResults = () => {
    let earned = 0;
    let max = 0;
    let correctCount = 0;
    const breakdown = questions.map((q) => {
      max += q.points;
      const correct = isQuestionCorrect(q);
      const given = answers[q.id];
      if (correct) {
        earned += q.points;
        correctCount += 1;
      }
      return {
        id: q.id,
        text: q.text,
        correct,
        correctAnswerText: correctAnswerDisplay(q),
        givenAnswerText: given
          ? Array.isArray(given)
            ? given.map((l) => letterToText(q, l)).join(', ')
            : letterToText(q, given)
          : '—',
      };
    });
    return { earned, max, correctCount, incorrectCount: questions.length - correctCount, breakdown };
  };

  // ── Save attempt to Supabase exactly once when quiz finishes ────────────────
  useEffect(() => {
    if (!finished || attemptSaved.current || !quiz || questions.length === 0) return;
    attemptSaved.current = true;

    const { earned, max } = computeResults();
    const pct = max > 0 ? Math.round((earned / max) * 100) : 0;
    const xpEarned = Math.round(quiz.xpReward * (max > 0 ? earned / max : 0));

    const saveAttemptAndXp = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        toast.error('Nuk je i loguar — rezultati s\'u ruajt.');
        setBadgesChecked(true);
        return;
      }

      // 1. Gjej rreshtin e studentit (emri + xp + streak aktual + max_streak)
      const { data: student, error: studentError } = await supabase
        .from('students')
        .select('id, full_name, xp, streak, max_streak, last_active_date')
        .eq('auth_id', user.id)
        .single();

      if (studentError || !student) {
        toast.error('Nuk u gjet llogaria jote — rezultati s\'u ruajt.');
        setBadgesChecked(true);
        return;
      }

      // 2. Ruaj tentativën me emrin e studentit (i domosdoshëm për leaderboard)
      // "score" ruhet si XP (jo pikët e papërpunuara), që të përputhet me
      // students.xp dhe leaderboard-in — e njëjta njësi pikësh kudo në aplikacion.
      const { error: attemptError } = await supabase.from('quiz_attempts').insert({
        quiz_id: quiz.id,
        student_name: student.full_name,
        score: xpEarned,
        max_score: quiz.xpReward,
        accuracy: pct,
      });

      if (attemptError) {
        toast.error('Rezultati u llogarit, por s\'u ruajt: ' + attemptError.message);
        setBadgesChecked(true);
        return;
      }

      // 3. Llogarit streak-un e ri sipas ditës së fundit aktive
      const todayStr = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
      let newStreak = 1;

      if (student.last_active_date) {
        const lastDate = new Date(student.last_active_date);
        const today = new Date(todayStr);
        const diffDays = Math.round((today.getTime() - lastDate.getTime()) / (1000 * 60 * 60 * 24));

        if (diffDays === 0) {
          // Ka bërë tashmë aktivitet sot — streak mbetet i njëjtë
          newStreak = student.streak ?? 1;
        } else if (diffDays === 1) {
          // Ditë vazhdimësie — streak rritet
          newStreak = (student.streak ?? 0) + 1;
        } else {
          // Ka pasur ndërprerje — streak fillon nga 1
          newStreak = 1;
        }
      }

      // Rekordi më i lartë i streak-ut ndonjëherë — përdoret nga badge-t e tipit
      // "streak", të cilat duhet të mbeten të fituara edhe nëse streak-u thyhet më vonë.
      const newMaxStreak = Math.max(student.max_streak ?? 0, newStreak);

      // 4. Përditëso XP-në, streak-un, max_streak-un dhe ditën e fundit aktive
      const { error: xpError } = await supabase
        .from('students')
        .update({
          xp: (student.xp ?? 0) + xpEarned,
          streak: newStreak,
          max_streak: newMaxStreak,
          last_active_date: todayStr,
        })
        .eq('id', student.id);

      if (xpError) {
        toast.error('XP/Streak s\'u përditësua: ' + xpError.message);
      }

      // Regjistro në xp_log që leaderboard-i (javor/mujor) ta shohë këtë XP me kohën e saktë
      await supabase.from('xp_log').insert({
        student_id: student.id,
        source: 'quiz',
        amount: xpEarned,
      });

      // 5. Kontrollo nëse ky rezultat sapo ka fituar ndonjë badge të re
      try {
        const awarded = await checkAndAwardBadges(student.id, student.full_name);
        if (awarded.length > 0) {
          setNewBadges(awarded);
          awarded.forEach((b) => {
            toast.success(`🏅 Badge e re: ${b.name}!`);
          });
        }
      } catch (err) {
        console.error('Badge check failed:', err);
      } finally {
        setBadgesChecked(true);
      }
    };

    saveAttemptAndXp();
    // computeResults intentionally omitted from deps — it's derived from
    // `answers`/`questions`, both stable once `finished` becomes true.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished, quiz, questions]);

  // ── Render states ────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <AppLayout role="student">
        <div className="p-6 max-w-2xl mx-auto text-center py-20">
          <p className="text-sm text-muted-foreground">Duke ngarkuar quiz-in...</p>
        </div>
      </AppLayout>
    );
  }

  if (errorMsg || !quiz) {
    return (
      <AppLayout role="student">
        <div className="p-6 max-w-2xl mx-auto text-center py-20">
          <p className="text-sm text-foreground font-semibold mb-2">Diçka shkoi keq</p>
          <p className="text-sm text-muted-foreground mb-5">{errorMsg}</p>
          <button onClick={() => router.push('/quizzes')} className="btn-primary px-4 py-2 text-sm">
            ← Kthehu te Quiz-et
          </button>
        </div>
      </AppLayout>
    );
  }

  if (finished) {
    const { earned, max, correctCount, incorrectCount, breakdown } = computeResults();
    const pct = max > 0 ? Math.round((earned / max) * 100) : 0;
    const passed = pct >= quiz.passingScore;
    const xpEarned = Math.round((quiz.xpReward * (max > 0 ? earned / max : 0)));

    return (
      <AppLayout role="student">
        <div className="p-6 max-w-2xl mx-auto">
          {/* Header icon + title */}
          <div className="text-center mb-6">
            <div className="text-5xl mb-3">{passed ? '🎉' : '📚'}</div>
            <h1 className="text-2xl font-bold text-foreground mb-1">
              {passed ? 'Urime! E Kalove Quiz-in' : 'Provo Sërish!'}
            </h1>
            <p className="text-sm text-muted-foreground">
              Rezultati yt: <span className="font-bold" style={{ color: passed ? '#4ade80' : '#fbbf24' }}>{pct}%</span>
            </p>
          </div>

          {/* Stats row */}
          <div className="grid grid-cols-3 gap-3 mb-6">
            <div className="card-elevated p-4 text-center">
              <p className="text-2xl font-bold font-tabular" style={{ color: '#4ade80' }}>{correctCount}</p>
              <p className="text-xs text-muted-foreground mt-0.5">Saktë</p>
            </div>
            <div className="card-elevated p-4 text-center">
              <p className="text-2xl font-bold font-tabular" style={{ color: '#f87171' }}>{incorrectCount}</p>
              <p className="text-xs text-muted-foreground mt-0.5">Gabim</p>
            </div>
            <div className="card-elevated p-4 text-center">
              <p className="text-2xl font-bold font-tabular" style={{ color: '#fbbf24' }}>+{xpEarned}</p>
              <p className="text-xs text-muted-foreground mt-0.5">XP fituar</p>
            </div>
          </div>

          {/* Newly earned badges — shown as soon as the check finishes */}
          {badgesChecked && newBadges.length > 0 && (
            <div
              className="rounded-xl p-5 mb-6"
              style={{ background: 'rgba(245,158,11,0.12)', border: '1px solid rgba(245,158,11,0.35)' }}
            >
              <p className="text-sm font-bold mb-3" style={{ color: '#fbbf24' }}>
                🏅 Fitove {newBadges.length === 1 ? 'një badge të re' : `${newBadges.length} badges të reja`}!
              </p>
              <div className="flex flex-wrap gap-3">
                {newBadges.map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg"
                    style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
                  >
                    <span className="text-2xl leading-none">{b.icon}</span>
                    <span className="text-sm font-semibold text-foreground">{b.name}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Per-question breakdown */}
          <div className="space-y-3 mb-6">
            {breakdown.map((item) => (
              <div key={item.id} className="card-elevated p-4 flex items-start gap-3">
                <span
                  className="flex-shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-xs mt-0.5"
                  style={{
                    background: item.correct ? 'rgba(34,197,94,0.15)' : 'rgba(239,68,68,0.15)',
                    color: item.correct ? '#4ade80' : '#f87171',
                  }}
                >
                  {item.correct ? '✓' : '✕'}
                </span>
                <div className="min-w-0">
                  <p className="text-sm text-foreground">{item.text}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Actions */}
          <div className="flex justify-center">
            <button
              onClick={() => router.push('/quizzes')}
              className="btn-primary w-full max-w-xs py-3 text-sm font-semibold"
            >
              Kuizet Tjera
            </button>
          </div>
        </div>
      </AppLayout>
    );
  }

  if (!currentQuestion) {
    return (
      <AppLayout role="student">
        <div className="p-6 max-w-2xl mx-auto text-center py-20">
          <p className="text-sm text-muted-foreground">Ky quiz ende s'ka pyetje.</p>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout role="student">
      <div className="p-6 max-w-2xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <button
            onClick={() => router.push('/quizzes')}
            className="text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            ← Kthehu
          </button>
          <span className="text-sm text-muted-foreground font-tabular">
            {currentIndex + 1}/{totalQuestions}
          </span>
        </div>

        {/* Progress bar */}
        <div
          className="h-1.5 rounded-full mb-6 overflow-hidden"
          style={{ background: 'var(--secondary)' }}
        >
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{ width: `${progressPct}%`, background: 'var(--primary)' }}
          />
        </div>

        {/* Question card */}
        <div className="card-elevated p-6 mb-4">
          <p
            className="text-xs font-bold uppercase tracking-wide mb-2"
            style={{ color: 'var(--primary)' }}
          >
            {quiz.subject}
          </p>
          <h2 className="text-lg font-semibold text-foreground">{currentQuestion.text}</h2>
        </div>

        {/* Options */}
        <div className="space-y-3 mb-6">
          {currentQuestion.type === 'truefalse'
            ? [
                { letter: 'T', label: 'True' },
                { letter: 'F', label: 'False' },
              ].map((opt) => (
                <button
                  key={opt.letter}
                  onClick={() => handleSelect(opt.letter)}
                  className="w-full text-left px-5 py-4 rounded-xl transition-all"
                  style={{
                    background: isSelected(opt.letter) ? 'rgba(59,130,246,0.12)' : 'var(--card)',
                    border: `1px solid ${isSelected(opt.letter) ? 'var(--primary)' : 'var(--border)'}`,
                  }}
                >
                  <span className="text-sm font-medium text-foreground">{opt.label}</span>
                </button>
              ))
            : currentQuestion.options.map((opt, oi) => {
                const letter = OPTION_LETTERS[oi];
                return (
                  <button
                    key={`${currentQuestion.id}-${letter}`}
                    onClick={() => handleSelect(letter)}
                    className="w-full text-left px-5 py-4 rounded-xl transition-all flex items-center gap-3"
                    style={{
                      background: isSelected(letter) ? 'rgba(59,130,246,0.12)' : 'var(--card)',
                      border: `1px solid ${isSelected(letter) ? 'var(--primary)' : 'var(--border)'}`,
                    }}
                  >
                    <span
                      className="text-xs font-bold flex-shrink-0"
                      style={{ color: isSelected(letter) ? 'var(--primary)' : 'var(--muted-foreground)' }}
                    >
                      {letter}.
                    </span>
                    <span className="text-sm font-medium text-foreground">{opt}</span>
                  </button>
                );
              })}
        </div>

        {/* Next button */}
        <button onClick={handleNext} className="btn-primary w-full py-3 text-sm font-semibold">
          {currentIndex + 1 < totalQuestions ? 'Pyetja Tjetër →' : 'Përfundo Quiz-in'}
        </button>
      </div>
    </AppLayout>
  );
}