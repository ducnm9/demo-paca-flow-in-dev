# Paca Flow Demo — Infrastructure & Deployment (v1: single VPS)

> Starting-point decisions. Rationale: [ADR-0006](./adr/0006-single-vps-deployment.md).
> Update the numbers to match your real box, and revisit when the scale-up triggers below hit.

## 1. Target and constraints

| Item              | Decision                                                                                              |
| ----------------- | ----------------------------------------------------------------------------------------------------- |
| Deployment        | **Single VPS**, Docker Compose, Caddy for TLS                                                         |
| VPS size          | **2 vCPU / 4 GB RAM**, plus **2-4 GB swap** (mandatory)                                               |
| File storage      | Cloudflare R2 (S3-compatible), or the server disk (`STORAGE_PROVIDER=local`)                          |
| Secret encryption | AES-256-GCM envelope; master key as a Docker secret (no cloud KMS)                                    |
| Auth              | Custom NestJS: argon2 password hashes, signed httpOnly session cookie, revocable via `sessionVersion` |
| DB access         | Direct Postgres connections, no PgBouncer yet                                                         |
| Backup            | Nightly `pg_dump` to a separate bucket, encrypted, N-day retention                                    |

## 2. Working within 2 vCPU / 4 GB

All roles share one small box. It works only with these rules; ignoring them means OOM kills.

### Memory budget (steady state)

| Component                | Cap     | Notes                                                                      |
| ------------------------ | ------- | -------------------------------------------------------------------------- |
| PostgreSQL 16            | ~500 MB | `shared_buffers=256MB`, `work_mem=8MB`, `max_connections=50`               |
| Redis                    | ~300 MB | `maxmemory 256mb`, `maxmemory-policy noeviction` (never drop jobs), AOF on |
| API (NestJS)             | ~350 MB |                                                                            |
| Worker (BullMQ)          | ~450 MB | concurrency 1-2, stream files, no transcoding                              |
| Web (Next.js standalone) | ~250 MB | production build                                                           |
| Caddy                    | ~40 MB  |                                                                            |

About 1.9 GB active. The rest is page cache and headroom; swap absorbs GC and upload spikes.

### Rules at this size

1. **Do not build images on the VPS.** A Next.js production build can OOM a 4 GB box. Build in
   CI (or a bigger machine) and deploy the images.
2. **No heavy media processing on-box** (for example video transcoding). Use a managed service
   or a separate machine.
3. **Stream files, never buffer whole files in RAM.**
4. **Keep worker concurrency low (1-2).**
5. **Swap is mandatory**, plus a `mem_limit` per container so one runaway process cannot take
   the box down (already set in `docker-compose.yml`).

## 3. Topology

```
                     ┌──────────── VPS (2 vCPU / 4 GB + swap) ────────────┐
Internet ──443──▶ Caddy │  app.example.com      ─▶ web (Next.js)           │
         (auto TLS)     │  app.example.com/api  ─▶ api (NestJS)            │
                        │                          │                       │
                        │   worker (BullMQ) ───────┤                       │
                        │        │                 │                       │
                        │     Redis (AOF)     Postgres 16 (volume)         │
                        └────────┬───────────────────────┬────────────────┘
                                 │ files                  │ nightly pg_dump (encrypted)
                                 ▼                        ▼
                          Cloudflare R2  ◀────────  R2 (backups bucket)
```

Routing: single domain, `/api/*` goes to api, everything else to web (see `Caddyfile`).

## 4. Secrets and encryption (no KMS)

- Master key: 32 random bytes, injected as a **Docker secret** or a `chmod 600` file, referenced
  by `TOKEN_ENCRYPTION_KEY`. Never in the image, never in git.
- The app does envelope encryption (`packages/crypto`): a per-secret data key wrapped by the
  master key. Only ciphertext is stored in the database.
- Rotation: write a re-encrypt job that reads with the old key and writes with the new one
  before you need it. Upgrade path: Vault transit or a cloud KMS when you go multi-node.

## 5. Backups and operations

- **Postgres:** nightly `pg_dump -Fc`, encrypted (age or gpg), uploaded to a backups bucket.
  Keep 7 daily and 4 weekly. **Test a restore before go-live.**
- **Redis:** AOF with `appendfsync everysec`. Queue jobs are recoverable, but Postgres is the
  source of truth.
- **Observability:** structured JSON logs with secrets redacted (see `apps/worker/src/logger.ts`).
  Add OpenTelemetry when you need traces.
- **Updates:** `docker compose pull && docker compose up -d`.

## 6. Scale-up triggers

Leave the single VPS when you see sustained RAM pressure or swap thrash, OOM kills, a worker
that cannot keep up, or a need for zero-downtime deploys or HA.

Cheapest moves first: (1) a bigger VPS, (2) managed Postgres, (3) managed Redis, (4) the worker
on its own box, (5) PgBouncer. The API and worker are already separate processes, so these are
configuration changes, not rewrites.
