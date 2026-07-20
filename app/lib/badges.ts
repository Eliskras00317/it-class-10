import { supabase } from '@/lib/supabase';

export interface BadgeDefinition {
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

export interface NewlyEarnedBadge extends BadgeDefinition {
  earned_at: string;
}

/**
 * Vlerëson TË GJITHA badge-t aktive (të krijuara nga admin) kundrejt gjendjes
 * aktuale të studentit, i ruan (upsert) ato që sapo janë plotësuar, dhe kthen
 * VETËM badge-t që janë fituar rishtazi në këtë thirrje (për t'i njoftuar
 * menjëherë studentin, p.sh. pas kryerjes së një quiz-i).
 *
 * Kjo është e njëjta logjikë si te /badges/page.tsx — nxjerrë këtu që të
 * mund të thirret nga çdo vend (faqja e badges, faqja e rezultatit të quiz-it, etj.)
 * pa e dyfishuar kodin.
 */
export async function checkAndAwardBadges(
  studentId: string,
  studentFullName: string
): Promise<NewlyEarnedBadge[]> {
  // 1. Badge definitions aktive
  const { data: defs, error: defsError } = await supabase
    .from('badge_definitions')
    .select('*')
    .eq('is_active', true);

  if (defsError || !defs || defs.length === 0) return [];
  const definitions: BadgeDefinition[] = defs;

  // 2. Rreshti i plotë i studentit (xp, streak, max_streak...)
  const { data: student, error: studentError } = await supabase
    .from('students')
    .select('*')
    .eq('id', studentId)
    .single();

  if (studentError || !student) return [];

  // 3. Tentativat e studentit (me lëndën e quiz-it, për subject_coverage)
  const { data: attempts } = await supabase
    .from('quiz_attempts')
    .select('*, quizzes(subject)')
    .eq('student_name', studentFullName);
  const attemptRows = attempts ?? [];

  // 4. Renditja sipas XP
  const { data: allStudents } = await supabase
    .from('students')
    .select('id, xp')
    .order('xp', { ascending: false });
  const rank = allStudents ? allStudents.findIndex((s: any) => s.id === studentId) + 1 : 0;

  // 5. Badge-t e fituara tashmë (mos i rillogarit/rifito ato)
  const { data: existingBadges } = await supabase
    .from('student_badges')
    .select('badge_key')
    .eq('student_id', studentId);
  const existingKeys = new Set((existingBadges ?? []).map((b: any) => b.badge_key));

  // 6. Vlera të përgjithshme të nevojshme për disa kushte
  const subjectsCovered = new Set(
    attemptRows.map((a: any) => a.quizzes?.subject).filter(Boolean)
  ).size;
  const avgAccuracy =
    attemptRows.length > 0
      ? Math.round(attemptRows.reduce((s: number, a: any) => s + a.accuracy, 0) / attemptRows.length)
      : 0;

  // Përdor max_streak nëse ekziston, përndryshe bie mbrapa te streak aktual
  // (shih shënimin në fund të file-it rreth rregullimit të max_streak).
  const bestStreak = student.max_streak ?? student.streak ?? 0;

  const meetsCondition = (def: BadgeDefinition): boolean => {
    switch (def.condition_type) {
      case 'perfect_score':
        return attemptRows.some((a: any) => a.accuracy === 100);
      case 'fast_completion': {
        const seconds = def.threshold_value * 60;
        return attemptRows.some(
          (a: any) => a.time_taken_seconds != null && a.time_taken_seconds <= seconds
        );
      }
      case 'streak':
        return bestStreak >= def.threshold_value;
      case 'quiz_count': {
        const minAcc = def.threshold_value2 ?? 60;
        return attemptRows.filter((a: any) => a.accuracy > minAcc).length >= def.threshold_value;
      }
      case 'rank':
        return rank > 0 && rank <= def.threshold_value;
      case 'subject_coverage':
        return subjectsCovered >= def.threshold_value;
      case 'avg_accuracy': {
        const minAttempts = def.threshold_value2 ?? 3;
        return attemptRows.length >= minAttempts && avgAccuracy >= def.threshold_value;
      }
      default:
        return false;
    }
  };

  const toAward = definitions.filter((def) => !existingKeys.has(def.badge_key) && meetsCondition(def));
  if (toAward.length === 0) return [];

  const { data: inserted, error: insertError } = await supabase
    .from('student_badges')
    .upsert(
      toAward.map((def) => ({ student_id: studentId, badge_key: def.badge_key })),
      { onConflict: 'student_id,badge_key', ignoreDuplicates: true }
    )
    .select('*');

  if (insertError || !inserted) {
    console.error('Failed to award badges:', insertError?.message);
    return [];
  }

  return inserted
    .map((row: any) => {
      const def = toAward.find((d) => d.badge_key === row.badge_key);
      return def ? { ...def, earned_at: row.earned_at } : null;
    })
    .filter((b): b is NewlyEarnedBadge => b !== null);
}