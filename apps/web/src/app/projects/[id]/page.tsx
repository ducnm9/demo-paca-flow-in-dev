'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { api, ApiError, uploadToUrl } from '@/lib/api';
import type { MediaAsset, Project } from '@/lib/types';
import { useAuth } from '@/lib/useAuth';
import { AppShell, PageLoading } from '@/components/app-shell';
import { Banner, Button, Card, EmptyState, StatusBadge } from '@/components/ui';
import { useI18n } from '@/lib/i18n';

function formatSize(bytes: string | null): string {
  if (!bytes) return '';
  const n = Number(bytes);
  if (!Number.isFinite(n)) return '';
  if (n >= 1024 ** 3) return `${(n / 1024 ** 3).toFixed(1)} GB`;
  if (n >= 1024 ** 2) return `${(n / 1024 ** 2).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(n / 1024))} KB`;
}

/**
 * Reference page: loads one project and its media, and uploads files in three
 * steps (reserve → PUT bytes → confirm). Copy this structure for new screens
 * (docs/playbooks/add-web-feature.md).
 */
export default function ProjectPage() {
  const params = useParams<{ id: string }>();
  const projectId = params.id;
  const { user, loading } = useAuth();
  const { t } = useI18n();

  const [project, setProject] = useState<Project | null>(null);
  const [media, setMedia] = useState<MediaAsset[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [ready, setReady] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const reloadMedia = useCallback(
    () =>
      api
        .listMedia(projectId)
        .then(setMedia)
        .catch((e) => setError(e instanceof ApiError ? e.message : t('media.loadFailed'))),
    [projectId, t],
  );

  useEffect(() => {
    if (!user) return;
    Promise.all([api.getProject(projectId), api.listMedia(projectId)])
      .then(([p, m]) => {
        setProject(p);
        setMedia(m);
      })
      .catch((e) => {
        if (e instanceof ApiError && e.status === 404) setNotFound(true);
        else setError(e instanceof ApiError ? e.message : t('project.loadFailed'));
      })
      .finally(() => setReady(true));
  }, [user, projectId, t]);

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    setProgress(0);
    try {
      const reserved = await api.requestUpload(projectId, {
        filename: file.name,
        mimeType: file.type || 'application/octet-stream',
        fileSize: file.size,
      });
      await uploadToUrl(reserved.uploadUrl, file, setProgress);
      await api.confirmUpload(reserved.id);
      await reloadMedia();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('media.uploadFailed'));
      await reloadMedia();
    } finally {
      setProgress(null);
    }
  }

  if (loading || !user || !ready) return <PageLoading />;

  if (notFound || !project) {
    return (
      <AppShell user={user} active="projects">
        <EmptyState>{t('project.notFound')}</EmptyState>
        <p className="mt-4 text-center text-sm">
          <Link href="/" className="text-brand-700 hover:underline">
            {t('project.backToProjects')}
          </Link>
        </p>
      </AppShell>
    );
  }

  return (
    <AppShell user={user} active="projects">
      <Link href="/" className="text-sm text-slate-500 hover:text-slate-800">
        {t('project.back')}
      </Link>
      <h1 className="mt-2 text-2xl font-semibold text-slate-800">{project.name}</h1>
      <p className="mt-1 text-sm text-slate-500">
        {t('project.subtitle', { tz: project.timezone })}
      </p>

      {error && (
        <div className="mt-4">
          <Banner tone="error" onClose={() => setError(null)}>
            {error}
          </Banner>
        </div>
      )}

      <Card title={t('media.title')} className="mt-6">
        <div className="mb-4">
          <input ref={fileInput} type="file" className="hidden" onChange={onPick} />
          <Button onClick={() => fileInput.current?.click()} loading={progress !== null}>
            {progress === null ? t('media.upload') : t('media.uploading', { pct: progress })}
          </Button>
        </div>

        {media.length === 0 ? (
          <EmptyState>{t('media.empty')}</EmptyState>
        ) : (
          <ul className="divide-y divide-slate-100">
            {media.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-700">
                    {m.originalFilename}
                  </p>
                  <p className="text-xs text-slate-400">
                    {m.mimeType} {formatSize(m.fileSize)}
                  </p>
                </div>
                <StatusBadge status={m.syncStatus} />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </AppShell>
  );
}
