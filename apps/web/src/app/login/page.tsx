'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, ApiError } from '@/lib/api';
import { Banner, BrandMark, Button, Field, inputClass, LanguageSwitcher } from '@/components/ui';
import { useI18n } from '@/lib/i18n';

export default function LoginPage() {
  const router = useRouter();
  const { t } = useI18n();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === 'login') {
        await api.login(email, password);
      } else {
        await api.register(email, password, fullName);
      }
      router.replace('/');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('common.genericError'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative grid min-h-screen place-items-center px-6">
      <LanguageSwitcher className="absolute right-4 top-4" />
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <BrandMark className="mx-auto mb-3 h-12 w-12" />
          <h1 className="text-xl font-semibold text-slate-800">Paca Flow Demo</h1>
          <p className="mt-1 text-sm text-slate-500">
            {mode === 'login' ? t('login.subtitleLogin') : t('login.subtitleRegister')}
          </p>
        </div>

        <form
          onSubmit={submit}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          {error && <Banner tone="error">{error}</Banner>}

          {mode === 'register' && (
            <Field label={t('login.fullName')}>
              <input
                className={inputClass}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                autoComplete="name"
              />
            </Field>
          )}

          <Field label={t('login.email')}>
            <input
              type="email"
              className={inputClass}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
            />
          </Field>

          <Field
            label={t('login.password')}
            hint={mode === 'register' ? t('login.passwordHint') : undefined}
          >
            <input
              type="password"
              className={inputClass}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={mode === 'register' ? 8 : undefined}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            />
          </Field>

          <Button type="submit" loading={busy} className="w-full">
            {mode === 'login' ? t('login.submitLogin') : t('login.submitRegister')}
          </Button>
        </form>

        <p className="mt-4 text-center text-sm text-slate-500">
          {mode === 'login' ? t('login.noAccount') : t('login.haveAccount')}{' '}
          <button
            onClick={() => {
              setMode(mode === 'login' ? 'register' : 'login');
              setError(null);
            }}
            className="font-medium text-brand-600 hover:underline"
          >
            {mode === 'login' ? t('login.signUp') : t('login.signIn')}
          </button>
        </p>
      </div>
    </div>
  );
}
