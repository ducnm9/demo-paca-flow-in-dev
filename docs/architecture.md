# Paca Flow Demo — Architecture Overview

> This file explains the _shape_ of the codebase and why. Decision rationale lives in
> [docs/adr/](./adr/). Replace the example domain (projects + media) with your own, and
> keep this file current: agents and new contributors read it first.

## 1. Shape: modular monolith, split processes

One codebase, shared contracts, deployed as **three processes**:

| Process | App                  | Responsibility                                               |
| ------- | -------------------- | ------------------------------------------------------------ |
| API     | `apps/api` (NestJS)  | REST API, auth, authorization, business logic, enqueues jobs |
| Worker  | `apps/worker`        | Consumes BullMQ queues and runs periodic housekeeping        |
| Web     | `apps/web` (Next.js) | UI; talks only to the API                                    |

They share `packages/*` (database, contracts, crypto). This is a _modular monolith_, not
microservices; see [ADR-0001](./adr/0001-modular-monolith.md).

## 2. Runtime data flow (example: upload a file)

```
Browser ──REST──▶ NestJS API
   │                │  1. POST /projects/:id/media/upload-url
   │                │     authorize, create MediaAsset (PENDING), return signed PUT URL
   │  2. PUT bytes ─┼──▶ R2 (presigned)  or  API disk (STORAGE_PROVIDER=local, signed token)
   │  3. POST /media/:id/uploaded
   │                │     verify the object exists, set SYNCED, enqueue job
   │                ▼
   │             BullMQ (Redis) ── queue "media-process" ──▶ Worker
   │                                                          │ re-read row, do the work,
   │                                                          ▼ write result back to Postgres
   └──────────── list / poll via REST ◀───────────────── Postgres
```

Queue names and payload types live in `packages/contracts/src/queues.ts`, so producer and
consumer cannot drift apart.

## 3. Layout

```
apps/
  web/            Next.js UI (login, projects, media upload)
  api/            NestJS REST API (src/modules/*)
  worker/         BullMQ processors (src/jobs/*) and housekeeping sweeps
packages/
  database/       Prisma schema, migrations, client
  contracts/      enums, queue names and job payload types
  crypto/         envelope encryption for stored secrets, signed media tokens
docs/             this file, ADRs, deploy and infrastructure notes, playbooks
```

Dependency direction: `apps/* → packages/*`. Packages never import from apps, apps never import
from each other.

## 4. Tenancy model

Data belongs to a **Project**, and a Project belongs to one **User** (`Project.ownerId`). Every
service query filters by the caller, so a client-supplied id is never proof of access. See
[ADR-0003](./adr/0003-multi-tenancy-shared-db.md) for the path to workspaces and Postgres
row-level security if you need multi-user tenants.

## 5. Invariants worth never breaking

- **Secrets never leave the vault in the clear.** Stored only encrypted (`@paca-flow-demo/crypto`),
  never in API responses, logs or job metadata ([ADR-0005](./adr/0005-token-encryption.md)).
- **Jobs are idempotent.** BullMQ retries; the same job may run twice.
- **Authenticated by default.** Routes require a session unless marked `@Public()`.
- **External input is validated at the boundary** (DTOs in the API, zod for env and payloads).

## 6. Where to look

| You want to change...       | Go to                                                                                |
| --------------------------- | ------------------------------------------------------------------------------------ |
| A table or relation         | `packages/database/prisma/schema.prisma`                                             |
| An enum or shared type      | `packages/contracts/src/enums.ts`                                                    |
| A queue name or job payload | `packages/contracts/src/queues.ts`                                                   |
| An HTTP endpoint            | `apps/api/src/modules/<name>/`                                                       |
| A background job            | `apps/worker/src/jobs/`                                                              |
| A screen                    | `apps/web/src/app/`                                                                  |
| Environment variables       | `apps/api/src/config/env.validation.ts`, `apps/worker/src/config.ts`, `.env.example` |

Step-by-step checklists for common changes are in [playbooks/](./playbooks/).
