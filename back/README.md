# LastCall Backend (`back/`)

NestJS 12 (ESM) + Prisma 6 + PostgreSQL 17 REST API for the **LastCall** Turkish food surplus marketplace (`₺ TRY`, stored in integer **kuruş**, `1 ₺ = 100 kuruş`).

## Key Modules

- **Auth (`/api/v1/auth`)**: Customer and Partner registration, login, logout, `/me`, HttpOnly JWT cookies synchronized with `JWT_EXPIRES_IN`, `scrypt` password hashing, bounded single-instance in-memory rate limiting (`10,000` active buckets max), and fail-fast `JWT_SECRET` validation.
- **Businesses (`/api/v1/businesses`)**: Public city list, DB-aggregated Partner dashboard KPIs & recent 6 reservations (`GET /me`), and business profile updates (`PATCH /me`).
- **Offers (`/api/v1/offers`)**: Paginated public discovery with PostgreSQL-level `discountBasisPoints` sorting, live marketplace stats (`GET /stats`), private visibility enforcement (`DRAFT`, `PAUSED`, `ARCHIVED` hidden from non-owners), and `SELECT ... FOR UPDATE` row-locked updates & status transitions.
- **Reservations (`/api/v1/reservations`)**: Row-locked transactional stock decrements, historical unit price snapshots (`originalUnitPriceKurus`, `discountedUnitPriceKurus`), genuine counter pickup verification (`POST /verify-pickup` enforcing `pickupStartAt <= currentTime < pickupEndAt`, `LC-XXXXXX` normalization & anti-enumeration), automatic & on-demand `EXPIRED` lifecycle transitions, and paginated customer/partner listings.
- **Health (`/health`)**: PostgreSQL connectivity liveness probe.
- **Swagger / OpenAPI**: Served at `/api/docs`.

## Scripts

All Prisma scripts automatically load the repository-root `.env` and construct a URL-encoded `DATABASE_URL` via `scripts/prisma-env.mjs`.

```bash
# Clean reproducible install (Node 24 / npm 11)
npm ci

# Local embedded PostgreSQL 17 helper (reads root .env)
npm run db:local                 # start cluster in back/.local-pgdata
node scripts/local-pg.mjs status # check running status
node scripts/local-pg.mjs stop   # stop cluster cleanly

# Prisma client & forward-only migrations
npm run prisma:generate
npm run prisma:migrate:deploy
npm run prisma:migrate:status

# Optional: extend expired demo offer pickup windows without resetting user data
npm run demo:refresh-windows

# Run API
npm run start:dev                # watch mode on PORT (default 3001)
npm run build                    # compile TypeScript to dist/
npm run start:prod               # run compiled dist/main.js

# Quality & tests
npm run lint                     # oxlint --type-aware src/ test/
npm test                         # Vitest unit tests
npm run test:e2e                 # Supertest E2E suite against real PostgreSQL 17
```
