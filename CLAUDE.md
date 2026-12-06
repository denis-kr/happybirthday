# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

Package manager is **pnpm**.

```bash
docker compose up -d          # start Postgres 17 (required to run the app or e2e tests)
pnpm start:dev                # run app in watch mode (port $PORT, default 3000)
pnpm build                    # nest build -> dist/
pnpm lint                     # oxlint --type-aware on src/ and test/
pnpm format                   # prettier (single quotes, trailing commas)

pnpm test                     # unit tests (vitest, **/*.spec.ts)
pnpm test src/people/people.service.spec.ts   # single file
pnpm test -t "throws NotFoundException"       # single test by name
pnpm test:e2e                 # e2e tests (**/*.e2e-spec.ts) — needs a live DB
```

## Environment

Config is loaded from `.env` by a global `ConfigModule` with a Joi schema in `src/app.module.ts`. The app **refuses to start** unless these are set:

- `POSTGRES_HOST`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` (`POSTGRES_PORT` defaults to 5432; `docker-compose.yml` defaults: postgres/postgres@localhost:5432/happybirthday)
- `RESEND_API_KEY`, `MAIL_FROM` — outgoing email via Resend
- `CLAUDE_API_KEY` — required by the schema, currently only read in `PeopleService.getAll`
- `APP_URL` (optional, default `http://localhost:3000`) — the frontend's URL: base for magic links, and its origin is trusted for cookie-carrying cross-origin requests (`session.trustedOrigins` and `enableCsrfProtection`)

Read config with `ConfigService.getOrThrow`. When adding a new env var, add it to the Joi schema.

## Architecture

NestJS 12 + TypeORM (Postgres) REST API, one Nest module per resource under `src/<resource>/` (controller, service, `entities/`, `dto/`, co-located `*.spec.ts`).

- **ESM project** (`"type": "module"`, `module: nodenext`): relative imports must use the `.js` extension (e.g. `./people.service.js`). `main.ts` uses top-level `await`.
- **TypeORM** is configured in `src/app.module.ts` with `autoLoadEntities: true` and `synchronize: true` — entities register via `TypeOrmModule.forFeature([...])` in their module, and the schema is auto-synced (no migrations).
- **Authentication is on by default**: `AuthenticationModule` (`@nestjs/authentication`) registers a global guard, so every route returns 401 without a session unless marked `@Public()`. Get the user with `@CurrentUser()` / `@CurrentUser('id')` — never take a `userId` from the request. The user type is declared in `src/auth/authentication.types.ts`.
- **Global setup in `src/app.setup.ts`** (`configureApp`, used by `main.ts` and the e2e tests): `enableCsrfProtection` (cross-site state-changing requests → 403), `ValidationPipe` with `whitelist`, `forbidNonWhitelisted`, and `transform` (unknown body fields → 400); `HttpExceptionFilter` (`src/common/filters/`) adds a `timestamp` to every HTTP error body. In `main.ts` only: Swagger UI is served at `/api` (title still says "Iluvcoffee" from the tutorial).
- DTOs use class-validator; update DTOs are `PartialType(CreateDto)` from `@nestjs/mapped-types`. Shared DTOs live in `src/common/dto/`.
- Route `:id` params are UUIDs validated with `ParseUUIDPipe`; entities use `@PrimaryGeneratedColumn('uuid')`.
- Services throw `NotFoundException` for missing records. `deleteById` restores the `id` on the returned entity because TypeORM's `remove` clears it.
- Race-safe writes are done in SQL rather than check-then-act: single-statement `DELETE ... RETURNING` for token consumption, `INSERT ... ON CONFLICT DO NOTHING` (`.orIgnore()`) for find-or-create, and catching Postgres FK violation `23503` as a fallback.

Modules:
- `people` — CRUD on `Person` (`birthday` stored as Postgres `date`, string `YYYY-MM-DD`; `hobbies` is `text[]`). Every person belongs to a `User` (`userId`, `ON DELETE CASCADE`). Every service method takes the signed-in `userId` first and filters by it; another user's person is a 404. `userId` is not in the DTOs. Its DTOs are named `CreateCoffeeDto`/`UpdateCoffeeDto` (leftover tutorial naming) — they are the Person DTOs.
- `users` — `User` (`email` unique, `name` nullable). Users are created only by magic-link sign-in. `GET /me` returns the signed-in user. Exports `UsersService` (`findById`, `findOrCreateByEmail`).
- `auth` — passwordless magic-link sign-in; no separate registration.
  - `POST /auth/magic-link` `{ email }` → always 202 (doesn't reveal whether the email exists). Email is trimmed/lowercased in the DTO.
  - Token is `randomBytes(32)` base64url (43 chars, validated by `MAGIC_LINK_TOKEN_PATTERN`); only its sha256 hash is stored in `MagicLink`. One row per email (upsert), 15-minute TTL. Link is `${APP_URL}/sign-in/magic?token=...`.
  - `POST /auth/verify` `{ token }` consumes the token atomically, finds-or-creates the user, and signs the browser in with `SignInService.signIn()`: 200 with the user, plus an HttpOnly `__Host-sid` session cookie. `POST /auth/sign-out` → 204 (idempotent).
  - Sessions are server-side, in the `session` table via `TypeOrmSessionStore` (registered with `AuthenticationStorage`); 30-day absolute / 7-day idle lifetime (in `app.module.ts`). `SessionAuth` loads the user on every request, so deleting a user ends their sessions.
- `mail` — `MailService` wraps the Resend client (injected via the `RESEND_CLIENT` symbol token); send failures are logged and rethrown as `ServiceUnavailableException` (503).

## Testing conventions

- Vitest with `globals: true` (use `vi`, `describe`, `it` without imports); `vite-tsconfig-paths` resolves tsconfig aliases.
- Unit tests build a `Test.createTestingModule` and mock dependencies with plain objects of `vi.fn()`: services mock the repository via `{ provide: getRepositoryToken(Entity), useValue: repo }`; controllers mock the service; `ConfigService` and `RESEND_CLIENT` are mocked the same way. Call `vi.resetAllMocks()` in `beforeEach`.
- DTO validation has its own specs (e.g. `src/auth/dto/*.spec.ts`) using `plainToInstance` + `validate`.
- `test.http` at the repo root has manual HTTP requests for the endpoints.
- E2E tests run against the live DB and load `.env` (`test/test-env.ts`). `test/auth.e2e-spec.ts` runs the real app (via `configureApp`) with `MailService` overridden to capture links, signs in through the real routes, and deletes its throwaway users. `test/typeorm-session.store.e2e-spec.ts` runs the package's `authenticationStoreContract` in a throwaway schema.
- `test/app.e2e-spec.ts` is the unmodified Nest starter (expects `GET /` → "Hello World!") and will fail — there is no root controller.
- Lint rule `typescript/no-floating-promises` is an error: always `await` or return promises.
