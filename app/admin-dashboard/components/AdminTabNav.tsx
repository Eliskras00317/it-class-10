import React from 'react';

type AdminTab = 'pending' | 'users' | 'quizzes' | 'announcements' | 'analytics';

interface Props {
  activeTab: AdminTab;
  onTabChange: (tab: AdminTab) => void;
}

const tabs: { id: AdminTab; label: string; badge?: number }[] = [
  { id: 'pending', label: 'Në Pritje', badge: 4 },
  { id: 'users', label: 'Nxënësit' },
  { id: 'quizzes', label: 'Quiz-et' },
  { id: 'announcements', label: 'Njoftime' },
  { id: 'analytics', label: 'Analitika' },
];

export default function AdminTabNav({ activeTab, onTabChange }: Props) {
  return (
    <div
      className="flex items-center gap-1 p-1 rounded-xl overflow-x-auto scrollbar-thin"
      style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
    >
      {tabs.map((tab) => (
        <button
          key={`admintab-${tab.id}`}
          onClick={() => onTabChange(tab.id)}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold whitespace-nowrap transition-all duration-200 flex-shrink-0 ${
            activeTab === tab.id
              ? 'bg-primary text-primary-foreground shadow-glow'
              : 'text-muted-foreground hover:text-foreground hover:bg-white/5'
          }`}
        >
          {tab.label}
          {tab.badge && tab.badge > 0 && (
            <span
              className="min-w-[18px] h-[18px] px-1 rounded-full text-xs font-bold flex items-center justify-center"
              style={{
                background: activeTab === tab.id ? 'rgba(255,255,255,0.25)' : 'var(--negative)',
                color: 'white',
              }}
            >
              {tab.badge}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}