// learn.js — Module 2: Learn the Basics (Pixel-Matched to Image 5)
import { getAllLessons, getLessonById } from '../data/lessons.js';
import { getPlayer, completeLesson, hasCompletedLesson } from '../game/player.js';
import { escapeHtml, showToast } from '../utils/helpers.js';

let activeCategory = 'all';
let activeLessonId = null;

const CATEGORY_FILTERS = [
  { id: 'all', label: 'All Topics' },
  { id: 'fundamentals', label: 'Fundamentals' },
  { id: 'control-flow', label: 'Control Flow' },
  { id: 'data-structures', label: 'Data Structures' },
  { id: 'pointers-memory', label: 'Pointers & Memory' },
  { id: 'oop-architecture', label: 'OOP & Architecture' }
];

export function render(params) {
  const allLessons = getAllLessons();
  const player = getPlayer();
  const completedCount = player.completedLessons ? player.completedLessons.length : 0;
  const progressPct = Math.round((completedCount / (allLessons.length || 12)) * 100);

  const filteredLessons = activeCategory === 'all'
    ? allLessons
    : allLessons.filter(l => {
        if (activeCategory === 'fundamentals') return l.category === 'basics' || l.category === 'functions';
        if (activeCategory === 'control-flow') return l.category === 'conditions' || l.category === 'loops';
        if (activeCategory === 'data-structures') return l.category === 'arrays' || l.category === 'strings' || l.category === 'dsa';
        if (activeCategory === 'pointers-memory') return l.category === 'pointers' || l.category === 'memory';
        if (activeCategory === 'oop-architecture') return l.category === 'oop';
        return true;
      });

  const selectedLesson = activeLessonId ? getLessonById(activeLessonId) : null;

  return `
  <div class="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-6 text-on-surface font-body-md">
    <!-- Header -->
    <div class="flex justify-between items-start flex-wrap gap-4">
      <div class="flex flex-col gap-1">
        <h1 class="font-headline-lg text-headline-lg font-bold text-on-surface tracking-tight">Learn the Basics</h1>
        <p class="font-body-md text-body-md text-on-surface-variant">
          Bite-sized 2–5 minute interactive lessons covering essential syntax, memory, and algorithms.
        </p>
      </div>

      <!-- Top Right Progress Capsule -->
      <div class="bg-surface-container-low border border-outline-variant px-4 py-2.5 rounded-xl flex items-center gap-3.5">
        <div class="w-10 h-10 rounded-full border-2 border-primary flex items-center justify-center font-code-sm font-bold text-primary bg-primary/5">
          ${progressPct}%
        </div>
        <div class="flex flex-col">
          <span class="font-label-md text-label-md font-semibold text-on-surface">${completedCount} of ${allLessons.length} Completed</span>
          <span class="font-label-sm text-label-sm text-primary font-medium">Earn +50 XP per lesson</span>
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

    <!-- 3x3 Lessons Grid matching Image 5 -->
    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" id="lessons-grid">
      ${filteredLessons.map((l, idx) => {
        const completed = hasCompletedLesson(l.id);
        const duration = l.estimatedMinutes || (3 + (idx % 3));
        const categoryTag = l.category === 'basics' ? 'basics' 
          : (l.category === 'conditions' || l.category === 'loops' ? 'control-flow'
          : (l.category === 'pointers' || l.category === 'memory' ? 'pointers & memory'
          : (l.category === 'arrays' || l.category === 'strings' ? 'data-structures' : 'fundamentals')));

        return `
          <article class="bg-surface-container-low border border-outline-variant rounded-xl p-5 flex flex-col justify-between hover:border-primary/50 transition-all duration-200 group">
            <div>
              <div class="flex justify-between items-center text-xs text-outline mb-3 font-code-sm">
                <span class="bg-surface-container px-2 py-0.5 rounded border border-outline-variant">
                  ${categoryTag}
                </span>
                <span class="flex items-center gap-1">
                  <span class="material-symbols-outlined text-xs">timer</span>
                  <span>${duration} min</span>
                </span>
              </div>

              <h3 class="font-headline-md text-body-lg font-bold text-on-surface group-hover:text-primary transition-colors">
                ${l.order || (idx + 1)}. ${escapeHtml(l.title)}
              </h3>

              <p class="font-body-sm text-body-sm text-on-surface-variant mt-2 leading-relaxed">
                ${escapeHtml(l.summary || l.description || '')}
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

    <!-- Interactive Lesson Modal (When Lesson is Clicked) -->
    ${selectedLesson ? `
      <div class="fixed inset-0 bg-black/75 backdrop-blur-sm z-[1000] flex items-center justify-center p-4" id="lesson-modal-overlay">
        <div class="bg-surface-container-low border border-outline-variant rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl flex flex-col">
          <!-- Modal Header -->
          <div class="p-5 border-b border-outline-variant flex justify-between items-center bg-surface-container-low sticky top-0 z-10">
            <div>
              <span class="font-label-sm text-label-sm text-primary uppercase font-bold tracking-wider">Lesson ${selectedLesson.order || 1}</span>
              <h2 class="font-headline-md text-headline-md font-bold text-on-surface mt-0.5">${escapeHtml(selectedLesson.title)}</h2>
            </div>
            <button class="text-outline hover:text-on-surface text-xl p-1 cursor-pointer bg-transparent border-none" id="btn-close-lesson">✕</button>
          </div>

          <!-- Modal Body -->
          <div class="p-6 flex flex-col gap-4 font-body-md text-on-surface">
            <div>
              <h4 class="font-label-md text-label-md text-outline uppercase font-semibold mb-1">Core Concept:</h4>
              <p class="leading-relaxed">${escapeHtml(selectedLesson.concept || selectedLesson.summary)}</p>
            </div>

            <!-- Code Sample -->
            <div class="bg-surface-container-lowest border border-outline-variant rounded-lg p-3 font-code-sm">
              <div class="text-xs text-outline mb-1 font-semibold">Practical Example:</div>
              <pre class="m-0 text-primary overflow-x-auto">${escapeHtml(selectedLesson.exampleCode || '')}</pre>
            </div>

            <!-- Common Trap -->
            <div class="bg-surface-container p-3.5 rounded-lg border border-secondary/30">
              <div class="font-semibold text-secondary text-xs uppercase flex items-center gap-1 mb-1">
                <span class="material-symbols-outlined text-sm">warning</span>
                <span>Common Trap & Defect:</span>
              </div>
              <p class="text-xs text-on-surface-variant m-0 leading-relaxed">${escapeHtml(selectedLesson.commonTrap || '')}</p>
            </div>

            <!-- Interactive Micro-Exercise -->
            <div class="bg-surface-container p-4 rounded-lg border border-outline-variant flex flex-col gap-2.5">
              <div class="font-label-sm text-label-sm text-primary uppercase font-bold">Micro-Check Exercise (+50 XP):</div>
              <p class="text-sm m-0">${escapeHtml(selectedLesson.exercise ? selectedLesson.exercise.question : 'Verify you understand the concept.')}</p>

              ${selectedLesson.exercise && selectedLesson.exercise.options ? `
                <div class="flex flex-col gap-2 mt-1" id="exercise-options">
                  ${selectedLesson.exercise.options.map((opt, idx) => `
                    <button class="ex-opt-btn p-2.5 bg-surface-container-low hover:bg-surface-container-high border border-outline-variant rounded text-left text-xs text-on-surface cursor-pointer" data-idx="${idx}">
                      ${escapeHtml(opt)}
                    </button>
                  `).join('')}
                </div>
              ` : ''}
            </div>
          </div>

          <!-- Modal Footer -->
          <div class="p-4 border-t border-outline-variant flex justify-between items-center bg-surface-container-low">
            <span class="font-label-sm text-label-sm text-primary">+50 XP Award</span>
            <button class="px-5 py-2 bg-primary hover:bg-primary-container text-on-primary font-label-md font-bold rounded cursor-pointer" id="btn-complete-lesson-action">
              Mark Complete (+50 XP)
            </button>
          </div>
        </div>
      </div>
    ` : ''}
  </div>
  `;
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

  // Complete Lesson
  const completeBtn = document.getElementById('btn-complete-lesson-action');
  if (completeBtn && activeLessonId) {
    completeBtn.addEventListener('click', () => {
      completeLesson(activeLessonId);
      showToast('Lesson mastered! +50 XP added.', 'success');
      activeLessonId = null;
      refresh();
    });
  }

  // Exercise options
  const exOpts = document.getElementById('exercise-options');
  if (exOpts && activeLessonId) {
    const lesson = getLessonById(activeLessonId);
    exOpts.querySelectorAll('.ex-opt-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const idx = parseInt(e.currentTarget.getAttribute('data-idx'), 10);
        const isCorrect = lesson && lesson.exercise && idx === lesson.exercise.correctIndex;
        if (isCorrect) {
          e.currentTarget.classList.add('border-primary', 'text-primary');
          showToast('Correct! Great job.', 'success');
        } else {
          e.currentTarget.classList.add('border-error', 'text-error');
          showToast('Review the concept explanation above and try again.', 'error');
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
}
