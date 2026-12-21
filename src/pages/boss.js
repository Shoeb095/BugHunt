// boss.js — Module 5: Boss Battles. Twenty multi-layered encounters (5 each for C, C++, Java, Python).
// The page never points at a line: each bug is shown only as a failing-test symptom, and a bug's test turns green
// when the player's code actually repairs it. The full solution can be bought for 100 XP (see viewBossSolution).
import { getAllBossBattles, getBossById, getBossesByLanguage, BOSS_LANGUAGES, BOSS_FILE_NAMES, BOSS_SOLUTION_PENALTY_XP } from '../data/boss-data.js';
import { bugVariants } from '../data/boss-builder.js';
import { getPlayer, completeBoss, hasCompletedBoss, hasViewedBossSolution, viewBossSolution } from '../game/player.js';
import { bugFixStates, verifySubmission } from '../game/verifier.js';
import { escapeHtml, showToast } from '../utils/helpers.js';
import { highlightCode } from '../utils/syntax.js';
import { getTrack, setTrack } from '../utils/track.js';
import { orderByRank, shuffleButtonHtml } from '../game/order.js';
import { feedbackBarHtml, recordAttempt } from '../game/feedback.js';
import { icon, bossIcon, langIcon } from '../utils/icons.js';

/** Label of the solution button: reference (boss beaten), unlocked (paid for) or the offer. */
function solutionLabel(state) {
  if (state === 'reference') return `${icon('book-open', { size: 15 })}Reference solution`;
  if (state === 'unlocked') return `${icon('book-open', { size: 15 })}Solution unlocked`;
  return `${icon('lightbulb', { size: 15 })}Show solution (−${BOSS_SOLUTION_PENALTY_XP} XP)`;
}

let currentBossId = 'boss-c-inventory';
let languageFilter = 'all';
const drafts = {}; // per-boss editor text, so switching tabs never loses work
const bossAttempts = {}; // failed submissions per boss id in the current session

const SOLUTION_CONFIRM_TEXT = `Viewing the Boss Solution deducts ${BOSS_SOLUTION_PENALTY_XP} XP from your account and forfeits the victory bounty. Continue?`;

function langInfo(id) {
  return BOSS_LANGUAGES.find(l => l.id === id) || { id, label: id, badge: id };
}

function visibleBosses() {
  // Each language's bosses are authored from first to final encounter: keep that progression and shuffle per account
  // only among bosses at the same stage.
  const stage = boss => getBossesByLanguage(boss.language).indexOf(boss);
  return orderByRank(getBossesByLanguage(languageFilter), 'boss', stage);
}

function selectedBossObject() {
  const list = visibleBosses();
  return getBossById(currentBossId) && list.some(b => b.id === currentBossId) ? getBossById(currentBossId) : list[0];
}

function remainingCount(boss, code) {
  const states = bugFixStates(bugVariants(boss), code);
  return states.filter(ok => !ok).length;
}

function renderTests(boss, states, forceAllPassed = false) {
  return boss.bugs.map((bug, i) => {
    const ok = forceAllPassed || states[i];
    return `
      <li class="boss-test ${ok ? 'pass' : 'fail'}">
        <span class="boss-test-mark">${icon(ok ? 'circle-check' : 'circle-x', { size: 16 })}</span>
        <span><span class="boss-test-id">test ${i + 1}</span> ${escapeHtml(bug.symptom)}</span>
      </li>`;
  }).join('');
}

function renderSolutionPanel(boss, unlockedByWin) {
  return `
    <div class="boss-solution-panel" id="boss-solution-panel">
      <div class="boss-solution-head">
        <strong>${unlockedByWin ? 'Boss Debrief' : 'Boss Solution'}</strong>
        <span>${unlockedByWin ? 'Reference fix and root causes' : 'Solution unlocked: this boss pays no bounty'}</span>
      </div>
      <pre class="boss-solution-code"><code>${highlightCode(boss.correctCode, boss.language)}</code></pre>
      <ol class="boss-solution-bugs">
        ${boss.bugs.map(b => `
          <li><strong>${escapeHtml(b.name)}.</strong> ${escapeHtml(b.explanation)}</li>
        `).join('')}
      </ol>
    </div>`;
}

export function render(params) {
  languageFilter = getTrack();
  const bosses = visibleBosses();
  const selectedBoss = selectedBossObject();
  currentBossId = selectedBoss.id;
  const isDefeated = hasCompletedBoss(selectedBoss.id);
  const viewed = hasViewedBossSolution(selectedBoss.id);
  const code = drafts[selectedBoss.id] != null ? drafts[selectedBoss.id] : selectedBoss.buggyCode;
  const states = bugFixStates(bugVariants(selectedBoss), code);
  const remaining = isDefeated ? 0 : states.filter(ok => !ok).length;
  const total = selectedBoss.maxHp;
  const all = getAllBossBattles();
  const defeatedCount = all.filter(b => hasCompletedBoss(b.id)).length;
  const lang = langInfo(selectedBoss.language);

  return `
  <style>
    .boss-page { max-width: 1250px; margin: 0 auto; padding: 1.5rem; color: var(--text-primary); }
    .boss-header { display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 1.25rem; gap: 1rem; flex-wrap: wrap; }
    .boss-header h1 { font-size: 1.6rem; font-weight: 700; color: var(--text-heading); margin: 0 0 0.25rem 0; letter-spacing: -0.02em; }
    .boss-header p { color: var(--text-secondary); font-size: 0.9rem; margin: 0; max-width: 640px; }
    .boss-progress-pill { font-family: var(--font-code); font-size: 0.8rem; color: var(--text-secondary); border: 1px solid var(--border-color); border-radius: 999px; padding: 0.3rem 0.85rem; background: var(--bg-card); }

    .boss-filters { display: flex; gap: 0.5rem; margin-bottom: 0.9rem; flex-wrap: wrap; }
    .boss-filter { display: inline-flex; align-items: center; gap: 0.4rem; background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 999px; padding: 0.35rem 0.9rem; font-size: 0.82rem; font-family: var(--font-body); color: var(--text-secondary); cursor: pointer; transition: all 0.15s ease; }
    .boss-filter:hover { background: var(--bg-tertiary); color: var(--tx-ffffff); }
    .boss-filter.active { background: var(--bg-tertiary); border-color: var(--bd-58a6ff); color: var(--tx-ffffff); font-weight: 600; }

    .boss-selector { display: flex; gap: 0.65rem; margin-bottom: 1.25rem; overflow-x: auto; padding-bottom: 0.4rem; }
    .boss-tab { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: var(--radius-sm); padding: 0.5rem 0.9rem; display: flex; align-items: center; gap: 0.5rem; cursor: pointer; font-size: 0.85rem; color: var(--text-secondary); transition: all 0.15s ease; white-space: nowrap; }
    .boss-tab:hover { background: var(--bg-tertiary); color: var(--tx-ffffff); }
    .boss-tab.active { background: var(--bg-tertiary); border-color: var(--bd-f85149); color: var(--tx-ffffff); font-weight: 600; }
    .lang-badge { font-family: var(--font-code); font-size: 0.68rem; font-weight: 700; padding: 0.1rem 0.4rem; border-radius: 4px; border: 1px solid var(--border-color); background: var(--bg-0d1117); color: var(--tx-8b949e); letter-spacing: 0.02em; }
    .lang-badge.lang-c { color: var(--tx-79c0ff); border-color: rgba(var(--rgb-79c0ff), 0.35); }
    .lang-badge.lang-cpp { color: var(--tx-d2a8ff); border-color: rgba(var(--rgb-d2a8ff), 0.35); }
    .lang-badge.lang-java { color: var(--tx-ffa657); border-color: rgba(var(--rgb-ffa657), 0.35); }
    .lang-badge.lang-python { color: var(--tx-7ee787); border-color: rgba(var(--rgb-7ee787), 0.35); }

    .boss-arena-card { background: var(--bg-161b22); border: 1px solid var(--border-color); border-radius: var(--radius-md); padding: 1.25rem 1.5rem; margin-bottom: 1.25rem; display: flex; justify-content: space-between; align-items: center; gap: 1.5rem; flex-wrap: wrap; border-left: 4px solid var(--bd-f85149); }
    .boss-identity { display: flex; align-items: center; gap: 1rem; }
    .boss-icon-wrap { width: 52px; height: 52px; border-radius: 8px; background: rgba(var(--rgb-f85149), 0.1); border: 1px solid rgba(var(--rgb-f85149), 0.3); display: flex; align-items: center; justify-content: center; font-size: 1.8rem; }
    .boss-title-wrap h2 { margin: 0; font-size: 1.25rem; font-weight: 700; color: var(--tx-f0f6fc); display: flex; align-items: center; gap: 0.6rem; flex-wrap: wrap; }
    .boss-title-wrap span.sub { font-size: 0.82rem; color: var(--text-secondary); }
    .boss-health-gauge { min-width: 280px; }
    .hp-label-row { display: flex; justify-content: space-between; gap: 1rem; font-size: 0.78rem; font-family: var(--font-code); margin-bottom: 0.35rem; color: var(--text-secondary); }
    .hp-bar-bg { height: 10px; background: var(--bg-0d1117); border: 1px solid var(--border-color); border-radius: 5px; overflow: hidden; }
    .hp-bar-fill { height: 100%; background: var(--bg-f85149); transition: width 0.3s ease; }
    .hp-bar-fill.defeated { background: var(--bg-3fb950); }
    .corrupt-line { margin-top: 0.4rem; font-size: 0.78rem; font-family: var(--font-code); color: var(--tx-f85149); }
    .corrupt-line.clear { color: var(--tx-3fb950); }

    .boss-workspace { display: grid; grid-template-columns: 340px minmax(0, 1fr); gap: 1.25rem; align-items: start; }
    @media (max-width: 920px) { .boss-workspace { grid-template-columns: minmax(0, 1fr); } }

    .briefing-card { min-width: 0; background: var(--bg-card); border: 1px solid var(--border-color); border-radius: var(--radius-md); padding: 1.25rem; display: flex; flex-direction: column; gap: 1rem; }
    .briefing-card h3 { font-size: 0.95rem; font-weight: 600; margin: 0; color: var(--text-heading); }
    .briefing-text { font-size: 0.85rem; color: var(--text-secondary); line-height: 1.55; margin: 0; }
    .boss-section-title { font-size: 0.88rem; font-weight: 650; color: var(--text-heading); margin: 0.25rem 0 0 0; }
    .boss-tests { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 0.4rem; }
    .boss-test { min-width: 0; overflow-wrap: anywhere; display: flex; align-items: flex-start; gap: 0.5rem; padding: 0.5rem 0.6rem; border-radius: var(--radius-sm); background: var(--bg-0d1117); border: 1px solid var(--border-color); font-size: 0.76rem; font-family: var(--font-code); line-height: 1.45; color: var(--tx-e6edf3); }
    .boss-test.fail .boss-test-mark { color: var(--tx-f85149); }
    .boss-test.pass { opacity: 0.7; border-color: rgba(var(--rgb-3fb950), 0.35); }
    .boss-test.pass .boss-test-mark { color: var(--tx-3fb950); }
    .boss-test-id { color: var(--tx-8b949e); margin-right: 0.35rem; }
    .boss-bounty { font-size: 0.8rem; color: var(--text-secondary); background: var(--bg-0d1117); padding: 0.6rem; border-radius: var(--radius-sm); border: 1px solid var(--border-color); }
    .boss-bounty.forfeited { color: var(--tx-f0883e); border-color: rgba(var(--rgb-f0883e), 0.4); }

    .compiler-card { background: var(--bg-0c1017); border: 1px solid var(--border-color); border-radius: var(--radius-lg); overflow: hidden; display: flex; flex-direction: column; min-width: 0; }
    .compiler-toolbar { padding: 0.5rem 1rem; background: var(--bg-181c24); border-bottom: 1px solid var(--border-color); display: flex; justify-content: space-between; align-items: center; font-family: var(--font-code); font-size: 0.8rem; color: var(--text-primary); gap: 1rem; }
    .boss-editor-container { position: relative; width: 100%; height: 520px; background: var(--bg-0c1017); overflow: hidden; }
    .boss-highlight-layer { position: absolute; inset: 0; margin: 0; padding: 1rem; font-family: var(--font-code), 'JetBrains Mono', monospace; font-size: 0.85rem; line-height: 1.5; white-space: pre; overflow: hidden; pointer-events: none; background: transparent; box-sizing: border-box; z-index: 1; color: var(--tx-dfe2ee); tab-size: 4; }
    .boss-highlight-layer code { font-family: inherit; font-size: inherit; line-height: inherit; white-space: pre; }
    .code-editor-area { position: absolute; inset: 0; width: 100%; height: 100%; background: transparent; border: none; color: transparent; caret-color: var(--bd-4edea3); font-family: var(--font-code), 'JetBrains Mono', monospace; font-size: 0.85rem; padding: 1rem; line-height: 1.5; resize: none; outline: none; white-space: pre; overflow: auto; box-sizing: border-box; z-index: 2; tab-size: 4; }
    .code-editor-area::selection { background: rgba(var(--rgb-4edea3), 0.35); color: transparent; }

    .compiler-actions { padding: 0.65rem 1rem; background: var(--bg-181c24); border-top: 1px solid var(--border-color); display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; flex-wrap: wrap; }
    .compiler-actions .left { display: flex; gap: 0.5rem; flex-wrap: wrap; }
    .btn-run-sim, .btn-solution { padding: 0.42rem 0.95rem; background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 999px; color: var(--text-primary); font-size: 0.82rem; font-weight: 600; cursor: pointer; transition: all 0.15s ease; }
    .btn-run-sim:hover { background: var(--bg-tertiary); border-color: var(--text-muted); }
    .btn-solution { color: var(--tx-f0883e); border-color: rgba(var(--rgb-f0883e), 0.45); background: rgba(var(--rgb-f0883e), 0.08); }
    .btn-solution:hover { background: rgba(var(--rgb-f0883e), 0.16); }
    .btn-solution[disabled] { opacity: 0.55; cursor: default; }
    .btn-submit-boss { padding: 0.42rem 1.2rem; background: var(--accent-brand); border: 1px solid var(--accent-brand); border-radius: 999px; color: var(--on-brand); font-size: 0.84rem; font-weight: 650; cursor: pointer; transition: background 0.15s ease, border-color 0.15s ease; }
    .btn-submit-boss:hover { background: var(--accent-brand-strong); border-color: var(--accent-brand-strong); }
    .terminal-output-box { background: var(--bg-06090e); border-top: 1px solid var(--border-color); padding: 0.75rem 1rem; font-family: var(--font-code); font-size: 0.8rem; color: var(--on-surface-variant, var(--tx-bbcabf)); min-height: 100px; max-height: 220px; overflow-y: auto; white-space: pre-wrap; }

    .boss-solution-panel { margin-top: 1.25rem; background: var(--bg-card); border: 1px solid rgba(var(--rgb-f0883e), 0.4); border-radius: var(--radius-md); overflow: hidden; }
    .boss-solution-head { display: flex; justify-content: space-between; gap: 1rem; flex-wrap: wrap; padding: 0.7rem 1rem; background: var(--bg-181c24); border-bottom: 1px solid var(--border-color); font-size: 0.85rem; }
    .boss-solution-head span { color: var(--text-secondary); font-size: 0.78rem; }
    .boss-solution-code { margin: 0; padding: 1rem; font-family: var(--font-code), monospace; font-size: 0.82rem; line-height: 1.5; background: var(--bg-0c1017); color: var(--tx-dfe2ee); overflow: auto; max-height: 460px; white-space: pre; tab-size: 4; }
    .boss-solution-bugs { margin: 0; padding: 1rem 1.25rem 1.1rem 2.2rem; font-size: 0.82rem; line-height: 1.55; color: var(--text-secondary); display: flex; flex-direction: column; gap: 0.5rem; }
    .boss-solution-bugs strong { color: var(--text-heading); }

    .boss-modal-overlay { position: fixed; inset: 0; background: rgba(var(--rgb-010409), 0.78); z-index: 9000; display: flex; align-items: center; justify-content: center; padding: 1rem; }
    .boss-modal { background: var(--bg-card); border: 1px solid var(--border-color); border-radius: var(--radius-lg); max-width: 460px; width: 100%; padding: 1.4rem 1.5rem; box-shadow: var(--shadow-lg); }
    .boss-modal h3 { margin: 0 0 0.6rem 0; font-size: 1.05rem; color: var(--tx-f0f6fc); }
    .boss-modal p { margin: 0 0 1.2rem 0; font-size: 0.9rem; line-height: 1.55; color: var(--text-secondary); }
    .boss-modal-actions { display: flex; justify-content: flex-end; gap: 0.6rem; }
  </style>

  <div class="boss-page">
    <div class="boss-header">
      <div class="boss-header-text">
        <h1>Boss Battles</h1>
        <p>Twenty long programs, five per language, each hiding eight or nine bugs that interact. The tests tell you what breaks, never which line.</p>
      </div>
      <span class="boss-progress-pill" id="boss-progress-pill">${defeatedCount} / ${all.length} bosses defeated</span>
    </div>

    <div class="boss-filters" id="boss-filters">
      ${[{ id: 'all', label: 'All' }, ...BOSS_LANGUAGES].map(l => {
        const count = l.id === 'all' ? all.length : all.filter(b => b.language === l.id).length;
        return `<button class="boss-filter ${languageFilter === l.id ? 'active' : ''}" data-lang="${l.id}">${langIcon(l.id, { size: 15 })}${escapeHtml(l.label)}<span class="boss-filter-n">${count}</span></button>`;
      }).join('')}
      ${shuffleButtonHtml()}
    </div>

    <div class="boss-selector">
      ${bosses.map(b => {
        const done = hasCompletedBoss(b.id);
        const info = langInfo(b.language);
        return `
          <button class="boss-tab ${currentBossId === b.id ? 'active' : ''}" data-id="${b.id}">
            <span class="boss-tab-ico">${bossIcon(b, { size: 16 })}</span>
            <span>${escapeHtml(b.name)}</span>
            <span class="lang-badge lang-${b.language}">${escapeHtml(info.badge)}</span>
            ${done ? `<span class="boss-tab-done">${icon('circle-check', { size: 15 })}</span>` : ''}
          </button>`;
      }).join('')}
    </div>

    <div class="boss-arena-card">
      <div class="boss-identity">
        <div class="boss-icon-wrap">${bossIcon(selectedBoss, { size: 26 })}</div>
        <div class="boss-title-wrap">
          <h2>${escapeHtml(selectedBoss.name)} <span class="lang-badge lang-${selectedBoss.language}">${escapeHtml(lang.badge)}</span></h2>
          <span class="sub">${escapeHtml(selectedBoss.title)} · ${escapeHtml(selectedBoss.zone)} · ${escapeHtml(selectedBoss.subtitle)}</span>
        </div>
      </div>

      <div class="boss-health-gauge">
        <div class="hp-label-row">
          <span>Boss HP</span>
          <span id="boss-hp-text">${isDefeated ? 'Defeated' : `${remaining}/${total} HP`}</span>
        </div>
        <div class="hp-bar-bg">
          <div class="hp-bar-fill ${isDefeated ? 'defeated' : ''}" id="boss-hp-bar" style="width: ${isDefeated ? 100 : (remaining / total) * 100}%"></div>
        </div>
        <div class="corrupt-line ${isDefeated ? 'clear' : ''}" id="boss-corrupt-line">${isDefeated ? 'All bugs fixed' : `${remaining} of ${total} bugs left`}</div>
      </div>
    </div>

    <div class="boss-workspace">
      <div class="briefing-card">
        <h3>Briefing</h3>
        <p class="briefing-text">${escapeHtml(selectedBoss.briefing)}</p>

        <h4 class="boss-section-title">Failing tests</h4>
        <ul class="boss-tests" id="boss-tests">${renderTests(selectedBoss, states, isDefeated)}</ul>

        <div class="boss-bounty ${viewed && !isDefeated ? 'forfeited' : ''}" id="boss-bounty">
          ${viewed && !isDefeated
            ? '<strong>Bounty forfeited:</strong> the solution was viewed, so this boss now pays 0 XP and 0 Coins.'
            : `<strong>Reward:</strong> +${selectedBoss.xpReward} XP, +${selectedBoss.coinReward} coins`}
        </div>
      </div>

      <div class="compiler-card">
        <div class="compiler-toolbar">
          <span>${escapeHtml(BOSS_FILE_NAMES[selectedBoss.language] || 'main')}</span>
          <span>${escapeHtml(lang.label)}</span>
        </div>

        <div class="boss-editor-container">
          <pre class="boss-highlight-layer" id="boss-highlight-layer" aria-hidden="true"><code id="boss-highlight-content">${highlightCode(code, selectedBoss.language)}</code></pre>
          <textarea class="code-editor-area" id="boss-code-editor" spellcheck="false" autocomplete="off" autocapitalize="off" wrap="off">${escapeHtml(code)}</textarea>
        </div>

        <div class="compiler-actions">
          <div class="left">
            <button class="btn-run-sim" id="btn-boss-run">${icon('play', { size: 15 })}Run tests</button>
            <button class="btn-solution" id="btn-boss-solution">${solutionLabel(isDefeated ? 'reference' : (viewed ? 'unlocked' : 'offer'))}</button>
          </div>
          <button class="btn-submit-boss" id="btn-boss-submit">${icon('swords', { size: 16 })}Submit fix</button>
        </div>

        <div class="terminal-output-box" id="boss-terminal">Ready. Run tests shows which behaviours still fail. Submit fix attacks the boss.</div>
      </div>
    </div>

    <div id="boss-solution-slot">${(isDefeated || viewed) ? renderSolutionPanel(selectedBoss, isDefeated) : ''}</div>
    ${feedbackBarHtml({ id: selectedBoss.id, title: selectedBoss.name || selectedBoss.title, module: 'boss', language: selectedBoss.language })}
  </div>
  `;
}

function openSolutionConfirm() {
  return new Promise(resolve => {
    const overlay = document.createElement('div');
    overlay.className = 'boss-modal-overlay';
    overlay.id = 'boss-solution-modal';
    overlay.innerHTML = `
      <div class="boss-modal" role="dialog" aria-modal="true" aria-labelledby="boss-modal-title">
        <h3 id="boss-modal-title">Reveal the Boss Solution?</h3>
        <p>${escapeHtml(SOLUTION_CONFIRM_TEXT)}</p>
        <div class="boss-modal-actions">
          <button class="btn-run-sim" id="boss-modal-cancel">Cancel</button>
          <button class="btn-solution" id="boss-modal-ok">Show Solution (−${BOSS_SOLUTION_PENALTY_XP} XP)</button>
        </div>
      </div>`;
    const done = (value) => { overlay.remove(); document.removeEventListener('keydown', onKey); resolve(value); };
    const onKey = (e) => { if (e.key === 'Escape') done(false); };
    document.addEventListener('keydown', onKey);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) done(false); });
    document.body.appendChild(overlay);
    overlay.querySelector('#boss-modal-cancel').addEventListener('click', () => done(false));
    overlay.querySelector('#boss-modal-ok').addEventListener('click', () => done(true));
    overlay.querySelector('#boss-modal-cancel').focus();
  });
}

export function init(params) {
  const boss = selectedBossObject();
  const variants = bugVariants(boss);

  const rerender = () => { window.dispatchEvent(new HashChangeEvent('hashchange')); };

  document.querySelectorAll('.boss-filter').forEach(btn => {
    btn.addEventListener('click', (e) => {
      languageFilter = e.currentTarget.getAttribute('data-lang');
      setTrack(languageFilter);
      const list = visibleBosses();
      if (!list.some(b => b.id === currentBossId)) currentBossId = list[0].id;
      rerender();
    });
  });

  document.querySelectorAll('.boss-tab').forEach(tab => {
    tab.addEventListener('click', (e) => {
      currentBossId = e.currentTarget.getAttribute('data-id');
      rerender();
    });
  });

  const editor = document.getElementById('boss-code-editor');
  const layer = document.getElementById('boss-highlight-layer');
  const layerContent = document.getElementById('boss-highlight-content');
  const terminal = document.getElementById('boss-terminal');
  const runBtn = document.getElementById('btn-boss-run');
  const submitBtn = document.getElementById('btn-boss-submit');
  const solutionBtn = document.getElementById('btn-boss-solution');
  const hpBar = document.getElementById('boss-hp-bar');
  const hpText = document.getElementById('boss-hp-text');
  const corruptLine = document.getElementById('boss-corrupt-line');
  const testsList = document.getElementById('boss-tests');
  const slot = document.getElementById('boss-solution-slot');
  const bounty = document.getElementById('boss-bounty');
  if (!editor) return;

  const paintProgress = (states, defeated = false) => {
    const remaining = defeated ? 0 : states.filter(ok => !ok).length;
    if (testsList) testsList.innerHTML = renderTests(boss, states, defeated);
    if (hpBar) {
      hpBar.style.width = defeated ? '100%' : `${(remaining / boss.maxHp) * 100}%`;
      hpBar.classList.toggle('defeated', defeated);
    }
    if (hpText) hpText.textContent = defeated ? 'Defeated' : `${remaining}/${boss.maxHp} HP`;
    if (corruptLine) {
      corruptLine.textContent = defeated ? 'All bugs fixed' : `${remaining} of ${boss.maxHp} bugs left`;
      corruptLine.classList.toggle('clear', defeated);
    }
    return remaining;
  };

  const updateHighlight = () => { layerContent.innerHTML = highlightCode(editor.value, boss.language); };
  editor.addEventListener('input', () => { drafts[boss.id] = editor.value; updateHighlight(); });
  editor.addEventListener('scroll', () => {
    if (layer) { layer.scrollTop = editor.scrollTop; layer.scrollLeft = editor.scrollLeft; }
  });
  editor.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const start = editor.selectionStart;
      const end = editor.selectionEnd;
      editor.value = editor.value.substring(0, start) + '    ' + editor.value.substring(end);
      editor.selectionStart = editor.selectionEnd = start + 4;
      drafts[boss.id] = editor.value;
      updateHighlight();
    }
  });

  const report = (states, header) => {
    const failing = states.filter(ok => !ok).length;
    const lines = [header, `Tests: ${states.length - failing} passed, ${failing} failed`];
    boss.bugs.forEach((bug, i) => lines.push(`${states[i] ? '✓ PASS' : '✕ FAIL'}  test ${i + 1}: ${bug.symptom}`));
    return lines.join('\n');
  };

  if (runBtn) {
    runBtn.addEventListener('click', () => {
      const code = editor.value;
      const verdict = verifySubmission(boss, code);
      bossAttempts[boss.id] = (bossAttempts[boss.id] || 0) + 1;
      const structure = verdict.checks[0];
      if (!structure.passed) {
        terminal.style.color = 'var(--accent-danger)';
        terminal.innerText = `build failed: ${structure.detail}\nFix the syntax before the tests can run.`;
        return;
      }
      const states = verdict.passed ? boss.bugs.map(() => true) : bugFixStates(variants, code);
      const remaining = paintProgress(states);
      terminal.style.color = remaining === 0 ? 'var(--accent-primary)' : 'var(--accent-danger)';
      terminal.innerText = report(states, `$ build ${BOSS_FILE_NAMES[boss.language] || 'main'} && run test-suite\nbuild ok`);
    });
  }

  if (submitBtn) {
    submitBtn.addEventListener('click', () => {
      const code = editor.value;
      const verdict = verifySubmission(boss, code);
      recordAttempt({ id: boss.id, title: boss.name || boss.title, module: 'boss', language: boss.language }, verdict.passed);

      if (verdict.passed) {
        const alreadyDefeated = hasCompletedBoss(boss.id);
        const result = completeBoss(boss.id, boss.xpReward, boss.coinReward, boss.bugs.length, boss, {
          attempts: bossAttempts[boss.id] || 0,
          hintsUsed: 0
        });
        paintProgress(boss.bugs.map(() => true), true);
        if (result.firstTime && result.forfeited) {
          showToast('Boss defeated. You viewed the solution, so there is no reward.', 'success');
        } else if (result.firstTime) {
          showToast(`Boss defeated: +${result.xpReward} XP, +${result.coinReward} coins.`, 'success');
        }
        terminal.style.color = 'var(--accent-primary)';
        terminal.innerText = result.forfeited
          ? `[VICTORY REPORT]\n✓ All ${boss.stageCount} bugs resolved.\n✓ Boss integrity reached 0.\n✗ Bounty forfeited (solution viewed): +0 XP, +0 Coins.`
          : (alreadyDefeated
            ? `[VICTORY REPORT]\n✓ All ${boss.stageCount} bugs resolved. This boss was already defeated: no further reward.`
            : `[VICTORY REPORT]\n✓ All ${boss.stageCount} bugs resolved.\n✓ Boss integrity reached 0.\n✓ System stability restored.\nRewards granted!`);
        if (slot) slot.innerHTML = renderSolutionPanel(boss, true);
        if (solutionBtn) { solutionBtn.innerHTML = solutionLabel('reference'); solutionBtn.disabled = false; }
        if (bounty) {
          bounty.classList.remove('forfeited');
          bounty.innerHTML = `<strong>Victory Bounty:</strong> +${boss.xpReward} XP, +${boss.coinReward} Coins`;
        }
        const tab = document.querySelector(`.boss-tab[data-id="${boss.id}"]`);
        if (tab && !tab.querySelector('.boss-tab-done')) tab.insertAdjacentHTML('beforeend', `<span class="boss-tab-done">${icon('circle-check', { size: 15 })}</span>`);
        const pill = document.getElementById('boss-progress-pill');
        if (pill) {
          const total = getAllBossBattles().length;
          const defeated = getAllBossBattles().filter(b => hasCompletedBoss(b.id)).length;
          pill.textContent = `${defeated} / ${total} bosses defeated`;
        }
        return;
      }

      bossAttempts[boss.id] = (bossAttempts[boss.id] || 0) + 1;
      const structure = verdict.checks[0];
      if (!structure.passed) {
        showToast('Build failed: fix the syntax errors first.', 'error');
        terminal.style.color = 'var(--accent-danger)';
        terminal.innerText = `build failed: ${structure.detail}`;
        return;
      }
      const states = bugFixStates(variants, code);
      const remaining = paintProgress(states);
      showToast(`The boss still stands: ${Math.max(remaining, 1)} subsystem${remaining === 1 ? '' : 's'} corrupted.`, 'error');
      terminal.style.color = 'var(--accent-danger)';
      terminal.innerText = report(states, `Submission rejected: ${verdict.summary}`);
    });
  }

  if (solutionBtn) {
    solutionBtn.addEventListener('click', async () => {
      const free = hasCompletedBoss(boss.id) || hasViewedBossSolution(boss.id);
      if (!free) {
        const confirmed = await openSolutionConfirm();
        if (!confirmed) return;
        solutionBtn.disabled = true;
        solutionBtn.textContent = 'Contacting server...';
        const result = await viewBossSolution(boss.id, BOSS_SOLUTION_PENALTY_XP);
        if (!result.ok) {
          solutionBtn.disabled = false;
          solutionBtn.innerHTML = solutionLabel('offer');
          showToast(result.error || 'The solution could not be unlocked.', 'error');
          return;
        }
        showToast(result.charged > 0 ? `Solution unlocked: −${result.charged} XP, bounty forfeited.` : 'Solution unlocked: bounty forfeited.', 'error');
        if (bounty) {
          bounty.classList.add('forfeited');
          bounty.innerHTML = '<strong>Bounty forfeited:</strong> the solution was viewed, so this boss now pays 0 XP and 0 Coins.';
        }
        solutionBtn.disabled = false;
        solutionBtn.innerHTML = solutionLabel('unlocked');
      }
      if (slot) {
        slot.innerHTML = renderSolutionPanel(boss, hasCompletedBoss(boss.id));
        const panel = document.getElementById('boss-solution-panel');
        if (panel && panel.scrollIntoView) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  }
}
