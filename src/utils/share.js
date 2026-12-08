// share.js — one-click "Share Result": builds a short summary and copies it to the clipboard.
import { showToast } from './helpers.js';
import { apiGetLeaderboard } from './api.js';
import { getAuthUser } from '../game/auth.js';

export const SHARE_URL = 'https://bug-hunt-iota.vercel.app';

/** Copy text; works on https/localhost via the Clipboard API and falls back to a hidden textarea. */
export async function copyToClipboard(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch { /* fall through to the legacy path */ }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.cssText = 'position:fixed;top:-1000px;opacity:0;';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

/** Copy + toast. Returns whether the copy worked. */
export async function shareText(text) {
  const ok = await copyToClipboard(text);
  showToast(ok ? 'Copied to clipboard!' : 'Could not copy. Select the text manually.', ok ? 'success' : 'error');
  return ok;
}

// ---- rank lookup (cached, so the click handler can copy synchronously inside the user gesture) -------------
let standing = null; // { rank, total, at }
const STANDING_TTL_MS = 60 * 1000;

export function getCachedStanding() {
  return standing && Date.now() - standing.at < STANDING_TTL_MS ? standing : null;
}

/** Fetch the signed-in player's current rank (no-op for guests). Safe to call repeatedly. */
export async function prefetchStanding() {
  if (!getAuthUser()) return null;
  if (getCachedStanding()) return standing;
  try {
    const res = await apiGetLeaderboard();
    if (res && res.ok && Array.isArray(res.leaderboard)) {
      const me = res.leaderboard.find(e => e.isCurrentUser);
      if (me) {
        // The API lists at most the top 100: only quote a total when it is the real number of hunters.
        const total = res.leaderboard.length < 100 ? res.leaderboard.length : null;
        standing = { rank: Number(me.rank) || null, total, at: Date.now() };
      }
    }
  } catch { /* offline: the share text simply has no rank line */ }
  return getCachedStanding();
}

const rankLine = (rank, total) => (rank ? `Rank #${rank}${total ? ` of ${total}` : ''} on the leaderboard` : '');

/** Share text for a solved mission. `stats` = { level, bugsFixed }. */
export function challengeShareText({ challenge, result, stats, rank, total }) {
  const lang = { c: 'C', cpp: 'C++', java: 'Java', python: 'Python' }[challenge.language] || String(challenge.language || '').toUpperCase();
  const lines = [`🐛 Bug squashed on BUG HUNT!`];
  const reward = result && result.isFirstCompletion && result.xpEarned ? ` · +${result.xpEarned} XP` : '';
  lines.push(`"${challenge.title}" (${lang})${reward}`);
  if (stats && !(result && result.isPreview)) {
    lines.push(`Level ${stats.level} · ${stats.bugsFixed} bug${stats.bugsFixed === 1 ? '' : 's'} fixed${rank ? ` · ${rankLine(rank, total)}` : ''}`);
  }
  lines.push(result && result.isPreview ? `Try it free, no login needed: ${SHARE_URL}` : `Can you out-debug me? ${SHARE_URL}`);
  return lines.join('\n');
}

/** Share text for the leaderboard row. */
export function leaderboardShareText({ rank, total, xp, level, bugsFixed }) {
  const lines = [`🏆 My BUG HUNT standing: ${rankLine(rank, total) || 'on the leaderboard'}`];
  lines.push(`Level ${level} · ${Number(xp).toLocaleString('en-US')} XP · ${bugsFixed} bug${bugsFixed === 1 ? '' : 's'} fixed`);
  lines.push(`Think you can beat it? ${SHARE_URL}`);
  return lines.join('\n');
}
