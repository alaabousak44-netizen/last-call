# LastCall Monitoring & Observability (Prometheus + Grafana)

Phase 3 adds production-style metrics collection and visualization to the **LastCall** stack using **Prometheus** and **Grafana**, integrated directly into the existing [docker-compose.yml](../docker-compose.yml) and `lastcall_network`.

> **Scope note:** This phase covers **metrics and visualization only** (`prom-client` + Prometheus + Grafana). Log aggregation (Loki / Grafana Alloy / ELK) is intentionally excluded from this phase.

---

## 1. Monitoring Architecture

```mermaid
flowchart LR
    Browser["Browser / User"]
    Front["Next.js Frontend\nfrontend:3000\n(host: localhost:3000)"]
    Back["NestJS Backend\nbackend:3001\n(GET /metrics, GET /health)"]
    DB[("PostgreSQL 17\npostgres:5432")]
    Prom["Prometheus\nprometheus:9090\n(host: 127.0.0.1:9090)"]
    Graf["Grafana\ngrafana:3000\n(host: 127.0.0.1:3002)"]

    subgraph DockerNetwork["Docker Compose Network (lastcall_network)"]
        Front -- "Internal SSR\nhttp://backend:3001" --> Back
        Back -- "Prisma / SQL" --> DB
        Prom -- "Scrape every 15s\nhttp://backend:3001/metrics" --> Back
        Prom -- "Self-scrape\nhttp://localhost:9090/metrics" --> Prom
        Graf -- "PromQL (auto-provisioned)\nhttp://prometheus:9090" --> Prom
    end

    Browser -- "UI" --> Front
    Browser -- "API" --> Back
    Browser -- "Metrics & Targets" --> Prom
    Browser -- "Dashboards" --> Graf
```

### How it works
1. **LastCall Backend (`backend:3001`)** uses `prom-client` (`^15.1.3`) to collect Node.js/process default metrics and HTTP request metrics via Express middleware registered before NestJS routes. It exposes them in Prometheus exposition format at `GET /metrics` (excluded from the `/api/v1` prefix, marked `@Public()`, and excluded from HTTP request counters).
2. **Prometheus (`prometheus:9090`)** reads [monitoring/prometheus/prometheus.yml](../monitoring/prometheus/prometheus.yml), scrapes `backend:3001/metrics` and itself (`localhost:9090/metrics`) every **15 seconds**, and stores time-series data in the persistent Docker volume `lastcall_prometheus_data` (retention: `15d` or `2GB`).
3. **Grafana (`grafana:3000`, host `127.0.0.1:3002`)** automatically provisions:
   - The default **Prometheus** data source (`http://prometheus:9090`, UID `prometheus`) via [monitoring/grafana/provisioning/datasources/prometheus.yml](../monitoring/grafana/provisioning/datasources/prometheus.yml).
   - The **LastCall Backend Monitoring** dashboard via [monitoring/grafana/provisioning/dashboards/dashboards.yml](../monitoring/grafana/provisioning/dashboards/dashboards.yml) and [monitoring/grafana/dashboards/lastcall-overview.json](../monitoring/grafana/dashboards/lastcall-overview.json).
   - Runtime state is persisted in the `lastcall_grafana_data` Docker volume.

---

## 2. Port Allocation & Conflict Avoidance

| Service | Compose Name | Internal Port | Host Binding | URL |
|---------|--------------|---------------|--------------|-----|
| Frontend (Next.js) | `frontend` | `3000` | `0.0.0.0:3000` | http://localhost:3000 |
| Backend (NestJS) | `backend` | `3001` | `0.0.0.0:3001` | http://localhost:3001 |
| PostgreSQL 17 | `postgres` | `5432` | `0.0.0.0:5432` | — |
| **Prometheus** | `prometheus` | `9090` | `127.0.0.1:9090` | http://localhost:9090 |
| **Grafana** | `grafana` | `3000` | `127.0.0.1:3002` | http://localhost:3002 |

> **Why port `3002` for Grafana?** The Next.js frontend already occupies host port `3000`, which is Grafana's default host port. Mapping `${GRAFANA_PORT:-3002}:3000` avoids the port conflict without changing any existing application ports. Both Prometheus and Grafana bind to `127.0.0.1` so they are accessible locally without exposing internal monitoring UIs to external networks.

> **Public exposure note for `/metrics`:** In Docker Compose, Prometheus scrapes `http://backend:3001/metrics` strictly over the internal `lastcall_network`. Because the backend listens on port `3001` for local browser API traffic, `/metrics` is reachable on `http://localhost:3001/metrics` for local testing. In a production deployment behind a reverse proxy (Nginx, Caddy, Traefik, or an ingress controller), deny external access to `/metrics` (and restrict Prometheus/Grafana to private networking or authenticated VPN access).

---

## 3. Exposed Backend Metrics

Implementation files:
- [back/src/metrics/metrics.service.ts](../back/src/metrics/metrics.service.ts) — Dedicated `prom-client` `Registry` with default label `service="lastcall-backend"`, default Node.js/process metrics, and HTTP metric definitions.
- [back/src/metrics/metrics.middleware.ts](../back/src/metrics/metrics.middleware.ts) — Express middleware registered in `configureApp()` so guards (`401`/`403`/`429`), validation (`400`), unmatched routes (`404`), exceptions (`500`), and premature disconnects (`499`) are all captured accurately.
- [back/src/metrics/metrics.controller.ts](../back/src/metrics/metrics.controller.ts) — `GET /metrics` controller (`@Public()`, `@ApiExcludeController()`, `Cache-Control: no-store`).
- [back/src/metrics/metrics.module.ts](../back/src/metrics/metrics.module.ts) — NestJS module exporting `MetricsService`.

### Application HTTP Metrics
| Metric | Type | Labels | Description |
|--------|------|--------|-------------|
| `http_requests_total` | Counter | `method`, `route`, `status_code`, `service` | Total HTTP requests processed (excludes `/metrics`). |
| `http_request_duration_seconds` | Histogram | `le`, `method`, `route`, `status_code`, `service` | Request duration histogram (`0.005s` to `10s` buckets). |
| `http_requests_in_progress` | Gauge | `method`, `service` | Number of HTTP requests currently in flight. |

### Label & Privacy Guardrails
- `route` uses Express route templates (e.g., `/api/v1/offers/:id`) rather than raw URLs.
- Unmatched `404` paths collapse to `unmatched` to prevent cardinality explosions from scanners or arbitrary IDs.
- Swagger docs collapse to `/api/docs`; `OPTIONS` preflights without a matched route collapse to `preflight`.
- Query strings are always stripped.
- `/metrics` scrapes are excluded from `http_requests_total`, `http_request_duration_seconds`, and `http_requests_in_progress`.
- No user IDs, email addresses, reservation IDs, pickup codes, JWT tokens, or raw URLs are ever used as metric labels.
- Requests aborted before response completion decrement `http_requests_in_progress` and record status code `499`.

### Default Node.js & Process Metrics (`prom-client`)
- `process_cpu_seconds_total`, `process_cpu_user_seconds_total`, `process_cpu_system_seconds_total`
- `process_resident_memory_bytes`
- `process_start_time_seconds`
- `nodejs_heap_size_used_bytes`, `nodejs_heap_size_total_bytes`, `nodejs_external_memory_bytes`
- `nodejs_eventloop_lag_seconds`, `nodejs_eventloop_lag_mean_seconds`, `nodejs_eventloop_lag_p99_seconds`
- `nodejs_gc_duration_seconds`
- `nodejs_active_handles_total`, `nodejs_active_requests_total`, `nodejs_version_info`

---

## 4. Grafana Dashboard Panels

Dashboard: **LastCall Backend Monitoring** (Folder: `LastCall`, UID: `lastcall-backend-overview`, auto-refresh: `15s`, default range: `Last 15 minutes`).

| # | Panel Title | Type | PromQL Query | Purpose |
|---|-------------|------|--------------|---------|
| 1 | Backend Target Health | Stat | `up{job="lastcall-backend"}` | Instant UP/DOWN status of the backend scrape target. |
| 2 | Prometheus Target Health | Stat | `up{job="prometheus"}` | Instant UP/DOWN status of Prometheus self-monitoring. |
| 3 | Backend Process Uptime | Stat | `time() - process_start_time_seconds{job="lastcall-backend"}` | Seconds since the NestJS process started. |
| 4 | Total HTTP Request Rate | Stat | `sum(rate(http_requests_total{job="lastcall-backend"}[$__rate_interval])) or vector(0)` | Current requests/second across all endpoints. |
| 5 | HTTP Error Ratio (4xx + 5xx) | Stat | `100 * (sum(rate(http_requests_total{job="lastcall-backend",status_code=~"[45].."}[$__rate_interval])) or vector(0)) / clamp_min(sum(rate(http_requests_total{job="lastcall-backend"}[$__rate_interval])), 1e-9)` | Percentage of requests returning 4xx or 5xx. |
| 6 | Requests In Progress | Stat | `sum(http_requests_in_progress{job="lastcall-backend"}) or vector(0)` | Current concurrent in-flight HTTP requests. |
| 7 | Total HTTP Request Rate Over Time | Timeseries | `sum(rate(http_requests_total{job="lastcall-backend"}[$__rate_interval])) or vector(0)` | Historical throughput (req/s). |
| 8 | HTTP Requests by Status Code | Timeseries (stacked bars) | `sum by (status_code) (rate(http_requests_total{job="lastcall-backend"}[$__rate_interval]))` | Traffic grouped by HTTP status code (`2xx`, `3xx`, `4xx`, `5xx`). |
| 9 | HTTP Error Rate (4xx & 5xx) | Timeseries | `sum(rate(http_requests_total{job="lastcall-backend",status_code=~"4.."}[$__rate_interval])) or vector(0)` and `5..` | Client vs server error rate trend. |
| 10 | HTTP Request Duration (p50, p95, p99) | Timeseries | `histogram_quantile(0.50|0.95|0.99, sum by (le) (rate(http_request_duration_seconds_bucket{job="lastcall-backend"}[$__rate_interval])))` | Latency percentiles in seconds. |
| 11 | Requests Currently In Progress by Method | Timeseries | `http_requests_in_progress{job="lastcall-backend"}` | Concurrency over time broken down by HTTP method. |
| 12 | Top 10 Routes by Request Rate | Timeseries | `topk(10, sum by (method, route) (rate(http_requests_total{job="lastcall-backend"}[$__rate_interval])))` | Most active normalized routes. |
| 13 | Backend CPU Usage | Timeseries | `rate(process_cpu_seconds_total{job="lastcall-backend"}[$__rate_interval]) * 100` (plus user & system) | Node.js CPU utilization percentage. |
| 14 | Backend Memory Usage | Timeseries | `process_resident_memory_bytes{job="lastcall-backend"}` | Resident set size (RSS) memory footprint. |
| 15 | Node.js Heap Usage | Timeseries | `nodejs_heap_size_used_bytes`, `nodejs_heap_size_total_bytes`, `nodejs_external_memory_bytes` | V8 heap used/total and external memory. |
| 16 | Node.js Event Loop Lag | Timeseries | `nodejs_eventloop_lag_mean_seconds`, `nodejs_eventloop_lag_p99_seconds` | Event loop responsiveness. |
| 17 | Prometheus Target Health Table | Table | `up` (instant table) | Tabular overview of all scraped targets and labels. |

---

## 5. Environment Variables

Add these variables to your root `.env` (see [.env.example](../.env.example)):

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `PROMETHEUS_PORT` | No | `9090` | Host port bound on `127.0.0.1` for Prometheus. |
| `GRAFANA_PORT` | No | `3002` | Host port bound on `127.0.0.1` for Grafana (avoids frontend port `3000`). |
| `GRAFANA_ADMIN_USER` | No | `admin` | Grafana administrator username. |
| `GRAFANA_ADMIN_PASSWORD` | **Yes** | — | Grafana administrator password (use a strong unique value outside local dev). |

Grafana disables anonymous access (`GF_AUTH_ANONYMOUS_ENABLED=false`) and self-signup (`GF_USERS_ALLOW_SIGN_UP=false`).

---

## 6. Starting, Stopping & Restarting the Monitoring Stack

### Start the full stack (application + monitoring)
```bash
docker compose build backend
docker compose up -d --wait
```

### Start only backend + monitoring (without frontend or browser)
```bash
docker compose up -d --wait postgres backend prometheus grafana
```

### Check container status & health
```bash
docker compose ps
```

### Restart monitoring services (data & provisioning preserved)
```bash
docker compose restart prometheus grafana
```

### Stop monitoring services safely (volumes preserved)
```bash
docker compose stop prometheus grafana
```

### Stop entire stack (volumes preserved)
```bash
docker compose down
```
> Do **not** pass `-v` unless you intentionally want to delete `lastcall_pgdata`, `lastcall_prometheus_data`, and `lastcall_grafana_data`.

---

## 7. Verification Steps

1. **Check backend metrics endpoint**
   ```bash
   curl -i http://localhost:3001/metrics | head -n 40
   ```
   Confirm `HTTP/1.1 200 OK`, `Content-Type: text/plain; ...`, and lines for `http_requests_total`, `http_request_duration_seconds`, `http_requests_in_progress`, `process_cpu_seconds_total`, and `nodejs_heap_size_used_bytes`.

2. **Check Prometheus targets**
   Open http://localhost:9090/targets or query the API:
   ```bash
   curl -s http://localhost:9090/api/v1/targets
   ```
   Confirm both `lastcall-backend` (`http://backend:3001/metrics`) and `prometheus` (`http://localhost:9090/metrics`) report `"health":"up"`.

3. **Generate traffic and verify metric changes**
   ```bash
   curl -s http://localhost:3001/health > /dev/null
   curl -s http://localhost:3001/api/v1/offers > /dev/null
   curl -s http://localhost:3001/api/v1/offers/stats > /dev/null
   curl -s http://localhost:3001/api/v1/does-not-exist > /dev/null
   ```
   After 15–30 seconds, query Prometheus:
   ```bash
   curl -s "http://localhost:9090/api/v1/query?query=http_requests_total"
   ```

4. **Verify Grafana provisioning**
   Open http://localhost:3002, sign in with `GRAFANA_ADMIN_USER` / `GRAFANA_ADMIN_PASSWORD`:
   - Navigate to **Connections → Data sources** and confirm **Prometheus** (`http://prometheus:9090`) is configured as the default data source.
   - Navigate to **Dashboards → LastCall → LastCall Backend Monitoring** and confirm all panels render live data.

---

## 8. Troubleshooting

| Symptom | Likely Cause | Fix |
|---------|--------------|-----|
| `lastcall-backend` target is `DOWN` in Prometheus | Backend image not rebuilt after adding `MetricsModule`, or backend unhealthy | Run `docker compose build backend && docker compose up -d --wait backend`, then inspect `docker compose logs backend`. |
| Grafana fails to start with `GRAFANA_ADMIN_PASSWORD` error | Missing variable in root `.env` | Add `GRAFANA_ADMIN_PASSWORD=<your-password>` to `.env`. |
| Grafana host port `3002` already in use | Another process is listening on `3002` | Set `GRAFANA_PORT=3003` (or another free port) in `.env` and restart Grafana. |
| Dashboard shows `No data` for rate/quantile panels | Too few scrapes collected yet (rate needs >= 2 scrapes over `15s` interval) | Wait 30–60 seconds, generate a few requests to `http://localhost:3001/health` or `/api/v1/offers`, and refresh Grafana. |
| `prometheus.yml` change not picked up | Prometheus only reloads on restart or `POST /-/reload` | Run `curl -X POST http://localhost:9090/-/reload` (lifecycle reload is enabled) or `docker compose restart prometheus`. |
| `permission denied` on Grafana volume | Host bind-mount ownership issue | Only `provisioning/` and `dashboards/` are bind-mounted `:ro`; `/var/lib/grafana` uses a named Docker volume (`lastcall_grafana_data`). Check `docker compose logs grafana` for exact file errors. |
