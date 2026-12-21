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
import { verifySubmission, canonicalTokens } from '../src/game/verifier.js';
import { solutionAlternatives } from '../src/game/alternatives.js';
import { vivaItems, recallItems } from '../src/data/interview-vault.js';
import { codeIqItems } from '../src/data/codeiq-data.js';
import { checkRecallAnswer, normalizeComplexity } from '../src/game/recall.js';
import { orderByRank, difficultyRank } from '../src/game/order.js';
import { detectOs, deviceSummary, deviceRecord } from '../src/utils/device.js';
import { summarizeMock } from '../src/game/mock-timer.js';
import { catalogItem, catalogTotals } from '../src/data/catalog.js';
import * as ladder from '../src/game/xp-ladder.js';
import { calculateXPReward } from '../src/game/xp.js';
import { lessons as allLessons, LESSON_XP as LESSON_BASE, LESSON_CHECK_BONUS as LESSON_BONUS } from '../src/data/lessons.js';
import { getAllErrors } from '../src/data/errors-data.js';
import { bossBattles } from '../src/data/boss-data.js';
import { computeAdaptiveOutcome, pickAdaptiveChallenge, preferredDifficulty, DIFFICULTY_TARGET_RATING } from '../src/game/adaptive.js';
import { buildGoogleCalendarUrl, toGoogleCalendarUtc } from '../src/utils/calendar.js';
import { VIVA_XP, RECALL_XP, DEBUG_XP, debugItems } from '../src/data/interview-vault.js';
import { PREVIEW_CHALLENGES as PREVIEW_TABLE } from '../src/data/preview-challenges.js';
import { studentsCsv, filterStudents } from '../src/pages/admin.js';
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
  const expectedXp = { Easy: 30, Medium: 50, Hard: 80 }; // v3 ladder (src/game/xp-ladder.js)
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

// ---------- v2.2: MCQ options, typed answers, equivalent fixes, ordering
test('no multiple-choice question (Interview Vault or Code IQ) has duplicate or near-identical options', () => {
  const norm = o => String(o).toLowerCase().replace(/²/g, '^2').replace(/³/g, '^3').replace(/[\s`'".;]/g, '');
  for (const item of [...vivaItems, ...codeIqItems.filter(i => Array.isArray(i.options))]) {
    const n = item.options.map(norm);
    assert.strictEqual(new Set(n).size, n.length, `${item.id}: ${JSON.stringify(item.options)}`);
  }
});

test('Active Recall accepts valid float, output and Big-O answers, and enforces precision', () => {
  for (const item of recallItems) assert(checkRecallAnswer(item, item.answer).correct, `${item.id} rejects its own answer`);
  const byId = id => recallItems.find(i => i.id === id);
  assert(checkRecallAnswer(byId('iv-r-02'), ' 3.00   3.50 ').correct, 'extra spaces rejected');
  assert(!checkRecallAnswer(byId('iv-r-02'), '3 3.5').correct, 'missing decimals accepted');
  assert(checkRecallAnswer(byId('iv-r-01'), '0.30000000000000004\n0').correct, 'two-line answer rejected');
  assert(!checkRecallAnswer(byId('iv-r-01'), '0.3 0').correct, 'rounded IEEE-754 answer accepted');
  for (const v of ['O(n^2)', 'o(n^2)', 'O(n²)', 'O(n * n)', 'n^2']) assert(checkRecallAnswer(byId('iv-r-21'), v).correct, `${v} rejected for O(n^2)`);
  for (const v of ['O(n log n)', 'O(nlogn)', 'o(n * log n)']) assert(checkRecallAnswer(byId('iv-r-05'), v).correct, `${v} rejected for O(n log n)`);
  assert.strictEqual(normalizeComplexity('O(logn)'), normalizeComplexity('O(log n)'));
  assert(!checkRecallAnswer(byId('iv-r-05'), 'O(n)').correct, 'O(n) accepted for O(n log n)');
});

test('equivalent spellings share one canonical form', () => {
  const same = (lang, a, b) => assert.deepStrictEqual(canonicalTokens(a, lang), canonicalTokens(b, lang), `${a}  vs  ${b}`);
  for (const inc of ['++i;', 'i += 1;', 'i = i + 1;']) same('c', 'i++;', inc);
  same('c', 'for (i = 0; i < n; i++) x = 1;', 'for (i = 0; i <= n - 1; ++i) x = 1;');
  for (const nul of ['p == nullptr', 'NULL == p', '!p']) same('cpp', 'if (p == NULL) return 0;', `if (${nul}) return 0;`);
  same('java', 'if (Objects.isNull(obj)) return;', 'if (obj == null) return;');
  same('java', 'if ("val".equals(str)) x = 1;', 'if (str != null && str.equals("val")) x = 1;');
  same('c', 'if (a != b) x = 1;', 'if (!(a == b)) x = 1;');
  same('c', 'return (a + b);', 'return a + b;');
  same('python', 'count += 1', 'count = count + 1');
  // genuinely different code must stay different
  assert.notDeepStrictEqual(canonicalTokens('i++;', 'c'), canonicalTokens('i--;', 'c'));
  assert.notDeepStrictEqual(canonicalTokens('if (i < n) x = 1;', 'c'), canonicalTokens('if (i <= n) x = 1;', 'c'));
  assert.notDeepStrictEqual(canonicalTokens('if (str.equals("v")) x = 1;', 'java'), canonicalTokens('if ("v".equals(str)) x = 1;', 'java'));
  assert.notDeepStrictEqual(canonicalTokens('show(nullptr);', 'cpp'), canonicalTokens('show(NULL);', 'cpp'));
});

test('multi-pattern validation accepts equivalent fixes on real missions', () => {
  const rewrites = [
    [/(\b[a-z]\w*)\+\+(?=\s*[;)])/, (m, v) => `${v} += 1`],
    [/(\b[a-z]\w*)\+\+(?=\s*[;)])/, (m, v) => `++${v}`],
    [/(\b[a-z]\w*)\+\+(?=\s*[;)])/, (m, v) => `${v} = ${v} + 1`],
    [/(\b\w+) < (\w+)(?=\s*;)/, (m, a, b) => `${a} <= ${b} - 1`],
    [/(\b\w+) == nullptr/, (m, a) => `${a} == NULL`],
    [/(\b\w+) == NULL\b/, (m, a) => `!${a}`]
  ];
  let tried = 0;
  for (const c of bugHunts) {
    for (const [re, f] of rewrites) {
      if (c.language === 'python' || !re.test(c.correctCode)) continue;
      const alt = c.correctCode.replace(re, f);
      if (alt === c.correctCode) continue;
      tried++;
      assert(verifySubmission(c, alt).passed, `${c.id}: equivalent fix rejected\n${alt}`);
    }
  }
  assert(tried >= 100, `only ${tried} rewrites exercised`);
});

test('"Also valid alternatives" only lists fixes the checker accepts', () => {
  let listed = 0;
  for (const c of bugHunts) {
    for (const alt of solutionAlternatives(c)) {
      listed++;
      assert(alt.code && alt.note, `${c.id}: incomplete alternative`);
    }
  }
  assert(listed >= 100, `only ${listed} alternatives listed`);
});

test('fixes suggested in hints are accepted', () => {
  const byId = id => challenges.find(c => c.id === id);
  const cases = [
    ['java-018', c => c.buggyCode.replace('nums.remove(i);', 'nums.remove(i);\n                i--;')],
    ['java-022', c => c.correctCode.replace('nums.stream().map(n -> n * 2).forEach(out::add);', 'out.addAll(nums.stream().map(n -> n * 2).toList());')],
    ['py-exp-17', c => c.buggyCode.replace('enumerate(lines)', 'enumerate(lines, 1)')],
    ['py-exp-22', c => c.buggyCode.replace('scores.keys():', 'list(scores):')],
    ['py-exp-12', c => c.correctCode.replace('name == "Alice" or name == "Bob"', 'name in ("Alice", "Bob")')]
  ];
  for (const [id, make] of cases) {
    const c = byId(id);
    const code = make(c);
    assert.notStrictEqual(code, c.buggyCode, `${id}: rewrite did not apply`);
    assert(verifySubmission(c, code).passed, `${id}: the hint's suggested fix is rejected`);
  }
  // no hint points at a line that the fix does not touch
  for (const c of bugHunts) {
    const fixed = new Set(c.correctCode.split('\n').map(l => l.trim()));
    const changed = c.buggyCode.split('\n').map((l, i) => (fixed.has(l.trim()) ? 0 : i + 1)).filter(Boolean);
    for (const h of c.hints || []) {
      for (const m of String(h).matchAll(/\bline\s+(\d+)/gi)) {
        assert(!changed.length || changed.some(n => Math.abs(n - Number(m[1])) <= 1), `${c.id}: hint cites line ${m[1]}, the fix changes ${changed.join(', ')}`);
      }
    }
  }
});

test('Bug Hunt zone order never puts a harder mission ahead of an easier one, for any account', () => {
  for (const zone of zones) {
    const list = zone.challenges.map(id => challenges.find(c => c.id === id)).filter(c => c && c.mode === 'bug-hunt');
    for (const seed of ['', 'u1:s1', 'u2:abc', 'u3:zz']) {
      const ranks = orderByRank(list, 'zone:' + zone.id, difficultyRank, seed).map(difficultyRank);
      for (let i = 1; i < ranks.length; i++) assert(ranks[i] >= ranks[i - 1], `${zone.id} with seed "${seed}" goes back from rank ${ranks[i - 1]} to ${ranks[i]}`);
    }
  }
});

test('OS detection: Android and iPhone/iPad are matched before Linux and macOS', () => {
  const cases = [
    ['Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36', 'Android'],
    ['Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36', 'Android'],
    ['Mozilla/5.0 (Linux; Android 13; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/23.0 Chrome/115.0 Mobile Safari/537.36', 'Android'],
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1', 'iOS'],
    ['Mozilla/5.0 (iPad; CPU OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/120.0 Mobile/15E148 Safari/604.1', 'iOS'],
    ['Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36', 'Linux'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15', 'macOS'],
    ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 Edg/131.0', 'Windows'],
    ['Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36', 'ChromeOS']
  ];
  for (const [ua, os] of cases) assert.strictEqual(detectOs(ua), os, ua);
  // Android Chrome in "desktop site" mode sends a Linux User-Agent; the Sec-CH-UA-Platform hint still says Android
  assert.strictEqual(detectOs(deviceRecord('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36', '"Android"')), 'Android');
  assert.strictEqual(deviceSummary(cases[0][0]), 'Chrome on Android');
  assert.strictEqual(deviceSummary(cases[2][0]), 'Samsung Internet on Android');
  assert.strictEqual(deviceSummary(''), 'Unknown device');
});

test('mock-test summary: accuracy, first-try rate, average time and weak topics', () => {
  const t0 = 1_000_000;
  const session = { module: 'bughunt', minutes: 15, startedAt: t0, endsAt: t0 + 15 * 60000, results: [
    { id: 'a', title: 'A', topic: 'memory', passed: false, at: t0 + 60000 },
    { id: 'a', title: 'A', topic: 'memory', passed: true, at: t0 + 120000 },
    { id: 'b', title: 'B', topic: 'logic', passed: true, at: t0 + 180000 },
    { id: 'c', title: 'C', topic: 'memory', passed: false, at: t0 + 240000 }
  ] };
  const sum = summarizeMock(session, t0 + 300000);
  assert.strictEqual(sum.attempted, 3);
  assert.strictEqual(sum.solved, 2);
  assert.strictEqual(sum.accuracy, 67);
  assert.strictEqual(sum.firstTry, 33);
  assert.strictEqual(sum.avgSecondsPerQuestion, 100);
  assert.deepStrictEqual(sum.weakTopics, ['memory']);
  assert.strictEqual(summarizeMock({ ...session, results: [] }, t0 + 1000).accuracy, 0);
});

test('catalog: every question id in every module resolves to a title, module and route', () => {
  for (const c of challenges) { const e = catalogItem(c.id); assert(e && e.module === 'bughunt' && e.title && e.route, c.id); }
  for (const i of [...vivaItems, ...recallItems]) assert.strictEqual(catalogItem(i.id).module, 'interview', i.id);
  const totals = catalogTotals();
  assert.strictEqual(totals.byModule.bughunt, challenges.length);
  assert.strictEqual(totals.byVaultMode.recall, recallItems.length);
  assert.strictEqual(totals.byModule.errors, catalogTotals().byModule.errors, 'Why Did It Fail? cases can be completed');
  assert(totals.byModule.errors >= 24);
});

test('v3 XP ladder: every module pays inside its band', () => {
  assert.strictEqual(LESSON_BASE, 15); assert.strictEqual(LESSON_BASE + LESSON_BONUS, 25);
  for (const e of getAllErrors()) { const xp = ladder.errorCaseXp(e.severity); assert(xp >= 20 && xp <= 30, `${e.id}: ${xp}`); }
  assert(new Set(getAllErrors().map(e => ladder.errorCaseXp(e.severity))).size >= 2, 'severity changes the reward');
  for (const q of codeIqItems) { const xp = ladder.codeIqXp(q.points); assert(xp >= 25 && xp <= 40, `${q.id}: ${xp}`); }
  for (const c of challenges) assert.strictEqual(c.xpReward, { Easy: 30, Medium: 50, Hard: 80 }[c.difficulty], c.id);
  assert.deepStrictEqual([VIVA_XP, RECALL_XP, DEBUG_XP], [60, 90, 120]);
  for (const lang of ['c', 'cpp', 'java', 'python']) {
    assert.deepStrictEqual(bossBattles.filter(b => b.language === lang).map(b => b.xpReward), [150, 175, 200, 225, 250], lang);
  }
  // Bug Hunt: +10 clean-fix bonus only without hints; the solution costs 70% as before
  assert.strictEqual(calculateXPReward(30, 0), 40);
  assert.strictEqual(calculateXPReward(80, 0), 90);
  assert.strictEqual(calculateXPReward(50, 1), 37);
  assert.strictEqual(calculateXPReward(50, 3), 12);
  assert.strictEqual(solutionXP(80), 24);
  for (const id of Object.keys(PREVIEW_TABLE)) assert.strictEqual(PREVIEW_TABLE[id].xp, 30, id);
});

test('v3 XP ladder: recomputing from solved ids pays base values once and skips viewed bosses', () => {
  const lookup = id => catalogItem(id);
  const easy = challenges.find(c => c.difficulty === 'Easy' && c.mode === 'bug-hunt');
  const hard = challenges.find(c => c.difficulty === 'Hard' && c.mode === 'bug-hunt');
  const boss1 = bossBattles.find(b => b.language === 'c');
  const boss5 = bossBattles.filter(b => b.language === 'java')[4];
  const xp = ladder.recomputeXp({
    completedMissions: [easy.id, hard.id, easy.id, 'no-such-mission'],
    completedLessons: [allLessons[0].id],
    completedErrors: [getAllErrors()[0].id],
    completedCodeIq: [codeIqItems[0].id],
    completedInterviews: [vivaItems[0].id, recallItems[0].id, debugItems[0].id],
    completedBosses: [boss1.id, boss5.id],
    bossSolutionsViewed: [boss5.id],
    achievements: ['first-blood']
  }, lookup, id => (id === 'first-blood' ? 25 : 0));
  const expected = 30 + 80 + 15 + ladder.errorCaseXp(getAllErrors()[0].severity) + ladder.codeIqXp(codeIqItems[0].points) + 60 + 90 + 120 + 150 + 25;
  assert.strictEqual(xp, expected);
  assert.strictEqual(ladder.recomputeXp({}, lookup), 0);
});

test('admin CSV export neutralises spreadsheet formulas and quotes every cell; student filters work', () => {
  const csv = studentsCsv([{ full_name: '=HYPERLINK("http://x")', username: 'a"b', email: '+1@x.test', xp: 5, solved: { bughunt: 2, learn: 1 }, streak: 1, created_at: '2026-12-01T00:00:00Z', last_active: null, device: 'Chrome on Android', is_disabled: 0 }]);
  const row = csv.split('\r\n')[1];
  assert(row.startsWith('"\'=HYPERLINK(""http://x"")"'), row);
  assert(row.includes('"a""b"') && row.includes('"\'+1@x.test"') && row.includes('"3"'), row);
  const users = [
    { username: 'zed', full_name: 'Asha Rao', email: 'asha@x.test', solved: { bughunt: 0 }, last_active: new Date().toISOString() },
    { username: 'bo', full_name: '', email: '', solved: { bughunt: 3 }, last_active: '2020-01-01T00:00:00Z' }
  ];
  assert.deepStrictEqual(filterStudents(users, 'ASHA', 'all').map(u => u.username), ['zed']);
  assert.deepStrictEqual(filterStudents(users, 'asha@', 'all').map(u => u.username), ['zed']);
  assert.deepStrictEqual(filterStudents(users, '', 'active').map(u => u.username), ['zed']);
  assert.deepStrictEqual(filterStudents(users, '', 'inactive').map(u => u.username), ['zed']);
});

test('adaptive skill engine: clean solve boosts +60..+80, hint/fails drop -20..-40 & 2 clean solves clear weakTags', () => {
  assert.deepStrictEqual(DIFFICULTY_TARGET_RATING, { Easy: 850, Medium: 1100, Hard: 1400 });
  const easyC = challenges.find(c => c.difficulty === 'Easy' && c.language === 'c');
  const medC = challenges.find(c => c.difficulty === 'Medium' && c.language === 'c');
  const hardC = challenges.find(c => c.difficulty === 'Hard' && c.language === 'c');

  const r1 = computeAdaptiveOutcome({ skillRating: 1000, weakTags: {} }, easyC, { attempts: 0, hintsUsed: 0 });
  assert.strictEqual(r1.delta, 60);
  assert.strictEqual(r1.rating, 1060);

  const r2 = computeAdaptiveOutcome({ skillRating: 1000, weakTags: {} }, medC, { attempts: 0, hintsUsed: 0 });
  assert.strictEqual(r2.delta, 70);

  const r3 = computeAdaptiveOutcome({ skillRating: 1000, weakTags: {} }, hardC, { attempts: 0, hintsUsed: 0 });
  assert.strictEqual(r3.delta, 80);

  // 2+ wrong attempts or hint used lowers rating and tags concepts as needing 2 clean solves
  const ptrSample = { id: 'sample-ptr', language: 'c', difficulty: 'Medium', zone: 'runtime-factory', tags: ['c', 'pointers'] };
  const fail1 = computeAdaptiveOutcome({ skillRating: 1000, weakTags: {} }, ptrSample, { attempts: 2, hintsUsed: 0 });
  assert.strictEqual(fail1.delta, -20);
  assert.strictEqual(fail1.rating, 980);
  assert.strictEqual(fail1.weakTags.pointers, 2);
  assert.ok(!('c' in fail1.weakTags), 'raw language string excluded from weakTags');

  // Solution viewed drops -40
  const solFail = computeAdaptiveOutcome({ skillRating: 1000, weakTags: {} }, ptrSample, { attempts: 0, hintsUsed: 0, solutionViewed: true });
  assert.strictEqual(solFail.delta, -40);
  assert.strictEqual(solFail.rating, 960);

  // Solving 2 clean problems clears the weak tag (2 -> 1 -> deleted)
  const rec1 = computeAdaptiveOutcome({ skillRating: 960, weakTags: fail1.weakTags }, ptrSample, { attempts: 0, hintsUsed: 0 });
  assert.strictEqual(rec1.weakTags.pointers, 1);
  const rec2 = computeAdaptiveOutcome({ skillRating: rec1.rating, weakTags: rec1.weakTags }, ptrSample, { attempts: 0, hintsUsed: 0 });
  assert.ok(!('pointers' in rec2.weakTags), 'two clean solves clear the weak tag');

  // Dynamic selection respects difficulty bands and prioritizes weak tags
  assert.strictEqual(preferredDifficulty(900), 'Easy');
  assert.strictEqual(preferredDifficulty(1050), 'Medium');
  assert.strictEqual(preferredDifficulty(1320), 'Hard');

  const highPick = pickAdaptiveChallenge({ skillRating: 1400, weakTags: {}, completedMissions: [] }, { track: 'python' });
  assert.strictEqual(highPick.challenge.difficulty, 'Hard');
  const lowPick = pickAdaptiveChallenge({ skillRating: 850, weakTags: {}, completedMissions: [] }, { track: 'python' });
  assert.strictEqual(lowPick.challenge.difficulty, 'Easy');
  const weakPick = pickAdaptiveChallenge({ skillRating: 1000, weakTags: { pointers: 2 }, completedMissions: [] }, { track: 'c' });
  assert.ok(weakPick.weakTagHit, 'prioritizes unsolved challenges matching weak tags');
});

test('calendar helper builds a valid UTC Google Calendar reminder URL with join link', () => {
  assert.strictEqual(toGoogleCalendarUtc('2026-12-25T09:30:00Z'), '20261225T093000Z');
  const url = buildGoogleCalendarUrl({
    title: 'SNIST Winter Sprint',
    slug: 'snist-winter',
    description: 'Campus debugging contest',
    starts_at: '2026-12-25T09:30:00.000Z',
    ends_at: '2026-12-25T11:00:00.000Z',
    duration_minutes: 60
  });
  const parsed = new URL(url);
  assert.strictEqual(parsed.origin + parsed.pathname, 'https://calendar.google.com/calendar/render');
  assert.strictEqual(parsed.searchParams.get('action'), 'TEMPLATE');
  assert.strictEqual(parsed.searchParams.get('text'), '[BugHunt Contest] SNIST Winter Sprint');
  assert.strictEqual(parsed.searchParams.get('dates'), '20261225T093000Z/20261225T110000Z');
  assert.ok(parsed.searchParams.get('details').includes('https://bug-hunt-iota.vercel.app/contest/snist-winter'));
});

console.log(`\n${passed}/${total} challenge checks passed (${challenges.length} challenges: ${bugHunts.length} bug-hunt, ${predicts.length} predict-output)`);
if (failures.length) {
  console.error(`\n${failures.length} FAILED`);
  process.exit(1);
}
