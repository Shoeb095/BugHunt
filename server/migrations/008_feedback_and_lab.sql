-- 008: lab tooling.
--   * challenge_votes: one 👍 / 👎 per student per question (any module).
--   * feedback: the administrator's inbox: written reports and every 👎, with the question's context.
--   * challenge_attempts: per student and question, how often an answer was wrong and how often it was right.
--     Drives "Review Mistakes", the admin's "Top Struggled Challenges" and Active Recall accuracy.
--   * users.full_name / users.email: optional lab-record details a student can add in Settings. Shown only to the
--     administrator.
-- Tables first, the ALTERs last (ALTER TABLE ADD COLUMN cannot be made idempotent in SQLite; schema_migrations
-- guarantees this file runs once).
CREATE TABLE IF NOT EXISTS challenge_votes (
    user_id TEXT NOT NULL,
    item_id TEXT NOT NULL,
    module TEXT NOT NULL,
    language TEXT NOT NULL DEFAULT '',
    vote INTEGER NOT NULL CHECK (vote IN (1, -1)),
    updated_at TEXT NOT NULL,
    PRIMARY KEY (user_id, item_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_challenge_votes_module ON challenge_votes(module);

CREATE TABLE IF NOT EXISTS feedback (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT,
    username TEXT NOT NULL,
    item_id TEXT NOT NULL,
    item_title TEXT NOT NULL DEFAULT '',
    module TEXT NOT NULL,
    language TEXT NOT NULL DEFAULT '',
    vote INTEGER NOT NULL DEFAULT 0,
    kind TEXT NOT NULL CHECK (kind IN ('report', 'dislike')),
    message TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    resolved_at TEXT,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_feedback_open ON feedback(resolved_at, id);
CREATE INDEX IF NOT EXISTS idx_feedback_user ON feedback(user_id);

CREATE TABLE IF NOT EXISTS challenge_attempts (
    user_id TEXT NOT NULL,
    item_id TEXT NOT NULL,
    module TEXT NOT NULL,
    language TEXT NOT NULL DEFAULT '',
    fails INTEGER NOT NULL DEFAULT 0,
    solves INTEGER NOT NULL DEFAULT 0,
    last_attempt_at TEXT NOT NULL,
    last_solved_at TEXT,
    PRIMARY KEY (user_id, item_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_challenge_attempts_item ON challenge_attempts(item_id);

ALTER TABLE users ADD COLUMN full_name TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN email TEXT NOT NULL DEFAULT '';
