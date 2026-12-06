-- 001_initial_schema.sql: Core schema for HUNT persistent shared database
PRAGMA foreign_keys = ON;

-- Users table with database-level case-insensitive uniqueness
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL COLLATE NOCASE UNIQUE,
    salt TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL,
    last_login_at TEXT,
    role TEXT NOT NULL DEFAULT 'user',
    is_banned INTEGER NOT NULL DEFAULT 0
);

-- Index for rapid case-insensitive lookup
CREATE INDEX IF NOT EXISTS idx_users_username_nocase ON users(username COLLATE NOCASE);

-- Player progress table
CREATE TABLE IF NOT EXISTS player_progress (
    user_id TEXT PRIMARY KEY,
    xp INTEGER NOT NULL DEFAULT 0,
    coins INTEGER NOT NULL DEFAULT 50,
    lives INTEGER NOT NULL DEFAULT 5,
    max_lives INTEGER NOT NULL DEFAULT 5,
    streak_current INTEGER NOT NULL DEFAULT 0,
    streak_best INTEGER NOT NULL DEFAULT 0,
    streak_last_play_date TEXT,
    total_bugs_fixed INTEGER NOT NULL DEFAULT 0,
    total_time_played REAL NOT NULL DEFAULT 0,
    perfect_solves INTEGER NOT NULL DEFAULT 0,
    perfect_streak INTEGER NOT NULL DEFAULT 0,
    iq_score INTEGER NOT NULL DEFAULT 0,
    completed_missions TEXT NOT NULL DEFAULT '[]',
    completed_lessons TEXT NOT NULL DEFAULT '[]',
    completed_codeiq TEXT NOT NULL DEFAULT '[]',
    completed_bosses TEXT NOT NULL DEFAULT '[]',
    achievements TEXT NOT NULL DEFAULT '[]',
    settings TEXT NOT NULL DEFAULT '{"sound":true,"animations":true,"codeTheme":"dark"}',
    updated_at TEXT NOT NULL,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Sessions table for token-based authentication
CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    ip_address TEXT,
    user_agent TEXT,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);

-- Login rate-limiting and lockout tracking
CREATE TABLE IF NOT EXISTS login_attempts (
    username TEXT PRIMARY KEY COLLATE NOCASE,
    failed_count INTEGER NOT NULL DEFAULT 0,
    locked_until TEXT,
    last_attempt_at TEXT NOT NULL
);

-- Schema version tracking
CREATE TABLE IF NOT EXISTS schema_migrations (
    version INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    applied_at TEXT NOT NULL
);
