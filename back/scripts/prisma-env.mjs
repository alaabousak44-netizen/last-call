import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { loadRootEnv, resolveDatabaseConfig } from './load-root-env.mjs';

const args = process.argv.slice(2);
if (args.length === 0) {
  console.error('Usage: node scripts/prisma-env.mjs <prisma-subcommand...>');
  process.exit(1);
}

loadRootEnv(process.env);

// `prisma generate` does not require a live database connection, while migrate/db commands do.
const needsDatabaseUrl = args[0] !== 'generate' && args[0] !== 'format' && args[0] !== 'validate';
if (needsDatabaseUrl) {
  try {
    const { databaseUrl } = resolveDatabaseConfig(process.env);
    process.env.DATABASE_URL = databaseUrl;
  } catch (error) {
    console.error(`[prisma-env] ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
} else if (!process.env.DATABASE_URL) {
  // Placeholder solely for schema parsing during offline `prisma generate`
  process.env.DATABASE_URL = 'postgresql://placeholder:placeholder@127.0.0.1:5432/placeholder?schema=public';
}

const prismaCliPath = resolve(import.meta.dirname, '..', 'node_modules', 'prisma', 'build', 'index.js');
if (!existsSync(prismaCliPath)) {
  console.error(`[prisma-env] Prisma CLI not found at ${prismaCliPath}. Run "npm ci" first.`);
  process.exit(1);
}

const result = spawnSync(process.execPath, [prismaCliPath, ...args], {
  cwd: resolve(import.meta.dirname, '..'),
  env: process.env,
  stdio: 'inherit',
});

if (result.error) {
  console.error(`[prisma-env] Failed to launch Prisma CLI: ${result.error.message}`);
  process.exit(1);
}

process.exit(result.status ?? 1);
