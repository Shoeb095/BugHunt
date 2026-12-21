// engine.js — mission lifecycle, verification and reward bookkeeping
import { load, save, KEYS } from '../utils/storage.js';
import { getChallengeById } from '../data/challenges.js';
import { getPlayer, savePlayer, loseLife } from './player.js';
import { getHintCost, getHint, getTotalHints, getFullSolution, solutionXP, SOLUTION_XP_PERCENT } from './hints.js';
import { updateStreak } from './streaks.js';
import { checkAchievements } from './achievements.js';
import { calculateXPReward, getLevelFromXP } from './xp.js';
import { verifySubmission } from './verifier.js';
import { recordAttempt } from './feedback.js';
import { isLoggedIn } from './auth.js';
import { recordPreviewSolve } from './preview-store.js';
import { isPreviewChallengeId } from '../data/preview-challenges.js';
import { applyAdaptiveOutcome } from './adaptive.js';

const MAX_DRAFT_CHARS = 64 * 1024;

/**
 * Start (or resume) a mission. A mission survives page refreshes: hints used, solution
 * reveal state, attempts, the start time and the player's draft are all persisted.
 */
export function startMission(challengeId) {
  const challenge = getChallengeById(challengeId);
  if (!challenge) return null;

  const existing = load(KEYS.CURRENT_MISSION);
  if (existing && existing.challengeId === challengeId && !existing.completed) {
    return hydrateMission(existing, challenge);
  }

  const mission = {
    challengeId,
    startTime: Date.now(),
    timeLimit: challenge.timeLimit || 300,
    hintsUsed: 0,
    solutionViewed: false,
    attempts: 0,
    maxAttempts: 3,
    draft: null,
    completed: false
  };
  save(KEYS.CURRENT_MISSION, mission);
  return hydrateMission(mission, challenge);
}

function hydrateMission(mission, challenge) {
  // The challenge definition always comes from the data module, never from storage.
  return { ...mission, challenge, timeLimit: mission.timeLimit || challenge.timeLimit || 300 };
}

function persistMission(mission) {
  const { challenge, ...rest } = mission; // eslint-disable-line no-unused-vars
  save(KEYS.CURRENT_MISSION, rest);
}

export function getCurrentMission() {
  const raw = load(KEYS.CURRENT_MISSION);
  if (!raw || !raw.challengeId) return null;
  const challenge = getChallengeById(raw.challengeId);
  if (!challenge) {
    save(KEYS.CURRENT_MISSION, null);
    return null;
  }
  return hydrateMission(raw, challenge);
}

export function saveDraft(code) {
  const mission = getCurrentMission();
  if (!mission || typeof code !== 'string') return;
  mission.draft = code.length > MAX_DRAFT_CHARS ? code.slice(0, MAX_DRAFT_CHARS) : code;
  persistMission(mission);
}

export function submitAnswer(userAnswer) {
  const mission = getCurrentMission();
  if (!mission) {
    return { correct: false, success: false, noMission: true, checks: [], summary: 'No active mission. Reload the challenge.' };
  }

  const challenge = mission.challenge;
  const verdict = verifySubmission(challenge, typeof userAnswer === 'string' ? userAnswer : '');
  recordAttempt({ id: challenge.id, title: challenge.title, module: 'bughunt', language: challenge.language }, verdict.passed);
  const timeTaken = Math.max(1, Math.min(3600, Math.round((Date.now() - mission.startTime) / 1000)));

  if (!verdict.passed) {
    mission.attempts++;
    persistMission(mission);
    const player = getPlayer();
    return {
      correct: false,
      success: false,
      checks: verdict.checks,
      summary: verdict.summary,
      livesRemaining: player.lives,
      gameOver: false,
      attemptsRemaining: Math.max(0, mission.maxAttempts - mission.attempts)
    };
  }

  const player = getPlayer();
  const isFirstCompletion = !player.completedMissions.includes(challenge.id);
  // Remembered per challenge, so skipping and re-entering a mission cannot shed the solution penalty.
  const solutionViewed = !!mission.solutionViewed || !!(player.solutionsViewed && player.solutionsViewed[challenge.id]);

  // Full rewards only on the first solve, so repeating a mission cannot be farmed.
  let xpEarned = 0;
  let coinsEarned = 0;
  if (isFirstCompletion) {
    // Solution shown: a flat, predictable 30% of the mission's XP. Otherwise the ladder value, reduced per hint,
    // with a +10 clean-fix bonus when no hint was used.
    xpEarned = solutionViewed
      ? solutionXP(challenge.xpReward)
      : calculateXPReward(challenge.xpReward, mission.hintsUsed);
    coinsEarned = solutionViewed ? Math.floor(challenge.coinReward / 2) : challenge.coinReward;
  }
  xpEarned = Math.max(0, Math.min(1000, Math.floor(xpEarned)));
  coinsEarned = Math.max(0, Math.min(500, Math.floor(coinsEarned)));

  const xpBefore = player.xp;
  player.totalTimePlayed += timeTaken;

  if (isFirstCompletion) {
    if (mission.hintsUsed === 0 && mission.attempts === 0 && !solutionViewed) {
      player.perfectSolves = (player.perfectSolves || 0) + 1;
      player.perfectStreak = (player.perfectStreak || 0) + 1;
    } else {
      player.perfectStreak = 0;
    }
    if (timeTaken < 15 && !solutionViewed) player.speedDemonFlag = true;

    player.xp += xpEarned;
    player.coins += coinsEarned;
    player.completedMissions.push(challenge.id);
    player.totalBugsFixed = (player.totalBugsFixed || 0) + 1;
  }

  const languages = new Set();
  player.completedMissions.forEach(id => {
    const ch = getChallengeById(id);
    if (ch) languages.add(ch.language);
  });
  if (languages.size >= 2) player.polyglotFlag = true;

  const streakInfo = updateStreak(player, true);

  // Achievements are evaluated on the already-updated player so the bonus is saved in one write
  const achievementsUnlocked = checkAchievements(player);
  achievementsUnlocked.forEach(a => {
    if (!player.achievements.includes(a.id)) {
      player.achievements.push(a.id);
      player.xp += Math.min(500, a.xpBonus || 0);
    }
  });

  const oldLevelInfo = getLevelFromXP(xpBefore);
  const newLevelInfo = getLevelFromXP(player.xp);
  const adaptive = applyAdaptiveOutcome(player, challenge, {
    firstCompletion: isFirstCompletion,
    attempts: mission.attempts,
    hintsUsed: mission.hintsUsed,
    solutionViewed
  });
  savePlayer(player);

  // Quick Preview (logged out): remember the solve in localStorage only. It is sent with the sign-up request
  // and credited to the new account by the server; nothing about a guest is ever written to the database.
  const isPreview = !isLoggedIn() && isPreviewChallengeId(challenge.id);
  if (isPreview && isFirstCompletion) recordPreviewSolve(challenge.id, xpEarned);

  save(KEYS.CURRENT_MISSION, null);

  return {
    correct: true,
    success: true,
    checks: verdict.checks,
    summary: verdict.summary,
    isFirstCompletion,
    isPreview,
    xpEarned,
    coinsEarned,
    timeTaken,
    hintsUsed: mission.hintsUsed,
    solutionViewed,
    solutionXpPercent: SOLUTION_XP_PERCENT,
    explanation: challenge.explanation,
    achievementsUnlocked,
    streakInfo,
    livesRemaining: player.lives,
    gameOver: false,
    leveledUp: newLevelInfo.level > oldLevelInfo.level,
    newLevel: newLevelInfo.level,
    adaptive,
    challenge
  };
}

export function useHint() {
  const mission = getCurrentMission();
  if (!mission) return { success: false, message: 'No active mission' };

  const totalHints = getTotalHints(mission.challenge);
  if (mission.hintsUsed >= totalHints) {
    return { success: false, message: 'No more hints available' };
  }

  const nextHintLevel = mission.hintsUsed + 1;
  const cost = getHintCost(nextHintLevel);
  const player = getPlayer();
  if (player.coins < cost) {
    return { success: false, message: `Need ${cost} coins for this hint!` };
  }

  if (cost > 0) {
    player.coins -= cost;
    savePlayer(player);
  }

  mission.hintsUsed = nextHintLevel;
  persistMission(mission);

  const hintInfo = getHint(mission.challenge, nextHintLevel);
  return {
    success: true,
    hint: hintInfo.text,
    hintsUsed: nextHintLevel,
    totalHints,
    xpReduction: hintInfo.xpReduction
  };
}

/** Hints already unlocked for the current mission (used to restore the panel after a refresh). */
export function getUnlockedHints() {
  const mission = getCurrentMission();
  if (!mission) return [];
  const out = [];
  for (let level = 1; level <= mission.hintsUsed; level++) {
    const h = getHint(mission.challenge, level);
    if (h) out.push(h.text);
  }
  return out;
}

/**
 * Reveal the complete solution. Free in coins, but the XP for this mission drops to 30%
 * and it no longer counts as a perfect solve. The reveal is remembered per challenge.
 */
export function revealSolution() {
  const mission = getCurrentMission();
  if (!mission) return { success: false, message: 'No active mission' };
  if (!mission.solutionViewed) {
    mission.solutionViewed = true;
    persistMission(mission);
    const player = getPlayer();
    player.solutionsViewed = { ...(player.solutionsViewed || {}), [mission.challenge.id]: true };
    savePlayer(player);
  }
  return { success: true, solution: getFullSolution(mission.challenge) };
}

export function skipMission() {
  const { livesRemaining, gameOver } = loseLife();
  save(KEYS.CURRENT_MISSION, null);
  return { gameOver, livesRemaining };
}

export function getGameStats() {
  const player = getPlayer();
  return {
    totalBugsFixed: player.totalBugsFixed,
    totalXP: player.xp,
    totalCoins: player.coins,
    streak: player.streak,
    completedMissions: player.completedMissions.length,
    achievements: player.achievements.length
  };
}
