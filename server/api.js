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
  MIN_PASSWORD_LENGTH,
  MAX_PASSWORD_LENGTH,
  USERNAME_REGEX
} from './auth.js';
import crypto from 'node:crypto';
import { PREVIEW_CHALLENGES, isPreviewChallengeId } from '../src/data/preview-challenges.js';

const MAX_BODY_BYTES = 256 * 1024;
const MAX_LIST_ITEMS = 500;
const MAX_ID_LENGTH = 64;
const ID_REGEX = /^[a-zA-Z0-9_\-\.:]{1,64}$/;

// Per-IP limits (sliding window): generous for humans, hostile to scripts
const LOGIN_IP_LIMIT = { limit: 30, windowMs: 10 * 60 * 1000 };
const REGISTER_IP_LIMIT = { limit: 10, windowMs: 60 * 60 * 1000 };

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
    role: row.role
  };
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

/**
 * Handle all /api/* routes
 */
export async function handleApiRoute(req, res) {
  // Same-origin only: answer preflight without granting anything
  if (req.method === 'OPTIONS') {
    res.writeHead(204, { ...SECURITY_HEADERS, Allow: 'GET, POST, PUT, OPTIONS' });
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
      const rawUsername = body.username;
      const rawPassword = body.password;

      if (!rawUsername || typeof rawUsername !== 'string') {
        sendJson(res, 400, { success: false, message: 'Username is required.' });
        return true;
      }

      const trimmedUsername = rawUsername.trim();
      if (!USERNAME_REGEX.test(trimmedUsername)) {
        sendJson(res, 400, {
          success: false,
          message: 'Username must be 3-20 characters long and contain only letters, numbers, dots, underscores, or hyphens.'
        });
        return true;
      }

      if (!rawPassword || typeof rawPassword !== 'string' || rawPassword.length < MIN_PASSWORD_LENGTH) {
        sendJson(res, 400, { success: false, message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.` });
        return true;
      }
      if (rawPassword.length > MAX_PASSWORD_LENGTH) {
        sendJson(res, 400, { success: false, message: `Password cannot exceed ${MAX_PASSWORD_LENGTH} characters.` });
        return true;
      }
      if (rawPassword.toLowerCase() === trimmedUsername.toLowerCase()) {
        sendJson(res, 400, { success: false, message: 'Password must not be the same as your username.' });
        return true;
      }

      const existingUser = await db.prepare('SELECT id FROM users WHERE username = ? COLLATE NOCASE').get(trimmedUsername);
      if (existingUser) {
        sendJson(res, 409, { success: false, message: `The username "${trimmedUsername}" is already taken. Please choose another.` });
        return true;
      }

      const preview = sanitizePreviewSolves(body.previewSolves);

      // Hash outside the DB transaction (async, off the event-loop's critical path)
      const userId = crypto.randomUUID();
      const passwordHash = await hashPasswordSecure(rawPassword);
      const createdAt = new Date().toISOString(); // Assigned ONCE and NEVER modified

      // Both rows are written together or not at all (one atomic batch on every driver)
      try {
        await db.batch([
          {
            sql: `INSERT INTO users (id, username, salt, password_hash, created_at, role)
                  VALUES (?, ?, '', ?, ?, 'user')`,
            args: [userId, trimmedUsername, passwordHash, createdAt]
          },
          {
            sql: `INSERT INTO player_progress (
                    user_id, xp, coins, lives, max_lives,
                    streak_current, streak_best, streak_last_play_date,
                    total_bugs_fixed, total_time_played, perfect_solves, perfect_streak,
                    iq_score, completed_missions, completed_lessons, completed_codeiq,
                    completed_bosses, achievements, settings, updated_at
                  ) VALUES (?, ?, ?, 5, 5, 0, 0, NULL, ?, 0, 0, 0, 0, ?, '[]', '[]', '[]', '[]', ?, ?)`,
            args: [
              userId, preview.xp, 50 + preview.coins, preview.ids.length, JSON.stringify(preview.ids),
              JSON.stringify({ sound: true, animations: true, codeTheme: 'dark' }), createdAt
            ]
          }
        ]);
      } catch (err) {
        if (String(err.message).includes('UNIQUE constraint failed')) {
          sendJson(res, 409, { success: false, message: `The username "${trimmedUsername}" is already taken.` });
          return true;
        }
        throw err;
      }

      const session = await createSession(userId, clientIp(req), req.headers['user-agent'] || '');
      const progress = await db.prepare('SELECT * FROM player_progress WHERE user_id = ?').get(userId);

      sendJson(res, 201, {
        success: true,
        message: `Welcome to HUNT, ${trimmedUsername}!`,
        token: session.token,
        expiresAt: session.expiresAt,
        user: { id: userId, username: trimmedUsername, created_at: createdAt, role: 'user' },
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
        SELECT id, username, salt, password_hash, created_at, role, is_banned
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

      await clearFailedLogins(trimmedUsername);
      await upgradePasswordHashIfNeeded(user.id, rawPassword, user.password_hash);

      // Update last_login_at ONLY (NEVER change created_at!)
      await db.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').run(new Date().toISOString(), user.id);

      const session = await createSession(user.id, clientIp(req), req.headers['user-agent'] || '');
      const progress = await db.prepare('SELECT * FROM player_progress WHERE user_id = ?').get(user.id);

      sendJson(res, 200, {
        success: true,
        message: `Welcome back, ${user.username}!`,
        token: session.token,
        expiresAt: session.expiresAt,
        user: publicUser(user),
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
      sendJson(res, 200, { success: true, user: publicUser(sessionUser), progress: formatProgressResponse(progress) });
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
      }

      const progress = await db.prepare('SELECT * FROM player_progress WHERE user_id = ?').get(sessionUser.user_id);
      sendJson(res, 200, {
        success: true,
        message: req.method === 'PUT' ? 'Profile updated successfully.' : undefined,
        user: publicUser(sessionUser),
        progress: formatProgressResponse(progress)
      });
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

      const xp = Math.max(current.xp, int(body.xp, 0, 1000000, current.xp));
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

      await db.prepare(`
        UPDATE player_progress SET
          xp = ?, coins = ?, lives = ?, max_lives = ?,
          streak_current = ?, streak_best = ?, streak_last_play_date = ?,
          total_bugs_fixed = ?, total_time_played = ?, perfect_solves = ?, perfect_streak = ?,
          iq_score = ?, completed_missions = ?, completed_lessons = ?, completed_codeiq = ?,
          completed_bosses = ?, achievements = ?, settings = ?, updated_at = ?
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
        mergeIds(currentFormatted.achievements, body.achievements),
        JSON.stringify(settings),
        new Date().toISOString(),
        sessionUser.user_id
      );

      const updated = await db.prepare('SELECT * FROM player_progress WHERE user_id = ?').get(sessionUser.user_id);
      sendJson(res, 200, { success: true, message: 'Progress saved successfully.', progress: formatProgressResponse(updated) });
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
          completed_bosses = '[]', achievements = '[]', updated_at = ?
        WHERE user_id = ?
      `).run(new Date().toISOString(), sessionUser.user_id);
      const updated = await db.prepare('SELECT * FROM player_progress WHERE user_id = ?').get(sessionUser.user_id);
      sendJson(res, 200, { success: true, message: 'Progress reset.', progress: formatProgressResponse(updated) });
      return true;
    }

    // -------------------------------------------------------------
    // LEADERBOARD: Shared Leaderboard (registered hunters only): top 3 + own row unmasked, the rest star-masked
    // -------------------------------------------------------------
    if (pathname === '/api/leaderboard' && req.method === 'GET') {
      const rows = await db.prepare(`
        SELECT
          u.username,
          u.created_at,
          p.xp,
          p.coins,
          p.total_bugs_fixed,
          p.streak_current,
          p.perfect_solves,
          p.completed_missions
        FROM users u
        JOIN player_progress p ON u.id = p.user_id
        WHERE u.is_banned = 0
        ORDER BY p.xp DESC, p.total_bugs_fixed DESC, u.created_at ASC
        LIMIT 100
      `).all();

      const currentSession = await validateSession(getAuthToken(req));
      const currentUsername = currentSession ? currentSession.username.toLowerCase() : null;

      // Public names: the podium (ranks #1-#3) and the caller's own row are shown in full; every
      // other row gets the star-masked form (first character + stars + last two characters).
      const leaderboard = rows.map((r, index) => {
        const isCurrentUser = currentUsername ? r.username.toLowerCase() === currentUsername : false;
        const showFull = isCurrentUser || index < 3;
        return {
          rank: index + 1,
          username: showFull ? r.username : maskUsername(r.username),
          masked: !showFull,
          xp: r.xp,
          bugsFixed: r.total_bugs_fixed,
          streak: r.streak_current,
          perfectSolves: r.perfect_solves,
          completedMissions: safeJsonParse(r.completed_missions, []).length,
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
          WHERE u.id = ? AND u.is_banned = 0
        `).get(currentSession.user_id);

        if (myRow) {
          const higher = await db.prepare(`
            SELECT COUNT(*) AS cnt
            FROM users u
            JOIN player_progress p ON u.id = p.user_id
            WHERE u.is_banned = 0 AND (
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
    achievements: safeJsonParse(p.achievements, []),
    settings: safeJsonParse(p.settings, { sound: true, animations: true, codeTheme: 'dark' }),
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
