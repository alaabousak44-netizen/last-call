# Phase 1 — Docker Finalization, Validation & Acceptance Report (`ElaaProject / LastCall`)

**Date:** 2026-12-20
**Repository:** https://github.com/Farouk-MY/ElaaProject
**Target Branch:** `devops`
**Base Commit (`origin/main`):** `9158e35c763e160568b6ee5ef5dcf5642f2867b4`

---

## A. Executive Summary

- **Overall Result:** **PASS WITH LIMITATIONS — READY FOR PHASE 2**
- **Did Docker Phase 1 Pass?** **Yes.** All multi-stage Docker builds, isolated runtime startup, PostgreSQL 17 migrations over internal Docker DNS (`postgres:5432`), health checks, HTTP & application-level smoke scenarios (8/8), container restart and data persistence verification, and isolated cleanup passed with exit code `0`.
- **Ready for Phase 2 (GitHub Actions CI/CD)?** **Yes.** The Dockerfiles, `.dockerignore` files, `docker-compose.yml`, entrypoint migration workflow, and `.env.example` are reproducible, non-root, and validated from a clean isolated Compose project (`elaa_phase1`) without affecting the existing local development database.
- **Remaining Critical Blockers:** **None.** Non-critical production-hardening and operational limitations are documented transparently in Sections H and J.

---

## B. Git State

| Field | Verified Value |
|---|---|
| **Repository Name** | `Farouk-MY/ElaaProject` (`c:\Users\MSI\Desktop\DEV\project`) |
| **Current Branch** | `devops` (created locally from `main` / `origin/main` with user confirmation) |
| **Base Commit (`origin/main`)** | `9158e35c763e160568b6ee5ef5dcf5642f2867b4` (`final dev phase`) |
| **Final `HEAD` Commit** | `9158e35c763e160568b6ee5ef5dcf5642f2867b4` |
| **Commit or Push Performed?** | **No** (left uncommitted for your review; no commit or push executed) |
| **Working Tree Status** | Dirty — contains 5 Phase 1 Docker/documentation edits + 1 Phase 1 report (`DOCKER_PHASE1_REPORT.md`), plus 9 pre-existing uncommitted Sign-In/Sign-Up UI files preserved per your instruction |

### Files Modified or Created in Working Tree

**Phase 1 Docker & Documentation Files:**
- Modified: `back/Dockerfile`
- Modified: `back/.dockerignore`
- Modified: `front/.dockerignore`
- Modified: `.env.example`
- Modified: `README.md`
- Created: `DOCKER_PHASE1_REPORT.md`

**Pre-Existing Uncommitted User Files Preserved Intact (not modified in Phase 1):**
- Modified: `front/app/login/page.tsx`, `front/app/register/page.tsx`, `front/components/ui/button.tsx`, `front/lib/__tests__/frontend-logic.test.mts`
- Untracked: `design-system/lastcall/pages/auth.md`, `front/components/auth/auth-showcase-panel.tsx`, `front/components/auth/login-client.tsx`, `front/components/auth/register-client.tsx`, `front/lib/auth-validation.ts`

---

## C. Docker Audit

### 1. `back/Dockerfile`
- **Previous Configuration:** 3-stage `node:24-bookworm-slim` build (`deps` → `builder` → `runner`), `npm ci`, Prisma generate, `nest build`, `npm prune --omit=dev`, Prisma regenerate, non-root `USER node`, `EXPOSE 3001`, curl `/health` `HEALTHCHECK`.
- **Issues Discovered:**
  1. `COPY src ./src` occurred *before* the first `RUN node scripts/prisma-env.mjs generate`, causing every `src/` code edit to invalidate the Prisma Client generation cache layer.
  2. `RUN sed -i 's/\r$//' ./docker-entrypoint.sh && chmod +x ./docker-entrypoint.sh` ran as `root` inside the `runner` stage after `COPY --chown=node:node`, causing GNU `sed -i` to replace the file with `root:root` ownership and adding an extra layer in `runner`.
  3. `scripts/refresh-demo-windows.mjs` was not copied into `./scripts/`, preventing `docker compose exec backend npm run demo:refresh-windows` from working inside Docker.
- **Changes Made:** Moved `docker-entrypoint.sh` CRLF normalization & `chmod 0755` into `builder`, ran initial `prisma generate` before `COPY src ./src`, copied `scripts/refresh-demo-windows.mjs`, and copied the normalized `docker-entrypoint.sh` into `runner` with `--chown=node:node`.
- **Final Assessment:** **PASS.** Verified runtime user `uid=1000(node)`, `-rwxr-xr-x 1 node node /app/docker-entrypoint.sh`, `/app/dist/main.js`, `/app/node_modules/.prisma/client`, and live ESM `import('@prisma/client')` returning `PrismaClient` (`function`) after `npm prune --omit=dev`.

### 2. `front/Dockerfile` & `front/next.config.ts`
- **Previous Configuration:** 3-stage `node:24-bookworm-slim` build (`deps` → `builder` → `runner`), `ARG NEXT_PUBLIC_API_URL=http://localhost:3001`, `ENV NEXT_OUTPUT_STANDALONE=true`, `next build`, copies `public`, `.next/standalone`, and `.next/static` with `--chown=node:node`, runs as `USER node` on `HOSTNAME=0.0.0.0`, `PORT=3000`, curl `/` `HEALTHCHECK`. `front/next.config.ts` sets `output: process.env.NEXT_OUTPUT_STANDALONE === "true" ? "standalone" : undefined`.
- **Issues Discovered:** None in `front/Dockerfile` or `front/next.config.ts`. Standalone mode activates cleanly during Docker builds while preserving standard local `next dev` / `next start` compatibility.
- **Changes Made:** None required.
- **Final Assessment:** **PASS.** Verified non-root `uid=1000(node)`, `/app/server.js`, `/app/.next/static`, `/app/public`, and `0.0.0.0:3000` binding.

### 3. `docker-compose.yml`
- **Previous Configuration:** Defines `postgres` (`postgres:17-alpine`, persistent volume `lastcall_pgdata`, `pg_isready` health check), `backend` (`depends_on: postgres (service_healthy)`, `POSTGRES_HOST: postgres`, `POSTGRES_PORT: 5432`, `DB_BOOTSTRAP_PARTNERS: ${DB_BOOTSTRAP_PARTNERS:-false}`, `/health` check), and `frontend` (`depends_on: backend (service_healthy)`, build arg `NEXT_PUBLIC_API_URL`, runtime `INTERNAL_API_URL: http://backend:3001`, `/` check) on shared bridge network `lastcall_network`, with `${LASTCALL_CONTAINER_PREFIX:-lastcall}-*` container naming and `restart: unless-stopped`.
- **Issues Discovered:** None. Confirmed backend uses internal DNS `postgres:5432` (never host `127.0.0.1`), frontend SSR uses `http://backend:3001`, browser calls use `NEXT_PUBLIC_API_URL`, and required secrets (`POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `JWT_SECRET`) fail fast when unset.
- **Changes Made:** None required.
- **Final Assessment:** **PASS.** Both default and isolated `-p elaa_phase1` configs validated cleanly (`exit 0`).

### 4. `back/.dockerignore`, `front/.dockerignore`, and `.gitignore`
- **Previous Configuration:** Excluded `node_modules`, `dist`/`.next`, `.env*`, `.git`, `*.log` (and `.local-pgdata`, `coverage` in `back/.dockerignore`).
- **Issues Discovered:** Neither `.dockerignore` excluded `*.tsbuildinfo`, `tmp`/`temp`/`*.tmp`, OS artifacts (`.DS_Store`, `Thumbs.db`), `Dockerfile`/`.dockerignore`, or documentation/agent folders (`.agents`, `.claude`, `test/`, `README.md`, `AGENTS.md`, `CLAUDE.md`); `front/.dockerignore` also omitted `coverage`. Because `front/Dockerfile` uses `COPY . .`, unrelated doc or `.tsbuildinfo` changes could needlessly invalidate build cache layers. `.gitignore` already excludes `.env`, `.env.local`, `.env.*.local`, `front/.env*`, `back/.env*`, `back/.local-pgdata`, `node_modules/`, `front/.next/`, `back/dist/`, `coverage/`, and logs while preserving `!.env.example`.
- **Changes Made:** Expanded `back/.dockerignore` and `front/.dockerignore` to exclude build-irrelevant artifacts, tests, docs, and temporary files while keeping lockfiles and all required build inputs.
- **Final Assessment:** **PASS.** Frontend build context dropped cleanly to `3.18kB` (delta) and backend build context to `100.73kB`.

### 5. `back/docker-entrypoint.sh`, `back/scripts/prisma-env.mjs`, and `back/scripts/load-root-env.mjs`
- **Previous Configuration:** `#!/bin/sh` with `set -eu`; runs `node scripts/prisma-env.mjs migrate deploy` then `exec node dist/main.js`. `load-root-env.mjs` prioritizes `POSTGRES_HOST` over any local `DATABASE_URL` and applies `encodeURIComponent()` to user, password, and database name.
- **Issues Discovered:** None. Entrypoint exits non-zero on migration failure (`set -eu`), uses `exec` so `PID 1` receives `SIGTERM` cleanly, handles special characters in DB credentials, and runs under `USER node`.
- **Changes Made:** None to entrypoint/script logic (only CRLF/ownership normalization moved to `back/Dockerfile` `builder` stage).
- **Final Assessment:** **PASS.** Confirmed in live startup logs: all 3 forward-only migrations applied against `postgres:5432` with special characters (`@#!`) in the isolated test DB password.

### 6. `.env.example` & Documentation (`README.md`)
- **Previous Configuration:** `.env.example` documented all application/DB variables with `DB_BOOTSTRAP_PARTNERS=false` and placeholder `JWT_SECRET`, but omitted `LASTCALL_CONTAINER_PREFIX`. `README.md` lacked a side-by-side comparison of `docker compose stop`, `docker compose down`, and `docker compose down -v`.
- **Changes Made:** Added `LASTCALL_CONTAINER_PREFIX=lastcall` to `.env.example` and `README.md`, updated Docker Compose startup commands to the explicit 10-step flow (`config --quiet`, `build`, `up -d --wait`, `ps`, `logs`), and added a clear table contrasting `stop`, `down`, and destructive `down -v`.
- **Final Assessment:** **PASS.**

---

## D. Build Results

### Preliminary Docker Environment Checks
| Command | Exit Code | Output Summary |
|---|---:|---|
| `docker --version` | `0` | `Docker version 29.10.2, build 57d3ebd` |
| `docker compose version` | `0` | `Docker Compose version v5.8.1` |
| `docker info --format "..."` | `0` | `Server=29.10.2 OS=linux/x86_64 ContainersRunning=3 Driver=overlayfs` |
| `docker compose config --quiet` | `0` | Default Compose configuration valid |
| `docker compose -p elaa_phase1 --env-file <TEMP_ENV_FILE> config --quiet` | `0` | Isolated `elaa_phase1` configuration valid; ports `15432`, `13001`, `13000` verified free |

### Image Build Table
| Image | Exact Command | Result | Exit Code | Notes |
|---|---|---|---:|---|
| **Backend** (`elaa_phase1-backend:latest`) | `docker compose -p elaa_phase1 --env-file <TEMP_ENV_FILE> build --progress=plain backend frontend` | **PASS** | `0` | Image ID `601192f01df1`, Size `904MB`; non-root `uid=1000(node)`; Prisma Client verified importable post-prune (`PRISMA_CLIENT_EXPORT=function`); `docker-entrypoint.sh` owned by `node:node` (`0755`). |
| **Frontend** (`elaa_phase1-frontend:latest`) | `docker compose -p elaa_phase1 --env-file <TEMP_ENV_FILE> build --progress=plain backend frontend` | **PASS** | `0` | Image ID `c8e578b43b90`, Size `432MB`; Next.js `16.5.3` Turbopack standalone build compiled all 12 routes; non-root `uid=1000(node)`; `/app/server.js`, `.next/static`, and `public` verified. |

---

## E. Runtime Results

Executed via `docker compose -p elaa_phase1 --env-file <TEMP_ENV_FILE> up -d --wait` (exit code `0`) and `docker compose -p elaa_phase1 --env-file <TEMP_ENV_FILE> ps`:

| Service | Container Name | Health | Tested | Result |
|---|---|---|---:|---|
| **PostgreSQL** (`postgres:17-alpine`) | `elaa-phase1-postgres` | `healthy` | Yes | **PASS** (bound to `15432->5432`; isolated volume `elaa_phase1_lastcall_pgdata`) |
| **Backend** (`elaa_phase1-backend`) | `elaa-phase1-backend` | `healthy` | Yes | **PASS** (bound to `13001->3001`; connected to `postgres:5432`; applied all 3 migrations; zero errors) |
| **Frontend** (`elaa_phase1-frontend`) | `elaa-phase1-frontend` | `healthy` | Yes | **PASS** (bound to `13000->3000`; Next.js listening on `0.0.0.0:3000`; `INTERNAL_API_URL=http://backend:3001`) |

---

## F. Smoke Tests

All HTTP endpoints and all 8 application-level Docker smoke scenarios were executed directly against the running isolated `elaa_phase1` containers (`http://localhost:13001` and `http://localhost:13000`):

| Endpoint / Scenario | Expected Result | Actual Result | Status |
|---|---|---|---|
| `GET http://localhost:13001/health` | HTTP `200`, `status: ok`, `database: up` | HTTP `200`, `{"status":"ok","service":"lastcall-backend","database":"up",...}` | **PASS** |
| `GET http://localhost:13001/api/docs` | HTTP `200` (Swagger UI) | HTTP `200` | **PASS** |
| `GET http://localhost:13000/` | HTTP `200` with rendered LastCall app | HTTP `200` (`76,290` bytes, matched `LastCall`) | **PASS** |
| `GET http://localhost:13000/offers` | HTTP `200` | HTTP `200` (`28,362` bytes) | **PASS** |
| `GET http://localhost:13000/login` | HTTP `200` | HTTP `200` (`19,975` bytes) | **PASS** |
| `GET http://localhost:13000/register` | HTTP `200` | HTTP `200` (`20,256` bytes) | **PASS** |
| **Scenario 1:** Register test `CUSTOMER` (`POST /api/v1/auth/register`) | HTTP `201`, role `CUSTOMER`, HttpOnly cookie | HTTP `201`, role `CUSTOMER`, `lastcall_token` issued | **PASS** |
| **Scenario 2:** Register test `PARTNER` (`POST /api/v1/auth/register`) | HTTP `201`, role `PARTNER` + business profile | HTTP `201`, business `Kadıköy Phase1 Bakery` created | **PASS** |
| **Scenario 3:** Authenticate both roles (`POST /login` + `GET /me`) | HTTP `200` for both accounts | HTTP `200` for both `CUSTOMER` and `PARTNER` | **PASS** |
| **Scenario 4:** Verify marketplace & stats load (`DB_BOOTSTRAP_PARTNERS=false`) | HTTP `200`, 0 demo offers auto-seeded, 1 business | HTTP `200`, `meta.total = 0`, `partnerBusinessesCount = 1` | **PASS** |
| **Scenario 5:** Create test offer (`POST /api/v1/offers`) & SSR `GET /offers/:id` | HTTP `201` + HTTP `200` on frontend detail route | HTTP `201` (`offerId: f15070b9-...`) + HTTP `200` on `GET http://localhost:13000/offers/f15070b9-...` | **PASS** |
| **Scenario 6:** Create reservation (`POST /api/v1/reservations`, qty `2`) | HTTP `201`, `LC-XXXXXX` code, stock `6 -> 4` | HTTP `201` (`reservationId: 9c50c1e3-...`), `totalPriceKurus: 25000`, `LC-XXXXXX` issued | **PASS** |
| **Scenario 7:** Verify reservation in Customer & Partner dashboards | Visible in `/reservations/my` (real code) & `/reservations/partner` (masked `LC-••••••`) + `/businesses/me` | Confirmed in both APIs; partner code masked as `LC-••••••`; `pendingPickups = 1`, `availableSurplusUnits = 4` | **PASS** |
| **Scenario 8:** Verify pickup code during active pickup window (`POST /verify-pickup`) | HTTP `200`, `status: PICKED_UP` | HTTP `200`, transitioned atomically to `PICKED_UP` | **PASS** |

---

## G. Restart and Persistence

- **Restart Command:** `docker compose -p elaa_phase1 --env-file <TEMP_ENV_FILE> restart` (exit code `0`)
- **Container Health After Restart:** Verified via `docker inspect` and `docker compose -p elaa_phase1 --env-file <TEMP_ENV_FILE> ps`:
  - `elaa-phase1-postgres`: `healthy`
  - `elaa-phase1-backend`: `healthy`
  - `elaa-phase1-frontend`: `healthy`
- **Database Persistence Result:** **PASS** (exit code `0`).
- **Test Records Verified After Restart:**
  - `GET http://localhost:13001/health` returned `200` (`database: up`), `GET http://localhost:13000/` returned `200`.
  - Both test `CUSTOMER` and test `PARTNER` logins returned `200`.
  - Offer `Phase 1 Sourdough Surprise Box` persisted with `availableQuantity = 4`.
  - Reservation `9c50c1e3-...` persisted in customer history with `status = PICKED_UP` and original `pickupCode`; Partner Studio KPI `completedPickups = 1` persisted intact.
- **Safe Cleanup Verified:**
  - Verified exact isolated project resources (`elaa-phase1-*`, volume `elaa_phase1_lastcall_pgdata`, network `elaa_phase1_lastcall_network`).
  - Executed `docker compose -p elaa_phase1 --env-file <TEMP_ENV_FILE> down -v --rmi local` (exit code `0`) and deleted the temporary env, state, and smoke-script files (`TEMP_ENV_REMOVED=True`).
  - Confirmed via `docker ps` and `docker volume ls` that your live `lastcall-postgres`, `lastcall-backend`, `lastcall-frontend` containers and `project_lastcall_pgdata` volume remained continuously `healthy` and completely untouched.

---

## H. Security Assessment

| Area | Current State | Assessment (Local/CI vs Internet Production) |
|---|---|---|
| **Non-Root Execution** | Both `backend` and `frontend` run as unprivileged `USER node` (`uid=1000`); `/app/*` files including `docker-entrypoint.sh` are owned by `node:node`. | **Good** for both local/CI and production. |
| **Secret Handling** | `.env` is excluded by `.gitignore` and both `.dockerignore` files; no secrets baked into images; Compose requires `POSTGRES_*` and `JWT_SECRET` via `${VAR:?...}`; backend rejects weak/placeholder `JWT_SECRET` at startup. | **Good** for local/CI. Internet-facing production should inject secrets via a dedicated runtime secrets store rather than a `.env` file on disk. |
| **Network & Port Exposure** | Containers communicate internally over bridge network `lastcall_network` (`postgres:5432`, `backend:3001`). Compose publishes host ports `5432`, `3001`, `3000` on `0.0.0.0` by default. | **Acceptable** for local development. In an Internet-facing deployment, PostgreSQL (`5432`) must NOT be published to `0.0.0.0` (remove host port or bind `127.0.0.1`), and traffic should enter via a TLS-terminating reverse proxy with `COOKIE_SECURE=true` and `TRUST_PROXY=1`. |
| **Runtime Image Contents** | Multi-stage builds exclude TypeScript compilers, Vitest, ESLint, `embedded-postgres`, and source trees from final images; `frontend` ships minimal Next.js standalone output (`432MB`). `backend` retains `prisma` CLI in `dependencies` so `prisma migrate deploy` runs at startup (`904MB`). | **Good** for local/CI assignment architecture. For lean production images later, migrations can run as a separate release job so `prisma` CLI and engine binaries can be trimmed further. |
| **Volume Persistence & Restarts** | Named volume `lastcall_pgdata` with `restart: unless-stopped` and verified persistence across restarts. | **Good** for single-host Compose. Production requires scheduled automated `pg_dump` off-host backups. |

---

## I. Changes Made

| File | Justification |
|---|---|
| `back/Dockerfile` | Improved Docker layer caching (run initial `prisma generate` before `COPY src ./src`), normalized `docker-entrypoint.sh` CRLF & `0755` permissions in `builder` so `runner` preserves `node:node` ownership cleanly without an extra root layer, and copied `scripts/refresh-demo-windows.mjs` so `npm run demo:refresh-windows` works inside the backend container. |
| `back/.dockerignore` | Excluded `*.tsbuildinfo`, `tmp`/`temp`/`*.tmp`, OS files, `.agents`, `.claude`, `test/`, `Dockerfile`, `.dockerignore`, and Markdown docs to keep the build context clean and deterministic for CI/CD. |
| `front/.dockerignore` | Excluded `coverage`, `*.tsbuildinfo`, `tmp`/`temp`/`*.tmp`, OS files, `Dockerfile`, `.dockerignore`, and Markdown docs so unrelated edits do not invalidate `COPY . .` build cache in `front/Dockerfile`. |
| `.env.example` | Documented `LASTCALL_CONTAINER_PREFIX=lastcall` to match `docker-compose.yml` completely. |
| `README.md` | Documented the full 10-step Docker workflow (`config --quiet`, `build`, `up -d --wait`, `ps`, `logs`), added `LASTCALL_CONTAINER_PREFIX` to the env reference table, and explicitly contrasted `docker compose stop`, `docker compose down`, and destructive `docker compose down -v`. |
| `DOCKER_PHASE1_REPORT.md` | Created this Phase 1 Docker validation and acceptance report. |

---

## J. Remaining Limitations

| # | Limitation | Severity | Impact | Blocks Phase 2 (GitHub Actions)? | Suggested Action |
|---|---|---|---|---|---|
| 1 | **Backend image size (`904MB`) includes `prisma` CLI + Debian slim base** | Low | Slightly slower image pushes/pulls in CI, because `prisma` CLI is kept in runtime `dependencies` to execute `prisma migrate deploy` in `docker-entrypoint.sh`. | **No** | Acceptable for single-host Compose & Phase 2 CI; optionally split migrations into a dedicated release step if optimizing image size later. |
| 2 | **PostgreSQL host port `5432` published to `0.0.0.0` in `docker-compose.yml`** | Low (local dev) / High (public server) | Convenient for local DB tools on a developer laptop, but unsafe if deployed directly on a public Internet server without a firewall. | **No** | Keep for local dev; use a production override file (removing `postgres` `ports:` and placing TLS reverse proxy in front) before any public server deployment. |
| 3 | **Unpinned base image minor tags (`node:24-bookworm-slim`, `postgres:17-alpine`)** | Low | Upstream patch updates can subtly shift base OS packages across rebuilds. | **No** | Optionally pin digests or track updates via CI vulnerability scanning in Phase 2+. |
| 4 | **Local HTTP defaults (`COOKIE_SECURE=false`, `TRUST_PROXY=false`)** | Informational | Appropriate for `http://localhost`; must be flipped (`COOKIE_SECURE=true`, `TRUST_PROXY=1`, HTTPS `FRONTEND_URL`) behind TLS in production. | **No** | Already enforced fail-fast in `security.config.ts` when `NODE_ENV=production` and `FRONTEND_URL` uses `https://`. |
| 5 | **Pre-existing uncommitted Sign-In/Sign-Up UI changes currently share the `devops` working tree** | Informational | Preserved intact per your instruction; these files were baked into the `elaa_phase1-frontend` build and passed `/login` and `/register` HTTP `200` checks cleanly. | **No** | Review and commit UI changes separately from Phase 1 Docker changes if you prefer clean commit separation before starting Phase 2. |

---

## K. Final Decision

### **PASS WITH LIMITATIONS — READY FOR PHASE 2**

**Evidence:**
- `docker compose config --quiet` passed (`exit 0`) for both default and isolated `elaa_phase1` configurations.
- Both `elaa_phase1-backend` (`904MB`) and `elaa_phase1-frontend` (`432MB`) built cleanly (`exit 0`) using multi-stage `node:24-bookworm-slim` builds with verified non-root `node` execution (`uid=1000`), generated Prisma Client export post-prune, and Next.js 16.5.3 standalone output.
- All three isolated services (`postgres`, `backend`, `frontend`) started cleanly (`up -d --wait`, `exit 0`), applied all 3 Prisma migrations via internal Docker DNS `postgres:5432` with special characters in the DB password, and reported `(healthy)`.
- All 6 HTTP route checks (`/health`, `/api/docs`, `/`, `/offers`, `/login`, `/register`), `/offers/<id>` SSR check, and all 8 application-level smoke scenarios (registration, auth, marketplace load, offer creation, reservation, dashboard visibility with masked partner code, and counter pickup verification) passed (`exit 0`).
- Full stack restart (`docker compose -p elaa_phase1 ... restart`, `exit 0`) restored all 3 containers to `(healthy)` and preserved all PostgreSQL users, offers, and `PICKED_UP` reservation records (`exit 0`).
- Isolated cleanup removed only `elaa_phase1` resources (`exit 0`), leaving your running `lastcall-*` containers and `project_lastcall_pgdata` volume healthy and untouched.
- Documented limitations (backend image size from runtime Prisma CLI, local `0.0.0.0:5432` port convenience, floating base tags, and production TLS settings) are non-critical for local Docker Compose and do not block moving to **Phase 2 (GitHub Actions CI/CD)**.
