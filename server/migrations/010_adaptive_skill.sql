-- Adaptive skill rating & weak-tag tracking on user progress (non-destructive).
ALTER TABLE player_progress ADD COLUMN skill_rating INTEGER NOT NULL DEFAULT 1000;
ALTER TABLE player_progress ADD COLUMN weak_tags TEXT NOT NULL DEFAULT '{}';
