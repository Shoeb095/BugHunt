-- 007: per-account question order. Each account gets a random salt; the SPA seeds a deterministic shuffle
-- of missions, drills and interview items with `user id + salt`, so classmates see different sequences.
-- Solved ids are unaffected (they are tracked by id). The "Shuffle Order" button rotates the salt.
ALTER TABLE users ADD COLUMN shuffle_salt TEXT NOT NULL DEFAULT '';
