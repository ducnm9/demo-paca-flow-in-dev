'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, ApiError } from '@/lib/api';
import type { Project } from '@/lib/types';
import { useAuth } from '@/lib/useAuth';
import { AppShell, PageLoading } from '@/components/app-shell';
import { Banner, Button, Card, EmptyState, Field, inputClass } from '@/components/ui';
import { useI18n } from '@/lib/i18n';

const COMMON_TZ = [
  'UTC',
  'Asia/Ho_Chi_Minh',
  'Asia/Singapore',
  'Asia/Bangkok',
  'Asia/Tokyo',
  'America/New_York',
  'Europe/London',
];

export default function DashboardPage() {
  const { user, loading } = useAuth();
  const { t, locale } = useI18n();
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [timezone, setTimezone] = useState('Asia/Ho_Chi_Minh');
  const [creating, setCreating] = useState(false);
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    if (!user) return;
    api
      .listProjects()
      .then(setProjects)
      .catch((e) => setError(e instanceof ApiError ? e.message : t('projects.loadFailed')));
  }, [user, t]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setCreating(true);
    try {
      const p = await api.createProject(name.trim(), timezone);
      setProjects((prev) => [p, ...(prev ?? [])]);
      setName('');
      setShowForm(false);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t('projects.createFailed'));
    } finally {
      setCreating(false);
    }
  }

  if (loading || !user) return <PageLoading />;

  return (
    <AppShell user={user} active="projects">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-800">{t('projects.title')}</h1>
          <p className="mt-1 text-sm text-slate-500">{t('projects.subtitle')}</p>
        </div>
        <Button onClick={() => setShowForm((v) => !v)} variant={showForm ? 'secondary' : 'primary'}>
          {showForm ? t('projects.cancel') : t('projects.new')}
        </Button>
      </div>

      {error && (
        <div className="mb-4">
          <Banner tone="error" onClose={() => setError(null)}>
            {error}
          </Banner>
        </div>
      )}

      {showForm && (
        <Card title={t('projects.createTitle')} className="mb-6">
          <form onSubmit={create} className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
            <Field label={t('projects.name')}>
              <input
                className={inputClass}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t('projects.namePlaceholder')}
                required
                maxLength={255}
              />
            </Field>
            <Field label={t('projects.timezone')}>
              <select
                className={inputClass}
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
              >
                {COMMON_TZ.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
            </Field>
            <div className="sm:col-span-2">
              <Button type="submit" loading={creating}>
                {t('projects.create')}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {projects === null ? (
        <PageLoading />
      ) : projects.length === 0 ? (
        <EmptyState>{t('projects.empty')}</EmptyState>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {projects.map((p) => (
            <li key={p.id}>
              <Link
                href={`/projects/${p.id}`}
                className="block rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-brand-300 hover:shadow"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-slate-800">{p.name}</h3>
                  <span className="text-slate-300">→</span>
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  {t('projects.meta', {
                    tz: p.timezone,
                    date: new Date(p.createdAt).toLocaleDateString(locale),
                  })}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </AppShell>
  );
}
