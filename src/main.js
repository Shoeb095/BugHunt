import { initRouter, registerRoute, navigate } from './router.js';
import { load, save, KEYS } from './utils/storage.js';
import { escapeHtml, formatNumber, showToast } from './utils/helpers.js';
import { themeToggleHtml } from './utils/theme.js';
import { apiGetMe, getSessionToken, SESSION_EXPIRED_EVENT, PROGRESS_SYNCED_EVENT } from './utils/api.js';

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
    { label: 'Dashboard', path: '/dashboard', hash: '#/dashboard' },
    { label: 'Learn', path: '/learn', hash: '#/learn' },
    { label: 'Bug Hunt', path: '/map', hash: '#/map' },
    { label: 'Why It Failed', path: '/errors', hash: '#/errors' },
    { label: 'Code IQ', path: '/codeiq', hash: '#/codeiq' },
    { label: 'Boss Battles', path: '/boss', hash: '#/boss' },
    { label: 'Interview Vault', path: '/interviews', hash: '#/interviews' },
    { label: 'Leaderboard', path: '/leaderboard', hash: '#/leaderboard' }
  ];

  return `
    <header class="hunt-header flex justify-between items-center w-full px-4 sm:px-6 h-14 bg-surface-container-lowest border-b border-outline-variant sticky top-0 z-50">
      <div class="flex items-center min-w-0">
        <a class="hunt-brand font-headline-md text-headline-md font-extrabold text-primary tracking-tight font-code-lg flex items-center gap-2 cursor-pointer shrink-0" href="#/dashboard">
          <span class="material-symbols-outlined text-primary text-xl" data-icon="bug_report">bug_report</span>
          <span>BUG HUNT</span>
        </a>

        <nav class="hunt-nav hidden lg:flex items-center gap-5" id="mainNavLinks" aria-label="Primary">
          ${navItems.map(item => {
            const isActive = currentHash.startsWith(item.hash) || (item.path === '/map' && currentHash.startsWith('#/hunt'));
            return `
              <a class="hunt-nav-link ${isActive ? 'is-active' : ''} font-code-md text-code-md"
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

      <button class="mobile-menu-btn lg:hidden text-on-surface hover:text-primary text-2xl p-1" id="mobileMenuBtn" aria-label="Open menu" aria-expanded="false">☰</button>
    </header>

    <div class="mobile-nav-dropdown" id="mobileNavLinks" hidden>
        <a href="#/dashboard" class="nav-link">Dashboard</a>
        <a href="#/learn" class="nav-link">Learn the Basics</a>
        <a href="#/map" class="nav-link">Bug Hunt</a>
        <a href="#/errors" class="nav-link">Why Did It Fail?</a>
        <a href="#/codeiq" class="nav-link">Code IQ Arena</a>
        <a href="#/boss" class="nav-link">Boss Battles</a>
        <a href="#/interviews" class="nav-link">Interview Vault</a>
        <a href="#/leaderboard" class="nav-link">Leaderboard</a>
        <a href="#/profile" class="nav-link">Profile</a>
        <a href="#/achievements" class="nav-link">Achievements</a>
        <a href="#/settings" class="nav-link">Settings</a>
        ${isAdminUser() ? `<a href="#/admin" class="nav-link">🛡️ Admin Panel</a>` : ''}
        ${isLoggedIn() ? `<button class="mobile-logout-btn" id="mobileLogoutBtn">Log Out</button>` : ''}
    </div>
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
        <span class="material-symbols-outlined text-primary text-base symbol-fill" data-icon="bolt">bolt</span>
        <span class="hunt-stat-value" data-stat="xp">${formatNumber(player.xp)}</span>
        <span class="hunt-stat-label">XP</span>
        <span class="hunt-xp-bar" aria-hidden="true"><span style="width:${pct}%"></span></span>
      </div>

      <div class="hunt-stat hunt-stat-streak" title="Daily streak">
        <span class="material-symbols-outlined text-secondary text-base symbol-fill" data-icon="local_fire_department">local_fire_department</span>
        <span class="hunt-stat-value" data-stat="streak">${streakVal}</span>
      </div>

      <div class="hunt-stat hunt-stat-coins" title="Coins">
        <span class="material-symbols-outlined text-secondary text-base symbol-fill" data-icon="token">token</span>
        <span class="hunt-stat-value" data-stat="coins">${formatNumber(player.coins)}</span>
      </div>

      ${themeToggleHtml()}

      <div class="user-menu-container relative flex items-center pl-2 ml-1 border-l border-outline-variant">
        <button class="user-avatar-btn flex items-center gap-2 bg-surface-container hover:bg-surface-container-high border border-outline-variant hover:border-outline text-on-surface px-2.5 py-1 rounded transition-all duration-150 active:scale-[0.98]" id="userAvatarBtn" aria-haspopup="menu" aria-expanded="false">
          <div class="w-5 h-5 rounded-sm bg-primary-container text-on-primary-container font-label-sm text-label-sm font-bold flex items-center justify-center">${escapeHtml(initial)}</div>
          <span class="font-code-md text-code-md text-on-surface font-medium hidden md:inline max-w-[9rem] truncate" data-stat="username">${escapeHtml(displayName)}</span>
          <span class="material-symbols-outlined text-on-surface-variant text-sm" data-icon="expand_more">expand_more</span>
        </button>

        <div class="user-dropdown" id="userDropdown" role="menu">
          <a href="#/profile" class="dropdown-item" role="menuitem"><span>👤</span> Profile</a>
          <a href="#/achievements" class="dropdown-item" role="menuitem"><span>🏆</span> Achievements</a>
          <a href="#/leaderboard" class="dropdown-item" role="menuitem"><span>📊</span> Leaderboard</a>
          <a href="#/settings" class="dropdown-item" role="menuitem"><span>⚙️</span> Settings</a>
          ${isAdminUser() ? `<a href="#/admin" class="dropdown-item" role="menuitem" id="navAdminLink"><span>🛡️</span> Admin Panel</a>` : ''}
          <div class="dropdown-divider"></div>
          <button class="dropdown-item dropdown-logout" id="navLogoutBtn" role="menuitem"><span>🚪</span> Logout</button>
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

function handleLogout() {
  // Local state is wiped synchronously inside logout(); the server session is revoked in the background
  logout();
  window.location.hash = '#/';
  window.location.reload();
}

function attachDropdownListeners() {
  const avatarBtn = document.getElementById('userAvatarBtn');
  const dropdown = document.getElementById('userDropdown');
  const logoutBtn = document.getElementById('navLogoutBtn');
  const mobileLogoutBtn = document.getElementById('mobileLogoutBtn');

  if (avatarBtn && dropdown) {
    avatarBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = dropdown.classList.toggle('open');
      avatarBtn.setAttribute('aria-expanded', String(open));
    });
    dropdown.addEventListener('click', (e) => {
      if (e.target.closest('a')) closeUserMenu();
    });
  }

  // One document-level listener for the lifetime of the app (no leak across re-renders)
  if (!outsideClickBound) {
    outsideClickBound = true;
    document.addEventListener('click', (e) => {
      const dd = document.getElementById('userDropdown');
      if (dd && !dd.contains(e.target) && !e.target.closest('#userAvatarBtn')) closeUserMenu();
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeUserMenu(); });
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
        <footer class="h-9 px-4 sm:px-6 bg-surface-container-lowest border-t border-outline-variant flex items-center justify-between font-label-sm text-label-sm text-outline z-40 shrink-0 select-none">
          <div class="flex items-center gap-2.5">
            <span class="flex items-center gap-1.5 text-primary font-semibold">
              <span class="w-2 h-2 rounded-full bg-primary inline-block"></span>
              ${hash.startsWith('/hunt') ? 'SANDBOX READY' : 'SYSTEM READY'}
            </span>
            <span>·</span>
            <span>NODE v20.11.0</span>
            <span>·</span>
            <span>LLVM 17.0 COMPILER HOOKS CONNECTED</span>
          </div>
          <div class="hidden sm:flex items-center gap-4">
            <span>Designed &amp; Developed by <a href="https://github.com/Shoeb095" target="_blank" rel="noopener noreferrer" class="text-primary hover:underline">Mohammed Shoeb ↗</a></span>
            <a href="#/settings" class="hover:text-on-surface transition-colors">Privacy Policy</a>
            <a href="#/errors" class="hover:text-on-surface transition-colors">Diagnostic Logs</a>
            <span class="font-code-sm text-on-surface-variant font-mono">BUG HUNT v2.4</span>
          </div>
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
          mobileBtn.textContent = willOpen ? '✕' : '☰';
          mobileBtn.setAttribute('aria-expanded', String(willOpen));
        });
        mobileNav.addEventListener('click', (e) => {
          if (e.target.closest('a')) { mobileNav.setAttribute('hidden', ''); mobileBtn.textContent = '☰'; }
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
      background: rgba(var(--rgb-0a0c10), 0.75);
      backdrop-filter: blur(4px);
      z-index: 10000;
      display: flex;
      justify-content: center;
      align-items: center;
      padding: 1.5rem;
      opacity: 1;
      transition: opacity 0.2s ease;
    }

    .login-modal {
      background: var(--bg-161b22);
      border: 1px solid var(--bd-30363d);
      border-radius: 8px;
      padding: 2rem;
      width: 100%;
      max-width: 380px;
      box-shadow: 0 16px 36px rgba(0, 0, 0, 0.5);
      position: relative;
    }

    .login-modal-glow {
      display: none;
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
      padding: 0.65rem 1rem;
      background: var(--bg-238636);
      color: var(--tx-ffffff);
      border: 1px solid rgba(var(--rgb-f0f6fc), 0.1);
      border-radius: 6px;
      font-size: 0.9rem;
      font-weight: 600;
      cursor: pointer;
      text-transform: none;
      letter-spacing: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.2);
      transition: background 0.15s ease;
      margin-top: 0.5rem;
    }

    .login-btn:hover {
      background: var(--bg-2ea043);
      transform: none;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.3);
    }

    .login-btn:active {
      background: var(--bg-238636);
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
      padding: 0.6rem 0.75rem;
      background: transparent;
      color: var(--tx-4edea3);
      border: 1px dashed rgba(var(--rgb-4edea3), 0.45);
      border-radius: 6px;
      font-size: 0.85rem;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.15s ease, border-color 0.15s ease;
    }

    .login-preview-btn:hover {
      background: rgba(var(--rgb-4edea3), 0.08);
      border-color: var(--bd-4edea3);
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
