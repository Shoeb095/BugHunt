// scripts/challenge-tests.js — content and verifier checks for every Bug Hunt mission.
//
// For each challenge: the reference fix must pass, the buggy starter must fail, harmless
// formatting changes must still pass, alternate fixes must pass, and the authored diagnostic
// must point at a real line. Python references are also executed when Python is installed.
import assert from 'node:assert';
import { spawnSync } from 'node:child_process';
import { challenges } from '../src/data/challenges.js';
import { zones } from '../src/data/zones.js';
import { DIAGNOSTIC_SPECS, buildDiagnostic } from '../src/data/challenge-diagnostics.js';
import { ALT_FIXES } from '../src/data/challenge-alternatives.js';
import { verifySubmission } from '../src/game/verifier.js';
import { PREVIEW_CHALLENGES, PREVIEW_CHALLENGE_IDS, isPreviewChallengeId } from '../src/data/preview-challenges.js';
import { getRootCause, languageLabel } from '../src/game/explain.js';
import { getFullSolution, getTotalHints, solutionXP, SOLUTION_XP_PERCENT } from '../src/game/hints.js';

console.log('--- RUNNING HUNT CHALLENGE CONTENT SUITE ---\n');

let total = 0;
let passed = 0;
const failures = [];

function test(name, fn) {
  total++;
  try {
    fn();
    passed++;
  } catch (err) {
    failures.push(`${name}: ${err.message}`);
    console.error(`✗ FAIL: ${name}\n  ${err.message}`);
  }
}

const LANGS = new Set(['c', 'cpp', 'java', 'python']);
const bugHunts = challenges.filter(c => c.mode === 'bug-hunt');
const predicts = challenges.filter(c => c.mode === 'predict-output');

// ---------- structure ----------
test('challenge ids are unique', () => {
  const seen = new Set();
  for (const c of challenges) {
    assert(!seen.has(c.id), `duplicate id ${c.id}`);
    seen.add(c.id);
  }
});

test('every challenge has the fields the game needs', () => {
  const validDiffs = new Set(['Easy', 'Medium', 'Hard']);
  const expectedXp = { Easy: 100, Medium: 150, Hard: 250 };
  for (const c of challenges) {
    assert(c.id && c.title && c.description, `${c.id}: missing id/title/description`);
    assert(LANGS.has(c.language), `${c.id}: unknown language ${c.language}`);
    assert(validDiffs.has(c.difficulty), `${c.id}: invalid difficulty ${c.difficulty}`);
    assert.strictEqual(c.xpReward, expectedXp[c.difficulty], `${c.id}: XP ${c.xpReward} does not match ${c.difficulty}`);
    assert(c.zone, `${c.id}: no zone`);
    assert(Array.isArray(c.hints) && c.hints.length >= 1, `${c.id}: needs at least one hint`);
    assert(c.explanation && c.explanation.length > 20, `${c.id}: needs an explanation`);
    assert(c.xpReward > 0 && c.coinReward > 0 && c.timeLimit > 0, `${c.id}: bad rewards/time`);
    assert(c.buggyCode && c.correctCode, `${c.id}: missing code`);
  }
});

test('every zone lists real challenges that belong to it', () => {
  const byId = new Map(challenges.map(c => [c.id, c]));
  for (const zone of zones) {
    const seen = new Set();
    for (const id of zone.challenges) {
      assert(byId.has(id), `${zone.id} references unknown challenge ${id}`);
      assert(!seen.has(id), `${zone.id} lists ${id} twice`);
      seen.add(id);
      assert.strictEqual(byId.get(id).zone, zone.id, `${id} is listed in ${zone.id} but declares zone ${byId.get(id).zone}`);
    }
    assert(zone.challenges.includes(zone.bossChallenge), `${zone.id} boss ${zone.bossChallenge} is not in its list`);
  }
});

test('every challenge is reachable from some zone', () => {
  const listed = new Set(zones.flatMap(z => z.challenges));
  for (const c of challenges) assert(listed.has(c.id), `${c.id} is not in any zone`);
});

test('every zone has bug-hunt coverage in each language it advertises', () => {
  const need = ['c', 'cpp', 'java', 'python'];
  for (const zone of zones) {
    const langs = new Set(zone.challenges
      .map(id => challenges.find(c => c.id === id))
      .filter(c => c && c.mode === 'bug-hunt')
      .map(c => c.language));
    for (const l of need) assert(langs.has(l), `${zone.id} has no ${l} bug-hunt`);
  }
});

// ---------- verifier behaviour ----------
function variants(c) {
  const out = [];
  out.push(['CRLF line endings', c.correctCode.replace(/\n/g, '\r\n')]);
  out.push(['trailing blank lines', c.correctCode + '\n\n\n']);
  out.push(['trailing line comment', c.correctCode + (c.language === 'python' ? '\n# done' : '\n// done')]);
  if (c.language !== 'python') out.push(['tab indentation', c.correctCode.replace(/^ {4}/gm, '\t')]);
  return out;
}

for (const c of bugHunts) {
  test(`${c.id}: reference fix passes`, () => {
    const res = verifySubmission(c, c.correctCode);
    assert(res.passed, `reference rejected: ${res.summary}`);
  });

  test(`${c.id}: buggy starter fails`, () => {
    assert(c.buggyCode !== c.correctCode, 'buggy and correct code are identical');
    assert(!verifySubmission(c, c.buggyCode).passed, 'buggy starter was accepted');
  });

  test(`${c.id}: unrelated code fails`, () => {
    assert(!verifySubmission(c, '').passed, 'empty submission accepted');
    assert(!verifySubmission(c, 'int main() { return 0; }').passed, 'unrelated code accepted');
  });

  test(`${c.id}: formatting variants pass`, () => {
    for (const [label, code] of variants(c)) {
      const res = verifySubmission(c, code);
      assert(res.passed, `${label} rejected: ${res.summary}`);
    }
  });

  test(`${c.id}: alternate solutions pass`, () => {
    for (const alt of c.altSolutions || []) {
      assert(alt !== c.correctCode, 'alt solution equals the reference');
      const res = verifySubmission(c, alt);
      assert(res.passed, `alternate rejected: ${res.summary}\n${alt}`);
    }
  });

  test(`${c.id}: diagnostic is present and points at a real line`, () => {
    assert(typeof c.diagnostic === 'string' && c.diagnostic.length > 15, 'no diagnostic');
    // Only check references to the player's own file (stack frames inside the JDK cite JDK lines).
    const cls = /public\s+(?:final\s+)?class\s+(\w+)/.exec(c.buggyCode);
    const own = c.language === 'java' ? `${cls ? cls[1] : 'Solution'}.java` : (c.language === 'python' ? 'main.py' : `main.${c.language === 'cpp' ? 'cpp' : 'c'}`);
    const lines = c.buggyCode.split(/\r?\n/).length;
    const refs = [...c.diagnostic.matchAll(new RegExp(`${own.replace('.', '\\.')}:(\\d+)`, 'g'))].map(m => Number(m[1]));
    const pyLine = /File "main\.py", line (\d+)/.exec(c.diagnostic);
    if (pyLine) refs.push(Number(pyLine[1]));
    for (const line of refs) assert(line >= 1 && line <= lines, `diagnostic cites ${own} line ${line} but the code has ${lines} lines`);
  });

  test(`${c.id}: full solution is available to the hint panel`, () => {
    const sol = getFullSolution(c);
    assert(sol && sol.code && sol.code.trim().length > 0, 'getFullSolution returned no code');
    assert(sol.copyText && sol.copyText.length > 0, 'nothing to copy');
    assert(getTotalHints(c) >= 1, 'no hints');
  });
}

for (const c of predicts) {
  test(`${c.id}: predict-output accepts the correct answer and rejects a wrong one`, () => {
    assert(verifySubmission(c, c.expectedOutput).passed, 'expected output rejected');
    assert(verifySubmission(c, ` ${c.expectedOutput}\n`).passed, 'whitespace-padded answer rejected');
    assert(!verifySubmission(c, c.expectedOutput + ' extra').passed, 'wrong answer accepted');
    assert(!verifySubmission(c, '').passed, 'empty answer accepted');
  });
}

// ---------- Quick Preview (guest trial) ----------
test('Quick Preview: exactly one real, Easy, Bug Village mission per language, rewards match the table', () => {
  assert.strictEqual(PREVIEW_CHALLENGE_IDS.length, 4);
  assert.deepStrictEqual([...new Set(PREVIEW_CHALLENGE_IDS.map(id => PREVIEW_CHALLENGES[id].language))].sort(), ['c', 'cpp', 'java', 'python']);
  for (const id of PREVIEW_CHALLENGE_IDS) {
    const c = challenges.find(x => x.id === id);
    assert(c, `${id} does not exist`);
    assert.strictEqual(c.language, PREVIEW_CHALLENGES[id].language, `${id} language`);
    assert.strictEqual(c.mode, 'bug-hunt', `${id} should be a bug-hunt mission`);
    assert.strictEqual(c.difficulty, 'Easy', `${id} should be Easy`);
    assert.strictEqual(c.zone, 'bug-village', `${id} should be in the starter zone`);
    assert.strictEqual(c.xpReward, PREVIEW_CHALLENGES[id].xp, `${id} xp (the server credits from this table)`);
    assert.strictEqual(c.coinReward, PREVIEW_CHALLENGES[id].coins, `${id} coins`);
    assert(zones.find(z => z.id === c.zone).challenges.includes(id), `${id} listed in its zone`);
  }
  assert(isPreviewChallengeId('beginner-001') && !isPreviewChallengeId('beginner-002') && !isPreviewChallengeId('__proto__') && !isPreviewChallengeId(null));
});

// ---------- "Why This Bug Happened" ----------
test('Why This Bug Happened: every mission yields 1-3 crisp sentences with a language label', () => {
  assert.deepStrictEqual(['c', 'cpp', 'java', 'python'].map(languageLabel), ['C', 'C++', 'Java', 'Python']);
  for (const c of challenges) {
    const { language, text } = getRootCause(c);
    assert.strictEqual(language, languageLabel(c.language), c.id);
    assert(text.length >= 20 && text.length <= 420, `${c.id}: length ${text.length}`);
    const sentences = (text.replace(/`[^`]*`/g, 'x').match(/[.!?](\s|$)/g) || []).length;
    assert(sentences >= 1 && sentences <= 3, `${c.id}: ${sentences} sentences`);
  }
  // a long explanation is trimmed to three sentences without cutting inside inline code
  const long = getRootCause({ language: 'python', explanation: 'First point here. Second `a.b(c)` point. Third point stays. Fourth is dropped. Fifth too.' });
  assert.strictEqual(long.text, 'First point here. Second `a.b(c)` point. Third point stays.');
  assert(getRootCause({ language: 'c' }).text.length > 20, 'falls back when a mission has no explanation');
});

// ---------- solution XP ----------
test('viewing the solution awards a flat 30% of the mission XP as a whole number', () => {
  assert.strictEqual(SOLUTION_XP_PERCENT, 30);
  assert.strictEqual(solutionXP(100), 30);
  assert.strictEqual(solutionXP(50), 15);
  assert.strictEqual(solutionXP(75), 23);
  for (const c of challenges) {
    const xp = solutionXP(c.xpReward);
    assert(Number.isInteger(xp) && xp >= 1 && xp < c.xpReward, `${c.id}: solution XP ${xp} out of range for ${c.xpReward}`);
  }
});

// ---------- diagnostics table ----------
test('every diagnostic spec belongs to a real bug-hunt and resolves its anchor', () => {
  const byId = new Map(challenges.map(c => [c.id, c]));
  for (const [id, spec] of Object.entries(DIAGNOSTIC_SPECS)) {
    const c = byId.get(id);
    assert(c, `diagnostic spec for unknown challenge ${id}`);
    assert(buildDiagnostic(c, spec), `${id}: anchor ${JSON.stringify(spec[0])} not found in buggyCode`);
  }
});

test('every alternate-fix entry changes the reference code', () => {
  const byId = new Map(challenges.map(c => [c.id, c]));
  for (const [id, list] of Object.entries(ALT_FIXES)) {
    const c = byId.get(id);
    assert(c, `alternates for unknown challenge ${id}`);
    assert(c.altSolutions && c.altSolutions.length === list.length,
      `${id}: ${list.length} variants declared but ${(c.altSolutions || []).length} produced (a replacement did not apply)`);
  }
});

// ---------- run Python references ----------
function findPython() {
  for (const cmd of ['python', 'python3', 'py']) {
    const r = spawnSync(cmd, ['--version'], { encoding: 'utf8' });
    if (!r.error && r.status === 0) return cmd;
  }
  return null;
}

const python = findPython();
if (!python) {
  console.log('(python not found: skipping execution checks)\n');
} else {
  const run = code => spawnSync(python, ['-I', '-c', code], { encoding: 'utf8', timeout: 4000, env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
  const norm = s => String(s || '').replace(/\r\n/g, '\n').trim();

  for (const c of bugHunts.filter(x => x.language === 'python' && x.expectedOutput)) {
    test(`${c.id}: python reference prints the expected output`, () => {
      const res = run(c.correctCode);
      assert(!res.error, `could not run: ${res.error && res.error.message}`);
      assert.strictEqual(res.status, 0, `exit ${res.status}: ${norm(res.stderr).split('\n').pop()}`);
      assert.strictEqual(norm(res.stdout), norm(c.expectedOutput));
    });

    test(`${c.id}: python buggy starter really misbehaves`, () => {
      const res = run(c.buggyCode);
      const misbehaves = !!res.error || res.status !== 0 || norm(res.stdout) !== norm(c.expectedOutput);
      assert(misbehaves, 'buggy starter already prints the expected output');
    });
  }

  for (const c of predicts.filter(x => x.language === 'python')) {
    test(`${c.id}: python really prints the stated output`, () => {
      const res = run(c.buggyCode);
      assert.strictEqual(res.status, 0, norm(res.stderr));
      assert.strictEqual(norm(res.stdout), norm(c.expectedOutput));
    });
  }
}

console.log(`\n${passed}/${total} challenge checks passed (${challenges.length} challenges: ${bugHunts.length} bug-hunt, ${predicts.length} predict-output)`);
if (failures.length) {
  console.error(`\n${failures.length} FAILED`);
  process.exit(1);
}
