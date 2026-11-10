'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { toast } from 'sonner';
import AppLayout from '@/components/ui/AppLayout';
import { supabase } from '@/lib/supabase';

type ConditionType =
  | 'perfect_score'
  | 'fast_completion'
  | 'streak'
  | 'quiz_count'
  | 'rank'
  | 'subject_coverage'
  | 'avg_accuracy';

interface BadgeDefinition {
  id: string;
  badge_key: string;
  name: string;
  description: string;
  icon: string;
  category: string;
  condition_type: ConditionType;
  threshold_value: number;
  threshold_value2: number | null;
  is_active: boolean;
}

const CONDITION_LABELS: Record<ConditionType, string> = {
  perfect_score: 'Rezultat Perfekt (100%)',
  fast_completion: 'Kompletim i Shpejtë',
  streak: 'Ditë Radhazi Aktiv (Streak)',
  quiz_count: 'Numër Quiz-esh të Kaluara',
  rank: 'Renditja Gjithëkohë (sipas XP total)',
  subject_coverage: 'Diversiteti i Lëndëve',
  avg_accuracy: 'Saktësia Mesatare',
};

const CONDITION_HELP: Record<ConditionType, string> = {
  perfect_score: 'Fitohet automatikisht kur studenti merr 100% saktësi në çdo quiz.',
  fast_completion: 'Vendos numrin e minutave — badge fitohet nëse ndonjë quiz përfundon brenda kësaj kohe.',
  streak: 'Vendos numrin e ditëve radhazi (streak) që duhen arritur.',
  quiz_count: 'Vendos numrin e quiz-eve dhe saktësinë minimale (%) që secili duhet të ketë.',
  rank: 'Vendos pozicionin (p.sh. 1 = #1, 3 = top 3) në renditjen GJITHËKOHË sipas XP total të studentit. Kjo është e ndryshme nga leaderboard-i javor/mujor, i cili mat vetëm pikët e periudhës — një student mund të jetë #1 në leaderboard-in javor pa qenë #1 në këtë renditje gjithëkohë.',
  subject_coverage: 'Vendos numrin e lëndëve të ndryshme ku studenti duhet të ketë bërë të paktën 1 quiz.',
  avg_accuracy: 'Vendos saktësinë mesatare minimale (%) dhe numrin minimal të quiz-eve për ta llogaritur.',
};

const EMPTY_FORM: Omit<BadgeDefinition, 'id'> = {
  badge_key: '',
  name: '',
  description: '',
  icon: '🏅',
  category: 'Performancë',
  condition_type: 'perfect_score',
  threshold_value: 1,
  threshold_value2: null,
  is_active: true,
};

const CATEGORIES = ['Performancë', 'Shpejtësi', 'Konsistencë', 'Sasi', 'Konkurrencë', 'Diversitet'];

function slugify(name: string): string {
  return (
    'badge-' +
    name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
  );
}

export default function AdminBadgesPage() {
  const [badges, setBadges] = useState<BadgeDefinition[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const fetchBadges = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('badge_definitions')
      .select('*')
      .order('created_at', { ascending: true });

    if (error) {
      toast.error('Nuk u arrit të ngarkohen badges: ' + error.message);
    } else {
      setBadges(data ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchBadges();
  }, [fetchBadges]);

  const openCreate = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setShowForm(true);
  };

  const openEdit = (b: BadgeDefinition) => {
    setForm({
      badge_key: b.badge_key,
      name: b.name,
      description: b.description,
      icon: b.icon,
      category: b.category,
      condition_type: b.condition_type,
      threshold_value: b.threshold_value,
      threshold_value2: b.threshold_value2,
      is_active: b.is_active,
    });
    setEditingId(b.id);
    setShowForm(true);
  };

  const handleSave = async () => {
    if (!form.name.trim() || !form.description.trim()) {
      toast.error('Emri dhe përshkrimi janë të detyrueshëm');
      return;
    }
    setSaving(true);

    const payload = {
      badge_key: editingId ? form.badge_key : slugify(form.name) + '-' + Date.now().toString(36),
      name: form.name,
      description: form.description,
      icon: form.icon || '🏅',
      category: form.category,
      condition_type: form.condition_type,
      threshold_value: form.threshold_value,
      threshold_value2: form.threshold_value2,
      is_active: form.is_active,
    };

    if (editingId) {
      const { error } = await supabase.from('badge_definitions').update(payload).eq('id', editingId);
      if (error) {
        toast.error('Ruajtja dështoi: ' + error.message);
        setSaving(false);
        return;
      }
      toast.success(`"${form.name}" u përditësua`);
    } else {
      const { error } = await supabase.from('badge_definitions').insert(payload);
      if (error) {
        toast.error('Krijimi dështoi: ' + error.message);
        setSaving(false);
        return;
      }
      toast.success(`"${form.name}" u krijua`);
    }

    setSaving(false);
    setShowForm(false);
    fetchBadges();
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Fshi badge-in "${name}"? Studentët që e kanë fituar do ta humbin nga profili i tyre.`)) return;
    const { error } = await supabase.from('badge_definitions').delete().eq('id', id);
    if (error) {
      toast.error('Fshirja dështoi: ' + error.message);
      return;
    }
    toast.success('Badge u fshi');
    fetchBadges();
  };

  const toggleActive = async (b: BadgeDefinition) => {
    const { error } = await supabase
      .from('badge_definitions')
      .update({ is_active: !b.is_active })
      .eq('id', b.id);
    if (error) {
      toast.error('Ndryshimi dështoi: ' + error.message);
      return;
    }
    fetchBadges();
  };

  return (
    <AppLayout role="admin">
      <div className="p-6 max-w-5xl mx-auto">
        <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Menaxhimi i Badges</h1>
            <p className="text-sm text-muted-foreground mt-1">
              {badges.length} badge · {badges.filter((b) => b.is_active).length} aktive
            </p>
          </div>
          <button onClick={openCreate} className="btn-primary px-4 py-2 text-sm">
            + Badge i Ri
          </button>
        </div>

        {loading && <p className="text-sm text-muted-foreground text-center py-10">Duke ngarkuar...</p>}

        {!loading && (
          <div className="space-y-3">
            {badges.map((b) => (
              <div
                key={b.id}
                className="card-elevated p-4 flex items-center gap-4"
                style={!b.is_active ? { opacity: 0.5 } : undefined}
              >
                <span className="text-2xl flex-shrink-0">{b.icon}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-bold text-foreground">{b.name}</p>
                    <span
                      className="text-xs px-2 py-0.5 rounded-md"
                      style={{ background: 'var(--secondary)', color: 'var(--muted-foreground)' }}
                    >
                      {b.category}
                    </span>
                    <span
                      className="text-xs px-2 py-0.5 rounded-md"
                      style={{ background: 'var(--secondary)', color: 'var(--muted-foreground)' }}
                    >
                      {CONDITION_LABELS[b.condition_type]}
                    </span>
                    {!b.is_active && (
                      <span
                        className="text-xs px-2 py-0.5 rounded-md"
                        style={{ background: 'rgba(239,68,68,0.1)', color: '#f87171' }}
                      >
                        Joaktiv
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">{b.description}</p>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <button onClick={() => toggleActive(b)} className="btn-secondary px-3 py-1.5 text-xs">
                    {b.is_active ? 'Çaktivizo' : 'Aktivizo'}
                  </button>
                  <button onClick={() => openEdit(b)} className="btn-secondary px-3 py-1.5 text-xs">
                    Edito
                  </button>
                  <button
                    onClick={() => handleDelete(b.id, b.name)}
                    className="px-3 py-1.5 text-xs rounded-lg transition-all"
                    style={{ color: '#f87171' }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(239,68,68,0.1)')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                  >
                    Fshi
                  </button>
                </div>
              </div>
            ))}
            {badges.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-10">
                Ende s'ka badge të krijuara.
              </p>
            )}
          </div>
        )}

        {/* Create / Edit modal */}
        {showForm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
            <div
              className="w-full max-w-lg rounded-xl shadow-xl max-h-[90vh] overflow-y-auto"
              style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
            >
              <div
                className="flex items-start justify-between px-5 py-4"
                style={{ borderBottom: '1px solid var(--border)' }}
              >
                <h3 className="text-sm font-bold text-foreground">
                  {editingId ? 'Edito Badge' : 'Badge i Ri'}
                </h3>
                <button onClick={() => setShowForm(false)} className="text-muted-foreground hover:text-foreground">
                  ×
                </button>
              </div>

              <div className="p-5 space-y-4">
                <div className="grid grid-cols-[1fr_80px] gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-foreground mb-1.5">Emri *</label>
                    <input
                      type="text"
                      value={form.name}
                      onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                      placeholder="p.sh. Speed Demon"
                      className="input-field text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-foreground mb-1.5">Ikona</label>
                    <input
                      type="text"
                      value={form.icon}
                      onChange={(e) => setForm((f) => ({ ...f, icon: e.target.value }))}
                      className="input-field text-sm text-center text-lg"
                      maxLength={4}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">Përshkrimi *</label>
                  <textarea
                    value={form.description}
                    onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                    placeholder="Përshkrimi i shkurtër që e sheh studenti"
                    rows={2}
                    className="input-field text-sm resize-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">Kategoria</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                    className="input-field text-sm cursor-pointer"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">Lloji i Kushtit</label>
                  <select
                    value={form.condition_type}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, condition_type: e.target.value as ConditionType, threshold_value2: null }))
                    }
                    className="input-field text-sm cursor-pointer"
                  >
                    {Object.entries(CONDITION_LABELS).map(([key, label]) => (
                      <option key={key} value={key}>{label}</option>
                    ))}
                  </select>
                  <p className="text-xs text-muted-foreground mt-1.5">{CONDITION_HELP[form.condition_type]}</p>
                </div>

                {/* Dynamic threshold fields per condition type */}
                {form.condition_type !== 'perfect_score' && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-foreground mb-1.5">
                        {form.condition_type === 'fast_completion' && 'Minuta maksimale'}
                        {form.condition_type === 'streak' && 'Ditë radhazi'}
                        {form.condition_type === 'quiz_count' && 'Numër quiz-esh'}
                        {form.condition_type === 'rank' && 'Pozicioni gjithëkohë (1 = #1)'}
                        {form.condition_type === 'subject_coverage' && 'Numër lëndësh'}
                        {form.condition_type === 'avg_accuracy' && 'Saktësi minimale (%)'}
                      </label>
                      <input
                        type="number"
                        value={form.threshold_value}
                        onChange={(e) => setForm((f) => ({ ...f, threshold_value: parseInt(e.target.value) || 0 }))}
                        className="input-field text-sm tabular-nums"
                        min={1}
                      />
                    </div>
                    {form.condition_type === 'quiz_count' && (
                      <div>
                        <label className="block text-xs font-semibold text-foreground mb-1.5">
                          Saktësi minimale për secilin (%)
                        </label>
                        <input
                          type="number"
                          value={form.threshold_value2 ?? 60}
                          onChange={(e) => setForm((f) => ({ ...f, threshold_value2: parseInt(e.target.value) || 0 }))}
                          className="input-field text-sm tabular-nums"
                          min={0}
                          max={100}
                        />
                      </div>
                    )}
                    {form.condition_type === 'avg_accuracy' && (
                      <div>
                        <label className="block text-xs font-semibold text-foreground mb-1.5">
                          Min. numër quiz-esh
                        </label>
                        <input
                          type="number"
                          value={form.threshold_value2 ?? 3}
                          onChange={(e) => setForm((f) => ({ ...f, threshold_value2: parseInt(e.target.value) || 0 }))}
                          className="input-field text-sm tabular-nums"
                          min={1}
                        />
                      </div>
                    )}
                  </div>
                )}

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.is_active}
                    onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
                    className="accent-primary"
                  />
                  <span className="text-sm text-foreground">Aktiv (i dukshëm për studentët)</span>
                </label>
              </div>

              <div
                className="flex gap-3 justify-end px-5 py-4"
                style={{ borderTop: '1px solid var(--border)' }}
              >
                <button onClick={() => setShowForm(false)} className="btn-secondary px-4 py-2 text-sm">
                  Anulo
                </button>
                <button onClick={handleSave} disabled={saving} className="btn-primary px-4 py-2 text-sm">
                  {saving ? 'Duke ruajtur...' : editingId ? 'Ruaj Ndryshimet' : 'Krijo Badge'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}