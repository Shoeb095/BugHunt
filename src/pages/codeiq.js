// codeiq.js — Module 4: Code IQ Arena (Pixel-Matched to Image 4)
import { getAllCodeIqItems, getCodeIqByCategory } from '../data/codeiq-data.js';
import { getPlayer, completeCodeIq, hasCompletedCodeIq } from '../game/player.js';
import { escapeHtml, showToast } from '../utils/helpers.js';

let activeCategory = 'all';
let currentItemIndex = 0;
let selectedOptionIndex = null;
let hintRevealed = false;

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

const TYPE_HINTS = {
  predict: 'Trace the code line by line and write down every variable after each statement.',
  'find-line': 'Check each line for off-by-one limits, = vs ==, missing returns, and wrong types.',
  'missing-code': 'Look at how the surrounding lines use the missing piece: what type or value must it be?',
  'data-type': 'Ask what range or precision the value needs: whole number, decimal, text or flag?',
  'order-code': 'Declare before you use, initialise before you read, and clean up last.',
  quiz: 'Eliminate the options that contradict the language rules you know, then pick from what is left.'
};

function itemMatchesCategory(item, cat) {
  return cat === 'all' || item.type === cat || item.category === cat;
}

export function render(params) {
  const allItems = getAllCodeIqItems();
  const items = allItems.filter(item => itemMatchesCategory(item, activeCategory));

  const safeIndex = Math.min(currentItemIndex, Math.max(0, items.length - 1));
  const currentItem = items[safeIndex] || allItems[0];
  if (!currentItem) return `<div class="p-8 text-center text-outline">No Code IQ activities available yet.</div>`;
  const player = getPlayer();
  const iqScore = player.iqScore || 0;

  const rawCode = currentItem ? (currentItem.code || '') : '';
  const lines = rawCode.split('\n');
  const rawLang = currentItem && currentItem.language ? currentItem.language.toLowerCase() : 'c';
  const langLabel = rawLang === 'cpp' ? 'CPP' : rawLang.toUpperCase();
  const fileName = rawLang === 'cpp' ? 'main.cpp' : (rawLang === 'java' ? 'Main.java' : (rawLang === 'python' ? 'main.py' : 'main.c'));
  const compiler = rawLang === 'cpp' ? 'Clang 17.0' : (rawLang === 'java' ? 'OpenJDK 21' : (rawLang === 'python' ? 'Python 3.12' : 'GCC 13.2'));

  const options = currentItem && currentItem.options ? currentItem.options : [];

  return `
  <div class="max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 flex flex-col gap-6 text-on-surface font-body-md">
    <!-- Header -->
    <div class="flex flex-col gap-2">
      <h1 class="font-headline-lg text-headline-lg font-bold text-on-surface tracking-tight">Code IQ Arena</h1>
      <p class="font-body-md text-body-md text-on-surface-variant">
        Rapid micro-activities: predict output, pinpoint buggy lines, fill blanks, and assemble code sequences.
      </p>

      <!-- Badges Strip -->
      <div class="flex items-center gap-3 mt-1 flex-wrap">
        <div class="flex items-center gap-2 bg-surface-container border border-outline-variant px-3 py-1 rounded font-label-md text-label-md">
          <span class="material-symbols-outlined text-secondary text-base symbol-fill" data-icon="psychology">psychology</span>
          <span class="font-semibold text-on-surface">Code IQ: ${iqScore}</span>
          <span class="text-outline">|</span>
          <span class="text-tertiary uppercase font-semibold text-xs tracking-wider">Unranked Apprentice</span>
        </div>

        <div class="flex items-center gap-1.5 bg-surface-container border border-outline-variant px-3 py-1 rounded font-label-md text-label-md text-primary font-medium">
          <span class="w-2 h-2 rounded-full bg-primary inline-block"></span>
          <span>Season 4 Active</span>
        </div>
      </div>
    </div>

    <!-- Category Filter Tabs -->
    <div class="flex items-center gap-2 overflow-x-auto pb-1" id="codeiq-tabs-bar">
      ${CATEGORY_TABS.map(tab => {
        const isActive = activeCategory === tab.id;
        return `
          <button 
            class="px-3.5 py-1.5 rounded font-code-md text-code-md transition-all whitespace-nowrap cursor-pointer ${
              isActive 
                ? 'bg-surface-container border border-primary text-primary font-semibold' 
                : 'bg-surface-container-low border border-outline-variant text-on-surface-variant hover:text-on-surface hover:border-outline'
            }"
            data-cat="${tab.id}"
          >
            ${tab.label}
          </button>
        `;
      }).join('')}
    </div>

    <!-- Active Challenge Box -->
    <section class="bg-surface-container-low border border-outline-variant rounded-xl p-6 flex flex-col gap-5">
      <!-- Challenge Meta Row -->
      <div class="flex justify-between items-center flex-wrap gap-2 pb-3 border-b border-outline-variant/60">
        <div class="flex items-center gap-2">
          <span class="bg-surface-container px-2 py-0.5 rounded border border-outline-variant font-code-sm text-code-sm text-on-surface-variant font-semibold uppercase">
            ${langLabel}
          </span>
          <span class="bg-surface-container px-2 py-0.5 rounded border border-outline-variant font-code-sm text-code-sm text-on-surface-variant font-semibold">
            ${currentItem.type || 'predict'}
          </span>
          <span class="bg-primary/10 border border-primary/30 text-primary font-code-sm text-code-sm px-2 py-0.5 rounded font-semibold">
            +25 Points
          </span>
        </div>

        <span class="font-code-md text-code-md text-outline">
          Challenge <span class="text-on-surface font-semibold">${safeIndex + 1}</span> of ${items.length}
        </span>
      </div>

      <!-- Title & Prompt -->
      <div>
        <h2 class="font-headline-md text-headline-md font-bold text-on-surface tracking-tight">${escapeHtml(currentItem.title)}</h2>
        <p class="font-body-md text-body-md text-on-surface-variant mt-1">${escapeHtml(currentItem.prompt || currentItem.description || '')}</p>
      </div>

      <!-- Code Viewer Window -->
      <div class="bg-surface-container-lowest border border-outline-variant rounded-lg overflow-hidden font-code-md text-code-md">
        <div class="bg-surface-container-low px-4 py-2 border-b border-outline-variant flex justify-between items-center text-xs text-outline">
          <span class="flex items-center gap-2 text-on-surface font-medium">
            <span class="w-2 h-2 rounded-full bg-outline inline-block"></span>
            ${fileName}
          </span>
          <span class="font-code-sm">${compiler}</span>
        </div>

        <div class="p-4 overflow-x-auto text-on-surface flex">
          <div class="select-none text-outline pr-4 border-r border-outline-variant/50 text-right font-mono" style="min-width: 28px;">
            ${lines.map((_, i) => i + 1).join('<br>')}
          </div>
          <pre class="pl-4 font-mono text-on-surface m-0 leading-relaxed">${escapeHtml(rawCode)}</pre>
        </div>
      </div>

      <!-- Options Section -->
      <div class="flex flex-col gap-3">
        <div class="font-label-sm text-label-sm uppercase font-semibold text-outline tracking-wider">
          SELECT THE PREDICTED STDOUT:
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3" id="options-container">
          ${options.map((opt, idx) => {
            const letter = String.fromCharCode(65 + idx);
            const isSelected = selectedOptionIndex === idx;
            return `
              <button 
                class="option-choice-btn flex items-center justify-between p-3.5 bg-surface-container border rounded-lg text-left transition-all cursor-pointer ${
                  isSelected 
                    ? 'border-primary bg-primary/5 text-primary' 
                    : 'border-outline-variant hover:border-outline text-on-surface'
                }"
                data-idx="${idx}"
              >
                <div class="flex items-center gap-3">
                  <span class="w-6 h-6 rounded bg-surface-container-high border border-outline-variant flex items-center justify-center font-code-sm font-bold text-outline">
                    ${letter}
                  </span>
                  <span class="font-code-md font-medium tracking-wide">${escapeHtml(opt)}</span>
                </div>
                ${isSelected ? `<span class="material-symbols-outlined text-primary text-lg">check_circle</span>` : ''}
              </button>
            `;
          }).join('')}
        </div>
      </div>

      <!-- Actions Row -->
      <div class="flex items-center justify-between pt-3 border-t border-outline-variant/60 flex-wrap gap-3">
        <div class="flex items-center gap-4 text-xs font-label-md">
          <button class="flex items-center gap-1.5 text-secondary hover:underline cursor-pointer bg-transparent border-none p-0" id="btn-show-hint">
            <span class="material-symbols-outlined text-sm" data-icon="lightbulb">lightbulb</span>
            <span>${hintRevealed ? escapeHtml(currentItem.hint || TYPE_HINTS[currentItem.type] || 'Trace the code carefully.') : 'Show hint'}</span>
          </button>
          <button class="text-outline hover:text-on-surface cursor-pointer bg-transparent border-none p-0" id="btn-skip-q">
            Skip Question &gt;
          </button>
        </div>

        <button class="px-5 py-2.5 bg-primary hover:bg-primary-container text-on-primary font-code-md text-code-md font-bold rounded transition-all flex items-center gap-2 cursor-pointer shadow-[0_0_14px_-3px_rgba(78,222,163,0.35)]" id="btn-submit-answer">
          <span>Submit Answer</span>
          <span class="text-sm font-mono">&crarr;</span>
        </button>
      </div>

      <!-- Explanation Reveal Box (When Answered) -->
      <div class="p-4 bg-surface-container rounded-lg border border-primary/30 text-sm hidden" id="answer-explanation-box">
        <div class="font-semibold text-primary mb-1 flex items-center gap-1.5">
          <span class="material-symbols-outlined text-base">verified</span>
          <span>Verified Takeaway:</span>
        </div>
        <p class="text-on-surface m-0 leading-relaxed" id="explanation-text"></p>
        <button class="mt-3 px-4 py-1.5 bg-primary text-on-primary font-label-md font-semibold rounded cursor-pointer" id="btn-next-codeiq">
          Next Question &rarr;
        </button>
      </div>
    </section>

    <!-- Bottom Telemetry Strip (3 Cards matching Image 4) -->
    <section class="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div class="bg-surface-container-low border border-outline-variant rounded-xl p-4 flex items-center gap-3.5">
        <div class="w-10 h-10 rounded-lg bg-surface-container border border-outline-variant flex items-center justify-center text-primary">
          <span class="material-symbols-outlined text-xl" data-icon="timer">timer</span>
        </div>
        <div class="flex flex-col">
          <span class="font-label-sm text-label-sm text-outline uppercase font-semibold">Average Response</span>
          <span class="font-headline-md text-headline-md font-bold text-on-surface mt-0.5">14.2s</span>
        </div>
      </div>

      <div class="bg-surface-container-low border border-outline-variant rounded-xl p-4 flex items-center gap-3.5">
        <div class="w-10 h-10 rounded-lg bg-surface-container border border-outline-variant flex items-center justify-center text-tertiary">
          <span class="material-symbols-outlined text-xl" data-icon="target">gps_fixed</span>
        </div>
        <div class="flex flex-col">
          <span class="font-label-sm text-label-sm text-outline uppercase font-semibold">Global Accuracy</span>
          <span class="font-headline-md text-headline-md font-bold text-on-surface mt-0.5">73.4% of hunters</span>
        </div>
      </div>

      <div class="bg-surface-container-low border border-outline-variant rounded-xl p-4 flex items-center gap-3.5">
        <div class="w-10 h-10 rounded-lg bg-surface-container border border-outline-variant flex items-center justify-center text-secondary">
          <span class="material-symbols-outlined text-xl" data-icon="trending_up">trending_up</span>
        </div>
        <div class="flex flex-col">
          <span class="font-label-sm text-label-sm text-outline uppercase font-semibold">Streak Multiplier</span>
          <span class="font-headline-md text-headline-md font-bold text-on-surface mt-0.5">1.0x (Reach 3 for +20%)</span>
        </div>
      </div>
    </section>
  </div>
  `;
}

export function init(params) {
  const tabsBar = document.getElementById('codeiq-tabs-bar');
  const optionsContainer = document.getElementById('options-container');
  const submitBtn = document.getElementById('btn-submit-answer');
  const skipBtn = document.getElementById('btn-skip-q');
  const hintBtn = document.getElementById('btn-show-hint');
  const explBox = document.getElementById('answer-explanation-box');
  const explText = document.getElementById('explanation-text');
  const nextBtn = document.getElementById('btn-next-codeiq');

  // Tab switching
  if (tabsBar) {
    tabsBar.querySelectorAll('button').forEach(btn => {
      btn.addEventListener('click', (e) => {
        activeCategory = e.currentTarget.getAttribute('data-cat');
        currentItemIndex = 0;
        selectedOptionIndex = null;
        hintRevealed = false;
        refreshView();
      });
    });
  }

  // Option selection
  if (optionsContainer) {
    optionsContainer.querySelectorAll('.option-choice-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        selectedOptionIndex = parseInt(e.currentTarget.getAttribute('data-idx'), 10);
        refreshView();
      });
    });
  }

  // Show Hint
  if (hintBtn) {
    hintBtn.addEventListener('click', () => {
      hintRevealed = true;
      refreshView();
    });
  }

  // Submit Answer
  if (submitBtn) {
    submitBtn.addEventListener('click', () => {
      if (selectedOptionIndex === null) {
        showToast('Please select one of the predicted options', 'warning');
        return;
      }

      const allItems = getAllCodeIqItems();
      const items = allItems.filter(i => itemMatchesCategory(i, activeCategory));
      const safeIdx = Math.min(currentItemIndex, Math.max(0, items.length - 1));
      const item = items[safeIdx] || allItems[0];

      const isCorrect = selectedOptionIndex === (item.correctIndex !== undefined ? item.correctIndex : 0);

      if (isCorrect) {
        const award = completeCodeIq(item.id, item.points || 25);
        showToast(award.firstTime ? `Correct! +${award.pointsEarned} points added to your Code IQ.` : 'Correct! (Already counted. No repeat points.)', 'success');
        if (explBox && explText) {
          explBox.classList.remove('hidden');
          explText.textContent = item.explanation || 'Excellent work!';
        }
      } else {
        showToast('Incorrect prediction. Look at the variable sequence and try again!', 'error');
        if (explBox && explText) {
          explBox.classList.remove('hidden');
          explText.textContent = `Not quite. ${item.explanation || 'Trace the code step by step and try the next one.'}`;
        }
      }
    });
  }

  // Next question
  if (nextBtn) {
    nextBtn.addEventListener('click', () => {
      currentItemIndex++;
      selectedOptionIndex = null;
      hintRevealed = false;
      refreshView();
    });
  }

  // Skip question
  if (skipBtn) {
    skipBtn.addEventListener('click', () => {
      currentItemIndex++;
      selectedOptionIndex = null;
      hintRevealed = false;
      refreshView();
    });
  }

  function refreshView() {
    const mainEl = document.querySelector('main');
    if (mainEl) {
      mainEl.innerHTML = render(params);
      init(params);
    }
  }
}

export function cleanup() {}
