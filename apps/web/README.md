# @paca-flow-demo/web

Next.js 14 (App Router) + Tailwind. Talks only to the API, with the session cookie.

```bash
pnpm --filter @paca-flow-demo/web dev      # http://localhost:3000, expects the API on :4000
```

## Screens

| Route            | File                             | Shows                                  |
| ---------------- | -------------------------------- | -------------------------------------- |
| `/login`         | `src/app/login/page.tsx`         | Sign in / register                     |
| `/`              | `src/app/page.tsx`               | Project list + create                  |
| `/projects/[id]` | `src/app/projects/[id]/page.tsx` | One project and its files, with upload |

## Structure

```
src/
  app/              routes (App Router); pages are client components
  components/       app-shell.tsx (sidebar layout), ui.tsx (Button, Card, Field, Banner, ...)
  lib/api.ts        every API call; sends the cookie, maps errors to ApiError
  lib/types.ts      hand-copied API response types (keep in sync with the API)
  lib/useAuth.ts    loads the current user, redirects to /login on 401
  lib/i18n/         en.ts (source of keys) + vi.ts; useI18n() / translate()
```

`NEXT_PUBLIC_API_URL` is inlined at build time; rebuild the web image after changing it.
Brand colours are the `brand` palette in `tailwind.config.ts`; the logo is `BrandMark` / `Logo`
in `src/components/ui.tsx`.

To add a screen, follow [docs/playbooks/add-web-feature.md](../../docs/playbooks/add-web-feature.md).
