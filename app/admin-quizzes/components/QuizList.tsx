'use client';

import React, { useState } from 'react';
import { toast } from 'sonner';
import { Plus, Search, Copy, Archive, Trash2, FileQuestion, Zap, Clock, Target, Users, type LucideIcon } from 'lucide-react';

import type { Quiz } from './QuizBuilderLayout';

interface Props {
  quizzes: Quiz[];
  selectedId: string | null;
  onEdit: (quiz: Quiz) => void;
  onDelete: (id: string) => void;
  onClone: (quiz: Quiz) => void;
  onArchive: (id: string) => void;
  onCreate: () => void;
}

const DIFFICULTY_COLORS: Record<string, string> = {
  beginner: 'text-primary bg-primary/10 border-primary/20',
  intermediate: 'text-amber bg-amber/10 border-amber/20',
  advanced: 'text-rose bg-rose/10 border-rose/20',
};

const SUBJECT_OPTIONS = ['All Subjects', 'Databases', 'Networking', 'Operating Systems', 'Programming', 'Web Development', 'Data Encoding'];
const STATUS_OPTIONS = ['All Status', 'draft', 'published', 'archived'];

function Badge({ children, variant = 'default' }: { children: React.ReactNode; variant?: string }) {
  const baseClasses = 'inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-600 uppercase tracking-wide';
  const variantClasses = {
    default: 'border-border bg-muted text-muted-foreground',
    draft: 'border-dashed border-border bg-muted text-muted-foreground',
    published: 'border-emerald-500/20 bg-emerald-500/10 text-emerald-600',
    archived: 'border-amber-500/20 bg-amber-500/10 text-amber-600',
  }[variant] ?? 'border-border bg-muted text-muted-foreground';

  return <span className={`${baseClasses} ${variantClasses}`}>{children}</span>;
}

function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: { label: string; onClick: () => void };
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Icon size={22} />
      </div>
      <h4 className="mt-4 text-sm font-600 text-foreground">{title}</h4>
      <p className="mt-1 max-w-sm text-xs text-muted-foreground">{description}</p>
      {action && (
        <button onClick={action.onClick} className="btn-primary mt-4 px-4 py-2 text-sm">
          {action.label}
        </button>
      )}
    </div>
  );
}

function Modal({
  open,
  onClose,
  title,
  subtitle,
  size = 'md',
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  size?: 'sm' | 'md';
  children: React.ReactNode;
}) {
  if (!open) return null;

  const sizeClasses = size === 'sm' ? 'max-w-md' : 'max-w-lg';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
      <div className={`w-full rounded-xl border border-border bg-background shadow-xl ${sizeClasses}`}>
        <div className="flex items-start justify-between border-b border-border px-5 py-4">
          <div>
            <h3 className="text-sm font-600 text-foreground">{title}</h3>
            {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="text-sm text-muted-foreground hover:text-foreground">
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export default function QuizList({ quizzes, selectedId, onEdit, onDelete, onClone, onArchive, onCreate }: Props) {
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('All Subjects');
  const [statusFilter, setStatusFilter] = useState('All Status');
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [showImport, setShowImport] = useState(false);

  const filtered = quizzes.filter((q) => {
    const matchSearch = q.title.toLowerCase().includes(search.toLowerCase()) || q.subject.toLowerCase().includes(search.toLowerCase());
    const matchSubject = subjectFilter === 'All Subjects' || q.subject === subjectFilter;
    const matchStatus = statusFilter === 'All Status' || q.status === statusFilter;
    return matchSearch && matchSubject && matchStatus;
  });

  const handleDelete = (id: string) => {
    onDelete(id);
    setConfirmDelete(null);
    toast.success('Quiz deleted');
  };

  const handleClone = (quiz: Quiz) => {
    onClone(quiz);
    toast.success(`"${quiz.title}" cloned as draft`);
  };

  const handleArchive = (id: string, title: string) => {
    onArchive(id);
    toast.success(`"${title}" archived`);
  };

  return (
    <>
      <div className="card-base overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div>
            <h3 className="text-sm font-600 text-foreground">All Quizzes</h3>
            <p className="text-xs text-muted-foreground">{quizzes.length} quizzes — {quizzes.filter((q) => q.status === 'published').length} published</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowImport(true)}
              className="btn-secondary flex items-center gap-1.5 px-3 py-1.5 text-xs"
            >
              Import CSV
            </button>
            <button
              onClick={onCreate}
              className="btn-primary flex items-center gap-1.5 px-3 py-1.5 text-xs"
            >
              <Plus size={13} /> New Quiz
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="px-5 py-3 border-b border-border flex flex-wrap gap-2 items-center">
          <div className="relative flex-1 min-w-40">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search quizzes..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input-field pl-8 pr-3 py-1.5 w-full text-xs"
            />
          </div>
          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="input-field px-2.5 py-1.5 text-xs cursor-pointer"
          >
            {SUBJECT_OPTIONS.map((s) => <option key={`subj-${s}`} value={s}>{s}</option>)}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-field px-2.5 py-1.5 text-xs cursor-pointer"
          >
            {STATUS_OPTIONS.map((s) => <option key={`stat-${s}`} value={s}>{s === 'All Status' ? s : s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
          </select>
        </div>

        {/* Quiz list */}
        <div className="flex-1 overflow-y-auto scrollbar-thin divide-y divide-border">
          {filtered.length === 0 ? (
            <EmptyState
              icon={FileQuestion}
              title="No quizzes found"
              description="No quizzes match your current filters. Create your first quiz to get started."
              action={{ label: 'Create New Quiz', onClick: onCreate }}
            />
          ) : (
            filtered.map((quiz) => (
              <div
                key={quiz.id}
                className={`px-5 py-4 hover:bg-secondary/40 transition-colors group cursor-pointer ${selectedId === quiz.id ? 'bg-primary/5 border-l-2 border-primary' : ''}`}
                onClick={() => onEdit(quiz)}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <p className="text-sm font-500 text-foreground truncate">{quiz.title}</p>
                      <Badge variant={quiz.status as any}>{quiz.status}</Badge>
                    </div>
                    <div className="flex items-center gap-3 flex-wrap">
                      <span className="text-xs text-muted-foreground">{quiz.subject}</span>
                      <span className={`text-[10px] font-600 px-1.5 py-0.5 rounded border ${DIFFICULTY_COLORS[quiz.difficulty]}`}>
                        {quiz.difficulty}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => handleClone(quiz)}
                      title="Clone quiz"
                      className="w-6 h-6 rounded flex items-center justify-center text-muted-foreground hover:text-primary hover:bg-primary/10 transition-all"
                    >
                      <Copy size={12} />
                    </button>
                    <button
                      onClick={() => handleArchive(quiz.id, quiz.title)}
                      title="Archive quiz"
                      className="w-6 h-6 rounded flex items-center justify-center text-muted-foreground hover:text-amber hover:bg-amber/10 transition-all"
                    >
                      <Archive size={12} />
                    </button>
                    <button
                      onClick={() => setConfirmDelete(quiz.id)}
                      title="Delete quiz — this cannot be undone"
                      className="w-6 h-6 rounded flex items-center justify-center text-muted-foreground hover:text-rose hover:bg-rose/10 transition-all"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
                <div className="flex items-center gap-4 mt-2.5 flex-wrap">
                  <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                    <FileQuestion size={10} />
                    <span>{quiz.questionCount} questions</span>
                  </div>
                  <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                    <Zap size={10} className="text-primary" />
                    <span className="text-primary font-500">{quiz.xpReward} XP</span>
                  </div>
                  <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                    <Clock size={10} />
                    <span>{quiz.timeLimit}m</span>
                  </div>
                  <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                    <Target size={10} />
                    <span>{quiz.passingScore}% pass</span>
                  </div>
                  {quiz.attempts > 0 && (
                    <div className="flex items-center gap-1 text-[11px] text-muted-foreground ml-auto">
                      <Users size={10} />
                      <span>{quiz.attempts.toLocaleString()} attempts</span>
                      <span className="text-foreground font-500 ml-1">avg {quiz.avgScore}%</span>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Confirm Delete */}
      <Modal
        open={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        title="Delete Quiz"
        subtitle="This action cannot be undone"
        size="sm"
      >
        <div className="p-5">
          <p className="text-sm text-muted-foreground mb-5">
            Permanently delete this quiz and all its questions? Student attempt history will be preserved.
          </p>
          <div className="flex gap-3 justify-end">
            <button onClick={() => setConfirmDelete(null)} className="btn-secondary px-4 py-2 text-sm">Cancel</button>
            <button onClick={() => confirmDelete && handleDelete(confirmDelete)} className="btn-danger px-4 py-2 text-sm">Delete Quiz</button>
          </div>
        </div>
      </Modal>

      {/* CSV Import Modal */}
      <Modal
        open={showImport}
        onClose={() => setShowImport(false)}
        title="Import Questions from CSV"
        subtitle="Upload a CSV file to bulk-add questions to a quiz"
        size="md"
      >
        <div className="p-5 space-y-4">
          <div className="bg-muted rounded-lg p-4 text-xs text-muted-foreground space-y-1">
            <p className="font-600 text-foreground text-sm mb-2">CSV Format Requirements</p>
            <p>Column order: <span className="font-mono text-primary">type, question, option_a, option_b, option_c, option_d, correct_answer, explanation</span></p>
            <p>Types: <span className="font-mono">mcq</span>, <span className="font-mono">truefalse</span>, <span className="font-mono">multiselect</span></p>
            <p>Correct answer: letter (A/B/C/D) for MCQ, T/F for TrueFalse, comma-separated letters for MultiSelect</p>
          </div>
          <div className="border-2 border-dashed border-border rounded-lg p-8 text-center">
            <FileQuestion size={32} className="text-muted-foreground mx-auto mb-3" />
            <p className="text-sm font-500 text-foreground mb-1">Drop CSV file here</p>
            <p className="text-xs text-muted-foreground mb-3">or click to browse</p>
            {/* Backend integration point: POST /api/quizzes/:id/questions/import */}
            <button className="btn-primary px-4 py-2 text-sm">Browse File</button>
          </div>
          <div className="flex gap-3 justify-end">
            <button onClick={() => setShowImport(false)} className="btn-secondary px-4 py-2 text-sm">Cancel</button>
            <button
              onClick={() => { setShowImport(false); toast.success('CSV import queued — questions will appear shortly'); }}
              className="btn-primary px-4 py-2 text-sm"
            >
              Import Questions
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}