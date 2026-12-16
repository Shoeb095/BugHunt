// xp-ladder.js: the single XP table for every module (v3 economy), shared by the browser and the server.
//
//   1. Learn Basics        15 XP per lesson, +10 when its micro-check is right on the first try   (15-25)
//   2. Why Did It Fail?    20 / 25 / 30 XP per studied case, by how severe the failure is        (20-30)
//   3. CodeIQ              25-40 XP per drill (the drill's points + 5)
//   4. Bug Hunt            Easy 30, Medium 50, Hard 80, +10 clean-fix bonus without hints or the solution
//   5. Interview Vault     Mode 1 MCQ 60, Mode 2 Active Recall 90, Mode 3 Debugging 120
//   6. Boss Battles        150, 175, 200, 225, 250 for each language's 1st..5th boss
// Repeat solves of anything already completed always pay 0 XP (every module checks its completed list).
//
// `recomputeXp` rebuilds a player's total from what they have already solved, for the one-off, logged
// recalculation in server/xp-recalc.js. It cannot know whether a past solve used hints, so it pays the base
// value without the clean-fix or first-try bonuses.

export const XP_LADDER_VERSION = 3;

export const BUG_HUNT_XP = Object.freeze({ Easy: 30, Medium: 50, Hard: 80 });
export const CLEAN_FIX_BONUS = 10;
export const LESSON_XP = 15;
export const LESSON_CHECK_BONUS = 10;
export const VAULT_XP = Object.freeze({ mcq: 60, recall: 90, debug: 120 });
export const BOSS_XP_BY_STAGE = Object.freeze([150, 175, 200, 225, 250]);
export const ERROR_CASE_XP = Object.freeze({ minor: 20, major: 25, critical: 30 });

export function bugHuntXp(difficulty) {
  return BUG_HUNT_XP[difficulty] ?? BUG_HUNT_XP.Easy;
}

/** CodeIQ drills carry 20-35 points; XP is points + 5, kept inside 25-40. */
export function codeIqXp(points) {
  const p = Math.floor(Number(points) || 20);
  return Math.max(25, Math.min(40, p + 5));
}

export function bossXp(stageIndex) {
  const i = Math.max(0, Math.min(BOSS_XP_BY_STAGE.length - 1, Math.floor(Number(stageIndex) || 0)));
  return BOSS_XP_BY_STAGE[i];
}

/** Why Did It Fail? cases: crashes, undefined behaviour and memory corruption are worth the most. */
export function errorCaseXp(severity) {
  const s = String(severity || '');
  if (/crash|undefined|corrupt|security|fault/i.test(s)) return ERROR_CASE_XP.critical;
  if (/exception|infinite|exhaustion|leak|intermittent|latent|stack/i.test(s)) return ERROR_CASE_XP.major;
  return ERROR_CASE_XP.minor;
}

/**
 * XP for a completed item, from its catalog entry (src/data/catalog.js): base value, no bonuses.
 * Returns 0 for anything unknown.
 */
export function baseXpForEntry(entry) {
  if (!entry) return 0;
  switch (entry.module) {
    case 'learn': return LESSON_XP;
    case 'errors': return errorCaseXp(entry.severity);
    case 'codeiq': return codeIqXp(entry.points);
    case 'bughunt': return bugHuntXp(entry.difficulty);
    case 'interview': return VAULT_XP[entry.vaultMode] || 0;
    case 'boss': return bossXp(entry.stage);
    default: return 0;
  }
}

/**
 * Rebuild a total from solved ids. `progress` uses the API's progress shape (completedMissions, ...);
 * `lookup(id)` returns a catalog entry; `achievementXp(id)` the bonus of an unlocked achievement.
 * Bosses whose solution was viewed paid nothing when defeated, so they count 0 here too.
 */
export function recomputeXp(progress, lookup, achievementXp = () => 0) {
  const p = progress || {};
  const viewed = new Set(Array.isArray(p.bossSolutionsViewed) ? p.bossSolutionsViewed : []);
  const lists = [p.completedLessons, p.completedErrors, p.completedCodeIq, p.completedMissions, p.completedInterviews, p.completedBosses];
  const seen = new Set();
  let total = 0;
  for (const list of lists) {
    for (const id of Array.isArray(list) ? list : []) {
      if (typeof id !== 'string' || seen.has(id)) continue;
      seen.add(id);
      const entry = lookup(id);
      if (!entry) continue;
      if (entry.module === 'boss' && viewed.has(id)) continue;
      total += baseXpForEntry(entry);
    }
  }
  for (const id of Array.isArray(p.achievements) ? p.achievements : []) total += Math.max(0, Math.min(500, Number(achievementXp(id)) || 0));
  return Math.max(0, Math.min(1000000, Math.floor(total)));
}
