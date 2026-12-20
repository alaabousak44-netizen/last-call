# Loki & Grafana Alloy Centralized Logging — Not Implemented

**Inspection date:** 2026-12-21  
**Status:** `NOT VERIFIED / NOT IMPLEMENTED`

## Findings

Inspection of the existing repository confirmed that **Grafana Loki** and **Grafana Alloy** (or any equivalent ELK / Promtail / Fluent Bit centralized logging stack) are **not implemented** in this project as of commit `0be3231`:

- [docker-compose.yml](../../../docker-compose.yml) defines 5 services only: `postgres`, `backend`, `frontend`, `prometheus`, and `grafana`.
- [monitoring/](../../../monitoring/) contains Prometheus scrape configuration and Grafana monitoring datasource/dashboard provisioning only (`monitoring/prometheus/prometheus.yml`, `monitoring/grafana/provisioning/`, `monitoring/grafana/dashboards/lastcall-overview.json`).
- No Loki configuration, Alloy configuration, Loki Grafana data source, or centralized logging dashboard exists.

Note: The backend itself emits structured JSON logs to stdout (`LOG_FORMAT=json`) with sensitive field redaction configured in `back/src/main.ts` (`password`, `passwordHash`, `authorization`, `cookie`, `token`, `jwtSecret`, `pickupCode`), visible via `docker compose logs backend` (captured in `docs/evidence/02-testing/docker/docker-compose-logs-tail.txt`).

Per the evidence collection rules, **no Loki/Alloy screenshots were fabricated**. Once a separate logging phase implements Loki and Grafana Alloy, real evidence should be placed in this directory.
