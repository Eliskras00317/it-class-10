'use client';

import React from 'react';
import AppLayout from '@/components/ui/AppLayout';
import AdminAnalytics from '../admin-dashboard/components/AdminAnalytics';
import AdminKPIGrid from '../admin-dashboard/components/AdminKPIGrid';
import { useAdminAnalytics } from '../admin-dashboard/hooks/useAdminAnalytics';

export default function AdminAnalyticsPage() {
  const { data, loading, error, realtimeStatus } = useAdminAnalytics();
  return (
    <AppLayout role="admin" userName="Msc. Erion Hoxha" userLevel="Pro" userPoints={0}>
      <div className="p-6 max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-foreground">Analitika</h1>
          <p className="text-sm text-muted-foreground mt-1">Statistikat e platformës dhe performanca e nxënësve</p>
        </div>
        <div className="mb-6"><AdminKPIGrid data={data} loading={loading} /></div>
        <AdminAnalytics data={data} loading={loading} error={error} realtimeStatus={realtimeStatus} />
      </div>
    </AppLayout>
  );
}
