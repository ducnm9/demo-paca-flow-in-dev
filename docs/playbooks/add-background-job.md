# Add a background job

Decision: [ADR-0002](../adr/0002-bullmq-over-temporal.md) (BullMQ, no workflow engine).
Reference implementation, end to end:

| Side              | File                                                                              |
| ----------------- | --------------------------------------------------------------------------------- |
| Contract          | `packages/contracts/src/queues.ts` (`QUEUE.MEDIA_PROCESS`, `MediaProcessJobData`) |
| Producer (API)    | `apps/api/src/queue/media-queue.service.ts`, called from `media.service.ts`       |
| Consumer (worker) | `apps/worker/src/jobs/media-process.ts`, wired in `apps/worker/src/index.ts`      |

## 1. Contract

In `packages/contracts/src/queues.ts`, add the queue name to `QUEUE` and an interface for the
payload. Keep payloads to ids and small values: the job re-reads everything else from Postgres.
Never put secrets in a payload; Redis stores it in plain text.

## 2. Consumer (worker)

1. Create `apps/worker/src/jobs/<name>.ts` exporting `async function process<Name>(...)`.
2. Make it **idempotent**. BullMQ retries on failure and a job can run twice. Check current state
   first and return early when the work is already done (see the `syncStatus` check in
   `media-process.ts`).
3. Throw to retry; return normally when there is nothing to do. Record a terminal failure on the
   row (for example a status and an error message) so the UI can show it.
4. Stream large files; never buffer whole files in memory.
5. Wire it in `apps/worker/src/index.ts`: a `new Worker<Payload>(QUEUE.X, handler, { connection,
concurrency: config.WORKER_CONCURRENCY })`, a `failed` listener, and add it to the
   `Promise.allSettled` list in `shutdown`.

Periodic work (no queue) follows `jobs/purge.ts`: a `start<Name>Sweep()` that returns a timer,
cleared in `shutdown`.

## 3. Producer

- From the API: add a service in `apps/api/src/queue/` modelled on `media-queue.service.ts`, export
  it from `queue.module.ts`, and import `QueueModule` in the module that enqueues.
- From the worker (follow-up jobs): add a `Queue` to `apps/worker/src/queues.ts`.
- Job options: set a deterministic `jobId` (`<name>-<entityId>`) so a duplicate is ignored
  **while the first one is still queued** (after completion, `removeOnComplete` deletes it and the
  same id can run again, which is why the consumer must be idempotent), plus `attempts`,
  exponential `backoff`, `removeOnComplete: true`, and `removeOnFail: <n>`.
  **Do not use `:` in a jobId**: BullMQ 5 throws `Custom Id cannot contain :` (it only allows
  ids with exactly three `:`-separated parts, reserved for repeatable jobs). Integer-only ids are
  rejected too.
- Enqueue **after** the database write commits, so the worker sees the row.

## 4. Config

New settings go through [add-env-var.md](add-env-var.md) (the worker has its own zod schema in
`apps/worker/src/config.ts`).

## Verify

```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm build
```

With `docker compose up -d postgres redis` and `pnpm dev`, trigger the producer and check the
worker log for your job's `done` line. Run it twice for the same entity and confirm the second
run is a no-op.
