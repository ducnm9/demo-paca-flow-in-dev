# AGENTS.md

Instructions for any AI coding agent (Kiro, Claude Code, Codex, Cursor, Copilot, Gemini, ...).
Human contributors: this is also a short orientation. Details live in `docs/`; link, don't duplicate.

> **Template note.** Sections tagged `[TEMPLATE]` are stack conventions shared by every project
> built from this template. Sections tagged `[PROJECT]` must be rewritten for each project; until
> then they describe the starter app.

---

## 1. Project overview `[PROJECT]`

Paca Flow Demo is a TypeScript monorepo used as the codebase for the Paca **Web App Development**
workflow. When a Paca task moves to **Todo**, the **Web Engineer** agent implements it on a
feature branch and opens a PR, then moves the task to **Review** for the **Code Reviewer** agent.
The starter domain (auth, projects, media uploads, background jobs) is the reference
implementation: sign up / sign in, **Projects** owned by a user, **file uploads** (media) per
project, and a **background job** that runs after each upload.

<!-- Replace with: what the product does, who uses it, the main user flow, what is out of scope. -->

- Architecture: `docs/architecture.md`; decisions: `docs/adr/` (read the relevant ADR before
  changing that area)
- Infra / deploy: `docs/infrastructure.md`, `docs/deploy-vps.md`
- Step-by-step checklists: `docs/playbooks/`

## 2. Repository layout `[TEMPLATE]`

pnpm workspaces + Turborepo. Package scope: `@paca-flow-demo/*`.

```
apps/api            NestJS REST API (modules under src/modules/*)
apps/worker         BullMQ consumers (src/jobs/*) and housekeeping sweeps
apps/web            Next.js 14 App Router + Tailwind UI
packages/database   Prisma schema, migrations, client
packages/contracts  Shared enums, queue names, job payload types
packages/crypto     Envelope encryption for stored secrets, signed media tokens
```

Dependency direction: `apps/* → packages/*`. Packages never import from apps. Apps never import
from each other; share code by moving it into a package (usually `contracts`).

## 3. Commands `[TEMPLATE]`

Requires Node >= 22 (`.nvmrc`) and pnpm (see `packageManager` in `package.json`). Run from repo root.

> **Paca agent sandbox note:** the sandbox image already has Node 22 and `corepack`, but `pnpm`
> may not be on `PATH`. If `pnpm` is not found, run `corepack enable` once (or prefix commands
> with `corepack pnpm`). The sandbox has no local `.env`; the quality gates do not require one.

```bash
pnpm install
pnpm dev                 # api + web + worker via turbo
pnpm build               # build all, respects dependency order
pnpm typecheck           # tsc --noEmit in every workspace
pnpm lint                # ESLint 9 flat config (eslint.config.mjs at root)
pnpm test                # Vitest
pnpm format              # prettier --write
pnpm db:generate         # regenerate Prisma client (run after schema changes)
pnpm db:migrate          # prisma migrate dev
docker compose up -d postgres redis   # local infra
pnpm --filter @paca-flow-demo/api <script>  # run a script in one workspace
```

Known gaps (do not claim more than is true; fix or flag them if relevant to your task):

- Tests exist only for `packages/crypto` and `apps/api` (pure functions). `apps/web` and
  `apps/worker` have no test runner yet.
- `next lint` is not used: `@next/eslint-plugin-next` 14 crashes on ESLint 9, so only its
  `no-img-element` rule is enabled.
- There are no end-to-end or database integration tests.

**Definition of done for any change:** `pnpm typecheck`, `pnpm lint`, `pnpm test` and `pnpm build`
pass. If you touched `packages/database/prisma/schema.prisma`, also run `pnpm db:generate` and add
a migration. Add a test for new pure logic or a bug fix when the workspace already has a runner.

## 4. Code conventions `[TEMPLATE]`

Recurring tasks have step-by-step checklists in `docs/playbooks/` (add an API module, change the
schema, add an env var, add a background job, add a web screen). Read the matching one first.

- TypeScript strict, plus `noUncheckedIndexedAccess` and `noImplicitOverride` (`tsconfig.base.json`).
  No `any` without a comment explaining why. Handle `undefined` from indexed access.
- Prettier is the formatter: single quotes, semicolons, trailing commas, width 100, 2 spaces.
  `.editorconfig`: LF, UTF-8, final newline. Do not hand-format against these.
- Keep imports consistent with the surrounding file.
- Shared enums, queue names and job payloads go in `packages/contracts`, not copied between apps.
  Known exception: `apps/web/src/lib/types.ts` hand-copies API response shapes and enums on purpose
  (no build coupling to the API). Keep it in sync by hand when the API or an enum changes.
- Validate every external input at the boundary: DTOs with `class-validator` in the API (global
  `ValidationPipe` is `whitelist` + `forbidNonWhitelisted`), `zod` for env.
- Env vars: add to the zod schema (`apps/api/src/config/env.validation.ts` / `apps/worker/src/config.ts`)
  **and** `.env.example` in the same change. The app must fail fast on invalid config.
- Tests: Vitest, `*.spec.ts` next to the source file (excluded from build output). Prefer testing
  pure functions and services over mocking the framework. Examples:
  `packages/crypto/src/index.spec.ts`, `apps/api/src/common/slug.spec.ts`.
- Commits: Conventional Commits (`feat(scope):`, `fix(scope):`, `docs:`, `chore:`). Work on
  `feat/*` or `fix/*` branches and merge via PR.

### API (`apps/api`) `[TEMPLATE]`

- One folder per domain in `src/modules/<name>/` with `*.module.ts`, `*.controller.ts`,
  `*.service.ts`, and `dto/`. Controllers stay thin; logic lives in services.
  Reference modules: `projects` (simple CRUD), `media` (uploads, storage, enqueue).
- Modules talk to each other through exported services, never by reading another module's tables
  directly (ADR-0001).
- Routes are authenticated by default (global `SessionGuard`). Opt out only with `@Public()`.
- Every query on owner data must be scoped by the caller (see `ProjectsService.assertOwned`).
  A client-supplied id is never proof of authorization.
- Throw Nest HTTP exceptions (`NotFoundException`, ...), not raw `Error`.

### Web (`apps/web`) `[TEMPLATE]`

- App Router under `src/app`. API calls go through `src/lib/api.ts` (cookie auth,
  `credentials: 'include'`); do not call `fetch` to the API ad hoc.
- User-visible strings go through i18n (`src/lib/i18n`; `vi.ts` must define every key in `en.ts`,
  enforced by typecheck).
- Styling is Tailwind. Reusable components belong in `src/components`.

### Worker (`apps/worker`) `[TEMPLATE]`

- Queue names and payload types live in `packages/contracts/src/queues.ts`. One file per job in
  `src/jobs/`, wired in `src/index.ts`. Reference job: `jobs/media-process.ts`.
- Jobs must be idempotent (they will be retried). Keep concurrency low; the target host is small.

### Database (`packages/database`) `[TEMPLATE]`

- Change `schema.prisma`, then create a migration (`pnpm db:migrate`). Never edit an applied
  migration; add a new one. Never run `migrate reset` or drop data without explicit user approval.
- Enums live in three places that must agree: `schema.prisma`, `packages/contracts/src/enums.ts`,
  `apps/web/src/lib/types.ts`.

## 5. Security rules `[TEMPLATE]`

- Never read, print, commit or paste `.env` or any real secret. Use `.env.example` for shape.
  Enforced where the tool supports it: `.claude/settings.json` (deny rules), `.cursorignore` /
  `.aiignore`, and the Kiro hook `.kiro/hooks/block-secret-files.json` (runs `scripts/agent-guard.sh`).
- Secrets you store for users (for example third-party OAuth tokens) are stored only encrypted
  (`@paca-flow-demo/crypto`), decrypted just before use, and never appear in logs, API responses or
  job payloads (ADR-0005).
- Do not weaken auth, CORS, helmet, rate limiting or cookie settings to make something work.
- Do not add dependencies casually. New packages that run install scripts must be added to
  `allowBuilds` in `pnpm-workspace.yaml` deliberately.
- Use parameterized access (Prisma); never build SQL from strings.

## 6. Architectural rules `[PROJECT]`

<!-- Replace with the rules specific to your product (domain invariants, scope limits, which ADRs
bind which areas). The starter rules below are a reasonable default. -->

- **Queues (ADR-0002):** BullMQ only. Do not introduce Temporal or another workflow engine without
  a new ADR.
- **Tenancy (ADR-0003):** data is scoped by `Project.ownerId`. There is no row-level security and no
  multi-user workspace yet; do not assume either exists.
- **Resource limits (ADR-0006):** 2 vCPU / 4 GB VPS. No heavy media processing on-box, stream files
  instead of buffering, build images off-box.
- Do not build RBAC, billing, or multi-tenant workspaces unless asked.

## 7. Working agreement for agents `[TEMPLATE]`

- Read the code and the relevant doc/ADR before editing. Match existing patterns over inventing new ones.
- Keep changes scoped to the request. No drive-by refactors, no unrequested features.
- Prefer small, reviewable diffs. Update docs and `.env.example` when behavior or config changes.
- Ask before: deleting data or files, changing the DB schema destructively, adding major dependencies,
  changing auth/security behavior, or deploying.
- If a rule here conflicts with the user's explicit instruction, follow the user and say so.
- If you find this file out of date, say so and propose the fix.
