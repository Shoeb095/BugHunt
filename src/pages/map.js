import { getZones, getZoneProgress } from '../data/zones.js';
import { getChallengeById } from '../data/challenges.js';
import { getPlayer } from '../game/player.js';
import { getLevelFromXP } from '../game/xp.js';
import { navigate } from '../router.js';
import { hasCompletedMission } from '../game/player.js';
import { isPreviewMode, isPreviewChallengeId, previewBannerHtml, PREVIEW_BANNER_CSS, unlockAllText } from '../game/preview.js';
import { openAuthModal } from '../game/auth.js';
import { escapeHtml } from '../utils/helpers.js';
import { getTrack, setTrack } from '../utils/track.js';
import { orderByDifficulty, shuffleButtonHtml } from '../game/order.js';
import { mockTimerControlHtml } from '../game/mock-timer.js';
import { icon, zoneIcon, langIcon } from '../utils/icons.js';
import { adaptiveBannerHtml, adaptiveBannerCss, setAdaptiveSession } from '../game/adaptive.js';
import { bindSmartPracticeButtons } from '../game/smart-practice.js';

const ZONE_INK = ['var(--mod-hunt)', 'var(--mod-learn)', 'var(--mod-errors)', 'var(--mod-codeiq)', 'var(--mod-boss)', 'var(--mod-vault)'];
const exploreLabel = (count) => `${count} mission${count === 1 ? '' : 's'}${icon('arrow-right', { size: 15, stroke: 2 })}`;

let activeLanguage = 'all';
let activeDifficulty = 'all';
let searchQuery = '';
let activeZoneId = null;

const DIFF_ORDER = { Easy: 0, Medium: 1, Hard: 2 };

export function render(params) {
  activeLanguage = getTrack();
  const player = getPlayer();
  if (!player) return `<div class="p-8 text-center text-secondary">Loading player profile...</div>`;

  const currentLevel = getLevelFromXP(player.xp);
  const zones = getZones();
  const guest = isPreviewMode();

  return `
  <div class="mission-map-view">
    <style>
      ${PREVIEW_BANNER_CSS}
      .preview-banner { border: 1px solid rgba(var(--rgb-4edea3), 0.25); border-radius: var(--radius-md, 8px); margin-bottom: 1.25rem; }
      .mission-item.preview-locked { opacity: 0.85; }
      .btn-solve-bug.locked { background: transparent; color: var(--accent-warning, var(--tx-ffb95f)); border-color: rgba(var(--rgb-ffb95f), 0.35); }
      .mission-map-view {
        box-sizing: border-box;
        width: 100%;
        max-width: 1200px;
        margin: 0 auto;
        padding: 2rem 1.5rem 4rem;
        color: var(--text-primary);
        font-family: var(--font-body);
      }

      /* Phones (375px): nothing may be wider than the screen */
      @media (max-width: 600px) {
        .mission-map-view { padding: 1.25rem 0.75rem 3rem; min-width: 0; }
        .map-topbar { align-items: stretch; gap: 1rem; margin-bottom: 1.25rem; }
        .map-title-area h1 { font-size: 1.4rem; }
        .map-stats-strip { flex-wrap: wrap; max-width: 100%; }
        .map-controls-row { flex-direction: column; align-items: stretch; gap: 0.75rem; }
        .lang-filter-group, .diff-filter-group { flex-wrap: wrap; justify-content: center; max-width: 100%; }
        .lang-btn { padding: 0.4rem 0.65rem; }
        .diff-btn { flex: 1 1 auto; padding: 0.45rem 0.5rem; }
      }

      .map-topbar {
        display: flex;
        justify-content: space-between;
        align-items: flex-end;
        flex-wrap: wrap;
        gap: 1.5rem;
        padding-bottom: 1.5rem;
        border-bottom: 1px solid var(--border-color);
        margin-bottom: 2rem;
      }

      .map-title-area h1 {
        font-size: 1.8rem;
        font-weight: 700;
        color: var(--text-heading);
        margin: 0 0 0.25rem 0;
        letter-spacing: -0.02em;
      }

      .map-title-area p {
        color: var(--text-secondary);
        font-size: 0.95rem;
        margin: 0;
      }

      .map-stats-strip {
        display: flex;
        align-items: center;
        gap: 1.5rem;
        background: var(--bg-secondary);
        border: 1px solid var(--border-color);
        padding: 0.6rem 1.2rem;
        border-radius: var(--radius-md);
      }

      .map-stat-item {
        display: flex;
        flex-direction: column;
      }

      .map-stat-label {
        font-size: 0.72rem;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: var(--text-muted);
      }

      .map-stat-val {
        font-size: 1.05rem;
        font-weight: 700;
        color: var(--text-heading);
        font-family: var(--font-code);
      }

      /* Controls & Filter Bar */
      .map-controls-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        flex-wrap: wrap;
        gap: 1rem;
        margin-bottom: 2rem;
      }

      .lang-filter-group {
        display: flex;
        background: var(--bg-secondary);
        border: 1px solid var(--border-color);
        border-radius: var(--radius-md);
        padding: 3px;
        gap: 2px;
      }

      .lang-btn {
        background: transparent;
        border: none;
        color: var(--text-secondary);
        padding: 0.45rem 0.9rem;
        font-size: 0.85rem;
        font-weight: 600;
        border-radius: var(--radius-sm);
        cursor: pointer;
        transition: all 0.15s ease;
      }

      .lang-btn:hover {
        color: var(--text-primary);
        background: rgb(var(--ink) / calc(0.05 * var(--ink-k)));
      }

      .lang-btn.active {
        background: var(--bg-tertiary);
        color: var(--text-heading);
        border: 1px solid var(--border-color);
      }

      .diff-filter-group {
        display: flex;
        background: var(--bg-secondary);
        border: 1px solid var(--border-color);
        border-radius: var(--radius-md);
        padding: 3px;
        gap: 2px;
      }

      .diff-btn {
        background: transparent;
        border: 1px solid transparent;
        color: var(--text-secondary);
        padding: 0.4rem 0.75rem;
        font-size: 0.8rem;
        font-weight: 600;
        border-radius: var(--radius-sm);
        cursor: pointer;
        transition: all 0.15s ease;
      }

      .diff-btn:hover {
        color: var(--text-primary);
        background: rgb(var(--ink) / calc(0.05 * var(--ink-k)));
      }

      .diff-btn.active[data-diff="all"] {
        background: var(--bg-tertiary);
        color: var(--text-heading);
        border-color: var(--border-color);
      }
      .diff-btn.active[data-diff="Easy"] {
        background: rgba(var(--rgb-4edea3), 0.15);
        color: var(--tx-4edea3);
        border-color: rgba(var(--rgb-4edea3), 0.4);
      }
      .diff-btn.active[data-diff="Medium"] {
        background: rgba(var(--rgb-ffb95f), 0.15);
        color: var(--tx-ffb95f);
        border-color: rgba(var(--rgb-ffb95f), 0.4);
      }
      .diff-btn.active[data-diff="Hard"] {
        background: rgba(var(--rgb-f87171), 0.15);
        color: var(--tx-f87171);
        border-color: rgba(var(--rgb-f87171), 0.4);
      }

      .drawer-diff-bar {
        display: flex;
        gap: 0.35rem;
        padding: 0.65rem 1.5rem;
        border-bottom: 1px solid var(--border-color);
        background: var(--bg-primary);
        align-items: center;
        flex-wrap: wrap;
      }
      .drawer-diff-label {
        font-size: 0.72rem;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: var(--text-muted);
        margin-right: 0.35rem;
        font-weight: 600;
      }

      .map-search-input {
        background: var(--bg-secondary);
        border: 1px solid var(--border-color);
        border-radius: var(--radius-md);
        padding: 0.5rem 0.9rem;
        color: var(--text-primary);
        font-size: 0.875rem;
        width: 260px;
        transition: border-color 0.15s ease;
      }

      .map-search-input:focus {
        outline: none;
        border-color: var(--accent-secondary);
      }

      /* Zone Grid */
      .zones-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(360px, 1fr));
        gap: 1.5rem;
      }

      .zone-card {
        background: var(--bg-secondary);
        border: 1px solid var(--border-color);
        border-radius: var(--radius-lg);
        padding: 1.5rem;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        transition: transform 0.15s ease, border-color 0.15s ease;
        position: relative;
        overflow: hidden;
      }

      .zone-card:hover {
        border-color: var(--bd-444d56);
      }

      .zone-card.locked {
        opacity: 0.65;
        border-style: dashed;
      }

      .zone-card-header {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        margin-bottom: 1rem;
      }

      .zone-badge-wrap {
        display: flex;
        align-items: center;
        gap: 0.75rem;
      }

      .zone-icon-box {
        width: 46px;
        height: 46px;
        flex-shrink: 0;
        border-radius: 0.8rem;
        color: var(--zone-ink, var(--accent-primary));
        background: color-mix(in srgb, var(--zone-ink, var(--accent-primary)) 11%, transparent);
        box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--zone-ink, var(--accent-primary)) 22%, transparent);
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .zone-card.locked .zone-icon-box { color: var(--text-muted); background: var(--bg-tertiary); box-shadow: inset 0 0 0 1px var(--border-color); }

      .zone-card-title {
        font-size: 1.15rem;
        font-weight: 700;
        color: var(--text-heading);
        margin: 0 0 0.2rem 0;
      }

      .zone-card-req {
        font-size: 0.75rem;
        color: var(--text-muted);
        text-transform: none;
        font-weight: 600;
      }

      .zone-status-pill {
        font-size: 0.72rem;
        font-weight: 600;
        padding: 0.2rem 0.6rem;
        border-radius: var(--radius-sm);
        text-transform: uppercase;
        letter-spacing: 0.04em;
      }

      .status-cleared {
        background: rgba(var(--rgb-3fb950), 0.12);
        color: var(--accent-primary);
        border: 1px solid rgba(var(--rgb-3fb950), 0.3);
      }

      .status-available {
        background: var(--bg-tertiary);
        color: var(--text-secondary);
        border: 1px solid var(--border-color);
      }

      .status-locked {
        background: rgba(var(--rgb-6e7681), 0.15);
        color: var(--text-muted);
        border: 1px solid rgba(var(--rgb-6e7681), 0.3);
      }

      .zone-card-desc {
        color: var(--text-secondary);
        font-size: 0.875rem;
        line-height: 1.45;
        margin-bottom: 1.25rem;
        flex: 1;
      }

      .zone-langs-supported {
        display: flex;
        gap: 0.4rem;
        margin-bottom: 1.25rem;
      }

      .mini-lang-tag {
        font-size: 0.7rem;
        font-family: var(--font-code);
        background: var(--bg-tertiary);
        color: var(--text-secondary);
        padding: 0.15rem 0.45rem;
        border-radius: var(--radius-sm);
        border: 1px solid var(--border-color);
      }

      .zone-progress-box {
        margin-bottom: 1.25rem;
      }

      .zone-progress-label {
        display: flex;
        justify-content: space-between;
        font-size: 0.75rem;
        color: var(--text-muted);
        margin-bottom: 0.4rem;
      }

      .zone-progress-bar {
        height: 6px;
        background: var(--bg-tertiary);
        border-radius: var(--radius-full);
        overflow: hidden;
      }

      .zone-progress-fill {
        height: 100%;
        background: var(--accent-primary);
        transition: width 0.3s ease;
      }

      .btn-explore-zone {
        width: 100%;
        background: var(--bg-tertiary);
        border: 1px solid var(--border-color);
        color: var(--text-heading);
        font-size: 0.85rem;
        font-weight: 600;
        padding: 0.6rem 1rem;
        border-radius: var(--radius-md);
        cursor: pointer;
        display: flex;
        justify-content: center;
        align-items: center;
        gap: 0.5rem;
        transition: all 0.15s ease;
      }

      .btn-explore-zone:hover:not(:disabled) {
        background: var(--bg-tertiary);
        border-color: var(--accent-brand);
        color: var(--text-heading);
      }

      .btn-explore-zone:disabled {
        cursor: not-allowed;
        opacity: 0.6;
      }

      /* Modal / Drawer for Zone Missions */
      .missions-drawer-overlay {
        position: fixed;
        inset: 0;
        background: var(--scrim);
        z-index: 1000;
        display: none;
        align-items: center;
        justify-content: center;
        padding: 1.5rem;
      }

      .missions-drawer-overlay.active {
        display: flex;
      }

      .missions-drawer {
        background: var(--bg-card);
        border: 1px solid var(--border-color);
        border-radius: var(--radius-lg);
        width: 100%;
        max-width: 760px;
        max-height: 85vh;
        display: flex;
        flex-direction: column;
        overflow: hidden;
        box-shadow: var(--shadow-lg);
      }

      .drawer-header {
        padding: 1.25rem 1.5rem;
        border-bottom: 1px solid var(--border-color);
        display: flex;
        justify-content: space-between;
        align-items: center;
      }

      .drawer-title-area h2 {
        font-size: 1.25rem;
        font-weight: 700;
        color: var(--text-heading);
        margin: 0 0 0.2rem 0;
        display: flex;
        align-items: center;
        gap: 0.5rem;
      }

      .drawer-title-area p {
        font-size: 0.85rem;
        color: var(--text-secondary);
        margin: 0;
      }

      .btn-close-drawer {
        background: transparent;
        border: none;
        color: var(--text-muted);
        font-size: 1.3rem;
        cursor: pointer;
        padding: 0.25rem 0.5rem;
        border-radius: var(--radius-sm);
      }

      .btn-close-drawer:hover {
        color: var(--text-heading);
        background: var(--bg-tertiary);
      }

      .drawer-body {
        padding: 1.25rem 1.5rem;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 0.75rem;
      }

      .mission-item {
        background: var(--bg-primary);
        border: 1px solid var(--border-color);
        border-radius: var(--radius-md);
        padding: 0.9rem 1.1rem;
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 1rem;
        transition: border-color 0.15s ease;
      }

      /* Phones (375px): stack the card so the description gets the full width and the button stays on screen */
      @media (max-width: 600px) {
        .mission-item { flex-direction: column; align-items: stretch; padding: 0.8rem; gap: 0.7rem; }
        .mission-item-meta > span:first-child { flex: 1 1 100%; }
        .mission-item-meta > span:nth-child(2) { display: none; }
        .btn-solve-bug { width: 100%; }
      }

      .mission-item:hover {
        border-color: var(--bd-444d56);
      }

      .mission-item.completed {
        border-left: 3px solid var(--accent-primary);
      }

      .mission-item-info {
        flex: 1;
        min-width: 0;
      }

      .mission-item-title {
        font-size: 0.95rem;
        font-weight: 600;
        color: var(--text-heading);
        margin-bottom: 0.35rem;
        display: flex;
        align-items: center;
        gap: 0.5rem;
        flex-wrap: wrap;
      }

      .mission-item-meta {
        display: flex;
        flex-wrap: wrap;
        gap: 0.25rem 0.75rem;
        font-size: 0.75rem;
        color: var(--text-muted);
        align-items: center;
      }

      .lang-pill {
        font-family: var(--font-code);
        font-weight: 600;
        font-size: 0.7rem;
        padding: 0.1rem 0.4rem;
        border-radius: 3px;
        background: var(--bg-tertiary);
        color: var(--text-secondary);
        border: 1px solid var(--border-color);
        text-transform: uppercase;
      }

      .diff-pill {
        font-size: 0.7rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        padding: 0.15rem 0.5rem;
        border-radius: 4px;
        border: 1px solid transparent;
      }
      .diff-easy { color: var(--tx-4edea3); background: rgba(var(--rgb-4edea3), 0.14); border-color: rgba(var(--rgb-4edea3), 0.35); }
      .diff-medium { color: var(--tx-ffb95f); background: rgba(var(--rgb-ffb95f), 0.14); border-color: rgba(var(--rgb-ffb95f), 0.35); }
      .diff-hard { color: var(--tx-f87171); background: rgba(var(--rgb-f87171), 0.14); border-color: rgba(var(--rgb-f87171), 0.35); }
      .boss-pill {
        font-size: 0.68rem;
        font-weight: 700;
        text-transform: uppercase;
        padding: 0.12rem 0.45rem;
        border-radius: 4px;
        color: var(--tx-bc8cff);
        background: rgba(var(--rgb-bc8cff), 0.14);
        border: 1px solid rgba(var(--rgb-bc8cff), 0.35);
      }

      .btn-solve-bug {
        background: var(--bg-tertiary);
        border: 1px solid var(--border-color);
        color: var(--text-primary);
        font-size: 0.8rem;
        font-weight: 600;
        padding: 0.45rem 0.9rem;
        border-radius: var(--radius-sm);
        cursor: pointer;
        transition: all 0.15s ease;
        white-space: nowrap;
      }

      .btn-solve-bug:hover {
        background: var(--accent-brand);
        color: var(--on-brand);
        border-color: var(--accent-brand);
      }

      .btn-solve-bug.solved {
        background: rgba(var(--rgb-3fb950), 0.15);
        color: var(--accent-primary);
        border-color: rgba(var(--rgb-3fb950), 0.3);
      }
      ${adaptiveBannerCss()}
    </style>

    ${guest ? previewBannerHtml() : ''}
    <div class="map-topbar">
      <div class="map-title-area">
        <h1>Bug Hunt</h1>
        <p>Six zones, easiest first. New zones open as you level up.</p>
      </div>

      <div class="map-stats-strip">
        <div class="map-stat-item">
          <span class="map-stat-label">Level</span>
          <span class="map-stat-val">Lvl ${currentLevel.level} · ${currentLevel.rank.name}</span>
        </div>
        <div class="map-stat-item">
          <span class="map-stat-label">XP</span>
          <span class="map-stat-val">${player.xp}</span>
        </div>
        <div class="map-stat-item">
          <span class="map-stat-label">Solved</span>
          <span class="map-stat-val">${player.completedMissions ? player.completedMissions.length : 0}</span>
        </div>
      </div>
    </div>

    <!-- Filter and Search Row -->
    <div class="map-controls-row">
      <div class="lang-filter-group" id="lang-filter-bar">
        ${[['all', 'All'], ['c', 'C'], ['cpp', 'C++'], ['java', 'Java'], ['python', 'Python']].map(([id, label]) =>
          `<button class="lang-btn ${activeLanguage === id ? 'active' : ''}" data-lang="${id}">${langIcon(id, { size: 16 })}<span>${label}</span></button>`).join('')}
      </div>

      <div class="diff-filter-group" id="diff-filter-bar">
        <button class="diff-btn ${activeDifficulty === 'all' ? 'active' : ''}" data-diff="all">All</button>
        <button class="diff-btn ${activeDifficulty === 'Easy' ? 'active' : ''}" data-diff="Easy">Easy</button>
        <button class="diff-btn ${activeDifficulty === 'Medium' ? 'active' : ''}" data-diff="Medium">Medium</button>
        <button class="diff-btn ${activeDifficulty === 'Hard' ? 'active' : ''}" data-diff="Hard">Hard</button>
      </div>

      <input 
        type="text" 
        class="map-search-input" 
        id="map-search" 
        placeholder="Search missions"
        value="${searchQuery}"
      />
      ${shuffleButtonHtml()}
    </div>
    <div class="map-mock-row" style="margin: 0 0 1rem;">${mockTimerControlHtml('bughunt')}</div>

    ${adaptiveBannerHtml(player, { track: activeLanguage })}

    <!-- Zones Grid -->
    <div class="zones-grid" id="zones-grid">
      ${zones.map((z, zi) => {
        const isLocked = z.requiredLevel > currentLevel.level;
        const progress = getZoneProgress(z.id, player.completedMissions) || { completed: 0, total: 1, percentage: 0 };
        const isCleared = progress.completed === progress.total && progress.total > 0;
        
        // Count how many match the active language and difficulty
        const zoneChallengeObjs = z.challenges.map(id => getChallengeById(id)).filter(Boolean);
        const filteredMatches = zoneChallengeObjs.filter(ch => {
          const langOk = activeLanguage === 'all' || (ch.language || 'c').toLowerCase() === activeLanguage.toLowerCase();
          const diffOk = activeDifficulty === 'all' || ch.difficulty === activeDifficulty;
          return langOk && diffOk;
        });

        return `
        <div class="zone-card ${isLocked ? 'locked' : ''}" data-zone-id="${z.id}" style="--zone-ink:${ZONE_INK[zi % ZONE_INK.length]}">
          <div>
            <div class="zone-card-header">
              <div class="zone-badge-wrap">
                <div class="zone-icon-box">${zoneIcon(z, { size: 22 })}</div>
                <div>
                  <h3 class="zone-card-title">${z.name}</h3>
                  <span class="zone-card-req">${z.requiredLevel > 1 ? `From level ${z.requiredLevel}` : `Start here`}</span>
                </div>
              </div>
              <span class="zone-status-pill ${isLocked ? 'status-locked' : (isCleared ? 'status-cleared' : 'status-available')}">
                ${isLocked ? 'Locked' : (isCleared ? 'Cleared' : 'Open')}
              </span>
            </div>

            <p class="zone-card-desc">${z.description}</p>

          </div>

          <div>
            <div class="zone-progress-box">
              <div class="zone-progress-label">
                <span>${progress.completed} / ${progress.total}</span>
                <span>${Math.round(progress.percentage)}%</span>
              </div>
              <div class="zone-progress-bar">
                <div class="zone-progress-fill fill-grow" style="width: ${progress.percentage}%;"></div>
              </div>
            </div>

            <button 
              class="btn-explore-zone" 
              data-zone-id="${z.id}"
              ${isLocked && !guest ? 'disabled' : ''}
              ${isLocked && guest ? 'data-preview-signup' : ''}
            >
              ${isLocked ? `${icon('lock', { size: 15 })}${guest ? 'Sign up to unlock' : `Opens at level ${z.requiredLevel}`}` : exploreLabel(filteredMatches.length)}
            </button>
          </div>
        </div>
        `;
      }).join('')}
    </div>

    <!-- Mission Drawer Modal -->
    <div class="missions-drawer-overlay" id="missions-overlay">
      <div class="missions-drawer">
        <div class="drawer-header">
          <div class="drawer-title-area">
            <h2 id="drawer-zone-title"><span id="drawer-icon"></span> <span id="drawer-name">Zone Title</span></h2>
            <p id="drawer-zone-desc">Zone mission description</p>
          </div>
          <button class="btn-close-drawer" id="btn-close-drawer" aria-label="Close">${icon('x', { size: 20 })}</button>
        </div>

        <div class="drawer-diff-bar" id="drawer-diff-bar">
          <span class="drawer-diff-label">Difficulty:</span>
          <button class="diff-btn ${activeDifficulty === 'all' ? 'active' : ''}" data-diff="all">All</button>
          <button class="diff-btn ${activeDifficulty === 'Easy' ? 'active' : ''}" data-diff="Easy">Easy</button>
          <button class="diff-btn ${activeDifficulty === 'Medium' ? 'active' : ''}" data-diff="Medium">Medium</button>
          <button class="diff-btn ${activeDifficulty === 'Hard' ? 'active' : ''}" data-diff="Hard">Hard</button>
        </div>

        <div class="drawer-body" id="drawer-challenges-list">
          <!-- Rendered dynamically -->
        </div>
      </div>
    </div>
  </div>
  `;
}

export function init(params) {
  const overlay = document.getElementById('missions-overlay');
  const closeBtn = document.getElementById('btn-close-drawer');
  const challengesList = document.getElementById('drawer-challenges-list');
  const langFilterBar = document.getElementById('lang-filter-bar');
  const diffFilterBars = [
    document.getElementById('diff-filter-bar'),
    document.getElementById('drawer-diff-bar')
  ].filter(Boolean);
  const searchInput = document.getElementById('map-search');

  bindSmartPracticeButtons(document.querySelector('.mission-map-view'), () => activeLanguage);

  function syncDifficultyButtons() {
    diffFilterBars.forEach(bar => {
      bar.querySelectorAll('.diff-btn').forEach(b => {
        b.classList.toggle('active', b.getAttribute('data-diff') === activeDifficulty);
      });
    });
  }

  function renderDrawerChallenges(zoneId) {
    if (!zoneId) return;
    const zone = getZones().find(z => z.id === zoneId);
    if (!zone) return;

    document.getElementById('drawer-name').textContent = zone.name;
    document.getElementById('drawer-icon').innerHTML = zoneIcon(zone, { size: 22 });
    document.getElementById('drawer-zone-desc').textContent = zone.description;

    let challenges = (zone.challenges || [])
      .map(id => getChallengeById(id))
      .filter(Boolean);

    // Apply language filter
    if (activeLanguage !== 'all') {
      challenges = challenges.filter(c => (c.language || 'c').toLowerCase() === activeLanguage.toLowerCase());
    }

    // Apply difficulty filter
    if (activeDifficulty !== 'all') {
      challenges = challenges.filter(c => c.difficulty === activeDifficulty);
    }

    // Apply search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      challenges = challenges.filter(c => 
        c.title.toLowerCase().includes(q) || 
        c.description.toLowerCase().includes(q) ||
        (c.tags && c.tags.some(t => t.toLowerCase().includes(q)))
      );
    }

    // Progressive Easy -> Medium -> Hard, shuffled per account inside each difficulty (anti-copy lab mode)
    challenges = orderByDifficulty(challenges, 'zone:' + zoneId);

    if (challenges.length === 0) {
      challengesList.innerHTML = `
        <div style="padding: 2.5rem; text-align: center; color: var(--text-muted);">
          No missions found matching the current filters (${activeLanguage.toUpperCase()} / ${activeDifficulty}).
        </div>
      `;
      return;
    }

    challengesList.innerHTML = challenges.map(ch => {
      const completed = hasCompletedMission(ch.id);
      const rawLang = ch.language || 'c';
      const langLabel = rawLang === 'cpp' ? 'C++' : rawLang.toUpperCase();
      const diffClass = String(ch.difficulty || 'Medium').toLowerCase();
      const previewing = isPreviewMode();
      const open = !previewing || isPreviewChallengeId(ch.id);
      if (!open) {
        return `
        <div class="mission-item preview-locked">
          <div class="mission-item-info">
            <div class="mission-item-title">
              ${icon('lock', { size: 15, cls: 'mi-ico' })}
              <span>${ch.title}</span>
              <span class="lang-pill">${langLabel}</span>
              <span class="diff-pill diff-${diffClass}">${ch.difficulty}</span>
              ${ch.isBoss ? '<span class="boss-pill">Boss</span>' : ''}
            </div>
            <div class="mission-item-meta"><span class="preview-lock-badge">${icon('lock', { size: 12 })}${escapeHtml(unlockAllText())}</span></div>
          </div>
          <button class="btn-solve-bug locked" data-preview-signup>Sign up free</button>
        </div>`;
      }
      return `
        <div class="mission-item ${completed ? 'completed' : ''}">
          <div class="mission-item-info">
            <div class="mission-item-title">
              ${completed ? icon('circle-check', { size: 16, cls: 'mi-ico is-done' }) : icon('circle', { size: 16, cls: 'mi-ico' })}
              <span>${ch.title}</span>
              <span class="lang-pill">${langLabel}</span>
              <span class="diff-pill diff-${diffClass}">${ch.difficulty}</span>
              ${ch.isBoss ? '<span class="boss-pill">Boss</span>' : ''}
              ${previewing ? '<span class="preview-free-pill">Free preview</span>' : ''}
            </div>
            <div class="mission-item-meta">
              <span>${ch.description}</span>
              <span>•</span>
              <span style="color: var(--accent-xp);">+${ch.xpReward} XP</span>
              <span>•</span>
              <span style="color: var(--accent-coin);">+${ch.coinReward} Coins</span>
            </div>
          </div>

          <button class="btn-solve-bug ${completed ? 'solved' : ''}" data-ch-id="${ch.id}">
            ${completed ? 'Review Fix' : 'Debug Code'}
          </button>
        </div>
      `;
    }).join('');

    // Attach click events to challenge buttons
    challengesList.querySelectorAll('.btn-solve-bug:not([data-preview-signup])').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const chId = e.currentTarget.getAttribute('data-ch-id');
        setAdaptiveSession(false);
        overlay.classList.remove('active');
        navigate('/hunt/' + chId);
      });
    });
  }

  // Quick Preview: every "Sign up free" prompt (banner, locked zone, locked mission) opens Create Account
  function askToSignUp() {
    overlay.classList.remove('active');
    openAuthModal({ register: true, onSuccess: () => navigate('/dashboard') });
  }
  document.querySelector('.mission-map-view').addEventListener('click', (e) => {
    const trigger = e.target.closest('[data-preview-signup]');
    if (trigger && !trigger.classList.contains('btn-explore-zone')) askToSignUp();
  });

  function updateZoneCounts() {
    document.querySelectorAll('.btn-explore-zone:not([disabled]):not([data-preview-signup])').forEach(btn => {
      const zone = getZones().find(z => z.id === btn.getAttribute('data-zone-id'));
      if (!zone) return;
      const count = zone.challenges
        .map(id => getChallengeById(id))
        .filter(ch => {
          if (!ch) return false;
          const langOk = activeLanguage === 'all' || (ch.language || 'c').toLowerCase() === activeLanguage.toLowerCase();
          const diffOk = activeDifficulty === 'all' || ch.difficulty === activeDifficulty;
          return langOk && diffOk;
        })
        .length;
      btn.innerHTML = exploreLabel(count);
    });
  }

  // Difficulty filter buttons (syncs main bar and drawer bar)
  diffFilterBars.forEach(bar => {
    bar.querySelectorAll('.diff-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        activeDifficulty = e.currentTarget.getAttribute('data-diff');
        syncDifficultyButtons();
        if (activeZoneId && overlay.classList.contains('active')) {
          renderDrawerChallenges(activeZoneId);
        }
        updateZoneCounts();
      });
    });
  });

  // Language filter tabs
  if (langFilterBar) {
    langFilterBar.querySelectorAll('.lang-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        langFilterBar.querySelectorAll('.lang-btn').forEach(b => b.classList.remove('active'));
        e.currentTarget.classList.add('active');
        activeLanguage = e.currentTarget.getAttribute('data-lang');
        setTrack(activeLanguage);
        
        // If drawer is currently open, refresh it
        if (activeZoneId && overlay.classList.contains('active')) {
          renderDrawerChallenges(activeZoneId);
        }

        // Update the per-zone mission counts in place (no page re-render, so no flash and
        // the search box keeps focus and its text)
        updateZoneCounts();
      });
    });
  }

  // Search input live filtering
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      searchQuery = e.target.value;
      if (activeZoneId && overlay.classList.contains('active')) {
        renderDrawerChallenges(activeZoneId);
      }
    });
  }

  // Open Zone buttons
  document.querySelectorAll('.btn-explore-zone').forEach(btn => {
    btn.addEventListener('click', (e) => {
      if (btn.hasAttribute('data-preview-signup')) { askToSignUp(); return; }
      const zoneId = e.currentTarget.getAttribute('data-zone-id');
      activeZoneId = zoneId;
      renderDrawerChallenges(zoneId);
      overlay.classList.add('active');
    });
  });

  // Close drawer
  if (closeBtn) {
    closeBtn.addEventListener('click', () => {
      overlay.classList.remove('active');
      activeZoneId = null;
    });
  }

  if (overlay) {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        overlay.classList.remove('active');
        activeZoneId = null;
      }
    });
  }
}

export function cleanup() {
  activeZoneId = null;
}
