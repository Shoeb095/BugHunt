// codeiq-tests.js — every Code IQ Arena activity must render completely (no blank cards) and be gradable.
// Plain script, no test runner: `node scripts/codeiq-tests.js`.
import assert from 'node:assert';
import { spawnSync } from 'node:child_process';
import { codeIqCategories, getAllCodeIqItems, getCodeIqByCategory, validateCodeIqItem } from '../src/data/codeiq-data.js';

console.log('--- RUNNING CODE IQ ARENA SUITE ---\n');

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

const items = getAllCodeIqItems();
const LANGS = ['c', 'cpp', 'java', 'python'];
const TYPES = ['predict', 'find-line', 'missing-code', 'data-type', 'order-code', 'quiz'];
const nonEmpty = v => typeof v === 'string' && v.trim().length > 0;

test('at least 24 activities, unique ids', () => {
  assert.ok(items.length >= 24, `only ${items.length} items`);
  assert.strictEqual(new Set(items.map(i => i.id)).size, items.length, 'duplicate ids');
});

test('6+ activities per language, evenly spread', () => {
  const counts = LANGS.map(l => items.filter(i => i.language === l).length);
  counts.forEach((n, i) => assert.ok(n >= 6, `${LANGS[i]} has only ${n}`));
  assert.ok(Math.max(...counts) - Math.min(...counts) <= 1, `uneven spread ${counts.join('/')}`);
});

test('every activity tab is populated and spread across all four languages', () => {
  for (const type of TYPES) {
    const inType = getCodeIqByCategory(type);
    assert.ok(inType.length >= 4, `${type} has only ${inType.length}`);
    assert.deepStrictEqual([...new Set(inType.map(i => i.language))].sort(), [...LANGS].sort(), `${type} misses a language`);
  }
  assert.strictEqual(getCodeIqByCategory('all').length, items.length);
  const tabIds = codeIqCategories.map(c => c.id);
  for (const type of TYPES) assert.ok(tabIds.includes(type), `no tab for ${type}`);
});

for (const item of items) {
  test(`${item.id} (${item.type}/${item.language}): complete and gradable`, () => {
    assert.deepStrictEqual(validateCodeIqItem(item), []);
    assert.ok(nonEmpty(item.title) && nonEmpty(item.prompt) && nonEmpty(item.hint) && nonEmpty(item.explanation));
    assert.ok(TYPES.includes(item.type), `unknown type ${item.type}`);
  });

  test(`${item.id}: type-specific content is present`, () => {
    switch (item.type) {
      case 'predict':
        assert.ok(nonEmpty(item.code), 'empty code');
        assert.ok(item.code.split('\n').length >= 3, 'code too short to be a snippet');
        assert.ok(item.options.length >= 3 && item.options.every(nonEmpty));
        assert.ok(item.correctIndex >= 0 && item.correctIndex < item.options.length);
        break;
      case 'missing-code':
        assert.ok(item.codeTemplate.includes('_____'), 'no blank');
        assert.ok(item.options.every(nonEmpty));
        assert.ok(item.options[item.correctIndex], 'correct option missing');
        break;
      case 'data-type':
      case 'quiz':
        assert.ok(nonEmpty(item.question), 'empty question');
        assert.ok(item.options.every(nonEmpty));
        assert.ok(item.options[item.correctIndex], 'correct option missing');
        break;
      case 'find-line': {
        assert.ok(item.lines.length >= 3 && item.lines.every(l => nonEmpty(l.text)), 'empty lines');
        const bad = item.lines.find(l => l.line === item.incorrectLineNumber);
        assert.ok(bad, 'incorrect line is not in the listing');
        break;
      }
      case 'order-code': {
        const ids = item.blocks.map(b => b.id);
        assert.ok(item.blocks.length >= 4 && item.blocks.every(b => nonEmpty(b.text)), 'bad blocks');
        assert.deepStrictEqual([...item.correctOrder].sort(), [...ids].sort(), 'correctOrder is not a permutation of the blocks');
        break;
      }
    }
  });
}

test('answers are not all in the same position', () => {
  const withOptions = items.filter(i => Array.isArray(i.options));
  const positions = new Set(withOptions.map(i => i.correctIndex));
  assert.ok(positions.size >= 3, `correct answers only use positions ${[...positions].join(',')}`);
});

test('the two reported cards are repaired', () => {
  const pointer = items.find(i => i.title === 'Pointer Address Arithmetic Trap');
  assert.ok(pointer && pointer.type === 'find-line' && pointer.lines.length >= 5, 'pointer card missing or empty');
  assert.strictEqual(pointer.lines.find(l => l.line === pointer.incorrectLineNumber).text.trim(), 'int *p = count;');
  const search = items.find(i => i.title === 'Linear Search Function in C');
  assert.ok(search && search.type === 'order-code' && search.blocks.length >= 5, 'linear search card missing or empty');
  assert.strictEqual(search.language, 'c');
});

test('validator rejects blank cards', () => {
  const blank = [
    { id: 'x', type: 'predict', title: 't', language: 'c', points: 5, prompt: 'p', hint: 'h', explanation: 'e', code: '', options: ['a', 'b', 'c'], correctIndex: 0 },
    { id: 'x', type: 'predict', title: 't', language: 'c', points: 5, prompt: 'p', hint: 'h', explanation: 'e', code: 'a\nb\nc', options: [], correctIndex: 0 },
    { id: 'x', type: 'quiz', title: 't', language: 'c', points: 5, prompt: 'p', hint: 'h', explanation: 'e', question: 'q', options: ['a', 'b', 'c'], correctIndex: 7 },
    { id: 'x', type: 'find-line', title: 't', language: 'c', points: 5, prompt: 'p', hint: 'h', explanation: 'e', lines: [], incorrectLineNumber: 1 },
    { id: 'x', type: 'order-code', title: 't', language: 'c', points: 5, prompt: 'p', hint: 'h', explanation: 'e', blocks: [], correctOrder: [] },
    { id: 'x', type: 'missing-code', title: 't', language: 'c', points: 5, prompt: 'p', hint: 'h', explanation: 'e', codeTemplate: 'no blank here', options: ['a', 'b', 'c'], correctIndex: 0 }
  ];
  blank.forEach((b, i) => assert.ok(validateCodeIqItem(b).length > 0, `blank card #${i} was accepted`));
});

// ---------- run the Python "predict" snippets and compare to the marked answer ----------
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
  for (const item of items.filter(i => i.type === 'predict' && i.language === 'python')) {
    test(`${item.id}: python really prints the marked answer`, () => {
      const r = spawnSync(python, ['-I', '-c', item.code], { encoding: 'utf8', timeout: 4000, env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
      assert.strictEqual(r.status, 0, `python failed: ${r.stderr}`);
      assert.strictEqual(r.stdout.replace(/\r\n/g, '\n').trim(), item.options[item.correctIndex]);
    });
  }
  for (const item of items.filter(i => i.type === 'find-line' && i.language === 'python')) {
    test(`${item.id}: python really fails on the marked line`, () => {
      const r = spawnSync(python, ['-I', '-c', item.lines.map(l => l.text).join('\n')], { encoding: 'utf8', timeout: 4000 });
      assert.notStrictEqual(r.status, 0, 'script did not fail');
      assert.ok(new RegExp(`line ${item.incorrectLineNumber}\\b`).test(r.stderr), `traceback does not point at line ${item.incorrectLineNumber}: ${r.stderr}`);
    });
  }
  for (const item of items.filter(i => i.type === 'order-code' && i.language === 'python')) {
    test(`${item.id}: python arrangement compiles in the right order`, () => {
      const byId = Object.fromEntries(item.blocks.map(b => [b.id, b.text]));
      const code = item.correctOrder.map(id => byId[id]).join('\n') + '\nprint(largest([3, 9, 2]))';
      const r = spawnSync(python, ['-I', '-c', code], { encoding: 'utf8', timeout: 4000 });
      assert.strictEqual(r.status, 0, r.stderr);
      assert.strictEqual(r.stdout.trim(), '9');
    });
  }
}

console.log(`\n${passed}/${total} Code IQ checks passed.`);
if (failures.length) {
  console.error(`\n${failures.length} FAILED:\n- ${failures.join('\n- ')}`);
  process.exit(1);
}
