import { extraChallengeIdsByZone } from './challenges-extra.js';

export const zones = [
  {
    id: 'bug-village',
    name: 'Bug Village',
    description: 'First bugs: syntax slips, wrong types and simple logic mistakes.',
    icon: 'house',
    color: 'var(--accent-primary)',
    requiredLevel: 1,
    challenges: ['beginner-001', 'beginner-002', 'beginner-003', 'beginner-004', 'beginner-005', 'beginner-006', 'beginner-007', 'beginner-008', 'beginner-009', 'beginner-010', 'beginner-011', 'beginner-012', 'beginner-013', 'beginner-014', 'beginner-015', 'cpp-001', 'java-001', 'predict-001', 'predict-002', 'predict-008', 'beginner-boss'],
    bossChallenge: 'beginner-boss',
    position: { x: 15, y: 70 }
  },
  {
    id: 'logic-forest',
    name: 'Logic Forest',
    description: 'Code that compiles fine and still gives the wrong answer.',
    icon: 'trees',
    color: 'var(--accent-secondary)',
    requiredLevel: 3,
    challenges: ['intermediate-001', 'intermediate-002', 'intermediate-003', 'intermediate-004', 'intermediate-005', 'intermediate-006', 'intermediate-007', 'intermediate-008', 'intermediate-009', 'intermediate-010', 'intermediate-011', 'intermediate-012', 'intermediate-013', 'intermediate-014', 'intermediate-015', 'cpp-002', 'java-002', 'predict-003', 'predict-004', 'predict-005', 'predict-007', 'intermediate-boss'],
    bossChallenge: 'intermediate-boss',
    position: { x: 35, y: 50 }
  },
  {
    id: 'runtime-factory',
    name: 'Runtime Factory',
    description: 'Crashes and exceptions that only show up when the program runs.',
    icon: 'factory',
    color: 'var(--accent-warning)',
    requiredLevel: 5,
    challenges: ['advanced-001', 'advanced-002', 'advanced-003', 'advanced-004', 'advanced-005', 'advanced-006', 'advanced-007', 'advanced-008', 'advanced-009', 'advanced-010', 'cpp-003', 'java-003', 'predict-006', 'predict-009', 'advanced-boss'],
    bossChallenge: 'advanced-boss',
    position: { x: 60, y: 30 }
  },
  {
    id: 'memory-graveyard',
    name: 'Memory Graveyard',
    description: 'Pointers, allocation and the data structures built on them.',
    icon: 'memory-stick',
    color: 'var(--accent-tertiary)',
    requiredLevel: 8,
    challenges: ['dsa-001', 'dsa-002', 'dsa-003', 'dsa-004', 'dsa-005', 'dsa-006', 'dsa-007', 'dsa-008', 'dsa-009', 'dsa-010', 'cpp-004', 'java-004', 'dsa-boss'],
    bossChallenge: 'dsa-boss',
    position: { x: 80, y: 45 }
  },
  {
    id: 'algorithm-arena',
    name: 'Algorithm Arena',
    description: 'Searching, sorting, recursion and graphs, each with a subtle mistake.',
    icon: 'swords',
    color: 'var(--accent-danger)',
    requiredLevel: 12,
    challenges: ['algo-001', 'algo-002', 'algo-003', 'algo-004', 'algo-005', 'algo-006', 'algo-007', 'cpp-005', 'java-005', 'predict-010'],
    bossChallenge: 'algo-006',
    position: { x: 75, y: 75 }
  },
  {
    id: 'kernel-fortress',
    name: 'Kernel Fortress',
    description: 'Processes, threads, locks and other operating-system code.',
    icon: 'castle',
    color: 'var(--accent-peach)',
    requiredLevel: 16,
    challenges: ['kernel-001', 'kernel-002', 'kernel-003', 'kernel-004', 'kernel-005', 'kernel-006', 'kernel-007', 'cpp-006', 'java-006'],
    bossChallenge: 'kernel-006',
    position: { x: 45, y: 85 }
  }
];

// Add the extra missions to each zone: before the boss when the boss closes the list, otherwise at the end.
for (const zone of zones) {
  const extra = (extraChallengeIdsByZone[zone.id] || []).filter(id => !zone.challenges.includes(id));
  if (!extra.length) continue;
  const bossIndex = zone.challenges.lastIndexOf(zone.bossChallenge);
  if (bossIndex === zone.challenges.length - 1) zone.challenges.splice(bossIndex, 0, ...extra);
  else zone.challenges.push(...extra);
}

export function getZones() {
  return zones;
}

export function getZoneById(id) {
  return zones.find(z => z.id === id);
}

export function isZoneUnlocked(zoneId, playerLevel) {
  const zone = getZoneById(zoneId);
  return zone ? playerLevel >= zone.requiredLevel : false;
}

export function getZoneProgress(zoneId, completedMissions) {
  const zone = getZoneById(zoneId);
  if (!zone) return { completed: 0, total: 0, percentage: 0 };
  
  let completed = 0;
  for (const challenge of zone.challenges) {
    if (completedMissions.includes(challenge)) {
      completed++;
    }
  }
  return {
    completed,
    total: zone.challenges.length,
    percentage: zone.challenges.length > 0 ? (completed / zone.challenges.length) * 100 : 0
  };
}
