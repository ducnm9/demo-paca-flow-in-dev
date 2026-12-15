'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, ApiError } from './api';
import type { AuthUser } from './types';

/**
 * Loads the current user from the session cookie. On 401 it redirects to /login
 * (unless `optional`). Returns { user, loading } — render a spinner while loading.
 */
export function useAuth(options?: { optional?: boolean }): {
  user: AuthUser | null;
  loading: boolean;
} {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api
      .me()
      .then((u) => {
        if (active) setUser(u);
      })
      .catch((e) => {
        if (!active) return;
        if (e instanceof ApiError && e.status === 401 && !options?.optional) {
          router.replace('/login');
          return;
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { user, loading };
}
