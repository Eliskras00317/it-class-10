'use client';

import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabase';

interface LoginFormData {
  email: string;
  password: string;
  rememberMe: boolean;
}

interface Props {
  onSwitchToRegister: () => void;
}

// Loginon në Supabase Auth, pastaj kontrollon statusin/rolin te tabela "students"
const loginStudent = async (data: LoginFormData) => {
  // 1. Kredencialet
  const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
    email: data.email,
    password: data.password,
  });

  if (authError) {
    throw new Error('Email ose fjalëkalimi është i gabuar.');
  }

  if (!authData.user) {
    throw new Error('Ndodhi një gabim gjatë hyrjes. Provo përsëri.');
  }

  // 2. Merr rreshtin nga "students" për këtë user
  const { data: student, error: studentError } = await supabase
    .from('students')
    .select('status, role')
    .eq('auth_id', authData.user.id)
    .single();

  if (studentError || !student) {
    await supabase.auth.signOut();
    throw new Error('Nuk u gjet llogaria. Kontakto administratorin.');
  }

  // 3. Blloko nëse nuk është aprovuar
  if (student.status === 'pending') {
    await supabase.auth.signOut();
    throw new Error('Llogaria jote është ende në pritje të miratimit nga mësuesi.');
  }

  if (student.status === 'rejected') {
    await supabase.auth.signOut();
    throw new Error('Llogaria jote u refuzua. Kontakto administratorin.');
  }

  return { role: student.role };
};

export default function LoginForm({ onSwitchToRegister }: Props) {
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({ defaultValues: { rememberMe: false } });

  const onSubmit = async (data: LoginFormData) => {
    setIsLoading(true);
    try {
      const result = await loginStudent(data);
      toast.success('Mirë se erdhe! Po të ridrejtojmë...');
      setTimeout(() => {
        if (result.role === 'admin') {
          window.location.href = '/admin-dashboard';
        } else {
          window.location.href = '/student-dashboard';
        }
      }, 800);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Ndodhi një gabim.';
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="card-elevated p-8 slide-up">
      <div className="mb-7">
        <h2 className="text-xl font-bold text-foreground">Hyr në llogari</h2>
        <p className="text-sm text-muted-foreground mt-1">Fut kredencialet e tua për të vazhduar</p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        {/* Email */}
        <div>
          <label htmlFor="login-email" className="block text-sm font-medium text-foreground mb-1.5">
            Adresa email
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            placeholder="emri@itclass10.edu"
            className={`input-field ${errors.email ? 'input-error' : ''}`}
            {...register('email', {
              required: 'Email-i është i detyrueshëm',
              pattern: {
                value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                message: 'Formati i email-it nuk është valid',
              },
            })}
          />
          {errors.email && (
            <p className="mt-1.5 text-xs" style={{ color: 'var(--negative)' }}>
              {errors.email.message}
            </p>
          )}
        </div>

        {/* Password */}
        <div>
          <label
            htmlFor="login-password"
            className="block text-sm font-medium text-foreground mb-1.5"
          >
            Fjalëkalimi
          </label>
          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="••••••••"
              className={`input-field pr-11 ${errors.password ? 'input-error' : ''}`}
              {...register('password', {
                required: 'Fjalëkalimi është i detyrueshëm',
                minLength: { value: 6, message: 'Minimumi 6 karaktere' },
              })}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
              aria-label={showPassword ? 'Fshih fjalëkalimin' : 'Shfaq fjalëkalimin'}
            >
              {showPassword ? (
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                  <line x1="1" y1="1" x2="23" y2="23" />
                </svg>
              ) : (
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
              )}
            </button>
          </div>
          {errors.password && (
            <p className="mt-1.5 text-xs" style={{ color: 'var(--negative)' }}>
              {errors.password.message}
            </p>
          )}
        </div>

        {/* Remember Me */}
        <div className="flex items-center justify-between">
          <label className="flex items-center gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              {...register('rememberMe')}
              className="w-4 h-4 rounded accent-primary"
            />
            <span className="text-sm text-muted-foreground">Mbaje mend</span>
          </label>
          <button
            type="button"
            className="text-sm text-primary hover:text-accent transition-colors"
          >
            Harrove fjalëkalimin?
          </button>
        </div>

        {/* Submit */}
        <button
          type="submit"
          disabled={isLoading}
          className="btn-primary w-full py-2.5 text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
          style={{ minHeight: '42px' }}
        >
          {isLoading ? (
            <>
              <svg
                className="animate-spin"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
              >
                <path d="M21 12a9 9 0 1 1-6.219-8.56" />
              </svg>
              Duke u lidhur...
            </>
          ) : (
            'Hyr në llogari'
          )}
        </button>
      </form>

      <div className="mt-6 text-center">
        <p className="text-sm text-muted-foreground">
          Nuk ke llogari?{' '}
          <button
            onClick={onSwitchToRegister}
            className="text-primary hover:text-accent font-medium transition-colors"
          >
            Regjistrohu tani
          </button>
        </p>
      </div>
    </div>
  );
}