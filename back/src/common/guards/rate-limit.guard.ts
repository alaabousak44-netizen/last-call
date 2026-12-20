import {
  type CanActivate,
  type ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';
import { RATE_LIMIT_KEY, type RateLimitPolicy } from '../decorators/rate-limit.decorator.js';
import type { AuthenticatedUser } from '../types/authenticated-user.type.js';

interface RequestWithAuth extends Request {
  user?: AuthenticatedUser;
}

interface BucketEntry {
  timestamps: number[];
  windowMs: number;
}

export const DEFAULT_MAX_RATE_LIMIT_BUCKETS = 10_000;
const MAX_KEY_FIELD_LENGTH = 160;

@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly buckets = new Map<string, BucketEntry>();
  private lastCleanup = Date.now();
  private maxBuckets = DEFAULT_MAX_RATE_LIMIT_BUCKETS;

  constructor(private readonly reflector: Reflector) {}

  setMaxBuckets(limit: number): void {
    this.maxBuckets = Math.max(1, Math.floor(limit));
  }

  getBucketCount(): number {
    return this.buckets.size;
  }

  canActivate(context: ExecutionContext): boolean {
    if (context.getType() !== 'http') {
      return true;
    }

    const policy = this.reflector.getAllAndOverride<RateLimitPolicy | undefined>(RATE_LIMIT_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!policy) {
      return true;
    }

    const http = context.switchToHttp();
    const req = http.getRequest<RequestWithAuth>();
    const res = http.getResponse<Response>();

    const now = Date.now();
    this.maybePruneExpiredBuckets(now, policy.windowMs);

    const key = this.buildBucketKey(req, policy);
    const existing = this.buckets.get(key);
    const windowStart = now - policy.windowMs;
    const recent = existing ? existing.timestamps.filter((ts) => ts > windowStart) : [];

    if (recent.length >= policy.limit) {
      const oldest = recent[0] ?? now;
      const retryAfterSeconds = Math.max(1, Math.ceil((oldest + policy.windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSeconds));
      // Refresh active key recency so actively throttled abusers stay tracked under eviction
      this.setBucketBounded(key, { timestamps: recent, windowMs: policy.windowMs }, now);
      throw new HttpException(
        'Too many attempts. Please wait a moment and try again.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    recent.push(now);
    this.setBucketBounded(key, { timestamps: recent, windowMs: policy.windowMs }, now);
    return true;
  }

  clear(): void {
    this.buckets.clear();
  }

  private buildBucketKey(req: RequestWithAuth, policy: RateLimitPolicy): string {
    // Express req.ip honors the app's configured `trust proxy` setting (disabled by default)
    // so untrusted clients cannot spoof X-Forwarded-For headers.
    const clientIp = (req.ip || req.socket.remoteAddress || 'unknown').slice(0, 64);
    const userPart = req.user?.id ? `u:${req.user.id}` : `ip:${clientIp}`;

    if (policy.keyByBodyField && typeof req.body === 'object' && req.body !== null) {
      const rawField = (req.body as Record<string, unknown>)[policy.keyByBodyField];
      if (typeof rawField === 'string') {
        // Guards run before ValidationPipe, so cap extracted body key length defensively
        const normalized = rawField.trim().toLowerCase().slice(0, MAX_KEY_FIELD_LENGTH);
        if (normalized.length > 0) {
          return `${policy.scope}:${userPart}:${normalized}`;
        }
      }
    }

    return `${policy.scope}:${userPart}`;
  }

  private setBucketBounded(key: string, entry: BucketEntry, now: number): void {
    if (this.buckets.has(key)) {
      // Delete + re-insert promotes key to most-recently-used position in O(1)
      this.buckets.delete(key);
      this.buckets.set(key, entry);
      return;
    }

    if (this.buckets.size >= this.maxBuckets) {
      this.forcePruneExpiredBuckets(now);
    }

    while (this.buckets.size >= this.maxBuckets) {
      const oldestKey = this.buckets.keys().next().value;
      if (oldestKey === undefined) {
        break;
      }
      this.buckets.delete(oldestKey);
    }

    this.buckets.set(key, entry);
  }

  private maybePruneExpiredBuckets(now: number, windowMs: number): void {
    if (now - this.lastCleanup < Math.max(windowMs, 60_000)) {
      return;
    }
    this.forcePruneExpiredBuckets(now);
  }

  private forcePruneExpiredBuckets(now: number): void {
    this.lastCleanup = now;
    for (const [key, entry] of this.buckets.entries()) {
      const cutoff = now - entry.windowMs;
      const active = entry.timestamps.filter((ts) => ts > cutoff);
      if (active.length === 0) {
        this.buckets.delete(key);
      } else {
        entry.timestamps = active;
      }
    }
  }
}
