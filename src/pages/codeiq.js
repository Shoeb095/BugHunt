// codeiq.js — Module 4: Code IQ Arena.
// Every activity type renders completely: code (or question) card, interactive answer area, validation, hint and
// explanation. Item data is checked by scripts/challenge-tests.js so no card can come up blank.
import { getAllCodeIqItems, validateCodeIqItem, CODEIQ_BLANK } from '../data/codeiq-data.js';
import { getPlayer, completeCodeIq } from '../game/player.js';
import { escapeHtml, showToast } from '../utils/helpers.js';
import { getTrack, setTrack, TRACKS } from '../utils/track.js';
import { orderByRank, shuffleButtonHtml } from '../game/order.js';
import { feedbackBarHtml, recordAttempt } from '../game/feedback.js';

let activeCategory = 'all';
let currentItemIndex = 0;

// Per-question state (reset whenever the question changes)
let selectedOptionIndex = null;
let selectedLine = null;
let orderIds = null;
let orderItemId = null;
let hintRevealed = false;
let answered = null; // null | { correct: boolean, earned: number }

// Tab ids must match the `type` values used in codeiq-data.js
const CATEGORY_TABS = [
  { id: 'all', label: 'All Activities' },
  { id: 'predict', label: 'Predict the Output' },
  { id: 'find-line', label: 'Find the Incorrect Line' },
  { id: 'missing-code', label: 'Fill the Missing Code' },
  { id: 'data-type', label: 'Choose the Data Type' },
  { id: 'order-code', label: 'Arrange Code' },
  { id: 'quiz', label: 'Rapid Quiz' }
];

const TYPE_LABELS = Object.fromEntries(CATEGORY_TABS.filter(t => t.id !== 'all').map(t => [t.id, t.label]));

const OPTION_LABELS = {
  predict: 'Select the exact output:',
  'missing-code': 'Select the code that fills the blank:',
  'data-type': 'Select the best data type:',
  quiz: 'Select the correct answer:'
};

const FILE_NAMES = { c: 'main.c', cpp: 'main.cpp', java: 'Main.java', python: 'main.py' };
const COMPILERS = { c: 'GCC 13.2', cpp: 'Clang 17.0', java: 'OpenJDK 21', python: 'Python 3.12' };
const LANG_LABELS = { c: 'C', cpp: 'C++', java: 'Java', python: 'Python' };

// Only items that would render completely are ever shown.
function usableItems() {
  return getAllCodeIqItems().filter(item => validateCodeIqItem(item).length === 0);
}

function itemsForCategory(cat) {
  const track = getTrack();
  const list = usableItems().filter(item => (cat === 'all' || item.type === cat) && (track === 'all' || item.language === track));
  // Lighter drills (fewer points) first; the per-account shuffle stays inside each points tier.
  return orderByRank(list, 'codeiq:' + cat, item => Number(item.points) || 0);
}

function currentQuestion() {
  const items = itemsForCategory(activeCategory);
  const idx = Math.min(currentItemIndex, Math.max(0, items.length - 1));
  return { items, idx, item: items[idx] || null };
}

function resetQuestionState() {
  selectedOptionIndex = null;
  selectedLine = null;
  orderIds = null;
  orderItemId = null;
  hintRevealed = false;
  answered = null;
}

/** Deterministic shuffle (so a card never looks different between renders) that is never already solved. */
function initialOrder(item) {
  const ids = item.blocks.map(b => b.id);
  let seed = 0;
  for (const ch of item.id) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const out = ids.slice();
  for (let i = out.length - 1; i > 0; i--) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  if (out.join() === item.correctOrder.join()) out.push(out.shift());
  return out;
}

function getOrder(item) {
  if (!orderIds || orderItemId !== item.id) {
    orderIds = initialOrder(item);
    orderItemId = item.id;
  }
  return orderIds;
}

function codeWindow(fileName, compiler, bodyHtml) {
  return `
    <div class="bg-surface-container-lowest border border-outline-variant rounded-lg overflow-hidden font-code-md text-code-md">
      <div class="bg-surface-container-low px-4 py-2 border-b border-outline-variant flex justify-between items-center text-xs text-outline">
        <span class="flex items-center gap-2 text-on-surface font-medium">
          <span class="w-2 h-2 rounded-full bg-outline inline-block"></span>
          ${escapeHtml(fileName)}
        </span>
        <span class="font-code-sm">${escapeHtml(compiler)}</span>
      </div>
      ${bodyHtml}
    </div>`;
}

function plainCode(code) {
  const lines = code.split('\n');
  return `
    <div class="p-4 overflow-x-auto text-on-surface flex">
      <div class="select-none text-outline pr-4 border-r border-outline-variant/50 text-right font-mono" style="min-width: 28px;">
        ${lines.map((_, i) => i + 1).join('<br>')}
      </div>
      <pre class="pl-4 font-mono text-on-surface m-0 leading-relaxed">${escapeHtml(code)}</pre>
    </div>`;
}

function templateCode(item) {
  const chosen = selectedOptionIndex !== null ? item.options[selectedOptionIndex] : null;
  const blank = chosen !== null
    ? `<span style="color:var(--primary,var(--tx-4edea3));border-bottom:2px solid var(--primary,var(--bd-4edea3));padding:0 2px;font-weight:700;">${escapeHtml(chosen)}</span>`
    : `<span style="background:rgba(var(--rgb-4edea3), 0.15);border:1px dashed var(--primary,var(--bd-4edea3));color:var(--primary,var(--tx-4edea3));border-radius:4px;padding:0 6px;">?</span>`;
  const html = item.codeTemplate.split(CODEIQ_BLANK).map(escapeHtml).join(blank);
  const lineCount = item.codeTemplate.split('\n').length;
  return `
    <div class="p-4 overflow-x-auto text-on-surface flex">
      <div class="select-none text-outline pr-4 border-r border-outline-variant/50 text-right font-mono" style="min-width: 28px;">
        ${Array.from({ length: lineCount }, (_, i) => i + 1).join('<br>')}
      </div>
      <pre class="pl-4 font-mono text-on-surface m-0 leading-relaxed">${html}</pre>
    </div>`;
}

function clickableLines(item) {
  const locked = answered !== null;
  return `
    <div class="p-2 overflow-x-auto text-on-surface" id="line-picker">
      ${item.lines.map(l => {
        const isSelected = selectedLine === l.line;
        let style = 'display:flex;gap:12px;width:100%;text-align:left;padding:4px 10px;border-radius:6px;border:1px solid transparent;background:transparent;color:inherit;font-family:inherit;';
        style += locked ? 'cursor:default;' : 'cursor:pointer;';
        if (isSelected && !locked) style += 'border-color:var(--primary);background:rgba(var(--primary-rgb),0.10);';
        if (locked && l.line === item.incorrectLineNumber) style += 'border-color:var(--primary);background:rgba(var(--primary-rgb),0.15);';
        if (locked && isSelected && l.line !== item.incorrectLineNumber) style += 'border-color:var(--error);background:rgba(var(--danger-rgb),0.12);';
        return `
          <button type="button" class="codeiq-line font-mono" data-line="${l.line}" style="${style}" ${locked ? 'disabled' : ''}>
            <span class="select-none text-outline" style="min-width:24px;text-align:right;">${l.line}</span>
            <span style="white-space:pre;">${escapeHtml(l.text)}</span>
          </button>`;
      }).join('')}
    </div>`;
}

function sortableBlocks(item) {
  const order = getOrder(item);
  const byId = Object.fromEntries(item.blocks.map(b => [b.id, b]));
  const locked = answered !== null;
  return `
    <div class="p-3 flex flex-col gap-2" id="order-list">
      ${order.map((id, i) => {
        const block = byId[id];
        const rightPlace = locked && item.correctOrder[i] === id;
        const wrongPlace = locked && item.correctOrder[i] !== id;
        let border = 'rgb(var(--c-outline-variant))';
        if (rightPlace) border = 'var(--accent-primary)';
        if (wrongPlace) border = 'var(--accent-danger)';
        const btn = (dir, label, disabled) =>
          `<button type="button" class="order-move" data-id="${id}" data-dir="${dir}" aria-label="Move ${dir}" ${disabled ? 'disabled' : ''}
             style="width:30px;height:28px;border-radius:6px;border:1px solid var(--outline-variant,var(--bd-3c4a42));background:transparent;color:inherit;cursor:${disabled ? 'default' : 'pointer'};opacity:${disabled ? '0.35' : '1'};">${label}</button>`;
        return `
          <div class="order-block" style="display:flex;align-items:center;gap:10px;padding:6px 10px;border:1px solid ${border};border-radius:8px;">
            <span class="select-none text-outline font-mono" style="min-width:20px;text-align:right;">${i + 1}</span>
            <pre class="font-mono m-0" style="flex:1;min-width:0;overflow-x:auto;">${escapeHtml(block.text)}</pre>
            <span style="display:flex;gap:4px;">
              ${btn('up', '&#9650;', locked || i === 0)}
              ${btn('down', '&#9660;', locked || i === order.length - 1)}
            </span>
          </div>`;
      }).join('')}
    </div>`;
}

function optionsGrid(item) {
  const locked = answered !== null;
  return `
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3" id="options-container">
      ${item.options.map((opt, idx) => {
        const letter = String.fromCharCode(65 + idx);
        const isSelected = selectedOptionIndex === idx;
        let cls = isSelected ? 'border-primary bg-primary/5 text-primary' : 'border-outline-variant hover:border-outline text-on-surface';
        let extra = '';
        let mark = isSelected ? '<span class="material-symbols-outlined text-primary text-lg">check_circle</span>' : '';
        if (locked && idx === item.correctIndex) {
          extra = 'border-color:var(--primary);background:rgba(var(--primary-rgb),0.12);';
          mark = '<span class="material-symbols-outlined text-lg" style="color:var(--tx-4edea3);">check_circle</span>';
        } else if (locked && isSelected) {
          extra = 'border-color:var(--error);background:rgba(var(--danger-rgb),0.10);';
          mark = '<span class="material-symbols-outlined text-lg" style="color:var(--tx-ffb4ab);">cancel</span>';
        }
        return `
          <button type="button" class="option-choice-btn flex items-center justify-between p-3.5 bg-surface-container border rounded-lg text-left transition-all ${locked ? '' : 'cursor-pointer'} ${cls}"
                  style="min-width:0;${extra}" data-idx="${idx}" ${locked ? 'disabled' : ''}>
            <div class="flex items-center gap-3" style="min-width:0;">
              <span class="w-6 h-6 rounded bg-surface-container-high border border-outline-variant flex items-center justify-center font-code-sm font-bold text-outline" style="flex:none;">${letter}</span>
              <span class="font-code-md font-medium tracking-wide" style="min-width:0;overflow-wrap:anywhere;">${escapeHtml(opt)}</span>
            </div>
            ${mark}
          </button>`;
      }).join('')}
    </div>`;
}

function questionCard(text) {
  return `
    <div class="bg-surface-container-lowest border border-outline-variant rounded-lg p-5" style="border-left:3px solid var(--primary,var(--bd-4edea3));">
      <p class="m-0 text-on-surface leading-relaxed" style="font-size:1.05rem;">${escapeHtml(text)}</p>
    </div>`;
}

/** The part of the card that holds the code / question and the interactive answer controls. */
function bodyFor(item) {
  const lang = item.language;
  const file = FILE_NAMES[lang] || 'main.c';
  const compiler = COMPILERS[lang] || '';
  const label = text => `<div class="font-label-sm text-label-sm uppercase font-semibold text-outline tracking-wider">${text}</div>`;

  switch (item.type) {
    case 'predict':
      return `${codeWindow(file, compiler, plainCode(item.code))}
        <div class="flex flex-col gap-3">${label(OPTION_LABELS.predict)}${optionsGrid(item)}</div>`;
    case 'missing-code':
      return `${codeWindow(file, compiler, templateCode(item))}
        <div class="flex flex-col gap-3">${label(OPTION_LABELS['missing-code'])}${optionsGrid(item)}</div>`;
    case 'find-line':
      return `${codeWindow(file, compiler, clickableLines(item))}
        <div class="font-label-sm text-label-sm text-outline">${selectedLine ? `Selected line ${selectedLine}.` : 'Click the line you think is wrong.'}</div>`;
    case 'order-code':
      return `${codeWindow(file, compiler, sortableBlocks(item))}
        <div class="font-label-sm text-label-sm text-outline">Use the arrows to move lines up or down, then submit.</div>`;
    case 'data-type':
    case 'quiz':
      return `${questionCard(item.question)}
        <div class="flex flex-col gap-3">${label(OPTION_LABELS[item.type])}${optionsGrid(item)}</div>`;
    default:
      return '';
  }
}

export function render() {
  const { items, idx, item } = currentQuestion();
  if (!item) return `<div class="p-8 text-center text-outline">No Code IQ activities available yet.</div>`;
  const player = getPlayer();
  const iqScore = player.iqScore || 0;
  const done = Array.isArray(player.completedCodeIq) ? player.completedCodeIq : [];
  const alreadySolved = done.includes(item.id);

  const explanationBox = answered ? `
      <div class="p-4 bg-surface-container rounded-lg border text-sm" style="border-color:${answered.correct ? 'rgba(var(--primary-rgb),0.45)' : 'rgba(var(--danger-rgb),0.5)'};" id="answer-explanation-box" role="status">
        <div class="font-semibold mb-1 flex items-center gap-1.5" style="color:${answered.correct ? 'var(--accent-primary)' : 'var(--accent-danger)'};">
          <span class="material-symbols-outlined text-base">${answered.correct ? 'verified' : 'error'}</span>
          <span>${answered.correct
            ? (answered.earned > 0 ? `Correct! +${answered.xp} XP · +${answered.earned} IQ points` : 'Correct! (already counted, no repeat XP)')
            : 'Not quite. Here is why:'}</span>
        </div>
        <p class="text-on-surface m-0 leading-relaxed" id="explanation-text">${escapeHtml(item.explanation)}</p>
        <div class="flex gap-2 mt-3">
          ${answered.correct ? '' : '<button type="button" class="px-4 py-1.5 border border-outline-variant text-on-surface font-label-md font-semibold rounded cursor-pointer bg-transparent" id="btn-retry-codeiq">Try Again</button>'}
          <button type="button" class="px-4 py-1.5 bg-primary text-on-primary font-label-md font-semibold rounded cursor-pointer" id="btn-next-codeiq">Next Question &rarr;</button>
        </div>
      </div>` : '';

  return `
  <div class="max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 flex flex-col gap-6 text-on-surface font-body-md" id="codeiq-root">
    <div class="flex flex-col gap-2">
      <h1 class="font-headline-lg text-headline-lg font-bold text-on-surface tracking-tight">Code IQ Arena</h1>
      <p class="font-body-md text-body-md text-on-surface-variant">
        Rapid micro-activities: predict output, pinpoint buggy lines, fill blanks, choose data types and assemble code sequences.
      </p>
      <div class="flex items-center gap-3 mt-1 flex-wrap">
        <div class="flex items-center gap-2 bg-surface-container border border-outline-variant px-3 py-1 rounded font-label-md text-label-md">
          <span class="material-symbols-outlined text-secondary text-base symbol-fill" data-icon="psychology">psychology</span>
          <span class="font-semibold text-on-surface">Code IQ: ${iqScore}</span>
          <span class="text-outline">|</span>
          <span class="text-tertiary uppercase font-semibold text-xs tracking-wider">${usableItems().filter(i => done.includes(i.id)).length} of ${usableItems().length} solved</span>
        </div>
      </div>
    </div>

    <div class="flex items-center gap-2 flex-wrap" id="codeiq-lang-bar" role="group" aria-label="Language">
      ${TRACKS.map(t => {
        const on = getTrack() === t.id;
        return `<button type="button" data-track="${t.id}" aria-pressed="${on}" class="px-3 py-1 rounded font-code-md text-code-md cursor-pointer transition-all ${
          on ? 'bg-primary text-on-primary font-semibold border border-primary' : 'bg-surface-container-low border border-outline-variant text-on-surface-variant hover:text-on-surface hover:border-outline'}">${t.label}</button>`;
      }).join('')}
      <span class="flex-1"></span>
      ${shuffleButtonHtml()}
    </div>

    <div class="flex items-center gap-2 overflow-x-auto pb-1" id="codeiq-tabs-bar">
      ${CATEGORY_TABS.map(tab => {
        const isActive = activeCategory === tab.id;
        return `
          <button type="button"
            class="px-3.5 py-1.5 rounded font-code-md text-code-md transition-all whitespace-nowrap cursor-pointer ${
              isActive
                ? 'bg-surface-container border border-primary text-primary font-semibold'
                : 'bg-surface-container-low border border-outline-variant text-on-surface-variant hover:text-on-surface hover:border-outline'
            }"
            data-cat="${tab.id}">${tab.label}</button>`;
      }).join('')}
    </div>

    <section class="bg-surface-container-low border border-outline-variant rounded-xl p-4 sm:p-6 flex flex-col gap-5">
      <div class="flex justify-between items-center flex-wrap gap-2 pb-3 border-b border-outline-variant/60">
        <div class="flex items-center gap-2 flex-wrap">
          <span class="bg-surface-container px-2 py-0.5 rounded border border-outline-variant font-code-sm text-code-sm text-on-surface-variant font-semibold uppercase">${escapeHtml(LANG_LABELS[item.language] || item.language)}</span>
          <span class="bg-surface-container px-2 py-0.5 rounded border border-outline-variant font-code-sm text-code-sm text-on-surface-variant font-semibold">${escapeHtml(TYPE_LABELS[item.type] || item.type)}</span>
          <span class="bg-primary/10 border border-primary/30 text-primary font-code-sm text-code-sm px-2 py-0.5 rounded font-semibold">+${item.points} Points</span>
          ${alreadySolved ? '<span class="px-2 py-0.5 rounded border font-code-sm text-code-sm font-semibold" style="border-color:rgba(var(--rgb-4edea3), 0.45);color:var(--tx-4edea3);">Solved</span>' : ''}
        </div>
        <span class="font-code-md text-code-md text-outline">
          Challenge <span class="text-on-surface font-semibold">${idx + 1}</span> of ${items.length}
        </span>
      </div>

      <div>
        <h2 class="font-headline-md text-headline-md font-bold text-on-surface tracking-tight">${escapeHtml(item.title)}</h2>
        <p class="font-body-md text-body-md text-on-surface-variant mt-1">${escapeHtml(item.prompt)}</p>
      </div>

      ${bodyFor(item)}

      <div class="flex items-center justify-between pt-3 border-t border-outline-variant/60 flex-wrap gap-3">
        <div class="flex items-center gap-4 text-xs font-label-md flex-wrap">
          <button type="button" class="flex items-center gap-1.5 text-secondary hover:underline cursor-pointer bg-transparent border-none p-0 text-left" id="btn-show-hint">
            <span class="material-symbols-outlined text-sm" data-icon="lightbulb">lightbulb</span>
            <span>${hintRevealed ? escapeHtml(item.hint) : 'Show hint'}</span>
          </button>
          <button type="button" class="text-outline hover:text-on-surface cursor-pointer bg-transparent border-none p-0" id="btn-skip-q">Skip Question &gt;</button>
        </div>
        <button type="button" class="px-5 py-2.5 bg-primary hover:bg-primary-container text-on-primary font-code-md text-code-md font-bold rounded transition-all flex items-center gap-2 cursor-pointer" id="btn-submit-answer" ${answered ? 'disabled style="opacity:0.5;cursor:default;"' : ''}>
          <span>Submit Answer</span>
          <span class="text-sm font-mono">&crarr;</span>
        </button>
      </div>

      ${explanationBox}
      ${feedbackBarHtml({ id: item.id, title: item.title, module: 'codeiq', language: item.language })}
    </section>
  </div>
  `;
}

function isAnswerReady(item) {
  switch (item.type) {
    case 'find-line': return selectedLine !== null;
    case 'order-code': return true;
    default: return selectedOptionIndex !== null;
  }
}

function isAnswerCorrect(item) {
  switch (item.type) {
    case 'find-line': return selectedLine === item.incorrectLineNumber;
    case 'order-code': return getOrder(item).join() === item.correctOrder.join();
    default: return selectedOptionIndex === item.correctIndex;
  }
}

export function init(params) {
  const root = document.getElementById('codeiq-root');
  if (!root) return;
  const { item } = currentQuestion();
  const refreshView = () => {
    const mainEl = document.querySelector('main');
    if (mainEl) {
      mainEl.innerHTML = render();
      init(params);
    }
  };
  const goNext = () => {
    const { items } = currentQuestion();
    currentItemIndex = items.length ? (currentItemIndex + 1) % items.length : 0;
    resetQuestionState();
    refreshView();
  };

  root.querySelectorAll('#codeiq-lang-bar [data-track]').forEach(btn => {
    btn.addEventListener('click', e => {
      setTrack(e.currentTarget.getAttribute('data-track'));
      currentItemIndex = 0;
      resetQuestionState();
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
  });

  root.querySelectorAll('#codeiq-tabs-bar button').forEach(btn => {
    btn.addEventListener('click', e => {
      activeCategory = e.currentTarget.getAttribute('data-cat');
      currentItemIndex = 0;
      resetQuestionState();
      refreshView();
    });
  });

  if (!item) return;

  root.querySelectorAll('.option-choice-btn').forEach(btn => {
    btn.addEventListener('click', e => {
      if (answered) return;
      selectedOptionIndex = parseInt(e.currentTarget.getAttribute('data-idx'), 10);
      refreshView();
    });
  });

  root.querySelectorAll('.codeiq-line').forEach(btn => {
    btn.addEventListener('click', e => {
      if (answered) return;
      selectedLine = parseInt(e.currentTarget.getAttribute('data-line'), 10);
      refreshView();
    });
  });

  root.querySelectorAll('.order-move').forEach(btn => {
    btn.addEventListener('click', e => {
      if (answered) return;
      const id = e.currentTarget.getAttribute('data-id');
      const dir = e.currentTarget.getAttribute('data-dir') === 'up' ? -1 : 1;
      const order = getOrder(item);
      const from = order.indexOf(id);
      const to = from + dir;
      if (from < 0 || to < 0 || to >= order.length) return;
      [order[from], order[to]] = [order[to], order[from]];
      refreshView();
    });
  });

  const hintBtn = document.getElementById('btn-show-hint');
  if (hintBtn) hintBtn.addEventListener('click', () => { hintRevealed = true; refreshView(); });

  const skipBtn = document.getElementById('btn-skip-q');
  if (skipBtn) skipBtn.addEventListener('click', goNext);

  const nextBtn = document.getElementById('btn-next-codeiq');
  if (nextBtn) nextBtn.addEventListener('click', goNext);

  const retryBtn = document.getElementById('btn-retry-codeiq');
  if (retryBtn) {
    retryBtn.addEventListener('click', () => {
      selectedOptionIndex = null;
      selectedLine = null;
      answered = null;
      refreshView();
    });
  }

  const submitBtn = document.getElementById('btn-submit-answer');
  if (submitBtn) {
    submitBtn.addEventListener('click', () => {
      if (answered) return;
      if (!isAnswerReady(item)) {
        showToast(item.type === 'find-line' ? 'Click the line you think is wrong first' : 'Please select one of the options first', 'warning');
        return;
      }
      const correct = isAnswerCorrect(item);
      recordAttempt({ id: item.id, title: item.title, module: 'codeiq', language: item.language }, correct);
      if (correct) {
        const award = completeCodeIq(item.id, item.points);
        const earned = award && award.firstTime ? (award.pointsEarned || item.points) : 0;
        const xpEarned = award && award.firstTime ? (award.xpEarned || 0) : 0;
        answered = { correct: true, earned, xp: xpEarned };
        showToast(earned > 0 ? `Correct! +${xpEarned} XP and +${earned} Code IQ points.` : 'Correct! (Already counted. No repeat XP.)', 'success');
      } else {
        answered = { correct: false, earned: 0 };
        showToast('Not quite. Read the explanation and try again.', 'error');
      }
      refreshView();
    });
  }
}

export function cleanup() {
  resetQuestionState();
}
