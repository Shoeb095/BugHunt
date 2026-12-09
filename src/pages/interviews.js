// interviews.js — Interview Vault (#/interviews).
// Tab A: Rapid Complexity & Viva Flashcards (MCQs, +15 XP).  Tab B: Multi-Line Code Debugging Arena (+35 XP).
// Code is never executed: debugging answers are graded by the same token-based verifier as the main game.
import {
  vivaItems, debugItems, COMPANIES, TIERS, LANGUAGES, COMPANY_BY_ID, TIER_BY_ID,
  filterItems, validateInterviewItem, VIVA_XP, DEBUG_XP
} from '../data/interview-vault.js';
import { verifySubmission } from '../game/verifier.js';
import { getPlayer, completeInterview } from '../game/player.js';
import { highlightCode } from '../utils/syntax.js';
import { escapeHtml, showToast } from '../utils/helpers.js';
import { getTrack, setTrack } from '../utils/track.js';
import { orderItems, shuffleButtonHtml, canShuffle } from '../game/order.js';

// Only items that would render and grade completely are ever offered.
const VIVA = vivaItems.filter(i => validateInterviewItem(i).length === 0);
const DEBUG = debugItems.filter(i => validateInterviewItem(i).length === 0);

const TIER_FILTERS = [
  { id: 'all', label: 'All Levels' },
  { id: 'fresher', label: 'Fresher / Campus Round' },
  { id: 'experienced', label: 'Experienced / Systems Round' }
];
const COMPANY_FILTERS = [{ id: 'all', label: 'All Companies' }, ...COMPANIES.map(c => ({ id: c.id, label: c.label }))];
const LANGUAGE_FILTERS = [{ id: 'all', label: 'All' }, ...LANGUAGES.map(l => ({ id: l.id, label: l.label }))];
const LANG_LABEL = Object.fromEntries(LANGUAGES.map(l => [l.id, l.label]));
const FILE_NAME = { c: 'main.c', cpp: 'main.cpp', java: 'Main.java', python: 'main.py' };

// ---------------------------------------------------------------- state (survives leaving and returning)
let tab = 'viva';
const filters = { tier: 'fresher', company: 'all', language: 'all' };
let index = 0;

let cardItemId = null; // per-card state below is reset whenever the card changes
let selected = null; // flashcard: chosen option
let answered = null; // flashcard: { correct, firstTime, xp }
let hintLevel = 0; // debugging: hints revealed
let lastRun = null; // debugging: result of the last Run / Test or Submit
let showReference = false;
const drafts = {}; // debugging: editor text per challenge, kept while switching cards

function listForTab() {
  return orderItems(filterItems(tab === 'viva' ? VIVA : DEBUG, filters), 'vault:' + tab);
}

function currentCard() {
  const items = listForTab();
  if (index >= items.length) index = Math.max(0, items.length - 1);
  const item = items[index] || null;
  if (item && item.id !== cardItemId) {
    cardItemId = item.id;
    selected = null;
    answered = null;
    hintLevel = 0;
    lastRun = null;
    showReference = false;
  }
  return { items, item };
}

function completedIds() {
  const p = getPlayer();
  return new Set(Array.isArray(p.completedInterviews) ? p.completedInterviews : []);
}

// ---------------------------------------------------------------- small render helpers
function companyBadge(item) {
  const c = COMPANY_BY_ID[item.company];
  return `<span class="iv-company" style="--c:${c.color}"><span class="iv-company-dot"></span>Asked in ${escapeHtml(c.label)}</span>`;
}

function tierBadge(item) {
  const t = TIER_BY_ID[item.tier];
  return `<span class="iv-tier" style="--c:${t.color}">${escapeHtml(t.label)}</span>`;
}

function codeBlock(code, lang, fileName) {
  const lines = code.split('\n');
  return `
    <div class="iv-codewin">
      <div class="iv-codewin-bar"><span>${escapeHtml(fileName)}</span><span>${escapeHtml(LANG_LABEL[lang] || lang)}</span></div>
      <div class="iv-codewin-body">
        <div class="iv-gutter" aria-hidden="true">${lines.map((_, i) => i + 1).join('<br>')}</div>
        <pre class="iv-pre"><code>${highlightCode(code, lang)}</code></pre>
      </div>
    </div>`;
}

function pill(group, opt, count) {
  const active = filters[group] === opt.id;
  return `<button type="button" class="iv-pill${active ? ' is-active' : ''}" data-act="filter" data-group="${group}" data-value="${opt.id}" aria-pressed="${active}">${escapeHtml(opt.label)}<span class="iv-pill-n">${count}</span></button>`;
}

function filterBar() {
  const source = tab === 'viva' ? VIVA : DEBUG;
  const count = (group, id) => filterItems(source, { ...filters, [group]: id }).length;
  const row = (label, group, opts) => `
    <div class="iv-filter-row">
      <span class="iv-filter-label">${label}</span>
      <div class="iv-pills" role="group" aria-label="${label}">${opts.map(o => pill(group, o, count(group, o.id))).join('')}</div>
    </div>`;
  return `
    <div class="iv-filters">
      ${row('Experience Tier', 'tier', TIER_FILTERS)}
      ${row('Company', 'company', COMPANY_FILTERS)}
      ${row('Language', 'language', LANGUAGE_FILTERS)}
      ${canShuffle() ? `<div class="iv-filter-row"><span class="iv-filter-label">Question order</span>${shuffleButtonHtml()}</div>` : ''}
    </div>`;
}

function chipStrip(items, done) {
  return `
    <div class="iv-chips" role="list" aria-label="Questions in this view">
      ${items.map((it, i) => {
        const c = COMPANY_BY_ID[it.company];
        const cls = ['iv-chip', i === index ? 'is-current' : '', done.has(it.id) ? 'is-done' : ''].filter(Boolean).join(' ');
        return `<button type="button" role="listitem" class="${cls}" data-act="jump" data-i="${i}" style="--c:${c.color}" title="${escapeHtml(`${c.label}: ${it.title}`)}">${done.has(it.id) ? '✓' : i + 1}</button>`;
      }).join('')}
    </div>`;
}

// ---------------------------------------------------------------- Tab A: flashcards
function optionsMarkup(item) {
  const locked = answered !== null;
  return `
    <div class="iv-options" id="iv-options">
      ${item.options.map((opt, idx) => {
        const letter = String.fromCharCode(65 + idx);
        let state = '';
        let mark = '';
        if (locked && idx === item.correctIndex) { state = ' is-right'; mark = '<span class="iv-mark">✔</span>'; }
        else if (locked && idx === selected) { state = ' is-wrong'; mark = '<span class="iv-mark">✖</span>'; }
        else if (idx === selected) { state = ' is-selected'; }
        return `
          <button type="button" class="iv-option${state}" data-act="opt" data-idx="${idx}" ${locked ? 'disabled' : ''}>
            <span class="iv-letter">${letter}</span>
            <span class="iv-option-text">${escapeHtml(opt)}</span>${mark}
          </button>`;
      }).join('')}
    </div>`;
}

function vivaCard(item, items) {
  const done = completedIds();
  const explanation = answered ? `
    <div class="iv-reveal ${answered.correct ? 'is-right' : 'is-wrong'}" role="status">
      <div class="iv-reveal-head">
        <span>${answered.correct
          ? (answered.firstTime ? `Correct! +${answered.xp} XP` : 'Correct! (already solved, no repeat XP)')
          : 'Not quite. Study the explanation, then try again.'}</span>
      </div>
      <h3 class="iv-reveal-title">Interviewer's Explanation</h3>
      <p class="iv-reveal-text">${escapeHtml(item.explanation)}</p>
      <h4 class="iv-reveal-sub">How to say it in the viva</h4>
      <p class="iv-reveal-text">${escapeHtml(item.howToSay)}</p>
      <div class="iv-row">
        ${answered.correct ? '' : '<button type="button" class="iv-btn iv-btn-ghost" data-act="retry">Try again</button>'}
        <button type="button" class="iv-btn iv-btn-primary" data-act="next">${index + 1 < items.length ? 'Next question →' : 'Back to the first question'}</button>
      </div>
    </div>` : '';

  return `
    <article class="iv-card">
      <div class="iv-badges">
        ${companyBadge(item)}${tierBadge(item)}
        <span class="iv-tag">${escapeHtml(LANG_LABEL[item.language])}</span>
        <span class="iv-tag">${escapeHtml(item.topic)}</span>
        <span class="iv-xp">+${VIVA_XP} XP</span>
        ${done.has(item.id) ? '<span class="iv-solved">Solved</span>' : ''}
      </div>
      <h2 class="iv-title">${escapeHtml(item.title)}</h2>
      ${codeBlock(item.code, item.language, FILE_NAME[item.language] || 'snippet')}
      <p class="iv-question">${escapeHtml(item.question)}</p>
      ${optionsMarkup(item)}
      <div class="iv-row iv-row-split">
        <div class="iv-row">
          <button type="button" class="iv-link" data-act="prev" ${index === 0 ? 'disabled' : ''}>← Previous</button>
          <button type="button" class="iv-link" data-act="next">Skip →</button>
        </div>
        <button type="button" class="iv-btn iv-btn-primary" data-act="submit-viva" ${answered ? 'disabled' : ''}>Submit answer</button>
      </div>
      ${explanation}
    </article>`;
}

// ---------------------------------------------------------------- Tab B: debugging arena
function currentCode(item) {
  return Object.prototype.hasOwnProperty.call(drafts, item.id) ? drafts[item.id] : item.buggyCode;
}

const normCode = s => String(s).replace(/\r\n?/g, '\n').split('\n').map(l => l.trimEnd()).join('\n').trim();
const normOut = s => String(s).replace(/\s+/g, ' ').trim();

/** Build the Run / Test table from the verifier verdict (the code itself is never executed). */
function evaluate(item, code) {
  const verdict = verifySubmission(item, code);
  const untouched = normCode(code) === normCode(item.buggyCode);
  const rows = item.tests.map(t => {
    if (verdict.passed) return { name: t.name, expected: t.expected, actual: t.expected, status: 'pass' };
    if (untouched) {
      const note = t.buggyNote || t.buggy;
      const ok = normOut(t.buggy) === normOut(t.expected) && !t.slow;
      return { name: t.name, expected: t.expected, actual: note, status: ok ? 'pass' : 'fail' };
    }
    return { name: t.name, expected: t.expected, actual: 'not confirmed: required fix not detected yet', status: 'pending' };
  });
  return { verdict, rows, untouched };
}

function testRows(item) {
  const rows = lastRun ? lastRun.rows : item.tests.map(t => ({ name: t.name, expected: t.expected, actual: '', status: 'idle' }));
  const icon = { pass: '✔', fail: '✖', pending: '…', idle: '○' };
  return `
    <ul class="iv-tests">
      ${rows.map(r => `
        <li class="iv-test is-${r.status}">
          <span class="iv-test-icon">${icon[r.status]}</span>
          <div>
            <div class="iv-test-name">${escapeHtml(r.name)}</div>
            <div class="iv-test-detail">Expected <code>${escapeHtml(r.expected)}</code>${r.actual && r.status !== 'pass' ? ` &middot; ${r.status === 'fail' ? 'got' : ''} <code>${escapeHtml(r.actual)}</code>` : ''}</div>
          </div>
        </li>`).join('')}
    </ul>`;
}

function checksPanel() {
  if (!lastRun) return '';
  const { verdict } = lastRun;
  return `
    <div class="iv-checks ${verdict.passed ? 'is-pass' : 'is-fail'}" role="status">
      <div class="iv-checks-head">${verdict.passed ? 'All verification checks passed' : escapeHtml(verdict.summary)}</div>
      <ul>${verdict.checks.map(c => `<li class="${c.passed ? 'ok' : 'bad'}">${c.passed ? '✔' : '✖'} <strong>${escapeHtml(c.label)}</strong> <span>${escapeHtml(c.detail)}</span></li>`).join('')}</ul>
      <div class="iv-note">Checked by HUNT's static verifier: your code is never executed.</div>
    </div>`;
}

function interviewerPanel(item) {
  const iv = item.interviewer;
  return `
    <section class="iv-looks" aria-label="What the interviewer looks for">
      <h3>What the Interviewer Looks For</h3>
      <div class="iv-looks-grid">
        <div><h4>Root cause</h4><p>${escapeHtml(iv.rootCause)}</p></div>
        <div><h4>Edge cases</h4><p>${escapeHtml(iv.edgeCases)}</p></div>
        <div><h4>Optimal complexity</h4><p>${escapeHtml(iv.complexity)}</p></div>
      </div>
      <button type="button" class="iv-link" data-act="toggle-ref">${showReference ? 'Hide' : 'Show'} the reference fix</button>
      ${showReference ? `<div class="iv-ref">${codeBlock(item.correctCode, item.language, 'reference fix')}</div>` : ''}
    </section>`;
}

function debugCard(item, items) {
  const done = completedIds();
  const solved = done.has(item.id) || (lastRun && lastRun.solved);
  const code = currentCode(item);
  const lineCount = Math.min(30, Math.max(12, code.split('\n').length + 1));
  const hints = item.hints.slice(0, hintLevel);

  return `
    <article class="iv-card">
      <div class="iv-badges">
        ${companyBadge(item)}${tierBadge(item)}
        <span class="iv-tag">${escapeHtml(LANG_LABEL[item.language])}</span>
        <span class="iv-tag">${escapeHtml(item.topic)}</span>
        <span class="iv-xp">+${DEBUG_XP} XP</span>
        ${done.has(item.id) ? '<span class="iv-solved">Solved</span>' : ''}
      </div>
      <h2 class="iv-title">${escapeHtml(item.title)}</h2>
      <div class="iv-statement">
        <h3>Problem statement</h3>
        <p>${escapeHtml(item.scenario)}</p>
      </div>
      <div class="iv-statement">
        <h3>Expected behavior</h3>
        ${testRows(item)}
      </div>

      <div class="iv-editor-wrap">
        <div class="iv-codewin-bar"><span>${escapeHtml(FILE_NAME[item.language])}</span><span>${escapeHtml(LANG_LABEL[item.language])} · editable</span></div>
        <div class="iv-editor" style="height:${(lineCount * 1.275 + 2).toFixed(2)}rem">
          <pre class="iv-hl" id="iv-hl" aria-hidden="true"><code id="iv-hl-code">${highlightCode(code, item.language)}</code></pre>
          <textarea class="iv-ta" id="iv-editor" spellcheck="false" autocomplete="off" autocapitalize="off" wrap="off" aria-label="Code editor">${escapeHtml(code)}</textarea>
        </div>
      </div>

      ${hints.length ? `<ol class="iv-hints">${hints.map(h => `<li>${escapeHtml(h)}</li>`).join('')}</ol>` : ''}
      <div class="iv-row iv-row-split">
        <div class="iv-row">
          <button type="button" class="iv-link" data-act="prev" ${index === 0 ? 'disabled' : ''}>← Previous</button>
          <button type="button" class="iv-link" data-act="hint" ${hintLevel >= item.hints.length ? 'disabled' : ''}>Hint (${hintLevel}/${item.hints.length})</button>
          <button type="button" class="iv-link" data-act="reset-code">Reset code</button>
          <button type="button" class="iv-link" data-act="next">${index + 1 < items.length ? 'Next →' : 'First →'}</button>
        </div>
        <div class="iv-row">
          <button type="button" class="iv-btn iv-btn-ghost" data-act="run">Run / Test</button>
          <button type="button" class="iv-btn iv-btn-primary" data-act="submit-fix">Submit Fix</button>
        </div>
      </div>
      ${checksPanel()}
      ${solved ? interviewerPanel(item) : ''}
    </article>`;
}

// ---------------------------------------------------------------- page
export function render() {
  filters.language = getTrack();
  const { items, item } = currentCard();
  const done = completedIds();
  const solvedViva = VIVA.filter(i => done.has(i.id)).length;
  const solvedDebug = DEBUG.filter(i => done.has(i.id)).length;
  const xpEarned = solvedViva * VIVA_XP + solvedDebug * DEBUG_XP;

  const body = item
    ? `${chipStrip(items, done)}
       <div class="iv-counter">${tab === 'viva' ? 'Flashcard' : 'Challenge'} <strong>${index + 1}</strong> of ${items.length}</div>
       ${tab === 'viva' ? vivaCard(item, items) : debugCard(item, items)}`
    : `<div class="iv-empty">
         <h3>No questions match these filters</h3>
         <p>Try another company or language, or widen the experience tier.</p>
         <button type="button" class="iv-btn iv-btn-primary" data-act="reset-filters">Show all questions</button>
       </div>`;

  return `
  <div class="iv-root" id="iv-root">
    <header class="iv-head">
      <div>
        <h1>Interview Vault</h1>
        <p>Company-style complexity flashcards and real debugging rounds. Start with the Fresher / Campus set, then step up to Systems rounds.</p>
      </div>
      <div class="iv-stats">
        <span><strong>${solvedViva}</strong>/${VIVA.length} flashcards</span>
        <span><strong>${solvedDebug}</strong>/${DEBUG.length} debug rounds</span>
        <span><strong>${xpEarned}</strong> XP earned here</span>
      </div>
    </header>

    <div class="iv-tabs" role="tablist" aria-label="Interview Vault sections">
      <button type="button" role="tab" aria-selected="${tab === 'viva'}" class="iv-tab${tab === 'viva' ? ' is-active' : ''}" data-act="tab" data-tab="viva">
        <span>Rapid Complexity &amp; Viva Flashcards</span><small>${VIVA.length} MCQs · +${VIVA_XP} XP each</small>
      </button>
      <button type="button" role="tab" aria-selected="${tab === 'debug'}" class="iv-tab${tab === 'debug' ? ' is-active' : ''}" data-act="tab" data-tab="debug">
        <span>Multi-Line Code Debugging Arena</span><small>${DEBUG.length} bugs · +${DEBUG_XP} XP each</small>
      </button>
    </div>

    ${filterBar()}
    ${body}
    <p class="iv-foot">Company tags show the interview pattern each question is modelled on, not official past papers. Flashcard answers and Big-O claims are machine-checked; C, C++ and Java debugging fixes are graded by token matching.</p>
  </div>`;
}

function refresh() {
  const mainEl = document.querySelector('main');
  if (!mainEl) return;
  const y = window.scrollY;
  mainEl.innerHTML = render();
  init();
  window.scrollTo(0, y);
}

function resetCardState() {
  cardItemId = null;
}

export function init() {
  ensureStyles();
  const root = document.getElementById('iv-root');
  if (!root) return;
  const { items, item } = currentCard();

  root.addEventListener('click', e => {
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    const act = el.dataset.act;
    switch (act) {
      case 'tab':
        tab = el.dataset.tab;
        index = 0;
        resetCardState();
        break;
      case 'filter':
        filters[el.dataset.group] = el.dataset.value;
        if (el.dataset.group === 'language') setTrack(el.dataset.value);
        index = 0;
        resetCardState();
        break;
      case 'reset-filters':
        filters.tier = 'all'; filters.company = 'all'; filters.language = 'all'; setTrack('all');
        index = 0;
        resetCardState();
        break;
      case 'jump':
        index = parseInt(el.dataset.i, 10) || 0;
        resetCardState();
        break;
      case 'next':
        index = items.length ? (index + 1) % items.length : 0;
        resetCardState();
        break;
      case 'prev':
        index = Math.max(0, index - 1);
        resetCardState();
        break;
      case 'opt':
        if (answered) return;
        selected = parseInt(el.dataset.idx, 10);
        break;
      case 'retry':
        selected = null;
        answered = null;
        break;
      case 'submit-viva': {
        if (!item || answered) return;
        if (selected === null) { showToast('Pick one of the four options first', 'warning'); return; }
        const correct = selected === item.correctIndex;
        if (correct) {
          const award = completeInterview(item.id, VIVA_XP);
          answered = { correct: true, firstTime: award.firstTime, xp: award.xpEarned };
          showToast(award.firstTime ? `Correct! +${award.xpEarned} XP` : 'Correct! Already solved, so no repeat XP.', 'success');
          if (award.leveledUp) showToast(`Level up! You reached level ${award.newLevel}.`, 'success', 4500);
        } else {
          answered = { correct: false, firstTime: false, xp: 0 };
          showToast('Not quite. Read the explanation and try again.', 'error');
        }
        break;
      }
      case 'hint':
        hintLevel = Math.min(item.hints.length, hintLevel + 1);
        break;
      case 'reset-code':
        delete drafts[item.id];
        lastRun = null;
        break;
      case 'toggle-ref':
        showReference = !showReference;
        break;
      case 'run': {
        const code = readEditor(item);
        const result = evaluate(item, code);
        lastRun = { ...result, solved: false };
        showToast(result.verdict.passed ? 'All tests pass. Submit your fix to score it.' : (result.untouched ? 'Tests run on the starter code: some fail, as expected.' : result.verdict.summary), result.verdict.passed ? 'success' : 'warning');
        break;
      }
      case 'submit-fix': {
        const code = readEditor(item);
        const result = evaluate(item, code);
        if (!result.verdict.passed) {
          lastRun = { ...result, solved: false };
          showToast(result.verdict.summary, 'error');
          break;
        }
        const award = completeInterview(item.id, DEBUG_XP);
        lastRun = { ...result, solved: true };
        showToast(award.firstTime ? `Bug fixed! +${award.xpEarned} XP` : 'Fixed again! Already solved, so no repeat XP.', 'success');
        if (award.leveledUp) showToast(`Level up! You reached level ${award.newLevel}.`, 'success', 4500);
        break;
      }
      default:
        return;
    }
    refresh();
  });

  // Debugging editor: live highlighting, scroll sync, Tab inserts four spaces
  const editor = document.getElementById('iv-editor');
  if (editor && item) {
    const layer = document.getElementById('iv-hl');
    const layerCode = document.getElementById('iv-hl-code');
    editor.addEventListener('input', () => {
      drafts[item.id] = editor.value;
      layerCode.innerHTML = highlightCode(editor.value, item.language) + '\n';
    });
    editor.addEventListener('scroll', () => { layer.scrollTop = editor.scrollTop; layer.scrollLeft = editor.scrollLeft; });
    editor.addEventListener('keydown', e => {
      if (e.key === 'Tab') {
        e.preventDefault();
        const s = editor.selectionStart;
        editor.value = editor.value.slice(0, s) + '    ' + editor.value.slice(editor.selectionEnd);
        editor.selectionStart = editor.selectionEnd = s + 4;
        editor.dispatchEvent(new Event('input'));
      }
    });
  }
}

function readEditor(item) {
  const el = document.getElementById('iv-editor');
  const code = el ? el.value : currentCode(item);
  drafts[item.id] = code;
  return code;
}

export function cleanup() {
  resetCardState();
}

// ---------------------------------------------------------------- styles (dark slate + emerald, scoped to .iv-*)
function ensureStyles() {
  if (document.getElementById('iv-styles')) return;
  const style = document.createElement('style');
  style.id = 'iv-styles';
  style.textContent = `
  .iv-root { max-width: 64rem; width: 100%; margin: 0 auto; padding: 1.5rem 1rem 3rem; color: var(--tx-dfe2ee); box-sizing: border-box; }
  .iv-root * { box-sizing: border-box; }
  .iv-head { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 1rem; margin-bottom: 1.25rem; }
  .iv-head h1 { margin: 0 0 0.35rem; font-size: 1.9rem; font-weight: 800; letter-spacing: -0.02em; }
  .iv-head p { margin: 0; color: var(--tx-9aa4b2); max-width: 38rem; line-height: 1.55; }
  .iv-stats { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: flex-start; }
  .iv-stats span { background: var(--bg-181c24); border: 1px solid var(--bd-262a33); border-radius: 0.5rem; padding: 0.35rem 0.7rem; font-size: 0.8rem; color: var(--tx-9aa4b2); }
  .iv-stats strong { color: var(--tx-22c55e); }

  .iv-tabs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.6rem; margin-bottom: 1rem; }
  .iv-tab { text-align: left; background: var(--bg-12161d); border: 1px solid var(--bd-262a33); border-radius: 0.7rem; padding: 0.8rem 1rem; color: var(--tx-9aa4b2); cursor: pointer; display: flex; flex-direction: column; gap: 0.15rem; font: inherit; transition: border-color .15s, background .15s, color .15s; }
  .iv-tab span { font-weight: 700; font-size: 0.95rem; }
  .iv-tab small { font-size: 0.75rem; opacity: 0.92; }
  .iv-tab:hover { border-color: var(--bd-3a4150); color: var(--tx-dfe2ee); }
  .iv-tab.is-active { background: rgba(var(--rgb-22c55e), 0.1); border-color: var(--bd-22c55e); color: var(--tx-e7fbee); box-shadow: inset 0 -2px 0 #22c55e; }

  .iv-filters { background: var(--bg-12161d); border: 1px solid var(--bd-262a33); border-radius: 0.7rem; padding: 0.7rem 0.9rem; display: flex; flex-direction: column; gap: 0.55rem; margin-bottom: 1rem; }
  .iv-filter-row { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem 0.7rem; }
  .iv-filter-label { font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.08em; color: var(--tx-6b7686); min-width: 7.5rem; font-weight: 700; }
  .iv-pills { display: flex; flex-wrap: wrap; gap: 0.35rem; min-width: 0; }
  .iv-pill { display: inline-flex; align-items: center; gap: 0.4rem; background: var(--bg-181c24); border: 1px solid var(--bd-2a303b); color: var(--tx-aab3c0); border-radius: 999px; padding: 0.28rem 0.7rem; font: inherit; font-size: 0.8rem; cursor: pointer; transition: border-color .15s, color .15s, background .15s; }
  .iv-pill:hover { border-color: var(--bd-4b5565); color: var(--tx-ffffff); }
  .iv-pill.is-active { background: rgba(var(--rgb-22c55e), 0.14); border-color: var(--bd-22c55e); color: var(--tx-4ade80); font-weight: 700; }
  .iv-pill-n { font-size: 0.68rem; background: rgb(var(--ink) / calc(0.07 * var(--ink-k))); border-radius: 999px; padding: 0 0.4rem; color: var(--tx-8b95a5); }
  .iv-pill.is-active .iv-pill-n { background: rgb(var(--brand-rgb) / 0.16); color: var(--tx-86efac); }

  .iv-chips { display: flex; flex-wrap: wrap; gap: 0.3rem; margin-bottom: 0.6rem; }
  .iv-chip { width: 2rem; height: 2rem; border-radius: 0.45rem; background: var(--bg-12161d); border: 1px solid var(--bd-2a303b); border-bottom: 3px solid var(--c); color: var(--tx-aab3c0); font: inherit; font-size: 0.78rem; cursor: pointer; }
  .iv-chip:hover { color: var(--tx-ffffff); border-color: var(--bd-4b5565); border-bottom-color: var(--c); }
  .iv-chip.is-done { background: rgba(var(--rgb-22c55e), 0.12); color: var(--tx-4ade80); }
  .iv-chip.is-current { outline: 2px solid var(--bd-22c55e); outline-offset: 1px; color: var(--tx-ffffff); font-weight: 800; }
  .iv-counter { font-size: 0.8rem; color: var(--tx-6b7686); margin-bottom: 0.6rem; }
  .iv-counter strong { color: var(--tx-dfe2ee); }

  .iv-card { background: var(--bg-12161d); border: 1px solid var(--bd-262a33); border-radius: 0.9rem; padding: 1.1rem; display: flex; flex-direction: column; gap: 0.9rem; }
  .iv-badges { display: flex; flex-wrap: wrap; align-items: center; gap: 0.45rem; }
  .iv-company { display: inline-flex; align-items: center; gap: 0.45rem; padding: 0.35rem 0.8rem; border-radius: 0.5rem; background: color-mix(in srgb, var(--c) 18%, var(--bg-0c1017)); border: 1px solid var(--c); color: var(--c); font-weight: 800; font-size: 0.85rem; letter-spacing: 0.01em; }
  .iv-company-dot { width: 0.55rem; height: 0.55rem; border-radius: 50%; background: var(--c); box-shadow: 0 0 8px var(--c); }
  .iv-tier { padding: 0.3rem 0.65rem; border-radius: 0.5rem; border: 1px solid var(--c); color: var(--c); font-weight: 700; font-size: 0.78rem; background: color-mix(in srgb, var(--c) 10%, transparent); }
  .iv-tag { padding: 0.28rem 0.6rem; border-radius: 0.5rem; background: var(--bg-181c24); border: 1px solid var(--bd-2a303b); color: var(--tx-aab3c0); font-size: 0.76rem; }
  .iv-xp { padding: 0.28rem 0.6rem; border-radius: 0.5rem; background: rgba(var(--rgb-22c55e), 0.1); border: 1px solid rgba(var(--rgb-22c55e), 0.35); color: var(--tx-4ade80); font-size: 0.76rem; font-weight: 700; }
  .iv-solved { padding: 0.28rem 0.6rem; border-radius: 0.5rem; background: rgba(var(--rgb-22c55e), 0.2); color: var(--tx-86efac); font-size: 0.76rem; font-weight: 700; }
  .iv-title { margin: 0; font-size: 1.3rem; font-weight: 800; letter-spacing: -0.01em; }
  .iv-question { margin: 0; font-size: 1.02rem; line-height: 1.5; }

  .iv-codewin, .iv-editor-wrap { background: var(--bg-0c1017); border: 1px solid var(--bd-262a33); border-radius: 0.6rem; overflow: hidden; min-width: 0; }
  .iv-codewin-bar { display: flex; justify-content: space-between; padding: 0.4rem 0.8rem; background: var(--bg-151a22); border-bottom: 1px solid var(--bd-262a33); font-size: 0.72rem; color: var(--tx-7d8898); font-family: var(--font-code), monospace; }
  .iv-codewin-body { display: flex; padding: 0.8rem 0; overflow-x: auto; }
  .iv-gutter { flex: none; text-align: right; color: var(--tx-4b5565); padding: 0 0.7rem 0 0.8rem; border-right: 1px solid var(--bd-1e2530); font: 0.85rem/1.5 var(--font-code), 'JetBrains Mono', monospace; user-select: none; }
  .iv-pre { margin: 0; padding: 0 1rem; font: 0.85rem/1.5 var(--font-code), 'JetBrains Mono', monospace; color: var(--tx-dfe2ee); white-space: pre; tab-size: 4; }
  .iv-pre code { font: inherit; }

  .iv-options { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.6rem; }
  .iv-option { display: flex; align-items: center; gap: 0.7rem; text-align: left; background: var(--bg-181c24); border: 1px solid var(--bd-2a303b); border-radius: 0.6rem; padding: 0.7rem 0.8rem; color: var(--tx-dfe2ee); font: inherit; cursor: pointer; min-width: 0; transition: border-color .15s, background .15s; }
  .iv-option:hover:not(:disabled) { border-color: var(--bd-4b5565); }
  .iv-option:disabled { cursor: default; }
  .iv-letter { flex: none; width: 1.6rem; height: 1.6rem; border-radius: 0.35rem; display: inline-flex; align-items: center; justify-content: center; background: var(--bg-0c1017); border: 1px solid var(--bd-2a303b); font-weight: 800; font-size: 0.8rem; color: var(--tx-8b95a5); }
  .iv-option-text { flex: 1; min-width: 0; overflow-wrap: anywhere; font-family: var(--font-code), monospace; font-size: 0.88rem; line-height: 1.4; }
  .iv-option.is-selected { border-color: var(--bd-22c55e); background: rgba(var(--rgb-22c55e), 0.1); }
  .iv-option.is-right { border-color: var(--bd-22c55e); background: rgba(var(--rgb-22c55e), 0.16); }
  .iv-option.is-wrong { border-color: var(--bd-f87171); background: rgba(var(--rgb-f87171), 0.12); }
  .iv-mark { flex: none; font-weight: 800; }
  .iv-option.is-right .iv-mark { color: var(--tx-4ade80); }
  .iv-option.is-wrong .iv-mark { color: var(--tx-f87171); }

  .iv-row { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; }
  .iv-row-split { justify-content: space-between; }
  .iv-btn { border-radius: 0.55rem; padding: 0.6rem 1.1rem; font: inherit; font-weight: 700; font-size: 0.88rem; cursor: pointer; border: 1px solid transparent; }
  .iv-btn-primary { background: var(--bg-22c55e); color: var(--on-brand-btn); }
  .iv-btn-primary:hover:not(:disabled) { background: var(--bg-4ade80); }
  .iv-btn-ghost { background: transparent; border-color: var(--bd-3a4150); color: var(--tx-dfe2ee); }
  .iv-btn-ghost:hover { border-color: var(--bd-22c55e); color: var(--tx-4ade80); }
  .iv-btn:disabled { opacity: 0.45; cursor: default; }
  .iv-link { background: none; border: none; color: var(--tx-8b95a5); font: inherit; font-size: 0.85rem; cursor: pointer; padding: 0.2rem 0.1rem; }
  .iv-link:hover:not(:disabled) { color: var(--tx-4ade80); text-decoration: underline; }
  .iv-link:disabled { opacity: 0.4; cursor: default; }

  .iv-reveal { border: 1px solid var(--bd-22c55e); border-radius: 0.7rem; padding: 1rem; background: rgba(var(--rgb-22c55e), 0.07); animation: ivFlip .45s ease both; transform-origin: top center; }
  .iv-reveal.is-wrong { border-color: var(--bd-f87171); background: rgba(var(--rgb-f87171), 0.07); }
  .iv-reveal-head { font-weight: 800; margin-bottom: 0.5rem; color: var(--tx-4ade80); }
  .iv-reveal.is-wrong .iv-reveal-head { color: var(--tx-f87171); }
  .iv-reveal-title { margin: 0 0 0.3rem; font-size: 1rem; }
  .iv-reveal-sub { margin: 0.8rem 0 0.25rem; font-size: 0.86rem; color: var(--tx-4ade80); text-transform: uppercase; letter-spacing: 0.06em; }
  .iv-reveal-text { margin: 0 0 0.4rem; line-height: 1.6; color: var(--tx-cdd3de); }
  @keyframes ivFlip { from { opacity: 0; transform: perspective(700px) rotateX(-70deg); } to { opacity: 1; transform: none; } }

  .iv-statement h3 { margin: 0 0 0.3rem; font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.08em; color: var(--tx-6b7686); }
  .iv-statement p { margin: 0; line-height: 1.6; color: var(--tx-cdd3de); }
  .iv-tests { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.35rem; }
  .iv-test { display: flex; gap: 0.6rem; align-items: flex-start; padding: 0.45rem 0.7rem; border-radius: 0.5rem; background: var(--bg-181c24); border: 1px solid var(--bd-262a33); }
  .iv-test-icon { flex: none; width: 1.2rem; text-align: center; font-weight: 800; color: var(--tx-6b7686); }
  .iv-test.is-pass { border-color: rgba(var(--rgb-22c55e), 0.4); } .iv-test.is-pass .iv-test-icon { color: var(--tx-4ade80); }
  .iv-test.is-fail { border-color: rgba(var(--rgb-f87171), 0.45); } .iv-test.is-fail .iv-test-icon { color: var(--tx-f87171); }
  .iv-test.is-pending .iv-test-icon { color: var(--tx-fbbf24); }
  .iv-test-name { font-weight: 700; font-size: 0.86rem; }
  .iv-test-detail { font-size: 0.8rem; color: var(--tx-9aa4b2); overflow-wrap: anywhere; }
  .iv-test-detail code { font-family: var(--font-code), monospace; color: var(--tx-dfe2ee); background: var(--bg-0c1017); padding: 0 0.3rem; border-radius: 0.25rem; }

  .iv-editor { position: relative; background: var(--bg-0c1017); max-height: 36rem; }
  .iv-hl, .iv-ta { position: absolute; inset: 0; margin: 0; padding: 1rem; font: 0.85rem/1.5 var(--font-code), 'JetBrains Mono', monospace; white-space: pre; tab-size: 4; box-sizing: border-box; overflow: auto; }
  .iv-hl { pointer-events: none; color: var(--tx-dfe2ee); z-index: 1; overflow: hidden; }
  .iv-hl code { font: inherit; }
  .iv-ta { z-index: 2; width: 100%; height: 100%; background: transparent; color: transparent; caret-color: var(--bd-4edea3); border: none; outline: none; resize: none; }
  .iv-ta::selection { background: rgba(var(--rgb-4edea3), 0.35); color: transparent; }
  .iv-editor:focus-within { box-shadow: inset 0 0 0 1px #22c55e; }
  .iv-hints { margin: 0; padding: 0.7rem 1rem 0.7rem 2rem; border-left: 3px solid var(--bd-fbbf24); background: rgba(var(--rgb-fbbf24), 0.07); border-radius: 0.4rem; color: var(--tx-e8dcb4); line-height: 1.55; }

  .iv-checks { border: 1px solid var(--bd-f87171); border-radius: 0.6rem; padding: 0.8rem 1rem; background: rgba(var(--rgb-f87171), 0.06); }
  .iv-checks.is-pass { border-color: var(--bd-22c55e); background: rgba(var(--rgb-22c55e), 0.07); }
  .iv-checks-head { font-weight: 800; margin-bottom: 0.4rem; }
  .iv-checks ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.25rem; font-size: 0.85rem; }
  .iv-checks li.ok { color: var(--tx-86efac); } .iv-checks li.bad { color: var(--tx-fca5a5); }
  .iv-checks li span { color: var(--tx-9aa4b2); }
  .iv-note { margin-top: 0.5rem; font-size: 0.75rem; color: var(--tx-6b7686); }

  .iv-looks { border: 1px solid var(--bd-22c55e); border-radius: 0.8rem; padding: 1rem; background: rgba(var(--rgb-22c55e), 0.06); animation: ivFlip .45s ease both; transform-origin: top center; }
  .iv-looks h3 { margin: 0 0 0.7rem; color: var(--tx-4ade80); font-size: 1.05rem; }
  .iv-looks-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.8rem; margin-bottom: 0.6rem; }
  .iv-looks h4 { margin: 0 0 0.25rem; font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.07em; color: var(--tx-86efac); }
  .iv-looks p { margin: 0; line-height: 1.55; color: var(--tx-cdd3de); font-size: 0.88rem; }
  .iv-ref { margin-top: 0.6rem; }

  .iv-empty { text-align: center; padding: 2.5rem 1rem; background: var(--bg-12161d); border: 1px dashed var(--bd-3a4150); border-radius: 0.9rem; }
  .iv-empty h3 { margin: 0 0 0.4rem; }
  .iv-empty p { margin: 0 0 1rem; color: var(--tx-9aa4b2); }
  .iv-foot { margin: 1.2rem 0 0; font-size: 0.75rem; color: var(--tx-6b7686); line-height: 1.5; }

  @media (max-width: 720px) {
    .iv-options, .iv-looks-grid { grid-template-columns: minmax(0, 1fr); }
    .iv-tabs { grid-template-columns: minmax(0, 1fr); }
    .iv-filter-label { min-width: 100%; }
    .iv-title { font-size: 1.15rem; }
  }
  @media (prefers-reduced-motion: reduce) { .iv-reveal, .iv-looks { animation: none; } }
  `;
  document.head.appendChild(style);
}
