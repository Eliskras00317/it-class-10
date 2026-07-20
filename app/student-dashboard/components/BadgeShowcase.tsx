'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

interface Badge {
  id: string;
  name: string;
  desc: string;
  icon: string;
  earned: boolean;
}

interface Props {
  studentId: string;
}

export default function BadgeShowcase({ studentId }: Props) {
  const router = useRouter();
  const [badges, setBadges] = useState<Badge[] | null>(null);

  useEffect(() => {
    const load = async () => {
      const { data: defs } = await supabase
        .from('badge_definitions')
        .select('id, badge_key, name, description, icon')
        .eq('is_active', true)
        .order('created_at', { ascending: true });

      const { data: earned } = await supabase
        .from('student_badges')
        .select('badge_key')
        .eq('student_id', studentId);
      const earnedKeys = new Set((earned ?? []).map((b: any) => b.badge_key));

      const built: Badge[] = (defs ?? []).map((d: any) => ({
        id: d.id,
        name: d.name,
        desc: d.description,
        icon: d.icon,
        earned: earnedKeys.has(d.badge_key),
      }));

      setBadges(built);
    };

    load();
  }, [studentId]);

  if (!badges) {
    return (
      <div className="card-elevated p-5">
        <p className="text-sm text-muted-foreground">Duke ngarkuar badges...</p>
      </div>
    );
  }

  const earnedCount = badges.filter((b) => b.earned).length;
  const preview = badges.slice(0, 6);

  return (
    <div className="card-elevated p-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-base font-bold text-foreground">Badges</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {earnedCount}/{badges.length} të fituara
          </p>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {preview.map((badge) => (
          <div
            key={badge.id}
            onClick={() => router.push('/badges')}
            className={`flex flex-col items-center gap-1.5 p-2.5 rounded-xl text-center transition-all duration-150 ${
              badge.earned ? 'hover:scale-105 cursor-pointer' : 'opacity-35 grayscale cursor-pointer'
            }`}
            style={{ background: 'rgba(148,163,184,0.1)', border: '1px solid rgba(148,163,184,0.25)' }}
            title={badge.earned ? badge.desc : `Kyç — ${badge.desc}`}
          >
            <span className="text-2xl leading-none">{badge.icon}</span>
            <p className="text-xs font-semibold leading-tight text-foreground">{badge.name}</p>
          </div>
        ))}
        {preview.length === 0 && (
          <p className="text-xs text-muted-foreground col-span-3">Admin s'ka krijuar ende asnjë badge.</p>
        )}
      </div>
      <div className="mt-4 pt-3 border-t border-border">
        <button
          onClick={() => router.push('/badges')}
          className="w-full text-xs text-muted-foreground hover:text-foreground text-center transition-colors"
        >
          {badges.length - earnedCount > 0
            ? `${badges.length - earnedCount} badge ende pa fituar — shiko të gjitha →`
            : 'I ke fituar krejt badges — shiko koleksionin →'}
        </button>
      </div>
    </div>
  );
}