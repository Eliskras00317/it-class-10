'use client';

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

interface SubjectRow {
  name: string;
  icon: string;
  color: string;
  progress: number;
  materialsCompleted: number;
  materialsTotal: number;
}

interface Props {
  studentId: string;
}

// E njëjta listë lëndësh si te faqja /subjects — mban qëndrueshmëri në krejt aplikacionin
const SUBJECTS = [
  { name: 'Kodimi dhe Kompresimi i të Dhënave', icon: '💾', color: 'var(--primary)' },
  { name: 'Pajisjet dhe Infrastruktura', icon: '🌐', color: '#a855f7' },
  { name: 'Programimi Procedural', icon: '⌨️', color: '#22c55e' },
  { name: 'Puna e Pavarur dhe Ekipore', icon: '👥', color: '#f59e0b' },
  { name: 'Databazat dhe Web Development', icon: '🗄️', color: '#ef4444' },
  { name: 'Sistemet Operative', icon: '🖥️', color: '#06b6d4' },
];

export default function SubjectProgressGrid({ studentId }: Props) {
  const [subjects, setSubjects] = useState<SubjectRow[] | null>(null);

  useEffect(() => {
    const load = async () => {
      // Materialet e publikuara (id + lënda)
      const { data: materials } = await supabase
        .from('materials')
        .select('id, subject')
        .eq('is_published', true);
      const materialRows = materials ?? [];

      // Materialet që studenti i ka përfunduar tashmë
      const { data: progress } = await supabase
        .from('student_material_progress')
        .select('material_id')
        .eq('student_id', studentId);
      const completedIds = new Set((progress ?? []).map((p: any) => p.material_id));

      const built: SubjectRow[] = SUBJECTS.map((subj) => {
        const materialsInSubject = materialRows.filter((m: any) => m.subject === subj.name);
        const total = materialsInSubject.length;
        const completed = materialsInSubject.filter((m: any) => completedIds.has(m.id)).length;

        return {
          name: subj.name,
          icon: subj.icon,
          color: subj.color,
          progress: total > 0 ? Math.round((completed / total) * 100) : 0,
          materialsCompleted: completed,
          materialsTotal: total,
        };
      });

      setSubjects(built);
    };

    load();

    const channel = supabase
      .channel('subject-progress-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'student_material_progress' }, () => {
        load();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'materials' }, () => {
        load();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [studentId]);

  if (!subjects) {
    return (
      <div className="card-elevated p-5">
        <p className="text-sm text-muted-foreground">Duke ngarkuar lëndët...</p>
      </div>
    );
  }

  return (
    <div className="card-elevated p-5">
      <div className="flex items-center justify-between mb-5">
        <div>
          <h2 className="text-base font-bold text-foreground">Lëndët</h2>
          <p className="text-xs text-muted-foreground mt-0.5">Progresi yt sipas materialeve</p>
        </div>
        <span className="text-xs text-muted-foreground">
          {subjects.filter((s) => s.progress === 100 && s.materialsTotal > 0).length}/{subjects.length} të plota
        </span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {subjects.map((subj) => (
          <div
            key={subj.name}
            className="rounded-xl p-4 transition-all duration-150"
            style={{ background: 'var(--secondary)', border: '1px solid var(--border)' }}
          >
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center gap-2.5">
                <span className="text-xl leading-none">{subj.icon}</span>
                <div>
                  <p className="text-sm font-semibold text-foreground leading-tight">{subj.name}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {subj.materialsCompleted}/{subj.materialsTotal} materiale
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">Progresi</span>
                <span className="font-medium font-tabular" style={{ color: subj.color }}>
                  {subj.progress}%
                </span>
              </div>
              <div className="progress-bar">
                <div
                  className="h-full rounded-full transition-all duration-700"
                  style={{ width: `${subj.progress}%`, background: subj.color }}
                />
              </div>
            </div>

            {subj.materialsTotal > 0 && subj.progress === 100 && (
              <div className="flex items-center gap-1.5 mt-2">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#4ade80" strokeWidth="2.5">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                <span className="text-xs font-medium" style={{ color: '#4ade80' }}>
                  E përfunduar
                </span>
              </div>
            )}
            {subj.materialsTotal === 0 && (
              <p className="text-xs text-muted-foreground mt-2">Ende s'ka materiale.</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}