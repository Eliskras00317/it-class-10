import AppLayout from '@/components/ui/AppLayout';
import AdminDashboard from './components/AdminDashboard';

export default function AdminDashboardPage() {
  return (
    <AppLayout
      role="admin"
      userName="Msc. Erion Hoxha"
      userLevel="Pro"
      userPoints={0}
    >
      <AdminDashboard />
    </AppLayout>
  );
}