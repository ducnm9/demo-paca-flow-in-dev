# Paca Flow Demo

Starter monorepo for a TypeScript web product: NestJS API, BullMQ worker, Next.js web app,
PostgreSQL via Prisma, Redis, Docker Compose + Caddy for a single-VPS deploy.

It ships a small working example so every layer has a reference to copy:

- **Auth**: email + password (argon2), signed httpOnly session cookie, revocable sessions.
- **Projects**: the tenant unit, owned by one user. Every query is scoped by owner.
- **Media**: file uploads per project, to Cloudflare R2 (presigned PUT) or the server disk.
- **Background job**: after each upload the API enqueues `media-process`; the worker consumes it.
- **Web**: login, project list, project page with uploads, English + Vietnamese.

## Local development

```bash
pnpm install
docker compose up -d postgres redis
pnpm db:migrate
pnpm --filter @paca-flow-demo/database seed           # prints the demo login
pnpm dev                                           # web :3000, api :4000 (Swagger at /api/docs)
```

## Paca workflow

This repository is linked to the **Web App Development** project in Paca:

- Move a task to **Todo** to have the **Web Engineer** agent implement it on a feature branch and open a PR.
- Moving the task to **Review** triggers the **Code Reviewer** agent.
- Tasks in **Refinement** can be prepared by the **Business Analyst** agent.

The example domain can be replaced or extended as the product evolves. The playbooks in
[docs/playbooks/](docs/playbooks/) walk through each kind of change.

## Troubleshooting (Kiro + Orca)

- **Kiro cannot authenticate.** Export the key as `KIRO_API_KEY` in the environment that launches
  Orca/Chat. Never commit it or put it in `.env.example`.
- **Kiro stops at the workspace trust prompt.** Add `--trust-all-tools --trust-workspace` to the
  Arguments of Orca's Kiro terminal so Kiro CLI V3 runs unattended.
- **A Todo task goes to the wrong agent.** Tasks routed to the Kiro/Orca workflow need the tag
  `kiro`. Untagged Todo tasks still go to the Web Engineer automation.
- **Where is my change?** Each task gets its own Orca worktree and branch. Work and commit there,
  not in the main checkout.

## Layout

```
apps/
  api/        NestJS REST API                 src/modules/{auth,projects,media,health}
  worker/     BullMQ consumers + sweeps       src/jobs/{media-process,purge}
  web/        Next.js 14 + Tailwind           src/app, src/components, src/lib
packages/
  database/   Prisma schema, migrations, client, seed
  contracts/  enums, queue names, job payload types
  crypto/     envelope encryption, signed media tokens
docs/         architecture, ADRs, infrastructure, deploy, playbooks
```

## Quality gates

```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm build
```

CI runs the same steps on every pull request (`.github/workflows/ci.yml`).

## For AI agents

`AGENTS.md` is the entry point for every agent (`CLAUDE.md` points to it). Agents are blocked
from reading `.env` through `.claude/settings.json`, `.cursorignore` / `.aiignore`, and a Kiro hook.

## Deploy

Single VPS with Docker Compose: see [docs/infrastructure.md](docs/infrastructure.md) and
[docs/deploy-vps.md](docs/deploy-vps.md). Build images off-box; a Next.js build can exhaust a
4 GB server.
