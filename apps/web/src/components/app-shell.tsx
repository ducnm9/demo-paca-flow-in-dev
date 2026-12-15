'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import type { AuthUser } from '@/lib/types';
import { Avatar, LanguageSwitcher, Logo, Spinner } from './ui';
import { useI18n } from '@/lib/i18n';

/** Add a key here, an icon in ICONS, and a <NavItem> in Sidebar for each new top-level page. */
type NavKey = 'projects';

// ---------- Icons (inline, 18px) ----------
function Icon({ path }: { path: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-[18px] w-[18px]"
    >
      <path d={path} />
    </svg>
  );
}
const ICONS: Record<NavKey, string> = {
  projects: 'M3 7h7v6H3zM14 7h7v4h-7zM14 15h7v2h-7zM3 15h7v2H3z',
};

// ---------- Nav item ----------
function NavItem({
  icon,
  label,
  href,
  active,
  onNavigate,
}: {
  icon: NavKey;
  label: string;
  href?: string;
  active?: boolean;
  onNavigate?: () => void;
}) {
  const base = 'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition';
  return (
    <Link
      href={href ?? '#'}
      onClick={onNavigate}
      className={`${base} ${
        active ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100'
      }`}
    >
      <Icon path={ICONS[icon]} />
      {label}
    </Link>
  );
}

// ---------- Sidebar ----------
function Sidebar({
  user,
  active,
  open,
  onClose,
}: {
  user: AuthUser | null;
  active?: NavKey;
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const { t } = useI18n();
  const [signingOut, setSigningOut] = useState(false);

  async function logout() {
    setSigningOut(true);
    try {
      await api.logout();
    } finally {
      router.replace('/login');
    }
  }

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-20 bg-slate-900/30 lg:hidden"
          onClick={onClose}
          aria-hidden
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-30 flex w-64 transform flex-col border-r border-slate-200 bg-white transition-transform lg:static lg:z-0 lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-14 items-center px-5">
          <Logo markClassName="h-7 w-7" />
        </div>

        <nav className="flex-1 space-y-1 px-3 py-2">
          <NavItem
            icon="projects"
            label={t('nav.projects')}
            href="/"
            active={active === 'projects'}
            onNavigate={onClose}
          />
        </nav>

        <div className="px-5 pb-2">
          <LanguageSwitcher />
        </div>

        {user && (
          <div className="border-t border-slate-100 p-3">
            <div className="flex items-center gap-2.5 rounded-lg px-2 py-1.5">
              <Avatar name={user.fullName} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-slate-700">{user.fullName}</p>
                <p className="truncate text-xs text-slate-400">{user.email}</p>
              </div>
            </div>
            <button
              onClick={logout}
              disabled={signingOut}
              className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-500 transition hover:bg-slate-100 disabled:opacity-50"
            >
              {signingOut ? (
                <Spinner />
              ) : (
                <Icon path="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3" />
              )}
              {t('nav.signOut')}
            </button>
          </div>
        )}
      </aside>
    </>
  );
}

// ---------- App shell ----------
export function AppShell({
  user,
  active = 'projects',
  children,
}: {
  user: AuthUser | null;
  active?: NavKey;
  children: React.ReactNode;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-screen bg-slate-50 lg:flex">
      <Sidebar user={user} active={active} open={open} onClose={() => setOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-14 items-center gap-3 border-b border-slate-200 bg-white px-4 lg:hidden">
          <button
            onClick={() => setOpen(true)}
            className="grid h-9 w-9 place-items-center rounded-lg text-slate-600 hover:bg-slate-100"
            aria-label={t('nav.openMenu')}
          >
            <Icon path="M4 6h16M4 12h16M4 18h16" />
          </button>
          <Logo markClassName="h-7 w-7" />
        </div>
        <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-8">{children}</main>
      </div>
    </div>
  );
}

export function PageLoading() {
  return (
    <div className="grid min-h-[60vh] place-items-center text-slate-400">
      <Spinner />
    </div>
  );
}
