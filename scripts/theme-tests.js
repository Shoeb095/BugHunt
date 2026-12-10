// scripts/theme-tests.js: dual-theme, language-track and per-account order checks (plain script, no test runner).
//
// The dark theme must stay EXACTLY the original one, so this file carries a snapshot of the original dark palette
// (the Tailwind colour map and the index.css variables as they were before v2.1.0) and compares it with the
// `:root` block of src/styles/theme.css. The light theme is checked for the contrast of its core text/surface pairs.
import assert from 'node:assert';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { orderBySeed, fnv1a } from '../src/game/order.js';
import { countFor, TRACK_IDS } from '../src/utils/track.js';
import { lessons } from '../src/data/lessons.js';
import { LESSON_LANGUAGES } from '../src/data/lesson-examples.js';
import { getAllErrors } from '../src/data/errors-data.js';

console.log('--- RUNNING THEME / TRACK / ORDER SUITE ---\n');
let passed = 0;
function check(name, fn) {
  try { fn(); passed++; } catch (e) { console.error('FAIL: ' + name + '\n  ' + e.message); process.exitCode = 1; }
}

const css = fs.readFileSync(new URL('../src/styles/theme.css', import.meta.url), 'utf8');
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const block = (selector) => {
  const start = css.indexOf(selector + ' {');
  assert.ok(start >= 0, selector + ' block missing');
  return css.slice(start, css.indexOf('\n}', start));
};
const dark = block(':root');
const light = block('html[data-theme="light"]');
const toTriplet = (hex) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(' ');

const DARK_TAILWIND = {
  "tertiary-container": "#19aee8",
  "inverse-surface": "#dfe2ee",
  "secondary": "#ffb95f",
  "on-primary-fixed": "#002113",
  "primary-fixed-dim": "#4edea3",
  "on-primary-fixed-variant": "#005236",
  "on-tertiary": "#00354a",
  "surface-container-high": "#262a33",
  "on-secondary-fixed-variant": "#653e00",
  "tertiary-fixed-dim": "#7bd0ff",
  "on-background": "#dfe2ee",
  "tertiary": "#7bd0ff",
  "primary-fixed": "#6ffbbe",
  "surface-variant": "#31353e",
  "on-secondary-container": "#5b3800",
  "on-primary": "#003824",
  "primary": "#4edea3",
  "tertiary-fixed": "#c4e7ff",
  "on-error": "#690005",
  "on-surface-variant": "#bbcabf",
  "on-surface": "#dfe2ee",
  "secondary-fixed": "#ffddb8",
  "surface": "#0f131c",
  "background": "#0f131c",
  "outline": "#86948a",
  "on-secondary-fixed": "#2a1700",
  "secondary-fixed-dim": "#ffb95f",
  "surface-container-highest": "#31353e",
  "secondary-container": "#ee9800",
  "inverse-on-surface": "#2c3039",
  "outline-variant": "#3c4a42",
  "surface-container-low": "#181c24",
  "error": "#ffb4ab",
  "inverse-primary": "#006c49",
  "surface-container-lowest": "#0a0e16",
  "surface-tint": "#4edea3",
  "on-tertiary-container": "#003e55",
  "error-container": "#93000a",
  "primary-container": "#10b981",
  "surface-dim": "#0f131c",
  "surface-bright": "#353942",
  "surface-container": "#1c2028",
  "on-error-container": "#ffdad6",
  "on-tertiary-fixed": "#001e2c",
  "on-primary-container": "#00422b",
  "on-secondary": "#472a00",
  "on-tertiary-fixed-variant": "#004c69"
};
const DARK_INDEX_VARS = {
  "--bg-primary": "#0f131c",
  "--bg-secondary": "#181c24",
  "--bg-tertiary": "#1c2028",
  "--bg-card": "#181c24",
  "--bg-card-hover": "#262a33",
  "--bg-input": "#0a0e16",
  "--bg-code": "#0a0e16",
  "--text-primary": "#dfe2ee",
  "--text-secondary": "#bbcabf",
  "--text-muted": "#86948a",
  "--text-heading": "#dfe2ee",
  "--accent-primary": "#4edea3",
  "--accent-secondary": "#7bd0ff",
  "--accent-tertiary": "#c4e7ff",
  "--accent-warning": "#ffb95f",
  "--accent-danger": "#ffb4ab",
  "--accent-success": "#4edea3",
  "--accent-xp": "#ffb95f",
  "--accent-coin": "#ffb95f",
  "--gradient-primary": "#4edea3",
  "--gradient-secondary": "#7bd0ff",
  "--gradient-danger": "#ffb4ab",
  "--gradient-gold": "#ffb95f",
  "--gradient-dark": "#181c24",
  "--gradient-card": "#181c24",
  "--border-color": "#3c4a42",
  "--border-glow": "#4edea3",
  "--border-subtle": "#262a33"
};

check('dark theme keeps every original Tailwind colour', () => {
  for (const [name, hex] of Object.entries(DARK_TAILWIND)) {
    const m = new RegExp('--c-' + name + ':\\s*([0-9 ]+);').exec(dark);
    assert.ok(m, 'dark --c-' + name + ' missing');
    assert.strictEqual(m[1].trim(), toTriplet(hex), name + ' changed in dark mode');
  }
});

check('dark theme keeps the original index.css variables', () => {
  const indexCss = fs.readFileSync(new URL('../src/styles/index.css', import.meta.url), 'utf8');
  const root = indexCss.slice(indexCss.indexOf(':root'));
  const indexRoot = root.slice(0, root.indexOf('}'));
  for (const [name, hex] of Object.entries(DARK_INDEX_VARS)) {
    const m = new RegExp(name + ':\\s*(#[0-9a-fA-F]{6})').exec(indexRoot);
    assert.ok(m, name + ' missing from the index.css :root (dark) block');
    assert.strictEqual(m[1].toLowerCase(), hex.toLowerCase(), name + ' changed in dark mode');
  }
});

check('every generated literal variable resolves, in dark mode, to the colour in its own name', () => {
  let n = 0;
  for (const m of dark.matchAll(/--(bg|tx|bd)-([0-9a-fA-F]{6}):\s*(#[0-9a-fA-F]{6})\s*;/g)) {
    assert.strictEqual(m[3].toLowerCase(), '#' + m[2].toLowerCase(), '--' + m[1] + '-' + m[2] + ' should be #' + m[2] + ' in dark mode');
    n++;
  }
  for (const m of dark.matchAll(/--rgb-([0-9a-fA-F]{6}):\s*(\d+),\s*(\d+),\s*(\d+)\s*;/g)) {
    assert.strictEqual([m[2], m[3], m[4]].map(v => Number(v).toString(16).padStart(2, '0')).join(''), m[1].toLowerCase(), '--rgb-' + m[1] + ' should be ' + m[1] + ' in dark mode');
    n++;
  }
  assert.ok(n > 100, 'expected 100+ generated variables, found ' + n);
});

check('every variable the pages use is defined in both themes', () => {
  const used = new Set();
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).forEach(d => {
    const full = dir + '/' + d.name;
    if (d.isDirectory()) return walk(full);
    if (!/\.(js|css)$/.test(d.name)) return;
    const txt = fs.readFileSync(full, 'utf8');
    for (const m of txt.matchAll(/var\(--((?:bg|tx|bd|rgb)-[0-9a-fA-F]{6})/g)) used.add(m[1]);
  });
  walk(fileURLToPath(new URL('../src', import.meta.url)).split('\\').join('/'));
  assert.ok(used.size > 50, 'only ' + used.size + ' variables found');
  for (const name of used) {
    assert.ok(new RegExp('--' + name + ':').test(dark), '--' + name + ' is used but not defined for dark mode');
    assert.ok(new RegExp('--' + name + ':').test(light), '--' + name + ' is used but not defined for light mode');
  }
});

const lum = (hex) => {
  const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const lightVar = (name) => { const m = new RegExp('\\' + name + ':\\s*(#[0-9a-fA-F]{6})').exec(light); assert.ok(m, 'light ' + name + ' missing'); return m[1]; };

check('light theme uses the specified neutral surfaces', () => {
  assert.strictEqual(lightVar('--bg-primary').toLowerCase(), '#fafafa');
  assert.strictEqual(lightVar('--bg-card').toLowerCase(), '#ffffff');
  assert.strictEqual(lightVar('--border-color').toLowerCase(), '#e2e8f0');
  assert.strictEqual(lightVar('--text-primary').toLowerCase(), '#0f172a');
  assert.strictEqual(lightVar('--text-secondary').toLowerCase(), '#475569');
});

check('light theme text meets WCAG AA on its surfaces', () => {
  for (const bg of ['--bg-primary', '--bg-card']) {
    for (const fg of ['--text-primary', '--text-secondary', '--text-muted', '--accent-primary']) {
      const r = ratio(lightVar(fg), lightVar(bg));
      assert.ok(r >= 4.5, fg + ' on ' + bg + ' is only ' + r.toFixed(2) + ':1');
    }
  }
});

const app = block('html[data-theme="light"][data-view="app"]');
const appVar = (name) => { const m = new RegExp('\\' + name + ':\\s*(#[0-9a-fA-F]{6})').exec(app); assert.ok(m, 'app ' + name + ' missing'); return m[1]; };

check('signed-in light views use the warm stone palette', () => {
  assert.strictEqual(appVar('--bg-primary').toLowerCase(), '#f7f6f2');
  assert.strictEqual(appVar('--bg-card').toLowerCase(), '#ffffff');
  assert.strictEqual(appVar('--border-color').toLowerCase(), '#e4e2dc');
  assert.strictEqual(appVar('--text-heading').toLowerCase(), '#111827');
  assert.strictEqual(appVar('--text-secondary').toLowerCase(), '#4b5563');
  assert.strictEqual(appVar('--accent-primary').toLowerCase(), '#15803d');
  assert.strictEqual(appVar('--bg-code').toLowerCase(), '#fbfbfa');
  for (const bg of ['--bg-primary', '--bg-card', '--bg-code']) {
    for (const fg of ['--text-primary', '--text-secondary', '--text-muted', '--accent-primary']) {
      const r = ratio(appVar(fg), appVar(bg));
      assert.ok(r >= 4.5, 'app ' + fg + ' on ' + bg + ' is only ' + r.toFixed(2) + ':1');
    }
  }
});

check('the landing page and dark mode are outside the app palette', () => {
  assert.ok(!/data-view/.test(dark), 'the dark block must not depend on data-view');
  const appCss = fs.readFileSync(new URL('../src/styles/light-app.css', import.meta.url), 'utf8');
  const selectors = appCss.replace(/\/\*[\s\S]*?\*\//g, '').match(/[^{}]+(?=\{)/g) || [];
  for (const sel of selectors) {
    for (const part of sel.split(',')) {
      assert.ok(part.includes('html[data-theme="light"][data-view="app"]'), 'light-app.css rule is not scoped to signed-in light views: ' + part.trim());
    }
  }
  assert.ok(/setAttribute\('data-view'/.test(html), 'index.html should set data-view before first paint');
});

check('theme starts light and the init script runs before first paint', () => {
  assert.ok(/<html[^>]*data-theme="light"/.test(html), 'html should default to data-theme="light"');
  assert.ok(html.indexOf('bughunt_theme') > 0 && html.indexOf('bughunt_theme') < html.indexOf('<link rel="stylesheet"'), 'theme init script must come before the stylesheets');
});

// ---------------------------------------------------------------- per-account order
const items = Array.from({ length: 40 }, (_, i) => ({ id: 'item-' + i }));
const idsOf = (list) => list.map(x => x.id);

check('shuffle is a permutation and is deterministic', () => {
  const a = orderBySeed(items, 'user-1:abc', 'scope');
  const b = orderBySeed(items, 'user-1:abc', 'scope');
  assert.deepStrictEqual(idsOf(a), idsOf(b));
  assert.deepStrictEqual(idsOf(a).slice().sort(), idsOf(items).slice().sort());
  assert.strictEqual(a.length, items.length);
});

check('different accounts and different salts get different orders', () => {
  const a = idsOf(orderBySeed(items, 'user-1:abc', 's')).join();
  assert.notStrictEqual(a, idsOf(orderBySeed(items, 'user-2:abc', 's')).join());
  assert.notStrictEqual(a, idsOf(orderBySeed(items, 'user-1:xyz', 's')).join());
  assert.notStrictEqual(a, idsOf(items).join());
});

check('guests (no seed) keep the authored order and the input is not mutated', () => {
  const copy = items.slice();
  assert.deepStrictEqual(idsOf(orderBySeed(items, '', 's')), idsOf(items));
  orderBySeed(items, 'u:s', 's');
  assert.deepStrictEqual(items, copy);
});

check('order does not depend on input order (stable per item id)', () => {
  const reversed = items.slice().reverse();
  assert.deepStrictEqual(idsOf(orderBySeed(items, 'u:s', 'x')), idsOf(orderBySeed(reversed, 'u:s', 'x')));
});

check('hash spreads: no seed puts the first item first for every scope', () => {
  const firsts = new Set(['a', 'b', 'c', 'd', 'e', 'f'].map(sc => orderBySeed(items, 'u:s', sc)[0].id));
  assert.ok(firsts.size > 1);
  assert.strictEqual(fnv1a('x'), fnv1a('x'));
});

// ---------------------------------------------------------------- language track + parity
check('track counts are per language and add up', () => {
  const data = [{ id: 'a', language: 'c' }, { id: 'b', language: 'c' }, { id: 'c', language: 'java' }, { id: 'd', language: 'python' }];
  assert.deepStrictEqual(countFor(data, ['a', 'c'], 'c'), { done: 1, total: 2 });
  assert.deepStrictEqual(countFor(data, ['a', 'c'], 'all'), { done: 2, total: 4 });
  assert.deepStrictEqual(countFor(data, [], 'cpp'), { done: 0, total: 0 });
  assert.deepStrictEqual(TRACK_IDS, ['all', 'c', 'cpp', 'java', 'python']);
});

check('every lesson has a non-empty example in all four languages', () => {
  for (const l of lessons) {
    assert.ok(l.languageExamples, l.id + ' has no languageExamples');
    for (const lang of LESSON_LANGUAGES) assert.ok(String(l.languageExamples[lang.id] || '').trim().length > 20, l.id + ' / ' + lang.id + ' is empty');
  }
});

check('Why Did It Fail has at least six entries for each language', () => {
  const counts = {};
  getAllErrors().forEach(e => { counts[e.language] = (counts[e.language] || 0) + 1; });
  for (const lang of ['c', 'cpp', 'java', 'python']) assert.ok((counts[lang] || 0) >= 6, lang + ' has only ' + (counts[lang] || 0));
});

check('shuffle salt migration exists', () => {
  assert.ok(fs.existsSync(new URL('../server/migrations/007_shuffle_salt.sql', import.meta.url)));
});

check('mobile.css only styles phones and small tablets (desktop above 768px is untouched)', () => {
  const mobile = fs.readFileSync(new URL('../src/styles/mobile.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  let i = 0;
  while (i < mobile.length) {
    const open = mobile.indexOf('{', i);
    if (open < 0) { assert.strictEqual(mobile.slice(i).trim(), '', 'stray text at the end of mobile.css'); break; }
    const head = mobile.slice(i, open).trim();
    const ok = /^@media \(max-width: (768|480)px\)( and \(prefers-reduced-motion: reduce\))?$/.test(head) || /^@keyframes [\w-]+$/.test(head);
    assert.ok(ok, 'top-level rule outside a phone media query: ' + head);
    let depth = 0;
    let j = open;
    for (; j < mobile.length; j++) {
      if (mobile[j] === '{') depth++;
      else if (mobile[j] === '}' && --depth === 0) break;
    }
    assert.strictEqual(depth, 0, 'unbalanced braces in mobile.css');
    i = j + 1;
  }
  assert.ok(html.includes('/src/styles/mobile.css'), 'mobile.css is not linked from index.html');
});

check('index.html has the viewport meta and Open Graph tags', () => {
  assert.ok(html.includes('<meta name="viewport" content="width=device-width, initial-scale=1.0">'));
  for (const prop of ['og:title', 'og:description', 'og:type', 'og:url']) assert.ok(html.includes('property="' + prop + '"'), 'missing ' + prop);
});

console.log(passed + ' theme/track/order checks passed');
if (process.exitCode) console.error('SOME CHECKS FAILED');
