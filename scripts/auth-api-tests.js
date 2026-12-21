// scripts/auth-api-tests.js — end-to-end checks of the username/password API against a temp database.
//
// Starts the real request handler on an ephemeral port and drives it over HTTP: registration rules,
// scrypt hashing and legacy upgrade, token storage, lockout, rate limiting, logout, route protection,
// and the progress merge rules. Nothing here touches data/hunt.db.
import assert from 'node:assert';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hunt-api-test-'));
process.env.HUNT_DB_PATH = path.join(tmpDir, 'hunt.db');
process.env.HUNT_BACKUP_DIR = path.join(tmpDir, 'backups');

const { db, runMigrations } = await import('../server/db.js');
const { handleApiRoute } = await import('../server/api.js');
const { resetRateLimits, hashToken, clearFailedLogins } = await import('../server/auth.js');

await runMigrations();

const server = http.createServer(async (req, res) => {
  const handled = await handleApiRoute(req, res);
  if (!handled) { res.writeHead(404); res.end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}`;

const CURRENT_LADDER = 3; // src/game/xp-ladder.js XP_LADDER_VERSION: current clients send it with every progress sync

async function call(method, route, body, token) {
  if (route === '/api/player/progress' && body && typeof body === 'object' && !Array.isArray(body) && body.xpLadder === undefined && !body.__noLadder) {
    body = { ...body, xpLadder: CURRENT_LADDER };
  }
  if (body && body.__noLadder) { body = { ...body }; delete body.__noLadder; }
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(base + route, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  let json = null;
  try { json = await res.json(); } catch { /* empty body */ }
  return { status: res.status, headers: res.headers, json };
}

console.log('--- RUNNING HUNT AUTH & API SUITE ---\n');

let passed = 0;
let total = 0;
const queue = [];
const test = (name, fn) => queue.push({ name, fn });

const PASSWORD = 'correct-horse-9';
let alice = null;

test('register rejects bad usernames and weak passwords', async () => {
  resetRateLimits();
  for (const username of ['ab', 'has space', '<script>', 'a'.repeat(21), '../etc']) {
    const r = await call('POST', '/api/auth/register', { username, password: PASSWORD });
    assert.strictEqual(r.status, 400, `username ${JSON.stringify(username)} should be rejected`);
  }
  assert.strictEqual((await call('POST', '/api/auth/register', { username: 'weakling', password: 'short' })).status, 400);
  assert.strictEqual((await call('POST', '/api/auth/register', { username: 'sameuser1', password: 'sameuser1' })).status, 400, 'password equal to username');
  assert.strictEqual((await call('POST', '/api/auth/register', { username: 'x'.repeat(5), password: 12345678 })).status, 400, 'non-string password');
});

test('register creates a user, returns a token and never stores the password or token in plaintext', async () => {
  const r = await call('POST', '/api/auth/register', { username: 'Alice_99', password: PASSWORD });
  assert.strictEqual(r.status, 201, JSON.stringify(r.json));
  assert(r.json.token && r.json.token.length >= 40, 'token should be long and random');
  assert.strictEqual(r.json.user.username, 'Alice_99');
  assert(!JSON.stringify(r.json).includes(PASSWORD), 'response must not echo the password');
  alice = { token: r.json.token, id: r.json.user.id };

  const row = await db.prepare('SELECT password_hash FROM users WHERE id = ?').get(alice.id);
  assert(row.password_hash.startsWith('scrypt$'), 'new accounts use scrypt');
  assert(!row.password_hash.includes(PASSWORD));

  const stored = await (await db.prepare('SELECT token FROM sessions WHERE user_id = ?').all(alice.id)).map(s => s.token);
  assert(!stored.includes(alice.token), 'raw session token must not be stored');
  assert(stored.includes(hashToken(alice.token)), 'the SHA-256 digest should be stored');
});

test('usernames are unique case-insensitively', async () => {
  const r = await call('POST', '/api/auth/register', { username: 'ALICE_99', password: PASSWORD });
  assert.strictEqual(r.status, 409);
});

test('protected routes require a valid session', async () => {
  for (const [method, route] of [['GET', '/api/auth/me'], ['GET', '/api/player/profile'], ['POST', '/api/player/progress'], ['POST', '/api/player/reset']]) {
    const none = await call(method, route, method === 'POST' ? {} : undefined);
    assert.strictEqual(none.status, 401, `${method} ${route} without a token`);
    const bad = await call(method, route, method === 'POST' ? {} : undefined, 'not-a-real-token');
    assert.strictEqual(bad.status, 401, `${method} ${route} with a bad token`);
  }
  const me = await call('GET', '/api/auth/me', undefined, alice.token);
  assert.strictEqual(me.status, 200);
  assert.strictEqual(me.json.user.username, 'Alice_99');
});

test('login works with any username casing, rejects wrong passwords, and does not reveal which part was wrong', async () => {
  resetRateLimits();
  const ok = await call('POST', '/api/auth/login', { username: 'alice_99', password: PASSWORD });
  assert.strictEqual(ok.status, 200);
  assert(ok.json.token && ok.json.token !== alice.token, 'each login issues a fresh token');

  const wrongPw = await call('POST', '/api/auth/login', { username: 'Alice_99', password: 'nope-nope-nope' });
  const noUser = await call('POST', '/api/auth/login', { username: 'nobody_here', password: 'nope-nope-nope' });
  assert.strictEqual(wrongPw.status, 401);
  assert.strictEqual(noUser.status, 401);
  assert.strictEqual(wrongPw.json.message, noUser.json.message, 'identical message for both failures');
  await clearFailedLogins('Alice_99');
});

test('five failed logins lock the account, even for the right password', async () => {
  resetRateLimits();
  await call('POST', '/api/auth/register', { username: 'lock_target', password: PASSWORD });
  let last;
  for (let i = 0; i < 5; i++) last = await call('POST', '/api/auth/login', { username: 'lock_target', password: 'wrong-wrong-1' });
  assert.strictEqual(last.status, 401);
  const locked = await call('POST', '/api/auth/login', { username: 'lock_target', password: PASSWORD });
  assert.strictEqual(locked.status, 429, 'correct password must still be refused while locked');
  assert(locked.headers.get('retry-after'), 'Retry-After header expected');
  await clearFailedLogins('lock_target');
  assert.strictEqual((await call('POST', '/api/auth/login', { username: 'lock_target', password: PASSWORD })).status, 200);
});

test('per-IP login rate limit stops password spraying', async () => {
  resetRateLimits();
  let limited = 0;
  for (let i = 0; i < 40; i++) {
    const r = await call('POST', '/api/auth/login', { username: `spray_${i}`, password: 'whatever-123' });
    if (r.status === 429) limited++;
  }
  assert(limited > 0, 'expected a 429 after many attempts from one address');
  resetRateLimits();
});

test('legacy PBKDF2 accounts can still log in and are upgraded to scrypt', async () => {
  resetRateLimits();
  const salt = crypto.randomBytes(16).toString('hex');
  const legacyHash = crypto.pbkdf2Sync('legacy-pass-1', Buffer.from(salt, 'hex'), 100000, 32, 'sha256').toString('hex');
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  await db.prepare("INSERT INTO users (id, username, salt, password_hash, created_at, role) VALUES (?, 'legacy_user', ?, ?, ?, 'user')").run(id, salt, legacyHash, now);
  await db.prepare('INSERT INTO player_progress (user_id, xp, coins, updated_at) VALUES (?, 10, 5, ?)').run(id, now);

  const r = await call('POST', '/api/auth/login', { username: 'legacy_user', password: 'legacy-pass-1' });
  assert.strictEqual(r.status, 200, JSON.stringify(r.json));
  const row = await db.prepare('SELECT password_hash FROM users WHERE id = ?').get(id);
  assert(row.password_hash.startsWith('scrypt$'), 'hash should be upgraded after a successful login');
  assert.strictEqual((await call('POST', '/api/auth/login', { username: 'legacy_user', password: 'legacy-pass-1' })).status, 200, 'still works after upgrade');
});

test('logout invalidates the token immediately', async () => {
  resetRateLimits();
  const login = await call('POST', '/api/auth/login', { username: 'Alice_99', password: PASSWORD });
  const token = login.json.token;
  assert.strictEqual((await call('GET', '/api/auth/me', undefined, token)).status, 200);
  assert.strictEqual((await call('POST', '/api/auth/logout', {}, token)).status, 200);
  assert.strictEqual((await call('GET', '/api/auth/me', undefined, token)).status, 401, 'token must be dead after logout');
});

test('progress sync only merges forward and ignores junk', async () => {
  const first = await call('POST', '/api/player/progress', {
    xp: 300, coins: 80, completedMissions: ['beginner-001', 'beginner-002'], totalBugsFixed: 2, streak: { current: 1, best: 1, lastPlayDate: new Date().toISOString() }
  }, alice.token);
  assert.strictEqual(first.status, 200, JSON.stringify(first.json));
  assert.strictEqual(first.json.progress.xp, 300);

  const second = await call('POST', '/api/player/progress', {
    xp: 10, completedMissions: ['beginner-003', '<script>alert(1)</script>', 42, null, { evil: true }], totalBugsFixed: 0
  }, alice.token);
  assert.strictEqual(second.status, 200);
  const p = second.json.progress;
  assert.strictEqual(p.xp, 300, 'XP must never go down through the sync endpoint');
  assert.deepStrictEqual([...p.completedMissions].sort(), ['beginner-001', 'beginner-002', 'beginner-003'], 'union of valid ids only');
  assert(p.totalBugsFixed >= 2, 'counters never decrease');
});

test('oversized and malformed bodies are rejected without crashing', async () => {
  const big = await fetch(base + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'a'.repeat(2_000_000), password: 'x' }) });
  assert([400, 413].includes(big.status), `expected 400/413, got ${big.status}`);
  const bad = await fetch(base + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{not json' });
  assert.strictEqual(bad.status, 400);
  assert.strictEqual((await call('GET', '/api/health')).status, 200, 'server still healthy');
});

test('responses carry security headers and no wildcard CORS', async () => {
  const r = await call('GET', '/api/health');
  assert.strictEqual(r.headers.get('x-content-type-options'), 'nosniff');
  assert(r.headers.get('cache-control').includes('no-store'));
  assert(!r.headers.get('access-control-allow-origin'), 'no CORS header');
});

test('leaderboard: top 5 and your own row are unmasked, everyone else is star-masked', async () => {
  const { maskUsername, clearReadCache } = await import('../server/api.js');
  assert.strictEqual(maskUsername('Shoeb_091'), 'S******91');
  assert.strictEqual(maskUsername('Bug_Hunter'), 'B*******er');
  assert.strictEqual(maskUsername('Atif_07'), 'A****07');
  assert.strictEqual(maskUsername('abc'), 'a**');
  assert.strictEqual(maskUsername('ab'), 'a**');

  // Seven hunters well above Alice: #1-#5 shown in full, #6-#7 masked, Alice further down
  const now = new Date().toISOString();
  const field = [['Zeta_Prime_One', 90000], ['Yankee_Two', 80000], ['varshinidonthula', 70000], ['Quinn_Four', 65000], ['Rafa_Five', 62000], ['Atif_07', 60000], ['Bug_Hunter', 50000]];
  const ids = [];
  for (const [name, xp] of field) {
    const id = crypto.randomUUID(); ids.push(id);
    await db.prepare("INSERT INTO users (id, username, salt, password_hash, created_at, role) VALUES (?, ?, 'salt', 'hash', ?, 'user')").run(id, name, now);
    await db.prepare("INSERT INTO player_progress (user_id, xp, coins, updated_at, completed_missions) VALUES (?, ?, 5, ?, '[\"beginner-001\",\"cpp-001\"]')").run(id, xp, now);
  }
  clearReadCache();

  try {
    const r = await call('GET', '/api/leaderboard', undefined, alice.token);
    assert.strictEqual(r.status, 200);
    const lb = r.json.leaderboard;
    assert(Array.isArray(lb) && lb.length >= 8);
    assert(!/password|salt|token|hash/i.test(JSON.stringify(r.json)), 'leaderboard must not leak credentials');
    const top5 = ['Zeta_Prime_One', 'Yankee_Two', 'varshinidonthula', 'Quinn_Four', 'Rafa_Five'];
    assert.deepStrictEqual(lb.slice(0, 5).map(u => u.username), top5, 'the top five show full names');
    assert(lb.slice(0, 5).every(u => u.masked === false), 'top-five entries are flagged unmasked');
    assert(lb.slice(0, 5).every(u => u.solved === 2 && typeof u.xp === 'number'), 'top-five entries carry XP and solved counts');
    assert.strictEqual(lb[5].username, 'A****07');
    assert.strictEqual(lb[6].username, 'B*******er');
    assert(lb.slice(5).every(u => u.isCurrentUser || u.masked === true), 'rank 6+ are flagged masked unless it is the caller');
    const text = JSON.stringify(lb);
    assert(!text.includes('Atif_07') && !text.includes('Bug_Hunter'), 'ranks 6+ must never expose the full username');
    const me = lb.find(u => u.isCurrentUser);
    assert(me && me.username === 'Alice_99' && me.masked === false && me.rank >= 8, 'own row is unmasked at any rank');
    for (let i = 1; i < lb.length; i++) assert(lb[i - 1].xp >= lb[i].xp, 'sorted by XP descending');

    const anon = await call('GET', '/api/leaderboard');
    assert.strictEqual(anon.status, 200);
    assert.deepStrictEqual(anon.json.leaderboard.slice(0, 5).map(u => u.username), top5);
    assert(!JSON.stringify(anon.json).includes('Alice_99'), 'a logged-out viewer never sees ranks 6+ in full');
    assert(anon.json.leaderboard.some(u => u.username === 'A*****99' && u.isCurrentUser === false));
  } finally {
    for (const id of ids) {
      await db.prepare('DELETE FROM player_progress WHERE user_id = ?').run(id);
      await db.prepare('DELETE FROM users WHERE id = ?').run(id);
    }
    clearReadCache();
  }
});

test('usernames are permanent: API refuses any attempt to change one', async () => {
  for (const [method, path, body] of [
    ['PUT', '/api/player/profile', { username: 'Hacker_1' }],
    ['PUT', '/api/player/profile', { settings: { sound: true }, newUsername: 'Hacker_1' }],
    ['POST', '/api/player/progress', { xp: 5, username: 'Hacker_1' }]
  ]) {
    const r = await call(method, path, body, alice.token);
    assert.strictEqual(r.status, 403, `${method} ${path} must be refused`);
    assert.strictEqual(r.json.message, 'Username cannot be changed once created');
  }
  const me = await call('GET', '/api/auth/me', undefined, alice.token);
  assert.strictEqual(me.json.user.username, 'Alice_99', 'username is unchanged');
  // A normal settings update still works
  const ok = await call('PUT', '/api/player/profile', { settings: { sound: false } }, alice.token);
  assert.strictEqual(ok.status, 200);
});

test('Quick Preview: sign-up credits only the 4 valid preview solves, validated server-side', async () => {
  resetRateLimits();
  const { sanitizePreviewSolves } = await import('../server/api.js');

  // unit level: junk, unknown ids, duplicates and inflated XP are all neutralised
  assert.deepStrictEqual(sanitizePreviewSolves(undefined), { ids: [], xp: 0, coins: 0 });
  assert.deepStrictEqual(sanitizePreviewSolves('beginner-001'), { ids: [], xp: 0, coins: 0 }, 'not an array');
  const mixed = sanitizePreviewSolves(['beginner-001', 'beginner-001', 'beginner-002', 'kernel-007', { id: 'cpp-001', xp: 99999 }, { id: 'java-001', xp: 30 }, null, 42, { id: '__proto__' }]);
  assert.deepStrictEqual(mixed.ids, ['beginner-001', 'cpp-001', 'java-001'], 'only allowed preview ids, once each');
  assert.strictEqual(mixed.xp, 30 + 30 + 30, 'reported XP is capped at the mission value (v3: Easy = 30)');
  assert.strictEqual(sanitizePreviewSolves(Array.from({ length: 500 }, () => 'beginner-011')).ids.length, 1);

  // end to end: register with a payload, check the Turso/SQLite record and what the API returns
  const reg = await call('POST', '/api/auth/register', {
    username: 'Preview_Fan', password: PASSWORD,
    previewSolves: [{ id: 'beginner-001', xp: 30 }, { id: 'java-001', xp: 15 }, 'kernel-007', 'beginner-001', { id: 'beginner-011', xp: 5000 }]
  });
  assert.strictEqual(reg.status, 201, JSON.stringify(reg.json));
  assert.deepStrictEqual(reg.json.progress.completedMissions.sort(), ['beginner-001', 'beginner-011', 'java-001']);
  assert.strictEqual(reg.json.progress.xp, 75);
  assert.strictEqual(reg.json.progress.totalBugsFixed, 3);
  assert.strictEqual(reg.json.progress.coins, 50 + 20 + 10 + 20, 'starter coins + preview coins');
  assert.deepStrictEqual(reg.json.previewCredited, { count: 3, xp: 75, coins: 50 });
  const row = await db.prepare('SELECT xp, total_bugs_fixed FROM player_progress WHERE user_id = ?').get(reg.json.user.id);
  assert.strictEqual(row.xp, 75);
  assert.strictEqual(row.total_bugs_fixed, 3);

  // a plain sign-up is untouched, and so is one with an invalid payload type
  const plain = await call('POST', '/api/auth/register', { username: 'Plain_Joe', password: PASSWORD });
  assert.strictEqual(plain.status, 201);
  assert.strictEqual(plain.json.progress.xp, 0);
  assert.deepStrictEqual(plain.json.progress.completedMissions, []);
  assert.strictEqual(plain.json.previewCredited, undefined);
  const junk = await call('POST', '/api/auth/register', { username: 'Junk_Joe', password: PASSWORD, previewSolves: { id: 'beginner-001' } });
  assert.strictEqual(junk.status, 201);
  assert.strictEqual(junk.json.progress.xp, 0);

  // logging in never grants preview credit (only the sign-up endpoint does)
  const login = await call('POST', '/api/auth/login', { username: 'Plain_Joe', password: PASSWORD, previewSolves: ['beginner-001'] });
  assert.strictEqual(login.status, 200);
  assert.strictEqual(login.json.progress.xp, 0);
});

// ---------------------------------------------------------------------------------------------------------
// Change password + administrator
// ---------------------------------------------------------------------------------------------------------
const loginAs = (username, password = PASSWORD) => call('POST', '/api/auth/login', { username, password });
const registerAs = async (username, password = PASSWORD) => {
  const r = await call('POST', '/api/auth/register', { username, password });
  assert.strictEqual(r.status, 201, `${username}: ${JSON.stringify(r.json)}`);
  return r.json;
};

/** Sign in as the administrator, whatever state the temp database was left in. */
async function adminSession() {
  const { hashPasswordSecure } = await import('../server/auth.js');
  const existing = await db.prepare("SELECT id FROM users WHERE username = 'Shoeb_095' COLLATE NOCASE").get();
  if (existing) {
    await db.prepare("UPDATE users SET password_hash = ?, salt = '', is_disabled = 0 WHERE id = ?").run(await hashPasswordSecure(PASSWORD), existing.id);
  } else {
    await registerAs('Shoeb_095');
  }
  const r = await loginAs('Shoeb_095');
  assert.strictEqual(r.status, 200, JSON.stringify(r.json));
  return r.json;
}

test('POST /api/change-password validates the current password and updates it cleanly', async () => {
  resetRateLimits();
  const u = await registerAs('Pw_Changer');
  const other = await loginAs('Pw_Changer'); // a second device
  assert.strictEqual(other.status, 200);
  const change = body => call('POST', '/api/change-password', body, u.token);

  assert.strictEqual((await call('POST', '/api/change-password', { currentPassword: PASSWORD, newPassword: 'brand-new-pass-1' })).status, 401, 'needs a session');
  assert.strictEqual((await change({ currentPassword: 'wrong-password-1', newPassword: 'brand-new-pass-1' })).status, 401, 'wrong current password');
  assert.strictEqual((await change({ currentPassword: PASSWORD, newPassword: 'brand-new-pass-1', confirmPassword: 'something-else-1' })).status, 400, 'confirmation mismatch');
  assert.strictEqual((await change({ currentPassword: PASSWORD, newPassword: 'short' })).status, 400, 'same minimum length as sign-up');
  assert.strictEqual((await change({ currentPassword: PASSWORD, newPassword: 'x'.repeat(129) })).status, 400, 'same maximum length as sign-up');
  assert.strictEqual((await change({ currentPassword: PASSWORD, newPassword: 'pw_changer' })).status, 400, 'not the username');
  assert.strictEqual((await change({ currentPassword: PASSWORD, newPassword: PASSWORD })).status, 400, 'must differ from the current one');
  assert.strictEqual((await change({ newPassword: 'brand-new-pass-1' })).status, 400, 'current password required');
  assert.strictEqual((await change({ currentPassword: 12345678, newPassword: 'brand-new-pass-1' })).status, 400, 'non-string input');
  assert.strictEqual((await loginAs('Pw_Changer')).status, 200, 'nothing changed after the rejected attempts');

  const ok = await change({ currentPassword: PASSWORD, newPassword: 'brand-new-pass-1', confirmPassword: 'brand-new-pass-1' });
  assert.strictEqual(ok.status, 200, JSON.stringify(ok.json));
  const row = await db.prepare("SELECT password_hash FROM users WHERE username = 'Pw_Changer'").get();
  assert(!row.password_hash.includes('brand-new-pass-1'), 'stored as a hash, never plaintext');

  assert.strictEqual((await loginAs('Pw_Changer', PASSWORD)).status, 401, 'old password no longer works');
  assert.strictEqual((await loginAs('Pw_Changer', 'brand-new-pass-1')).status, 200, 'new password works');
  assert.strictEqual((await call('GET', '/api/auth/me', undefined, u.token)).status, 200, 'this device stays signed in');
  assert.strictEqual((await call('GET', '/api/auth/me', undefined, other.json.token)).status, 401, 'other devices are signed out');
});

test('admin: every account except Shoeb_095 gets 403 on /api/admin/*, anonymous gets 401', async () => {
  resetRateLimits();
  const decoys = [await registerAs('Shoeb_091'), await registerAs('Shoaib_091'), await registerAs('Shoeb_0950')];
  const before = await db.prepare('SELECT COUNT(*) AS n FROM users').get();
  const victim = await registerAs('Not_An_Admin_Target');

  for (const d of decoys) {
    const t = d.token;
    assert.strictEqual((await call('GET', '/api/admin/users', undefined, t)).status, 403, `${d.user.username} list`);
    assert.strictEqual((await call('POST', '/api/admin/create-user', { username: 'Sneaky_One', password: PASSWORD }, t)).status, 403);
    assert.strictEqual((await call('POST', '/api/admin/toggle-user', { userId: victim.user.id }, t)).status, 403);
    assert.strictEqual((await call('DELETE', '/api/admin/delete-user', { userId: victim.user.id }, t)).status, 403);
    assert.strictEqual((await call('GET', '/api/admin/anything-else', undefined, t)).status, 403, 'even unknown admin paths');
  }
  for (const [method, route] of [['GET', '/api/admin/users'], ['POST', '/api/admin/create-user'], ['POST', '/api/admin/toggle-user'], ['DELETE', '/api/admin/delete-user']]) {
    assert.strictEqual((await call(method, route, method === 'GET' ? undefined : {})).status, 401, `${method} ${route} anonymous`);
  }
  const after = await db.prepare('SELECT COUNT(*) AS n FROM users').get();
  assert.strictEqual(after.n, before.n + 1, 'no user was created by a non-admin (only the victim registered)');
  const still = await db.prepare('SELECT is_disabled FROM users WHERE id = ?').get(victim.user.id);
  assert.strictEqual(still.is_disabled, 0, 'a non-admin could not disable anyone');
  assert.strictEqual((await loginAs('Shoeb_091')).status, 200, 'regular accounts keep working normally');
});

test('admin: Shoeb_095 lists full usernames, creates, disables and deletes users, but never itself', async () => {
  resetRateLimits();
  const admin = await adminSession();
  const t = admin.token;

  // enough users that ranks 4+ would be masked on the public leaderboard
  const list = await call('GET', '/api/admin/users', undefined, t);
  assert.strictEqual(list.status, 200, JSON.stringify(list.json));
  const names = list.json.users.map(u => u.username);
  for (const n of ['Shoeb_091', 'Shoaib_091', 'Alice_99', 'Shoeb_095']) assert(names.includes(n), `full username ${n} is listed`);
  assert(!names.some(n => n.includes('*')), 'no masked names in the admin list');
  const row = list.json.users.find(u => u.username === 'Alice_99');
  for (const k of ['id', 'username', 'xp', 'solved_count', 'level', 'is_disabled', 'created_at', 'last_login']) assert(k in row, `field ${k}`);
  assert(list.json.login_logs.length > 0 && list.json.login_logs.length <= 200, 'at most the 200 retained log rows');
  assert(!/password|salt|hash|token/i.test(JSON.stringify(list.json)), 'no credentials in the admin payload');

  // create
  const created = await call('POST', '/api/admin/create-user', { username: 'Dummy_One', password: 'dummy-pass-123' }, t);
  assert.strictEqual(created.status, 201, JSON.stringify(created.json));
  const dummyId = created.json.user.id;
  assert.strictEqual((await call('POST', '/api/admin/create-user', { username: 'dummy_one', password: 'dummy-pass-123' }, t)).status, 409, 'case-insensitive uniqueness');
  assert.strictEqual((await call('POST', '/api/admin/create-user', { username: 'Dummy_Two', password: 'short' }, t)).status, 400, 'same password rules');
  assert.strictEqual((await call('POST', '/api/admin/create-user', { username: 'no spaces', password: 'dummy-pass-123' }, t)).status, 400, 'same username rules');
  const dummyLogin = await loginAs('Dummy_One', 'dummy-pass-123');
  assert.strictEqual(dummyLogin.status, 200, 'the created account can sign in');

  // disable: no login, session killed, off the leaderboard; enable: everything back
  const inBoard = async () => (await call('GET', '/api/leaderboard', undefined, t)).json.leaderboard.some(e => e.username === 'Dummy_One' || /^D\*+ne$/.test(e.username));
  assert.strictEqual(await inBoard(), true, 'active user is on the leaderboard');
  const off = await call('POST', '/api/admin/toggle-user', { userId: dummyId }, t);
  assert.strictEqual(off.status, 200);
  assert.strictEqual(off.json.user.is_disabled, 1);
  const blocked = await loginAs('Dummy_One', 'dummy-pass-123');
  assert.strictEqual(blocked.status, 403);
  assert.strictEqual(blocked.json.message, 'Account disabled by administrator');
  assert.strictEqual((await loginAs('Dummy_One', 'wrong-password-9')).status, 401, 'a wrong password still looks like any wrong password');
  assert.strictEqual((await call('GET', '/api/auth/me', undefined, dummyLogin.json.token)).status, 401, 'existing session ended');
  assert.strictEqual(await inBoard(), false, 'disabled users are excluded from the leaderboard');
  const flagged = (await call('GET', '/api/admin/users', undefined, t)).json.users.find(u => u.id === dummyId);
  assert.strictEqual(flagged.is_disabled, 1);
  assert.strictEqual((await call('POST', '/api/admin/toggle-user', { userId: dummyId }, t)).json.user.is_disabled, 0);
  assert.strictEqual((await loginAs('Dummy_One', 'dummy-pass-123')).status, 200, 'enabled again');

  // the administrator account is untouchable, by id
  const myId = admin.user.id;
  const selfToggle = await call('POST', '/api/admin/toggle-user', { userId: myId }, t);
  assert.strictEqual(selfToggle.status, 403);
  const selfDelete = await call('DELETE', '/api/admin/delete-user', { userId: myId }, t);
  assert.strictEqual(selfDelete.status, 403);
  const me = await db.prepare('SELECT is_disabled FROM users WHERE id = ?').get(myId);
  assert(me && me.is_disabled === 0, 'Shoeb_095 still exists and is enabled');

  // bad targets
  assert.strictEqual((await call('POST', '/api/admin/toggle-user', {}, t)).status, 400);
  assert.strictEqual((await call('POST', '/api/admin/toggle-user', { userId: "x'; DROP TABLE users;--" }, t)).status, 400);
  assert.strictEqual((await call('DELETE', '/api/admin/delete-user', { userId: crypto.randomUUID() }, t)).status, 404);

  // delete removes the account and everything attached to it
  const del = await call('DELETE', '/api/admin/delete-user', { userId: dummyId }, t);
  assert.strictEqual(del.status, 200, JSON.stringify(del.json));
  for (const [table, col] of [['users', 'id'], ['player_progress', 'user_id'], ['sessions', 'user_id'], ['login_logs', 'user_id']]) {
    const left = await db.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE ${col} = ?`).get(dummyId);
    assert.strictEqual(left.n, 0, `${table} rows for the deleted user are gone`);
  }
  assert.strictEqual((await loginAs('Dummy_One', 'dummy-pass-123')).status, 401, 'deleted user cannot sign in');
  assert(!(await call('GET', '/api/admin/users', undefined, t)).json.users.some(u => u.id === dummyId));
  assert.strictEqual((await call('GET', '/api/admin/users', undefined, t)).status, 200, 'the administrator is unaffected');
});

test('login logs record logins and sign-ups with the browser, newest 200 only', async () => {
  resetRateLimits();
  await db.prepare('DELETE FROM login_logs').run();
  const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126.0 Safari/537.36';
  const res = await fetch(base + '/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json', 'User-Agent': ua }, body: JSON.stringify({ username: 'Log_Subject', password: PASSWORD }) });
  assert.strictEqual(res.status, 201);
  await fetch(base + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json', 'User-Agent': ua }, body: JSON.stringify({ username: 'Log_Subject', password: PASSWORD }) });
  assert.strictEqual((await loginAs('Log_Subject', 'wrong-password-9')).status, 401);
  const rows = await db.prepare('SELECT username, event_type, user_agent FROM login_logs ORDER BY id').all();
  assert.deepStrictEqual(rows.map(r => r.event_type), ['signup', 'login'], 'successful events only (failed logins are not logged)');
  assert(rows.every(r => r.username === 'Log_Subject' && r.user_agent === ua));

  // the table never grows past 200 rows
  const now = new Date().toISOString();
  for (let i = 0; i < 230; i++) await db.prepare("INSERT INTO login_logs (user_id, username, event_type, user_agent, created_at) VALUES ('x', 'filler', 'login', '', ?)").run(now);
  assert.strictEqual((await loginAs('Log_Subject')).status, 200);
  const count = await db.prepare('SELECT COUNT(*) AS n FROM login_logs').get();
  assert.strictEqual(count.n, 200);
  const newest = await db.prepare('SELECT username FROM login_logs ORDER BY id DESC LIMIT 1').get();
  assert.strictEqual(newest.username, 'Log_Subject', 'the newest event is the one kept');
});

test('admin: DELETE /api/admin/login-logs is admin-only, needs a valid range, and removes only rows inside it', async () => {
  resetRateLimits();
  const intruder = await registerAs('Log_Intruder');
  const admin = await adminSession();
  const at = async (iso, username) => {
    await db.prepare("INSERT INTO login_logs (user_id, username, event_type, user_agent, created_at) VALUES ('fx', ?, 'login', '', ?)").run(username, iso);
  };
  const present = async username => (await db.prepare('SELECT COUNT(*) AS n FROM login_logs WHERE username = ?').get(username)).n;
  const names = ['fx_before', 'fx_start', 'fx_mid', 'fx_end', 'fx_after'];
  await at('2020-11-30T23:59:59.999Z', 'fx_before');
  await at('2020-12-01T00:00:00.000Z', 'fx_start');
  await at('2020-12-03T12:00:00.000Z', 'fx_mid');
  await at('2020-12-05T23:59:59.000Z', 'fx_end');
  await at('2020-12-06T00:00:00.000Z', 'fx_after');
  const range = { fromDate: '2020-12-01', toDate: '2020-12-05' };

  // not allowed: anonymous 401, any other account 403, and nothing is deleted
  assert.strictEqual((await call('DELETE', '/api/admin/login-logs', range)).status, 401);
  assert.strictEqual((await call('DELETE', '/api/admin/login-logs', range, intruder.token)).status, 403);
  for (const n of names) assert.strictEqual(await present(n), 1, `${n} survives a non-admin attempt`);

  // invalid bounds: 400 and nothing is deleted
  const bad = [
    {}, { fromDate: '2020-12-01' }, { toDate: '2020-12-05' },
    { fromDate: '12/01/2020', toDate: '2020-12-05' }, { fromDate: '2020-12-01', toDate: '2020-12-5' },
    { fromDate: '2020-02-31', toDate: '2020-12-05' }, { fromDate: '2020-12-05', toDate: '2020-12-01' },
    { fromDate: 20201201, toDate: 20201205 }, { fromDate: "2020-12-01' OR 1=1 --", toDate: '2020-12-05' },
    { ...range, tzOffset: 'abc' }, { ...range, tzOffset: 99999 }, { ...range, tzOffset: 1.5 }
  ];
  for (const body of bad) {
    const r = await call('DELETE', '/api/admin/login-logs', body, admin.token);
    assert.strictEqual(r.status, 400, `rejects ${JSON.stringify(body)}`);
  }
  for (const n of names) assert.strictEqual(await present(n), 1, `${n} survives invalid requests`);

  // the inclusive range removes start, middle and the last second of the end day; outside rows stay
  const ok = await call('DELETE', '/api/admin/login-logs', range, admin.token);
  assert.strictEqual(ok.status, 200, JSON.stringify(ok.json));
  assert.strictEqual(ok.json.deleted, 3);
  assert.deepStrictEqual(await Promise.all(names.map(present)), [1, 0, 0, 0, 1]);

  // repeating it, or a range with nothing in it, deletes nothing and is not an error
  const again = await call('DELETE', '/api/admin/login-logs', range, admin.token);
  assert.strictEqual(again.status, 200);
  assert.strictEqual(again.json.deleted, 0);
  assert.strictEqual(await present('fx_before'), 1);
  assert.strictEqual(await present('fx_after'), 1);

  // a single day, expressed in the administrator's own time zone (IST: tzOffset -330)
  await at('2020-12-10T10:00:00.000Z', 'tz_in');     // 15:30 on Dec 10 in IST
  await at('2020-12-10T20:00:00.000Z', 'tz_out');    // 01:30 on Dec 11 in IST
  await at('2020-12-09T18:00:00.000Z', 'tz_early');  // 23:30 on Dec 9 in IST
  const tz = await call('DELETE', '/api/admin/login-logs', { fromDate: '2020-12-10', toDate: '2020-12-10', tzOffset: -330 }, admin.token);
  assert.strictEqual(tz.json.deleted, 1, JSON.stringify(tz.json));
  assert.deepStrictEqual([await present('tz_in'), await present('tz_out'), await present('tz_early')], [0, 1, 1]);

  // the administrator's own fresh login rows (dated today) are not touched by an old range
  const mine = await db.prepare('SELECT COUNT(*) AS n FROM login_logs WHERE username = ?').get('Shoeb_095');
  assert(mine.n > 0, 'recent admin logins are still there');
  await db.prepare("DELETE FROM login_logs WHERE user_id = 'fx'").run();
});

// ---------------------------------------------------------------------------------------------------------
// Boss solutions: -100 XP, once per boss, never below 0, and not undoable by a stale client
// ---------------------------------------------------------------------------------------------------------
test('boss solution: costs exactly 100 XP once per boss and records the boss as viewed', async () => {
  const { token } = await registerAs('Boss_Buyer');
  await call('POST', '/api/player/progress', { xp: 450, coins: 50 }, token);
  const before = (await call('GET', '/api/auth/me', undefined, token)).json.progress;
  assert.strictEqual(before.xp, 450);
  assert.deepStrictEqual(before.bossSolutionsViewed, []);

  const first = await call('POST', '/api/player/boss-solution', { bossId: 'boss-c-inventory' }, token);
  assert.strictEqual(first.status, 200, JSON.stringify(first.json));
  assert.strictEqual(first.json.charged, 100);
  assert.strictEqual(first.json.progress.xp, 350);
  assert.deepStrictEqual(first.json.progress.bossSolutionsViewed, ['boss-c-inventory']);

  const again = await call('POST', '/api/player/boss-solution', { bossId: 'boss-c-inventory' }, token);
  assert.strictEqual(again.json.charged, 0, 'the same boss is never charged twice');
  assert.strictEqual(again.json.progress.xp, 350);

  const other = await call('POST', '/api/player/boss-solution', { bossId: 'boss-py-cache' }, token);
  assert.strictEqual(other.json.progress.xp, 250, 'a different boss costs another 100 XP');
  assert.deepStrictEqual(other.json.progress.bossSolutionsViewed.sort(), ['boss-c-inventory', 'boss-py-cache']);
});

test('boss solution: XP is clamped at 0 and never goes negative', async () => {
  const { token } = await registerAs('Boss_Broke');
  await call('POST', '/api/player/progress', { xp: 40, coins: 50 }, token);
  const r = await call('POST', '/api/player/boss-solution', { bossId: 'boss-java-ledger' }, token);
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.json.progress.xp, 0);
  assert.strictEqual(r.json.charged, 40, 'only the XP the player actually had is taken');

  const zero = await call('POST', '/api/player/boss-solution', { bossId: 'boss-cpp-raii' }, token);
  assert.strictEqual(zero.json.progress.xp, 0);
  const row = await db.prepare('SELECT p.xp FROM player_progress p JOIN users u ON u.id = p.user_id WHERE u.username = ?').get('Boss_Broke');
  assert.ok(row.xp >= 0, 'the database value is never negative');
});

test('boss solution: needs a session and a real boss id', async () => {
  assert.strictEqual((await call('POST', '/api/player/boss-solution', { bossId: 'boss-c-inventory' })).status, 401);
  const { token } = await registerAs('Boss_Prober');
  await call('POST', '/api/player/progress', { xp: 300, coins: 50 }, token);
  for (const bossId of ['boss-does-not-exist', '', 42, null, undefined, '../../etc', 'boss-village-elder']) {
    const r = await call('POST', '/api/player/boss-solution', { bossId }, token);
    assert.strictEqual(r.status, 400, `bossId ${JSON.stringify(bossId)} must be rejected`);
  }
  assert.strictEqual((await call('GET', '/api/auth/me', undefined, token)).json.progress.xp, 300, 'rejected requests cost nothing');
});

test('boss solution: a defeated boss can be viewed for free', async () => {
  const { token } = await registerAs('Boss_Winner');
  await call('POST', '/api/player/progress', { xp: 900, coins: 50, completedBosses: ['boss-java-graph'] }, token);
  const r = await call('POST', '/api/player/boss-solution', { bossId: 'boss-java-graph' }, token);
  assert.strictEqual(r.json.charged, 0);
  assert.strictEqual(r.json.progress.xp, 900);
});

test('boss solution: a stale client cannot push its old XP back up, and reset clears the list', async () => {
  const { token } = await registerAs('Boss_Stale');
  await call('POST', '/api/player/progress', { xp: 800, coins: 50 }, token);
  await call('POST', '/api/player/boss-solution', { bossId: 'boss-cpp-threads' }, token);

  // another tab still thinks the player has 800 XP and has never heard of the penalty
  const stale = await call('POST', '/api/player/progress', { xp: 800, coins: 50, bossSolutionsViewed: [] }, token);
  assert.strictEqual(stale.json.progress.xp, 700, 'the stale XP is ignored');

  // a client that knows about the penalty may keep earning XP again
  const informed = await call('POST', '/api/player/progress', { xp: 760, coins: 50, bossSolutionsViewed: ['boss-cpp-threads'] }, token);
  assert.strictEqual(informed.json.progress.xp, 760);

  // the client cannot tamper with the server-owned list
  const tamper = await call('POST', '/api/player/progress', { xp: 760, bossSolutionsViewed: ['boss-c-ring', 'boss-cpp-threads'] }, token);
  assert.deepStrictEqual(tamper.json.progress.bossSolutionsViewed, ['boss-cpp-threads']);

  await call('POST', '/api/player/reset', {}, token);
  const me = (await call('GET', '/api/auth/me', undefined, token)).json.progress;
  assert.deepStrictEqual(me.bossSolutionsViewed, []);
  assert.strictEqual(me.xp, 0);
});

test('interview vault: completed items persist, merge as a union, ignore junk ids, and reset clears them', async () => {
  const { token } = await registerAs('Vault_Runner');
  const first = await call('POST', '/api/player/progress', { xp: 50, completedInterviews: ['iv-v-01', 'iv-d-02'] }, token);
  assert.strictEqual(first.status, 200, JSON.stringify(first.json));
  assert.deepStrictEqual([...first.json.progress.completedInterviews].sort(), ['iv-d-02', 'iv-v-01']);

  // a second device that only knows one item (plus junk) cannot remove or corrupt the list
  const second = await call('POST', '/api/player/progress', {
    xp: 50, completedInterviews: ['iv-v-03', '<script>alert(1)</script>', 'x'.repeat(200), 42, null]
  }, token);
  assert.deepStrictEqual([...second.json.progress.completedInterviews].sort(), ['iv-d-02', 'iv-v-01', 'iv-v-03']);

  const stale = await call('POST', '/api/player/progress', { xp: 50, completedInterviews: [] }, token);
  assert.strictEqual(stale.json.progress.completedInterviews.length, 3, 'an empty list from a stale client removes nothing');

  const me = (await call('GET', '/api/auth/me', undefined, token)).json.progress;
  assert.strictEqual(me.completedInterviews.length, 3, '/api/auth/me reports them too');

  await call('POST', '/api/player/reset', {}, token);
  const after = (await call('GET', '/api/auth/me', undefined, token)).json.progress;
  assert.deepStrictEqual(after.completedInterviews, []);
});

test('question-order salt: every account gets one, it is stable across logins and /me, and only its owner can rotate it', async () => {
  resetRateLimits();
  const reg = await call('POST', '/api/auth/register', { username: 'Shuffler_1', password: PASSWORD });
  assert.strictEqual(reg.status, 201, JSON.stringify(reg.json));
  const salt = reg.json.user.shuffle_salt;
  assert(/^[0-9a-f]{16}$/.test(salt), 'a 16 hex character salt is issued at sign-up');

  const login = await call('POST', '/api/auth/login', { username: 'Shuffler_1', password: PASSWORD });
  assert.strictEqual(login.json.user.shuffle_salt, salt, 'login returns the same salt');
  const me = await call('GET', '/api/auth/me', undefined, login.json.token);
  assert.strictEqual(me.json.user.shuffle_salt, salt, '/me returns the same salt');

  const other = await call('POST', '/api/auth/register', { username: 'Shuffler_2', password: PASSWORD });
  assert.notStrictEqual(other.json.user.shuffle_salt, salt, 'accounts do not share a salt');

  assert.strictEqual((await call('POST', '/api/player/shuffle', {})).status, 401, 'rotating needs a session');
  const rotated = await call('POST', '/api/player/shuffle', {}, login.json.token);
  assert.strictEqual(rotated.status, 200, JSON.stringify(rotated.json));
  assert(/^[0-9a-f]{16}$/.test(rotated.json.shuffle_salt) && rotated.json.shuffle_salt !== salt, 'a new salt is issued');
  const after = await call('GET', '/api/auth/me', undefined, login.json.token);
  assert.strictEqual(after.json.user.shuffle_salt, rotated.json.shuffle_salt, 'the new salt is persisted');
  const untouched = await call('GET', '/api/auth/me', undefined, other.json.token);
  assert.strictEqual(untouched.json.user.shuffle_salt, other.json.user.shuffle_salt, "rotating one account leaves another's salt alone");
});

test('question-order salt: accounts that predate migration 007 get a salt on first use', async () => {
  resetRateLimits();
  const reg = await call('POST', '/api/auth/register', { username: 'Veteran_1', password: PASSWORD });
  await db.prepare("UPDATE users SET shuffle_salt = '' WHERE id = ?").run(reg.json.user.id);
  const me = await call('GET', '/api/auth/me', undefined, reg.json.token);
  assert(/^[0-9a-f]{16}$/.test(me.json.user.shuffle_salt), 'an empty salt is filled in');
  const again = await call('GET', '/api/auth/me', undefined, reg.json.token);
  assert.strictEqual(again.json.user.shuffle_salt, me.json.user.shuffle_salt, 'and then stays stable');
});

test('reset wipes progress (and only through its own endpoint)', async () => {
  const r = await call('POST', '/api/player/reset', {}, alice.token);
  assert.strictEqual(r.status, 200, JSON.stringify(r.json));
  const me = await call('GET', '/api/auth/me', undefined, alice.token);
  assert.strictEqual(me.json.progress.xp, 0);
  assert.deepStrictEqual(me.json.progress.completedMissions, []);
});

test('feedback: votes and reports need a session, are validated, and reach the admin inbox with full context', async () => {
  resetRateLimits();
  const ctx = { itemId: 'c-x11', module: 'bughunt', language: 'c', title: 'Factorial Times Zero' };
  assert.strictEqual((await call('POST', '/api/feedback/vote', { ...ctx, vote: 1 })).status, 401, 'anonymous vote');
  assert.strictEqual((await call('POST', '/api/feedback', { ...ctx, message: 'hint is unclear' })).status, 401, 'anonymous report');

  const student = await registerAs('Fb_Student');
  await call('PUT', '/api/player/profile', { lab: { full_name: 'Asha Rao', email: 'asha@example.test' } }, student.token);
  const bad = [{ ...ctx, itemId: '../x', vote: 1 }, { ...ctx, module: 'nope', vote: 1 }, { ...ctx, language: 'rust', vote: 1 }, { ...ctx, vote: 7 }];
  for (const b of bad) assert.strictEqual((await call('POST', '/api/feedback/vote', b, student.token)).status, 400, JSON.stringify(b));
  assert.strictEqual((await call('POST', '/api/feedback/vote', { ...ctx, vote: 1 }, student.token)).status, 200);
  assert.strictEqual((await call('POST', '/api/feedback/vote', { ...ctx, vote: -1 }, student.token)).status, 200, 'a vote can change');
  assert.strictEqual((await call('POST', '/api/feedback/vote', { ...ctx, vote: -1 }, student.token)).status, 200, 'and repeat');
  const votes = await db.prepare('SELECT vote FROM challenge_votes WHERE item_id = ?').all('c-x11');
  assert.deepStrictEqual(votes.map(v => Number(v.vote)), [-1], 'one vote per student and question');
  assert.strictEqual((await call('POST', '/api/feedback', { ...ctx, message: 'x' }, student.token)).status, 400, 'too short');
  const sent = await call('POST', '/api/feedback', { ...ctx, vote: -1, message: 'My ++i fix was rejected <script>alert(1)</script>' }, student.token);
  assert.strictEqual(sent.status, 201, JSON.stringify(sent.json));

  assert.strictEqual((await call('GET', '/api/admin/feedback', undefined, student.token)).status, 403, 'students cannot read the inbox');
  const admin = await adminSession();
  const inbox = await call('GET', '/api/admin/feedback', undefined, admin.token);
  assert.strictEqual(inbox.status, 200);
  const mine = inbox.json.items.filter(i => i.username === 'Fb_Student');
  assert.strictEqual(mine.length, 2, 'one thumbs-down entry (not two) plus one written report');
  const report = mine.find(i => i.kind === 'report');
  assert.strictEqual(report.item_id, 'c-x11');
  assert.strictEqual(report.item_title, 'Factorial Times Zero');
  assert.strictEqual(report.module, 'bughunt');
  assert.strictEqual(report.language, 'c');
  assert.strictEqual(report.vote, -1);
  assert.strictEqual(report.full_name, 'Asha Rao');
  assert.strictEqual(report.email, 'asha@example.test');
  assert.ok(report.created_at && report.message.includes('<script>'), 'message is stored as plain text (escaped when shown)');
  assert.ok(inbox.json.open_count >= 2);
  const resolved = await call('POST', '/api/admin/feedback/resolve', { id: report.id }, admin.token);
  assert.strictEqual(resolved.status, 200);
  assert.strictEqual(resolved.json.open_count, inbox.json.open_count - 1);
  const users = await call('GET', '/api/admin/users', undefined, admin.token);
  assert.strictEqual(users.json.open_feedback, resolved.json.open_count, 'the unread badge count matches');
});

test('attempts: wrong answers feed Review Mistakes and the admin analytics; the profile never leaks secrets', async () => {
  resetRateLimits();
  const s = await registerAs('Att_Student');
  const ctx = { itemId: 'java-x23', module: 'bughunt', language: 'java', title: 'Post-Increment in a return' };
  assert.strictEqual((await call('POST', '/api/player/attempt', { ...ctx, passed: 'yes' }, s.token)).status, 400);
  for (const passed of [false, false, false, true]) assert.strictEqual((await call('POST', '/api/player/attempt', { ...ctx, passed }, s.token)).status, 200);
  await call('POST', '/api/player/attempt', { itemId: 'iv-r-01', module: 'interview', language: 'c', passed: true }, s.token);
  const mistakes = await call('GET', '/api/player/mistakes', undefined, s.token);
  assert.deepStrictEqual(mistakes.json.mistakes.map(m => [m.item_id, Number(m.fails), Number(m.solves)]), [['java-x23', 3, 1]]);

  const admin = await adminSession();
  const stats = await call('GET', '/api/admin/analytics', undefined, admin.token);
  assert.strictEqual(stats.status, 200);
  const row = stats.json.struggled.find(r => r.item_id === 'java-x23');
  assert.ok(row && row.fails === 3 && row.solves === 1 && row.ratio === 3, JSON.stringify(row));
  assert.ok(Array.isArray(stats.json.votes) && Array.isArray(stats.json.modules));

  const profile = await call('GET', '/api/admin/student?id=' + s.user.id, undefined, admin.token);
  assert.strictEqual(profile.status, 200, JSON.stringify(profile.json));
  const text = JSON.stringify(profile.json);
  for (const secret of ['password_hash', '"salt"', 'token', s.token]) assert.ok(!text.includes(secret), 'profile exposes ' + secret);
  assert.strictEqual(profile.json.student.username, 'Att_Student');
  assert.ok(profile.json.student.attempts.some(a => a.item_id === 'iv-r-01'));
  assert.strictEqual((await call('GET', '/api/admin/student?id=' + s.user.id, undefined, s.token)).status, 403, 'students cannot open profiles');
  assert.strictEqual((await call('GET', '/api/admin/analytics', undefined, s.token)).status, 403);
});

test('lab details: optional name and email are validated', async () => {
  resetRateLimits();
  const s = await registerAs('Lab_Details');
  const bad = await call('PUT', '/api/player/profile', { lab: { full_name: 'X', email: 'not-an-email' } }, s.token);
  assert.strictEqual(bad.status, 400);
  const ok = await call('PUT', '/api/player/profile', { lab: { full_name: '  Ravi\u0000 Kumar ', email: 'Ravi@Example.TEST' } }, s.token);
  assert.strictEqual(ok.status, 200);
  assert.deepStrictEqual(ok.json.lab, { full_name: 'Ravi Kumar', email: 'ravi@example.test' });
});

test('devices: an Android phone in desktop-site mode is still recorded as Android', async () => {
  resetRateLimits();
  const res = await fetch(base + '/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36', 'Sec-CH-UA-Platform': '"Android"' },
    body: JSON.stringify({ username: 'Droid_User', password: PASSWORD })
  });
  assert.strictEqual(res.status, 201);
  const admin = await adminSession();
  const users = await call('GET', '/api/admin/users', undefined, admin.token);
  const droid = users.json.users.find(u => u.username === 'Droid_User');
  assert.strictEqual(droid.device, 'Chrome on Android');
});

test('XP recalculation: recomputes only xp under the v3 ladder, logs the old value, is idempotent and keeps everything else', async () => {
  resetRateLimits();
  const { recalculateAllXp, recomputeRowXp } = await import('../server/xp-recalc.js');
  const u = await registerAs('Recalc_Rita');
  const lists = {
    completed_missions: JSON.stringify(['beginner-001', 'c-x11']),
    completed_lessons: JSON.stringify(['variables']),
    completed_interviews: JSON.stringify(['iv-v-29', 'iv-r-02']),
    completed_bosses: JSON.stringify(['boss-c-inventory']),
    achievements: JSON.stringify([])
  };
  await db.prepare(`UPDATE player_progress SET xp = 5000, xp_ladder = 0, coins = 777, streak_current = 9, streak_best = 12,
    completed_missions = ?, completed_lessons = ?, completed_interviews = ?, completed_bosses = ?, achievements = ? WHERE user_id = ?`)
    .run(lists.completed_missions, lists.completed_lessons, lists.completed_interviews, lists.completed_bosses, lists.achievements, u.user.id);
  const before = await db.prepare('SELECT * FROM player_progress WHERE user_id = ?').get(u.user.id);
  const expected = recomputeRowXp(before);
  assert.ok(expected > 0 && expected < 5000, `recomputed ${expected}`);

  const first = await recalculateAllXp(db);
  assert.ok(first.updated >= 1);
  const after = await db.prepare('SELECT * FROM player_progress WHERE user_id = ?').get(u.user.id);
  assert.strictEqual(after.xp, expected);
  assert.strictEqual(after.xp_ladder, 3);
  for (const col of ['coins', 'streak_current', 'streak_best', 'completed_missions', 'completed_lessons', 'completed_interviews', 'completed_bosses', 'achievements', 'lives']) {
    assert.deepStrictEqual(after[col], before[col], `${col} must not change`);
  }
  const log = await db.prepare('SELECT * FROM xp_recalc_log WHERE user_id = ?').all(u.user.id);
  assert.strictEqual(log.length, 1);
  assert.strictEqual(log[0].old_xp, 5000);
  assert.strictEqual(log[0].new_xp, expected);

  const second = await recalculateAllXp(db);
  assert.strictEqual(second.updated, 0, 'a second run changes nothing');
  assert.strictEqual((await db.prepare('SELECT xp FROM player_progress WHERE user_id = ?').get(u.user.id)).xp, expected);
  assert.strictEqual((await db.prepare('SELECT COUNT(*) AS n FROM xp_recalc_log WHERE user_id = ?').get(u.user.id)).n, 1);
  const me = await call('GET', '/api/auth/me', undefined, u.token);
  assert.strictEqual(me.json.progress.xp, expected);
  assert.strictEqual(me.json.progress.xpLadder, 3);
});

test('XP ladder guard: a client on an older ladder cannot push a pre-recalculation total back up', async () => {
  resetRateLimits();
  const u = await registerAs('Ladder_Lee');
  await call('POST', '/api/player/progress', { xp: 100 }, u.token);
  const stale = await call('POST', '/api/player/progress', { xp: 99999, __noLadder: true }, u.token);
  assert.strictEqual(stale.json.progress.xp, 100, 'no xpLadder: the XP increase is ignored');
  const old = await call('POST', '/api/player/progress', { xp: 99999, xpLadder: 2 }, u.token);
  assert.strictEqual(old.json.progress.xp, 100, 'an older ladder is ignored');
  const ok = await call('POST', '/api/player/progress', { xp: 160, completedErrors: ['err-c-segfault-null'] }, u.token);
  assert.strictEqual(ok.json.progress.xp, 160);
  assert.deepStrictEqual(ok.json.progress.completedErrors, ['err-c-segfault-null'], 'studied cases sync like other lists');
});

test('password reset: admin-only, temporary password shown once, old password and sessions stop working', async () => {
  resetRateLimits();
  const student = await registerAs('Reset_Ravi');
  const other = await registerAs('Reset_Other');
  assert.strictEqual((await call('POST', '/api/admin/reset-password', { userId: student.user.id })).status, 401, 'anonymous');
  assert.strictEqual((await call('POST', '/api/admin/reset-password', { userId: student.user.id }, other.token)).status, 403, 'a student cannot reset another student');
  assert.strictEqual((await call('POST', '/api/admin/reset-password', { userId: student.user.id, newPassword: 'x' }, other.token)).status, 403);

  // Forgot password: no account enumeration, the note reaches the inbox
  const known = await call('POST', '/api/auth/forgot', { username: 'Reset_Ravi', note: 'Roll 21B01 - forgot it' });
  const unknown = await call('POST', '/api/auth/forgot', { username: 'Nobody_Here', note: '' });
  assert.strictEqual(known.status, 200);
  assert.strictEqual(unknown.status, 200);
  assert.strictEqual(known.json.message, unknown.json.message, 'same answer for unknown usernames');
  assert.strictEqual((await call('POST', '/api/auth/forgot', { username: '../x' })).status, 400);

  const admin = await adminSession();
  const inbox = await call('GET', '/api/admin/feedback', undefined, admin.token);
  const req = inbox.json.password_requests.find(r => r.username === 'Reset_Ravi');
  assert.ok(req && req.note.includes('21B01') && req.user_id === student.user.id);
  assert.ok(inbox.json.password_requests.some(r => r.username === 'Nobody_Here' && !r.user_id));
  const openBefore = inbox.json.open_count;

  assert.strictEqual((await call('POST', '/api/admin/reset-password', { userId: student.user.id, newPassword: 'short' }, admin.token)).status, 400, 'rules apply');
  const adminRow = await db.prepare("SELECT id FROM users WHERE username = 'Shoeb_095' COLLATE NOCASE").get();
  assert.strictEqual((await call('POST', '/api/admin/reset-password', { userId: adminRow.id }, admin.token)).status, 403, 'not the admin account');

  const reset = await call('POST', '/api/admin/reset-password', { userId: student.user.id }, admin.token);
  assert.strictEqual(reset.status, 200, JSON.stringify(reset.json));
  const temp = reset.json.temporaryPassword;
  assert.match(temp, /^Hunt@\d{4}[a-z]{3}$/);
  assert.ok(!JSON.stringify(reset.json).includes('password_hash'));
  assert.strictEqual((await call('GET', '/api/auth/me', undefined, student.token)).status, 401, 'old sessions are signed out');
  assert.strictEqual((await call('POST', '/api/auth/login', { username: 'Reset_Ravi', password: PASSWORD })).status, 401, 'old password rejected');
  const login = await call('POST', '/api/auth/login', { username: 'Reset_Ravi', password: temp });
  assert.strictEqual(login.status, 200, 'the temporary password works');
  const after = await call('GET', '/api/admin/feedback', undefined, admin.token);
  assert.ok(!after.json.password_requests.some(r => r.username === 'Reset_Ravi'), 'the request is resolved by the reset');
  assert.strictEqual(after.json.open_count, openBefore - 1);

  const custom = await call('POST', '/api/admin/reset-password', { userId: student.user.id, newPassword: 'Lab-Pass-2026' }, admin.token);
  assert.strictEqual(custom.status, 200);
  assert.strictEqual(custom.json.temporaryPassword, undefined, 'a typed password is not echoed back');
  assert.strictEqual((await call('POST', '/api/auth/login', { username: 'Reset_Ravi', password: 'Lab-Pass-2026' })).status, 200);
});

test('contests: admin-only builder, public vs link-only, PIN, tab switches, server-checked answers, deadline lock and standings', async () => {
  resetRateLimits();
  const { clearReadCache } = await import('../server/api.js');
  const { getChallengeById } = await import('../src/data/challenges.js');
  const student = await registerAs('Contest_Cara');
  const rival = await registerAs('Contest_Rex');
  const admin = await adminSession();
  const now = Date.now();
  const base = {
    title: 'SNIST Debug Sprint', slug: 'snist-2026', description: 'Lab 3 contest', join_pin: '4821', visibility: 'public',
    starts_at: new Date(now - 60000).toISOString(), ends_at: new Date(now + 3600000).toISOString(), duration_minutes: 30,
    challenge_ids: ['c-x11', 'iv-v-29', 'iv-r-02']
  };
  assert.strictEqual((await call('POST', '/api/admin/contests', base, student.token)).status, 403, 'students cannot create contests');
  for (const bad of [{ slug: 'Bad Slug!' }, { join_pin: '12a4' }, { ends_at: new Date(now - 120000).toISOString() }, { challenge_ids: ['no-such-id'] }, { challenge_ids: [] }, { visibility: 'secret' }, { duration_minutes: 1 }]) {
    assert.strictEqual((await call('POST', '/api/admin/contests', { ...base, ...bad }, admin.token)).status, 400, JSON.stringify(bad));
  }
  const created = await call('POST', '/api/admin/contests', base, admin.token);
  assert.strictEqual(created.status, 200, JSON.stringify(created.json));
  assert.strictEqual((await call('POST', '/api/admin/contests', base, admin.token)).status, 409, 'slugs are unique');
  const unlisted = await call('POST', '/api/admin/contests', { ...base, slug: 'hidden-lab', title: 'Hidden lab', visibility: 'unlisted', join_pin: '' }, admin.token);
  assert.strictEqual(unlisted.status, 200);
  const upcoming = await call('POST', '/api/admin/contests', { ...base, slug: 'next-week', title: 'Next week', starts_at: new Date(now + 86400000).toISOString(), ends_at: new Date(now + 90000000).toISOString() }, admin.token);
  assert.strictEqual(upcoming.status, 200);

  clearReadCache();
  const active = await call('GET', '/api/contests/active');
  const slugs = active.json.contests.map(c => c.slug);
  const upcomingSlugs = (active.json.upcoming || []).map(c => c.slug);
  assert.ok(slugs.includes('snist-2026'), 'a live public contest shows on dashboards');
  assert.ok(!slugs.includes('hidden-lab'), 'link-only contests never show on dashboards');
  assert.ok(!slugs.includes('next-week'), 'upcoming contests are not shown yet in live list');
  assert.ok(upcomingSlugs.includes('next-week'), 'upcoming public contests appear in upcoming reminders feed');
  assert.ok(!upcomingSlugs.includes('hidden-lab') && !upcomingSlugs.includes('snist-2026'));
  assert.ok(!JSON.stringify(active.json).includes('4821'), 'the PIN is never public');

  const meta = await call('GET', '/api/contests/snist-2026', undefined, student.token);
  assert.strictEqual(meta.status, 200);
  assert.strictEqual(meta.json.contest.has_pin, true);
  assert.deepStrictEqual(meta.json.contest.challenge_ids, [], 'questions stay hidden until the student joins');
  assert.strictEqual(meta.json.entry, null);
  assert.ok(!JSON.stringify(meta.json).includes('4821'));
  assert.strictEqual((await call('GET', '/api/contests/hidden-lab')).status, 200, 'a link-only contest opens from its link');

  assert.strictEqual((await call('POST', '/api/contests/snist-2026/submit', { challengeId: 'c-x11', answer: {} }, student.token)).status, 403, 'join first');
  assert.strictEqual((await call('POST', '/api/contests/snist-2026/join', { pin: '0000' }, student.token)).status, 403, 'wrong PIN');
  assert.strictEqual((await call('POST', '/api/contests/next-week/join', { pin: '4821' }, student.token)).status, 403, 'not started');
  const joined = await call('POST', '/api/contests/snist-2026/join', { pin: '4821' }, student.token);
  assert.strictEqual(joined.status, 200, JSON.stringify(joined.json));
  assert.deepStrictEqual(joined.json.challenge_ids, base.challenge_ids);
  assert.ok(Date.parse(joined.json.entry.deadline_at) <= Date.now() + 30 * 60000 + 1000, 'the countdown is the duration');

  await call('POST', '/api/contests/snist-2026/tab-switch', {}, student.token);
  const tabs = await call('POST', '/api/contests/snist-2026/tab-switch', {}, student.token);
  assert.strictEqual(tabs.json.tab_switches, 2);

  const wrong = await call('POST', '/api/contests/snist-2026/submit', { challengeId: 'c-x11', answer: { code: getChallengeById('c-x11').buggyCode } }, student.token);
  assert.strictEqual(wrong.json.passed, false, 'the server checks the answer');
  const right = await call('POST', '/api/contests/snist-2026/submit', { challengeId: 'c-x11', answer: { code: getChallengeById('c-x11').correctCode } }, student.token);
  assert.strictEqual(right.json.passed, true);
  assert.strictEqual(right.json.points, 30);
  const again = await call('POST', '/api/contests/snist-2026/submit', { challengeId: 'c-x11', answer: { code: getChallengeById('c-x11').correctCode } }, student.token);
  assert.strictEqual(again.json.points, 0, 'a question scores once');
  assert.strictEqual((await call('POST', '/api/contests/snist-2026/submit', { challengeId: 'iv-v-29', answer: { choice: 2 } }, student.token)).json.points, 60);
  assert.strictEqual((await call('POST', '/api/contests/snist-2026/submit', { challengeId: 'iv-r-02', answer: { text: '3.00   3.50' } }, student.token)).json.score, 180);
  assert.strictEqual((await call('POST', '/api/contests/snist-2026/submit', { challengeId: 'java-x01', answer: { code: 'x' } }, student.token)).status, 400, 'only the contest questions');

  await call('POST', '/api/contests/snist-2026/join', { pin: '4821' }, rival.token);
  await call('POST', '/api/contests/snist-2026/submit', { challengeId: 'iv-v-29', answer: { choice: 2 } }, rival.token);

  const board = await call('GET', '/api/contests/snist-2026/leaderboard', undefined, student.token);
  assert.deepStrictEqual(board.json.standings.slice(0, 2).map(r => [r.username, r.score, r.solved]), [['Contest_Cara', 180, 3], ['Contest_Rex', 60, 1]]);
  const standings = await call('GET', `/api/admin/contests/standings?id=${created.json.contest.id}`, undefined, admin.token);
  assert.strictEqual(standings.status, 200);
  const cara = standings.json.standings.find(r => r.username === 'Contest_Cara');
  assert.strictEqual(cara.tab_switches, 2, 'tab switches reach the admin standings');
  assert.strictEqual((await call('GET', `/api/admin/contests/standings?id=${created.json.contest.id}`, undefined, student.token)).status, 403);

  // the personal countdown locks submissions
  await db.prepare('UPDATE contest_entries SET deadline_at = ? WHERE user_id = ?').run(new Date(Date.now() - 1000).toISOString(), rival.user.id);
  const locked = await call('POST', '/api/contests/snist-2026/submit', { challengeId: 'c-x11', answer: { code: getChallengeById('c-x11').correctCode } }, rival.token);
  assert.strictEqual(locked.status, 403);
  assert.strictEqual(locked.json.locked, true);
  const tabsAfter = await call('POST', '/api/contests/snist-2026/tab-switch', {}, rival.token);
  assert.strictEqual(tabsAfter.json.tab_switches, 0, 'switches after the end are not counted');

  // admin list and delete
  const list = await call('GET', '/api/admin/contests', undefined, admin.token);
  assert.ok(list.json.contests.some(c => c.slug === 'snist-2026' && c.participants === 2 && c.status === 'live'));
  assert.strictEqual((await call('DELETE', `/api/admin/contests?id=${upcoming.json.contest.id}`, undefined, admin.token)).status, 200);
  assert.strictEqual((await call('GET', '/api/contests/next-week')).status, 404);
});

test('adaptive progress: persists skillRating & weakTags cleanly and resets to 1000 / {}', async () => {
  resetRateLimits();
  const u = await registerAs('Adapt_Ada');
  assert.strictEqual(u.progress.skillRating, 1000);
  assert.deepStrictEqual(u.progress.weakTags, {});

  const saved = await call('POST', '/api/player/progress', {
    xp: 60,
    xpLadder: 3,
    skillRating: 1140,
    weakTags: { pointers: 2, overflow: 1, __bad_long_tag_that_still_matches: 9, 'bad$chars!': 3 }
  }, u.token);
  assert.strictEqual(saved.status, 200);
  assert.strictEqual(saved.json.progress.skillRating, 1140);
  assert.strictEqual(saved.json.progress.weakTags.pointers, 2);
  assert.strictEqual(saved.json.progress.weakTags.overflow, 1);
  assert.strictEqual(saved.json.progress.weakTags.__bad_long_tag_that_still_matches, 5, 'capped at 5');
  assert.ok(!('bad$chars!' in saved.json.progress.weakTags), 'rejects malformed tag keys');

  const clamped = await call('POST', '/api/player/progress', { skillRating: 99999, xpLadder: 3 }, u.token);
  assert.strictEqual(clamped.json.progress.skillRating, 2000, 'upper bound clamped at 2000');

  const reset = await call('POST', '/api/player/reset', {}, u.token);
  assert.strictEqual(reset.status, 200);
  assert.strictEqual(reset.json.progress.skillRating, 1000);
  assert.deepStrictEqual(reset.json.progress.weakTags, {});
});

test('backup: admin-only JSON snapshot of the core tables, without password hashes, salts or sessions', async () => {
  resetRateLimits();
  const student = await registerAs('Backup_Bea');
  assert.strictEqual((await call('GET', '/api/admin/backup')).status, 401);
  assert.strictEqual((await call('GET', '/api/admin/backup', undefined, student.token)).status, 403);
  const admin = await adminSession();
  const r = await call('GET', '/api/admin/backup', undefined, admin.token);
  assert.strictEqual(r.status, 200);
  for (const t of ['users', 'player_progress', 'feedback', 'contests', 'contest_submissions', 'contest_entries', 'password_requests']) assert.ok(Array.isArray(r.json.tables[t]), `missing table ${t}`);
  assert.ok(r.json.tables.users.some(u => u.username === 'Backup_Bea'));
  const text = JSON.stringify(r.json);
  const hash = (await db.prepare('SELECT password_hash FROM users WHERE username = ?').get('Backup_Bea')).password_hash;
  assert.ok(!text.includes(hash), 'no password hash');
  assert.ok(!text.includes('"password_hash"') && !text.includes('"salt"'), 'no hash or salt columns: ' + (text.match(/.{60}"salt".{40}/) || [''])[0]);
  assert.ok(!text.includes(student.token), 'no session tokens');
  assert.match(r.headers.get('content-disposition') || '', /bughunt-backup-\d{4}-\d{2}-\d{2}\.json/);
});

for (const { name, fn } of queue) {
  total++;
  try {
    await fn();
    console.log(`✓ PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`✗ FAIL: ${name}\n  ${err.message}`);
  }
}

server.close();
try { db.close(); fs.rmSync(tmpDir, { recursive: true, force: true }); } catch { /* disposable */ }

console.log(`\nResults: ${passed}/${total} auth/API tests passed.`);
process.exit(passed === total ? 0 : 1);
