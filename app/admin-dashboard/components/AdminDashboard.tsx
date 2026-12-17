'use client';

import React, { useState } from 'react';
import AdminKPIGrid from './AdminKPIGrid';
import AdminTabNav from './AdminTabNav';
import PendingApprovals from './PendingApprovals';
import UserManagementTable from './UserManagementTable';
import QuizBuilderLayout from '@/admin-quizzes/components/QuizBuilderLayout';
import AnnouncementsManager from './AnnouncementsManager';
import AdminAnalytics from './AdminAnalytics';
import { useAdminAnalytics } from '../hooks/useAdminAnalytics';

export type AdminTab = 'pending' | 'users' | 'quizzes' | 'announcements' | 'analytics';

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState<AdminTab>('pending');
  const { data, loading, error, realtimeStatus } = useAdminAnalytics();

  return (
    <div className="lg:pt-0 pt-14 min-h-screen">
      <div className="max-w-screen-2xl mx-auto px-4 lg:px-6 xl:px-8 2xl:px-10 py-6 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Paneli i Administratorit</h1>
            <p className="text-sm text-muted-foreground mt-1">IT Class 10 — Menaxhim i plotë i platformës</p>
          </div>
          <div className="hidden sm:flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold" style={{ background: 'rgba(245,158,11,0.1)', color: '#fbbf24', border: '1px solid rgba(245,158,11,0.2)' }}>
              ⚙ Admin Mode
            </span>
          </div>
        </div>
        <AdminKPIGrid data={data} loading={loading} />
        <AdminTabNav activeTab={activeTab} onTabChange={setActiveTab} />
        <div className="fade-in">
          {activeTab === 'pending' && <PendingApprovals />}
          {activeTab === 'users' && <UserManagementTable />}
          {activeTab === 'quizzes' && <QuizBuilderLayout />}
          {activeTab === 'announcements' && <AnnouncementsManager />}
          {activeTab === 'analytics' && <AdminAnalytics data={data} loading={loading} error={error} realtimeStatus={realtimeStatus} />}
        </div>
      </div>
    </div>
  );
}
