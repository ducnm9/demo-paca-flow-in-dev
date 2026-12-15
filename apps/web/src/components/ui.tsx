'use client';

import { forwardRef } from 'react';
import { LANGS, useI18n, type MessageKey } from '@/lib/i18n';

// ---------- Button ----------
type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  loading?: boolean;
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', loading, className = '', disabled, children, ...rest },
  ref,
) {
  const styles: Record<string, string> = {
    primary: 'bg-brand-600 text-white hover:bg-brand-700',
    secondary: 'bg-white text-slate-800 border border-slate-300 hover:bg-slate-50',
    ghost: 'text-slate-600 hover:bg-slate-100',
    danger: 'bg-white text-red-600 border border-red-200 hover:bg-red-50',
  };
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${styles[variant]} ${className}`}
      {...rest}
    >
      {loading && <Spinner />}
      {children}
    </button>
  );
});

export function Spinner() {
  return (
    <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
  );
}

// ---------- Card ----------
export function Card({
  title,
  action,
  children,
  className = '',
}: {
  title?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-xl border border-slate-200 bg-white shadow-sm ${className}`}>
      {(title || action) && (
        <header className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-700">{title}</h2>
          {action}
        </header>
      )}
      <div className="p-5">{children}</div>
    </section>
  );
}

// ---------- Field ----------
export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-slate-700">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-400">{hint}</span>}
    </label>
  );
}

export const inputClass =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100';

// ---------- Banners ----------
export function Banner({
  tone,
  children,
  onClose,
}: {
  tone: 'success' | 'error' | 'info';
  children: React.ReactNode;
  onClose?: () => void;
}) {
  const { t } = useI18n();
  const styles: Record<string, string> = {
    success: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    error: 'bg-red-50 text-red-700 border-red-200',
    info: 'bg-sky-50 text-sky-800 border-sky-200',
  };
  return (
    <div
      className={`flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-sm ${styles[tone]}`}
    >
      <span>{children}</span>
      {onClose && (
        <button
          onClick={onClose}
          className="shrink-0 opacity-60 hover:opacity-100"
          aria-label={t('common.dismiss')}
        >
          ✕
        </button>
      )}
    </div>
  );
}

// ---------- Status badges ----------
const STATUS_TONE: Record<string, string> = {
  // media
  PENDING: 'bg-slate-100 text-slate-600',
  SYNCED: 'bg-emerald-100 text-emerald-700',
  FAILED: 'bg-red-100 text-red-700',
  PURGED: 'bg-slate-100 text-slate-500',
};

/** Add a tone here and a `status.<VALUE>` key in both i18n files for each new status. */
export function StatusBadge({ status }: { status: string }) {
  const { t } = useI18n();
  const tone = STATUS_TONE[status] ?? 'bg-slate-100 text-slate-600';
  const key = `status.${status}` as MessageKey;
  const label = STATUS_TONE[status] ? t(key) : status.replace(/_/g, ' ').toLowerCase();
  return (
    <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${tone}`}>
      {label}
    </span>
  );
}

// ---------- Brand mark & logo ----------
// Placeholder mark (stacked layers). Replace with your own logo.
export function BrandMark({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-xl bg-brand-600 text-white ${className}`}
      aria-hidden
    >
      <svg
        viewBox="0 0 24 24"
        className="h-[58%] w-[58%]"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M12 3 3 8l9 5 9-5-9-5zM3 13l9 5 9-5" />
      </svg>
    </span>
  );
}

export function Logo({
  markClassName = 'h-8 w-8',
  className = '',
}: {
  markClassName?: string;
  className?: string;
}) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <BrandMark className={markClassName} />
      <span className="text-[17px] font-semibold tracking-tight text-slate-800">Paca Flow Demo</span>
    </span>
  );
}

// ---------- Avatar ----------
export function Avatar({
  name,
  src,
  className = '',
}: {
  name?: string | null;
  src?: string | null;
  className?: string;
}) {
  const initials =
    (name ?? '')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? '')
      .join('') || '?';
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" className={`h-8 w-8 rounded-full object-cover ${className}`} />;
  }
  return (
    <span
      className={`grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-100 text-xs font-semibold text-brand-700 ${className}`}
    >
      {initials}
    </span>
  );
}

// ---------- Horizontal tabs ----------
export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { id: T; label: string; count?: number }[];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div className="flex gap-1 border-b border-slate-200">
      {tabs.map((t) => (
        <button
          key={t.id}
          onClick={() => onChange(t.id)}
          className={`relative px-4 py-2.5 text-sm font-medium transition ${
            value === t.id ? 'text-brand-700' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          {t.label}
          {typeof t.count === 'number' && (
            <span className="ml-1.5 rounded-full bg-slate-100 px-1.5 py-0.5 text-xs text-slate-500">
              {t.count}
            </span>
          )}
          {value === t.id && (
            <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-brand-600" />
          )}
        </button>
      ))}
    </div>
  );
}

export function EmptyState({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50/50 px-4 py-6 text-center text-sm text-slate-400">
      {children}
    </p>
  );
}

// ---------- Language switcher ----------
export function LanguageSwitcher({ className = '' }: { className?: string }) {
  const { lang, setLang, t } = useI18n();
  return (
    <div
      role="group"
      aria-label={t('common.language')}
      className={`inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs font-medium ${className}`}
    >
      {LANGS.map((l) => (
        <button
          key={l.id}
          type="button"
          onClick={() => setLang(l.id)}
          aria-pressed={lang === l.id}
          title={l.label}
          className={`rounded-md px-2 py-1 uppercase transition ${
            lang === l.id ? 'bg-brand-50 text-brand-700' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          {l.id}
        </button>
      ))}
    </div>
  );
}
