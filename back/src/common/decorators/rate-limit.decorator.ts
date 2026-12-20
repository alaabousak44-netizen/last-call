import { SetMetadata } from '@nestjs/common';

export const RATE_LIMIT_KEY = 'rateLimitPolicy';

export interface RateLimitPolicy {
  scope: string;
  limit: number;
  windowMs: number;
  /** Optional body field (e.g. 'email') included in bucket key so per-account brute force is throttled cleanly */
  keyByBodyField?: string;
}

export const RateLimit = (policy: RateLimitPolicy) => SetMetadata(RATE_LIMIT_KEY, policy);
