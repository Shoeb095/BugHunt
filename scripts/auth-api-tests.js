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

async function call(method, route, body, token) {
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

test('leaderboard: top 3 and your own row are unmasked, everyone else is star-masked', async () => {
  const { maskUsername } = await import('../server/api.js');
  assert.strictEqual(maskUsername('Shoeb_091'), 'S******91');
  assert.strictEqual(maskUsername('Bug_Hunter'), 'B*******er');
  assert.strictEqual(maskUsername('Atif_07'), 'A****07');
  assert.strictEqual(maskUsername('abc'), 'a**');
  assert.strictEqual(maskUsername('ab'), 'a**');

  // Five hunters well above Alice, so the board is: #1-#3 podium, #4-#5 masked, Alice further down
  const now = new Date().toISOString();
  const field = [['Zeta_Prime_One', 90000], ['Yankee_Two', 80000], ['varshinidonthula', 70000], ['Atif_07', 60000], ['Bug_Hunter', 50000]];
  const ids = [];
  for (const [name, xp] of field) {
    const id = crypto.randomUUID(); ids.push(id);
    await db.prepare("INSERT INTO users (id, username, salt, password_hash, created_at, role) VALUES (?, ?, 'salt', 'hash', ?, 'user')").run(id, name, now);
    await db.prepare('INSERT INTO player_progress (user_id, xp, coins, updated_at) VALUES (?, ?, 5, ?)').run(id, xp, now);
  }

  try {
    // Logged in as Alice (rank > 3): podium names in full, #4+ masked, her own row in full
    const r = await call('GET', '/api/leaderboard', undefined, alice.token);
    assert.strictEqual(r.status, 200);
    const lb = r.json.leaderboard;
    assert(Array.isArray(lb) && lb.length >= 6);
    assert(!/password|salt|token|hash/i.test(JSON.stringify(r.json)), 'leaderboard must not leak credentials');
    assert.deepStrictEqual(lb.slice(0, 3).map(u => u.username), ['Zeta_Prime_One', 'Yankee_Two', 'varshinidonthula'], 'podium shows full names');
    assert(lb.slice(0, 3).every(u => u.masked === false), 'podium entries are flagged unmasked');
    assert.strictEqual(lb[3].username, 'A****07');
    assert.strictEqual(lb[4].username, 'B*******er');
    assert(lb.slice(3).every(u => u.isCurrentUser || u.masked === true), 'rank 4+ are flagged masked unless it is the caller');
    const text = JSON.stringify(lb);
    assert(!text.includes('Atif_07') && !text.includes('Bug_Hunter'), 'ranks 4+ must never expose the full username');
    assert(!text.includes('lock_target') && !text.includes('legacy_user'), 'other ranked-4+ usernames stay masked');
    const me = lb.find(u => u.isCurrentUser);
    assert(me && me.username === 'Alice_99' && me.masked === false && me.rank >= 6, 'own row is unmasked at any rank');
    for (let i = 1; i < lb.length; i++) assert(lb[i - 1].xp >= lb[i].xp, 'sorted by XP descending');

    // Logged out: same podium, everything else masked, including Alice
    const anon = await call('GET', '/api/leaderboard');
    assert.strictEqual(anon.status, 200);
    assert.deepStrictEqual(anon.json.leaderboard.slice(0, 3).map(u => u.username), ['Zeta_Prime_One', 'Yankee_Two', 'varshinidonthula']);
    assert(!JSON.stringify(anon.json).includes('Alice_99'), 'a logged-out viewer never sees ranks 4+ in full');
    assert(anon.json.leaderboard.some(u => u.username === 'A*****99' && u.isCurrentUser === false));
  } finally {
    for (const id of ids) {
      await db.prepare('DELETE FROM player_progress WHERE user_id = ?').run(id);
      await db.prepare('DELETE FROM users WHERE id = ?').run(id);
    }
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
  assert.strictEqual(mixed.xp, 100 + 100 + 30, 'reported XP is capped at the mission value');
  assert.strictEqual(sanitizePreviewSolves(Array.from({ length: 500 }, () => 'beginner-011')).ids.length, 1);

  // end to end: register with a payload, check the Turso/SQLite record and what the API returns
  const reg = await call('POST', '/api/auth/register', {
    username: 'Preview_Fan', password: PASSWORD,
    previewSolves: [{ id: 'beginner-001', xp: 100 }, { id: 'java-001', xp: 30 }, 'kernel-007', 'beginner-001', { id: 'beginner-011', xp: 5000 }]
  });
  assert.strictEqual(reg.status, 201, JSON.stringify(reg.json));
  assert.deepStrictEqual(reg.json.progress.completedMissions.sort(), ['beginner-001', 'beginner-011', 'java-001']);
  assert.strictEqual(reg.json.progress.xp, 230);
  assert.strictEqual(reg.json.progress.totalBugsFixed, 3);
  assert.strictEqual(reg.json.progress.coins, 50 + 20 + 6 + 20, 'starter coins + preview coins');
  assert.deepStrictEqual(reg.json.previewCredited, { count: 3, xp: 230, coins: 46 });
  const row = await db.prepare('SELECT xp, total_bugs_fixed FROM player_progress WHERE user_id = ?').get(reg.json.user.id);
  assert.strictEqual(row.xp, 230);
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
