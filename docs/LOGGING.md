# LastCall Centralized Logging (Grafana Loki + Grafana Alloy)

This Bonus phase extends **LastCall** with centralized log collection, storage, search, and visualization using **Grafana Alloy** and **Grafana Loki**, integrated directly into the existing [docker-compose.yml](../docker-compose.yml), `lastcall_network`, and existing **Grafana** instance.

> **Scope & separation of concerns:** Metrics (Phase 3) and logs (Bonus Phase) are **independent pipelines** that converge inside the same Grafana UI. Prometheus and the existing LastCall metrics dashboard remain completely intact. Distributed tracing is outside the scope of this phase.

---

## 1. Dual Observability Architecture

```mermaid
flowchart LR
    subgraph Apps["LastCall Application Services"]
        Back["NestJS Backend\nbackend:3001\n(JSON stdout + /metrics)"]
        Front["Next.js Frontend\nfrontend:3000\n(SSR stdout/stderr)"]
        DB[("PostgreSQL 17\npostgres:5432\n(stderr logs)")]
    end

    subgraph LogsPipeline["Logs Pipeline (Bonus Phase)"]
        Alloy["Grafana Alloy\nalloy:12345\n(Docker discovery + processing)"]
        Loki[("Grafana Loki\nloki:3100\n(TSDB v13, 168h retention)")]
    end

    subgraph MetricsPipeline["Metrics Pipeline (Phase 3)"]
        Prom[("Prometheus\nprometheus:9090\n(15s scrape, 15d retention)")]
    end

    Graf["Existing Grafana\ngrafana:3000\n(host: 127.0.0.1:3002)"]

    Back -- "stdout/stderr\n(via Docker socket :ro)" --> Alloy
    Front -- "stdout/stderr\n(via Docker socket :ro)" --> Alloy
    DB -- "stdout/stderr\n(via Docker socket :ro)" --> Alloy
    Alloy -- "HTTP push\n/loki/api/v1/push" --> Loki
    Loki -- "LogQL (provisioned)" --> Graf

    Prom -- "Scrape /metrics" --> Back
    Prom -- "PromQL (provisioned)" --> Graf
```

### Component Roles
- **Grafana Alloy (`grafana/alloy:v1.7.5`)** — Discovers running LastCall containers via Docker metadata, reads stdout/stderr, parses JSON and PostgreSQL log formats, normalizes severity levels, attaches low-cardinality labels (`service`, `environment`, `level`, `container`) and structured metadata (`request_id`, `http_method`, `http_route`, `status_code`, `duration_ms`), applies defense-in-depth redaction, and pushes streams to Loki. *(Promtail is intentionally not used.)*
- **Grafana Loki (`grafana/loki:3.4.2`)** — Single-node centralized log store using TSDB schema `v13` on a persistent local Docker volume (`lastcall_loki_data`), with `168h` (7-day) retention and compaction enabled. Strictly internal on `lastcall_network` (no host port published).
- **Existing Grafana (`grafana/grafana:11.6.0`, `http://localhost:3002`)** — Automatically provisions both **Prometheus** (default, UID `prometheus`) and **Loki** (UID `loki`) data sources plus both dashboards (`LastCall Backend Monitoring` and `LastCall Centralized Logging`).

---

## 2. How Each Service Produces & Formats Logs

### A. NestJS Backend (`service="backend"`)
- Uses NestJS 12's built-in `ConsoleLogger` configured in [back/src/main.ts](../back/src/main.ts) with `json: true` (controlled via `LOG_FORMAT=json`).
- **Structured request logging** ([back/src/common/interceptors/request-logging.interceptor.ts](../back/src/common/interceptors/request-logging.interceptor.ts)):
  - Emits clean single-encoded JSON objects with `service`, `environment`, `requestId`, `method`, normalized `route` (e.g. `/api/v1/offers/:id`), `statusCode`, and `durationMs`.
  - Validates incoming `X-Request-Id` (`^[\w.-]{1,128}$`) or generates a UUIDv4, propagates it through the request lifecycle, and returns it in the `X-Request-Id` response header.
  - Excludes `/metrics` scrape noise from HTTP request logs.
  - Does **not** log `userId`, email addresses, request bodies, query strings, cookies, tokens, or pickup codes.
- **Exception & auth rejection logging** ([back/src/common/filters/all-exceptions.filter.ts](../back/src/common/filters/all-exceptions.filter.ts)):
  - Ensures guard rejections (`401`, `403`, `429`) also receive/return a valid `X-Request-Id` and emit structured `warn` logs.
  - Logs `5xx` and unhandled exceptions at `error` level with normalized `route` and `requestId`.
- **Business events** already emitted by domain services:
  - Registration & login (`auth.service.ts`)
  - Business updates (`businesses.service.ts`)
  - Offer create/update/status transitions (`offers.service.ts`)
  - Reservation create/pickup/cancel/expire (`reservations.service.ts`)
  - PostgreSQL connect/disconnect (`prisma.service.ts`) and demo bootstrap (`database-bootstrap.service.ts`)
- **Log level mapping in Alloy:** `log → info`, `fatal → error`, `verbose → debug`, `warn → warn`, `error → error`, `debug → debug`.

### B. Next.js Frontend (`service="frontend"`)
- Server-side stdout/stderr logs (startup messages, SSR errors, unexpected runtime errors) are collected automatically by Alloy from the Docker container.
- [front/lib/api.ts](../front/lib/api.ts) emits structured JSON errors (`service: "lastcall-frontend"`, `level: "error"`, `method`, sanitized `route`, `statusCode`, `error`) to `console.error` only when **server-side** (`typeof window === "undefined"`) backend API requests fail due to network errors or `5xx` responses.
- **Limitation:** Browser/client-side `console.*` logs are **not** sent to Docker stdout/stderr and therefore are **not** collected by Alloy. Collecting browser-side logs would require a separate client telemetry SDK/endpoint, which is outside the scope of this Docker-based logging architecture.

### C. PostgreSQL 17 (`service="postgres"`)
- Standard PostgreSQL 17 container logs (startup, shutdown, checkpoints, connection errors, SQL/constraint errors, warnings) are collected directly from Docker stderr.
- Verbose SQL statement logging (`log_statement = all`) is intentionally **not** enabled to avoid excessive noise and exposing sensitive query parameters.
- **Severity mapping in Alloy:** `ERROR`/`FATAL`/`PANIC → error`, `WARNING`/`NOTICE → warn`, `DEBUG* → debug`, `LOG`/`INFO`/other → `info`.

---

## 3. Alloy Discovery, Processing & Cardinality Rules

Configuration file: [monitoring/alloy/config.alloy](../monitoring/alloy/config.alloy)

- **Discovery:** Uses `discovery.docker` + `discovery.relabel` keeping **only** containers whose name contains `lastcall` and whose `com.docker.compose.service` label matches `(backend|frontend|postgres)`. Alloy, Loki, Prometheus, Grafana, and unrelated host containers are excluded.
- **Low-cardinality indexed labels only:**
  - `service` (`backend`, `frontend`, `postgres`)
  - `container` (container name without leading `/`)
  - `environment` (`docker`)
  - `level` (`info`, `warn`, `error`, `debug`)
- **High-cardinality fields kept as structured metadata (NOT indexed labels):**
  - `context`, `request_id`, `http_method`, `http_route`, `status_code`, `duration_ms`
- **Never used as labels:** user IDs, email addresses, reservation IDs, request IDs, pickup codes, raw URLs, tokens, or arbitrary query parameters.
- **Position persistence:** `lastcall_alloy_data` stores Alloy's Docker log read offsets so container restarts resume cleanly.

---

## 4. Loki Storage & Retention

Configuration file: [monitoring/loki/loki-config.yml](../monitoring/loki/loki-config.yml)

- **Image:** `grafana/loki:3.4.2` (single-node filesystem mode, `auth_enabled: false` strictly inside `lastcall_network`)
- **Schema:** TSDB `v13` (`from: 2024-01-01`, `index_period: 24h`)
- **Storage:** Persistent named volume `lastcall_loki_data` mounted at `/loki`
- **Retention:** `168h` (7 days), `retention_enabled: true` with compactor interval `10m` and delete delay `2h`
- **Structured metadata:** `allow_structured_metadata: true`
- **Analytics:** `reporting_enabled: false`

---

## 5. Grafana Provisioning & Dashboard Panels

- **Data source:** [monitoring/grafana/provisioning/datasources/loki.yml](../monitoring/grafana/provisioning/datasources/loki.yml) (`name: Loki`, `uid: loki`, `url: http://loki:3100`, `isDefault: false` so Prometheus remains default).
- **Dashboard:** [monitoring/grafana/dashboards/lastcall-logging.json](../monitoring/grafana/dashboards/lastcall-logging.json)
  - Folder: `LastCall`
  - Title: `LastCall Centralized Logging — Alaa Boussak (20232022083)`
  - UID: `lastcall-logging-overview`
  - Template variables: `Service` (multi-select: `All`, `backend`, `frontend`, `postgres`) and `Search` (free-text filter).

| # | Panel Title | Type | LogQL Expression |
|---|-------------|------|------------------|
| 1 | Total Log Lines (Range) | Stat | `sum(count_over_time({service=~"$service", environment="docker"}[$__interval]))` |
| 2 | Error Logs (All Services) | Stat | `sum(count_over_time({service=~"$service", level="error"}[$__interval]))` |
| 3 | Warning Logs (All Services) | Stat | `sum(count_over_time({service=~"$service", level="warn"}[$__interval]))` |
| 4 | Active Reporting Services | Stat | `count(sum by (service) (count_over_time({service=~"backend|frontend|postgres"}[$__range])))` |
| 5 | Total Log Volume by Service | Timeseries | `sum by (service) (count_over_time({service=~"$service", environment="docker"}[$__interval]))` |
| 6 | Logs Grouped by Severity | Timeseries | `sum by (level) (count_over_time({service=~"$service", environment="docker"}[$__interval]))` |
| 7 | Backend Log Activity Over Time | Timeseries | `sum by (level) (count_over_time({service="backend"}[$__interval]))` |
| 8 | PostgreSQL Log Activity Over Time | Timeseries | `sum by (level) (count_over_time({service="postgres"}[$__interval]))` |
| 9 | Backend Error Logs | Logs | `{service="backend", level="error"}` |
| 10 | Frontend Error Logs | Logs | `{service="frontend", level="error"}` |
| 11 | PostgreSQL Error Logs | Logs | `{service="postgres", level="error"}` |
| 12 | Warning Logs | Logs | `{service=~"$service", level="warn"}` |
| 13 | Recent Logs (Filtered) | Logs | `{service=~"$service", environment="docker"} |= "$search"` |

---

## 6. Useful LogQL Queries (Grafana Explore)

Open **http://localhost:3002/explore**, choose **Loki**, and run:

```logql
# All backend logs
{service="backend"}

# Backend errors and warnings
{service="backend", level=~"error|warn"}

# Trace a single request by X-Request-Id (structured metadata filter)
{service="backend"} | request_id="<uuid-from-X-Request-Id-header>"

# Backend 401/403/429 rejections
{service="backend"} |= "Access or rate-limit rejection"

# Frontend server logs
{service="frontend"}

# PostgreSQL errors
{service="postgres", level="error"}

# Error volume per service over 5m windows
sum by (service) (count_over_time({level="error"}[5m]))
```

---

## 7. Security Considerations

- **Application-level redaction:** `ConsoleLogger` redacts `password`, `passwordHash`, `authorization`, `cookie`, `set-cookie`, `token`, `accessToken`, `refreshToken`, `jwtSecret`, `secret`, `apiKey`, `x-api-key`, `databaseUrl`, `POSTGRES_PASSWORD`, `pickupCode`, and `creditCard`.
- **Pipeline defense-in-depth redaction:** Alloy `stage.replace` masks accidental `Authorization: Bearer ...` tokens, `lastcall_token=...` cookies, and `LC-XXXXXX` pickup codes before storing logs in Loki.
- **No public ports:** Neither **Loki** (`3100`) nor **Alloy** (`12345`) publishes a host port. All log access goes through authenticated Grafana (`127.0.0.1:3002`, anonymous access disabled).
- **Docker socket read-only mount (`/var/run/docker.sock:ro`):** Required by Alloy's `discovery.docker` and `loki.source.docker` to enumerate LastCall containers and stream their stdout/stderr without modifying host log drivers. Note that even a `:ro` Docker socket mount grants read-level access to Docker API metadata on the host; in hardened multi-tenant production clusters, prefer a Docker socket proxy or Kubernetes/node-level log collector.

---

## 8. Commands & Verification

```bash
# Validate Compose, Loki, and Alloy configs
docker compose config --quiet
docker run --rm -v "$PWD/monitoring/loki/loki-config.yml:/etc/loki/loki-config.yml:ro" grafana/loki:3.4.2 -verify-config -config.file=/etc/loki/loki-config.yml
docker run --rm -v "$PWD/monitoring/alloy/config.alloy:/etc/alloy/config.alloy:ro" grafana/alloy:v1.7.5 fmt --test /etc/alloy/config.alloy

# Rebuild backend/frontend & start full stack (preserves all volumes)
docker compose build backend frontend
docker compose up -d --wait

# Check health of all 7 services
docker compose ps

# Check Loki readiness internally
docker compose exec loki wget -qO- http://127.0.0.1:3100/ready

# Restart logging services safely (preserves lastcall_loki_data & lastcall_alloy_data)
docker compose restart alloy loki
```

### Access URLs
- **Grafana Explore (Loki):** http://localhost:3002/explore
- **Grafana Logging Dashboard:** http://localhost:3002/d/lastcall-logging-overview
- **Grafana Metrics Dashboard (Phase 3):** http://localhost:3002/d/lastcall-backend-overview
- **Prometheus UI (Phase 3):** http://localhost:9090

---

## 9. Troubleshooting

| Symptom | Likely Cause | Fix |
|---------|--------------|-----|
| `No data` for `frontend` in Loki | Frontend container emits very few lines when idle (startup lines only) | Extend Grafana's time picker (e.g. `Last 1 hour` or `Last 6 hours`) or trigger an SSR route/error on `http://localhost:3000`. |
| Alloy container unhealthy or permission denied on Docker socket | Host permissions or missing socket | Verify `/var/run/docker.sock` mount in `docker-compose.yml` and inspect `docker compose logs alloy`. |
| Loki container fails startup with permission error on `/loki` | Volume ownership mismatch | Compose sets `user: "0"` on Loki for clean bind/volume access; inspect `docker compose logs loki`. |
| Old backend logs show double-encoded JSON | Backend container not rebuilt after `request-logging.interceptor.ts` update | Run `docker compose build backend && docker compose up -d --wait backend`. |
| `loki` datasource missing in Grafana | Grafana started before `loki.yml` was mounted or unhealthy | Run `docker compose restart grafana` and inspect `docker compose logs grafana`. |

---

## 10. Known Limitations

- **Client-side browser logs are not collected** (only container stdout/stderr).
- **Single-node Loki storage:** Suitable for local/single-host Docker Compose deployments; large multi-node production deployments require object storage (S3/GCS) and distributed Loki.
- **Read-only Docker socket:** Necessary for Docker discovery on Compose; consider a restricted Docker socket proxy in shared production hosts.
