// interview-vault-tests.js — verifies every Interview Vault item (#/interviews). Plain script: `node scripts/interview-vault-tests.js`.
//
// What is proven, and how:
//  * schema     every item has a valid company, tier, language, non-empty code, answer/solution and explanation
//  * Big-O      each flashcard with a `model` is EXECUTED in Python; the growth of its operation count must match the Big-O
//               class named by the correct option
//  * outputs    each flashcard with a `port` is executed in Python; its printed output must equal the correct option
//  * Python bugs every Python debugging challenge is executed: the starter must produce exactly the documented wrong results,
//               the reference fix exactly the expected ones, and the O(n^2) item must be much slower than its fix
//  * grading    the in-app verifier accepts the reference fix and every alternative, tolerates formatting changes, and rejects
//               the untouched starter, a comment-only edit and an empty editor
//  * C/C++/Java no compiler is installed here, so those items are hand-traced and structurally checked (balanced tokens),
//               not executed. This is stated plainly rather than implied.
import assert from 'node:assert';
import { spawnSync } from 'node:child_process';
import {
  vivaItems, recallItems, debugItems, allInterviewItems, COMPANIES, TIERS, LANGUAGES, VIVA_XP, RECALL_XP, DEBUG_XP,
  validateInterviewItem, filterItems
} from '../src/data/interview-vault.js';
import { checkRecallAnswer, normalizeComplexity } from '../src/game/recall.js';
import { verifySubmission, tokenize, checkStructure } from '../src/game/verifier.js';

console.log('--- RUNNING INTERVIEW VAULT SUITE ---\n');

let total = 0;
let passed = 0;
const failures = [];
function test(name, fn) {
  total++;
  try { fn(); passed++; } catch (err) {
    failures.push(`${name}: ${err.message}`);
    console.error(`✗ FAIL: ${name}\n  ${err.message}`);
  }
}

// ---------------------------------------------------------------- inventory
test('content volume: 92 total items (44 flashcards, 24 recall, 24 debugging)', () => {
  assert.strictEqual(vivaItems.length, 44, `got ${vivaItems.length} flashcards`);
  assert.strictEqual(recallItems.length, 24, `got ${recallItems.length} recall items`);
  assert.strictEqual(debugItems.length, 24, `got ${debugItems.length} debugging items`);
  assert.strictEqual(allInterviewItems.length, 92, `got ${allInterviewItems.length} total items`);
  assert.strictEqual(new Set(allInterviewItems.map(i => i.id)).size, allInterviewItems.length, 'duplicate ids');
});

test('year + sourceType metadata and year filtering cover every bucket honestly', () => {
  const validSource = new Set(['Pattern', 'Style', '2026 Prep']);
  for (const item of allInterviewItems) {
    assert.ok(['2026', '2025', '2024', '2023'].includes(String(item.year)), `${item.id}: bad year ${item.year}`);
    assert.ok(validSource.has(item.sourceType), `${item.id}: bad sourceType ${item.sourceType}`);
  }
  const by2026 = filterItems(allInterviewItems, { year: '2026' });
  const by2025 = filterItems(allInterviewItems, { year: '2025' });
  const by2024 = filterItems(allInterviewItems, { year: '2024' });
  const by2023 = filterItems(allInterviewItems, { year: '2023' });
  assert.ok(by2026.length > 0 && by2025.length > 0 && by2024.length > 0 && by2023.length > 0);
  assert.strictEqual(by2026.length + by2025.length + by2024.length + by2023.length, 92);
  assert.ok(by2023.every(i => Number(i.year) <= 2023));
});

test('XP values (v3 ladder): +60 per MCQ, +90 per typed answer, +120 per debugging round', () => {
  assert.strictEqual(VIVA_XP, 60);
  assert.strictEqual(DEBUG_XP, 120);
  vivaItems.forEach(i => assert.strictEqual(i.xp, 60));
  debugItems.forEach(i => assert.strictEqual(i.xp, 120));
  recallItems.forEach(i => assert.strictEqual(i.xp, 90));
});

test('every company appears in at least two of the three modes; every language and tier in every mode', () => {
  const modes = [['MCQs', vivaItems, 6], ['active recall', recallItems, 6], ['debugging', debugItems, 4]];
  for (const c of COMPANIES) {
    const inModes = modes.filter(([, items]) => items.some(i => i.company === c.id)).length;
    assert.ok(inModes >= 2, `${c.label} appears in only ${inModes} mode(s)`);
  }
  for (const [name, items, min] of modes) {
    for (const l of LANGUAGES) {
      const n = items.filter(i => i.language === l.id).length;
      assert.ok(n >= min, `${name}: only ${n} ${l.label} items`);
    }
    for (const t of TIERS) assert.ok(items.some(i => i.tier === t.id), `${name}: no ${t.label} item`);
  }
});

test('Indian mass-recruiting and product companies are all tagged', () => {
  const ids = new Set(COMPANIES.map(c => c.id));
  for (const id of ['tcs', 'infosys', 'wipro', 'cognizant', 'accenture', 'capgemini', 'hcltech', 'techmahindra', 'zoho', 'deloitte', 'oracle', 'cisco', 'amazon', 'samsung']) {
    assert.ok(ids.has(id), `missing company ${id}`);
  }
});

test('MCQ options are strictly distinct (case, spacing, quotes and ² vs ^2 ignored)', () => {
  const norm = o => String(o).toLowerCase().replace(/²/g, '^2').replace(/³/g, '^3').replace(/[\s`'"]/g, '');
  for (const item of vivaItems) {
    const n = item.options.map(norm);
    assert.strictEqual(new Set(n).size, n.length, `${item.id} has duplicate options: ${JSON.stringify(item.options)}`);
  }
});

test('Active Recall: 24+ type-in items, 6+ per language, no options, +${RECALL_XP} XP, output and complexity both present', () => {
  assert.ok(recallItems.length >= 24, `only ${recallItems.length}`);
  assert.strictEqual(RECALL_XP, 90);
  recallItems.forEach(i => { assert.ok(!('options' in i), `${i.id} has options`); assert.strictEqual(i.xp, RECALL_XP); });
  assert.ok(recallItems.some(i => i.answerType === 'complexity') && recallItems.some(i => i.answerType === 'output'));
  const floatItems = recallItems.filter(i => /\d\.\d/.test(i.answer));
  assert.ok(floatItems.length >= 6, `only ${floatItems.length} floating-point output items`);
});

test('Active Recall: every item accepts its own answer, also with extra whitespace and line breaks', () => {
  for (const item of recallItems) {
    assert.ok(checkRecallAnswer(item, item.answer).correct, `${item.id} rejects its answer`);
    assert.ok(checkRecallAnswer(item, `  ${item.answer.replace(/ /g, '\n')}  `).correct, `${item.id} rejects a line-broken answer`);
    assert.ok(!checkRecallAnswer(item, '').correct && checkRecallAnswer(item, '   ').empty, `${item.id} accepts an empty answer`);
  }
});

test('Active Recall: Big-O spellings are equivalent', () => {
  const same = [
    ['O(n^2)', 'o(n^2)', 'O(n²)', 'O(n * n)', 'O(n**2)', 'n^2', ' O( n^2 ) '],
    ['O(log n)', 'O(logn)', 'O(log(n))', 'O(log2 n)', 'o(LOG N)'],
    ['O(n log n)', 'O(nlogn)', 'O(n * log n)', 'O(log n * n)', 'n log n'],
    ['O(2^n)', 'O(2ⁿ)', 'o(2**n)'],
    ['O(1)', 'o(1)', '1']
  ];
  for (const group of same) for (const v of group) assert.strictEqual(normalizeComplexity(v), normalizeComplexity(group[0]), `${v} != ${group[0]}`);
  assert.notStrictEqual(normalizeComplexity('O(n)'), normalizeComplexity('O(n log n)'));
  assert.notStrictEqual(normalizeComplexity('O(n^2)'), normalizeComplexity('O(2^n)'));
  assert.notStrictEqual(normalizeComplexity('O(log n)'), normalizeComplexity('O(n)'));
});

test('Active Recall: float precision is enforced', () => {
  const item = recallItems.find(i => i.id === 'iv-r-02');
  assert.ok(checkRecallAnswer(item, '3.00 3.50').correct);
  for (const wrong of ['3 3.5', '3.0 3.5', '3.00 3.5', '3.50 3.50']) assert.ok(!checkRecallAnswer(item, wrong).correct, `${wrong} accepted`);
  assert.ok(checkRecallAnswer(item, '3 3.5').hint.length > 0, 'no formatting hint for a near miss');
  const ieee = recallItems.find(i => i.id === 'iv-r-01');
  assert.ok(checkRecallAnswer(ieee, '0.30000000000000004\n0').correct);
  assert.ok(!checkRecallAnswer(ieee, '0.3 0').correct);
  const py = recallItems.find(i => i.id === 'iv-r-24');
  assert.ok(!checkRecallAnswer(py, 'false 0.9999999999999999 0.30000000000000004').correct, 'case is ignored for output');
});

test('the default filter (Fresher / Campus) is rich enough in both tabs', () => {
  assert.ok(filterItems(vivaItems, { tier: 'fresher' }).length >= 12);
  assert.ok(filterItems(debugItems, { tier: 'fresher' }).length >= 6);
  assert.ok(filterItems(debugItems, { tier: 'experienced' }).length >= 6);
});

test('flashcard answers are spread over all four positions', () => {
  const counts = [0, 0, 0, 0];
  vivaItems.forEach(i => counts[i.correctIndex]++);
  counts.forEach((n, p) => assert.ok(n >= 4, `position ${p} used only ${n} times (${counts.join('/')})`));
});

test('the spec topics are all present', () => {
  const hay = vivaItems.map(i => `${i.topic} ${i.title}`.toLowerCase()).join('|');
  for (const need of ['time complexity', 'array boundaries', 'pointer', 'java oop', 'python runtime']) assert.ok(hay.includes(need), `no ${need} flashcard`);
  const bigOs = new Set(vivaItems.filter(i => i.bigO).map(i => i.bigO));
  for (const b of ['O(log n)', 'O(n)', 'O(n log n)', 'O(n²)']) assert.ok(bigOs.has(b), `no ${b} flashcard`);
  const dbg = debugItems.map(i => `${i.topic} ${i.title}`.toLowerCase()).join('|');
  for (const need of ['off-by-one', 'overflow', 'string ==', 'nullpointer', 'mutable default', 'dangling', 'uninitialized', 'buffer', 'shift', 'o(n²)']) {
    assert.ok(dbg.includes(need), `no "${need}" debugging challenge`);
  }
});

for (const item of allInterviewItems) {
  test(`${item.id} (${item.kind}/${item.language}/${item.company}/${item.tier}): schema`, () => {
    assert.deepStrictEqual(validateInterviewItem(item), []);
  });
}

// ---------------------------------------------------------------- python harness
function findPython() {
  for (const cmd of ['python', 'python3', 'py']) {
    const r = spawnSync(cmd, ['--version'], { encoding: 'utf8' });
    if (!r.error && r.status === 0) return cmd;
  }
  return null;
}
const python = findPython();
const runPy = (code, input) => spawnSync(python, ['-I', '-c', code], {
  encoding: 'utf8', timeout: 60000, input, env: { ...process.env, PYTHONIOENCODING: 'utf-8' }
});
const norm = s => String(s).replace(/\r\n/g, '\n').trim().replace(/\s+/g, ' ');

if (!python) {
  console.log('(python not found: skipping execution checks)\n');
} else {
  // ---- Big-O models
  const CLASS_OF = { 'O(1)': 'const', 'O(log n)': 'log', 'O(n)': 'linear', 'O(n log n)': 'nlogn', 'O(n²)': 'quad', 'O(2ⁿ)': 'exp' };
  const SIZES = n => (n === 'exp' ? [20, 30] : [1024, 4096]);
  const modelItems = vivaItems.filter(i => i.model);
  const payload = modelItems.map(i => ({ id: i.id, src: i.model, sizes: SIZES(CLASS_OF[i.bigO]) }));
  const driver = `
import json, sys
jobs = json.load(sys.stdin)
out = {}
for job in jobs:
    ns = {}
    exec(job['src'], ns)
    out[job['id']] = [ns['ops'](n) for n in job['sizes']]
print(json.dumps(out))
`;
  const modelRun = runPy(driver, JSON.stringify(payload));
  let counts = {};
  try { counts = JSON.parse(modelRun.stdout); } catch (e) { /* reported below */ }

  const classify = (kind, a, b) => {
    const r = b / a;
    switch (kind) {
      case 'const': return r < 1.05;
      case 'log': return r > 1.05 && r < 1.6;
      case 'linear': return r > 3.6 && r < 4.4;
      case 'nlogn': return r > 4.4 && r < 5.6;
      case 'quad': return r > 14 && r < 18;
      case 'exp': return r > 50;
      default: return false;
    }
  };

  test('Big-O models ran without errors', () => {
    assert.strictEqual(modelRun.status, 0, modelRun.stderr);
    assert.strictEqual(Object.keys(counts).length, modelItems.length);
  });
  test('at least 10 flashcards are backed by an executed Big-O model', () => assert.ok(modelItems.length >= 10, `${modelItems.length}`));

  for (const item of modelItems) {
    test(`${item.id}: measured growth matches ${item.bigO}`, () => {
      assert.strictEqual(item.options[item.correctIndex].replace(/^Time\s*/i, '').split(',')[0].trim(), item.bigO, 'correct option does not name the modelled class');
      const kind = CLASS_OF[item.bigO];
      assert.ok(kind, `unknown class ${item.bigO}`);
      const [a, b] = counts[item.id];
      assert.ok(classify(kind, a, b), `ops grew ${a} -> ${b} (x${(b / a).toFixed(2)}), which is not ${item.bigO}`);
      // and it must NOT look like any other class
      for (const other of Object.keys(CLASS_OF).filter(k => CLASS_OF[k] !== kind)) {
        const k2 = CLASS_OF[other];
        if (k2 === 'exp') continue;
        assert.ok(!classify(k2, a, b), `growth also matches ${other}`);
      }
    });
  }

  // ---- printed outputs
  for (const item of vivaItems.filter(i => i.port)) {
    test(`${item.id}: Python port prints the marked answer`, () => {
      const r = runPy(item.port);
      assert.strictEqual(r.status, 0, r.stderr);
      assert.strictEqual(norm(r.stdout), norm(item.options[item.correctIndex]));
      item.options.forEach((o, i) => { if (i !== item.correctIndex) assert.notStrictEqual(norm(o), norm(r.stdout), `distractor ${i} is also correct`); });
    });
  }

  // ---- active recall: ports print the answer, complexity models grow at the stated rate
  for (const item of recallItems.filter(i => i.port)) {
    test(`${item.id}: Python port prints the typed-in answer`, () => {
      const r = runPy(item.port);
      assert.strictEqual(r.status, 0, r.stderr);
      assert.ok(checkRecallAnswer(item, r.stdout).correct, `port printed ${JSON.stringify(r.stdout)}, answer is ${item.answer}`);
    });
  }
  test('every Python active-recall output item has an executed port', () => {
    recallItems.filter(i => i.language === 'python' && i.answerType === 'output').forEach(i => assert.ok(i.port, `${i.id} has no port`));
  });
  const recallModels = recallItems.filter(i => i.model);
  test('every complexity recall item has an executed model', () => {
    recallItems.filter(i => i.answerType === 'complexity').forEach(i => assert.ok(i.model, `${i.id} has no model`));
  });
  const recallClass = { 'o(1)': 'const', 'o(logn)': 'log', 'o(n)': 'linear', 'o(nlogn)': 'nlogn', 'o(n^2)': 'quad', 'o(2^n)': 'exp' };
  const recallRun = runPy(driver, JSON.stringify(recallModels.map(i => ({ id: i.id, src: i.model, sizes: SIZES(recallClass[normalizeComplexity(i.answer)]) }))));
  let recallCounts = {};
  try { recallCounts = JSON.parse(recallRun.stdout); } catch (e) { /* reported below */ }
  for (const item of recallModels) {
    test(`${item.id}: measured growth matches ${item.answer}`, () => {
      assert.strictEqual(recallRun.status, 0, recallRun.stderr);
      const kind = recallClass[normalizeComplexity(item.answer)];
      assert.ok(kind, `unknown class ${item.answer}`);
      const [a, b] = recallCounts[item.id];
      assert.ok(classify(kind, a, b), `ops grew ${a} -> ${b} (x${(b / a).toFixed(2)}), which is not ${item.answer}`);
    });
  }

  // ---- python debugging challenges are really executed
  for (const item of debugItems.filter(i => i.language === 'python')) {
    const calls = item.tests.filter(t => t.call);
    const runAll = code => runPy(`${code}\n\n${calls.map(t => `print(repr(${t.call}))`).join('\n')}\n`);
    const lines = r => r.stdout.replace(/\r\n/g, '\n').trim().split('\n');

    test(`${item.id}: every test has a call`, () => assert.strictEqual(calls.length, item.tests.length));
    test(`${item.id}: reference fix produces the expected results`, () => {
      const r = runAll(item.correctCode);
      assert.strictEqual(r.status, 0, r.stderr);
      assert.deepStrictEqual(lines(r), calls.map(t => t.expected));
    });
    test(`${item.id}: starter code produces exactly the documented wrong results`, () => {
      const r = runAll(item.buggyCode);
      assert.strictEqual(r.status, 0, r.stderr);
      assert.deepStrictEqual(lines(r), calls.map(t => t.buggy));
      assert.ok(calls.some((t, i) => lines(r)[i] !== t.expected) || calls.some(t => t.slow), 'the starter is not actually wrong');
    });
    for (const [n, alt] of item.altSolutions.entries()) {
      test(`${item.id}: alternative solution #${n + 1} produces the expected results`, () => {
        const r = runAll(alt);
        assert.strictEqual(r.status, 0, r.stderr);
        assert.deepStrictEqual(lines(r), calls.map(t => t.expected));
      });
    }
    for (const t of calls.filter(c => c.slow)) {
      test(`${item.id}: the starter is far slower than the fix ("${t.name}")`, () => {
        const timeIt = code => {
          const r = runPy(`${code}\nimport time\n_t = time.perf_counter()\n${t.call}\nprint(time.perf_counter() - _t)\n`);
          assert.strictEqual(r.status, 0, r.stderr);
          return parseFloat(r.stdout.trim());
        };
        const slow = timeIt(item.buggyCode);
        const fast = timeIt(item.correctCode);
        assert.ok(slow > fast * 10, `starter ${slow.toFixed(4)}s vs fix ${fast.toFixed(4)}s`);
        for (const alt of item.altSolutions) assert.ok(timeIt(alt) < slow / 10, 'an alternative is not fast');
      });
    }
  }
}

// ---------------------------------------------------------------- grading (all languages)
for (const item of debugItems) {
  const challenge = { language: item.language, buggyCode: item.buggyCode, correctCode: item.correctCode, altSolutions: item.altSolutions || [] };
  const commentFor = item.language === 'python' ? '# reviewed' : '// reviewed';

  test(`${item.id}: balanced, well-formed tokens in starter, fix and alternatives`, () => {
    for (const [label, code] of [['starter', item.buggyCode], ['fix', item.correctCode], ...item.altSolutions.map((a, i) => [`alt ${i + 1}`, a])]) {
      const { tokens, errors } = tokenize(code, item.language);
      assert.deepStrictEqual([...errors, ...checkStructure(tokens, errors, item.language)].slice(0, 1), [], `${label} is malformed`);
    }
  });
  test(`${item.id}: the starter carries no hint comments`, () => {
    assert.ok(!/(bug|fixme|todo|wrong|broken|here is the problem)/i.test(item.buggyCode), 'starter mentions the bug');
  });
  test(`${item.id}: verifier accepts the reference fix and every alternative`, () => {
    assert.ok(verifySubmission(challenge, item.correctCode).passed, 'reference fix rejected');
    item.altSolutions.forEach((a, i) => assert.ok(verifySubmission(challenge, a).passed, `alternative ${i + 1} rejected`));
  });
  test(`${item.id}: verifier tolerates formatting-only changes of the fix`, () => {
    assert.ok(verifySubmission(challenge, item.correctCode + '\n\n').passed, 'trailing blank lines');
    assert.ok(verifySubmission(challenge, item.correctCode.replace(/\n/g, '\r\n')).passed, 'CRLF line endings');
    assert.ok(verifySubmission(challenge, `${commentFor}\n${item.correctCode}\n${commentFor}`).passed, 'added comments');
  });
  test(`${item.id}: verifier rejects the untouched starter, a comment-only edit and an empty editor`, () => {
    assert.ok(!verifySubmission(challenge, item.buggyCode).passed, 'starter accepted');
    assert.ok(!verifySubmission(challenge, `${commentFor}\n${item.buggyCode}`).passed, 'comment-only edit accepted');
    assert.ok(!verifySubmission(challenge, '   \n').passed, 'empty editor accepted');
    assert.ok(!verifySubmission(challenge, item.correctCode.split('\n').slice(0, 6).join('\n')).passed, 'truncated program accepted');
  });
}

console.log(`\n${passed}/${total} Interview Vault checks passed${python ? '' : ' (python execution skipped)'}.`);
console.log('Note: C, C++ and Java items are hand-traced and structurally checked only (no compiler available here).');
if (failures.length) {
  console.error(`\n${failures.length} FAILED:\n- ${failures.join('\n- ')}`);
  process.exit(1);
}
