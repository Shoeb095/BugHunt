// server/api.js — REST API handler for HUNT with database persistence and access control
import { db } from './db.js';
import {
  hashPasswordSecure,
  verifyPasswordRecord,
  verifyDummyPassword,
  upgradePasswordHashIfNeeded,
  isLockedOut,
  recordFailedLogin,
  clearFailedLogins,
  createSession,
  validateSession,
  deleteSession,
  rateLimit,
  hashToken,
  deleteUserSessions,
  MIN_PASSWORD_LENGTH,
  MAX_PASSWORD_LENGTH,
  USERNAME_REGEX
} from './auth.js';
import crypto from 'node:crypto';
import { PREVIEW_CHALLENGES, isPreviewChallengeId } from '../src/data/preview-challenges.js';
import { getLevelFromXP } from '../src/game/xp.js';
import { BOSS_IDS, BOSS_SOLUTION_PENALTY_XP } from '../src/data/boss-data.js';
import { deviceRecord, deviceSummary } from '../src/utils/device.js';
import { XP_LADDER_VERSION } from '../src/game/xp-ladder.js';
import {
  contestItem, contestPoints, checkContestAnswer, contestStatus, entryDeadline, rankStandings,
  CONTEST_SLUG_REGEX, MAX_CONTEST_QUESTIONS
} from '../src/game/contest-check.js';

const MAX_BODY_BYTES = 256 * 1024;
const MAX_LIST_ITEMS = 500;
const MAX_ID_LENGTH = 64;
const ID_REGEX = /^[a-zA-Z0-9_\-\.:]{1,64}$/;
const BOSS_ID_SET = new Set(BOSS_IDS);

// Per-IP limits (sliding window): generous for humans, hostile to scripts
const LOGIN_IP_LIMIT = { limit: 30, windowMs: 10 * 60 * 1000 };
const REGISTER_IP_LIMIT = { limit: 10, windowMs: 60 * 60 * 1000 };
const CHANGE_PASSWORD_LIMIT = { limit: 10, windowMs: 15 * 60 * 1000 };
const FEEDBACK_LIMIT = { limit: 20, windowMs: 60 * 60 * 1000 };
const VOTE_LIMIT = { limit: 120, windowMs: 10 * 60 * 1000 };
const ATTEMPT_LIMIT = { limit: 600, windowMs: 10 * 60 * 1000 };
const FORGOT_LIMIT = { limit: 5, windowMs: 60 * 60 * 1000 };
const CONTEST_PIN_LIMIT = { limit: 10, windowMs: 10 * 60 * 1000 };
const CONTEST_SUBMIT_LIMIT = { limit: 300, windowMs: 10 * 60 * 1000 };
const TAB_SWITCH_LIMIT = { limit: 120, windowMs: 10 * 60 * 1000 };
const MAX_ATTEMPT_BATCH = 50;

// Lab-scale read caching (200-800 students hitting the same pages at once): short-lived, per server instance.
const READ_CACHE_MS = 30 * 1000;
const readCache = new Map();
async function cached(key, ttlMs, load) {
  const hit = readCache.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value;
  const value = await load();
  readCache.set(key, { at: Date.now(), value });
  if (readCache.size > 500) readCache.delete(readCache.keys().next().value);
  return value;
}
export function clearReadCache() { readCache.clear(); }

/** A memorable temporary password for an admin reset, e.g. "Hunt@4829kqz" (12 chars; the student changes it later). */
function temporaryPassword() {
  const digits = String(crypto.randomInt(1000, 10000));
  const letters = Array.from({ length: 3 }, () => 'abcdefghjkmnpqrstuvwxyz'[crypto.randomInt(0, 23)]).join('');
  return `Hunt@${digits}${letters}`;
}

const LEADERBOARD_TOP_UNMASKED = 5;

// Lab tooling (migration 008): modules a vote / report / attempt can belong to, and the languages it can carry.
const FEEDBACK_MODULES = new Set(['learn', 'bughunt', 'errors', 'codeiq', 'boss', 'interview']);
const FEEDBACK_LANGS = new Set(['', 'c', 'cpp', 'java', 'python']);
const EMAIL_REGEX = /^[^\s@<>"']{1,64}@[^\s@<>"']{1,190}\.[A-Za-z]{2,24}$/;

/** Plain text from untrusted input: control characters removed (newlines kept when allowed), trimmed, length-capped. */
function cleanText(value, max, { multiline = false } = {}) {
  const text = String(value == null ? '' : value)
    .replace(multiline ? /[\u0000-\u0009\u000B-\u001F\u007F]/g : /[\u0000-\u001F\u007F]/g, '')
    .trim();
  return text.slice(0, max);
}

/** The {itemId, module, language, title} context every vote, report and attempt carries; null when invalid. */
function itemContext(body) {
  const itemId = typeof body.itemId === 'string' ? body.itemId : '';
  const module = typeof body.module === 'string' ? body.module : '';
  const language = typeof body.language === 'string' ? body.language.toLowerCase() : '';
  if (!ID_REGEX.test(itemId) || !FEEDBACK_MODULES.has(module) || !FEEDBACK_LANGS.has(language)) return null;
  return { itemId, module, language, title: cleanText(body.title, 120) };
}

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/**
 * Security headers applied to every response (API and static files alike)
 */
export const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Cross-Origin-Opener-Policy': 'same-origin'
};

/**
 * Helper to parse JSON body from incoming HTTP request (size-capped, rejects non-JSON)
 */
export async function parseJsonBody(req) {
  // Some hosts (Vercel) may already have read and parsed the body for us.
  if (req.readableEnded && req.body !== undefined) {
    const pre = typeof req.body === 'string' ? safeJsonParse(req.body, null) : req.body;
    if (pre === null || typeof pre !== 'object' || Array.isArray(pre) || Buffer.isBuffer(pre)) {
      throw new HttpError(400, 'JSON body must be an object');
    }
    return pre;
  }
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    let aborted = false;
    req.on('data', chunk => {
      if (aborted) return;
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        aborted = true;
        chunks.length = 0;
        reject(new HttpError(413, 'Request payload too large'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (aborted) return;
      const body = Buffer.concat(chunks).toString('utf8');
      if (!body.trim()) return resolve({});
      try {
        const parsed = JSON.parse(body);
        if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
          return reject(new HttpError(400, 'JSON body must be an object'));
        }
        resolve(parsed);
      } catch (err) {
        reject(new HttpError(400, 'Invalid JSON payload'));
      }
    });
    req.on('error', err => reject(err));
  });
}

/**
 * Helper to send JSON response. No CORS headers are added: the app and API are same-origin,
 * so other sites get no cross-origin access to authenticated endpoints.
 */
export function sendJson(res, statusCode, data, extraHeaders = {}) {
  if (res.headersSent) return;
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...SECURITY_HEADERS,
    ...extraHeaders
  });
  res.end(JSON.stringify(data));
}

/**
 * Extract Bearer session token from request headers
 */
export function getAuthToken(req) {
  const authHeader = req.headers['authorization'] || '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

function clientIp(req) {
  // Behind Vercel's edge the socket address is the proxy; the platform sets x-forwarded-for to the
  // real client, so it is trusted there and nowhere else (anywhere else a client could spoof it).
  if (process.env.VERCEL) {
    const fwd = String(req.headers['x-forwarded-for'] || req.headers['x-real-ip'] || '').split(',')[0].trim();
    if (fwd) return fwd;
  }
  return (req.socket && req.socket.remoteAddress) || 'unknown';
}

async function requireSession(req, res) {
  const sessionUser = await validateSession(getAuthToken(req));
  if (!sessionUser) {
    sendJson(res, 401, { success: false, message: 'Unauthorized session.' });
    return null;
  }
  return sessionUser;
}

function publicUser(row) {
  return {
    id: row.user_id || row.id,
    username: row.username,
    created_at: row.created_at,
    role: row.role,
    shuffle_salt: row.shuffle_salt || ''
  };
}

const newShuffleSalt = () => crypto.randomBytes(8).toString('hex');

/** publicUser, plus the account's shuffle salt (created on first use for accounts that predate migration 007). */
async function publicUserWithSalt(row) {
  const user = publicUser(row);
  if (!user.shuffle_salt) {
    user.shuffle_salt = newShuffleSalt();
    await db.prepare("UPDATE users SET shuffle_salt = ? WHERE id = ? AND shuffle_salt = ''").run(user.shuffle_salt, user.id);
    const stored = await db.prepare('SELECT shuffle_salt FROM users WHERE id = ?').get(user.id);
    if (stored && stored.shuffle_salt) user.shuffle_salt = stored.shuffle_salt; // another request won the race
  }
  return user;
}

/**
 * Mask a username for public leaderboard display:
 * - Length <= 3: first character + "**" (e.g. "abc" -> "a**")
 * - Length > 3:  first character + "*"*(len-3) + last 2 characters (e.g. "Shoeb_091" -> "S******91")
 */
export function maskUsername(username) {
  const s = String(username || '').trim();
  if (!s) return '***';
  if (s.length <= 3) return s[0] + '**';
  return s[0] + '*'.repeat(s.length - 3) + s.slice(-2);
}

/**
 * Quick Preview carry-over. A visitor who tried the guest trial sends their solves with the sign-up request.
 * Nothing from the client is trusted beyond "which of the 4 preview missions did they finish": ids are checked
 * against the preview table, duplicates and anything else are dropped, and the reward is capped at what that
 * mission is worth (the client may report less XP than the maximum, e.g. after viewing the solution, never more).
 */
export function sanitizePreviewSolves(raw) {
  const credited = { ids: [], xp: 0, coins: 0 };
  if (!Array.isArray(raw)) return credited;
  for (const entry of raw.slice(0, 20)) {
    const id = typeof entry === 'string' ? entry : (entry && typeof entry === 'object' ? entry.id : null);
    if (!isPreviewChallengeId(id) || credited.ids.includes(id)) continue;
    const base = PREVIEW_CHALLENGES[id];
    const reported = entry && typeof entry === 'object' ? Math.floor(Number(entry.xp)) : NaN;
    const xp = Number.isFinite(reported) ? Math.max(0, Math.min(base.xp, reported)) : base.xp;
    credited.ids.push(id);
    credited.xp += xp;
    credited.coins += Math.floor(base.coins * xp / base.xp);
  }
  return credited;
}

/** Usernames are permanent. Any write request that tries to set one is refused outright. */
const USERNAME_FIELDS = ['username', 'newUsername', 'new_username', 'userName'];
function refuseUsernameChange(body, res) {
  if (body && typeof body === 'object' && USERNAME_FIELDS.some(k => Object.prototype.hasOwnProperty.call(body, k))) {
    sendJson(res, 403, { success: false, message: 'Username cannot be changed once created' });
    return true;
  }
  return false;
}

// ---------------------------------------------------------------------------------------------------------
// Administrator: exactly one account, decided by the server from the verified session, never by the client.
// ---------------------------------------------------------------------------------------------------------
const ADMIN_USERNAME = 'shoeb_095';
const LOGIN_LOG_KEEP = 200;
const ADMIN_LOG_LIMIT = LOGIN_LOG_KEEP; // the whole retained history, so the date filter sees every row
const isAdminUsername = name => String(name || '').toLowerCase() === ADMIN_USERNAME;

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
function isRealDate(s) {
  if (typeof s !== 'string' || !DATE_ONLY.test(s)) return false;
  const d = new Date(`${s}T00:00:00.000Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s; // rejects 2026-02-31 and the like
}

/**
 * Turn an inclusive day range into ISO bounds that match the stored created_at strings (UTC ISO).
 * By default the days are UTC days. The admin page also sends its browser's `tzOffset`
 * (minutes, as Date.getTimezoneOffset() returns it) so "Dec 1 to Dec 5" means the admin's own calendar days.
 * Returns { error } or { fromDate, toDate, fromIso, toIso }.
 */
function logRangeBounds(fromDate, toDate, tzOffset) {
  if (!isRealDate(fromDate) || !isRealDate(toDate)) {
    return { error: 'Both fromDate and toDate are required, as valid YYYY-MM-DD dates.' };
  }
  if (fromDate > toDate) return { error: 'fromDate must not be after toDate.' };
  let offset = 0;
  if (tzOffset !== undefined && tzOffset !== null && tzOffset !== '') {
    offset = Number(tzOffset);
    if (!Number.isInteger(offset) || offset < -840 || offset > 840) return { error: 'tzOffset must be a whole number of minutes between -840 and 840.' };
  }
  const shift = offset * 60 * 1000;
  return {
    fromDate,
    toDate,
    fromIso: new Date(Date.parse(`${fromDate}T00:00:00.000Z`) + shift).toISOString(),
    toIso: new Date(Date.parse(`${toDate}T23:59:59.999Z`) + shift).toISOString()
  };
}

async function requireAdmin(req, res) {
  const sessionUser = await requireSession(req, res); // 401 without a valid session
  if (!sessionUser) return null;
  if (!isAdminUsername(sessionUser.username)) {
    sendJson(res, 403, { success: false, message: 'Administrator access required.' });
    return null;
  }
  return sessionUser;
}

/** The admin list row: full username, level derived from XP. */
function adminUserView(r) {
  const xp = Number(r.xp) || 0;
  return {
    id: r.id,
    username: r.username,
    xp,
    solved_count: Number(r.solved_count) || 0,
    level: getLevelFromXP(xp).level,
    is_disabled: r.is_disabled ? 1 : 0,
    created_at: r.created_at,
    last_login: r.last_login_at || null,
    full_name: r.full_name || '',
    email: r.email || '',
    streak: Number(r.streak) || 0,
    // the later of the last login and the last progress sync
    last_active: [r.last_login_at, r.progress_updated_at].filter(Boolean).sort().pop() || null,
    device: r.last_device ? deviceSummary(r.last_device) : 'Unknown device',
    solved: {
      bughunt: safeJsonParse(r.completed_missions, []).length,
      learn: safeJsonParse(r.completed_lessons, []).length,
      errors: safeJsonParse(r.completed_errors, []).length,
      codeiq: safeJsonParse(r.completed_codeiq, []).length,
      boss: safeJsonParse(r.completed_bosses, []).length,
      interview: safeJsonParse(r.completed_interviews, []).length
    }
  };
}

/**
 * Resolve the user an admin action targets. Sends the error response itself and returns null when the id is bad,
 * the user does not exist, or it is the administrator's own account (which can be neither disabled nor deleted).
 */
async function adminTarget(rawId, res) {
  if (typeof rawId !== 'string' || !ID_REGEX.test(rawId)) {
    sendJson(res, 400, { success: false, message: 'A valid user id is required.' });
    return null;
  }
  const target = await db.prepare('SELECT id, username, is_disabled FROM users WHERE id = ?').get(rawId);
  if (!target) {
    sendJson(res, 404, { success: false, message: 'User not found.' });
    return null;
  }
  if (isAdminUsername(target.username)) {
    sendJson(res, 403, { success: false, message: 'The administrator account cannot be disabled or deleted.' });
    return null;
  }
  return target;
}

/** Record a successful login / sign-up. Logging must never be able to break authentication. */
async function logAuthEvent(userId, username, eventType, userAgent) {
  try {
    await db.prepare('INSERT INTO login_logs (user_id, username, event_type, user_agent, created_at) VALUES (?, ?, ?, ?, ?)')
      .run(userId, username, eventType, String(userAgent || '').slice(0, 300), new Date().toISOString());
    await db.prepare(`DELETE FROM login_logs WHERE id NOT IN (SELECT id FROM login_logs ORDER BY id DESC LIMIT ${LOGIN_LOG_KEEP})`).run();
  } catch (err) {
    console.error('[HUNT API] could not write login log:', err.message);
  }
}

/** Shared sign-up rules (public sign-up and the admin "create user" form). Returns { error } or { username }. */
function validateNewCredentials(rawUsername, rawPassword) {
  if (!rawUsername || typeof rawUsername !== 'string') return { error: 'Username is required.' };
  const username = rawUsername.trim();
  if (!USERNAME_REGEX.test(username)) {
    return { error: 'Username must be 3-20 characters long and contain only letters, numbers, dots, underscores, or hyphens.' };
  }
  const passwordError = validatePasswordRules(rawPassword, username);
  if (passwordError) return { error: passwordError };
  return { username };
}

/** Password rules shared by sign-up, admin create-user and change-password. */
function validatePasswordRules(password, username = '') {
  if (!password || typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  if (password.length > MAX_PASSWORD_LENGTH) return `Password cannot exceed ${MAX_PASSWORD_LENGTH} characters.`;
  if (username && password.toLowerCase() === String(username).toLowerCase()) return 'Password must not be the same as your username.';
  return null;
}

/**
 * Insert a user and their starting progress atomically. `preview` is the already-sanitised Quick Preview credit.
 * Throws HttpError(409) when the username is taken (case-insensitively).
 */
async function createUserRecord(username, password, preview = { ids: [], xp: 0, coins: 0 }) {
  const existingUser = await db.prepare('SELECT id FROM users WHERE username = ? COLLATE NOCASE').get(username);
  if (existingUser) throw new HttpError(409, `The username "${username}" is already taken. Please choose another.`);

  // Hash outside the DB transaction (async, off the event-loop's critical path)
  const userId = crypto.randomUUID();
  const passwordHash = await hashPasswordSecure(password);
  const createdAt = new Date().toISOString(); // Assigned ONCE and NEVER modified
  const shuffleSalt = newShuffleSalt();

  // Both rows are written together or not at all (one atomic batch on every driver)
  try {
    await db.batch([
      {
        sql: `INSERT INTO users (id, username, salt, password_hash, created_at, role, shuffle_salt)
              VALUES (?, ?, '', ?, ?, 'user', ?)`,
        args: [userId, username, passwordHash, createdAt, shuffleSalt]
      },
      {
        sql: `INSERT INTO player_progress (
                user_id, xp, coins, lives, max_lives,
                streak_current, streak_best, streak_last_play_date,
                total_bugs_fixed, total_time_played, perfect_solves, perfect_streak,
                iq_score, completed_missions, completed_lessons, completed_codeiq,
                completed_bosses, achievements, settings, updated_at, xp_ladder
              ) VALUES (?, ?, ?, 5, 5, 0, 0, NULL, ?, 0, 0, 0, 0, ?, '[]', '[]', '[]', '[]', ?, ?, ?)`,
        args: [
          userId, preview.xp, 50 + preview.coins, preview.ids.length, JSON.stringify(preview.ids),
          JSON.stringify({ sound: true, animations: true, codeTheme: 'dark' }), createdAt, XP_LADDER_VERSION
        ]
      }
    ]);
  } catch (err) {
    if (String(err.message).includes('UNIQUE constraint failed')) throw new HttpError(409, `The username "${username}" is already taken.`);
    throw err;
  }
  return { userId, createdAt, shuffleSalt };
}

/**
 * Handle all /api/* routes
 */
export async function handleApiRoute(req, res) {
  // Same-origin only: answer preflight without granting anything
  if (req.method === 'OPTIONS') {
    res.writeHead(204, { ...SECURITY_HEADERS, Allow: 'GET, POST, PUT, DELETE, OPTIONS' });
    res.end();
    return true;
  }

  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;

  try {
    // -------------------------------------------------------------
    // Health check (no counts or internals exposed)
    // -------------------------------------------------------------
    if (pathname === '/api/health' && req.method === 'GET') {
      // Round-trips to the database so a misconfigured Turso connection shows up here, not at first login.
      let database = db.driverName;
      try { await db.get('SELECT 1 AS ok'); } catch { database = `${db.driverName} (unreachable)`; }
      sendJson(res, 200, { status: 'online', database, timestamp: new Date().toISOString() });
      return true;
    }

    // -------------------------------------------------------------
    // AUTH: Register
    // -------------------------------------------------------------
    if (pathname === '/api/auth/register' && req.method === 'POST') {
      const limited = rateLimit(`register:${clientIp(req)}`, REGISTER_IP_LIMIT.limit, REGISTER_IP_LIMIT.windowMs);
      if (!limited.allowed) {
        sendJson(res, 429, { success: false, message: `Too many sign-ups from this network. Try again in ${limited.retryAfterSec}s.` }, { 'Retry-After': String(limited.retryAfterSec) });
        return true;
      }

      const body = await parseJsonBody(req);
      const checked = validateNewCredentials(body.username, body.password);
      if (checked.error) {
        sendJson(res, 400, { success: false, message: checked.error });
        return true;
      }
      const trimmedUsername = checked.username;
      const preview = sanitizePreviewSolves(body.previewSolves);

      const { userId, createdAt, shuffleSalt } = await createUserRecord(trimmedUsername, body.password, preview);

      const session = await createSession(userId, clientIp(req), req.headers['user-agent'] || '');
      const progress = await db.prepare('SELECT * FROM player_progress WHERE user_id = ?').get(userId);
      await logAuthEvent(userId, trimmedUsername, 'signup', deviceRecord(req.headers['user-agent'], req.headers['sec-ch-ua-platform']));

      sendJson(res, 201, {
        success: true,
        message: `Welcome to HUNT, ${trimmedUsername}!`,
        token: session.token,
        expiresAt: session.expiresAt,
        user: { id: userId, username: trimmedUsername, created_at: createdAt, role: 'user', shuffle_salt: shuffleSalt },
        progress: formatProgressResponse(progress),
        previewCredited: preview.ids.length ? { count: preview.ids.length, xp: preview.xp, coins: preview.coins } : undefined
      });
      return true;
    }

    // -------------------------------------------------------------
    // AUTH: Login
    // -------------------------------------------------------------
    if (pathname === '/api/auth/login' && req.method === 'POST') {
      const limited = rateLimit(`login:${clientIp(req)}`, LOGIN_IP_LIMIT.limit, LOGIN_IP_LIMIT.windowMs);
      if (!limited.allowed) {
        sendJson(res, 429, { success: false, message: `Too many login attempts from this network. Try again in ${limited.retryAfterSec}s.` }, { 'Retry-After': String(limited.retryAfterSec) });
        return true;
      }

      const body = await parseJsonBody(req);
      const rawUsername = body.username;
      const rawPassword = body.password;

      if (typeof rawUsername !== 'string' || typeof rawPassword !== 'string' || !rawUsername || !rawPassword) {
        sendJson(res, 400, { success: false, message: 'Username and password are required.' });
        return true;
      }
      if (rawUsername.length > 64 || rawPassword.length > MAX_PASSWORD_LENGTH) {
        sendJson(res, 401, { success: false, message: 'Invalid username or password.' });
        return true;
      }

      const trimmedUsername = rawUsername.trim();

      const lockout = await isLockedOut(trimmedUsername);
      if (lockout.locked) {
        sendJson(res, 429, {
          success: false,
          message: `Account is temporarily locked due to repeated failed login attempts. Please retry in ${lockout.remainingSec}s.`
        }, { 'Retry-After': String(lockout.remainingSec) });
        return true;
      }

      const user = await db.prepare(`
        SELECT id, username, salt, password_hash, created_at, role, is_banned, is_disabled, shuffle_salt
        FROM users
        WHERE username = ? COLLATE NOCASE
      `).get(trimmedUsername);

      // Always burn one hash verification so timing does not reveal whether the user exists
      const passwordMatches = user
        ? await verifyPasswordRecord(rawPassword, user)
        : await verifyDummyPassword(rawPassword);

      if (!user || !passwordMatches) {
        if (USERNAME_REGEX.test(trimmedUsername)) await recordFailedLogin(trimmedUsername);
        sendJson(res, 401, { success: false, message: 'Invalid username or password.' });
        return true;
      }

      if (user.is_banned) {
        sendJson(res, 403, { success: false, message: 'This account has been suspended.' });
        return true;
      }
      // Only someone who knows the password learns the account is switched off
      if (user.is_disabled) {
        sendJson(res, 403, { success: false, message: 'Account disabled by administrator' });
        return true;
      }

      await clearFailedLogins(trimmedUsername);
      await upgradePasswordHashIfNeeded(user.id, rawPassword, user.password_hash);

      // Update last_login_at ONLY (NEVER change created_at!)
      await db.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').run(new Date().toISOString(), user.id);

      const session = await createSession(user.id, clientIp(req), req.headers['user-agent'] || '');
      const progress = await db.prepare('SELECT * FROM player_progress WHERE user_id = ?').get(user.id);
      await logAuthEvent(user.id, user.username, 'login', deviceRecord(req.headers['user-agent'], req.headers['sec-ch-ua-platform']));

      sendJson(res, 200, {
        success: true,
        message: `Welcome back, ${user.username}!`,
        token: session.token,
        expiresAt: session.expiresAt,
        user: await publicUserWithSalt(user),
        progress: formatProgressResponse(progress)
      });
      return true;
    }

    // -------------------------------------------------------------
    // AUTH: Logout
    // -------------------------------------------------------------
    if (pathname === '/api/auth/logout' && req.method === 'POST') {
      await deleteSession(getAuthToken(req));
      sendJson(res, 200, { success: true, message: 'Logged out successfully.' });
      return true;
    }

    // -------------------------------------------------------------
    // AUTH: Current User (/api/auth/me)
    // -------------------------------------------------------------
    if (pathname === '/api/auth/me' && req.method === 'GET') {
      const sessionUser = await requireSession(req, res);
      if (!sessionUser) return true;
      const progress = await db.prepare('SELECT * FROM player_progress WHERE user_id = ?').get(sessionUser.user_id);
      sendJson(res, 200, { success: true, user: await publicUserWithSalt(sessionUser), progress: formatProgressResponse(progress) });
      return true;
    }

    // -------------------------------------------------------------
    // PLAYER: Profile Get & Update
    // -------------------------------------------------------------
    if (pathname === '/api/player/profile' && (req.method === 'GET' || req.method === 'PUT')) {
      const sessionUser = await requireSession(req, res);
      if (!sessionUser) return true;

      if (req.method === 'PUT') {
        const body = await parseJsonBody(req);
        if (refuseUsernameChange(body, res)) return true;
        const settings = sanitizeSettings(body.settings);
        if (settings) {
          await db.prepare('UPDATE player_progress SET settings = ?, updated_at = ? WHERE user_id = ?')
            .run(JSON.stringify(settings), new Date().toISOString(), sessionUser.user_id);
        }
        // Optional lab-record details (shown only to the administrator)
        if (body.lab && typeof body.lab === 'object') {
          const fullName = cleanText(body.lab.full_name, 80);
          const email = cleanText(body.lab.email, 254).toLowerCase();
          if (email && !EMAIL_REGEX.test(email)) {
            sendJson(res, 400, { success: false, message: 'That email address does not look valid.' });
            return true;
          }
          await db.prepare('UPDATE users SET full_name = ?, email = ? WHERE id = ?').run(fullName, email, sessionUser.user_id);
        }
      }

      const progress = await db.prepare('SELECT * FROM player_progress WHERE user_id = ?').get(sessionUser.user_id);
      const lab = await db.prepare('SELECT full_name, email FROM users WHERE id = ?').get(sessionUser.user_id);
      sendJson(res, 200, {
        success: true,
        message: req.method === 'PUT' ? 'Profile updated successfully.' : undefined,
        user: await publicUserWithSalt(sessionUser),
        lab: { full_name: (lab && lab.full_name) || '', email: (lab && lab.email) || '' },
        progress: formatProgressResponse(progress)
      });
      return true;
    }

    // -------------------------------------------------------------
    // PLAYER: Shuffle order (/api/player/shuffle): rotate this account's question-order salt
    // -------------------------------------------------------------
    if (pathname === '/api/player/shuffle' && req.method === 'POST') {
      const sessionUser = await requireSession(req, res);
      if (!sessionUser) return true;
      const salt = newShuffleSalt();
      await db.prepare('UPDATE users SET shuffle_salt = ? WHERE id = ?').run(salt, sessionUser.user_id);
      sendJson(res, 200, { success: true, shuffle_salt: salt });
      return true;
    }

    // -------------------------------------------------------------
    // PLAYER: Save Progress (/api/player/progress)
    // Merge semantics: a stale tab or an out-of-order request can never roll back
    // completed content or lower XP / lifetime totals.
    // -------------------------------------------------------------
    if (pathname === '/api/player/progress' && req.method === 'POST') {
      const sessionUser = await requireSession(req, res);
      if (!sessionUser) return true;

      const body = await parseJsonBody(req);
      if (refuseUsernameChange(body, res)) return true;
      const current = await db.prepare('SELECT * FROM player_progress WHERE user_id = ?').get(sessionUser.user_id);
      const currentFormatted = formatProgressResponse(current);

      const int = (v, min, max, fallback = 0) => {
        const n = Math.floor(Number(v));
        if (!Number.isFinite(n)) return fallback;
        return Math.max(min, Math.min(max, n));
      };

      // A client that has not yet seen a boss-solution penalty must not push its older, higher XP back up.
      const serverViewed = safeJsonParse(current.boss_solutions_viewed, []);
      const clientViewed = Array.isArray(body.bossSolutionsViewed) ? body.bossSolutionsViewed : [];
      const clientKnowsPenalties = serverViewed.every(id => clientViewed.includes(id));
      // ...and a client still on an older XP ladder must not push a pre-recalculation total back up.
      const clientOnCurrentLadder = (Number(body.xpLadder) || 0) >= (Number(current.xp_ladder) || 0);
      const xp = clientKnowsPenalties && clientOnCurrentLadder
        ? Math.max(current.xp, int(body.xp, 0, 1000000, current.xp))
        : current.xp;
      const coins = int(body.coins, 0, 100000, current.coins);
      const maxLives = int(body.maxLives, 1, 10, current.max_lives);
      const lives = int(body.lives, 0, maxLives, current.lives);

      const incomingStreak = body.streak && typeof body.streak === 'object' ? body.streak : {};
      const incomingLast = typeof incomingStreak.lastPlayDate === 'string' ? Date.parse(incomingStreak.lastPlayDate) : NaN;
      const currentLast = current.streak_last_play_date ? Date.parse(current.streak_last_play_date) : 0;
      const useIncomingStreak = Number.isFinite(incomingLast) && incomingLast >= currentLast;
      const streakCurrent = useIncomingStreak ? int(incomingStreak.current, 0, 100000, current.streak_current) : current.streak_current;
      const streakLastPlayDate = useIncomingStreak ? new Date(incomingLast).toISOString() : current.streak_last_play_date;
      const streakBest = Math.max(current.streak_best, int(incomingStreak.best, 0, 100000, 0), streakCurrent);

      const mergeIds = (existing, incoming) => {
        const out = new Set(existing);
        if (Array.isArray(incoming)) {
          for (const id of incoming) {
            if (typeof id === 'string' && ID_REGEX.test(id) && out.size < MAX_LIST_ITEMS) out.add(id);
          }
        }
        return JSON.stringify([...out].slice(0, MAX_LIST_ITEMS));
      };

      const settings = sanitizeSettings(body.settings) || currentFormatted.settings;
      const skillRating = body.skillRating !== undefined
        ? int(body.skillRating, 600, 2000, currentFormatted.skillRating)
        : currentFormatted.skillRating;
      const weakTags = body.weakTags !== undefined
        ? sanitizeWeakTags(body.weakTags)
        : currentFormatted.weakTags;

      await db.prepare(`
        UPDATE player_progress SET
          xp = ?, coins = ?, lives = ?, max_lives = ?,
          streak_current = ?, streak_best = ?, streak_last_play_date = ?,
          total_bugs_fixed = ?, total_time_played = ?, perfect_solves = ?, perfect_streak = ?,
          iq_score = ?, completed_missions = ?, completed_lessons = ?, completed_codeiq = ?,
          completed_bosses = ?, completed_interviews = ?, completed_errors = ?, achievements = ?, settings = ?,
          skill_rating = ?, weak_tags = ?, updated_at = ?
        WHERE user_id = ?
      `).run(
        xp, coins, lives, maxLives,
        streakCurrent, streakBest, streakLastPlayDate,
        Math.max(current.total_bugs_fixed, int(body.totalBugsFixed, 0, 100000, 0)),
        Math.max(current.total_time_played, Math.min(Number(body.totalTimePlayed) || 0, 31536000)),
        Math.max(current.perfect_solves, int(body.perfectSolves, 0, 100000, 0)),
        int(body.perfectStreak, 0, 100000, current.perfect_streak),
        Math.max(current.iq_score, int(body.iqScore, 0, 1000000, 0)),
        mergeIds(currentFormatted.completedMissions, body.completedMissions),
        mergeIds(currentFormatted.completedLessons, body.completedLessons),
        mergeIds(currentFormatted.completedCodeIq, body.completedCodeIq),
        mergeIds(currentFormatted.completedBosses, body.completedBosses),
        mergeIds(currentFormatted.completedInterviews, body.completedInterviews),
        mergeIds(currentFormatted.completedErrors, body.completedErrors),
        mergeIds(currentFormatted.achievements, body.achievements),
        JSON.stringify(settings),
        skillRating,
        JSON.stringify(weakTags),
        new Date().toISOString(),
        sessionUser.user_id
      );

      const updated = await db.prepare('SELECT * FROM player_progress WHERE user_id = ?').get(sessionUser.user_id);
      sendJson(res, 200, { success: true, message: 'Progress saved successfully.', progress: formatProgressResponse(updated) });
      return true;
    }

    // -------------------------------------------------------------
    // PLAYER: View a boss solution (POST /api/player/boss-solution { bossId })
    // Costs BOSS_SOLUTION_PENALTY_XP (never below 0) and forfeits that boss's bounty. Charged once per boss,
    // and not at all for a boss the player has already defeated. The viewed list is owned by the server.
    // -------------------------------------------------------------
    if (pathname === '/api/player/boss-solution' && req.method === 'POST') {
      const sessionUser = await requireSession(req, res);
      if (!sessionUser) return true;

      const body = await parseJsonBody(req);
      const bossId = typeof body.bossId === 'string' ? body.bossId : '';
      if (!BOSS_ID_SET.has(bossId)) throw new HttpError(400, 'Unknown boss.');

      const current = await db.prepare('SELECT * FROM player_progress WHERE user_id = ?').get(sessionUser.user_id);
      const viewed = safeJsonParse(current.boss_solutions_viewed, []);
      const defeated = safeJsonParse(current.completed_bosses, []).includes(bossId);
      let charged = 0;

      if (!defeated && !viewed.includes(bossId)) {
        charged = Math.min(BOSS_SOLUTION_PENALTY_XP, current.xp);
        viewed.push(bossId);
        await db.prepare('UPDATE player_progress SET xp = ?, boss_solutions_viewed = ?, updated_at = ? WHERE user_id = ?')
          .run(current.xp - charged, JSON.stringify(viewed), new Date().toISOString(), sessionUser.user_id);
      }

      const updated = await db.prepare('SELECT * FROM player_progress WHERE user_id = ?').get(sessionUser.user_id);
      sendJson(res, 200, {
        success: true,
        charged,
        penalty: BOSS_SOLUTION_PENALTY_XP,
        alreadyViewed: charged === 0,
        progress: formatProgressResponse(updated)
      });
      return true;
    }

    // -------------------------------------------------------------
    // PLAYER: Reset progress (explicit, session-authenticated; the merge rules in
    // /progress deliberately never lower values, so a reset needs its own endpoint)
    // -------------------------------------------------------------
    if (pathname === '/api/player/reset' && req.method === 'POST') {
      const sessionUser = await requireSession(req, res);
      if (!sessionUser) return true;
      await db.prepare(`
        UPDATE player_progress SET
          xp = 0, coins = 50, lives = 5, max_lives = 5,
          streak_current = 0, streak_best = 0, streak_last_play_date = NULL,
          total_bugs_fixed = 0, total_time_played = 0, perfect_solves = 0, perfect_streak = 0,
          iq_score = 0, completed_missions = '[]', completed_lessons = '[]', completed_codeiq = '[]',
          completed_bosses = '[]', completed_interviews = '[]', completed_errors = '[]', boss_solutions_viewed = '[]', achievements = '[]',
          skill_rating = 1000, weak_tags = '{}', updated_at = ?
        WHERE user_id = ?
      `).run(new Date().toISOString(), sessionUser.user_id);
      const updated = await db.prepare('SELECT * FROM player_progress WHERE user_id = ?').get(sessionUser.user_id);
      sendJson(res, 200, { success: true, message: 'Progress reset.', progress: formatProgressResponse(updated) });
      return true;
    }

    // -------------------------------------------------------------
    // AUTH: Change password (POST /api/change-password, also reachable as /api/auth/change-password)
    // -------------------------------------------------------------
    if ((pathname === '/api/change-password' || pathname === '/api/auth/change-password') && req.method === 'POST') {
      const sessionUser = await requireSession(req, res);
      if (!sessionUser) return true;

      // Someone holding a stolen session token must not be able to guess the current password at speed
      const limited = rateLimit(`chpw:${sessionUser.user_id}`, CHANGE_PASSWORD_LIMIT.limit, CHANGE_PASSWORD_LIMIT.windowMs);
      if (!limited.allowed) {
        sendJson(res, 429, { success: false, message: `Too many attempts. Try again in ${limited.retryAfterSec}s.` }, { 'Retry-After': String(limited.retryAfterSec) });
        return true;
      }

      const body = await parseJsonBody(req);
      const { currentPassword, newPassword, confirmPassword } = body;
      if (typeof currentPassword !== 'string' || !currentPassword || typeof newPassword !== 'string') {
        sendJson(res, 400, { success: false, message: 'Current password and new password are required.' });
        return true;
      }
      if (confirmPassword !== undefined && confirmPassword !== newPassword) {
        sendJson(res, 400, { success: false, message: 'The new passwords do not match.' });
        return true;
      }
      const ruleError = validatePasswordRules(newPassword, sessionUser.username);
      if (ruleError) {
        sendJson(res, 400, { success: false, message: ruleError });
        return true;
      }

      const record = await db.prepare('SELECT id, salt, password_hash FROM users WHERE id = ?').get(sessionUser.user_id);
      const matches = record && currentPassword.length <= MAX_PASSWORD_LENGTH
        ? await verifyPasswordRecord(currentPassword, record)
        : await verifyDummyPassword(currentPassword);
      if (!record || !matches) {
        sendJson(res, 401, { success: false, message: 'Your current password is incorrect.' });
        return true;
      }
      if (newPassword === currentPassword) {
        sendJson(res, 400, { success: false, message: 'Your new password must be different from the current one.' });
        return true;
      }

      const newHash = await hashPasswordSecure(newPassword);
      await db.prepare("UPDATE users SET password_hash = ?, salt = '' WHERE id = ?").run(newHash, sessionUser.user_id);
      await clearFailedLogins(sessionUser.username);
      // Every other device is signed out; this one keeps working
      await db.prepare('DELETE FROM sessions WHERE user_id = ? AND token != ?')
        .run(sessionUser.user_id, hashToken(getAuthToken(req)));

      sendJson(res, 200, { success: true, message: 'Password updated. Other devices have been signed out.' });
      return true;
    }

    // -------------------------------------------------------------
    // ADMIN (/api/admin/*): only the verified Shoeb_095 session. Everyone else gets 403, whatever the path.
    // -------------------------------------------------------------
    // -------------------------------------------------------------
    // FEEDBACK: 👍 / 👎 on any question, and written reports (both reach the admin inbox)
    // -------------------------------------------------------------
    if (pathname === '/api/feedback/vote' && req.method === 'POST') {
      const sessionUser = await requireSession(req, res);
      if (!sessionUser) return true;
      const limited = rateLimit(`vote:${sessionUser.user_id}`, VOTE_LIMIT.limit, VOTE_LIMIT.windowMs);
      if (!limited.allowed) { sendJson(res, 429, { success: false, message: 'Too many votes. Try again in a few minutes.' }); return true; }
      const body = await parseJsonBody(req);
      const ctx = itemContext(body);
      const vote = Number(body.vote);
      if (!ctx || ![1, -1, 0].includes(vote)) { sendJson(res, 400, { success: false, message: 'Invalid vote.' }); return true; }
      const now = new Date().toISOString();
      if (vote === 0) {
        await db.prepare('DELETE FROM challenge_votes WHERE user_id = ? AND item_id = ?').run(sessionUser.user_id, ctx.itemId);
      } else {
        await db.prepare(`INSERT INTO challenge_votes (user_id, item_id, module, language, vote, updated_at) VALUES (?, ?, ?, ?, ?, ?)
          ON CONFLICT(user_id, item_id) DO UPDATE SET vote = excluded.vote, module = excluded.module, language = excluded.language, updated_at = excluded.updated_at`)
          .run(sessionUser.user_id, ctx.itemId, ctx.module, ctx.language, vote, now);
      }
      // A thumbs-down is a signal the administrator should see: one open inbox entry per student and question
      if (vote === -1) {
        const open = await db.prepare("SELECT id FROM feedback WHERE user_id = ? AND item_id = ? AND kind = 'dislike' AND resolved_at IS NULL").get(sessionUser.user_id, ctx.itemId);
        if (!open) {
          await db.prepare(`INSERT INTO feedback (user_id, username, item_id, item_title, module, language, vote, kind, message, created_at)
            VALUES (?, ?, ?, ?, ?, ?, -1, 'dislike', '', ?)`).run(sessionUser.user_id, sessionUser.username, ctx.itemId, ctx.title, ctx.module, ctx.language, now);
        }
      }
      sendJson(res, 200, { success: true, vote });
      return true;
    }

    if (pathname === '/api/feedback' && req.method === 'POST') {
      const sessionUser = await requireSession(req, res);
      if (!sessionUser) return true;
      const limited = rateLimit(`feedback:${sessionUser.user_id}`, FEEDBACK_LIMIT.limit, FEEDBACK_LIMIT.windowMs);
      if (!limited.allowed) { sendJson(res, 429, { success: false, message: 'You have sent a lot of reports. Please try again later.' }); return true; }
      const body = await parseJsonBody(req);
      const ctx = itemContext(body);
      const message = cleanText(body.message, 1000, { multiline: true });
      const vote = [1, -1].includes(Number(body.vote)) ? Number(body.vote) : 0;
      if (!ctx) { sendJson(res, 400, { success: false, message: 'Invalid question.' }); return true; }
      if (message.length < 3) { sendJson(res, 400, { success: false, message: 'Write a short note first (at least 3 characters).' }); return true; }
      const info = await db.prepare(`INSERT INTO feedback (user_id, username, item_id, item_title, module, language, vote, kind, message, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'report', ?, ?)`).run(sessionUser.user_id, sessionUser.username, ctx.itemId, ctx.title, ctx.module, ctx.language, vote, message, new Date().toISOString());
      sendJson(res, 201, { success: true, id: Number(info && info.lastInsertRowid) || null, message: 'Thanks! Your note was sent to the administrator.' });
      return true;
    }

    // -------------------------------------------------------------
    // ATTEMPTS: right / wrong answers per question (Review Mistakes, admin analytics)
    // -------------------------------------------------------------
    if (pathname === '/api/player/attempt' && req.method === 'POST') {
      const sessionUser = await requireSession(req, res);
      if (!sessionUser) return true;
      const limited = rateLimit(`attempt:${sessionUser.user_id}`, ATTEMPT_LIMIT.limit, ATTEMPT_LIMIT.windowMs);
      if (!limited.allowed) { sendJson(res, 429, { success: false, message: 'Too many attempts recorded. Slow down a little.' }); return true; }
      const body = await parseJsonBody(req);
      // One attempt, or a batch the browser collected ({ attempts: [...] }): fewer writes during a busy lab hour.
      // A batched entry carries how many wrong answers it stands for (fails) and whether the question was solved.
      const list = Array.isArray(body.attempts) ? body.attempts.slice(0, MAX_ATTEMPT_BATCH) : [body];
      const statements = [];
      const now = new Date().toISOString();
      for (const a of list) {
        const ctx = a && typeof a === 'object' ? itemContext(a) : null;
        if (!ctx || typeof a.passed !== 'boolean') continue;
        const fails = Math.max(0, Math.min(50, Math.floor(Number(a.fails ?? (a.passed ? 0 : 1)) || 0)));
        const solves = a.passed ? 1 : 0;
        statements.push({
          sql: `INSERT INTO challenge_attempts (user_id, item_id, module, language, fails, solves, last_attempt_at, last_solved_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(user_id, item_id) DO UPDATE SET fails = fails + excluded.fails, solves = solves + excluded.solves,
              last_attempt_at = excluded.last_attempt_at, last_solved_at = COALESCE(excluded.last_solved_at, challenge_attempts.last_solved_at)`,
          args: [sessionUser.user_id, ctx.itemId, ctx.module, ctx.language, fails, solves, now, a.passed ? now : null]
        });
      }
      if (!statements.length) { sendJson(res, 400, { success: false, message: 'Invalid attempt.' }); return true; }
      await db.batch(statements);
      sendJson(res, 200, { success: true, recorded: statements.length });
      return true;
    }

    if (pathname === '/api/player/mistakes' && req.method === 'GET') {
      const sessionUser = await requireSession(req, res);
      if (!sessionUser) return true;
      const rows = await db.prepare(`SELECT item_id, module, language, fails, solves, last_attempt_at FROM challenge_attempts
        WHERE user_id = ? AND fails >= 2 ORDER BY last_attempt_at DESC LIMIT 200`).all(sessionUser.user_id);
      sendJson(res, 200, { success: true, mistakes: rows });
      return true;
    }

    // -------------------------------------------------------------
    // FORGOT PASSWORD: a note to the administrator's inbox (no email/SMS). Same answer whether or not the
    // username exists, so the form cannot be used to discover accounts.
    // -------------------------------------------------------------
    if (pathname === '/api/auth/forgot' && req.method === 'POST') {
      const limited = rateLimit(`forgot:${clientIp(req)}`, FORGOT_LIMIT.limit, FORGOT_LIMIT.windowMs);
      if (!limited.allowed) { sendJson(res, 429, { success: false, message: 'Too many requests. Please ask your instructor directly.' }); return true; }
      const body = await parseJsonBody(req);
      const username = cleanText(body.username, 20);
      if (!USERNAME_REGEX.test(username)) { sendJson(res, 400, { success: false, message: 'Enter your username.' }); return true; }
      const note = cleanText(body.note, 300, { multiline: true });
      const user = await db.prepare('SELECT id, username FROM users WHERE username = ? COLLATE NOCASE').get(username);
      const recent = await db.prepare('SELECT id FROM password_requests WHERE username = ? COLLATE NOCASE AND resolved_at IS NULL AND created_at > ?')
        .get(username, new Date(Date.now() - 60 * 60 * 1000).toISOString());
      if (!recent) {
        await db.prepare('INSERT INTO password_requests (username, user_id, note, created_at) VALUES (?, ?, ?, ?)')
          .run(user ? user.username : username, user ? user.id : null, note, new Date().toISOString());
      }
      sendJson(res, 200, { success: true, message: 'Request sent. Your instructor will reset your password and give you a temporary one.' });
      return true;
    }

    // -------------------------------------------------------------
    // CONTESTS (/api/contests/...): campus events built in the admin panel
    // -------------------------------------------------------------
    if (pathname === '/api/contests/active' && req.method === 'GET') {
      const rows = await cached('contests:active', READ_CACHE_MS, async () => {
        const nowIso = new Date().toISOString();
        return db.prepare(`SELECT slug, title, description, starts_at, ends_at, duration_minutes FROM contests
          WHERE visibility = 'public' AND ends_at >= ? ORDER BY starts_at ASC LIMIT 10`).all(nowIso);
      });
      // a cached row may have started or ended since: split live vs upcoming at the current time
      const now = Date.now();
      const live = rows.filter(c => Date.parse(c.starts_at) <= now && Date.parse(c.ends_at) >= now).slice(0, 5);
      const upcoming = rows.filter(c => Date.parse(c.starts_at) > now && Date.parse(c.ends_at) >= now).slice(0, 5);
      sendJson(res, 200, { success: true, contests: live, upcoming });
      return true;
    }

    const contestMatch = /^\/api\/contests\/([a-z0-9-]{3,40})(?:\/(join|submit|tab-switch|leaderboard))?$/i.exec(pathname);
    if (contestMatch) {
      const slug = contestMatch[1].toLowerCase();
      const action = contestMatch[2] || '';
      const contest = await db.prepare('SELECT * FROM contests WHERE slug = ? COLLATE NOCASE').get(slug);
      if (!contest) { sendJson(res, 404, { success: false, message: 'No contest with that link.' }); return true; }
      const status = contestStatus(contest);
      const ids = safeJsonParse(contest.challenge_ids, []);
      const entryOf = (userId) => db.prepare('SELECT joined_at, deadline_at, tab_switches FROM contest_entries WHERE contest_id = ? AND user_id = ?').get(contest.id, userId);
      const entryView = (e) => (e ? { joined_at: e.joined_at, deadline_at: e.deadline_at, tab_switches: Number(e.tab_switches) || 0 } : null);

      if (action === 'leaderboard' && req.method === 'GET') {
        const sessionUser = await validateSession(getAuthToken(req));
        const standings = await cached(`contest:${contest.id}:standings`, 15 * 1000, () => contestStandings(contest.id));
        const me = sessionUser ? sessionUser.username.toLowerCase() : '';
        sendJson(res, 200, {
          success: true,
          standings: standings.map(r => {
            const mine = r.username.toLowerCase() === me;
            const show = mine || r.rank <= LEADERBOARD_TOP_UNMASKED;
            return { rank: r.rank, username: show ? r.username : maskUsername(r.username), masked: !show, score: r.score, solved: r.solved, finished_at: r.finished_at, isCurrentUser: mine };
          })
        });
        return true;
      }

      if (!action && req.method === 'GET') {
        const sessionUser = await validateSession(getAuthToken(req));
        const entry = sessionUser ? await entryOf(sessionUser.user_id) : null;
        const solved = entry
          ? await db.prepare('SELECT challenge_id, points_earned, solved_at FROM contest_submissions WHERE contest_id = ? AND user_id = ?').all(contest.id, sessionUser.user_id)
          : [];
        sendJson(res, 200, {
          success: true,
          contest: {
            slug: contest.slug, title: contest.title, description: contest.description, starts_at: contest.starts_at, ends_at: contest.ends_at,
            duration_minutes: contest.duration_minutes, has_pin: Boolean(contest.join_pin), status, question_count: ids.length,
            // questions are revealed once a student has joined (and to everyone after the end)
            challenge_ids: entry || status === 'ended' ? ids : []
          },
          signed_in: Boolean(sessionUser),
          entry: entryView(entry),
          solved: solved.map(x => ({ id: x.challenge_id, points: Number(x.points_earned) || 0, at: x.solved_at })),
          score: solved.reduce((n, x) => n + (Number(x.points_earned) || 0), 0),
          server_time: new Date().toISOString()
        });
        return true;
      }

      const sessionUser = await requireSession(req, res);
      if (!sessionUser) return true;

      if (action === 'join' && req.method === 'POST') {
        if (status !== 'live') { sendJson(res, 403, { success: false, message: status === 'upcoming' ? 'This contest has not started yet.' : 'This contest has ended.' }); return true; }
        if (!(await entryOf(sessionUser.user_id))) {
          if (contest.join_pin) {
            const limited = rateLimit(`pin:${sessionUser.user_id}:${contest.id}`, CONTEST_PIN_LIMIT.limit, CONTEST_PIN_LIMIT.windowMs);
            if (!limited.allowed) { sendJson(res, 429, { success: false, message: 'Too many wrong PINs. Wait a few minutes and ask your instructor.' }); return true; }
            const body = await parseJsonBody(req);
            const given = Buffer.from(String(body.pin ?? '').trim().slice(0, 8).padEnd(8, ' '));
            const expected = Buffer.from(String(contest.join_pin).padEnd(8, ' '));
            if (!crypto.timingSafeEqual(given, expected)) { sendJson(res, 403, { success: false, message: 'That PIN is not right.' }); return true; }
          }
          const joinedAt = new Date().toISOString();
          await db.prepare(`INSERT OR IGNORE INTO contest_entries (contest_id, user_id, username, joined_at, deadline_at, tab_switches)
            VALUES (?, ?, ?, ?, ?, 0)`).run(contest.id, sessionUser.user_id, sessionUser.username, joinedAt, entryDeadline(contest, joinedAt));
        }
        sendJson(res, 200, { success: true, entry: entryView(await entryOf(sessionUser.user_id)), challenge_ids: ids });
        return true;
      }

      const entry = await entryOf(sessionUser.user_id);
      if (!entry) { sendJson(res, 403, { success: false, message: 'Join the contest first.' }); return true; }
      const timeUp = Date.now() > Date.parse(entry.deadline_at) || status !== 'live';

      if (action === 'tab-switch' && req.method === 'POST') {
        const limited = rateLimit(`tab:${sessionUser.user_id}`, TAB_SWITCH_LIMIT.limit, TAB_SWITCH_LIMIT.windowMs);
        if (!timeUp && limited.allowed) {
          await db.prepare('UPDATE contest_entries SET tab_switches = tab_switches + 1 WHERE contest_id = ? AND user_id = ?').run(contest.id, sessionUser.user_id);
        }
        const row = await entryOf(sessionUser.user_id);
        sendJson(res, 200, { success: true, tab_switches: Number(row && row.tab_switches) || 0 });
        return true;
      }

      if (action === 'submit' && req.method === 'POST') {
        if (timeUp) { sendJson(res, 403, { success: false, locked: true, message: 'Time is up: submissions are locked.' }); return true; }
        const limited = rateLimit(`csubmit:${sessionUser.user_id}`, CONTEST_SUBMIT_LIMIT.limit, CONTEST_SUBMIT_LIMIT.windowMs);
        if (!limited.allowed) { sendJson(res, 429, { success: false, message: 'Too many submissions. Slow down a little.' }); return true; }
        const body = await parseJsonBody(req);
        const challengeId = typeof body.challengeId === 'string' ? body.challengeId : '';
        if (!ids.includes(challengeId) || !contestItem(challengeId)) { sendJson(res, 400, { success: false, message: 'That question is not part of this contest.' }); return true; }
        const already = await db.prepare('SELECT points_earned FROM contest_submissions WHERE contest_id = ? AND user_id = ? AND challenge_id = ?').get(contest.id, sessionUser.user_id, challengeId);
        if (already) { sendJson(res, 200, { success: true, passed: true, already: true, points: 0 }); return true; }
        // Wrong answers are not written anywhere: only a solve touches the database
        const passed = checkContestAnswer(challengeId, body.answer);
        if (!passed) { sendJson(res, 200, { success: true, passed: false }); return true; }
        const points = contestPoints(challengeId);
        await db.prepare(`INSERT OR IGNORE INTO contest_submissions (contest_id, user_id, username, challenge_id, points_earned, tab_switches, solved_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)`).run(contest.id, sessionUser.user_id, sessionUser.username, challengeId, points, Number(entry.tab_switches) || 0, new Date().toISOString());
        readCache.delete(`contest:${contest.id}:standings`);
        const total = await db.prepare('SELECT COALESCE(SUM(points_earned), 0) AS s FROM contest_submissions WHERE contest_id = ? AND user_id = ?').get(contest.id, sessionUser.user_id);
        sendJson(res, 200, { success: true, passed: true, points, score: Number(total && total.s) || 0 });
        return true;
      }

      sendJson(res, 405, { success: false, message: 'Method not allowed.' });
      return true;
    }

    if (pathname.startsWith('/api/admin/')) {
      const admin = await requireAdmin(req, res);
      if (!admin) return true;

      if (pathname === '/api/admin/users' && req.method === 'GET') {
        const rows = await db.prepare(`
          SELECT u.id, u.username, u.full_name, u.email, u.created_at, u.last_login_at, u.is_disabled,
                 COALESCE(p.xp, 0) AS xp, COALESCE(p.total_bugs_fixed, 0) AS solved_count,
                 COALESCE(p.streak_current, 0) AS streak, p.updated_at AS progress_updated_at,
                 p.completed_missions, p.completed_lessons, p.completed_codeiq, p.completed_bosses, p.completed_interviews, p.completed_errors,
                 (SELECT l.user_agent FROM login_logs l WHERE l.user_id = u.id ORDER BY l.id DESC LIMIT 1) AS last_device
          FROM users u
          LEFT JOIN player_progress p ON p.user_id = u.id
          ORDER BY COALESCE(p.xp, 0) DESC, u.created_at ASC
          LIMIT 1000
        `).all();
        const open = await db.prepare('SELECT COUNT(*) AS n FROM feedback WHERE resolved_at IS NULL').get();
        const logs = await db.prepare(`
          SELECT id, user_id, username, event_type, user_agent, created_at
          FROM login_logs ORDER BY id DESC LIMIT ${ADMIN_LOG_LIMIT}
        `).all();
        sendJson(res, 200, {
          success: true,
          users: rows.map(adminUserView),
          login_logs: logs,
          open_feedback: await openInboxCount()
        });
        return true;
      }

      // Selective clean-up of the login history: only rows whose created_at falls inside the inclusive
      // [fromDate 00:00:00, toDate 23:59:59.999] range are removed; everything else is left alone.
      if (pathname === '/api/admin/login-logs' && req.method === 'DELETE') {
        let body = {};
        try { body = await parseJsonBody(req); } catch { /* the dates may come in the query string instead */ }
        const range = logRangeBounds(
          body.fromDate ?? url.searchParams.get('fromDate'),
          body.toDate ?? url.searchParams.get('toDate'),
          body.tzOffset ?? url.searchParams.get('tzOffset')
        );
        if (range.error) {
          sendJson(res, 400, { success: false, message: range.error });
          return true;
        }
        const found = await db.prepare('SELECT COUNT(*) AS n FROM login_logs WHERE created_at >= ? AND created_at <= ?')
          .get(range.fromIso, range.toIso);
        const deleted = Number(found && found.n) || 0;
        if (deleted > 0) {
          await db.prepare('DELETE FROM login_logs WHERE created_at >= ? AND created_at <= ?').run(range.fromIso, range.toIso);
        }
        sendJson(res, 200, {
          success: true,
          deleted,
          message: deleted
            ? `Deleted ${deleted} login/sign-up log${deleted === 1 ? '' : 's'} from ${range.fromDate} to ${range.toDate}.`
            : `No login/sign-up logs found from ${range.fromDate} to ${range.toDate}.`
        });
        return true;
      }

      if (pathname === '/api/admin/create-user' && req.method === 'POST') {
        const body = await parseJsonBody(req);
        const checked = validateNewCredentials(body.username, body.password);
        if (checked.error) {
          sendJson(res, 400, { success: false, message: checked.error });
          return true;
        }
        const { userId, createdAt } = await createUserRecord(checked.username, body.password);
        await logAuthEvent(userId, checked.username, 'signup', 'Created by administrator');
        sendJson(res, 201, {
          success: true,
          message: `Account "${checked.username}" created.`,
          user: adminUserView({ id: userId, username: checked.username, created_at: createdAt, last_login_at: null, is_disabled: 0, xp: 0, solved_count: 0 })
        });
        return true;
      }

      if (pathname === '/api/admin/toggle-user' && req.method === 'POST') {
        const body = await parseJsonBody(req);
        const target = await adminTarget(body.userId ?? body.id, res);
        if (!target) return true;
        const disabled = target.is_disabled ? 0 : 1;
        await db.prepare('UPDATE users SET is_disabled = ? WHERE id = ?').run(disabled, target.id);
        if (disabled) await deleteUserSessions(target.id); // a disabled account is signed out immediately
        readCache.delete('leaderboard'); // the public board must drop (or show) them at once
        sendJson(res, 200, {
          success: true,
          message: `"${target.username}" is now ${disabled ? 'disabled' : 'active'}.`,
          user: { id: target.id, username: target.username, is_disabled: disabled }
        });
        return true;
      }

      // One student's full record for the profile drawer. Never returns the password hash, salt or session tokens.
      if (pathname === '/api/admin/student' && req.method === 'GET') {
        const id = url.searchParams.get('id') || '';
        if (!ID_REGEX.test(id)) { sendJson(res, 400, { success: false, message: 'A valid user id is required.' }); return true; }
        const user = await db.prepare(`SELECT id, username, full_name, email, created_at, last_login_at, is_disabled, role
          FROM users WHERE id = ?`).get(id);
        if (!user) { sendJson(res, 404, { success: false, message: 'User not found.' }); return true; }
        const progress = await db.prepare('SELECT * FROM player_progress WHERE user_id = ?').get(id);
        const devices = await db.prepare('SELECT user_agent, event_type, created_at FROM login_logs WHERE user_id = ? ORDER BY id DESC LIMIT 5').all(id);
        const attempts = await db.prepare(`SELECT item_id, module, language, fails, solves, last_attempt_at, last_solved_at
          FROM challenge_attempts WHERE user_id = ? ORDER BY last_attempt_at DESC LIMIT 500`).all(id);
        const votes = await db.prepare('SELECT vote, COUNT(*) AS n FROM challenge_votes WHERE user_id = ? GROUP BY vote').all(id);
        const reports = await db.prepare("SELECT COUNT(*) AS n FROM feedback WHERE user_id = ? AND kind = 'report'").get(id);
        sendJson(res, 200, {
          success: true,
          student: {
            id: user.id,
            username: user.username,
            full_name: user.full_name || '',
            email: user.email || '',
            created_at: user.created_at,
            last_login: user.last_login_at || null,
            is_disabled: user.is_disabled ? 1 : 0,
            last_active: [user.last_login_at, progress && progress.updated_at].filter(Boolean).sort().pop() || null,
            devices: devices.map(d => ({ summary: deviceSummary(d.user_agent), event: d.event_type, at: d.created_at })),
            progress: formatProgressResponse(progress),
            attempts,
            likes: Number((votes.find(v => Number(v.vote) === 1) || {}).n) || 0,
            dislikes: Number((votes.find(v => Number(v.vote) === -1) || {}).n) || 0,
            reports: Number(reports && reports.n) || 0
          }
        });
        return true;
      }

      if (pathname === '/api/admin/feedback' && req.method === 'GET') {
        const status = url.searchParams.get('status') || 'open';
        const where = status === 'resolved' ? 'WHERE f.resolved_at IS NOT NULL' : status === 'all' ? '' : 'WHERE f.resolved_at IS NULL';
        const items = await db.prepare(`SELECT f.id, f.user_id, f.username, f.item_id, f.item_title, f.module, f.language, f.vote, f.kind,
            f.message, f.created_at, f.resolved_at, COALESCE(u.full_name, '') AS full_name, COALESCE(u.email, '') AS email
          FROM feedback f LEFT JOIN users u ON u.id = f.user_id ${where} ORDER BY f.id DESC LIMIT 300`).all();
        const pwWhere = status === 'resolved' ? 'WHERE r.resolved_at IS NOT NULL' : status === 'all' ? '' : 'WHERE r.resolved_at IS NULL';
        const passwordRequests = await db.prepare(`SELECT r.id, r.username, r.user_id, r.note, r.created_at, r.resolved_at,
            COALESCE(u.full_name, '') AS full_name, COALESCE(u.email, '') AS email
          FROM password_requests r LEFT JOIN users u ON u.id = r.user_id ${pwWhere} ORDER BY r.id DESC LIMIT 200`).all();
        sendJson(res, 200, { success: true, items, password_requests: passwordRequests, open_count: await openInboxCount() });
        return true;
      }

      if (pathname === '/api/admin/feedback/resolve' && req.method === 'POST') {
        const body = await parseJsonBody(req);
        const id = Number(body.id);
        if (!Number.isInteger(id) || id < 1) { sendJson(res, 400, { success: false, message: 'A valid feedback id is required.' }); return true; }
        const reopen = body.resolved === false;
        const found = await db.prepare('SELECT id FROM feedback WHERE id = ?').get(id);
        if (!found) { sendJson(res, 404, { success: false, message: 'Feedback not found.' }); return true; }
        await db.prepare('UPDATE feedback SET resolved_at = ? WHERE id = ?').run(reopen ? null : new Date().toISOString(), id);
        const open = await db.prepare('SELECT COUNT(*) AS n FROM feedback WHERE resolved_at IS NULL').get();
        sendJson(res, 200, { success: true, id, resolved: !reopen, open_count: await openInboxCount(), message: reopen ? 'Reopened.' : 'Marked resolved.' });
        return true;
      }

      if (pathname === '/api/admin/analytics' && req.method === 'GET') {
        const grouped = await db.prepare(`SELECT item_id, module, language, SUM(fails) AS fails, SUM(solves) AS solves,
            SUM(CASE WHEN solves > 0 THEN 1 ELSE 0 END) AS solvers, COUNT(*) AS learners
          FROM challenge_attempts GROUP BY item_id, module, language HAVING SUM(fails) > 0 ORDER BY SUM(fails) DESC LIMIT 500`).all();
        const struggled = grouped
          .map(r => ({ item_id: r.item_id, module: r.module, language: r.language, fails: Number(r.fails) || 0, solves: Number(r.solves) || 0,
            solvers: Number(r.solvers) || 0, learners: Number(r.learners) || 0,
            ratio: Math.round(((Number(r.fails) || 0) / Math.max(1, Number(r.solves) || 0)) * 100) / 100 }))
          .sort((a, b) => b.ratio - a.ratio || b.fails - a.fails)
          .slice(0, 8);
        const votes = await db.prepare(`SELECT module, SUM(CASE WHEN vote = 1 THEN 1 ELSE 0 END) AS likes,
            SUM(CASE WHEN vote = -1 THEN 1 ELSE 0 END) AS dislikes FROM challenge_votes GROUP BY module`).all();
        const modules = await db.prepare(`SELECT module, SUM(fails) AS fails, SUM(solves) AS solves, COUNT(DISTINCT user_id) AS learners
          FROM challenge_attempts GROUP BY module`).all();
        sendJson(res, 200, {
          success: true,
          struggled,
          votes: votes.map(v => ({ module: v.module, likes: Number(v.likes) || 0, dislikes: Number(v.dislikes) || 0 })),
          modules: modules.map(m => ({ module: m.module, fails: Number(m.fails) || 0, solves: Number(m.solves) || 0, learners: Number(m.learners) || 0 }))
        });
        return true;
      }

      // Admin password reset: a typed password or a generated temporary one, shown to the admin ONCE.
      if (pathname === '/api/admin/reset-password' && req.method === 'POST') {
        const body = await parseJsonBody(req);
        const id = typeof body.userId === 'string' ? body.userId : '';
        if (!ID_REGEX.test(id)) { sendJson(res, 400, { success: false, message: 'A valid user id is required.' }); return true; }
        const target = await db.prepare('SELECT id, username FROM users WHERE id = ?').get(id);
        if (!target) { sendJson(res, 404, { success: false, message: 'User not found.' }); return true; }
        if (isAdminUsername(target.username)) { sendJson(res, 403, { success: false, message: 'Change the administrator password from Settings instead.' }); return true; }
        const custom = typeof body.newPassword === 'string' && body.newPassword.length > 0;
        const password = custom ? body.newPassword : temporaryPassword();
        const problem = validatePasswordRules(password, target.username);
        if (problem) { sendJson(res, 400, { success: false, message: problem }); return true; }
        const hash = await hashPasswordSecure(password);
        await db.prepare("UPDATE users SET password_hash = ?, salt = '' WHERE id = ?").run(hash, target.id);
        await deleteUserSessions(target.id); // every device signs in again with the new password
        await clearFailedLogins(target.username);
        await db.prepare('UPDATE password_requests SET resolved_at = ? WHERE username = ? COLLATE NOCASE AND resolved_at IS NULL')
          .run(new Date().toISOString(), target.username);
        sendJson(res, 200, {
          success: true,
          message: `Password for "${target.username}" was reset. They were signed out everywhere.`,
          temporaryPassword: custom ? undefined : password
        });
        return true;
      }

      if (pathname === '/api/admin/password-requests/resolve' && req.method === 'POST') {
        const body = await parseJsonBody(req);
        const id = Number(body.id);
        if (!Number.isInteger(id) || id < 1) { sendJson(res, 400, { success: false, message: 'A valid request id is required.' }); return true; }
        await db.prepare('UPDATE password_requests SET resolved_at = ? WHERE id = ?').run(body.resolved === false ? null : new Date().toISOString(), id);
        sendJson(res, 200, { success: true, open_count: await openInboxCount() });
        return true;
      }

      // One-click JSON backup. Password hashes, salts and session tokens are never included.
      if (pathname === '/api/admin/backup' && req.method === 'GET') {
        const tables = {
          users: await db.prepare(`SELECT id, username, full_name, email, created_at, last_login_at, role, is_banned, is_disabled, shuffle_salt
            FROM users ORDER BY created_at`).all(),
          player_progress: await db.prepare('SELECT * FROM player_progress').all(),
          feedback: await db.prepare('SELECT * FROM feedback ORDER BY id').all(),
          password_requests: await db.prepare('SELECT * FROM password_requests ORDER BY id').all(),
          challenge_votes: await db.prepare('SELECT * FROM challenge_votes').all(),
          challenge_attempts: await db.prepare('SELECT * FROM challenge_attempts').all(),
          contests: await db.prepare('SELECT * FROM contests ORDER BY id').all(),
          contest_entries: await db.prepare('SELECT * FROM contest_entries').all(),
          contest_submissions: await db.prepare('SELECT * FROM contest_submissions ORDER BY id').all(),
          login_logs: await db.prepare('SELECT * FROM login_logs ORDER BY id').all(),
          xp_recalc_log: await db.prepare('SELECT * FROM xp_recalc_log').all()
        };
        const counts = Object.fromEntries(Object.entries(tables).map(([k, v]) => [k, v.length]));
        res.setHeader('Content-Disposition', `attachment; filename="bughunt-backup-${new Date().toISOString().slice(0, 10)}.json"`);
        sendJson(res, 200, { success: true, generated_at: new Date().toISOString(), schema: 'bughunt-backup-v1', excludes: ['password hashes', 'password salts', 'session tokens'], counts, tables });
        return true;
      }

      // Contests & Events builder
      if (pathname === '/api/admin/contests' && req.method === 'GET') {
        const rows = await db.prepare(`SELECT c.*, (SELECT COUNT(*) FROM contest_entries e WHERE e.contest_id = c.id) AS participants
          FROM contests c ORDER BY c.starts_at DESC LIMIT 200`).all();
        sendJson(res, 200, { success: true, contests: rows.map(c => ({ ...c, challenge_ids: safeJsonParse(c.challenge_ids, []), participants: Number(c.participants) || 0, status: contestStatus(c) })) });
        return true;
      }

      if (pathname === '/api/admin/contests' && req.method === 'POST') {
        const body = await parseJsonBody(req);
        const check = validateContest(body);
        if (check.error) { sendJson(res, 400, { success: false, message: check.error }); return true; }
        const c = check.contest;
        const id = Number(body.id);
        const editing = Number.isInteger(id) && id > 0;
        const clash = await db.prepare('SELECT id FROM contests WHERE slug = ? COLLATE NOCASE').get(c.slug);
        if (clash && (!editing || Number(clash.id) !== id)) { sendJson(res, 409, { success: false, message: `The link /contest/${c.slug} is already used by another contest.` }); return true; }
        if (editing) {
          const found = await db.prepare('SELECT id FROM contests WHERE id = ?').get(id);
          if (!found) { sendJson(res, 404, { success: false, message: 'Contest not found.' }); return true; }
          await db.prepare(`UPDATE contests SET slug = ?, title = ?, description = ?, join_pin = ?, visibility = ?, starts_at = ?, ends_at = ?,
            duration_minutes = ?, challenge_ids = ? WHERE id = ?`).run(c.slug, c.title, c.description, c.join_pin, c.visibility, c.starts_at, c.ends_at,
            c.duration_minutes, JSON.stringify(c.challenge_ids), id);
        } else {
          await db.prepare(`INSERT INTO contests (slug, title, description, join_pin, visibility, starts_at, ends_at, duration_minutes, challenge_ids, created_by, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(c.slug, c.title, c.description, c.join_pin, c.visibility, c.starts_at, c.ends_at,
            c.duration_minutes, JSON.stringify(c.challenge_ids), admin.username, new Date().toISOString());
        }
        readCache.delete('contests:active');
        const saved = await db.prepare('SELECT * FROM contests WHERE slug = ? COLLATE NOCASE').get(c.slug);
        sendJson(res, 200, { success: true, message: 'Contest saved.', contest: { ...saved, challenge_ids: safeJsonParse(saved.challenge_ids, []), status: contestStatus(saved) } });
        return true;
      }

      if (pathname === '/api/admin/contests' && req.method === 'DELETE') {
        const id = Number(url.searchParams.get('id'));
        if (!Number.isInteger(id) || id < 1) { sendJson(res, 400, { success: false, message: 'A valid contest id is required.' }); return true; }
        await db.batch([
          { sql: 'DELETE FROM contest_submissions WHERE contest_id = ?', args: [id] },
          { sql: 'DELETE FROM contest_entries WHERE contest_id = ?', args: [id] },
          { sql: 'DELETE FROM contests WHERE id = ?', args: [id] }
        ]);
        readCache.delete('contests:active');
        sendJson(res, 200, { success: true, message: 'Contest deleted.' });
        return true;
      }

      if (pathname === '/api/admin/contests/standings' && req.method === 'GET') {
        const id = Number(url.searchParams.get('id'));
        const contest = Number.isInteger(id) ? await db.prepare('SELECT * FROM contests WHERE id = ?').get(id) : null;
        if (!contest) { sendJson(res, 404, { success: false, message: 'Contest not found.' }); return true; }
        sendJson(res, 200, { success: true, contest: { id: contest.id, slug: contest.slug, title: contest.title, status: contestStatus(contest) }, standings: await contestStandings(contest.id) });
        return true;
      }

      if (pathname === '/api/admin/delete-user' && req.method === 'DELETE') {
        let body = {};
        try { body = await parseJsonBody(req); } catch { /* the id may come in the query string instead */ }
        const target = await adminTarget(body.userId ?? body.id ?? url.searchParams.get('id'), res);
        if (!target) return true;
        await db.batch([
          { sql: 'DELETE FROM sessions WHERE user_id = ?', args: [target.id] },
          { sql: 'DELETE FROM login_logs WHERE user_id = ?', args: [target.id] },
          { sql: 'DELETE FROM player_progress WHERE user_id = ?', args: [target.id] },
          { sql: 'DELETE FROM challenge_votes WHERE user_id = ?', args: [target.id] },
          { sql: 'DELETE FROM challenge_attempts WHERE user_id = ?', args: [target.id] },
          { sql: 'DELETE FROM feedback WHERE user_id = ?', args: [target.id] },
          { sql: 'DELETE FROM contest_submissions WHERE user_id = ?', args: [target.id] },
          { sql: 'DELETE FROM contest_entries WHERE user_id = ?', args: [target.id] },
          { sql: 'DELETE FROM login_attempts WHERE username = ? COLLATE NOCASE', args: [target.username] },
          { sql: 'DELETE FROM users WHERE id = ?', args: [target.id] }
        ]);
        readCache.delete('leaderboard');
        sendJson(res, 200, { success: true, message: `"${target.username}" and all of their data were deleted.`, id: target.id });
        return true;
      }

      sendJson(res, 404, { success: false, message: 'API endpoint not found.' });
      return true;
    }

    // -------------------------------------------------------------
    // LEADERBOARD: Shared Leaderboard (registered hunters only): top 3 + own row unmasked, the rest star-masked
    // -------------------------------------------------------------
    if (pathname === '/api/leaderboard' && req.method === 'GET') {
      // The ranked rows are shared by everyone for 30 s; only the "is this me" flag is per request.
      const rows = await cached('leaderboard', READ_CACHE_MS, () => db.prepare(`
        SELECT
          u.username,
          u.created_at,
          p.xp,
          p.coins,
          p.total_bugs_fixed,
          p.streak_current,
          p.perfect_solves,
          p.completed_missions, p.completed_lessons, p.completed_codeiq, p.completed_bosses, p.completed_interviews, p.completed_errors
        FROM users u
        JOIN player_progress p ON u.id = p.user_id
        WHERE u.is_banned = 0 AND u.is_disabled = 0
        ORDER BY p.xp DESC, p.total_bugs_fixed DESC, u.created_at ASC
        LIMIT 100
      `).all());
      const solvedTotal = r => ['completed_missions', 'completed_lessons', 'completed_codeiq', 'completed_bosses', 'completed_interviews', 'completed_errors']
        .reduce((n, k) => n + safeJsonParse(r[k], []).length, 0);

      const currentSession = await validateSession(getAuthToken(req));
      const currentUsername = currentSession ? currentSession.username.toLowerCase() : null;

      // Public names: the top five and the caller's own row are shown in full; every other row gets the
      // star-masked form (first character + stars + last two characters).
      const leaderboard = rows.map((r, index) => {
        const isCurrentUser = currentUsername ? r.username.toLowerCase() === currentUsername : false;
        const showFull = isCurrentUser || index < LEADERBOARD_TOP_UNMASKED;
        return {
          rank: index + 1,
          username: showFull ? r.username : maskUsername(r.username),
          masked: !showFull,
          xp: r.xp,
          bugsFixed: r.total_bugs_fixed,
          streak: r.streak_current,
          perfectSolves: r.perfect_solves,
          completedMissions: safeJsonParse(r.completed_missions, []).length,
          solved: solvedTotal(r),
          isCurrentUser
        };
      });

      // Ensure the authenticated user is included even if ranked beyond the top 100
      if (currentSession && !leaderboard.some(entry => entry.isCurrentUser)) {
        const myRow = await db.prepare(`
          SELECT
            u.username,
            u.created_at,
            p.xp,
            p.total_bugs_fixed,
            p.streak_current,
            p.perfect_solves,
            p.completed_missions
          FROM users u
          JOIN player_progress p ON u.id = p.user_id
          WHERE u.id = ? AND u.is_banned = 0 AND u.is_disabled = 0
        `).get(currentSession.user_id);

        if (myRow) {
          const higher = await db.prepare(`
            SELECT COUNT(*) AS cnt
            FROM users u
            JOIN player_progress p ON u.id = p.user_id
            WHERE u.is_banned = 0 AND u.is_disabled = 0 AND (
              p.xp > ? OR
              (p.xp = ? AND p.total_bugs_fixed > ?) OR
              (p.xp = ? AND p.total_bugs_fixed = ? AND u.created_at < ?)
            )
          `).get(myRow.xp, myRow.xp, myRow.total_bugs_fixed, myRow.xp, myRow.total_bugs_fixed, myRow.created_at);

          leaderboard.push({
            rank: (higher ? Number(higher.cnt) : rows.length) + 1,
            username: myRow.username,
            masked: false,
            xp: myRow.xp,
            bugsFixed: myRow.total_bugs_fixed,
            streak: myRow.streak_current,
            perfectSolves: myRow.perfect_solves,
            completedMissions: safeJsonParse(myRow.completed_missions, []).length,
            isCurrentUser: true
          });
        }
      }

      sendJson(res, 200, { success: true, totalHunters: leaderboard.length, leaderboard });
      return true;
    }

    sendJson(res, 404, { success: false, message: 'API endpoint not found.' });
    return true;

  } catch (err) {
    if (err instanceof HttpError) {
      sendJson(res, err.status, { success: false, message: err.message });
      return true;
    }
    console.error('[HUNT API Error]:', err);
    sendJson(res, 500, { success: false, message: 'Internal server error.', detail: safeErrorDetail(err) });
    return true;
  }
}

/** The underlying error text for 500s, with URLs and tokens removed, so failures are diagnosable. */
function safeErrorDetail(err) {
  return String((err && err.message) || err)
    .replace(/(libsql|https?|wss?):\/\/\S+/gi, '<url>')
    .replace(/eyJ[\w-]{10,}\.[\w-]+\.[\w-]+/g, '<token>')
    .slice(0, 200);
}

const SETTING_BOOLEANS = ['sound', 'soundEffects', 'animations', 'showTimer', 'compactMode'];
const SETTING_STRINGS = ['codeTheme', 'difficulty', 'fontSize'];
const SETTING_STRING_REGEX = /^[A-Za-z0-9 \-]{1,24}$/;

function sanitizeSettings(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const out = {};
  for (const key of SETTING_BOOLEANS) {
    if (typeof raw[key] === 'boolean') out[key] = raw[key];
  }
  for (const key of SETTING_STRINGS) {
    if (typeof raw[key] === 'string' && SETTING_STRING_REGEX.test(raw[key])) out[key] = raw[key];
  }
  return Object.keys(out).length ? out : null;
}

function sanitizeSkillRating(val) {
  const n = Math.floor(Number(val));
  if (!Number.isFinite(n)) return 1000;
  return Math.max(600, Math.min(2000, n));
}

function sanitizeWeakTags(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out = {};
  for (const [k, v] of Object.entries(raw)) {
    const key = String(k || '').trim().toLowerCase();
    const n = Math.floor(Number(v));
    if (key && /^[a-z0-9_\- ]{1,40}$/.test(key) && Number.isFinite(n) && n > 0) {
      out[key] = Math.min(5, n);
      if (Object.keys(out).length >= 64) break;
    }
  }
  return out;
}

/**
 * Format SQLite progress row into clean frontend-ready object
 */
function formatProgressResponse(p) {
  if (!p) return null;
  return {
    xp: p.xp,
    coins: p.coins,
    lives: p.lives,
    maxLives: p.max_lives,
    streak: {
      current: p.streak_current,
      best: p.streak_best,
      lastPlayDate: p.streak_last_play_date
    },
    totalBugsFixed: p.total_bugs_fixed,
    totalTimePlayed: p.total_time_played,
    perfectSolves: p.perfect_solves,
    perfectStreak: p.perfect_streak,
    iqScore: p.iq_score,
    completedMissions: safeJsonParse(p.completed_missions, []),
    completedLessons: safeJsonParse(p.completed_lessons, []),
    completedCodeIq: safeJsonParse(p.completed_codeiq, []),
    completedBosses: safeJsonParse(p.completed_bosses, []),
    completedInterviews: safeJsonParse(p.completed_interviews, []),
    completedErrors: safeJsonParse(p.completed_errors, []),
    xpLadder: Number(p.xp_ladder) || 0,
    bossSolutionsViewed: safeJsonParse(p.boss_solutions_viewed, []),
    achievements: safeJsonParse(p.achievements, []),
    settings: safeJsonParse(p.settings, { sound: true, animations: true, codeTheme: 'dark' }),
    skillRating: sanitizeSkillRating(p.skill_rating),
    weakTags: sanitizeWeakTags(safeJsonParse(p.weak_tags, {})),
    updatedAt: p.updated_at
  };
}

function safeJsonParse(str, fallback) {
  try {
    const v = JSON.parse(str);
    return v === null || v === undefined ? fallback : v;
  } catch (e) {
    return fallback;
  }
}

/** Total of open feedback reports plus open password-reset requests (the inbox badge). */
async function openInboxCount() {
  const f = await db.prepare('SELECT COUNT(*) AS n FROM feedback WHERE resolved_at IS NULL').get();
  const p = await db.prepare('SELECT COUNT(*) AS n FROM password_requests WHERE resolved_at IS NULL').get();
  return (Number(f && f.n) || 0) + (Number(p && p.n) || 0);
}

/** Ranked standings: score, solved count, finish time (last solve) and tab switches per participant. */
async function contestStandings(contestId) {
  const rows = await db.prepare(`SELECT e.username, e.user_id, e.joined_at, e.tab_switches,
      COALESCE(SUM(s.points_earned), 0) AS score, COUNT(s.id) AS solved, MAX(s.solved_at) AS finished_at
    FROM contest_entries e LEFT JOIN contest_submissions s ON s.contest_id = e.contest_id AND s.user_id = e.user_id
    WHERE e.contest_id = ? GROUP BY e.user_id, e.username, e.joined_at, e.tab_switches`).all(contestId);
  return rankStandings(rows.map(r => ({
    username: r.username, joined_at: r.joined_at, tab_switches: Number(r.tab_switches) || 0,
    score: Number(r.score) || 0, solved: Number(r.solved) || 0, finished_at: r.finished_at || null
  })));
}

/** Validate an admin contest form. Returns { contest } or { error }. */
export function validateContest(body) {
  const b = body && typeof body === 'object' ? body : {};
  const title = cleanText(b.title, 80);
  const slug = String(b.slug || '').trim().toLowerCase();
  const description = cleanText(b.description, 600, { multiline: true });
  const pin = String(b.join_pin ?? '').trim();
  const visibility = b.visibility === 'public' ? 'public' : (b.visibility === 'unlisted' ? 'unlisted' : null);
  const starts = Date.parse(b.starts_at);
  const ends = Date.parse(b.ends_at);
  const duration = Math.floor(Number(b.duration_minutes));
  const ids = Array.isArray(b.challenge_ids) ? [...new Set(b.challenge_ids.filter(id => typeof id === 'string'))] : [];
  if (title.length < 3) return { error: 'Give the contest a title (3+ characters).' };
  if (!CONTEST_SLUG_REGEX.test(slug)) return { error: 'The link name must be 3-40 lowercase letters, digits or dashes, e.g. snist-2026.' };
  if (pin && !/^\d{4}$/.test(pin)) return { error: 'The join PIN must be exactly 4 digits (or empty).' };
  if (!visibility) return { error: 'Choose Public banner or Link-only.' };
  if (!Number.isFinite(starts) || !Number.isFinite(ends)) return { error: 'Set a start and an end date and time.' };
  if (ends <= starts) return { error: 'The end must be after the start.' };
  if (ends - starts > 31 * 24 * 60 * 60 * 1000) return { error: 'A contest can run for at most 31 days.' };
  if (!Number.isInteger(duration) || duration < 5 || duration > 600) return { error: 'The countdown must be 5-600 minutes.' };
  if (!ids.length) return { error: 'Pick at least one question.' };
  if (ids.length > MAX_CONTEST_QUESTIONS) return { error: `A contest can have at most ${MAX_CONTEST_QUESTIONS} questions.` };
  const bad = ids.find(id => !contestItem(id));
  if (bad) return { error: `"${bad}" cannot be used in a contest.` };
  return { contest: { title, slug, description, join_pin: pin || null, visibility, starts_at: new Date(starts).toISOString(), ends_at: new Date(ends).toISOString(), duration_minutes: duration, challenge_ids: ids } };
}
