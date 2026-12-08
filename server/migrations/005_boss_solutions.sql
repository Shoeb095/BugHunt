-- 005: boss solutions. Viewing a boss solution costs 100 XP and forfeits that boss's victory bounty.
-- The ids of bosses whose solution was viewed are kept server-side (a JSON array, like completed_bosses) so the
-- penalty is charged once per boss and cannot be undone by a stale browser tab pushing its old XP back.
ALTER TABLE player_progress ADD COLUMN boss_solutions_viewed TEXT NOT NULL DEFAULT '[]';
