# @paca-flow-demo/worker

BullMQ background worker. No HTTP surface; it consumes Redis queues and runs periodic sweeps.

```bash
pnpm --filter @paca-flow-demo/worker dev   # needs Postgres + Redis
```

## What runs

| Name            | Kind                              | File                        | Does                                                                                |
| --------------- | --------------------------------- | --------------------------- | ----------------------------------------------------------------------------------- |
| `media-process` | queue consumer                    | `src/jobs/media-process.ts` | Example job after an upload; stamps `metadata.processedAt`. Replace with real work. |
| purge sweep     | hourly timer (LOCAL storage only) | `src/jobs/purge.ts`         | Deletes files of uploads that never completed, after `LOCAL_ORPHAN_HOURS`.          |

Queue names and payload types are in `packages/contracts/src/queues.ts`, shared with the API
producer. Consumers are wired in `src/index.ts`, which also handles graceful shutdown.

## Rules for jobs

- **Idempotent:** BullMQ retries failed jobs and the same job can run twice.
- **Re-read state** from Postgres; the payload carries only ids.
- **Stream** large files; never buffer them in memory.
- **Low concurrency** (`WORKER_CONCURRENCY`, default 2): the target host is small.
- Log with `src/logger.ts` (JSON, redacts keys that look like secrets).

To add a job, follow [docs/playbooks/add-background-job.md](../../docs/playbooks/add-background-job.md).
