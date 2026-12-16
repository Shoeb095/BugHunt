// scripts/boss-content-tests.js — structure and verifier checks for the 20 boss battles (5 each: C, C++, Java, Python).
//
// What is verified here, for every boss:
//   * shape: 8-9 bugs, one patch per bug, unique ids, 5 bosses per language, no line numbers or "// Bug N" hints
//   * the reference solution passes the verifier, the starter code fails it, and leaving ANY single bug unfixed fails it
//   * the per-bug progress used by the failing-tests panel (bugFixStates) is exact for "all fixed", "none fixed",
//     "only bug i left" and "only bug i fixed"
//   * harmless formatting changes to the reference still pass
// Python bosses are additionally EXECUTED (scripts/verify-python-bosses.mjs). No C, C++ or Java toolchain is
// available to the project, so those three languages are verified structurally, not by running them.
import assert from 'node:assert';
import { execFileSync } from 'node:child_process';
import { bossBattles, BOSS_IDS } from '../src/data/boss-data.js';
import { bugVariants, applyPatches } from '../src/data/boss-builder.js';
import { bugFixStates, verifySubmission } from '../src/game/verifier.js';

console.log('--- RUNNING HUNT BOSS CONTENT SUITE ---\n');

let passed = 0;
let total = 0;
const test = (name, fn) => {
  total++;
  try { fn(); console.log(`✓ PASS: ${name}`); passed++; } catch (err) { console.error(`✗ FAIL: ${name}\n  ${err.message}`); }
};

test('20 bosses: five each for C, C++, Java and Python, with unique ids', () => {
  assert.strictEqual(bossBattles.length, 20);
  for (const lang of ['c', 'cpp', 'java', 'python']) {
    assert.strictEqual(bossBattles.filter(b => b.language === lang).length, 5, `${lang} should have 5 bosses`);
  }
  assert.strictEqual(new Set(bossBattles.map(b => b.id)).size, 20);
  assert.deepStrictEqual(BOSS_IDS, bossBattles.map(b => b.id));
  for (const b of bossBattles) assert.ok(/^[a-zA-Z0-9_\-]{1,64}$/.test(b.id), `${b.id} must be a valid server id`);
});

test('every boss hides 8-9 bugs, one patch each, and the starter code differs from the reference', () => {
  for (const b of bossBattles) {
    assert.ok(b.bugs.length >= 8 && b.bugs.length <= 9, `${b.id} has ${b.bugs.length} bugs`);
    assert.strictEqual(b.patches.length, b.bugs.length);
    assert.strictEqual(b.maxHp, b.bugs.length);
    assert.strictEqual(b.stageCount, b.bugs.length);
    assert.notStrictEqual(b.buggyCode, b.correctCode);
    for (const p of b.patches) assert.notStrictEqual(p.find, p.replace, `${b.id}: ${p.name} changes nothing`);
    assert.ok(b.xpReward >= 150 && b.xpReward <= 250 && b.coinReward > 0, `${b.id} pays a boss bounty inside the v3 ladder (150-250 XP)`);
  }
});

test('no hints in the starter code or the symptoms: no "// Bug N" comments, no line numbers', () => {
  for (const b of bossBattles) {
    for (const code of [b.buggyCode, b.correctCode]) {
      assert.ok(!/\b[Bb]ug\s*#?\d/.test(code), `${b.id}: a "Bug N" marker is in the code`);
      assert.ok(!/(\/\/|#)\s*(bug|fix|error|wrong|here|todo|fixme)\b/i.test(code), `${b.id}: a hint comment is in the code`);
    }
    for (const bug of b.bugs) {
      assert.ok(!/\bline\s*\d+/i.test(bug.symptom), `${b.id}: symptom mentions a line number: ${bug.symptom}`);
      assert.ok(bug.line === undefined, `${b.id}: bug has a line field`);
      assert.ok(bug.symptom.length > 20 && bug.explanation.length > 20);
    }
    assert.ok(!/\bline\s*\d+/i.test(b.briefing), `${b.id}: briefing mentions a line number`);
  }
});

test('the reference solution passes and the starter code fails the verifier', () => {
  for (const b of bossBattles) {
    assert.strictEqual(verifySubmission(b, b.correctCode).passed, true, `${b.id}: reference rejected`);
    assert.strictEqual(verifySubmission(b, b.buggyCode).passed, false, `${b.id}: starter code accepted`);
  }
});

test('leaving ANY single bug unfixed is rejected (no boss can be cleared with a bug left)', () => {
  for (const b of bossBattles) {
    for (let i = 0; i < b.patches.length; i++) {
      const code = applyPatches(b.correctCode, b.patches, [i]);
      assert.strictEqual(verifySubmission(b, code).passed, false, `${b.id}: accepted with bug ${i + 1} (${b.patches[i].name}) still in`);
    }
  }
});

test('fixing only some bugs is rejected, and the failing-test panel reports exactly the open ones', () => {
  for (const b of bossBattles) {
    const variants = bugVariants(b);
    const none = bugFixStates(variants, b.buggyCode);
    const all = bugFixStates(variants, b.correctCode);
    assert.ok(none.every(ok => !ok), `${b.id}: starter code shows a passing test`);
    assert.ok(all.every(ok => ok), `${b.id}: reference shows a failing test`);
    for (let i = 0; i < b.patches.length; i++) {
      const left = bugFixStates(variants, applyPatches(b.correctCode, b.patches, [i]));
      assert.deepStrictEqual(left.map((ok, k) => (ok ? null : k)).filter(k => k !== null), [i], `${b.id}: only bug ${i + 1} should be open`);
      const others = b.patches.map((_, k) => k).filter(k => k !== i);
      const only = bugFixStates(variants, applyPatches(b.correctCode, b.patches, others));
      assert.deepStrictEqual(only.map((ok, k) => (ok ? k : null)).filter(k => k !== null), [i], `${b.id}: only bug ${i + 1} should be fixed`);
      assert.strictEqual(verifySubmission(b, applyPatches(b.correctCode, b.patches, others)).passed, false);
    }
  }
});

test('harmless formatting differences to the reference still win the boss', () => {
  for (const b of bossBattles) {
    const comment = b.language === 'python' ? '# reviewed\n' : '// reviewed\n';
    assert.strictEqual(verifySubmission(b, comment + b.correctCode + '\n\n').passed, true, `${b.id}: extra comment/blank lines rejected`);
    if (b.language !== 'python') {
      const squashed = b.correctCode.split('\n').map(l => l.trim()).filter(Boolean).join('\n');
      assert.strictEqual(verifySubmission(b, squashed).passed, true, `${b.id}: re-indented code rejected`);
    }
  }
});

test('the Python bosses are executed: reference passes every test, each bug trips its own test', () => {
  try {
    execFileSync('python', ['--version'], { stdio: 'ignore' });
  } catch {
    console.log('  (python not found: execution check skipped)');
    return;
  }
  const out = execFileSync(process.execPath, ['scripts/verify-python-bosses.mjs'], { encoding: 'utf8', timeout: 240000 });
  assert.ok(out.includes('ALL PYTHON BOSSES VERIFIED'), out.split('\n').slice(-6).join('\n'));
});

console.log(`\nResults: ${passed}/${total} boss content tests passed.`);
process.exit(passed === total ? 0 : 1);
