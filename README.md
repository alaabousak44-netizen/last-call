# LastCall — Local Food Surplus Marketplace

![Next.js 16](https://img.shields.io/badge/Next.js-16.5-173F35?style=for-the-badge&logo=next.js&logoColor=white)
![NestJS 12](https://img.shields.io/badge/NestJS-12-E0234E?style=for-the-badge&logo=nestjs&logoColor=white)
![PostgreSQL 17](https://img.shields.io/badge/PostgreSQL-17-336791?style=for-the-badge&logo=postgresql&logoColor=white)
![Prisma 6](https://img.shields.io/badge/Prisma-6.19-2D3748?style=for-the-badge&logo=prisma&logoColor=white)
![Docker Compose](https://img.shields.io/badge/Docker-Compose-2496ED?style=for-the-badge&logo=docker&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white)

> **Save good food. Pay less. Support local kitchens.**
>
> **LastCall** is a full-stack food surplus marketplace localized for **Turkey** that connects neighborhood bakeries, restaurants, dessert houses, and organic grocers with customers who want to rescue fresh unsold food at **40–65% off** instead of letting it go to waste.

Customers reserve surplus baskets online with **zero booking fees**, receive an instant unique pickup code (`LC-XXXXXX`), and pay directly in **Turkish Lira (`₺ TRY`)** at the counter during the scheduled **Istanbul time (`Europe/Istanbul`, UTC+3)** pickup window. There is no online payment gateway in this MVP. All amounts are stored accurately as integer **kuruş** (`1 ₺ = 100 kuruş`) in **PostgreSQL 17** via **Prisma ORM**.

---

## Visual Tour of the Website

### 1. Public Marketplace Homepage
Live database-aggregated hero metrics (`Live avg. savings`, `Active offers now`, `Local partners`), instant search by dish or city, popular categories, and live Turkish surplus offers.

![LastCall Public Homepage](docs/screenshots/01-homepage.png)

### 2. Explore Surplus Food Marketplace (`/offers`)
URL-synchronized discovery powered by `GET /api/v1/offers` (browser Back/Forward safe, `AbortController` cancellation, DB-level discount sorting) with search, category filter chips, location filtering, maximum `₺` price cap, in-stock filter, sorting, and pagination.

![LastCall Explore Surplus Offers](docs/screenshots/05-explore-marketplace.png)

### 3. Offer Details & Instant Reservation (`/offers/[id]`)
Full offer breakdown, partner business profile, exact `₺` discount calculation, `Europe/Istanbul (TRT)` pickup window, live basket availability, quantity selector, and instant `LC-XXXXXX` pickup code confirmation.

![LastCall Offer Details](docs/screenshots/06-offer-details.png)

### 4. Secure Authentication & Account Onboarding (`/login` & `/register`)
HttpOnly JWT cookie authentication (`lastcall_token`) with timing-safe `scrypt` password hashing, rate limiting, sanitized `next` redirects, quick-fill buttons for all four seeded Turkish partner kitchens, and open registration for Customer and Partner accounts.

![LastCall Login Page](docs/screenshots/02-login-demo.png)

### 5. Customer Dashboard — Pickup Codes, Snapshots & History (`/dashboard`)
Overview metrics (active pickups, collected orders, locked-in `₺` savings computed from reservation-time unit price snapshots), copyable `LC-XXXXXX` pickup codes, self-service cancellation with automatic stock restoration, and server-paginated Active Reservations and History (`Collected`, `Cancelled`, `Expired`).

![LastCall Customer Dashboard](docs/screenshots/07-customer-dashboard.png)

### 6. Partner Studio — Counter Pickup Verification & Operations (`/partner`)
Dedicated deep-forest partner workspace featuring real **Counter Pickup Verification** (partners must enter the customer's `LC-XXXXXX` code during the scheduled pickup window to confirm collection), DB-aggregated KPIs, server-paginated offer lifecycle controls, masked uncollected codes, paginated reservation tracking, and business profile editing.

![LastCall Partner Studio](docs/screenshots/04-partner-studio.png)

### 7. Create & Edit Surplus Offers (`/partner/offers/new`)
Guided offer form with **direct PC image upload** (strict MIME whitelist & adaptive client-side compression), explicit image removal (`null`), live TRY-to-kuruş conversion, `Europe/Istanbul (UTC+3)` pickup inputs, live marketplace card preview, and **Publish** vs **Save as Draft** controls.

![LastCall Create Surplus Offer](docs/screenshots/03-create-offer.png)

### 8. Interactive Swagger / OpenAPI Documentation (`/api/docs`)
Self-documented REST API covering authentication, offers, marketplace stats, reservations, and `POST /api/v1/reservations/verify-pickup`.

![LastCall Swagger OpenAPI Docs](docs/screenshots/08-swagger-api.png)

---

## Core Workflows & Business Rules

### Real Counter Pickup-Code Verification
- When a customer reserves an offer, the backend generates a unique `LC-XXXXXX` pickup code visible **only** to that customer.
- On Partner endpoints (`GET /api/v1/reservations/partner` and `GET /api/v1/businesses/me`), uncollected (`RESERVED`) pickup codes are masked as `LC-••••••` so partners cannot confirm orders without receiving the code from the customer.
- Partners **cannot** mark an order as `PICKED_UP` by reservation UUID on `PATCH /api/v1/reservations/:id/status`. Instead, they enter the customer's code in **Counter Pickup Verification**, which calls `POST /api/v1/reservations/verify-pickup`.
- The backend normalizes casing/whitespace, validates the code format, verifies business ownership (returning a uniform `404` for invalid or other-business codes to prevent enumeration), enforces the strict pickup window **`pickupStartAt <= currentTime < pickupEndAt`** both in validation and inside the atomic SQL `UPDATE` (rejecting early arrivals with `400` without expiring the reservation, and rejecting at/after `pickupEndAt` while transitioning `RESERVED -> EXPIRED`), transitions `RESERVED -> PICKED_UP` atomically, and never logs plaintext pickup codes.

### Complete Reservation Expiration Lifecycle (`EXPIRED`)
- Reservation states: `RESERVED`, `PICKED_UP`, `CANCELLED`, `EXPIRED`.
- A `RESERVED` reservation automatically expires when `now >= offer.pickupEndAt` (via a 60-second in-process sweep plus atomic on-demand transitions before listings, dashboard aggregations, pickup verification, and cancellation).
- Atomic SQL `UPDATE ... FROM "Offer"` guards prevent races between expiration, pickup verification, and cancellation.
- Expired reservations cannot be verified as picked up, cannot be cancelled to restore post-window stock, move automatically out of Active Reservations into History, and are reflected in Partner Studio KPIs.

### Concurrency, Historical Price Snapshots & Integrity
- Both `OffersService.updateOffer` and `ReservationsService.createReservation` / `cancelReservation` acquire PostgreSQL row-level `SELECT ... FOR UPDATE` locks on the target `Offer` row, preserving `0 <= availableQuantity <= totalQuantity` even when partners edit offer stock/prices concurrently with customer reservations.
- Every `Reservation` stores `originalUnitPriceKurus` and `discountedUnitPriceKurus` transactionally at reservation time so later offer price edits never alter historical savings or order totals.
- PostgreSQL `CHECK` constraints enforce positive prices, `discountedPriceKurus < originalPriceKurus`, `0 <= availableQuantity <= totalQuantity`, `pickupStartAt < pickupEndAt`, and positive reservation quantities directly in the database engine.

---

## Opt-In Demo Partner Bootstrap & Accounts

Initial Turkish demo data lives in [back/prisma/initial-partners.json](back/prisma/initial-partners.json) and is validated and inserted idempotently via [back/src/prisma/database-bootstrap.service.ts](back/src/prisma/database-bootstrap.service.ts).

- **Disabled by default (explicitly opt-in)**: `.env.example` sets `DB_BOOTSTRAP_PARTNERS=false`, and omitting the variable also disables bootstrap. To intentionally seed the four Turkish demo partners and ten initial offers in a local demo environment, set `DB_BOOTSTRAP_PARTNERS=true` in your root `.env` before starting the backend.
- **Non-destructive & collision-safe**: Existing partner accounts, edited offers, pickup windows, inventory, and reservations are never overwritten on startup. If an existing account with a demo email is a `CUSTOMER` or an unrelated `PARTNER` owning a different business, bootstrap logs a warning and skips that record without attaching a business or demo offers.
- **No pre-made Customer accounts**: Register your own Customer account at `/register`, or register your own custom Partner business at `/register?role=PARTNER`.

### Seeded Turkish Partner Accounts (Password: `DemoPass123!`)

| Business Name | City | Partner Email | Initial Offers (`₺ TRY`) |
|---------------|------|---------------|--------------------------|
| **Altın Fırın** | Istanbul | `bakery@demo.lastcall.com.tr` | *Simit & Poğaça Morning Box* (`₺130.00`), *Village Bread & Pide Bundle* (`₺90.00`), *Mixed Bakery Surprise Box* (`₺165.00`), *Evening Pastry Selection* (`₺145.00`) |
| **Karaköy Ev Yemekleri** | Istanbul | `kitchen@demo.lastcall.com.tr` | *Home-Style Dinner Box* (`₺210.00`), *Mantı & Meze Evening Pack* (`₺190.00`) |
| **Alsancak Baklava & Tatlı Evi** | Izmir | `patisserie@demo.lastcall.com.tr` | *Pistachio Baklava Tasting Box (500 g)* (`₺250.00`), *Künefe & Sütlaç Dessert Duo* (`₺155.00`) |
| **Anadolu Organik Pazar** | Ankara | `market@demo.lastcall.com.tr` | *Seasonal Produce Rescue Crate (4 kg)* (`₺130.00`), *Ezine Cheese, Olives & Deli Surprise Bag* (`₺195.00`) |

To explicitly extend expired pickup windows on demo offers later without resetting user data or reservations:
```bash
cd back && npm run demo:refresh-windows
```

---

## System Architecture

```mermaid
flowchart LR
    Browser["Browser (Customer / Partner)"]
    Front["Next.js 16 Frontend\nPort 3000 (App Router + Tailwind 4)"]
    Back["NestJS 12 REST API\nPort 3001 (JWT HttpOnly + Rate Limit)"]
    DB[("PostgreSQL 17\nPort 5432 (Prisma + CHECK Constraints)")]

    Browser -- "HTTP / UI (localhost:3000)" --> Front
    Browser -- "REST API + HttpOnly Cookie\n(localhost:3001/api/v1)" --> Back
    Front -- "Internal SSR Calls\n(http://backend:3001)" --> Back
    Back -- "Row-Locked Transactions\n(kuruş, snapshots & atomic stock)" --> DB
```

### Roles
LastCall uses a two-role model: **`CUSTOMER`** and **`PARTNER`**. Public registration with an `ADMIN` role is rejected (`400`), and there is no `ADMIN` role in this MVP.

---

## Getting Started with Docker Compose (Recommended)

### Prerequisites
- Docker Desktop / Docker Engine with Docker Compose v2

### 1. Create `.env` from `.env.example` and Set a Strong `JWT_SECRET`
```bash
cp .env.example .env
```
Generate a unique 64-character hex secret and set `JWT_SECRET=...` in `.env` (startup rejects missing or placeholder secrets):
```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```
*(Optional for local demos: set `DB_BOOTSTRAP_PARTNERS=true` in `.env` if you want the 4 Turkish demo partner accounts and 10 initial offers seeded automatically on startup. All PostgreSQL credentials come from this single root `.env`. Never commit `.env`.)*

### 2. Validate Configuration, Build Images, and Start All Services
```bash
# Validate Compose YAML and environment interpolation
docker compose config --quiet

# Build backend and frontend images
docker compose build backend frontend

# Start PostgreSQL, backend, and frontend and wait until all health checks pass
docker compose up -d --wait
```
On startup, the backend container automatically:
1. Waits until `lastcall-postgres` reports `healthy`.
2. Builds a URL-encoded PostgreSQL connection string from `POSTGRES_*` (using internal service DNS `postgres:5432`) and applies forward-only migrations (`node scripts/prisma-env.mjs migrate deploy`).
3. Starts the NestJS API on port `3001` (running opt-in demo partner bootstrap only when `DB_BOOTSTRAP_PARTNERS=true`), followed by the Next.js standalone frontend on port `3000`.

### 3. Access the Running Application & Monitoring
| Service | URL |
|---------|-----|
| **Frontend Marketplace** | http://localhost:3000 |
| **Backend REST API** | http://localhost:3001/api/v1 |
| **Swagger / OpenAPI Docs** | http://localhost:3001/api/docs |
| **Health Check** | http://localhost:3001/health |
| **Prometheus Metrics** | http://localhost:3001/metrics |
| **Prometheus UI** | http://localhost:9090 |
| **Grafana Dashboards** | http://localhost:3002 |

For full monitoring architecture, dashboard panel queries, required Grafana env vars, and troubleshooting, see [docs/MONITORING.md](docs/MONITORING.md).

### 4. Inspect Health, Logs & Stop Safely
```bash
docker compose ps                  # Check container health status
docker compose logs -f backend     # Follow structured JSON backend logs
docker compose logs -f frontend    # Follow Next.js frontend logs
docker compose restart             # Restart containers (preserves lastcall_pgdata volume)
```

#### Stopping vs Removing Containers (Data Safety)
| Command | Containers & Network | PostgreSQL Data Volume (`lastcall_pgdata`) | When to Use |
|---------|----------------------|--------------------------------------------|-------------|
| `docker compose stop` | Stops running containers in place (containers & network kept) | **Preserved** | Quick pause; fastest resume via `docker compose start`. |
| `docker compose down` | Stops and removes containers and the Compose network | **Preserved** | Clean shutdown or before rebuilding; all database data stays safe. |
| `docker compose down -v` | Stops and removes containers and the Compose network | **PERMANENTLY DELETED** | **Destructive!** Only use if you intentionally want to wipe the Compose-managed PostgreSQL data volume and start from an empty database. |

---

## Local Development (Without Docker)

### Prerequisites
- Node.js `24.x` (matching the Docker runtime images), npm `11.x`

Run the following commands starting from the **repository root** (`project/`):

```bash
# 1. Configure single root .env and generate a unique JWT_SECRET
cp .env.example .env
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
# Paste the generated hex value into JWT_SECRET in .env.
# Optional: set DB_BOOTSTRAP_PARTNERS=true in .env if you want the 4 Turkish demo partners seeded locally.

# 2. Clean reproducible dependency installs (returning to repository root afterwards)
(cd back && npm ci)
(cd front && npm ci)
```

Then open three terminals at the **repository root** (`project/`):

```bash
# Terminal 1 (from repository root): start persistent local PostgreSQL 17 cluster (reads root .env)
cd back
npm run db:local
# Useful controls from back/ in another terminal:
#   node scripts/local-pg.mjs status
#   node scripts/local-pg.mjs stop
```

```bash
# Terminal 2 (from repository root): generate Prisma client, apply migrations, and start NestJS API (port 3001)
cd back
npm run prisma:generate
npm run prisma:migrate:deploy
npm run start:dev
```

```bash
# Terminal 3 (from repository root): start Next.js frontend (port 3000)
cd front
npm run dev
```

---

## Database Migrations & Backup Precautions

Always take a verified PostgreSQL backup before applying migrations to any non-ephemeral database:
```bash
docker compose exec -T postgres pg_dump -U lastcall -Fc lastcall_db > lastcall_backup_$(date +%Y%m%d_%H%M%S).dump
```

### Applied Forward-Only Migrations
1. `20261219205023_init` — Initial `User`, `Business`, `Offer`, `Reservation` schema.
2. `20261220090000_turkey_try_kurus` — Localized pricing from `millimes` (`1/1000`) to Turkish `kuruş` (`1/100`) and removed legacy `@demo.lastcall.tn` seed rows. **Historical note:** this already-applied migration is kept untouched; because `Business`/`Offer`/`Reservation` use `ON DELETE CASCADE`, upgrading from a legacy Tunisia database removed demo reservations tied specifically to the 4 legacy `.tn` seed partners while preserving all user-created accounts and non-demo records.
3. `20261220120000_hardening_lifecycle_snapshots_constraints` — Non-destructive forward-only migration adding `ReservationStatus.EXPIRED`, `Reservation.expiredAt`, `Offer.discountBasisPoints` (+ index), `Reservation.originalUnitPriceKurus` / `discountedUnitPriceKurus`, and PostgreSQL `CHECK` integrity constraints. **Backfill limitation:** for any pre-migration legacy `Reservation` rows, `discountedUnitPriceKurus` is reconstructed from `ROUND(totalPriceKurus / quantity)`, while `originalUnitPriceKurus` falls back to the linked `Offer`'s `originalPriceKurus` at migration time (clamped above `discountedUnitPriceKurus`) because earlier pre-discount offer prices were not persisted separately and cannot be guaranteed exact if an offer's retail price had previously been edited. All reservations created after this migration record exact unit-price snapshots transactionally.

---

## Known Limitations

- **Single-instance in-memory rate limiting**: `RateLimitGuard` uses a bounded in-memory sliding-window `Map` (capped at `10,000` active keys with expired-first and LRU eviction, plus 160-char key truncation). This is appropriate for the current single-backend-instance Docker deployment; running multiple horizontal backend replicas in a future phase will require shared-store or edge/reverse-proxy rate limiting.
- **No online payments**: By design for this MVP, customers reserve surplus baskets online and pay directly in Turkish Lira (`₺`) at the partner counter during pickup.
- **Historical migration notes**: See the applied migration notes above regarding legacy `.tn` demo cascade cleanup in `20261220090000_turkey_try_kurus` and pre-snapshot `originalUnitPriceKurus` fallback backfill in `20261220120000_hardening_lifecycle_snapshots_constraints`.

---

## Environment Variables Reference

| Variable | Required | Description | Example / Default |
|----------|----------|-------------|-------------------|
| `LASTCALL_CONTAINER_PREFIX` | No | Container name prefix in `docker-compose.yml` (override for isolated `-p` Compose projects) | `lastcall` |
| `POSTGRES_USER` | **Yes** | PostgreSQL username | `lastcall` |
| `POSTGRES_PASSWORD` | **Yes** | PostgreSQL password (single source of truth in `.env`) | `lastcall_local_dev_pw` |
| `POSTGRES_DB` | **Yes** | PostgreSQL database name | `lastcall_db` |
| `POSTGRES_PORT` | No | PostgreSQL port | `5432` |
| `DATABASE_URL` | No | Optional explicit local URL (must match `POSTGRES_*` when set; auto-built & URL-encoded if omitted) | `postgresql://lastcall:...@127.0.0.1:5432/lastcall_db?schema=public` |
| `JWT_SECRET` | **Yes** | Random signing key (`>= 32` chars, placeholders rejected at startup) | *(generate with `crypto.randomBytes(32).toString('hex')`)* |
| `JWT_EXPIRES_IN` | No | Synchronized JWT & HttpOnly cookie lifetime (`s`, `m`, `h`, `d`) | `7d` |
| `COOKIE_SECURE` | No | `true` required for HTTPS production origins; `false` allowed on local HTTP | `false` |
| `TRUST_PROXY` | No | Express proxy trust (`false` by default to prevent `X-Forwarded-For` spoofing; set `1` or `loopback` behind a trusted proxy) | `false` |
| `FRONTEND_URL` | No | Comma-separated allowed CORS origins (wildcard `*` rejected) | `http://localhost:3000` |
| `LOG_FORMAT` | No | `json` (structured stdout) or `pretty` | `json` |
| `DB_BOOTSTRAP_PARTNERS` | No | Explicitly opt-in (`true`) to seed Turkish demo partners from `back/prisma/initial-partners.json` | `false` (default when omitted and in `.env.example`) |
| `PORT` / `BACKEND_PORT` | No | NestJS API listen / host port | `3001` |
| `FRONTEND_PORT` | No | Next.js host port | `3000` |
| `NEXT_PUBLIC_API_URL` | No | Browser-accessible API URL | `http://localhost:3001` |
| `INTERNAL_API_URL` | No | Server-side API URL (`http://backend:3001` inside Docker) | `http://localhost:3001` |

---

## REST API Endpoints

Interactive OpenAPI documentation is served at **http://localhost:3001/api/docs**.

| Method | Endpoint | Role / Access | Description |
|--------|----------|---------------|-------------|
| `GET` | `/health` | Public | API & PostgreSQL connectivity health check |
| `POST` | `/api/v1/auth/register` | Public (rate-limited) | Register `CUSTOMER` or `PARTNER` (+ business profile); rejects `ADMIN` |
| `POST` | `/api/v1/auth/login` | Public (rate-limited) | Authenticate credentials & issue HttpOnly `lastcall_token` cookie |
| `POST` | `/api/v1/auth/logout` | Public | Clear authentication cookie |
| `GET` | `/api/v1/auth/me` | Authenticated | Return current user & associated business profile |
| `GET` | `/api/v1/businesses/cities` | Public | List cities with registered partner businesses |
| `GET` | `/api/v1/businesses/me` | `PARTNER` | Business profile, DB-aggregated KPIs & latest 6 reservations (codes masked until collected) |
| `PATCH` | `/api/v1/businesses/me` | `PARTNER` | Update partner business profile (supports `imageUrl: null` removal) |
| `GET` | `/api/v1/offers` | Public | Paginated discovery (`search`, `category`, `city`, `maxPriceKurus`, `availableOnly`, `sortBy`) |
| `GET` | `/api/v1/offers/stats` | Public | DB-aggregated active offers, distinct partner businesses, cities & average discount |
| `GET` | `/api/v1/offers/partner/me` | `PARTNER` | Paginated list of all offers owned by the partner's business |
| `GET` | `/api/v1/offers/:id` | Public / Owner | Offer details (`DRAFT`, `PAUSED`, `ARCHIVED` return `404` to non-owners) |
| `POST` | `/api/v1/offers` | `PARTNER` | Create a new surplus offer (`ACTIVE` or `DRAFT`) |
| `PATCH` | `/api/v1/offers/:id` | `PARTNER` | Row-locked edit with price, pickup window, stock & explicit `imageUrl: null` removal |
| `PATCH` | `/api/v1/offers/:id/status` | `PARTNER` | Publish, pause, archive, or revert owned offer to draft |
| `POST` | `/api/v1/reservations` | `CUSTOMER` | Row-locked atomic stock decrement, unit price snapshot & `LC-XXXXXX` pickup code |
| `POST` | `/api/v1/reservations/verify-pickup` | `PARTNER` (rate-limited) | Verify customer `LC-XXXXXX` code during `pickupStartAt <= now < pickupEndAt` and atomically transition `RESERVED -> PICKED_UP` |
| `GET` | `/api/v1/reservations/my` | `CUSTOMER` | Paginated reservations (`scope`, `status`, `page`, `limit`) + snapshot savings summary |
| `GET` | `/api/v1/reservations/partner` | `PARTNER` | Paginated business reservations (`status`, `search`, `page`, `limit`; `RESERVED` codes masked) |
| `PATCH` | `/api/v1/reservations/:id/status` | `CUSTOMER` | Cancel own active reservation before window ends and restore offer stock |

---

## Testing, Linting & Quality Checks

### Backend (`back/`)
```bash
cd back
npm ci              # Clean reproducible install
npm run lint        # Oxlint type-aware static analysis
npm test            # Vitest unit tests (security config, password, bootstrap, offers, reservations, image validator)
npm run test:e2e    # Full Supertest + real PostgreSQL 17 integration, concurrency, pickup & constraint suite
npm run build       # Production TypeScript / NestJS build
```

### Frontend (`front/`)
```bash
cd front
npm ci              # Clean reproducible install
npm run lint        # ESLint 10 + Next.js React 19 rules
npm test            # Node 24 native unit tests (redirects, filters, image clearing, snapshots, TRY/Istanbul timezone, auth errors)
npm run build       # Next.js 16 Turbopack + TypeScript production build
```
