import { getUnlockedAchievements, getLockedAchievements, getTotalAchievements, getAchievementProgress } from '../game/achievements.js';
import { achievementDefs } from '../data/achievements-data.js';
import { getPlayer } from '../game/player.js';
import { icon, achievementIcon } from '../utils/icons.js';

export function render(params) {
  const player = getPlayer();
  const unlocked = getUnlockedAchievements(player);
  const locked = getLockedAchievements(player);
  const total = getTotalAchievements();
  const progress = getAchievementProgress(player).percentage;
  
  const allAchievements = [...unlocked, ...locked].sort((a, b) => {
    // Sort unlocked first, then by ID
    const aUnlocked = unlocked.some(u => u.id === a.id);
    const bUnlocked = unlocked.some(u => u.id === b.id);
    if (aUnlocked && !bUnlocked) return -1;
    if (!aUnlocked && bUnlocked) return 1;
    return a.id.localeCompare(b.id);
  });
  
  const rarities = {
    'common': { color: 'var(--text-muted)', count: 0, total: 0 },
    'uncommon': { color: 'var(--accent-primary)', count: 0, total: 0 },
    'rare': { color: 'var(--accent-secondary)', count: 0, total: 0 },
    'epic': { color: 'var(--accent-tertiary)', count: 0, total: 0 },
    'legendary': { color: 'var(--accent-warning)', count: 0, total: 0 }
  };
  
  Object.values(achievementDefs).forEach(ach => {
    if (rarities[ach.rarity]) {
      rarities[ach.rarity].total++;
    }
  });
  
  unlocked.forEach(ach => {
    const def = achievementDefs.find(a => a.id === ach.id);
    if (def && rarities[def.rarity]) {
      rarities[def.rarity].count++;
    }
  });

  let html = `
    <style>
      .achievements-page { padding: 2rem 0; }
      .achievements-header { text-align: center; margin-bottom: 2rem; background: var(--bg-card); padding: 2rem; border-radius: var(--radius-xl); border: 1px solid rgb(var(--ink) / calc(0.05 * var(--ink-k))); }
      .header-title { font-size: 2.5rem; font-family: var(--font-display); color: var(--text-heading); margin-bottom: 1rem; display: flex; align-items: center; justify-content: center; gap: 1rem; }
      
      .overall-progress { max-width: 600px; margin: 0 auto 1.5rem auto; }
      .progress-text { display: flex; justify-content: space-between; margin-bottom: 0.5rem; font-weight: bold; color: var(--text-primary); }
      .progress-bar { height: 12px; background: var(--bg-tertiary); border-radius: 6px; overflow: hidden; }
      .progress-fill { height: 100%; background: var(--gradient-primary); border-radius: 6px; transition: width 1s ease; }
      
      .filters-container { display: flex; flex-direction: column; gap: 1rem; margin-bottom: 2rem; }
      .status-filters { display: flex; justify-content: center; gap: 0.5rem; flex-wrap: wrap; }
      .filter-btn { background: var(--bg-card); border: 1px solid var(--bg-tertiary); color: var(--text-secondary); padding: 0.5rem 1.5rem; border-radius: 20px; cursor: pointer; transition: var(--transition-fast); font-weight: bold; }
      .filter-btn:hover { background: var(--bg-card-hover); color: var(--text-primary); }
      .filter-btn.active { background: var(--accent-primary); color: var(--bg-primary); border-color: var(--accent-primary); }
      
      .rarity-filters { display: flex; justify-content: center; gap: 0.5rem; flex-wrap: wrap; }
      .rarity-btn { background: transparent; border: 1px solid; padding: 0.4rem 1rem; border-radius: 20px; cursor: pointer; transition: var(--transition-fast); font-size: 0.85rem; font-weight: bold; }
      .rarity-btn:hover { background: rgb(var(--ink) / calc(0.1 * var(--ink-k))); }
      .rarity-btn.active { background: color-mix(in srgb, currentColor 14%, transparent); box-shadow: inset 0 0 0 1px currentColor; }
      .rarity-btn { text-transform: capitalize; }
      
      .stats-row { display: flex; flex-wrap: wrap; gap: 1rem; justify-content: center; margin-bottom: 2rem; }
      .rarity-stat { background: var(--bg-card); padding: 1rem; border-radius: var(--radius-lg); display: flex; align-items: center; gap: 1rem; min-width: 150px; border-top: 3px solid; }
      .stat-circle { width: 50px; height: 50px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: bold; font-size: 0.9rem; border: 4px solid; }
      .stat-info { display: flex; flex-direction: column; }
      .stat-name { font-size: 0.8rem; text-transform: uppercase; letter-spacing: 1px; color: var(--text-muted); }
      
      .achievements-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 1.5rem; }
      
      .ach-card { background: var(--bg-card); border-radius: var(--radius-lg); padding: 1.5rem; display: flex; flex-direction: column; gap: 1rem; border: 1px solid rgb(var(--ink) / calc(0.05 * var(--ink-k))); transition: var(--transition-normal); position: relative; overflow: hidden; }
      .ach-card.unlocked { border-color: var(--card-color); box-shadow: 0 4px 20px rgba(0,0,0,0.2), inset 0 0 20px var(--card-color-alpha); }
      .ach-card.unlocked:hover { transform: translateY(-5px); box-shadow: 0 8px 25px rgba(0,0,0,0.3), inset 0 0 30px var(--card-color-alpha); }
      
      .ach-card.locked { opacity: 0.6; filter: grayscale(0.8); }
      .ach-card.locked:hover { opacity: 0.8; filter: grayscale(0.5); transform: translateY(-2px); }
      
      .ach-header { display: flex; align-items: flex-start; gap: 1rem; }
      .ach-icon { width: 56px; height: 56px; border-radius: 0.9rem; display: flex; align-items: center; justify-content: center; flex-shrink: 0; color: var(--text-muted); background: var(--bg-tertiary); box-shadow: inset 0 0 0 1px var(--border-color); }
      .ach-card.unlocked .ach-icon { color: var(--card-color); background: color-mix(in srgb, var(--card-color) 12%, transparent); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--card-color) 30%, transparent); }
      
      .ach-info { flex: 1; }
      .ach-name { font-size: 1.2rem; font-weight: bold; color: var(--text-heading); margin-bottom: 0.2rem; }
      .ach-desc { font-size: 0.9rem; color: var(--text-secondary); line-height: 1.4; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; transition: var(--transition-fast); }
      .ach-card:hover .ach-desc { -webkit-line-clamp: unset; }
      
      .ach-meta { display: flex; justify-content: space-between; align-items: center; margin-top: auto; padding-top: 1rem; border-top: 1px solid rgb(var(--ink) / calc(0.1 * var(--ink-k))); }
      .rarity-badge { font-size: 0.75rem; font-weight: bold; padding: 2px 8px; border-radius: 12px; border: 1px solid; text-transform: uppercase; letter-spacing: 0.5px; }
      .unlock-status { font-size: 0.8rem; color: var(--text-muted); display: flex; align-items: center; gap: 0.4rem; }
      
      .lock-overlay { position: absolute; top: 1rem; right: 1rem; color: var(--text-muted); }
    </style>
    
    <div class="container page animate-fadeIn">
      <div class="achievements-header">
        <h1 class="header-title">Achievements</h1>
        
        <div class="overall-progress">
          <div class="progress-text">
            <span>${unlocked.length} of ${total} unlocked</span>
            <span>${Math.round(progress)}%</span>
          </div>
          <div class="progress-bar">
            <div class="progress-fill fill-grow" style="width: ${progress}%"></div>
          </div>
        </div>
        
        <div class="filters-container">
          <div class="status-filters" id="status-filters">
            <button class="filter-btn active" data-filter="all">All</button>
            <button class="filter-btn" data-filter="unlocked">Unlocked</button>
            <button class="filter-btn" data-filter="locked">Locked</button>
          </div>
          <div class="rarity-filters" id="rarity-filters">
            <button class="rarity-btn active" data-rarity="all" style="color: var(--text-primary); border-color: var(--text-primary);">All</button>
            ${Object.entries(rarities).map(([rarity, data]) => `
              <button class="rarity-btn" data-rarity="${rarity}" style="color: ${data.color}; border-color: ${data.color};">
                ${rarity}
              </button>
            `).join('')}
          </div>
        </div>
      </div>
      
      <div class="stats-row">
        ${Object.entries(rarities).map(([rarity, data]) => `
          <div class="rarity-stat" style="border-color: ${data.color}">
            <div class="stat-circle" style="color: ${data.color}; border-color: color-mix(in srgb, ${data.color} 27%, transparent);">
              ${data.count}/${data.total}
            </div>
            <div class="stat-info">
              <span class="stat-name" style="color: ${data.color}">${rarity}</span>
              <span class="stat-value">${data.total > 0 ? Math.round((data.count/data.total)*100) : 0}%</span>
            </div>
          </div>
        `).join('')}
      </div>
      
      <div class="achievements-grid" id="achievements-grid">
        ${allAchievements.map(ach => {
          const isUnlocked = unlocked.some(u => u.id === ach.id);
          const unlockData = isUnlocked ? unlocked.find(u => u.id === ach.id) : null;
          const def = achievementDefs.find(a => a.id === ach.id) || ach; // Fallback if missing
          const rarityData = rarities[def.rarity] || rarities['common'];
          const color = rarityData.color;
          const colorAlpha = color + '22';
          
          return `
            <div class="ach-card ${isUnlocked ? 'unlocked' : 'locked'} ach-item" 
                 data-status="${isUnlocked ? 'unlocked' : 'locked'}" 
                 data-rarity="${def.rarity}"
                 style="--card-color: ${color}; --card-color-alpha: ${colorAlpha};">
              ${!isUnlocked ? `<div class="lock-overlay">${icon('lock', { size: 16 })}</div>` : ''}
              <div class="ach-header">
                <div class="ach-icon">${achievementIcon(def, { size: 26 })}</div>
                <div class="ach-info">
                  <div class="ach-name">${def.name}</div>
                  <div class="ach-desc">${def.description}</div>
                </div>
              </div>
              <div class="ach-meta">
                <span class="rarity-badge" style="color: ${color}; border-color: ${color}">${def.rarity}</span>
                <span class="unlock-status">
                  ${isUnlocked ? `${icon('circle-check', { size: 15 })}Unlocked` : `${icon('lock', { size: 15 })}Locked`}
                </span>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;

  return html;
}

export function init(params) {
  const statusBtns = document.querySelectorAll('#status-filters .filter-btn');
  const rarityBtns = document.querySelectorAll('#rarity-filters .rarity-btn');
  const items = document.querySelectorAll('.ach-item');
  
  let currentStatus = 'all';
  let currentRarity = 'all';
  
  function filterItems() {
    items.forEach(item => {
      const itemStatus = item.dataset.status;
      const itemRarity = item.dataset.rarity;
      
      const statusMatch = currentStatus === 'all' || itemStatus === currentStatus;
      const rarityMatch = currentRarity === 'all' || itemRarity === currentRarity;
      
      if (statusMatch && rarityMatch) {
        item.style.display = 'flex';
      } else {
        item.style.display = 'none';
      }
    });
  }
  
  statusBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
      statusBtns.forEach(b => b.classList.remove('active'));
      e.target.classList.add('active');
      currentStatus = e.target.dataset.filter;
      filterItems();
    });
  });
  
  rarityBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
      rarityBtns.forEach(b => b.classList.remove('active'));
      e.target.classList.add('active');
      currentRarity = e.target.dataset.rarity;
      filterItems();
    });
  });
}

export function cleanup() {
}
