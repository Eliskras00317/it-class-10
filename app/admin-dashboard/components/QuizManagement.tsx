'use client';

import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

// Mock data — Backend integration point: fetch from /api/admin/quizzes
const initialQuizzes = [
  { id: 'quiz-001', title: 'Kompresimi Huffman dhe Run-Length', subject: 'Kodimi dhe Kompresimi', difficulty: 'Medium' as const, questions: 10, published: true, attempts: 87, avgScore: 72 },
  { id: 'quiz-002', title: 'Cisco Packet Tracer — Bazat', subject: 'Pajisjet dhe Infrastruktura', difficulty: 'Hard' as const, questions: 12, published: true, attempts: 64, avgScore: 58 },
  { id: 'quiz-003', title: 'Loops dhe Kushtet në Python', subject: 'Programimi Procedural', difficulty: 'Easy' as const, questions: 8, published: true, attempts: 102, avgScore: 88 },
  { id: 'quiz-004', title: 'SQL SELECT dhe JOIN Queries', subject: 'Databazat dhe Web Dev', difficulty: 'Medium' as const, questions: 10, published: false, attempts: 0, avgScore: 0 },
  { id: 'quiz-005', title: 'Instalimi i Windows 10 — Hapat', subject: 'Sistemet Operative', difficulty: 'Easy' as const, questions: 9, published: true, attempts: 78, avgScore: 81 },
  { id: 'quiz-006', title: 'Menaxhimi i Diskut dhe Particioneve', subject: 'Sistemet Operative', difficulty: 'Hard' as const, questions: 11, published: true, attempts: 45, avgScore: 61 },
  { id: 'quiz-007', title: 'HTML dhe CSS Bazat', subject: 'Databazat dhe Web Dev', difficulty: 'Easy' as const, questions: 8, published: false, attempts: 0, avgScore: 0 },
];

interface QuizFormData {
  title: string;
  subject: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  description: string;
}

const subjects = [
  'Kodimi dhe Kompresimi',
  'Pajisjet dhe Infrastruktura',
  'Programimi Procedural',
  'Puna e Pavarur dhe Ekipore',
  'Databazat dhe Web Dev',
  'Sistemet Operative',
];

const diffStyle: Record<string, { bg: string; color: string }> = {
  Easy: { bg: 'rgba(34,197,94,0.1)', color: '#4ade80' },
  Medium: { bg: 'rgba(245,158,11,0.1)', color: '#fbbf24' },
  Hard: { bg: 'rgba(239,68,68,0.1)', color: '#f87171' },
};

export default function QuizManagement() {
  const [quizzes, setQuizzes] = useState(initialQuizzes);
  const [showForm, setShowForm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { register, handleSubmit, reset, formState: { errors } } = useForm<QuizFormData>();

  const togglePublish = (id: string) => {
    setQuizzes((prev) =>
      prev.map((q) => (q.id === id ? { ...q, published: !q.published } : q))
    );
    const quiz = quizzes.find((q) => q.id === id);
    if (quiz) {
      toast.success(quiz.published ? `"${quiz.title}" u çpublikua` : `"${quiz.title}" u publikua`);
    }
  };

  const deleteQuiz = (id: string) => {
    const quiz = quizzes.find((q) => q.id === id);
    setQuizzes((prev) => prev.filter((q) => q.id !== id));
    if (quiz) toast.error(`Quiz "${quiz.title}" u fshi`);
  };

  const onSubmit = async (data: QuizFormData) => {
    setIsSubmitting(true);
    // Backend integration point: POST /api/admin/quizzes
    await new Promise((r) => setTimeout(r, 1000));
    const newQuiz = {
      id: `quiz-${String(Date.now()).slice(-4)}`,
      title: data.title,
      subject: data.subject,
      difficulty: data.difficulty,
      questions: 0,
      published: false,
      attempts: 0,
      avgScore: 0,
    };
    setQuizzes((prev) => [newQuiz, ...prev]);
    toast.success(`Quiz "${data.title}" u krijua si Draft`);
    reset();
    setShowForm(false);
    setIsSubmitting(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-foreground">Menaxhimi i Quiz-eve</h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            {quizzes.filter((q) => q.published).length} publikuar · {quizzes.filter((q) => !q.published).length} draft
          </p>
        </div>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="btn-primary flex items-center gap-2 px-4 py-2 text-sm"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          Krijo Quiz
        </button>
      </div>

      {/* Create Form */}
      {showForm && (
        <div className="card-elevated p-6 slide-up" style={{ borderColor: 'rgba(59,130,246,0.3)' }}>
          <h3 className="text-sm font-bold text-foreground mb-4">Quiz i Ri</h3>
          <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label htmlFor="quiz-title" className="block text-sm font-medium text-foreground mb-1.5">
                Titulli i Quiz-it
              </label>
              <input
                id="quiz-title"
                type="text"
                placeholder="p.sh. Bazat e SQL dhe Relacionet"
                className={`input-field ${errors.title ? 'input-error' : ''}`}
                {...register('title', { required: 'Titulli është i detyrueshëm', minLength: { value: 5, message: 'Minimumi 5 karaktere' } })}
              />
              {errors.title && <p className="mt-1.5 text-xs" style={{ color: 'var(--negative)' }}>{errors.title.message}</p>}
            </div>

            <div>
              <label htmlFor="quiz-subject" className="block text-sm font-medium text-foreground mb-1.5">
                Lënda
              </label>
              <select
                id="quiz-subject"
                className={`input-field cursor-pointer ${errors.subject ? 'input-error' : ''}`}
                {...register('subject', { required: 'Zgjidh lëndën' })}
              >
                <option value="">Zgjidh lëndën...</option>
                {subjects.map((s) => (
                  <option key={`subj-opt-${s}`} value={s}>{s}</option>
                ))}
              </select>
              {errors.subject && <p className="mt-1.5 text-xs" style={{ color: 'var(--negative)' }}>{errors.subject.message}</p>}
            </div>

            <div>
              <label htmlFor="quiz-diff" className="block text-sm font-medium text-foreground mb-1.5">
                Niveli i Vështirësisë
              </label>
              <p className="text-xs text-muted-foreground mb-1.5">Easy=5pt · Medium=10pt · Hard=15pt për pyetje</p>
              <select
                id="quiz-diff"
                className={`input-field cursor-pointer ${errors.difficulty ? 'input-error' : ''}`}
                {...register('difficulty', { required: 'Zgjidh nivelin' })}
              >
                <option value="">Zgjidh nivelin...</option>
                <option value="Easy">Easy — 5 pikë/pyetje</option>
                <option value="Medium">Medium — 10 pikë/pyetje</option>
                <option value="Hard">Hard — 15 pikë/pyetje</option>
              </select>
              {errors.difficulty && <p className="mt-1.5 text-xs" style={{ color: 'var(--negative)' }}>{errors.difficulty.message}</p>}
            </div>

            <div className="md:col-span-2">
              <label htmlFor="quiz-desc" className="block text-sm font-medium text-foreground mb-1.5">
                Përshkrimi (opsional)
              </label>
              <textarea
                id="quiz-desc"
                rows={2}
                placeholder="Çfarë mbulon ky quiz..."
                className="input-field resize-none"
                {...register('description')}
              />
            </div>

            <div className="md:col-span-2 flex gap-3 justify-end">
              <button
                type="button"
                onClick={() => { setShowForm(false); reset(); }}
                className="btn-secondary px-4 py-2 text-sm"
              >
                Anulo
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="btn-primary flex items-center gap-2 px-4 py-2 text-sm disabled:opacity-60"
              >
                {isSubmitting ? (
                  <svg className="animate-spin" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <path d="M21 12a9 9 0 1 1-6.219-8.56" />
                  </svg>
                ) : null}
                Krijo si Draft
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Quiz List */}
      <div className="card-elevated overflow-hidden">
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ background: 'var(--secondary)', borderBottom: '1px solid var(--border)' }}>
                <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">Titulli</th>
                <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground hidden md:table-cell">Lënda</th>
                <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">Niveli</th>
                <th className="text-center px-4 py-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground hidden lg:table-cell">Pyetje</th>
                <th className="text-center px-4 py-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground hidden xl:table-cell">Tentativa</th>
                <th className="text-center px-4 py-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground hidden xl:table-cell">Mesatarja</th>
                <th className="text-center px-4 py-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">Statusi</th>
                <th className="text-center px-4 py-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">Veprimet</th>
              </tr>
            </thead>
            <tbody>
              {quizzes.map((quiz, idx) => (
                <tr
                  key={quiz.id}
                  className="border-t border-border hover:bg-white/3 transition-colors group"
                  style={{ background: idx % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.01)' }}
                >
                  <td className="px-4 py-3">
                    <p className="font-semibold text-foreground truncate max-w-[220px]">{quiz.title}</p>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground hidden md:table-cell text-xs">{quiz.subject}</td>
                  <td className="px-4 py-3">
                    <span
                      className="text-xs font-semibold px-2 py-0.5 rounded-md"
                      style={diffStyle[quiz.difficulty]}
                    >
                      {quiz.difficulty}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center font-tabular text-muted-foreground hidden lg:table-cell">{quiz.questions}</td>
                  <td className="px-4 py-3 text-center font-tabular text-muted-foreground hidden xl:table-cell">{quiz.attempts}</td>
                  <td className="px-4 py-3 text-center hidden xl:table-cell">
                    {quiz.avgScore > 0 ? (
                      <span
                        className="font-tabular font-semibold"
                        style={{ color: quiz.avgScore >= 75 ? '#4ade80' : quiz.avgScore >= 55 ? '#fbbf24' : '#f87171' }}
                      >
                        {quiz.avgScore}%
                      </span>
                    ) : (
                      <span className="text-muted-foreground text-xs">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-md ${quiz.published ? 'status-approved' : 'status-pending'}`}>
                      {quiz.published ? 'Publikuar' : 'Draft'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        title={quiz.published ? 'Çpubliko' : 'Publiko'}
                        onClick={() => togglePublish(quiz.id)}
                        className="p-1.5 rounded-lg text-muted-foreground hover:text-positive hover:bg-positive/10 transition-all"
                      >
                        {quiz.published ? (
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                            <line x1="1" y1="1" x2="23" y2="23" />
                          </svg>
                        ) : (
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                        )}
                      </button>
                      <button
                        title="Modifiko"
                        className="p-1.5 rounded-lg text-muted-foreground hover:text-accent hover:bg-primary/10 transition-all"
                        onClick={() => toast.success(`Duke hapur editorin për "${quiz.title}"`)}
                      >
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                          <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                        </svg>
                      </button>
                      <button
                        title="Fshi quiz-in"
                        onClick={() => deleteQuiz(quiz.id)}
                        className="p-1.5 rounded-lg text-muted-foreground hover:text-negative hover:bg-negative/10 transition-all"
                      >
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <polyline points="3 6 5 6 21 6" />
                          <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                          <path d="M10 11v6M14 11v6" />
                          <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                        </svg>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}