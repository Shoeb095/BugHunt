// preview-challenges.js — the Quick Preview (guest trial) missions.
//
// One representative Easy mission per language. This file has no imports on purpose: the browser uses it
// to decide what a logged-out visitor may play, and server/api.js uses the very same table as the ONLY source
// of truth when it credits a guest's trial solves to a brand-new account. scripts/challenge-tests.js checks
// that every entry still matches the real mission (language, zone, difficulty, XP and coin reward).
export const PREVIEW_CHALLENGES = Object.freeze({
  'beginner-001': Object.freeze({ language: 'c', xp: 100, coins: 20 }),
  'cpp-001': Object.freeze({ language: 'cpp', xp: 100, coins: 20 }),
  'java-001': Object.freeze({ language: 'java', xp: 100, coins: 20 }),
  'beginner-011': Object.freeze({ language: 'python', xp: 100, coins: 20 })
});

export const PREVIEW_CHALLENGE_IDS = Object.freeze(Object.keys(PREVIEW_CHALLENGES));

export function isPreviewChallengeId(id) {
  return typeof id === 'string' && Object.prototype.hasOwnProperty.call(PREVIEW_CHALLENGES, id);
}
