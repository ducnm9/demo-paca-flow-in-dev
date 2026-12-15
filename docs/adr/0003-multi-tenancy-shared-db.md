# ADR-0003: Shared database, data scoped by owner

- **Status:** Accepted
- **Date:** <!-- set when you adopt it -->

## Context

Users must never see each other's data. A tenant data leak is the worst failure mode for most
products.

## Decision

**Shared database, shared schema.** Today the tenant unit is a `Project` owned by one `User`
(`Project.ownerId`). Every row of user data is reachable from a Project, and isolation is enforced
in the application layer:

1. Every service query filters by the caller (`ownerId`, or `ProjectsService.assertOwned` first).
2. A client-supplied id is never proof of authorization.
3. A record that is missing and a record owned by someone else both return `404`, so ids cannot
   be probed.

## Path to multi-user tenants

When several users must share data, introduce a `Workspace` (or `Organization`) with
memberships, put `workspaceId` on every tenant-owned row, scope queries by resolved membership,
and add **PostgreSQL Row-Level Security** as defense in depth (raw SQL migrations, a per-request
tenant setting on the connection). Write that as a new ADR when you do it.

## Consequences

- ✅ One database to operate, back up and migrate.
- ⚠ Isolation depends on every query being scoped; review and tests must check it.
- ⚠ No database-level backstop until RLS is added.

## Alternatives considered

- **Database-per-tenant / schema-per-tenant**: rejected for now; operationally heavy.
