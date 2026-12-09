// server/auth.js — Cryptographic authentication and session manager
import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { db } from './db.js';

const scryptAsync = promisify(crypto.scrypt);

const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;
const USERNAME_REGEX = /^[a-zA-Z0-9_\-\.]{3,20}$/;
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 60 * 1000; // 60 seconds
const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const MAX_SESSIONS_PER_USER = 10;

// scrypt parameters (OWASP-recommended minimum: N=2^17, r=8, p=1 -> ~128 MiB; N=2^15 is the
// widely used interactive profile and keeps the dev server light)
const SCRYPT_N = 1 << 15;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEYLEN = 64;
const SCRYPT_MAXMEM = 128 * 1024 * 1024;
const SCRYPT_PREFIX = 'scrypt';

/**
 * Generate a 16-byte random salt
 */
export function generateSalt() {
  return crypto.randomBytes(16).toString('hex');
}

/**
 * Legacy PBKDF2 (SHA-256, 100k rounds). Only used to verify and then upgrade old hashes.
 */
export function hashPassword(password, saltHex) {
  return crypto.pbkdf2Sync(
    password,
    Buffer.from(saltHex, 'hex'),
    100000,
    32,
    'sha256'
  ).toString('hex');
}

/**
 * Hash a password with scrypt. Output is self-describing: scrypt$N$r$p$salt$hash
 */
export async function hashPasswordSecure(password) {
  const salt = crypto.randomBytes(16);
  const derived = await scryptAsync(password.normalize('NFKC'), salt, SCRYPT_KEYLEN, {
    N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P, maxmem: SCRYPT_MAXMEM
  });
  return [SCRYPT_PREFIX, SCRYPT_N, SCRYPT_R, SCRYPT_P, salt.toString('hex'), derived.toString('hex')].join('$');
}

export function isLegacyHash(storedHash) {
  return typeof storedHash === 'string' && !storedHash.startsWith(SCRYPT_PREFIX + '$');
}

/**
 * Constant-time password verification for both hash formats.
 * @param {string} password
 * @param {{ salt?: string, password_hash: string }} record
 */
export async function verifyPasswordRecord(password, record) {
  const stored = record.password_hash;
  if (typeof stored !== 'string') return false;

  if (isLegacyHash(stored)) {
    return verifyPassword(password, record.salt, stored);
  }

  const [, n, r, p, saltHex, hashHex] = stored.split('$');
  const expected = Buffer.from(hashHex || '', 'hex');
  if (!expected.length) return false;
  const derived = await scryptAsync(password.normalize('NFKC'), Buffer.from(saltHex, 'hex'), expected.length, {
    N: Number(n), r: Number(r), p: Number(p), maxmem: SCRYPT_MAXMEM
  });
  return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
}

/**
 * Constant-time legacy PBKDF2 comparison (kept for old accounts and the test-suite)
 */
export function verifyPassword(password, saltHex, storedHashHex) {
  const hash = hashPassword(password, saltHex);
  const hashBuf = Buffer.from(hash, 'hex');
  const storedBuf = Buffer.from(storedHashHex, 'hex');
  if (hashBuf.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(hashBuf, storedBuf);
}

/**
 * Burn the same CPU as a real verification so "unknown user" and "wrong password" cannot be
 * told apart by response time.
 */
let dummyHashPromise = null;
export async function verifyDummyPassword(password) {
  if (!dummyHashPromise) dummyHashPromise = hashPasswordSecure(crypto.randomBytes(8).toString('hex'));
  const dummy = await dummyHashPromise;
  await verifyPasswordRecord(password, { password_hash: dummy });
  return false;
}

/**
 * Replace a legacy hash with scrypt after a successful login.
 */
export async function upgradePasswordHashIfNeeded(userId, password, storedHash) {
  if (!isLegacyHash(storedHash)) return;
  const upgraded = await hashPasswordSecure(password);
  await db.prepare("UPDATE users SET password_hash = ?, salt = '' WHERE id = ?").run(upgraded, userId);
}

// ---------------------------------------------------------------------------
// Brute-force protection: per-username lockout (persistent) + per-IP sliding window (memory)
// ---------------------------------------------------------------------------

/**
 * Check if username is locked out
 */
export async function isLockedOut(username) {
  const stmt = await db.prepare('SELECT failed_count, locked_until FROM login_attempts WHERE username = ? COLLATE NOCASE');
  const record = await stmt.get(username);
  if (!record || !record.locked_until) return { locked: false, remainingSec: 0 };

  const lockedUntil = new Date(record.locked_until).getTime();
  const now = Date.now();
  if (now < lockedUntil) {
    return { locked: true, remainingSec: Math.ceil((lockedUntil - now) / 1000) };
  }
  return { locked: false, remainingSec: 0 };
}

/**
 * Record a failed login attempt
 */
export async function recordFailedLogin(username) {
  const checkStmt = await db.prepare('SELECT failed_count, locked_until FROM login_attempts WHERE username = ? COLLATE NOCASE');
  const existing = await checkStmt.get(username);
  const now = new Date().toISOString();

  if (!existing) {
    const insertStmt = await db.prepare('INSERT INTO login_attempts (username, failed_count, locked_until, last_attempt_at) VALUES (?, 1, NULL, ?)');
    await insertStmt.run(username, now);
  } else {
    // A lock that already expired starts a fresh count instead of re-locking on the next typo
    const lockExpired = existing.locked_until && new Date(existing.locked_until).getTime() <= Date.now();
    const newCount = (lockExpired ? 0 : existing.failed_count) + 1;
    let lockedUntil = null;
    if (newCount >= MAX_FAILED_ATTEMPTS) {
      lockedUntil = new Date(Date.now() + LOCKOUT_DURATION_MS).toISOString();
    }
    const updateStmt = await db.prepare('UPDATE login_attempts SET failed_count = ?, locked_until = ?, last_attempt_at = ? WHERE username = ? COLLATE NOCASE');
    await updateStmt.run(newCount, lockedUntil, now, username);
  }
}

/**
 * Clear failed login attempts on successful authentication
 */
export async function clearFailedLogins(username) {
  const stmt = await db.prepare('DELETE FROM login_attempts WHERE username = ? COLLATE NOCASE');
  await stmt.run(username);
}

const ipBuckets = new Map(); // key -> number[] of timestamps

/**
 * Sliding-window limiter. Returns { allowed, retryAfterSec }.
 */
export function rateLimit(key, limit, windowMs) {
  const now = Date.now();
  const hits = (ipBuckets.get(key) || []).filter(t => now - t < windowMs);
  if (hits.length >= limit) {
    ipBuckets.set(key, hits);
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((windowMs - (now - hits[0])) / 1000)) };
  }
  hits.push(now);
  ipBuckets.set(key, hits);
  if (ipBuckets.size > 5000) {
    for (const [k, v] of ipBuckets) {
      if (!v.length || now - v[v.length - 1] > windowMs) ipBuckets.delete(k);
    }
  }
  return { allowed: true, retryAfterSec: 0 };
}

export function resetRateLimits() {
  ipBuckets.clear();
}

// ---------------------------------------------------------------------------
// Sessions: random 256-bit tokens, only their SHA-256 digest is stored
// ---------------------------------------------------------------------------

export function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

/**
 * Create a persistent session in the database
 */
export async function createSession(userId, ip = '', userAgent = '') {
  const token = crypto.randomBytes(32).toString('base64url');
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS).toISOString();

  // Keep the newest sessions only
  await db.prepare(`
    DELETE FROM sessions WHERE user_id = ? AND token NOT IN (
      SELECT token FROM sessions WHERE user_id = ? ORDER BY created_at DESC LIMIT ?
    )
  `).run(userId, userId, MAX_SESSIONS_PER_USER - 1);

  await db.prepare(`
    INSERT INTO sessions (token, user_id, created_at, expires_at, ip_address, user_agent)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(hashToken(token), userId, now.toISOString(), expiresAt, ip, String(userAgent).slice(0, 200));

  return { token, expiresAt };
}

/**
 * Validate a session token
 */
export async function validateSession(token) {
  if (!token || typeof token !== 'string' || token.length > 200) return null;

  const digest = hashToken(token);
  const result = await db.prepare(`
    SELECT s.token, s.expires_at, u.id as user_id, u.username, u.created_at, u.role, u.is_banned, u.is_disabled, u.shuffle_salt
    FROM sessions s
    JOIN users u ON s.user_id = u.id
    WHERE s.token = ?
  `).get(digest);

  if (!result) return null;

  if (new Date(result.expires_at).getTime() < Date.now() || result.is_banned || result.is_disabled) {
    await db.prepare('DELETE FROM sessions WHERE token = ?').run(digest);
    return null;
  }

  return result;
}

/**
 * Delete a session token (Logout)
 */
export async function deleteSession(token) {
  if (!token || typeof token !== 'string') return;
  await db.prepare('DELETE FROM sessions WHERE token = ?').run(hashToken(token));
}

/**
 * Delete all sessions for a user
 */
export async function deleteUserSessions(userId) {
  if (!userId) return;
  await db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
}

/**
 * Clean up expired sessions and stale lockout rows
 */
export async function cleanupExpiredSessions() {
  const now = new Date().toISOString();
  await db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(now);
  await db.prepare('DELETE FROM login_attempts WHERE last_attempt_at < ?')
    .run(new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString());
}

// Long-lived server only; on serverless the timer simply never fires before the instance is frozen.
setInterval(() => {
  cleanupExpiredSessions().catch(() => { /* db closing or temporarily unreachable */ });
}, 60 * 60 * 1000).unref();

export { MIN_PASSWORD_LENGTH, MAX_PASSWORD_LENGTH, USERNAME_REGEX };
