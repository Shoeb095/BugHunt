-- 002_security_hardening.sql
-- Session tokens are now stored as SHA-256 digests. Tokens issued before this migration were
-- stored in plaintext and can no longer be matched, so remove them (users sign in once more).
DELETE FROM sessions;

-- Fast leaderboard ordering
CREATE INDEX IF NOT EXISTS idx_progress_xp ON player_progress(xp DESC);
