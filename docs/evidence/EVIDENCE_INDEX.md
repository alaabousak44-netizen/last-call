# LastCall — Complete Project Evidence Index

**Collection Date:** 2026-12-21 (`UTC+3`)  
**Repository:** https://github.com/alaabousak44-netizen/last-call  
**Branch / HEAD Commit:** `main` @ `0be32319ed9557e4aed34d2deeb516b939df247e`  
**Evidence Location:** `docs/evidence/`

---

## Summary Counts

| Metric | Count |
|--------|------:|
| Total PNG screenshots captured | **41** |
| Invalid / corrupted PNGs | **0** |
| Duplicate PNGs | **0** |
| Raw `.txt` command / verification outputs | **19** |
| Checks / Evidence entries **PASS** | **58** |
| Checks / Evidence entries **PARTIAL / FAIL** | **1** (`TEST-BE-05`: local Windows E2E `5/6`; passed on Linux GitHub Actions CI) |
| Areas **NOT VERIFIED / NOT IMPLEMENTED** | **0** (Bonus Phase Loki + Grafana Alloy now implemented and verified) |

> **Security & Privacy Note:** No real personal accounts, passwords, JWT tokens, cookies, or database credentials appear in any screenshot or text output. The disposable customer account (`evidence.customer.1797804061230@lastcall.test`) and its single reservation were **deleted from PostgreSQL immediately after screenshot capture** (restoring DB counts to 5 users and 1 pre-existing reservation). Partner Studio displays uncollected codes masked (`LC-••••••`).

---

## 1. Application Screenshots — Desktop (`1440 × 900`)

Folder: `docs/evidence/01-application/desktop/`

| ID | File | Description | Feature / Component | Verification Purpose | Status |
|----|------|-------------|---------------------|----------------------|--------|
| APP-01 | `01-homepage.png` | Public marketplace homepage | Next.js `/` | Live hero metrics, search, categories, layout | PASS |
| APP-02 | `02-explore-offers.png` | Explore surplus food marketplace | Next.js `/offers` | Offer cards, filters, pagination, TRY prices | PASS |
| APP-03 | `03-offer-details.png` | Offer detail & reservation view | Next.js `/offers/[id]` | Discount, Istanbul pickup window, stock | PASS |
| APP-04 | `04-login.png` | Login page | Next.js `/login` | Auth form & demo partner quick-fill UI | PASS |
| APP-05 | `05-register.png` | Registration page | Next.js `/register` | Customer / Partner onboarding UI | PASS |
| APP-06 | `06-customer-dashboard.png` | Customer dashboard (disposable test user) | Next.js `/dashboard` | KPIs, active reservation, savings snapshot | PASS |
| APP-07 | `07-partner-studio.png` | Partner Studio (seeded Altın Fırın) | Next.js `/partner` | KPIs, Counter Pickup Verification, masked `LC-••••••` code | PASS |
| APP-08 | `08-partner-create-offer.png` | Create surplus offer form | Next.js `/partner/offers/new` | Price/kuruş, pickup inputs, live preview | PASS |
| APP-09 | `09-partner-edit-offer.png` | Edit existing surplus offer | Next.js `/partner/offers/[id]/edit` | Pre-filled edit form & image controls | PASS |
| APP-10 | `10-swagger-api-docs.png` | Interactive Swagger / OpenAPI docs | NestJS `/api/docs` | Self-documented REST API endpoints | PASS |

---

## 2. Application Screenshots — Mobile (`390 × 844`)

Folder: `docs/evidence/01-application/mobile/`

| ID | File | Description | Feature / Component | Verification Purpose | Status |
|----|------|-------------|---------------------|----------------------|--------|
| MOB-01 | `01-homepage-mobile.png` | Mobile homepage | Next.js `/` | Responsive layout & mobile menu | PASS |
| MOB-02 | `02-explore-offers-mobile.png` | Mobile Explore Offers | Next.js `/offers` | Responsive filtering & cards | PASS |
| MOB-03 | `03-offer-details-mobile.png` | Mobile Offer Details | Next.js `/offers/[id]` | Responsive offer & reservation CTA | PASS |
| MOB-04 | `04-login-mobile.png` | Mobile Login | Next.js `/login` | Responsive authentication form | PASS |
| MOB-05 | `05-customer-dashboard-mobile.png` | Mobile Customer Dashboard | Next.js `/dashboard` | Responsive KPIs & reservation cards | PASS |
| MOB-06 | `06-partner-studio-mobile.png` | Mobile Partner Studio | Next.js `/partner` | Responsive partner operations | PASS |

---

## 3. Automated Testing Evidence (Raw Outputs)

> **Limitation note:** Per evidence rules forbidding fabricated/text-rendered images, terminal test outputs are preserved as complete raw `.txt` files with exact commands, timestamps, full stdout/stderr, and exit codes rather than drawn into synthetic terminal PNGs. Actual Linux execution of Backend, Frontend, and Docker jobs is visually captured in `07-ci-cd/`.

### A. Backend (`docs/evidence/02-testing/backend/`)

| ID | File | Command | Result | Status |
|----|------|---------|--------|--------|
| TEST-BE-01 | `backend-prisma-validate.txt` | `node scripts/prisma-env.mjs validate` | Schema valid (exit `0`) | PASS |
| TEST-BE-02 | `backend-tsc.txt` | `npx tsc --noEmit` | 0 TypeScript errors (exit `0`) | PASS |
| TEST-BE-03 | `backend-lint.txt` | `npm run lint` (`oxlint --type-aware`) | 0 warnings, 0 errors across 61 files (exit `0`) | PASS |
| TEST-BE-04 | `backend-unit-tests.txt` | `npm test` (Vitest) | **8/8 files, 44/44 tests passed** (exit `0`) | PASS |
| TEST-BE-05 | `backend-e2e-tests.txt` | `npm run test:e2e` (Embedded PG 17) | **5/6 passed, 1 failed locally on Windows** (`pickupStartAt` boundary returned `409` instead of `200`; `afterAll` hook timed out). Note: Linux GitHub Actions CI run `#3` (`0be3231`) passed all E2E tests. | PARTIAL |
| TEST-BE-06 | `backend-build.txt` | `npm run build` (`nest build`) | Production build succeeded (exit `0`) | PASS |

### B. Frontend (`docs/evidence/02-testing/frontend/`)

| ID | File | Command | Result | Status |
|----|------|---------|--------|--------|
| TEST-FE-01 | `frontend-typegen-tsc.txt` | `npx next typegen; npx tsc --noEmit` | 0 TypeScript errors (exit `0`) | PASS |
| TEST-FE-02 | `frontend-lint.txt` | `npm run lint` (ESLint 10) | 0 errors, 0 warnings (exit `0`) | PASS |
| TEST-FE-03 | `frontend-unit-tests.txt` | `npm test` (Node 24 test runner) | **8/8 suites, 16/16 tests passed** (exit `0`) | PASS |
| TEST-FE-04 | `frontend-build.txt` | `npm run build` (Next.js 16 Turbopack) | All 12 routes built cleanly (exit `0`) | PASS |

### C. Live Integration Checks (`docs/evidence/02-testing/integration/`)

| ID | File | Scope | Result | Status |
|----|------|-------|--------|--------|
| TEST-INT-01 | `live-integration-checks.txt` | Frontend SSR, Backend `/health` & `/metrics`, PostgreSQL-backed APIs, Auth `401`, RBAC `403`, pickup code invalid `404`, Prometheus/Grafana health, metric label sanity checks | **22/22 HTTP checks PASS**, **8/8 metrics sanity checks PASS** | PASS |

### D. Docker Compose Tests (`docs/evidence/02-testing/docker/`)

| ID | File | Command | Result | Status |
|----|------|---------|--------|--------|
| TEST-DK-01 | `docker-compose-config.txt` | `docker compose config --quiet` | Valid configuration (exit `0`) | PASS |
| TEST-DK-02 | `docker-compose-ps.txt` | `docker compose ps` | All 7 containers `Up (healthy)` (exit `0`) | PASS |
| TEST-DK-03 | `docker-compose-logs-tail.txt` | `docker compose logs --no-color --tail=40 ...` | Recent logs for backend, frontend, prometheus, grafana, postgres | PASS |

---

## 4. Docker Infrastructure Evidence

Folder: `docs/evidence/03-docker-infrastructure/`

| ID | File | Description | Component | Status |
|----|------|-------------|-----------|--------|
| INFRA-01 | `01-backend-health-endpoint.png` | Browser capture of `http://localhost:3001/health` JSON response | `lastcall-backend` + `lastcall-postgres` | PASS |
| INFRA-02 | `docker-infrastructure-summary.txt` | Running containers, `elaaproject-main_lastcall_network` bridge inspection, and 5 persistent volumes (`pgdata`, `prometheus_data`, `grafana_data`, `loki_data`, `alloy_data`) | Docker Compose infrastructure | PASS |

*(Docker Desktop GUI screenshots were not captured because commands executed in a headless shell session; `docker compose ps`, `docker network inspect`, and `docker volume ls` outputs are preserved verbatim.)*

---

## 5. Prometheus Evidence

Folder: `docs/evidence/04-prometheus/`

| ID | File | Description | Query / Endpoint | Status |
|----|------|-------------|------------------|--------|
| PROM-01 | `01-prometheus-targets-up.png` | Prometheus Target Health page | Both `lastcall-backend` (`backend:3001/metrics`) and `prometheus` **UP** | PASS |
| PROM-02 | `02-prometheus-query-up.png` | Prometheus Table query | `up` (`1` for both targets) | PASS |
| PROM-03 | `03-prometheus-query-http-requests-total.png` | Prometheus Table query | `http_requests_total` (real counts & normalized routes) | PASS |
| PROM-04 | `04-prometheus-query-status-codes.png` | Prometheus Table query | `sum by (status_code) (http_requests_total)` | PASS |
| PROM-05 | `05-prometheus-query-request-rate-graph.png` | Prometheus v3 multi-series Graph | `rate(http_requests_total{job="lastcall-backend"}[5m])` | PASS |
| PROM-06 | `06-prometheus-query-p95-latency-graph.png` | Prometheus v3 latency Graph | `histogram_quantile(0.95, sum by (le) (rate(http_request_duration_seconds_bucket{job="lastcall-backend"}[5m])))` | PASS |
| PROM-07 | `07-backend-metrics-endpoint.png` | Raw Prometheus exposition output | `http://localhost:3001/metrics` | PASS |
| PROM-08 | `prometheus-verification.txt` | Raw API output of `/api/v1/targets` & 6 PromQL queries | Prometheus HTTP API | PASS |

---

## 6. Grafana Monitoring Dashboard Evidence

Folder: `docs/evidence/05-grafana-monitoring/`

| ID | File | Description | Purpose | Status |
|----|------|-------------|---------|--------|
| GRAF-01 | `01-grafana-home.png` | Grafana Home page (authenticated) | Confirms data source & dashboard setup marked `COMPLETE` | PASS |
| GRAF-02 | `02-grafana-prometheus-datasource.png` | Provisioned Prometheus data source | Shows green `Successfully queried the Prometheus API.` verification | PASS |
| GRAF-03 | `03-grafana-dashboard-overview.png` | Dashboard top section (full banner shows `Alaa Boussak — Student ID: 20232022083`) | Target health (`UP`), uptime, request rate, error ratio, in-progress, traffic, status codes | PASS |
| GRAF-04 | `04-grafana-dashboard-http-traffic.png` | Dashboard HTTP section (breadcrumb truncated to `LastCall Backend Monitoring — Alaa Bo...`) | Error rate (`4xx`/`5xx`), latency percentiles (`p50`/`p95`/`p99`), in-progress, top routes | PASS |
| GRAF-05 | `05-grafana-dashboard-inprogress-routes.png` | Dashboard mid section (breadcrumb truncated to `LastCall Backend Monitoring — Alaa Bo...`) | In-progress by method, top 10 routes, CPU/memory transition | PASS |
| GRAF-06 | `06-grafana-dashboard-runtime-and-targets.png` | Dashboard bottom section (breadcrumb truncated to `LastCall Backend Monitoring — Alaa Bo...`) | Backend CPU, memory RSS, Node.js heap, event loop lag, Target Health table (`UP`) | PASS |
| GRAF-07 | `08-grafana-dashboard-fullpage.png` | Full-dashboard capture (`1440 × 2350`, full banner shows `Alaa Boussak — Student ID: 20232022083`) | All panels rendered simultaneously with live real metrics | PASS |
| GRAF-08 | `grafana-verification.txt` | Raw Grafana API verification | Confirms datasource, dashboard provisioning, and **25/25 panel PromQL queries PASS** | PASS |

---

## 7. Loki & Grafana Alloy Logging Evidence (Bonus Phase)

Folder: `docs/evidence/06-loki-alloy-logging/`

| ID | File | Description | Purpose / Verification | Status |
|----|------|-------------|------------------------|--------|
| LOG-01 | `01-grafana-loki-datasource.png` | Provisioned Loki datasource (`http://loki:3100`) | Shows green `Data source successfully connected.` banner | PASS |
| LOG-02 | `02-grafana-explore-backend-logs.png` | Grafana Explore `{service="backend"}` | Real NestJS JSON logs (`info: 91`, `warn: 4`) and low-cardinality labels | PASS |
| LOG-03 | `03-grafana-explore-frontend-logs.png` | Grafana Explore `{service="frontend"}` | Real Next.js server logs | PASS |
| LOG-04 | `04-grafana-explore-postgres-logs.png` | Grafana Explore `{service="postgres"}` | Real PostgreSQL 17 logs (`error: 5`, `info: 28`) | PASS |
| LOG-05 | `05-grafana-logging-dashboard-overview.png` | Logging dashboard top section | Shows `Alaa Boussak — Student ID: 20232022083` banner, counts, volume & severity | PASS |
| LOG-06 | `06-grafana-logging-dashboard-errors.png` | Logging dashboard errors & warnings | Real PostgreSQL error logs, warning logs with structured metadata | PASS |
| LOG-07 | `07-grafana-logging-dashboard-fullpage.png` | Full logging dashboard (`1440 × 2250`) | All 13 LogQL panels + identity banner rendered with real collected logs | PASS |
| LOG-08 | `loki-alloy-verification.txt` | Raw Loki/Grafana API & redaction scan output | Labels, all 3 services, `13/13` panel queries PASS, `0` leaked secrets | PASS |

---

## 8. GitHub Actions CI/CD Evidence

Folder: `docs/evidence/07-ci-cd/`

| ID | File | Description | Commit / Run | Status |
|----|------|-------------|--------------|--------|
| CI-01 | `01-github-actions-runs.png` | Workflow runs list on GitHub | All 3 runs on `main` green (`Success`) | PASS |
| CI-02 | `02-github-actions-latest-run.png` | Latest workflow run summary | Run `#3` (`50684520613`) @ `0be3231` — Backend, Frontend, Docker Build all `Success` | PASS |
| CI-03 | `03-github-actions-phase3-run.png` | Phase 3 monitoring workflow run summary | Run `#2` (`50680711621`) @ `96bc6ab` — Backend, Frontend, Docker Build all `Success` | PASS |
| CI-04 | `github-actions-runs.txt` | Raw GitHub REST API job status export | Exact timestamps, SHAs, job names & conclusions | PASS |

---

## 9. Known Limitations & Notes for Report Generation

1. **Local Windows backend E2E test (`TEST-BE-05`)** — 5/6 passed; the exact `pickupStartAt` boundary test returned `409 Conflict` instead of `200 OK` locally on Windows, while Linux GitHub Actions CI passed all jobs (`0be3231` and `96bc6ab`).
2. **Terminal / Docker Desktop screenshots** — Raw `.txt` outputs are preserved verbatim rather than drawing synthetic terminal images, and headless browser execution did not capture Docker Desktop's native GUI.
3. **Customer Dashboard pickup code** — Screenshot `APP-06` shows the disposable test reservation code `LC-59K2DB` generated for a temporary account; both the reservation and user account were deleted immediately after capture so the code is permanently invalid.
4. **Backend/Frontend Error Logs panels (`LOG-07`)** — Display `"No data"` honestly because no `5xx` or unhandled runtime errors occurred in `backend` or `frontend` during the healthy capture window.
5. **Browser console logs** — Client-side browser logs are not collected by Docker stdout/stderr (documented in `docs/LOGGING.md`).
