// adaptive.js — Deterministic zero-cost adaptive skill-rating & weak-tag recommendation engine.
// Rating updates strictly on submit/completion (zero API/LLM calls, zero per-keystroke writes).
import { getAllChallenges } from '../data/challenges.js';
import { getZones } from '../data/zones.js';
import { isPreviewChallengeId } from '../data/preview-challenges.js';
import { icon } from '../utils/icons.js';
import { escapeHtml } from '../utils/helpers.js';

export const DEFAULT_SKILL_RATING = 1000;
export const MIN_SKILL_RATING = 600;
export const MAX_SKILL_RATING = 2000;

export const DIFFICULTY_TARGET_RATING = {
  Easy: 850,
  Medium: 1100,
  Hard: 1400
};

const SKIP_TAGS = new Set(['c', 'cpp', 'c++', 'java', 'python', 'py', 'bug']);
const TAG_REGEX = /^[a-z0-9_\- ]{1,40}$/;

let adaptiveSessionActive = false;

export function setAdaptiveSession(active) {
  adaptiveSessionActive = Boolean(active);
}

export function isAdaptiveSession() {
  return adaptiveSessionActive;
}

export function clampSkillRating(value) {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n)) return DEFAULT_SKILL_RATING;
  return Math.max(MIN_SKILL_RATING, Math.min(MAX_SKILL_RATING, n));
}

export function normalizeWeakTags(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const clean = {};
  for (const [k, v] of Object.entries(raw)) {
    const tag = String(k || '').trim().toLowerCase();
    const count = Math.floor(Number(v));
    if (tag && TAG_REGEX.test(tag) && !SKIP_TAGS.has(tag) && Number.isFinite(count) && count > 0) {
      clean[tag] = Math.min(5, count);
      if (Object.keys(clean).length >= 64) break;
    }
  }
  return clean;
}

export function targetRatingForItem(item) {
  if (!item) return DEFAULT_SKILL_RATING;
  if (item.difficulty && DIFFICULTY_TARGET_RATING[item.difficulty]) {
    return DIFFICULTY_TARGET_RATING[item.difficulty];
  }
  if (item.stageCount || item.isBoss) return 1450;
  if (item.tier === 'experienced') return 1300;
  if (item.tier === 'fresher') return 1000;
  return DEFAULT_SKILL_RATING;
}

export function extractConceptTags(item) {
  if (!item) return [];
  const raw = [];
  if (Array.isArray(item.tags)) raw.push(...item.tags);
  if (item.topic) raw.push(item.topic);
  if (item.category) raw.push(item.category);
  const out = [];
  const seen = new Set();
  for (const entry of raw) {
    const norm = String(entry || '').trim().toLowerCase().replace(/[^a-z0-9_\- ]+/g, '').slice(0, 40).trim();
    if (norm && !SKIP_TAGS.has(norm) && !seen.has(norm)) {
      seen.add(norm);
      out.push(norm);
    }
  }
  return out;
}

/**
 * Pure deterministic rating & weak-tag update on completion.
 * - Clean 1st-try solve with 0 hints & no solution viewed: +60..+80 rating, decrements matching weak tags by 1.
 * - Solved after 2+ wrong attempts, hints used, or solution viewed: -20..-40 rating, marks concept tags weak (needs 2 clean solves to clear).
 * - 1 wrong attempt with 0 hints & no solution viewed: gentle +20 rating.
 * - Already-solved repeat submissions do not change rating.
 */
export function computeAdaptiveOutcome(player, item, outcome = {}) {
  const prevRating = clampSkillRating(player?.skillRating);
  const prevWeak = normalizeWeakTags(player?.weakTags);
  const firstCompletion = outcome.firstCompletion !== false;
  if (!firstCompletion) {
    return {
      rating: prevRating,
      prevRating,
      delta: 0,
      weakTags: prevWeak,
      cleanFirstTry: false,
      struggled: false,
      repeat: true
    };
  }

  const attempts = Math.max(0, Math.floor(Number(outcome.attempts) || 0));
  const hintsUsed = Math.max(0, Math.floor(Number(outcome.hintsUsed) || 0));
  const solutionViewed = Boolean(outcome.solutionViewed);

  const cleanFirstTry = attempts === 0 && hintsUsed === 0 && !solutionViewed;
  const struggled = solutionViewed || hintsUsed > 0 || attempts >= 2;
  const target = targetRatingForItem(item);

  let rawDelta = 0;
  if (cleanFirstTry) {
    const tierBase = target >= 1350 ? 80 : target >= 1050 ? 70 : 60;
    rawDelta = target > prevRating + 150 ? Math.min(80, tierBase + 10) : tierBase;
  } else if (struggled) {
    if (solutionViewed) rawDelta = -40;
    else if (hintsUsed >= 2 || attempts >= 4) rawDelta = -30;
    else rawDelta = -20;
  } else {
    rawDelta = 20;
  }

  const nextRating = clampSkillRating(prevRating + rawDelta);
  const delta = nextRating - prevRating;

  const nextWeak = { ...prevWeak };
  const tags = extractConceptTags(item);
  if (struggled) {
    for (const tag of tags) {
      if (Object.keys(nextWeak).length < 64 || nextWeak[tag]) {
        nextWeak[tag] = 2;
      }
    }
  } else if (cleanFirstTry) {
    for (const tag of tags) {
      if (nextWeak[tag]) {
        const rem = nextWeak[tag] - 1;
        if (rem <= 0) delete nextWeak[tag];
        else nextWeak[tag] = rem;
      }
    }
  }

  return {
    rating: nextRating,
    prevRating,
    delta,
    weakTags: nextWeak,
    cleanFirstTry,
    struggled,
    repeat: false
  };
}

/** Mutates `player.skillRating` & `player.weakTags` in place right before savePlayer(). */
export function applyAdaptiveOutcome(player, item, outcome = {}) {
  const res = computeAdaptiveOutcome(player, item, outcome);
  if (player) {
    player.skillRating = res.rating;
    player.weakTags = res.weakTags;
  }
  return res;
}

const ZONE_ORDER_MAP = (() => {
  try {
    return Object.fromEntries(getZones().map((z, i) => [z.id, i]));
  } catch {
    return {};
  }
})();

const DIFF_ORDER = { Easy: 0, Medium: 1, Hard: 2 };

/**
 * Picks the best next unsolved Bug Hunt challenge matching the student's `skillRating`
 * and prioritizing any concept tags currently marked in `weakTags`.
 */
export function pickAdaptiveChallenge(player, { track = 'all', excludeId = null, previewOnly = false, challenges = null } = {}) {
  const rating = clampSkillRating(player?.skillRating);
  const weak = normalizeWeakTags(player?.weakTags);
  const done = new Set(Array.isArray(player?.completedMissions) ? player.completedMissions : []);
  const normTrack = String(track || 'all').toLowerCase();

  const pool = (challenges || getAllChallenges()).filter(c => {
    if (!c || c.id === excludeId || done.has(c.id)) return false;
    if (previewOnly && !isPreviewChallengeId(c.id)) return false;
    if (normTrack !== 'all' && String(c.language || 'c').toLowerCase() !== normTrack) return false;
    return true;
  });

  if (!pool.length) {
    return { challenge: null, rating, weakTagHit: false, targetDifficulty: preferredDifficulty(rating) };
  }

  const scored = pool.map(c => {
    const target = targetRatingForItem(c);
    const dist = Math.abs(target - rating);
    const cTags = extractConceptTags(c);
    const weakHits = cTags.reduce((acc, t) => acc + (weak[t] > 0 ? weak[t] : 0), 0);
    // Prioritize weak-tag warm-ups without throwing a Hard challenge at a beginner far above rating
    const reachPenalty = target > rating + 275 ? (target - rating - 275) * 2 : 0;
    const score = dist + reachPenalty - weakHits * 350;
    return {
      challenge: c,
      score,
      weakHits,
      dist,
      zIdx: ZONE_ORDER_MAP[c.zone] ?? 99,
      dIdx: DIFF_ORDER[c.difficulty] ?? 1
    };
  });

  scored.sort((a, b) =>
    a.score - b.score ||
    a.zIdx - b.zIdx ||
    a.dIdx - b.dIdx ||
    a.challenge.id.localeCompare(b.challenge.id)
  );

  const pick = scored[0];
  return {
    challenge: pick.challenge,
    score: pick.score,
    weakTagHit: pick.weakHits > 0,
    targetDifficulty: pick.challenge.difficulty || preferredDifficulty(rating),
    rating
  };
}

export function preferredDifficulty(rating) {
  const r = clampSkillRating(rating);
  if (r < 975) return 'Easy';
  if (r <= 1250) return 'Medium';
  return 'Hard';
}

export function adaptiveBannerHtml(player, { track = 'all' } = {}) {
  const rating = clampSkillRating(player?.skillRating);
  const weak = Object.keys(normalizeWeakTags(player?.weakTags));
  const targetDiff = preferredDifficulty(rating);
  const sub = weak.length
    ? `Rating ${rating} \u00B7 Targeting weak tags (${weak.slice(0, 2).join(', ')}) and ${targetDiff} difficulty`
    : `Rating ${rating} \u00B7 Automatically adjusts difficulty and targets weak tags`;

  return `
    <section class="adaptive-banner" aria-label="Smart Practice adaptive mode">
      <div class="adaptive-banner-copy">
        <div class="adaptive-banner-title">
          <span>Smart Practice \u00B7 Adaptive Mode</span>
          <span class="adaptive-rating-pill">Rating ${rating} \u00B7 ${escapeHtml(targetDiff)}</span>
        </div>
        <p class="adaptive-banner-sub">${escapeHtml(sub)}</p>
      </div>
      <button type="button" class="adaptive-cta" data-smart-practice data-track="${escapeHtml(track)}">
        <span>Start Smart Practice</span>
        ${icon('arrow-right', { size: 17, stroke: 2 })}
      </button>
    </section>`;
}

export function adaptiveBannerCss() {
  return `
    .adaptive-banner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem 1.5rem;
      padding: 1.05rem 1.25rem;
      margin-bottom: 1.25rem;
      background: var(--bg-card);
      border: 1px solid var(--border-color);
      border-left: 4px solid var(--accent-brand, #3D7A56);
      border-radius: var(--radius-lg, 12px);
    }
    .adaptive-banner-copy {
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
    }
    .adaptive-banner-title {
      margin: 0;
      font-size: 1.05rem;
      font-weight: 750;
      letter-spacing: -0.015em;
      color: var(--text-heading);
      display: flex;
      align-items: center;
      gap: 0.5rem;
      flex-wrap: wrap;
    }
    .adaptive-rating-pill {
      font-family: var(--font-code, 'JetBrains Mono', monospace);
      font-size: 0.74rem;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      padding: 0.15rem 0.55rem;
      border-radius: 999px;
      border: 1px solid var(--border-color);
      background: var(--bg-tertiary, var(--bg-181c24));
      color: var(--text-secondary);
    }
    .adaptive-banner-sub {
      margin: 0;
      font-size: 0.875rem;
      line-height: 1.45;
      color: var(--text-secondary);
      font-variant-numeric: tabular-nums;
    }
    .adaptive-cta {
      flex: none;
      min-height: 48px;
      padding: 0.7rem 1.45rem;
      border-radius: 999px;
      border: 1px solid var(--accent-brand, #3D7A56);
      background: var(--accent-brand, #3D7A56);
      color: var(--on-brand, #ffffff);
      font: inherit;
      font-size: 0.92rem;
      font-weight: 700;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.45rem;
      cursor: pointer;
      white-space: nowrap;
      transition: background 0.15s ease, border-color 0.15s ease;
    }
    .adaptive-cta:hover {
      background: var(--accent-brand-strong, #2F6F4E);
      border-color: var(--accent-brand-strong, #2F6F4E);
    }
    @media (max-width: 720px) {
      .adaptive-banner {
        flex-direction: column;
        align-items: stretch;
        padding: 0.95rem 1rem;
      }
      .adaptive-cta {
        width: 100%;
      }
    }
  `;
}
