// scripts/icon-tests.js: the SVG icon system (plain script, no test runner).
//
// icon() falls back to a dot for an unknown name, so a typo would ship silently. These checks make sure every glyph
// the code or the data asks for exists, every company and language has a mark, and no emoji or icon-font ligature
// creeps back into the interface.
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GLYPHS, BRANDS } from '../src/utils/icon-data.js';
import { icon, brand, logoMark, MODULE_ICONS } from '../src/utils/icons.js';
import { getZones } from '../src/data/zones.js';
import { achievementDefs } from '../src/data/achievements-data.js';
import { getAllBossBattles } from '../src/data/boss-data.js';
import { COMPANIES, LANGUAGES } from '../src/data/interview-vault.js';

console.log('--- RUNNING ICON SUITE ---\n');
let passed = 0;
function check(name, fn) {
  try { fn(); passed++; } catch (e) { console.error('FAIL: ' + name + '\n  ' + e.message); process.exitCode = 1; }
}

const root = fileURLToPath(new URL('..', import.meta.url));
const files = [];
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).forEach(d => {
  const full = path.join(dir, d.name);
  if (d.isDirectory()) walk(full);
  else if (/\.(js|css)$/.test(d.name) && d.name !== 'icon-data.js') files.push(full);
});
walk(path.join(root, 'src'));
const read = (f) => fs.readFileSync(f, 'utf8');
const rel = (f) => path.relative(root, f).split(path.sep).join('/');

check('every icon(...) name used in the code exists', () => {
  const missing = [];
  for (const f of files) {
    for (const m of read(f).matchAll(/\bicon\(\s*'([a-z0-9-]+)'/g)) if (!GLYPHS[m[1]]) missing.push(rel(f) + ': ' + m[1]);
    // icon(cond ? 'a' : 'b', ...) and lookup tables of glyph names
    for (const m of read(f).matchAll(/\bicon\(\s*[^'(),]+\?\s*'([a-z0-9-]+)'\s*:\s*'([a-z0-9-]+)'/g)) {
      for (const n of [m[1], m[2]]) if (!GLYPHS[n]) missing.push(rel(f) + ': ' + n);
    }
  }
  assert.deepStrictEqual(missing, []);
});

check('zones, bosses and achievements name existing glyphs', () => {
  const bad = [
    ...getZones().filter(z => !GLYPHS[z.icon]).map(z => 'zone ' + z.id + ': ' + z.icon),
    ...getAllBossBattles().filter(b => !GLYPHS[b.icon]).map(b => 'boss ' + b.id + ': ' + b.icon),
    ...achievementDefs.filter(a => !GLYPHS[a.icon]).map(a => 'achievement ' + a.id + ': ' + a.icon)
  ];
  assert.deepStrictEqual(bad, []);
});

check('the six modules have glyphs', () => {
  for (const [k, g] of Object.entries(MODULE_ICONS)) assert.ok(GLYPHS[g], k + ' -> ' + g);
});

check('every Interview Vault company and language has a mark', () => {
  for (const c of COMPANIES) assert.ok(BRANDS[c.id], 'no mark for company ' + c.id);
  for (const l of LANGUAGES) assert.ok(BRANDS[l.id], 'no mark for language ' + l.id);
});

check('icons are decorative unless labelled, and follow currentColor', () => {
  const a = icon('bug');
  assert.ok(a.includes('aria-hidden="true"') && a.includes('stroke="currentColor"'));
  const b = icon('bug', { label: 'Bug <x>' });
  assert.ok(b.includes('role="img"') && b.includes('aria-label="Bug &lt;x&gt;"') && !b.includes('aria-hidden'));
  assert.ok(brand('google').includes('fill="currentColor"'));
  assert.ok(logoMark().includes('var(--mark-bg)') && logoMark({ tile: false }).includes('currentColor'));
});

check('no emoji or icon-font ligatures in the interface code', () => {
  const emoji = /\p{Extended_Pictographic}/u;
  const hits = [];
  for (const f of files) {
    read(f).split(/\r?\n/).forEach((line, i) => {
      if (emoji.test(line)) hits.push(rel(f) + ':' + (i + 1) + ' emoji');
      if (/material-symbols/.test(line)) hits.push(rel(f) + ':' + (i + 1) + ' material-symbols');
    });
  }
  const html = read(path.join(root, 'index.html'));
  if (/Material\+Symbols|material-symbols/.test(html)) hits.push('index.html: Material Symbols font');
  if (emoji.test(html)) hits.push('index.html: emoji');
  assert.deepStrictEqual(hits, []);
});

check('the favicon, app icons and manifest exist and are linked', () => {
  for (const f of ['favicon.svg', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png', 'site.webmanifest']) {
    assert.ok(fs.existsSync(path.join(root, 'public', f)), 'public/' + f + ' missing');
  }
  const html = read(path.join(root, 'index.html'));
  assert.ok(html.includes('href="/favicon.svg"') && html.includes('href="/site.webmanifest"') && html.includes('href="/apple-touch-icon.png"'));
  const manifest = JSON.parse(read(path.join(root, 'public', 'site.webmanifest')));
  for (const i of manifest.icons) assert.ok(fs.existsSync(path.join(root, 'public', i.src.replace(/^\//, ''))), i.src + ' missing');
});

console.log(`\n${passed} icon checks ${process.exitCode ? 'ran, with failures' : 'passed'}`);
