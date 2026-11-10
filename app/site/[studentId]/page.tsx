'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';

export default function StudentSitePage() {
  const params = useParams();
  const studentId = params?.studentId as string;

  const [html, setHtml] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!studentId) return;

    const load = async () => {
      const { data } = await supabase
        .from('student_websites')
        .select('html_content')
        .eq('student_id', studentId)
        .maybeSingle();

      if (data) {
        setHtml(data.html_content);
      } else {
        setNotFound(true);
      }
    };

    load();

    // E rifreskon vetë nëse studenti e ribotoi ndërkohë që faqja është hapur
    const channel = supabase
      .channel(`student-site-${studentId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'student_websites', filter: `student_id=eq.${studentId}` },
        (payload: any) => {
          if (payload.new?.html_content) setHtml(payload.new.html_content);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [studentId]);

  if (notFound) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', fontFamily: 'sans-serif', background: '#0d0b1a', color: '#e0e0ff' }}>
        <p>Kjo webfaqe ende s&apos;është publikuar.</p>
      </div>
    );
  }

  if (!html) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', fontFamily: 'sans-serif', background: '#0d0b1a', color: '#e0e0ff' }}>
        <p>Duke ngarkuar...</p>
      </div>
    );
  }

  return (
    <iframe
      srcDoc={html}
      title="Student Website"
      style={{ width: '100vw', height: '100vh', border: 'none' }}
      sandbox="allow-scripts allow-modals"
    />
  );
}