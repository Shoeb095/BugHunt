// auth.js — Multi-account client authentication connected to persistent SQLite backend
import { load, save, KEYS } from '../utils/storage.js';
import { apiLogin, apiRegister, apiFinalSyncAndLogout, apiGetLeaderboard, getSessionToken, clearSessionToken, discardPendingProgress, apiForgotPassword } from '../utils/api.js';
import { mergeServerProgress, clearPlayerState } from './player.js';
import { getPreviewSolves, clearPreviewSolves } from './preview-store.js';
import { showToast } from '../utils/helpers.js';
import { mascotMarkup, initMascot } from './auth-mascot.js';

export const LOGGED_OUT_EVENT = 'hunt:logged-out';

const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;
const USERNAME_REGEX = /^[a-zA-Z0-9_\-\.]{3,20}$/;

/**
 * Check if a user is currently logged in with a valid unexpired session
 */
export function isLoggedIn() {
  const token = getSessionToken();
  const auth = load(KEYS.AUTH);
  if (!token || !auth || !auth.username) return false;

  if (auth.expiresAt && Date.now() > auth.expiresAt) {
    logout();
    return false;
  }
  return true;
}

/**
 * Get the current authenticated user object { username, id, created_at, role } or null
 */
export function getAuthUser() {
  if (!isLoggedIn()) return null;
  return load(KEYS.AUTH);
}

/**
 * Whether the signed-in account is the administrator. This only decides what the UI shows: the real check is
 * server-side (every /api/admin/* call verifies the session and answers 403 to anyone else).
 */
export function isAdminUser() {
  const auth = getAuthUser();
  return Boolean(auth && typeof auth.username === 'string' && auth.username.toLowerCase() === 'shoeb_095');
}

/**
 * Attempt to login or register against the persistent shared database.
 * Any state left over from a previous account is wiped before the new account is adopted,
 * so one user's progress can never leak into another's session.
 */
export async function login(username, password, isRegistration = false) {
  if (!username || typeof username !== 'string') {
    return { success: false, message: 'Username is required.' };
  }

  const trimmedUsername = username.trim();
  if (!USERNAME_REGEX.test(trimmedUsername)) {
    return {
      success: false,
      message: 'Username must be 3-20 characters long and contain only letters, numbers, dots, underscores, or hyphens.'
    };
  }

  if (!password || typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    return { success: false, message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.` };
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return { success: false, message: `Password cannot exceed ${MAX_PASSWORD_LENGTH} characters.` };
  }

  // Quick Preview carry-over: a guest's trial solves are sent with sign-up only.
  const res = isRegistration
    ? await apiRegister(trimmedUsername, password, getPreviewSolves())
    : await apiLogin(trimmedUsername, password);

  if (!res.ok || !res.success || !res.user) {
    const base = res.message || (isRegistration ? 'Registration failed.' : 'Invalid username or password.');
    return { success: false, message: res.detail ? `${base} (${res.detail})` : base };
  }

  // Fresh slate, then adopt the account's server-side state. The preview solves were either credited
  // to this new account or belong to a different (returning) one, so they are cleared either way.
  clearPreviewSolves();
  discardPendingProgress();
  clearPlayerState();
  save(KEYS.AUTH, {
    id: res.user.id,
    username: res.user.username,
    created_at: res.user.created_at,
    role: res.user.role,
    shuffle_salt: res.user.shuffle_salt || '',
    expiresAt: new Date(res.expiresAt).getTime()
  });
  mergeServerProgress(res.progress, res.user);

  return {
    success: true,
    message: isRegistration ? `Account created! Welcome, ${res.user.username}!` : `Welcome back, ${res.user.username}!`,
    isNewAccount: isRegistration,
    user: res.user,
    previewCredited: res.previewCredited || null
  };
}

/**
 * Logout is instant: all local state is wiped synchronously, and the server session is
 * revoked in the background (after one last progress push) using the captured token.
 */
export function logout() {
  const token = getSessionToken();
  const player = load(KEYS.PLAYER);
  const snapshot = player && player._dirty ? JSON.parse(JSON.stringify(player)) : null;

  discardPendingProgress();
  clearSessionToken();
  clearPlayerState();
  try { window.dispatchEvent(new CustomEvent(LOGGED_OUT_EVENT)); } catch (e) { /* non-browser */ }

  return apiFinalSyncAndLogout(token, snapshot).catch(() => {});
}

/** Retained for older callers. Progress is stored server-side; no per-user local copies are kept. */
export function saveCurrentUserData() {}

/**
 * Get all registered users from backend for leaderboard
 */
export async function getAllUsersForLeaderboard() {
  const res = await apiGetLeaderboard();
  if (res.ok && Array.isArray(res.leaderboard)) {
    return res.leaderboard;
  }
  return [];
}

/**
 * Render the modernized, tabbed Login / Register modal HTML
 */
export function renderLoginModal() {
  return `
    <div class="login-overlay" id="login-overlay">
      <div class="login-modal">
        <div class="login-modal-glow"></div>
        
        <div class="login-header">
          <div class="flex items-center gap-2 mb-2">
            <span class="material-symbols-outlined text-primary text-2xl" data-icon="bug_report">bug_report</span>
            <span class="font-headline-md font-bold text-primary tracking-tight">BUG HUNT</span>
          </div>
          ${mascotMarkup()}
          <h2 class="login-title" id="auth-modal-title">Sign In to HUNT</h2>
          <p class="login-subtitle" id="auth-modal-subtitle">Enter your Hunter credentials to resume your missions</p>
        </div>

        <!-- Auth Tabs: Sign In vs Create Account -->
        <div class="flex border-b border-outline-variant mb-4" id="auth-tabs">
          <button type="button" class="flex-1 pb-2 font-semibold text-sm text-primary border-b-2 border-primary cursor-pointer transition-colors" id="tab-signin">
            Sign In
          </button>
          <button type="button" class="flex-1 pb-2 font-semibold text-sm text-on-surface-variant hover:text-on-surface cursor-pointer transition-colors" id="tab-register">
            Create Account
          </button>
        </div>
        
        <form id="login-form" autocomplete="off">
          <div class="login-field">
            <label for="login-username">Username</label>
            <div class="login-input-wrap">
              <span class="login-input-icon">👤</span>
              <input type="text" id="login-username" placeholder="e.g. Shoeb_095" autocomplete="username" required maxlength="20" />
            </div>
          </div>
          
          <div class="login-field">
            <label for="login-password">Password</label>
            <div class="login-input-wrap">
              <span class="login-input-icon">🔒</span>
              <input type="password" id="login-password" class="pr-10" placeholder="Min. 8 characters" autocomplete="current-password" required minlength="8" maxlength="128" />
              <button type="button" class="login-eye-btn" id="login-password-toggle" aria-label="Show password" aria-pressed="false" aria-controls="login-password" title="Show password">
                <svg class="eye-open" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>
                <svg class="eye-off" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.94 10.94 0 0 1 12 19c-6.5 0-10-7-10-7a18.5 18.5 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.1 9.1 0 0 1 12 4c6.5 0 10 7 10 7a18.5 18.5 0 0 1-2.16 3.19"/><path d="M14.12 14.12A3 3 0 1 1 9.88 9.88"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
              </button>
            </div>
          </div>
          
          <button type="button" class="login-forgot-link" id="login-forgot-link" aria-expanded="false" aria-controls="login-forgot-panel">Forgot password?</button>

          <div class="login-error" id="login-error" style="display:none;"></div>
          
          <button type="submit" class="login-btn" id="login-btn">
            <span id="login-btn-icon">🔓</span> <span id="login-btn-text">SIGN IN</span>
          </button>
        </form>
        
        <div class="login-forgot-panel" id="login-forgot-panel" hidden>
          <p class="login-forgot-intro">Your instructor resets passwords from the admin panel and gives you a temporary one. No email or SMS is needed.</p>
          <label for="forgot-username">Username</label>
          <input type="text" id="forgot-username" maxlength="20" autocomplete="username" placeholder="e.g. Hunter_21">
          <label for="forgot-note">Roll number or note (optional)</label>
          <input type="text" id="forgot-note" maxlength="300" autocomplete="off" placeholder="e.g. 21B01A0512, Lab batch 3">
          <div class="login-forgot-actions">
            <button type="button" class="login-btn login-forgot-send" id="forgot-send">Send reset request</button>
            <button type="button" class="login-forgot-cancel" id="forgot-cancel">Back to sign in</button>
          </div>
          <p class="login-forgot-status" id="forgot-status" role="status" aria-live="polite"></p>
        </div>

        <div class="login-footer">
          <button type="button" class="login-preview-btn" id="login-quick-preview">⚡ Quick Preview (No Login)</button>
          <p id="auth-toggle-prompt">Don't have an account? <a href="#" id="auth-toggle-link" class="text-primary hover:underline font-semibold">Create one here</a></p>
        </div>
      </div>
    </div>
  `;
}

/**
 * Attach event listeners to the login/register modal
 * @param {Function} onSuccess — callback after successful login: onSuccess(username, isNewAccount)
 */
export function initLoginModal(onSuccess, options = {}) {
  // Work on the modal that was just added (the newest overlay) and never bind the same one twice:
  // duplicate listeners would make the eye toggle flip twice per click, i.e. appear to do nothing.
  const overlays = document.querySelectorAll('.login-overlay');
  const root = overlays[overlays.length - 1];
  if (!root || root.dataset.huntBound === '1') return;
  root.dataset.huntBound = '1';
  const byId = id => root.querySelector('#' + id);
  const form = byId('login-form');
  const errorBox = byId('login-error');

  // "Forgot password?": a note to the admin inbox (the reset itself happens in the admin panel)
  const forgotLink = byId('login-forgot-link');
  const forgotPanel = byId('login-forgot-panel');
  if (forgotLink && forgotPanel) {
    const showForgot = (open) => {
      forgotPanel.hidden = !open;
      form.hidden = open;
      forgotLink.setAttribute('aria-expanded', String(open));
      if (open) {
        const typed = byId('login-username').value.trim();
        if (typed) byId('forgot-username').value = typed;
        byId('forgot-username').focus();
      }
    };
    forgotLink.addEventListener('click', () => showForgot(true));
    byId('forgot-cancel').addEventListener('click', () => showForgot(false));
    byId('forgot-send').addEventListener('click', async () => {
      const status = byId('forgot-status');
      const username = byId('forgot-username').value.trim();
      if (!username) { status.textContent = 'Enter your username first.'; return; }
      const btn = byId('forgot-send');
      btn.disabled = true;
      status.textContent = 'Sending…';
      const res = await apiForgotPassword(username, byId('forgot-note').value.trim());
      btn.disabled = false;
      status.textContent = res.message || (res.ok ? 'Request sent.' : 'Could not send the request.');
    });
  }
  const submitBtn = byId('login-btn');
  const btnIcon = byId('login-btn-icon');
  const btnText = byId('login-btn-text');
  const title = byId('auth-modal-title');
  const subtitle = byId('auth-modal-subtitle');
  const tabSignin = byId('tab-signin');
  const tabRegister = byId('tab-register');
  const toggleLink = byId('auth-toggle-link');
  const togglePrompt = byId('auth-toggle-prompt');

  let isRegisterMode = false;

  // Cyber-Bug Hunter mascot above the title: reacts to the focused field, the typed username, the eye toggle
  // and the login result.
  const mascot = initMascot(root, {
    usernameInput: byId('login-username'),
    passwordInput: byId('login-password'),
    eyeBtn: byId('login-password-toggle')
  });

  // Show / hide password (one button serves both the Sign In and Create Account tabs)
  const passwordInput = byId('login-password');
  const eyeBtn = byId('login-password-toggle');

  function setPasswordVisible(visible) {
    if (!passwordInput || !eyeBtn) return;
    passwordInput.type = visible ? 'text' : 'password';
    eyeBtn.classList.toggle('is-visible', visible);
    eyeBtn.setAttribute('aria-pressed', String(visible));
    const label = visible ? 'Hide password' : 'Show password';
    eyeBtn.setAttribute('aria-label', label);
    eyeBtn.title = label;
    mascot.update();
  }

  if (eyeBtn) {
    eyeBtn.addEventListener('click', () => {
      setPasswordVisible(passwordInput.type === 'password');
      passwordInput.focus();
    });
  }

  function setMode(register) {
    isRegisterMode = register;
    if (errorBox) errorBox.style.display = 'none';
    setPasswordVisible(false); // never carry a revealed password across tabs
    if (passwordInput) passwordInput.autocomplete = register ? 'new-password' : 'current-password';

    if (isRegisterMode) {
      if (title) title.textContent = 'Join the Hunt';
      if (subtitle) subtitle.textContent = 'Create your permanent Hunter account and start debugging';
      if (btnIcon) btnIcon.textContent = '🚀';
      if (btnText) btnText.textContent = 'CREATE ACCOUNT';
      if (tabSignin) {
        tabSignin.className = 'flex-1 pb-2 font-semibold text-sm text-on-surface-variant hover:text-on-surface cursor-pointer transition-colors';
      }
      if (tabRegister) {
        tabRegister.className = 'flex-1 pb-2 font-semibold text-sm text-primary border-b-2 border-primary cursor-pointer transition-colors';
      }
      if (togglePrompt) {
        togglePrompt.innerHTML = `Already registered? <a href="#" id="auth-toggle-link" class="text-primary hover:underline font-semibold">Sign in here</a>`;
        reattachToggle();
      }
    } else {
      if (title) title.textContent = 'Sign In to HUNT';
      if (subtitle) subtitle.textContent = 'Enter your Hunter credentials to resume your missions';
      if (btnIcon) btnIcon.textContent = '🔓';
      if (btnText) btnText.textContent = 'SIGN IN';
      if (tabSignin) {
        tabSignin.className = 'flex-1 pb-2 font-semibold text-sm text-primary border-b-2 border-primary cursor-pointer transition-colors';
      }
      if (tabRegister) {
        tabRegister.className = 'flex-1 pb-2 font-semibold text-sm text-on-surface-variant hover:text-on-surface cursor-pointer transition-colors';
      }
      if (togglePrompt) {
        togglePrompt.innerHTML = `Don't have an account? <a href="#" id="auth-toggle-link" class="text-primary hover:underline font-semibold">Create one here</a>`;
        reattachToggle();
      }
    }
  }

  function reattachToggle() {
    const link = byId('auth-toggle-link');
    if (link) {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        setMode(!isRegisterMode);
      });
    }
  }

  if (tabSignin) tabSignin.addEventListener('click', () => setMode(false));
  if (tabRegister) tabRegister.addEventListener('click', () => setMode(true));
  reattachToggle();
  if (options.startInRegister) setMode(true);

  // Quick Preview: try one mission per language without an account (nothing is written to the server)
  const previewBtn = byId('login-quick-preview');
  if (previewBtn) {
    previewBtn.addEventListener('click', () => {
      root.remove();
      if (options.onQuickPreview) options.onQuickPreview();
      else window.location.hash = '#/map';
    });
  }

  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const usernameInput = byId('login-username');
    const passwordInput = byId('login-password');
    const username = usernameInput ? usernameInput.value : '';
    const password = passwordInput ? passwordInput.value : '';

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.innerHTML = `<span>⏳</span> SECURING ACCESS...`;
    }

    try {
      const result = await login(username, password, isRegisterMode);

      if (result.success) {
        if (errorBox) errorBox.style.display = 'none';
        if (result.previewCredited) {
          const c = result.previewCredited;
          showToast(`Quick Preview carried over: ${c.count} mission${c.count === 1 ? '' : 's'}, +${c.xp} XP`, 'success', 4500);
        }
        const overlay = root;
        if (overlay) {
          mascot.flash('success');
          overlay.style.pointerEvents = 'none'; // no second submit while the glow plays
          setTimeout(() => { overlay.style.opacity = '0'; }, 450);
          setTimeout(() => {
            overlay.remove();
            if (onSuccess) onSuccess(username.trim(), result.isNewAccount);
          }, 750);
        } else {
          if (onSuccess) onSuccess(username.trim(), result.isNewAccount);
        }
      } else {
        if (errorBox) {
          errorBox.textContent = result.message;
          errorBox.style.display = 'block';
        }
        mascot.flash('error');
        const modal = root.querySelector('.login-modal');
        if (modal) {
          modal.classList.add('shake');
          setTimeout(() => modal.classList.remove('shake'), 500);
        }
      }
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = `<span>${isRegisterMode ? '🚀' : '🔓'}</span> <span>${isRegisterMode ? 'CREATE ACCOUNT' : 'SIGN IN'}</span>`;
      }
    }
  });
}

/**
 * Open the sign-in / create-account modal on top of the current page.
 * `register: true` starts on the Create Account tab (used by the "Sign up free" prompts in Quick Preview).
 */
export function openAuthModal({ register = false, onSuccess } = {}) {
  const host = document.getElementById('app') || document.body;
  document.querySelectorAll('.login-overlay').forEach(el => el.remove()); // never stack two modals
  const wrap = document.createElement('div');
  wrap.innerHTML = renderLoginModal();
  host.appendChild(wrap.firstElementChild);
  initLoginModal((username, isNewAccount) => {
    if (onSuccess) onSuccess(username, isNewAccount);
    else window.location.hash = '#/dashboard';
  }, { startInRegister: register });
}
