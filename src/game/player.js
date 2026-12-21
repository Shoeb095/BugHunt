// player.js
import { load, save, KEYS } from '../utils/storage.js';
import { getLevelFromXP, getRank } from './xp.js';
import { scheduleProgressSave, flushProgressSave, apiBossSolution } from '../utils/api.js';
import { LESSON_XP, LESSON_CHECK_BONUS } from '../data/lessons.js';
import { XP_LADDER_VERSION, codeIqXp } from './xp-ladder.js';
import { DEFAULT_SKILL_RATING, clampSkillRating, normalizeWeakTags, applyAdaptiveOutcome } from './adaptive.js';

export const PLAYER_CHANGED_EVENT = 'hunt:player-changed';

const NAME_REGEX = /^[a-zA-Z0-9_\-\. ]{2,20}$/;

const DEFAULT_PLAYER = {
  name: 'Hunter',
  xp: 0,
  coins: 50,
  lives: 5,
  maxLives: 5,
  streak: { current: 0, best: 0, lastPlayDate: null },
  completedMissions: [],
  completedLessons: [],
  completedCodeIq: [],
  completedBosses: [],
  completedInterviews: [],
  completedErrors: [],
  bossSolutionsViewed: [],
  xpLadder: XP_LADDER_VERSION, // which XP economy this total was earned under (see xp-ladder.js)
  iqScore: 0,
  failedAttempts: {},
  hintsUsed: {},
  solutionsViewed: {},
  achievements: [],
  totalBugsFixed: 0,
  totalTimePlayed: 0,
  perfectSolves: 0,
  skillRating: DEFAULT_SKILL_RATING,
  weakTags: {},
  joinDate: new Date().toISOString(),
  settings: { sound: true, animations: true, codeTheme: 'dark' }
};

/**
 * Calculates a 32-bit FNV-1a checksum to detect client-side state manipulation
 */
function computeChecksum(player) {
  const fields = [
    player.name || '',
    player.joinDate || '',
    (player.completedMissions || []).length,
    (player.completedLessons || []).length,
    (player.completedBosses || []).length,
    player.xp || 0,
    player.coins || 0
  ].join(':');

  let hash = 0x811c9dc5;
  for (let i = 0; i < fields.length; i++) {
    hash ^= fields.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16);
}

export function initPlayer(name, joinDate = null) {
  const safeName = (typeof name === 'string' && NAME_REGEX.test(name.trim())) ? name.trim() : 'Hunter';
  const auth = load(KEYS.AUTH);
  // Permanent original registration date: prefer auth session, then argument, then fallback
  const finalJoinDate = (auth && auth.created_at) ? auth.created_at : (joinDate || new Date().toISOString());
  const newPlayer = { ...DEFAULT_PLAYER, name: safeName, joinDate: finalJoinDate };
  savePlayer(newPlayer);
  return newPlayer;
}

export function getPlayer() {
  let p = load(KEYS.PLAYER);
  const auth = load(KEYS.AUTH);

  if (!p) {
    p = { ...DEFAULT_PLAYER };
    if (auth && auth.username) p.name = auth.username;
    if (auth && auth.created_at) p.joinDate = auth.created_at;
    savePlayer(p);
    // Normalize adaptive fields on existing localStorage objects
  if (!Number.isFinite(Number(p.skillRating))) p.skillRating = DEFAULT_SKILL_RATING;
  else p.skillRating = clampSkillRating(p.skillRating);
  p.weakTags = normalizeWeakTags(p.weakTags);

  return p;
  }

  // Ensure persistent registration date from authenticated session is never overwritten
  if (auth && auth.created_at && p.joinDate !== auth.created_at) {
    p.joinDate = auth.created_at;
    save(KEYS.PLAYER, p);
  }
  if (auth && auth.username && p.name !== auth.username) {
    p.name = auth.username;
    save(KEYS.PLAYER, p);
  }

  // Integrity validation against DevTools tampering
  if (p._integrity) {
    const expected = computeChecksum(p);
    if (p._integrity !== expected) {
      console.warn('[HUNT Security]: Local state tampering detected. Normalizing stats.');
      p.xp = Math.max(0, Math.min(1000000, Math.floor(Number(p.xp) || 0)));
      p.coins = Math.max(0, Math.min(100000, Math.floor(Number(p.coins) || 0)));
      p._integrity = computeChecksum(p);
      save(KEYS.PLAYER, p);
    }
  }

  // Normalize adaptive fields on existing localStorage objects
  if (!Number.isFinite(Number(p.skillRating))) p.skillRating = DEFAULT_SKILL_RATING;
  else p.skillRating = clampSkillRating(p.skillRating);
  p.weakTags = normalizeWeakTags(p.weakTags);

  return p;
}

export function savePlayer(player, options = {}) {
  if (!player) return;
  // Enforce bounds and integers
  player.xp = Math.max(0, Math.min(1000000, Math.floor(Number(player.xp) || 0)));
  player.coins = Math.max(0, Math.min(100000, Math.floor(Number(player.coins) || 0)));
  player.skillRating = clampSkillRating(player.skillRating);
  player.weakTags = normalizeWeakTags(player.weakTags);
  // `_dirty` marks changes the server has not acknowledged yet (excluded from the checksum)
  if (!options.fromServer) player._dirty = true;
  player._integrity = computeChecksum(player);

  save(KEYS.PLAYER, player);

  // Sync to the shared backend (debounced, serialized, no-op when logged out)
  if (!options.fromServer) {
    try { scheduleProgressSave(player); } catch (e) { /* offline: stays dirty and syncs later */ }
  }

  // Let the header and any open page redraw immediately
  try {
    window.dispatchEvent(new CustomEvent(PLAYER_CHANGED_EVENT, { detail: { xp: player.xp, coins: player.coins } }));
  } catch (e) { /* non-browser */ }
}

/**
 * Merge the server's copy of the progress into the local player.
 * - If the local copy has unsynced changes (`_dirty`) it is kept and re-pushed, only taking
 *   anything the server has that the local copy lacks (union of completed items, max of totals).
 * - Otherwise the server copy is adopted, so a login on a fresh device shows real progress.
 * Returns the saved player.
 */
export function mergeServerProgress(serverProgress, user) {
  if (!serverProgress) return getPlayer();
  const local = load(KEYS.PLAYER) || { ...DEFAULT_PLAYER };
  const union = (a, b) => Array.from(new Set([...(Array.isArray(a) ? a : []), ...(Array.isArray(b) ? b : [])]));

  const merged = { ...DEFAULT_PLAYER, ...local };
  const keepLocal = !!local._dirty;

  merged.name = user && user.username ? user.username : merged.name;
  merged.joinDate = user && user.created_at ? user.created_at : merged.joinDate;

  merged.completedMissions = union(serverProgress.completedMissions, keepLocal ? local.completedMissions : []);
  merged.completedLessons = union(serverProgress.completedLessons, keepLocal ? local.completedLessons : []);
  merged.completedCodeIq = union(serverProgress.completedCodeIq, keepLocal ? local.completedCodeIq : []);
  merged.completedBosses = union(serverProgress.completedBosses, keepLocal ? local.completedBosses : []);
  merged.completedInterviews = union(serverProgress.completedInterviews, keepLocal ? local.completedInterviews : []);
  merged.completedErrors = union(serverProgress.completedErrors, keepLocal ? local.completedErrors : []);
  // Bosses whose solution was bought (server-owned list: it can only grow)
  merged.bossSolutionsViewed = union(serverProgress.bossSolutionsViewed, local.bossSolutionsViewed);
  const learnedPenalty = (Array.isArray(serverProgress.bossSolutionsViewed) ? serverProgress.bossSolutionsViewed : [])
    .some(id => !(Array.isArray(local.bossSolutionsViewed) && local.bossSolutionsViewed.includes(id)));
  merged.achievements = union(serverProgress.achievements, keepLocal ? local.achievements : []);

  const localXp = keepLocal ? Number(local.xp) || 0 : 0;
  // The server recalculated XP under a newer ladder: its total wins over any older local one (raw local value, not the default)
  const serverLadder = Number(serverProgress.xpLadder) || 0;
  const newerLadder = serverLadder > (Number(local.xpLadder) || 0);
  merged.xpLadder = Math.max(serverLadder, Number(local.xpLadder) || 0);
  // A boss-solution penalty applied elsewhere makes the server's XP authoritative; a stale local total must not undo it
  merged.xp = (learnedPenalty || newerLadder) ? (Number(serverProgress.xp) || 0) : Math.max(Number(serverProgress.xp) || 0, localXp);
  merged.coins = keepLocal ? (Number(local.coins) || 0) : (Number(serverProgress.coins) || 0);
  merged.lives = keepLocal ? (local.lives ?? serverProgress.lives) : (serverProgress.lives ?? merged.lives);
  merged.maxLives = serverProgress.maxLives || merged.maxLives;
  merged.totalBugsFixed = Math.max(Number(serverProgress.totalBugsFixed) || 0, keepLocal ? Number(local.totalBugsFixed) || 0 : 0);
  merged.totalTimePlayed = Math.max(Number(serverProgress.totalTimePlayed) || 0, keepLocal ? Number(local.totalTimePlayed) || 0 : 0);
  merged.perfectSolves = Math.max(Number(serverProgress.perfectSolves) || 0, keepLocal ? Number(local.perfectSolves) || 0 : 0);
  merged.perfectStreak = keepLocal ? (local.perfectStreak || 0) : (serverProgress.perfectStreak || 0);
  merged.iqScore = Math.max(Number(serverProgress.iqScore) || 0, keepLocal ? Number(local.iqScore) || 0 : 0);

  const sStreak = serverProgress.streak || { current: 0, best: 0, lastPlayDate: null };
  const lStreak = (keepLocal && local.streak) || { current: 0, best: 0, lastPlayDate: null };
  const sTime = sStreak.lastPlayDate ? Date.parse(sStreak.lastPlayDate) : 0;
  const lTime = lStreak.lastPlayDate ? Date.parse(lStreak.lastPlayDate) : 0;
  const newer = lTime > sTime ? lStreak : sStreak;
  merged.streak = {
    current: newer.current || 0,
    best: Math.max(sStreak.best || 0, lStreak.best || 0),
    lastPlayDate: newer.lastPlayDate || null
  };

  merged.settings = { ...DEFAULT_PLAYER.settings, ...(serverProgress.settings || {}), ...(keepLocal ? local.settings : {}) };
  merged.skillRating = keepLocal
    ? clampSkillRating(local.skillRating ?? serverProgress.skillRating)
    : clampSkillRating(serverProgress.skillRating);
  merged.weakTags = keepLocal
    ? normalizeWeakTags({ ...(serverProgress.weakTags || {}), ...(local.weakTags || {}) })
    : normalizeWeakTags(serverProgress.weakTags);

  savePlayer(merged, { fromServer: !keepLocal });
  return merged;
}

/**
 * Called after the server acknowledged a progress push. Clears the unsynced flag only when
 * nothing changed locally since that snapshot was taken.
 */
export function markSynced(sent) {
  const local = load(KEYS.PLAYER);
  if (!local || !local._dirty || !sent) return;
  const len = a => (Array.isArray(a) ? a.length : 0);
  const same = local.xp === sent.xp && local.coins === sent.coins && local.lives === sent.lives &&
    len(local.completedMissions) === len(sent.completedMissions) &&
    len(local.completedLessons) === len(sent.completedLessons) &&
    len(local.completedCodeIq) === len(sent.completedCodeIq) &&
    len(local.completedBosses) === len(sent.completedBosses) &&
    len(local.completedInterviews) === len(sent.completedInterviews) &&
    len(local.completedErrors) === len(sent.completedErrors) &&
    len(local.achievements) === len(sent.achievements) &&
    (local.totalBugsFixed || 0) === (sent.totalBugsFixed || 0) &&
    clampSkillRating(local.skillRating) === clampSkillRating(sent.skillRating) &&
    ((local.streak && local.streak.current) || 0) === ((sent.streak && sent.streak.current) || 0);
  if (same) {
    delete local._dirty;
    save(KEYS.PLAYER, local);
  }
}

/** Wipe every piece of per-user client state (used by logout and expired sessions). */
export function clearPlayerState() {
  const keys = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && (k === KEYS.PLAYER || k === KEYS.AUTH || k === KEYS.CURRENT_MISSION || k === KEYS.MISSION_HISTORY || k.startsWith('hunt_player_'))) {
        keys.push(k);
      }
    }
    keys.forEach(k => localStorage.removeItem(k));
  } catch (e) { /* storage unavailable */ }
}

export function addXP(amount) {
  const safeAmount = Math.max(0, Math.min(5000, Math.floor(Number(amount) || 0)));
  const player = getPlayer();
  const oldLevelInfo = getLevelFromXP(player.xp);
  
  player.xp += safeAmount;
  savePlayer(player);
  
  const newLevelInfo = getLevelFromXP(player.xp);
  
  return {
    player,
    leveledUp: newLevelInfo.level > oldLevelInfo.level,
    oldLevel: oldLevelInfo.level,
    newLevel: newLevelInfo.level,
    newRank: newLevelInfo.rank
  };
}

export function addCoins(amount) {
  const safeAmount = Math.max(0, Math.min(1000, Math.floor(Number(amount) || 0)));
  const player = getPlayer();
  player.coins += safeAmount;
  savePlayer(player);
  return player.coins;
}

export function spendCoins(amount) {
  const safeAmount = Math.max(0, Math.floor(Number(amount) || 0));
  const player = getPlayer();
  if (player.coins >= safeAmount) {
    player.coins -= safeAmount;
    savePlayer(player);
    return { success: true, newBalance: player.coins };
  }
  return { success: false, newBalance: player.coins };
}

export function loseLife() {
  const player = getPlayer();
  if (player.lives > 0) {
    player.lives--;
    savePlayer(player);
  }
  return { livesRemaining: player.lives, gameOver: player.lives <= 0 };
}

export function resetLives() {
  const player = getPlayer();
  player.lives = player.maxLives;
  savePlayer(player);
}

export function completeMission(challengeId) {
  const player = getPlayer();
  if (!player.completedMissions.includes(challengeId)) {
    player.completedMissions.push(challengeId);
  }
  player.totalBugsFixed++;
  savePlayer(player);
  return player;
}

export function hasCompletedMission(challengeId) {
  const player = getPlayer();
  return player.completedMissions ? player.completedMissions.includes(challengeId) : false;
}

/**
 * Finishing a lesson pays LESSON_XP once, plus LESSON_CHECK_BONUS when its micro-check was answered
 * correctly. The completed-lesson list is what the server stores, so the reward can never be repeated.
 */
export function completeLesson(lessonId, checkPassed = false) {
  const player = getPlayer();
  if (!player.completedLessons) player.completedLessons = [];
  if (!player.completedLessons.includes(lessonId)) {
    const xpEarned = LESSON_XP + (checkPassed ? LESSON_CHECK_BONUS : 0);
    player.completedLessons.push(lessonId);
    player.xp += xpEarned;
    player.coins += 15;
    savePlayer(player);
    return { firstTime: true, xpEarned, bonus: checkPassed ? LESSON_CHECK_BONUS : 0, player };
  }
  return { firstTime: false, xpEarned: 0, bonus: 0, player };
}

export function hasCompletedLesson(lessonId) {
  const player = getPlayer();
  return player.completedLessons ? player.completedLessons.includes(lessonId) : false;
}

export function completeCodeIq(itemId, points = 25) {
  const player = getPlayer();
  if (!player.completedCodeIq) player.completedCodeIq = [];
  if (!player.completedCodeIq.includes(itemId)) {
    player.completedCodeIq.push(itemId);
    player.iqScore = (player.iqScore || 0) + points;
    player.xp += codeIqXp(points); // v3 ladder: 25-40 XP per drill
    player.coins += 10;
    savePlayer(player);
    return { firstTime: true, pointsEarned: points, xpEarned: codeIqXp(points), player };
  }
  return { firstTime: false, pointsEarned: 0, player };
}

/**
 * Interview Vault: pay `xp` once per item (first correct solve) and remember the item. Returns
 * { firstTime, xpEarned, leveledUp, newLevel, player }.
 */
export function completeInterview(itemId, xp, itemMeta = null, outcome = null) {
  const player = getPlayer();
  if (!Array.isArray(player.completedInterviews)) player.completedInterviews = [];
  if (player.completedInterviews.includes(itemId)) return { firstTime: false, xpEarned: 0, leveledUp: false, newLevel: getLevelFromXP(player.xp).level, player, adaptive: null };
  const safeXp = Math.max(0, Math.min(500, Math.floor(Number(xp) || 0)));
  const before = getLevelFromXP(player.xp);
  player.completedInterviews.push(itemId);
  player.xp += safeXp;
  const adaptive = itemMeta ? applyAdaptiveOutcome(player, itemMeta, { firstCompletion: true, ...(outcome || {}) }) : null;
  savePlayer(player);
  const after = getLevelFromXP(player.xp);
  return { firstTime: true, xpEarned: safeXp, leveledUp: after.level > before.level, newLevel: after.level, player, adaptive };
}

/** Why Did It Fail?: studying a case pays its XP once. Returns { firstTime, xpEarned }. */
export function completeErrorCase(caseId, xp) {
  const player = getPlayer();
  if (!Array.isArray(player.completedErrors)) player.completedErrors = [];
  if (player.completedErrors.includes(caseId)) return { firstTime: false, xpEarned: 0, player };
  const safeXp = Math.max(0, Math.min(100, Math.floor(Number(xp) || 0)));
  player.completedErrors.push(caseId);
  player.xp += safeXp;
  savePlayer(player);
  return { firstTime: true, xpEarned: safeXp, player };
}

export function hasCompletedErrorCase(caseId) {
  const player = getPlayer();
  return Array.isArray(player.completedErrors) && player.completedErrors.includes(caseId);
}

/**
 * A contest solve also counts as normal progress: mark the item solved in its own module and pay its base
 * ladder XP, once (already-solved items pay nothing). `entry` is a catalog entry, `xp` its base value.
 */
export function creditContestSolve(entry, xp) {
  if (!entry) return { firstTime: false, xpEarned: 0 };
  const player = getPlayer();
  const listName = { bughunt: 'completedMissions', interview: 'completedInterviews', codeiq: 'completedCodeIq', boss: 'completedBosses' }[entry.module];
  if (!listName) return { firstTime: false, xpEarned: 0 };
  if (!Array.isArray(player[listName])) player[listName] = [];
  if (player[listName].includes(entry.id)) return { firstTime: false, xpEarned: 0 };
  player[listName].push(entry.id);
  if (entry.module === 'bughunt') player.totalBugsFixed = (player.totalBugsFixed || 0) + 1;
  if (entry.module === 'codeiq') player.iqScore = (player.iqScore || 0) + (Number(entry.points) || 0);
  const safeXp = Math.max(0, Math.min(500, Math.floor(Number(xp) || 0)));
  player.xp += safeXp;
  savePlayer(player);
  return { firstTime: true, xpEarned: safeXp };
}

export function hasCompletedInterview(itemId) {
  const player = getPlayer();
  return Array.isArray(player.completedInterviews) && player.completedInterviews.includes(itemId);
}

export function hasCompletedCodeIq(itemId) {
  const player = getPlayer();
  return player.completedCodeIq ? player.completedCodeIq.includes(itemId) : false;
}

export function completeBoss(bossId, xpReward = 500, coinReward = 150, bugCount = 3, bossMeta = null, outcome = null) {
  const player = getPlayer();
  if (!player.completedBosses) player.completedBosses = [];
  if (!player.completedBosses.includes(bossId)) {
    // A boss whose solution was bought still counts as cleared, but pays no bounty
    const forfeited = hasViewedBossSolution(bossId);
    const xp = forfeited ? 0 : xpReward;
    const coins = forfeited ? 0 : coinReward;
    player.completedBosses.push(bossId);
    player.xp += xp;
    player.coins += coins;
    player.totalBugsFixed += bugCount;
    const adaptive = bossMeta ? applyAdaptiveOutcome(player, bossMeta, { firstCompletion: true, solutionViewed: forfeited, ...(outcome || {}) }) : null;
    savePlayer(player);
    return { firstTime: true, xpReward: xp, coinReward: coins, forfeited, player, adaptive };
  }
  return { firstTime: false, xpReward: 0, coinReward: 0, forfeited: false, player, adaptive: null };
}

export function hasViewedBossSolution(bossId) {
  const player = getPlayer();
  return Array.isArray(player.bossSolutionsViewed) && player.bossSolutionsViewed.includes(bossId);
}

/**
 * Buy a boss solution. The server deducts the XP (clamped at 0), records the boss as solution-viewed and answers with
 * the authoritative totals, which then replace the local ones. Already defeated or already viewed bosses are free.
 * @returns {Promise<{ok:boolean, charged:number, error?:string}>}
 */
export async function viewBossSolution(bossId, penalty = 100) {
  if (hasCompletedBoss(bossId) || hasViewedBossSolution(bossId)) return { ok: true, charged: 0 };
  try { await flushProgressSave(); } catch (e) { /* the penalty endpoint is authoritative either way */ }
  const res = await apiBossSolution(bossId);
  if (!res.ok || !res.progress) {
    return { ok: false, charged: 0, error: res.message || res.error || 'Could not reach the server. The solution stays locked.' };
  }
  const player = getPlayer();
  player.xp = Number(res.progress.xp) || 0;
  player.bossSolutionsViewed = Array.isArray(res.progress.bossSolutionsViewed) ? res.progress.bossSolutionsViewed : [...(player.bossSolutionsViewed || []), bossId];
  savePlayer(player, { fromServer: true });
  return { ok: true, charged: Number(res.charged) || 0, penalty };
}

export function hasCompletedBoss(bossId) {
  const player = getPlayer();
  return player.completedBosses ? player.completedBosses.includes(bossId) : false;
}

export function getPlayerStats() {
  const player = getPlayer();
  const levelInfo = getLevelFromXP(player.xp);
  return {
    level: levelInfo.level,
    rank: levelInfo.rank,
    xp: player.xp,
    coins: player.coins,
    lives: player.lives,
    streak: player.streak,
    bugsFixed: player.totalBugsFixed,
    totalTimePlayed: player.totalTimePlayed,
    perfectSolves: player.perfectSolves,
    completedLessons: player.completedLessons ? player.completedLessons.length : 0,
    completedCodeIq: player.completedCodeIq ? player.completedCodeIq.length : 0,
    completedInterviews: player.completedInterviews ? player.completedInterviews.length : 0,
    completedBosses: player.completedBosses ? player.completedBosses.length : 0,
    iqScore: player.iqScore || 0
  };
}

export function updateSettings(settingsUpdate) {
  const player = getPlayer();
  player.settings = { ...player.settings, ...settingsUpdate };
  savePlayer(player);
}
