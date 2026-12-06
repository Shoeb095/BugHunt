// boss.js — Module 5: Boss Battles (Special Multi-Bug High Stakes Debugging Encounters)
import { getAllBossBattles, getBossById } from '../data/boss-data.js';
import { getPlayer, completeBoss, hasCompletedBoss } from '../game/player.js';
import { simulateExecution, compareCode } from '../game/compiler-simulator.js';
import { escapeHtml, showToast, formatTime } from '../utils/helpers.js';
import { highlightCode } from '../utils/syntax.js';
import { navigate } from '../router.js';

let currentBossId = 'boss-village-elder';
let activeBossTimer = null;
let remainingTime = 300;
let bossHp = 3;

export function render(params) {
  const bosses = getAllBossBattles();
  const selectedBoss = getBossById(currentBossId) || bosses[0];
  const isDefeated = hasCompletedBoss(selectedBoss.id);

  return `
  <style>
    .boss-page {
      max-width: 1150px;
      margin: 0 auto;
      padding: 1.5rem;
      color: var(--text-primary);
    }

    .boss-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 1.5rem;
      gap: 1rem;
      flex-wrap: wrap;
    }

    .boss-header h1 {
      font-size: 1.6rem;
      font-weight: 700;
      color: var(--text-heading);
      margin: 0 0 0.25rem 0;
      letter-spacing: -0.02em;
    }

    .boss-header p {
      color: var(--text-secondary);
      font-size: 0.9rem;
      margin: 0;
    }

    .boss-selector {
      display: flex;
      gap: 0.65rem;
      margin-bottom: 1.5rem;
      overflow-x: auto;
      padding-bottom: 0.25rem;
    }

    .boss-tab {
      background: var(--bg-card);
      border: 1px solid var(--border-color);
      border-radius: var(--radius-sm);
      padding: 0.5rem 0.9rem;
      display: flex;
      align-items: center;
      gap: 0.5rem;
      cursor: pointer;
      font-size: 0.85rem;
      color: var(--text-secondary);
      transition: all 0.15s ease;
      white-space: nowrap;
    }

    .boss-tab:hover { background: var(--bg-tertiary); color: #fff; }

    .boss-tab.active {
      background: var(--bg-tertiary);
      border-color: #f85149;
      color: #fff;
      font-weight: 600;
    }

    /* Boss Status Banner */
    .boss-arena-card {
      background: #161b22;
      border: 1px solid var(--border-color);
      border-radius: var(--radius-md);
      padding: 1.25rem 1.5rem;
      margin-bottom: 1.5rem;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 1.5rem;
      flex-wrap: wrap;
      border-left: 4px solid #f85149;
    }

    .boss-identity {
      display: flex;
      align-items: center;
      gap: 1rem;
    }

    .boss-icon-wrap {
      width: 52px;
      height: 52px;
      border-radius: 8px;
      background: rgba(248, 81, 73, 0.1);
      border: 1px solid rgba(248, 81, 73, 0.3);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.8rem;
    }

    .boss-title-wrap h2 {
      margin: 0;
      font-size: 1.25rem;
      font-weight: 700;
      color: #f0f6fc;
    }

    .boss-title-wrap span {
      font-size: 0.82rem;
      color: var(--text-secondary);
    }

    .boss-health-gauge {
      min-width: 240px;
    }

    .hp-label-row {
      display: flex;
      justify-content: space-between;
      font-size: 0.78rem;
      font-family: var(--font-code);
      margin-bottom: 0.35rem;
      color: var(--text-secondary);
    }

    .hp-bar-bg {
      height: 10px;
      background: #0d1117;
      border: 1px solid var(--border-color);
      border-radius: 5px;
      overflow: hidden;
    }

    .hp-bar-fill {
      height: 100%;
      background: #f85149;
      transition: width 0.3s ease;
    }

    /* Workspace Layout */
    .boss-workspace {
      display: grid;
      grid-template-columns: 320px 1fr;
      gap: 1.25rem;
    }

    @media (max-width: 860px) {
      .boss-workspace { grid-template-columns: 1fr; }
    }

    .briefing-card {
      background: var(--bg-card);
      border: 1px solid var(--border-color);
      border-radius: var(--radius-md);
      padding: 1.25rem;
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }

    .briefing-card h3 {
      font-size: 0.95rem;
      font-weight: 600;
      margin: 0;
      color: var(--text-heading);
    }

    .briefing-text {
      font-size: 0.85rem;
      color: var(--text-secondary);
      line-height: 1.55;
      margin: 0;
    }

    .bugs-checklist {
      list-style: none;
      padding: 0;
      margin: 0;
    }

    .bug-check-item {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.45rem 0.6rem;
      border-radius: var(--radius-sm);
      background: #0d1117;
      border: 1px solid var(--border-color);
      margin-bottom: 0.4rem;
      font-size: 0.8rem;
      font-family: var(--font-code);
      color: #e6edf3;
    }

    /* Compiler Interface */
    .compiler-card {
      background: var(--bg-card);
      border: 1px solid var(--border-color);
      border-radius: var(--radius-md);
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }

    .compiler-card {
      background: #0c1017;
      border: 1px solid var(--border-color);
      border-radius: var(--radius-lg);
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }

    .compiler-toolbar {
      padding: 0.5rem 1rem;
      background: #181c24;
      border-bottom: 1px solid var(--border-color);
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-family: var(--font-code);
      font-size: 0.8rem;
      color: var(--text-primary);
    }

    .boss-editor-container {
      position: relative;
      width: 100%;
      min-height: 280px;
      background: #0c1017;
      overflow: hidden;
    }

    .boss-highlight-layer {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      margin: 0;
      padding: 1rem;
      font-family: var(--font-code), 'JetBrains Mono', monospace;
      font-size: 0.9rem;
      line-height: 1.5;
      white-space: pre;
      overflow: hidden;
      pointer-events: none;
      background: transparent;
      box-sizing: border-box;
      z-index: 1;
      color: #dfe2ee;
    }

    .boss-highlight-layer code {
      font-family: inherit;
      font-size: inherit;
      line-height: inherit;
      white-space: pre;
    }

    .code-editor-area {
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: transparent;
      border: none;
      color: transparent;
      caret-color: #4edea3;
      font-family: var(--font-code), 'JetBrains Mono', monospace;
      font-size: 0.9rem;
      padding: 1rem;
      line-height: 1.5;
      resize: vertical;
      outline: none;
      white-space: pre;
      box-sizing: border-box;
      z-index: 2;
    }

    .code-editor-area::selection {
      background: rgba(78, 222, 163, 0.35);
      color: transparent;
    }

    .compiler-actions {
      padding: 0.65rem 1rem;
      background: #181c24;
      border-top: 1px solid var(--border-color);
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 0.5rem;
    }

    .btn-run-sim {
      padding: 0.45rem 1rem;
      background: #262a33;
      border: 1px solid var(--border-color);
      border-radius: var(--radius-sm);
      color: var(--text-primary);
      font-size: 0.82rem;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.15s ease;
    }
    .btn-run-sim:hover { background: #31353e; border-color: var(--text-secondary); }

    .btn-submit-boss {
      padding: 0.45rem 1.25rem;
      background: var(--primary-container, #10b981);
      border: 1px solid rgba(78, 222, 163, 0.4);
      border-radius: var(--radius-sm);
      color: #002113;
      font-size: 0.85rem;
      font-weight: 700;
      cursor: pointer;
      box-shadow: 0 0 14px -3px rgba(78, 222, 163, 0.4);
      transition: all 0.15s ease;
    }
    .btn-submit-boss:hover { background: #6ffbbe; }

    .terminal-output-box {
      background: #06090e;
      border-top: 1px solid var(--border-color);
      padding: 0.75rem 1rem;
      font-family: var(--font-code);
      font-size: 0.8rem;
      color: var(--on-surface-variant, #bbcabf);
      min-height: 100px;
      max-height: 160px;
      overflow-y: auto;
      white-space: pre-wrap;
    }
  </style>

  <div class="boss-page">
    <div class="boss-header">
      <div class="boss-header-text">
        <h1>Boss Battles</h1>
        <p>High-stakes multi-bug trials. Slay low-level system faults under time pressure to claim legendary rank status.</p>
      </div>
    </div>

    <!-- Boss Selector Tabs -->
    <div class="boss-selector">
      ${bosses.map(b => {
        const done = hasCompletedBoss(b.id);
        return `
          <button class="boss-tab ${currentBossId === b.id ? 'active' : ''}" data-id="${b.id}">
            <span>${b.icon}</span>
            <span>${escapeHtml(b.name)}</span>
            ${done ? '<span style="color:#3fb950">✓</span>' : ''}
          </button>
        `;
      }).join('')}
    </div>

    <!-- Boss Arena Status -->
    <div class="boss-arena-card">
      <div class="boss-identity">
        <div class="boss-icon-wrap">${selectedBoss.icon}</div>
        <div class="boss-title-wrap">
          <h2>${escapeHtml(selectedBoss.name)} · ${escapeHtml(selectedBoss.title)}</h2>
          <span>Zone: ${escapeHtml(selectedBoss.zone)} · ${selectedBoss.stageCount} Critical Bugs Embedded</span>
        </div>
      </div>

      <div class="boss-health-gauge">
        <div class="hp-label-row">
          <span>BOSS INTEGRITY</span>
          <span id="boss-hp-text">${bossHp} / ${selectedBoss.maxHp} HP</span>
        </div>
        <div class="hp-bar-bg">
          <div class="hp-bar-fill" id="boss-hp-bar" style="width: ${(bossHp / selectedBoss.maxHp) * 100}%"></div>
        </div>
      </div>
    </div>

    <!-- Workspace -->
    <div class="boss-workspace">
      <!-- Briefing -->
      <div class="briefing-card">
        <h3>Mission Briefing</h3>
        <p class="briefing-text">${escapeHtml(selectedBoss.briefing)}</p>

        <h4 style="font-size: 0.82rem; text-transform: uppercase; color: var(--text-muted); margin: 0.5rem 0 0 0;">Corrupt Subsystems:</h4>
        <ul class="bugs-checklist">
          ${selectedBoss.bugs.map(bug => `
            <li class="bug-check-item">
              <span style="color: #f85149;">✕</span>
              <span>Line ${bug.line}: ${escapeHtml(bug.name)}</span>
            </li>
          `).join('')}
        </ul>

        <div style="font-size: 0.8rem; color: var(--text-secondary); background: #0d1117; padding: 0.6rem; border-radius: var(--radius-sm); border: 1px solid var(--border-color);">
          <strong>Victory Bounty:</strong> +${selectedBoss.xpReward} XP, +${selectedBoss.coinReward} Coins
        </div>
      </div>

      <!-- Online Compiler Area -->
      <div class="compiler-card">
        <div class="compiler-toolbar">
          <span>main.${selectedBoss.language === 'python' ? 'py' : 'c'}</span>
          <span>Target: Safe Sandbox Engine</span>
        </div>

        <div class="boss-editor-container">
          <pre class="boss-highlight-layer" id="boss-highlight-layer" aria-hidden="true"><code id="boss-highlight-content">${highlightCode(selectedBoss.buggyCode, selectedBoss.language)}</code></pre>
          <textarea class="code-editor-area" id="boss-code-editor" spellcheck="false" autocomplete="off" autocapitalize="off">${escapeHtml(selectedBoss.buggyCode)}</textarea>
        </div>

        <div class="compiler-actions">
          <button class="btn-run-sim" id="btn-boss-run">▶ Run (Simulate)</button>
          <button class="btn-submit-boss" id="btn-boss-submit">⚔️ SUBMIT FIX</button>
        </div>

        <div class="terminal-output-box" id="boss-terminal">
Ready for input. Click 'Run' to simulate compiler output or 'Submit Fix' to engage the boss.
        </div>
      </div>
    </div>
  </div>
  `;
}

export function init(params) {
  const bosses = getAllBossBattles();
  const selectedBoss = getBossById(currentBossId) || bosses[0];
  bossHp = selectedBoss.maxHp;

  // Boss tabs
  document.querySelectorAll('.boss-tab').forEach(tab => {
    tab.addEventListener('click', (e) => {
      currentBossId = e.currentTarget.getAttribute('data-id');
      window.location.hash = '#/boss';
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
  });

  const editor = document.getElementById('boss-code-editor');
  const bossHighlightLayer = document.getElementById('boss-highlight-layer');
  const bossHighlightContent = document.getElementById('boss-highlight-content');
  const terminal = document.getElementById('boss-terminal');
  const runBtn = document.getElementById('btn-boss-run');
  const submitBtn = document.getElementById('btn-boss-submit');
  const hpBar = document.getElementById('boss-hp-bar');
  const hpText = document.getElementById('boss-hp-text');

  if (editor && bossHighlightContent) {
    const updateBossHighlight = () => {
      bossHighlightContent.innerHTML = highlightCode(editor.value, selectedBoss.language);
    };

    editor.addEventListener('input', updateBossHighlight);
    editor.addEventListener('scroll', () => {
      if (bossHighlightLayer) {
        bossHighlightLayer.scrollTop = editor.scrollTop;
        bossHighlightLayer.scrollLeft = editor.scrollLeft;
      }
    });

    editor.addEventListener('keydown', (e) => {
      if (e.key === 'Tab') {
        e.preventDefault();
        const start = editor.selectionStart;
        const end = editor.selectionEnd;
        editor.value = editor.value.substring(0, start) + '    ' + editor.value.substring(end);
        editor.selectionStart = editor.selectionEnd = start + 4;
        updateBossHighlight();
      }
    });
  }

  if (runBtn && editor && terminal) {
    runBtn.addEventListener('click', () => {
      const code = editor.value;
      const result = simulateExecution(code, selectedBoss);
      if (result.success) {
        terminal.style.color = '#4edea3';
        terminal.innerText = result.stdout;
      } else {
        terminal.style.color = '#ffb4ab';
        terminal.innerText = result.stderr;
      }
    });
  }

  if (submitBtn && editor) {
    submitBtn.addEventListener('click', () => {
      const code = editor.value;
      const isFixed = compareCode(code, selectedBoss);

      if (isFixed) {
        bossHp = 0;
        if (hpBar) hpBar.style.width = '0%';
        if (hpText) hpText.innerText = '0 / ' + selectedBoss.maxHp + ' HP (DEFEATED)';

        completeBoss(selectedBoss.id, selectedBoss.xpReward, selectedBoss.coinReward);
        showToast(`BOSS DEFEATED! +${selectedBoss.xpReward} XP, +${selectedBoss.coinReward} Coins!`, 'success');

        terminal.style.color = '#4edea3';
        terminal.innerText = `[VICTORY REPORT]\n✓ All ${selectedBoss.stageCount} bugs resolved.\n✓ Boss integrity reached 0.\n✓ System stability restored.\nRewards granted!`;
      } else {
        showToast('Incorrect: The code still contains corrupt syntax or logic faults.', 'error');
        const sim = simulateExecution(code, selectedBoss);
        terminal.style.color = '#ffb4ab';
        terminal.innerText = sim.stderr || 'Compiler output indicates unresolved faults. Check briefing hints.';
      }
    });
  }
}
