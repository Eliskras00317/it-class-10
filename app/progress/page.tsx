'use client';

import React, { useEffect, useState } from 'react';
import AppLayout from '@/components/ui/AppLayout';
import dynamic from 'next/dynamic';
import { supabase } from '@/lib/supabase';

const SparklineChart = dynamic(() => import('../student-dashboard/components/SparklineChart'), { ssr: false });

const DAY_MS = 24 * 60 * 60 * 1000;
const DAY_LABELS_AL = ['Hën', 'Mar', 'Mër', 'Enj', 'Pre', 'Sht', 'Die'];

// E njëjta listë lëndësh si te /subjects dhe SubjectProgressGrid — qëndrueshmëri në krejt aplikacionin
const SUBJECTS = [
  { name: 'Kodimi dhe Kompresimi i të Dhënave', color: 'var(--primary)' },
  { name: 'Pajisjet dhe Infrastruktura', color: '#a855f7' },
  { name: 'Programimi Procedural', color: '#22c55e' },
  { name: 'Puna e Pavarur dhe Ekipore', color: '#f59e0b' },
  { name: 'Databazat dhe Web Development', color: '#ef4444' },
  { name: 'Sistemet Operative', color: '#06b6d4' },
];

const getLevel = (xp: number) => {
  if (xp >= 3000) return 'Advanced';
  if (xp >= 1500) return 'Intermediate';
  return 'Beginner';
};

interface SubjectProgressRow {
  name: string;
  color: string;
  progress: number;
  materialsCompleted: number;
  materialsTotal: number;
}

interface PageData {
  fullName: string;
  totalPoints: number;
  pointsTrend: number[];
  accuracy: number;
  accuracyTrend: number[];
  accuracyDelta: number;
  quizzesCompleted: number;
  quizzesAvailable: number;
  streak: number;
  level: string;
  nextLevel: string | null;
  levelFloor: number;
  levelCeiling: number | null;
  weeklyActivity: { day: string; quizzes: number }[];
  subjectProgress: SubjectProgressRow[];
}

export default function ProgressPage() {
  const [data, setData] = useState<PageData | null>(null);

  useEffect(() => {
    const load = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data: student } = await supabase
        .from('students')
        .select('id, full_name, xp, streak')
        .eq('auth_id', user.id)
        .single();
      if (!student) return;

      const totalPoints = student.xp ?? 0;
      const level = getLevel(totalPoints);
      const levelFloor = level === 'Advanced' ? 3000 : level === 'Intermediate' ? 1500 : 0;
      const levelCeiling = level === 'Beginner' ? 1500 : level === 'Intermediate' ? 3000 : null;
      const nextLevel = level === 'Beginner' ? 'Intermediate' : level === 'Intermediate' ? 'Advanced' : null;

      // Tentativat e quiz-eve të studentit
      const { data: attempts } = await supabase
        .from('quiz_attempts')
        .select('quiz_id, accuracy, created_at')
        .eq('student_name', student.full_name)
        .order('created_at', { ascending: true });
      const attemptRows = attempts ?? [];

      const accuracy =
        attemptRows.length > 0
          ? Math.round(attemptRows.reduce((s, a: any) => s + a.accuracy, 0) / attemptRows.length)
          : 0;

      const accuracyTrend = attemptRows.slice(-7).map((a: any) => a.accuracy);
      if (accuracyTrend.length === 0) accuracyTrend.push(0);

      const now = Date.now();
      const thisWeekAttempts = attemptRows.filter((a: any) => now - new Date(a.created_at).getTime() <= 7 * DAY_MS);
      const lastWeekAttempts = attemptRows.filter((a: any) => {
        const diff = now - new Date(a.created_at).getTime();
        return diff > 7 * DAY_MS && diff <= 14 * DAY_MS;
      });
      const avgOf = (rows: any[]) => (rows.length > 0 ? rows.reduce((s, a) => s + a.accuracy, 0) / rows.length : null);
      const thisWeekAvg = avgOf(thisWeekAttempts);
      const lastWeekAvg = avgOf(lastWeekAttempts);
      const accuracyDelta =
        thisWeekAvg !== null && lastWeekAvg !== null ? Math.round((thisWeekAvg - lastWeekAvg) * 10) / 10 : 0;

      // Quiz-et gjithsej të disponueshme
      const { count: quizzesAvailable } = await supabase
        .from('quizzes')
        .select('id', { count: 'exact', head: true });

      // Aktiviteti javor — numri i tentativave për secilën ditë të javës aktuale (Hën-Die)
      const today = new Date();
      const dayOfWeek = (today.getDay() + 6) % 7; // 0=Hën ... 6=Die
      const monday = new Date(today);
      monday.setHours(0, 0, 0, 0);
      monday.setDate(today.getDate() - dayOfWeek);

      const weeklyActivity = DAY_LABELS_AL.map((label, i) => {
        const dayStart = new Date(monday);
        dayStart.setDate(monday.getDate() + i);
        const dayEnd = new Date(dayStart);
        dayEnd.setDate(dayStart.getDate() + 1);
        const count = attemptRows.filter((a: any) => {
          const t = new Date(a.created_at).getTime();
          return t >= dayStart.getTime() && t < dayEnd.getTime();
        }).length;
        return { day: label, quizzes: count };
      });

      // Trendi i pikëve nga xp_log (7 ditët e fundit, kumulative)
      let pointsTrend: number[] = [totalPoints];
      try {
        const { data: xpLogRows } = await supabase
          .from('xp_log')
          .select('amount, created_at')
          .eq('student_id', student.id)
          .order('created_at', { ascending: true });

        if (xpLogRows && xpLogRows.length > 0) {
          const totalLogged = xpLogRows.reduce((s, r: any) => s + r.amount, 0);
          const baseline = totalPoints - totalLogged;
          const days: number[] = [];
          for (let i = 6; i >= 0; i--) {
            const dayEnd = now - i * DAY_MS;
            const cumulative =
              baseline +
              xpLogRows.filter((r: any) => new Date(r.created_at).getTime() <= dayEnd).reduce((s, r: any) => s + r.amount, 0);
            days.push(cumulative);
          }
          pointsTrend = days;
        }
      } catch {
        // xp_log mund të mos ekzistojë — mbetet vija e sheshtë
      }

      // Progresi sipas lëndës — bazuar te materialet e përfunduara (jo quiz-et)
      const { data: materials } = await supabase
        .from('materials')
        .select('id, subject')
        .eq('is_published', true);
      const materialRows = materials ?? [];

      const { data: matProgress } = await supabase
        .from('student_material_progress')
        .select('material_id')
        .eq('student_id', student.id);
      const completedMaterialIds = new Set((matProgress ?? []).map((p: any) => p.material_id));

      const subjectProgress: SubjectProgressRow[] = SUBJECTS.map((subj) => {
        const inSubject = materialRows.filter((m: any) => m.subject === subj.name);
        const total = inSubject.length;
        const completed = inSubject.filter((m: any) => completedMaterialIds.has(m.id)).length;
        return {
          name: subj.name,
          color: subj.color,
          progress: total > 0 ? Math.round((completed / total) * 100) : 0,
          materialsCompleted: completed,
          materialsTotal: total,
        };
      });

      setData({
        fullName: student.full_name,
        totalPoints,
        pointsTrend,
        accuracy,
        accuracyTrend,
        accuracyDelta,
        quizzesCompleted: attemptRows.length,
        quizzesAvailable: quizzesAvailable ?? 0,
        streak: student.streak ?? 0,
        level,
        nextLevel,
        levelFloor,
        levelCeiling,
        weeklyActivity,
        subjectProgress,
      });
    };

    load();

    const channel = supabase
      .channel('progress-page-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'quiz_attempts' }, () => load())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'xp_log' }, () => load())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'student_material_progress' }, () => load())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'students' }, () => load())
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  if (!data) {
    return (
      <AppLayout role="student">
        <div className="px-4 sm:px-6 py-6 max-w-5xl mx-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="card-elevated p-4 h-32 animate-pulse" style={{ background: 'var(--secondary)' }} />
            ))}
          </div>
        </div>
      </AppLayout>
    );
  }

  const levelProgressPct = data.levelCeiling
    ? Math.round(((data.totalPoints - data.levelFloor) / (data.levelCeiling - data.levelFloor)) * 100)
    : 100;
  const xpRemaining = data.levelCeiling ? Math.max(data.levelCeiling - data.totalPoints, 0) : 0;

  const overallProgress =
    data.subjectProgress.length > 0
      ? Math.round(data.subjectProgress.reduce((a, s) => a + s.progress, 0) / data.subjectProgress.length)
      : 0;

  const maxWeeklyCount = Math.max(...data.weeklyActivity.map((d) => d.quizzes), 1);

  return (
    <AppLayout role="student" userName={data.fullName} userLevel={data.level} userPoints={data.totalPoints}>
      <div className="px-4 sm:px-6 py-6 max-w-5xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-foreground">Progresi im</h1>
          <p className="text-sm text-muted-foreground mt-1">Statistikat e detajuara të performancës sate</p>
        </div>

        {/* KPI row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {[
            {
              label: 'Pikë Totale',
              value: data.totalPoints.toLocaleString(),
              trend: `${data.pointsTrend.length > 1 ? (data.pointsTrend[data.pointsTrend.length - 1] - data.pointsTrend[0] >= 0 ? '+' : '') + (data.pointsTrend[data.pointsTrend.length - 1] - data.pointsTrend[0]) : '+0'} këtë javë`,
              color: 'var(--primary)',
              chartData: data.pointsTrend,
            },
            {
              label: 'Saktësia',
              value: `${data.accuracy}%`,
              trend: `${data.accuracyDelta >= 0 ? '+' : ''}${data.accuracyDelta}% nga java kaluar`,
              color: '#22c55e',
              chartData: data.accuracyTrend,
            },
            {
              label: 'Quiz të Kryera',
              value: `${data.quizzesCompleted}/${data.quizzesAvailable}`,
              trend: `${Math.max(data.quizzesAvailable - data.quizzesCompleted, 0)} mbetur`,
              color: '#a855f7',
              chartData: data.weeklyActivity.map((d) => d.quizzes),
            },
            {
              label: 'Streak',
              value: `${data.streak} ditë`,
              trend: data.streak > 0 ? '🔥 Vazhdo!' : 'Fillo sot',
              color: '#f59e0b',
              chartData: new Array(7).fill(data.streak),
            },
          ].map((kpi) => (
            <div key={kpi.label} className="card-elevated p-4">
              <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-1">{kpi.label}</p>
              <p className="text-2xl font-bold font-tabular text-foreground mb-2">{kpi.value}</p>
              <div className="h-10">
                <SparklineChart data={kpi.chartData} color={kpi.color} />
              </div>
              <p className="text-xs text-muted-foreground mt-1" style={{ color: kpi.color }}>{kpi.trend}</p>
            </div>
          ))}
        </div>

        {/* Level progress */}
        <div className="card-elevated p-5 mb-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-foreground">Progresi drejt nivelit tjetër</h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                {data.nextLevel ? `${data.level} → ${data.nextLevel}` : 'Niveli maksimal i arritur'}
              </p>
            </div>
            <span
              className={`text-xs font-semibold px-2.5 py-1 rounded-md ${
                data.level === 'Advanced' ? 'badge-advanced' : data.level === 'Intermediate' ? 'badge-intermediate' : 'badge-beginner'
              }`}
            >
              {data.level}
            </span>
          </div>
          <div className="progress-bar h-3 mb-2">
            <div className="h-full rounded-full" style={{ width: `${levelProgressPct}%`, background: 'var(--primary)' }} />
          </div>
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>
              {data.totalPoints.toLocaleString()} {data.levelCeiling ? `/ ${data.levelCeiling.toLocaleString()} XP` : 'XP'}
            </span>
            <span>{data.nextLevel ? `${xpRemaining} XP mbetur` : 'Përgëzime!'}</span>
          </div>
        </div>

        {/* Weekly activity */}
        <div className="card-elevated p-4 sm:p-5 mb-6">
          <h2 className="text-sm font-bold text-foreground mb-4">Aktiviteti Javor</h2>
          <div className="overflow-x-auto scrollbar-thin -mx-1 px-1">
            <div className="grid grid-cols-7 gap-1.5 sm:gap-2 min-w-[420px] sm:min-w-0">
              {data.weeklyActivity.map((day) => (
                <div key={day.day} className="flex flex-col items-center gap-2">
                  <div
                    className="w-full rounded-lg flex items-end justify-center pb-2 pt-1 text-xs font-bold font-tabular"
                    style={{
                      height: `${40 + day.quizzes * (60 / maxWeeklyCount)}px`,
                      background: day.quizzes >= maxWeeklyCount && day.quizzes > 0 ? 'rgba(59,130,246,0.25)' : 'rgba(59,130,246,0.1)',
                      color: 'var(--accent)',
                      border: '1px solid rgba(59,130,246,0.2)',
                    }}
                  >
                    {day.quizzes}
                  </div>
                  <span className="text-xs text-muted-foreground text-center leading-tight" style={{ fontSize: '10px' }}>
                    {day.day}
                  </span>
                </div>
              ))}
            </div>
          </div>
          <p className="text-xs text-muted-foreground mt-3 text-center">Quiz tentativa sipas ditës</p>
        </div>

        {/* Subject breakdown */}
        <div className="card-elevated p-5">
          <h2 className="text-sm font-bold text-foreground mb-4">Progresi sipas Lëndës</h2>
          <div className="space-y-4">
            {data.subjectProgress.map((subj) => (
              <div key={subj.name}>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-sm text-foreground font-medium">{subj.name}</span>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-muted-foreground font-tabular">
                      {subj.materialsCompleted}/{subj.materialsTotal} materiale
                    </span>
                    <span className="text-sm font-bold font-tabular" style={{ color: subj.color }}>
                      {subj.progress}%
                    </span>
                  </div>
                </div>
                <div className="progress-bar h-2">
                  <div
                    className="h-full rounded-full transition-all duration-700"
                    style={{ width: `${subj.progress}%`, background: subj.color }}
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="mt-5 pt-4 border-t border-border flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Progresi i Përgjithshëm</span>
            <span className="text-lg font-bold font-tabular" style={{ color: 'var(--primary)' }}>{overallProgress}%</span>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}