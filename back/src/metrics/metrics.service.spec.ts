import { EventEmitter } from 'node:events';
import type { NextFunction, Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { createHttpMetricsMiddleware } from './metrics.middleware.js';
import {
  MetricsService,
  isMetricsPath,
  normalizeMethod,
  normalizeRoute,
} from './metrics.service.js';

function createMockResponse(statusCode = 200) {
  const emitter = new EventEmitter();
  return Object.assign(emitter, {
    statusCode,
    writableEnded: false,
  }) as unknown as Response & EventEmitter & { writableEnded: boolean };
}

describe('MetricsService & HTTP metrics middleware', () => {
  it('exposes default Node.js/process metrics and Prometheus exposition format', async () => {
    const service = new MetricsService();
    const output = await service.getMetrics();

    expect(service.getContentType()).toContain('text/plain');
    expect(output).toContain('process_cpu_user_seconds_total');
    expect(output).toContain('process_resident_memory_bytes');
    expect(output).toContain('nodejs_heap_size_used_bytes');
    expect(output).toContain('process_start_time_seconds');
    expect(output).toContain('http_requests_total');
    expect(output).toContain('http_request_duration_seconds');
    expect(output).toContain('http_requests_in_progress');
  });

  it('normalizes routes and prevents high-cardinality or sensitive labels', () => {
    expect(isMetricsPath('/metrics')).toBe(true);
    expect(isMetricsPath('/metrics/')).toBe(true);
    expect(isMetricsPath('/metrics?foo=bar')).toBe(true);
    expect(isMetricsPath('/api/v1/metrics')).toBe(false);

    expect(normalizeMethod('get')).toBe('GET');
    expect(normalizeMethod('PROPFIND')).toBe('OTHER');

    expect(
      normalizeRoute(
        {
          baseUrl: '',
          route: { path: '/api/v1/offers/:id' },
          originalUrl: '/api/v1/offers/550e8400-e29b-41d4-a716-446655440000?secret=1',
        } as unknown as Request,
        200,
      ),
    ).toBe('/api/v1/offers/:id');

    expect(
      normalizeRoute(
        {
          baseUrl: '/api/v1',
          route: { path: '/reservations/verify-pickup' },
          originalUrl: '/api/v1/reservations/verify-pickup',
        } as unknown as Request,
        200,
      ),
    ).toBe('/api/v1/reservations/verify-pickup');

    expect(
      normalizeRoute(
        {
          originalUrl: '/api/v1/does-not-exist/user@example.com/LC-ABCDEF',
          method: 'GET',
        } as unknown as Request,
        404,
      ),
    ).toBe('unmatched');

    expect(
      normalizeRoute(
        {
          baseUrl: '',
          route: { path: '/api/v1*path' },
          originalUrl: '/api/v1/does-not-exist/secret-id-999',
          method: 'GET',
        } as unknown as Request,
        404,
      ),
    ).toBe('unmatched');
  });

  it('tracks counters, durations, and in-progress gauge accurately while skipping /metrics', async () => {
    const service = new MetricsService();
    const middleware = createHttpMetricsMiddleware(service);

    // /metrics request should be skipped
    const metricsNext = vi.fn();
    const metricsRes = createMockResponse(200);
    middleware(
      { method: 'GET', originalUrl: '/metrics', url: '/metrics' } as Request,
      metricsRes,
      metricsNext as unknown as NextFunction,
    );
    metricsRes.writableEnded = true;
    metricsRes.emit('finish');
    expect(metricsNext).toHaveBeenCalledTimes(1);

    // Matched API request
    const req = {
      method: 'GET',
      originalUrl: '/api/v1/offers/12345',
      url: '/api/v1/offers/12345',
      baseUrl: '',
      route: { path: '/api/v1/offers/:id' },
    } as unknown as Request;
    const res = createMockResponse(200);
    const next = vi.fn();

    middleware(req, res, next as unknown as NextFunction);
    expect(next).toHaveBeenCalledTimes(1);

    let output = await service.getMetrics();
    expect(output).toContain('http_requests_in_progress{method="GET",service="lastcall-backend"} 1');

    res.writableEnded = true;
    res.emit('finish');

    output = await service.getMetrics();
    expect(output).toContain('http_requests_in_progress{method="GET",service="lastcall-backend"} 0');
    expect(output).toContain(
      'http_requests_total{method="GET",route="/api/v1/offers/:id",status_code="200",service="lastcall-backend"} 1',
    );
    expect(output).toContain(
      'http_request_duration_seconds_count{service="lastcall-backend",method="GET",route="/api/v1/offers/:id",status_code="200"} 1',
    );
    expect(output).not.toContain('12345');
  });

  it('records 499 and decrements in-progress gauge when a client disconnects early', async () => {
    const service = new MetricsService();
    const middleware = createHttpMetricsMiddleware(service);

    const req = {
      method: 'POST',
      originalUrl: '/api/v1/reservations',
      url: '/api/v1/reservations',
      baseUrl: '',
      route: { path: '/api/v1/reservations' },
    } as unknown as Request;
    const res = createMockResponse(200);
    const next = vi.fn();

    middleware(req, res, next as unknown as NextFunction);
    res.emit('close');
    // Double-emit should be ignored
    res.emit('finish');

    const output = await service.getMetrics();
    expect(output).toContain('http_requests_in_progress{method="POST",service="lastcall-backend"} 0');
    expect(output).toContain(
      'http_requests_total{method="POST",route="/api/v1/reservations",status_code="499",service="lastcall-backend"} 1',
    );
  });

  it('counts 4xx and 5xx responses', async () => {
    const service = new MetricsService();
    const middleware = createHttpMetricsMiddleware(service);

    for (const statusCode of [400, 401, 500]) {
      const req = {
        method: 'POST',
        originalUrl: '/api/v1/auth/login',
        url: '/api/v1/auth/login',
        baseUrl: '',
        route: { path: '/api/v1/auth/login' },
      } as unknown as Request;
      const res = createMockResponse(statusCode);
      middleware(req, res, vi.fn() as unknown as NextFunction);
      res.writableEnded = true;
      res.emit('finish');
    }

    const output = await service.getMetrics();
    expect(output).toContain(
      'http_requests_total{method="POST",route="/api/v1/auth/login",status_code="400",service="lastcall-backend"} 1',
    );
    expect(output).toContain(
      'http_requests_total{method="POST",route="/api/v1/auth/login",status_code="401",service="lastcall-backend"} 1',
    );
    expect(output).toContain(
      'http_requests_total{method="POST",route="/api/v1/auth/login",status_code="500",service="lastcall-backend"} 1',
    );
  });
});
