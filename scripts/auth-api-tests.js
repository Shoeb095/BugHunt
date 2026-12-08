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

test('reset wipes progress (and only through its own endpoint)', async () => {
  const r = await call('POST', '/api/player/reset', {}, alice.token);
  assert.strictEqual(r.status, 200, JSON.stringify(r.json));
  const me = await call('GET', '/api/auth/me', undefined, alice.token);
  assert.strictEqual(me.json.progress.xp, 0);
  assert.deepStrictEqual(me.json.progress.completedMissions, []);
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
