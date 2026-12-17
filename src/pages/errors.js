// errors.js — Module 3: Why Did It Fail? (Error Academy & Compilation Diagnostic Lab)
import { getAllErrors, getErrorsByCategory, errorCategories } from '../data/errors-data.js';
import { simulateExecution } from '../game/compiler-simulator.js';
import { escapeHtml } from '../utils/helpers.js';
import { TRACKS, getTrack, setTrack } from '../utils/track.js';
import { feedbackBarHtml } from '../game/feedback.js';
import { completeErrorCase, hasCompletedErrorCase } from '../game/player.js';
import { errorCaseXp } from '../game/xp-ladder.js';
import { showToast } from '../utils/helpers.js';
import { icon, langIcon } from '../utils/icons.js';

let selectedCategory = 'all';
let searchQuery = '';
let activeTestErrorId = null;

export function render(params) {
  const allErrors = getAllErrors();
  const track = getTrack();
  let errors = getErrorsByCategory(selectedCategory).filter(e => track === 'all' || e.language === track);

  if (searchQuery.trim()) {
    const q = searchQuery.toLowerCase();
    errors = errors.filter(e => 
      e.title.toLowerCase().includes(q) || 
      e.meaning.toLowerCase().includes(q) || 
      e.category.toLowerCase().includes(q)
    );
  }

  return `
  <style>
    .errors-page {
      max-width: 1100px;
      margin: 0 auto;
      padding: 1.5rem;
      color: var(--text-primary);
    }

    .errors-header {
      margin-bottom: 2rem;
    }

    .errors-header h1 {
      font-size: 1.6rem;
      font-weight: 700;
      color: var(--text-heading);
      margin-bottom: 0.35rem;
      letter-spacing: -0.02em;
    }

    .errors-header p {
      color: var(--text-secondary);
      font-size: 0.9rem;
      margin: 0;
    }

    .errors-controls {
      display: flex;
      gap: 1rem;
      margin-bottom: 1.5rem;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
    }

    .category-tabs {
      display: flex;
      gap: 0.4rem;
      overflow-x: auto;
      padding-bottom: 0.25rem;
    }

    .cat-tab {
      padding: 0.4rem 0.8rem;
      background: var(--bg-card);
      border: 1px solid var(--border-color);
      border-radius: var(--radius-sm);
      color: var(--text-secondary);
      font-size: 0.82rem;
      cursor: pointer;
      white-space: nowrap;
      transition: all 0.15s ease;
      font-family: var(--font-body);
    }

    .cat-tab:hover {
      background: var(--bg-tertiary);
      color: var(--text-primary);
    }

    .cat-tab.active {
      background: var(--bg-tertiary);
      border-color: var(--bd-58a6ff);
      color: var(--tx-ffffff);
      font-weight: 600;
    }

    .search-input {
      padding: 0.45rem 0.85rem;
      background: var(--bg-0d1117);
      border: 1px solid var(--border-color);
      border-radius: var(--radius-sm);
      color: var(--tx-e6edf3);
      font-size: 0.85rem;
      min-width: 240px;
      outline: none;
    }
    .search-input:focus { border-color: var(--bd-58a6ff); }

    .error-card {
      background: var(--bg-card);
      border: 1px solid var(--border-color);
      border-radius: var(--radius-md);
      padding: 1.5rem;
      margin-bottom: 1.5rem;
      transition: border-color 0.15s ease;
    }

    .error-card:hover {
      border-color: var(--bd-484f58);
    }

    .error-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 0.75rem;
      flex-wrap: wrap;
      gap: 0.5rem;
    }

    .error-badges {
      display: flex;
      gap: 0.5rem;
      align-items: center;
    }

    .badge-cat {
      font-family: var(--font-code);
      font-size: 0.72rem;
      padding: 0.15rem 0.5rem;
      border-radius: 4px;
      background: var(--bg-tertiary);
      color: var(--text-secondary);
      border: 1px solid var(--border-color);
    }

    .badge-severity {
      font-family: var(--font-code);
      font-size: 0.72rem;
      padding: 0.15rem 0.5rem;
      border-radius: 4px;
      background: rgba(var(--rgb-f85149), 0.1);
      color: var(--tx-f85149);
      border: 1px solid rgba(var(--rgb-f85149), 0.3);
    }

    .error-title {
      font-size: 1.15rem;
      font-weight: 700;
      color: var(--text-heading);
      margin: 0 0 0.5rem 0;
      letter-spacing: -0.01em;
    }

    .error-meaning {
      font-size: 0.9rem;
      color: var(--text-primary);
      line-height: 1.5;
      margin-bottom: 0.75rem;
    }

    .error-why {
      font-size: 0.85rem;
      color: var(--text-secondary);
      line-height: 1.55;
      margin-bottom: 1.25rem;
      background: var(--bg-tertiary);
      padding: 0.75rem 1rem;
      border-radius: var(--radius-sm);
      border-left: 3px solid var(--bd-58a6ff);
    }

    .code-comparison-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1rem;
      margin-bottom: 1.25rem;
    }

    @media (max-width: 768px) {
      .code-comparison-grid { grid-template-columns: 1fr; }
    }

    .snippet-box {
      border-radius: var(--radius-sm);
      overflow: hidden;
      border: 1px solid var(--border-color);
      background: var(--bg-0d1117);
    }

    .snippet-header {
      padding: 0.4rem 0.75rem;
      font-size: 0.75rem;
      font-family: var(--font-code);
      font-weight: 600;
      display: flex;
      justify-content: space-between;
      border-bottom: 1px solid var(--border-color);
    }

    .header-broken { background: rgba(var(--rgb-f85149), 0.1); color: var(--tx-f85149); }
    .header-fixed  { background: rgba(var(--rgb-3fb950), 0.1); color: var(--tx-3fb950); }

    .snippet-code {
      padding: 0.85rem;
      font-family: var(--font-code);
      font-size: 0.82rem;
      line-height: 1.45;
      color: var(--tx-e6edf3);
      white-space: pre-wrap;
      overflow-x: auto;
    }

    .compiler-trace-box {
      background: var(--bg-0a0c10);
      border: 1px solid var(--bd-30363d);
      border-radius: var(--radius-sm);
      padding: 0.75rem 1rem;
      font-family: var(--font-code);
      font-size: 0.78rem;
      color: var(--tx-ff7b72);
      white-space: pre-wrap;
      margin-bottom: 1.25rem;
      line-height: 1.4;
    }

    .study-row { margin-top: 1rem; display: flex; align-items: center; gap: 0.75rem; }
    .study-btn { min-height: 2.4rem; padding: 0.4rem 1rem; border-radius: 999px; border: 1px solid var(--accent-primary); background: rgb(var(--brand-rgb) / 0.1); color: var(--text-heading); font: inherit; font-weight: 700; font-size: 0.85rem; cursor: pointer; }
    .study-btn:hover { background: rgb(var(--brand-rgb) / 0.18); }
    .study-done { font-weight: 700; font-size: 0.85rem; color: var(--accent-primary); }
    .prevention-box {
      display: flex;
      align-items: flex-start;
      gap: 0.5rem;
      font-size: 0.82rem;
      color: var(--tx-3fb950);
      background: rgba(var(--rgb-3fb950), 0.08);
      border: 1px solid rgba(var(--rgb-3fb950), 0.25);
      border-radius: var(--radius-sm);
      padding: 0.65rem 0.9rem;
    }
  </style>

  <div class="errors-page">
    <div class="errors-header">
      <h1>Why it failed</h1>
      <p>Real compiler and runtime errors. Each one shows the broken code, the fix and how to avoid it next time.</p>
    </div>

    <!-- Controls -->
    <div class="errors-controls">
      <div class="category-tabs" id="errors-lang-bar" role="group" aria-label="Language">
        ${TRACKS.map(t => `<button class="cat-tab ${track === t.id ? 'active' : ''}" data-track="${t.id}" aria-pressed="${track === t.id}">${langIcon(t.id, { size: 15 })}${escapeHtml(t.id === 'all' ? 'All' : t.label)}</button>`).join('')}
      </div>
      <div class="category-tabs">
        ${errorCategories.map(c => `
          <button class="cat-tab ${selectedCategory === c.id ? 'active' : ''}" data-cat="${c.id}">
            ${escapeHtml(c.name)}
          </button>
        `).join('')}
      </div>
      <input type="text" class="search-input" id="search-errors" placeholder="Search error keyword (e.g. semicolon, pointer)..." value="${escapeHtml(searchQuery)}" autocomplete="off" />
    </div>

    <!-- Error Cards List -->
    <div class="errors-list">
      ${errors.length === 0 ? `
        <div style="text-align: center; padding: 3rem; color: var(--text-muted); background: var(--bg-card); border-radius: var(--radius-md); border: 1px solid var(--border-color);">
          No error records found matching "${escapeHtml(searchQuery)}".
        </div>
      ` : ''}

      ${errors.map(err => `
        <div class="error-card" id="${err.id}">
          <div class="error-top">
            <div class="error-badges">
              <span class="badge-cat">${err.language === 'cpp' ? 'C++' : err.language.toUpperCase()}</span>
              <span class="badge-cat">${err.category}</span>
              <span class="badge-severity">${err.severity}</span>
            </div>
          </div>

          <h2 class="error-title">${escapeHtml(err.title)}</h2>
          <div class="error-meaning">${escapeHtml(err.meaning)}</div>

          <div class="error-why">
            <strong>Why it happens:</strong> ${escapeHtml(err.whyItHappens)}
          </div>

          <!-- Code Comparison -->
          <div class="code-comparison-grid">
            <div class="snippet-box">
              <div class="snippet-header header-broken">
                <span class="with-ico">${icon('circle-x', { size: 15 })}Broken</span>
              </div>
              <pre class="snippet-code">${escapeHtml(err.brokenCode)}</pre>
            </div>

            <div class="snippet-box">
              <div class="snippet-header header-fixed">
                <span class="with-ico">${icon('circle-check', { size: 15 })}Fixed</span>
              </div>
              <pre class="snippet-code">${escapeHtml(err.fixedCode)}</pre>
            </div>
          </div>

          <!-- Compiler Diagnostic -->
          <div style="font-size: 0.78rem; font-weight: 600; color: var(--text-muted); margin-bottom: 0.35rem; font-family: var(--font-body);">
            What the compiler or runtime says
          </div>
          <pre class="compiler-trace-box">${escapeHtml(err.compilerMessage)}</pre>

          <!-- Prevention Tip -->
          <div class="prevention-box">
            ${icon('lightbulb', { size: 18, cls: 'prev-ico' })}
            <div><strong>Avoid it:</strong> ${escapeHtml(err.preventionTip)}</div>
          </div>
          <div class="study-row">
            ${hasCompletedErrorCase(err.id)
              ? `<span class="study-done">${icon('circle-check', { size: 15 })}Studied</span>`
              : `<button type="button" class="study-btn" data-study="${escapeHtml(err.id)}">${icon('check', { size: 15, stroke: 2.2 })}Got it (+${errorCaseXp(err.severity)} XP)</button>`}
          </div>
          ${feedbackBarHtml({ id: err.id, title: err.title, module: 'errors', language: err.language })}
        </div>
      `).join('')}
    </div>
  </div>
  `;
}

export function init(params) {
  // "I understand this case": pays the case's ladder XP once (20-30 by severity)
  document.querySelectorAll('[data-study]').forEach(btn => {
    btn.addEventListener('click', () => {
      const err = getAllErrors().find(e => e.id === btn.dataset.study);
      if (!err) return;
      const r = completeErrorCase(err.id, errorCaseXp(err.severity));
      btn.outerHTML = `<span class="study-done">${icon('circle-check', { size: 15 })}Studied</span>`;
      showToast(r.firstTime ? `Case studied: +${r.xpEarned} XP` : 'Already studied.', r.firstTime ? 'success' : 'info');
    });
  });

  document.querySelectorAll('#errors-lang-bar [data-track]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      setTrack(e.currentTarget.getAttribute('data-track'));
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
  });
  // Category tabs
  document.querySelectorAll('.cat-tab').forEach(btn => {
    btn.addEventListener('click', (e) => {
      selectedCategory = e.currentTarget.getAttribute('data-cat');
      window.location.hash = '#/errors';
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
  });

  // Search input
  const searchEl = document.getElementById('search-errors');
  if (searchEl) {
    searchEl.addEventListener('input', (e) => {
      searchQuery = e.target.value;
      const list = document.querySelector('.errors-list');
      // Live search without full reload
      const allCards = document.querySelectorAll('.error-card');
      const q = searchQuery.toLowerCase().trim();
      allCards.forEach(card => {
        const text = card.innerText.toLowerCase();
        card.style.display = text.includes(q) ? 'block' : 'none';
      });
    });
  }
}
