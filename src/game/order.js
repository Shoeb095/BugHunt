// order.js: per-account question order ("anti-copy lab mode").
//
// Missions, drills and interview items are shown in a deterministic shuffle seeded by the account's user id plus a
// server-side salt (users.shuffle_salt). Two students on the same lab get different sequences; the same student
// gets the same sequence on every device. Progress is tracked by item id, so the order never affects what counts
// as solved. "Shuffle Order" rotates the salt (POST /api/player/shuffle). Guests keep the authored order.
import { load, save, KEYS } from '../utils/storage.js';
import { apiRotateShuffle } from '../utils/api.js';
import { showToast } from '../utils/helpers.js';

export const ORDER_CHANGED_EVENT = 'hunt:orderchange';

/** FNV-1a, 32 bit: tiny, fast and stable across browsers and Node. */
export function fnv1a(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** A second, differently-mixed hash so ties and the rare FNV collision still sort deterministically. */
function mix(str) {
  let h = 5381;
  for (let i = 0; i < str.length; i++) h = (Math.imul(h, 33) ^ str.charCodeAt(i)) >>> 0;
  return h >>> 0;
}

/**
 * Deterministically reorder `items` for `seed` (any string). Same seed + scope + items => same order.
 * `scope` keeps different lists from sharing one permutation. A falsy seed returns the authored order.
 */
export function orderBySeed(items, seed, scope = '', idOf = (x) => x.id) {
  if (!seed) return items.slice();
  return items
    .map((item, index) => {
      const key = `${seed}|${scope}|${idOf(item)}`;
      return { item, index, a: fnv1a(key), b: mix(key) };
    })
    .sort((x, y) => x.a - y.a || x.b - y.b || x.index - y.index)
    .map(x => x.item);
}

const DIFFICULTY_RANK = { Easy: 0, Medium: 1, Hard: 2 };

/**
 * Keep a fixed progression of tiers (lower rank first) and shuffle per account only INSIDE each tier, so a harder
 * question is never placed ahead of an easier one. `rankOf(item)` returns the tier number.
 */
export function orderByRank(items, scope = '', rankOf = () => 0, seed = getShuffleSeed()) {
  const groups = new Map();
  items.forEach(it => { const r = rankOf(it); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(it); });
  return [...groups.keys()].sort((a, b) => a - b).flatMap(r => orderBySeed(groups.get(r), seed, `${scope}|${r}`));
}

export const difficultyRank = (x) => DIFFICULTY_RANK[x.difficulty] ?? 9;

/** Easy, then Medium, then Hard (the progression stays), shuffled per account inside each difficulty. */
export function orderByDifficulty(items, scope = '') {
  return orderByRank(items, scope, difficultyRank);
}

/** `userId:salt` for the signed-in account, or '' for guests. */
export function getShuffleSeed() {
  const auth = load(KEYS.AUTH);
  if (!auth || !auth.id) return '';
  return `${auth.id}:${auth.shuffle_salt || ''}`;
}

export function orderItems(items, scope = '', idOf) {
  return orderBySeed(items, getShuffleSeed(), scope, idOf);
}

export function canShuffle() {
  return Boolean(getShuffleSeed());
}

/** Ask the server for a fresh salt, store it, and tell pages to redraw. Resolves to true on success. */
export async function rerollOrder() {
  const res = await apiRotateShuffle();
  if (!res || !res.ok || !res.shuffle_salt) return false;
  const auth = load(KEYS.AUTH);
  if (auth) save(KEYS.AUTH, { ...auth, shuffle_salt: res.shuffle_salt });
  window.dispatchEvent(new CustomEvent(ORDER_CHANGED_EVENT));
  return true;
}

/** The "Shuffle Order" button used in the practice views (hidden for guests, who have no account to seed from). */
export function shuffleButtonHtml(extraClass = '') {
  if (!canShuffle()) return '';
  return `<button type="button" class="shuffle-order-btn ${extraClass}" data-shuffle-order title="Re-roll the order of questions for your account. Your solved questions stay solved."><span class="material-symbols-outlined" aria-hidden="true">shuffle</span>Shuffle order</button>`;
}

if (typeof document !== 'undefined') {
  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-shuffle-order]');
    if (!btn || btn.disabled) return;
    btn.disabled = true;
    const ok = await rerollOrder();
    btn.disabled = false;
    if (!ok) {
      showToast('Could not shuffle right now. Check your connection and try again.', 'error');
      return;
    }
    // Re-render the current page so the new order shows at once
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
}
