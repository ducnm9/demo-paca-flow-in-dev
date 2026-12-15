# ADR-0001: Modular monolith first, split API and Worker processes

- **Status:** Accepted
- **Date:** <!-- set when you adopt it -->

## Context

A new product has several domains that are still changing, and a small team. We need fast
iteration and clear boundaries before any operational complexity.

## Decision

Build a **modular monolith**: one codebase and shared contracts, with module boundaries under
`apps/api/src/modules/*`. Run the HTTP API and the background Worker as **separate processes**
that share packages, so background load can scale without scaling the API.

## Consequences

- ✅ Low operational cost; one repository, one deploy pipeline, a few runtime roles.
- ✅ Module boundaries make a later service extraction cheap if it is ever needed.
- ✅ The worker scales independently of the API.
- ⚠ Boundaries are enforced by discipline and review, not by the network: modules call each
  other's exported services and never read another module's tables directly.
- ⚠ A shared database couples modules at the data layer.

## Alternatives considered

- **Microservices from day one**: rejected; high operational overhead before the domain is stable.
