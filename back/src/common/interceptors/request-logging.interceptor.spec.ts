import { Logger } from '@nestjs/common';
import type { CallHandler, ExecutionContext } from '@nestjs/common';
import { of, throwError } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  RequestLoggingInterceptor,
  resolveRequestId,
} from './request-logging.interceptor.js';

function createHttpContext(overrides: {
  method?: string;
  originalUrl?: string;
  url?: string;
  route?: { path: string };
  headers?: Record<string, string>;
  statusCode?: number;
}) {
  const responseHeaders = new Map<string, string>();
  const req = {
    method: overrides.method ?? 'GET',
    originalUrl: overrides.originalUrl ?? '/api/v1/offers/12345',
    url: overrides.url ?? '/api/v1/offers/12345',
    baseUrl: '',
    route: overrides.route ?? { path: '/api/v1/offers/:id' },
    header: (name: string) => overrides.headers?.[name.toLowerCase()],
  };
  const res = {
    statusCode: overrides.statusCode ?? 200,
    setHeader: (name: string, value: string) => {
      responseHeaders.set(name.toLowerCase(), value);
    },
  };
  const context = {
    getType: () => 'http',
    switchToHttp: () => ({
      getRequest: () => req,
      getResponse: () => res,
    }),
  } as unknown as ExecutionContext;
  return { context, req, res, responseHeaders };
}

describe('RequestLoggingInterceptor', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('validates incoming x-request-id and rejects invalid identifiers', () => {
    expect(resolveRequestId('req-abc_123.45')).toBe('req-abc_123.45');
    const generated = resolveRequestId('bad header\r\nInjected: true');
    expect(generated).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );
    expect(resolveRequestId('a'.repeat(200))).not.toBe('a'.repeat(200));
  });

  it('emits structured object logs with normalized route and no sensitive fields', async () => {
    const logSpy = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
    const interceptor = new RequestLoggingInterceptor();
    const { context, responseHeaders } = createHttpContext({
      headers: { 'x-request-id': 'corr-id-001' },
      originalUrl: '/api/v1/offers/550e8400-e29b-41d4-a716-446655440000?token=secret',
      route: { path: '/api/v1/offers/:id' },
      statusCode: 200,
    });

    const next: CallHandler = { handle: () => of({ ok: true }) };
    await new Promise<void>((resolve) => {
      interceptor.intercept(context, next).subscribe({ complete: () => resolve() });
    });

    expect(responseHeaders.get('x-request-id')).toBe('corr-id-001');
    expect(logSpy).toHaveBeenCalledTimes(1);
    const [message, meta] = logSpy.mock.calls[0] as [string, Record<string, unknown>];
    expect(message).toBe('Request completed');
    expect(meta).toMatchObject({
      service: 'lastcall-backend',
      requestId: 'corr-id-001',
      method: 'GET',
      route: '/api/v1/offers/:id',
      statusCode: 200,
    });
    expect(typeof meta.durationMs).toBe('number');
    expect(meta).not.toHaveProperty('userId');
    expect(JSON.stringify(meta)).not.toContain('secret');
    expect(JSON.stringify(meta)).not.toContain('550e8400');
  });

  it('skips /metrics scrape noise while still setting X-Request-Id', async () => {
    const logSpy = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
    const interceptor = new RequestLoggingInterceptor();
    const { context, responseHeaders } = createHttpContext({
      originalUrl: '/metrics',
      url: '/metrics',
      route: { path: '/metrics' },
    });

    const next: CallHandler = { handle: () => of('metrics') };
    await new Promise<void>((resolve) => {
      interceptor.intercept(context, next).subscribe({ complete: () => resolve() });
    });

    expect(responseHeaders.get('x-request-id')).toBeTruthy();
    expect(logSpy).not.toHaveBeenCalled();
  });

  it('logs 5xx errors as error level without leaking exception payload', async () => {
    const errSpy = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    const interceptor = new RequestLoggingInterceptor();
    const { context } = createHttpContext({
      method: 'POST',
      originalUrl: '/api/v1/auth/login',
      route: { path: '/api/v1/auth/login' },
    });

    const next: CallHandler = {
      handle: () => throwError(() => new Error('boom-secret-password')),
    };
    await new Promise<void>((resolve) => {
      interceptor.intercept(context, next).subscribe({
        error: () => resolve(),
      });
    });

    expect(errSpy).toHaveBeenCalledTimes(1);
    const [message, meta] = errSpy.mock.calls[0] as [string, Record<string, unknown>];
    expect(message).toBe('Request failed');
    expect(meta).toMatchObject({
      service: 'lastcall-backend',
      method: 'POST',
      route: '/api/v1/auth/login',
      statusCode: 500,
    });
    expect(JSON.stringify(meta)).not.toContain('boom-secret-password');
  });
});
