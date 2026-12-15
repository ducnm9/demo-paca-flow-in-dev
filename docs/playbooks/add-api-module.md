# Add an API module

Reference implementations: `apps/api/src/modules/projects/` (simple CRUD) and
`apps/api/src/modules/media/` (storage, public signed routes, enqueueing a job).
Decision behind the boundaries: [ADR-0001](../adr/0001-modular-monolith.md).

## 1. Create the folder

```
apps/api/src/modules/<name>/
  <name>.module.ts
  <name>.controller.ts
  <name>.service.ts
  dto/<verb>-<name>.dto.ts
```

## 2. DTOs (`dto/`)

- Plain classes with `class-validator` decorators and `!` on required fields.
- The global `ValidationPipe` uses `whitelist` and `forbidNonWhitelisted`, so a field with no
  decorator is rejected. Every accepted field needs at least one decorator.
- Nested objects need `@ValidateNested()` and `@Type(() => Child)`.
- Bound every string with `@MaxLength` and every array with a size limit.

## 3. Service

- Inject `PrismaService` (`../../prisma/prisma.service`). Return Prisma results or plain objects.
- **Scope every query by the caller.** Take `ownerId` as the first argument and filter on it, or
  call `ProjectsService.assertOwned(ownerId, projectId)` first. A client-supplied id is never proof
  of access. A missing or foreign record both throw `NotFoundException` so ids cannot be probed.
- Never `select` secret columns (`*Encrypted`, ADR-0005) or internal fields into a response.
  Use an explicit `select` (see `SAFE_SELECT` and `toDto` in `media.service.ts`).
- Throw Nest exceptions (`NotFoundException`, `BadRequestException`), not `Error`.
- Put pure calculation in a separate file (for example `<name>.calc.ts`, or `common/slug.ts`) so
  it can be unit-tested without Nest.

## 4. Controller

- Decorate with `@ApiTags('<name>')` and `@Controller()`. Routes are authenticated by default.
  Add `@Public()` only for routes that must be open (login, webhooks, signed media links).
- Get the user with `@CurrentUser() user: AuthUser`; pass `user.id` to the service.
- Validate path ids with `ParseUUIDPipe`.
- Keep it thin: parse input, call the service, return. No Prisma calls here.
- The global prefix is `api/v1`; do not repeat it in `@Controller()`.
- Tighten rate limits on sensitive routes with `@Throttle` (see the `auth` controller).

## 5. Module and registration

```ts
@Module({
  imports: [ProjectsModule], // only modules whose exported services you call
  controllers: [XController],
  providers: [XService],
  exports: [XService], // export only what other modules need
})
export class XModule {}
```

Add `XModule` to `imports` in `apps/api/src/app.module.ts`.

Another module's data is reached through its **exported service**, never by querying its tables.
If you need data owned by module `Y`, add a method to `YService`, export it, import `YModule`.

## 6. Web, contracts, tests

- Response shapes the web app consumes: add the type to `apps/web/src/lib/types.ts` (see
  [add-web-feature.md](add-web-feature.md)).
- Enums or interfaces shared by api and worker go in `packages/contracts`.
- Add `<name>.service.spec.ts` or `<name>.calc.spec.ts` for new logic. Vitest, next to the source.
  Example: `apps/api/src/common/slug.spec.ts`.
- Background work: [add-background-job.md](add-background-job.md).
- New env vars: [add-env-var.md](add-env-var.md). New tables: [change-database-schema.md](change-database-schema.md).

## Verify

```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm build
```

With the stack running (`docker compose up -d postgres redis`, `pnpm dev`), open
`http://localhost:4000/api/docs` and call the new routes. Confirm a request from a **different**
user gets 404, not 403 or data.
