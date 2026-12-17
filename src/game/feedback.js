// feedback.js: the helpful / not helpful + "Report issue" bar shown under every question in the six modules, plus
// per-question attempt tracking (Review Mistakes, the admin's "Top Struggled Challenges", mock-test summaries).
//
// Votes and reports go to the server (/api/feedback*) with the question's id, title, module and language; the
// server adds the student's identity from the session and the timestamp. Guests see a sign-in prompt instead.
import { isLoggedIn, getAuthUser, openAuthModal } from './auth.js';
import { apiVote, apiSendFeedback, apiRecordAttempts, apiMyMistakes } from '../utils/api.js';
import { escapeHtml, showToast } from '../utils/helpers.js';
import { icon } from '../utils/icons.js';
import { catalogItem } from '../data/catalog.js';
import { noteMockAttempt } from './mock-timer.js';

export const REVIEW_THRESHOLD = 2; // wrong answers before a question is bookmarked for review

const REASONS = ['Unclear hint', 'Wrong test case', 'My valid fix was rejected', 'Typo / wording', 'Other'];

const userKey = (name) => `bughunt_${name}:${(getAuthUser() && getAuthUser().id) || 'guest'}`;
function readMap(name) {
  try { const v = JSON.parse(localStorage.getItem(userKey(name)) || '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; }
}
function writeMap(name, map) {
  try { localStorage.setItem(userKey(name), JSON.stringify(map)); } catch { /* storage full or blocked */ }
}

const ctxOf = (el) => ({
  itemId: el.dataset.fbId,
  module: el.dataset.fbModule,
  language: el.dataset.fbLang || '',
  title: el.dataset.fbTitle || ''
});

/** Markup for the bar. `ctx` = { id, title, module, language }. */
export function feedbackBarHtml(ctx) {
  if (!ctx || !ctx.id) return '';
  ensureStyles();
  const attrs = `data-fb data-fb-id="${escapeHtml(ctx.id)}" data-fb-module="${escapeHtml(ctx.module)}" data-fb-lang="${escapeHtml(ctx.language || '')}" data-fb-title="${escapeHtml(String(ctx.title || '').slice(0, 120))}"`;
  if (!isLoggedIn()) {
    return `<div class="fb-bar" ${attrs}><span class="fb-q">Sign in to rate this question or report a problem.</span><button type="button" class="fb-btn" data-fb-signin>Sign in</button></div>`;
  }
  const vote = readMap('votes')[ctx.id] || 0;
  return `
    <div class="fb-bar" ${attrs}>
      <div class="fb-row">
        <span class="fb-q">Was this useful?</span>
        <button type="button" class="fb-btn fb-vote${vote === 1 ? ' is-on' : ''}" data-fb-vote="1" aria-pressed="${vote === 1}" aria-label="Helpful">${icon('thumbs-up', { size: 16 })}<span>Helpful</span></button>
        <button type="button" class="fb-btn fb-vote${vote === -1 ? ' is-on is-down' : ''}" data-fb-vote="-1" aria-pressed="${vote === -1}" aria-label="Not helpful">${icon('thumbs-down', { size: 16 })}<span>Not helpful</span></button>
        <button type="button" class="fb-btn fb-open" data-fb-open aria-expanded="false">${icon('message-square-warning', { size: 16 })}<span>Report issue</span></button>
      </div>
      <form class="fb-form" data-fb-form hidden>
        <div class="fb-reasons" role="group" aria-label="What is the problem?">
          ${REASONS.map(r => `<button type="button" class="fb-reason" data-fb-reason="${escapeHtml(r)}">${escapeHtml(r)}</button>`).join('')}
        </div>
        <label class="fb-label">Tell the instructor what happened (your fix, the hint, the test that looks wrong)
          <textarea class="fb-text" maxlength="1000" rows="3" placeholder="e.g. I used ++i instead of i++ and it was rejected"></textarea>
        </label>
        <div class="fb-row">
          <button type="submit" class="fb-btn fb-send">Send to admin</button>
          <button type="button" class="fb-btn" data-fb-cancel>Cancel</button>
          <span class="fb-status" role="status" aria-live="polite"></span>
        </div>
      </form>
    </div>`;
}

// ---------------------------------------------------------------- attempts and Review Mistakes

/** Record a right or wrong answer. Never throws; the server copy is best effort. */
export function recordAttempt(ctx, passed) {
  if (!ctx || !ctx.id) return;
  const map = readMap('mistakes');
  const e = map[ctx.id] || { fails: 0, solves: 0 };
  if (passed) e.solves += 1; else e.fails += 1;
  Object.assign(e, { module: ctx.module, language: ctx.language || '', title: String(ctx.title || '').slice(0, 120), last: Date.now() });
  map[ctx.id] = e;
  writeMap('mistakes', map);
  noteMockAttempt(ctx, passed);
  if (isLoggedIn()) {
    queueAttempt(ctx, Boolean(passed));
  }
}

// Lab-scale batching: wrong answers are collected per question and sent together (every 30 s, on a solve, or when
// the tab is hidden), so a class of hundreds does not turn every mistyped answer into a database write.
const FLUSH_MS = 30000;
const pending = new Map(); // itemId -> { itemId, module, language, title, fails, passed }
let flushTimer = null;

function queueAttempt(ctx, passed) {
  const e = pending.get(ctx.id) || { itemId: ctx.id, module: ctx.module, language: ctx.language || '', title: String(ctx.title || '').slice(0, 120), fails: 0, passed: false };
  if (passed) e.passed = true; else e.fails += 1;
  pending.set(ctx.id, e);
  if (passed) { flushAttempts(); return; }
  if (!flushTimer) flushTimer = setTimeout(() => flushAttempts(), FLUSH_MS);
}

/** Send everything queued (one request). Called on a solve, after FLUSH_MS, and when the page is hidden. */
export function flushAttempts(keepalive = false) {
  if (flushTimer) { clearTimeout(flushTimer); flushTimer = null; }
  if (!pending.size || !isLoggedIn()) { pending.clear(); return; }
  const batch = [...pending.values()].slice(0, 50);
  pending.clear();
  apiRecordAttempts(batch, keepalive).catch(() => {});
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushAttempts(true); });
  window.addEventListener('pagehide', () => flushAttempts(true));
}

/** Questions answered wrong REVIEW_THRESHOLD+ times, newest first, with their catalog entry. */
export function getReviewMistakes() {
  return Object.entries(readMap('mistakes'))
    .filter(([, e]) => e.fails >= REVIEW_THRESHOLD)
    .map(([id, e]) => ({ id, ...e, item: catalogItem(id) }))
    .sort((a, b) => (b.last || 0) - (a.last || 0));
}

/** Merge the server's record (another device's mistakes) into the local list. */
export async function syncMistakesFromServer() {
  if (!isLoggedIn()) return false;
  const res = await apiMyMistakes();
  if (!res.ok || !Array.isArray(res.mistakes)) return false;
  const map = readMap('mistakes');
  for (const m of res.mistakes) {
    const e = map[m.item_id] || { fails: 0, solves: 0 };
    e.fails = Math.max(e.fails, Number(m.fails) || 0);
    e.solves = Math.max(e.solves, Number(m.solves) || 0);
    e.module = e.module || m.module;
    e.language = e.language || m.language;
    e.last = Math.max(e.last || 0, Date.parse(m.last_attempt_at) || 0);
    map[m.item_id] = e;
  }
  writeMap('mistakes', map);
  return true;
}

// ---------------------------------------------------------------- one delegated listener for every bar

let wired = false;
function wire() {
  if (wired || typeof document === 'undefined') return;
  wired = true;

  document.addEventListener('click', async (e) => {
    const bar = e.target.closest('[data-fb]');
    if (!bar) return;

    if (e.target.closest('[data-fb-signin]')) { openAuthModal({}); return; }

    const voteBtn = e.target.closest('[data-fb-vote]');
    if (voteBtn) {
      const ctx = ctxOf(bar);
      const votes = readMap('votes');
      const clicked = Number(voteBtn.dataset.fbVote);
      const next = votes[ctx.itemId] === clicked ? 0 : clicked; // clicking the active thumb clears the vote
      bar.querySelectorAll('[data-fb-vote]').forEach(b => {
        const on = Number(b.dataset.fbVote) === next;
        b.classList.toggle('is-on', on);
        b.classList.toggle('is-down', on && next === -1);
        b.setAttribute('aria-pressed', String(on));
      });
      const res = await apiVote(ctx, next);
      if (res.ok) {
        if (next) votes[ctx.itemId] = next; else delete votes[ctx.itemId];
        writeMap('votes', votes);
        if (next === -1) showToast('Thanks. The instructor will see this. Add a note to say what was wrong.', 'info');
      } else {
        showToast(res.message || 'Could not save your vote.', 'error');
      }
      return;
    }

    if (e.target.closest('[data-fb-open]')) {
      const form = bar.querySelector('[data-fb-form]');
      const open = form.hidden;
      form.hidden = !open;
      bar.querySelector('[data-fb-open]').setAttribute('aria-expanded', String(open));
      if (open) bar.querySelector('.fb-text').focus();
      return;
    }

    if (e.target.closest('[data-fb-cancel]')) {
      bar.querySelector('[data-fb-form]').hidden = true;
      bar.querySelector('[data-fb-open]').setAttribute('aria-expanded', 'false');
      return;
    }

    const reason = e.target.closest('[data-fb-reason]');
    if (reason) {
      const ta = bar.querySelector('.fb-text');
      const tag = `[${reason.dataset.fbReason}] `;
      if (!ta.value.startsWith(tag)) ta.value = tag + ta.value.replace(/^\[[^\]]*\]\s*/, '');
      ta.focus();
    }
  });

  document.addEventListener('submit', async (e) => {
    const form = e.target.closest('[data-fb-form]');
    if (!form) return;
    e.preventDefault();
    const bar = form.closest('[data-fb]');
    const ctx = ctxOf(bar);
    const text = form.querySelector('.fb-text').value.trim();
    const status = form.querySelector('.fb-status');
    if (text.length < 3) { status.textContent = 'Write a short note first.'; return; }
    const send = form.querySelector('.fb-send');
    send.disabled = true;
    status.textContent = 'Sending…';
    const res = await apiSendFeedback(ctx, text, readMap('votes')[ctx.itemId] || 0);
    send.disabled = false;
    if (res.ok && res.success) {
      form.querySelector('.fb-text').value = '';
      status.textContent = '';
      form.hidden = true;
      showToast(res.message || 'Sent to the administrator.', 'success');
    } else {
      status.textContent = res.message || 'Could not send. Try again.';
    }
  });
}
wire();

function ensureStyles() {
  if (typeof document === 'undefined' || document.getElementById('fb-styles')) return;
  const style = document.createElement('style');
  style.id = 'fb-styles';
  style.textContent = `
  .fb-bar { margin-top: 1rem; padding: 0.7rem 0.85rem; border: 1px dashed var(--border-color); border-radius: 0.65rem; display: flex; flex-direction: column; gap: 0.6rem; font-size: 0.85rem; color: var(--text-secondary); }
  .fb-row { display: flex; flex-wrap: wrap; align-items: center; gap: 0.45rem 0.6rem; }
  .fb-q { font-weight: 600; margin-right: 0.2rem; }
  .fb-btn { display: inline-flex; align-items: center; gap: 0.3rem; min-height: 2.1rem; padding: 0.25rem 0.75rem; border-radius: 999px; border: 1px solid var(--border-color); background: var(--bg-tertiary); color: var(--text-primary); font: inherit; font-size: 0.82rem; cursor: pointer; }
  .fb-btn:hover:not(:disabled) { border-color: var(--accent-primary); }
  .fb-btn:focus-visible { outline: 2px solid var(--accent-primary); outline-offset: 2px; }
  .fb-vote.is-on { border-color: var(--accent-primary); background: rgb(var(--brand-rgb) / 0.14); color: var(--text-heading); font-weight: 700; }
  .fb-vote.is-on.is-down { border-color: rgb(var(--danger-rgb)); background: rgba(var(--danger-rgb), 0.14); }
  .fb-send { background: var(--accent-primary); color: var(--on-accent); border-color: transparent; font-weight: 700; }
  .fb-form { display: flex; flex-direction: column; gap: 0.5rem; }
  .fb-form[hidden] { display: none; }
  .fb-reasons { display: flex; flex-wrap: wrap; gap: 0.35rem; }
  .fb-reason { padding: 0.2rem 0.6rem; border-radius: 999px; border: 1px solid var(--border-color); background: transparent; color: var(--text-secondary); font: inherit; font-size: 0.76rem; cursor: pointer; }
  .fb-reason:hover { border-color: var(--accent-primary); color: var(--text-primary); }
  .fb-label { display: flex; flex-direction: column; gap: 0.3rem; font-size: 0.78rem; font-weight: 600; }
  .fb-text { width: 100%; box-sizing: border-box; padding: 0.55rem 0.7rem; border-radius: 0.5rem; border: 1px solid var(--border-color); background: var(--bg-input, var(--bg-secondary)); color: var(--text-primary); font: inherit; font-size: 0.88rem; resize: vertical; }
  .fb-status { font-size: 0.78rem; color: var(--text-muted); }
  @media (max-width: 768px) { .fb-btn { min-height: 44px; } .fb-vote span { display: none; } }
  `;
  document.head.appendChild(style);
}
