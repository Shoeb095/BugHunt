// learn.js — Module 2: Learn the Basics
import { getAllLessons, getLessonById, LESSON_XP, LESSON_CHECK_BONUS } from '../data/lessons.js';
import { getPlayer, completeLesson, hasCompletedLesson } from '../game/player.js';
import { escapeHtml, showToast } from '../utils/helpers.js';
import { LESSON_LANGUAGES } from '../data/lesson-examples.js';
import { getTrack, setTrack } from '../utils/track.js';
import { feedbackBarHtml, recordAttempt } from '../game/feedback.js';
import { icon, langIcon } from '../utils/icons.js';

let activeCategory = 'all';
let activeLessonId = null;
// lessonId -> true (first attempt correct) | false (first attempt wrong); only the FIRST answer counts for the bonus
let checkFirstTry = {};

const CATEGORY_FILTERS = [
  { id: 'all', label: 'All Topics' },
  { id: 'fundamentals', label: 'Fundamentals' },
  { id: 'control-flow', label: 'Control Flow' },
  { id: 'data-structures', label: 'Data Structures' },
  { id: 'memory', label: 'Pointers & Memory' },
  { id: 'architecture', label: 'Functions & OOP' },
  { id: 'advanced', label: 'Advanced' }
];

const CATEGORY_TAGS = {
  fundamentals: 'fundamentals',
  'control-flow': 'control flow',
  'data-structures': 'data structures',
  memory: 'pointers & memory',
  architecture: 'functions & oop',
  advanced: 'advanced'
};

/** Escape first, then turn the small markup the lessons use (`code`, **bold**, "- " bullets) into HTML. */
function formatLessonText(text) {
  const lines = String(text || '').split('\n');
  const out = [];
  let inList = false;
  for (const raw of lines) {
    const isBullet = /^(- |\d+\. )/.test(raw);
    let html = escapeHtml(raw.replace(/^(- |\d+\. )/, ''))
      .replace(/`([^`]+)`/g, '<code class="px-1 py-0.5 rounded bg-surface-container-lowest border border-outline-variant font-code-sm text-primary">$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong class="text-on-surface">$1</strong>');
    if (isBullet) {
      if (!inList) { out.push('<ul class="list-disc pl-5 flex flex-col gap-1 my-2">'); inList = true; }
      out.push(`<li>${html}</li>`);
    } else {
      if (inList) { out.push('</ul>'); inList = false; }
      if (raw.trim() === '') out.push('<div class="h-2"></div>');
      else out.push(`<p class="m-0">${html}</p>`);
    }
  }
  if (inList) out.push('</ul>');
  return out.join('');
}

function normalizeCode(s) {
  return String(s || '').replace(/\s+/g, '');
}

export function isExerciseCorrect(lesson, answer) {
  if (!lesson || !lesson.exercise) return false;
  const given = normalizeCode(answer);
  if (!given) return false;
  const accepted = [lesson.exercise.solution, ...(lesson.exercise.accept || [])];
  return accepted.some(a => normalizeCode(a) === given);
}

export function render(params) {
  const allLessons = getAllLessons();
  const player = getPlayer();
  const completedCount = player.completedLessons ? player.completedLessons.length : 0;
  const progressPct = Math.round((completedCount / (allLessons.length || 1)) * 100);

  const numbered = allLessons.map((l, idx) => ({ lesson: l, number: idx + 1 }));
  const filteredLessons = activeCategory === 'all'
    ? numbered
    : numbered.filter(({ lesson }) => lesson.category === activeCategory);

  const selected = activeLessonId ? numbered.find(n => n.lesson.id === activeLessonId) : null;
  const selectedLesson = selected ? selected.lesson : null;

  return `
  <div class="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-6 text-on-surface font-body-md">
    <!-- Header -->
    <div class="flex justify-between items-start flex-wrap gap-4">
      <div class="flex flex-col gap-1">
        <h1 class="font-headline-lg text-headline-lg font-bold text-on-surface tracking-tight">Learn the basics</h1>
        <p class="font-body-md text-body-md text-on-surface-variant">
          ${allLessons.length} short lessons, each with the same example in C, C++, Java and Python.
        </p>
      </div>

      <!-- Top Right Progress Capsule -->
      <div class="bg-surface-container-low border border-outline-variant px-4 py-2.5 rounded-xl flex items-center gap-3.5">
        <div class="w-10 h-10 rounded-full border-2 border-primary flex items-center justify-center font-code-sm font-bold text-primary bg-primary/5">
          ${progressPct}%
        </div>
        <div class="flex flex-col">
          <span class="font-label-md text-label-md font-semibold text-on-surface">${completedCount} of ${allLessons.length} Completed</span>
          <span class="font-label-sm text-label-sm text-primary font-medium">+${LESSON_XP} XP per lesson, +${LESSON_CHECK_BONUS} for a correct micro-check</span>
        </div>
      </div>
    </div>

    <!-- Category Filter Tabs (Pill Style) -->
    <div class="flex items-center gap-2 overflow-x-auto pb-1" id="learn-category-pills">
      ${CATEGORY_FILTERS.map(filter => {
        const isActive = activeCategory === filter.id;
        return `
          <button
            class="px-4 py-1.5 rounded-full font-code-md text-code-md transition-all cursor-pointer whitespace-nowrap ${
              isActive
                ? 'bg-primary text-on-primary font-semibold shadow-[0_0_12px_-2px_rgba(78,222,163,0.35)]'
                : 'bg-surface-container-low border border-outline-variant text-on-surface-variant hover:text-on-surface hover:border-outline'
            }"
            data-cat="${filter.id}"
          >
            ${filter.label}
          </button>
        `;
      }).join('')}
    </div>

    <!-- Lessons Grid -->
    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" id="lessons-grid">
      ${filteredLessons.map(({ lesson: l, number }) => {
        const completed = hasCompletedLesson(l.id);
        return `
          <article class="bg-surface-container-low border border-outline-variant rounded-xl p-5 flex flex-col justify-between hover:border-primary/50 transition-all duration-200 group">
            <div>
              <div class="flex justify-between items-center text-xs text-outline mb-3 font-code-sm">
                <span class="bg-surface-container px-2 py-0.5 rounded border border-outline-variant">
                  ${CATEGORY_TAGS[l.category] || l.category}
                </span>
                <span class="flex items-center gap-1">
                  ${icon('timer', { size: 13 })}
                  <span>${l.minutes || 4} min</span>
                </span>
              </div>

              <h3 class="font-headline-md text-body-lg font-bold text-on-surface group-hover:text-primary transition-colors">
                ${number}. ${escapeHtml(l.title)}
              </h3>

              <p class="font-body-sm text-body-sm text-on-surface-variant mt-2 leading-relaxed">
                ${escapeHtml(l.summary || '')}
              </p>
            </div>

            <div class="mt-6 pt-4 border-t border-outline-variant/60 flex items-center justify-between font-label-md">
              <span class="flex items-center gap-1.5 text-xs ${completed ? 'text-primary font-medium' : 'text-outline'}">
                <span class="w-2 h-2 rounded-full ${completed ? 'bg-primary' : 'bg-outline'} inline-block"></span>
                <span>${completed ? 'Completed' : 'Not started'}</span>
              </span>

              <button
                class="bg-transparent border-none text-primary hover:text-primary-fixed font-semibold flex items-center gap-1 cursor-pointer p-0 text-sm group-hover:translate-x-0.5 transition-transform btn-open-lesson"
                data-lesson-id="${l.id}"
              >
                <span>${completed ? 'Review' : 'Start'}</span>
                <span>&rarr;</span>
              </button>
            </div>
          </article>
        `;
      }).join('')}
    </div>

    <!-- Interactive Lesson Modal -->
    ${selectedLesson ? renderLessonModal(selectedLesson, selected.number) : ''}
  </div>
  `;
}

function lessonExampleHtml(lesson) {
  const ex = lesson.languageExamples;
  if (!ex) {
    return `<div class="bg-surface-container-lowest border border-outline-variant rounded-lg p-3 font-code-sm">
      <div class="text-xs text-outline mb-1 font-semibold">Practical Example:</div>
      <pre class="m-0 text-primary overflow-x-auto text-xs leading-relaxed">${escapeHtml(lesson.exampleCode || '')}</pre></div>`;
  }
  const track = getTrack();
  const active = track === 'all' ? 'c' : track;
  const tabs = LESSON_LANGUAGES.map(l => `<button type="button" role="tab" aria-selected="${l.id === active}" data-lesson-lang="${l.id}"
      class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold cursor-pointer border ${l.id === active ? 'bg-primary text-on-primary border-primary' : 'bg-surface-container border-outline-variant text-on-surface-variant hover:text-on-surface'}">${langIcon(l.id, { size: 13 })}${l.label}</button>`).join('');
  return `<div class="bg-surface-container-lowest border border-outline-variant rounded-lg p-3 font-code-sm">
      <div class="flex items-center justify-between flex-wrap gap-2 mb-2">
        <div class="text-xs text-outline font-semibold">Practical Example</div>
        <div class="flex gap-1.5" role="tablist" aria-label="Example language">${tabs}</div>
      </div>
      <pre class="m-0 text-primary overflow-x-auto text-xs leading-relaxed" id="lesson-example-code">${escapeHtml(ex[active] || lesson.exampleCode || '')}</pre>
    </div>`;
}

function renderLessonModal(lesson, number) {
  const done = hasCompletedLesson(lesson.id);
  const check = lesson.check;
  const ex = lesson.exercise;
  return `
      <div class="fixed inset-0 bg-black/75 backdrop-blur-sm z-[1000] flex items-center justify-center p-4" id="lesson-modal-overlay">
        <div class="bg-surface-container-low border border-outline-variant rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl flex flex-col">
          <!-- Modal Header -->
          <div class="p-5 border-b border-outline-variant flex justify-between items-center bg-surface-container-low sticky top-0 z-10">
            <div>
              <span class="font-label-sm text-label-sm text-primary font-semibold">Lesson ${number} of ${getAllLessons().length}</span>
              <h2 class="font-headline-md text-headline-md font-bold text-on-surface mt-0.5">${escapeHtml(lesson.title)}</h2>
            </div>
            <button class="text-outline hover:text-on-surface text-xl p-1 cursor-pointer bg-transparent border-none" id="btn-close-lesson" aria-label="Close lesson">${icon('x', { size: 20 })}</button>
          </div>

          <!-- Modal Body -->
          <div class="p-6 flex flex-col gap-4 font-body-md text-on-surface">
            <div>
              <h4 class="font-label-md text-label-md text-outline uppercase font-semibold mb-1">Core Concept:</h4>
              <div class="leading-relaxed text-sm text-on-surface-variant">${formatLessonText(lesson.concept || lesson.summary)}</div>
            </div>

            <!-- Code Sample -->
            ${lessonExampleHtml(lesson)}

            <!-- Common Trap -->
            <div class="bg-surface-container p-3.5 rounded-lg border border-secondary/30">
              <div class="font-semibold text-secondary text-xs uppercase flex items-center gap-1 mb-1">
                ${icon('triangle-alert', { size: 15 })}
                <span>Common Traps &amp; Defects:</span>
              </div>
              <ul class="text-xs text-on-surface-variant m-0 pl-4 list-disc leading-relaxed flex flex-col gap-1">
                ${(lesson.commonMistakes || []).map(m => `<li>${formatInline(m)}</li>`).join('')}
              </ul>
            </div>

            <!-- Fix-it practice -->
            ${ex ? `
            <div class="bg-surface-container p-4 rounded-lg border border-outline-variant flex flex-col gap-2.5">
              <div class="font-label-sm text-label-sm text-primary uppercase font-bold">Try It: Fix the Code</div>
              <p class="text-sm m-0">${formatInline(ex.prompt)}</p>
              <textarea id="lesson-exercise-input" spellcheck="false" autocomplete="off" autocapitalize="off" rows="${Math.min(6, Math.max(2, String(ex.initialCode || '').split('\n').length + 1))}"
                class="w-full bg-surface-container-lowest border border-outline-variant rounded p-2.5 font-code-sm text-xs text-on-surface outline-none focus:border-primary resize-y">${escapeHtml(ex.initialCode || '')}</textarea>
              <div class="flex items-center gap-2 flex-wrap">
                <button class="px-3 py-1.5 bg-surface-container-high border border-outline-variant rounded text-xs font-semibold text-on-surface cursor-pointer hover:border-primary" id="btn-exercise-check">Check</button>
                <button class="px-3 py-1.5 bg-transparent border border-outline-variant rounded text-xs text-on-surface-variant cursor-pointer hover:text-on-surface" id="btn-exercise-hint">Show hint</button>
                <span class="text-xs" id="exercise-feedback" role="status"></span>
              </div>
            </div>` : ''}

            <!-- Micro-check -->
            ${check ? `
            <div class="bg-surface-container p-4 rounded-lg border border-outline-variant flex flex-col gap-2.5">
              <div class="font-label-sm text-label-sm text-primary uppercase font-bold">Micro-Check (+${LESSON_CHECK_BONUS} XP bonus if you get it on the first try):</div>
              <p class="text-sm m-0">${formatInline(check.question)}</p>
              <div class="flex flex-col gap-2 mt-1" id="exercise-options">
                ${check.options.map((opt, idx) => `
                  <button class="ex-opt-btn p-2.5 bg-surface-container-low hover:bg-surface-container-high border border-outline-variant rounded text-left text-xs text-on-surface cursor-pointer" data-idx="${idx}">
                    ${formatInline(opt)}
                  </button>
                `).join('')}
              </div>
              <div class="text-xs text-on-surface-variant" id="check-explanation" role="status"></div>
            </div>` : ''}
            ${feedbackBarHtml({ id: lesson.id, title: lesson.title, module: 'learn', language: '' })}
          </div>

          <!-- Modal Footer -->
          <div class="p-4 border-t border-outline-variant flex justify-between items-center bg-surface-container-low sticky bottom-0">
            <span class="font-label-sm text-label-sm text-primary" id="lesson-reward-label">${done ? 'Already completed' : `+${LESSON_XP} XP`}</span>
            <button class="px-5 py-2 bg-primary hover:bg-primary-container text-on-primary font-label-md font-bold rounded cursor-pointer disabled:opacity-60 disabled:cursor-default" id="btn-complete-lesson-action" ${done ? 'disabled' : ''}>
              ${done ? 'Completed' : `Mark complete (+${LESSON_XP} XP)`}
            </button>
          </div>
        </div>
      </div>
  `;
}

/** Inline-only variant of formatLessonText: `code` and **bold**, no block elements. */
function formatInline(text) {
  return escapeHtml(String(text || ''))
    .replace(/`([^`]+)`/g, '<code class="px-1 py-0.5 rounded bg-surface-container-lowest border border-outline-variant font-code-sm text-primary">$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
}

export function init(params) {
  const pills = document.getElementById('learn-category-pills');
  if (pills) {
    pills.querySelectorAll('button').forEach(btn => {
      btn.addEventListener('click', (e) => {
        activeCategory = e.currentTarget.getAttribute('data-cat');
        refresh();
      });
    });
  }

  // Open Lesson Buttons
  document.querySelectorAll('.btn-open-lesson').forEach(btn => {
    btn.addEventListener('click', (e) => {
      activeLessonId = e.currentTarget.getAttribute('data-lesson-id');
      refresh();
    });
  });

  // Example language tabs: switch the snippet and remember the choice as the learner's language track
  document.querySelectorAll('[data-lesson-lang]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      setTrack(e.currentTarget.getAttribute('data-lesson-lang'));
      refresh();
    });
  });

  // Close Lesson
  const closeBtn = document.getElementById('btn-close-lesson');
  const overlay = document.getElementById('lesson-modal-overlay');
  if (closeBtn) {
    closeBtn.addEventListener('click', () => {
      activeLessonId = null;
      refresh();
    });
  }
  if (overlay) {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        activeLessonId = null;
        refresh();
      }
    });
  }

  const lesson = activeLessonId ? getLessonById(activeLessonId) : null;

  // Complete Lesson: +LESSON_XP, plus the micro-check bonus when the first answer was right
  const completeBtn = document.getElementById('btn-complete-lesson-action');
  if (completeBtn && lesson) {
    completeBtn.addEventListener('click', () => {
      const result = completeLesson(lesson.id, checkFirstTry[lesson.id] === true);
      if (result.firstTime) {
        const bonusText = result.bonus ? ` (${LESSON_XP} + ${result.bonus} micro-check bonus)` : '';
        showToast(`Lesson mastered! +${result.xpEarned} XP added${bonusText}.`, 'success');
      }
      activeLessonId = null;
      refresh();
    });
  }

  // Fix-it exercise
  const exInput = document.getElementById('lesson-exercise-input');
  const exFeedback = document.getElementById('exercise-feedback');
  const exCheckBtn = document.getElementById('btn-exercise-check');
  const exHintBtn = document.getElementById('btn-exercise-hint');
  if (exInput && exCheckBtn && lesson) {
    exCheckBtn.addEventListener('click', () => {
      const fixed = isExerciseCorrect(lesson, exInput.value);
      recordAttempt({ id: lesson.id, title: lesson.title, module: 'learn', language: '' }, fixed);
      if (fixed) {
        exFeedback.textContent = 'Correct.';
        exFeedback.className = 'text-xs text-primary font-semibold';
      } else {
        exFeedback.textContent = 'Not quite. Re-read the concept or open the hint.';
        exFeedback.className = 'text-xs text-error';
      }
    });
    exHintBtn.addEventListener('click', () => {
      exFeedback.textContent = 'Hint: ' + lesson.exercise.hint;
      exFeedback.className = 'text-xs text-on-surface-variant';
    });
  }

  // Micro-check options
  const exOpts = document.getElementById('exercise-options');
  const explanation = document.getElementById('check-explanation');
  const rewardLabel = document.getElementById('lesson-reward-label');
  const completeLabelBtn = document.getElementById('btn-complete-lesson-action');
  if (exOpts && lesson && lesson.check) {
    exOpts.querySelectorAll('.ex-opt-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const idx = parseInt(e.currentTarget.getAttribute('data-idx'), 10);
        const isCorrect = idx === lesson.check.correctIndex;
        recordAttempt({ id: lesson.id, title: lesson.title, module: 'learn', language: '' }, isCorrect);
        if (checkFirstTry[lesson.id] === undefined) checkFirstTry[lesson.id] = isCorrect;
        if (isCorrect) {
          e.currentTarget.classList.add('border-primary', 'text-primary');
          explanation.textContent = lesson.check.explanation;
          const bonus = checkFirstTry[lesson.id] === true && !hasCompletedLesson(lesson.id);
          if (bonus && rewardLabel && completeLabelBtn) {
            rewardLabel.textContent = `+${LESSON_XP + LESSON_CHECK_BONUS} XP`;
            completeLabelBtn.textContent = `Mark complete (+${LESSON_XP + LESSON_CHECK_BONUS} XP)`;
          }
          showToast(bonus ? `Correct on the first try! +${LESSON_CHECK_BONUS} XP bonus unlocked.` : 'Correct!', 'success');
        } else {
          e.currentTarget.classList.add('border-error', 'text-error');
          showToast('Not quite. Re-read the concept above and try again.', 'error');
        }
      });
    });
  }

  function refresh() {
    const mainEl = document.querySelector('main');
    if (mainEl) {
      mainEl.innerHTML = render(params);
      init(params);
    }
  }
}

export function cleanup() {
  activeLessonId = null;
  checkFirstTry = {};
}
