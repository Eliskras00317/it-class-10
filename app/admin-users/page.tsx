import React from 'react';
import AppLayout from '@/components/ui/AppLayout';
import UserManagementTable from '../admin-dashboard/components/UserManagementTable';
import PendingApprovals from '../admin-dashboard/components/PendingApprovals';

export default function AdminUsersPage() {
  return (
    <AppLayout role="admin" userName="Msc. elis krasniqi" userLevel="Pro" userPoints={0}>
      <div className="p-6 max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-foreground">Menaxhimi i Nxënësve</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Shiko, aprovo dhe menaxho llogaritë e nxënësve
          </p>
        </div>

        <div className="card-elevated p-5 mb-6">
          <PendingApprovals />
        </div>

        <div className="card-elevated p-5">
          <div className="mb-5">
            <h2 className="text-base font-bold text-foreground">Të gjithë Nxënësit</h2>
            <p className="text-sm text-muted-foreground mt-0.5">Lista e plotë e nxënësve të regjistruar</p>
          </div>
          <UserManagementTable />
        </div>
      </div>
    </AppLayout>
  );
}