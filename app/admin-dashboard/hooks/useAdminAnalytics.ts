'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase'; // ndryshoje nëse rruga është tjetër

const DAYS = ['E Die', 'E Hën', 'E Mar', 'E Mër', 'E Enj', 'E Pre', 'E Sht'];
const TABLES = [
  'quiz_attempts',
  'students',
  'xp_log',
  'student_material_progress',
  'student_lab_progress',
];

export interface AdminAnalytics {
  students: { total: number; pending: number; active_today: number };
  quiz: { completions: number; today: number; avg_accuracy: number };
  top_student: { full_name: string; xp: number } | null;
  weekly: { day: string; attempts: number; active: number }[];
  subjects: { subject: string; progress: number }[];
  distribution: { excellent: number; good: number; ok: number; low: number };
}

export function useAdminAnalytics() {
  const [data, setData] = useState<AdminAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const load = useCallback(async () => {
    const { data: raw, error } = await supabase.rpc('get_admin_analytics');

    if (error || !raw) {
      setError(error?.message ?? 'Nuk u morën të dhënat');
    } else {
      setError(null);
      setData({
        ...raw,
        weekly: (raw.weekly ?? []).map(
          (w: { day: string; attempts: number; active: number }) => ({
            day: DAYS[new Date(w.day + 'T00:00:00').getDay()],
            attempts: w.attempts,
            active: w.active,
          })
        ),
      });
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();

    // debounce: shumë ndryshime njëkohësisht → vetëm një query
    const refetch = () => {
      clearTimeout(timer.current);
      timer.current = setTimeout(load, 500);
    };

    const channel = supabase.channel('admin-analytics');
    TABLES.forEach((table) =>
      channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table },
        refetch
      )
    );
    channel.subscribe();

    return () => {
      clearTimeout(timer.current);
      supabase.removeChannel(channel);
    };
  }, [load]);

  return { data, loading, error, reload: load };
}