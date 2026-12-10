// recall.js: answer checking for Interview Vault "Active Recall (Type-In)".
//
// Big-O answers are compared in a canonical form, so O(n^2), o(n²), O(n * n), O(n**2) and plain "n^2" are one answer,
// as are O(log n), O(logn), O(log(n)) and O(log2 n). Output answers are compared exactly, except that whitespace runs
// (spaces, tabs and line breaks) count as one space and one pair of surrounding quotes is ignored. Case and every digit
// matter, so 0.30 and 0.3 are different answers: precision is part of the question.

/** Canonical form of a Big-O answer, e.g. "O(n log n)" -> "o(nlogn)". */
export function normalizeComplexity(text) {
  let t = String(text == null ? '' : text).trim().toLowerCase()
    .replace(/²/g, '^2').replace(/³/g, '^3').replace(/ⁿ/g, '^n')
    .replace(/[×·]/g, '*')
    .replace(/\*\*/g, '^')
    .replace(/\s+/g, '');
  t = t.replace(/^(big-?o|theta|θ)/, 'o');
  let inner = /^o\((.*)\)$/.test(t) ? t.slice(2, -1) : t.replace(/^o(?=\()/, '');
  if (/^\(.*\)$/.test(inner)) inner = inner.slice(1, -1);
  inner = inner
    .replace(/log_?2/g, 'log').replace(/\blg/g, 'log').replace(/\bln/g, 'log')
    .replace(/log\(([a-z0-9^]+)\)/g, 'log$1')
    .replace(/\^\(([a-z0-9]+)\)/g, '^$1')
    .replace(/logn\*n(?![a-z^])/g, 'nlogn').replace(/(?<![a-z])n\*logn/g, 'nlogn')
    .replace(/(?<![a-z])n\*n\*n(?![a-z^])/g, 'n^3').replace(/(?<![a-z])n\*n(?![a-z^])/g, 'n^2')
    .replace(/\*/g, '')
    .replace(/\^1(?![0-9])/g, '');
  return `o(${inner})`;
}

/** Output answers: whitespace runs become one space, one pair of surrounding quotes is dropped. Case is kept. */
export function normalizeOutputAnswer(text) {
  let t = String(text == null ? '' : text).replace(/\r\n?/g, '\n').trim();
  if (t.length >= 2 && /^(["'`]).*\1$/s.test(t)) t = t.slice(1, -1).trim();
  return t.replace(/\s+/g, ' ');
}

const numbers = s => (s.match(/-?\d+(?:\.\d+)?(?:e[-+]?\d+)?/gi) || []).map(Number);

/**
 * Check a typed answer. Returns { empty, correct, hint } where `hint` (wrong answers only) explains a near miss
 * without giving the answer away.
 */
export function checkRecallAnswer(item, typed) {
  const raw = String(typed == null ? '' : typed);
  if (!raw.trim()) return { empty: true, correct: false, hint: '' };
  const accepted = [item.answer, ...(item.accept || [])];

  if (item.answerType === 'complexity') {
    const mine = normalizeComplexity(raw);
    const correct = accepted.some(a => normalizeComplexity(a) === mine);
    return { empty: false, correct, hint: correct ? '' : 'Count how many times the innermost statement runs as n doubles, then name that growth class.' };
  }

  const mine = normalizeOutputAnswer(raw);
  const correct = accepted.some(a => normalizeOutputAnswer(a) === mine);
  let hint = '';
  if (!correct) {
    const want = normalizeOutputAnswer(item.answer);
    const a = numbers(mine);
    const b = numbers(want);
    if (mine.toLowerCase() === want.toLowerCase()) hint = 'Very close: check upper and lower case. Output is case-sensitive.';
    else if (a.length && a.length === b.length && a.every((x, i) => x === b[i])) hint = 'The values are right but the formatting is not: count the digits after the decimal point exactly as the program prints them.';
    else if (mine.replace(/\s+/g, '') === want.replace(/\s+/g, '')) hint = 'The characters are right; check where the separating spaces go.';
  }
  return { empty: false, correct, hint };
}

/** The tap-to-insert chips shown under the answer box. */
export const RECALL_CHIPS = ['O(', 'log n', 'n^2', 'n log n', '1', 'n', ')'];
