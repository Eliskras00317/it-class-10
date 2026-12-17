'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';

const PAGE_SIZE = 1000;
const TIME_ZONE = 'Europe/Belgrade';
const DAY_LABELS = ['E Die', 'E Hën', 'E Mar', 'E Mër', 'E Enj', 'E Pre', 'E Sht'];

interface StudentRow {
  id: string;
  full_name: string | null;
  class: string | null;
  xp: number | null;
  last_active_date: string | null;
  status: string;
}
interface AttemptRow { student_name: string | null; accuracy: number | null; created_at: string | null }
interface MaterialRow { id: string; subject: string | null }
interface MaterialProgressRow { student_id: string; material_id: string }
interface QueryPage<T> { data: T[] | null; error: { message: string } | null }

export interface TopStudent {
  id: string;
  name: string;
  section: string;
  points: number;
  accuracy: number;
  quizzes: number;
}
export interface AdminAnalyticsData {
  students: { total: number; pending: number; active_today: number };
  quiz: { completions: number; today: number; avg_accuracy: number };
  top_student: { full_name: string; class_name: string; xp: number } | null;
  top_students: TopStudent[];
  weekly: { date: string; day: string; attempts: number; active: number }[];
  subjects: { subject: string; progress: number }[];
  distribution: { excellent: number; good: number; ok: number; low: number };
}

async function fetchAllPages<T>(loadPage: (from: number, to: number) => Promise<QueryPage<T>>): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await loadPage(from, from + PAGE_SIZE - 1);
    if (error) throw new Error(error.message);
    const page = (data ?? []) as T[];
    rows.push(...page);
    if (page.length < PAGE_SIZE) return rows;
  }
}

function dateKey(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? '';
  return `${value('year')}-${value('month')}-${value('day')}`;
}
function shiftDateKey(key: string, amount: number): string {
  const [year, month, day] = key.split('-').map(Number);
  const shifted = new Date(Date.UTC(year, month - 1, day + amount, 12));
  return `${shifted.getUTCFullYear()}-${String(shifted.getUTCMonth() + 1).padStart(2, '0')}-${String(shifted.getUTCDate()).padStart(2, '0')}`;
}
function dateKeyFromValue(value: string | null): string | null {
  if (!value) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : dateKey(parsed);
}
function studentNameKey(value: string | null): string {
  return value?.trim().toLocaleLowerCase() ?? '';
}
function numeric(value: number | null | undefined): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function useAdminAnalytics() {
  const [data, setData] = useState<AdminAnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [realtimeStatus, setRealtimeStatus] = useState('CONNECTING');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasLoaded = useRef(false);

  const load = useCallback(async () => {
    if (!hasLoaded.current) setLoading(true);
    try {
      const [allStudents, attempts, materials] = await Promise.all([
        fetchAllPages<StudentRow>(async (from, to) => await supabase
          .from('students')
          .select('id, full_name, class, xp, last_active_date, status')
          .eq('role', 'student')
          .order('id', { ascending: true })
          .range(from, to)),
        fetchAllPages<AttemptRow>(async (from, to) => await supabase
          .from('quiz_attempts')
          .select('student_name, accuracy, created_at')
          .order('created_at', { ascending: true })
          .range(from, to)),
        fetchAllPages<MaterialRow>(async (from, to) => await supabase
          .from('materials')
          .select('id, subject')
          .eq('is_published', true)
          .order('id', { ascending: true })
          .range(from, to)),
      ]);

      const approvedStudents = allStudents.filter((student) => student.status === 'approved');
      const approvedIds = new Set(approvedStudents.map((student) => student.id));
      const pendingStudents = allStudents.filter((student) => student.status === 'pending');
      let progress: MaterialProgressRow[] = [];
      if (materials.length > 0) {
        progress = await fetchAllPages<MaterialProgressRow>(async (from, to) => await supabase
          .from('student_material_progress')
          .select('student_id, material_id')
          .order('student_id', { ascending: true })
          .range(from, to));
      }

      const today = dateKey(new Date());
      const weekDates = Array.from({ length: 7 }, (_, index) => shiftDateKey(today, index - 6));
      const weekSet = new Set(weekDates);
      const weeklyCounts = new Map(weekDates.map((day) => [day, { attempts: 0, students: new Set<string>() }]));
      const studentAttempts = new Map<string, { totalAccuracy: number; count: number }>();
      const distribution = { excellent: 0, good: 0, ok: 0, low: 0 };
      let accuracyTotal = 0;

      for (const attempt of attempts) {
        const accuracy = numeric(attempt.accuracy);
        accuracyTotal += accuracy;
        if (accuracy >= 90) distribution.excellent += 1;
        else if (accuracy >= 75) distribution.good += 1;
        else if (accuracy >= 55) distribution.ok += 1;
        else distribution.low += 1;

        const studentKey = studentNameKey(attempt.student_name);
        if (studentKey) {
          const aggregate = studentAttempts.get(studentKey) ?? { totalAccuracy: 0, count: 0 };
          aggregate.totalAccuracy += accuracy;
          aggregate.count += 1;
          studentAttempts.set(studentKey, aggregate);
        }
        if (attempt.created_at) {
          const day = dateKeyFromValue(attempt.created_at);
          if (day && weekSet.has(day)) {
            const counts = weeklyCounts.get(day)!;
            counts.attempts += 1;
            if (studentKey) counts.students.add(studentKey);
          }
        }
      }

      const weekly = weekDates.map((date) => {
        const counts = weeklyCounts.get(date)!;
        return { date, day: DAY_LABELS[new Date(`${date}T12:00:00Z`).getUTCDay()], attempts: counts.attempts, active: counts.students.size };
      });

      const materialById = new Map(materials.map((material) => [material.id, material]));
      const subjectGroups = new Map<string, { materialIds: Set<string>; completed: number }>();
      for (const material of materials) {
        const subject = material.subject?.trim();
        if (!subject) continue;
        const group = subjectGroups.get(subject) ?? { materialIds: new Set<string>(), completed: 0 };
        group.materialIds.add(material.id);
        subjectGroups.set(subject, group);
      }
      const completedPairs = new Set<string>();
      for (const row of progress) {
        if (!approvedIds.has(row.student_id)) continue;
        const pair = `${row.student_id}:${row.material_id}`;
        if (completedPairs.has(pair)) continue;
        completedPairs.add(pair);
        const subject = materialById.get(row.material_id)?.subject?.trim();
        const group = subject ? subjectGroups.get(subject) : undefined;
        if (group) group.completed += 1;
      }
      const subjects = Array.from(subjectGroups.entries())
        .map(([subject, group]) => ({
          subject,
          progress: approvedStudents.length && group.materialIds.size
            ? Math.round((group.completed / (approvedStudents.length * group.materialIds.size)) * 100)
            : 0,
        }))
        .sort((a, b) => a.subject.localeCompare(b.subject));

      const rankedStudents = [...approvedStudents].sort((a, b) => numeric(b.xp) - numeric(a.xp));
      const topStudents: TopStudent[] = rankedStudents.slice(0, 5).map((student) => {
        const aggregate = studentAttempts.get(studentNameKey(student.full_name));
        return {
          id: student.id,
          name: student.full_name ?? 'Nxënës',
          section: student.class ?? '—',
          points: numeric(student.xp),
          accuracy: aggregate?.count ? Math.round(aggregate.totalAccuracy / aggregate.count) : 0,
          quizzes: aggregate?.count ?? 0,
        };
      });
      const top = rankedStudents[0];

      setData({
        students: {
          total: approvedStudents.length,
          pending: pendingStudents.length,
          active_today: approvedStudents.filter((student) => dateKeyFromValue(student.last_active_date) === today).length,
        },
        quiz: {
          completions: attempts.length,
          today: attempts.filter((attempt) => attempt.created_at && dateKeyFromValue(attempt.created_at) === today).length,
          avg_accuracy: attempts.length ? Math.round(accuracyTotal / attempts.length) : 0,
        },
        top_student: top ? { full_name: top.full_name ?? 'Nxënës', class_name: top.class ?? '—', xp: numeric(top.xp) } : null,
        top_students: topStudents,
        weekly,
        subjects,
        distribution,
      });
      setError(null);
      hasLoaded.current = true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Nuk u ngarkuan të dhënat e analitikës.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const scheduleReload = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void load(), 500);
    };
    const channel = supabase
      .channel('admin-dashboard-analytics-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'students' }, scheduleReload)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'quiz_attempts' }, scheduleReload)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'materials' }, scheduleReload)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'student_material_progress' }, scheduleReload)
      .subscribe((status) => setRealtimeStatus(status));
    return () => {
      if (timer.current) clearTimeout(timer.current);
      void supabase.removeChannel(channel);
    };
  }, [load]);

  return { data, loading, error, realtimeStatus, reload: load };
}
