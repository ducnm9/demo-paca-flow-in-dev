# ADR-0002: BullMQ for background jobs (defer a workflow engine)

- **Status:** Accepted
- **Date:** <!-- set when you adopt it -->

## Context

The product needs background jobs: delayed and scheduled work, retries with backoff, rate
limiting, and a place for failed jobs. A durable workflow engine (Temporal and similar) handles
long-running multi-step workflows, at a real operational and conceptual cost.

## Decision

Use **Redis + BullMQ**. It covers queues, retries with backoff, delayed jobs, rate limits and
failed-job retention. Queue names and payload types live in `packages/contracts/src/queues.ts`.

Long-running business processes (approvals, multi-day flows) are modelled as state in Postgres,
advanced by jobs, rather than as engine workflows.

## Consequences

- ✅ Minimal new infrastructure (Redis is needed anyway).
- ✅ Simple mental model: a job is a function of a payload; state lives in the database.
- ⚠ Jobs must be idempotent because BullMQ retries them.
- ⚠ Multi-step durable workflows need explicit state in the database.

## Trigger to reconsider

Workflows that span days, need compensation, or must survive process restarts mid-step.
