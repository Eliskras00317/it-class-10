'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/lib/supabase';

interface Announcement {
  id: string;
  title: string;
  message: string;
  category: string;
  target_type: string;
  student_id: string | null;
  created_at: string;
}

const CATEGORY_STYLE: Record<string, { bg: string; border: string; text: string }> = {
  success: { bg: 'rgba(34,197,94,0.08)', border: 'rgba(34,197,94,0.2)', text: '#4ade80' },
  warning: { bg: 'rgba(234,179,8,0.08)', border: 'rgba(234,179,8,0.2)', text: '#facc15' },
  fixed: { bg: 'rgba(59,130,246,0.08)', border: 'rgba(59,130,246,0.2)', text: 'var(--accent)' },
  info: { bg: 'rgba(59,130,246,0.08)', border: 'rgba(59,130,246,0.2)', text: 'var(--accent)' },
};

function getStyle(cat: string) {
  return CATEGORY_STYLE[cat] ?? CATEGORY_STYLE.info;
}

const DISMISSED_KEY = 'dismissed-announcements';

function getDismissedIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(DISMISSED_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function addDismissedId(id: string) {
  const current = getDismissedIds();
  if (!current.includes(id)) {
    window.localStorage.setItem(DISMISSED_KEY, JSON.stringify([...current, id]));
  }
}

interface AnnouncementBannerProps {
  // ID e studentit të loguar — përdoret për të përfshirë edhe njoftimet individuale të tij.
  // Nëse s'jepet, shfaqen vetëm njoftimet "për të gjithë".
  studentId?: string | null;
}

export default function AnnouncementBanner({ studentId }: AnnouncementBannerProps) {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [current, setCurrent] = useState(0);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setDismissedIds(getDismissedIds());

    const fetchAnnouncements = async () => {
      let query = supabase
        .from('announcements')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(10);

      if (studentId) {
        query = query.or(`target_type.eq.all,and(target_type.eq.individual,student_id.eq.${studentId})`);
      } else {
        query = query.eq('target_type', 'all');
      }

      const { data, error } = await query;
      if (!error && data) {
        setAnnouncements(data);
      }
      setLoaded(true);
    };

    fetchAnnouncements();

    const channel = supabase
      .channel('student-announcement-banner')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'announcements' }, () => {
        fetchAnnouncements();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [studentId]);

  const visible = useMemo(
    () => announcements.filter((a) => !dismissedIds.includes(a.id)),
    [announcements, dismissedIds]
  );

  if (!loaded || visible.length === 0) return null;

  const index = current % visible.length;
  const ann = visible[index];
  const style = getStyle(ann.category);

  const handleDismiss = () => {
    addDismissedId(ann.id);
    setDismissedIds((prev) => [...prev, ann.id]);
    setCurrent(0);
  };

  return (
    <div
      className="flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium"
      style={{
        background: style.bg,
        border: `1px solid ${style.border}`,
        color: style.text,
      }}
    >
      <span className="flex-1 min-w-0 truncate">
        <span className="font-semibold">{ann.title}</span>
        {ann.message ? <span className="opacity-90"> — {ann.message}</span> : null}
      </span>
      <div className="flex items-center gap-2 flex-shrink-0">
        {visible.length > 1 && (
          <button
            onClick={() => setCurrent((c) => (c + 1) % visible.length)}
            className="opacity-60 hover:opacity-100 transition-opacity"
            aria-label="Njoftimi tjetër"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M9 18l6-6-6-6" />
            </svg>
          </button>
        )}
        <button
          onClick={handleDismiss}
          className="opacity-60 hover:opacity-100 transition-opacity"
          aria-label="Mbyll njoftimin"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </div>
    </div>
  );
}