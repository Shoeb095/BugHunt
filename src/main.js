import { initRouter, registerRoute, navigate } from './router.js';
import { load, save, KEYS } from './utils/storage.js';
import { escapeHtml, formatNumber, showToast } from './utils/helpers.js';
import { themeToggleHtml } from './utils/theme.js';
import { icon, logoMark } from './utils/icons.js';
import { apiGetMe, getSessionToken, SESSION_EXPIRED_EVENT, PROGRESS_SYNCED_EVENT, getCachedActiveContests } from './utils/api.js';
import { buildGoogleCalendarUrl } from './utils/calendar.js';

// Import game modules
import { getPlayer, initPlayer, mergeServerProgress, markSynced, PLAYER_CHANGED_EVENT } from './game/player.js';
import { getLevelFromXP, getRank } from './game/xp.js';
import { isPreviewChallengeId } from './data/preview-challenges.js';
import { isLoggedIn, getAuthUser, isAdminUser, logout, renderLoginModal, initLoginModal } from './game/auth.js';

// Import all pages
import * as landing from './pages/landing.js';
import * as dashboard from './pages/dashboard.js';
import * as mapPage from './pages/map.js';
import * as hunt from './pages/hunt.js';
import * as learn from './pages/learn.js';
import * as errors from './pages/errors.js';
import * as codeiq from './pages/codeiq.js';
import * as boss from './pages/boss.js';
import * as interviews from './pages/interviews.js';
import * as results from './pages/results.js';
import * as profile from './pages/profile.js';
import * as achievements from './pages/achievements.js';
import * as leaderboard from './pages/leaderboard.js';
import * as settings from './pages/settings.js';
import * as admin from './pages/admin.js';
import * as contest from './pages/contest.js';

function getDisplayName() {
  const auth = getAuthUser();
  if (auth && auth.username) return auth.username;
  const player = getPlayer();
  return player.name || 'Hunter';
}

function currentRoutePath() {
  return window.location.hash.slice(1) || '/';
}

function createNavbar() {
  const player = getPlayer();
  const levelInfo = getLevelFromXP(player.xp);
  const rank = getRank(levelInfo.level);
  const displayName = getDisplayName();
  const currentHash = window.location.hash || '#/dashboard';

  const navItems = [
    { label: 'Dashboard', path: '/dashboard', hash: '#/dashboard', icon: 'house' },
    { label: 'Learn', path: '/learn', hash: '#/learn', icon: 'book-open' },
    { label: 'Bug Hunt', path: '/map', hash: '#/map', icon: 'bug' },
    { label: 'Why It Failed', path: '/errors', hash: '#/errors', icon: 'triangle-alert' },
    { label: 'Code IQ', path: '/codeiq', hash: '#/codeiq', icon: 'brain' },
    { label: 'Boss Battles', path: '/boss', hash: '#/boss', icon: 'swords' },
    { label: 'Interview Vault', path: '/interviews', hash: '#/interviews', icon: 'briefcase' },
    { label: 'Leaderboard', path: '/leaderboard', hash: '#/leaderboard', icon: 'trophy' }
  ];
  const menuItems = [
    ...navItems,
    { label: 'Profile', hash: '#/profile', icon: 'user' },
    { label: 'Achievements', hash: '#/achievements', icon: 'award' },
    { label: 'Settings', hash: '#/settings', icon: 'settings' },
    ...(isAdminUser() ? [{ label: 'Admin', hash: '#/admin', icon: 'shield' }] : [])
  ];

  return `
    <header class="hunt-header flex justify-between items-center w-full px-4 sm:px-6 h-14 bg-surface-container-lowest border-b border-outline-variant sticky top-0 z-50">
      <div class="flex items-center min-w-0">
        <a class="hunt-brand flex items-center gap-2 cursor-pointer shrink-0" href="#/dashboard" aria-label="Bug Hunt dashboard">
          ${logoMark({ size: 26 })}
          <span class="hunt-wordmark">Bug Hunt</span>
        </a>

        <nav class="hunt-nav hidden lg:flex items-center gap-5" id="mainNavLinks" aria-label="Primary">
          ${navItems.map(item => {
            const isActive = currentHash.startsWith(item.hash) || (item.path === '/map' && currentHash.startsWith('#/hunt'));
            return `
              <a class="hunt-nav-link ${isActive ? 'is-active' : ''}"
                 href="${item.hash}"
                 ${isActive ? 'aria-current="page"' : ''}
                 data-path="${item.path}">${item.label}</a>
            `;
          }).join('')}
        </nav>
      </div>

      <div class="flex items-center gap-3" id="navStatsContainer">
        ${renderNavStats(player, levelInfo, rank, displayName)}
      </div>

      <button class="mobile-menu-btn lg:hidden" id="mobileMenuBtn" aria-label="Open menu" aria-expanded="false" aria-controls="mobileNavLinks">${icon('menu', { size: 22, cls: 'mm-open' })}${icon('x', { size: 22, cls: 'mm-close' })}</button>
    </header>

    <nav class="mobile-nav-dropdown" id="mobileNavLinks" aria-label="Menu" hidden>
        ${menuItems.map(item => {
          const isActive = currentHash.startsWith(item.hash) || (item.hash === '#/map' && currentHash.startsWith('#/hunt'));
          return `<a href="${item.hash}" class="nav-link${isActive ? ' is-active' : ''}"${isActive ? ' aria-current="page"' : ''}>${icon(item.icon, { size: 18 })}<span>${item.label}</span></a>`;
        }).join('')}
        ${isLoggedIn() ? `<button class="mobile-logout-btn" id="mobileLogoutBtn">${icon('log-out', { size: 18 })}<span>Log out</span></button>` : ''}
    </nav>
  `;
}

/**
 * The single header stats component, rendered identically on every page:
 * Level · XP · Streak · Coins · Username.
 */
function renderNavStats(player, levelInfo, rank, displayName) {
  const streakVal = player.streak ? player.streak.current : 0;
  const initial = (displayName || 'H').charAt(0).toUpperCase();
  const pct = Math.max(0, Math.min(100, Math.round((levelInfo.progress || 0) * 100)));
  const nextXp = levelInfo.xpForNextLevel;

  return `
    <div class="hunt-stats flex items-center gap-2">
      <div class="hunt-stat hunt-stat-level" title="Level ${levelInfo.level} · ${escapeHtml(rank.name)}">
        <span class="hunt-stat-label">Lvl</span>
        <span class="hunt-stat-value text-primary" data-stat="level">${levelInfo.level}</span>
      </div>

      <div class="hunt-stat hunt-stat-xp" title="${formatNumber(player.xp)} / ${formatNumber(nextXp)} XP to level ${levelInfo.level + 1}">
        ${icon('zap', { size: 15, cls: 'hs-ico hs-xp' })}
        <span class="hunt-stat-value" data-stat="xp">${formatNumber(player.xp)}</span>
        <span class="hunt-stat-label">XP</span>
        <span class="hunt-xp-bar" aria-hidden="true"><span style="width:${pct}%"></span></span>
      </div>

      <div class="hunt-stat hunt-stat-streak" title="Daily streak">
        ${icon('flame', { size: 15, cls: 'hs-ico hs-streak' })}
        <span class="hunt-stat-value" data-stat="streak">${streakVal}</span>
      </div>

      <div class="hunt-stat hunt-stat-coins" title="Coins">
        ${icon('coins', { size: 15, cls: 'hs-ico hs-coins' })}
        <span class="hunt-stat-value" data-stat="coins">${formatNumber(player.coins)}</span>
      </div>

      ${themeToggleHtml()}

      <div class="notif-menu-container relative flex items-center" id="notifMenuContainer">
        <button type="button" class="theme-toggle notif-btn" id="notifBellBtn" aria-label="Contest notifications" title="Upcoming and live contests" aria-haspopup="true" aria-expanded="false">
          ${icon('bell', { size: 17 })}
          <span class="notif-dot" id="notifBellDot" hidden aria-hidden="true"></span>
        </button>
        <div class="notif-dropdown" id="notifDropdown" role="region" aria-label="Contest notifications">
          <div class="notif-head"><span>Contests</span></div>
          <div class="notif-list" id="notifList">
            <p class="notif-empty">Checking upcoming contests…</p>
          </div>
        </div>
      </div>

      <div class="user-menu-container relative flex items-center pl-2 ml-1 border-l border-outline-variant">
        <button class="user-avatar-btn flex items-center gap-2 bg-surface-container hover:bg-surface-container-high border border-outline-variant hover:border-outline text-on-surface px-2.5 py-1 rounded transition-all duration-150 active:scale-[0.98]" id="userAvatarBtn" aria-haspopup="menu" aria-expanded="false">
          <div class="w-5 h-5 rounded-sm bg-primary-container text-on-primary-container font-label-sm text-label-sm font-bold flex items-center justify-center">${escapeHtml(initial)}</div>
          <span class="text-on-surface font-medium hidden md:inline text-[0.84rem] max-w-[9rem] truncate" data-stat="username">${escapeHtml(displayName)}</span>
          ${icon('chevron-down', { size: 14, cls: 'ua-chev' })}
        </button>

        <div class="user-dropdown" id="userDropdown" role="menu">
          <a href="#/profile" class="dropdown-item" role="menuitem">${icon('user', { size: 16 })} Profile</a>
          <a href="#/achievements" class="dropdown-item" role="menuitem">${icon('award', { size: 16 })} Achievements</a>
          <a href="#/leaderboard" class="dropdown-item" role="menuitem">${icon('trophy', { size: 16 })} Leaderboard</a>
          <a href="#/settings" class="dropdown-item" role="menuitem">${icon('settings', { size: 16 })} Settings</a>
          ${isAdminUser() ? `<a href="#/admin" class="dropdown-item" role="menuitem" id="navAdminLink">${icon('shield', { size: 16 })} Admin</a>` : ''}
          <div class="dropdown-divider"></div>
          <button class="dropdown-item dropdown-logout" id="navLogoutBtn" role="menuitem">${icon('log-out', { size: 16 })} Log out</button>
        </div>
      </div>
    </div>
  `;
}

let navRefreshQueued = false;

export function refreshNav() {
  if (navRefreshQueued) return;
  navRefreshQueued = true;
  requestAnimationFrame(() => {
    navRefreshQueued = false;
    const statsContainer = document.getElementById('navStatsContainer');
    if (!statsContainer) return;
    const dropdownWasOpen = document.getElementById('userDropdown')?.classList.contains('open');
    const player = getPlayer();
    const levelInfo = getLevelFromXP(player.xp);
    statsContainer.innerHTML = renderNavStats(player, levelInfo, getRank(levelInfo.level), getDisplayName());
    attachDropdownListeners();
    if (dropdownWasOpen) document.getElementById('userDropdown')?.classList.add('open');
  });
}

let outsideClickBound = false;



function closeUserMenu() {
  document.getElementById('userDropdown')?.classList.remove('open');
  document.getElementById('userAvatarBtn')?.setAttribute('aria-expanded', 'false');
}

function closeNotifMenu() {
  document.getElementById('notifDropdown')?.classList.remove('open');
  document.getElementById('notifBellBtn')?.setAttribute('aria-expanded', 'false');
}

function renderNotifItems(feed) {
  const dot = document.getElementById('notifBellDot');
  const list = document.getElementById('notifList');
  if (!list) return;
  const now = Date.now();
  const live = (feed?.contests || []).filter(c => Date.parse(c.starts_at) <= now && Date.parse(c.ends_at) >= now);
  const upcoming = (feed?.upcoming || []).filter(c => Date.parse(c.starts_at) > now && Date.parse(c.ends_at) >= now);
  const all = [
    ...live.map(c => ({ ...c, _live: true })),
    ...upcoming.map(c => ({ ...c, _live: false }))
  ];
  if (dot) dot.hidden = all.length === 0;
  if (!all.length) {
    list.innerHTML = `<p class="notif-empty">No upcoming or live public contests right now.</p>`;
    return;
  }
  list.innerHTML = all.map(c => {
    const whenText = c._live
      ? `Live now \u00B7 Ends ${new Date(c.ends_at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}`
      : `Starts ${new Date(c.starts_at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}`;
    return `
      <div class="notif-item">
        <div class="notif-meta">
          <strong>${escapeHtml(c.title)}</strong>
          <span>${escapeHtml(whenText)}</span>
        </div>
        <div class="notif-actions">
          <a class="notif-join" href="#/contest/${encodeURIComponent(c.slug)}">${c._live ? 'Join Now' : 'View Contest'}</a>
          <a class="notif-cal" href="${escapeHtml(buildGoogleCalendarUrl(c))}" target="_blank" rel="noopener noreferrer">${icon('calendar', { size: 12, stroke: 2 })}<span>Add to Calendar</span></a>
        </div>
      </div>`;
  }).join('');
}

function refreshNotifBell(force = false) {
  getCachedActiveContests({ force }).then(renderNotifItems).catch(() => {});
}

function handleLogout() {
  // Local state is wiped synchronously inside logout(); the server session is revoked in the background
  logout();
  window.location.hash = '#/';
  window.location.reload();
}

function attachDropdownListeners() {
  const avatarBtn = document.getElementById('userAvatarBtn');
  const dropdown = document.getElementById('userDropdown');
  const bellBtn = document.getElementById('notifBellBtn');
  const notifDropdown = document.getElementById('notifDropdown');
  const logoutBtn = document.getElementById('navLogoutBtn');
  const mobileLogoutBtn = document.getElementById('mobileLogoutBtn');

  if (avatarBtn && dropdown) {
    avatarBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      closeNotifMenu();
      const open = dropdown.classList.toggle('open');
      avatarBtn.setAttribute('aria-expanded', String(open));
    });
    dropdown.addEventListener('click', (e) => {
      if (e.target.closest('a')) closeUserMenu();
    });
  }

  if (bellBtn && notifDropdown) {
    refreshNotifBell(false);
    bellBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      closeUserMenu();
      const open = notifDropdown.classList.toggle('open');
      bellBtn.setAttribute('aria-expanded', String(open));
      if (open) refreshNotifBell(false);
    });
    notifDropdown.addEventListener('click', (e) => {
      if (e.target.closest('a.notif-join')) closeNotifMenu();
    });
  }

  // One document-level listener for the lifetime of the app (no leak across re-renders)
  if (!outsideClickBound) {
    outsideClickBound = true;
    document.addEventListener('click', (e) => {
      const dd = document.getElementById('userDropdown');
      if (dd && !dd.contains(e.target) && !e.target.closest('#userAvatarBtn')) closeUserMenu();
      const nd = document.getElementById('notifDropdown');
      if (nd && !nd.contains(e.target) && !e.target.closest('#notifBellBtn')) closeNotifMenu();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { closeUserMenu(); closeNotifMenu(); }
    });
  }

  if (logoutBtn) logoutBtn.addEventListener('click', handleLogout);
  if (mobileLogoutBtn) mobileLogoutBtn.addEventListener('click', handleLogout);
}

// Protected routes that require login
const PROTECTED_ROUTES = ['/dashboard', '/map', '/hunt', '/learn', '/errors', '/codeiq', '/boss', '/interviews', '/results', '/profile', '/achievements', '/settings'];

/**
 * Quick Preview: logged-out visitors can browse the map, see the results screen and play the one preview
 * mission per language (src/data/preview-challenges.js). Everything else asks them to sign up.
 */
function isGuestPlayable(hash) {
  if (hash.startsWith('/map') || hash.startsWith('/results')) return true;
  const m = /^\/hunt\/([^/?#]+)/.exec(hash);
  if (!m) return false;
  let id;
  try { id = decodeURIComponent(m[1]); } catch (e) { return false; }
  return isPreviewChallengeId(id);
}

function isProtectedRoute(hash) {
  if (!PROTECTED_ROUTES.some(r => hash.startsWith(r))) return false;
  return isLoggedIn() || !isGuestPlayable(hash);
}

function showLoginModal() {
  const app = document.getElementById('app');
  document.querySelectorAll('.login-overlay').forEach(el => el.remove()); // never stack two modals
  // Append login modal overlay
  const modalContainer = document.createElement('div');
  modalContainer.innerHTML = renderLoginModal();
  app.appendChild(modalContainer.firstElementChild);

  initLoginModal((username, isNewAccount) => {
    // Both new and returning users have their data loaded directly from the database
    const hash = window.location.hash.slice(1) || '/';
    if (hash === '/' || hash === '') {
      navigate('/dashboard');
    } else {
      // Re-run the current route now that a session exists (no full page reload needed)
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    }
  });
}

// The public landing page keeps its own light palette; signed-in views use the warm "app" light palette
// (theme.css: html[data-theme="light"][data-view="app"]). Dark mode ignores data-view.
function setViewKind(kind) {
  document.documentElement.setAttribute('data-view', kind);
}

function wrapPage(pageModule) {
  return {
    render: (params) => {
      const hash = window.location.hash.slice(1) || '/';
      const isLanding = hash === '/' || hash === '';
      if (!isLanding && isProtectedRoute(hash) && !isLoggedIn()) {
        setViewKind('landing');
        return `<div class="page-content">${landing.render({})}</div>`;
      }
      let pageHtml;
      try {
        pageHtml = pageModule.render(params);
      } catch (err) {
        console.error('[HUNT] Page render failed:', err);
        pageHtml = `<div class="p-8 text-center text-error">Something went wrong loading this page. <a class="underline" href="#/dashboard">Back to dashboard</a></div>`;
      }

      if (isLanding) {
        setViewKind('landing');
        return `<div class="page-content">${pageHtml}</div>`;
      }

      // Auth guard for protected routes: guests see the landing page behind the login modal,
      // never the protected page's own markup.
      if (isProtectedRoute(hash) && !isLoggedIn()) {
        setViewKind('landing');
        return `<div class="page-content">${landing.render({})}</div>`;
      }

      setViewKind('app');
      return `
        ${createNavbar()}
        <main class="flex-1 flex flex-col min-h-0 bg-background text-on-surface">
          ${pageHtml}
        </main>
        <footer class="app-footer">
          <span class="app-footer-brand">${logoMark({ size: 16 })}<span>Bug Hunt</span></span>
          <span>Built by <a href="https://github.com/Shoeb095" target="_blank" rel="noopener noreferrer">Mohammed Shoeb${icon('arrow-up-right', { size: 13 })}</a></span>
        </footer>
      `;
    },
    init: (params) => {
      const hash = window.location.hash.slice(1) || '/';
      const isLanding = hash === '/' || hash === '';

      // Auth guard: show login modal for protected routes
      if (!isLanding && isProtectedRoute(hash) && !isLoggedIn()) {
        showLoginModal();
        return;
      }

      // Setup mobile nav toggle
      const mobileBtn = document.getElementById('mobileMenuBtn');
      const mobileNav = document.getElementById('mobileNavLinks');
      if (mobileBtn && mobileNav) {
        mobileBtn.addEventListener('click', () => {
          const willOpen = mobileNav.hasAttribute('hidden');
          mobileNav.toggleAttribute('hidden', !willOpen);
          mobileBtn.setAttribute('aria-expanded', String(willOpen));
          mobileBtn.setAttribute('aria-label', willOpen ? 'Close menu' : 'Open menu');
        });
        mobileNav.addEventListener('click', (e) => {
          if (e.target.closest('a')) { mobileNav.setAttribute('hidden', ''); mobileBtn.setAttribute('aria-expanded', 'false'); mobileBtn.setAttribute('aria-label', 'Open menu'); }
        });
      }

      // Update active link
      const links = document.querySelectorAll('.nav-link');
      const currentHash = window.location.hash.slice(1) || '/';
      links.forEach(link => {
        const path = link.getAttribute('data-path');
        if (path && currentHash.startsWith(path)) {
          link.classList.add('active');
        } else {
          link.classList.remove('active');
        }
      });

      // Attach dropdown/logout listeners
      attachDropdownListeners();

      // Initialize page
      if (pageModule.init) {
        pageModule.init(params);
      }
    },
    cleanup: pageModule.cleanup || null
  };
}

function injectAuthStyles() {
  const style = document.createElement('style');
  style.textContent = `
    /* ========== Login Modal (Clean, Minimalist Dev Portal) ========== */
    .login-overlay {
      position: fixed;
      top: 0; left: 0; right: 0; bottom: 0;
      background: var(--scrim);
      z-index: 10000;
      display: flex;
      justify-content: center;
      align-items: center;
      padding: 1.5rem;
      opacity: 1;
      transition: opacity 0.18s ease;
    }

    .login-modal {
      background: var(--bg-card);
      border: 1px solid var(--border-color);
      border-radius: 12px;
      padding: 1.75rem;
      width: 100%;
      max-width: 380px;
      box-shadow: var(--shadow-lg);
      position: relative;
    }

    .login-header {
      text-align: left;
      margin-bottom: 1.5rem;
      position: relative;
    }

    .login-icon {
      display: none;
    }

    .login-title {
      font-family: var(--font-body);
      font-size: 1.35rem;
      font-weight: 700;
      color: var(--tx-f0f6fc);
      margin: 0 0 0.25rem 0;
      letter-spacing: -0.01em;
    }

    .login-subtitle {
      color: var(--tx-8b949e);
      font-size: 0.85rem;
      margin: 0;
    }

    #login-form {
      position: relative;
    }

    .login-field {
      margin-bottom: 1rem;
    }

    .login-field label {
      display: block;
      color: var(--tx-c9d1d9);
      font-size: 0.8rem;
      font-weight: 600;
      letter-spacing: 0;
      margin-bottom: 0.35rem;
    }

    .login-input-wrap {
      position: relative;
      display: flex;
      align-items: center;
    }

    .login-input-icon {
      position: absolute;
      left: 0.75rem;
      font-size: 0.85rem;
      pointer-events: none;
      opacity: 0.5;
    }

    .login-input-wrap input {
      width: 100%;
      padding: 0.55rem 0.75rem 0.55rem 2.2rem;
      background: var(--bg-0d1117);
      border: 1px solid var(--bd-30363d);
      border-radius: 6px;
      color: var(--tx-e6edf3);
      font-size: 0.9rem;
      font-family: inherit;
      outline: none;
      transition: border-color 0.15s ease;
    }

    .login-input-wrap input:focus {
      border-color: var(--bd-58a6ff);
      background: var(--bg-0d1117);
      box-shadow: 0 0 0 2px rgba(var(--rgb-58a6ff), 0.2);
    }

    .login-input-wrap input::placeholder {
      color: var(--tx-484f58);
    }

    /* Room on the right (Tailwind's pr-10) so typed characters never run under the eye button */
    .login-input-wrap input.pr-10 {
      padding-right: 2.5rem;
    }

    .login-eye-btn {
      position: absolute;
      right: 0.25rem;
      top: 50%;
      transform: translateY(-50%);
      display: flex;
      align-items: center;
      justify-content: center;
      width: 2rem;
      height: 2rem;
      padding: 0;
      background: transparent;
      border: 0;
      border-radius: 6px;
      color: var(--tx-8b949e);
      cursor: pointer;
      transition: color 0.15s ease, background 0.15s ease;
    }

    .login-eye-btn:hover {
      color: var(--tx-e6edf3);
      background: rgba(var(--rgb-8b949e), 0.15);
    }

    .login-eye-btn:focus-visible {
      outline: none;
      color: var(--tx-58a6ff);
      box-shadow: 0 0 0 2px rgba(var(--rgb-58a6ff), 0.35);
    }

    .login-eye-btn .eye-off { display: none; }
    .login-eye-btn.is-visible .eye-open { display: none; }
    .login-eye-btn.is-visible .eye-off { display: block; }

    .login-error {
      background: rgba(var(--rgb-f85149), 0.1);
      border: 1px solid rgba(var(--rgb-f85149), 0.4);
      border-radius: 6px;
      color: var(--tx-f85149);
      padding: 0.5rem 0.75rem;
      font-size: 0.8rem;
      margin-bottom: 1rem;
      text-align: left;
    }

    .login-btn {
      width: 100%;
      padding: 0.68rem 1.25rem;
      background: var(--accent-brand);
      color: var(--on-brand);
      border: 1px solid var(--accent-brand);
      border-radius: 999px;
      font-size: 0.9rem;
      font-weight: 650;
      cursor: pointer;
      text-transform: none;
      letter-spacing: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      transition: background 0.15s ease, border-color 0.15s ease;
      margin-top: 0.5rem;
    }

    .login-btn:hover {
      background: var(--accent-brand-strong);
      border-color: var(--accent-brand-strong);
      transform: none;
    }

    .login-btn:active {
      background: var(--accent-brand-strong);
    }

    .login-forgot-link { display: block; margin: -0.25rem 0 0.75rem auto; background: none; border: none; padding: 0.25rem 0; color: var(--accent-primary); font-size: 0.8rem; font-weight: 600; cursor: pointer; }
    .login-forgot-link:hover { text-decoration: underline; }
    .login-forgot-panel { display: flex; flex-direction: column; gap: 0.45rem; margin-bottom: 1rem; }
    .login-forgot-panel[hidden] { display: none; }
    .login-forgot-panel label { font-size: 0.78rem; font-weight: 600; color: var(--text-secondary); }
    .login-forgot-panel input { padding: 0.6rem 0.8rem; border-radius: var(--radius-sm); border: 1px solid var(--border-color); background: var(--bg-input); color: var(--text-primary); font: inherit; }
    .login-forgot-intro { margin: 0; font-size: 0.82rem; color: var(--text-secondary); line-height: 1.5; }
    .login-forgot-actions { display: flex; flex-direction: column; gap: 0.4rem; margin-top: 0.3rem; }
    .login-forgot-cancel { background: none; border: none; color: var(--text-secondary); font-size: 0.82rem; cursor: pointer; }
    .login-forgot-status { margin: 0; font-size: 0.82rem; color: var(--text-secondary); min-height: 1rem; }
    #login-form[hidden] { display: none; }
    .login-footer {
      text-align: left;
      margin-top: 1rem;
    }

    .login-footer p {
      color: var(--tx-6e7681);
      font-size: 0.75rem;
      margin: 0;
    }

    .login-preview-btn {
      width: 100%;
      margin-bottom: 0.85rem;
      padding: 0.6rem 1rem;
      background: var(--bg-card);
      color: var(--text-heading);
      border: 1px solid var(--border-color);
      border-radius: 999px;
      font-size: 0.85rem;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.15s ease, border-color 0.15s ease;
    }

    .login-preview-btn:hover {
      background: var(--bg-tertiary);
      border-color: var(--text-muted);
    }

    .login-modal.shake {
      animation: shake 0.5s;
    }

    @keyframes shake {
      0% { transform: translateX(0); }
      20% { transform: translateX(-12px); }
      40% { transform: translateX(12px); }
      60% { transform: translateX(-8px); }
      80% { transform: translateX(8px); }
      100% { transform: translateX(0); }
    }

    /* ========== User Dropdown ========== */
    .user-menu-container {
      position: relative;
    }

    .user-avatar-btn:hover {
      background: rgb(var(--ink) / calc(0.06 * var(--ink-k))) !important;
    }

    .user-dropdown {
      position: absolute;
      top: calc(100% + 6px);
      right: 0;
      background: var(--bg-161b22);
      border: 1px solid var(--bd-30363d);
      border-radius: 6px;
      min-width: 180px;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
      opacity: 0;
      visibility: hidden;
      transform: translateY(-4px);
      transition: all 0.15s ease;
      z-index: 1000;
      overflow: hidden;
    }

    .user-dropdown.open {
      opacity: 1;
      visibility: visible;
      transform: translateY(0);
    }

    .dropdown-item {
      display: flex;
      align-items: center;
      gap: 0.6rem;
      padding: 0.6rem 0.9rem;
      color: var(--tx-c9d1d9);
      text-decoration: none;
      font-size: 0.85rem;
      transition: background 0.12s ease;
      border: none;
      background: none;
      width: 100%;
      cursor: pointer;
      text-align: left;
      font-family: inherit;
    }

    .dropdown-item:hover {
      background: var(--bg-21262d);
      color: var(--tx-ffffff);
    }

    .dropdown-divider {
      height: 1px;
      background: var(--bg-30363d);
      margin: 0.2rem 0;
    }

    .dropdown-logout {
      color: var(--tx-f85149);
    }

    .dropdown-logout:hover {
      background: rgba(var(--rgb-f85149), 0.1);
      color: var(--tx-ff7b72);
    }

    /* ========== Contest Notification Bell ========== */
    .notif-menu-container { position: relative; }
    .notif-btn { position: relative; }
    .notif-dot {
      position: absolute;
      top: 4px;
      right: 4px;
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: var(--accent-brand, #3D7A56);
    }
    .notif-dropdown {
      position: absolute;
      top: calc(100% + 6px);
      right: 0;
      width: min(320px, calc(100vw - 1.5rem));
      background: var(--bg-card);
      border: 1px solid var(--border-color);
      border-radius: 0.65rem;
      box-shadow: var(--shadow-md);
      opacity: 0;
      visibility: hidden;
      transform: translateY(-4px);
      transition: opacity 0.15s ease, transform 0.15s ease, visibility 0.15s ease;
      z-index: 1000;
      overflow: hidden;
    }
    .notif-dropdown.open {
      opacity: 1;
      visibility: visible;
      transform: translateY(0);
    }
    .notif-head {
      padding: 0.6rem 0.85rem;
      border-bottom: 1px solid var(--border-color);
      font-size: 0.78rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--text-muted);
    }
    .notif-list {
      max-height: 320px;
      overflow-y: auto;
    }
    .notif-empty {
      margin: 0;
      padding: 0.9rem 0.85rem;
      font-size: 0.82rem;
      color: var(--text-secondary);
      line-height: 1.45;
    }
    .notif-item {
      padding: 0.75rem 0.85rem;
      border-bottom: 1px solid var(--border-color);
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }
    .notif-item:last-child { border-bottom: none; }
    .notif-meta { display: flex; flex-direction: column; gap: 0.15rem; }
    .notif-meta strong { font-size: 0.86rem; color: var(--text-heading); font-weight: 700; }
    .notif-meta span { font-size: 0.76rem; color: var(--text-secondary); font-variant-numeric: tabular-nums; }
    .notif-actions { display: flex; flex-wrap: wrap; gap: 0.4rem; }
    .notif-join {
      display: inline-flex;
      align-items: center;
      padding: 0.28rem 0.72rem;
      border-radius: 999px;
      background: var(--accent-brand, #3D7A56);
      color: var(--on-brand, #ffffff);
      font-size: 0.76rem;
      font-weight: 700;
      text-decoration: none;
    }
    .notif-join:hover { background: var(--accent-brand-strong, #2F6F4E); }
    .notif-cal {
      display: inline-flex;
      align-items: center;
      gap: 0.3rem;
      padding: 0.28rem 0.7rem;
      border-radius: 999px;
      border: 1px solid var(--border-color);
      background: transparent;
      color: var(--text-primary);
      font-size: 0.75rem;
      font-weight: 600;
      text-decoration: none;
    }
    .notif-cal:hover { border-color: var(--accent-brand, #3D7A56); color: var(--text-heading); }
  `;
  document.head.appendChild(style);
}

/** Pull the account + progress from the server and merge it into local state. */
async function hydrateFromServer() {
  const res = await apiGetMe();
  if (res && res.ok && res.user && res.progress) {
    const prev = load(KEYS.AUTH);
    if (!prev || prev.id !== res.user.id || prev.username !== res.user.username) {
      save(KEYS.AUTH, {
        id: res.user.id,
        username: res.user.username,
        created_at: res.user.created_at,
        role: res.user.role,
        shuffle_salt: res.user.shuffle_salt || '',
        expiresAt: Date.now() + (24 * 60 * 60 * 1000)
      });
    } else if ((res.user.shuffle_salt || '') !== (prev.shuffle_salt || '')) {
      save(KEYS.AUTH, { ...prev, shuffle_salt: res.user.shuffle_salt || '' }); // rotated on another device
    }
    mergeServerProgress(res.progress, res.user);
    return true;
  }
  return false;
}

function bindGlobalEvents() {
  // Any change to XP / coins / streak redraws the header immediately, on every page
  window.addEventListener(PLAYER_CHANGED_EVENT, refreshNav);

  // The server rejected our token (expired, revoked, banned): clear everything and ask for a login
  let handlingExpiry = false;
  window.addEventListener(SESSION_EXPIRED_EVENT, () => {
    if (handlingExpiry) return;
    handlingExpiry = true;
    logout();
    showToast('Your session expired. Please sign in again.', 'warning', 4000);
    setTimeout(() => {
      handlingExpiry = false;
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    }, 50);
  });

  // Another tab logged out or in: stay in sync
  window.addEventListener('storage', (e) => {
    if (e.key === 'hunt_session_token') window.location.reload();
  });

  // The server accepted our latest progress push
  window.addEventListener(PROGRESS_SYNCED_EVENT, (e) => {
    if (!e.detail) return;
    markSynced(e.detail.sent);
    // The server recalculated XP under a newer ladder (src/game/xp-ladder.js): adopt its total at once
    const progress = e.detail.progress;
    if (progress && (Number(progress.xpLadder) || 0) > (Number(getPlayer().xpLadder) || 0)) {
      mergeServerProgress(progress, getAuthUser());
    }
  });
}

async function initApp() {
  // Shared contest links are real paths (/contest/<slug>); the app routes by hash, so move it there first
  const contestPath = /^\/contest\/([a-z0-9-]{3,40})\/?$/i.exec(window.location.pathname);
  if (contestPath) history.replaceState(null, '', `/#/contest/${contestPath[1].toLowerCase()}`);

  injectAuthStyles();
  bindGlobalEvents();

  // Stale / partial session: token without a profile (or the reverse) is never trusted
  const token = getSessionToken();
  const auth = load(KEYS.AUTH);
  if (!token && auth) {
    logout();
  } else if (token && !auth) {
    try { await hydrateFromServer(); } catch (e) { /* offline: the guard will ask for a login */ }
  }

  if (!load(KEYS.PLAYER)) {
    initPlayer();
  }

  registerRoute('/', wrapPage(landing));
  registerRoute('/dashboard', wrapPage(dashboard));
  registerRoute('/map', wrapPage(mapPage));
  registerRoute('/hunt/:id', wrapPage(hunt));
  registerRoute('/learn', wrapPage(learn));
  registerRoute('/errors', wrapPage(errors));
  registerRoute('/codeiq', wrapPage(codeiq));
  registerRoute('/boss', wrapPage(boss));
  registerRoute('/interviews', wrapPage(interviews));
  registerRoute('/results', wrapPage(results));
  registerRoute('/profile', wrapPage(profile));
  registerRoute('/achievements', wrapPage(achievements));
  registerRoute('/leaderboard', wrapPage(leaderboard));
  registerRoute('/settings', wrapPage(settings));
  registerRoute('/admin', wrapPage(admin)); // not a PROTECTED_ROUTE: non-admins are sent to #/map by the page itself
  registerRoute('/contest/:slug', wrapPage(contest)); // open to everyone: the page itself asks guests to sign in

  initRouter();

  // Verify the stored session in the background and refresh progress from the database
  if (isLoggedIn()) {
    hydrateFromServer().catch(() => { /* offline: keep working from local state */ });
  }
}

document.addEventListener('DOMContentLoaded', initApp);
