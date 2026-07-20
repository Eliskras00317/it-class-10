'use client';

import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabase';

interface PendingUser {
  id: string;
  fullName: string;
  email: string;
  classSection: string;
  registeredAt: string;
}

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString('sq-AL', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

export default function PendingApprovals() {
  const [users, setUsers] = useState<PendingUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [processing, setProcessing] = useState<string | null>(null);

  const fetchPending = async () => {
    setIsLoading(true);
    const { data, error } = await supabase
      .from('students')
      .select('id, full_name, email, class, created_at')
      .eq('status', 'pending')
      .order('created_at', { ascending: false });

    if (error) {
      toast.error('Nuk u ngarkuan kërkesat për regjistrim.');
      setIsLoading(false);
      return;
    }

    setUsers(
      (data ?? []).map((row) => ({
        id: row.id,
        fullName: row.full_name,
        email: row.email,
        classSection: row.class,
        registeredAt: formatDate(row.created_at),
      }))
    );
    setIsLoading(false);
  };

  useEffect(() => {
    fetchPending();
  }, []);

  const handleApprove = async (id: string, name: string) => {
    setProcessing(id);
    const { error } = await supabase
      .from('students')
      .update({ status: 'approved', approved_at: new Date().toISOString() })
      .eq('id', id);

    setProcessing(null);

    if (error) {
      toast.error(`Nuk u aprovua ${name}. Provo përsëri.`);
      return;
    }

    setUsers((prev) => prev.filter((u) => u.id !== id));
    toast.success(`✓ ${name} u aprovua me sukses`);
  };

  const handleReject = async (id: string, name: string) => {
    setProcessing(id);
    const { error } = await supabase.from('students').update({ status: 'rejected' }).eq('id', id);

    setProcessing(null);

    if (error) {
      toast.error(`Nuk u refuzua ${name}. Provo përsëri.`);
      return;
    }

    setUsers((prev) => prev.filter((u) => u.id !== id));
    toast.error(`✗ ${name} u refuzua`);
  };

  if (isLoading) {
    return (
      <div className="card-elevated p-12 text-center">
        <svg
          className="animate-spin mx-auto mb-3"
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          style={{ color: 'var(--accent)' }}
        >
          <path d="M21 12a9 9 0 1 1-6.219-8.56" />
        </svg>
        <p className="text-sm text-muted-foreground">Duke ngarkuar kërkesat...</p>
      </div>
    );
  }

  if (users.length === 0) {
    return (
      <div className="card-elevated p-12 text-center">
        <div
          className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4"
          style={{ background: 'rgba(34,197,94,0.1)', border: '2px solid rgba(34,197,94,0.25)' }}
        >
          <svg
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#4ade80"
            strokeWidth="2"
          >
            <polyline points="20 6 9 17 4 12" />
          </svg>
        </div>
        <h3 className="text-lg font-bold text-foreground mb-2">Asnjë kërkesë në pritje</h3>
        <p className="text-sm text-muted-foreground">
          Të gjithë nxënësit janë shqyrtuar. Kthehu më vonë për kërkesa të reja.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-foreground">Kërkesat për Regjistrim</h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            {users.length} nxënës presin miratimin tënd
          </p>
        </div>
        <div
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold"
          style={{
            background: 'rgba(245,158,11,0.1)',
            color: '#fbbf24',
            border: '1px solid rgba(245,158,11,0.2)',
          }}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-warning animate-pulse" />
          {users.length} në pritje
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-2 2xl:grid-cols-3 gap-4">
        {users.map((user) => (
          <div key={user.id} className="card-elevated p-5 slide-up">
            <div className="flex items-start gap-4 mb-4">
              <div
                className="w-11 h-11 rounded-full flex items-center justify-center text-base font-bold flex-shrink-0"
                style={{ background: 'var(--secondary)', color: 'var(--accent)' }}
              >
                {user.fullName.charAt(0)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-foreground">{user.fullName}</p>
                <p className="text-xs text-muted-foreground truncate">{user.email}</p>
                <div className="flex items-center gap-2 mt-1.5">
                  <span
                    className="text-xs font-semibold px-2 py-0.5 rounded-md"
                    style={{ background: 'rgba(59,130,246,0.12)', color: 'var(--accent)' }}
                  >
                    {user.classSection}
                  </span>
                  <span className="text-xs status-pending px-2 py-0.5 rounded-md font-medium">
                    Në pritje
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 mb-4 text-xs text-muted-foreground">
              <svg
                width="12"
                height="12"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
              <span>Regjistruar: {user.registeredAt}</span>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => handleApprove(user.id, user.fullName)}
                disabled={processing === user.id}
                className="flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-semibold transition-all duration-150 disabled:opacity-60 disabled:cursor-not-allowed"
                style={{
                  background: 'rgba(34,197,94,0.12)',
                  color: '#4ade80',
                  border: '1px solid rgba(34,197,94,0.25)',
                }}
              >
                {processing === user.id ? (
                  <svg
                    className="animate-spin"
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                  >
                    <path d="M21 12a9 9 0 1 1-6.219-8.56" />
                  </svg>
                ) : (
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                  >
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                )}
                Aprovo
              </button>
              <button
                onClick={() => handleReject(user.id, user.fullName)}
                disabled={processing === user.id}
                className="flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-semibold transition-all duration-150 disabled:opacity-60 disabled:cursor-not-allowed"
                style={{
                  background: 'rgba(239,68,68,0.1)',
                  color: '#f87171',
                  border: '1px solid rgba(239,68,68,0.2)',
                }}
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                >
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
                Refuzo
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}