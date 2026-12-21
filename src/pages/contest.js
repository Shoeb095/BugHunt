// contest.js: the student contest arena at /contest/<slug> (served as #/contest/<slug>).
//
// Flow: sign in (or sign up) -> optional 4-digit PIN -> join, which starts a personal countdown (the contest's
// duration, never past its end) -> answer the questions -> live event leaderboard. Every answer is checked again on
// the server (src/game/contest-check.js); only solves are written. Leaving the tab during the countdown shows a
// warning and is counted for the instructor. Contest points are separate from all-time XP, but a solve also counts
// as normal progress in its own module.
import { apiContest, apiJoinContest, apiContestSubmit, apiContestTabSwitch, apiContestLeaderboard } from '../utils/api.js';
import { isLoggedIn, openAuthModal } from '../game/auth.js';
import { escapeHtml, showToast } from '../utils/helpers.js';
import { highlightCode } from '../utils/syntax.js';
import { contestItem, contestQuestion, contestPoints } from '../game/contest-check.js';
import { MODULE_BY_ID, LANGUAGE_LABEL } from '../data/catalog.js';
import { feedbackBarHtml } from '../game/feedback.js';
import { creditContestSolve } from '../game/player.js';
import { CODEIQ_BLANK } from '../data/codeiq-data.js';
import { icon } from '../utils/icons.js';
import { buildGoogleCalendarUrl } from '../utils/calendar.js';

const MEDAL_INK = ['var(--tx-fbbf24)', 'var(--text-muted)', 'var(--tx-fb923c)'];

let view = null; // { slug, data, open, drafts, choices, orders, board, warn, lastSwitch, clockOffset }
let timers = [];
let listeners = [];

const mmss = (ms) => {
  const t = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};
const when = (iso) => (iso ? new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '—');
const now = () => Date.now() + (view ? view.clockOffset : 0);

function deadlineMs() {
  const d = view && view.data;
  if (!d || !d.entry) return 0;
  return Math.min(Date.parse(d.entry.deadline_at), Date.parse(d.contest.ends_at));
}
function isActive() {
  const d = view && view.data;
  return Boolean(d && d.entry && d.contest.status === 'live' && now() < deadlineMs());
}
const solvedSet = () => new Set(((view && view.data && view.data.solved) || []).map(s => s.id));

// ---------------------------------------------------------------- question rendering
function codeBox(code, lang) {
  return `<pre class="cx-code"><code>${highlightCode(String(code || ''), lang || 'c')}</code></pre>`;
}

function questionBody(id) {
  const entry = contestItem(id);
  const q = contestQuestion(id);
  if (!entry || !q) return '<p>This question is no longer available.</p>';
  const lang = q.language || entry.language;
  const locked = !isActive() || solvedSet().has(id);
  const disabled = locked ? 'disabled' : '';
  const choice = view.choices[id];
  const options = (opts) => `<div class="cx-options">${opts.map((o, i) => `
      <button type="button" class="cx-option${choice === i ? ' is-on' : ''}" data-cx-choice="${i}" ${disabled}>
        <span class="cx-letter">${String.fromCharCode(65 + i)}</span><span>${escapeHtml(o)}</span></button>`).join('')}</div>`;
  const textInput = (placeholder) => `<input class="cx-input" data-cx-text value="${escapeHtml(view.drafts[id] || '')}" placeholder="${escapeHtml(placeholder)}" autocomplete="off" autocapitalize="off" spellcheck="false" ${disabled}>`;
  const editor = (starter) => `<textarea class="cx-editor" data-cx-code spellcheck="false" autocomplete="off" autocapitalize="off" wrap="off" rows="${Math.min(26, Math.max(8, String(starter).split('\n').length + 1))}" ${disabled}>${escapeHtml(view.drafts[id] ?? starter)}</textarea>`;

  let body = '';
  if (entry.module === 'bughunt') {
    body = q.mode === 'predict-output'
      ? `<p>${escapeHtml(q.description)}</p>${codeBox(q.buggyCode, lang)}<label class="cx-label">What does it print?</label>${textInput('Exact output')}`
      : `<p>${escapeHtml(q.description)}</p>${editor(q.buggyCode)}`;
  } else if (entry.module === 'boss') {
    body = `<p>${escapeHtml(q.briefing || q.subtitle || '')}</p><ul class="cx-symptoms">${(q.bugs || []).map(b => `<li>${escapeHtml(b.symptom)}</li>`).join('')}</ul>${editor(q.buggyCode)}`;
  } else if (entry.module === 'interview') {
    if (q.kind === 'viva') body = `${codeBox(q.code, lang)}<p class="cx-q">${escapeHtml(q.question)}</p>${options(q.options)}`;
    else if (q.kind === 'recall') body = `${codeBox(q.code, lang)}<p class="cx-q">${escapeHtml(q.question)}</p>${textInput(q.answerType === 'complexity' ? 'e.g. O(n log n)' : 'Exact output')}`;
    else body = `<p>${escapeHtml(q.scenario)}</p>${editor(q.buggyCode)}`;
  } else if (entry.module === 'codeiq') {
    if (q.type === 'find-line') {
      const line = view.choices[id];
      body = `<p class="cx-q">${escapeHtml(q.prompt)}</p><div class="cx-lines">${q.lines.map(l => `
        <button type="button" class="cx-line${line === l.line ? ' is-on' : ''}" data-cx-line="${l.line}" ${disabled}><span>${l.line}</span><code>${escapeHtml(l.text)}</code></button>`).join('')}</div>`;
    } else if (q.type === 'order-code') {
      const order = view.orders[id] || q.blocks.map(b => b.id);
      view.orders[id] = order;
      const byId = Object.fromEntries(q.blocks.map(b => [b.id, b]));
      body = `<p class="cx-q">${escapeHtml(q.instruction)}</p><ol class="cx-order">${order.map((bid, i) => `
        <li><code>${escapeHtml(byId[bid].text)}</code><span>
          <button type="button" data-cx-move="${i}" data-dir="-1" aria-label="Move up" ${disabled || (i === 0 ? 'disabled' : '')}>${icon('chevron-up', { size: 16 })}</button>
          <button type="button" data-cx-move="${i}" data-dir="1" aria-label="Move down" ${disabled || (i === order.length - 1 ? 'disabled' : '')}>${icon('chevron-down', { size: 16 })}</button></span></li>`).join('')}</ol>`;
    } else {
      const code = q.code || (q.codeTemplate ? q.codeTemplate.replace(CODEIQ_BLANK, '_____') : '');
      body = `${code ? codeBox(code, lang) : ''}${q.question ? `<p class="cx-q">${escapeHtml(q.question)}</p>` : ''}${options(q.options)}`;
    }
  }
  const solved = solvedSet().has(id);
  return `
    ${body}
    <div class="cx-actions">
      ${solved ? `<span class="cx-solved">${icon('circle-check', { size: 15 })}Solved</span>` : `<button type="button" class="cx-submit" data-cx-submit ${disabled}>Submit answer</button>`}
      <span class="cx-status" role="status" aria-live="polite"></span>
    </div>
    ${feedbackBarHtml({ id, title: entry.title, module: entry.module, language: entry.language })}`;
}

function questionsHtml() {
  const d = view.data;
  const done = solvedSet();
  return `<ol class="cx-list">${d.contest.challenge_ids.map((id, i) => {
    const entry = contestItem(id);
    if (!entry) return '';
    const open = view.open === id;
    return `
      <li class="cx-item${done.has(id) ? ' is-done' : ''}${open ? ' is-open' : ''}" data-cx-id="${escapeHtml(id)}">
        <button type="button" class="cx-head" data-cx-toggle aria-expanded="${open}">
          <span class="cx-num">${done.has(id) ? icon('check', { size: 15, stroke: 2.5 }) : i + 1}</span>
          <span class="cx-title">${escapeHtml(entry.title)}</span>
          <span class="cx-meta">${escapeHtml(MODULE_BY_ID[entry.module].short)}${entry.language ? ` · ${escapeHtml(LANGUAGE_LABEL[entry.language])}` : ''}</span>
          <span class="cx-pts">${contestPoints(id)} pts</span>
        </button>
        ${open ? `<div class="cx-body">${questionBody(id)}</div>` : ''}
      </li>`;
  }).join('')}</ol>`;
}

function boardHtml() {
  const rows = view.board || [];
  if (!rows.length) return '<p class="cx-muted">No solves yet. The board fills in as people score.</p>';
  return `<table class="cx-board"><thead><tr><th>#</th><th>Player</th><th>Score</th><th>Solved</th><th>Last solve</th></tr></thead><tbody>${rows.slice(0, 50).map(r => `
    <tr class="${r.isCurrentUser ? 'is-me' : ''}"><td>${r.rank <= 3 ? `<span class="cx-medal" style="--m:${MEDAL_INK[r.rank - 1]}">${r.rank}</span>` : r.rank}</td><td>${escapeHtml(r.username)}${r.isCurrentUser ? ' <span class="cx-you">You</span>' : ''}</td>
      <td><strong>${r.score}</strong></td><td>${r.solved}</td><td>${r.finished_at ? new Date(r.finished_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '—'}</td></tr>`).join('')}</tbody></table>`;
}

function pageHtml() {
  if (!view.data) return view.error ? `<div class="cx-card"><h1>Contest not found</h1><p>${escapeHtml(view.error)}</p><a class="cx-submit" href="#/dashboard">Back to the dashboard</a></div>` : '<div class="cx-card"><p>Loading contest…</p></div>';
  const d = view.data;
  const c = d.contest;
  const calBtn = c.status !== 'ended'
    ? `<a class="cx-cal-btn" href="${escapeHtml(buildGoogleCalendarUrl(c))}" target="_blank" rel="noopener noreferrer">${icon('calendar', { size: 15, stroke: 2 })}<span>Add to Google Calendar</span></a>`
    : '';
  const header = `
    <header class="cx-hero">
      <div class="cx-hero-top">
        <div>
          <span class="cx-kicker">${c.status === 'live' ? '<span class="cx-live-dot" aria-hidden="true"></span>Live now' : c.status === 'upcoming' ? 'Starts soon' : 'Ended'}</span>
          <h1>${escapeHtml(c.title)}</h1>
          ${c.description ? `<p>${escapeHtml(c.description)}</p>` : ''}
          <p class="cx-muted">${escapeHtml(when(c.starts_at))} – ${escapeHtml(when(c.ends_at))} · ${c.question_count} questions · ${c.duration_minutes}-minute countdown${c.has_pin ? ' · PIN required' : ''}</p>
        </div>
        ${calBtn ? `<div class="cx-hero-actions">${calBtn}</div>` : ''}
      </div>
    </header>`;

  let main;
  if (!d.signed_in) {
    main = `<div class="cx-card"><h2>Sign in to take part</h2><p>Use your BUG HUNT account, or create one in a few seconds.</p><div class="cx-card-actions"><button type="button" class="cx-submit" data-cx-signin>Sign in / Sign up</button>${calBtn}</div></div>`;
  } else if (!d.entry && c.status === 'upcoming') {
    main = `<div class="cx-card"><h2>Starts in <span data-cx-starts>${mmss(Date.parse(c.starts_at) - now())}</span></h2><p>Keep this page open: the Join button appears when the contest starts.</p><div class="cx-card-actions">${calBtn}</div></div>`;
  } else if (!d.entry && c.status === 'live') {
    main = `<div class="cx-card"><h2>Ready?</h2>
      <p>Your personal ${c.duration_minutes}-minute countdown starts when you join${Date.parse(c.ends_at) - now() < c.duration_minutes * 60000 ? ' (shorter, because the contest closes sooner)' : ''}. Stay on this tab: leaving it is recorded and shown to your instructor.</p>
      <form class="cx-join" data-cx-join>
        ${c.has_pin ? '<label>Join PIN <input class="cx-input cx-pin" data-cx-pin inputmode="numeric" maxlength="4" autocomplete="off" placeholder="4 digits" required></label>' : ''}
        <button type="submit" class="cx-submit">Join contest &amp; start timer</button>
      </form></div>`;
  } else if (!d.entry) {
    main = `<div class="cx-card"><h2>This contest has ended</h2><p>Final standings are below.</p></div>`;
  } else {
    const active = isActive();
    const total = c.challenge_ids.reduce((n, id) => n + contestPoints(id), 0);
    main = `
      <div class="cx-bar${active ? '' : ' is-over'}">
        <span class="cx-clock">${active ? `${icon('timer', { size: 16 })}<strong data-cx-clock>${mmss(deadlineMs() - now())}</strong> left` : `${icon('lock', { size: 16 })}Time is up. Answers are locked.`}</span>
        <span>Score <strong>${d.score}</strong> / ${total}</span>
        <span>Solved <strong>${solvedSet().size}</strong> / ${c.challenge_ids.length}</span>
        <span class="${d.entry.tab_switches ? 'cx-warn-text' : ''}">Tab switches <strong data-cx-switches>${d.entry.tab_switches}</strong></span>
      </div>
      ${view.warn ? `<div class="cx-warning" role="alert">${icon('triangle-alert', { size: 16 })}<span>You left the contest tab. Your instructor sees tab switches (${d.entry.tab_switches} so far).</span></div>` : ''}
      ${c.challenge_ids.length ? questionsHtml() : ''}`;
  }

  return `${header}${main}
    <section class="cx-card">
      <h2>Event leaderboard</h2>
      <p class="cx-muted">Ranked by contest points, then by who reached that score first. Contest points are separate from your all-time XP.</p>
      <div data-cx-board>${boardHtml()}</div>
    </section>`;
}

// ---------------------------------------------------------------- lifecycle
function paint() {
  const root = document.getElementById('cx-root');
  if (root && view) root.innerHTML = pageHtml();
}

async function load() {
  const res = await apiContest(view.slug);
  if (!view) return;
  if (!res.ok) { view.error = res.status === 404 ? 'There is no contest at this link. Check it with your instructor.' : (res.message || 'Could not load the contest.'); view.data = null; paint(); return; }
  view.data = res;
  view.clockOffset = res.server_time ? Date.parse(res.server_time) - Date.now() : 0;
  if (!view.open && res.contest.challenge_ids.length) view.open = res.contest.challenge_ids.find(id => !solvedSet().has(id)) || null;
  paint();
  loadBoard();
}

async function loadBoard() {
  const res = await apiContestLeaderboard(view.slug);
  if (!view || !res.ok) return;
  view.board = res.standings || [];
  const el = document.querySelector('[data-cx-board]');
  if (el) el.innerHTML = boardHtml();
}

function tick() {
  if (!view || !view.data) return;
  const c = view.data.contest;
  const starts = document.querySelector('[data-cx-starts]');
  if (starts) {
    const left = Date.parse(c.starts_at) - now();
    if (left <= 0) { load(); return; }
    starts.textContent = mmss(left);
  }
  const clock = document.querySelector('[data-cx-clock]');
  if (clock) {
    const left = deadlineMs() - now();
    clock.textContent = mmss(left);
    clock.closest('.cx-bar')?.classList.toggle('is-low', left < 60000);
    if (left <= 0) { showToast('Time is up! Your answers are locked.', 'warning'); load(); }
  }
}

function reportTabSwitch() {
  if (!isActive()) return;
  const t = Date.now();
  if (t - view.lastSwitch < 1500) return; // blur + visibilitychange fire together: count one switch
  view.lastSwitch = t;
  view.warn = true;
  apiContestTabSwitch(view.slug).then(res => {
    if (!view || !res.ok) return;
    view.data.entry.tab_switches = res.tab_switches;
    const n = document.querySelector('[data-cx-switches]');
    if (n) n.textContent = String(res.tab_switches);
  });
  paintWarning();
}

function paintWarning() {
  if (document.querySelector('.cx-warning')) return;
  const bar = document.querySelector('.cx-bar');
  if (bar) bar.insertAdjacentHTML('afterend', `<div class="cx-warning" role="alert">${icon('triangle-alert', { size: 16 })}<span>You left the contest tab. Your instructor sees tab switches.</span></div>`);
}

function answerFor(id) {
  const entry = contestItem(id);
  const q = contestQuestion(id);
  const body = document.querySelector(`[data-cx-id="${CSS.escape(id)}"] .cx-body`);
  const text = body?.querySelector('[data-cx-text]');
  const code = body?.querySelector('[data-cx-code]');
  if (code) return { code: code.value };
  if (text) return { text: text.value };
  if (entry.module === 'codeiq' && q.type === 'find-line') return { line: view.choices[id] };
  if (entry.module === 'codeiq' && q.type === 'order-code') return { order: view.orders[id] };
  return { choice: view.choices[id] };
}

async function submit(id, btn) {
  const answer = answerFor(id);
  const status = btn.parentElement.querySelector('.cx-status');
  if ((answer.choice === undefined || answer.choice === null) && !('code' in answer) && !('text' in answer) && !('line' in answer) && !('order' in answer)) { status.textContent = 'Pick an answer first.'; return; }
  if ('line' in answer && !answer.line) { status.textContent = 'Click the wrong line first.'; return; }
  if ('choice' in answer && !Number.isInteger(answer.choice)) { status.textContent = 'Pick an answer first.'; return; }
  btn.disabled = true;
  status.textContent = 'Checking…';
  const res = await apiContestSubmit(view.slug, id, answer);
  btn.disabled = false;
  if (!res.ok) {
    status.textContent = res.message || 'Could not submit.';
    if (res.locked) load();
    return;
  }
  if (!res.passed) { status.textContent = 'Not yet. Look again and resubmit.'; return; }
  const entry = contestItem(id);
  const credit = creditContestSolve(entry, contestPoints(id));
  view.data.solved.push({ id, points: res.points || 0, at: new Date().toISOString() });
  if (typeof res.score === 'number') view.data.score = res.score;
  showToast(`Solved! +${res.points || 0} contest points${credit.firstTime ? ` · +${credit.xpEarned} XP` : ''}`, 'success');
  const next = view.data.contest.challenge_ids.find(x => !solvedSet().has(x));
  view.open = next || null;
  paint();
  loadBoard();
}

export function render(params) {
  const slug = String((params && params.slug) || '').toLowerCase();
  view = { slug, data: null, error: '', open: null, drafts: {}, choices: {}, orders: {}, board: [], warn: false, lastSwitch: 0, clockOffset: 0 };
  return `<div class="cx-page"><style>${CX_STYLES}</style><div id="cx-root"><div class="cx-card"><p>Loading contest…</p></div></div></div>`;
}

export function init() {
  if (!view) return;
  const root = document.getElementById('cx-root');
  const on = (target, type, fn, opts) => { target.addEventListener(type, fn, opts); listeners.push([target, type, fn, opts]); };

  on(root, 'click', (e) => {
    if (e.target.closest('[data-cx-signin]')) { openAuthModal({ onSuccess: () => load() }); return; }
    const item = e.target.closest('[data-cx-id]');
    if (!item) return;
    const id = item.dataset.cxId;
    if (e.target.closest('[data-cx-toggle]')) { view.open = view.open === id ? null : id; paint(); return; }
    const choice = e.target.closest('[data-cx-choice]');
    if (choice && !choice.disabled) { view.choices[id] = Number(choice.dataset.cxChoice); paint(); return; }
    const line = e.target.closest('[data-cx-line]');
    if (line && !line.disabled) { view.choices[id] = Number(line.dataset.cxLine); paint(); return; }
    const move = e.target.closest('[data-cx-move]');
    if (move && !move.disabled) {
      const i = Number(move.dataset.cxMove);
      const j = i + Number(move.dataset.dir);
      const order = view.orders[id];
      [order[i], order[j]] = [order[j], order[i]];
      paint();
      return;
    }
    const sub = e.target.closest('[data-cx-submit]');
    if (sub && !sub.disabled) submit(id, sub);
  });

  on(root, 'input', (e) => {
    const item = e.target.closest('[data-cx-id]');
    if (item && (e.target.matches('[data-cx-code]') || e.target.matches('[data-cx-text]'))) view.drafts[item.dataset.cxId] = e.target.value;
  });
  on(root, 'keydown', (e) => {
    if (e.key === 'Tab' && e.target.matches('[data-cx-code]')) {
      e.preventDefault();
      const ta = e.target;
      const s = ta.selectionStart;
      ta.value = ta.value.slice(0, s) + '    ' + ta.value.slice(ta.selectionEnd);
      ta.selectionStart = ta.selectionEnd = s + 4;
      ta.dispatchEvent(new Event('input', { bubbles: true }));
    }
  });

  on(root, 'submit', async (e) => {
    if (!e.target.matches('[data-cx-join]')) return;
    e.preventDefault();
    const pin = e.target.querySelector('[data-cx-pin]')?.value || '';
    const btn = e.target.querySelector('button[type="submit"]');
    btn.disabled = true;
    const res = await apiJoinContest(view.slug, pin);
    btn.disabled = false;
    if (!res.ok) { showToast(res.message || 'Could not join.', 'error'); return; }
    showToast('You are in. Good luck!', 'success');
    load();
  });

  on(document, 'visibilitychange', () => { if (document.visibilityState === 'hidden') reportTabSwitch(); });
  on(window, 'blur', () => reportTabSwitch());

  timers.push(setInterval(tick, 1000));
  timers.push(setInterval(() => { if (view && view.data && view.data.contest.status !== 'ended' && !document.hidden) loadBoard(); }, 30000));
  if (!isLoggedIn()) { /* the page itself shows the sign-in card */ }
  load();
}

export function cleanup() {
  timers.forEach(clearInterval);
  timers = [];
  listeners.forEach(([t, type, fn, opts]) => t.removeEventListener(type, fn, opts));
  listeners = [];
  view = null;
}

const CX_STYLES = `
  .cx-page { max-width: 64rem; margin: 0 auto; padding: 1.5rem 1rem 4rem; color: var(--text-primary); box-sizing: border-box; }
  .cx-page * { box-sizing: border-box; }
  .cx-hero { margin-bottom: 1rem; }
  .cx-hero-top { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 0.75rem 1.25rem; }
  .cx-hero-actions { flex: none; padding-top: 0.35rem; }
  .cx-hero h1 { margin: 0.2rem 0 0.4rem; font-size: 1.9rem; color: var(--text-heading); letter-spacing: -0.02em; }
  .cx-hero p { margin: 0 0 0.3rem; line-height: 1.5; max-width: 44rem; }
  .cx-card-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; margin-top: 0.65rem; }
  .cx-cal-btn { display: inline-flex; align-items: center; justify-content: center; gap: 0.4rem; min-height: 2.5rem; padding: 0.5rem 1.05rem; border-radius: 999px; border: 1px solid var(--border-color); background: var(--bg-card); color: var(--text-heading); font: inherit; font-size: 0.85rem; font-weight: 600; text-decoration: none; white-space: nowrap; transition: border-color .15s, background .15s; }
  .cx-cal-btn:hover { border-color: var(--accent-brand); background: var(--bg-card-hover, var(--bg-tertiary)); }
  .cx-kicker { display: inline-flex; align-items: center; gap: 0.45rem; font-size: 0.82rem; font-weight: 700; color: var(--accent-primary); }
  .cx-live-dot { width: 0.5rem; height: 0.5rem; border-radius: 50%; background: currentColor; }
  @keyframes cxPulse { 50% { opacity: 0.4; } }
  @media (prefers-reduced-motion: reduce) { .cx-live-dot { animation: none; } }
  .cx-clock { display: inline-flex; align-items: center; gap: 0.4rem; }
  .cx-warning { display: flex; align-items: center; gap: 0.5rem; }
  .cx-order button { display: inline-grid; place-items: center; color: var(--text-primary); }
  .cx-medal { display: inline-grid; place-items: center; width: 1.6rem; height: 1.6rem; border-radius: 50%; font-size: 0.78rem; font-weight: 800; color: var(--m); background: color-mix(in srgb, var(--m) 16%, transparent); box-shadow: inset 0 0 0 2px var(--m); }
  .cx-muted { color: var(--text-muted); font-size: 0.85rem; }
  .cx-card { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 0.9rem; padding: 1.1rem 1.2rem; margin-bottom: 1rem; }
  .cx-card h2 { margin: 0 0 0.5rem; font-size: 1.15rem; color: var(--text-heading); }
  .cx-submit { display: inline-flex; align-items: center; justify-content: center; min-height: 2.5rem; padding: 0.5rem 1.25rem; border-radius: 999px; border: none; background: var(--accent-brand); color: var(--on-brand); font: inherit; font-weight: 650; cursor: pointer; text-decoration: none; }
  .cx-submit:hover:not(:disabled) { background: var(--accent-brand-strong); }
  .cx-submit:disabled { opacity: 0.55; cursor: default; }
  .cx-join { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 0.75rem; margin-top: 0.5rem; }
  .cx-join label { display: flex; flex-direction: column; gap: 0.3rem; font-size: 0.8rem; font-weight: 700; }
  .cx-input { width: 100%; min-height: 2.6rem; padding: 0.5rem 0.75rem; border-radius: 0.55rem; border: 1px solid var(--border-color); background: var(--bg-input); color: var(--text-primary); font: 0.95rem var(--font-code), monospace; }
  .cx-pin { width: 8rem; letter-spacing: 0.3em; text-align: center; font-size: 1.2rem; }
  .cx-bar { position: sticky; top: 64px; z-index: 5; display: flex; flex-wrap: wrap; gap: 0.5rem 1.4rem; align-items: center; padding: 0.7rem 1rem; margin-bottom: 0.8rem; border-radius: 0.75rem; border: 1px solid var(--border-color); background: var(--bg-secondary); font-size: 0.9rem; font-variant-numeric: tabular-nums; }
  .cx-bar.is-low { border-color: rgb(var(--danger-rgb)); }
  .cx-bar.is-over { border-color: var(--border-color); }
  .cx-clock strong { font-size: 1.15rem; }
  .cx-warn-text { color: rgb(var(--danger-rgb)); }
  .cx-warning { margin-bottom: 0.8rem; padding: 0.7rem 1rem; border-radius: 0.7rem; border: 1px solid rgb(var(--danger-rgb)); background: rgba(var(--danger-rgb), 0.1); font-weight: 600; }
  .cx-list { list-style: none; margin: 0 0 1rem; padding: 0; display: flex; flex-direction: column; gap: 0.5rem; }
  .cx-item { border: 1px solid var(--border-color); border-radius: 0.8rem; background: var(--bg-card); overflow: hidden; }
  .cx-item.is-open { border-color: var(--accent-primary); }
  .cx-head { width: 100%; display: flex; align-items: center; gap: 0.7rem; padding: 0.75rem 0.9rem; background: none; border: none; color: inherit; font: inherit; text-align: left; cursor: pointer; min-height: 3rem; }
  .cx-num { flex: none; width: 1.9rem; height: 1.9rem; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; background: var(--bg-tertiary); font-weight: 800; font-size: 0.85rem; }
  .cx-item.is-done .cx-num { background: var(--accent-primary); color: var(--on-accent); }
  .cx-title { flex: 1; font-weight: 700; color: var(--text-heading); min-width: 0; overflow-wrap: anywhere; }
  .cx-meta { font-size: 0.78rem; color: var(--text-muted); white-space: nowrap; }
  .cx-pts { font-size: 0.8rem; font-weight: 800; color: var(--accent-primary); white-space: nowrap; }
  .cx-body { padding: 0 0.9rem 0.9rem; display: flex; flex-direction: column; gap: 0.7rem; }
  .cx-body p { margin: 0; line-height: 1.55; }
  .cx-q { font-weight: 600; }
  .cx-label { font-size: 0.8rem; font-weight: 700; color: var(--text-secondary); }
  .cx-code { margin: 0; padding: 0.8rem 0.9rem; border-radius: 0.6rem; background: var(--bg-input); border: 1px solid var(--border-color); font: 0.84rem/1.5 var(--font-code), monospace; overflow-x: auto; white-space: pre; }
  .cx-editor { width: 100%; padding: 0.8rem; border-radius: 0.6rem; border: 1px solid var(--border-color); background: var(--bg-input); color: var(--text-primary); font: 0.84rem/1.5 var(--font-code), monospace; white-space: pre; tab-size: 4; resize: vertical; }
  .cx-symptoms { margin: 0; padding-left: 1.2rem; font-size: 0.86rem; color: var(--text-secondary); }
  .cx-options { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.5rem; }
  .cx-option { display: flex; gap: 0.6rem; align-items: center; text-align: left; padding: 0.6rem 0.75rem; min-height: 2.8rem; border-radius: 0.6rem; border: 1px solid var(--border-color); background: var(--bg-secondary); color: inherit; font: 0.88rem var(--font-code), monospace; cursor: pointer; }
  .cx-option.is-on { border-color: var(--accent-primary); background: rgb(var(--brand-rgb) / 0.12); }
  .cx-letter { flex: none; width: 1.5rem; height: 1.5rem; border-radius: 0.35rem; display: inline-flex; align-items: center; justify-content: center; background: var(--bg-tertiary); font-weight: 800; font-size: 0.78rem; }
  .cx-lines { display: flex; flex-direction: column; border: 1px solid var(--border-color); border-radius: 0.6rem; overflow: hidden; }
  .cx-line { display: flex; gap: 0.8rem; align-items: center; padding: 0.35rem 0.7rem; border: none; border-bottom: 1px solid var(--border-color); background: var(--bg-input); color: inherit; text-align: left; cursor: pointer; font: 0.84rem var(--font-code), monospace; }
  .cx-line span { color: var(--text-muted); width: 1.5rem; text-align: right; }
  .cx-line.is-on { background: rgba(var(--danger-rgb), 0.14); }
  .cx-order { margin: 0; padding-left: 1.4rem; display: flex; flex-direction: column; gap: 0.35rem; }
  .cx-order li { display: flex; justify-content: space-between; gap: 0.5rem; align-items: center; padding: 0.35rem 0.5rem; border: 1px solid var(--border-color); border-radius: 0.5rem; background: var(--bg-input); }
  .cx-order code { white-space: pre; overflow-x: auto; font-size: 0.84rem; }
  .cx-order button { min-width: 2.2rem; min-height: 2.2rem; border-radius: 0.4rem; border: 1px solid var(--border-color); background: var(--bg-secondary); cursor: pointer; }
  .cx-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem; }
  .cx-status { font-size: 0.86rem; font-weight: 600; }
  .cx-solved { display: inline-flex; align-items: center; gap: 0.35rem; font-weight: 800; color: var(--accent-primary); }
  .cx-board { width: 100%; border-collapse: collapse; font-size: 0.9rem; }
  .cx-board th { text-align: left; padding: 0.5rem; font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.06em; color: var(--text-muted); border-bottom: 1px solid var(--border-color); }
  .cx-board td { padding: 0.55rem 0.5rem; border-bottom: 1px solid var(--border-color); }
  .cx-board tr.is-me td { background: rgb(var(--brand-rgb) / 0.08); font-weight: 700; }
  .cx-you { font-size: 0.68rem; padding: 0.05rem 0.4rem; border-radius: 999px; background: var(--accent-primary); color: var(--on-accent); }
  @media (max-width: 768px) {
    .cx-options { grid-template-columns: minmax(0, 1fr); }
    .cx-bar { top: 56px; gap: 0.3rem 0.9rem; font-size: 0.82rem; }
    .cx-meta { display: none; }
    .cx-hero h1 { font-size: 1.5rem; }
    .cx-board { display: block; overflow-x: auto; white-space: nowrap; }
  }
`;
