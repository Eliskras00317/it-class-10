'use client';

import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import {
  Save, X, Trash2, GripVertical, Zap, Coins, Clock, Target,
  RotateCcw, CheckSquare, ToggleLeft, List, ChevronDown, ChevronUp,
} from 'lucide-react';
import { createClient } from '@supabase/supabase-js';
// Create a Supabase client if a shared instance isn't available.
// This avoids a hard dependency on a project-level `lib/supabase` file.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';
const supabase = createClient(supabaseUrl, supabaseAnonKey);
import type { Quiz } from './QuizBuilderLayout';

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

interface QuizFormData {
  title: string;
  subject: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  xpReward: number;
  coinReward: number;
  timeLimit: number;
  passingScore: number;
  status: 'draft' | 'published' | 'archived';
}

interface Props {
  quiz: Quiz | null;
  onSave: (quiz: Quiz) => void;
  onClose: () => void;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const SUBJECTS = [
  'Databases', 'Networking', 'Operating Systems',
  'Programming', 'Web Development', 'Data Encoding',
];

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Map a DB row → local Question shape */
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

// ─── Component ────────────────────────────────────────────────────────────────

export default function QuizEditor({ quiz, onSave, onClose }: Props) {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [saving, setSaving] = useState(false);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [expandedQ, setExpandedQ] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<'settings' | 'questions'>('settings');

  const {
    register,
    handleSubmit,
    formState: { errors },
    watch,
  } = useForm<QuizFormData>({
    defaultValues: {
      title: quiz?.title ?? '',
      subject: quiz?.subject ?? 'Databases',
      difficulty: quiz?.difficulty ?? 'beginner',
      xpReward: quiz?.xpReward ?? 200,
      coinReward: quiz?.coinReward ?? 50,
      timeLimit: quiz?.timeLimit ?? 20,
      passingScore: quiz?.passingScore ?? 70,
      status: quiz?.status ?? 'draft',
    },
  });

  const watchedValues = watch();

  // ── Load existing questions from DB ─────────────────────────────────────────
  useEffect(() => {
    if (!quiz?.id) return;

    const fetchQuestions = async () => {
      setLoadingQuestions(true);
      const { data, error } = await supabase
        .from('questions')
        .select('*')
        .eq('quiz_id', quiz.id)
        .order('created_at', { ascending: true });

      if (error) {
        toast.error('Failed to load questions: ' + error.message);
      } else {
        setQuestions((data ?? []).map(dbRowToQuestion));
        if (data?.length) setExpandedQ(data[0].id);
      }
      setLoadingQuestions(false);
    };

    fetchQuestions();
  }, [quiz?.id]);

  // ── Save quiz (INSERT or UPDATE) ─────────────────────────────────────────────
  const onSubmit = async (data: QuizFormData) => {
    setSaving(true);
    try {
      let quizId: string;

      const payload = {
        title: data.title,
        subject: data.subject,
        difficulty: data.difficulty,
        xp_reward: Number(data.xpReward),
        coin_reward: Number(data.coinReward),
        time_limit: Number(data.timeLimit),
        passing_score: Number(data.passingScore),
        status: data.status,
      };

      if (quiz?.id) {
        // UPDATE existing quiz
        const { error } = await supabase
          .from('quizzes')
          .update(payload)
          .eq('id', quiz.id);

        if (error) throw error;
        quizId = quiz.id;
      } else {
        // INSERT new quiz
        const { data: inserted, error } = await supabase
          .from('quizzes')
          .insert(payload)
          .select('id, created_at')
          .single();

        if (error) throw error;
        quizId = inserted.id;

        // INSERT all questions for the new quiz
        if (questions.length > 0) {
          const qRows = questions.map((q) => ({
            quiz_id: quizId,
            type: q.type,
            text: q.text,
            options: q.options,
            correct_answer: q.correctAnswer,
            explanation: q.explanation,
            points: q.points,
          }));

          const { error: qError } = await supabase.from('questions').insert(qRows);
          if (qError) throw qError;
        }
      }

      const saved: Quiz = {
        id: quizId,
        title: data.title,
        subject: data.subject,
        difficulty: data.difficulty,
        questionCount: questions.length,
        xpReward: Number(data.xpReward),
        coinReward: Number(data.coinReward),
        timeLimit: Number(data.timeLimit),
        passingScore: Number(data.passingScore),
        status: data.status,
        attempts: quiz?.attempts ?? 0,
        avgScore: quiz?.avgScore ?? 0,
        createdAt: quiz?.createdAt ?? new Date().toISOString().slice(0, 10),
      };

      onSave(saved);
      toast.success(`Quiz "${data.title}" ${quiz ? 'updated' : 'created'} successfully`);
    } catch (err: any) {
      toast.error('Save failed: ' + (err.message ?? 'Unknown error'));
    } finally {
      setSaving(false);
    }
  };

  // ── Add question locally (and to DB if editing an existing quiz) ─────────────
  const addQuestion = async (type: Question['type']) => {
    const localId = `q-new-${Date.now()}`;
    const newQ: Question = {
      id: localId,
      type,
      text: '',
      options: type === 'truefalse' ? ['True', 'False'] : ['', '', '', ''],
      correctAnswer: type === 'truefalse' ? 'T' : type === 'multiselect' ? [] : 'A',
      explanation: '',
      points: 10,
    };

    // If editing an existing quiz, persist immediately
    if (quiz?.id) {
      const { data, error } = await supabase
        .from('questions')
        .insert({
          quiz_id: quiz.id,
          type: newQ.type,
          text: newQ.text,
          options: newQ.options,
          correct_answer: newQ.correctAnswer,
          explanation: newQ.explanation,
          points: newQ.points,
        })
        .select('id')
        .single();

      if (error) {
        toast.error('Failed to add question: ' + error.message);
        return;
      }

      // Replace temp id with the real DB id
      newQ.id = data.id;
    }

    setQuestions((prev) => [...prev, newQ]);
    setExpandedQ(newQ.id);
  };

  // ── Update question ──────────────────────────────────────────────────────────
  const updateQuestion = async (id: string, updates: Partial<Question>) => {
    // Optimistic local update
    setQuestions((prev) => prev.map((q) => (q.id === id ? { ...q, ...updates } : q)));

    // Persist only if editing an existing quiz and id is a real UUID (not temp)
    if (quiz?.id && !id.startsWith('q-new-')) {
      const dbUpdates: Record<string, any> = {};
      if (updates.text !== undefined)          dbUpdates.text = updates.text;
      if (updates.options !== undefined)        dbUpdates.options = updates.options;
      if (updates.correctAnswer !== undefined)  dbUpdates.correct_answer = updates.correctAnswer;
      if (updates.explanation !== undefined)    dbUpdates.explanation = updates.explanation;
      if (updates.points !== undefined)         dbUpdates.points = updates.points;

      if (Object.keys(dbUpdates).length > 0) {
        const { error } = await supabase
          .from('questions')
          .update(dbUpdates)
          .eq('id', id);

        if (error) toast.error('Failed to update question: ' + error.message);
      }
    }
  };

  // ── Delete question ──────────────────────────────────────────────────────────
  const deleteQuestion = async (id: string) => {
    // If editing an existing quiz, delete from DB
    if (quiz?.id && !id.startsWith('q-new-')) {
      const { error } = await supabase.from('questions').delete().eq('id', id);
      if (error) {
        toast.error('Failed to delete question: ' + error.message);
        return;
      }
    }

    setQuestions((prev) => prev.filter((q) => q.id !== id));
    toast.success('Question removed');
  };

  // ── Reorder question ─────────────────────────────────────────────────────────
  const moveQuestion = (id: string, dir: 'up' | 'down') => {
    setQuestions((prev) => {
      const idx = prev.findIndex((q) => q.id === id);
      if (dir === 'up' && idx === 0) return prev;
      if (dir === 'down' && idx === prev.length - 1) return prev;
      const next = [...prev];
      const swap = dir === 'up' ? idx - 1 : idx + 1;
      [next[idx], next[swap]] = [next[swap], next[idx]];
      return next;
    });
  };

  // ── Toggle multi-select correct answer ───────────────────────────────────────
  const toggleMultiCorrect = (qId: string, letter: string) => {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.id !== qId) return q;
        const current = Array.isArray(q.correctAnswer) ? q.correctAnswer : [];
        const next = current.includes(letter)
          ? current.filter((l) => l !== letter)
          : [...current, letter];
        return { ...q, correctAnswer: next };
      }),
    );
  };

  // ─── Render ──────────────────────────────────────────────────────────────────

  const SECTION_TABS = [
    { id: 'settings' as const, label: 'Quiz Settings' },
    { id: 'questions' as const, label: `Questions (${questions.length})` },
  ];

  return (
    <div className="card-base overflow-hidden flex flex-col max-h-[calc(100vh-160px)]">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-border flex-shrink-0">
        <div>
          <h3 className="text-sm font-600 text-foreground">
            {quiz ? 'Edit Quiz' : 'Create New Quiz'}
          </h3>
          <p className="text-xs text-muted-foreground">
            {quiz ? `Editing: ${quiz.title}` : 'Fill in settings, then add questions'}
          </p>
        </div>
        <button
          onClick={onClose}
          className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary transition-all"
          aria-label="Close editor"
        >
          <X size={14} />
        </button>
      </div>

      {/* Section tabs */}
      <div className="flex border-b border-border px-5 gap-1 flex-shrink-0">
        {SECTION_TABS.map((tab) => (
          <button
            key={`editor-tab-${tab.id}`}
            onClick={() => setActiveSection(tab.id)}
            className={`px-4 py-3 text-sm font-500 border-b-2 transition-colors ${
              activeSection === tab.id
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto scrollbar-thin">
        <form onSubmit={handleSubmit(onSubmit)}>

          {/* ── SETTINGS SECTION ────────────────────────────────────────────── */}
          {activeSection === 'settings' && (
            <div className="p-5 space-y-5">
              {/* Title */}
              <div>
                <label className="block text-xs font-600 text-foreground mb-1.5">
                  Quiz Title <span className="text-rose">*</span>
                </label>
                <p className="text-[11px] text-muted-foreground mb-2">
                  A clear, descriptive title students will see
                </p>
                <input
                  type="text"
                  placeholder="e.g. SQL Basics & SELECT Queries"
                  className="input-field px-3 py-2.5 w-full text-sm"
                  {...register('title', {
                    required: 'Quiz title is required',
                    minLength: { value: 5, message: 'Title must be at least 5 characters' },
                  })}
                />
                {errors.title && (
                  <p className="text-xs text-rose mt-1.5">{errors.title.message}</p>
                )}
              </div>

              {/* Subject + Difficulty */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-600 text-foreground mb-1.5">
                    Subject <span className="text-rose">*</span>
                  </label>
                  <select
                    className="input-field px-3 py-2.5 w-full text-sm cursor-pointer"
                    {...register('subject', { required: true })}
                  >
                    {SUBJECTS.map((s) => (
                      <option key={`subj-opt-${s}`} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-600 text-foreground mb-1.5">
                    Difficulty <span className="text-rose">*</span>
                  </label>
                  <select
                    className="input-field px-3 py-2.5 w-full text-sm cursor-pointer"
                    {...register('difficulty', { required: true })}
                  >
                    <option value="beginner">Beginner</option>
                    <option value="intermediate">Intermediate</option>
                    <option value="advanced">Advanced</option>
                  </select>
                </div>
              </div>

              {/* Rewards */}
              <div>
                <p className="text-xs font-600 text-foreground mb-3">Completion Rewards</p>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-500 text-muted-foreground mb-1.5">
                      <span className="flex items-center gap-1.5">
                        <Zap size={11} className="text-primary" /> XP Reward
                      </span>
                    </label>
                    <input
                      type="number"
                      className="input-field px-3 py-2 w-full text-sm tabular-nums"
                      min="0" max="9999"
                      {...register('xpReward', {
                        required: 'XP reward required',
                        min: { value: 0, message: 'Must be ≥ 0' },
                      })}
                    />
                    {errors.xpReward && (
                      <p className="text-xs text-rose mt-1">{errors.xpReward.message}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-500 text-muted-foreground mb-1.5">
                      <span className="flex items-center gap-1.5">
                        <Coins size={11} className="text-amber" /> Coin Reward
                      </span>
                    </label>
                    <input
                      type="number"
                      className="input-field px-3 py-2 w-full text-sm tabular-nums"
                      min="0" max="9999"
                      {...register('coinReward', {
                        required: 'Coin reward required',
                        min: { value: 0, message: 'Must be ≥ 0' },
                      })}
                    />
                    {errors.coinReward && (
                      <p className="text-xs text-rose mt-1">{errors.coinReward.message}</p>
                    )}
                  </div>
                </div>
              </div>

              {/* Time + Passing Score */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-600 text-foreground mb-1.5">
                    <span className="flex items-center gap-1.5">
                      <Clock size={11} /> Time Limit (minutes)
                    </span>
                  </label>
                  <input
                    type="number"
                    className="input-field px-3 py-2 w-full text-sm tabular-nums"
                    min="1" max="180"
                    {...register('timeLimit', {
                      required: 'Time limit required',
                      min: { value: 1, message: 'Minimum 1 minute' },
                    })}
                  />
                  {errors.timeLimit && (
                    <p className="text-xs text-rose mt-1">{errors.timeLimit.message}</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-600 text-foreground mb-1.5">
                    <span className="flex items-center gap-1.5">
                      <Target size={11} /> Passing Score (%)
                    </span>
                  </label>
                  <input
                    type="number"
                    className="input-field px-3 py-2 w-full text-sm tabular-nums"
                    min="1" max="100"
                    {...register('passingScore', {
                      required: 'Passing score required',
                      min: { value: 1, message: 'Min 1%' },
                      max: { value: 100, message: 'Max 100%' },
                    })}
                  />
                  {errors.passingScore && (
                    <p className="text-xs text-rose mt-1">{errors.passingScore.message}</p>
                  )}
                </div>
              </div>

              {/* Status */}
              <div>
                <label className="block text-xs font-600 text-foreground mb-1.5">
                  Publication Status
                </label>
                <p className="text-[11px] text-muted-foreground mb-2">
                  Draft quizzes are only visible to admins
                </p>
                <div className="flex gap-3">
                  {(['draft', 'published', 'archived'] as const).map((s) => (
                    <label key={`status-radio-${s}`} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        value={s}
                        className="accent-primary"
                        {...register('status')}
                      />
                      <span className="text-sm text-foreground capitalize">{s}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Preview card */}
              <div className="bg-muted rounded-lg p-4 border border-border">
                <p className="text-[11px] text-muted-foreground uppercase tracking-wide mb-3 font-600">
                  Preview
                </p>
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <p className="text-sm font-600 text-foreground">
                      {watchedValues.title || 'Untitled Quiz'}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {watchedValues.subject} · {watchedValues.difficulty}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <span className="flex items-center gap-1 text-primary">
                      <Zap size={11} />{watchedValues.xpReward} XP
                    </span>
                    <span className="flex items-center gap-1 text-amber">
                      <Coins size={11} />{watchedValues.coinReward} coins
                    </span>
                    <span className="flex items-center gap-1 text-muted-foreground">
                      <Clock size={11} />{watchedValues.timeLimit}m
                    </span>
                    <span className="flex items-center gap-1 text-muted-foreground">
                      <Target size={11} />{watchedValues.passingScore}% pass
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ── QUESTIONS SECTION ────────────────────────────────────────────── */}
          {activeSection === 'questions' && (
            <div className="p-5 space-y-4">
              {/* Add question buttons */}
              <div className="flex flex-wrap gap-2 pb-2 border-b border-border">
                <p className="text-xs text-muted-foreground w-full mb-1">Add question type:</p>
                <button
                  type="button"
                  onClick={() => addQuestion('mcq')}
                  className="flex items-center gap-1.5 btn-secondary px-3 py-1.5 text-xs text-blue border-blue/20"
                >
                  <List size={12} /> Multiple Choice
                </button>
                <button
                  type="button"
                  onClick={() => addQuestion('truefalse')}
                  className="flex items-center gap-1.5 btn-secondary px-3 py-1.5 text-xs text-primary border-primary/20"
                >
                  <ToggleLeft size={12} /> True / False
                </button>
                <button
                  type="button"
                  onClick={() => addQuestion('multiselect')}
                  className="flex items-center gap-1.5 btn-secondary px-3 py-1.5 text-xs text-violet border-violet/20"
                >
                  <CheckSquare size={12} /> Multi-Select
                </button>
              </div>

              {/* Loading state */}
              {loadingQuestions && (
                <div className="text-center py-8">
                  <RotateCcw size={20} className="animate-spin text-primary mx-auto mb-2" />
                  <p className="text-xs text-muted-foreground">Loading questions...</p>
                </div>
              )}

              {/* Empty state */}
              {!loadingQuestions && questions.length === 0 && (
                <div className="text-center py-12">
                  <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-3">
                    <List size={20} className="text-primary" />
                  </div>
                  <p className="text-sm font-500 text-foreground mb-1">No questions yet</p>
                  <p className="text-xs text-muted-foreground">
                    Use the buttons above to add your first question
                  </p>
                </div>
              )}

              {/* Question list */}
              {!loadingQuestions && (
                <div className="space-y-3">
                  {questions.map((q, idx) => {
                    const isExpanded = expandedQ === q.id;

                    const TYPE_LABELS: Record<Question['type'], string> = {
                      mcq: 'Multiple Choice',
                      truefalse: 'True / False',
                      multiselect: 'Multi-Select',
                    };
                    const TYPE_COLORS: Record<Question['type'], string> = {
                      mcq: 'text-blue bg-blue/10',
                      truefalse: 'text-primary bg-primary/10',
                      multiselect: 'text-violet bg-violet/10',
                    };

                    return (
                      <div key={q.id} className="border border-border rounded-lg overflow-hidden">
                        {/* Question header */}
                        <div
                          className="flex items-center gap-3 px-4 py-3 bg-muted/50 cursor-pointer hover:bg-muted transition-colors"
                          onClick={() => setExpandedQ(isExpanded ? null : q.id)}
                        >
                          <div className="text-muted-foreground cursor-grab flex-shrink-0">
                            <GripVertical size={14} />
                          </div>
                          <span className="text-xs font-700 text-muted-foreground tabular-nums w-5 flex-shrink-0">
                            {idx + 1}
                          </span>
                          <span className={`text-[10px] font-600 px-1.5 py-0.5 rounded flex-shrink-0 ${TYPE_COLORS[q.type]}`}>
                            {TYPE_LABELS[q.type]}
                          </span>
                          <p className="text-sm text-foreground flex-1 truncate">
                            {q.text || (
                              <span className="text-muted-foreground italic">Untitled question</span>
                            )}
                          </p>
                          <div className="flex items-center gap-1 flex-shrink-0">
                            <span className="text-xs text-muted-foreground tabular-nums">
                              {q.points} pts
                            </span>
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); moveQuestion(q.id, 'up'); }}
                              className="w-6 h-6 rounded flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary transition-all"
                              aria-label="Move question up"
                            >
                              <ChevronUp size={12} />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); moveQuestion(q.id, 'down'); }}
                              className="w-6 h-6 rounded flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary transition-all"
                              aria-label="Move question down"
                            >
                              <ChevronDown size={12} />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); deleteQuestion(q.id); }}
                              className="w-6 h-6 rounded flex items-center justify-center text-muted-foreground hover:text-rose hover:bg-rose/10 transition-all"
                              aria-label="Delete question"
                            >
                              <Trash2 size={12} />
                            </button>
                            {isExpanded
                              ? <ChevronUp size={13} className="text-muted-foreground" />
                              : <ChevronDown size={13} className="text-muted-foreground" />}
                          </div>
                        </div>

                        {/* Question body */}
                        {isExpanded && (
                          <div className="p-4 space-y-4 border-t border-border">
                            {/* Question text */}
                            <div>
                              <label className="block text-xs font-600 text-foreground mb-1.5">
                                Question Text <span className="text-rose">*</span>
                              </label>
                              <textarea
                                value={q.text}
                                onChange={(e) => updateQuestion(q.id, { text: e.target.value })}
                                placeholder="Enter the question..."
                                rows={2}
                                className="input-field px-3 py-2 w-full text-sm resize-none"
                              />
                            </div>

                            {/* Options — MCQ or MultiSelect */}
                            {(q.type === 'mcq' || q.type === 'multiselect') && (
                              <div>
                                <label className="block text-xs font-600 text-foreground mb-2">
                                  Answer Options
                                  {q.type === 'multiselect' && (
                                    <span className="text-muted-foreground font-400 ml-1">
                                      (check all correct answers)
                                    </span>
                                  )}
                                </label>
                                <div className="space-y-2">
                                  {q.options.map((opt, oi) => {
                                    const letter = OPTION_LETTERS[oi];
                                    const isCorrect =
                                      q.type === 'mcq'
                                        ? q.correctAnswer === letter
                                        : Array.isArray(q.correctAnswer) &&
                                          q.correctAnswer.includes(letter);

                                    return (
                                      <div key={`opt-${q.id}-${letter}`} className="flex items-center gap-2.5">
                                        {q.type === 'mcq' ? (
                                          <input
                                            type="radio"
                                            name={`correct-${q.id}`}
                                            checked={isCorrect}
                                            onChange={() => updateQuestion(q.id, { correctAnswer: letter })}
                                            className="accent-primary flex-shrink-0"
                                            aria-label={`Mark option ${letter} as correct`}
                                          />
                                        ) : (
                                          <input
                                            type="checkbox"
                                            checked={isCorrect}
                                            onChange={() => toggleMultiCorrect(q.id, letter)}
                                            className="accent-primary flex-shrink-0 rounded"
                                            aria-label={`Mark option ${letter} as correct`}
                                          />
                                        )}
                                        <span className={`text-xs font-700 w-5 text-center flex-shrink-0 ${isCorrect ? 'text-primary' : 'text-muted-foreground'}`}>
                                          {letter}
                                        </span>
                                        <input
                                          type="text"
                                          value={opt}
                                          onChange={(e) => {
                                            const newOpts = [...q.options];
                                            newOpts[oi] = e.target.value;
                                            updateQuestion(q.id, { options: newOpts });
                                          }}
                                          placeholder={`Option ${letter}`}
                                          className={`input-field px-3 py-1.5 flex-1 text-sm ${isCorrect ? 'border-primary/40 bg-primary/5' : ''}`}
                                        />
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            )}

                            {/* True / False correct answer */}
                            {q.type === 'truefalse' && (
                              <div>
                                <label className="block text-xs font-600 text-foreground mb-2">
                                  Correct Answer
                                </label>
                                <div className="flex gap-4">
                                  {[{ value: 'T', label: 'True' }, { value: 'F', label: 'False' }].map((opt) => (
                                    <label
                                      key={`tf-${q.id}-${opt.value}`}
                                      className="flex items-center gap-2 cursor-pointer"
                                    >
                                      <input
                                        type="radio"
                                        name={`tf-${q.id}`}
                                        value={opt.value}
                                        checked={q.correctAnswer === opt.value}
                                        onChange={() => updateQuestion(q.id, { correctAnswer: opt.value })}
                                        className="accent-primary"
                                      />
                                      <span className={`text-sm font-500 ${q.correctAnswer === opt.value ? 'text-primary' : 'text-foreground'}`}>
                                        {opt.label}
                                      </span>
                                    </label>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Explanation + Points */}
                            <div className="grid grid-cols-1 gap-3">
                              <div>
                                <label className="block text-xs font-600 text-foreground mb-1.5">
                                  Explanation
                                  <span className="text-muted-foreground font-400 ml-1">
                                    (shown after answering)
                                  </span>
                                </label>
                                <textarea
                                  value={q.explanation}
                                  onChange={(e) => updateQuestion(q.id, { explanation: e.target.value })}
                                  placeholder="Explain why this is the correct answer..."
                                  rows={2}
                                  className="input-field px-3 py-2 w-full text-sm resize-none"
                                />
                              </div>
                              <div className="w-32">
                                <label className="block text-xs font-600 text-foreground mb-1.5">
                                  Points
                                </label>
                                <input
                                  type="number"
                                  value={q.points}
                                  onChange={(e) =>
                                    updateQuestion(q.id, { points: parseInt(e.target.value) || 0 })
                                  }
                                  className="input-field px-3 py-1.5 w-full text-sm tabular-nums"
                                  min="1"
                                  max="100"
                                />
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Questions summary */}
              {questions.length > 0 && (
                <div className="bg-muted rounded-lg p-3 flex items-center gap-4 flex-wrap text-xs text-muted-foreground">
                  <span>{questions.length} questions total</span>
                  <span>{questions.filter((q) => q.type === 'mcq').length} MCQ</span>
                  <span>{questions.filter((q) => q.type === 'truefalse').length} True/False</span>
                  <span>{questions.filter((q) => q.type === 'multiselect').length} Multi-Select</span>
                  <span className="ml-auto text-foreground font-600">
                    {questions.reduce((sum, q) => sum + q.points, 0)} total points
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Sticky save bar */}
          <div className="sticky bottom-0 bg-card border-t border-border px-5 py-3 flex items-center justify-between gap-3">
            <div className="text-xs text-muted-foreground">
              {questions.length} question{questions.length !== 1 ? 's' : ''} · {watchedValues.xpReward} XP · {watchedValues.timeLimit}m
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={onClose}
                className="btn-secondary px-4 py-2 text-sm"
              >
                Discard
              </button>
              <button
                type="submit"
                disabled={saving}
                className="btn-primary flex items-center gap-2 px-5 py-2 text-sm"
              >
                {saving ? (
                  <><RotateCcw size={13} className="animate-spin" /> Saving...</>
                ) : (
                  <><Save size={13} /> {quiz ? 'Save Changes' : 'Create Quiz'}</>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}