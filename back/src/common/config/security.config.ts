import type { ConfigService } from '@nestjs/config';
import type { CookieOptions } from 'express';

const MIN_JWT_SECRET_LENGTH = 32;
const MIN_JWT_SECRET_UNIQUE_CHARS = 10;

const FORBIDDEN_SECRET_EXACT = new Set([
  'lastcall-dev-only-jwt-secret-change-me-at-least-32-chars',
  'e595c8592903a0d764920e1a1123c7b69d191bdb9eabb27a03f8a9067f0210fb',
  'changeme',
  'secret',
  'jwt_secret',
  'your-secret-key',
  'supersecretkey',
]);

const FORBIDDEN_SECRET_PREFIXES = [
  'replace-with-',
  'replace_with_',
  'change-me',
  'change_this',
  'your-',
  'your_',
  'example-',
  'placeholder',
];

export type JwtExpiresIn = `${number}${'s' | 'm' | 'h' | 'd'}`;

const DURATION_REGEX = /^(\d+)(s|m|h|d)$/;

const UNIT_TO_MS: Record<'s' | 'm' | 'h' | 'd', number> = {
  s: 1_000,
  m: 60_000,
  h: 3_600_000,
  d: 86_400_000,
};

export function validateJwtSecret(rawSecret: string | undefined): string {
  const secret = rawSecret?.trim() ?? '';
  const lower = secret.toLowerCase();

  const isPlaceholder =
    FORBIDDEN_SECRET_EXACT.has(lower) ||
    FORBIDDEN_SECRET_PREFIXES.some((prefix) => lower.startsWith(prefix));

  const distinctChars = new Set(secret).size;

  if (
    secret.length < MIN_JWT_SECRET_LENGTH ||
    isPlaceholder ||
    distinctChars < MIN_JWT_SECRET_UNIQUE_CHARS
  ) {
    throw new Error(
      'Invalid or missing JWT_SECRET. Set a unique random secret of at least 32 characters in .env (generate one with: node -e "console.log(require(\'node:crypto\').randomBytes(32).toString(\'hex\'))").',
    );
  }

  return secret;
}

export function resolveJwtSecret(config: ConfigService): string {
  return validateJwtSecret(config.get<string>('JWT_SECRET'));
}

export function parseDurationToMs(raw: string | undefined, fallback: JwtExpiresIn = '7d'): {
  expiresIn: JwtExpiresIn;
  maxAgeMs: number;
} {
  const value = (raw?.trim() || fallback) as string;
  const match = DURATION_REGEX.exec(value);
  if (!match) {
    throw new Error(
      `Invalid JWT_EXPIRES_IN format "${value}". Use a positive integer followed by s, m, h, or d (e.g. 7d, 24h, 3600s).`,
    );
  }

  const amount = Number.parseInt(match[1], 10);
  const unit = match[2] as 's' | 'm' | 'h' | 'd';
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    throw new Error(`JWT_EXPIRES_IN must be greater than zero (received "${value}").`);
  }

  return {
    expiresIn: `${amount}${unit}`,
    maxAgeMs: amount * UNIT_TO_MS[unit],
  };
}

export function parseAllowedOrigins(rawFrontendUrl: string | undefined): string[] {
  const origins = (rawFrontendUrl ?? 'http://localhost:3000')
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);

  if (origins.length === 0) {
    throw new Error('FRONTEND_URL must specify at least one allowed origin.');
  }

  for (const origin of origins) {
    if (origin === '*') {
      throw new Error(
        'Wildcard "*" is not permitted in FRONTEND_URL when credentialed HttpOnly cookies are enabled.',
      );
    }
    let parsed: URL;
    try {
      parsed = new URL(origin);
    } catch {
      throw new Error(`Invalid origin "${origin}" in FRONTEND_URL.`);
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error(`Unsupported protocol in FRONTEND_URL origin "${origin}".`);
    }
  }

  return origins;
}

export function resolveAuthCookieConfig(config: ConfigService): {
  baseOptions: CookieOptions;
  maxAgeMs: number;
} {
  const { maxAgeMs } = parseDurationToMs(config.get<string>('JWT_EXPIRES_IN'));
  const nodeEnv = config.get<string>('NODE_ENV') ?? process.env.NODE_ENV ?? 'development';
  const rawSecure = config.get<string>('COOKIE_SECURE')?.trim().toLowerCase();
  const allowedOrigins = parseAllowedOrigins(config.get<string>('FRONTEND_URL'));
  const hasHttpsOrigin = allowedOrigins.some((origin) => origin.startsWith('https://'));

  if (nodeEnv === 'production' && hasHttpsOrigin && rawSecure === 'false') {
    throw new Error(
      'COOKIE_SECURE cannot be false in production when FRONTEND_URL serves over HTTPS.',
    );
  }

  const secure = rawSecure === 'true' || (nodeEnv === 'production' && hasHttpsOrigin);

  const rawSameSite = config.get<string>('COOKIE_SAME_SITE')?.trim().toLowerCase();
  const sameSite: 'lax' | 'strict' | 'none' =
    rawSameSite === 'strict'
      ? 'strict'
      : rawSameSite === 'none' && secure
        ? 'none'
        : 'lax';

  return {
    baseOptions: {
      httpOnly: true,
      sameSite,
      secure,
      path: '/',
    },
    maxAgeMs,
  };
}

export function resolveTrustProxy(raw: string | undefined): boolean | number | string {
  const value = raw?.trim();
  if (!value || value.toLowerCase() === 'false' || value === '0') {
    return false;
  }
  if (value.toLowerCase() === 'true') {
    return true;
  }
  const parsedNumber = Number.parseInt(value, 10);
  if (String(parsedNumber) === value && parsedNumber > 0) {
    return parsedNumber;
  }
  return value;
}
