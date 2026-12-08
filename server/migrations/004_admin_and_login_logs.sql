-- 004: administrator tooling.
--   * login_logs: a short audit trail of successful logins and sign-ups (api.js keeps only the newest 200 rows).
--   * users.is_disabled: lets the administrator switch an account off without deleting it.
-- The table goes first and the ALTER last: ALTER TABLE ADD COLUMN cannot be made idempotent in SQLite, and
-- schema_migrations guarantees this file runs once.
CREATE TABLE IF NOT EXISTS login_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT,
    username TEXT NOT NULL,
    event_type TEXT NOT NULL CHECK (event_type IN ('login', 'signup')),
    user_agent TEXT,
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_login_logs_user_id ON login_logs(user_id);

ALTER TABLE users ADD COLUMN is_disabled INTEGER NOT NULL DEFAULT 0;
