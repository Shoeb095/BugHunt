import { getPlayer, getPlayerStats, savePlayer } from '../game/player.js';
import { getLevelFromXP, getAllRanks } from '../game/xp.js';
import { getUnlockedAchievements, getTotalAchievements, getAchievementProgress } from '../game/achievements.js';
import { getStreakInfo } from '../game/streaks.js';

import { getZones, getZoneProgress } from '../data/zones.js';
import { getAllChallenges } from '../data/challenges.js';
import { navigate } from '../router.js';
import { formatNumber, formatTime, timeAgo, escapeHtml, showToast } from '../utils/helpers.js';
import { getAuthUser } from '../game/auth.js';
import { icon, zoneIcon } from '../utils/icons.js';

function formatRegistrationDate(dateStr) {
  if (!dateStr) return 'Unknown';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return 'Unknown';
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  } catch (e) {
    return 'Unknown';
  }
}

export function render(params) {
  const player = getPlayer();
  const auth = getAuthUser();
  if (auth && auth.created_at) {
    player.joinDate = auth.created_at;
  }
  const levelInfo = getLevelFromXP(player.xp);
  const rank = levelInfo.rank;
  const allRanks = getAllRanks();
  const achievements = getUnlockedAchievements(player);
  const totalAch = getTotalAchievements();
  const streak = getStreakInfo(player);
  const stats = getPlayerStats();
  const zones = getZones();
  const allChallenges = getAllChallenges();

  const xpPercent = levelInfo.progress * 100;

  const totalChallenges = allChallenges.length;
  const completedChallenges = player.completedMissions.length;
  const completionRate = totalChallenges > 0 ? Math.round((completedChallenges / totalChallenges) * 100) : 0;

  // Recent activity
  const history = player.history || [];
  const recentHistory = history.slice(-5).reverse();

  let html = `
    <style>
      .profile-page { padding: 2rem 0; }
      .profile-header { display: flex; align-items: center; gap: 2rem; background: var(--bg-card); padding: 2rem; border-radius: var(--radius-xl); border: 1px solid rgb(var(--ink) / calc(0.1 * var(--ink-k))); margin-bottom: 2rem; position: relative; overflow: hidden; }
      .profile-header::before { content: ''; position: absolute; top: 0; left: 0; width: 100%; height: 5px; background: ${rank.color}; }
      
      .avatar-wrapper { position: relative; }
      .avatar { width: 100px; height: 100px; border-radius: 50%; background: var(--bg-tertiary); display: flex; align-items: center; justify-content: center; font-size: 3rem; font-family: var(--font-display); font-weight: bold; color: var(--text-heading); border: 3px solid ${rank.color}; }
      .level-badge { position: absolute; bottom: -10px; left: 50%; transform: translateX(-50%); background: var(--bg-card); border: 1px solid ${rank.color}; color: ${rank.color}; font-weight: bold; padding: 2px 10px; border-radius: 12px; font-size: 0.8rem; }
      
      .profile-info { flex: 1; }
      .name-wrapper { display: flex; align-items: center; gap: 1rem; margin-bottom: 0.5rem; }
      .player-name { font-size: 2.5rem; font-family: var(--font-display); font-weight: bold; color: var(--text-heading); margin: 0; }
      .edit-name-btn { display: inline-grid; place-items: center; background: none; border: none; color: var(--text-muted); cursor: pointer; padding: 6px; border-radius: 50%; transition: var(--transition-fast); }
      .edit-name-btn:hover { color: var(--text-primary); background: var(--bg-tertiary); }
      
      .name-input-container { display: none; align-items: center; gap: 1rem; }
      .name-input { background: var(--bg-input); border: 1px solid var(--accent-primary); color: var(--text-primary); font-size: 2rem; font-family: var(--font-display); font-weight: bold; padding: 0.5rem 1rem; border-radius: var(--radius-sm); width: 300px; }
      .save-name-btn { background: var(--accent-primary); color: var(--bg-primary); border: none; padding: 0.6rem 1.2rem; border-radius: var(--radius-sm); font-weight: bold; cursor: pointer; }
      
      .rank-title { display: inline-block; padding: 4px 12px; border-radius: 20px; font-weight: bold; font-size: 0.9rem; margin-bottom: 0.5rem; background: color-mix(in srgb, ${rank.color} 13%, transparent); color: ${rank.color}; border: 1px solid color-mix(in srgb, ${rank.color} 27%, transparent); }
      .join-date { color: var(--text-muted); font-size: 0.9rem; }
      
      .xp-section { background: var(--bg-card); padding: 1.5rem; border-radius: var(--radius-lg); margin-bottom: 2rem; }
      .xp-header { display: flex; justify-content: space-between; margin-bottom: 0.5rem; font-weight: bold; }
      .xp-bar-container { height: 20px; background: var(--bg-tertiary); border-radius: 10px; overflow: hidden; position: relative; }
      .xp-bar-fill { height: 100%; background: var(--accent-brand); width: ${xpPercent}%; transition: width 0.6s ease-out; position: relative; }
      .xp-details { display: flex; justify-content: space-between; margin-top: 0.5rem; font-size: 0.85rem; color: var(--text-secondary); }
      
      .stats-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 1rem; margin-bottom: 2rem; }
      .stat-card { background: var(--bg-card); padding: 1.5rem; border-radius: var(--radius-lg); text-align: center; border: 1px solid rgb(var(--ink) / calc(0.05 * var(--ink-k))); transition: var(--transition-normal); }
      .stat-card:hover { transform: translateY(-5px); border-color: rgb(var(--ink) / calc(0.1 * var(--ink-k))); background: var(--bg-card-hover); }
      .stat-icon { display: flex; margin: 0 auto 0.6rem; }
      .stat-value { font-size: 1.8rem; font-weight: bold; font-family: var(--font-display); color: var(--text-heading); margin-bottom: 0.2rem; }
      .stat-label { color: var(--text-secondary); font-size: 0.88rem; text-transform: none; letter-spacing: 0; }
      
      .section-title { font-size: 1.5rem; font-family: var(--font-display); margin-bottom: 1rem; color: var(--text-heading); display: flex; align-items: center; gap: 0.5rem; }
      
      .timeline-container { background: var(--bg-card); padding: 2rem; border-radius: var(--radius-lg); margin-bottom: 2rem; overflow-x: auto; }
      .timeline { display: flex; position: relative; padding-bottom: 1rem; min-width: 600px; }
      .timeline::before { content: ''; position: absolute; top: 15px; left: 0; right: 0; height: 4px; background: var(--bg-tertiary); z-index: 0; }
      .timeline-step { flex: 1; text-align: center; position: relative; z-index: 1; opacity: 0.5; transition: var(--transition-normal); }
      .timeline-step.unlocked { opacity: 1; }
      .timeline-step.current { opacity: 1; transform: scale(1.1); }
      .step-dot { width: 34px; height: 34px; border-radius: 50%; background: var(--bg-tertiary); margin: 0 auto 0.5rem auto; border: 4px solid var(--bg-card); display: flex; align-items: center; justify-content: center; font-size: 0.8rem; }
      .timeline-step.unlocked .step-dot { background: var(--accent-brand); color: var(--on-brand); }
      .timeline-step.current .step-dot { border-color: var(--accent-brand); }
      .step-label { font-size: 0.85rem; font-weight: bold; color: var(--text-secondary); margin-bottom: 0.2rem; }
      .timeline-step.unlocked .step-label { color: var(--text-primary); }
      .step-level { font-size: 0.75rem; color: var(--text-muted); }
      
      .zones-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 1rem; margin-bottom: 2rem; }
      .zone-card { background: var(--bg-card); padding: 1.5rem; border-radius: var(--radius-lg); border: 1px solid rgb(var(--ink) / calc(0.05 * var(--ink-k))); }
      .zone-header { display: flex; justify-content: space-between; align-items: center; gap: 0.75rem; flex-wrap: wrap; margin-bottom: 1rem; }
      .zone-title { display: flex; align-items: center; gap: 0.5rem; font-weight: bold; color: var(--text-heading); font-size: 1.05rem; }
      .zone-title .ico { color: var(--text-muted); }
      .zone-progress-text { font-size: 0.9rem; color: var(--text-secondary); }
      .zone-progress-bar { height: 8px; background: var(--bg-tertiary); border-radius: 4px; overflow: hidden; }
      .zone-progress-fill { height: 100%; border-radius: 4px; }
      
      .activity-list { background: var(--bg-card); border-radius: var(--radius-lg); overflow: hidden; }
      .activity-item { display: flex; align-items: center; justify-content: space-between; padding: 1rem 1.5rem; border-bottom: 1px solid rgb(var(--ink) / calc(0.05 * var(--ink-k))); }
      .activity-item:last-child { border-bottom: none; }
      .activity-info { display: flex; align-items: center; gap: 1rem; }
      .activity-icon { color: var(--accent-primary); background: color-mix(in srgb, var(--accent-primary) 11%, transparent); width: 40px; height: 40px; border-radius: 10px; display: flex; align-items: center; justify-content: center; }
      .activity-title { font-weight: bold; color: var(--text-primary); margin-bottom: 0.2rem; }
      .activity-time { font-size: 0.8rem; color: var(--text-muted); }
      .activity-reward { font-weight: bold; color: var(--accent-xp); }
      .empty-activity { padding: 2rem; text-align: center; color: var(--text-muted); font-style: italic; }
      
      @media (max-width: 768px) {
        .profile-header { flex-direction: column; text-align: center; }
        .name-wrapper { justify-content: center; }
        .name-input-container { flex-direction: column; }
      }
    </style>
    
    <div class="container page animate-fadeIn">
      <div class="profile-header">
        <div class="avatar-wrapper">
          <div class="avatar">${escapeHtml(player.name.charAt(0).toUpperCase())}</div>
          <div class="level-badge">Lv ${levelInfo.level}</div>
        </div>
        <div class="profile-info">
          <div class="name-display-container">
            <div class="name-wrapper">
              <h1 class="player-name">${escapeHtml(player.name)}</h1>
              <button class="edit-name-btn" title="Edit name" aria-label="Edit name">${icon('pencil', { size: 16 })}</button>
            </div>
            <div class="rank-title">${rank.name}</div>
            <div class="join-date">Joined ${formatRegistrationDate(player.joinDate)}</div>
          </div>
          <div class="name-input-container">
            <input type="text" class="name-input" value="${escapeHtml(player.name)}" maxlength="20" />
            <button class="save-name-btn">Save</button>
            <button class="cancel-name-btn btn">Cancel</button>
          </div>
        </div>
      </div>
      
      <div class="xp-section">
        <div class="xp-header">
          <span>Level ${levelInfo.level}</span>
          <span>${Math.round(xpPercent)}%</span>
        </div>
        <div class="xp-bar-container">
          <div class="xp-bar-fill"></div>
        </div>
        <div class="xp-details">
          <span>${formatNumber(player.xp)} XP</span>
          <span>${formatNumber(levelInfo.xpForNextLevel)} XP for level ${levelInfo.level + 1}</span>
        </div>
      </div>
      
      <h2 class="section-title">Stats</h2>
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-icon ico-tile is-sm" style="--tile-ink: var(--mod-hunt)">${icon('bug', { size: 17 })}</div>
          <div class="stat-value">${formatNumber(stats.bugsFixed || 0)}</div>
          <div class="stat-label">Bugs fixed</div>
        </div>
        <div class="stat-card">
          <div class="stat-icon ico-tile is-sm" style="--tile-ink: var(--mod-learn)">${icon('timer', { size: 17 })}</div>
          <div class="stat-value">${formatTime(stats.totalTimePlayed || 0)}</div>
          <div class="stat-label">Time played</div>
        </div>
        <div class="stat-card">
          <div class="stat-icon ico-tile is-sm" style="--tile-ink: var(--mod-codeiq)">${icon('target', { size: 17 })}</div>
          <div class="stat-value">${formatNumber(stats.perfectSolves || 0)}</div>
          <div class="stat-label">Clean fixes</div>
        </div>
        <div class="stat-card">
          <div class="stat-icon ico-tile is-sm" style="--tile-ink: var(--accent-coin)">${icon('coins', { size: 17 })}</div>
          <div class="stat-value">${formatNumber(player.coins || 0)}</div>
          <div class="stat-label">Coins</div>
        </div>
        <div class="stat-card">
          <div class="stat-icon ico-tile is-sm" style="--tile-ink: var(--mod-errors)">${icon('flame', { size: 17 })}</div>
          <div class="stat-value">${streak.best || 0}</div>
          <div class="stat-label">Best streak</div>
        </div>
        <div class="stat-card">
          <div class="stat-icon ico-tile is-sm" style="--tile-ink: var(--mod-boss)">${icon('trophy', { size: 17 })}</div>
          <div class="stat-value">${achievements.length}/${totalAch}</div>
          <div class="stat-label">Achievements</div>
        </div>
        <div class="stat-card">
          <div class="stat-icon ico-tile is-sm" style="--tile-ink: var(--mod-vault)">${icon('trending-up', { size: 17 })}</div>
          <div class="stat-value">${completionRate}%</div>
          <div class="stat-label">Missions done</div>
        </div>
        <div class="stat-card">
          <div class="stat-icon ico-tile is-sm" style="--tile-ink: var(--accent-primary)">${icon('zap', { size: 17 })}</div>
          <div class="stat-value">${levelInfo.level}</div>
          <div class="stat-label">Level</div>
        </div>
      </div>
      
      <h2 class="section-title">Ranks</h2>
      <div class="timeline-container">
        <div class="timeline">
          ${allRanks.map(r => {
            const isUnlocked = levelInfo.level >= r.minLevel;
            const isCurrent = rank.name === r.name;
            let statusClass = isCurrent ? 'current unlocked' : (isUnlocked ? 'unlocked' : '');
            const mark = isCurrent ? icon('crown', { size: 15, stroke: 2 }) : (isUnlocked ? icon('check', { size: 14, stroke: 2.5 }) : icon('lock', { size: 13 }));
            
            return `
              <div class="timeline-step ${statusClass}" style="color: ${r.color}">
                <div class="step-dot" style="${isCurrent ? `background: ${r.color}; border-color: ${r.color}; color: var(--bg-card)` : (isUnlocked ? `background: ${r.color}` : '')}">${mark}</div>
                <div class="step-label">${r.name}</div>
                <div class="step-level">Level ${r.minLevel}</div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
      
      <h2 class="section-title">Zones</h2>
      <div class="zones-grid">
        ${zones.map(zone => {
          const progress = getZoneProgress(zone.id, player.completedMissions);
          const percent = progress.total > 0 ? Math.round((progress.completed / progress.total) * 100) : 0;
          return `
            <div class="zone-card">
              <div class="zone-header">
                <div class="zone-title">${zoneIcon(zone, { size: 17 })}<span>${zone.name}</span></div>
                <div class="zone-progress-text">${progress.completed}/${progress.total} (${percent}%)</div>
              </div>
              <div class="zone-progress-bar">
                <div class="zone-progress-fill" style="width: ${percent}%; background: ${zone.color}"></div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
      
      <h2 class="section-title">Recent</h2>
      <div class="activity-list">
        ${recentHistory.length > 0 ? recentHistory.map(item => `
          <div class="activity-item">
            <div class="activity-info">
              <div class="activity-icon">${icon('circle-check', { size: 18 })}</div>
              <div>
                <div class="activity-title">${item.challengeName || 'Challenge Completed'}</div>
                <div class="activity-time">${timeAgo(item.timestamp)}</div>
              </div>
            </div>
            <div class="activity-reward">+${item.xpEarned} XP</div>
          </div>
        `).join('') : `
          <div class="empty-activity">Nothing yet. Solved missions show up here.</div>
        `}
      </div>
    </div>
  `;

  return html;
}

export function init(params) {
  const editBtn = document.querySelector('.edit-name-btn');
  const cancelBtn = document.querySelector('.cancel-name-btn');
  const saveBtn = document.querySelector('.save-name-btn');
  const displayContainer = document.querySelector('.name-display-container');
  const inputContainer = document.querySelector('.name-input-container');
  const nameInput = document.querySelector('.name-input');
  
  if (editBtn && displayContainer && inputContainer) {
    editBtn.addEventListener('click', () => {
      displayContainer.style.display = 'none';
      inputContainer.style.display = 'flex';
      nameInput.focus();
    });
    
    const cancelEdit = () => {
      displayContainer.style.display = 'block';
      inputContainer.style.display = 'none';
      nameInput.value = getPlayer().name;
    };
    
    cancelBtn.addEventListener('click', cancelEdit);
    
    const saveName = () => {
      const newName = nameInput.value.trim();
      const NAME_REGEX = /^[a-zA-Z0-9_\-\. ]{2,20}$/;
      if (newName && NAME_REGEX.test(newName)) {
        const player = getPlayer();
        player.name = newName;
        savePlayer(player);
        showToast('Name updated successfully', 'success');
        navigate('/profile');
      } else {
        showToast('Name must be 2-20 characters (letters, numbers, spaces, dots, hyphens only)', 'danger');
        cancelEdit();
      }
    };
    
    saveBtn.addEventListener('click', saveName);
    nameInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') saveName();
      if (e.key === 'Escape') cancelEdit();
    });
  }
}

export function cleanup() {
  // Event listeners on elements inside the component will be garbage collected
}
