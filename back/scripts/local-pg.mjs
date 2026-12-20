import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import EmbeddedPostgres from 'embedded-postgres';
import { loadRootEnv, resolveDatabaseConfig } from './load-root-env.mjs';

// Ensure English/C locale so PostgreSQL initdb & pg_ctl emit English status lines on non-English Windows hosts
process.env.LC_ALL = 'C';
process.env.LANG = 'C';
process.env.LC_MESSAGES = 'C';

loadRootEnv(process.env);

let dbConfig;
try {
  dbConfig = resolveDatabaseConfig(process.env);
} catch (error) {
  console.error(`[local-pg] ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}

const { user, password, port, dbName } = dbConfig;
const dataDir = join(import.meta.dirname, '..', '.local-pgdata');
const pidFile = join(dataDir, 'postmaster.pid');
const command = (process.argv[2] ?? 'start').toLowerCase();

function getRunningPid() {
  if (!existsSync(pidFile)) {
    return null;
  }
  const firstLine = readFileSync(pidFile, 'utf8').split(/\r?\n/)[0]?.trim();
  const pid = Number.parseInt(firstLine ?? '', 10);
  if (!Number.isInteger(pid) || pid <= 0) {
    return null;
  }
  try {
    process.kill(pid, 0);
    return pid;
  } catch {
    return null;
  }
}

const pg = new EmbeddedPostgres({
  databaseDir: dataDir,
  user,
  password,
  port,
  persistent: true,
  initdbFlags: ['--locale=C', '--lc-messages=C', '--encoding=UTF8'],
  onLog: (message) => {
    if (process.env.DEBUG_PG === 'true') {
      console.log(`[local-pg] ${message}`);
    }
  },
  onError: (message) => {
    console.error(`[local-pg] ${message}`);
  },
});

if (command === 'status') {
  const pid = getRunningPid();
  if (pid) {
    console.log(`[local-pg] Running (PID ${pid}) on 127.0.0.1:${port}, database "${dbName}", user "${user}".`);
    process.exit(0);
  }
  console.log(`[local-pg] Stopped (dataDir: ${dataDir}).`);
  process.exit(1);
}

if (command === 'stop') {
  const pid = getRunningPid();
  if (!pid) {
    console.log('[local-pg] PostgreSQL 17 cluster is not running.');
    process.exit(0);
  }
  console.log(`[local-pg] Stopping PostgreSQL 17 (PID ${pid})...`);
  await pg.stop();
  console.log('[local-pg] Stopped cleanly.');
  process.exit(0);
}

if (command !== 'start') {
  console.error(`Unknown command "${command}". Usage: node scripts/local-pg.mjs [start|status|stop]`);
  process.exit(1);
}

if (!existsSync(dataDir)) {
  mkdirSync(dataDir, { recursive: true });
}

const existingPid = getRunningPid();
if (existingPid) {
  console.log(
    `[local-pg] Already running (PID ${existingPid}) on 127.0.0.1:${port} (db: ${dbName}, user: ${user}).`,
  );
  process.exit(0);
}

if (!existsSync(join(dataDir, 'PG_VERSION'))) {
  console.log(`[local-pg] Initializing PostgreSQL 17 cluster at ${dataDir}...`);
  await pg.initialise();
}

console.log(`[local-pg] Starting PostgreSQL 17 on 127.0.0.1:${port}...`);
await pg.start();

try {
  await pg.createDatabase(dbName);
  console.log(`[local-pg] Created database "${dbName}".`);
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  if (!message.includes('already exists')) {
    throw error;
  }
}

console.log(
  `[local-pg] Ready on 127.0.0.1:${port} (database: "${dbName}", user: "${user}", dataDir: ${dataDir}).`,
);
console.log('[local-pg] Press Ctrl+C or run "node scripts/local-pg.mjs stop" to shut down cleanly.');

let stopping = false;
async function shutdown() {
  if (stopping) return;
  stopping = true;
  console.log('[local-pg] Stopping PostgreSQL 17...');
  await pg.stop();
  process.exit(0);
}

process.on('SIGINT', () => {
  void shutdown();
});
process.on('SIGTERM', () => {
  void shutdown();
});

// Keep alive until signalled
await new Promise(() => {});
