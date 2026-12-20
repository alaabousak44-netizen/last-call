export interface ResolvedDatabaseConfig {
  user: string;
  password: string;
  host: string;
  port: number;
  dbName: string;
  databaseUrl: string;
}

/**
 * Builds or validates a single consistent, URL-encoded PostgreSQL connection URL.
 * - When POSTGRES_HOST is set (e.g. Docker Compose) or DATABASE_URL is absent, constructs
 *   DATABASE_URL with encodeURIComponent() so special characters in credentials never break URLs.
 * - When DATABASE_URL is set alongside POSTGRES_* in local development, enforces agreement.
 */
export function resolveDatabaseConfig(
  env: NodeJS.ProcessEnv = process.env,
): ResolvedDatabaseConfig {
  const explicitHost = env.POSTGRES_HOST?.trim();
  const rawUrl = env.DATABASE_URL?.trim();

  if (explicitHost || !rawUrl) {
    const user = env.POSTGRES_USER?.trim();
    const password = env.POSTGRES_PASSWORD;
    const dbName = env.POSTGRES_DB?.trim();
    const host = explicitHost || '127.0.0.1';
    const port = Number.parseInt(env.POSTGRES_PORT ?? '5432', 10);

    const missing: string[] = [];
    if (!user) missing.push('POSTGRES_USER');
    if (password === undefined || password === '') missing.push('POSTGRES_PASSWORD');
    if (!dbName) missing.push('POSTGRES_DB');

    if (missing.length > 0) {
      throw new Error(
        `Missing required database configuration (${missing.join(', ')}). Copy .env.example to .env at the repository root and configure database credentials.`,
      );
    }

    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new Error(`Invalid POSTGRES_PORT value: "${env.POSTGRES_PORT}"`);
    }

    const encodedUser = encodeURIComponent(user!);
    const encodedPassword = encodeURIComponent(password!);
    const encodedDb = encodeURIComponent(dbName!);
    const databaseUrl = `postgresql://${encodedUser}:${encodedPassword}@${host}:${port}/${encodedDb}?schema=public`;

    return {
      user: user!,
      password: password!,
      host,
      port,
      dbName: dbName!,
      databaseUrl,
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('DATABASE_URL is not a valid PostgreSQL connection URL.');
  }

  if (parsed.protocol !== 'postgresql:' && parsed.protocol !== 'postgres:') {
    throw new Error(
      `Unsupported DATABASE_URL protocol "${parsed.protocol}". Expected postgresql://.`,
    );
  }

  const user = decodeURIComponent(parsed.username);
  const password = decodeURIComponent(parsed.password);
  const host = parsed.hostname || '127.0.0.1';
  const port = parsed.port ? Number.parseInt(parsed.port, 10) : 5432;
  const dbName = decodeURIComponent(parsed.pathname.replace(/^\/+/, ''));

  if (!user || !dbName) {
    throw new Error('DATABASE_URL must specify both a PostgreSQL username and database name.');
  }

  if (env.NODE_ENV !== 'test' && !env.VITEST) {
    const mismatches: string[] = [];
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
        `Conflicting database settings between DATABASE_URL and ${mismatches.join(', ')}. Keep DATABASE_URL and POSTGRES_* identical in .env (or remove DATABASE_URL to derive it automatically).`,
      );
    }
  }

  return { user, password, host, port, dbName, databaseUrl: rawUrl };
}

export function resolveDatabaseUrl(env: NodeJS.ProcessEnv = process.env): string {
  return resolveDatabaseConfig(env).databaseUrl;
}
