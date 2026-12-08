-- 006: Interview Vault. The ids of solved Interview Vault flashcards / debugging challenges (a JSON array, like
-- completed_codeiq) so first-time XP is paid once and survives a login on another device.
ALTER TABLE player_progress ADD COLUMN completed_interviews TEXT NOT NULL DEFAULT '[]';
