import { Injectable } from '@nestjs/common';
import type { Request } from 'express';
import {
  Counter,
  Gauge,
  Histogram,
  Registry,
  collectDefaultMetrics,
} from 'prom-client';

const DEFAULT_DURATION_BUCKETS = [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10];
const ALLOWED_METHODS = new Set([
  'GET',
  'POST',
  'PUT',
  'PATCH',
  'DELETE',
  'HEAD',
  'OPTIONS',
]);

function stripQuery(rawUrl: string | undefined): string {
  if (!rawUrl) {
    return '/';
  }
  const queryIndex = rawUrl.indexOf('?');
  const pathOnly = queryIndex >= 0 ? rawUrl.slice(0, queryIndex) : rawUrl;
  const normalized = pathOnly.replace(/\/{2,}/g, '/');
  if (normalized.length > 1 && normalized.endsWith('/')) {
    return normalized.slice(0, -1);
  }
  return normalized || '/';
}

export function normalizeMethod(rawMethod: string | undefined): string {
  const upper = (rawMethod ?? 'UNKNOWN').toUpperCase();
  return ALLOWED_METHODS.has(upper) ? upper : 'OTHER';
}

export function isMetricsPath(rawUrl: string | undefined): boolean {
  return stripQuery(rawUrl) === '/metrics';
}

export function normalizeRoute(req: Partial<Request>, statusCode: number): string {
  const routeObj = req.route as { path?: unknown } | undefined;
  const routePath = typeof routeObj?.path === 'string' ? routeObj.path : undefined;

  if (routePath && !routePath.includes('*')) {
    const baseUrl = typeof req.baseUrl === 'string' ? req.baseUrl : '';
    const combined = `${baseUrl}${routePath === '/' && baseUrl ? '' : routePath}`;
    return stripQuery(combined);
  }

  const cleanPath = stripQuery(req.originalUrl ?? req.url);
  if (cleanPath === '/api/docs' || cleanPath.startsWith('/api/docs/')) {
    return '/api/docs';
  }
  if (cleanPath === '/health') {
    return '/health';
  }
  if (statusCode === 404) {
    return 'unmatched';
  }
  if (req.method?.toUpperCase() === 'OPTIONS') {
    return 'preflight';
  }
  return 'other';
}

@Injectable()
export class MetricsService {
  private readonly registry: Registry;
  private readonly httpRequestsTotal: Counter<'method' | 'route' | 'status_code'>;
  private readonly httpRequestDurationSeconds: Histogram<'method' | 'route' | 'status_code'>;
  private readonly httpRequestsInProgress: Gauge<'method'>;

  constructor() {
    this.registry = new Registry();
    this.registry.setDefaultLabels({
      service: 'lastcall-backend',
    });

    collectDefaultMetrics({
      register: this.registry,
    });

    this.httpRequestsTotal = new Counter({
      name: 'http_requests_total',
      help: 'Total number of HTTP requests processed by the LastCall backend.',
      labelNames: ['method', 'route', 'status_code'],
      registers: [this.registry],
    });

    this.httpRequestDurationSeconds = new Histogram({
      name: 'http_request_duration_seconds',
      help: 'HTTP request duration in seconds.',
      labelNames: ['method', 'route', 'status_code'],
      buckets: DEFAULT_DURATION_BUCKETS,
      registers: [this.registry],
    });

    this.httpRequestsInProgress = new Gauge({
      name: 'http_requests_in_progress',
      help: 'Number of HTTP requests currently being processed.',
      labelNames: ['method'],
      registers: [this.registry],
    });
  }

  incrementInProgress(method: string): void {
    this.httpRequestsInProgress.inc({ method });
  }

  decrementInProgress(method: string): void {
    this.httpRequestsInProgress.dec({ method });
  }

  recordHttpRequest(
    method: string,
    route: string,
    statusCode: number,
    durationSeconds: number,
  ): void {
    const labels = {
      method,
      route,
      status_code: String(statusCode),
    };
    this.httpRequestsTotal.inc(labels);
    this.httpRequestDurationSeconds.observe(labels, Math.max(0, durationSeconds));
  }

  getContentType(): string {
    return this.registry.contentType;
  }

  async getMetrics(): Promise<string> {
    return this.registry.metrics();
  }
}
