'use client';

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import AnnouncementBanner from './AnnouncementBanner';
import StudentKPIGrid from './StudentKPIGrid';
import SubjectProgressGrid from './SubjectProgressGrid';
import RecentQuizActivity from './RecentQuizActivity';
import LeaderboardPreview from './LeaderboardPreview';
import BadgeShowcase from './BadgeShowcase';

type StudentIdProps = { studentId: string };
const StudentKPIGridWithStudentId = StudentKPIGrid as React.ComponentType<StudentIdProps>;
const SubjectProgressGridWithStudentId = SubjectProgressGrid as React.ComponentType<StudentIdProps>;
const RecentQuizActivityWithStudentId = RecentQuizActivity as React.ComponentType<StudentIdProps>;
const LeaderboardPreviewWithStudentId = LeaderboardPreview as React.ComponentType<StudentIdProps>;
const BadgeShowcaseWithStudentId = BadgeShowcase as React.ComponentType<StudentIdProps>;

const DAYS_SQ = ['E Diel', 'E Hënë', 'E Martë', 'E Mërkurë', 'E Enjte', 'E Premte', 'E Shtunë'];
const MONTHS_SQ = [
  'Janar', 'Shkurt', 'Mars', 'Prill', 'Maj', 'Qershor',
  'Korrik', 'Gusht', 'Shtator', 'Tetor', 'Nëntor', 'Dhjetor',
];

function formatTodaySq(): string {
  const d = new Date();
  return `${DAYS_SQ[d.getDay()]}, ${d.getDate()} ${MONTHS_SQ[d.getMonth()]} ${d.getFullYear()}`;
}

export default function StudentDashboardContent() {
  const [studentId, setStudentId] = useState<string | null>(null);
  const [studentName, setStudentName] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setErrorMsg('Nuk je i loguar — kyçu për të parë dashboard-in tënd.');
        setLoading(false);
        return;
      }

      const { data: student, error } = await supabase
        .from('students')
        .select('id, full_name')
        .eq('auth_id', user.id)
        .single();

      if (error || !student) {
        setErrorMsg('Nuk u gjet llogaria jote te tabela students.');
        setLoading(false);
        return;
      }

      setStudentId(student.id);
      setStudentName(student.full_name);
      setLoading(false);
    };

    load();
  }, []);

  if (loading) {
    return (
      <div className="lg:pt-0 pt-14 min-h-screen flex items-center justify-center">
        <p className="text-sm text-muted-foreground">Duke ngarkuar dashboard-in...</p>
      </div>
    );
  }

  if (errorMsg || !studentId) {
    return (
      <div className="lg:pt-0 pt-14 min-h-screen flex items-center justify-center">
        <p className="text-sm text-muted-foreground">{errorMsg}</p>
      </div>
    );
  }

  const firstName = studentName.split(' ')[0] || studentName;

  return (
    <div className="lg:pt-0 pt-14 min-h-screen">
      <div className="max-w-screen-2xl mx-auto px-4 lg:px-6 xl:px-8 2xl:px-10 py-6 space-y-6">
        {/* Announcement Banner */}
        <AnnouncementBanner studentId={studentId} />

        {/* Page Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Mirë se erdhe, {firstName}! 👋</h1>
            <p className="text-sm text-muted-foreground mt-1">
              {formatTodaySq()} · Vazhdo të studiosh dhe ngjitu në leaderboard
            </p>
          </div>
          <div className="hidden sm:flex items-center gap-2">
            <span
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold"
              style={{ background: 'rgba(34,197,94,0.1)', color: '#4ade80', border: '1px solid rgba(34,197,94,0.2)' }}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-positive animate-pulse" />
              Live
            </span>
          </div>
        </div>

        {/* KPI Cards */}
        <StudentKPIGridWithStudentId studentId={studentId} />

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 xl:grid-cols-3 2xl:grid-cols-3 gap-6">
          {/* Left: Subjects + Activity */}
          <div className="xl:col-span-2 space-y-6">
            <SubjectProgressGridWithStudentId studentId={studentId} />
            <RecentQuizActivityWithStudentId studentId={studentId} />
          </div>

          {/* Right: Leaderboard + Badges */}
          <div className="space-y-6">
            <LeaderboardPreviewWithStudentId studentId={studentId} />
            <BadgeShowcaseWithStudentId studentId={studentId} />
          </div>
        </div>
      </div>
    </div>
  );
}