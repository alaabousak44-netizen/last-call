import type { ExecutionContext } from '@nestjs/common';
import { HttpException, HttpStatus } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { RateLimitPolicy } from '../decorators/rate-limit.decorator.js';
import { RateLimitGuard } from './rate-limit.guard.js';

function createHttpContext(options: {
  ip?: string;
  userId?: string;
  body?: Record<string, unknown>;
  setHeader?: ReturnType<typeof vi.fn>;
}): ExecutionContext {
  const setHeader = options.setHeader ?? vi.fn();
  const req = {
    ip: options.ip ?? '127.0.0.1',
    socket: { remoteAddress: options.ip ?? '127.0.0.1' },
    user: options.userId ? { id: options.userId } : undefined,
    body: options.body ?? {},
  };
  const res = { setHeader };

  return {
    getType: () => 'http',
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => req,
      getResponse: () => res,
    }),
  } as unknown as ExecutionContext;
}

describe('RateLimitGuard (bounded single-instance limiter)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  function buildGuard(policy: RateLimitPolicy | undefined) {
    const reflector = {
      getAllAndOverride: vi.fn().mockReturnValue(policy),
    } as unknown as Reflector;
    return new RateLimitGuard(reflector);
  }

  it('enforces request limit, sets Retry-After header, and resets after window elapses', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-20T12:00:00.000Z'));

    const guard = buildGuard({
      scope: 'auth:login',
      limit: 2,
      windowMs: 60_000,
      keyByBodyField: 'email',
    });
    const setHeader = vi.fn();
    const ctx = createHttpContext({ body: { email: 'user@example.com.tr' }, setHeader });

    expect(guard.canActivate(ctx)).toBe(true);
    expect(guard.canActivate(ctx)).toBe(true);

    try {
      guard.canActivate(ctx);
      expect.unreachable('Expected 429 HttpException');
    } catch (error) {
      expect(error).toBeInstanceOf(HttpException);
      expect((error as HttpException).getStatus()).toBe(HttpStatus.TOO_MANY_REQUESTS);
    }
    expect(setHeader).toHaveBeenCalledWith('Retry-After', expect.any(String));

    // After window expires, requests are allowed again
    vi.advanceTimersByTime(60_001);
    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('caps in-memory buckets under arbitrary email flooding and prunes expired buckets first', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-20T12:00:00.000Z'));

    const guard = buildGuard({
      scope: 'auth:login',
      limit: 5,
      windowMs: 60_000,
      keyByBodyField: 'email',
    });
    guard.setMaxBuckets(5);

    for (let i = 0; i < 100; i += 1) {
      const ctx = createHttpContext({
        ip: `10.0.0.${i % 20}`,
        body: { email: `attacker-${i}@example.com` },
      });
      expect(guard.canActivate(ctx)).toBe(true);
      expect(guard.getBucketCount()).toBeLessThanOrEqual(5);
    }

    expect(guard.getBucketCount()).toBe(5);

    // Advance past window -> next new key prunes all 5 expired buckets before inserting
    vi.advanceTimersByTime(61_000);
    const freshCtx = createHttpContext({ body: { email: 'fresh@example.com' } });
    expect(guard.canActivate(freshCtx)).toBe(true);
    expect(guard.getBucketCount()).toBe(1);
  });

  it('truncates oversized body key fields before storing them in memory', () => {
    const guard = buildGuard({
      scope: 'auth:login',
      limit: 2,
      windowMs: 60_000,
      keyByBodyField: 'email',
    });
    const hugePrefix = 'a'.repeat(160);
    const ctx1 = createHttpContext({ body: { email: `${hugePrefix}-first` } });
    const ctx2 = createHttpContext({ body: { email: `${hugePrefix}-second` } });

    expect(guard.canActivate(ctx1)).toBe(true);
    expect(guard.canActivate(ctx2)).toBe(true);
    // Both truncated to the same 160-char prefix -> single bucket, 3rd call hits limit
    expect(guard.getBucketCount()).toBe(1);
    expect(() => guard.canActivate(ctx1)).toThrow(HttpException);
  });
});
