// scripts/database-tests.js — Comprehensive verification suite for HUNT database & auth
//
// Runs against a throw-away SQLite file so the real data/hunt.db (and its leaderboard) is never touched.
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hunt-db-test-'));
process.env.HUNT_DB_PATH = path.join(tmpDir, 'hunt.db');
process.env.HUNT_BACKUP_DIR = path.join(tmpDir, 'backups');
const SEED_PASSWORD = 'Test-Seed-Pass-123!'; // throw-away value for the temp database only
process.env.HUNT_SEED_PASSWORD = SEED_PASSWORD;

const { db, runMigrations, backupDatabase } = await import('../server/db.js');
const {
  verifyPasswordRecord,
  createSession,
  validateSession,
  deleteSession,
  isLockedOut,
  recordFailedLogin,
  clearFailedLogins
} = await import('../server/auth.js');

console.log('=== RUNNING HUNT PERSISTENCE & DATABASE TEST SUITE ===\n');

let passed = 0;
let total = 0;
const queue = [];

// Tests are registered here and run one after another (some are async).
function it(name, fn) {
  queue.push({ name, fn });
}

async function runAll() {
  for (const { name, fn } of queue) {
    total++;
    try {
      await fn();
      console.log(`✓ PASS: ${name}`);
      passed++;
    } catch (err) {
      console.error(`✗ FAIL: ${name}`);
      console.error(`  ${err.message}`);
    }
  }
}

// Ensure database and migrations are loaded
await runMigrations();

// TEST 1 — OLD ACCOUNT LOGIN & HISTORICAL PRESERVATION
it('TEST 1: Historical account Shoeb_095 is recognized with original August 2026 registration date', async () => {
  const user = await db.prepare('SELECT * FROM users WHERE username = ? COLLATE NOCASE').get('Shoeb_095');
  assert(user, 'Shoeb_095 must exist in users table');
  assert.strictEqual(user.created_at, '2026-08-07T01:58:53.263Z', 'created_at must be original August 7, 2026 date');
  
  // Verify the seeded password (HUNT_SEED_PASSWORD) matches the stored hash
  const isMatch = await verifyPasswordRecord(SEED_PASSWORD, user);
  assert(isMatch, 'The seed password must match the stored hash (legacy PBKDF2 or upgraded scrypt)');
  assert(!(await verifyPasswordRecord('wrong-password', user)), 'A wrong password must not match');

  // Verify historical progress
  const progress = await db.prepare('SELECT * FROM player_progress WHERE user_id = ?').get(user.id);
  assert(progress, 'Player progress must exist for Shoeb_095');
  assert.strictEqual(progress.perfect_solves, 2, 'Historical perfect solves must be preserved');
  assert.strictEqual(progress.streak_current, 1, 'Historical streak must be preserved');
});

// TEST 2 — REGISTRATION DATE IMMUTABILITY
it('TEST 2: Registration date is assigned once and NEVER changes upon subsequent logins', async () => {
  const testUser = 'test_hunter_' + Date.now();
  const originalCreated = '2026-07-15T10:00:00.000Z'; // 15 July 2026
  const id = 'test-id-' + Date.now();
  
  // Insert test user
  await db.prepare(`
    INSERT INTO users (id, username, salt, password_hash, created_at, role)
    VALUES (?, ?, 'salt123', 'hash123', ?, 'user')
  `).run(id, testUser, originalCreated);

  // Simulate multiple logins across different days
  await db.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').run(new Date().toISOString(), id);
  await db.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').run('2026-11-03T11:00:00.000Z', id);

  const reloaded = await db.prepare('SELECT created_at, last_login_at FROM users WHERE id = ?').get(id);
  assert.strictEqual(reloaded.created_at, originalCreated, 'created_at must remain exactly 15 July 2026');
  assert.notStrictEqual(reloaded.last_login_at, originalCreated, 'last_login_at should be updated');
});

// TEST 3 — DUPLICATE USERNAME REJECTION
it('TEST 3: Registering with an already existing username is strictly rejected at the database level', async () => {
  await assert.rejects(async () => {
    await db.prepare(`
      INSERT INTO users (id, username, salt, password_hash, created_at, role)
      VALUES ('dup-id-1', 'Shoeb_095', 'salt', 'hash', '2026-11-03T00:00:00.000Z', 'user')
    `).run();
  }, /UNIQUE constraint failed/, 'Database must reject duplicate username');
});

// TEST 4 — CASE-INSENSITIVE DUPLICATE REJECTION
it('TEST 4: Case-insensitive duplicate (e.g. SHOEB_095 or shoeb_095) is strictly rejected', async () => {
  const variations = ['shoeb_095', 'SHOEB_095', 'sHoEb_095'];
  for (const v of variations) {
    await assert.rejects(async () => {
      await db.prepare(`
        INSERT INTO users (id, username, salt, password_hash, created_at, role)
        VALUES (?, ?, 'salt', 'hash', '2026-11-03T00:00:00.000Z', 'user')
      `).run('dup-var-' + v, v);
    }, /UNIQUE constraint failed/, `Database must reject case-insensitive variant: ${v}`);
  }
});

// TEST 5 — USER PROGRESS PERSISTENCE
it('TEST 5: User progress (XP, coins, missions) is saved and survives across queries', async () => {
  const user = await db.prepare('SELECT id FROM users WHERE username = ? COLLATE NOCASE').get('Shoeb_095');
  const now = new Date().toISOString();

  // Update progress
  await db.prepare(`
    UPDATE player_progress SET
      xp = 1250,
      coins = 175,
      total_bugs_fixed = 8,
      completed_missions = '["c-001", "cpp-002", "py-003"]',
      updated_at = ?
    WHERE user_id = ?
  `).run(now, user.id);

  // Retrieve and verify
  const progress = await db.prepare('SELECT * FROM player_progress WHERE user_id = ?').get(user.id);
  assert.strictEqual(progress.xp, 1250, 'XP must be 1250');
  assert.strictEqual(progress.coins, 175, 'Coins must be 175');
  assert.strictEqual(progress.total_bugs_fixed, 8, 'Bugs fixed must be 8');
  assert(progress.completed_missions.includes('cpp-002'), 'Completed missions must be preserved');
});

// TEST 6 — MULTI-DEVICE SESSION MANAGEMENT
it('TEST 6: Multiple concurrent devices can validate sessions for the same user', async () => {
  const user = await db.prepare('SELECT id FROM users WHERE username = ? COLLATE NOCASE').get('Shoeb_095');
  
  // Device 1 session (Desktop)
  const session1 = await createSession(user.id, '192.168.1.10', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)');
  // Device 2 session (Mobile)
  const session2 = await createSession(user.id, '192.168.1.25', 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)');

  assert.notStrictEqual(session1.token, session2.token, 'Tokens must be distinct');

  const val1 = await validateSession(session1.token);
  const val2 = await validateSession(session2.token);

  assert(val1 && val1.user_id === user.id, 'Device 1 session must resolve to Shoeb_095');
  assert(val2 && val2.user_id === user.id, 'Device 2 session must resolve to Shoeb_095');

  // Logging out Device 1 does not invalidate Device 2
  await deleteSession(session1.token);
  assert.strictEqual(await validateSession(session1.token), null, 'Device 1 must be terminated');
  assert.strictEqual((await validateSession(session2.token)).user_id, user.id, 'Device 2 must remain active');

  await deleteSession(session2.token);
});

// TEST 7 — REAL LEADERBOARD QUERY (NO FAKE USERS)
it('TEST 7: Leaderboard retrieves real registered users sorted strictly by XP descending', async () => {
  // Ensure second real test hunter exists
  const secondUserId = 'hunter-bob-id';
  const existingBob = await db.prepare('SELECT id FROM users WHERE username = ? COLLATE NOCASE').get('bob_the_hunter');
  if (!existingBob) {
    await db.prepare(`
      INSERT INTO users (id, username, salt, password_hash, created_at, role)
      VALUES (?, 'bob_the_hunter', 'salt', 'hash', '2026-08-15T00:00:00.000Z', 'user')
    `).run(secondUserId);

    await db.prepare(`
      INSERT INTO player_progress (user_id, xp, coins, total_bugs_fixed, updated_at)
      VALUES (?, 2500, 300, 15, '2026-11-03T00:00:00.000Z')
    `).run(secondUserId);
  }

  const rows = await db.prepare(`
    SELECT u.username, u.created_at, p.xp, p.total_bugs_fixed
    FROM users u
    JOIN player_progress p ON u.id = p.user_id
    WHERE u.is_banned = 0
    ORDER BY p.xp DESC, p.total_bugs_fixed DESC
  `).all();

  assert(rows.length >= 2, 'Leaderboard must contain at least 2 real hunters');
  assert(rows[0].xp >= rows[1].xp, 'Leaderboard must be sorted strictly by XP descending');
  assert(!rows.some(r => r.username.includes('Mock') || r.username.includes('Fake')), 'Zero fake users permitted');
});

// TEST 8 — BRUTE FORCE RATE LIMITING & LOCKOUT
it('TEST 8: Brute-force lockout triggers after 5 failed login attempts', async () => {
  const targetUser = 'lockout_test_target';
  await clearFailedLogins(targetUser);

  for (let i = 0; i < 4; i++) {
    await recordFailedLogin(targetUser);
    assert.strictEqual((await isLockedOut(targetUser)).locked, false, `Should not be locked out at attempt ${i + 1}`);
  }

  // 5th failed attempt triggers lockout
  await recordFailedLogin(targetUser);
  const lockoutState = await isLockedOut(targetUser);
  assert.strictEqual(lockoutState.locked, true, 'User must be locked out after 5 failed attempts');
  assert(lockoutState.remainingSec > 50, 'Lockout duration must be ~60 seconds');

  await clearFailedLogins(targetUser);
  assert.strictEqual((await isLockedOut(targetUser)).locked, false, 'Clearing failed logins must unlock account');
});

// TEST 9 — DATABASE BACKUP & PERSISTENCE
it('TEST 10: The database itself refuses to change a username (case changes included)', async () => {
  await assert.rejects(async () => {
    await db.prepare("UPDATE users SET username = 'Renamed_95' WHERE username = 'Shoeb_095' COLLATE NOCASE").run();
  }, /Username cannot be changed once created/, 'rename must be aborted by the trigger');
  await assert.rejects(async () => {
    await db.prepare("UPDATE users SET username = 'SHOEB_095' WHERE username = 'Shoeb_095' COLLATE NOCASE").run();
  }, /Username cannot be changed once created/, 'case change must be aborted too');
  const row = await db.prepare("SELECT username FROM users WHERE username = 'Shoeb_095' COLLATE NOCASE").get();
  assert.strictEqual(row.username, 'Shoeb_095');
  // Updating other columns is unaffected
  await db.prepare("UPDATE users SET last_login_at = ? WHERE username = 'Shoeb_095' COLLATE NOCASE").run(new Date().toISOString());
});

it('TEST 9: Database point-in-time backup succeeds and validates file existence', async () => {
  const backupFile = await backupDatabase();
  assert(backupFile, 'Backup file path must be returned');
  assert(fs.existsSync(backupFile), 'Physical backup file must exist on disk');
});

await runAll();

try { db.close(); fs.rmSync(tmpDir, { recursive: true, force: true }); } catch { /* temp files are disposable */ }

console.log(`\nResults: ${passed}/${total} database tests passed.`);
if (passed !== total) {
  process.exit(1);
}
