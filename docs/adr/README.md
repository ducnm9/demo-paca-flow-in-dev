# Architecture Decision Records

One file per decision: `NNNN-short-title.md`, numbered in order, never renumbered. Each records
the context, the decision, its consequences and the alternatives considered.

The records here are the template's starting decisions. When you adopt the template, set their
dates, edit what does not fit your product, and add new ones as you decide things. To reverse a
decision, add a new ADR that supersedes the old one and mark the old one `Superseded by ADR-NNNN`.

| ADR                                     | Decision                                            |
| --------------------------------------- | --------------------------------------------------- |
| [0001](0001-modular-monolith.md)        | Modular monolith, separate API and worker processes |
| [0002](0002-bullmq-over-temporal.md)    | BullMQ for background jobs                          |
| [0003](0003-multi-tenancy-shared-db.md) | Shared database, data scoped by owner               |
| [0005](0005-token-encryption.md)        | Stored secrets encrypted at rest                    |
| [0006](0006-single-vps-deployment.md)   | Single-VPS deployment to start                      |

Number 0004 is unused (it was project-specific in the source codebase). Start new records at 0007.
