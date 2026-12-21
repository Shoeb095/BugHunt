// hunt.js: Bug Hunt mission screen (editor, hints, checks, simulated console).
import {
  startMission, submitAnswer, useHint, skipMission, getCurrentMission,
  getUnlockedHints, revealSolution, saveDraft
} from '../game/engine.js';
import { getChallengeById, getChallengesByZone } from '../data/challenges.js';
import { orderByDifficulty } from '../game/order.js';
import { getTrack } from '../utils/track.js';
import { simulateExecution, generateFivePointExplanation } from '../game/compiler-simulator.js';
import { verifySubmission } from '../game/verifier.js';
import { solutionAlternatives } from '../game/alternatives.js';
import { feedbackBarHtml } from '../game/feedback.js';
import { mockTimerControlHtml } from '../game/mock-timer.js';
import { getTotalHints } from '../game/hints.js';
import { getPlayer } from '../game/player.js';
import { navigate } from '../router.js';
import { escapeHtml, showToast } from '../utils/helpers.js';
import { highlightCode } from '../utils/syntax.js';
import { icon, achievementIcon } from '../utils/icons.js';
import { getRootCause, renderRootCauseText } from '../game/explain.js';
import { getLevelFromXP } from '../game/xp.js';
import { isPreviewMode, nextPreviewChallengeId, previewBannerHtml, PREVIEW_BANNER_CSS, unlockAllText } from '../game/preview.js';
import { openAuthModal } from '../game/auth.js';
import { shareText, challengeShareText, prefetchStanding, getCachedStanding } from '../utils/share.js';
import { pickAdaptiveChallenge, isAdaptiveSession } from '../game/adaptive.js';

// Module-level handles so cleanup() can always release timers and listeners
let timerInterval = null;
let activeAbort = null;

const LANG_META = {
  c: { label: 'C', file: 'main.c', compiler: 'GCC 13.2' },
  cpp: { label: 'C++', file: 'main.cpp', compiler: 'Clang 17.0' },
  java: { label: 'JAVA', file: 'Solution.java', compiler: 'OpenJDK 21' },
  python: { label: 'PYTHON', file: 'main.py', compiler: 'Python 3.12' }
};

function langMeta(language) {
  const key = String(language || 'c').toLowerCase().replace('c++', 'cpp');
  return { key, ...(LANG_META[key] || LANG_META.c) };
}

function pad(n) { return String(n).padStart(2, '0'); }

function heartsMarkup(lives, maxLives) {
  const max = Math.max(1, Math.min(10, maxLives || 5));
  const alive = Math.max(0, Math.min(max, lives));
  return Array.from({ length: max }, (_, i) => icon('heart', { size: 15, cls: i < alive ? 'heart-on' : 'heart-off' })).join('');
}

export function render(params) {
  const challengeId = params.id;
  if (!challengeId) {
    setTimeout(() => navigate('/map'), 0);
    return `<div class="p-8 text-center text-outline">Redirecting to mission map...</div>`;
  }

  const challenge = getChallengeById(challengeId);
  if (!challenge) {
    setTimeout(() => navigate('/map'), 0);
    return `<div class="p-8 text-center text-outline">Challenge not found.</div>`;
  }

  const isPredict = challenge.mode === 'predict-output';
  const meta = langMeta(challenge.language);
  // Source is stored with real newlines; never rewrite escape sequences inside it
  const initialCode = String(challenge.buggyCode || challenge.initialCode || '');
  const lineCount = initialCode.split('\n').length;
  const lineNumbers = Array.from({ length: Math.max(lineCount, 12) }, (_, i) => i + 1).join('\n');
  const difficultyLabel = challenge.difficulty ? challenge.difficulty.charAt(0).toUpperCase() + challenge.difficulty.slice(1) : 'Medium';
  const diffClass = difficultyLabel.toLowerCase();
  const player = getPlayer();
  const totalHints = getTotalHints(challenge);
  const clue = challenge.diagnostic
    ? challenge.diagnostic.trim().split('\n').slice(0, 3).join('\n')
    : (challenge.hints && challenge.hints[0]) || 'Review statement syntax, identifier scope, and standard library headers.';

  return `
  <div class="hunt-workspace-root flex-1 flex flex-col h-[calc(100vh-56px-44px)] bg-surface text-on-surface overflow-hidden">
    <style>
      .hunt-workspace-root {
        font-family: var(--font-body);
      }

      /* Top Sub-Bar (Breadcrumb + Timer) */
      .hunt-subbar {
        height: 40px;
        background: var(--bg-0a0e16);
        border-bottom: 1px solid var(--border-color);
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 0 1.25rem;
        flex-shrink: 0;
      }

      .subbar-left {
        display: flex;
        align-items: center;
        gap: 0.75rem;
      }

      /* Phones (375px): let the breadcrumb and the timer / lives / skip row wrap instead of running off-screen */
      @media (max-width: 640px) {
        .hunt-subbar { height: auto; min-height: 44px; flex-wrap: wrap; padding: 0.5rem 0.75rem; gap: 0.4rem 0.75rem; }
        .subbar-left { flex-wrap: wrap; min-width: 0; max-width: 100%; gap: 0.4rem 0.5rem; }
        .subbar-right { flex-wrap: wrap; gap: 0.5rem 0.9rem; min-width: 0; }
        .mission-header-title { font-size: 0.95rem; overflow-wrap: anywhere; }
      }

      .btn-back-map {
        color: var(--text-muted);
        text-decoration: none;
        font-size: 0.85rem;
        display: flex;
        align-items: center;
        gap: 0.25rem;
        transition: color 0.15s ease;
      }
      .btn-back-map:hover { color: var(--text-primary); }

      .mission-header-title {
        font-size: 0.95rem;
        font-weight: 600;
        color: var(--text-heading);
      }

      .pill-badge {
        font-family: var(--font-code);
        font-size: 0.72rem;
        padding: 0.15rem 0.45rem;
        border-radius: 3px;
        border: 1px solid var(--border-color);
        background: var(--bg-tertiary);
        color: var(--text-secondary);
        font-weight: 600;
      }

      .pill-badge-xp {
        background: rgba(var(--rgb-4edea3), 0.1);
        color: var(--primary);
        border-color: rgba(var(--rgb-4edea3), 0.3);
      }

      .diff-badge {
        font-family: var(--font-code);
        font-size: 0.7rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        padding: 0.15rem 0.5rem;
        border-radius: 4px;
        border: 1px solid transparent;
        display: inline-flex;
        align-items: center;
        gap: 0.25rem;
      }
      .diff-badge.diff-easy { color: var(--tx-4edea3); background: rgba(var(--rgb-4edea3), 0.14); border-color: rgba(var(--rgb-4edea3), 0.4); }
      .diff-badge.diff-medium { color: var(--tx-ffb95f); background: rgba(var(--rgb-ffb95f), 0.14); border-color: rgba(var(--rgb-ffb95f), 0.4); }
      .diff-badge.diff-hard { color: var(--tx-f87171); background: rgba(var(--rgb-f87171), 0.14); border-color: rgba(var(--rgb-f87171), 0.4); }

      .subbar-right {
        display: flex;
        align-items: center;
        gap: 1.25rem;
        font-family: var(--font-code);
        font-size: 0.85rem;
      }

      .timer-capsule {
        display: flex;
        align-items: center;
        gap: 0.4rem;
        color: var(--text-heading);
      }
      .timer-capsule.warning { color: var(--error); }

      .lives-hearts {
        display: flex;
        gap: 0.25rem;
        color: var(--error);
      }

      .btn-skip-sub {
        background: none;
        border: none;
        color: var(--text-muted);
        font-size: 0.82rem;
        cursor: pointer;
        display: flex;
        align-items: center;
        gap: 0.25rem;
        transition: color 0.15s ease;
      }
      .btn-skip-sub:hover { color: var(--text-primary); }

      /* Main 2-Column Grid */
      .hunt-main-grid {
        display: grid;
        grid-template-columns: 320px 1fr;
        flex: 1;
        min-height: 0;
        overflow: hidden;
      }

      @media (max-width: 960px) {
        .hunt-main-grid {
          grid-template-columns: 1fr;
          grid-template-rows: auto 1fr;
          overflow-y: auto;
        }
      }

      /* Left Briefing Column */
      .hunt-briefing-col {
        background: var(--bg-0f131c);
        border-right: 1px solid var(--border-color);
        display: flex;
        flex-direction: column;
        overflow-y: auto;
        padding: 1.25rem;
        gap: 1.25rem;
      }

      .hunt-side-extras { display: flex; flex-direction: column; gap: 0.9rem; }
      .hunt-side-extras .fb-bar { margin-top: 0; }

      .briefing-card-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        font-size: 0.82rem;
        font-weight: 700;
        text-transform: none;
        letter-spacing: -0.005em;
        color: var(--text-muted);
      }

      .diff-tag {
        color: var(--secondary);
        display: flex;
        align-items: center;
        gap: 0.2rem;
      }

      .briefing-box {
        background: var(--bg-181c24);
        border: 1px solid var(--border-color);
        border-radius: var(--radius-sm);
        padding: 0.85rem;
        font-size: 0.88rem;
        line-height: 1.5;
        color: var(--text-primary);
      }

      .btn-hint-trigger {
        width: 100%;
        background: var(--bg-181c24);
        border: 1px solid var(--border-color);
        color: var(--secondary);
        padding: 0.6rem;
        border-radius: var(--radius-sm);
        font-size: 0.85rem;
        font-weight: 600;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 0.5rem;
        transition: all 0.15s ease;
      }
      .btn-hint-trigger:hover:not(:disabled) {
        background: var(--bg-262a33);
        border-color: var(--secondary);
      }
      .btn-hint-trigger:disabled { opacity: 0.5; cursor: not-allowed; }

      .clue-callout-card {
        background: rgba(var(--rgb-7bd0ff), 0.05);
        border: 1px solid rgba(var(--rgb-7bd0ff), 0.25);
        border-radius: var(--radius-sm);
        padding: 0.85rem;
      }

      .clue-title {
        font-size: 0.78rem;
        font-weight: 700;
        color: var(--tertiary);
        margin-bottom: 0.35rem;
        display: flex;
        align-items: center;
        gap: 0.35rem;
      }

      .clue-body {
        font-size: 0.8rem;
        line-height: 1.45;
        color: var(--text-secondary);
        margin: 0;
      }

      /* Verification Matrix */
      .matrix-heading {
        font-size: 0.82rem;
        font-weight: 700;
        text-transform: none;
        letter-spacing: -0.005em;
        color: var(--text-muted);
        margin-bottom: 0.6rem;
      }

      .matrix-item {
        background: var(--bg-181c24);
        border: 1px solid var(--border-color);
        border-radius: var(--radius-sm);
        padding: 0.75rem;
        margin-bottom: 0.6rem;
        display: flex;
        flex-direction: column;
        gap: 0.35rem;
        transition: border-color 0.15s ease;
      }

      .matrix-item.passed {
        border-color: rgba(var(--rgb-4edea3), 0.4);
        background: rgba(var(--rgb-4edea3), 0.05);
      }

      .matrix-item.failed {
        border-color: rgba(var(--rgb-ffb4ab), 0.4);
        background: rgba(var(--rgb-ffb4ab), 0.05);
      }

      .matrix-top {
        display: flex;
        justify-content: space-between;
        align-items: center;
        font-size: 0.8rem;
        font-weight: 600;
        color: var(--text-heading);
      }

      .matrix-status-pill {
        font-family: var(--font-code);
        font-size: 0.7rem;
        color: var(--text-muted);
      }
      .matrix-item.passed .matrix-status-pill { color: var(--primary); }
      .matrix-item.failed .matrix-status-pill { color: var(--error); }

      .matrix-desc {
        font-size: 0.78rem;
        color: var(--text-secondary);
        line-height: 1.4;
      }

      /* Right Code Editor Area */
      .hunt-editor-col {
        display: flex;
        flex-direction: column;
        min-height: 0;
        min-width: 0;
        background: var(--bg-0a0e16);
        overflow: hidden;
      }

      .editor-window-tabbar {
        height: 38px;
        background: var(--bg-181c24);
        border-bottom: 1px solid var(--border-color);
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 0 1rem;
        font-family: var(--font-code);
        font-size: 0.8rem;
      }

      .tab-active-indicator {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        background: var(--bg-0a0e16);
        padding: 0.4rem 0.85rem;
        border-top: 2px solid var(--primary);
        border-right: 1px solid var(--border-color);
        color: var(--text-heading);
        font-weight: 600;
      }

      .compiler-meta-badge {
        display: flex;
        align-items: center;
        gap: 0.6rem;
        color: var(--text-muted);
        font-size: 0.78rem;
      }

      .wavy-underline {
        text-decoration-line: underline;
        text-decoration-style: wavy;
        text-decoration-color: var(--bd-f87171);
      }

      .editor-scroll-pane {
        flex: 1;
        min-height: 140px;
        display: flex;
        position: relative;
        background: var(--bg-0c1017);
        overflow: hidden;
      }

      .code-line-gutter {
        width: 48px;
        background: var(--bg-0a0e16);
        border-right: 1px solid rgba(var(--rgb-3c4a42), 0.4);
        padding: 1rem 0.6rem 1rem 0;
        text-align: right;
        color: var(--tx-86948a);
        font-family: var(--font-code), 'JetBrains Mono', monospace;
        font-size: 0.875rem;
        line-height: 1.6;
        user-select: none;
        white-space: pre;
        box-sizing: border-box;
        overflow: hidden;
      }

      .editor-code-container {
        position: relative;
        flex: 1;
        height: 100%;
        background: var(--bg-0c1017);
        overflow: hidden;
      }

      .code-highlight-layer {
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        margin: 0;
        padding: 1rem 1rem 1rem 0.75rem;
        font-family: var(--font-code), 'JetBrains Mono', monospace;
        font-size: 0.875rem;
        line-height: 1.6;
        white-space: pre;
        word-wrap: normal;
        overflow: hidden;
        pointer-events: none;
        background: transparent;
        box-sizing: border-box;
        z-index: 1;
        color: var(--tx-dfe2ee);
      }

      .code-highlight-layer code {
        font-family: inherit;
        font-size: inherit;
        line-height: inherit;
        white-space: pre;
      }

      .code-main-textarea {
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        margin: 0;
        padding: 1rem 1rem 1rem 0.75rem;
        background: transparent;
        border: none;
        color: transparent;
        caret-color: var(--bd-4edea3);
        font-family: var(--font-code), 'JetBrains Mono', monospace;
        font-size: 0.875rem;
        line-height: 1.6;
        resize: none;
        outline: none;
        white-space: pre;
        overflow: auto;
        box-sizing: border-box;
        z-index: 2;
      }

      .code-main-textarea::selection {
        background: rgba(var(--rgb-4edea3), 0.35);
        color: transparent;
      }

      /* Compiler Controls Strip */
      .editor-action-strip {
        height: 48px;
        background: var(--bg-181c24);
        border-top: 1px solid var(--border-color);
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 0 1rem;
        flex-shrink: 0;
      }

      .action-btns-group {
        display: flex;
        gap: 0.65rem;
      }

      .btn-run-sim {
        background: var(--bg-card);
        border: 1px solid var(--border-color);
        color: var(--text-primary);
        padding: 0.42rem 0.95rem;
        border-radius: 999px;
        font-size: 0.82rem;
        font-weight: 600;
        cursor: pointer;
        display: flex;
        align-items: center;
        gap: 0.35rem;
        transition: all 0.15s ease;
      }
      .btn-run-sim:hover { background: var(--bg-tertiary); border-color: var(--text-muted); }

      .btn-submit-green {
        background: var(--accent-brand);
        color: var(--on-brand);
        border: 1px solid var(--accent-brand);
        padding: 0.42rem 1.2rem;
        border-radius: 999px;
        font-size: 0.82rem;
        font-weight: 650;
        cursor: pointer;
        display: flex;
        align-items: center;
        gap: 0.35rem;
        transition: all 0.15s ease;
      }
      .btn-submit-green:hover {
        background: var(--accent-brand-strong);
        border-color: var(--accent-brand-strong);
      }

      .sandbox-indicator {
        font-family: var(--font-code);
        font-size: 0.78rem;
        color: var(--text-muted);
        display: flex;
        align-items: center;
        gap: 0.35rem;
      }

      /* Output Console */
      .console-container {
        height: 180px;
        background: var(--bg-06090e);
        border-top: 1px solid var(--border-color);
        display: flex;
        flex-direction: column;
        flex-shrink: 0;
      }

      .console-tabbar {
        height: 32px;
        background: var(--bg-181c24);
        border-bottom: 1px solid var(--border-color);
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 0 0.85rem;
        font-family: var(--font-code);
        font-size: 0.75rem;
      }

      .console-tab-group {
        display: flex;
        gap: 0.75rem;
      }

      .console-tab-btn {
        background: transparent;
        border: none;
        color: var(--text-muted);
        cursor: pointer;
        display: flex;
        align-items: center;
        gap: 0.3rem;
      }
      .console-tab-btn.active {
        color: var(--text-heading);
        font-weight: 600;
      }

      .console-output-pre {
        flex: 1;
        padding: 0.75rem 1rem;
        font-family: var(--font-code);
        font-size: 0.8rem;
        line-height: 1.45;
        color: var(--tx-4edea3);
        overflow-y: auto;
        white-space: pre-wrap;
        margin: 0;
      }

      /* Keyboard Shortcuts Bar */
      .editor-shortcuts-bar {
        height: 28px;
        background: var(--bg-080b11);
        border-top: 1px solid var(--bd-1c2028);
        display: flex;
        align-items: center;
        padding: 0 1rem;
        gap: 1.5rem;
        font-family: var(--font-code);
        font-size: 0.72rem;
        color: var(--text-muted);
      }
      .editor-shortcuts-bar kbd {
        background: var(--bg-181c24);
        border: 1px solid var(--border-color);
        padding: 0.1rem 0.3rem;
        border-radius: 3px;
        color: var(--text-secondary);
      }
      /* ===== Overrides & additions ===== */
      .hunt-workspace-root * { box-sizing: border-box; }
      .hidden { display: none !important; }

      .console-container {
        height: var(--console-h, 140px);
        min-height: 90px;
        max-height: 65vh;
        transition: height 0.22s cubic-bezier(0.2, 0.8, 0.2, 1);
      }
      .console-container.console-expanded { height: 340px; }
      .console-container.is-resizing { transition: none; }
      .console-resizer {
        height: 6px;
        flex-shrink: 0;
        cursor: row-resize;
        background: transparent;
        border-top: 1px solid var(--border-color);
        position: relative;
        touch-action: none;
      }
      .console-resizer::after {
        content: '';
        position: absolute; left: 50%; top: 1px; width: 36px; height: 3px;
        transform: translateX(-50%);
        border-radius: 2px; background: var(--bg-3c4a42);
        transition: background 0.15s ease, width 0.15s ease;
      }
      .console-resizer:hover::after { background: var(--primary); width: 56px; }

      .console-tab-btn { padding: 0.25rem 0.1rem; border-bottom: 2px solid transparent; transition: color 0.15s ease, border-color 0.15s ease; }
      .console-tab-btn:hover { color: var(--text-heading); }
      .console-tab-btn.active { border-bottom-color: var(--primary); }

      .icon-btn {
        background: none; border: none; color: inherit; cursor: pointer;
        display: inline-flex; align-items: center; justify-content: center;
        padding: 0.2rem; border-radius: var(--radius-sm);
        transition: color 0.15s ease, background 0.15s ease;
      }
      .icon-btn:hover { color: var(--text-heading); background: rgb(var(--ink) / calc(0.06 * var(--ink-k))); }
      .icon-btn:focus-visible, .hint-tab:focus-visible, .btn-run-sim:focus-visible, .btn-submit-green:focus-visible,
      .btn-reveal-solution:focus-visible, .btn-solution-action:focus-visible, .btn-hint-trigger:focus-visible {
        outline: 2px solid var(--primary); outline-offset: 2px;
      }

      .btn-run-sim, .btn-submit-green { transition: background 0.15s ease, border-color 0.15s ease, transform 0.1s ease, box-shadow 0.15s ease, opacity 0.15s ease; }
      .btn-run-sim:active, .btn-submit-green:active { transform: translateY(1px) scale(0.99); }
      .btn-run-sim:disabled, .btn-submit-green:disabled { opacity: 0.55; cursor: progress; }
      .btn-submit-green.shake { animation: shake 0.4s; }

      .code-highlight-layer, .code-main-textarea { tab-size: 4; }
      .editor-code-container { min-width: 0; }
      .heart-on { color: var(--error); }
      .heart-off { color: var(--text-muted); }
      .sandbox-indicator { min-width: 7rem; justify-content: flex-end; }

      .clue-body { white-space: pre-wrap; font-family: var(--font-code); font-size: 0.76rem; }
      .matrix-item { transition: border-color 0.2s ease, background 0.2s ease; }
      .matrix-status-pill { transition: color 0.2s ease; }

      /* ----- Hint panel ----- */
      .hint-panel {
        background: var(--bg-181c24); border: 1px solid var(--border-color);
        border-radius: var(--radius-md); overflow: hidden;
      }
      .hint-tabs { display: grid; grid-template-columns: 1fr 1fr; border-bottom: 1px solid var(--border-color); background: var(--bg-12161e); }
      .hint-tab {
        background: none; border: none; color: var(--text-muted); cursor: pointer;
        display: flex; align-items: center; justify-content: center; gap: 0.4rem;
        padding: 0.6rem 0.5rem; font-size: 0.8rem; font-weight: 600;
        border-bottom: 2px solid transparent; margin-bottom: -1px;
        transition: color 0.15s ease, border-color 0.15s ease, background 0.15s ease;
      }
      .hint-tab:hover { color: var(--text-heading); background: rgb(var(--ink) / calc(0.03 * var(--ink-k))); }
      .hint-tab.active { color: var(--primary); border-bottom-color: var(--primary); }
      .hint-pane { padding: 0.75rem; display: flex; flex-direction: column; gap: 0.65rem; animation: paneIn 0.18s ease; }
      @keyframes paneIn { from { opacity: 0; transform: translateY(3px); } to { opacity: 1; transform: none; } }
      .hint-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.45rem; }
      .hint-item {
        display: flex; gap: 0.55rem; align-items: flex-start;
        background: rgba(var(--rgb-ffb95f), 0.06); border: 1px solid rgba(var(--rgb-ffb95f), 0.25);
        border-radius: var(--radius-sm); padding: 0.55rem 0.65rem; font-size: 0.8rem; line-height: 1.45;
        animation: paneIn 0.2s ease;
      }
      .hint-n {
        flex-shrink: 0; width: 1.2rem; height: 1.2rem; border-radius: 50%;
        background: rgba(var(--rgb-ffb95f), 0.2); color: var(--accent-warning);
        font-size: 0.7rem; font-weight: 700; display: inline-flex; align-items: center; justify-content: center;
      }
      .solution-warning { font-size: 0.8rem; line-height: 1.5; color: var(--text-secondary); margin: 0 0 0.6rem; }
      .solution-warning strong { color: var(--accent-warning); }
      .btn-reveal-solution {
        width: 100%; display: flex; align-items: center; justify-content: center; gap: 0.5rem;
        background: rgba(var(--rgb-4edea3), 0.1); border: 1px solid rgba(var(--rgb-4edea3), 0.45); color: var(--primary);
        padding: 0.6rem; border-radius: var(--radius-sm); font-weight: 700; font-size: 0.85rem; cursor: pointer;
        transition: background 0.15s ease, transform 0.1s ease;
      }
      .btn-reveal-solution:hover { background: rgba(var(--rgb-4edea3), 0.18); }
      .btn-reveal-solution:active { transform: scale(0.99); }
      .solution-meta { display: flex; justify-content: space-between; align-items: center; font-size: 0.72rem; font-weight: 700; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 0.4rem; }
      .solution-hide { background: none; border: none; color: var(--text-muted); cursor: pointer; font-size: 0.75rem; }
      .solution-hide:hover { color: var(--text-heading); }
      .solution-code {
        margin: 0; padding: 0.7rem 0.8rem; background: var(--bg-0a0e16); border: 1px solid var(--border-color);
        border-radius: var(--radius-sm); font-family: var(--font-code); font-size: 0.78rem; line-height: 1.55;
        color: var(--tx-dfe2ee); overflow: auto; max-height: 260px; white-space: pre; tab-size: 4;
      }
      .solution-alts { margin-top: 0.6rem; }
      .solution-alts-head { font-size: 0.72rem; font-weight: 700; color: var(--text-muted); text-transform: none; letter-spacing: 0.05em; margin-bottom: 0.35rem; }
      .solution-alt-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.45rem; }
      .solution-alt { border-left: 2px solid rgba(var(--rgb-4edea3), 0.5); padding-left: 0.55rem; }
      .solution-alt-code { margin: 0; padding: 0.35rem 0.55rem; background: var(--bg-0a0e16); border: 1px solid var(--border-color); border-radius: var(--radius-sm); font-family: var(--font-code); font-size: 0.76rem; line-height: 1.5; color: var(--tx-dfe2ee); overflow-x: auto; white-space: pre; }
      .solution-alt-replaces { font-size: 0.72rem; color: var(--text-muted); margin-top: 0.2rem; overflow-wrap: anywhere; }
      .solution-alt-replaces code { font-family: var(--font-code); }
      .solution-alt-note { font-size: 0.75rem; line-height: 1.5; color: var(--text-secondary); margin: 0.25rem 0 0; }
      .solution-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 0.5rem; margin-top: 0.6rem; }
      .btn-solution-action {
        display: flex; align-items: center; justify-content: center; gap: 0.35rem;
        background: var(--bg-262a33); border: 1px solid var(--border-color); color: var(--text-primary);
        padding: 0.5rem 0.4rem; border-radius: var(--radius-sm); font-size: 0.78rem; font-weight: 600; cursor: pointer;
        transition: background 0.15s ease, border-color 0.15s ease, transform 0.1s ease;
      }
      .btn-solution-action:hover { background: var(--bg-31353e); border-color: var(--text-secondary); }
      .btn-solution-action.primary { background: var(--accent-brand); color: var(--on-brand); border-color: var(--accent-brand); }
      .btn-solution-action.primary:hover { background: var(--accent-brand-strong); border-color: var(--accent-brand-strong); }
      .btn-solution-action:active { transform: scale(0.98); }

      .predict-box { padding: 0.75rem; background: var(--bg-181c24); border-top: 1px solid var(--border-color); flex-shrink: 0; }
      .predict-input {
        width: 100%; background: var(--bg-0a0e16); border: 1px solid var(--border-color); padding: 0.5rem 0.6rem;
        border-radius: var(--radius-sm); font-size: 0.85rem; color: var(--text-primary); font-family: var(--font-code); outline: none;
        transition: border-color 0.15s ease, box-shadow 0.15s ease;
      }
      .predict-input:focus { border-color: var(--accent-brand); box-shadow: 0 0 0 2px color-mix(in srgb, var(--accent-brand) 18%, transparent); }

      /* ----- Completion modal ----- */
      .modal-backdrop {
        position: fixed; inset: 0; z-index: 1000; display: flex; align-items: center; justify-content: center; padding: 1rem;
        background: var(--scrim); animation: fadeIn 0.2s ease;
      }
      .modal-card {
        width: 100%; max-width: 42rem; max-height: 90vh; display: flex; flex-direction: column; overflow: hidden;
        background: var(--bg-card); border: 1px solid var(--border-color); border-radius: var(--radius-xl);
        box-shadow: var(--shadow-lg); animation: modalIn 0.22s cubic-bezier(0.2, 0.9, 0.3, 1.1);
      }
      @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
      @keyframes modalIn { from { opacity: 0; transform: translateY(14px) scale(0.97); } to { opacity: 1; transform: none; } }
      .modal-head { display: flex; justify-content: space-between; align-items: center; gap: 0.75rem; padding: 1.1rem 1.25rem; border-bottom: 1px solid var(--border-color); flex-wrap: wrap; }
      ${PREVIEW_BANNER_CSS}
      .preview-banner { flex-shrink: 0; }
      .why-callout { background: rgba(var(--rgb-ffb95f), 0.08); border: 1px solid rgba(var(--rgb-ffb95f), 0.35); border-left: 4px solid var(--bd-ffb95f); border-radius: var(--radius-md); padding: 0.75rem 1rem; }
      .why-callout h4 { margin: 0 0 0.3rem; display: flex; align-items: center; gap: 0.5rem; font-size: 0.88rem; font-weight: 700; letter-spacing: 0; text-transform: none; color: var(--tx-ffb95f); }
      .why-callout .why-lang { margin-left: auto; font-size: 0.65rem; padding: 0.05rem 0.5rem; border-radius: 999px; border: 1px solid rgba(var(--rgb-ffb95f), 0.4); color: var(--tx-ffb95f); letter-spacing: 0.05em; }
      .why-callout p { margin: 0; font-size: 0.9rem; line-height: 1.5; color: var(--text-primary); }
      .why-callout code { background: rgba(0, 0, 0, 0.35); padding: 0.05rem 0.3rem; border-radius: 4px; font-family: var(--font-mono, monospace); font-size: 0.85em; }
      .preview-signup-note { margin: 0; padding: 0.55rem 1.25rem; font-size: 0.8rem; color: var(--tx-ffb95f); background: rgba(var(--rgb-ffb95f), 0.08); border-bottom: 1px solid rgba(var(--rgb-ffb95f), 0.25); }
      .modal-foot { flex-wrap: wrap; }
      .modal-body { padding: 1.25rem; display: flex; flex-direction: column; gap: 0.8rem; overflow-y: auto; }
      .modal-foot { padding: 1rem 1.25rem; border-top: 1px solid var(--border-color); display: flex; justify-content: flex-end; gap: 0.75rem; }
      .solution-xp-note { margin: 0.25rem 1.25rem 0; font-size: 0.75rem; color: var(--text-secondary, var(--tx-8b949e)); text-align: right; }
      .reward-chip { background: rgba(var(--rgb-ffb95f), 0.15); color: var(--accent-warning); border: 1px solid rgba(var(--rgb-ffb95f), 0.35); font-size: 0.75rem; font-weight: 700; padding: 0.2rem 0.6rem; border-radius: var(--radius-sm); font-variant-numeric: tabular-nums; }
      .rating-chip { background: var(--bg-181c24); color: var(--text-secondary); border: 1px solid var(--border-color); font-family: var(--font-code, monospace); font-size: 0.75rem; font-weight: 600; padding: 0.2rem 0.6rem; border-radius: var(--radius-sm); font-variant-numeric: tabular-nums; }
      .modal-head-chips { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem; }
      .levelup-chip { align-self: flex-start; background: rgba(var(--rgb-4edea3), 0.14); color: var(--primary); border: 1px solid rgba(var(--rgb-4edea3), 0.4); font-weight: 800; font-size: 0.78rem; padding: 0.25rem 0.7rem; border-radius: var(--radius-sm); letter-spacing: 0.06em; }
      .ach-row { display: flex; gap: 0.4rem; flex-wrap: wrap; }
      .ach-chip { background: rgba(var(--rgb-7bd0ff), 0.1); border: 1px solid rgba(var(--rgb-7bd0ff), 0.3); color: var(--tertiary); font-size: 0.75rem; padding: 0.2rem 0.55rem; border-radius: 999px; }
      .breakdown-card { background: var(--bg-1c2028); border: 1px solid var(--border-color); border-radius: var(--radius-md); padding: 0.85rem 1rem; }
      .breakdown-card.accent { border-left: 4px solid var(--primary); }
      .breakdown-card h4 { margin: 0 0 0.25rem; font-size: 0.84rem; font-weight: 700; letter-spacing: 0; text-transform: none; }
      .breakdown-card p { margin: 0; font-size: 0.9rem; line-height: 1.5; color: var(--text-primary); }
      .breakdown-card .solution-code { margin-top: 0.4rem; max-height: 220px; }
      .btn-modal-primary, .btn-modal-secondary {
        padding: 0.5rem 1.1rem; border-radius: var(--radius-sm); font-weight: 700; font-size: 0.85rem; cursor: pointer;
        display: inline-flex; align-items: center; gap: 0.4rem; transition: background 0.15s ease, transform 0.1s ease, border-color 0.15s ease;
      }
      .btn-modal-primary { background: var(--accent-brand, #3D7A56); color: var(--on-brand, #ffffff); border: 1px solid var(--accent-brand, #3D7A56); }
      .btn-modal-primary:hover { background: var(--accent-brand-strong, #2F6F4E); border-color: var(--accent-brand-strong, #2F6F4E); }
      .btn-modal-secondary { background: var(--bg-262a33); color: var(--text-primary); border: 1px solid var(--border-color); }
      .btn-modal-secondary:hover { background: var(--bg-31353e); border-color: var(--text-secondary); }
      .btn-modal-primary:active, .btn-modal-secondary:active { transform: scale(0.98); }

      @media (prefers-reduced-motion: reduce) {
        .hunt-workspace-root *, .modal-backdrop, .modal-card { animation: none !important; transition: none !important; }
      }

    </style>

    <!-- Top Sub-Bar -->
    ${isPreviewMode() ? previewBannerHtml() : ''}
    <div class="hunt-subbar">
      <div class="subbar-left">
        <a href="#/map" class="btn-back-map with-ico">${icon('arrow-left', { size: 15 })}Map</a>
        <span class="text-outline">/</span>
        <h2 class="mission-header-title">${escapeHtml(challenge.title)}</h2>
        <span class="pill-badge">${meta.label}</span>
        <span class="diff-badge diff-${diffClass}">${difficultyLabel}</span>
        <span class="pill-badge pill-badge-xp">+${challenge.xpReward} XP</span>
      </div>

      <div class="subbar-right">
        <div class="timer-capsule" id="hunt-timer" title="Time remaining for the speed bonus">
          ${icon('timer', { size: 15 })}
          <span id="timer-text">--:--</span>
        </div>
        <div class="lives-hearts" id="lives-display" title="Lives">${heartsMarkup(player.lives, player.maxLives)}</div>
        <span class="text-outline">|</span>
        <button class="btn-skip-sub" id="btn-skip-mission">
          <span>Skip</span>
          ${icon('arrow-right', { size: 15 })}
        </button>
      </div>
    </div>

    <!-- Main 2-Column Grid -->
    <div class="hunt-main-grid">
      <!-- Left Briefing Column -->
      <aside class="hunt-briefing-col">
        <div class="briefing-card-header">
          <span>Briefing</span>
          <span class="diff-badge diff-${diffClass}">${difficultyLabel}</span>
        </div>

        <div class="briefing-box font-code-sm">${escapeHtml(challenge.description)}</div>

        <!-- Hint panel: conceptual hints + full solution -->
        <section class="hint-panel" id="hint-panel" aria-label="Hints and solution">
          <div class="hint-tabs" role="tablist">
            <button type="button" class="hint-tab active" id="hint-tab-hint" role="tab" aria-selected="true" aria-controls="hint-pane-hint">
              ${icon('lightbulb', { size: 15 })} Hint
            </button>
            <button type="button" class="hint-tab" id="hint-tab-solution" role="tab" aria-selected="false" aria-controls="hint-pane-solution">
              ${icon('key-round', { size: 15 })} Solution
            </button>
          </div>

          <div class="hint-pane" id="hint-pane-hint" role="tabpanel">
            <div class="clue-callout-card">
              <div class="clue-title">
                ${icon('info', { size: 15 })}
                <span>Clue</span>
              </div>
              <pre class="clue-body">${escapeHtml(clue)}</pre>
            </div>
            <button class="btn-hint-trigger" id="btn-request-hint" type="button">
              ${icon('lightbulb', { size: 17 })}
              <span>Get a hint (<span id="hint-count">0</span>/${totalHints})</span>
            </button>
            <ol class="hint-list" id="hint-list"></ol>
          </div>

          <div class="hint-pane hidden" id="hint-pane-solution" role="tabpanel">
            <div id="solution-locked">
              <p class="solution-warning">
                Stuck? See the working ${isPredict ? 'answer' : 'solution'}. Finishing after that pays <strong>30% XP</strong>.
              </p>
              <button class="btn-reveal-solution" id="btn-reveal-solution" type="button">
                ${icon('eye', { size: 17 })}
                <span>Show solution</span>
              </button>
            </div>
            <div id="solution-open" class="hidden">
              <div class="solution-meta">
                <span>${isPredict ? 'Expected output' : `Primary recommended fix · ${meta.file}`}</span>
                <button type="button" class="solution-hide" id="btn-hide-solution">Hide</button>
              </div>
              <pre class="solution-code"><code id="solution-code"></code></pre>
              <div class="solution-alts" id="solution-alts"></div>
              <div class="solution-actions">
                <button type="button" class="btn-solution-action" id="btn-copy-solution">
                  ${icon('copy', { size: 15 })}
                  <span id="copy-solution-label">Copy</span>
                </button>
                <button type="button" class="btn-solution-action primary" id="btn-apply-solution">
                  ${icon('file-pen-line', { size: 15 })}
                  <span>Put in editor</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        <div>
          <div class="matrix-heading">Checks</div>
          <div class="matrix-item" id="matrix-structure">
            <div class="matrix-top"><span class="matrix-title"><span class="matrix-ico">${icon('circle-dashed', { size: 16 })}</span>Structure</span><span class="matrix-status-pill">Pending</span></div>
            <p class="matrix-desc">Brackets, quotes and blocks are balanced</p>
          </div>
          <div class="matrix-item" id="matrix-fix">
            <div class="matrix-top"><span class="matrix-title"><span class="matrix-ico">${icon('circle-dashed', { size: 16 })}</span>Fix applied</span><span class="matrix-status-pill">Pending</span></div>
            <p class="matrix-desc">${isPredict ? 'Predicted output matches the real stdout' : 'The reported defect has been corrected'}</p>
          </div>
          <div class="matrix-item" id="matrix-regression">
            <div class="matrix-top"><span class="matrix-title"><span class="matrix-ico">${icon('circle-dashed', { size: 16 })}</span>No regressions</span><span class="matrix-status-pill">Pending</span></div>
            <p class="matrix-desc">${isPredict ? 'Whitespace and case tolerant comparison' : 'The original buggy pattern is gone'}</p>
          </div>
        </div>
        <div class="hunt-side-extras">
          ${mockTimerControlHtml('bughunt')}
          ${feedbackBarHtml({ id: challenge.id, title: challenge.title, module: 'bughunt', language: challenge.language })}
        </div>
      </aside>

      <!-- Right Editor Column -->
      <main class="hunt-editor-col">
        <div class="editor-window-tabbar">
          <div class="tab-active-indicator">
            ${icon('file-text', { size: 15 })}
            <span>${meta.file}</span>
          </div>

          <div class="compiler-meta-badge">
            <span class="flex items-center gap-1.5">
              <span class="w-2 h-2 rounded-full bg-primary inline-block"></span>
              Compiler: ${meta.compiler}
            </span>
            <button type="button" class="icon-btn" id="btn-reset-code" title="Reset to original code" aria-label="Reset code">
              ${icon('rotate-ccw', { size: 15 })}
            </button>
          </div>
        </div>

        <div class="editor-scroll-pane">
          <div class="code-line-gutter" id="editor-gutter" aria-hidden="true">${lineNumbers}</div>
          <div class="editor-code-container">
            <pre class="code-highlight-layer" id="code-highlight-layer" aria-hidden="true"><code id="code-highlight-content">${highlightCode(initialCode, meta.key)}</code></pre>
            <textarea class="code-main-textarea" id="code-editor" spellcheck="false" autocomplete="off" autocapitalize="off" aria-label="Code editor" ${isPredict ? 'readonly' : ''}>${escapeHtml(initialCode)}</textarea>
          </div>
        </div>

        ${isPredict ? `
          <div class="predict-box">
            <div class="text-xs font-semibold text-tertiary mb-1">What will this code output?</div>
            <input type="text" class="predict-input" id="predict-input" placeholder="Type expected stdout..." autocomplete="off" maxlength="500" />
          </div>
        ` : ''}

        <div class="editor-action-strip">
          <div class="action-btns-group">
            ${!isPredict ? `
              <button class="btn-run-sim" id="btn-run-sim" type="button">
                ${icon('play', { size: 15 })}
                <span>Run</span>
              </button>
            ` : ''}
            <button class="btn-submit-green" id="btn-submit-code" type="button">
              ${icon('check', { size: 15 })}
              <span id="submit-label">Submit fix</span>
            </button>
          </div>

          <div class="sandbox-indicator" id="run-status">
            <span class="w-2 h-2 rounded-full bg-primary inline-block"></span>
            <span id="run-status-text">Idle</span>
          </div>
        </div>

        <div class="console-resizer" id="console-resizer" role="separator" aria-orientation="horizontal" title="Drag to resize"></div>
        <div class="console-container" id="console-container">
          <div class="console-tabbar">
            <div class="console-tab-group" role="tablist">
              <button class="console-tab-btn active" id="tab-stdout" type="button" role="tab" aria-selected="true">
                <span class="w-1.5 h-1.5 rounded-full bg-primary inline-block"></span>
                <span>Output</span>
              </button>
              <button class="console-tab-btn" id="tab-diag" type="button" role="tab" aria-selected="false">
                ${icon('triangle-alert', { size: 13 })}
                <span>Diagnostics</span>
              </button>
              <button class="console-tab-btn" id="tab-ai" type="button" role="tab" aria-selected="false">
                ${icon('lightbulb', { size: 13 })}
                <span>Explain</span>
              </button>
            </div>

            <div class="flex items-center gap-2 text-outline">
              <button type="button" class="icon-btn" id="btn-clear-term" title="Clear console" aria-label="Clear console">${icon('ban', { size: 15 })}</button>
              <button type="button" class="icon-btn" id="btn-toggle-console" title="Resize console" aria-label="Toggle console height">${icon('chevrons-up-down', { size: 15 })}</button>
            </div>
          </div>

          <pre class="console-output-pre" id="console-output" aria-live="polite">Ready. Run tries your code, Submit fix checks it.
[${meta.compiler}] simulated: nothing is executed
hunt@sandbox:~$ █</pre>
        </div>

        <div class="editor-shortcuts-bar">
          <div><kbd>Ctrl</kbd> + <kbd>Enter</kbd> Run</div>
          <div><kbd>Ctrl</kbd> + <kbd>S</kbd> Submit</div>
          <div><kbd>Tab</kbd> Indent 4 Spaces</div>
        </div>
      </main>
    </div>

    <div id="explanation-modal-slot"></div>
  </div>
  `;
}

export function init(params) {
  const challengeId = params.id;
  if (!challengeId) return;
  const challenge = getChallengeById(challengeId);
  if (!challenge) return;

  cleanup(); // never stack timers/listeners from a previous visit

  const abort = new AbortController();
  activeAbort = abort;
  const on = (el, type, fn, opts) => { if (el) el.addEventListener(type, fn, { signal: abort.signal, ...opts }); };
  document.querySelectorAll('.hunt-workspace-root [data-preview-signup]').forEach(btn =>
    on(btn, 'click', () => openAuthModal({ register: true, onSuccess: () => navigate('/dashboard') })));

  const mission = startMission(challengeId);
  const isPredict = challenge.mode === 'predict-output';
  const meta = langMeta(challenge.language);
  const originalCode = String(challenge.buggyCode || challenge.initialCode || '');

  const codeEditor = document.getElementById('code-editor');
  const gutterEl = document.getElementById('editor-gutter');
  const predictInput = document.getElementById('predict-input');
  const runBtn = document.getElementById('btn-run-sim');
  const submitBtn = document.getElementById('btn-submit-code');
  const submitLabel = document.getElementById('submit-label');
  const skipBtn = document.getElementById('btn-skip-mission');
  const consoleOut = document.getElementById('console-output');
  const consoleBox = document.getElementById('console-container');
  const timerText = document.getElementById('timer-text');
  const timerContainer = document.getElementById('hunt-timer');
  const livesDisplay = document.getElementById('lives-display');
  const runStatusText = document.getElementById('run-status-text');
  const highlightLayer = document.getElementById('code-highlight-layer');
  const highlightContent = document.getElementById('code-highlight-content');

  // ---- helpers ---------------------------------------------------------------
  const setConsole = (text, color) => {
    if (!consoleOut) return;
    consoleOut.style.color = color;
    consoleOut.textContent = text + '\n\nhunt@sandbox:~$ █';
    consoleOut.scrollTop = 0;
  };

  const setMatrix = (checks) => {
    const ids = { structure: 'matrix-structure', fix: 'matrix-fix', regression: 'matrix-regression' };
    (checks || []).forEach(c => {
      const el = document.getElementById(ids[c.id]);
      if (!el) return;
      el.classList.toggle('passed', !!c.passed);
      el.classList.toggle('failed', !c.passed);
      const pill = el.querySelector('.matrix-status-pill');
      if (pill) pill.textContent = c.passed ? 'Passed' : 'Failed';
      const desc = el.querySelector('.matrix-desc');
      if (desc && c.detail) desc.textContent = c.detail;
      const ico = el.querySelector('.matrix-ico');
      if (ico) ico.innerHTML = icon(c.passed ? 'circle-check' : 'circle-x', { size: 16 });
    });
  };

  const currentAnswer = () => (isPredict ? (predictInput ? predictInput.value.trim() : '') : (codeEditor ? codeEditor.value : ''));

  // ---- editor: highlight + gutter (rAF-throttled so typing never lags) ---------
  let highlightQueued = false;
  const updateHighlight = () => {
    if (!codeEditor) return;
    if (highlightContent) highlightContent.innerHTML = highlightCode(codeEditor.value, meta.key) + '\n';
    if (gutterEl) {
      const lines = codeEditor.value.split('\n').length;
      const want = Math.max(lines, 12);
      if (gutterEl.dataset.lines !== String(want)) {
        gutterEl.dataset.lines = String(want);
        gutterEl.textContent = Array.from({ length: want }, (_, i) => i + 1).join('\n');
      }
    }
  };
  const queueHighlight = () => {
    if (highlightQueued) return;
    highlightQueued = true;
    requestAnimationFrame(() => { highlightQueued = false; updateHighlight(); });
  };

  let draftTimer = null;
  const queueDraftSave = () => {
    clearTimeout(draftTimer);
    draftTimer = setTimeout(() => saveDraft(currentAnswer()), 400);
  };

  // Restore the in-progress answer after a refresh
  if (mission && typeof mission.draft === 'string' && mission.draft) {
    if (isPredict && predictInput) predictInput.value = mission.draft;
    else if (codeEditor) codeEditor.value = mission.draft;
  }
  updateHighlight();

  if (codeEditor) {
    on(codeEditor, 'input', () => { queueHighlight(); queueDraftSave(); });
    on(codeEditor, 'scroll', () => {
      if (highlightLayer) {
        highlightLayer.scrollTop = codeEditor.scrollTop;
        highlightLayer.scrollLeft = codeEditor.scrollLeft;
      }
      if (gutterEl) gutterEl.scrollTop = codeEditor.scrollTop;
    });
    on(codeEditor, 'keydown', (e) => {
      if (e.key === 'Tab' && !isPredict) {
        e.preventDefault();
        const start = codeEditor.selectionStart;
        const end = codeEditor.selectionEnd;
        codeEditor.setRangeText('    ', start, end, 'end');
        queueHighlight();
        queueDraftSave();
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        if (runBtn) runBtn.click();
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (submitBtn) submitBtn.click();
      }
    });
  }
  if (predictInput) {
    on(predictInput, 'input', queueDraftSave);
    on(predictInput, 'keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); submitBtn && submitBtn.click(); } });
  }

  const resetBtn = document.getElementById('btn-reset-code');
  on(resetBtn, 'click', () => {
    if (!codeEditor || isPredict) return;
    codeEditor.value = originalCode;
    updateHighlight();
    saveDraft(originalCode);
    ['matrix-structure', 'matrix-fix', 'matrix-regression'].forEach(id => {
      const el = document.getElementById(id);
      if (el) { el.classList.remove('passed', 'failed'); const p = el.querySelector('.matrix-status-pill'); if (p) p.textContent = 'Pending'; }
    });
    showToast('Code restored to initial state', 'info');
  });

  on(document.getElementById('btn-clear-term'), 'click', () => {
    if (consoleOut) { consoleOut.style.color = ''; consoleOut.textContent = 'hunt@sandbox:~$ █'; }
  });

  // ---- console: height toggle + drag-to-resize ---------------------------------
  const toggleConsole = document.getElementById('btn-toggle-console');
  on(toggleConsole, 'click', () => {
    if (!consoleBox) return;
    const big = consoleBox.classList.toggle('console-expanded');
    consoleBox.style.height = '';
    if (!big) consoleBox.style.removeProperty('--console-h');
  });
  const resizer = document.getElementById('console-resizer');
  if (resizer && consoleBox) {
    on(resizer, 'pointerdown', (e) => {
      e.preventDefault();
      resizer.setPointerCapture(e.pointerId);
      const startY = e.clientY;
      const startH = consoleBox.getBoundingClientRect().height;
      consoleBox.classList.add('is-resizing');
      let raf = 0;
      const move = (ev) => {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() => {
          const next = Math.max(90, Math.min(window.innerHeight * 0.65, startH + (startY - ev.clientY)));
          consoleBox.style.height = next + 'px';
        });
      };
      const up = () => {
        consoleBox.classList.remove('is-resizing');
        resizer.removeEventListener('pointermove', move);
        resizer.removeEventListener('pointerup', up);
        resizer.removeEventListener('pointercancel', up);
      };
      resizer.addEventListener('pointermove', move);
      resizer.addEventListener('pointerup', up);
      resizer.addEventListener('pointercancel', up);
    });
  }

  // console tabs (output / diagnostics / AI debugger) share one pane
  const tabs = {
    'tab-stdout': () => lastOutput.stdout,
    'tab-diag': () => lastOutput.diag,
    'tab-ai': () => lastOutput.ai
  };
  const lastOutput = { stdout: null, diag: null, ai: null, color: '' };
  Object.keys(tabs).forEach(id => {
    on(document.getElementById(id), 'click', () => {
      Object.keys(tabs).forEach(other => {
        const b = document.getElementById(other);
        if (b) { b.classList.toggle('active', other === id); b.setAttribute('aria-selected', String(other === id)); }
      });
      const text = tabs[id]();
      if (consoleOut) {
        consoleOut.style.color = id === 'tab-stdout' ? lastOutput.color : '';
        consoleOut.textContent = (text || (id === 'tab-stdout' ? 'hunt@sandbox:~$ █' : 'Nothing to show yet. Run or submit your code first.')) + (text ? '\n\nhunt@sandbox:~$ █' : '');
      }
    });
  });
  const publishOutput = (kind, text, diagnostics, ai) => {
    lastOutput.stdout = text;
    lastOutput.color = kind === 'ok' ? 'var(--accent-primary)' : 'var(--accent-danger)';
    lastOutput.diag = diagnostics && diagnostics.length ? diagnostics.map((d, i) => `${i + 1}. ${d}`).join('\n') : (kind === 'ok' ? 'No diagnostics. Clean build.' : null);
    lastOutput.ai = ai || null;
    document.getElementById('tab-stdout')?.click();
  };

  // ---- timer -----------------------------------------------------------------
  let expiredNotified = false;
  const updateTimer = () => {
    if (!mission || !mission.timeLimit || !timerText) return;
    const elapsed = Math.floor((Date.now() - mission.startTime) / 1000);
    const remaining = Math.max(0, mission.timeLimit - elapsed);
    timerText.textContent = `${pad(Math.floor(remaining / 60))}:${pad(remaining % 60)}`;
    if (timerContainer) timerContainer.classList.toggle('warning', remaining <= 30);
    if (remaining === 0 && !expiredNotified) {
      expiredNotified = true;
      clearInterval(timerInterval);
      showToast("Time's up! You can still solve it, but the speed bonus is gone.", 'warning');
    }
  };
  if (mission && mission.timeLimit) {
    timerInterval = setInterval(updateTimer, 1000);
    updateTimer();
  }

  // ---- hint panel ---------------------------------------------------------------
  const hintTab = document.getElementById('hint-tab-hint');
  const solTab = document.getElementById('hint-tab-solution');
  const hintPane = document.getElementById('hint-pane-hint');
  const solPane = document.getElementById('hint-pane-solution');
  const switchPane = (which) => {
    const showSol = which === 'solution';
    hintTab?.classList.toggle('active', !showSol);
    solTab?.classList.toggle('active', showSol);
    hintTab?.setAttribute('aria-selected', String(!showSol));
    solTab?.setAttribute('aria-selected', String(showSol));
    hintPane?.classList.toggle('hidden', showSol);
    solPane?.classList.toggle('hidden', !showSol);
  };
  on(hintTab, 'click', () => switchPane('hint'));
  on(solTab, 'click', () => switchPane('solution'));

  const hintBtn = document.getElementById('btn-request-hint');
  const hintList = document.getElementById('hint-list');
  const hintCountSpan = document.getElementById('hint-count');
  const addHint = (text, n) => {
    if (!hintList) return;
    const li = document.createElement('li');
    li.className = 'hint-item';
    li.innerHTML = `<span class="hint-n">${n}</span><span>${escapeHtml(text)}</span>`;
    hintList.appendChild(li);
  };
  const totalHints = getTotalHints(challenge);
  getUnlockedHints().forEach((text, i) => addHint(text, i + 1));
  if (hintCountSpan) hintCountSpan.textContent = String(mission ? mission.hintsUsed : 0);
  if (hintBtn && mission && mission.hintsUsed >= totalHints) hintBtn.disabled = true;
  if (hintBtn && totalHints === 0) hintBtn.disabled = true;

  on(hintBtn, 'click', () => {
    const h = useHint();
    if (h.success) {
      addHint(h.hint, h.hintsUsed);
      if (hintCountSpan) hintCountSpan.textContent = String(h.hintsUsed);
      if (h.hintsUsed >= h.totalHints) hintBtn.disabled = true;
    } else {
      showToast(h.message, 'warning');
    }
  });

  // full solution
  const solLocked = document.getElementById('solution-locked');
  const solOpen = document.getElementById('solution-open');
  const solCode = document.getElementById('solution-code');
  let solutionText = '';
  const showSolution = (solution) => {
    solutionText = solution.copyText;
    if (solCode) {
      solCode.innerHTML = solution.isPredict ? escapeHtml(solutionText) : highlightCode(solution.code, meta.key);
    }
    const altsEl = document.getElementById('solution-alts');
    if (altsEl && !solution.isPredict) altsEl.innerHTML = alternativesHtml(solutionAlternatives(challenge), meta.key);
    solLocked?.classList.add('hidden');
    solOpen?.classList.remove('hidden');
  };
  if (mission && mission.solutionViewed) {
    const r = revealSolution();
    if (r.success) showSolution(r.solution);
  }
  on(document.getElementById('btn-reveal-solution'), 'click', () => {
    const r = revealSolution();
    if (!r.success) { showToast(r.message, 'warning'); return; }
    showSolution(r.solution);
    showToast('Solution revealed. Finishing this mission now awards 30% XP.', 'info');
  });
  on(document.getElementById('btn-hide-solution'), 'click', () => {
    solOpen?.classList.add('hidden');
    solLocked?.classList.remove('hidden');
  });
  on(document.getElementById('btn-copy-solution'), 'click', async () => {
    const label = document.getElementById('copy-solution-label');
    let ok = false;
    try {
      await navigator.clipboard.writeText(solutionText);
      ok = true;
    } catch (e) {
      // Clipboard API needs a secure context; fall back to a hidden textarea
      const ta = document.createElement('textarea');
      ta.value = solutionText;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
      ta.remove();
    }
    if (label) {
      label.textContent = ok ? 'Copied' : 'Copy failed';
      setTimeout(() => { label.textContent = 'Copy'; }, 1600);
    }
  });
  on(document.getElementById('btn-apply-solution'), 'click', () => {
    if (isPredict) {
      if (predictInput) { predictInput.value = solutionText; predictInput.focus(); queueDraftSave(); }
    } else if (codeEditor) {
      codeEditor.value = solutionText;
      updateHighlight();
      saveDraft(solutionText);
      codeEditor.focus();
    }
    showToast(isPredict ? 'Answer filled in. Press Submit.' : 'Solution applied to the editor. Press Submit Fix.', 'success');
  });

  // ---- run (simulate) ---------------------------------------------------------------
  on(runBtn, 'click', () => {
    if (!codeEditor) return;
    try {
      const code = codeEditor.value;
      const sim = simulateExecution(code, challenge);
      const verdict = verifySubmission(challenge, code);
      setMatrix(verdict.checks);
      if (runStatusText) runStatusText.textContent = `Ran in ${sim.runtimeMs} ms`;
      if (sim.success) publishOutput('ok', sim.stdout, sim.diagnostics);
      else publishOutput('error', sim.stderr, sim.diagnostics, challenge.explanation ? `Why it fails: ${challenge.explanation}` : null);
    } catch (err) {
      console.error('[HUNT] Run failed:', err);
      publishOutput('error', 'The sandbox hit an unexpected error. Your code was not lost; try again.');
    }
  });

  // ---- submit -----------------------------------------------------------------------
  let submitting = false;
  const openExplanationModal = (fivePoints, result, nextCh) => {
    const slot = document.getElementById('explanation-modal-slot');
    if (!slot) return;

    const rewardChip = result.isFirstCompletion
      ? `+${result.xpEarned} XP · +${result.coinsEarned} coins`
      : 'Already solved · no repeat XP';
    const ratingDeltaStr = result.adaptive && result.adaptive.delta !== 0
      ? ` (${result.adaptive.delta > 0 ? '+' : ''}${result.adaptive.delta})`
      : '';
    const ratingChip = result.adaptive
      ? `<span class="rating-chip">Rating ${result.adaptive.rating}${ratingDeltaStr}</span>`
      : '';
    const solutionNote = result.isFirstCompletion && result.solutionViewed
      ? `<p class="solution-xp-note">You viewed the solution, so this paid ${result.solutionXpPercent}% XP.</p>`
      : '';
    // Quick Preview: finish the free missions, then ask for a real account instead of walking into a locked one
    const previewing = isPreviewMode();
    const previewNextId = previewing ? nextPreviewChallengeId(challenge.id) : null;
    const adaptiveNext = !previewing && isAdaptiveSession();
    const nextLabel = previewing
      ? (previewNextId ? 'Next free mission' : 'Sign up to continue')
      : (nextCh ? (adaptiveNext ? 'Next adaptive mission' : 'Next mission') : 'Finish zone');
    const previewNote = previewing
      ? `<p class="preview-signup-note">${escapeHtml(unlockAllText())}. The XP you earn here moves to your new account.</p>`
      : '';
    const rootCause = getRootCause(challenge);
    prefetchStanding(); // so the Share Result click can copy synchronously with the player's rank
    const levelUp = result.leveledUp ? `<div class="levelup-chip">${icon('trending-up', { size: 16 })}Level ${result.newLevel}</div>` : '';
    const achievements = (result.achievementsUnlocked || []).map(a => `<span class="ach-chip">${achievementIcon(a, { size: 15 })}${escapeHtml(a.name)}</span>`).join('');

    slot.innerHTML = `
      <div class="modal-backdrop" id="solution-modal" role="dialog" aria-modal="true" aria-labelledby="solution-modal-title">
        <div class="modal-card">
          <div class="modal-head">
            <h3 id="solution-modal-title" class="font-headline-md text-headline-md font-bold text-primary flex items-center gap-2">
              ${icon('circle-check', { size: 20, cls: 'text-primary' })}
              <span>Fixed</span>
            </h3>
            <div class="modal-head-chips">${ratingChip}<span class="reward-chip">${escapeHtml(rewardChip)}</span></div>
          </div>
          ${solutionNote}
          ${previewNote}
          <div class="modal-body">
            ${levelUp}${achievements ? `<div class="ach-row">${achievements}</div>` : ''}
            <div class="why-callout" id="why-bug-callout">
              <h4>${icon('lightbulb', { size: 16 })} Why this bug happened <span class="why-lang">${escapeHtml(rootCause.language)}</span></h4>
              <p>${renderRootCauseText(rootCause.text, escapeHtml)}</p>
            </div>
            <div class="breakdown-card"><h4 class="text-primary">What was wrong</h4><p>${escapeHtml(fivePoints.whatWasWrong)}</p></div>
            <div class="breakdown-card"><h4 class="text-tertiary">Why it happened</h4><p>${escapeHtml(fivePoints.whyItOccurred)}</p></div>
            <div class="breakdown-card"><h4 class="text-secondary">Concept</h4><p>${escapeHtml(fivePoints.conceptInvolved)}</p></div>
            <div class="breakdown-card"><h4 class="text-primary-fixed">Correct code</h4><pre class="solution-code">${escapeHtml(fivePoints.correctSolution)}</pre></div>
            <div class="breakdown-card accent"><h4 class="text-primary">Next time</h4><p>${escapeHtml(fivePoints.preventionTip)}</p></div>
          </div>
          <div class="modal-foot">
            <button class="btn-modal-secondary" id="btn-back-map" type="button">Map</button>
            <button class="btn-modal-secondary" id="btn-share-result" type="button">${icon('share-2', { size: 16 })}Share</button>
            <button class="btn-modal-primary" id="btn-next-mission" type="button"><span>${nextLabel}</span>${icon('arrow-right', { size: 16 })}</button>
          </div>
        </div>
      </div>
    `;

    const next = document.getElementById('btn-next-mission');
    on(document.getElementById('btn-back-map'), 'click', () => navigate('/map'));
    on(document.getElementById('btn-share-result'), 'click', () => {
      const player = getPlayer();
      const standing = getCachedStanding();
      shareText(challengeShareText({
        challenge,
        result,
        stats: { level: getLevelFromXP(player.xp).level, bugsFixed: player.totalBugsFixed || 0 },
        rank: standing && standing.rank,
        total: standing && standing.total
      }));
    });
    on(next, 'click', () => {
      if (previewing) {
        if (previewNextId) navigate(`/hunt/${previewNextId}`);
        else openAuthModal({ register: true, onSuccess: () => navigate('/dashboard') });
        return;
      }
      navigate(nextCh ? `/hunt/${nextCh.id}` : '/map');
    });
    if (next) next.focus();
  };

  const processSubmission = () => {
    if (submitting) return;
    const answer = currentAnswer();
    if (isPredict && !answer) {
      showToast('Type the output you expect first.', 'warning');
      predictInput && predictInput.focus();
      return;
    }

    submitting = true;
    if (submitBtn) submitBtn.disabled = true;
    if (runBtn) runBtn.disabled = true;
    if (submitLabel) submitLabel.textContent = 'Checking…';
    if (runStatusText) runStatusText.textContent = 'Checking…';

    // Yield one frame so the "verifying" state paints before the (synchronous) check runs
    requestAnimationFrame(() => setTimeout(() => {
      try {
        const result = submitAnswer(answer);
        if (result.noMission) {
          startMission(challengeId);
          showToast('Mission session restarted. Please submit again.', 'warning');
          return;
        }
        setMatrix(result.checks);

        if (result.success) {
          clearInterval(timerInterval);
          saveDraft('');
          showToast(result.leveledUp ? `Level up! You reached level ${result.newLevel}.` : 'Solution verified! Excellent work.', 'success');
          publishOutput('ok',
            `[HUNT Verification Engine]\n✓ All verification assertions passed.\n✓ Output matches expected result.\n` +
            (result.isFirstCompletion ? `+${result.xpEarned} XP · +${result.coinsEarned} coins` : 'Already solved: no repeat rewards.'));
          if (runStatusText) runStatusText.textContent = 'Verified';

          const fivePoints = generateFivePointExplanation(challenge);
          const track = getTrack();
          let nextCh = null;
          if (isAdaptiveSession() && !isPreviewMode()) {
            const adaptPick = pickAdaptiveChallenge(getPlayer(), { track, excludeId: challenge.id });
            nextCh = adaptPick.challenge || pickAdaptiveChallenge(getPlayer(), { track: 'all', excludeId: challenge.id }).challenge;
          } else {
            // Next mission follows the same order the map shows: the chosen language track, Easy to Hard, shuffled per account
            const seq = orderByDifficulty(getChallengesByZone(challenge.zone).filter(c => track === 'all' || c.language === track), 'zone:' + challenge.zone);
            const at = seq.findIndex(c => c.id === challenge.id);
            nextCh = at >= 0 && at < seq.length - 1 ? seq[at + 1] : null;
          }
          setTimeout(() => openExplanationModal(fivePoints, result, nextCh), 450);
        } else {
          if (livesDisplay) {
            const p = getPlayer();
            livesDisplay.innerHTML = heartsMarkup(p.lives, p.maxLives);
          }
          const sim = isPredict ? null : simulateExecution(answer, challenge);
          const body = isPredict
            ? `[Verification Failure]\n${result.summary}\nTrace the program step by step, or open the Hint panel.`
            : (sim && sim.stderr) || `[Verification Failure]\n${result.summary}`;
          publishOutput('error', body, sim ? sim.diagnostics : [result.summary]);
          showToast(result.summary || 'Not quite fixed yet.', 'error');
          if (runStatusText) runStatusText.textContent = 'Not fixed yet';
          submitBtn?.classList.add('shake');
          setTimeout(() => submitBtn?.classList.remove('shake'), 450);
        }
      } catch (err) {
        console.error('[HUNT] Submission failed:', err);
        publishOutput('error', 'Something went wrong while verifying. Your code was not lost; please try again.');
        showToast('Verification error. Please try again.', 'error');
      } finally {
        submitting = false;
        if (submitBtn) submitBtn.disabled = false;
        if (runBtn) runBtn.disabled = false;
        if (submitLabel) submitLabel.textContent = isPredict ? 'Submit answer' : 'Submit fix';
      }
    }, 0));
  };
  if (submitLabel && isPredict) submitLabel.textContent = 'Submit answer';
  on(submitBtn, 'click', processSubmission);

  // ---- skip -------------------------------------------------------------------------
  on(skipBtn, 'click', () => {
    if (confirm('Skip this challenge? You will lose a life.')) {
      skipMission();
      navigate('/map');
    }
  });
}

export function cleanup() {
  if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
  if (activeAbort) { activeAbort.abort(); activeAbort = null; }
}


/** "Also valid alternatives" under a revealed solution. Every entry has been accepted by the checker. */
export function alternativesHtml(alts, langKey) {
  const general = 'The checker also accepts formatting changes and equivalent forms such as i++ / ++i / i += 1, p == NULL / !p, and i < n / i <= n - 1.';
  if (!alts.length) return `<div class="solution-alts-head">Also valid</div><p class="solution-alt-note">${escapeHtml(general)}</p>`;
  const seenNotes = new Set();
  const items = alts.map(a => {
    const note = seenNotes.has(a.note) ? '' : a.note;
    seenNotes.add(a.note);
    return `<li class="solution-alt">
      <pre class="solution-alt-code"><code>${highlightCode(a.code, langKey)}</code></pre>
      ${a.replaces ? `<div class="solution-alt-replaces">instead of <code>${escapeHtml(a.replaces)}</code></div>` : ''}
      ${note ? `<p class="solution-alt-note">${escapeHtml(note)}</p>` : ''}
    </li>`;
  }).join('');
  return `<div class="solution-alts-head">Also valid alternatives</div><ul class="solution-alt-list">${items}</ul><p class="solution-alt-note">${escapeHtml(general)}</p>`;
}
