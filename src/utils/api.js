// src/utils/api.js — Backend API client for HUNT
import { getPublicContests } from './calendar.js';
// - session token lives in exactly one place (localStorage 'hunt_session_token')
// - every request has a timeout so a dead server can never freeze the UI
// - progress saves are serialized + debounced so out-of-order writes cannot clobber newer state
const TOKEN_KEY = 'hunt_session_token';
const REQUEST_TIMEOUT_MS = 28000; // just under the function's 30 s limit, so a slow cold start still completes
const SAVE_DEBOUNCE_MS = 350;

export const SESSION_EXPIRED_EVENT = 'hunt:session-expired';
export const PROGRESS_SYNCED_EVENT = 'hunt:progress-synced';

export function getSessionToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch (e) {
    return null;
  }
}

export function setSessionToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch (e) { /* storage unavailable */ }
}

export function clearSessionToken() {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch (e) { /* storage unavailable */ }
}

async function apiRequest(endpoint, method = 'GET', data = null, opts = {}) {
  const token = opts.token !== undefined ? opts.token : getSessionToken();
  const headers = { 'Accept': 'application/json' };
  const hasBody = data !== null && (method === 'POST' || method === 'PUT' || method === 'DELETE');
  if (hasBody) headers['Content-Type'] = 'application/json';
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS) : null;

  const options = { method, headers, cache: 'no-store', credentials: 'same-origin' };
  if (controller) options.signal = controller.signal;
  if (opts.keepalive) options.keepalive = true;
  if (hasBody) options.body = JSON.stringify(data);

  try {
    const res = await fetch(endpoint, options);
    let result = {};
    try {
      result = await res.json();
    } catch (e) {
      result = { success: false, message: `Unexpected server response (HTTP ${res.status} from ${endpoint}).` };
    }
    // A 401 on an authenticated call means the session died (expired, logged out elsewhere, banned)
    // (a wrong *current password* on the change-password form is also a 401, but the session is fine)
    if (res.status === 401 && token && opts.token === undefined && endpoint !== '/api/auth/login' && endpoint !== '/api/change-password') {
      try { window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT)); } catch (e) { /* non-browser */ }
    }
    return { ...result, ok: res.ok, status: res.status };
  } catch (err) {
    const timedOut = err && err.name === 'AbortError';
    return {
      ok: false,
      status: 0,
      success: false,
      offline: true,
      message: timedOut
        ? 'The HUNT server took too long to respond. Please try again.'
        : 'Unable to connect to the HUNT server.'
    };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function apiRegister(username, password, previewSolves = []) {
  // Quick Preview carry-over: the guest's trial solves ride along; the server validates every id.
  const payload = { username, password };
  if (Array.isArray(previewSolves) && previewSolves.length) payload.previewSolves = previewSolves;
  const res = await apiRequest('/api/auth/register', 'POST', payload, { token: null });
  if (res.ok && res.token) setSessionToken(res.token);
  return res;
}

export async function apiLogin(username, password) {
  const res = await apiRequest('/api/auth/login', 'POST', { username, password }, { token: null });
  if (res.ok && res.token) setSessionToken(res.token);
  return res;
}

/**
 * Invalidate a session server-side. The token is passed explicitly so the caller can
 * wipe local state first and still have the server-side session revoked.
 */
export async function apiLogout(token = getSessionToken()) {
  if (!token) return { ok: true, success: true };
  return apiRequest('/api/auth/logout', 'POST', {}, { token, keepalive: true });
}

/**
 * Final progress push + session revocation for a logout that has already wiped local state.
 * The two calls are chained so the save always lands before the token is revoked.
 */
export async function apiFinalSyncAndLogout(token, progressSnapshot) {
  if (!token) return;
  try {
    if (progressSnapshot) {
      await apiRequest('/api/player/progress', 'POST', progressSnapshot, { token, keepalive: true });
    }
  } finally {
    await apiRequest('/api/auth/logout', 'POST', {}, { token, keepalive: true });
  }
}

/** Rotate this account's question-order salt (the "Shuffle Order" button). */
export function apiRotateShuffle() {
  return apiRequest('/api/player/shuffle', 'POST', {});
}

export function apiGetMe() {
  return apiRequest('/api/auth/me', 'GET');
}

export function apiGetProfile() {
  return apiRequest('/api/player/profile', 'GET');
}

export function apiUpdateProfile(settings) {
  return apiRequest('/api/player/profile', 'PUT', { settings });
}

export function apiResetProgress() {
  return apiRequest('/api/player/reset', 'POST', {});
}

export function apiBossSolution(bossId) {
  return apiRequest('/api/player/boss-solution', 'POST', { bossId });
}

export function apiChangePassword(currentPassword, newPassword, confirmPassword) {
  return apiRequest('/api/change-password', 'POST', { currentPassword, newPassword, confirmPassword });
}

// ---- administrator (the server answers 403 to everyone but Shoeb_095) -------------------------------------
export function apiAdminUsers() { return apiRequest('/api/admin/users', 'GET'); }
export function apiAdminCreateUser(username, password) { return apiRequest('/api/admin/create-user', 'POST', { username, password }); }
export function apiAdminToggleUser(userId) { return apiRequest('/api/admin/toggle-user', 'POST', { userId }); }
export function apiAdminDeleteUser(userId) { return apiRequest('/api/admin/delete-user', 'DELETE', { userId }); }
export function apiAdminDeleteLoginLogs(fromDate, toDate, tzOffset) {
  return apiRequest('/api/admin/login-logs', 'DELETE', { fromDate, toDate, tzOffset });
}

// Lab tooling (migration 008)
export function apiUpdateLab(lab) { return apiRequest('/api/player/profile', 'PUT', { lab }); }
export function apiVote(ctx, vote) { return apiRequest('/api/feedback/vote', 'POST', { ...ctx, vote }); }
export function apiSendFeedback(ctx, message, vote) { return apiRequest('/api/feedback', 'POST', { ...ctx, message, vote }); }
export function apiRecordAttempt(ctx, passed) { return apiRequest('/api/player/attempt', 'POST', { ...ctx, passed }, { keepalive: true }); }
export function apiMyMistakes() { return apiRequest('/api/player/mistakes', 'GET'); }
export function apiAdminStudent(id) { return apiRequest('/api/admin/student?id=' + encodeURIComponent(id), 'GET'); }
export function apiAdminFeedback(status = 'open') { return apiRequest('/api/admin/feedback?status=' + encodeURIComponent(status), 'GET'); }
export function apiAdminResolveFeedback(id, resolved = true) { return apiRequest('/api/admin/feedback/resolve', 'POST', { id, resolved }); }
export function apiAdminAnalytics() { return apiRequest('/api/admin/analytics', 'GET'); }

// Password help, contests, backup (migration 009)
export function apiForgotPassword(username, note) { return apiRequest('/api/auth/forgot', 'POST', { username, note }, { token: null }); }
export function apiAdminResetPassword(userId, newPassword) { return apiRequest('/api/admin/reset-password', 'POST', newPassword ? { userId, newPassword } : { userId }); }
export function apiAdminResolvePasswordRequest(id, resolved = true) { return apiRequest('/api/admin/password-requests/resolve', 'POST', { id, resolved }); }
export function apiAdminBackup() { return apiRequest('/api/admin/backup', 'GET'); }
export function apiAdminContests() { return apiRequest('/api/admin/contests', 'GET'); }
export function apiAdminSaveContest(contest) { return apiRequest('/api/admin/contests', 'POST', contest); }
export function apiAdminDeleteContest(id) { return apiRequest('/api/admin/contests?id=' + encodeURIComponent(id), 'DELETE'); }
export function apiAdminContestStandings(id) { return apiRequest('/api/admin/contests/standings?id=' + encodeURIComponent(id), 'GET'); }
export function apiActiveContests() { return apiRequest('/api/contests/active', 'GET'); }
export function getCachedActiveContests(options = {}) {
  return getPublicContests(apiActiveContests, options);
}
export function apiContest(slug) { return apiRequest('/api/contests/' + encodeURIComponent(slug), 'GET'); }
export function apiJoinContest(slug, pin) { return apiRequest('/api/contests/' + encodeURIComponent(slug) + '/join', 'POST', { pin: pin || '' }); }
export function apiContestSubmit(slug, challengeId, answer) { return apiRequest('/api/contests/' + encodeURIComponent(slug) + '/submit', 'POST', { challengeId, answer }); }
export function apiContestTabSwitch(slug) { return apiRequest('/api/contests/' + encodeURIComponent(slug) + '/tab-switch', 'POST', {}, { keepalive: true }); }
export function apiContestLeaderboard(slug) { return apiRequest('/api/contests/' + encodeURIComponent(slug) + '/leaderboard', 'GET'); }
export function apiRecordAttempts(attempts, keepalive = false) { return apiRequest('/api/player/attempt', 'POST', { attempts }, { keepalive }); }

export function apiGetLeaderboard() {
  return apiRequest('/api/leaderboard', 'GET');
}

// ---------------------------------------------------------------------------
// Progress sync: debounced, one request in flight at a time, latest snapshot wins
// ---------------------------------------------------------------------------
let pendingSnapshot = null;
let saveTimer = null;
let inFlight = false;

function snapshot(player) {
  return JSON.parse(JSON.stringify(player));
}

export function scheduleProgressSave(player) {
  if (!getSessionToken()) return;
  pendingSnapshot = snapshot(player);
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(flushProgressSave, SAVE_DEBOUNCE_MS);
}

export async function flushProgressSave(options = {}) {
  if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
  if (inFlight || !pendingSnapshot || !getSessionToken()) return;

  const body = pendingSnapshot;
  pendingSnapshot = null;
  inFlight = true;
  try {
    const res = await apiRequest('/api/player/progress', 'POST', body, { keepalive: !!options.keepalive });
    if (res.ok && res.progress) {
      try {
        window.dispatchEvent(new CustomEvent(PROGRESS_SYNCED_EVENT, { detail: { progress: res.progress, sent: body } }));
      } catch (e) { /* non-browser */ }
    } else if (res.offline && !pendingSnapshot) {
      pendingSnapshot = body; // keep for the next change / retry
    }
  } finally {
    inFlight = false;
    if (pendingSnapshot && getSessionToken()) saveTimer = setTimeout(flushProgressSave, SAVE_DEBOUNCE_MS);
  }
}

export function discardPendingProgress() {
  pendingSnapshot = null;
  if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
}

// Flush on tab close / hide so the last action is never lost
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => { flushProgressSave({ keepalive: true }); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushProgressSave({ keepalive: true });
  });
}

// Kept for backwards compatibility with older callers
export function apiSaveProgress(progressData) {
  scheduleProgressSave(progressData);
  return Promise.resolve({ ok: true, queued: true });
}
