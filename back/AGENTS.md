# AGENTS.md — LastCall Backend (`back/`)

## Stack & Conventions

- **Runtime**: NestJS 12, TypeScript 6, Node.js 24, ESM (`"type": "module"`).
- **Database**: PostgreSQL 17 with Prisma ORM 6 (`prisma/schema.prisma` + forward-only SQL migrations in `prisma/migrations/`).
- **Currency**: Turkish Lira (`₺ TRY`) stored as integer **kuruş** (`1 ₺ = 100 kuruş`).
- **ESM Rules**:
  - Every relative import in `src/` and `test/` MUST end in `.js`.
  - `__dirname` does not exist; use `import.meta.dirname`.
  - Never use `import type` for constructor-injected NestJS providers (`PrismaService`, `ConfigService`, etc.).
- **Testing**: Vitest (`npm test` for unit tests in `src/**/*.spec.ts`, `npm run test:e2e` for real PostgreSQL 17 Supertest E2E in `test/app.e2e-spec.ts`). Use `vi.fn()`, not `jest.fn()`.
- **Linting**: Oxlint type-aware static analysis (`npm run lint`).

## Module Layout

- `src/main.ts` — Bootstraps Express app on `PORT` (default `3001`), configures structured JSON logging with sensitive-field redaction and opt-in `TRUST_PROXY`.
- `src/app.setup.ts` — Global `api/v1` prefix (excluding `/health`), strict CORS (no wildcard with credentials), global `ValidationPipe`, `AllExceptionsFilter`, `RequestLoggingInterceptor`, and Swagger at `/api/docs`.
- `src/auth/` — Customer & Partner registration (public `ADMIN` rejected), login, logout, `/me`, timing-safe `scrypt` password hashing, HttpOnly JWT cookie synchronized with `JWT_EXPIRES_IN`, and rate limiting.
- `src/businesses/` — Public cities, DB-aggregated Partner dashboard KPIs, and business profile updates.
- `src/offers/` — Public discovery with DB-level `discountBasisPoints` sorting, `/api/v1/offers/stats`, owner-only visibility for `DRAFT`/`PAUSED`/`ARCHIVED`, and row-locked (`FOR UPDATE`) offer edits.
- `src/reservations/` — Row-locked transactional reservations with historical unit price snapshots, counter pickup-code verification (`POST /api/v1/reservations/verify-pickup`), customer cancellation with stock restoration, atomic `EXPIRED` lifecycle sweep, and server-side pagination.
- `src/prisma/` — `PrismaService` (using unified URL-encoded env config) and opt-in `DatabaseBootstrapService` reading validated `prisma/initial-partners.json`.
- `src/health/` — `GET /health` PostgreSQL liveness check.
- `src/common/` — Guards (`JwtAuthGuard`, `RolesGuard`, `RateLimitGuard`), decorators, security & database env validators, `IsImageSource` validator, logging interceptor, and exception filter.

## Scope & Rules

- Do not add observability platforms, telemetry agents, `/metrics`, or deployment automation in this phase.
- Never rewrite already-applied Prisma migrations; always create forward-only migrations.
- Never log passwords, tokens, cookies, JWT secrets, full query strings, or plaintext pickup codes.
