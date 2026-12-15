# Add or change an environment variable

The apps must fail fast on invalid config, and `.env.example` must show every variable.
Do the whole checklist in one change.

Never open, print or copy the real `.env`. Work from `.env.example` and the zod schemas.

## Checklist

1. **API schema**: add to `envSchema` in `apps/api/src/config/env.validation.ts`.
   - Required in all environments: `z.string()`. Optional feature: `.optional()`.
   - Defaults: `.default(...)`. Numbers: `z.coerce.number().int().positive()`.
   - Needed only in production: add a rule to `productionIssues()` in the same file.
2. **Worker schema**: if the worker reads it, add it to `schema` in `apps/worker/src/config.ts`.
   The two schemas are separate. Shared variables (for example `DATABASE_URL`, `REDIS_URL`,
   `TOKEN_ENCRYPTION_KEY`, `AUTH_SECRET`) must be declared in both.
3. **`.env.example`**: add the variable with a comment and a placeholder or safe local default.
   Never put a real secret here. Group it under the existing `# ---` section headers.
4. **Docker Compose**: services load the whole file through `env_file: [.env]`, so a new variable
   reaches `api`, `worker` and `web` automatically. Add it to `docker-compose.yml` `environment:`
   only when the container needs a value that differs from `.env` (for example `UPLOAD_DIR`).
5. **Browser-visible variables** (`NEXT_PUBLIC_*`): these are inlined at build time. Add an `ARG`
   and `ENV` in `apps/web/Dockerfile` and a `build.args` entry in `docker-compose.yml`, and tell
   the user the web image must be rebuilt.
6. **Docs**: if deployers must set it, add it to `docs/deploy-vps.md` or `docs/infrastructure.md`.
7. **Secrets**: a secret must not be logged, returned from an endpoint, or written to job metadata.
   Read it from `ConfigService` (api) or `config` (worker), not `process.env` scattered in code.

## Reading it in code

- API: inject `ConfigService` and call `config.get<string>('NAME')`.
- Worker: `import { config } from '../config'` and use `config.NAME` (typed).
- `packages/*` read `process.env` only where unavoidable (`packages/crypto` does this for
  `TOKEN_ENCRYPTION_KEY`); document it in the package.

## Verify

```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm build
```

Then start the app with the variable missing (when required) and confirm it exits with a clear
validation error instead of running half-configured.
