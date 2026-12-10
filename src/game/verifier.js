// verifier.js — Token-based solution verifier for HUNT (C, C++, Java, Python)
//
// Why this exists: the original check compared the player's text against one canonical
// solution after stripping '#...' and '//...' (which also deleted '#include' lines and
// mangled string literals). Any harmless variation failed. This module instead:
//   1. tokenizes source (strings/comments/preprocessor aware, whitespace-insensitive),
//   2. diffs buggyCode -> correctCode into "fix hunks",
//   3. accepts any submission that applies every hunk, removes the original defect,
//      stays structurally valid, and still contains >= 90% of the reference program.
// An exact token match with the reference (or any `altSolutions` entry) always passes.

const MAX_SOURCE_CHARS = 64 * 1024;
const MIN_RETENTION = 0.9;
const CONTEXT_TOKENS = 2;

const PY_BLOCK_KEYWORDS = new Set([
  'if', 'elif', 'else', 'for', 'while', 'def', 'class', 'try', 'except', 'finally', 'with'
]);

const OPERATORS = [
  '>>>=', '<<=', '>>=', '>>>', '...', '->*', '<=>',
  '::', '->', '++', '--', '<<', '>>', '<=', '>=', '==', '!=', '&&', '||',
  '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '**', '//', ':='
];

export function normalizeLang(language) {
  const l = String(language || 'c').toLowerCase();
  if (l === 'c++') return 'cpp';
  return l;
}

/**
 * Split source into comparable tokens.
 * @returns {{ tokens: string[], errors: string[] }}
 */
export function tokenize(source, language) {
  const lang = normalizeLang(language);
  const isPy = lang === 'python';
  const hasPreprocessor = lang === 'c' || lang === 'cpp';
  const src = String(source || '').replace(/\r\n?/g, '\n');
  const tokens = [];
  const errors = [];
  const n = src.length;
  let i = 0;
  let depth = 0; // bracket depth (python newline handling)
  let atLineStart = true;

  const pushNewline = () => {
    if (!isPy || depth > 0) return;
    if (tokens.length && tokens[tokens.length - 1] !== '\n') tokens.push('\n');
  };

  while (i < n) {
    const ch = src[i];

    if (ch === '\n') {
      pushNewline();
      atLineStart = true;
      i++;
      continue;
    }

    if (ch === ' ' || ch === '\t' || ch === '\f' || ch === '\v') {
      if (atLineStart && isPy && depth === 0) {
        let width = 0;
        let j = i;
        while (j < n && (src[j] === ' ' || src[j] === '\t')) {
          width += src[j] === '\t' ? 4 : 1;
          j++;
        }
        // Blank or comment-only lines carry no indentation meaning
        if (j < n && src[j] !== '\n' && src[j] !== '#' && src[j] !== '\r') {
          tokens.push('⇥' + width);
        }
        atLineStart = false;
        i = j;
        continue;
      }
      i++;
      continue;
    }

    atLineStart = false;

    // Python line continuation
    if (isPy && ch === '\\' && src[i + 1] === '\n') { i += 2; continue; }

    // Comments
    if (isPy && ch === '#') {
      while (i < n && src[i] !== '\n') i++;
      continue;
    }
    if (!isPy && ch === '/' && src[i + 1] === '/') {
      while (i < n && src[i] !== '\n') i++;
      continue;
    }
    if (!isPy && ch === '/' && src[i + 1] === '*') {
      const end = src.indexOf('*/', i + 2);
      if (end === -1) { errors.push('Unterminated block comment'); i = n; } else { i = end + 2; }
      continue;
    }

    // Preprocessor directive (C / C++): the whole logical line is one token
    if (hasPreprocessor && ch === '#' && (tokens.length === 0 || prevIsLineBreakContext(src, i))) {
      let j = i;
      let text = '';
      while (j < n) {
        if (src[j] === '\\' && src[j + 1] === '\n') { j += 2; text += ' '; continue; }
        if (src[j] === '\n') break;
        text += src[j];
        j++;
      }
      text = text.replace(/\/\/.*$/, '').replace(/\/\*.*?\*\//g, ' ').replace(/\s+/g, ' ').trim();
      tokens.push('#' + text.slice(1).trim());
      i = j;
      continue;
    }

    // String / char literals (python triple-quoted and java text blocks included)
    if (ch === '"' || ch === "'") {
      const triple = src.substr(i, 3);
      if ((isPy || lang === 'java') && (triple === '"""' || (isPy && triple === "'''"))) {
        const end = src.indexOf(triple, i + 3);
        if (end === -1) { errors.push('Unterminated triple-quoted string'); tokens.push(triple + src.slice(i + 3)); i = n; }
        else { tokens.push(src.slice(i, end + 3)); i = end + 3; }
        continue;
      }
      let j = i + 1;
      let closed = false;
      while (j < n && src[j] !== '\n') {
        if (src[j] === '\\') { j += 2; continue; }
        if (src[j] === ch) { closed = true; j++; break; }
        j++;
      }
      if (!closed) {
        errors.push('Unterminated string literal');
        tokens.push(src.slice(i, Math.min(j, n)));
      } else {
        let lit = src.slice(i, j);
        // In Python 'x' and "x" are identical
        if (isPy && ch === "'" && !lit.slice(1, -1).includes('"')) lit = '"' + lit.slice(1, -1) + '"';
        tokens.push(lit);
      }
      i = Math.min(j, n);
      continue;
    }

    // Identifiers / keywords
    if (/[A-Za-z_$]/.test(ch)) {
      let j = i + 1;
      while (j < n && /[\w$]/.test(src[j])) j++;
      tokens.push(src.slice(i, j));
      i = j;
      continue;
    }

    // Numbers
    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(src[i + 1] || ''))) {
      let j = i + 1;
      while (j < n && /[0-9A-Za-z_.]/.test(src[j])) {
        if ((src[j] === 'e' || src[j] === 'E') && (src[j + 1] === '+' || src[j + 1] === '-')) j++;
        j++;
      }
      tokens.push(src.slice(i, j));
      i = j;
      continue;
    }

    // Operators and punctuation
    let matched = null;
    for (const op of OPERATORS) {
      if (src.startsWith(op, i)) { matched = op; break; }
    }
    const tok = matched || ch;
    if (tok === '(' || tok === '[' || tok === '{') depth++;
    if (tok === ')' || tok === ']' || tok === '}') depth = Math.max(0, depth - 1);
    tokens.push(tok);
    i += tok.length;
  }

  while (tokens.length && tokens[tokens.length - 1] === '\n') tokens.pop();
  return { tokens, errors };
}

// ---------------------------------------------------------------- equivalent forms
//
// Before any comparison, token streams are rewritten into one canonical spelling for constructs that mean the same
// thing, so a fix is accepted however the player writes it. Both the reference and the submission go through the same
// rewrite, so only genuinely equivalent spellings meet:
//   increments      i++  ++i  i += 1  i = i + 1        (as a statement or a for-loop update)   -> i += 1
//   null checks     p == nullptr  NULL == p  !p         (C/C++)                               -> p == NULL
//                   Objects.isNull(o)  null == o        (Java)                                -> o == null
//   string equals   s != null && s.equals("v")          (Java)                                -> "v".equals(s)
//   loop bounds     i <= n - 1  -> i < n,   i < n + 1  -> i <= n
//   negation        !(a == b)  -> a != b,   !(a != b)  -> a == b
//   parentheses     return (x);  ((cond))  and Python  if (cond):  lose the redundant pair

const NOT_OPERAND = new Set([
  'return', 'if', 'else', 'elif', 'for', 'while', 'do', 'switch', 'case', 'new', 'delete', 'sizeof', 'not', 'and', 'or',
  'in', 'is', 'def', 'class', 'lambda', 'throw', 'yield', 'typeof', 'instanceof', 'goto', 'break', 'continue', 'default'
]);
const isWord = t => typeof t === 'string' && /^[A-Za-z_$][\w$]*$/.test(t) && !NOT_OPERAND.has(t);
const isNumber = t => typeof t === 'string' && /^[0-9]/.test(t);
const isStringLit = t => typeof t === 'string' && (t[0] === '"' || t[0] === "'");
const isIndent = t => typeof t === 'string' && t[0] === '⇥';

/** End index (exclusive) of a simple operand starting at k: `a`, `3`, `a.b`, `p->len`, `v.size()`, `len(a)`; -1 if none. */
function operandEnd(t, k) {
  if (!(isWord(t[k]) || isNumber(t[k]))) return -1;
  let e = k + 1;
  while ((t[e] === '.' || t[e] === '->') && isWord(t[e + 1])) e += 2;
  if (t[e] === '(' && t[e + 1] === ')') e += 2;
  else if (t[e] === '(' && isWord(t[e + 1]) && t[e + 2] === ')') e += 3;
  return e;
}

function matchClose(t, k) {
  let depth = 0;
  for (let j = k; j < t.length; j++) {
    if (t[j] === '(' || t[j] === '[' || t[j] === '{') depth++;
    else if (t[j] === ')' || t[j] === ']' || t[j] === '}') { depth--; if (depth === 0) return t[j] === ')' ? j : -1; }
  }
  return -1;
}

function hasTopLevelComma(t, from, to) {
  let depth = 0;
  for (let j = from; j < to; j++) {
    if (t[j] === '(' || t[j] === '[' || t[j] === '{') depth++;
    else if (t[j] === ')' || t[j] === ']' || t[j] === '}') depth--;
    else if (t[j] === ',' && depth === 0) return true;
  }
  return false;
}

function dropRedundantParens(t, lang) {
  const drop = new Set();
  const isPy = lang === 'python';
  for (let k = 0; k < t.length; k++) {
    if (t[k] !== '(' || drop.has(k)) continue;
    const close = matchClose(t, k);
    if (close < 0 || close === k + 1) continue;
    const prev = t[k - 1];
    const after = t[close + 1];
    const innerComma = hasTopLevelComma(t, k + 1, close);
    // return (expr);   return (expr)<newline>
    if (prev === 'return' && !innerComma && (after === ';' || after === '\n' || after === undefined)) { drop.add(k); drop.add(close); continue; }
    // Python: if (cond):  while (cond):  elif (cond):
    if (isPy && (prev === 'if' || prev === 'while' || prev === 'elif') && after === ':' && !innerComma) { drop.add(k); drop.add(close); continue; }
    // ((expr)) -> (expr)
    if (t[k + 1] === '(' && matchClose(t, k + 1) === close - 1) { drop.add(k + 1); drop.add(close - 1); }
  }
  return drop.size ? t.filter((_, i) => !drop.has(i)) : t;
}

const STMT_PREV = new Set([';', '{', '}', ')', ':', '\n', 'else', 'do']);
const STMT_NEXT = new Set([';', ')', '\n']);
const COND_PREV = new Set(['(', ';', '&&', '||', 'and', 'or', 'return', '=', ',', '?', '\n', ':']);
const COND_NEXT = new Set([';', ')', '&&', '||', 'and', 'or', '\n', ':', '?', ',']);

/** Rewrite equivalent spellings into one canonical token sequence (see the table above). */
export function canonicalize(tokens, language) {
  const lang = normalizeLang(language);
  const t = dropRedundantParens(tokens, lang);
  const cFamily = lang === 'c' || lang === 'cpp';
  const out = [];
  const stmtPrev = p => p === undefined || STMT_PREV.has(p) || isIndent(p);
  const stmtNext = n => n === undefined || STMT_NEXT.has(n);
  const condPrev = p => p === undefined || COND_PREV.has(p) || isIndent(p) || p === 'if' || p === 'while';
  const condNext = n => n === undefined || COND_NEXT.has(n);

  let k = 0;
  while (k < t.length) {
    const prev = out[out.length - 1];
    const a = t[k], b = t[k + 1], c = t[k + 2];

    // ---- increments / decrements as statements
    if (stmtPrev(prev)) {
      if (isWord(a) && (b === '++' || b === '--') && stmtNext(c)) { out.push(a, b === '++' ? '+=' : '-=', '1'); k += 2; continue; }
      if ((a === '++' || a === '--') && isWord(b) && stmtNext(c)) { out.push(b, a === '++' ? '+=' : '-=', '1'); k += 2; continue; }
      if (isWord(a) && b === '=' && c === a && (t[k + 3] === '+' || t[k + 3] === '-') && t[k + 4] === '1' && stmtNext(t[k + 5])) {
        out.push(a, t[k + 3] + '=', '1'); k += 5; continue;
      }
      if (isWord(a) && b === '=' && c === '1' && t[k + 3] === '+' && t[k + 4] === a && stmtNext(t[k + 5])) {
        out.push(a, '+=', '1'); k += 5; continue;
      }
    }

    // ---- null checks
    if (cFamily) {
      if (a === 'nullptr' && (prev === '==' || prev === '!=')) { out.push('NULL'); k += 1; continue; }
      if ((a === 'NULL' || a === 'nullptr') && (b === '==' || b === '!=') && isWord(c) && !['.', '->', '(', '['].includes(t[k + 3])) {
        out.push(c, b, 'NULL'); k += 3; continue;
      }
      if (a === '!' && isWord(b) && !['.', '->', '(', '['].includes(c) && condPrev(prev) && condNext(c)) {
        out.push(b, '==', 'NULL'); k += 2; continue;
      }
    }
    if (lang === 'java') {
      if (a === 'Objects' && b === '.' && (c === 'isNull' || c === 'nonNull') && t[k + 3] === '(' && isWord(t[k + 4]) && t[k + 5] === ')') {
        out.push(t[k + 4], c === 'isNull' ? '==' : '!=', 'null'); k += 6; continue;
      }
      if (a === 'null' && (b === '==' || b === '!=') && isWord(c) && !['.', '('].includes(t[k + 3])) { out.push(c, b, 'null'); k += 3; continue; }
      // s != null && s.equals("v")  ->  "v".equals(s)
      if (isWord(a) && b === '!=' && c === 'null' && t[k + 3] === '&&' && t[k + 4] === a && t[k + 5] === '.' &&
          t[k + 6] === 'equals' && t[k + 7] === '(' && isStringLit(t[k + 8]) && t[k + 9] === ')') {
        out.push(t[k + 8], '.', 'equals', '(', a, ')'); k += 10; continue;
      }
      if (a === 'null' && b === '!=' && isWord(c) && t[k + 3] === '&&' && t[k + 4] === c && t[k + 5] === '.' &&
          t[k + 6] === 'equals' && t[k + 7] === '(' && isStringLit(t[k + 8]) && t[k + 9] === ')') {
        out.push(t[k + 8], '.', 'equals', '(', c, ')'); k += 10; continue;
      }
    }

    // ---- !(a == b) -> a != b
    if (a === '!' && b === '(' && lang !== 'python') {
      const lEnd = operandEnd(t, k + 2);
      const op = t[lEnd];
      if (lEnd > 0 && (op === '==' || op === '!=')) {
        const rStart = lEnd + 1;
        const rEnd = isStringLit(t[rStart]) ? rStart + 1 : operandEnd(t, rStart);
        if (rEnd > 0 && t[rEnd] === ')') {
          out.push(...t.slice(k + 2, lEnd), op === '==' ? '!=' : '==', ...t.slice(rStart, rEnd));
          k = rEnd + 1;
          continue;
        }
      }
    }

    // ---- loop bounds: i <= n - 1  ->  i < n ;  i < n + 1  ->  i <= n
    if (condPrev(prev)) {
      const lEnd = operandEnd(t, k);
      const op = lEnd > 0 ? t[lEnd] : null;
      if (op === '<=' || op === '<') {
        const rEnd = operandEnd(t, lEnd + 1);
        if (rEnd > 0 && t[rEnd + 1] === '1' && condNext(t[rEnd + 2]) &&
            ((op === '<=' && t[rEnd] === '-') || (op === '<' && t[rEnd] === '+'))) {
          out.push(...t.slice(k, lEnd), op === '<=' ? '<' : '<=', ...t.slice(lEnd + 1, rEnd));
          k = rEnd + 2;
          continue;
        }
      }
    }

    out.push(a);
    k += 1;
  }
  return out;
}

/** Tokens in canonical form, as every comparison in this module sees them. */
export function canonicalTokens(source, language) {
  return canonicalize(tokenize(source, language).tokens, language);
}

function prevIsLineBreakContext(src, idx) {
  for (let k = idx - 1; k >= 0; k--) {
    const c = src[k];
    if (c === '\n') return true;
    if (c !== ' ' && c !== '\t') return false;
  }
  return true;
}

/**
 * Structural validity: balanced brackets, terminated strings, python block headers end in ':'
 */
export function checkStructure(tokens, errors, language) {
  const problems = [...errors];
  const stack = [];
  // null-prototype lookup: an identifier such as `toString` or `constructor` must not look like a closing bracket
  const pairs = Object.assign(Object.create(null), { ')': '(', ']': '[', '}': '{' });
  for (const t of tokens) {
    if (t === '(' || t === '[' || t === '{') stack.push(t);
    else if (pairs[t]) {
      if (stack.pop() !== pairs[t]) { problems.push(`Unmatched '${t}'`); break; }
    }
  }
  if (stack.length) problems.push(`Unclosed '${stack[stack.length - 1]}'`);

  if (normalizeLang(language) === 'python') {
    let line = [];
    const flush = () => {
      const words = line.filter(t => !t.startsWith('⇥'));
      if (words.length && PY_BLOCK_KEYWORDS.has(words[0])) {
        const isOneLiner = words.length > 1 && words[words.length - 1] !== ':' && words.includes(':');
        if (words[words.length - 1] !== ':' && !isOneLiner) {
          problems.push(`Block header '${words[0]}' is missing its ':'`);
        }
      }
      line = [];
    };
    for (const t of tokens) {
      if (t === '\n') flush(); else line.push(t);
    }
    flush();
  }
  return problems;
}

/** Longest-common-subsequence alignment returning edit hunks (buggy -> correct). */
function diffHunks(a, b) {
  const n = a.length;
  const m = b.length;
  const w = m + 1;
  const dp = new Uint32Array((n + 1) * w);
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i * w + j] = a[i] === b[j]
        ? dp[(i + 1) * w + j + 1] + 1
        : Math.max(dp[(i + 1) * w + j], dp[i * w + j + 1]);
    }
  }
  const hunks = [];
  let i = 0;
  let j = 0;
  let cur = null;
  const close = () => { if (cur) { hunks.push(cur); cur = null; } };
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) { close(); i++; j++; continue; }
    if (!cur) cur = { aStart: i, aEnd: i, bStart: j, bEnd: j };
    if (j < m && (i === n || dp[i * w + j + 1] >= dp[(i + 1) * w + j])) { j++; cur.bEnd = j; }
    else { i++; cur.aEnd = i; }
  }
  close();
  return hunks;
}

function lcsLength(a, b) {
  if (!a.length || !b.length) return 0;
  let prev = new Uint32Array(b.length + 1);
  let next = new Uint32Array(b.length + 1);
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      next[j] = a[i - 1] === b[j - 1] ? prev[j - 1] + 1 : Math.max(prev[j], next[j - 1]);
    }
    [prev, next] = [next, prev];
  }
  return prev[b.length];
}

function containsSequence(haystack, needle) {
  if (!needle.length) return true;
  outer: for (let i = 0; i + needle.length <= haystack.length; i++) {
    for (let k = 0; k < needle.length; k++) {
      if (haystack[i + k] !== needle[k]) continue outer;
    }
    return true;
  }
  return false;
}

function sameTokens(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

function countOccurrences(haystack, needle) {
  if (!needle.length) return 0;
  let n = 0;
  for (let i = 0; i + needle.length <= haystack.length; i++) {
    let k = 0;
    while (k < needle.length && haystack[i + k] === needle[k]) k++;
    if (k === needle.length) n++;
  }
  return n;
}

const analysisCache = new WeakMap();

function analyse(challenge) {
  if (analysisCache.has(challenge)) return analysisCache.get(challenge);
  const lang = challenge.language;
  const buggy = canonicalTokens(challenge.buggyCode || challenge.initialCode || '', lang);
  const correct = canonicalTokens(challenge.correctCode || '', lang);
  const alts = (challenge.altSolutions || []).map(s => canonicalTokens(s, lang));
  const hunks = diffHunks(buggy, correct).map(h => {
    const left = buggy.slice(Math.max(0, h.aStart - CONTEXT_TOKENS), h.aStart);
    const right = buggy.slice(h.aEnd, h.aEnd + CONTEXT_TOKENS);
    const fixSeq = [...left, ...correct.slice(h.bStart, h.bEnd), ...right];
    const bugSeq = [...left, ...buggy.slice(h.aStart, h.aEnd), ...right];
    const bugIsLegitimateElsewhere = containsSequence(correct, bugSeq);
    return {
      fixSeq,
      bugSeq,
      checkBug: !sameTokens(fixSeq, bugSeq) && !bugIsLegitimateElsewhere,
      // how often each pattern occurs in the reference (used by strict, count-based verification)
      fixNeed: Math.max(1, countOccurrences(correct, fixSeq)),
      bugAllowed: countOccurrences(correct, bugSeq),
      differs: !sameTokens(fixSeq, bugSeq)
    };
  });
  const result = { buggy, correct, alts, hunks };
  analysisCache.set(challenge, result);
  return result;
}

/** Normalise program output for predict-the-output questions. */
export function normalizeOutput(text) {
  return String(text == null ? '' : text)
    .replace(/\r\n?/g, '\n')
    .trim()
    .replace(/^(["'`])([\s\S]*)\1$/, '$2')
    .replace(/\s*([,\[\]\(\)\{\}:])\s*/g, '$1')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

/**
 * Verify a submission. Never throws.
 * @returns {{ passed: boolean, checks: {id:string,label:string,passed:boolean,detail:string}[], summary: string }}
 */
export function verifySubmission(challenge, answer) {
  try {
    if (!challenge) return fail('No active challenge.');
    if (challenge.mode === 'predict-output') return verifyOutput(challenge, answer);
    return verifyCode(challenge, answer);
  } catch (err) {
    console.error('[HUNT Verifier]:', err);
    return fail('The verifier hit an unexpected error. Please try again.');
  }
}

function fail(message) {
  return {
    passed: false,
    summary: message,
    checks: [
      { id: 'structure', label: 'Structural integrity', passed: false, detail: message },
      { id: 'fix', label: 'Defect corrected', passed: false, detail: 'Not evaluated.' },
      { id: 'regression', label: 'No leftover bug pattern', passed: false, detail: 'Not evaluated.' }
    ]
  };
}

function verifyOutput(challenge, answer) {
  const given = normalizeOutput(answer);
  const expected = normalizeOutput(challenge.expectedOutput);
  const passed = given.length > 0 && given === expected;
  return {
    passed,
    summary: passed ? 'Output matches.' : (given ? 'Output does not match the expected result.' : 'Type the output you expect first.'),
    checks: [
      { id: 'structure', label: 'Answer provided', passed: given.length > 0, detail: given ? 'Answer received.' : 'The answer box is empty.' },
      { id: 'fix', label: 'Output matches expected stdout', passed, detail: passed ? 'Exact match.' : 'Trace the code line by line again.' },
      { id: 'regression', label: 'Whitespace & case tolerant compare', passed, detail: passed ? 'Verified.' : 'Check each value.' }
    ]
  };
}

export function verifyCode(challenge, userCode) {
  if (typeof userCode !== 'string' || !userCode.trim()) return fail('The editor is empty.');
  if (userCode.length > MAX_SOURCE_CHARS) return fail('Source exceeds the 64 KB sandbox limit.');

  const { correct, alts, hunks } = analyse(challenge);
  const raw = tokenize(userCode, challenge.language);
  const problems = checkStructure(raw.tokens, raw.errors, challenge.language);
  const tokens = canonicalize(raw.tokens, challenge.language);
  const structureOk = problems.length === 0;

  const exact = sameTokens(tokens, correct) || alts.some(a => sameTokens(tokens, a));
  if (exact) {
    return {
      passed: true,
      summary: 'All verification checks passed.',
      checks: [
        { id: 'structure', label: 'Structural integrity', passed: true, detail: 'Brackets, quotes and blocks are balanced.' },
        { id: 'fix', label: 'Defect corrected', passed: true, detail: 'Matches the reference fix.' },
        { id: 'regression', label: 'No leftover bug pattern', passed: true, detail: 'Original defect removed.' }
      ]
    };
  }

  // `strictCounts` (multi-bug bosses): a fix pattern that also occurs elsewhere in the reference must occur that
  // often in the submission, so repairing one of several look-alike places does not count for all of them.
  const strict = !!challenge.strictCounts;
  const missing = hunks.filter(h => strict
    ? countOccurrences(tokens, h.fixSeq) < h.fixNeed
    : !containsSequence(tokens, h.fixSeq));
  const fixOk = missing.length === 0;
  const leftover = hunks.filter(h => strict
    ? h.differs && countOccurrences(tokens, h.bugSeq) > h.bugAllowed
    : h.checkBug && containsSequence(tokens, h.bugSeq));
  const regressionOk = leftover.length === 0;
  const retention = correct.length ? lcsLength(tokens, correct) / correct.length : 1;
  const retentionOk = retention >= MIN_RETENTION;

  const passed = structureOk && fixOk && regressionOk && retentionOk;
  let summary = 'All verification checks passed.';
  if (!structureOk) summary = problems[0];
  else if (!fixOk) summary = 'The defect is not fixed yet.';
  else if (!regressionOk) summary = 'The original buggy code is still present.';
  else if (!retentionOk) summary = 'Too much of the original program was removed or rewritten.';

  return {
    passed,
    summary,
    checks: [
      {
        id: 'structure', label: 'Structural integrity', passed: structureOk,
        detail: structureOk ? 'Brackets, quotes and blocks are balanced.' : problems[0]
      },
      {
        id: 'fix', label: 'Defect corrected', passed: fixOk && retentionOk,
        detail: fixOk
          ? (retentionOk ? 'Required correction found.' : 'Fix found, but too much code was removed.')
          : `${missing.length} required correction${missing.length > 1 ? 's' : ''} still missing.`
      },
      {
        id: 'regression', label: 'No leftover bug pattern', passed: regressionOk,
        detail: regressionOk ? 'Original defect removed.' : 'The original faulty code is still there.'
      }
    ]
  };
}

/** Convenience boolean used by legacy callers. */
export function isSolutionCorrect(challenge, userCode) {
  return verifySubmission(challenge, userCode).passed;
}

/** Exposed for tests / tooling. */
export function describeFixHunks(challenge) {
  return analyse(challenge).hunks.map(h => ({
    fix: h.fixSeq.join(' '),
    bug: h.bugSeq.join(' ')
  }));
}

const regionCache = new WeakMap();
const groupCache = new WeakMap();

function countSequence(haystack, needle) {
  if (!needle.length) return 0;
  let n = 0;
  for (let i = 0; i + needle.length <= haystack.length; i++) {
    let k = 0;
    while (k < needle.length && haystack[i + k] === needle[k]) k++;
    if (k === needle.length) n++;
  }
  return n;
}

/**
 * The single contiguous token region where a one-bug variant differs from the reference: its position in the
 * reference (`from` .. `to`), the corrected and faulty tokens, and two tokens of context on each side.
 */
function analyseRegion(variant) {
  if (regionCache.has(variant)) return regionCache.get(variant);
  const a = canonicalTokens(variant.buggyCode, variant.language);
  const b = canonicalTokens(variant.correctCode, variant.language);
  let p = 0;
  while (p < a.length && p < b.length && a[p] === b[p]) p++;
  let s = 0;
  while (s < a.length - p && s < b.length - p && a[a.length - 1 - s] === b[b.length - 1 - s]) s++;
  const result = {
    reference: b,
    from: p,
    to: b.length - s,
    left: a.slice(Math.max(0, p - CONTEXT_TOKENS), p),
    right: a.slice(a.length - s, a.length - s + CONTEXT_TOKENS),
    wideLeft: a.slice(Math.max(0, p - 5), p),
    wideRight: a.slice(a.length - s, a.length - s + 5),
    fixCore: b.slice(p, b.length - s),
    bugCore: a.slice(p, a.length - s)
  };
  regionCache.set(variant, result);
  return result;
}

/**
 * Match patterns for every bug of an encounter. A fix is recognised by its corrected tokens plus two tokens of context
 * on each side. When ANOTHER bug sits inside one of those context windows the neighbour's own fix would change that
 * context, so the affected side is dropped for that bug. A pattern must occur at least as often as in the reference,
 * because short fixes can legitimately appear in several places.
 */
function analyseGroup(variants) {
  if (groupCache.has(variants)) return groupCache.get(variants);
  const regions = variants.map(analyseRegion);
  const list = regions.map((r, i) => {
    const near = (lo, hi) => regions.some((o, j) => j !== i && o.from <= hi && o.to >= lo);
    const leftNear = near(r.from - CONTEXT_TOKENS, r.from) && regions.some((o, j) => j !== i && o.from <= r.from && o.to >= r.from - CONTEXT_TOKENS);
    const rightNear = regions.some((o, j) => j !== i && o.to >= r.to && o.from <= r.to + CONTEXT_TOKENS);
    const patterns = [[...r.left, ...r.fixCore, ...r.right]];
    if (leftNear && r.fixCore.length >= 1) patterns.push([...r.fixCore, ...r.right]);
    if (rightNear && r.fixCore.length >= 1) patterns.push([...r.left, ...r.fixCore]);
    if (leftNear && rightNear && r.fixCore.length >= 2) patterns.push([...r.fixCore]);
    const bugSeq = [...r.left, ...r.bugCore, ...r.right];
    const wideSeq = [...r.wideLeft, ...r.bugCore, ...r.wideRight];
    return {
      wideSeq,
      wideAllowed: countSequence(r.reference, wideSeq),
      patterns: patterns.map(seq => ({ seq, need: Math.max(1, countSequence(r.reference, seq)) })),
      bugSeq,
      bugAllowed: countSequence(r.reference, bugSeq),
      checkBug: r.bugCore.length >= 1
    };
  });
  groupCache.set(variants, list);
  return list;
}

/**
 * Per-bug progress for multi-bug encounters. `variants` holds one challenge per bug (the reference program with only
 * that bug applied). A bug counts as repaired when its corrected token sequence is present in the player's code and
 * its original faulty sequence has disappeared. One boolean per bug, in order.
 */
export function bugFixStates(variants, userCode) {
  if (!Array.isArray(variants) || !variants.length) return [];
  if (typeof userCode !== 'string' || userCode.length > MAX_SOURCE_CHARS) return variants.map(() => false);
  const tokens = canonicalTokens(userCode, variants[0].language);
  return analyseGroup(variants).map(({ patterns, bugSeq, bugAllowed, checkBug, wideSeq, wideAllowed }) => {
    const fixed = patterns.some(({ seq, need }) => countSequence(tokens, seq) >= need);
    return fixed && countSequence(tokens, wideSeq) <= wideAllowed && (!checkBug || countSequence(tokens, bugSeq) <= bugAllowed);
  });
}
