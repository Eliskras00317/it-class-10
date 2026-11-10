'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { supabase } from '@/lib/supabase';

interface NavItem {
  id: string;
  label: string;
  href: string;
  icon: React.ReactNode;
}

interface SidebarProps {
  role: 'student' | 'admin';
  userName: string;
  userLevel: string;
  userPoints: number;
}

const studentNav: NavItem[] = [
  {
    id: 'nav-dashboard',
    label: 'Dashboard',
    href: '/student-dashboard',
    icon: (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
      </svg>
    ),
  },
  {
    id: 'nav-subjects',
    label: 'Lëndët',
    href: '/subjects',
    icon: (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
      </svg>
    ),
  },
  {
    id: 'nav-quizzes',
    label: 'Quiz-et',
    href: '/quizzes',
    icon: (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <circle cx="12" cy="12" r="10" />
        <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
        <line x1="12" y1="17" x2="12.01" y2="17" strokeWidth="3" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'nav-labs',
    label: 'Laboratorë',
    href: '/labs',
    icon: (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path d="M9 2v6.5L4.5 17a2 2 0 0 0 1.8 3h11.4a2 2 0 0 0 1.8-3L15 8.5V2" />
        <line x1="9" y1="2" x2="15" y2="2" />
        <line x1="7" y1="14" x2="17" y2="14" />
      </svg>
    ),
  },
  {
    id: 'nav-leaderboard',
    label: 'Leaderboard',
    href: '/leaderboard',
    icon: (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
      </svg>
    ),
  },
  {
    id: 'nav-progress',
    label: 'Progresi im',
    href: '/progress',
    icon: (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <line x1="18" y1="20" x2="18" y2="10" />
        <line x1="12" y1="20" x2="12" y2="4" />
        <line x1="6" y1="20" x2="6" y2="14" />
      </svg>
    ),
  },
  {
    id: 'nav-badges',
    label: 'Badges',
    href: '/badges',
    icon: (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <circle cx="12" cy="8" r="6" />
        <path d="M15.477 12.89L17 22l-5-3-5 3 1.523-9.11" />
      </svg>
    ),
  },
];

const adminNav: NavItem[] = [
  {
    id: 'nav-admin-dashboard',
    label: 'Dashboard',
    href: '/admin-dashboard',
    icon: (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
      </svg>
    ),
  },
  {
    id: 'nav-admin-users',
    label: 'Nxënësit',
    href: '/admin-users',
    icon: (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    ),
  },
  {
    id: 'nav-admin-quizzes',
    label: 'Quiz-et',
    href: '/admin-quizzes',
    icon: (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <circle cx="12" cy="12" r="10" />
        <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
        <line x1="12" y1="17" x2="12.01" y2="17" strokeWidth="3" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'nav-admin-content',
    label: 'Materiale',
    href: '/admin-content',
    icon: (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
      </svg>
    ),
  },
  {
    id: 'nav-admin-labs',
    label: 'Laboratorë',
    href: '/admin-labs',
    icon: (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path d="M9 2v6.5L4.5 17a2 2 0 0 0 1.8 3h11.4a2 2 0 0 0 1.8-3L15 8.5V2" />
        <line x1="9" y1="2" x2="15" y2="2" />
        <line x1="7" y1="14" x2="17" y2="14" />
      </svg>
    ),
  },
  {
    id: 'nav-admin-badges',
    label: 'Badges',
    href: '/admin-badges',
    icon: (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <circle cx="12" cy="8" r="6" />
        <path d="M15.477 12.89L17 22l-5-3-5 3 1.523-9.11" />
      </svg>
    ),
  },
  {
    id: 'nav-admin-announce',
    label: 'Njoftime',
    href: '/admin-announcements',
    icon: (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path d="M22 17H2a3 3 0 0 0 3-3V9a7 7 0 0 1 14 0v5a3 3 0 0 0 3 3zm-8.27 4a2 2 0 0 1-3.46 0" />
      </svg>
    ),
  },
  {
    id: 'nav-admin-analytics',
    label: 'Analitika',
    href: '/admin-analytics',
    icon: (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
      </svg>
    ),
  },
];

export default function Sidebar({ role, userName, userLevel, userPoints }: SidebarProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();

  // Badge live për admin: nxënës në pritje të aprovimit
  const [pendingCount, setPendingCount] = useState(0);
  // Badge live për student: quiz-e disponueshme (ende të pakryera)
  const [availableQuizCount, setAvailableQuizCount] = useState(0);

  const navItems = role === 'admin' ? adminNav : studentNav;

  // ── Admin: numëro nxënësit "pending" ────────────────────────────────────────
  useEffect(() => {
    if (role !== 'admin') return;

    const fetchPending = async () => {
      const { count } = await supabase
        .from('students')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'pending');
      setPendingCount(count ?? 0);
    };

    fetchPending();

    const channel = supabase
      .channel('sidebar-pending-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'students' }, () => {
        fetchPending();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [role]);

  // ── Student: numëro quiz-et e publikuara që ende s'i ka kryer ──────────────
  useEffect(() => {
    if (role !== 'student') return;

    const fetchAvailable = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data: student } = await supabase
        .from('students')
        .select('full_name')
        .eq('auth_id', user.id)
        .single();
      if (!student) return;

      const { data: quizzes } = await supabase
        .from('quizzes')
        .select('id')
        .eq('status', 'published');

      const { data: attempts } = await supabase
        .from('quiz_attempts')
        .select('quiz_id')
        .eq('student_name', student.full_name);

      const completedIds = new Set((attempts ?? []).map((a) => a.quiz_id));
      const remaining = (quizzes ?? []).filter((q) => !completedIds.has(q.id)).length;
      setAvailableQuizCount(remaining);
    };

    fetchAvailable();

    const channel = supabase
      .channel('sidebar-quizzes-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'quizzes' }, () => {
        fetchAvailable();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'quiz_attempts' }, () => {
        fetchAvailable();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [role]);

  const getBadge = (itemId: string): number | undefined => {
    if (itemId === 'nav-admin-users') return pendingCount > 0 ? pendingCount : undefined;
    if (itemId === 'nav-quizzes') return availableQuizCount > 0 ? availableQuizCount : undefined;
    return undefined;
  };

  const levelColors: Record<string, string> = {
    Beginner: 'badge-beginner',
    Intermediate: 'badge-intermediate',
    Advanced: 'badge-advanced',
    Pro: 'badge-pro',
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div
        className={`flex items-center gap-3 px-4 py-5 border-b border-border ${collapsed ? 'justify-center' : ''}`}
      >
        <div
          className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 gradient-blue"
          aria-label="IT Class 10 logo"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
            <polygon
              points="12,2 21,7 21,17 12,22 3,17 3,7"
              stroke="white"
              strokeWidth="1.5"
              fill="none"
            />
            <circle cx="12" cy="12" r="1.8" fill="white" />
            <line x1="12" y1="10.2" x2="12" y2="5" stroke="white" strokeWidth="1.5" />
            <line x1="13.5" y1="13.2" x2="17.2" y2="15.5" stroke="white" strokeWidth="1.5" />
            <line x1="10.5" y1="13.2" x2="6.8" y2="15.5" stroke="white" strokeWidth="1.5" />
          </svg>
        </div>
        {!collapsed && (
          <div className="overflow-hidden">
            <p className="text-sm font-bold text-foreground leading-tight">IT Class 10</p>
            <p className="text-xs text-muted-foreground leading-tight">
              {role === 'admin' ? 'Paneli i Mësuesit' : 'Learning Platform'}
            </p>
          </div>
        )}
        {!collapsed && (
          <button
            onClick={() => setCollapsed(true)}
            className="ml-auto text-muted-foreground hover:text-foreground transition-colors flex-shrink-0"
            aria-label="Mbyll sidebar"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </button>
        )}
        {collapsed && (
          <button
            onClick={() => setCollapsed(false)}
            className="text-muted-foreground hover:text-foreground transition-colors"
            aria-label="Hap sidebar"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M9 18l6-6-6-6" />
            </svg>
          </button>
        )}
      </div>

      {/* Role badge */}
      {!collapsed && (
        <div className="px-4 py-3">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold tracking-wide uppercase ${
              role === 'admin' ? 'badge-pro' : 'badge-intermediate'
            }`}
          >
            {role === 'admin' ? '⚙ Admin' : '🎓 Student'}
          </span>
        </div>
      )}

      {/* Nav */}
      <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto scrollbar-thin">
        {navItems.map((item) => {
          const isActive = pathname === item.href;
          const badge = getBadge(item.id);
          return (
            <Link
              key={item.id}
              href={item.href}
              className={`relative flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 group ${
                isActive
                  ? 'bg-primary/10 text-primary'
                  : 'text-muted-foreground hover:text-foreground hover:bg-white/5'
              }`}
              title={collapsed ? item.label : undefined}
            >
              <span className="flex-shrink-0">{item.icon}</span>
              {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
              {!collapsed && badge !== undefined && (
                <span
                  className="flex-shrink-0 min-w-[20px] h-5 px-1.5 rounded-full text-xs font-bold flex items-center justify-center"
                  style={{ background: 'var(--negative)', color: 'white' }}
                >
                  {badge}
                </span>
              )}
              {collapsed && badge !== undefined && (
                <span
                  className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full text-xs font-bold flex items-center justify-center"
                  style={{ background: 'var(--negative)', color: 'white', fontSize: '10px' }}
                >
                  {badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* User Profile */}
      <div className={`border-t border-border p-3 ${collapsed ? 'flex justify-center' : ''}`}>
        {collapsed ? (
          <div
            className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0"
            style={{ background: 'var(--primary)', color: 'white' }}
            title={userName}
          >
            {userName.charAt(0)}
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0"
              style={{ background: 'var(--primary)', color: 'white' }}
            >
              {userName.charAt(0)}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-foreground truncate">{userName}</p>
              <div className="flex items-center gap-2 mt-0.5">
                <span
                  className={`text-xs px-1.5 py-0.5 rounded font-medium ${levelColors[userLevel] || 'badge-beginner'}`}
                >
                  {userLevel}
                </span>
                <span className="text-xs text-muted-foreground font-tabular">
                  {userPoints.toLocaleString()} pts
                </span>
              </div>
            </div>
            <Link
              href="/"
              className="text-muted-foreground hover:text-negative transition-colors flex-shrink-0"
              title="Dil"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
            </Link>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col flex-shrink-0 sidebar-transition overflow-hidden`}
        style={{
          width: collapsed ? '64px' : '240px',
          background: 'var(--card)',
          borderRight: '1px solid var(--border)',
          minHeight: '100vh',
        }}
      >
        <SidebarContent />
      </aside>

      {/* Mobile: Topbar trigger */}
      <div
        className="lg:hidden fixed top-0 left-0 right-0 z-40 flex items-center justify-between px-4 py-3"
        style={{ background: 'var(--card)', borderBottom: '1px solid var(--border)' }}
      >
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center gradient-blue">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <polygon
                points="12,2 21,7 21,17 12,22 3,17 3,7"
                stroke="white"
                strokeWidth="1.5"
                fill="none"
              />
              <circle cx="12" cy="12" r="2" fill="white" />
            </svg>
          </div>
          <span className="text-sm font-bold text-foreground">IT Class 10</span>
        </div>
        <button
          onClick={() => setMobileOpen(true)}
          className="text-muted-foreground hover:text-foreground transition-colors"
          aria-label="Hap menunë"
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <line x1="3" y1="6" x2="21" y2="6" />
            <line x1="3" y1="12" x2="21" y2="12" />
            <line x1="3" y1="18" x2="21" y2="18" />
          </svg>
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="absolute inset-0 bg-black/60" onClick={() => setMobileOpen(false)} />
          <aside
            className="relative w-64 flex flex-col slide-up"
            style={{ background: 'var(--card)', borderRight: '1px solid var(--border)' }}
          >
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute top-4 right-4 text-muted-foreground hover:text-foreground"
              aria-label="Mbyll"
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
            <SidebarContent />
          </aside>
        </div>
      )}
    </>
  );
}