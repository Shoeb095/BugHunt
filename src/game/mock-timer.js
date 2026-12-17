// mock-timer.js: optional 15 / 30 minute "placement mock" countdown for Bug Hunt and the Interview Vault.
// Off by default. While it runs, every right or wrong answer in that module is noted (feedback.js calls
// noteMockAttempt), and when time is up, or the student ends early, a summary shows accuracy, average time per
// question and the weakest topics. The session lives in sessionStorage, so it survives page changes and reloads
// but never follows the student to another tab or day.
import { escapeHtml } from '../utils/helpers.js';
import { catalogItem } from '../data/catalog.js';
import { icon } from '../utils/icons.js';

const KEY = 'bughunt_mock_session';
export const MOCK_MODULES = { bughunt: 'Bug Hunt', interview: 'Interview Vault' };
export const MOCK_LENGTHS = [15, 30];

function read() {
  try { const s = JSON.parse(sessionStorage.getItem(KEY) || 'null'); return s && s.endsAt ? s : null; } catch { return null; }
}
function write(s) {
  try { if (s) sessionStorage.setItem(KEY, JSON.stringify(s)); else sessionStorage.removeItem(KEY); } catch { /* blocked */ }
}

export function activeMock() { return read(); }

export function startMock(module, minutes) {
  if (!MOCK_MODULES[module] || !MOCK_LENGTHS.includes(minutes)) return null;
  const now = Date.now();
  const s = { module, minutes, startedAt: now, endsAt: now + minutes * 60000, results: [] };
  write(s);
  tick();
  return s;
}

/** Called for every checked answer anywhere; only answers in the running session's module are kept. */
export function noteMockAttempt(ctx, passed) {
  const s = read();
  if (!s || !ctx || ctx.module !== s.module || Date.now() > s.endsAt) return;
  const item = catalogItem(ctx.id);
  s.results.push({ id: ctx.id, title: ctx.title || (item && item.title) || ctx.id, topic: (item && item.topic) || ctx.module, passed: Boolean(passed), at: Date.now() });
  write(s);
}

/** Pure summary of a session (exported for tests). */
export function summarizeMock(s, endedAt = Date.now()) {
  const results = (s && s.results) || [];
  const byQuestion = new Map();
  for (const r of results) {
    const q = byQuestion.get(r.id) || { id: r.id, title: r.title, topic: r.topic, wrong: 0, solved: false };
    if (r.passed) q.solved = true; else q.wrong += 1;
    byQuestion.set(r.id, q);
  }
  const questions = [...byQuestion.values()];
  const solved = questions.filter(q => q.solved).length;
  const elapsedMs = Math.max(0, Math.min(endedAt, s ? s.endsAt : endedAt) - (s ? s.startedAt : endedAt));
  const topicWrong = new Map();
  for (const q of questions) if (q.wrong || !q.solved) topicWrong.set(q.topic, (topicWrong.get(q.topic) || 0) + Math.max(1, q.wrong));
  return {
    attempted: questions.length,
    solved,
    checks: results.length,
    accuracy: questions.length ? Math.round((solved / questions.length) * 100) : 0,
    firstTry: questions.length ? Math.round((questions.filter(q => q.solved && q.wrong === 0).length / questions.length) * 100) : 0,
    avgSecondsPerQuestion: questions.length ? Math.round(elapsedMs / 1000 / questions.length) : 0,
    elapsedSeconds: Math.round(elapsedMs / 1000),
    weakTopics: [...topicWrong.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([topic]) => topic)
  };
}

export function endMock() {
  const s = read();
  write(null);
  tick();
  if (s) showSummary(s);
}

const mmss = (ms) => {
  const t = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};

/** The Off / 15 min / 30 min control for a module page. */
export function mockTimerControlHtml(module) {
  ensureStyles();
  const s = read();
  const running = s && s.module === module;
  const other = s && s.module !== module;
  return `
    <div class="mk-control" data-mock-control="${escapeHtml(module)}">
      <span class="mk-label">${icon('timer', { size: 15 })}Mock test</span>
      ${running
        ? `<span class="mk-running"><span class="mk-dot" aria-hidden="true"></span><span data-mock-clock>${mmss(s.endsAt - Date.now())}</span> left · ${s.minutes} min</span>
           <button type="button" class="mk-btn" data-mock-end>End &amp; see summary</button>`
        : `<div class="mk-seg" role="group" aria-label="Mock timer length">
             <button type="button" class="mk-btn is-on" aria-pressed="true" disabled>Off</button>
             ${MOCK_LENGTHS.map(m => `<button type="button" class="mk-btn" data-mock-start="${m}" ${other ? 'disabled title="Another mock session is running"' : ''}>${m} min</button>`).join('')}
           </div>
           <span class="mk-hint">${other ? `A ${escapeHtml(MOCK_MODULES[s.module])} mock is running.` : 'Time yourself like a placement round.'}</span>`}
    </div>`;
}

function showSummary(s) {
  const sum = summarizeMock(s);
  document.getElementById('mk-summary')?.remove();
  const el = document.createElement('div');
  el.id = 'mk-summary';
  el.className = 'mk-overlay';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'mk-summary-title');
  el.innerHTML = `
    <div class="mk-dialog">
      <h2 id="mk-summary-title">${escapeHtml(MOCK_MODULES[s.module])} mock: ${s.minutes}-minute summary</h2>
      <div class="mk-stats">
        <div><strong>${sum.accuracy}%</strong><span>accuracy (${sum.solved}/${sum.attempted} solved)</span></div>
        <div><strong>${sum.firstTry}%</strong><span>solved on the first try</span></div>
        <div><strong>${sum.attempted ? `${Math.floor(sum.avgSecondsPerQuestion / 60)}m ${sum.avgSecondsPerQuestion % 60}s` : '–'}</strong><span>average time per question</span></div>
      </div>
      <h3>Weak topics</h3>
      <p>${sum.weakTopics.length ? sum.weakTopics.map(t => `<span class="mk-topic">${escapeHtml(t)}</span>`).join(' ') : (sum.attempted ? 'None: every question you tried was solved first time.' : 'No answers were checked during this session.')}</p>
      <p class="mk-note">Questions you got wrong twice or more are also saved under "Review Mistakes" on your dashboard.</p>
      <button type="button" class="mk-btn mk-primary" data-mock-close>Close</button>
    </div>`;
  document.body.appendChild(el);
  el.querySelector('[data-mock-close]').focus();
}

// ---------------------------------------------------------------- clock, floating chip and controls
let timer = null;
function tick() {
  if (typeof document === 'undefined') return;
  const s = read();
  let chip = document.getElementById('mk-chip');
  if (!s) {
    chip?.remove();
    if (timer) { clearInterval(timer); timer = null; }
    return;
  }
  const left = s.endsAt - Date.now();
  if (left <= 0) { endMock(); return; }
  ensureStyles();
  if (!chip) {
    chip = document.createElement('button');
    chip.id = 'mk-chip';
    chip.type = 'button';
    chip.className = 'mk-chip';
    chip.dataset.mockEnd = '';
    chip.title = 'End the mock session and see your summary';
    document.body.appendChild(chip);
  }
  chip.innerHTML = `${icon('timer', { size: 15 })}<span>${MOCK_MODULES[s.module]} mock</span><strong>${mmss(left)}</strong>`;
  chip.classList.toggle('is-low', left < 60000);
  document.querySelectorAll('[data-mock-clock]').forEach(n => { n.textContent = mmss(left); });
  if (!timer) timer = setInterval(tick, 1000);
}

if (typeof document !== 'undefined') {
  document.addEventListener('click', (e) => {
    const start = e.target.closest('[data-mock-start]');
    if (start && !start.disabled) {
      const control = start.closest('[data-mock-control]');
      startMock(control.dataset.mockControl, Number(start.dataset.mockStart));
      control.outerHTML = mockTimerControlHtml(control.dataset.mockControl);
      return;
    }
    if (e.target.closest('[data-mock-end]')) {
      const control = document.querySelector('[data-mock-control]');
      endMock();
      if (control) control.outerHTML = mockTimerControlHtml(control.dataset.mockControl);
      return;
    }
    if (e.target.closest('[data-mock-close]') || e.target.id === 'mk-summary') document.getElementById('mk-summary')?.remove();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') document.getElementById('mk-summary')?.remove(); });
  tick();
}

function ensureStyles() {
  if (typeof document === 'undefined' || document.getElementById('mk-styles')) return;
  const style = document.createElement('style');
  style.id = 'mk-styles';
  style.textContent = `
  .mk-control { display: flex; flex-wrap: wrap; align-items: center; gap: 0.45rem 0.7rem; font-size: 0.82rem; color: var(--text-secondary); }
  .mk-label { display: inline-flex; align-items: center; gap: 0.4rem; font-size: 0.82rem; font-weight: 650; color: var(--text-secondary); }
  .mk-seg { display: inline-flex; border: 1px solid var(--border-color); border-radius: 999px; overflow: hidden; }
  .mk-seg .mk-btn { border: none; border-radius: 0; }
  .mk-btn { min-height: 2.1rem; padding: 0.25rem 0.8rem; border: 1px solid var(--border-color); border-radius: 999px; background: var(--bg-tertiary); color: var(--text-primary); font: inherit; font-size: 0.8rem; font-weight: 600; cursor: pointer; }
  .mk-btn:hover:not(:disabled) { color: var(--accent-primary); }
  .mk-btn:disabled { cursor: default; opacity: 0.6; }
  .mk-btn.is-on { background: rgb(var(--brand-rgb) / 0.14); color: var(--text-heading); opacity: 1; }
  .mk-primary { background: var(--accent-primary); color: var(--on-accent); border-color: transparent; }
  .mk-hint { font-size: 0.76rem; color: var(--text-muted); }
  .mk-running { display: inline-flex; align-items: center; gap: 0.4rem; font-weight: 700; color: var(--text-heading); font-variant-numeric: tabular-nums; }
  .mk-dot { width: 0.5rem; height: 0.5rem; border-radius: 50%; background: var(--accent-primary); animation: mkPulse 1.2s ease-in-out infinite; }
  .mk-chip { position: fixed; right: 16px; bottom: 16px; z-index: 70; padding: 0.55rem 0.95rem; border-radius: 999px; border: 1px solid var(--accent-primary); background: var(--bg-secondary); color: var(--text-heading); font: 700 0.85rem var(--font-code, monospace); box-shadow: 0 6px 20px rgb(15 23 42 / 0.18); cursor: pointer; font-variant-numeric: tabular-nums; }
  .mk-chip { display: inline-flex; align-items: center; gap: 0.45rem; font-family: var(--font-body, sans-serif); font-weight: 600; }
  .mk-chip strong { font-variant-numeric: tabular-nums; font-weight: 800; }
  .mk-chip.is-low { border-color: rgb(var(--danger-rgb)); color: rgb(var(--danger-rgb)); }
  .mk-overlay { position: fixed; inset: 0; z-index: 90; background: rgb(15 23 42 / 0.45); display: flex; align-items: center; justify-content: center; padding: 16px; }
  .mk-dialog { width: min(32rem, 100%); background: var(--bg-secondary); color: var(--text-primary); border: 1px solid var(--border-color); border-radius: 1rem; padding: 1.25rem; box-shadow: 0 20px 50px rgb(15 23 42 / 0.25); }
  .mk-dialog h2 { margin: 0 0 1rem; font-size: 1.15rem; color: var(--text-heading); }
  .mk-dialog h3 { margin: 1rem 0 0.4rem; font-size: 0.9rem; color: var(--text-heading); }
  .mk-stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.6rem; }
  .mk-stats div { border: 1px solid var(--border-color); border-radius: 0.7rem; padding: 0.7rem; display: flex; flex-direction: column; gap: 0.2rem; }
  .mk-stats strong { font-size: 1.35rem; color: var(--text-heading); }
  .mk-stats span { font-size: 0.75rem; color: var(--text-muted); }
  .mk-topic { display: inline-block; margin: 0 0.3rem 0.3rem 0; padding: 0.15rem 0.6rem; border-radius: 999px; background: rgba(var(--danger-rgb), 0.12); color: var(--text-heading); font-size: 0.8rem; }
  .mk-note { font-size: 0.8rem; color: var(--text-muted); }
  @keyframes mkPulse { 50% { opacity: 0.35; } }
  @media (max-width: 480px) { .mk-stats { grid-template-columns: minmax(0, 1fr); } .mk-chip { left: 16px; right: 16px; } }
  @media (prefers-reduced-motion: reduce) { .mk-dot { animation: none; } }
  `;
  document.head.appendChild(style);
}
