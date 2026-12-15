# Add a screen or API call in the web app

Stack: Next.js 14 App Router, Tailwind, cookie-session auth. App code is in `apps/web/src`.

## 1. Response types

Add the type to `apps/web/src/lib/types.ts`. These are intentionally hand-written copies of the API
response shapes, so the web build does not depend on the API build. When an API response or an
enum changes, update this file in the same change. It is not generated, so drift is silent.

## 2. API call

Add a method to the `api` object in `apps/web/src/lib/api.ts`, using the shared `request<T>()`
helper (it sends the session cookie with `credentials: 'include'`, maps errors to `ApiError`).
Do not call `fetch` to the API anywhere else. Group it under a `// --- name ---` comment.

## 3. Strings

Every user-visible string goes through i18n:

1. Add the key to `apps/web/src/lib/i18n/en.ts` (keys look like `'area.what'`).
2. Add the same key to `vi.ts`. Keep both files in sync; `MessageKey` is derived from `en`.
3. Use it with `const { t } = useI18n()` in components, `translate(key)` outside React.

## 4. Page or component

- Route: `apps/web/src/app/<route>/page.tsx` (App Router). Client interactivity needs
  `'use client'` at the top of the file.
- Shared building blocks live in `apps/web/src/components` (`ui.tsx`, `app-shell.tsx`). Reuse
  them before writing new ones. Styling is Tailwind utility classes.
- Auth: use `useAuth` from `src/lib/useAuth.ts`; unauthenticated users are redirected to `/login`.
- Show `ApiError.message` to the user on failure; do not swallow errors.

## 5. Browser env

`NEXT_PUBLIC_*` variables are baked in at build time; see [add-env-var.md](add-env-var.md).

## Verify

```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm build
```

Then run `pnpm dev`, open `http://localhost:3000`, and exercise the screen in both languages.
Say so if you could not run it in a browser.
