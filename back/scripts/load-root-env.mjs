import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Loads environment variables from back/.env (optional override) and repository-root .env
 * without overwriting variables already set in process.env.
 */
export function loadRootEnv(targetEnv = process.env) {
  const candidates = [
    resolve(import.meta.dirname, '..', '.env'),
    resolve(import.meta.dirname, '..', '..', '.env'),
  ];

  const loadedFiles = [];

  for (const filePath of candidates) {
    if (!existsSync(filePath)) {
      continue;
    }

    const content = readFileSync(filePath, 'utf8');
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) {
        continue;
      }

      const eqIndex = line.indexOf('=');
      if (eqIndex <= 0) {
        continue;
      }

      const key = line.slice(0, eqIndex).trim();
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) {
        continue;
      }

      if (targetEnv[key] !== undefined && targetEnv[key] !== '') {
        continue;
      }

      let value = line.slice(eqIndex + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }

      targetEnv[key] = value;
    }

    loadedFiles.push(filePath);
  }

  return loadedFiles;
}

/**
 * Resolves a single consistent PostgreSQL connection configuration and URL-encoded DATABASE_URL.
 * When POSTGRES_HOST is set (e.g. inside Docker Compose) or DATABASE_URL is absent, constructs
 * DATABASE_URL safely from POSTGRES_USER, POSTGRES_PASSWORD, POSTGRES_HOST, POSTGRES_PORT, POSTGRES_DB.
 * When both DATABASE_URL and POSTGRES_* are provided for local dev, validates they agree.
 */
export function resolveDatabaseConfig(env = process.env) {
  const explicitHost = env.POSTGRES_HOST?.trim();
  const rawUrl = env.DATABASE_URL?.trim();

  if (explicitHost || !rawUrl) {
    const user = env.POSTGRES_USER?.trim();
    const password = env.POSTGRES_PASSWORD;
    const dbName = env.POSTGRES_DB?.trim();
    const host = explicitHost || '127.0.0.1';
    const port = Number.parseInt(env.POSTGRES_PORT ?? '5432', 10);

    const missing = [];
    if (!user) missing.push('POSTGRES_USER');
    if (password === undefined || password === '') missing.push('POSTGRES_PASSWORD');
    if (!dbName) missing.push('POSTGRES_DB');

    if (missing.length > 0) {
      throw new Error(
        `Missing required database configuration (${missing.join(', ')}). Copy .env.example to .env at the repository root and configure your database settings.`,
      );
    }

    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new Error(`Invalid POSTGRES_PORT value: "${env.POSTGRES_PORT}"`);
    }

    const encodedUser = encodeURIComponent(user);
    const encodedPassword = encodeURIComponent(password);
    const encodedDb = encodeURIComponent(dbName);
    const databaseUrl = `postgresql://${encodedUser}:${encodedPassword}@${host}:${port}/${encodedDb}?schema=public`;

    return { user, password, host, port, dbName, databaseUrl };
  }

  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('DATABASE_URL is not a valid PostgreSQL connection URL.');
  }

  if (parsed.protocol !== 'postgresql:' && parsed.protocol !== 'postgres:') {
    throw new Error(`Unsupported DATABASE_URL protocol "${parsed.protocol}". Expected postgresql://.`);
  }

  const user = decodeURIComponent(parsed.username);
  const password = decodeURIComponent(parsed.password);
  const host = parsed.hostname || '127.0.0.1';
  const port = parsed.port ? Number.parseInt(parsed.port, 10) : 5432;
  const dbName = decodeURIComponent(parsed.pathname.replace(/^\/+/, ''));

  if (!user || !dbName) {
    throw new Error('DATABASE_URL must specify a PostgreSQL username and database name.');
  }

  // Enforce agreement between POSTGRES_* and DATABASE_URL in local development when both are set
  if (env.NODE_ENV !== 'test' && !env.VITEST) {
    const mismatches = [];
    if (env.POSTGRES_USER?.trim() && env.POSTGRES_USER.trim() !== user) {
      mismatches.push('POSTGRES_USER');
    }
    if (env.POSTGRES_PASSWORD && env.POSTGRES_PASSWORD !== password) {
      mismatches.push('POSTGRES_PASSWORD');
    }
    if (env.POSTGRES_DB?.trim() && env.POSTGRES_DB.trim() !== dbName) {
      mismatches.push('POSTGRES_DB');
    }
    if (env.POSTGRES_PORT?.trim() && Number.parseInt(env.POSTGRES_PORT, 10) !== port) {
      mismatches.push('POSTGRES_PORT');
    }
    if (mismatches.length > 0) {
      throw new Error(
        `Conflicting database settings between DATABASE_URL and ${mismatches.join(', ')} in .env. Update .env so DATABASE_URL and POSTGRES_* match (or omit DATABASE_URL to derive it automatically from POSTGRES_*).`,
      );
    }
  }

  return { user, password, host, port, dbName, databaseUrl: rawUrl };
}
