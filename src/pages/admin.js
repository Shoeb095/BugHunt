// admin.js — #/admin: user management for the administrator (Shoeb_095).
//
// This page only presents what the server returns. Every /api/admin/* call is verified server-side
// (valid session AND the canonical username), so hiding the link here is convenience, not security.
import { isAdminUser } from '../game/auth.js';
import { navigate } from '../router.js';
import { apiAdminUsers, apiAdminCreateUser, apiAdminToggleUser, apiAdminDeleteUser, apiAdminDeleteLoginLogs } from '../utils/api.js';
import { escapeHtml, formatNumber, showToast } from '../utils/helpers.js';

const ADMIN_NAME = 'shoeb_095';

let state = null; // { users, logs, query, loading, error, from, to }
let abort = null;

/** "Chrome on Windows"-style summary of a User-Agent string (best effort, display only). */
export function deviceSummary(ua) {
  const s = String(ua || '').trim();
  if (!s) return 'Unknown device';
  if (/^created by administrator$/i.test(s)) return 'Created by administrator';
  const browser = /Edg(e|A|iOS)?\//.test(s) ? 'Edge'
    : /OPR\/|Opera/.test(s) ? 'Opera'
    : /Firefox\/|FxiOS/.test(s) ? 'Firefox'
    : /Chrome\/|CriOS/.test(s) ? 'Chrome'
    : /Safari\//.test(s) ? 'Safari'
    : /curl|node|undici|python|axios/i.test(s) ? 'Script' : 'Browser';
  const os = /Windows/.test(s) ? 'Windows'
    : /Android/.test(s) ? 'Android'
    : /iPhone|iPad|iPod/.test(s) ? 'iOS'
    : /Mac OS X|Macintosh/.test(s) ? 'macOS'
    : /CrOS/.test(s) ? 'ChromeOS'
    : /Linux/.test(s) ? 'Linux' : 'Unknown OS';
  return `${browser} on ${os}`;
}

function when(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
}

const isAdminRow = u => String(u.username).toLowerCase() === ADMIN_NAME;

function usersRowsHtml() {
  const q = state.query.trim().toLowerCase();
  const users = q ? state.users.filter(u => u.username.toLowerCase().includes(q)) : state.users;
  if (!users.length) return `<tr><td colspan="7" class="ad-empty">${q ? 'No users match that search.' : 'No users yet.'}</td></tr>`;
  return users.map(u => {
    const admin = isAdminRow(u);
    const disabled = Boolean(u.is_disabled);
    return `
      <tr data-user-id="${escapeHtml(u.id)}">
        <td class="ad-name">${escapeHtml(u.username)}${admin ? ' <span class="ad-tag">Admin</span>' : ''}</td>
        <td class="ad-num">${formatNumber(u.xp)}</td>
        <td class="ad-num">${u.solved_count}</td>
        <td class="ad-num">${u.level}</td>
        <td><span class="ad-badge ${disabled ? 'off' : 'on'}">${disabled ? 'Disabled' : 'Active'}</span></td>
        <td class="ad-when">${escapeHtml(when(u.last_login))}</td>
        <td class="ad-actions">
          <button type="button" class="ad-btn" data-action="toggle" ${admin ? 'disabled title="The administrator account cannot be disabled"' : ''}>${disabled ? 'Enable' : 'Disable'}</button>
          <button type="button" class="ad-btn danger" data-action="delete" ${admin ? 'disabled title="The administrator account cannot be deleted"' : ''}>Delete</button>
        </td>
      </tr>`;
  }).join('');
}

/** yyyy-mm-dd of an instant in the administrator's own time zone (what the date pickers speak). */
export function localDay(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** The logs inside the chosen From/To range (inclusive, either end may be empty). */
export function filterLogsByRange(logs, from, to) {
  if (!from && !to) return logs;
  return logs.filter(l => {
    const day = localDay(l.created_at);
    if (!day) return false;
    return (!from || day >= from) && (!to || day <= to);
  });
}

function prettyDay(ymd) {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
}

function visibleLogs() { return filterLogsByRange(state.logs, state.from, state.to); }

function logsRowsHtml() {
  if (!state.logs.length) return `<tr><td colspan="4" class="ad-empty">No logins or sign-ups recorded yet.</td></tr>`;
  const logs = visibleLogs();
  if (!logs.length) return `<tr><td colspan="4" class="ad-empty">No logins or sign-ups in that date range.</td></tr>`;
  return logs.map(l => `
    <tr>
      <td class="ad-name">${escapeHtml(l.username)}</td>
      <td><span class="ad-badge ${l.event_type === 'signup' ? 'signup' : 'login'}">${l.event_type === 'signup' ? 'Sign-up' : 'Login'}</span></td>
      <td>${escapeHtml(deviceSummary(l.user_agent))}</td>
      <td class="ad-when">${escapeHtml(when(l.created_at))}</td>
    </tr>`).join('');
}

function paint() {
  const usersBody = document.getElementById('ad-users-body');
  const logsBody = document.getElementById('ad-logs-body');
  const count = document.getElementById('ad-count');
  const err = document.getElementById('ad-load-error');
  if (!usersBody || !state) return;
  if (state.loading) {
    usersBody.innerHTML = `<tr><td colspan="7" class="ad-empty">Loading users…</td></tr>`;
    logsBody.innerHTML = `<tr><td colspan="4" class="ad-empty">Loading history…</td></tr>`;
    return;
  }
  err.textContent = state.error;
  err.style.display = state.error ? 'block' : 'none';
  count.textContent = `${state.users.length} registered user${state.users.length === 1 ? '' : 's'}`;
  usersBody.innerHTML = usersRowsHtml();
  logsBody.innerHTML = logsRowsHtml();
  paintLogFilter();
}

function paintLogFilter() {
  const shown = visibleLogs().length;
  const label = document.getElementById('ad-log-count');
  if (label) label.textContent = state.from || state.to ? `Showing ${shown} of ${state.logs.length}` : `${state.logs.length} entr${state.logs.length === 1 ? 'y' : 'ies'}`;
  const del = document.getElementById('ad-log-delete');
  if (del) {
    const ready = Boolean(state.from && state.to);
    del.disabled = !ready;
    del.title = ready ? 'Delete every log in the selected range' : 'Pick both a From and a To date first';
  }
  const all = document.getElementById('ad-log-all');
  const week = document.getElementById('ad-log-week');
  if (all) all.classList.toggle('active', !state.from && !state.to);
  if (week) { const r = lastSevenDays(); week.classList.toggle('active', state.from === r.from && state.to === r.to); }
}

function lastSevenDays() {
  const end = new Date();
  const start = new Date(end.getFullYear(), end.getMonth(), end.getDate() - 6);
  return { from: localDay(start), to: localDay(end) };
}

async function load() {
  state.loading = true;
  paint();
  const res = await apiAdminUsers();
  if (res.status === 401 || res.status === 403) { navigate('/map'); return; } // not the administrator
  if (!state) return; // navigated away while loading
  state.loading = false;
  if (res.ok && res.success) {
    state.users = Array.isArray(res.users) ? res.users : [];
    state.logs = Array.isArray(res.login_logs) ? res.login_logs : [];
    state.error = '';
  } else {
    state.error = res.message || 'Could not load users.';
  }
  paint();
}

export function render() {
  if (!isAdminUser()) {
    setTimeout(() => navigate('/map'), 0);
    return `<div class="p-8 text-center text-outline">Redirecting…</div>`;
  }
  state = { users: [], logs: [], query: '', loading: true, error: '', from: '', to: '' };
  return `
    <style>
      .ad-page { max-width: 1100px; margin: 0 auto; padding: 1.75rem 1rem 4rem; box-sizing: border-box; color: var(--text-primary); }
      .ad-title { font-family: var(--font-display); font-size: 1.8rem; color: var(--text-heading); margin: 0 0 0.25rem; display: flex; align-items: center; gap: 0.6rem; }
      .ad-sub { color: var(--text-muted); font-size: 0.9rem; margin: 0 0 1.5rem; }
      .ad-card { background: var(--bg-card); border: 1px solid rgb(var(--ink) / calc(0.06 * var(--ink-k))); border-radius: var(--radius-lg); padding: 1.25rem; margin-bottom: 1.5rem; }
      .ad-card h2 { margin: 0 0 0.9rem; font-size: 1.05rem; color: var(--accent-primary); font-family: var(--font-display); }
      .ad-form { display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: flex-end; }
      .ad-form label { display: flex; flex-direction: column; gap: 0.3rem; font-size: 0.78rem; font-weight: 700; color: var(--text-secondary); flex: 1 1 180px; }
      .ad-input { background: var(--bg-input); border: 1px solid rgb(var(--ink) / calc(0.12 * var(--ink-k))); color: var(--text-primary); padding: 0.55rem 0.8rem; border-radius: var(--radius-sm); font-family: var(--font-body); outline: none; box-sizing: border-box; width: 100%; }
      .ad-input:focus { border-color: var(--accent-primary); }
      .ad-primary { background: var(--accent-primary); color: var(--on-accent); border: none; border-radius: var(--radius-sm); padding: 0.6rem 1.2rem; font-weight: 700; cursor: pointer; white-space: nowrap; }
      .ad-primary:disabled { opacity: 0.6; cursor: wait; }
      .ad-feedback { flex-basis: 100%; min-height: 1.1rem; font-size: 0.85rem; }
      .ad-feedback.ok { color: var(--accent-primary); } .ad-feedback.err { color: var(--accent-danger, var(--tx-ffb4ab)); }
      .ad-toolbar { display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: center; justify-content: space-between; margin-bottom: 0.9rem; }
      .ad-toolbar h2 { margin: 0; }
      .ad-search { max-width: 260px; }
      .ad-count { color: var(--text-muted); font-size: 0.8rem; }
      .ad-scroll { overflow-x: auto; }
      .ad-table { width: 100%; border-collapse: collapse; font-size: 0.88rem; }
      .ad-table th { text-align: left; padding: 0.6rem 0.7rem; background: var(--bg-tertiary); color: var(--text-muted); font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.06em; white-space: nowrap; }
      .ad-table td { padding: 0.65rem 0.7rem; border-top: 1px solid rgb(var(--ink) / calc(0.05 * var(--ink-k))); vertical-align: middle; }
      .ad-table tr:hover td { background: rgb(var(--ink) / calc(0.02 * var(--ink-k))); }
      .ad-name { font-weight: 700; color: var(--text-heading); overflow-wrap: anywhere; }
      .ad-num { font-variant-numeric: tabular-nums; }
      .ad-when { color: var(--text-muted); white-space: nowrap; font-size: 0.82rem; }
      .ad-empty { text-align: center; color: var(--text-muted); padding: 1.5rem !important; }
      .ad-tag { font-size: 0.62rem; padding: 0.05rem 0.4rem; border-radius: 999px; background: rgba(var(--rgb-ffb95f), 0.15); color: var(--tx-ffb95f); border: 1px solid rgba(var(--rgb-ffb95f), 0.35); text-transform: uppercase; letter-spacing: 0.05em; margin-left: 0.3rem; }
      .ad-badge { display: inline-block; font-size: 0.7rem; font-weight: 700; padding: 0.12rem 0.55rem; border-radius: 999px; border: 1px solid; }
      .ad-badge.on, .ad-badge.login { color: var(--accent-primary); background: rgba(var(--rgb-4edea3), 0.1); border-color: rgba(var(--rgb-4edea3), 0.35); }
      .ad-badge.off { color: var(--tx-ffb4ab); background: rgba(var(--rgb-ffb4ab), 0.1); border-color: rgba(var(--rgb-ffb4ab), 0.35); }
      .ad-badge.signup { color: var(--tx-7bd0ff); background: rgba(var(--rgb-7bd0ff), 0.1); border-color: rgba(var(--rgb-7bd0ff), 0.35); }
      .ad-actions { white-space: nowrap; }
      .ad-btn { background: var(--bg-tertiary); color: var(--text-primary); border: 1px solid rgb(var(--ink) / calc(0.12 * var(--ink-k))); border-radius: var(--radius-sm); padding: 0.3rem 0.7rem; font-size: 0.78rem; font-weight: 600; cursor: pointer; margin-right: 0.4rem; }
      .ad-btn:hover:not(:disabled) { border-color: var(--accent-primary); }
      .ad-btn.danger { color: var(--tx-ffb4ab); } .ad-btn.danger:hover:not(:disabled) { border-color: var(--bd-ffb4ab); background: rgba(var(--rgb-ffb4ab), 0.1); }
      .ad-btn:disabled { opacity: 0.4; cursor: not-allowed; }
      .ad-logbar { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 0.75rem 1rem; margin-bottom: 0.9rem; }
      .ad-logbar h2 { margin: 0; }
      .ad-filter { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: flex-end; gap: 0.5rem 0.6rem; margin-left: auto; }
      .ad-filter label { display: flex; flex-direction: column; gap: 0.2rem; font-size: 0.68rem; font-weight: 700; color: var(--text-secondary); text-transform: uppercase; letter-spacing: 0.05em; }
      .ad-date { padding: 0.3rem 0.5rem; font-size: 0.8rem; width: 9.2rem; color-scheme: dark; }
      .ad-pill { background: transparent; color: var(--text-secondary); border: 1px solid rgb(var(--ink) / calc(0.14 * var(--ink-k))); border-radius: 999px; padding: 0.28rem 0.75rem; font-size: 0.76rem; font-weight: 600; cursor: pointer; }
      .ad-pill:hover { border-color: var(--accent-primary); color: var(--text-primary); }
      .ad-pill.active { background: rgba(var(--rgb-22c55e), 0.14); border-color: var(--bd-22c55e); color: var(--tx-22c55e); }
      .ad-log-count { font-size: 0.74rem; color: var(--text-muted); align-self: center; white-space: nowrap; }
      .ad-logscroll { max-height: 440px; overflow: auto; }
      .ad-logscroll thead th { position: sticky; top: 0; z-index: 1; }
      .ad-error { display: none; color: var(--accent-danger, var(--tx-ffb4ab)); margin-bottom: 1rem; font-size: 0.9rem; }
    </style>

    <div class="ad-page">
      <h1 class="ad-title"><span aria-hidden="true">🛡️</span> Admin Panel</h1>
      <p class="ad-sub">Visible to the administrator only. Every action here is verified on the server.</p>
      <div class="ad-error" id="ad-load-error" role="alert"></div>

      <section class="ad-card">
        <h2>Add User</h2>
        <form class="ad-form" id="ad-create-form" autocomplete="off" novalidate>
          <label>Username
            <input class="ad-input" id="ad-new-username" maxlength="20" autocomplete="off" placeholder="e.g. Dummy_User1" required>
          </label>
          <label>Password
            <input class="ad-input" id="ad-new-password" type="password" maxlength="128" autocomplete="off" placeholder="Min. 8 characters" required>
          </label>
          <button type="submit" class="ad-primary" id="ad-create-btn">Create User</button>
          <div class="ad-feedback" id="ad-create-feedback" role="status" aria-live="polite"></div>
        </form>
      </section>

      <section class="ad-card">
        <div class="ad-toolbar">
          <h2>Users</h2>
          <span class="ad-count" id="ad-count"></span>
          <input class="ad-input ad-search" id="ad-search" type="search" placeholder="Search usernames…" aria-label="Search users">
        </div>
        <div class="ad-scroll">
          <table class="ad-table">
            <thead><tr><th>Username</th><th>XP</th><th>Bugs Solved</th><th>Level</th><th>Status</th><th>Last Login</th><th>Actions</th></tr></thead>
            <tbody id="ad-users-body"></tbody>
          </table>
        </div>
      </section>

      <section class="ad-card">
        <div class="ad-logbar">
          <h2>Recent Login &amp; Sign-up History</h2>
          <div class="ad-filter" role="group" aria-label="Filter login history by date">
            <label>From <input class="ad-input ad-date" id="ad-log-from" type="date" aria-label="From date"></label>
            <label>To <input class="ad-input ad-date" id="ad-log-to" type="date" aria-label="To date"></label>
            <button type="button" class="ad-pill active" id="ad-log-all">All</button>
            <button type="button" class="ad-pill" id="ad-log-week">Last 7 Days</button>
            <button type="button" class="ad-btn danger" id="ad-log-delete" style="margin-right:0" disabled title="Pick both a From and a To date first">Delete Selected Range</button>
            <span class="ad-log-count" id="ad-log-count" aria-live="polite"></span>
          </div>
        </div>
        <div class="ad-scroll ad-logscroll">
          <table class="ad-table">
            <thead><tr><th>Username</th><th>Event</th><th>Browser / Device</th><th>When</th></tr></thead>
            <tbody id="ad-logs-body"></tbody>
          </table>
        </div>
      </section>
    </div>
  `;
}

export function init() {
  if (!isAdminUser() || !state) return;
  if (abort) abort.abort();
  abort = new AbortController();
  const { signal } = abort;

  document.getElementById('ad-search').addEventListener('input', (e) => {
    state.query = e.target.value;
    paint();
  }, { signal });

  const form = document.getElementById('ad-create-form');
  const feedback = document.getElementById('ad-create-feedback');
  const createBtn = document.getElementById('ad-create-btn');
  const say = (msg, ok) => { feedback.textContent = msg; feedback.className = `ad-feedback ${ok ? 'ok' : 'err'}`; };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('ad-new-username').value.trim();
    const password = document.getElementById('ad-new-password').value;
    if (!username || !password) return say('Enter a username and a password.', false);
    createBtn.disabled = true;
    say('Creating…', true);
    try {
      const res = await apiAdminCreateUser(username, password);
      if (res.ok && res.success) {
        form.reset();
        say(res.message || 'User created.', true);
        await load();
      } else {
        say(res.message || 'Could not create the user.', false);
      }
    } finally {
      createBtn.disabled = false;
    }
  }, { signal });

  // Login history: date-range filter and selective delete
  const fromEl = document.getElementById('ad-log-from');
  const toEl = document.getElementById('ad-log-to');
  const delBtn = document.getElementById('ad-log-delete');
  const setRange = (from, to) => { state.from = from; state.to = to; fromEl.value = from; toEl.value = to; paint(); };
  fromEl.addEventListener('change', () => { state.from = fromEl.value; paint(); }, { signal });
  toEl.addEventListener('change', () => { state.to = toEl.value; paint(); }, { signal });
  document.getElementById('ad-log-all').addEventListener('click', () => setRange('', ''), { signal });
  document.getElementById('ad-log-week').addEventListener('click', () => { const r = lastSevenDays(); setRange(r.from, r.to); }, { signal });
  delBtn.addEventListener('click', async () => {
    const { from, to } = state;
    if (!from || !to) { showToast('Pick both a From and a To date first.', 'error'); return; }
    if (from > to) { showToast('The From date must not be after the To date.', 'error'); return; }
    const n = visibleLogs().length;
    const span = from === to ? prettyDay(from) : `${prettyDay(from)} to ${prettyDay(to)}`;
    const ok = window.confirm(`Delete login/signup logs from ${span}?\n\n${n} entr${n === 1 ? 'y' : 'ies'} in this range will be permanently removed. Logs outside the range are kept. This cannot be undone.`);
    if (!ok) return;
    delBtn.disabled = true;
    const res = await apiAdminDeleteLoginLogs(from, to, new Date().getTimezoneOffset());
    if (res.ok && res.success) { showToast(res.message, 'success'); await load(); }
    else { showToast(res.message || 'Could not delete the logs.', 'error'); }
    if (state) paintLogFilter();
  }, { signal });

  // Enable/Disable and Delete: one delegated listener for the whole table
  document.getElementById('ad-users-body').addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn || btn.disabled) return;
    const row = btn.closest('tr[data-user-id]');
    const user = row && state.users.find(u => u.id === row.dataset.userId);
    if (!user) return;

    if (btn.dataset.action === 'toggle') {
      btn.disabled = true;
      const res = await apiAdminToggleUser(user.id);
      if (res.ok && res.success) { showToast(res.message, 'success'); await load(); }
      else { showToast(res.message || 'Could not update the user.', 'error'); btn.disabled = false; }
    } else if (btn.dataset.action === 'delete') {
      const ok = window.confirm(`Permanently delete "${user.username}"?\n\nTheir account, progress and history will be removed from the database. This cannot be undone.`);
      if (!ok) return;
      btn.disabled = true;
      const res = await apiAdminDeleteUser(user.id);
      if (res.ok && res.success) { showToast(res.message, 'success'); await load(); }
      else { showToast(res.message || 'Could not delete the user.', 'error'); btn.disabled = false; }
    }
  }, { signal });

  load();
}

export function cleanup() {
  if (abort) { abort.abort(); abort = null; }
  state = null;
}
