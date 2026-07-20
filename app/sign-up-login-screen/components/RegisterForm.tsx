'use client';

import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabase';

interface RegisterFormData {
  fullName: string;
  email: string;
  classSection: string;
  password: string;
  confirmPassword: string;
  agreeTerms: boolean;
}

interface Props {
  onSwitchToLogin: () => void;
}

const classSections = ['10-A IT', '10-B IT', '10-C IT', '10-D IT'];

// Regjistron userin në Supabase Auth + krijon rreshtin në tabelën "students"
const registerStudent = async (data: RegisterFormData) => {
  // 1. Krijo user në Supabase Auth
  const { data: authData, error: authError } = await supabase.auth.signUp({
    email: data.email,
    password: data.password,
  });

  if (authError) {
    throw new Error(authError.message);
  }

  if (!authData.user) {
    throw new Error('Regjistrimi dështoi. Provo përsëri.');
  }

  // 2. Krijo rreshtin në tabelën "students" me status "pending"
  const { error: insertError } = await supabase.from('students').insert({
    auth_id: authData.user.id,
    full_name: data.fullName,
    email: data.email,
    class: data.classSection,
    status: 'pending',
    role: 'student',
  });

  if (insertError) {
    throw new Error(insertError.message);
  }

  return { status: 'pending' };
};

export default function RegisterForm({ onSwitchToLogin }: Props) {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<RegisterFormData>();

  const password = watch('password');

  const onSubmit = async (data: RegisterFormData) => {
    setIsLoading(true);
    try {
      await registerStudent(data);
      setIsSuccess(true);
      toast.success('Llogaria u krijua! Prit miratimin e mësuesit.');
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Ndodhi një gabim gjatë regjistrimit. Provo përsëri.';
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  };

  if (isSuccess) {
    return (
      <div className="card-elevated p-8 text-center slide-up">
        <div
          className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-5"
          style={{ background: 'rgba(245,158,11,0.12)', border: '2px solid rgba(245,158,11,0.3)' }}
        >
          <svg
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#f59e0b"
            strokeWidth="2"
          >
            <circle cx="12" cy="12" r="10" />
            <polyline points="12 6 12 12 16 14" />
          </svg>
        </div>
        <h3 className="text-lg font-bold text-foreground mb-2">Llogaria u krijua!</h3>
        <p className="text-sm text-muted-foreground mb-5 leading-relaxed">
          Regjistrimi yt u dërgua për miratim. Mësuesi do ta aprovojë llogarinë tënde para se të
          mund të hysh.
        </p>
        <div
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium mb-6"
          style={{
            background: 'rgba(245,158,11,0.1)',
            color: '#fbbf24',
            border: '1px solid rgba(245,158,11,0.25)',
          }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
            <circle cx="12" cy="12" r="10" />
            <path d="M12 6v6l4 2" stroke="white" strokeWidth="2" fill="none" />
          </svg>
          Statusi: Në pritje të miratimit
        </div>
        <button
          onClick={onSwitchToLogin}
          className="btn-primary w-full py-2.5 text-sm font-semibold"
        >
          Kthehu tek hyrja
        </button>
      </div>
    );
  }

  return (
    <div className="card-elevated p-8 slide-up">
      <div className="mb-6">
        <h2 className="text-xl font-bold text-foreground">Krijo llogari</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Plotëso të dhënat për t&apos;u regjistruar si nxënës
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {/* Full Name */}
        <div>
          <label
            htmlFor="reg-fullname"
            className="block text-sm font-medium text-foreground mb-1.5"
          >
            Emri dhe mbiemri
          </label>
          <input
            id="reg-fullname"
            type="text"
            autoComplete="name"
            placeholder="p.sh. Ardit Krasniqi"
            className={`input-field ${errors.fullName ? 'input-error' : ''}`}
            {...register('fullName', {
              required: 'Emri i plotë është i detyrueshëm',
              minLength: { value: 3, message: 'Minimumi 3 karaktere' },
            })}
          />
          {errors.fullName && (
            <p className="mt-1.5 text-xs" style={{ color: 'var(--negative)' }}>
              {errors.fullName.message}
            </p>
          )}
        </div>

        {/* Email */}
        <div>
          <label htmlFor="reg-email" className="block text-sm font-medium text-foreground mb-1.5">
            Adresa email
          </label>
          <input
            id="reg-email"
            type="email"
            autoComplete="email"
            placeholder="emri@shkolla.edu.al"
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

        {/* Class Section */}
        <div>
          <label htmlFor="reg-class" className="block text-sm font-medium text-foreground mb-1.5">
            Klasa
          </label>
          <select
            id="reg-class"
            className={`input-field ${errors.classSection ? 'input-error' : ''}`}
            style={{ cursor: 'pointer' }}
            {...register('classSection', { required: 'Zgjidh klasën tënde' })}
          >
            <option value="">Zgjidh klasën...</option>
            {classSections.map((s) => (
              <option key={`class-${s}`} value={s}>
                {s}
              </option>
            ))}
          </select>
          {errors.classSection && (
            <p className="mt-1.5 text-xs" style={{ color: 'var(--negative)' }}>
              {errors.classSection.message}
            </p>
          )}
        </div>

        {/* Password */}
        <div>
          <label
            htmlFor="reg-password"
            className="block text-sm font-medium text-foreground mb-1.5"
          >
            Fjalëkalimi
          </label>
          <p className="text-xs text-muted-foreground mb-1.5">
            Minimumi 8 karaktere, me shifra dhe shkronja
          </p>
          <div className="relative">
            <input
              id="reg-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="••••••••"
              className={`input-field pr-11 ${errors.password ? 'input-error' : ''}`}
              {...register('password', {
                required: 'Fjalëkalimi është i detyrueshëm',
                minLength: { value: 8, message: 'Minimumi 8 karaktere' },
                pattern: {
                  value: /^(?=.*[a-zA-Z])(?=.*\d)/,
                  message: 'Duhet të ketë shkronja dhe shifra',
                },
              })}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
              aria-label={showPassword ? 'Fshih' : 'Shfaq'}
            >
              {showPassword ? (
                <svg
                  width="17"
                  height="17"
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
                  width="17"
                  height="17"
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

        {/* Confirm Password */}
        <div>
          <label htmlFor="reg-confirm" className="block text-sm font-medium text-foreground mb-1.5">
            Konfirmo fjalëkalimin
          </label>
          <div className="relative">
            <input
              id="reg-confirm"
              type={showConfirm ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="••••••••"
              className={`input-field pr-11 ${errors.confirmPassword ? 'input-error' : ''}`}
              {...register('confirmPassword', {
                required: 'Konfirmo fjalëkalimin',
                validate: (v) => v === password || 'Fjalëkalimet nuk përputhen',
              })}
            />
            <button
              type="button"
              onClick={() => setShowConfirm((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
              aria-label={showConfirm ? 'Fshih' : 'Shfaq'}
            >
              {showConfirm ? (
                <svg
                  width="17"
                  height="17"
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
                  width="17"
                  height="17"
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
          {errors.confirmPassword && (
            <p className="mt-1.5 text-xs" style={{ color: 'var(--negative)' }}>
              {errors.confirmPassword.message}
            </p>
          )}
        </div>

        {/* Terms */}
        <div>
          <label className="flex items-start gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              className="mt-0.5 w-4 h-4 rounded accent-primary flex-shrink-0"
              {...register('agreeTerms', {
                required: 'Duhet të pranosh kushtet e përdorimit',
              })}
            />
            <span className="text-sm text-muted-foreground leading-relaxed">
              Pranoj{' '}
              <span className="text-primary cursor-pointer hover:text-accent transition-colors">
                kushtet e përdorimit
              </span>{' '}
              dhe{' '}
              <span className="text-primary cursor-pointer hover:text-accent transition-colors">
                politikën e privatësisë
              </span>
            </span>
          </label>
          {errors.agreeTerms && (
            <p className="mt-1.5 text-xs" style={{ color: 'var(--negative)' }}>
              {errors.agreeTerms.message}
            </p>
          )}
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
              Duke u regjistruar...
            </>
          ) : (
            'Krijo llogari'
          )}
        </button>
      </form>

      <div className="mt-5 text-center">
        <p className="text-sm text-muted-foreground">
          Ke llogari?{' '}
          <button
            onClick={onSwitchToLogin}
            className="text-primary hover:text-accent font-medium transition-colors"
          >
            Hyr tani
          </button>
        </p>
      </div>
    </div>
  );
}