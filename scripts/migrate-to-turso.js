// scripts/migrate-to-turso.js — copy accounts from the local SQLite file into Turso.
//
// Usage:  node scripts/migrate-to-turso.js [username ...]
//   (default: Shoeb_095 bob_the_hunter)
//
// Copies each user row (with its existing password hash, so the same password keeps working) and its
// player_progress row. Sessions and login attempts are NOT copied: users simply log in again.
// Safe to re-run: users that already exist in Turso (case-insensitive) are skipped, never overwritten.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const { db, isTurso, driverName } = await import('../server/db.js');

if (!isTurso) {
  console.error(`Not connected to Turso (driver: ${driverName}). Set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN in .env first.`);
  process.exit(1);
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const local = new DatabaseSync(path.join(root, 'data', 'hunt.db'), { readOnly: true });
const names = process.argv.slice(2);
if (!names.length) names.push('Shoeb_095', 'bob_the_hunter');

const PROGRESS_COLS = [
  'xp', 'coins', 'lives', 'max_lives', 'streak_current', 'streak_best', 'streak_last_play_date',
  'total_bugs_fixed', 'total_time_played', 'perfect_solves', 'perfect_streak', 'iq_score',
  'completed_missions', 'completed_lessons', 'completed_codeiq', 'completed_bosses',
  'achievements', 'settings', 'updated_at'
];

let copied = 0;
for (const name of names) {
  const user = local.prepare('SELECT * FROM users WHERE username = ? COLLATE NOCASE').get(name);
  if (!user) { console.log(`- ${name}: not found locally, skipped`); continue; }

  const exists = await db.get('SELECT id FROM users WHERE username = ? COLLATE NOCASE', [user.username]);
  if (exists) { console.log(`- ${user.username}: already in Turso, skipped`); continue; }

  const progress = local.prepare('SELECT * FROM player_progress WHERE user_id = ?').get(user.id);
  const statements = [{
    sql: `INSERT INTO users (id, username, salt, password_hash, created_at, last_login_at, role, is_banned)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [user.id, user.username, user.salt, user.password_hash, user.created_at, user.last_login_at ?? null, user.role, user.is_banned]
  }];
  if (progress) {
    statements.push({
      sql: `INSERT INTO player_progress (user_id, ${PROGRESS_COLS.join(', ')})
            VALUES (?, ${PROGRESS_COLS.map(() => '?').join(', ')})`,
      args: [user.id, ...PROGRESS_COLS.map(c => progress[c] ?? null)]
    });
  }
  await db.batch(statements); // user + progress land together or not at all
  copied++;
  console.log(`+ ${user.username}: copied (xp ${progress ? progress.xp : 0}, coins ${progress ? progress.coins : 0})`);
}

const total = await db.get('SELECT COUNT(*) AS n FROM users');
console.log(`\nDone: ${copied} copied. Turso now holds ${total.n} user(s).`);
local.close();
await db.close();
