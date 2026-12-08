// Dev check for the Python bosses: the reference passes every harness test, each single patch makes exactly its
// own test fail, and the fully buggy program fails all of them.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pythonBosses } from '../src/data/bosses/python-bosses.js';
import { applyPatches } from '../src/data/boss-builder.js';

const here = dirname(fileURLToPath(import.meta.url));
const dir = mkdtempSync(join(tmpdir(), 'bosspy-'));
function run(bossId, code) {
  writeFileSync(join(dir, 'solution.py'), code);
  try {
    const out = execFileSync('python', ['-I', join(here, 'boss-tests', 'run.py'), dir, join(here, 'boss-tests', bossId + '.py')], { encoding: 'utf8', timeout: 20000, stdio: ['ignore', 'pipe', 'pipe'] });
    return JSON.parse(out.trim().split('\n').pop());
  } catch (e) { return ['CRASH: ' + String(e.stderr || e.message).slice(0, 300)]; }
}
let bad = 0;
for (const b of pythonBosses) {
  const ref = run(b.id, b.correctCode);
  if (ref.length) { console.log(b.id, 'REFERENCE FAILS', ref); bad++; }
  const all = run(b.id, b.buggyCode);
  const n = b.patches.length;
  if (all.length !== n) { console.log(b.id, 'buggy fails', all, 'expected all', n); bad++; }
  for (let k = 0; k < n; k++) {
    const failed = run(b.id, applyPatches(b.correctCode, b.patches, [k]));
    if (!failed.includes(k + 1)) { console.log(b.id, 'patch', k + 1, 'alone does NOT fail its test; failing:', failed); bad++; }
    else if (failed.length > 1) console.log(b.id, 'patch', k + 1, 'also trips', failed.filter(x => x !== k + 1));
  }
  console.log(b.id, 'checked', n, 'patches');
}
rmSync(dir, { recursive: true, force: true });
console.log(bad ? 'PROBLEMS: ' + bad : 'ALL PYTHON BOSSES VERIFIED');
process.exit(bad ? 1 : 0);
