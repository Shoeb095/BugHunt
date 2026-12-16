-- 009: v3 XP economy, campus contests, password-reset requests.
--   * xp_recalc_log: one row per student and ladder version with the XP before and after the one-off recalculation
--     (server/xp-recalc.js). Nothing else about a student changes, and the old value is kept so it can be restored.
--   * player_progress.xp_ladder: which XP ladder a row's total was computed under (0 = before v3).
--   * player_progress.completed_errors: studied "Why Did It Fail?" cases (they now pay XP).
--   * contests / contest_entries / contest_submissions: admin-built campus contests at /contest/<slug>.
--   * password_requests: "Forgot password?" notes, shown in the admin inbox. No email or SMS is involved.
-- Tables first, ALTERs last (ALTER TABLE ADD COLUMN is not idempotent; schema_migrations runs this once).
CREATE TABLE IF NOT EXISTS xp_recalc_log (
    user_id TEXT NOT NULL,
    ladder_version INTEGER NOT NULL,
    old_xp INTEGER NOT NULL,
    new_xp INTEGER NOT NULL,
    recalculated_at TEXT NOT NULL,
    PRIMARY KEY (user_id, ladder_version)
);

CREATE TABLE IF NOT EXISTS contests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL COLLATE NOCASE UNIQUE,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    join_pin TEXT,
    visibility TEXT NOT NULL DEFAULT 'unlisted' CHECK (visibility IN ('public', 'unlisted')),
    starts_at TEXT NOT NULL,
    ends_at TEXT NOT NULL,
    duration_minutes INTEGER NOT NULL DEFAULT 45,
    challenge_ids TEXT NOT NULL DEFAULT '[]',
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS contest_entries (
    contest_id INTEGER NOT NULL,
    user_id TEXT NOT NULL,
    username TEXT NOT NULL,
    joined_at TEXT NOT NULL,
    deadline_at TEXT NOT NULL,
    tab_switches INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (contest_id, user_id),
    FOREIGN KEY (contest_id) REFERENCES contests(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS contest_submissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    contest_id INTEGER NOT NULL,
    user_id TEXT NOT NULL,
    username TEXT NOT NULL,
    challenge_id TEXT NOT NULL,
    points_earned INTEGER NOT NULL DEFAULT 0,
    tab_switches INTEGER NOT NULL DEFAULT 0,
    solved_at TEXT NOT NULL,
    UNIQUE (contest_id, user_id, challenge_id),
    FOREIGN KEY (contest_id) REFERENCES contests(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_contest_submissions_contest ON contest_submissions(contest_id);

CREATE TABLE IF NOT EXISTS password_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL,
    user_id TEXT,
    note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    resolved_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_password_requests_open ON password_requests(resolved_at, id);

ALTER TABLE player_progress ADD COLUMN completed_errors TEXT NOT NULL DEFAULT '[]';
ALTER TABLE player_progress ADD COLUMN xp_ladder INTEGER NOT NULL DEFAULT 0;
