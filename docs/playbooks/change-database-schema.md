# Change the database schema

Files: `packages/database/prisma/schema.prisma`, `packages/database/prisma/migrations/`.
The template ships one migration, `<timestamp>_init`, for `User`, `Project` and `MediaAsset`.
When you replace the example domain in a brand-new project (no deployed database yet), you may
delete `MediaAsset` and regenerate `init`; once any environment has applied a migration, only add
new ones.

## Rules

- Never edit a migration that has been applied or committed. Add a new one.
- Never run `prisma migrate reset`, drop a table or column, or rewrite data without explicit
  approval from the user. Prefer additive changes.
- Tenant/owner-scoped tables carry the owning key (`projectId`, and `ownerId` through `Project`).
  New tables that hold user data must be reachable from an owner for scoping.
- Tokens and secrets are stored only as encrypted columns (ADR-0005). Name them `*Encrypted`.

## Steps

1. Edit `packages/database/prisma/schema.prisma`. Add `@@index` for columns used in `where`.
2. Start local Postgres: `docker compose up -d postgres`.
3. Create the migration (needs a name):

   ```bash
   pnpm --filter @paca-flow-demo/database migrate:dev --name <short_snake_case>
   ```

   This creates `migrations/<timestamp>_<name>/migration.sql` and regenerates the client.

4. **Read the generated SQL.** Look for `DROP`, `ALTER ... TYPE`, and `NOT NULL` columns added
   to tables with rows. For a new required column on an existing table, add it nullable or with a
   default, backfill, then tighten in a later migration.
5. If you changed an enum, update it in **three** places so they stay in lock-step:
   - `packages/database/prisma/schema.prisma`
   - `packages/contracts/src/enums.ts`
   - `apps/web/src/lib/types.ts` (hand-copied union types)
6. Update `packages/database/prisma/seed.ts` if the seed touches the changed models.
7. Run `pnpm db:generate` so every workspace sees the new client types.

## Deploy

Migrations run in production with `migrate:deploy` (see `docs/deploy-vps.md`), never `migrate dev`:

```bash
docker compose run --rm api pnpm --filter @paca-flow-demo/database migrate:deploy
```

Take a backup first for any migration that changes or removes existing data.

## Verify

```bash
pnpm db:generate && pnpm typecheck && pnpm lint && pnpm test && pnpm build
```

Then confirm the migration applies from scratch on an empty local database (use a throwaway
database name, not the one holding your data).
