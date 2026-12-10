// alternatives.js: the "Also valid alternatives" list shown next to a revealed solution.
//
// Every entry is PROVEN accepted: a candidate is built by rewriting one line of the reference fix (or taken from the
// challenge's own altSolutions), and it is listed only if verifySubmission() passes it. Nothing here is shown that the
// checker would then reject.
import { verifySubmission } from './verifier.js';

const SIMPLE = String.raw`[A-Za-z_]\w*(?:(?:\.|->)[A-Za-z_]\w*)*(?:\(\))?`;

/** Line rewriters: each returns [newLine, note] pairs for one fixed line of the reference. */
const REWRITERS = [
  {
    langs: ['c', 'cpp', 'java'],
    make(line) {
      const m = /(^|[;\s(])([A-Za-z_]\w*)\+\+(?=\s*[;)])/.exec(line);
      if (!m) return [];
      const v = m[2];
      const at = m.index + m[1].length;
      const swap = rep => line.slice(0, at) + rep + line.slice(at + v.length + 2);
      const note = `${v}++, ++${v}, ${v} += 1 and ${v} = ${v} + 1 all add one here; the checker treats them as the same fix.`;
      return [[swap(`++${v}`), note], [swap(`${v} += 1`), note], [swap(`${v} = ${v} + 1`), note]];
    }
  },
  {
    langs: ['c', 'cpp', 'java', 'python'],
    make(line, lang) {
      const m = /(^|[;\s(])([A-Za-z_]\w*) \+= 1(?=\s*[;)]|\s*$)/.exec(line);
      if (!m) return [];
      const v = m[2];
      const at = m.index + m[1].length;
      const swap = rep => line.slice(0, at) + rep + line.slice(at + v.length + 5);
      const note = 'Adding one with += 1, = x + 1' + (lang === 'python' ? '' : ' or ++') + ' is the same fix.';
      return lang === 'python' ? [[swap(`${v} = ${v} + 1`), note]] : [[swap(`${v}++`), note], [swap(`${v} = ${v} + 1`), note]];
    }
  },
  {
    langs: ['c', 'cpp', 'java', 'python'],
    make(line) {
      const re = new RegExp(String.raw`(\b${SIMPLE}) < (${SIMPLE})(?=\s*(;|\)|:|&&|\|\||and\b|or\b))`);
      const m = re.exec(line);
      if (!m) return [];
      return [[line.replace(m[0], `${m[1]} <= ${m[2]} - 1`), `For whole numbers, ${m[1]} < ${m[2]} and ${m[1]} <= ${m[2]} - 1 are the same bound.`]];
    }
  },
  {
    langs: ['c', 'cpp', 'java', 'python'],
    make(line) {
      const re = new RegExp(String.raw`(\b${SIMPLE}) <= (${SIMPLE}) - 1(?=\s*(;|\)|:|&&|\|\|))`);
      const m = re.exec(line);
      if (!m) return [];
      return [[line.replace(m[0], `${m[1]} < ${m[2]}`), `${m[1]} <= ${m[2]} - 1 can also be written ${m[1]} < ${m[2]}.`]];
    }
  },
  {
    langs: ['c', 'cpp'],
    make(line, lang) {
      const m = /\b([A-Za-z_]\w*) == (NULL|nullptr)\b/.exec(line);
      if (!m) return [];
      const outs = [[line.replace(m[0], `!${m[1]}`), `!${m[1]} is true exactly when ${m[1]} is a null pointer.`]];
      if (lang === 'cpp') outs.push([line.replace(m[0], `${m[1]} == ${m[2] === 'NULL' ? 'nullptr' : 'NULL'}`), 'NULL and nullptr compare the same way against a pointer.']);
      return outs;
    }
  },
  {
    langs: ['cpp'],
    make(line) {
      const m = /\b([A-Za-z_]\w*) != (NULL|nullptr)\b/.exec(line);
      if (!m) return [];
      return [[line.replace(m[0], `${m[1]} != ${m[2] === 'NULL' ? 'nullptr' : 'NULL'}`), 'NULL and nullptr compare the same way against a pointer.']];
    }
  },
  {
    langs: ['java'],
    make(line) {
      const m = /("(?:[^"\\]|\\.)*")\.equals\(([A-Za-z_]\w*)\)/.exec(line);
      if (!m) return [];
      return [[line.replace(m[0], `${m[2]} != null && ${m[2]}.equals(${m[1]})`), `Checking ${m[2]} != null first is as null-safe as calling equals on the literal.`]];
    }
  },
  {
    langs: ['c', 'cpp', 'java'],
    make(line) {
      const re = new RegExp(String.raw`(\b${SIMPLE}) != (${SIMPLE}|\d+|'[^']*')(?=\s*(\)|;|&&|\|\|))`);
      const m = re.exec(line);
      if (!m || /\b(null|NULL|nullptr)\b/.test(m[0])) return [];
      return [[line.replace(m[0], `!(${m[1]} == ${m[2]})`), `!(${m[1]} == ${m[2]}) and ${m[1]} != ${m[2]} are the same test.`]];
    }
  }
];

function lineSet(code) {
  return new Set(String(code || '').replace(/\r\n?/g, '\n').split('\n').map(l => l.trim()).filter(Boolean));
}

/**
 * Accepted alternatives to the reference fix: [{ code, replaces, note }], at most `limit`.
 * `code` is the alternative line(s), `replaces` the reference line(s) it stands in for.
 */
export function solutionAlternatives(challenge, limit = 4) {
  if (!challenge || !challenge.correctCode || challenge.mode === 'predict-output') return [];
  const lang = String(challenge.language || 'c').toLowerCase() === 'c++' ? 'cpp' : String(challenge.language || 'c').toLowerCase();
  const correct = String(challenge.correctCode).replace(/\r\n?/g, '\n');
  const buggyLines = lineSet(challenge.buggyCode);
  const fixLines = correct.split('\n').filter(l => l.trim() && !buggyLines.has(l.trim()));
  const found = [];
  const seen = new Set();
  const add = (code, replaces, note) => {
    const key = code.trim();
    if (!key || seen.has(key) || found.length >= limit) return;
    seen.add(key);
    found.push({ code: key, replaces: replaces.trim(), note });
  };

  // 1. alternatives the content author listed
  for (const alt of challenge.altSolutions || []) {
    const refLines = lineSet(correct);
    const changed = String(alt).replace(/\r\n?/g, '\n').split('\n').filter(l => l.trim() && !refLines.has(l.trim()));
    const altLines = lineSet(alt);
    const replaced = correct.split('\n').filter(l => l.trim() && !altLines.has(l.trim()));
    if (changed.length && changed.length <= 4 && verifySubmission(challenge, alt).passed) {
      add(changed.map(l => l.trim()).join('\n'), replaced.map(l => l.trim()).join('\n'), 'Another way to write the fix. The checker accepts it too.');
    }
  }

  // 2. equivalent spellings of each fixed line, kept only if the checker accepts them
  for (const line of fixLines) {
    for (const rw of REWRITERS) {
      if (!rw.langs.includes(lang)) continue;
      for (const [newLine, note] of rw.make(line, lang)) {
        if (newLine === line || found.length >= limit) continue;
        const candidate = correct.replace(line, newLine);
        if (candidate !== correct && verifySubmission(challenge, candidate).passed) add(newLine, line, note);
      }
    }
  }
  return found;
}
