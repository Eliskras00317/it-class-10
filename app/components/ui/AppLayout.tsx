import React from 'react';
import Sidebar from './Sidebar';

interface AppLayoutProps {
  children: React.ReactNode;
  role?: 'student' | 'admin';
  userName?: string;
  userLevel?: string;
  userPoints?: number;
}

export default function AppLayout({
  children,
  role = 'student',
  userName,
  userLevel = 'Beginner',
  userPoints = 0,
}: AppLayoutProps) {
  // Nëse faqja nuk e ka kaluar userName-in real (p.sh. e ka marrë vetë nga
  // Supabase auth), shfaq një placeholder neutral sipas rolit — jo emër
  // fiktiv specifik si më parë.
  const displayName = userName ?? (role === 'admin' ? 'Admin' : 'Nxënës');

  return (
    <div className="flex min-h-screen" style={{ background: 'var(--background)' }}>
      <Sidebar role={role} userName={displayName} userLevel={userLevel} userPoints={userPoints} />
      <main className="flex-1 min-w-0 overflow-x-hidden">{children}</main>
    </div>
  );
}