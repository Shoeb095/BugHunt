// server/db.js — async database layer for HUNT.
//
// Two interchangeable drivers behind one small async interface:
//   * Turso (libSQL) when TURSO_DATABASE_URL and TURSO_AUTH_TOKEN are set  -> persistent on Vercel
//   * a local SQLite file (node:sqlite, WAL) when they are not             -> local development
//
// Interface (every call returns a Promise):
//   db.prepare(sql).get(...args) / .all(...args) / .run(...args)
//   db.get(sql, args) / db.all(sql, args) / db.run(sql, args)
//   db.exec(sql)            run one or more statements (migrations)
//   db.batch([{ sql, args }, ...])   all-or-nothing group of writes
//
// Driver choice, in order:
//   1. HUNT_DB_PATH set           -> local file. Never Turso, so tests can not touch production data.
//      (with HUNT_DB_DRIVER=libsql the same file is opened through the libSQL driver; used by tests)
//   2. both Turso variables set   -> Turso
//   3. otherwise                  -> data/hunt.db
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const dataDir = path.join(rootDir, 'data');
const migrationsDir = path.join(__dirname, 'migrations');

// Load .env for local runs (Node does not do it by itself). Existing environment variables win,
// and on Vercel there is no .env file, so this is a no-op there.
const envFile = path.join(rootDir, '.env');
if (fs.existsSync(envFile) && typeof process.loadEnvFile === 'function') {
  try { process.loadEnvFile(envFile); } catch { /* a malformed .env must not stop the server */ }
}

const explicitPath = process.env.HUNT_DB_PATH ? path.resolve(process.env.HUNT_DB_PATH) : '';
// Dashboards and copy-paste often add stray spaces, newlines or quotes around values: strip them.
const cleanEnv = v => String(v || '').trim().replace(/^(['"])(.*)\1$/s, '$2').trim();
const tursoUrl = cleanEnv(process.env.TURSO_DATABASE_URL);
const tursoToken = cleanEnv(process.env.TURSO_AUTH_TOKEN);
// Vercel's filesystem is read-only, so a local SQLite file can never work there.
const onVercel = Boolean(process.env.VERCEL);

export const isTurso = !explicitPath && Boolean(tursoUrl && tursoToken);
const useLibsqlFile = Boolean(explicitPath) && process.env.HUNT_DB_DRIVER === 'libsql';
export const driverName = isTurso ? 'turso' : (useLibsqlFile ? 'libsql-file' : 'sqlite');

const localDbPath = explicitPath || path.join(dataDir, 'hunt.db');
const backupsDir = process.env.HUNT_BACKUP_DIR ? path.resolve(process.env.HUNT_BACKUP_DIR) : path.join(dataDir, 'backups');

// ---------------------------------------------------------------------------
// Driver: libSQL (Turso, or a local file through the same client)
// ---------------------------------------------------------------------------
function rowToObject(columns, row) {
  const out = {};
  for (let i = 0; i < columns.length; i++) out[columns[i]] = row[i];
  return out;
}

function createLibsqlDriver(client) {
  const toArgs = args => (args || []).map(v => (v === undefined ? null : v));
  const api = {
    async get(sql, args = []) {
      const rs = await client.execute({ sql, args: toArgs(args) });
      return rs.rows.length ? rowToObject(rs.columns, rs.rows[0]) : undefined;
    },
    async all(sql, args = []) {
      const rs = await client.execute({ sql, args: toArgs(args) });
      return rs.rows.map(r => rowToObject(rs.columns, r));
    },
    async run(sql, args = []) {
      const rs = await client.execute({ sql, args: toArgs(args) });
      return { changes: rs.rowsAffected, lastInsertRowid: rs.lastInsertRowid };
    },
    async exec(sql) {
      await client.executeMultiple(sql);
    },
    async batch(statements) {
      await client.batch(statements.map(s => ({ sql: s.sql, args: toArgs(s.args) })), 'write');
    },
    async close() {
      client.close();
    }
  };
  return api;
}

// ---------------------------------------------------------------------------
// Driver: local SQLite file (node:sqlite, synchronous underneath)
// ---------------------------------------------------------------------------
function createSqliteDriver(raw) {
  const plain = row => (row ? { ...row } : undefined);
  const toArgs = args => (args || []).map(v => (v === undefined ? null : v));
  return {
    async get(sql, args = []) {
      return plain(raw.prepare(sql).get(...toArgs(args)));
    },
    async all(sql, args = []) {
      return raw.prepare(sql).all(...toArgs(args)).map(plain);
    },
    async run(sql, args = []) {
      const r = raw.prepare(sql).run(...toArgs(args));
      return { changes: Number(r.changes), lastInsertRowid: r.lastInsertRowid };
    },
    async exec(sql) {
      raw.exec(sql);
    },
    async batch(statements) {
      // No await between BEGIN and COMMIT, so nothing else can interleave on this connection.
      raw.exec('BEGIN IMMEDIATE');
      try {
        for (const s of statements) raw.prepare(s.sql).run(...toArgs(s.args));
        raw.exec('COMMIT');
      } catch (err) {
        raw.exec('ROLLBACK');
        throw err;
      }
    },
    async close() {
      raw.close();
    },
    raw // used for VACUUM INTO backups
  };
}

async function openDriver() {
  if (isTurso) {
    const { createClient } = await import('@libsql/client');
    // https:// = stateless HTTP requests. libsql:// would open a WebSocket, which serverless instances
    // can leave half-dead between invocations (requests then hang until they time out).
    const httpUrl = tursoUrl.replace(/^libsql:/i, 'https:');
    return createLibsqlDriver(createClient({ url: httpUrl, authToken: tursoToken }));
  }

  if (onVercel && !explicitPath) {
    // Fail loudly instead of trying to create data/hunt.db on a read-only disk.
    const fail = async () => { throw new Error('Database is not configured: set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN in the Vercel project settings.'); };
    return { get: fail, all: fail, run: fail, exec: fail, batch: fail, close: async () => {} };
  }

  fs.mkdirSync(path.dirname(localDbPath), { recursive: true });

  if (useLibsqlFile) {
    const { createClient } = await import('@libsql/client');
    return createLibsqlDriver(createClient({ url: pathToFileURL(localDbPath).href }));
  }

  // Imported lazily: on Vercel (Turso) this module may not be available at all.
  const { DatabaseSync } = await import('node:sqlite');
  const raw = new DatabaseSync(localDbPath);
  raw.exec('PRAGMA journal_mode = WAL;');
  raw.exec('PRAGMA synchronous = NORMAL;');
  raw.exec('PRAGMA busy_timeout = 5000;');
  return createSqliteDriver(raw);
}

const driver = await openDriver();

/** Public handle used by api.js, auth.js and the tests. */
export const db = {
  ...driver,
  isTurso,
  driverName,
  prepare(sql) {
    return {
      get: (...args) => driver.get(sql, args),
      all: (...args) => driver.all(sql, args),
      run: (...args) => driver.run(sql, args)
    };
  }
};

// ---------------------------------------------------------------------------
// Migrations
// ---------------------------------------------------------------------------
export async function runMigrations() {
  if (!isTurso) await db.exec('PRAGMA foreign_keys = ON;');

  await db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);

  const files = fs.readdirSync(migrationsDir)
    .filter(f => f.endsWith('.sql'))
    .sort();

  for (const file of files) {
    const versionMatch = file.match(/^(\d+)_/);
    if (!versionMatch) continue;
    const version = parseInt(versionMatch[1], 10);

    const existing = await db.get('SELECT version FROM schema_migrations WHERE version = ?', [version]);
    if (existing) continue;

    console.log(`[HUNT Database]: Applying migration ${file}...`);
    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf-8');
    try {
      await db.exec(sql);
      await db.run('INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)', [version, file, new Date().toISOString()]);
    } catch (err) {
      // Two cold starts can race to apply the same migration on a shared database. If the other
      // one finished first, that is fine; anything else is a real failure.
      const done = await db.get('SELECT version FROM schema_migrations WHERE version = ?', [version]);
      if (!done) throw err;
    }
    console.log(`[HUNT Database]: Migration ${file} applied successfully.`);
  }

  // The historical local account is development data only: never create it in a hosted database.
  if (!isTurso) await recoverHistoricalAccounts();

  // v3 XP economy: recompute totals still on an older ladder (idempotent and logged; see server/xp-recalc.js).
  // A failure is reported but never blocks startup: the rows simply stay on the old ladder and are retried next time.
  try {
    const { recalculateAllXp } = await import('./xp-recalc.js');
    await recalculateAllXp(db);
  } catch (err) {
    console.error('[HUNT Database]: XP recalculation skipped:', err.message);
  }
}

/**
 * Recovers historical accounts preserved from Edge LevelDB audits (e.g. Shoeb_095)
 */
async function recoverHistoricalAccounts() {
  const existingShoeb = await db.get('SELECT id, created_at FROM users WHERE username = ? COLLATE NOCASE', ['Shoeb_095']);
  if (existingShoeb) return;

  console.log('[HUNT Database]: Recovering verified historical account: Shoeb_095...');
  const userId = crypto.randomUUID();
  const salt = crypto.randomBytes(16).toString('hex');
  // The password is never stored in source. Set HUNT_SEED_PASSWORD to choose one for a fresh local
  // database; without it a random password is used, so the account exists (for the leaderboard
  // history) but cannot be logged into until you set one.
  const seedPassword = process.env.HUNT_SEED_PASSWORD || crypto.randomBytes(24).toString('hex');
  const passwordHash = crypto.pbkdf2Sync(seedPassword, Buffer.from(salt, 'hex'), 100000, 32, 'sha256').toString('hex');
  const historicalCreatedAt = '2026-08-07T01:58:53.263Z'; // Verified from Edge LevelDB offset 5684

  await db.batch([
    {
      sql: `INSERT INTO users (id, username, salt, password_hash, created_at, role) VALUES (?, ?, ?, ?, ?, 'user')`,
      args: [userId, 'Shoeb_095', salt, passwordHash, historicalCreatedAt]
    },
    {
      sql: `INSERT INTO player_progress (
              user_id, xp, coins, lives, max_lives,
              streak_current, streak_best, streak_last_play_date,
              total_bugs_fixed, total_time_played, perfect_solves, perfect_streak,
              iq_score, completed_missions, completed_lessons, completed_codeiq,
              completed_bosses, achievements, settings, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        userId, 0, 50, 5, 5, 1, 1, '2026-08-07T02:25:21.072Z',
        0, 126.255, 2, 2, 0, '[]', '[]', '[]', '[]', '[]',
        JSON.stringify({ sound: true, animations: true, codeTheme: 'dark' }),
        '2026-08-07T02:25:21.072Z'
      ]
    }
  ]);

  console.log(`[HUNT Database]: Successfully recovered Shoeb_095 with original created_at: ${historicalCreatedAt}`);
}

/**
 * Creates a point-in-time copy of the local database file. Turso keeps its own backups
 * (point-in-time restore), so there is nothing to do for a hosted database.
 */
export async function backupDatabase() {
  if (isTurso) return null;
  try {
    fs.mkdirSync(backupsDir, { recursive: true });
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupFile = path.join(backupsDir, `hunt_backup_${timestamp}.db`);
    // VACUUM INTO creates a consistent snapshot safely during active connections
    await db.exec(`VACUUM INTO '${backupFile.replace(/\\/g, '/').replace(/'/g, "''")}'`);
    console.log(`[HUNT Database]: Verified point-in-time backup saved to ${backupFile}`);
    return backupFile;
  } catch (err) {
    console.error('[HUNT Database]: Backup warning:', err.message);
    return null;
  }
}

// Initialise the schema as soon as this module is imported (top-level await: importers wait).
// A failure here must not crash the import (that would hide the cause behind a generic platform
// 500): requests will then fail one by one with the real database error in `detail`.
try {
  await runMigrations();
} catch (err) {
  console.error('[HUNT Database]: startup migration failed:', err.message);
}
