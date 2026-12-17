export const achievementDefs = [
  // Common
  {
    id: 'first-blood',
    name: 'First Blood',
    description: 'Defeat your first bug',
    icon: 'droplet',
    condition: (player) => player.completedMissions.length >= 1,
    xpBonus: 25,
    rarity: 'common'
  },
  {
    id: 'bug-squasher',
    name: 'Bug Squasher',
    description: 'Squash 10 bugs',
    icon: 'bug',
    condition: (player) => player.completedMissions.length >= 10,
    xpBonus: 50,
    rarity: 'common'
  },
  {
    id: 'getting-started',
    name: 'Getting Started',
    description: 'Complete the Bug Village zone',
    icon: 'flag',
    condition: (player) => {
      // Basic check, usually we'd import getZoneProgress but we rely on simple state check here
      const zoneIds = ['beginner-001', 'beginner-boss']; // Simplified check or actual count
      // Actually we just count completed missions in Bug Village or rely on game engine.
      return player.completedMissions.includes('beginner-boss');
    },
    xpBonus: 75,
    rarity: 'common'
  },

  // Uncommon
  {
    id: 'exterminator',
    name: 'Exterminator',
    description: 'Fix 25 bugs',
    icon: 'crosshair',
    condition: (player) => player.completedMissions.length >= 25,
    xpBonus: 100,
    rarity: 'uncommon'
  },
  {
    id: 'no-hint-5',
    name: 'No Help Needed',
    description: 'Complete 5 challenges without using any hints',
    icon: 'brain',
    condition: (player) => player.perfectSolves >= 5,
    xpBonus: 100,
    rarity: 'uncommon'
  },
  {
    id: 'streak-3',
    name: 'Heating Up',
    description: 'Maintain a 3-day play streak',
    icon: 'flame',
    condition: (player) => player.streak.best >= 3,
    xpBonus: 100,
    rarity: 'uncommon'
  },
  {
    id: 'speed-demon',
    name: 'Speed Demon',
    description: 'Complete a challenge in record time',
    icon: 'zap',
    // Assuming game engine sets a flag or we track it
    condition: (player) => player.speedDemonFlag === true, 
    xpBonus: 100,
    rarity: 'uncommon'
  },

  // Rare
  {
    id: 'bug-slayer',
    name: 'Bug Slayer',
    description: 'Fix 50 bugs',
    icon: 'sword',
    condition: (player) => player.completedMissions.length >= 50,
    xpBonus: 200,
    rarity: 'rare'
  },
  {
    id: 'streak-7',
    name: 'On Fire',
    description: 'Maintain a 7-day play streak',
    icon: 'flame-kindling',
    condition: (player) => player.streak.best >= 7,
    xpBonus: 200,
    rarity: 'rare'
  },
  {
    id: 'perfect-10',
    name: 'Perfect 10',
    description: 'Achieve 10 perfect scores',
    icon: 'target',
    condition: (player) => player.perfectSolves >= 10,
    xpBonus: 200,
    rarity: 'rare'
  },
  {
    id: 'zone-clear',
    name: 'Explorer',
    description: 'Clear an entire zone',
    icon: 'map',
    condition: (player) => player.completedMissions.includes('beginner-boss'),
    xpBonus: 200,
    rarity: 'rare'
  },
  {
    id: 'multi-lingual',
    name: 'Polyglot',
    description: 'Fix bugs in at least 2 programming languages',
    icon: 'languages',
    condition: (player) => player.polyglotFlag === true,
    xpBonus: 200,
    rarity: 'rare'
  },

  // Epic
  {
    id: 'century',
    name: 'Century',
    description: 'Fix 100 bugs',
    icon: 'crown',
    condition: (player) => player.completedMissions.length >= 100,
    xpBonus: 500,
    rarity: 'epic'
  },
  {
    id: 'streak-14',
    name: 'Unstoppable',
    description: 'Maintain a 14-day play streak',
    icon: 'mountain',
    condition: (player) => player.streak.best >= 14,
    xpBonus: 500,
    rarity: 'epic'
  },
  {
    id: 'boss-slayer',
    name: 'Boss Slayer',
    description: 'Defeat 3 zone bosses',
    icon: 'swords',
    condition: (player) => {
      const bosses = ['beginner-boss', 'intermediate-boss', 'advanced-boss', 'dsa-boss'];
      return bosses.filter(b => player.completedMissions.includes(b)).length >= 3;
    },
    xpBonus: 500,
    rarity: 'epic'
  },
  {
    id: 'memory-master',
    name: 'Memory Master',
    description: 'Clear the Memory Graveyard',
    icon: 'memory-stick',
    condition: (player) => player.completedMissions.includes('dsa-boss'),
    xpBonus: 500,
    rarity: 'epic'
  },
  {
    id: 'flawless',
    name: 'Flawless',
    description: '10 perfect solves in a row',
    icon: 'sparkles',
    condition: (player) => player.perfectStreak >= 10,
    xpBonus: 500,
    rarity: 'epic'
  },

  // Legendary
  {
    id: 'master-hunter',
    name: 'Master Hunter',
    description: 'Fix 200 bugs',
    icon: 'star',
    condition: (player) => player.completedMissions.length >= 200,
    xpBonus: 1000,
    rarity: 'legendary'
  },
  {
    id: 'streak-30',
    name: 'Legendary Streak',
    description: 'Maintain a 30-day play streak',
    icon: 'sun-medium',
    condition: (player) => player.streak.best >= 30,
    xpBonus: 1000,
    rarity: 'legendary'
  },
  {
    id: 'kernel-hunter',
    name: 'Kernel Hacker',
    description: 'Clear Kernel Fortress',
    icon: 'terminal',
    condition: (player) => player.completedMissions.includes('kernel-005'),
    xpBonus: 1000,
    rarity: 'legendary'
  },
  {
    id: 'completionist',
    name: 'Completionist',
    description: 'Clear all zones',
    icon: 'trophy',
    condition: (player) => player.completedMissions.includes('kernel-005'),
    xpBonus: 2000,
    rarity: 'legendary'
  }
];

export function getAchievementDefs() {
  return achievementDefs;
}

export function getAchievementById(id) {
  return achievementDefs.find(a => a.id === id);
}
