// boss-data.js — Module 5: Boss Battles. Twenty multi-layered encounters: five each for C, C++, Java and Python.
// Each boss is built from a clean reference program plus bug patches (see boss-builder.js), so the starter code
// carries no hint comments and the failing-test symptoms never mention line numbers.
import { cBosses } from './bosses/c-bosses.js';
import { cppBosses } from './bosses/cpp-bosses.js';
import { javaBosses } from './bosses/java-bosses.js';
import { pythonBosses } from './bosses/python-bosses.js';
import { BOSS_LANGUAGES } from './boss-builder.js';

export { BOSS_LANGUAGES };

import { bossXp } from '../game/xp-ladder.js';

// v3 XP ladder: each language's bosses pay 150, 175, 200, 225, 250 XP from the first to the fifth encounter.
export const bossBattles = [cBosses, cppBosses, javaBosses, pythonBosses]
  .flatMap(list => list.map((boss, stage) => ({ ...boss, xpReward: bossXp(stage) })));

/** Every boss id the server accepts for the Show Solution penalty. */
export const BOSS_IDS = bossBattles.map(b => b.id);

/** Source file name shown above the editor, per language. */
export const BOSS_FILE_NAMES = { c: 'main.c', cpp: 'main.cpp', java: 'Main.java', python: 'main.py' };

/** XP deducted from the player when they view a boss solution (also forfeits the bounty). */
export const BOSS_SOLUTION_PENALTY_XP = 100;

export function getAllBossBattles() {
  return bossBattles;
}

export function getBossById(id) {
  return bossBattles.find(b => b.id === id);
}

export function getBossesByLanguage(language) {
  return language === 'all' ? bossBattles : bossBattles.filter(b => b.language === language);
}
