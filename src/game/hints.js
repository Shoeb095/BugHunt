// hints.js — conceptual hints + full-solution reveal
export const MAX_HINT_LEVEL = 3;

// XP multiplier once the full solution has been revealed (same as the heaviest hint)
export const SOLUTION_XP_MULTIPLIER = 0.30;
export const SOLUTION_XP_PERCENT = Math.round(SOLUTION_XP_MULTIPLIER * 100);

/** XP for finishing a mission after the full solution was shown: a clean whole number. */
export function solutionXP(xpReward) {
  return Math.max(1, Math.round(Number(xpReward) * SOLUTION_XP_MULTIPLIER));
}

export function getHint(challenge, hintLevel) {
  // hintLevel: 1..3
  if (!challenge || !Array.isArray(challenge.hints)) return null;
  if (hintLevel < 1 || hintLevel > MAX_HINT_LEVEL) return null;
  const text = challenge.hints[hintLevel - 1];
  if (!text) return null;
  return {
    text,
    level: hintLevel,
    xpReduction: hintLevel * 25 // percentage
  };
}

export function getTotalHints(challenge) {
  if (!challenge || !Array.isArray(challenge.hints)) return 0;
  return Math.min(MAX_HINT_LEVEL, challenge.hints.length);
}

export function calculateXPWithHints(baseXP, maxHintUsed) {
  // 0 hints: 100%, 1: 75%, 2: 50%, 3: 25%
  const multipliers = [1, 0.75, 0.5, 0.25];
  return Math.floor(baseXP * (multipliers[maxHintUsed || 0] ?? 0.25));
}

export function getHintCost(hintLevel) {
  // Hint 1: free, Hint 2: 5 coins, Hint 3: 10 coins
  return [0, 0, 5, 10][hintLevel] || 0;
}

/**
 * The complete, working, formatted solution for a challenge.
 * Predict-the-output challenges have no code to fix, so the solution is the expected output.
 */
export function getFullSolution(challenge) {
  if (!challenge) return null;
  const isPredict = challenge.mode === 'predict-output';
  const code = String(challenge.correctCode || '').replace(/\r\n?/g, '\n');
  return {
    mode: challenge.mode || 'bug-hunt',
    language: challenge.language || 'c',
    code,
    expectedOutput: challenge.expectedOutput ?? '',
    isPredict,
    // What gets copied / applied: the answer for predict challenges, the program otherwise
    copyText: isPredict ? String(challenge.expectedOutput ?? '') : code,
    explanation: challenge.explanation || ''
  };
}
