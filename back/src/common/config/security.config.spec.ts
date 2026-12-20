import type { ConfigService } from '@nestjs/config';
import { resolveDatabaseConfig } from './env.utils.js';
import {
  parseAllowedOrigins,
  parseDurationToMs,
  resolveAuthCookieConfig,
  resolveTrustProxy,
  validateJwtSecret,
} from './security.config.js';

function mockConfig(values: Record<string, string | undefined>): ConfigService {
  return {
    get: <T = string>(key: string) => values[key] as T | undefined,
  } as unknown as ConfigService;
}

describe('Security & environment configuration (unit)', () => {
  it('rejects missing, short, low-entropy, or placeholder JWT secrets', () => {
    expect(() => validateJwtSecret(undefined)).toThrow(/Invalid or missing JWT_SECRET/);
    expect(() => validateJwtSecret('short-secret')).toThrow(/Invalid or missing JWT_SECRET/);
    expect(() => validateJwtSecret('a'.repeat(40))).toThrow(/Invalid or missing JWT_SECRET/);
    expect(() =>
      validateJwtSecret('lastcall-dev-only-jwt-secret-change-me-at-least-32-chars'),
    ).toThrow(/Invalid or missing JWT_SECRET/);
    expect(() =>
      validateJwtSecret('e595c8592903a0d764920e1a1123c7b69d191bdb9eabb27a03f8a9067f0210fb'),
    ).toThrow(/Invalid or missing JWT_SECRET/);
    expect(() => validateJwtSecret('replace-with-random-secret-at-least-32-chars')).toThrow(
      /Invalid or missing JWT_SECRET/,
    );

    const strong = '9f1c7e4a82b60d3c5a1e9f8b2d4c7a6e0b3f1a9c8e2d5b7a4c6f0e1d8a3b9c2e';
    expect(validateJwtSecret(strong)).toBe(strong);
  });

  it('synchronizes JWT_EXPIRES_IN duration with cookie maxAge', () => {
    expect(parseDurationToMs('7d')).toEqual({ expiresIn: '7d', maxAgeMs: 7 * 86_400_000 });
    expect(parseDurationToMs('12h')).toEqual({ expiresIn: '12h', maxAgeMs: 12 * 3_600_000 });
    expect(parseDurationToMs('3600s')).toEqual({ expiresIn: '3600s', maxAgeMs: 3_600_000 });
    expect(() => parseDurationToMs('0d')).toThrow(/greater than zero/);
    expect(() => parseDurationToMs('forever')).toThrow(/Invalid JWT_EXPIRES_IN/);
  });

  it('enforces Secure cookies for HTTPS production origins while allowing local HTTP', () => {
    const localHttp = resolveAuthCookieConfig(
      mockConfig({
        NODE_ENV: 'production',
        FRONTEND_URL: 'http://localhost:3000',
        COOKIE_SECURE: 'false',
        JWT_EXPIRES_IN: '24h',
      }),
    );
    expect(localHttp.baseOptions.httpOnly).toBe(true);
    expect(localHttp.baseOptions.secure).toBe(false);
    expect(localHttp.maxAgeMs).toBe(24 * 3_600_000);

    const prodHttpsAuto = resolveAuthCookieConfig(
      mockConfig({
        NODE_ENV: 'production',
        FRONTEND_URL: 'https://lastcall.example.com',
        JWT_EXPIRES_IN: '7d',
      }),
    );
    expect(prodHttpsAuto.baseOptions.secure).toBe(true);

    expect(() =>
      resolveAuthCookieConfig(
        mockConfig({
          NODE_ENV: 'production',
          FRONTEND_URL: 'https://lastcall.example.com',
          COOKIE_SECURE: 'false',
        }),
      ),
    ).toThrow(/COOKIE_SECURE cannot be false/);
  });

  it('rejects wildcard CORS origins and disables trust proxy by default', () => {
    expect(() => parseAllowedOrigins('*')).toThrow(/Wildcard "\*" is not permitted/);
    expect(parseAllowedOrigins('http://localhost:3000, https://app.example.com')).toEqual([
      'http://localhost:3000',
      'https://app.example.com',
    ]);
    expect(resolveTrustProxy(undefined)).toBe(false);
    expect(resolveTrustProxy('false')).toBe(false);
    expect(resolveTrustProxy('0')).toBe(false);
    expect(resolveTrustProxy('1')).toBe(1);
    expect(resolveTrustProxy('loopback')).toBe('loopback');
  });

  it('URL-encodes special password characters and detects conflicting local DB env vars', () => {
    const built = resolveDatabaseConfig({
      POSTGRES_HOST: 'postgres',
      POSTGRES_PORT: '5432',
      POSTGRES_USER: 'lastcall',
      POSTGRES_PASSWORD: 'p@ss:w/ord#1?',
      POSTGRES_DB: 'lastcall_db',
    });
    expect(built.databaseUrl).toBe(
      'postgresql://lastcall:p%40ss%3Aw%2Ford%231%3F@postgres:5432/lastcall_db?schema=public',
    );

    expect(() =>
      resolveDatabaseConfig({
        NODE_ENV: 'development',
        POSTGRES_USER: 'lastcall',
        POSTGRES_PASSWORD: 'password_a',
        POSTGRES_DB: 'lastcall_db',
        POSTGRES_PORT: '5432',
        DATABASE_URL: 'postgresql://lastcall:password_b@127.0.0.1:5432/lastcall_db?schema=public',
      }),
    ).toThrow(/Conflicting database settings/);
  });
});
