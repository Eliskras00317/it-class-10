import React from 'react';

const features = [
  {
    id: 'feat-quizzes',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <circle cx="12" cy="12" r="10" />
        <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
        <line x1="12" y1="17" x2="12.01" y2="17" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    ),
    title: 'Quiz Interaktiv',
    desc: 'Pyetje të nivelit Easy, Medium dhe Hard me pikë bonus',
  },
  {
    id: 'feat-leaderboard',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M8 6L3 12l5 6" />
        <path d="M16 6l5 6-5 6" />
        <line x1="10" y1="12" x2="14" y2="12" />
      </svg>
    ),
    title: 'Leaderboard Live',
    desc: 'Krahaso veten me shokët e klasës në kohë reale',
  },
  {
    id: 'feat-subjects',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
      </svg>
    ),
    title: '6 Module IT',
    desc: 'Networking, Databases, OS, Programming dhe më shumë',
  },
  {
    id: 'feat-badges',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <circle cx="12" cy="8" r="6" />
        <path d="M15.477 12.89L17 22l-5-3-5 3 1.523-9.11" />
      </svg>
    ),
    title: 'Badges & Nivele',
    desc: 'Fito badge për arritjet tua — Quiz Master, Perfect Score',
  },
];

export default function AuthBrandPanel() {
  return (
    <div
      className="hidden lg:flex flex-col justify-between w-[480px] xl:w-[520px] 2xl:w-[560px] p-12 relative overflow-hidden"
      style={{ background: 'linear-gradient(160deg, #0d1526 0%, #0f1117 40%, #111827 100%)' }}
    >
      {/* Background decoration */}
      <div
        className="absolute top-0 left-0 w-96 h-96 rounded-full opacity-10 pointer-events-none"
        style={{
          background: 'radial-gradient(circle, #3b82f6 0%, transparent 70%)',
          transform: 'translate(-30%, -30%)',
        }}
      />
      <div
        className="absolute bottom-0 right-0 w-80 h-80 rounded-full opacity-8 pointer-events-none"
        style={{
          background: 'radial-gradient(circle, #1d4ed8 0%, transparent 70%)',
          transform: 'translate(30%, 30%)',
        }}
      />
      {/* Logo */}
      <div className="relative z-10">
        <div className="flex items-center gap-3 mb-12">
          <div
            className="w-12 h-12 rounded-xl flex items-center justify-center gradient-blue shadow-glow"
            aria-label="IT Class 10 logo"
          >
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
              <polygon points="12,2 21,7 21,17 12,22 3,17 3,7" stroke="white" strokeWidth="1.5" fill="none" />
              <circle cx="12" cy="12" r="2" fill="white" />
              <line x1="12" y1="10" x2="12" y2="5" stroke="white" strokeWidth="1.5" />
              <line x1="13.7" y1="13" x2="17.5" y2="15.5" stroke="white" strokeWidth="1.5" />
              <line x1="10.3" y1="13" x2="6.5" y2="15.5" stroke="white" strokeWidth="1.5" />
              <rect x="11" y="3.5" width="2" height="2" rx="0.5" fill="white" />
              <rect x="16.5" y="14.5" width="2" height="2" rx="0.5" fill="white" />
              <rect x="5.5" y="14.5" width="2" height="2" rx="0.5" fill="white" />
            </svg>
          </div>
          <div>
            <p className="text-lg font-bold text-foreground">IT Class 10</p>
            <p className="text-xs text-muted-foreground">Learning Platform</p>
          </div>
        </div>

        <h1 className="text-hero-xl font-bold text-foreground leading-tight mb-4">
          Mëso. Testo.
          <br />
          <span className="text-primary">Konkurro.</span>
        </h1>
        <p className="text-secondary-foreground text-base leading-relaxed">
          Platforma mësimore për nxënësit e klasës 10-të IT. Studjo materialet, bëj quiz-e dhe shiko ku qëndron në klasë.
        </p>
      </div>
      {/* Features */}
      <div className="relative z-10 space-y-4">
        {features?.map((f) => (
          <div key={f?.id} className="flex items-start gap-4">
            <div
              className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0"
              style={{ background: 'rgba(59,130,246,0.12)', color: 'var(--accent)' }}
            >
              {f?.icon}
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">{f?.title}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{f?.desc}</p>
            </div>
          </div>
        ))}
      </div>
      {/* Footer */}
      <div className="relative z-10">
        <p className="text-xs text-muted-foreground">
          © 2026 IT Class 10 Platform · Shkolla e Mesme e Lartë
        </p>
      </div>
    </div>
  );
}