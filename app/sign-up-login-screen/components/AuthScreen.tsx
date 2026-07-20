'use client';

import React, { useState } from 'react';
import LoginForm from './LoginForm';
import RegisterForm from './RegisterForm';
import AuthBrandPanel from './AuthBrandPanel';

export default function AuthScreen() {
  const [activeTab, setActiveTab] = useState<'login' | 'register'>('login');

  return (
    <div className="min-h-screen flex" style={{ background: 'var(--background)' }}>
      {/* Brand Panel */}
      <AuthBrandPanel />

      {/* Form Panel */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-12 lg:px-12 min-h-screen">
        <div className="w-full max-w-md">
          {/* Mobile Logo */}
          <div className="flex items-center gap-3 mb-8 lg:hidden">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center gradient-blue"
              aria-label="IT Class 10 logo"
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                <polygon
                  points="12,2 21,7 21,17 12,22 3,17 3,7"
                  stroke="white"
                  strokeWidth="1.5"
                  fill="none"
                />
                <circle cx="12" cy="12" r="2" fill="white" />
                <line x1="12" y1="10" x2="12" y2="5" stroke="white" strokeWidth="1.5" />
                <line x1="13.7" y1="13" x2="17.5" y2="15.5" stroke="white" strokeWidth="1.5" />
                <line x1="10.3" y1="13" x2="6.5" y2="15.5" stroke="white" strokeWidth="1.5" />
                <rect x="11" y="3.5" width="2" height="2" rx="0.5" fill="white" />
                <rect x="16.5" y="14.5" width="2" height="2" rx="0.5" fill="white" />
                <rect x="5.5" y="14.5" width="2" height="2" rx="0.5" fill="white" />
              </svg>
            </div>
            <span className="text-lg font-semibold text-foreground">IT Class 10</span>
          </div>

          {/* Tab Switcher */}
          <div className="card-elevated p-1 flex gap-1 mb-6">
            <button
              onClick={() => setActiveTab('login')}
              className={`flex-1 py-2.5 px-4 rounded-md text-sm font-semibold transition-all duration-200 ${
                activeTab === 'login' ?'bg-primary text-primary-foreground shadow-glow' :'text-muted-foreground hover:text-foreground'
              }`}
            >
              Hyr në llogari
            </button>
            <button
              onClick={() => setActiveTab('register')}
              className={`flex-1 py-2.5 px-4 rounded-md text-sm font-semibold transition-all duration-200 ${
                activeTab === 'register' ?'bg-primary text-primary-foreground shadow-glow' :'text-muted-foreground hover:text-foreground'
              }`}
            >
              Regjistrohu
            </button>
          </div>

          {/* Form Content */}
          <div className="fade-in">
            {activeTab === 'login' ? (
              <LoginForm onSwitchToRegister={() => setActiveTab('register')} />
            ) : (
              <RegisterForm onSwitchToLogin={() => setActiveTab('login')} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}