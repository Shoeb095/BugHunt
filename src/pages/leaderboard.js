import { getPlayer } from '../game/player.js';
import { getLevelFromXP } from '../game/xp.js';
import { formatNumber, escapeHtml } from '../utils/helpers.js';
import { getAuthUser } from '../game/auth.js';
import { apiGetLeaderboard } from '../utils/api.js';
import { shareText, leaderboardShareText } from '../utils/share.js';
import { icon } from '../utils/icons.js';

const MEDAL_INK = ['var(--tx-fbbf24)', 'var(--text-muted)', 'var(--tx-fb923c)'];

const SORTS = {
  xp: { label: 'XP', value: p => p.xp, text: p => `${formatNumber(p.xp)} XP` },
  bugs: { label: 'Bugs Fixed', value: p => p.bugsFixed, text: p => `${p.bugsFixed} Bugs` },
  streak: { label: 'Streak', value: p => p.streak, text: p => `${p.streak} Streak` }
};

let state = null; // { players, sort, loading, error }
let abort = null;

function currentUserRow() {
  const player = getPlayer();
  const auth = getAuthUser();
  return {
    id: (auth ? auth.username : player.name || 'you').toLowerCase(),
    name: auth ? auth.username : (player.name || 'Hunter'),
    xp: player.xp || 0,
    level: getLevelFromXP(player.xp || 0).level,
    bugsFixed: player.totalBugsFixed || 0,
    solved: ['completedMissions', 'completedLessons', 'completedCodeIq', 'completedBosses', 'completedInterviews', 'completedErrors']
      .reduce((n, k) => n + (Array.isArray(player[k]) ? player[k].length : 0), 0),
    streak: player.streak ? player.streak.current : 0,
    isPlayer: true
  };
}

function sortPlayers(players, sortKey) {
  const { value } = SORTS[sortKey] || SORTS.xp;
  return [...players].sort((a, b) =>
    value(b) - value(a) || b.xp - a.xp || a.name.localeCompare(b.name));
}

const PODIUM_SIZE = 5;

/** The top five on a stepped podium, laid out 4-2-1-3-5 so #1 stands in the middle. */
function podiumHtml(top, sortKey) {
  const { text } = SORTS[sortKey];
  const layout = [3, 1, 0, 2, 4].filter(i => i < top.length);
  const ordered = layout.map(i => top[i]);
  const classes = layout.map(i => `podium-${i + 1}`);
  const medals = layout.map(i => (i < 3 ? `<span class="medal-disc" style="--m:${MEDAL_INK[i]}" aria-label="Rank ${i + 1}">${i + 1}</span>` : `#${i + 1}`));
  return ordered.map((p, i) => `
    <div class="podium-place ${classes[i]} ${p.isPlayer ? 'is-player' : ''}">
      <div class="podium-avatar">${escapeHtml(p.name.charAt(0).toUpperCase())}</div>
      <div class="podium-medal">${medals[i]}</div>
      <div class="podium-info">
        <div class="podium-name" style="${p.isPlayer ? 'color: var(--accent-primary)' : ''}">
          ${escapeHtml(p.name)}${p.isPlayer ? ' <span class="you-tag">You</span>' : ''}
        </div>
        ${p.isPlayer ? `<button type="button" class="share-btn" data-share-result title="Copy your result to share">${icon('share-2', { size: 13 })}Share</button>` : ''}
        <div class="podium-score">${text(p)}</div>
        <div class="podium-meta">
          ${sortKey !== 'xp' ? `${formatNumber(p.xp)} XP · ` : ''}${p.solved ?? p.bugsFixed} solved · Level ${p.level}
        </div>
      </div>
    </div>`).join('');
}

function rowsHtml(players, startRank, sortKey) {
  // Every row is rendered sharply. Names arrive from the API already star-masked (first character +
  // stars + last two characters) unless the row is the signed-in player's own.
  return players.map((p, i) => {
    const rank = (sortKey === 'xp' && p.serverRank && p.serverRank > startRank + i) ? p.serverRank : (startRank + i);
    return `
      <tr class="lb-row ${p.isPlayer ? 'is-player' : ''}">
        <td class="rank-col">#${rank}</td>
        <td>
          <div class="player-col">
            <div class="avatar-small">${escapeHtml(p.name.charAt(0).toUpperCase())}</div>
            <span class="lb-name">${escapeHtml(p.name)}${p.isPlayer ? ' <span class="you-tag">You</span>' : ''}</span>
            ${p.isPlayer ? `<button type="button" class="share-btn" data-share-result title="Copy your result to share">${icon('share-2', { size: 13 })}Share</button>` : ''}
          </div>
        </td>
        <td>${p.level}</td>
        <td class="score-val">${formatNumber(p.xp)}</td>
        <td class="bug-val">${p.bugsFixed}</td>
        <td class="streak-val hide-mobile">${p.streak}</td>
      </tr>`;
  }).join('');
}

function skeletonRows(n = 4) {
  return Array.from({ length: n }, () => `
    <tr class="lb-skeleton-row">
      <td><div class="lb-skeleton-bar" style="width:2rem"></div></td>
      <td><div class="lb-skeleton-bar" style="width:9rem"></div></td>
      <td><div class="lb-skeleton-bar" style="width:1.5rem"></div></td>
      <td><div class="lb-skeleton-bar" style="width:3rem"></div></td>
      <td><div class="lb-skeleton-bar" style="width:2rem"></div></td>
      <td class="hide-mobile"><div class="lb-skeleton-bar" style="width:2rem"></div></td>
    </tr>`).join('');
}

/** The signed-in player's current standing from the board, for the Share Result text. */
function myStanding() {
  if (!state || state.loading) return null;
  const sorted = sortPlayers(state.players, state.sort);
  const idx = sorted.findIndex(p => p.isPlayer);
  if (idx < 0) return null;
  const me = sorted[idx];
  const rank = (state.sort === 'xp' && me.serverRank) ? me.serverRank : idx + 1;
  // The API lists at most the top 100 hunters, so only quote a total when it is the real count.
  const total = sorted.length < 100 ? sorted.length : null;
  return { rank, total, xp: me.xp, level: me.level, bugsFixed: me.bugsFixed };
}

function shareMyResult() {
  const standing = myStanding();
  if (!standing) return;
  shareText(leaderboardShareText(standing));
}

/** Paint podium, table, counters and sticky bar from `state`. Safe to call repeatedly. */
function paint() {
  const podium = document.getElementById('podium-container');
  const tbody = document.getElementById('lb-tbody');
  const empty = document.getElementById('lb-empty');
  const tableWrap = document.getElementById('lb-table-wrap');
  const count = document.querySelector('.lb-player-count');
  const stickyBadge = document.querySelector('.sticky-badge');
  if (!tbody || !state) return;

  if (state.loading) {
    if (podium) podium.innerHTML = '';
    tbody.innerHTML = skeletonRows();
    if (empty) empty.innerHTML = '';
    return;
  }

  const sorted = sortPlayers(state.players, state.sort);
  const hasPodium = sorted.length >= 3;
  const podiumCount = hasPodium ? Math.min(PODIUM_SIZE, sorted.length) : 0;
  const rest = sorted.slice(podiumCount);
  const startRank = podiumCount + 1;

  if (count) count.innerHTML = `${icon('users', { size: 14 })}${sorted.length} player${sorted.length !== 1 ? 's' : ''}`;
  if (podium) {
    podium.innerHTML = hasPodium ? podiumHtml(sorted.slice(0, podiumCount), state.sort) : '';
    podium.style.display = hasPodium ? '' : 'none';
  }
  if (tableWrap) tableWrap.style.display = rest.length ? '' : 'none';
  tbody.innerHTML = rest.length ? rowsHtml(rest, startRank, state.sort) : '';

  if (empty) {
    if (state.error) {
      empty.innerHTML = `<div class="lb-empty"><div class="lb-empty-icon">${icon('radio', { size: 26 })}</div><h3>Couldn't reach the server</h3><p>${escapeHtml(state.error)} Showing your own stats for now.</p></div>`;
    } else if (sorted.length < 3) {
      const need = sorted.length <= 1
        ? 'You are the only one on the board so far. It fills up as friends sign up.'
        : `${sorted.length} players so far. The podium fills in as more join.`;
      empty.innerHTML = `<div class="lb-empty"><div class="lb-empty-icon">${icon('flag', { size: 26 })}</div><h3>Just getting started</h3><p>${escapeHtml(need)}</p></div>`;
    } else {
      empty.innerHTML = '';
    }
  }

  const isLoggedIn = Boolean(getAuthUser());
  const idx = sorted.findIndex(p => p.isPlayer);
  const myEntry = idx >= 0 ? sorted[idx] : null;
  const rank = (state.sort === 'xp' && myEntry && myEntry.serverRank) ? myEntry.serverRank : (idx + 1);
  if (stickyBadge) {
    stickyBadge.textContent = isLoggedIn
      ? `Rank #${rank || '—'} of ${sorted.length}`
      : `${sorted.length} player${sorted.length === 1 ? '' : 's'}`;
  }
}

export function render(params) {
  const isLoggedIn = Boolean(getAuthUser());
  const me = currentUserRow();
  state = { players: isLoggedIn ? [me] : [], sort: 'xp', loading: true, error: '' };

  return `
    <style>
      .leaderboard-page { padding: 2rem 0; }
      .lb-header { text-align: center; margin-bottom: 2rem; }
      .lb-title { font-size: 2.5rem; font-family: var(--font-display); color: var(--text-heading); margin-bottom: 0.5rem; display: flex; align-items: center; justify-content: center; gap: 1rem; }
      .lb-subtitle { color: var(--text-muted); font-size: 0.95rem; margin: 0; }
      
      .lb-filters { display: flex; flex-direction: column; gap: 1rem; align-items: center; margin-bottom: 2rem; }
      .filter-group { display: flex; background: var(--bg-card); border-radius: 20px; padding: 0.25rem; }
      .filter-btn { background: transparent; border: none; color: var(--text-secondary); padding: 0.5rem 1.5rem; border-radius: 15px; cursor: pointer; transition: var(--transition-fast); font-weight: bold; }
      .filter-btn:hover { color: var(--text-primary); }
      .filter-btn.active { background: var(--accent-brand); color: var(--on-brand); }
      
      .podium { display: flex; justify-content: center; align-items: flex-end; gap: 1rem; margin-bottom: 3rem; min-height: 250px; }
      .podium-place { display: flex; flex-direction: column; align-items: center; background: var(--bg-card); border-radius: var(--radius-lg) var(--radius-lg) 0 0; position: relative; width: 140px; }
      
      .podium-1 { height: 180px; background: var(--bg-card); border: 1px solid var(--bd-ffb95f); border-top-width: 2px; border-bottom: none; z-index: 3; }
      .podium-2 { height: 140px; background: var(--bg-card); border: 1px solid var(--bd-c0c0c0); border-bottom: none; z-index: 2; }
      .podium-4 { height: 90px; width: 120px; background: var(--bg-card); border: 1px solid var(--border-color); border-bottom: none; }
      .podium-5 { height: 75px; width: 120px; background: var(--bg-card); border: 1px solid var(--border-color); border-bottom: none; }
      .podium-4 .podium-avatar, .podium-5 .podium-avatar { width: 50px; height: 50px; top: -25px; font-size: 1.2rem; border: 2px solid var(--border-color); }
      .podium-4 .podium-medal, .podium-5 .podium-medal { font-size: 0.95rem; font-weight: 800; color: var(--text-secondary); top: -8px; right: 0; }
      .podium-4 .podium-info, .podium-5 .podium-info { margin-top: 30px; }
      .podium-3 { height: 110px; background: var(--bg-card); border: 1px solid var(--bd-cd7f32); border-bottom: none; z-index: 1; }
      
      .podium-avatar { width: 60px; height: 60px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 1.5rem; font-weight: bold; position: absolute; top: -30px; background: var(--bg-tertiary); border: 1px solid var(--border-color); }
      .podium-1 .podium-avatar { width: 80px; height: 80px; top: -40px; border: 3px solid var(--bd-ffb95f); font-size: 2rem; }
      .podium-2 .podium-avatar { border: 3px solid var(--bd-c0c0c0); }
      .podium-3 .podium-avatar { border: 3px solid var(--bd-cd7f32); }
      
      .podium-medal { position: absolute; top: -10px; right: -6px; }
      .podium-1 .podium-medal { top: -12px; right: -10px; }
      .medal-disc { display: grid; place-items: center; width: 26px; height: 26px; border-radius: 50%; font-size: 0.8rem; font-weight: 800; color: var(--m); background: color-mix(in srgb, var(--m) 16%, var(--bg-card)); box-shadow: inset 0 0 0 2px var(--m), 0 2px 6px rgb(var(--scrim-rgb) / calc(0.25 * var(--scrim-k))); }
      .podium-1 .medal-disc { width: 32px; height: 32px; font-size: 0.95rem; }
      
      .podium-info { text-align: center; margin-top: 40px; padding: 0 0.5rem; width: 100%; }
      .podium-1 .podium-info { margin-top: 50px; }
      .podium-name { font-weight: bold; color: var(--text-heading); font-size: 0.9rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .podium-score { color: var(--accent-xp); font-family: var(--font-display); font-size: 1.1rem; margin-top: 0.5rem; }
      .podium-1 .podium-score { font-size: 1.3rem; font-weight: bold; }
      .podium-level, .podium-meta { font-size: 0.78rem; color: var(--text-muted); margin-top: 0.25rem; }
      
      .lb-table-container { background: var(--bg-card); border-radius: var(--radius-lg); overflow: hidden; border: 1px solid rgb(var(--ink) / calc(0.05 * var(--ink-k))); margin-bottom: 5rem; }
      .lb-table { width: 100%; border-collapse: collapse; text-align: left; }
      .lb-table th { padding: 1rem; background: var(--bg-tertiary); color: var(--text-muted); font-size: 0.85rem; text-transform: uppercase; letter-spacing: 1px; }
      .lb-table td { padding: 1rem; border-top: 1px solid rgb(var(--ink) / calc(0.05 * var(--ink-k))); }
      .lb-row { transition: var(--transition-fast); }
      .lb-row:hover { background: var(--bg-card-hover); }
      .lb-row.is-player { background: rgba(var(--rgb-4edea3), 0.08); border-left: 4px solid var(--accent-primary); }
      
      .rank-col { width: 60px; text-align: center; font-weight: bold; color: var(--text-secondary); }
      .player-col { display: flex; align-items: center; gap: 1rem; font-weight: bold; color: var(--text-primary); }
      .avatar-small { width: 32px; height: 32px; border-radius: 50%; background: var(--bg-tertiary); display: flex; align-items: center; justify-content: center; font-size: 0.9rem; }
      
      .score-val { font-family: var(--font-display); color: var(--accent-xp); }
      .bug-val { color: var(--accent-tertiary); }
      .streak-val { color: var(--accent-warning); }
      
      .player-sticky { position: fixed; bottom: 36px; left: 0; right: 0; background: var(--bg-card); padding: 1rem; border-top: 1px solid var(--accent-primary); box-shadow: 0 -5px 20px rgba(0,0,0,0.5); z-index: 10; display: flex; justify-content: center; }
      .sticky-content { max-width: 800px; width: 100%; display: flex; justify-content: space-between; align-items: center; }
      .sticky-rank { font-size: 1.2rem; font-weight: bold; color: var(--text-heading); display: flex; align-items: center; gap: 1rem; }
      .sticky-badge { background: var(--accent-primary); color: var(--bg-primary); padding: 0.2rem 0.8rem; border-radius: 12px; font-size: 0.9rem; }

      .lb-empty { text-align: center; padding: 4rem 2rem; color: var(--text-muted); }
      .lb-empty-icon { display: inline-grid; place-items: center; width: 3.25rem; height: 3.25rem; margin-bottom: 0.9rem; border-radius: 1rem; color: var(--accent-primary); background: color-mix(in srgb, var(--accent-primary) 11%, transparent); }
      .lb-empty h3 { color: var(--text-heading); margin-bottom: 0.5rem; }
      .lb-player-count { display: inline-flex; align-items: center; gap: 0.4rem; background: rgba(var(--rgb-00ff88), 0.1); color: var(--accent-primary); padding: 0.3rem 1rem; border-radius: 20px; font-size: 0.85rem; font-weight: 600; border: 1px solid rgba(var(--rgb-00ff88), 0.2); }
      
      .lb-table-container { overflow-x: auto; }
      @media (max-width: 480px) {
        .lb-table th, .lb-table td { padding: 0.65rem 0.45rem; }
        .lb-table th { font-size: 0.7rem; letter-spacing: 0.5px; }
      }
      @media (max-width: 768px) {
        .podium { align-items: flex-end; gap: 0.5rem; }
        .podium-place { width: 100px; }
        .lb-table th.hide-mobile, .lb-table td.hide-mobile { display: none; }
      }
      .lb-name { overflow-wrap: anywhere; }
      .share-btn { display: inline-flex; align-items: center; gap: 0.3rem; background: transparent; color: var(--accent-primary); border: 1px solid rgba(var(--rgb-4edea3), 0.4); border-radius: 999px; padding: 0.15rem 0.65rem; font-size: 0.72rem; font-weight: 700; cursor: pointer; white-space: nowrap; transition: background-color 0.15s ease; }
      .share-btn:hover { background: rgba(var(--rgb-4edea3), 0.12); }
      .podium-info .share-btn { margin-top: 0.4rem; }
      .player-col .share-btn { margin-left: auto; }
      @media (max-width: 768px) { .podium-info .share-btn { display: none; } }
      @media (max-width: 480px) { .player-col .share-btn { display: none; } }
      .you-tag { margin-left: 0.35rem; font-size: 0.65rem; padding: 0.05rem 0.4rem; border-radius: 999px; background: rgba(var(--rgb-4edea3), 0.15); color: var(--accent-primary); border: 1px solid rgba(var(--rgb-4edea3), 0.35); text-transform: uppercase; letter-spacing: 0.05em; }
      .filter-btn { transition: background-color 0.18s ease, color 0.18s ease, transform 0.1s ease; }
      .filter-btn:active { transform: scale(0.97); }
    </style>

    <div class="container page animate-fadeIn">
      <div class="lb-header">
        <h1 class="lb-title">Leaderboard</h1>
        <p class="lb-subtitle">Everyone who has signed up, ranked by real progress.</p>
        <div style="margin-top: 0.75rem;">
          <span class="lb-player-count">Loading…</span>
        </div>
      </div>

      <div class="lb-filters">
        <div class="filter-group category-filters" id="category-filters" role="tablist">
          ${Object.entries(SORTS).map(([key, s]) => `<button class="filter-btn ${key === 'xp' ? 'active' : ''}" data-sort="${key}" role="tab" aria-selected="${key === 'xp'}">${s.label}</button>`).join('')}
        </div>
      </div>

      <div class="podium" id="podium-container"></div>

      <div class="lb-table-container" id="lb-table-wrap">
        <table class="lb-table">
          <thead>
            <tr>
              <th class="rank-col">Rank</th>
              <th>Player</th>
              <th>Level</th>
              <th>XP</th>
              <th>Bugs fixed</th>
              <th class="hide-mobile">Streak</th>
            </tr>
          </thead>
          <tbody id="lb-tbody">${skeletonRows()}</tbody>
        </table>
      </div>

      <div id="lb-empty"></div>
    </div>

    <div class="player-sticky">
      <div class="sticky-content">
        ${isLoggedIn ? `
          <div class="sticky-rank">
            <div class="avatar-small">${escapeHtml(me.name.charAt(0).toUpperCase())}</div>
            <span>${escapeHtml(me.name)} <span class="you-tag">You</span></span>
            <span class="sticky-badge">Rank # of …</span>
          </div>
          <div class="sticky-stats">
            <span class="hide-mobile" style="color: var(--accent-xp); margin-right: 1rem;">${formatNumber(me.xp)} XP</span>
            <span class="hide-mobile" style="color: var(--accent-tertiary); margin-right: 1rem;">${me.bugsFixed} Bugs</span>
            <button type="button" class="share-btn" data-share-result>${icon('share-2', { size: 13 })}Share</button>
          </div>
        ` : `
          <div class="sticky-rank">
            <div class="avatar-small">${icon('user', { size: 15 })}</div>
            <span style="font-size: 0.95rem; color: var(--text-secondary);">Sign in to track your rank</span>
            <span class="sticky-badge">Guest</span>
          </div>
          <div class="sticky-stats">
            <a href="#/" style="color: var(--accent-primary); font-weight: 700; text-decoration: none; font-size: 0.9rem; display: inline-flex; align-items: center; gap: 0.3rem;">Sign in${icon('arrow-right', { size: 15, stroke: 2 })}</a>
          </div>
        `}
      </div>
    </div>
  `;
}

export async function init(params) {
  if (abort) abort.abort();
  abort = new AbortController();
  const { signal } = abort;

  const filters = document.querySelectorAll('#category-filters .filter-btn');
  filters.forEach(btn => {
    btn.addEventListener('click', () => {
      if (!state) return;
      filters.forEach(b => { b.classList.toggle('active', b === btn); b.setAttribute('aria-selected', String(b === btn)); });
      state.sort = btn.dataset.sort;
      paint();
    }, { signal });
  });

  // One delegated listener covers the podium, the player's table row and the sticky bar (all re-rendered on paint)
  document.querySelector('.container.page')?.addEventListener('click', (e) => {
    if (e.target.closest('[data-share-result]')) shareMyResult();
  }, { signal });
  document.querySelector('.player-sticky')?.addEventListener('click', (e) => {
    if (e.target.closest('[data-share-result]')) shareMyResult();
  }, { signal });

  paint(); // skeleton

  let res;
  try {
    res = await apiGetLeaderboard();
  } catch (err) {
    res = { ok: false, message: 'Unexpected error.' };
  }
  if (signal.aborted || !state) return; // user navigated away while loading

  if (res && res.ok && Array.isArray(res.leaderboard)) {
    const isLoggedIn = Boolean(getAuthUser());
    const me = currentUserRow();
    const players = res.leaderboard.map(u => ({
      id: String(u.username).toLowerCase() + ':' + String(u.rank || ''),
      serverRank: Number(u.rank) || 0,
      name: String(u.username),
      xp: Number(u.xp) || 0,
      level: getLevelFromXP(Number(u.xp) || 0).level,
      bugsFixed: Number(u.bugsFixed) || 0,
      solved: Number(u.solved) || 0,
      streak: Number(u.streak) || 0,
      isPlayer: !!u.isCurrentUser
    }));
    // Show the signed-in user even if the request raced their very first save
    if (isLoggedIn && !players.some(p => p.isPlayer)) players.push(me);
    state = { players, sort: state.sort, loading: false, error: '' };
  } else {
    const isLoggedIn = Boolean(getAuthUser());
    state = { players: isLoggedIn ? [currentUserRow()] : [], sort: state.sort, loading: false, error: (res && res.message) || 'The server did not respond.' };
  }
  paint();
}

export function cleanup() {
  if (abort) { abort.abort(); abort = null; }
  state = null;
}
