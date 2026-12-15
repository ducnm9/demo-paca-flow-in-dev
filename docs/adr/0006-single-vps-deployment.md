# ADR-0006: Single-VPS deployment to start

- **Status:** Accepted
- **Date:** <!-- set when you adopt it -->
- Full spec: [docs/infrastructure.md](../infrastructure.md)

## Context

A new product starts with low traffic and a tight budget. One small server (2 vCPU / 4 GB) is
enough if the services are disciplined about memory.

## Decision

Deploy everything to **one VPS with Docker Compose**, fronted by **Caddy** (automatic TLS):
`web`, `api`, `worker`, `postgres`, `redis`. Files go to **Cloudflare R2** (or the server disk for
small deployments) and encrypted database backups go to a separate bucket. The secret-encryption
master key is a Docker secret (no cloud KMS at this size). Auth is custom NestJS with signed
session cookies.

Operating rules that make 4 GB work: build images **off-box** (CI), no heavy media processing
on-box, **stream** files, worker concurrency 1-2, a `mem_limit` per service, and **mandatory swap**
(2-4 GB).

## Consequences

- ✅ Lowest cost and one `docker compose up`.
- ✅ API and worker are already separate processes, so scaling out later is configuration.
- ⚠ Thin headroom; the operating rules are load-bearing.
- ⚠ No high availability or zero-downtime deploys; a server failure means downtime until restore.

## Alternatives considered

- **Managed database, Redis, storage and KMS**: deferred on cost; revisit at the first scale-up
  trigger in infrastructure.md.
