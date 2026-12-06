import { getZones, getZoneProgress } from '../data/zones.js';
import { getChallengeById } from '../data/challenges.js';
import { getPlayer } from '../game/player.js';
import { getLevelFromXP } from '../game/xp.js';
import { navigate } from '../router.js';
import { hasCompletedMission } from '../game/player.js';

let activeLanguage = 'all';
let searchQuery = '';
let activeZoneId = null;

export function render(params) {
  const player = getPlayer();
  if (!player) return `<div class="p-8 text-center text-secondary">Loading player profile...</div>`;

  const currentLevel = getLevelFromXP(player.xp);
  const zones = getZones();

  return `
  <div class="mission-map-view">
    <style>
      .mission-map-view {
        max-width: 1200px;
        margin: 0 auto;
        padding: 2rem 1.5rem 4rem;
        color: var(--text-primary);
        font-family: var(--font-body);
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
        background: rgba(255, 255, 255, 0.05);
      }

      .lang-btn.active {
        background: var(--bg-tertiary);
        color: var(--text-heading);
        border: 1px solid var(--border-color);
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
        border-color: #444d56;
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
        width: 44px;
        height: 44px;
        border-radius: var(--radius-md);
        background: var(--bg-tertiary);
        border: 1px solid var(--border-color);
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 1.4rem;
      }

      .zone-card-title {
        font-size: 1.15rem;
        font-weight: 700;
        color: var(--text-heading);
        margin: 0 0 0.2rem 0;
      }

      .zone-card-req {
        font-size: 0.75rem;
        color: var(--text-muted);
        text-transform: uppercase;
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
        background: rgba(63, 185, 80, 0.15);
        color: var(--accent-primary);
        border: 1px solid rgba(63, 185, 80, 0.3);
      }

      .status-available {
        background: rgba(88, 166, 255, 0.15);
        color: var(--accent-secondary);
        border: 1px solid rgba(88, 166, 255, 0.3);
      }

      .status-locked {
        background: rgba(110, 118, 129, 0.15);
        color: var(--text-muted);
        border: 1px solid rgba(110, 118, 129, 0.3);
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
        background: #283038;
        border-color: #58a6ff;
        color: #58a6ff;
      }

      .btn-explore-zone:disabled {
        cursor: not-allowed;
        opacity: 0.6;
      }

      /* Modal / Drawer for Zone Missions */
      .missions-drawer-overlay {
        position: fixed;
        inset: 0;
        background: rgba(0, 0, 0, 0.65);
        backdrop-filter: blur(4px);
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
        background: var(--bg-secondary);
        border: 1px solid var(--border-color);
        border-radius: var(--radius-lg);
        width: 100%;
        max-width: 760px;
        max-height: 85vh;
        display: flex;
        flex-direction: column;
        overflow: hidden;
        box-shadow: 0 16px 40px rgba(0, 0, 0, 0.6);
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

      .mission-item:hover {
        border-color: #444d56;
      }

      .mission-item.completed {
        border-left: 3px solid var(--accent-primary);
      }

      .mission-item-info {
        flex: 1;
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
        gap: 0.75rem;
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
        font-weight: 600;
        text-transform: uppercase;
        padding: 0.1rem 0.4rem;
        border-radius: 3px;
      }
      .diff-beginner { color: var(--accent-primary); background: rgba(63, 185, 80, 0.1); }
      .diff-intermediate { color: var(--accent-warning); background: rgba(210, 153, 34, 0.1); }
      .diff-advanced { color: var(--accent-danger); background: rgba(248, 81, 73, 0.1); }
      .diff-boss { color: #bc8cff; background: rgba(188, 140, 255, 0.15); }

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
        background: var(--accent-secondary);
        color: #0d1117;
        border-color: var(--accent-secondary);
      }

      .btn-solve-bug.solved {
        background: rgba(63, 185, 80, 0.15);
        color: var(--accent-primary);
        border-color: rgba(63, 185, 80, 0.3);
      }
    </style>

    <div class="map-topbar">
      <div class="map-title-area">
        <h1>Debugging Missions & Zones</h1>
        <p>Explore progressive debugging territories calibrated for C, C++, Java, and Python.</p>
      </div>

      <div class="map-stats-strip">
        <div class="map-stat-item">
          <span class="map-stat-label">Hunter Level</span>
          <span class="map-stat-val">Lvl ${currentLevel.level} · ${currentLevel.rank.name}</span>
        </div>
        <div class="map-stat-item">
          <span class="map-stat-label">Total XP</span>
          <span class="map-stat-val">${player.xp}</span>
        </div>
        <div class="map-stat-item">
          <span class="map-stat-label">Missions Solved</span>
          <span class="map-stat-val">${player.completedMissions ? player.completedMissions.length : 0}</span>
        </div>
      </div>
    </div>

    <!-- Filter and Search Row -->
    <div class="map-controls-row">
      <div class="lang-filter-group" id="lang-filter-bar">
        <button class="lang-btn ${activeLanguage === 'all' ? 'active' : ''}" data-lang="all">All Languages</button>
        <button class="lang-btn ${activeLanguage === 'c' ? 'active' : ''}" data-lang="c">C (GCC)</button>
        <button class="lang-btn ${activeLanguage === 'cpp' ? 'active' : ''}" data-lang="cpp">C++ (Clang)</button>
        <button class="lang-btn ${activeLanguage === 'java' ? 'active' : ''}" data-lang="java">Java (OpenJDK)</button>
        <button class="lang-btn ${activeLanguage === 'python' ? 'active' : ''}" data-lang="python">Python (3.12)</button>
      </div>

      <input 
        type="text" 
        class="map-search-input" 
        id="map-search" 
        placeholder="Search bugs by keyword or tag..."
        value="${searchQuery}"
      />
    </div>

    <!-- Zones Grid -->
    <div class="zones-grid" id="zones-grid">
      ${zones.map(z => {
        const isLocked = z.requiredLevel > currentLevel.level;
        const progress = getZoneProgress(z.id, player.completedMissions) || { completed: 0, total: 1, percentage: 0 };
        const isCleared = progress.completed === progress.total && progress.total > 0;
        
        // Count how many match the active language if set
        const zoneChallengeObjs = z.challenges.map(id => getChallengeById(id)).filter(Boolean);
        const langMatches = activeLanguage === 'all' 
          ? zoneChallengeObjs 
          : zoneChallengeObjs.filter(ch => (ch.language || 'c').toLowerCase() === activeLanguage.toLowerCase());

        return `
        <div class="zone-card ${isLocked ? 'locked' : ''}" data-zone-id="${z.id}">
          <div>
            <div class="zone-card-header">
              <div class="zone-badge-wrap">
                <div class="zone-icon-box">${z.icon}</div>
                <div>
                  <h3 class="zone-card-title">${z.name}</h3>
                  <span class="zone-card-req">Required Lvl ${z.requiredLevel}</span>
                </div>
              </div>
              <span class="zone-status-pill ${isLocked ? 'status-locked' : (isCleared ? 'status-cleared' : 'status-available')}">
                ${isLocked ? 'Locked' : (isCleared ? 'Cleared' : 'Open')}
              </span>
            </div>

            <p class="zone-card-desc">${z.description}</p>

            <div class="zone-langs-supported">
              <span class="mini-lang-tag">C</span>
              <span class="mini-lang-tag">C++</span>
              <span class="mini-lang-tag">Java</span>
              <span class="mini-lang-tag">Python</span>
            </div>
          </div>

          <div>
            <div class="zone-progress-box">
              <div class="zone-progress-label">
                <span>Progress (${progress.completed}/${progress.total})</span>
                <span>${Math.round(progress.percentage)}%</span>
              </div>
              <div class="zone-progress-bar">
                <div class="zone-progress-fill" style="width: ${progress.percentage}%;"></div>
              </div>
            </div>

            <button 
              class="btn-explore-zone" 
              data-zone-id="${z.id}"
              ${isLocked ? 'disabled' : ''}
            >
              ${isLocked ? `🔒 Unlocks at Level ${z.requiredLevel}` : `Explore Challenges (${langMatches.length})`}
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
          <button class="btn-close-drawer" id="btn-close-drawer">✕</button>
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
  const searchInput = document.getElementById('map-search');

  function renderDrawerChallenges(zoneId) {
    if (!zoneId) return;
    const player = getPlayer();
    const zone = getZones().find(z => z.id === zoneId);
    if (!zone) return;

    document.getElementById('drawer-name').textContent = zone.name;
    document.getElementById('drawer-icon').textContent = zone.icon;
    document.getElementById('drawer-zone-desc').textContent = zone.description;

    let challenges = (zone.challenges || [])
      .map(id => getChallengeById(id))
      .filter(Boolean);

    // Apply language filter
    if (activeLanguage !== 'all') {
      challenges = challenges.filter(c => (c.language || 'c').toLowerCase() === activeLanguage.toLowerCase());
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

    if (challenges.length === 0) {
      challengesList.innerHTML = `
        <div style="padding: 2.5rem; text-align: center; color: var(--text-muted);">
          No missions found matching the current language (${activeLanguage.toUpperCase()}) or query.
        </div>
      `;
      return;
    }

    challengesList.innerHTML = challenges.map(ch => {
      const completed = hasCompletedMission(ch.id);
      const rawLang = ch.language || 'c';
      const langLabel = rawLang === 'cpp' ? 'C++' : rawLang.toUpperCase();
      return `
        <div class="mission-item ${completed ? 'completed' : ''}">
          <div class="mission-item-info">
            <div class="mission-item-title">
              <span>${completed ? '✓' : '•'}</span>
              <span>${ch.title}</span>
              <span class="lang-pill">${langLabel}</span>
              <span class="diff-pill diff-${ch.difficulty}">${ch.difficulty}</span>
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
    challengesList.querySelectorAll('.btn-solve-bug').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const chId = e.currentTarget.getAttribute('data-ch-id');
        overlay.classList.remove('active');
        navigate('/hunt/' + chId);
      });
    });
  }

  function updateZoneCounts() {
    document.querySelectorAll('.btn-explore-zone:not([disabled])').forEach(btn => {
      const zone = getZones().find(z => z.id === btn.getAttribute('data-zone-id'));
      if (!zone) return;
      const count = zone.challenges
        .map(id => getChallengeById(id))
        .filter(ch => ch && (activeLanguage === 'all' || (ch.language || 'c').toLowerCase() === activeLanguage.toLowerCase()))
        .length;
      btn.textContent = `Explore Challenges (${count})`;
    });
  }

  // Language filter tabs
  if (langFilterBar) {
    langFilterBar.querySelectorAll('.lang-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        langFilterBar.querySelectorAll('.lang-btn').forEach(b => b.classList.remove('active'));
        e.currentTarget.classList.add('active');
        activeLanguage = e.currentTarget.getAttribute('data-lang');
        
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
