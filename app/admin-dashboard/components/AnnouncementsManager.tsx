'use client';

import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

// Mock data — Backend integration point: fetch from /api/admin/announcements
const initialAnnouncements = [
  {
    id: 'ann-001',
    title: 'Quiz i ri disponueshëm',
    content: 'Quiz i ri mbi SQL dhe Relacionet është shtuar sot. Të gjithë nxënësit inkurajohen ta bëjnë sa më shpejt.',
    type: 'info' as const,
    pinned: true,
    createdAt: '7 Qer 2026, 09:00',
    author: 'Msc. Erion Hoxha',
  },
  {
    id: 'ann-002',
    title: 'Leaderboard Javor — Javë e Re',
    content: 'Javë e re e leaderboard fillon të hënën. Grumbulloni sa më shumë pikë dhe fitoni titullin "Top Student of the Week"!',
    type: 'success' as const,
    pinned: false,
    createdAt: '6 Qer 2026, 14:30',
    author: 'Msc. Erion Hoxha',
  },
  {
    id: 'ann-003',
    title: 'Mirëmbajtje e Sistemit',
    content: 'Platforma do të jetë e paarritshme të dielën nga ora 22:00 deri 24:00 për mirëmbajtje teknike.',
    type: 'warning' as const,
    pinned: false,
    createdAt: '5 Qer 2026, 10:00',
    author: 'Msc. Erion Hoxha',
  },
];

interface AnnFormData {
  title: string;
  content: string;
  type: 'info' | 'success' | 'warning';
  pinned: boolean;
}

const typeStyle: Record<string, { bg: string; border: string; color: string; label: string }> = {
  info: { bg: 'rgba(59,130,246,0.06)', border: 'rgba(59,130,246,0.2)', color: 'var(--accent)', label: 'Informim' },
  success: { bg: 'rgba(34,197,94,0.06)', border: 'rgba(34,197,94,0.2)', color: '#4ade80', label: 'Sukses' },
  warning: { bg: 'rgba(245,158,11,0.06)', border: 'rgba(245,158,11,0.2)', color: '#fbbf24', label: 'Kujdes' },
};

export default function AnnouncementsManager() {
  const [announcements, setAnnouncements] = useState(initialAnnouncements);
  const [showForm, setShowForm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { register, handleSubmit, reset, formState: { errors } } = useForm<AnnFormData>({
    defaultValues: { type: 'info', pinned: false },
  });

  const onSubmit = async (data: AnnFormData) => {
    setIsSubmitting(true);
    // Backend integration point: POST /api/admin/announcements
    await new Promise((r) => setTimeout(r, 900));
    const newAnn = {
      id: `ann-${String(Date.now()).slice(-4)}`,
      title: data.title,
      content: data.content,
      type: data.type,
      pinned: data.pinned,
      createdAt: '7 Qer 2026, 12:00',
      author: 'Msc. Erion Hoxha',
    };
    setAnnouncements((prev) => [newAnn, ...prev]);
    toast.success('Njoftimi u publikua me sukses');
    reset();
    setShowForm(false);
    setIsSubmitting(false);
  };

  const deleteAnn = (id: string) => {
    setAnnouncements((prev) => prev.filter((a) => a.id !== id));
    toast.error('Njoftimi u fshi');
  };

  const togglePin = (id: string) => {
    setAnnouncements((prev) =>
      prev.map((a) => (a.id === id ? { ...a, pinned: !a.pinned } : a))
    );
    const ann = announcements.find((a) => a.id === id);
    toast.success(ann?.pinned ? 'Njoftimi u çfixua' : 'Njoftimi u fixua');
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-foreground">Njoftime</h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            {announcements.length} njoftime aktive · {announcements.filter((a) => a.pinned).length} të fixuara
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
          Shto Njoftim
        </button>
      </div>

      {showForm && (
        <div className="card-elevated p-6 slide-up" style={{ borderColor: 'rgba(59,130,246,0.3)' }}>
          <h3 className="text-sm font-bold text-foreground mb-4">Njoftim i Ri</h3>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label htmlFor="ann-title" className="block text-sm font-medium text-foreground mb-1.5">Titulli</label>
              <input
                id="ann-title"
                type="text"
                placeholder="p.sh. Quiz i ri disponueshëm"
                className={`input-field ${errors.title ? 'input-error' : ''}`}
                {...register('title', { required: 'Titulli është i detyrueshëm' })}
              />
              {errors.title && <p className="mt-1.5 text-xs" style={{ color: 'var(--negative)' }}>{errors.title.message}</p>}
            </div>

            <div>
              <label htmlFor="ann-content" className="block text-sm font-medium text-foreground mb-1.5">Përmbajtja</label>
              <textarea
                id="ann-content"
                rows={3}
                placeholder="Shkruaj njoftimin këtu..."
                className={`input-field resize-none ${errors.content ? 'input-error' : ''}`}
                {...register('content', { required: 'Përmbajtja është e detyrueshme', minLength: { value: 10, message: 'Minimumi 10 karaktere' } })}
              />
              {errors.content && <p className="mt-1.5 text-xs" style={{ color: 'var(--negative)' }}>{errors.content.message}</p>}
            </div>

            <div className="flex flex-wrap gap-4">
              <div className="flex-1 min-w-[160px]">
                <label htmlFor="ann-type" className="block text-sm font-medium text-foreground mb-1.5">Lloji</label>
                <select id="ann-type" className="input-field cursor-pointer" {...register('type')}>
                  <option value="info">Informim</option>
                  <option value="success">Sukses / Pozitiv</option>
                  <option value="warning">Kujdes / Paralajmërim</option>
                </select>
              </div>
              <div className="flex items-end pb-1">
                <label className="flex items-center gap-2.5 cursor-pointer select-none">
                  <input type="checkbox" className="w-4 h-4 rounded accent-primary" {...register('pinned')} />
                  <span className="text-sm text-muted-foreground">Fixo lart</span>
                </label>
              </div>
            </div>

            <div className="flex gap-3 justify-end">
              <button type="button" onClick={() => { setShowForm(false); reset(); }} className="btn-secondary px-4 py-2 text-sm">Anulo</button>
              <button type="submit" disabled={isSubmitting} className="btn-primary flex items-center gap-2 px-4 py-2 text-sm disabled:opacity-60">
                {isSubmitting && (
                  <svg className="animate-spin" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <path d="M21 12a9 9 0 1 1-6.219-8.56" />
                  </svg>
                )}
                Publiko Njoftimin
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="space-y-3">
        {announcements.map((ann) => {
          const style = typeStyle[ann.type];
          return (
            <div
              key={ann.id}
              className="rounded-xl p-5 transition-all duration-150 group"
              style={{ background: style.bg, border: `1px solid ${style.border}` }}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                    {ann.pinned && (
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-md"
                        style={{ background: 'rgba(245,158,11,0.15)', color: '#fbbf24' }}>
                        📌 Fixuar
                      </span>
                    )}
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-md"
                      style={{ background: 'rgba(255,255,255,0.06)', color: style.color }}>
                      {style.label}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-foreground mb-1">{ann.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{ann.content}</p>
                  <p className="text-xs text-muted-foreground mt-2">
                    {ann.author} · {ann.createdAt}
                  </p>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    title={ann.pinned ? 'Çfixo' : 'Fixo lart'}
                    onClick={() => togglePin(ann.id)}
                    className="p-1.5 rounded-lg text-muted-foreground hover:text-warning hover:bg-warning/10 transition-all"
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                    </svg>
                  </button>
                  <button
                    title="Fshi njoftimin"
                    onClick={() => deleteAnn(ann.id)}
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
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}