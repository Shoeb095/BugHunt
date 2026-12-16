// xp.js

import { CLEAN_FIX_BONUS } from './xp-ladder.js';
const LEVEL_THRESHOLDS = [0, 100, 250, 500, 800, 1200, 1700, 2300, 3000, 3800, 4700, 5700, 6800, 8000, 9500, 11000, 13000, 15000, 17500, 20000];

const RANKS = [
  { name: 'Rookie', minLevel: 1, color: 'var(--text-muted)' },
  { name: 'Investigator', minLevel: 3, color: 'var(--accent-secondary)' },
  { name: 'Bug Detective', minLevel: 5, color: 'var(--accent-primary)' },
  { name: 'Bug Hunter', minLevel: 8, color: 'var(--accent-warning)' },
  { name: 'Bug Slayer', minLevel: 12, color: 'var(--accent-danger)' },
  { name: 'Master Hunter', minLevel: 16, color: 'var(--accent-tertiary)' },
  { name: 'Kernel Hunter', minLevel: 20, color: 'var(--accent-peach)' }
];

export function getLevelFromXP(xp) {
  let level = 1;
  for (let i = 0; i < LEVEL_THRESHOLDS.length; i++) {
    if (xp >= LEVEL_THRESHOLDS[i]) {
      level = i + 1;
    } else {
      break;
    }
  }
  
  const rank = getRank(level);
  const xpForCurrentLevel = LEVEL_THRESHOLDS[level - 1] || 0;
  const xpForNextLevel = LEVEL_THRESHOLDS[level] || LEVEL_THRESHOLDS[LEVEL_THRESHOLDS.length - 1];
  
  let progress = 0;
  if (xpForNextLevel > xpForCurrentLevel) {
    progress = (xp - xpForCurrentLevel) / (xpForNextLevel - xpForCurrentLevel);
  } else {
    progress = 1;
  }
  
  return { level, rank, currentXP: xp, xpForCurrentLevel, xpForNextLevel, progress };
}

export function getRank(level) {
  let currentRank = RANKS[0];
  for (const rank of RANKS) {
    if (level >= rank.minLevel) {
      currentRank = rank;
    }
  }
  return currentRank;
}

export function getXPForLevel(level) {
  if (level < 1) return LEVEL_THRESHOLDS[0];
  if (level > LEVEL_THRESHOLDS.length) return LEVEL_THRESHOLDS[LEVEL_THRESHOLDS.length - 1];
  return LEVEL_THRESHOLDS[level - 1];
}

export function getAllRanks() {
  return RANKS;
}

/**
 * Mission XP under the v3 ladder (src/game/xp-ladder.js): the difficulty's base value, reduced for each hint used,
 * plus a +10 clean-fix bonus when no hint was used. (Revealing the full solution is handled separately: 30%.)
 */
export function calculateXPReward(baseXP, hintsUsed = 0) {
  const hints = Math.max(0, Math.floor(Number(hintsUsed) || 0));
  const hintMultipliers = [1, 0.75, 0.5, 0.25];
  const adjusted = Math.floor(baseXP * (hintMultipliers[hints] ?? 0.25));
  return hints === 0 ? adjusted + CLEAN_FIX_BONUS : adjusted;
}
