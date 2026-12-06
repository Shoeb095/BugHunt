// achievements.js
import { achievementDefs } from '../data/achievements-data.js';

export function checkAchievements(player) {
  const newAchievements = [];
  for (const def of achievementDefs) {
    if (!player.achievements.includes(def.id) && def.condition(player)) {
      newAchievements.push(def);
    }
  }
  return newAchievements;
}

export function getUnlockedAchievements(player) {
  return player.achievements.map(id => achievementDefs.find(a => a.id === id)).filter(Boolean);
}

export function getLockedAchievements(player) {
  return achievementDefs.filter(a => !player.achievements.includes(a.id));
}

export function getTotalAchievements() {
  return achievementDefs.length;
}

export function getAchievementProgress(player) {
  const total = achievementDefs.length;
  const unlocked = player.achievements.length;
  return {
    unlocked,
    total,
    percentage: total > 0 ? (unlocked / total) * 100 : 0
  };
}
