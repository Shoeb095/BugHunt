// admin.js — #/admin: the administrator's command center (Shoeb_095 only).
//
// Three tabs: Students & Profile Inspector, Feedback & Notifications Inbox, Lab Analytics.
// This page only presents what the server returns. Every /api/admin/* call is verified server-side (valid session
// AND the canonical username), so hiding the link here is convenience, not security. Student profiles exist ONLY
// here: there are no public peer profiles, and the server never sends passwords, salts or tokens.
import { isAdminUser } from '../game/auth.js';
import { navigate } from '../router.js';
import {
  apiAdminUsers, apiAdminCreateUser, apiAdminToggleUser, apiAdminDeleteUser, apiAdminDeleteLoginLogs,
  apiAdminStudent, apiAdminFeedback, apiAdminResolveFeedback, apiAdminAnalytics
} from '../utils/api.js';
import { escapeHtml, formatNumber, showToast } from '../utils/helpers.js';
import { deviceSummary as summarizeDevice } from '../utils/device.js';
import { icon } from '../utils/icons.js';
import { catalogItem, catalogTotals, MODULES, MODULE_BY_ID, LANGUAGE_LABEL } from '../data/catalog.js';
import { apiAdminResetPassword, apiAdminResolvePasswordRequest, apiAdminBackup } from '../utils/api.js';
import {
  contestsTabHtml, initialContestState, loadContests, handleContestClick, handleContestInput, submitContestForm, CONTEST_STYLES
} from './admin-contests.js';

const ADMIN_NAME = 'shoeb_095';
const POLL_MS = 30000;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

let state = null;
let abort = null;
let poll = null;

/** "Chrome on Android"-style summary (kept as an export for older callers). */
export const deviceSummary = summarizeDevice;

function when(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
}
function day(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString([], { dateStyle: 'medium' });
}

const isAdminRow = u => String(u.username).toLowerCase() === ADMIN_NAME;
const totalSolved = u => Object.values(u.solved || {}).reduce((a, b) => a + (Number(b) || 0), 0);
const isActiveThisWeek = u => u.last_active && Date.now() - Date.parse(u.last_active) <= WEEK_MS;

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
    const d = localDay(l.created_at);
    if (!d) return false;
    return (!from || d >= from) && (!to || d <= to);
  });
}

/** Students matching the search box and the quick-filter pill. */
export function filterStudents(users, query, filter) {
  const q = String(query || '').trim().toLowerCase();
  return users.filter(u => {
    if (q && ![u.username, u.full_name, u.email].some(v => String(v || '').toLowerCase().includes(q))) return false;
    if (filter === 'active') return isActiveThisWeek(u);
    if (filter === 'inactive') return totalSolved(u) === 0;
    return true;
  });
}

/** CSV for faculty lab records. Cells that a spreadsheet would run as a formula are neutralised. */
export function studentsCsv(users) {
  const cell = v => {
    let s = String(v == null ? '' : v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
  };
  const head = ['Name', 'Username', 'Email', 'XP', 'Total solved', 'Bug Hunt', 'Lessons', 'Why It Failed', 'CodeIQ', 'Bosses', 'Interview Vault', 'Streak', 'Joined', 'Last active', 'Device', 'Status'];
  const rows = users.map(u => [
    u.full_name, u.username, u.email, u.xp, totalSolved(u), u.solved?.bughunt ?? 0, u.solved?.learn ?? 0, u.solved?.errors ?? 0, u.solved?.codeiq ?? 0,
    u.solved?.boss ?? 0, u.solved?.interview ?? 0, u.streak, localDay(u.created_at), u.last_active ? localDay(u.last_active) : '',
    u.device, u.is_disabled ? 'Disabled' : 'Active'
  ]);
  return [head, ...rows].map(r => r.map(cell).join(',')).join('\r\n');
}

// ---------------------------------------------------------------- Students tab
function studentRowsHtml() {
  const users = filterStudents(state.users, state.query, state.filter);
  if (!users.length) return `<tr><td colspan="8" class="ad-empty">${state.users.length ? 'No students match.' : 'No users yet.'}</td></tr>`;
  return users.map(u => {
    const admin = isAdminRow(u);
    const disabled = Boolean(u.is_disabled);
    return `
      <tr data-user-id="${escapeHtml(u.id)}" class="ad-row">
        <td>
          <button type="button" class="ad-linkbtn" data-action="profile">${escapeHtml(u.full_name || u.username)}</button>${admin ? ' <span class="ad-tag">Admin</span>' : ''}
          <div class="ad-subline">@${escapeHtml(u.username)}${u.email ? ` · ${escapeHtml(u.email)}` : ''}</div>
        </td>
        <td class="ad-num">${formatNumber(u.xp)}</td>
        <td class="ad-num">${totalSolved(u)}</td>
        <td class="ad-num"><span class="ad-ico-num">${u.streak || 0}${icon('flame', { size: 13 })}</span></td>
        <td class="ad-when">${escapeHtml(when(u.last_active))}</td>
        <td class="ad-device">${escapeHtml(u.device || 'Unknown device')}</td>
        <td><span class="ad-badge ${disabled ? 'off' : 'on'}">${disabled ? 'Disabled' : 'Active'}</span></td>
        <td class="ad-actions">
          <button type="button" class="ad-btn" data-action="profile">View Profile</button>
          <button type="button" class="ad-btn" data-action="toggle" ${admin ? 'disabled title="The administrator account cannot be disabled"' : ''}>${disabled ? 'Enable' : 'Disable'}</button>
          <button type="button" class="ad-btn danger" data-action="delete" ${admin ? 'disabled title="The administrator account cannot be deleted"' : ''}>Delete</button>
        </td>
      </tr>`;
  }).join('');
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
      <td>${escapeHtml(summarizeDevice(l.user_agent))}</td>
      <td class="ad-when">${escapeHtml(when(l.created_at))}</td>
    </tr>`).join('');
}

function studentsTabHtml() {
  const counts = {
    all: state.users.length,
    active: state.users.filter(isActiveThisWeek).length,
    inactive: state.users.filter(u => totalSolved(u) === 0).length
  };
  const pill = (id, label) => `<button type="button" class="ad-pill${state.filter === id ? ' active' : ''}" data-filter="${id}" aria-pressed="${state.filter === id}">${label} <span class="ad-pill-n">${counts[id]}</span></button>`;
  return `
    <section class="ad-card">
      <h2>Add User</h2>
      <form class="ad-form" id="ad-create-form" autocomplete="off" novalidate>
        <label>Username <input class="ad-input" id="ad-new-username" maxlength="20" autocomplete="off" placeholder="e.g. Dummy_User1" required></label>
        <label>Password <input class="ad-input" id="ad-new-password" type="password" maxlength="128" autocomplete="off" placeholder="Min. 8 characters" required></label>
        <button type="submit" class="ad-primary" id="ad-create-btn">Create User</button>
        <div class="ad-feedback" id="ad-create-feedback" role="status" aria-live="polite"></div>
      </form>
    </section>

    <section class="ad-card">
      <div class="ad-toolbar">
        <h2>Students</h2>
        <input class="ad-input ad-search" id="ad-search" type="search" value="${escapeHtml(state.query)}" placeholder="Search by name, email or username…" aria-label="Search students">
      </div>
      <div class="ad-toolbar">
        <div class="ad-pills" role="group" aria-label="Quick filters">
          ${pill('all', 'All Students')}${pill('active', 'Active This Week')}${pill('inactive', '0 Solved / Inactive')}
        </div>
        <button type="button" class="ad-btn" id="ad-export" style="margin-right:0">${icon('download', { size: 15 })}Export CSV</button>
      </div>
      <div class="ad-scroll">
        <table class="ad-table">
          <thead><tr><th>Student</th><th>XP</th><th>Solved</th><th>Streak</th><th>Last active</th><th>Device</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody id="ad-users-body">${studentRowsHtml()}</tbody>
        </table>
      </div>
    </section>

    <section class="ad-card">
      <div class="ad-logbar">
        <h2>Recent Login &amp; Sign-up History</h2>
        <div class="ad-filter" role="group" aria-label="Filter login history by date">
          <label>From <input class="ad-input ad-date" id="ad-log-from" type="date" value="${escapeHtml(state.from)}" aria-label="From date"></label>
          <label>To <input class="ad-input ad-date" id="ad-log-to" type="date" value="${escapeHtml(state.to)}" aria-label="To date"></label>
          <button type="button" class="ad-pill" id="ad-log-all">All</button>
          <button type="button" class="ad-pill" id="ad-log-week">Last 7 Days</button>
          <button type="button" class="ad-btn danger" id="ad-log-delete" style="margin-right:0" disabled title="Pick both a From and a To date first">Delete Selected Range</button>
          <span class="ad-log-count" id="ad-log-count" aria-live="polite"></span>
        </div>
      </div>
      <div class="ad-scroll ad-logscroll">
        <table class="ad-table">
          <thead><tr><th>Username</th><th>Event</th><th>Browser / Device</th><th>When</th></tr></thead>
          <tbody id="ad-logs-body">${logsRowsHtml()}</tbody>
        </table>
      </div>
    </section>`;
}

// ---------------------------------------------------------------- profile drawer
function bar(label, done, total) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  return `<div class="pf-bar"><div class="pf-bar-top"><span>${escapeHtml(label)}</span><span>${done}/${total} · ${pct}%</span></div><span class="pf-track"><span style="width:${pct}%"></span></span></div>`;
}

export function studentInsights(student) {
  const p = student.progress || {};
  const ids = {
    learn: p.completedLessons || [],
    errors: p.completedErrors || [],
    bughunt: p.completedMissions || [],
    codeiq: p.completedCodeIq || [],
    boss: p.completedBosses || [],
    interview: p.completedInterviews || []
  };
  const totals = catalogTotals();
  const byLanguage = { c: 0, cpp: 0, java: 0, python: 0 };
  const byVault = { mcq: 0, recall: 0, debug: 0 };
  for (const list of Object.values(ids)) {
    for (const id of list) {
      const item = catalogItem(id);
      if (!item) continue;
      if (byLanguage[item.language] !== undefined) byLanguage[item.language]++;
      if (item.vaultMode) byVault[item.vaultMode]++;
    }
  }
  const attempts = student.attempts || [];
  const recall = attempts.filter(a => (catalogItem(a.item_id) || {}).vaultMode === 'recall');
  const rFails = recall.reduce((s, a) => s + (Number(a.fails) || 0), 0);
  const rSolves = recall.reduce((s, a) => s + (Number(a.solves) || 0), 0);
  const solvedRecent = attempts.filter(a => a.last_solved_at).sort((a, b) => String(b.last_solved_at).localeCompare(String(a.last_solved_at))).slice(0, 15)
    .map(a => ({ id: a.item_id, at: a.last_solved_at, item: catalogItem(a.item_id), module: a.module }));
  if (solvedRecent.length < 15) {
    // older solves were recorded before attempt tracking: take the newest ids from the progress lists
    const seen = new Set(solvedRecent.map(s => s.id));
    for (const [module, list] of Object.entries(ids)) {
      for (const id of [...list].reverse()) {
        if (solvedRecent.length >= 15) break;
        if (!seen.has(id)) { seen.add(id); solvedRecent.push({ id, at: null, item: catalogItem(id), module }); }
      }
    }
  }
  return {
    ids, totals, byLanguage, byVault, solvedRecent,
    recallAccuracy: rFails + rSolves ? Math.round((rSolves / (rFails + rSolves)) * 100) : null,
    recallChecks: rFails + rSolves
  };
}

function profileHtml(student) {
  const ins = studentInsights(student);
  const t = ins.totals;
  const p = student.progress || {};
  const dev = student.devices && student.devices[0];
  return `
    <header class="pf-head">
      <div>
        <h2 id="pf-title">${escapeHtml(student.full_name || student.username)}</h2>
        <div class="ad-subline">@${escapeHtml(student.username)} · ${student.email ? escapeHtml(student.email) : 'no email on file'}</div>
      </div>
      <button type="button" class="ad-btn" data-close-profile aria-label="Close profile">${icon('x', { size: 16 })}</button>
    </header>
    <div class="pf-facts">
      <div><span>Device / OS</span><strong>${escapeHtml(dev ? dev.summary : 'Unknown device')}</strong></div>
      <div><span>Total XP</span><strong>${formatNumber((p && p.xp) || 0)}</strong></div>
      <div><span>Current streak</span><strong>${(p.streak && p.streak.current) || 0} days</strong></div>
      <div><span>Joined</span><strong>${escapeHtml(day(student.created_at))}</strong></div>
      <div><span>Last active</span><strong>${escapeHtml(when(student.last_active))}</strong></div>
      <div><span>Status</span><strong>${student.is_disabled ? 'Disabled' : 'Active'}</strong></div>
    </div>

    <h3>Language mastery</h3>
    ${['c', 'cpp', 'java', 'python'].map(l => bar(LANGUAGE_LABEL[l], ins.byLanguage[l], t.byLanguage[l])).join('')}

    <h3>Module progress</h3>
    ${MODULES.map(m => bar(`${m.n}. ${m.label}`, (ins.ids[m.id] || []).length, t.byModule[m.id] || 0)).join('')}

    <h3>Interview Vault</h3>
    ${bar('Mode 1 · Trap MCQs', ins.byVault.mcq, t.byVaultMode.mcq)}
    ${bar('Mode 2 · Active Recall', ins.byVault.recall, t.byVaultMode.recall)}
    ${bar('Mode 3 · Debugging', ins.byVault.debug, t.byVaultMode.debug)}
    <p class="pf-line">Active Recall accuracy: <strong>${ins.recallAccuracy === null ? 'no typed answers yet' : `${ins.recallAccuracy}%`}</strong>${ins.recallChecks ? ` <span class="ad-subline">(${ins.recallChecks} answers checked)</span>` : ''}</p>

    <h3>Last solved</h3>
    ${ins.solvedRecent.length ? `<ol class="pf-solved">${ins.solvedRecent.map(s => {
      const mod = MODULE_BY_ID[s.module] || {};
      return `<li><span class="pf-solved-title">${escapeHtml((s.item && s.item.title) || s.id)}</span><span class="ad-subline">${escapeHtml(mod.label || s.module)}${s.item && s.item.language ? ` · ${escapeHtml(LANGUAGE_LABEL[s.item.language] || s.item.language)}` : ''}${s.at ? ` · ${escapeHtml(when(s.at))}` : ''}</span></li>`;
    }).join('')}</ol>` : '<p class="pf-line">Nothing solved yet.</p>'}

    <h3>Feedback given</h3>
    <p class="pf-line ad-ico-row">${icon('thumbs-up', { size: 13 })}${student.likes}${icon('thumbs-down', { size: 13 })}${student.dislikes}${icon('message-square-warning', { size: 13 })}${student.reports} report${student.reports === 1 ? '' : 's'}</p>

    <h3>Recent sign-ins</h3>
    ${student.devices && student.devices.length ? `<ul class="pf-devices">${student.devices.map(d => `<li>${escapeHtml(d.summary)} <span class="ad-subline">${d.event === 'signup' ? 'sign-up' : 'login'} · ${escapeHtml(when(d.at))}</span></li>`).join('')}</ul>` : '<p class="pf-line">No sign-ins recorded.</p>'}
    <h3>Admin password reset</h3>
    ${String(student.username).toLowerCase() === ADMIN_NAME
      ? '<p class="pf-line">The administrator changes this password from Settings.</p>'
      : `<div class="pf-reset" data-reset-user="${escapeHtml(student.id)}" data-reset-name="${escapeHtml(student.username)}">
          <p class="pf-line">Set a new password for this student, or generate a temporary one to read out or share. They are signed out everywhere and should change it in Settings.</p>
          <div class="pf-reset-row">
            <input class="ad-input" type="text" data-reset-custom maxlength="128" autocomplete="off" placeholder="Type a new password (8+ characters)" aria-label="New password">
            <button type="button" class="ad-btn" data-reset-set>Set password</button>
          </div>
          <button type="button" class="ad-primary" data-reset-generate>${icon('key-round', { size: 15 })}Generate temporary password</button>
          <div class="pf-reset-result" data-reset-result hidden></div>
        </div>`}
    <p class="pf-privacy">Private to the administrator. Password hashes and session tokens are never sent to this page.</p>`;
}

async function openProfile(userId) {
  closeProfile();
  const overlay = document.createElement('div');
  overlay.className = 'pf-overlay';
  overlay.id = 'pf-overlay';
  overlay.innerHTML = `<aside class="pf-drawer" role="dialog" aria-modal="true" aria-labelledby="pf-title"><p class="pf-line">Loading profile…</p></aside>`;
  document.body.appendChild(overlay);
  overlay.addEventListener('click', async (e) => {
    if (e.target === overlay || e.target.closest('[data-close-profile]')) { closeProfile(); return; }
    const box = e.target.closest('[data-reset-user]');
    if (!box) return;
    const copyBtn = e.target.closest('[data-copy-temp]');
    if (copyBtn) { copyToClipboard(copyBtn.dataset.copyTemp).then(ok => showToast(ok ? 'Copied.' : 'Copy failed: select it and copy by hand.', ok ? 'success' : 'error')); return; }
    const generate = e.target.closest('[data-reset-generate]');
    const set = e.target.closest('[data-reset-set]');
    if (!generate && !set) return;
    const custom = box.querySelector('[data-reset-custom]').value;
    if (set && custom.length < 8) { showToast('Type at least 8 characters, or generate a temporary password.', 'warning'); return; }
    if (!window.confirm(`Reset the password of "${box.dataset.resetName}"?\n\nTheir current password stops working and they are signed out on every device.`)) return;
    (generate || set).disabled = true;
    const res = await apiAdminResetPassword(box.dataset.resetUser, set ? custom : undefined);
    (generate || set).disabled = false;
    const out = box.querySelector('[data-reset-result]');
    out.hidden = false;
    if (!res.ok || !res.success) { out.innerHTML = `<p class="pf-line ad-error">${escapeHtml(res.message || 'Could not reset the password.')}</p>`; return; }
    box.querySelector('[data-reset-custom]').value = '';
    out.innerHTML = res.temporaryPassword
      ? `<p class="pf-line">${escapeHtml(res.message)}</p><div class="pf-temp"><code>${escapeHtml(res.temporaryPassword)}</code><button type="button" class="ad-btn" data-copy-temp="${escapeHtml(res.temporaryPassword)}">${icon('copy', { size: 14 })}Copy</button></div><p class="ad-subline">Shown once: it is not stored anywhere you can read it again.</p>`
      : `<p class="pf-line">${escapeHtml(res.message)}</p>`;
  });
  const res = await apiAdminStudent(userId);
  const drawer = overlay.querySelector('.pf-drawer');
  if (!drawer.isConnected) return;
  drawer.innerHTML = res.ok && res.student ? profileHtml(res.student) : `<p class="pf-line">${escapeHtml(res.message || 'Could not load this profile.')}</p><button type="button" class="ad-btn" data-close-profile>Close</button>`;
  drawer.querySelector('[data-close-profile]')?.focus();
}

function closeProfile() { document.getElementById('pf-overlay')?.remove(); }

// ---------------------------------------------------------------- Feedback inbox tab
function inboxTabHtml() {
  const fb = state.feedback;
  const pill = (id, label) => `<button type="button" class="ad-pill${fb.status === id ? ' active' : ''}" data-fb-status="${id}" aria-pressed="${fb.status === id}">${label}</button>`;
  let list;
  if (fb.loading) list = '<p class="ad-empty">Loading the inbox…</p>';
  else if (!fb.items.length) list = `<p class="ad-empty">${fb.status === 'open' ? 'Inbox zero: no open reports.' : 'Nothing here.'}</p>`;
  else {
    list = `<ul class="fb-list">${fb.items.map(f => {
      const item = catalogItem(f.item_id);
      const mod = MODULE_BY_ID[f.module] || { label: f.module, n: '' };
      const title = f.item_title || (item && item.title) || f.item_id;
      const route = (item && item.route) || mod.route || '#/dashboard';
      const vote = Number(f.vote) === 1 ? `${icon('thumbs-up', { size: 13 })}Liked` : Number(f.vote) === -1 ? `${icon('thumbs-down', { size: 13 })}Disliked` : 'No vote';
      return `
        <li class="fb-entry${f.resolved_at ? ' is-resolved' : ''}">
          <div class="fb-entry-head">
            <span class="ad-badge ${f.kind === 'report' ? 'signup' : 'off'}">${f.kind === 'report' ? 'Report' : 'Not helpful'}</span>
            <span class="ad-badge login">${escapeHtml(mod.n ? `${mod.n}. ${mod.label}` : mod.label)}</span>
            ${f.language ? `<span class="ad-badge login">${escapeHtml(LANGUAGE_LABEL[f.language] || f.language)}</span>` : ''}
            <span class="fb-vote-state">${vote}</span>
            <span class="ad-when">${escapeHtml(when(f.created_at))}</span>
          </div>
          <a class="fb-item" href="${escapeHtml(route)}">${escapeHtml(title)}</a> <span class="ad-subline">${escapeHtml(f.item_id)}</span>
          ${f.message ? `<p class="fb-msg">${escapeHtml(f.message)}</p>` : '<p class="fb-msg fb-msg-empty">No note: the student only marked it not helpful.</p>'}
          <div class="fb-entry-foot">
            <span class="ad-subline">From <strong>${escapeHtml(f.full_name || f.username)}</strong> (@${escapeHtml(f.username)}${f.email ? ` · ${escapeHtml(f.email)}` : ''})</span>
            <button type="button" class="ad-btn" data-resolve="${f.id}" data-resolved="${f.resolved_at ? '1' : ''}" style="margin-right:0">${f.resolved_at ? 'Reopen' : `${icon('check', { size: 14, stroke: 2.2 })}Mark resolved`}</button>
          </div>
        </li>`;
    }).join('')}</ul>`;
  }
  const requests = state.passwordRequests || [];
  const pwList = requests.length ? `
    <h3 class="fb-section">Password reset requests</h3>
    <ul class="fb-list">${requests.map(r => `
      <li class="fb-entry fb-pw${r.resolved_at ? ' is-resolved' : ''}">
        <div class="fb-entry-head">
          <span class="ad-badge signup">Password reset</span>
          <span class="ad-when">${escapeHtml(when(r.created_at))}</span>
          ${r.user_id ? '' : '<span class="ad-badge off">No account with this username</span>'}
        </div>
        <strong>${escapeHtml(r.full_name || r.username)}</strong> <span class="ad-subline">@${escapeHtml(r.username)}${r.email ? ` · ${escapeHtml(r.email)}` : ''}</span>
        ${r.note ? `<p class="fb-msg">${escapeHtml(r.note)}</p>` : '<p class="fb-msg fb-msg-empty">No note.</p>'}
        <div class="fb-entry-foot">
          <span class="ad-pills">
            ${r.user_id && !r.resolved_at ? `<button type="button" class="ad-primary" data-pwreset="${escapeHtml(r.user_id)}" data-pwname="${escapeHtml(r.username)}">${icon('key-round', { size: 14 })}Reset &amp; show temporary password</button>` : ''}
            ${r.user_id ? `<button type="button" class="ad-btn" data-pwprofile="${escapeHtml(r.user_id)}">Open profile</button>` : ''}
          </span>
          <button type="button" class="ad-btn" data-pwresolve="${r.id}" data-resolved="${r.resolved_at ? '1' : ''}" style="margin-right:0">${r.resolved_at ? 'Reopen' : `${icon('check', { size: 14, stroke: 2.2 })}Mark resolved`}</button>
        </div>
        <div class="pf-reset-result" data-pwresult="${escapeHtml(r.user_id || '')}" hidden></div>
      </li>`).join('')}</ul>
    <h3 class="fb-section">Question feedback</h3>` : '';
  return `
    <section class="ad-card">
      <div class="ad-toolbar">
        <h2>Feedback &amp; Notifications</h2>
        <div class="ad-pills" role="group" aria-label="Show">${pill('open', `Open (${state.openFeedback})`)}${pill('resolved', 'Resolved')}${pill('all', 'All')}</div>
      </div>
      ${pwList}
      ${list}
    </section>`;
}

// ---------------------------------------------------------------- Analytics tab
function analyticsTabHtml() {
  const a = state.analytics;
  if (!a) return '<section class="ad-card"><p class="ad-empty">Loading analytics…</p></section>';
  const struggled = a.struggled.length
    ? `<table class="ad-table"><thead><tr><th>Question</th><th>Module</th><th>Wrong</th><th>Right</th><th>Students</th><th>Fail : solve</th></tr></thead><tbody>${a.struggled.map(r => {
      const item = catalogItem(r.item_id);
      const mod = MODULE_BY_ID[r.module] || { label: r.module };
      return `<tr><td><a class="fb-item" href="${escapeHtml((item && item.route) || mod.route || '#/dashboard')}">${escapeHtml((item && item.title) || r.item_id)}</a><div class="ad-subline">${escapeHtml(r.item_id)}${r.language ? ` · ${escapeHtml(LANGUAGE_LABEL[r.language] || r.language)}` : ''}</div></td>
        <td>${escapeHtml(mod.label)}</td><td class="ad-num">${r.fails}</td><td class="ad-num">${r.solves}</td><td class="ad-num">${r.learners}</td><td class="ad-num"><strong>${r.ratio}</strong></td></tr>`;
    }).join('')}</tbody></table>`
    : '<p class="ad-empty">No wrong answers recorded yet. This fills in as students practise.</p>';
  const votesBy = Object.fromEntries(a.votes.map(v => [v.module, v]));
  const attemptsBy = Object.fromEntries(a.modules.map(m => [m.module, m]));
  const moduleRows = MODULES.map(m => {
    const v = votesBy[m.id] || { likes: 0, dislikes: 0 };
    const at = attemptsBy[m.id] || { fails: 0, solves: 0, learners: 0 };
    const total = v.likes + v.dislikes;
    const likePct = total ? Math.round((v.likes / total) * 100) : 0;
    const acc = at.fails + at.solves ? Math.round((at.solves / (at.fails + at.solves)) * 100) : null;
    return `<tr><td>${m.n}. ${escapeHtml(m.label)}</td>
      <td><div class="an-ratio" title="${v.likes} likes, ${v.dislikes} dislikes"><span style="width:${likePct}%"></span></div><span class="ad-subline ad-ico-row">${icon('thumbs-up', { size: 13 })}${v.likes}${icon('thumbs-down', { size: 13 })}${v.dislikes}${total ? ` · ${likePct}% positive` : ''}</span></td>
      <td class="ad-num">${acc === null ? '—' : `${acc}%`}</td><td class="ad-num">${at.learners}</td></tr>`;
  }).join('');
  return `
    <section class="ad-card">
      <h2>Top Struggled Challenges</h2>
      <p class="ad-sub" style="margin-bottom:0.75rem">Ranked by wrong answers per correct answer across all students.</p>
      <div class="ad-scroll">${struggled}</div>
    </section>
    <section class="ad-card">
      <h2>Modules: likes, accuracy and reach</h2>
      <div class="ad-scroll"><table class="ad-table"><thead><tr><th>Module</th><th>Like / dislike</th><th>Answer accuracy</th><th>Students</th></tr></thead><tbody>${moduleRows}</tbody></table></div>
    </section>`;
}

// ---------------------------------------------------------------- page
function tabsHtml() {
  const tab = (id, label, badge) => `<button type="button" role="tab" class="ad-tab${state.tab === id ? ' is-active' : ''}" aria-selected="${state.tab === id}" data-tab="${id}">${label}${badge}</button>`;
  return `
    <div class="ad-tabs" role="tablist" aria-label="Admin sections">
      ${tab('students', `${icon('users', { size: 16 })}Students`, ` <span class="ad-tab-n">${state.users.length}</span>`)}
      ${tab('inbox', `${icon('inbox', { size: 16 })}Feedback`, state.openFeedback ? ` <span class="ad-tab-badge" aria-label="${state.openFeedback} unread">${state.openFeedback}</span>` : '')}
      ${tab('analytics', `${icon('chart-column', { size: 16 })}Analytics`, '')}
      ${tab('contests', `${icon('trophy', { size: 16 })}Contests`, '')}
    </div>`;
}

function paint() {
  const root = document.getElementById('ad-root');
  if (!root || !state) return;
  const err = state.error ? `<div class="ad-error" role="alert">${escapeHtml(state.error)}</div>` : '';
  const body = state.loading ? '<section class="ad-card"><p class="ad-empty">Loading…</p></section>'
    : state.tab === 'inbox' ? inboxTabHtml() : state.tab === 'analytics' ? analyticsTabHtml() : state.tab === 'contests' ? contestsTabHtml(state.contests) : studentsTabHtml();
  root.innerHTML = `${tabsHtml()}${err}${body}`;
  if (state.tab === 'students' && !state.loading) paintLogFilter();
}

function paintStudentsTable() {
  const body = document.getElementById('ad-users-body');
  if (body) body.innerHTML = studentRowsHtml();
}

function paintLogFilter() {
  const body = document.getElementById('ad-logs-body');
  if (body) body.innerHTML = logsRowsHtml();
  const shown = visibleLogs().length;
  const label = document.getElementById('ad-log-count');
  if (label) label.textContent = state.from || state.to ? `Showing ${shown} of ${state.logs.length}` : `${state.logs.length} entr${state.logs.length === 1 ? 'y' : 'ies'}`;
  const del = document.getElementById('ad-log-delete');
  if (del) {
    const ready = Boolean(state.from && state.to);
    del.disabled = !ready;
    del.title = ready ? 'Delete every log in the selected range' : 'Pick both a From and a To date first';
  }
  document.getElementById('ad-log-all')?.classList.toggle('active', !state.from && !state.to);
  const r = lastSevenDays();
  document.getElementById('ad-log-week')?.classList.toggle('active', state.from === r.from && state.to === r.to);
}

function lastSevenDays() {
  const end = new Date();
  const start = new Date(end.getFullYear(), end.getMonth(), end.getDate() - 6);
  return { from: localDay(start), to: localDay(end) };
}

function prettyDay(ymd) {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
}

async function loadUsers() {
  const res = await apiAdminUsers();
  if (res.status === 401 || res.status === 403) { navigate('/map'); return false; }
  if (!state) return false;
  if (res.ok && res.success) {
    state.users = Array.isArray(res.users) ? res.users : [];
    state.logs = Array.isArray(res.login_logs) ? res.login_logs : [];
    state.openFeedback = Number(res.open_feedback) || 0;
    state.error = '';
  } else {
    state.error = res.message || 'Could not load users.';
  }
  return true;
}

async function loadInbox() {
  state.feedback.loading = true;
  if (state.tab === 'inbox') paint();
  const res = await apiAdminFeedback(state.feedback.status);
  if (!state) return;
  state.feedback.loading = false;
  if (res.ok && res.success) {
    state.feedback.items = res.items || [];
    state.passwordRequests = res.password_requests || [];
    state.openFeedback = Number(res.open_count) || 0;
  } else {
    state.error = res.message || 'Could not load the inbox.';
  }
  if (state.tab === 'inbox' || state.tab === 'students') paint();
}

async function loadAnalytics() {
  const res = await apiAdminAnalytics();
  if (!state) return;
  state.analytics = res.ok && res.success ? res : { struggled: [], votes: [], modules: [] };
  if (!res.ok) state.error = res.message || 'Could not load analytics.';
  if (state.tab === 'analytics') paint();
}

/** Live unread badge: re-check the open feedback count while the page is open. */
async function pollBadge() {
  if (!state || document.hidden) return;
  const res = await apiAdminFeedback('open');
  if (!state || !res.ok) return;
  const before = state.openFeedback;
  state.openFeedback = Number(res.open_count) || 0;
  if (state.openFeedback > before) showToast(`${state.openFeedback - before} new feedback report${state.openFeedback - before === 1 ? '' : 's'}`, 'info');
  if (state.tab === 'inbox' && state.feedback.status === 'open') { state.feedback.items = res.items || []; state.passwordRequests = res.password_requests || []; paint(); }
  else if (state.openFeedback !== before) {
    const tabs = document.querySelector('.ad-tabs');
    if (tabs) tabs.outerHTML = tabsHtml();
  }
}

export function render() {
  if (!isAdminUser()) {
    setTimeout(() => navigate('/map'), 0);
    return `<div class="p-8 text-center text-outline">Redirecting…</div>`;
  }
  state = {
    tab: 'students', users: [], logs: [], query: '', filter: 'all', loading: true, error: '', from: '', to: '',
    openFeedback: 0, feedback: { status: 'open', items: [], loading: false }, analytics: null, passwordRequests: [], contests: initialContestState()
  };
  return `
    <style>
      .ad-page { max-width: 1160px; margin: 0 auto; padding: 1.75rem 1rem 4rem; box-sizing: border-box; color: var(--text-primary); }
      .ad-title { font-family: var(--font-display); font-size: 1.8rem; color: var(--text-heading); margin: 0 0 0.25rem; display: flex; align-items: center; gap: 0.6rem; }
      .ad-sub { color: var(--text-muted); font-size: 0.9rem; margin: 0 0 1.25rem; }
      .ad-tabs { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-bottom: 1.25rem; }
      .ad-tab { display: inline-flex; align-items: center; gap: 0.45rem; min-height: 2.6rem; padding: 0.45rem 1rem; border-radius: 0.7rem; border: 1px solid var(--border-color); background: var(--bg-card); color: var(--text-secondary); font: inherit; font-weight: 700; cursor: pointer; }
      .ad-tab:hover { color: var(--text-heading); }
      .ad-tab.is-active { border-color: var(--accent-primary); color: var(--text-heading); box-shadow: inset 0 -2px 0 var(--accent-primary); }
      .ad-tab-n { font-size: 0.72rem; color: var(--text-muted); }
      .ad-tab-badge { min-width: 1.35rem; padding: 0.05rem 0.45rem; border-radius: 999px; background: rgb(var(--danger-rgb)); color: var(--bg-secondary); font-size: 0.72rem; text-align: center; }
      .ad-card { background: var(--bg-card); border: 1px solid rgb(var(--ink) / calc(0.06 * var(--ink-k))); border-radius: var(--radius-lg); padding: 1.25rem; margin-bottom: 1.5rem; }
      .ad-card h2 { margin: 0 0 0.9rem; font-size: 1.05rem; color: var(--accent-primary); font-family: var(--font-display); }
      .ad-form { display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: flex-end; }
      .ad-form label { display: flex; flex-direction: column; gap: 0.3rem; font-size: 0.78rem; font-weight: 700; color: var(--text-secondary); flex: 1 1 180px; }
      .ad-input { background: var(--bg-input); border: 1px solid rgb(var(--ink) / calc(0.12 * var(--ink-k))); color: var(--text-primary); padding: 0.55rem 0.8rem; border-radius: var(--radius-sm); font-family: var(--font-body); outline: none; box-sizing: border-box; width: 100%; }
      .ad-input:focus { border-color: var(--accent-primary); }
      .ad-primary { background: var(--accent-primary); color: var(--on-accent); border: none; border-radius: var(--radius-sm); padding: 0.6rem 1.2rem; font-weight: 700; cursor: pointer; white-space: nowrap; }
      .ad-primary:disabled { opacity: 0.6; cursor: wait; }
      .ad-feedback { flex-basis: 100%; min-height: 1.1rem; font-size: 0.85rem; }
      .ad-feedback.ok { color: var(--accent-primary); } .ad-feedback.err { color: var(--accent-danger); }
      .ad-toolbar { display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: center; justify-content: space-between; margin-bottom: 0.9rem; }
      .ad-toolbar h2 { margin: 0; }
      .ad-search { max-width: 320px; }
      .ad-pills { display: flex; flex-wrap: wrap; gap: 0.4rem; }
      .ad-pill-n { font-size: 0.7rem; opacity: 0.8; }
      .ad-scroll { overflow-x: auto; }
      .ad-table { width: 100%; border-collapse: collapse; font-size: 0.88rem; }
      .ad-table th { text-align: left; padding: 0.6rem 0.7rem; background: var(--bg-tertiary); color: var(--text-muted); font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.06em; white-space: nowrap; }
      .ad-table td { padding: 0.65rem 0.7rem; border-top: 1px solid rgb(var(--ink) / calc(0.05 * var(--ink-k))); vertical-align: middle; }
      .ad-table tr:hover td { background: rgb(var(--ink) / calc(0.02 * var(--ink-k))); }
      .ad-name { font-weight: 700; color: var(--text-heading); overflow-wrap: anywhere; }
      #ad-users-body td:first-child { min-width: 13rem; }
      .ad-linkbtn { background: none; border: none; padding: 0; font: inherit; font-weight: 700; color: var(--text-heading); cursor: pointer; text-align: left; overflow-wrap: anywhere; }
      .ad-linkbtn:hover { color: var(--accent-primary); text-decoration: underline; }
      .ad-subline { display: block; font-size: 0.75rem; color: var(--text-muted); overflow-wrap: anywhere; }
      .ad-num { font-variant-numeric: tabular-nums; }
      .ad-when { color: var(--text-muted); white-space: nowrap; font-size: 0.82rem; }
      .ad-device { font-size: 0.82rem; white-space: nowrap; }
      .ad-empty { text-align: center; color: var(--text-muted); padding: 1.5rem !important; margin: 0; }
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
      .ad-date { padding: 0.3rem 0.5rem; font-size: 0.8rem; width: 9.2rem; }
      .ad-pill { background: transparent; color: var(--text-secondary); border: 1px solid rgb(var(--ink) / calc(0.14 * var(--ink-k))); border-radius: 999px; padding: 0.28rem 0.75rem; font-size: 0.76rem; font-weight: 600; cursor: pointer; }
      .ad-pill:hover { border-color: var(--accent-primary); color: var(--text-primary); }
      .ad-pill.active { background: rgba(var(--rgb-22c55e), 0.14); border-color: var(--bd-22c55e); color: var(--tx-22c55e); }
      .ad-log-count { font-size: 0.74rem; color: var(--text-muted); align-self: center; white-space: nowrap; }
      .ad-logscroll { max-height: 440px; overflow: auto; }
      .ad-logscroll thead th { position: sticky; top: 0; z-index: 1; }
      .ad-error { color: var(--accent-danger); margin-bottom: 1rem; font-size: 0.9rem; }

      .fb-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.75rem; }
      .fb-entry { border: 1px solid var(--border-color); border-left: 3px solid rgb(var(--danger-rgb)); border-radius: 0.7rem; padding: 0.8rem 0.95rem; background: var(--bg-secondary); }
      .fb-entry.is-resolved { border-left-color: var(--accent-primary); opacity: 0.75; }
      .fb-entry-head { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem 0.5rem; margin-bottom: 0.45rem; }
      .fb-vote-state { font-size: 0.8rem; font-weight: 600; }
      .fb-item { color: var(--text-heading); font-weight: 700; text-decoration: none; }
      .fb-item:hover { text-decoration: underline; }
      .fb-msg { margin: 0.5rem 0; white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.5; }
      .fb-msg-empty { color: var(--text-muted); font-style: italic; }
      .fb-entry-foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.5rem; }

      .an-ratio { width: 10rem; max-width: 100%; height: 0.5rem; border-radius: 999px; overflow: hidden; background: rgba(var(--danger-rgb), 0.35); }
      .an-ratio span { display: block; height: 100%; background: var(--accent-primary); }

      .pf-overlay { position: fixed; inset: 0; z-index: 80; background: rgb(15 23 42 / 0.45); display: flex; justify-content: flex-end; }
      .pf-drawer { width: min(34rem, 100%); height: 100%; overflow-y: auto; box-sizing: border-box; padding: 1.25rem; background: var(--bg-secondary); color: var(--text-primary); border-left: 1px solid var(--border-color); box-shadow: -12px 0 40px rgb(15 23 42 / 0.2); animation: pfIn 0.18s ease-out both; }
      .pf-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 1rem; margin-bottom: 1rem; }
      .pf-head h2 { margin: 0; font-size: 1.3rem; color: var(--text-heading); overflow-wrap: anywhere; }
      .pf-drawer h3 { margin: 1.2rem 0 0.55rem; font-size: 0.74rem; text-transform: uppercase; letter-spacing: 0.08em; color: var(--text-muted); }
      .pf-facts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.5rem; }
      .pf-facts div { border: 1px solid var(--border-color); border-radius: 0.6rem; padding: 0.55rem 0.7rem; display: flex; flex-direction: column; gap: 0.15rem; min-width: 0; }
      .pf-facts span { font-size: 0.7rem; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.05em; }
      .pf-facts strong { color: var(--text-heading); overflow-wrap: anywhere; }
      .pf-bar { margin-bottom: 0.55rem; }
      .pf-bar-top { display: flex; justify-content: space-between; gap: 0.5rem; font-size: 0.82rem; margin-bottom: 0.2rem; }
      .pf-bar-top span:last-child { color: var(--text-muted); font-variant-numeric: tabular-nums; }
      .pf-track { display: block; height: 0.45rem; border-radius: 999px; background: rgb(var(--ink) / calc(0.08 * var(--ink-k))); overflow: hidden; }
      .pf-track span { display: block; height: 100%; background: var(--accent-primary); border-radius: inherit; }
      .pf-note .pf-bar-top span:last-child { font-style: italic; }
      .pf-line { margin: 0.25rem 0; font-size: 0.88rem; }
      .pf-solved, .pf-devices { margin: 0; padding-left: 1.2rem; display: flex; flex-direction: column; gap: 0.35rem; font-size: 0.86rem; }
      .pf-solved-title { font-weight: 600; color: var(--text-heading); }
      .pf-privacy { margin-top: 1.4rem; font-size: 0.75rem; color: var(--text-muted); }
      .pf-reset { display: flex; flex-direction: column; gap: 0.55rem; }
      .pf-reset-row { display: flex; gap: 0.5rem; }
      .pf-reset-row .ad-input { flex: 1; }
      .pf-temp { display: flex; align-items: center; gap: 0.6rem; flex-wrap: wrap; }
      .pf-temp code { font-size: 1.15rem; font-weight: 800; letter-spacing: 0.04em; padding: 0.35rem 0.7rem; border-radius: 0.5rem; background: rgb(var(--brand-rgb) / 0.12); color: var(--text-heading); }
      .fb-section { margin: 0.4rem 0 0.6rem; font-size: 0.78rem; text-transform: uppercase; letter-spacing: 0.07em; color: var(--text-muted); }
      .fb-pw { border-left-color: var(--accent-primary); }
      .ad-headbar { display: flex; flex-wrap: wrap; gap: 0.6rem; align-items: center; margin: -0.5rem 0 1.1rem; }
      ${CONTEST_STYLES}
      @keyframes pfIn { from { transform: translateX(24px); opacity: 0; } to { transform: none; opacity: 1; } }
      @media (max-width: 768px) { .pf-facts { grid-template-columns: minmax(0, 1fr); } .ad-tab { flex: 1 1 100%; justify-content: center; min-height: 44px; } }
      @media (prefers-reduced-motion: reduce) { .pf-drawer { animation: none; } }
    </style>

    <div class="ad-page">
      <h1 class="ad-title">${icon('shield', { size: 24 })}Admin</h1>
      <p class="ad-sub">Visible to the administrator only. Every action and every student record is checked on the server; student profiles are never public.</p>
      <div class="ad-headbar">
        <button type="button" class="ad-btn" id="ad-backup" style="margin-right:0">${icon('download', { size: 15 })}Download backup (JSON)</button>
        <span class="ad-subline">Every table except password hashes and sessions, as bughunt-backup-YYYY-MM-DD.json.</span>
      </div>
      <div id="ad-root"></div>
    </div>
  `;
}

export function init() {
  if (!isAdminUser() || !state) return;
  if (abort) abort.abort();
  abort = new AbortController();
  const { signal } = abort;
  const root = document.getElementById('ad-root');

  const repaintContests = () => { if (state && state.tab === 'contests') paint(); };
  root.addEventListener('input', (e) => {
    if (e.target.id === 'ad-search') { state.query = e.target.value; paintStudentsTable(); return; }
    if (state.tab === 'contests' && e.target.type !== 'checkbox' && e.target.type !== 'radio') handleContestInput(e, state.contests, repaintContests);
  }, { signal });

  root.addEventListener('change', (e) => {
    if (state.tab === 'contests') { handleContestInput(e, state.contests, repaintContests); return; }
    if (e.target.id === 'ad-log-from') { state.from = e.target.value; paintLogFilter(); }
    if (e.target.id === 'ad-log-to') { state.to = e.target.value; paintLogFilter(); }
  }, { signal });

  root.addEventListener('submit', async (e) => {
    if (state.tab === 'contests') { await submitContestForm(e, state.contests, repaintContests); return; }
    if (e.target.id !== 'ad-create-form') return;
    e.preventDefault();
    const feedback = document.getElementById('ad-create-feedback');
    const createBtn = document.getElementById('ad-create-btn');
    const say = (msg, ok) => { feedback.textContent = msg; feedback.className = `ad-feedback ${ok ? 'ok' : 'err'}`; };
    const username = document.getElementById('ad-new-username').value.trim();
    const password = document.getElementById('ad-new-password').value;
    if (!username || !password) return say('Enter a username and a password.', false);
    createBtn.disabled = true;
    say('Creating…', true);
    const res = await apiAdminCreateUser(username, password);
    createBtn.disabled = false;
    if (res.ok && res.success) {
      showToast(res.message || 'User created.', 'success');
      await loadUsers();
      paint();
    } else {
      say(res.message || 'Could not create the user.', false);
    }
  }, { signal });

  root.addEventListener('click', async (e) => {
    const tab = e.target.closest('[data-tab]');
    if (tab) {
      state.tab = tab.dataset.tab;
      state.error = '';
      paint();
      if (state.tab === 'inbox') loadInbox();
      if (state.tab === 'analytics') loadAnalytics();
      if (state.tab === 'contests') loadContests(state.contests).then(repaintContests);
      return;
    }
    if (state.tab === 'contests' && await handleContestClick(e, state.contests, repaintContests)) return;

    const pwReset = e.target.closest('[data-pwreset]');
    if (pwReset) {
      if (!window.confirm(`Reset the password of "${pwReset.dataset.pwname}" and create a temporary one?\n\nTheir current password stops working and they are signed out everywhere.`)) return;
      pwReset.disabled = true;
      const res = await apiAdminResetPassword(pwReset.dataset.pwreset);
      const out = pwReset.closest('.fb-entry').querySelector('[data-pwresult]');
      out.hidden = false;
      out.innerHTML = res.ok && res.temporaryPassword
        ? `<div class="pf-temp"><code>${escapeHtml(res.temporaryPassword)}</code><button type="button" class="ad-btn" data-copy-temp="${escapeHtml(res.temporaryPassword)}">${icon('copy', { size: 14 })}Copy</button></div><p class="ad-subline">Give this to the student. It is shown once.</p>`
        : `<p class="ad-error">${escapeHtml(res.message || 'Could not reset the password.')}</p>`;
      if (!res.ok) pwReset.disabled = false;
      else { pwReset.remove(); state.openFeedback = Math.max(0, state.openFeedback - 1); const tabs = document.querySelector('.ad-tabs'); if (tabs) tabs.outerHTML = tabsHtml(); }
      return;
    }
    const copyTemp = e.target.closest('[data-copy-temp]');
    if (copyTemp) { copyToClipboard(copyTemp.dataset.copyTemp).then(ok => showToast(ok ? 'Copied.' : 'Copy failed: select it and copy by hand.', ok ? 'success' : 'error')); return; }
    const pwProfile = e.target.closest('[data-pwprofile]');
    if (pwProfile) { openProfile(pwProfile.dataset.pwprofile); return; }
    const pwResolve = e.target.closest('[data-pwresolve]');
    if (pwResolve) {
      pwResolve.disabled = true;
      const res = await apiAdminResolvePasswordRequest(Number(pwResolve.dataset.pwresolve), !pwResolve.dataset.resolved);
      if (res.ok) { state.openFeedback = Number(res.open_count) || 0; await loadInbox(); } else { pwResolve.disabled = false; showToast(res.message || 'Could not update.', 'error'); }
      return;
    }
    const filter = e.target.closest('[data-filter]');
    if (filter) { state.filter = filter.dataset.filter; paint(); return; }

    if (e.target.closest('#ad-export')) {
      const rows = filterStudents(state.users, state.query, state.filter);
      const blob = new Blob(['﻿' + studentsCsv(rows)], { type: 'text/csv;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `bughunt-students-${localDay(new Date().toISOString())}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      showToast(`Exported ${rows.length} student${rows.length === 1 ? '' : 's'}.`, 'success');
      return;
    }

    if (e.target.closest('#ad-log-all')) { state.from = ''; state.to = ''; paint(); return; }
    if (e.target.closest('#ad-log-week')) { const r = lastSevenDays(); state.from = r.from; state.to = r.to; paint(); return; }
    if (e.target.closest('#ad-log-delete')) {
      const { from, to } = state;
      if (!from || !to) { showToast('Pick both a From and a To date first.', 'error'); return; }
      if (from > to) { showToast('The From date must not be after the To date.', 'error'); return; }
      const n = visibleLogs().length;
      const span = from === to ? prettyDay(from) : `${prettyDay(from)} to ${prettyDay(to)}`;
      if (!window.confirm(`Delete login/signup logs from ${span}?\n\n${n} entr${n === 1 ? 'y' : 'ies'} in this range will be permanently removed. Logs outside the range are kept. This cannot be undone.`)) return;
      const res = await apiAdminDeleteLoginLogs(from, to, new Date().getTimezoneOffset());
      if (res.ok && res.success) { showToast(res.message, 'success'); await loadUsers(); paint(); }
      else showToast(res.message || 'Could not delete the logs.', 'error');
      return;
    }

    const status = e.target.closest('[data-fb-status]');
    if (status) { state.feedback.status = status.dataset.fbStatus; loadInbox(); return; }

    const resolve = e.target.closest('[data-resolve]');
    if (resolve) {
      resolve.disabled = true;
      const res = await apiAdminResolveFeedback(Number(resolve.dataset.resolve), !resolve.dataset.resolved);
      if (res.ok && res.success) { state.openFeedback = Number(res.open_count) || 0; await loadInbox(); }
      else { showToast(res.message || 'Could not update the report.', 'error'); resolve.disabled = false; }
      return;
    }

    const btn = e.target.closest('button[data-action]');
    if (!btn || btn.disabled) return;
    const row = btn.closest('tr[data-user-id]');
    const user = row && state.users.find(u => u.id === row.dataset.userId);
    if (!user) return;
    if (btn.dataset.action === 'profile') { openProfile(user.id); return; }
    if (btn.dataset.action === 'toggle') {
      btn.disabled = true;
      const res = await apiAdminToggleUser(user.id);
      if (res.ok && res.success) { showToast(res.message, 'success'); await loadUsers(); paint(); }
      else { showToast(res.message || 'Could not update the user.', 'error'); btn.disabled = false; }
    } else if (btn.dataset.action === 'delete') {
      if (!window.confirm(`Permanently delete "${user.username}"?\n\nTheir account, progress, feedback and history will be removed from the database. This cannot be undone.`)) return;
      btn.disabled = true;
      const res = await apiAdminDeleteUser(user.id);
      if (res.ok && res.success) { showToast(res.message, 'success'); await loadUsers(); paint(); }
      else { showToast(res.message || 'Could not delete the user.', 'error'); btn.disabled = false; }
    }
  }, { signal });

  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeProfile(); }, { signal });

  document.getElementById('ad-backup')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    const label = btn.textContent;
    btn.textContent = 'Preparing backup…';
    const res = await apiAdminBackup();
    btn.disabled = false;
    btn.textContent = label;
    if (!res.ok || !res.success) { showToast(res.message || 'Could not create the backup.', 'error'); return; }
    const { ok, status, ...snapshot } = res; // eslint-disable-line no-unused-vars
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `bughunt-backup-${localDay(new Date().toISOString())}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    const rows = Object.values(snapshot.counts || {}).reduce((n, v) => n + v, 0);
    showToast(`Backup downloaded: ${rows} rows from ${Object.keys(snapshot.counts || {}).length} tables.`, 'success');
  }, { signal });

  paint();
  loadUsers().then(ok => { if (ok && state) { state.loading = false; paint(); } });
  if (poll) clearInterval(poll);
  poll = setInterval(pollBadge, POLL_MS);
}

export function cleanup() {
  if (abort) { abort.abort(); abort = null; }
  if (poll) { clearInterval(poll); poll = null; }
  closeProfile();
  state = null;
}

async function copyToClipboard(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove();
    return ok;
  }
}
