// xp-recalc.js: one-off, idempotent, logged recalculation of every student's XP under the v3 ladder.
//
// For each player_progress row still on an older ladder (xp_ladder < XP_LADDER_VERSION):
//   1. log the current XP in xp_recalc_log (INSERT OR IGNORE: a second run, or a racing cold start, logs nothing new),
//   2. recompute the total from the ids the student has ALREADY solved (src/game/xp-ladder.js),
//   3. update ONLY xp and xp_ladder, and only while the row is still on the old ladder.
// Accounts, solved lists, streaks, coins, achievements and everything else are left exactly as they were. Levels are
// derived from XP (src/game/xp.js), so they follow automatically. To undo, copy old_xp back from xp_recalc_log.
import { recomputeXp, XP_LADDER_VERSION } from '../src/game/xp-ladder.js';
import { catalogItem } from '../src/data/catalog.js';
import { achievementDefs } from '../src/data/achievements-data.js';

const ACHIEVEMENT_XP = Object.fromEntries(achievementDefs.map(a => [a.id, Number(a.xpBonus) || 0]));

const list = (raw) => {
  try { const v = JSON.parse(raw || '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
};

/** The recomputed total for one player_progress row. Exported for tests. */
export function recomputeRowXp(row) {
  return recomputeXp({
    completedMissions: list(row.completed_missions),
    completedLessons: list(row.completed_lessons),
    completedCodeIq: list(row.completed_codeiq),
    completedBosses: list(row.completed_bosses),
    completedInterviews: list(row.completed_interviews),
    completedErrors: list(row.completed_errors),
    bossSolutionsViewed: list(row.boss_solutions_viewed),
    achievements: list(row.achievements)
  }, catalogItem, id => ACHIEVEMENT_XP[id] || 0);
}

/** Recalculate every row still on an older ladder. Returns { checked, updated }. Safe to run any number of times. */
export async function recalculateAllXp(db, version = XP_LADDER_VERSION) {
  const rows = await db.prepare(`SELECT user_id, xp, xp_ladder, completed_missions, completed_lessons, completed_codeiq,
      completed_bosses, completed_interviews, completed_errors, boss_solutions_viewed, achievements
    FROM player_progress WHERE xp_ladder < ?`).all(version);
  let updated = 0;
  const now = new Date().toISOString();
  for (const row of rows) {
    const newXp = recomputeRowXp(row);
    await db.batch([
      {
        sql: 'INSERT OR IGNORE INTO xp_recalc_log (user_id, ladder_version, old_xp, new_xp, recalculated_at) VALUES (?, ?, ?, ?, ?)',
        args: [row.user_id, version, Number(row.xp) || 0, newXp, now]
      },
      {
        sql: 'UPDATE player_progress SET xp = ?, xp_ladder = ? WHERE user_id = ? AND xp_ladder < ?',
        args: [newXp, version, row.user_id, version]
      }
    ]);
    updated++;
  }
  if (updated) console.log(`[HUNT Database]: XP ladder v${version}: recalculated ${updated} player record(s); old values are in xp_recalc_log.`);
  return { checked: rows.length, updated };
}
