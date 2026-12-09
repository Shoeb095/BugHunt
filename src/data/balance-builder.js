// balance-builder.js: authoring helper for the v2.1.x track-balancing missions
// (challenges-balance-{c,cpp,java}.js).
//
// A mission is written as its CORRECT program plus one or more bug patches ([find, replace], applied in order to
// the correct code). The buggy starter is generated from those patches, so the reference fix and the starter can
// never drift apart. Each `find` must occur exactly once at the time it is applied, or the module throws on load.
// These C, C++ and Java programs were traced by hand: no compiler is available here, so they are checked
// structurally by scripts/challenge-tests.js only.

const clean = s => String(s).replace(/^\r?\n/, '').replace(/\r?\n$/, '');

export const ZONE = {
  bv: 'bug-village',
  lf: 'logic-forest',
  rf: 'runtime-factory',
  mg: 'memory-graveyard',
  aa: 'algorithm-arena',
  kf: 'kernel-fortress'
};

const DIFF = { E: 'Easy', M: 'Medium', H: 'Hard' };
const XP = { Easy: 100, Medium: 150, Hard: 250 };
const COINS = { Easy: 20, Medium: 30, Hard: 50 };

export function mission(language, o) {
  const correctCode = clean(o.code);
  const patches = typeof o.bug[0] === 'string' ? [o.bug] : o.bug;
  let buggyCode = correctCode;
  for (const [find, replace] of patches) {
    const at = buggyCode.indexOf(find);
    if (at < 0 || buggyCode.indexOf(find, at + 1) >= 0) {
      throw new Error(`${o.id}: bug patch must match exactly once: ${JSON.stringify(find)}`);
    }
    buggyCode = buggyCode.slice(0, at) + replace + buggyCode.slice(at + find.length);
  }
  const difficulty = DIFF[o.d] || o.d;
  const ch = {
    id: o.id,
    title: o.t,
    description: o.desc,
    language,
    category: o.cat || 'logic',
    difficulty,
    zone: ZONE[o.z] || o.z,
    mode: 'bug-hunt',
    buggyCode,
    correctCode,
    expectedOutput: o.out || '',
    explanation: o.why,
    hints: o.hints,
    xpReward: XP[difficulty],
    coinReward: COINS[difficulty],
    timeLimit: difficulty === 'Hard' ? 360 : 300,
    tags: [language, ...(o.tags || [])],
    diag: o.diag
  };
  const alts = (o.alts || []).map(([from, to]) => correctCode.replace(from, to)).filter(code => code !== correctCode);
  if (alts.length) ch.altSolutions = alts;
  return ch;
}
