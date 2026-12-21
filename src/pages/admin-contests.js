// admin-contests.js: the "Contests & Events" tab of the admin command center.
// Build a contest (title, link, optional 4-digit PIN, public banner or link-only, window, countdown, questions),
// copy its link, watch live standings and export them as CSV. Every action is re-checked by /api/admin/contests*.
import {
  apiAdminContests, apiAdminSaveContest, apiAdminDeleteContest, apiAdminContestStandings
} from '../utils/api.js';
import { escapeHtml, showToast } from '../utils/helpers.js';
import { icon } from '../utils/icons.js';
import { catalogItem, MODULE_BY_ID, LANGUAGE_LABEL } from '../data/catalog.js';
import { challenges } from '../data/challenges.js';
import { vivaItems, recallItems, debugItems } from '../data/interview-vault.js';
import { codeIqItems } from '../data/codeiq-data.js';
import { bossBattles } from '../data/boss-data.js';
import { contestPoints, CONTEST_SLUG_REGEX, MAX_CONTEST_QUESTIONS } from '../game/contest-check.js';

const PICKER_SOURCES = {
  bughunt: () => challenges.map(c => c.id),
  interview: () => [...vivaItems, ...recallItems, ...debugItems].map(i => i.id),
  codeiq: () => codeIqItems.map(q => q.id),
  boss: () => bossBattles.map(b => b.id)
};

const pad = n => String(n).padStart(2, '0');
/** ISO instant -> value for <input type="datetime-local"> in the admin's own time zone. */
export function toLocalInput(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
export const slugify = (title) => String(title || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
export const contestLink = (slug) => `${typeof location !== 'undefined' ? location.origin : 'https://bug-hunt-iota.vercel.app'}/contest/${slug}`;

function blankForm() {
  const start = new Date(Date.now() + 10 * 60000);
  start.setSeconds(0, 0);
  const end = new Date(start.getTime() + 2 * 60 * 60000);
  return { id: null, title: '', slug: '', slugEdited: false, description: '', join_pin: '', visibility: 'public', starts_at: start.toISOString(), ends_at: end.toISOString(), duration_minutes: 45, challenge_ids: [] };
}

export function initialContestState() {
  return { list: null, form: blankForm(), picker: { module: 'bughunt', lang: 'all', q: '' }, standings: null, saving: false };
}

/** Final rankings as CSV: Rank, Username, Score, Solved Count, Tab Switches, Finish Time. */
export function standingsCsv(rows) {
  const cell = v => {
    let s = String(v == null ? '' : v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
  };
  const head = ['Rank', 'Username', 'Score', 'Solved Count', 'Tab Switches', 'Finish Time'];
  return [head, ...rows.map(r => [r.rank, r.username, r.score, r.solved, r.tab_switches, r.finished_at || ''])].map(r => r.map(cell).join(',')).join('\r\n');
}

const statusBadge = (s) => `<span class="ad-badge ${s === 'live' ? 'on' : s === 'ended' ? 'off' : 'signup'}">${s === 'live' ? 'Live' : s === 'ended' ? 'Ended' : 'Upcoming'}</span>`;
const whenShort = (iso) => new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

function pickerResults(cs) {
  const { module, lang, q } = cs.picker;
  const query = q.trim().toLowerCase();
  return PICKER_SOURCES[module]()
    .map(id => catalogItem(id))
    .filter(e => e && (lang === 'all' || e.language === lang) && (!query || `${e.title} ${e.id} ${e.topic} ${e.company || ''} ${e.year || ''} ${e.sourceType || ''}`.toLowerCase().includes(query)))
    .slice(0, 60);
}

function formHtml(cs) {
  const f = cs.form;
  const total = f.challenge_ids.reduce((n, id) => n + contestPoints(id), 0);
  const modBtn = (id) => `<button type="button" class="ad-pill${cs.picker.module === id ? ' active' : ''}" data-cpick-module="${id}">${escapeHtml(MODULE_BY_ID[id].label)}</button>`;
  const langBtn = (id, label) => `<button type="button" class="ad-pill${cs.picker.lang === id ? ' active' : ''}" data-cpick-lang="${id}">${label}</button>`;
  const results = pickerResults(cs);
  return `
    <section class="ad-card">
      <h2>${f.id ? 'Edit contest' : 'New contest'}</h2>
      <form class="ct-form" id="ct-form" autocomplete="off" novalidate>
        <label>Title <input class="ad-input" data-cfield="title" maxlength="80" value="${escapeHtml(f.title)}" placeholder="e.g. SNIST Debug Sprint 2026"></label>
        <label>Link name (URL slug) <input class="ad-input" data-cfield="slug" maxlength="40" value="${escapeHtml(f.slug)}" placeholder="snist-2026"></label>
        <div class="ct-link">
          <code id="ct-link-preview">${escapeHtml(contestLink(f.slug || 'your-link'))}</code>
          <button type="button" class="ad-btn" data-ccopy="${escapeHtml(f.slug)}" ${CONTEST_SLUG_REGEX.test(f.slug) ? '' : 'disabled'}>${icon('copy', { size: 15 })}Copy contest link</button>
        </div>
        <label class="ct-wide">Description (shown to students) <textarea class="ad-input" data-cfield="description" rows="2" maxlength="600">${escapeHtml(f.description)}</textarea></label>
        <label>Join PIN (optional, 4 digits) <input class="ad-input" data-cfield="join_pin" inputmode="numeric" maxlength="4" value="${escapeHtml(f.join_pin || '')}" placeholder="e.g. 4821"></label>
        <fieldset class="ct-vis">
          <legend>Visibility</legend>
          <label><input type="radio" name="ct-vis" value="public" ${f.visibility === 'public' ? 'checked' : ''}> Public banner <span class="ad-subline">Shown on every dashboard while the contest is live</span></label>
          <label><input type="radio" name="ct-vis" value="unlisted" ${f.visibility === 'unlisted' ? 'checked' : ''}> Link-only (unlisted) <span class="ad-subline">Only people with the link (and PIN) can join</span></label>
        </fieldset>
        <label>Starts <input class="ad-input" type="datetime-local" data-cfield="starts_at" value="${toLocalInput(f.starts_at)}"></label>
        <label>Ends <input class="ad-input" type="datetime-local" data-cfield="ends_at" value="${toLocalInput(f.ends_at)}"></label>
        <label>Countdown per student (minutes) <input class="ad-input" type="number" min="5" max="600" data-cfield="duration_minutes" value="${Number(f.duration_minutes) || 45}"></label>

        <div class="ct-wide ct-picker">
          <div class="ct-picker-head"><strong>Questions</strong> <span class="ad-subline">${f.challenge_ids.length}/${MAX_CONTEST_QUESTIONS} picked · ${total} points in total</span></div>
          <div class="ct-selected">${f.challenge_ids.length ? f.challenge_ids.map(id => {
            const e = catalogItem(id);
            return `<span class="ct-chip">${escapeHtml(e ? e.title : id)} <small>${escapeHtml(e ? MODULE_BY_ID[e.module].short : '')} · ${contestPoints(id)} pts</small><button type="button" aria-label="Remove" data-cremove="${escapeHtml(id)}" aria-label="Remove">${icon('x', { size: 13 })}</button></span>`;
          }).join('') : '<span class="ad-subline">Pick questions below.</span>'}</div>
          <div class="ad-pills">${modBtn('bughunt')}${modBtn('interview')}${modBtn('codeiq')}${modBtn('boss')}</div>
          <div class="ad-pills">${langBtn('all', 'All')}${['c', 'cpp', 'java', 'python'].map(l => langBtn(l, LANGUAGE_LABEL[l])).join('')}
            <input class="ad-input ct-search" data-cpick-q value="${escapeHtml(cs.picker.q)}" placeholder="Search questions…" aria-label="Search questions"></div>
          <ul class="ct-results">${results.map(e => `
            <li><label><input type="checkbox" data-cpick="${escapeHtml(e.id)}" ${f.challenge_ids.includes(e.id) ? 'checked' : ''}>
              <span>${escapeHtml(e.title)}</span>
              <small>${escapeHtml(LANGUAGE_LABEL[e.language] || '')}${e.difficulty ? ` · ${escapeHtml(e.difficulty)}` : ''}${e.vaultMode ? ` · ${escapeHtml(e.vaultMode)}` : ''}${e.year ? ` · ${escapeHtml(e.year)}` : ''}${e.sourceType ? ` (${escapeHtml(e.sourceType)})` : ''} · ${contestPoints(e.id)} pts</small></label></li>`).join('') || '<li class="ad-subline">No questions match.</li>'}</ul>
        </div>

        <div class="ct-wide ct-actions">
          <button type="submit" class="ad-primary" ${cs.saving ? 'disabled' : ''}>${f.id ? 'Save changes' : 'Create contest'}</button>
          ${f.id ? '<button type="button" class="ad-btn" data-cnew>Start a new contest instead</button>' : ''}
        </div>
      </form>
    </section>`;
}

function listHtml(cs) {
  if (!cs.list) return '<section class="ad-card"><p class="ad-empty">Loading contests…</p></section>';
  const rows = cs.list.length ? cs.list.map(c => `
    <tr>
      <td><strong>${escapeHtml(c.title)}</strong><div class="ad-subline">/contest/${escapeHtml(c.slug)}${c.join_pin ? ' · PIN set' : ''}</div></td>
      <td>${statusBadge(c.status)}<div class="ad-subline">${c.visibility === 'public' ? 'Public banner' : 'Link-only'}</div></td>
      <td class="ad-when">${escapeHtml(whenShort(c.starts_at))}<br>${escapeHtml(whenShort(c.ends_at))}</td>
      <td class="ad-num">${c.duration_minutes} min</td>
      <td class="ad-num">${c.challenge_ids.length}</td>
      <td class="ad-num">${c.participants}</td>
      <td class="ad-actions">
        <button type="button" class="ad-btn" data-ccopy="${escapeHtml(c.slug)}">${icon('link', { size: 15 })}Link</button>
        <button type="button" class="ad-btn" data-cstandings="${c.id}">Standings</button>
        <button type="button" class="ad-btn" data-cedit="${c.id}">Edit</button>
        <button type="button" class="ad-btn danger" data-cdelete="${c.id}">Delete</button>
      </td>
    </tr>`).join('') : '<tr><td colspan="7" class="ad-empty">No contests yet. Create one below.</td></tr>';
  return `
    <section class="ad-card">
      <h2>Contests &amp; Events</h2>
      <div class="ad-scroll"><table class="ad-table">
        <thead><tr><th>Contest</th><th>Status</th><th>Window</th><th>Countdown</th><th>Questions</th><th>Joined</th><th>Actions</th></tr></thead>
        <tbody>${rows}</tbody>
      </table></div>
    </section>`;
}

function standingsHtml(cs) {
  const s = cs.standings;
  if (!s) return '';
  const rows = s.rows.length ? s.rows.map(r => `
    <tr><td class="ad-num">${r.rank}</td><td class="ad-name">${escapeHtml(r.username)}</td><td class="ad-num"><strong>${r.score}</strong></td>
      <td class="ad-num">${r.solved}</td><td class="ad-num">${r.tab_switches > 0 ? `<span class="ct-warn">${r.tab_switches}</span>` : 0}</td>
      <td class="ad-when">${r.finished_at ? escapeHtml(whenShort(r.finished_at)) : '—'}</td></tr>`).join('') : '<tr><td colspan="6" class="ad-empty">Nobody has joined yet.</td></tr>';
  return `
    <section class="ad-card" id="ct-standings">
      <div class="ad-toolbar">
        <h2>Live standings: ${escapeHtml(s.title)} ${statusBadge(s.status)}</h2>
        <div class="ad-pills">
          <button type="button" class="ad-btn" data-cstandings="${s.id}">${icon('refresh-cw', { size: 15 })}Refresh</button>
          <button type="button" class="ad-btn" data-cexport="${s.id}" ${s.rows.length ? '' : 'disabled'}>${icon('download', { size: 15 })}Export CSV</button>
        </div>
      </div>
      <div class="ad-scroll"><table class="ad-table">
        <thead><tr><th>Rank</th><th>Username</th><th>Score</th><th>Solved</th><th>Tab switches</th><th>Finish time</th></tr></thead>
        <tbody>${rows}</tbody>
      </table></div>
    </section>`;
}

export function contestsTabHtml(cs) {
  return `${listHtml(cs)}${standingsHtml(cs)}${formHtml(cs)}`;
}

export const CONTEST_STYLES = `
  .ct-form { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.8rem 1rem; }
  .ct-form > label { display: flex; flex-direction: column; gap: 0.3rem; font-size: 0.78rem; font-weight: 700; color: var(--text-secondary); }
  .ct-wide { grid-column: 1 / -1; }
  .ct-link { grid-column: 1 / -1; display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; }
  .ct-link code { padding: 0.35rem 0.6rem; border-radius: 0.4rem; background: var(--bg-tertiary); font-size: 0.82rem; overflow-wrap: anywhere; }
  .ct-vis { border: 1px solid var(--border-color); border-radius: 0.6rem; padding: 0.5rem 0.8rem; display: flex; flex-direction: column; gap: 0.35rem; font-size: 0.85rem; }
  .ct-vis legend { font-size: 0.78rem; font-weight: 700; color: var(--text-secondary); padding: 0 0.3rem; }
  .ct-vis label { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.4rem; cursor: pointer; }
  .ct-picker { border: 1px solid var(--border-color); border-radius: 0.7rem; padding: 0.8rem; display: flex; flex-direction: column; gap: 0.6rem; }
  .ct-selected { display: flex; flex-wrap: wrap; gap: 0.35rem; }
  .ct-chip { display: inline-flex; align-items: center; gap: 0.35rem; padding: 0.2rem 0.3rem 0.2rem 0.65rem; border-radius: 999px; background: rgb(var(--brand-rgb) / 0.12); font-size: 0.8rem; }
  .ct-chip small { color: var(--text-muted); }
  .ct-chip button { border: none; background: none; cursor: pointer; color: var(--text-secondary); font-size: 0.8rem; }
  .ct-search { max-width: 16rem; padding: 0.3rem 0.6rem; }
  .ct-results { list-style: none; margin: 0; padding: 0; max-height: 18rem; overflow-y: auto; border-top: 1px solid var(--border-color); }
  .ct-results li { border-bottom: 1px solid var(--border-color); }
  .ct-results label { display: flex; align-items: baseline; gap: 0.5rem; padding: 0.4rem 0.2rem; cursor: pointer; font-size: 0.86rem; }
  .ct-results small { margin-left: auto; color: var(--text-muted); white-space: nowrap; }
  .ct-actions { display: flex; flex-wrap: wrap; gap: 0.6rem; }
  .ct-warn { color: rgb(var(--danger-rgb)); font-weight: 800; }
  @media (max-width: 768px) { .ct-form { grid-template-columns: minmax(0, 1fr); } }
`;

// ---------------------------------------------------------------- actions (called from admin.js's delegated listeners)

export async function loadContests(cs) {
  const res = await apiAdminContests();
  cs.list = res.ok && res.success ? res.contests : [];
  if (!res.ok) showToast(res.message || 'Could not load contests.', 'error');
}

async function loadStandings(cs, id) {
  const res = await apiAdminContestStandings(id);
  if (!res.ok) { showToast(res.message || 'Could not load standings.', 'error'); return; }
  cs.standings = { id: res.contest.id, slug: res.contest.slug, title: res.contest.title, status: res.contest.status, rows: res.standings };
}

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove();
    return ok;
  }
}

/** Handle a click inside the contests tab. Returns true when it handled the event. `repaint()` redraws the tab. */
export async function handleContestClick(e, cs, repaint) {
  const t = e.target;
  const copy = t.closest('[data-ccopy]');
  if (copy) {
    const ok = await copyText(contestLink(copy.dataset.ccopy));
    showToast(ok ? 'Contest link copied.' : 'Copy failed: select the link and copy it by hand.', ok ? 'success' : 'error');
    return true;
  }
  const mod = t.closest('[data-cpick-module]');
  if (mod) { cs.picker.module = mod.dataset.cpickModule; repaint(); return true; }
  const lang = t.closest('[data-cpick-lang]');
  if (lang) { cs.picker.lang = lang.dataset.cpickLang; repaint(); return true; }
  const remove = t.closest('[data-cremove]');
  if (remove) { cs.form.challenge_ids = cs.form.challenge_ids.filter(id => id !== remove.dataset.cremove); repaint(); return true; }
  if (t.closest('[data-cnew]')) { cs.form = blankForm(); repaint(); return true; }
  const edit = t.closest('[data-cedit]');
  if (edit) {
    const c = (cs.list || []).find(x => String(x.id) === edit.dataset.cedit);
    if (c) {
      cs.form = { id: c.id, title: c.title, slug: c.slug, slugEdited: true, description: c.description || '', join_pin: c.join_pin || '', visibility: c.visibility, starts_at: c.starts_at, ends_at: c.ends_at, duration_minutes: c.duration_minutes, challenge_ids: [...c.challenge_ids] };
      repaint();
      document.getElementById('ct-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    return true;
  }
  const del = t.closest('[data-cdelete]');
  if (del) {
    const c = (cs.list || []).find(x => String(x.id) === del.dataset.cdelete);
    if (!c || !window.confirm(`Delete "${c.title}"?\n\nIts ${c.participants} participant record(s) and all contest submissions are removed. Students keep the normal progress they earned. This cannot be undone.`)) return true;
    const res = await apiAdminDeleteContest(c.id);
    showToast(res.message || (res.ok ? 'Deleted.' : 'Could not delete.'), res.ok ? 'success' : 'error');
    if (cs.standings && String(cs.standings.id) === String(c.id)) cs.standings = null;
    await loadContests(cs);
    repaint();
    return true;
  }
  const st = t.closest('[data-cstandings]');
  if (st) { await loadStandings(cs, st.dataset.cstandings); repaint(); document.getElementById('ct-standings')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return true; }
  const exp = t.closest('[data-cexport]');
  if (exp && cs.standings) {
    const blob = new Blob(['﻿' + standingsCsv(cs.standings.rows)], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `contest-${cs.standings.slug}-rankings.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    return true;
  }
  return false;
}

/** Keep the form state in step with what the admin types (no repaint, so focus stays put). */
export function handleContestInput(e, cs, repaint) {
  const t = e.target;
  if (t.matches('[data-cpick-q]')) { cs.picker.q = t.value; repaintResults(cs, repaint); return true; }
  const field = t.dataset && t.dataset.cfield;
  if (field) {
    const f = cs.form;
    if (field === 'starts_at' || field === 'ends_at') { const d = new Date(t.value); if (t.value && !Number.isNaN(d.getTime())) f[field] = d.toISOString(); }
    else if (field === 'duration_minutes') f.duration_minutes = Number(t.value);
    else if (field === 'join_pin') { t.value = t.value.replace(/\D/g, '').slice(0, 4); f.join_pin = t.value; }
    else if (field === 'slug') { f.slug = t.value.toLowerCase().replace(/[^a-z0-9-]/g, ''); t.value = f.slug; f.slugEdited = true; updateLink(f); }
    else f[field] = t.value;
    if (field === 'title' && !f.slugEdited) {
      f.slug = slugify(f.title);
      const slugInput = document.querySelector('[data-cfield="slug"]');
      if (slugInput) slugInput.value = f.slug;
      updateLink(f);
    }
    return true;
  }
  if (t.name === 'ct-vis') { cs.form.visibility = t.value; return true; }
  const pick = t.closest('[data-cpick]');
  if (pick) {
    const id = pick.dataset.cpick;
    const ids = cs.form.challenge_ids;
    if (pick.checked && !ids.includes(id)) {
      if (ids.length >= MAX_CONTEST_QUESTIONS) { pick.checked = false; showToast(`At most ${MAX_CONTEST_QUESTIONS} questions.`, 'warning'); return true; }
      ids.push(id);
    } else if (!pick.checked) cs.form.challenge_ids = ids.filter(x => x !== id);
    repaint();
    return true;
  }
  return false;
}

function updateLink(f) {
  const preview = document.getElementById('ct-link-preview');
  if (preview) preview.textContent = contestLink(f.slug || 'your-link');
  const btn = document.querySelector('.ct-link [data-ccopy]');
  if (btn) { btn.dataset.ccopy = f.slug; btn.disabled = !CONTEST_SLUG_REGEX.test(f.slug); }
}

function repaintResults(cs, repaint) {
  const list = document.querySelector('.ct-results');
  if (!list) { repaint(); return; }
  // redraw just the result list so the search box keeps focus
  const tmp = document.createElement('div');
  tmp.innerHTML = formHtml(cs);
  const fresh = tmp.querySelector('.ct-results');
  if (fresh) list.replaceWith(fresh);
}

export async function submitContestForm(e, cs, repaint) {
  if (!e.target.matches('#ct-form')) return false;
  e.preventDefault();
  const f = cs.form;
  cs.saving = true;
  const res = await apiAdminSaveContest({
    id: f.id || undefined, title: f.title, slug: f.slug, description: f.description, join_pin: f.join_pin, visibility: f.visibility,
    starts_at: f.starts_at, ends_at: f.ends_at, duration_minutes: f.duration_minutes, challenge_ids: f.challenge_ids
  });
  cs.saving = false;
  if (res.ok && res.success) {
    showToast(`${res.message} Link: /contest/${res.contest.slug}`, 'success');
    cs.form = { ...f, id: res.contest.id, slugEdited: true };
    await loadContests(cs);
  } else {
    showToast(res.message || 'Could not save the contest.', 'error');
  }
  repaint();
  return true;
}
