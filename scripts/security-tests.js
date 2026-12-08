// scripts/security-tests.js — Automated Security Test Suite for HUNT
import assert from 'node:assert';
import { escapeHtml, generateId } from '../src/utils/helpers.js';
import { normalizeCode, simulateExecution } from '../src/game/compiler-simulator.js';

console.log('--- RUNNING HUNT SECURITY VERIFICATION SUITE ---\n');

let totalTests = 0;
let passedTests = 0;

function test(name, fn) {
  totalTests++;
  try {
    fn();
    console.log(`✓ PASS: ${name}`);
    passedTests++;
  } catch (err) {
    console.error(`✗ FAIL: ${name}`);
    console.error(`  ${err.message}`);
  }
}

// 1. XSS & HTML INJECTION MITIGATION
test('escapeHtml neutralizes script tags and attributes', () => {
  const payload = '<script>alert("xss")</script><img src="x" onerror="steal()"/>';
  const escaped = escapeHtml(payload);
  assert(!escaped.includes('<script>'), 'Must not contain raw script tags');
  assert(!escaped.includes('"'), 'Quotes must be escaped');
  assert(escaped.includes('&lt;script&gt;'), 'Tags must be converted to HTML entities');
});

test('escapeHtml handles null, undefined, and non-string types safely', () => {
  assert.strictEqual(escapeHtml(null), '');
  assert.strictEqual(escapeHtml(undefined), '');
  assert.strictEqual(escapeHtml(123), '123');
  assert.strictEqual(escapeHtml(0), '0');
});

// 2. CRYPTOGRAPHIC IDENTIFIER GENERATION
test('generateId produces valid random strings or UUIDs', () => {
  const id1 = generateId();
  const id2 = generateId();
  assert(id1 && id1.length >= 8, 'Generated ID must be non-empty and robust');
  assert.notStrictEqual(id1, id2, 'Successive IDs must be unique');
});

// 3. CODE EXECUTION BUFFER LIMITS & DoS RESISTANCE
test('simulateExecution rejects payload exceeding 64KB buffer limit', () => {
  const oversizedCode = 'int main() { return 0; }\n'.repeat(3000); // ~75KB
  assert(oversizedCode.length > 64 * 1024, 'Payload should exceed 64KB');
  
  const result = simulateExecution(oversizedCode, { language: 'c', correctCode: '' });
  assert.strictEqual(result.success, false, 'Execution should be rejected');
  assert(result.stderr.includes('exceeds maximum allowable limit'), 'Security sandbox rejection banner required');
});

test('simulateExecution safely handles non-string and malformed inputs', () => {
  const result1 = simulateExecution(null, { language: 'c' });
  assert.strictEqual(result1.success, false);
  const result2 = simulateExecution(undefined, { language: 'python' });
  assert.strictEqual(result2.success, false);
});

// 4. CODE NORMALIZATION SAFETY & SANITIZATION
test('normalizeCode removes comments and safely trims without ReDoS', () => {
  const sampleCode = `
    // Single line comment
    # Python comment
    /* Multi line
       comment */
    int main() {
      return 0;
    }
  `;
  const normalized = normalizeCode(sampleCode);
  assert(!normalized.includes('Single line comment'));
  assert(!normalized.includes('Multi line'));
  // The normalizer emits space-separated tokens, so compare without whitespace.
  assert(normalized.replace(/\s+/g, '').includes('intmain(){return0;}'));
});

// 5. USERNAME FORMAT VALIDATION REGEX
test('Username validation regex rejects dangerous characters and control codes', () => {
  const USERNAME_REGEX = /^[a-zA-Z0-9_\-\.]{3,20}$/;
  
  // Valid usernames
  assert(USERNAME_REGEX.test('Alice_99'));
  assert(USERNAME_REGEX.test('hunter-01'));
  assert(USERNAME_REGEX.test('dev.cyber'));
  
  // Dangerous / Invalid usernames
  assert(!USERNAME_REGEX.test('<script>'));
  assert(!USERNAME_REGEX.test('user name with spaces'));
  assert(!USERNAME_REGEX.test('a')); // Too short
  assert(!USERNAME_REGEX.test('a'.repeat(25))); // Too long
  assert(!USERNAME_REGEX.test('user;DROP TABLE accounts;--'));
  assert(!USERNAME_REGEX.test('attacker" onload="'));
});

// 7. ADMIN UI GATING (convenience only: server/api.js enforces the real rule, see scripts/auth-api-tests.js)
const memory = new Map();
globalThis.localStorage = {
  getItem: k => (memory.has(k) ? memory.get(k) : null),
  setItem: (k, v) => { memory.set(k, String(v)); },
  removeItem: k => { memory.delete(k); },
  key: i => [...memory.keys()][i] ?? null,
  get length() { return memory.size; }
};
const { isAdminUser } = await import('../src/game/auth.js');
const signInAs = username => {
  memory.clear();
  memory.set('hunt_session_token', 'token');
  memory.set('hunt_auth', JSON.stringify({ username, expiresAt: Date.now() + 3600e3 }));
};

test('admin controls are shown for Shoeb_095 only, never for look-alike accounts or guests', () => {
  memory.clear();
  assert.strictEqual(isAdminUser(), false, 'logged-out visitor');
  for (const name of ['Shoeb_091', 'Shoaib_091', 'Shoeb_095x', 'xShoeb_095', 'Shoeb095', 'admin', 'Bug_Hunter']) {
    signInAs(name);
    assert.strictEqual(isAdminUser(), false, `${name} must not see admin controls`);
  }
  signInAs('Shoeb_095');
  assert.strictEqual(isAdminUser(), true);
  signInAs('SHOEB_095');
  assert.strictEqual(isAdminUser(), true, 'case-insensitive, like usernames themselves');
  memory.set('hunt_auth', JSON.stringify({ username: 'Shoeb_095', expiresAt: Date.now() - 1000 }));
  assert.strictEqual(isAdminUser(), false, 'an expired session is not an admin');
});

// 7b. BOSS SOLUTION PENALTY (client side: the server enforces the -100 XP, see scripts/auth-api-tests.js)
const playerModule = await import('../src/game/player.js');
test('a boss whose solution was viewed is cleared for 0 XP / 0 coins; an untouched boss pays its bounty', () => {
  memory.clear();
  const player = playerModule.getPlayer();
  player.xp = 500;
  player.coins = 80;
  player.bossSolutionsViewed = ['boss-c-ring'];
  playerModule.savePlayer(player, { fromServer: true });

  const forfeited = playerModule.completeBoss('boss-c-ring', 1300, 310, 9);
  assert.strictEqual(forfeited.firstTime, true);
  assert.strictEqual(forfeited.forfeited, true);
  assert.strictEqual(forfeited.xpReward, 0);
  assert.strictEqual(forfeited.coinReward, 0);
  let after = playerModule.getPlayer();
  assert.strictEqual(after.xp, 500, 'no XP for a bought solution');
  assert.strictEqual(after.coins, 80, 'no coins for a bought solution');
  assert.ok(after.completedBosses.includes('boss-c-ring'), 'the boss still counts as cleared');

  const paid = playerModule.completeBoss('boss-c-text', 1100, 270, 9);
  assert.strictEqual(paid.xpReward, 1100);
  after = playerModule.getPlayer();
  assert.strictEqual(after.xp, 1600);
  assert.strictEqual(after.coins, 350);

  const repeat = playerModule.completeBoss('boss-c-text', 1100, 270, 9);
  assert.strictEqual(repeat.firstTime, false, 'a boss pays once');
  assert.strictEqual(playerModule.getPlayer().xp, 1600);
});

test('a penalty applied on another device lowers local XP; without one, local progress is never lowered', () => {
  memory.clear();
  const player = playerModule.getPlayer();
  player.xp = 900;
  playerModule.savePlayer(player); // unsynced local change (dirty)
  const merged = playerModule.mergeServerProgress({ xp: 800, coins: 50, bossSolutionsViewed: ['boss-java-graph'], completedBosses: [] }, null);
  assert.strictEqual(merged.xp, 800, 'the server XP is authoritative once it carries a penalty this device has not seen');
  assert.deepStrictEqual(merged.bossSolutionsViewed, ['boss-java-graph']);

  const player2 = playerModule.getPlayer();
  player2.xp = 950;
  playerModule.savePlayer(player2);
  const merged2 = playerModule.mergeServerProgress({ xp: 800, coins: 50, bossSolutionsViewed: ['boss-java-graph'], completedBosses: [] }, null);
  assert.strictEqual(merged2.xp, 950, 'a known penalty does not wipe XP earned afterwards');
});

// 6. CHECKSUM INTEGRITY FORMULA
test('State checksum reacts sensitively to stat changes', () => {
  function computeChecksum(p) {
    const fields = [
      p.name || '',
      p.joinDate || '',
      (p.completedMissions || []).length,
      (p.completedLessons || []).length,
      (p.completedBosses || []).length,
      p.xp || 0,
      p.coins || 0
    ].join(':');

    let hash = 0x811c9dc5;
    for (let i = 0; i < fields.length; i++) {
      hash ^= fields.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193);
    }
    return (hash >>> 0).toString(16);
  }

  const base = { name: 'Hunter', joinDate: '2026-11-03', completedMissions: [1], completedLessons: [], completedBosses: [], xp: 100, coins: 50 };
  const baseHash = computeChecksum(base);

  const tamperedXP = { ...base, xp: 999999 };
  const tamperedHash = computeChecksum(tamperedXP);
  assert.notStrictEqual(baseHash, tamperedHash, 'Checksum must detect modified XP');

  const tamperedCoins = { ...base, coins: 50000 };
  assert.notStrictEqual(baseHash, computeChecksum(tamperedCoins), 'Checksum must detect modified coins');
});

console.log(`\nResults: ${passedTests}/${totalTests} tests passed.`);
if (passedTests !== totalTests) {
  process.exit(1);
}
