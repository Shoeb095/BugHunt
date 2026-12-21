// preview.js: Quick Preview, the no-login guest trial.
//
// A visitor can try one representative mission per language without an account. Nothing about a guest ever
// reaches the database: their trial solves live only in localStorage (see preview-store.js) and are handed to
// the sign-up request so the server can credit them to the brand-new account (see server/api.js).
import { PREVIEW_CHALLENGE_IDS, isPreviewChallengeId } from '../data/preview-challenges.js';
import { getAllChallenges } from '../data/challenges.js';
import { isLoggedIn } from './auth.js';
import { getPreviewSolves } from './preview-store.js';
import { icon } from '../utils/icons.js';

export * from './preview-store.js';
export { PREVIEW_CHALLENGE_IDS, isPreviewChallengeId };

/** True for a logged-out visitor: they only get the preview missions. */
export function isPreviewMode() {
  return !isLoggedIn();
}

/** Whether this visitor may open the mission right now. */
export function canPlayChallenge(id) {
  return isLoggedIn() || isPreviewChallengeId(id);
}

/** "Sign up free to unlock all 228 levels": the count follows the real mission list. */
export function unlockAllText() {
  return `Sign up free to unlock all ${getAllChallenges().length} missions`;
}

/** Slim banner shown at the top of the map and the mission screen while previewing. */
export function previewBannerHtml() {
  const solved = getPreviewSolves().length;
  return `
    <div class="preview-banner" role="status">
      <span class="preview-banner-text"><strong class="with-ico">${icon('zap', { size: 14, stroke: 2 })}Quick preview</strong><span class="preview-banner-count">${solved} of ${PREVIEW_CHALLENGE_IDS.length} free missions tried.</span> ${unlockAllText()}.</span>
      <button type="button" class="preview-banner-cta" data-preview-signup>Sign up free</button>
    </div>`;
}

export const PREVIEW_BANNER_CSS = `
  .preview-banner { display: flex; align-items: center; justify-content: center; gap: 0.75rem; flex-wrap: wrap; padding: 0.45rem 0.9rem; background: var(--bg-card); border-bottom: 1px solid var(--border-color); color: var(--text-secondary); font-size: 0.8rem; line-height: 1.35; text-align: center; }
  @media (max-width: 480px) { .preview-banner { padding: 0.35rem 0.6rem; gap: 0.4rem; font-size: 0.74rem; } .preview-banner-count { display: none; } }
  .preview-banner strong { color: var(--accent-primary); font-weight: 700; }
  .preview-banner-cta { background: var(--accent-brand, var(--accent-primary)); color: var(--on-brand, var(--on-accent)); border: none; border-radius: 999px; padding: 0.25rem 0.85rem; font-size: 0.75rem; font-weight: 700; cursor: pointer; transition: background 0.15s ease; }
  .preview-banner-cta:hover { background: var(--accent-brand-strong, var(--accent-primary)); }
  .preview-lock-badge { display: inline-flex; align-items: center; gap: 0.35rem; background: color-mix(in srgb, var(--accent-warning) 12%, transparent); color: var(--accent-warning); border: 1px solid color-mix(in srgb, var(--accent-warning) 30%, transparent); border-radius: 999px; padding: 0.15rem 0.6rem; font-size: 0.72rem; font-weight: 600; }
  .preview-free-pill { background: color-mix(in srgb, var(--accent-primary) 12%, transparent); color: var(--accent-primary); border: 1px solid color-mix(in srgb, var(--accent-primary) 28%, transparent); border-radius: 999px; padding: 0.05rem 0.5rem; font-size: 0.65rem; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase; }
`;
