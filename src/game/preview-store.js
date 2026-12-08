// preview-store.js — the Quick Preview solves in localStorage (`bughunt_preview_solves`). No other imports,
// so auth.js can use it without a circular dependency. Guests never write to the database: these ids are only
// ever sent along with the sign-up request, and the server re-validates every one of them.
import { PREVIEW_CHALLENGE_IDS, PREVIEW_CHALLENGES, isPreviewChallengeId } from '../data/preview-challenges.js';

export const PREVIEW_STORAGE_KEY = 'bughunt_preview_solves';

/**
 * The stored solves as [{ id, xp }], validated: unknown ids, duplicates, junk and tampered shapes are dropped,
 * and xp is clamped to what the mission is worth. A corrupt value never throws.
 */
export function getPreviewSolves() {
  let raw;
  try { raw = JSON.parse(localStorage.getItem(PREVIEW_STORAGE_KEY) || '[]'); } catch { return []; }
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const entry of raw) {
    const id = typeof entry === 'string' ? entry : (entry && typeof entry === 'object' ? entry.id : null);
    if (!isPreviewChallengeId(id) || out.some(e => e.id === id)) continue;
    const base = PREVIEW_CHALLENGES[id].xp;
    const reported = entry && typeof entry === 'object' ? Math.floor(Number(entry.xp)) : NaN;
    out.push({ id, xp: Number.isFinite(reported) ? Math.max(0, Math.min(base, reported)) : base });
  }
  return out;
}

export function hasPreviewSolve(id) {
  return getPreviewSolves().some(e => e.id === id);
}

/** Remember a finished preview mission (first solve only). Returns true when it was newly recorded. */
export function recordPreviewSolve(id, xp) {
  if (!isPreviewChallengeId(id)) return false;
  const solves = getPreviewSolves();
  if (solves.some(e => e.id === id)) return false;
  const base = PREVIEW_CHALLENGES[id].xp;
  solves.push({ id, xp: Math.max(0, Math.min(base, Math.floor(Number(xp) || 0))) });
  try { localStorage.setItem(PREVIEW_STORAGE_KEY, JSON.stringify(solves)); } catch { /* storage full or blocked */ }
  return true;
}

export function clearPreviewSolves() {
  try { localStorage.removeItem(PREVIEW_STORAGE_KEY); } catch { /* storage blocked */ }
}

/** The preview mission to offer after finishing one: the next unsolved one, or null when all four are done. */
export function nextPreviewChallengeId(currentId) {
  const done = new Set(getPreviewSolves().map(e => e.id));
  done.add(currentId);
  return PREVIEW_CHALLENGE_IDS.find(id => !done.has(id)) || null;
}

