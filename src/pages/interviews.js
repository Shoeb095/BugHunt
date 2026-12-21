// interviews.js: Interview Vault (#/interviews), three modes:
//   Mode 1 Conceptual & Trap MCQs (+25 XP)   Mode 2 Active Recall, typed answers with no options (+40 XP)
//   Mode 3 Multi-Line Interview Debugging (+50 XP)
// Code is never executed: debugging answers are graded by the same token-based verifier as the main game, typed answers
// by src/game/recall.js.
import {
  vivaItems, recallItems, debugItems, COMPANIES, TIERS, LANGUAGES, COMPANY_BY_ID, TIER_BY_ID, YEAR_FILTERS,
  filterItems, validateInterviewItem, VIVA_XP, RECALL_XP, DEBUG_XP
} from '../data/interview-vault.js';
import { verifySubmission } from '../game/verifier.js';
import { checkRecallAnswer, RECALL_CHIPS } from '../game/recall.js';
import { solutionAlternatives } from '../game/alternatives.js';
import { feedbackBarHtml, recordAttempt } from '../game/feedback.js';
import { mockTimerControlHtml } from '../game/mock-timer.js';
import { getPlayer, completeInterview } from '../game/player.js';
import { highlightCode } from '../utils/syntax.js';
import { escapeHtml, showToast } from '../utils/helpers.js';
import { getTrack, setTrack } from '../utils/track.js';
import { orderByRank, shuffleButtonHtml, canShuffle } from '../game/order.js';
import { icon, brand, langIcon } from '../utils/icons.js';

// Only items that would render and grade completely are ever offered.
const VIVA = vivaItems.filter(i => validateInterviewItem(i).length === 0);
const RECALL = recallItems.filter(i => validateInterviewItem(i).length === 0);
const DEBUG = debugItems.filter(i => validateInterviewItem(i).length === 0);
const SOURCE = { viva: VIVA, recall: RECALL, debug: DEBUG };
const TIER_RANK = { fresher: 0, experienced: 1 };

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
const filters = { tier: 'fresher', company: 'all', language: 'all', year: 'all' };
let index = 0;

let cardItemId = null; // per-card state below is reset whenever the card changes
let selected = null; // flashcard: chosen option
let answered = null; // flashcard: { correct, firstTime, xp }
let hintLevel = 0; // debugging: hints revealed
let lastRun = null; // debugging: result of the last Run / Test or Submit
let showReference = false;
const drafts = {}; // debugging: editor text per challenge, kept while switching cards
const recallDrafts = {}; // active recall: typed answer per item
let recallResult = null; // active recall: { correct, firstTime, xp, hint, revealed }
let ivAttempts = 0; // wrong submissions on the currently open item

/** Fresher / campus questions first, then experienced rounds; the per-account shuffle stays inside each tier. */
function listForTab() {
  return orderByRank(filterItems(SOURCE[tab], filters), 'vault:' + tab, i => TIER_RANK[i.tier] ?? 9);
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
    recallResult = null;
    ivAttempts = 0;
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
  return `<span class="iv-company" style="--c:${c.color}" title="Interview pattern: ${escapeHtml(c.label)}">${brand(c.id, { size: 15 })}${escapeHtml(c.label)}</span>`;
}

function tierBadge(item) {
  const t = TIER_BY_ID[item.tier];
  return `<span class="iv-tier" style="--c:${t.color}">${escapeHtml(t.label)}</span>`;
}

function metaBadge(item) {
  if (!item?.year && !item?.sourceType) return '';
  const c = COMPANY_BY_ID[item.company];
  const parts = [c ? c.label : item.company, item.year, item.sourceType].filter(Boolean);
  return `<span class="iv-meta-badge" title="Pattern year and source label">${escapeHtml(parts.join(' \u00B7 '))}</span>`;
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
  const mark = opt.id === 'all' ? '' : group === 'company' ? `<span class="iv-pill-mark" style="--c:${COMPANY_BY_ID[opt.id].color}">${brand(opt.id, { size: 14 })}</span>` : group === 'language' ? langIcon(opt.id, { size: 14 }) : '';
  return `<button type="button" class="iv-pill${active ? ' is-active' : ''}" data-act="filter" data-group="${group}" data-value="${opt.id}" aria-pressed="${active}">${mark}${escapeHtml(opt.label)}<span class="iv-pill-n">${count}</span></button>`;
}

function filterBar() {
  const source = SOURCE[tab];
  const count = (group, id) => filterItems(source, { ...filters, [group]: id }).length;
  const row = (label, group, opts) => `
    <div class="iv-filter-row">
      <span class="iv-filter-label">${label}</span>
      <div class="iv-pills" role="group" aria-label="${label}">${opts.map(o => pill(group, o, count(group, o.id))).join('')}</div>
    </div>`;
  return `
    <div class="iv-filters">
      ${row('Level', 'tier', TIER_FILTERS)}
      ${row('Company', 'company', COMPANY_FILTERS)}
      ${row('Language', 'language', LANGUAGE_FILTERS)}
      ${row('Year', 'year', YEAR_FILTERS)}
      ${canShuffle() ? `<div class="iv-filter-row"><span class="iv-filter-label">Question order</span>${shuffleButtonHtml()}</div>` : ''}
      <div class="iv-filter-row">${mockTimerControlHtml('interview')}</div>
    </div>`;
}

function chipStrip(items, done) {
  return `
    <div class="iv-chips" role="list" aria-label="Questions in this view">
      ${items.map((it, i) => {
        const c = COMPANY_BY_ID[it.company];
        const cls = ['iv-chip', i === index ? 'is-current' : '', done.has(it.id) ? 'is-done' : ''].filter(Boolean).join(' ');
        return `<button type="button" role="listitem" class="${cls}" data-act="jump" data-i="${i}" style="--c:${c.color}" title="${escapeHtml(`${c.label}: ${it.title}`)}">${done.has(it.id) ? icon('check', { size: 14, stroke: 2.5 }) : i + 1}</button>`;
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
        if (locked && idx === item.correctIndex) { state = ' is-right'; mark = `<span class="iv-mark">${icon('circle-check', { size: 18 })}</span>`; }
        else if (locked && idx === selected) { state = ' is-wrong'; mark = `<span class="iv-mark">${icon('circle-x', { size: 18 })}</span>`; }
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
      <h3 class="iv-reveal-title">Why</h3>
      <p class="iv-reveal-text">${escapeHtml(item.explanation)}</p>
      <h4 class="iv-reveal-sub">How to say it in the viva</h4>
      <p class="iv-reveal-text">${escapeHtml(item.howToSay)}</p>
      <div class="iv-row">
        ${answered.correct ? '' : '<button type="button" class="iv-btn iv-btn-ghost" data-act="retry">Try again</button>'}
        <button type="button" class="iv-btn iv-btn-primary" data-act="next">${index + 1 < items.length ? `Next question${icon('arrow-right', { size: 15, stroke: 2 })}` : 'Back to the first question'}</button>
      </div>
    </div>` : '';

  return `
    <article class="iv-card">
      <div class="iv-badges">
        ${companyBadge(item)}${metaBadge(item)}${tierBadge(item)}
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
          <button type="button" class="iv-link" data-act="prev" ${index === 0 ? 'disabled' : ''}>${icon('arrow-left', { size: 15, stroke: 2 })}Previous</button>
          <button type="button" class="iv-link" data-act="next">Skip${icon('arrow-right', { size: 15, stroke: 2 })}</button>
        </div>
        <button type="button" class="iv-btn iv-btn-primary" data-act="submit-viva" ${answered ? 'disabled' : ''}>Submit answer</button>
      </div>
      ${explanation}
      ${feedbackBarHtml(fbCtx(item))}
    </article>`;
}

const fbCtx = item => ({ id: item.id, title: item.title, module: 'interview', language: item.language });

// ---------------------------------------------------------------- Mode 2: active recall (type-in)
function recallCard(item, items) {
  const done = completedIds();
  const typed = recallDrafts[item.id] || '';
  const r = recallResult;
  const isComplexity = item.answerType === 'complexity';
  const reveal = r && (r.correct || r.revealed) ? `
    <div class="iv-reveal ${r.correct ? 'is-right' : 'is-wrong'}" role="status">
      <div class="iv-reveal-head">${r.correct
        ? (r.firstTime ? `Correct! +${r.xp} XP` : 'Correct! (already solved, no repeat XP)')
        : 'Answer revealed (no XP this time)'}</div>
      <h3 class="iv-reveal-title">Answer: <code class="iv-answer">${escapeHtml(item.answer)}</code></h3>
      <p class="iv-reveal-text">${escapeHtml(item.explanation)}</p>
      <div class="iv-row"><button type="button" class="iv-btn iv-btn-primary" data-act="next">${index + 1 < items.length ? `Next question${icon('arrow-right', { size: 15, stroke: 2 })}` : 'Back to the first question'}</button></div>
    </div>` : '';
  const miss = r && !r.correct && !r.revealed ? `
    <div class="iv-miss" role="status">
      <strong>Not quite.</strong> ${escapeHtml(r.hint || 'Trace the code again line by line.')}
      <button type="button" class="iv-link" data-act="reveal-recall">Show the answer</button>
    </div>` : '';
  const locked = r && (r.correct || r.revealed);

  return `
    <article class="iv-card">
      <div class="iv-badges">
        ${companyBadge(item)}${metaBadge(item)}${tierBadge(item)}
        <span class="iv-tag">${escapeHtml(LANG_LABEL[item.language])}</span>
        <span class="iv-tag">${escapeHtml(item.topic)}</span>
        <span class="iv-xp">+${RECALL_XP} XP</span>
        ${done.has(item.id) ? '<span class="iv-solved">Solved</span>' : ''}
      </div>
      <h2 class="iv-title">${escapeHtml(item.title)}</h2>
      ${codeBlock(item.code, item.language, FILE_NAME[item.language] || 'snippet')}
      <p class="iv-question">${escapeHtml(item.question)}</p>
      <form class="iv-recall" data-recall-form autocomplete="off">
        <label class="iv-recall-label" for="iv-recall-input">${isComplexity ? 'Your Big-O answer' : 'Exact output'}</label>
        <input id="iv-recall-input" class="iv-recall-input" type="text" value="${escapeHtml(typed)}"
          placeholder="${isComplexity ? 'e.g. O(n log n)' : 'Type exactly what is printed'}"
          autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" ${locked ? 'disabled' : ''}>
        ${isComplexity ? `<div class="iv-ins" role="group" aria-label="Insert notation">${RECALL_CHIPS.map(c => `<button type="button" class="iv-ins-chip" data-act="ins" data-ins="${escapeHtml(c)}" ${locked ? 'disabled' : ''}>${escapeHtml(c)}</button>`).join('')}</div>` : ''}
        <p class="iv-recall-help">${isComplexity
          ? 'Any spelling works: O(n^2), O(n²), O(n * n) and n^2 are the same answer. Give the tightest bound.'
          : 'Separate lines with spaces. Case and every digit count: 0.30 and 0.3 are different answers.'}</p>
      </form>
      ${miss}
      <div class="iv-row iv-row-split">
        <div class="iv-row">
          <button type="button" class="iv-link" data-act="prev" ${index === 0 ? 'disabled' : ''}>${icon('arrow-left', { size: 15, stroke: 2 })}Previous</button>
          <button type="button" class="iv-link" data-act="next">Skip${icon('arrow-right', { size: 15, stroke: 2 })}</button>
        </div>
        <button type="button" class="iv-btn iv-btn-primary" data-act="submit-recall" ${locked ? 'disabled' : ''}>Check answer</button>
      </div>
      ${reveal}
      ${feedbackBarHtml(fbCtx(item))}
    </article>`;
}

// ---------------------------------------------------------------- Mode 3: debugging arena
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
  const glyph = { pass: 'circle-check', fail: 'circle-x', pending: 'hourglass', idle: 'circle-dashed' };
  return `
    <ul class="iv-tests">
      ${rows.map(r => `
        <li class="iv-test is-${r.status}">
          <span class="iv-test-icon">${icon(glyph[r.status], { size: 16 })}</span>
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
      <div class="iv-checks-head">${verdict.passed ? 'All checks passed' : escapeHtml(verdict.summary)}</div>
      <ul>${verdict.checks.map(c => `<li class="${c.passed ? 'ok' : 'bad'}">${icon(c.passed ? 'circle-check' : 'circle-x', { size: 15 })} <strong>${escapeHtml(c.label)}</strong> <span>${escapeHtml(c.detail)}</span></li>`).join('')}</ul>
      <div class="iv-note">Checked by comparing tokens. Your code is never run.</div>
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
      ${showReference ? `<div class="iv-ref">${codeBlock(item.correctCode, item.language, 'primary recommended fix')}${altsMarkup(item)}</div>` : ''}
    </section>`;
}

function altsMarkup(item) {
  const alts = solutionAlternatives(item);
  if (!alts.length) return '<p class="iv-alt-note">The checker also accepts formatting changes and equivalent forms such as i++ / ++i, p == NULL / !p and i < n / i <= n - 1.</p>';
  return `<h4 class="iv-alts-head">Also valid alternatives</h4><ul class="iv-alts">${alts.map(a => `
    <li><pre class="iv-alt-code"><code>${highlightCode(a.code, item.language)}</code></pre>
    ${a.replaces ? `<div class="iv-alt-note">instead of <code>${escapeHtml(a.replaces)}</code>. ${escapeHtml(a.note)}</div>` : `<div class="iv-alt-note">${escapeHtml(a.note)}</div>`}</li>`).join('')}</ul>`;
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
        ${companyBadge(item)}${metaBadge(item)}${tierBadge(item)}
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
          <button type="button" class="iv-link" data-act="prev" ${index === 0 ? 'disabled' : ''}>${icon('arrow-left', { size: 15, stroke: 2 })}Previous</button>
          <button type="button" class="iv-link" data-act="hint" ${hintLevel >= item.hints.length ? 'disabled' : ''}>Hint (${hintLevel}/${item.hints.length})</button>
          <button type="button" class="iv-link" data-act="reset-code">Reset code</button>
          <button type="button" class="iv-link" data-act="next">${index + 1 < items.length ? 'Next' : 'First'}${icon('arrow-right', { size: 15, stroke: 2 })}</button>
        </div>
        <div class="iv-row">
          <button type="button" class="iv-btn iv-btn-ghost" data-act="run">Run / Test</button>
          <button type="button" class="iv-btn iv-btn-primary" data-act="submit-fix">Submit fix</button>
        </div>
      </div>
      ${checksPanel()}
      ${solved ? interviewerPanel(item) : ''}
      ${feedbackBarHtml(fbCtx(item))}
    </article>`;
}

// ---------------------------------------------------------------- page
export function render() {
  filters.language = getTrack();
  const { items, item } = currentCard();
  const done = completedIds();
  const solvedViva = VIVA.filter(i => done.has(i.id)).length;
  const solvedRecall = RECALL.filter(i => done.has(i.id)).length;
  const solvedDebug = DEBUG.filter(i => done.has(i.id)).length;
  const xpEarned = solvedViva * VIVA_XP + solvedRecall * RECALL_XP + solvedDebug * DEBUG_XP;
  const cardFor = { viva: vivaCard, recall: recallCard, debug: debugCard }[tab];
  const unit = { viva: 'Question', recall: 'Question', debug: 'Challenge' }[tab];

  const body = item
    ? `${chipStrip(items, done)}
       <div class="iv-counter">${unit} <strong>${index + 1}</strong> of ${items.length}</div>
       ${cardFor(item, items)}`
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
        <p>Placement-style questions in three formats. Start with the campus set, then move to the experienced rounds.</p>
      </div>
      <div class="iv-stats">
        <span><strong>${solvedViva}</strong>/${VIVA.length} MCQs</span>
        <span><strong>${solvedRecall}</strong>/${RECALL.length} type-in</span>
        <span><strong>${solvedDebug}</strong>/${DEBUG.length} debug rounds</span>
        <span><strong>${xpEarned}</strong> XP</span>
      </div>
    </header>

    <div class="iv-tabs" role="tablist" aria-label="Interview Vault sections">
      <button type="button" role="tab" aria-selected="${tab === 'viva'}" class="iv-tab${tab === 'viva' ? ' is-active' : ''}" data-act="tab" data-tab="viva">
        <em>${icon('list-checks', { size: 18 })}</em><span>Multiple choice</span><small>${VIVA.length} questions, +${VIVA_XP} XP each</small>
      </button>
      <button type="button" role="tab" aria-selected="${tab === 'recall'}" class="iv-tab${tab === 'recall' ? ' is-active' : ''}" data-act="tab" data-tab="recall">
        <em>${icon('keyboard', { size: 18 })}</em><span>Type the answer</span><small>${RECALL.length} questions, no options, +${RECALL_XP} XP each</small>
      </button>
      <button type="button" role="tab" aria-selected="${tab === 'debug'}" class="iv-tab${tab === 'debug' ? ' is-active' : ''}" data-act="tab" data-tab="debug">
        <em>${icon('bug', { size: 18 })}</em><span>Debugging rounds</span><small>${DEBUG.length} rounds, +${DEBUG_XP} XP each</small>
      </button>
    </div>

    ${filterBar()}
    ${body}
    <p class="iv-foot">Practice questions modeled on company interview patterns by year — not leaked papers. Python answers are checked by running them; C, C++ and Java items are verified by hand.</p>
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
        filters.tier = 'all'; filters.company = 'all'; filters.language = 'all'; filters.year = 'all'; setTrack('all');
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
        recordAttempt(fbCtx(item), correct);
        if (correct) {
          const award = completeInterview(item.id, VIVA_XP, item, { attempts: ivAttempts, hintsUsed: hintLevel, solutionViewed: false });
          answered = { correct: true, firstTime: award.firstTime, xp: award.xpEarned };
          showToast(award.firstTime ? `Correct! +${award.xpEarned} XP` : 'Correct! Already solved, so no repeat XP.', 'success');
          if (award.leveledUp) showToast(`Level up! You reached level ${award.newLevel}.`, 'success', 4500);
        } else {
          ivAttempts += 1;
          answered = { correct: false, firstTime: false, xp: 0 };
          showToast('Not quite. Read the explanation and try again.', 'error');
        }
        break;
      }
      case 'ins': {
        const input = document.getElementById('iv-recall-input');
        if (!input || input.disabled) return;
        const ins = el.dataset.ins;
        const start = input.selectionStart ?? input.value.length;
        const end = input.selectionEnd ?? input.value.length;
        const pad = /^[a-z0-9]/i.test(ins) && start > 0 && /[a-z0-9]$/i.test(input.value.slice(0, start)) ? ' ' : '';
        input.value = input.value.slice(0, start) + pad + ins + input.value.slice(end);
        const caret = start + pad.length + ins.length;
        recallDrafts[item.id] = input.value;
        input.focus();
        input.setSelectionRange(caret, caret);
        return; // no re-render: keep focus and the on-screen keyboard
      }
      case 'submit-recall': {
        if (!item || (recallResult && (recallResult.correct || recallResult.revealed))) return;
        const typed = readRecall(item);
        const verdict = checkRecallAnswer(item, typed);
        if (verdict.empty) { showToast('Type your answer first', 'warning'); return; }
        recordAttempt(fbCtx(item), verdict.correct);
        if (verdict.correct) {
          const award = completeInterview(item.id, RECALL_XP, item, {
            attempts: ivAttempts,
            hintsUsed: hintLevel,
            solutionViewed: Boolean(recallResult && recallResult.revealed)
          });
          recallResult = { correct: true, firstTime: award.firstTime, xp: award.xpEarned };
          showToast(award.firstTime ? `Correct! +${award.xpEarned} XP` : 'Correct! Already solved, so no repeat XP.', 'success');
          if (award.leveledUp) showToast(`Level up! You reached level ${award.newLevel}.`, 'success', 4500);
        } else {
          ivAttempts += 1;
          recallResult = { correct: false, hint: verdict.hint };
          showToast('Not quite. Check the hint and try again.', 'error');
        }
        break;
      }
      case 'reveal-recall':
        recallResult = { correct: false, revealed: true };
        break;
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
        recordAttempt(fbCtx(item), result.verdict.passed);
        if (!result.verdict.passed) {
          ivAttempts += 1;
          lastRun = { ...result, solved: false };
          showToast(result.verdict.summary, 'error');
          break;
        }
        const award = completeInterview(item.id, DEBUG_XP, item, {
          attempts: ivAttempts,
          hintsUsed: hintLevel,
          solutionViewed: showReference
        });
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

  // Active recall: keep the typed text, Enter checks the answer
  const recallInput = document.getElementById('iv-recall-input');
  if (recallInput && item) {
    recallInput.addEventListener('input', () => { recallDrafts[item.id] = recallInput.value; });
    root.querySelector('[data-recall-form]')?.addEventListener('submit', e => {
      e.preventDefault();
      root.querySelector('[data-act="submit-recall"]')?.click();
    });
  }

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

function readRecall(item) {
  const el = document.getElementById('iv-recall-input');
  const text = el ? el.value : (recallDrafts[item.id] || '');
  recallDrafts[item.id] = text;
  return text;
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

  .iv-tabs { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.6rem; margin-bottom: 1rem; }
  .iv-tab em { display: inline-flex; font-style: normal; color: var(--tx-6b7686); margin-bottom: 0.15rem; }
  .iv-tab.is-active em { color: var(--tx-4ade80); }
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
  .iv-pill-n { font-size: 0.68rem; font-variant-numeric: tabular-nums; background: rgb(var(--ink) / calc(0.07 * var(--ink-k))); border-radius: 999px; padding: 0 0.4rem; color: var(--tx-8b95a5); }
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
  .iv-company { display: inline-flex; align-items: center; gap: 0.45rem; padding: 0.32rem 0.75rem 0.32rem 0.6rem; border-radius: 999px; background: color-mix(in srgb, var(--c) 10%, transparent); border: 1px solid color-mix(in srgb, var(--c) 40%, transparent); color: var(--c); font-weight: 700; font-size: 0.84rem; }
  .iv-pill-mark { display: inline-flex; color: var(--c); }
  .iv-link { display: inline-flex; align-items: center; gap: 0.3rem; }
  .iv-btn { display: inline-flex; align-items: center; justify-content: center; gap: 0.4rem; }
  .iv-checks li .ico { vertical-align: -3px; }
  .iv-chip { display: inline-flex; align-items: center; justify-content: center; }
  .iv-tier { padding: 0.3rem 0.65rem; border-radius: 0.5rem; border: 1px solid var(--c); color: var(--c); font-weight: 700; font-size: 0.78rem; background: color-mix(in srgb, var(--c) 10%, transparent); }
  .iv-meta-badge { display: inline-flex; align-items: center; padding: 0.28rem 0.6rem; border-radius: 0.5rem; background: var(--bg-181c24); border: 1px solid var(--bd-2a303b); color: var(--tx-9aa4b2); font-family: var(--font-code), 'JetBrains Mono', monospace; font-size: 0.74rem; font-variant-numeric: tabular-nums; }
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
  .iv-mark { flex: none; display: inline-flex; animation: bhPop 0.3s cubic-bezier(0.34, 1.56, 0.64, 1) both; }
  .iv-option.is-right .iv-mark { color: var(--tx-4ade80); }
  .iv-option.is-wrong .iv-mark { color: var(--tx-f87171); }

  .iv-row { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; }
  .iv-row-split { justify-content: space-between; }
  .iv-btn { border-radius: 999px; padding: 0.55rem 1.2rem; font: inherit; font-weight: 650; font-size: 0.88rem; cursor: pointer; border: 1px solid transparent; }
  .iv-btn-primary { background: var(--accent-brand); color: var(--on-brand); }
  .iv-btn-primary:hover:not(:disabled) { background: var(--accent-brand-strong); }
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
  .iv-test-icon { flex: none; display: inline-flex; width: 1.2rem; justify-content: center; color: var(--tx-6b7686); }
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

  .iv-recall { display: flex; flex-direction: column; gap: 0.5rem; }
  .iv-recall-label { font-size: 0.72rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: var(--tx-6b7686); }
  .iv-recall-input { width: 100%; min-height: 2.9rem; padding: 0.65rem 0.85rem; border-radius: 0.55rem; background: var(--bg-0c1017); border: 1px solid var(--bd-2a303b); color: var(--tx-dfe2ee); font: 1rem/1.4 var(--font-code), monospace; }
  .iv-recall-input:focus { outline: none; border-color: var(--bd-22c55e); box-shadow: 0 0 0 3px rgba(var(--rgb-22c55e), 0.18); }
  .iv-recall-input:disabled { opacity: 0.75; }
  .iv-ins { display: flex; flex-wrap: wrap; gap: 0.35rem; }
  .iv-ins-chip { min-width: 2.6rem; min-height: 2.25rem; padding: 0.3rem 0.65rem; border-radius: 0.45rem; background: var(--bg-181c24); border: 1px solid var(--bd-2a303b); color: var(--tx-dfe2ee); font: 0.85rem var(--font-code), monospace; cursor: pointer; }
  .iv-ins-chip:hover:not(:disabled) { border-color: var(--bd-22c55e); color: var(--tx-4ade80); }
  .iv-recall-help { margin: 0; font-size: 0.78rem; color: var(--tx-9aa4b2); line-height: 1.5; }
  .iv-miss { border: 1px solid var(--bd-f87171); background: rgba(var(--rgb-f87171), 0.07); border-radius: 0.6rem; padding: 0.7rem 0.9rem; color: var(--tx-dfe2ee); font-size: 0.88rem; line-height: 1.5; display: flex; flex-wrap: wrap; gap: 0.4rem 0.8rem; align-items: baseline; }
  .iv-answer { font-family: var(--font-code), monospace; background: var(--bg-0c1017); padding: 0.1rem 0.4rem; border-radius: 0.3rem; overflow-wrap: anywhere; }
  .iv-alts-head { margin: 0.8rem 0 0.4rem; font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.07em; color: var(--tx-86efac); }
  .iv-alts { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.5rem; }
  .iv-alt-code { margin: 0; padding: 0.45rem 0.7rem; background: var(--bg-0c1017); border: 1px solid var(--bd-262a33); border-radius: 0.45rem; font: 0.8rem/1.5 var(--font-code), monospace; color: var(--tx-dfe2ee); overflow-x: auto; white-space: pre; }
  .iv-alt-note { margin: 0.25rem 0 0; font-size: 0.8rem; color: var(--tx-9aa4b2); line-height: 1.5; overflow-wrap: anywhere; }
  .iv-alt-note code { font-family: var(--font-code), monospace; }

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
