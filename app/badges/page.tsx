'use client';

import React, { useEffect, useState, useCallback } from 'react';
import AppLayout from '@/components/ui/AppLayout';
import { supabase } from '@/lib/supabase';

const CATEGORY_STYLE: Record<string, { color: string; border: string; textColor: string }> = {
  Performancë: { color: 'rgba(245,158,11,0.15)', border: 'rgba(245,158,11,0.3)', textColor: '#fbbf24' },
  Shpejtësi: { color: 'rgba(59,130,246,0.15)', border: 'rgba(59,130,246,0.3)', textColor: '#60a5fa' },
  Konsistencë: { color: 'rgba(239,68,68,0.15)', border: 'rgba(239,68,68,0.3)', textColor: '#f87171' },
  Sasi: { color: 'rgba(168,85,247,0.15)', border: 'rgba(168,85,247,0.3)', textColor: '#c084fc' },
  Konkurrencë: { color: 'rgba(34,197,94,0.15)', border: 'rgba(34,197,94,0.3)', textColor: '#4ade80' },
  Diversitet: { color: 'rgba(6,182,212,0.15)', border: 'rgba(6,182,212,0.3)', textColor: '#22d3ee' },
};
const DEFAULT_STYLE = { color: 'rgba(148,163,184,0.15)', border: 'rgba(148,163,184,0.3)', textColor: '#94a3b8' };

interface BadgeDefinition {
  id: string;
  badge_key: string;
  name: string;
  description: string;
  icon: string;
  category: string;
  condition_type: string;
  threshold_value: number;
  threshold_value2: number | null;
}

interface ComputedBadge extends BadgeDefinition {
  earned: boolean;
  earnedDate: string | null;
  detail: string;
  progress?: number;
  progressMax?: number;
}

const months = ['Jan', 'Shk', 'Mar', 'Pri', 'Maj', 'Qer', 'Kor', 'Gus', 'Sht', 'Tet', 'Nën', 'Dhj'];
function formatDateSq(iso: string): string {
  const d = new Date(iso);
  return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
}

export default function BadgesPage() {
  const [badges, setBadges] = useState<ComputedBadge[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [studentXp, setStudentXp] = useState(0);
  const [studentName, setStudentName] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setErrorMsg('Nuk je i loguar — kyçu për të parë badges e tua.');
        setLoading(false);
        return;
      }

      const { data: student, error: studentError } = await supabase
        .from('students')
        .select('*')
        .eq('auth_id', user.id)
        .single();

      if (studentError || !student) {
        setErrorMsg('Nuk u gjet llogaria jote te tabela students.');
        setLoading(false);
        return;
      }

      setStudentXp(student.xp ?? 0);
      setStudentName(student.full_name);

      // ── Badge definitions (created/managed by admin) ────────────────────────
      const { data: defs, error: defsError } = await supabase
        .from('badge_definitions')
        .select('*')
        .eq('is_active', true)
        .order('created_at', { ascending: true });

      if (defsError) {
        setErrorMsg('Gabim gjatë ngarkimit të badges: ' + defsError.message);
        setLoading(false);
        return;
      }

      const definitions: BadgeDefinition[] = defs ?? [];

      // ── This student's quiz attempts ────────────────────────────────────────
      const { data: attempts, error: attemptsError } = await supabase
        .from('quiz_attempts')
        .select('*, quizzes(subject)')
        .eq('student_name', student.full_name);

      if (attemptsError) {
        setErrorMsg('Gabim gjatë ngarkimit të tentativave: ' + attemptsError.message);
        setLoading(false);
        return;
      }
      const attemptRows = attempts ?? [];

      // ── Rank among all students (GJITHËKOHË, sipas XP total — jo renditja
      //    javore/mujore e leaderboard-it, e cila mund të japë rezultat tjetër) ──
      const { data: allStudents } = await supabase
        .from('students')
        .select('id, xp')
        .order('xp', { ascending: false });
      const rank = allStudents ? allStudents.findIndex((s: any) => s.id === student.id) + 1 : 0;

      // ── Already-earned badges (persisted) ────────────────────────────────────
      const { data: existingBadges, error: badgesError } = await supabase
        .from('student_badges')
        .select('*')
        .eq('student_id', student.id);

      if (badgesError) {
        setErrorMsg('Gabim gjatë ngarkimit të badges të fituara: ' + badgesError.message);
        setLoading(false);
        return;
      }

      const existingMap = new Map<string, string>();
      (existingBadges ?? []).forEach((b: any) => existingMap.set(b.badge_key, b.earned_at));

      // ── Precompute shared derived values ─────────────────────────────────────
      const subjectsCovered = new Set(attemptRows.map((a: any) => a.quizzes?.subject).filter(Boolean)).size;
      const avgAccuracy =
        attemptRows.length > 0
          ? Math.round(attemptRows.reduce((s: number, a: any) => s + a.accuracy, 0) / attemptRows.length)
          : 0;

      // ── Generic evaluator: works for ANY badge definition, based on condition_type ──
      const evaluate = (def: BadgeDefinition): { met: boolean; progress: number; progressMax: number; detail: string } => {
        switch (def.condition_type) {
          case 'perfect_score': {
            const met = attemptRows.some((a: any) => a.accuracy === 100);
            return { met, progress: met ? 1 : 0, progressMax: 1, detail: def.description };
          }
          case 'fast_completion': {
            const seconds = def.threshold_value * 60;
            const met = attemptRows.some((a: any) => a.time_taken_seconds != null && a.time_taken_seconds <= seconds);
            return { met, progress: met ? 1 : 0, progressMax: 1, detail: `${def.description} (nën ${def.threshold_value} min)` };
          }
          case 'streak': {
            const current = student.max_streak ?? 0;
            const met = current >= def.threshold_value;
            return {
              met,
              progress: current,
              progressMax: def.threshold_value,
              detail: `${def.description}. Streak-u yt më i lartë: ${current} ditë.`,
            };
          }
          case 'quiz_count': {
            const minAcc = def.threshold_value2 ?? 60;
            const count = attemptRows.filter((a: any) => a.accuracy > minAcc).length;
            const met = count >= def.threshold_value;
            return {
              met,
              progress: count,
              progressMax: def.threshold_value,
              detail: `Kryej ${def.threshold_value} quiz me rezultat mbi ${minAcc}%. Aktualisht ke ${count}/${def.threshold_value}.`,
            };
          }
          case 'rank': {
            const met = rank > 0 && rank <= def.threshold_value;
            return {
              met,
              progress: rank || 0,
              progressMax: def.threshold_value,
              detail: `Arrij pozicionin #${def.threshold_value} ose më lart në renditjen GJITHËKOHË sipas XP total (ndryshe nga leaderboard-i javor/mujor). Aktualisht je #${rank || '—'}.`,
            };
          }
          case 'subject_coverage': {
            const met = subjectsCovered >= def.threshold_value;
            return {
              met,
              progress: subjectsCovered,
              progressMax: def.threshold_value,
              detail: `Kryej të paktën 1 quiz për secilën nga ${def.threshold_value} lëndët. Ke bërë ${subjectsCovered}/${def.threshold_value}.`,
            };
          }
          case 'avg_accuracy': {
            const minAttempts = def.threshold_value2 ?? 3;
            const met = attemptRows.length >= minAttempts && avgAccuracy >= def.threshold_value;
            return {
              met,
              progress: avgAccuracy,
              progressMax: def.threshold_value,
              detail: `Mbaj saktësi mesatare mbi ${def.threshold_value}% (min. ${minAttempts} quiz). Mesatarja jote: ${avgAccuracy}% nga ${attemptRows.length} quiz.`,
            };
          }
          default:
            return { met: false, progress: 0, progressMax: 1, detail: def.description };
        }
      };

      const evaluated = definitions.map((def) => ({ def, result: evaluate(def) }));

      // ── Persist newly-earned badges (locks in the date) ──────────────────────
      const toUpsert = evaluated
        .filter(({ def, result }) => result.met && !existingMap.has(def.badge_key))
        .map(({ def }) => ({ student_id: student.id, badge_key: def.badge_key }));

      if (toUpsert.length > 0) {
        const { data: inserted, error: insertError } = await supabase
          .from('student_badges')
          .upsert(toUpsert, { onConflict: 'student_id,badge_key', ignoreDuplicates: true })
          .select('*');

        if (insertError) {
          console.error('Failed to persist new badges:', insertError.message);
        } else {
          (inserted ?? []).forEach((b: any) => existingMap.set(b.badge_key, b.earned_at));
        }
      }

      // ── Build final display list ──────────────────────────────────────────────
      const finalBadges: ComputedBadge[] = evaluated.map(({ def, result }) => {
        const earned = existingMap.has(def.badge_key);
        return {
          ...def,
          earned,
          earnedDate: earned ? formatDateSq(existingMap.get(def.badge_key)!) : null,
          detail: result.detail,
          progress: result.progress,
          progressMax: result.progressMax,
        };
      });

      setBadges(finalBadges);
    } catch (err: any) {
      setErrorMsg('Gabim lidhjeje: ' + (err.message ?? 'Unknown error'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <AppLayout role="student">
        <div className="p-6 max-w-4xl mx-auto text-center py-20">
          <p className="text-sm text-muted-foreground">Duke llogaritur badges...</p>
        </div>
      </AppLayout>
    );
  }

  if (errorMsg || !badges) {
    return (
      <AppLayout role="student">
        <div className="p-6 max-w-4xl mx-auto text-center py-20">
          <p className="text-sm text-foreground font-semibold mb-2">Diçka shkoi keq</p>
          <p className="text-sm text-muted-foreground">{errorMsg}</p>
        </div>
      </AppLayout>
    );
  }

  const earned = badges.filter((b) => b.earned);
  const locked = badges.filter((b) => !b.earned);

  return (
    <AppLayout role="student" userName={studentName} userPoints={studentXp}>
      <div className="p-6 max-w-4xl mx-auto">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-foreground">Badges</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {earned.length}/{badges.length} badge të fituara
          </p>
        </div>

        <div className="card-elevated p-5 mb-6">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-semibold text-foreground">Koleksioni i Badges</span>
            <span className="text-sm font-bold font-tabular" style={{ color: '#fbbf24' }}>
              {earned.length}/{badges.length}
            </span>
          </div>
          <div className="progress-bar h-3">
            <div
              className="h-full rounded-full"
              style={{
                width: `${badges.length > 0 ? (earned.length / badges.length) * 100 : 0}%`,
                background: 'linear-gradient(90deg, #f59e0b, #fbbf24)',
              }}
            />
          </div>
          <div className="flex gap-2 mt-4 flex-wrap">
            {earned.map((b) => (
              <span key={b.id} className="text-xl" title={b.name}>{b.icon}</span>
            ))}
            {locked.map((b) => (
              <span key={b.id} className="text-xl opacity-20 grayscale" title={`Kyç — ${b.description}`}>{b.icon}</span>
            ))}
            {badges.length === 0 && (
              <span className="text-xs text-muted-foreground">Admin s'ka krijuar ende asnjë badge.</span>
            )}
          </div>
        </div>

        <div className="mb-8">
          <h2 className="text-base font-bold text-foreground mb-4">✅ Të Fituara ({earned.length})</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {earned.map((badge) => {
              const style = CATEGORY_STYLE[badge.category] ?? DEFAULT_STYLE;
              return (
                <div
                  key={badge.id}
                  className="rounded-xl p-5 transition-all duration-150 hover:scale-[1.02] cursor-pointer"
                  style={{ background: style.color, border: `1px solid ${style.border}` }}
                >
                  <div className="flex items-start gap-3 mb-3">
                    <span className="text-3xl leading-none">{badge.icon}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold leading-tight" style={{ color: style.textColor }}>{badge.name}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{badge.category}</p>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">{badge.detail}</p>
                  {badge.earnedDate && (
                    <p className="text-xs mt-2 font-medium" style={{ color: style.textColor }}>
                      ✓ Fituar: {badge.earnedDate}
                    </p>
                  )}
                </div>
              );
            })}
            {earned.length === 0 && (
              <p className="text-sm text-muted-foreground col-span-full">Ende s'ke fituar asnjë badge.</p>
            )}
          </div>
        </div>

        <div>
          <h2 className="text-base font-bold text-foreground mb-4">🔒 Të Kyçura ({locked.length})</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {locked.map((badge) => {
              const style = CATEGORY_STYLE[badge.category] ?? DEFAULT_STYLE;
              return (
                <div
                  key={badge.id}
                  className="rounded-xl p-5 opacity-60"
                  style={{ background: 'var(--secondary)', border: '1px solid var(--border)' }}
                >
                  <div className="flex items-start gap-3 mb-3">
                    <span className="text-3xl leading-none grayscale">{badge.icon}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-foreground leading-tight">{badge.name}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{badge.category}</p>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">{badge.detail}</p>
                  {badge.condition_type === 'rank' ? (
                    // Rank punon anasjelltas nga kushtet e tjera: numër MA I VOGËL = MA AFËR fitores.
                    // Prandaj s'ka kuptim si fraksion progres/target — shfaqet thjesht si pozicion.
                    badge.progress !== undefined && badge.progress > 0 && (
                      <div className="mt-3 flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Pozicioni yt aktual</span>
                        <span className="font-bold font-tabular" style={{ color: style.textColor }}>
                          #{badge.progress} <span className="text-muted-foreground font-normal">(duhet #{badge.progressMax} ose më lart)</span>
                        </span>
                      </div>
                    )
                  ) : (
                    badge.progress !== undefined && badge.progressMax !== undefined && (
                      <div className="mt-3">
                        <div className="flex justify-between text-xs text-muted-foreground mb-1">
                          <span>Progresi</span>
                          <span>{badge.progress}/{badge.progressMax}</span>
                        </div>
                        <div className="progress-bar h-1.5">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.min((badge.progress / badge.progressMax) * 100, 100)}%`,
                              background: style.textColor,
                            }}
                          />
                        </div>
                      </div>
                    )
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}