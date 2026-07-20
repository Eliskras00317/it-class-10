'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { toast } from 'sonner';
import QuizList from './QuizList';
import QuizEditor from './QuizEditor';
import { supabase } from '@/lib/supabase';

export interface Quiz {
  id: string;
  title: string;
  subject: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  questionCount: number;
  xpReward: number;
  coinReward: number;
  timeLimit: number;
  passingScore: number;
  status: 'draft' | 'published' | 'archived';
  attempts: number;
  avgScore: number;
  createdAt: string;
}

function dbRowToQuiz(row: any, questionCount: number): Quiz {
  return {
    id: row.id,
    title: row.title,
    subject: row.subject,
    difficulty: row.difficulty,
    questionCount,
    xpReward: row.xp_reward,
    coinReward: row.coin_reward,
    timeLimit: row.time_limit,
    passingScore: row.passing_score,
    status: row.status,
    attempts: row.attempts ?? 0,
    avgScore: row.avg_score ?? 0,
    createdAt: (row.created_at ?? '').slice(0, 10),
  };
}

export default function QuizBuilderLayout() {
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedQuiz, setSelectedQuiz] = useState<Quiz | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  // ── Fetch quizzes + question counts from Supabase ──────────────────────────
  const fetchQuizzes = useCallback(async () => {
    setLoading(true);
    try {
      const { data: quizRows, error: quizError } = await supabase
        .from('quizzes')
        .select('*')
        .order('created_at', { ascending: false });

      if (quizError) {
        toast.error('Failed to load quizzes: ' + quizError.message);
        setLoading(false);
        return;
      }

      const { data: questionRows, error: qError } = await supabase
        .from('questions')
        .select('quiz_id');

      if (qError) {
        toast.error('Failed to load question counts: ' + qError.message);
      }

      const counts: Record<string, number> = {};
      (questionRows ?? []).forEach((r: any) => {
        counts[r.quiz_id] = (counts[r.quiz_id] ?? 0) + 1;
      });

      setQuizzes((quizRows ?? []).map((row: any) => dbRowToQuiz(row, counts[row.id] ?? 0)));
    } catch (err: any) {
      toast.error('Connection error: ' + (err.message ?? 'Unknown error'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchQuizzes();
  }, [fetchQuizzes]);

  const handleCreate = () => {
    setSelectedQuiz(null);
    setIsCreating(true);
  };

  const handleEdit = (quiz: Quiz) => {
    setSelectedQuiz(quiz);
    setIsCreating(false);
  };

  const handleClose = () => {
    setSelectedQuiz(null);
    setIsCreating(false);
  };

  // QuizEditor already persists the quiz + questions to Supabase itself.
  // Here we just refresh the list so counts/new rows are accurate.
  const handleSave = (_quiz: Quiz) => {
    handleClose();
    fetchQuizzes();
  };

  const handleDelete = async (id: string) => {
    // `questions` rows are removed automatically via ON DELETE CASCADE
    const { error } = await supabase.from('quizzes').delete().eq('id', id);
    if (error) {
      toast.error('Failed to delete quiz: ' + error.message);
      return;
    }
    setQuizzes((prev) => prev.filter((q) => q.id !== id));
  };

  const handleClone = async (quiz: Quiz) => {
    try {
      // 1. Insert cloned quiz row
      const { data: inserted, error: insertError } = await supabase
        .from('quizzes')
        .insert({
          title: `${quiz.title} (Copy)`,
          subject: quiz.subject,
          difficulty: quiz.difficulty,
          xp_reward: quiz.xpReward,
          coin_reward: quiz.coinReward,
          time_limit: quiz.timeLimit,
          passing_score: quiz.passingScore,
          status: 'draft',
        })
        .select('*')
        .single();

      if (insertError || !inserted) {
        toast.error('Failed to clone quiz: ' + insertError?.message);
        return;
      }

      // 2. Fetch original questions and duplicate them under the new quiz_id
      const { data: origQuestions, error: qFetchError } = await supabase
        .from('questions')
        .select('*')
        .eq('quiz_id', quiz.id);

      if (qFetchError) {
        toast.error('Quiz cloned, but failed to copy questions: ' + qFetchError.message);
      } else if (origQuestions && origQuestions.length > 0) {
        const clonedRows = origQuestions.map((q: any) => ({
          quiz_id: inserted.id,
          type: q.type,
          text: q.text,
          options: q.options,
          correct_answer: q.correct_answer,
          explanation: q.explanation,
          points: q.points,
        }));
        const { error: qInsertError } = await supabase.from('questions').insert(clonedRows);
        if (qInsertError) {
          toast.error('Quiz cloned, but failed to copy questions: ' + qInsertError.message);
        }
      }

      await fetchQuizzes();
    } catch (err: any) {
      toast.error('Clone failed: ' + (err.message ?? 'Unknown error'));
    }
  };

  const handleArchive = async (id: string) => {
    const { error } = await supabase
      .from('quizzes')
      .update({ status: 'archived' })
      .eq('id', id);

    if (error) {
      toast.error('Failed to archive quiz: ' + error.message);
      return;
    }
    setQuizzes((prev) => prev.map((q) => (q.id === id ? { ...q, status: 'archived' as const } : q)));
  };

  const showEditor = selectedQuiz !== null || isCreating;

  if (loading) {
    return (
      <div className="card-base p-10 text-center">
        <p className="text-sm text-muted-foreground">Duke ngarkuar quiz-et...</p>
      </div>
    );
  }

  return (
    <div className={`grid gap-6 ${showEditor ? 'grid-cols-1 xl:grid-cols-2' : 'grid-cols-1'}`}>
      <QuizList
        quizzes={quizzes}
        selectedId={selectedQuiz?.id ?? null}
        onEdit={handleEdit}
        onDelete={handleDelete}
        onClone={handleClone}
        onArchive={handleArchive}
        onCreate={handleCreate}
      />
      {showEditor && (
        <QuizEditor
          quiz={selectedQuiz}
          onSave={handleSave}
          onClose={handleClose}
        />
      )}
    </div>
  );
}