# @paca-flow-demo/api

NestJS REST API. Base path `/api/v1`. Swagger UI at `/api/docs` (disabled in production unless
`ENABLE_SWAGGER=true`).

```bash
pnpm --filter @paca-flow-demo/api dev     # needs Postgres + Redis (docker compose up -d postgres redis)
pnpm --filter @paca-flow-demo/api test
```

## Endpoints

| Area                   | Routes                                                                                       |
| ---------------------- | -------------------------------------------------------------------------------------------- |
| health                 | `GET /health`                                                                                |
| auth                   | `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`               |
| projects               | `GET/POST /projects`, `GET/PATCH /projects/:id`                                              |
| media                  | `GET /projects/:id/media`, `POST /projects/:id/media/upload-url`, `POST /media/:id/uploaded` |
| media (public, signed) | `PUT /media/:id/content?token=`, `GET /media/:id/file?token=` (LOCAL storage only)           |

## How it is put together

- `src/auth/`: global `SessionGuard` (every route needs a session unless `@Public()`),
  `@CurrentUser()`.
- `src/modules/<name>/`: one folder per domain. `projects` is the simplest reference; `media`
  shows storage, signed links and enqueueing a job.
- `src/queue/`: BullMQ producers. Queue names and payloads come from `@paca-flow-demo/contracts`.
- `src/config/env.validation.ts`: zod schema; the API refuses to start on invalid config.

Uploads: `upload-url` creates a `PENDING` MediaAsset and returns a URL; the browser PUTs the
bytes there (R2 presigned URL, or this API when `STORAGE_PROVIDER=local`); `uploaded` checks the
object exists, marks it `SYNCED` and enqueues `media-process`.

To add a module, follow [docs/playbooks/add-api-module.md](../../docs/playbooks/add-api-module.md).
