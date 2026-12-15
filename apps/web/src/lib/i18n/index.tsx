'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { en, type MessageKey } from './en';
import { vi } from './vi';

export type Lang = 'en' | 'vi';
export type { MessageKey };

export const LANGS: { id: Lang; label: string; locale: string }[] = [
  { id: 'en', label: 'English', locale: 'en-US' },
  { id: 'vi', label: 'Tiếng Việt', locale: 'vi-VN' },
];

const DICTS: Record<Lang, Record<MessageKey, string>> = { en, vi };
const STORAGE_KEY = 'paca-flow-demo.lang';

type Params = Record<string, string | number>;

// Module-level language so non-React code (api.ts) can translate too.
let currentLang: Lang = 'en';

function format(template: string, params?: Params): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (m, k) => (k in params ? String(params[k]) : m));
}

/** Translate outside React components. Prefer `useI18n().t` inside components. */
export function translate(key: MessageKey, params?: Params): string {
  return format(DICTS[currentLang][key] ?? en[key], params);
}

type I18nValue = {
  lang: Lang;
  locale: string;
  setLang: (l: Lang) => void;
  t: (key: MessageKey, params?: Params) => string;
};

const I18nContext = createContext<I18nValue | null>(null);

function detectLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'vi') return saved;
  } catch {
    /* storage unavailable */
  }
  return navigator.language?.toLowerCase().startsWith('vi') ? 'vi' : 'en';
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  // Start with 'en' on server and first client render to avoid hydration
  // mismatch, then switch to the saved/browser language after mount.
  const [lang, setLangState] = useState<Lang>('en');

  useEffect(() => {
    setLangState(detectLang());
  }, []);

  currentLang = lang;

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem(STORAGE_KEY, l);
    } catch {
      /* ignore */
    }
  }, []);

  const value = useMemo<I18nValue>(
    () => ({
      lang,
      locale: LANGS.find((x) => x.id === lang)!.locale,
      setLang,
      t: (key, params) => format(DICTS[lang][key] ?? en[key], params),
    }),
    [lang, setLang],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside <I18nProvider>');
  return ctx;
}
