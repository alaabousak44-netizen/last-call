# Final Application Hardening, Testing & Acceptance Report — ElaaProject (LastCall)

**Generated:** 2026-12-20  
**Repository:** https://github.com/Farouk-MY/ElaaProject  
**Workspace:** `c:\Users\MSI\Desktop\DEV\project`  
**Base Commit:** `4f8036c0683a773ad3da7671b59c277cafe373fa` (branch `docker`)  

---

## A. Executive Summary

- **Overall Result:** **PASS WITH LIMITATIONS**
- **Ready to Begin DevOps Phase:** **Yes — READY WITH LIMITATIONS** (all critical application logic, security, database, pagination, build, and isolated Docker checks passed with zero critical blockers; non-critical architectural and historical limitations are explicitly documented in Section G).
- **Remaining Critical Blockers:** **None.**
- **Summary of Hardening Completed in This Pass:**
  1. Enforced strict pickup-window bounds (`pickupStartAt <= currentTime < pickupEndAt`) in `ReservationsService.verifyPickupByCode()`, both in service validation and inside the atomic PostgreSQL `UPDATE` guard, with deterministic clock-controlled unit and real PostgreSQL 17 E2E tests covering all 9 boundary, authorization, and concurrency cases.
  2. Changed `.env.example` default to `DB_BOOTSTRAP_PARTNERS=false` so demo partner seeding is strictly opt-in and never executes implicitly after copying `.env.example`.
  3. Hardened `DatabaseBootstrapService` and `back/scripts/refresh-demo-windows.mjs` so an existing `PARTNER` account owning a different (or unverified) business under a demo email is skipped safely with a warning and never receives demo offers or business modifications.
  4. Implemented complete server-side pagination with filter-change page resets, out-of-range page clamping, duplicate-ID guards, and `401` session-expiration handling across Partner Studio Offers (`/partner`), Customer Dashboard Active Reservations (`/dashboard`), Partner Reservations, and Explore Offers (`/offers`).
  5. Bounded the single-instance in-memory `RateLimitGuard` (`10,000` max buckets with expired-first/LRU eviction and 160-character body-field truncation before `ValidationPipe`), row-locked `OffersService.updateOfferStatus` with `SELECT ... FOR UPDATE`, parameterized `docker-compose.yml` container names for safe isolated testing without disturbing existing live stacks, and fixed the Local Development directory-navigation sequence in `README.md`.

---

## B. Repository and Environment

| Item | Verified Value |
|------|----------------|
| **Git Branch** | `docker` (tracking `origin/docker`) |
| **Base Commit Hash** | `4f8036c0683a773ad3da7671b59c277cafe373fa` |
| **New Commit Created?** | No (left uncommitted per authorization boundary; no push performed) |
| **Working Tree Status** | 18 modified files + 3 untracked files (`back/src/common/guards/rate-limit.guard.spec.ts`, `front/lib/pagination.ts`, `FINAL_ACCEPTANCE_REPORT.md`) |
| **Node.js Runtime** | `v24.18.0` (matches `node:24-bookworm-slim` in Dockerfiles) |
| **npm Version** | `11.6.2` |
| **Docker Engine** | `Docker version 29.10.2, build 57d3ebd` |
| **Docker Compose** | `Docker Compose version v5.8.1` |
| **Backend Stack** | NestJS `12` (ESM), Prisma `6.19.3`, PostgreSQL `17` (`postgres:17-alpine` / `embedded-postgres` `17.12`), Vitest `4.1.12`, Supertest, Oxlint |
| **Frontend Stack** | Next.js `16.5.3` (App Router, Turbopack), React `19`, TypeScript (strict), Tailwind CSS `4`, ESLint `10`, Node 24 native test runner |

### Modified & Added Files in Working Tree
- **Modified:** `.env.example`, `docker-compose.yml`, `README.md`, `back/README.md`, `front/README.md`, `back/scripts/refresh-demo-windows.mjs`, `back/src/common/guards/rate-limit.guard.ts`, `back/src/offers/offers.service.ts`, `back/src/offers/offers.service.spec.ts`, `back/src/prisma/database-bootstrap.service.ts`, `back/src/prisma/database-bootstrap.service.spec.ts`, `back/src/reservations/reservations.service.ts`, `back/src/reservations/reservations.service.spec.ts`, `back/test/app.e2e-spec.ts`, `front/app/dashboard/page.tsx`, `front/app/partner/page.tsx`, `front/components/offers/explore-offers-client.tsx`, `front/lib/__tests__/frontend-logic.test.mts`
- **Added:** `back/src/common/guards/rate-limit.guard.spec.ts`, `front/lib/pagination.ts`, `FINAL_ACCEPTANCE_REPORT.md`

---

## C. Changes Made

| File / Path | Previous Problem | What Changed | Why It Is Correct | Relevant Tests Added / Updated |
|---|---|---|---|---|
| `back/src/reservations/reservations.service.ts` | `verifyPickupByCode()` rejected `now >= pickupEndAt` but allowed pickup confirmation before `pickupStartAt`, both in application checks and in the atomic SQL `UPDATE`. | Added a `protected getNow(): Date` clock hook; rejected `now < existing.offer.pickupStartAt` with `400 Bad Request` (keeping status `RESERVED`); enforced `o."pickupStartAt" <= ${now} AND o."pickupEndAt" > ${now}` inside the atomic SQL `UPDATE`; added post-conflict re-read to classify races deterministically (`409` already picked up vs `400` too early/expired/cancelled). | Guarantees server-side enforcement of `pickupStartAt <= currentTime < pickupEndAt` atomically under concurrent requests and offer edits without relying on frontend validation. | `back/src/reservations/reservations.service.spec.ts` (4 new deterministic boundary/race tests); `back/test/app.e2e-spec.ts` (fixed future-window check + dedicated 9-case boundary & concurrency suite). |
| `.env.example` | Shipped with `DB_BOOTSTRAP_PARTNERS=true`, causing a clean `cp .env.example .env` setup to seed demo partners implicitly on startup. | Changed default to `DB_BOOTSTRAP_PARTNERS=false` with explicit instructions on how to enable it intentionally for local demos. | Ensures demo seeding is always an explicit opt-in operation. | `back/src/prisma/database-bootstrap.service.spec.ts` (verifies missing, `'false'`, and `'true'`); Docker acceptance pre-check verified 0 seeded users on fresh DB. |
| `back/src/prisma/database-bootstrap.service.ts` & `back/scripts/refresh-demo-windows.mjs` | When a pre-existing `PARTNER` account shared a demo email (`ON CONFLICT ("email") DO NOTHING`), bootstrap selected that user's existing `Business` regardless of business identity and attached demo offers to it. | Captured `INSERT INTO "User"` row count (`userInserted`); when `userInserted === 0`, verified that an existing `Business` exists AND matches both `partner.business.name` and `partner.business.city`. Otherwise logged a warning, incremented `partnersSkippedBusinessMismatch`, and skipped without touching business or offers. Added the identical business-identity guard to `refresh-demo-windows.mjs`. | Protects unrelated existing partner accounts, businesses, offers, inventory, pickup windows, and reservations while preserving idempotency for legitimate demo partners. | `back/src/prisma/database-bootstrap.service.spec.ts` (unrelated partner business + business-less partner + legitimate partner); `back/test/app.e2e-spec.ts` (full 5-case PostgreSQL collision & idempotency test). |
| `front/lib/pagination.ts`, `front/app/partner/page.tsx`, `front/app/dashboard/page.tsx`, `front/components/offers/explore-offers-client.tsx` | Partner Studio fetched a hardcoded `limit: 50` and filtered offer status client-side (hiding offers beyond 50); Customer Dashboard hardcoded `scope: "active", page: 1, limit: 20` with no active pagination UI; out-of-range page numbers could leave users stranded on empty pages after deletions/status updates. | Added pure pagination utilities (`clampPageToTotalPages`, `resetPageForFilterChange`, `dedupeById`, `formatPageSummary`). Converted Partner Studio Offers to server-side pagination (`limit: 10`, server `status` filter, `AbortController`, loading/error/empty states, page controls). Added independent server-side pagination (`limit: 10`) to Customer Dashboard Active Reservations. Clamped out-of-range pages on Partner Offers, Partner Reservations, Customer Active/History, and Explore Offers. Added `401` `refreshUser()` session-expiration recovery in `/dashboard` and `/partner`. | Ensures no records are silently hidden behind page 1, resets page cleanly on filter changes, prevents duplicate IDs, and keeps URL/page states valid when totals shrink. | `front/lib/__tests__/frontend-logic.test.mts` (3 new pagination test cases covering page > 1, shrinking totals, filter resets, dedupe); `back/test/app.e2e-spec.ts` (13-offer partner pagination + 12-reservation customer active pagination). |
| `back/src/common/guards/rate-limit.guard.ts` | Unbounded in-memory `Map<string, BucketEntry>` with lazy 60s cleanup and un-truncated `req.body.email` keys (running before `ValidationPipe`), allowing memory growth under arbitrary email/IP flooding. | Added per-bucket `windowMs`, capped map size at `10,000` active buckets with expired-first pruning and O(1) LRU eviction on overflow, and truncated extracted body field keys to 160 characters (`clientIp` capped at 64 chars). | Prevents unbounded heap growth on the single-instance Docker backend without adding Redis or external infrastructure in this phase. | `back/src/common/guards/rate-limit.guard.spec.ts` (new spec: 3 tests covering window enforcement, bounded eviction under flooding, and oversized key truncation). |
| `back/src/offers/offers.service.ts` | `updateOfferStatus()` read and updated an offer outside a row lock, creating a minor serialization gap against concurrent `createReservation()` calls. | Wrapped `updateOfferStatus()` in `prisma.$transaction` with `SELECT ... FROM "Offer" WHERE "id" = $1 FOR UPDATE`. | Serializes `ACTIVE <-> PAUSED/ARCHIVED/DRAFT` transitions cleanly with row-locked reservation transactions. | `back/src/offers/offers.service.spec.ts` (updated status ownership test for row-locked transaction). |
| `docker-compose.yml` | Hardcoded `container_name: lastcall-*` prevented running an isolated Compose project (`-p lastcall_acceptance`) alongside an existing running `project` stack without container-name collisions. | Parameterized names via `${LASTCALL_CONTAINER_PREFIX:-lastcall}-postgres`, `-backend`, and `-frontend`. | Preserves exact `lastcall-*` container names by default while enabling side-by-side isolated Compose test runs without touching the user's live containers or volume. | Verified via `docker compose config` (default + isolated `-p lastcall_acceptance` up/restart/down). |
| `README.md`, `back/README.md`, `front/README.md` | `README.md` Local Development section navigated `cd ../back` and then instructed `cd back` again (`back/back`), documented `DB_BOOTSTRAP_PARTNERS=true` in `.env.example`, and omitted explicit notes on single-instance rate limiting and pre-snapshot original-price backfill approximations. | Fixed Local Development steps with explicit repo-root terminal blocks, documented `DB_BOOTSTRAP_PARTNERS=false` default + opt-in instructions, documented `pickupStartAt <= currentTime < pickupEndAt`, and added a transparent **Known Limitations** section. | Enables another developer to follow the README from a clean clone without directory errors or misleading assumptions. | Manual command review and alignment check against `.env.example`, `back/package.json`, and `front/package.json`. |

---

## D. Test Execution Results

All commands below were actually executed in this workspace on **2026-12-20** and verified directly from tool output.

| Area | Exact Command | Result | Passed | Failed | Notes |
|---|---|---|---:|---:|---|
| **Backend (deps)** | `Set-Location back; npm ci` | **PASS** (exit `0`) | 1 | 0 | Clean lockfile install: 372 packages added (0 errors; see Section G for 6 CLI/dev `npm audit` notices). |
| **Database (schema)** | `Set-Location back; node scripts/prisma-env.mjs validate` | **PASS** (exit `0`) | 1 | 0 | `prisma/schema.prisma` validated cleanly against Prisma 6.19.3. |
| **Backend (Prisma gen)** | `Set-Location back; npm run prisma:generate` | **PASS** (exit `0`) | 1 | 0 | Generated Prisma Client `v6.19.3`. |
| **Backend (TypeScript)** | `Set-Location back; npx tsc --noEmit` | **PASS** (exit `0`) | 1 | 0 | Strict TypeScript check passed with 0 errors. |
| **Backend (Lint)** | `Set-Location back; npm run lint` | **PASS** (exit `0`) | 56 files | 0 | `oxlint --type-aware src/ test/`: `0 warnings and 0 errors` across 56 files (111 rules). |
| **Backend (Unit tests)** | `Set-Location back; npm test` | **PASS** (exit `0`) | 39 | 0 | Vitest `4.1.12`: 7/7 test files passed (`security.config`, `is-image-source`, `offers.service`, `password.service`, `rate-limit.guard`, `database-bootstrap.service`, `reservations.service`). |
| **Backend + Database (Integration / E2E)** | `Set-Location back; npm run test:e2e` | **PASS** (exit `0`) | 5 suites (all assertions) | 0 | Real isolated `embedded-postgres` PostgreSQL 17.12 migrated from zero (`prisma-env.mjs migrate deploy`): health, auth, rate limit, visibility, concurrency, PostgreSQL `CHECK` constraints, all 9 pickup-window boundary/concurrent cases, multi-page pagination (13 offers & 12 active reservations), and all 5 bootstrap collision/idempotency cases. *(First run failed 2/5 due to unnecessary `app.get(RateLimitGuard)` token lookup in the new test; removed unused lookup and re-ran cleanly 5/5 PASS).* |
| **Backend (Build)** | `Set-Location back; npm run build` | **PASS** (exit `0`) | 1 | 0 | `nest build` compiled cleanly to `back/dist/`. |
| **Frontend (deps)** | `Set-Location front; npm ci` | **PASS** (exit `0`) | 1 | 0 | Clean lockfile install: 353 packages added, `0 vulnerabilities`. |
| **Frontend (TypeScript)** | `Set-Location front; npx tsc --noEmit` | **PASS** (exit `0`) | 1 | 0 | Strict TypeScript check passed with 0 errors. |
| **Frontend (Lint)** | `Set-Location front; npm run lint` | **PASS** (exit `0`) | 1 | 0 | ESLint 10 + Next.js React 19 rules passed with 0 errors and 0 warnings. |
| **Frontend (Unit tests)** | `Set-Location front; npm test` | **PASS** (exit `0`) | 14 | 0 | Node 24 native test runner (`lib/__tests__/frontend-logic.test.mts`): 7/7 suites, 14/14 tests passed (redirect sanitization, URL filters, 3-state image handling, snapshots/lifecycle, TRY/kuruş & Istanbul timezone, auth error classification, pagination clamping/filter resets/dedupe). |
| **Frontend (Build)** | `Set-Location front; npm run build` | **PASS** (exit `0`) | 12 routes | 0 | Next.js `16.5.3` (Turbopack) compiled & prerendered all 12 routes cleanly. |
| **Docker (Compose config)** | `docker compose config --quiet` & `docker compose -p lastcall_acceptance --env-file <scratch>/acceptance.env config --quiet` | **PASS** (exit `0`) | 2 | 0 | Both default and isolated Compose configurations validated with exit `0`. |
| **Docker (Image builds)** | `docker compose -p lastcall_acceptance --env-file <scratch>/acceptance.env build --progress=plain backend` & `... frontend` | **PASS** (exit `0`) | 2 | 0 | Both multi-stage `node:24-bookworm-slim` images built cleanly (`EXIT_BUILD_BACK=0`, `EXIT_BUILD_FRONT=0`). |
| **Docker (Isolated runtime & persistence)** | `docker compose -p lastcall_acceptance --env-file <scratch>/acceptance.env up -d --wait`, `... restart`, `... down -v --rmi local` | **PASS** (exit `0`) | 3 containers | 0 | Isolated stack (`lastcall-acceptance-postgres/backend/frontend` on `:15432/:13001/:13000`, special chars `@#!` in `POSTGRES_PASSWORD`) reached `healthy`, survived full restart, preserved DB records, and tore down cleanly without affecting live `lastcall-*` containers or `project_lastcall_pgdata`. |
| **E2E Scenarios (Docker stack)** | `node <scratch>/verify-docker-scenarios.mjs` & `node <scratch>/verify-docker-scenarios.mjs --verify-persistence` | **PASS** (exit `0`) | 25 (pre-check + 23 scenarios + persistence) | 0 | Executed all 23 required application scenarios (Section 5 #1–23) plus `DB_BOOTSTRAP_PARTNERS=false` check (0 seeded users) and post-restart persistence check against the live isolated Docker containers. |

---

## E. Docker Verification

Executed using an isolated Compose project (`-p lastcall_acceptance`) with isolated volume (`lastcall_acceptance_lastcall_pgdata`), isolated network (`lastcall_acceptance_lastcall_network`), isolated container prefix (`lastcall-acceptance-*`), and alternate host ports (`15432`, `13001`, `13000`), leaving the user's running `project` stack (`lastcall-postgres` `:5432`, `lastcall-backend` `:3001`, `lastcall-frontend` `:3000`, volume `project_lastcall_pgdata`) untouched and continuously healthy.

| Check | Outcome | Evidence |
|---|---|---|
| **Compose config validation** | **PASS** | `docker compose config --quiet` (exit `0`) and isolated acceptance config (exit `0`). |
| **Backend image build** | **PASS** | `lastcall_acceptance-backend` built (`node:24-bookworm-slim`, `npm ci`, Prisma generate, `nest build`, `npm prune --omit=dev`, non-root `USER node`, exit `0`). |
| **Frontend image build** | **PASS** | `lastcall_acceptance-frontend` built (`node:24-bookworm-slim`, `npm ci`, standalone `next build`, non-root `USER node`, exit `0`). |
| **Clean startup & migrations** | **PASS** | `up -d --wait` exited `0`; `docker-entrypoint.sh` ran `node scripts/prisma-env.mjs migrate deploy` against fresh PostgreSQL 17 using URL-encoded special-character password (`acc_p@ss#2026_test!`). |
| **Container health checks** | **PASS** | All 3 containers reported `(healthy)`: `lastcall-acceptance-postgres`, `lastcall-acceptance-backend`, `lastcall-acceptance-frontend`. |
| **Backend reachability & DB connectivity** | **PASS** | `GET http://localhost:13001/health` returned `200 {"status":"ok","database":"up"}`; `GET http://localhost:13001/api/docs` returned `200`; backend structured JSON logs emitted cleanly. |
| **Frontend reachability** | **PASS** | `GET http://localhost:13000/`, `/offers`, and `/offers/:id` returned `200` with rendered `LastCall` HTML. |
| **Opt-in demo bootstrap check** | **PASS** | With `DB_BOOTSTRAP_PARTNERS=false`, `SELECT COUNT(*) FROM "User"` returned `0` on fresh startup. |
| **All 23 application scenarios in Docker** | **PASS** | `23/23` scenarios passed against live containers (auth, RBAC, offer CRUD/visibility, filtering/sorting, reservation/cancellation/stock, pickup before/during/after window, cross-partner/cross-customer isolation, `EXPIRED` lifecycle, price snapshot invariance, insufficient stock, 6-way concurrent oversell prevention). |
| **Container restart & persistence** | **PASS** | `docker compose -p lastcall_acceptance restart` exited `0`; all 3 containers returned to `healthy`; post-restart login, partner KPIs (`completedPickups >= 1`, `expiredReservations >= 1`, `cancelledReservations >= 1`), and picked-up reservation price snapshots persisted intact. |
| **Isolation & cleanup** | **PASS** | `docker compose -p lastcall_acceptance down -v --rmi local` exited `0`; `docker ps` and `docker volume ls` confirmed the user's `lastcall-postgres`, `lastcall-backend`, `lastcall-frontend`, and `project_lastcall_pgdata` remained `Up 10 hours (healthy)` and untouched. |

---

## F. Security and Business-Logic Review

- **JWT & Cookie Security:** `security.config.ts` enforces fail-fast validation on `JWT_SECRET` (`>= 32` chars, `>= 10` distinct characters, rejects known/placeholder secrets), never logs secrets (`ConsoleLogger` redaction list covers `password`, `passwordHash`, `authorization`, `cookie`, `token`, `jwtSecret`, `pickupCode`), synchronizes JWT expiration and HttpOnly cookie `Max-Age` from `JWT_EXPIRES_IN`, sets `httpOnly: true`, enforces `secure: true` on HTTPS production origins (`COOKIE_SECURE=false` rejected with HTTPS origins in production), and rejects wildcard `*` CORS origins.
- **Passwords & Auth Flows:** Timing-safe `scrypt` (`64`-byte derived key, `timingSafeEqual`, dummy-hash comparison for unknown emails). Public `ADMIN` registration is rejected (`400`). Login `next` redirect targets are strictly sanitized (`sanitizeRedirectPath`) against `//`, external URLs, backslashes, CRLF, and auth loops.
- **RBAC & Ownership Isolation:** `JwtAuthGuard` + `RolesGuard` enforce `CUSTOMER` and `PARTNER` separation globally. Non-`ACTIVE` offers (`DRAFT`, `PAUSED`, `ARCHIVED`) return `404` to public visitors, customers, and non-owning partners. Cross-customer cancellation returns `403`. Cross-partner offer edits/status updates return `403`. Cross-partner pickup-code verification returns a uniform `404` to prevent code enumeration, and uncollected `RESERVED` pickup codes are masked as `LC-••••••` on Partner endpoints.
- **Rate Limiting:** `RateLimitGuard` protects `/api/v1/auth/register` (`20/60s`), `/api/v1/auth/login` (`10/60s` keyed by IP + truncated email), and `/api/v1/reservations/verify-pickup` (`15/60s` keyed by user ID). In-memory storage is now bounded to `10,000` active buckets with expired-first pruning and O(1) LRU eviction; keys from `req.body` are capped at 160 chars before `ValidationPipe`.
- **Reservations, Inventory, Pickup Window & Expiration:**
  - `createReservation`, `cancelReservation`, `updateOffer`, and `updateOfferStatus` all serialize via PostgreSQL row-level `SELECT ... FOR UPDATE` locks on `"Offer"`.
  - PostgreSQL `CHECK` constraints independently enforce `originalPriceKurus > 0`, `discountedPriceKurus > 0`, `discountedPriceKurus < originalPriceKurus`, `totalQuantity > 0`, `0 <= availableQuantity <= totalQuantity`, `pickupStartAt < pickupEndAt`, `discountBasisPoints` in `(0, 10000)`, `quantity > 0`, `totalPriceKurus >= 0`, and valid snapshot unit prices.
  - `verifyPickupByCode` atomically enforces `pickupStartAt <= currentTime < pickupEndAt` inside SQL `UPDATE ... FROM "Offer"`.
  - Overdue `RESERVED` reservations transition atomically to `EXPIRED` (`expiredAt` recorded) via both periodic sweep (60s) and on-demand guards before listings, KPIs, verification, and cancellation, without restoring post-window stock.
  - Reservation price snapshots (`originalUnitPriceKurus`, `discountedUnitPriceKurus`) are written transactionally at reservation creation time and used for customer savings summaries.

---

## G. Known Limitations and Unresolved Issues

| # | Limitation / Issue | Severity | Impact | Blocks DevOps? | Recommended Next Step |
|---|---|---|---|---|---|
| 1 | **Single-instance in-memory rate limiter (`RateLimitGuard`)** | Low (single container) / Medium (multi-replica) | Works safely and with bounded memory (`10,000` buckets) for the current single-backend Docker Compose deployment, but counters are not shared across multiple horizontal backend replicas and reset on process restart. | **No** | If horizontally scaling the backend in a later phase, add reverse-proxy/ingress rate limiting or a shared store (e.g., Redis). |
| 2 | **6 upstream `npm audit` advisories in `back/` CLI/dev dependencies** | Low (runtime) | `npm audit` in `back/` reports 4 high (`deepmerge-ts`, `effect` via `@prisma/config` bundled in `prisma@6.19.3`) and 2 low (`minimatch` via `@nestjs/cli`). None affect production NestJS/Express/Prisma-Client request handling; fixing `@prisma/config` requires a breaking major upgrade to Prisma 7. (`front/` has `0` vulnerabilities.) | **No** | Track Prisma 7 migration and `@nestjs/cli` patch updates as part of routine dependency maintenance/security scanning in the DevOps phase. |
| 3 | **Historical migration `20261220090000_turkey_try_kurus` `.tn` cascade** | Informational / Historical | Already-applied migration intentionally removed the 4 legacy `@demo.lastcall.tn` seed accounts; due to `ON DELETE CASCADE`, any reservations placed against those 4 legacy `.tn` demo offers on pre-Turkey databases were cascaded while real user accounts and non-demo records remained intact. Migration was rightly left untouched. | **No** | None required for fresh or already-migrated Turkey databases; take a `pg_dump` backup before any future production migration. |
| 4 | **Pre-`20261220120000` reservation `originalUnitPriceKurus` backfill is best-effort** | Informational / Historical | For any reservation created *before* migration `20261220120000`, `discountedUnitPriceKurus` was reconstructed from `ROUND(totalPriceKurus / quantity)`, while `originalUnitPriceKurus` fell back to the offer's `originalPriceKurus` at migration time because historical pre-discount retail prices were not stored prior to that migration. All reservations created after the migration store exact snapshots. | **No** | Documented transparently in `README.md`; no schema change needed. |
| 5 | **User's currently running `project` Docker containers are still on commit `4f8036c`** | Informational | To protect your live development environment and `project_lastcall_pgdata` volume, this verification tested against an isolated `-p lastcall_acceptance` stack and did **not** rebuild or restart your running `lastcall-*` containers on ports `3000`/`3001`. | **No** | After reviewing the diff, run the rebuild command in Section H to update your local running stack cleanly while preserving `project_lastcall_pgdata`. |
| 6 | **No browser-driven automated UI test suite (e.g., Playwright)** | Low | Frontend logic, URL filters, redirects, pagination clamping/filter-resets, timezone math, image handling, and SSR/route compilation are verified by unit tests (`14/14`) and `next build`, and API/HTML reachability was verified in Docker; full headless browser clicking of pagination buttons across 11+ items was not automated in this phase. | **No** | Optionally add Playwright smoke tests during the DevOps/CI phase or spot-check via the short manual checklist in Section H. |

---

## H. Manual Verification Checklist for You

1. **Review the uncommitted changes before committing/pushing:**
   ```bash
   git status
   git diff --stat
   ```
   *Expected:* Only the files listed in Section B appear; no `.env` or temporary scratch files exist in the repository.

2. **Verify your local `.env` `DB_BOOTSTRAP_PARTNERS` preference:**
   - Remember `.env.example` now defaults to `DB_BOOTSTRAP_PARTNERS=false`.
   - If you want the 4 Turkish demo partner accounts seeded in a fresh local database, ensure your local `.env` contains `DB_BOOTSTRAP_PARTNERS=true`.

3. **Rebuild and refresh your local running Docker Compose stack (preserves `project_lastcall_pgdata`):**
   ```bash
   docker compose build backend
   docker compose build frontend
   docker compose up -d
   docker compose ps
   ```
   *Expected:* `lastcall-postgres`, `lastcall-backend`, and `lastcall-frontend` all report `(healthy)`, and your existing data in `project_lastcall_pgdata` remains intact.

4. **Quick browser spot-check (optional, 2 minutes):**
   - Open `http://localhost:3001/health` -> expect `{"status":"ok","database":"up"}`.
   - Open `http://localhost:3000/partner` as a Partner -> verify Counter Pickup Verification rejects a future-start offer's code (`400: Pickup has not started yet...`) and accepts a code whose window is currently open (`200`), and verify the Offers tab status filters and page summary render cleanly.
   - Open `http://localhost:3000/dashboard` as a Customer -> verify Active Reservations and Reservation History both load cleanly.

---

## I. Final Readiness Decision

### **READY WITH LIMITATIONS**

**Evidence-Based Rationale:**
- **Backend quality & database integrity:** Clean `npm ci`, valid Prisma schema, `tsc --noEmit` (`0` errors), `oxlint --type-aware` (`0` warnings, `0` errors across 56 files), `39/39` unit tests passed, `5/5` real PostgreSQL 17 integration/E2E suites passed (covering fresh migrations from zero, PostgreSQL `CHECK` constraints, all 9 pickup-window boundary and concurrency scenarios, all 5 demo-bootstrap collision/idempotency scenarios, and multi-page pagination), and production `nest build` succeeded.
- **Frontend quality:** Clean `npm ci` (`0` vulnerabilities), `tsc --noEmit` (`0` errors), `eslint` (`0` errors/warnings), `14/14` unit tests passed (including new pagination helpers), and production Next.js 16 Turbopack build succeeded across all 12 routes.
- **Docker & end-to-end runtime verification:** Both Dockerfiles built cleanly on `node:24-bookworm-slim`, an isolated fresh Compose stack passed all health checks, executed migrations cleanly (including special-character DB credentials), verified `DB_BOOTSTRAP_PARTNERS=false` (0 auto-seeded users), passed **23/23** realistic end-to-end application scenarios, and preserved all PostgreSQL state across a full container restart.
- **Why "READY WITH LIMITATIONS" rather than unqualified "READY":** Non-critical documented limitations remain (single-instance bounded in-memory rate limiting, 6 non-runtime CLI/Prisma-config `npm audit` advisories in `back/`, historical migration/backfill caveats, and absence of headless browser E2E automation). None of these block beginning the DevOps phase.
