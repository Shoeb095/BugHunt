// streaks.js
export function updateStreak(player, won) {
  const now = new Date();
  const todayStr = now.toDateString();
  const lastPlayStr = player.streak.lastPlayDate ? new Date(player.streak.lastPlayDate).toDateString() : null;
  
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const yesterdayStr = yesterday.toDateString();

  let streakBroken = false;
  let isNewMilestone = false;
  let milestone = null;

  if (won) {
    if (lastPlayStr === todayStr) {
      // already played today, do nothing to streak count
    } else if (lastPlayStr === yesterdayStr) {
      // continuing streak
      player.streak.current++;
    } else {
      // started new streak
      if (player.streak.current > 0 && lastPlayStr !== todayStr) {
         streakBroken = true;
      }
      player.streak.current = 1;
    }
    
    player.streak.lastPlayDate = now.toISOString();

    if (player.streak.current > player.streak.best) {
      player.streak.best = player.streak.current;
    }

    // check milestones
    const MILESTONES = [3, 7, 14, 30, 50, 100];
    if (MILESTONES.includes(player.streak.current) && lastPlayStr !== todayStr) {
      isNewMilestone = true;
      milestone = player.streak.current;
    }
  } else {
    // If lost and we haven't played since yesterday, streak is broken
    // Wait, game engine rules say "If lost: reset current streak to 0"
    if (player.streak.current > 0) {
      streakBroken = true;
    }
    player.streak.current = 0;
    // We update last play date so we know they played today, but streak is 0
    player.streak.lastPlayDate = now.toISOString();
  }

  return { 
    currentStreak: player.streak.current, 
    bestStreak: player.streak.best, 
    isNewMilestone, 
    milestone, 
    streakBroken 
  };
}

export function getStreakInfo(player) {
  const current = player.streak.current;
  const best = player.streak.best;
  const nextMilestone = getNextMilestone(current);
  
  let active = isStreakActive(player);
  let daysUntilBreaks = active ? 1 : 0; // Simplified

  return { current, best, nextMilestone, daysUntilBreaks, active };
}

export function isStreakActive(player) {
  if (!player.streak.lastPlayDate || player.streak.current === 0) return false;
  
  const now = new Date();
  const todayStr = now.toDateString();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const yesterdayStr = yesterday.toDateString();
  
  const lastPlayStr = new Date(player.streak.lastPlayDate).toDateString();
  return lastPlayStr === todayStr || lastPlayStr === yesterdayStr;
}

const STREAK_MILESTONES = [3, 7, 14, 30, 50, 100];
export function getNextMilestone(currentStreak) {
  for (const ms of STREAK_MILESTONES) {
    if (currentStreak < ms) return ms;
  }
  return STREAK_MILESTONES[STREAK_MILESTONES.length - 1]; // maxed out
}
