// dashboard.js — hunt:://debug Dashboard (Cyber Minimalist Layout)
import { getPlayer, getPlayerStats } from '../game/player.js';
import { getAuthUser } from '../game/auth.js';
import { getLevelFromXP } from '../game/xp.js';
import { getStreakInfo } from '../game/streaks.js';
import { getUnlockedAchievements } from '../game/achievements.js';
import { getZones, getZoneProgress } from '../data/zones.js';
import { getAllChallenges } from '../data/challenges.js';
import { getAllLessons } from '../data/lessons.js';
import { getCurrentMission } from '../game/engine.js';
import { navigate } from '../router.js';
import { formatNumber, escapeHtml } from '../utils/helpers.js';

export function render(params) {
  const player = getPlayer();
  if (!player) {
    setTimeout(() => navigate('/'), 0);
    return `<div class="p-8 text-center text-on-surface-variant">Loading telemetry...</div>`;
  }

  const levelInfo = getLevelFromXP(player.xp);
  const currentLevel = levelInfo.level;
  const nextLevelXP = levelInfo.xpForNextLevel;
  const xpProgress = Math.min(Math.round(levelInfo.progress * 100), 100);
  const rank = levelInfo.rank;
  const streakInfo = getStreakInfo(player);
  const achievements = getUnlockedAchievements(player);
  const zones = getZones();
  const totalChallenges = getAllChallenges().length;
  const allLessons = getAllLessons();
  const completedLessons = player.completedLessons ? player.completedLessons.length : 0;
  const completedBugs = player.completedMissions ? player.completedMissions.length : 0;
  const currentMission = getCurrentMission();
  const displayName = player.name || 'Hunter';
  const initial = displayName.charAt(0).toUpperCase();
  const auth = getAuthUser();
  const rawDate = auth?.created_at || player.joinDate || player.createdAt || '2026-08-07T01:58:53.263Z';
  const memberDate = (() => {
    try {
      const d = new Date(rawDate);
      return !isNaN(d.getTime()) ? d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '7 August 2026';
    } catch {
      return '7 August 2026';
    }
  })();
  const neededXP = Math.max(0, nextLevelXP - player.xp);

  return `
  <div class="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-6">
    <!-- 1. PROMINENT PLAYER PROFILE CARD (Level 2 Elevation) -->
    <section class="bg-surface-container-low border border-outline-variant rounded-xl p-5 lg:p-6 transition-all duration-200 hover:border-outline">
      <div class="flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
        <!-- Left: Identity & Badges -->
        <div class="flex items-center gap-4">
          <div class="relative">
            <!-- Sleek Avatar Anchor -->
            <div class="w-14 h-14 rounded-lg bg-surface-container-high border-2 border-primary/40 flex items-center justify-center text-primary font-headline-lg text-headline-lg font-bold glow-primary">
              ${initial}
            </div>
            <!-- Online Indicator Dot -->
            <div class="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-primary rounded-full border-2 border-surface-container-low"></div>
          </div>
          <div class="flex flex-col">
            <div class="flex items-center gap-2.5 flex-wrap">
              <h1 class="font-headline-lg text-headline-lg font-bold text-on-surface tracking-tight">${escapeHtml(displayName)}</h1>
              <span class="bg-tertiary/10 border border-tertiary-container text-tertiary font-label-sm text-label-sm px-2 py-0.5 rounded tracking-wider uppercase font-semibold">
                ${rank.name}
              </span>
              <span class="bg-surface-container text-on-surface-variant border border-outline-variant font-label-sm text-label-sm px-2 py-0.5 rounded">
                Bug Hunter Level ${currentLevel}
              </span>
            </div>
            <p class="font-label-md text-label-md text-outline flex items-center gap-1.5 mt-1">
              <span class="material-symbols-outlined text-sm" data-icon="calendar_today">calendar_today</span>
              <span>Member since ${memberDate}</span>
            </p>
          </div>
        </div>

        <!-- Right / XP Telemetry readout -->
        <div class="w-full md:w-80 flex flex-col gap-2">
          <div class="flex justify-between items-center font-label-md text-label-md">
            <span class="text-on-surface-variant flex items-center gap-1">
              <span class="material-symbols-outlined text-primary text-sm symbol-fill" data-icon="bolt">bolt</span>
              Progression: Level ${currentLevel}
            </span>
            <span class="text-primary font-medium tracking-tight">${player.xp} / ${nextLevelXP} XP</span>
          </div>
          <!-- Sleek Progress Track -->
          <div class="w-full h-2.5 bg-surface-container-highest rounded-full overflow-hidden p-[1px] border border-outline-variant">
            <div class="h-full bg-primary rounded-full glow-primary transition-all duration-500 ease-out" style="width: ${xpProgress}%;"></div>
          </div>
          <div class="flex justify-between items-center font-label-sm text-label-sm text-outline">
            <span>Next Level at ${nextLevelXP} XP</span>
            <span class="text-primary">+${neededXP} XP needed</span>
          </div>
        </div>
      </div>
    </section>

    <!-- 2. QUICK STATS TELEMETRY GRID -->
    <section class="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
      <!-- Stat 1: Bugs Defeated -->
      <div class="bg-surface-container-low border border-outline-variant rounded-xl p-4 sm:p-5 flex flex-col justify-between hover:border-primary/50 transition-all duration-200 group">
        <div class="flex items-center justify-between">
          <span class="font-label-md text-label-md text-on-surface-variant uppercase tracking-wider font-semibold">Bugs Defeated</span>
          <span class="material-symbols-outlined text-primary text-xl p-1.5 bg-primary/10 rounded-lg group-hover:scale-110 transition-transform" data-icon="bug_report">bug_report</span>
        </div>
        <div class="mt-3 flex items-baseline gap-2">
          <span class="font-headline-xl text-headline-xl font-bold text-primary tracking-tight group-hover:drop-shadow-[0_0_12px_rgba(78,222,163,0.5)]">
            ${completedBugs}
          </span>
          <span class="font-label-sm text-label-sm text-outline">resolved</span>
        </div>
      </div>

      <!-- Stat 2: Daily Streak -->
      <div class="bg-surface-container-low border border-outline-variant rounded-xl p-4 sm:p-5 flex flex-col justify-between hover:border-secondary/50 transition-all duration-200 group">
        <div class="flex items-center justify-between">
          <span class="font-label-md text-label-md text-on-surface-variant uppercase tracking-wider font-semibold">Daily Streak</span>
          <span class="material-symbols-outlined text-secondary text-xl symbol-fill p-1.5 bg-secondary/10 rounded-lg group-hover:scale-110 transition-transform" data-icon="local_fire_department">local_fire_department</span>
        </div>
        <div class="mt-3 flex items-baseline gap-2">
          <span class="font-headline-xl text-headline-xl font-bold text-secondary tracking-tight group-hover:drop-shadow-[0_0_12px_rgba(255,185,95,0.4)]">
            ${streakInfo.current}d
          </span>
          <span class="font-label-sm text-label-sm text-outline">active run</span>
        </div>
      </div>

      <!-- Stat 3: Code IQ -->
      <div class="bg-surface-container-low border border-outline-variant rounded-xl p-4 sm:p-5 flex flex-col justify-between hover:border-tertiary/50 transition-all duration-200 group">
        <div class="flex items-center justify-between">
          <span class="font-label-md text-label-md text-on-surface-variant uppercase tracking-wider font-semibold">Code IQ</span>
          <span class="material-symbols-outlined text-tertiary text-xl p-1.5 bg-tertiary/10 rounded-lg group-hover:scale-110 transition-transform" data-icon="psychology">psychology</span>
        </div>
        <div class="mt-3 flex items-baseline gap-2">
          <span class="font-headline-xl text-headline-xl font-bold text-tertiary tracking-tight group-hover:drop-shadow-[0_0_12px_rgba(123,208,255,0.4)]">
            ${player.completedCodeIq ? player.completedCodeIq.length * 10 : 0}
          </span>
          <span class="font-label-sm text-label-sm text-outline">${player.completedCodeIq && player.completedCodeIq.length > 0 ? 'ranked' : 'unranked'}</span>
        </div>
      </div>

      <!-- Stat 4: Coins Balance -->
      <div class="bg-surface-container-low border border-outline-variant rounded-xl p-4 sm:p-5 flex flex-col justify-between hover:border-secondary-container/50 transition-all duration-200 group">
        <div class="flex items-center justify-between">
          <span class="font-label-md text-label-md text-on-surface-variant uppercase tracking-wider font-semibold">Coins Balance</span>
          <span class="material-symbols-outlined text-secondary text-xl symbol-fill p-1.5 bg-secondary-container/10 rounded-lg group-hover:scale-110 transition-transform" data-icon="token">token</span>
        </div>
        <div class="mt-3 flex items-baseline gap-2">
          <span class="font-headline-xl text-headline-xl font-bold text-secondary tracking-tight">
            ${player.coins}
          </span>
          <span class="font-label-sm text-label-sm text-outline">bytes</span>
        </div>
      </div>
    </section>

    <!-- 3. CORE LEARNING MODULES SECTION -->
    <section class="flex flex-col gap-4">
      <div class="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h2 class="font-headline-md text-headline-md font-bold text-on-surface flex items-center gap-2">
            <span>Core Learning Modules</span>
            <span class="text-xs bg-surface-container-high px-2 py-0.5 rounded font-label-sm text-on-surface-variant">${zones.length} Zones</span>
          </h2>
          <p class="font-body-sm text-body-sm text-outline mt-0.5">Surgical debugging challenges, language mastery, and live runtime diagnostics.</p>
        </div>
        <!-- Filter/State indicators -->
        <div class="hidden sm:flex items-center gap-2 bg-surface-container-lowest p-1 rounded border border-outline-variant font-label-sm text-label-sm">
          <button class="bg-surface-container-high text-primary px-2.5 py-1 rounded">All Modules</button>
          <button class="text-on-surface-variant hover:text-on-surface px-2.5 py-1 cursor-pointer" onclick="window.location.hash='#/map'">In Progress</button>
        </div>
      </div>

      <!-- Modules Bento Grid (Row 1: 3 columns, Row 2: 2 columns matching Image 3) -->
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4">
        <!-- Module 1: Bug Hunt -->
        <article class="lg:col-span-2 bg-surface-container-low border border-outline-variant rounded-xl p-5 flex flex-col justify-between hover:border-primary transition-all duration-200 group relative overflow-hidden">
          <div class="absolute -right-12 -top-12 w-28 h-28 bg-primary/5 rounded-full pointer-events-none group-hover:scale-150 transition-transform"></div>
          <div>
            <div class="flex items-start justify-between gap-3">
              <div class="w-10 h-10 rounded-lg bg-surface-container border border-outline-variant flex items-center justify-center text-primary group-hover:border-primary transition-colors">
                <span class="material-symbols-outlined text-2xl" data-icon="pest_control">pest_control</span>
              </div>
              <span class="bg-primary/10 text-primary border border-primary/30 font-label-sm text-label-sm px-2 py-0.5 rounded font-semibold">
                Zone Active
              </span>
            </div>
            <h3 class="font-headline-md text-headline-md text-on-surface font-semibold mt-4 group-hover:text-primary transition-colors">
              Module 1 — Bug Hunt
            </h3>
            <p class="font-body-sm text-body-sm text-on-surface-variant mt-2 leading-relaxed">
              ${totalChallenges} broken C, C++, Java, and Python code challenges across ${zones.length} system zones. Fix compiler and logic bugs.
            </p>
          </div>
          <div class="mt-6 pt-4 border-t border-outline-variant/60 flex items-center justify-between">
            <span class="font-label-sm text-label-sm text-outline">${completedBugs} / ${totalChallenges} Solved</span>
            <a class="font-code-md text-code-md text-primary font-medium flex items-center gap-1.5 hover:gap-2.5 transition-all" href="#/map">
              <span>Enter Map (${completedBugs} solved)</span>
              <span class="material-symbols-outlined text-sm" data-icon="arrow_forward">arrow_forward</span>
            </a>
          </div>
        </article>

        <!-- Module 2: Learn the Basics -->
        <article class="lg:col-span-2 bg-surface-container-low border border-outline-variant rounded-xl p-5 flex flex-col justify-between hover:border-tertiary transition-all duration-200 group relative overflow-hidden">
          <div class="absolute -right-12 -top-12 w-28 h-28 bg-tertiary/5 rounded-full pointer-events-none group-hover:scale-150 transition-transform"></div>
          <div>
            <div class="flex items-start justify-between gap-3">
              <div class="w-10 h-10 rounded-lg bg-surface-container border border-outline-variant flex items-center justify-center text-tertiary group-hover:border-tertiary transition-colors">
                <span class="material-symbols-outlined text-2xl" data-icon="menu_book">menu_book</span>
              </div>
              <span class="bg-surface-container-high text-on-surface-variant border border-outline-variant font-label-sm text-label-sm px-2 py-0.5 rounded font-semibold">
                ${allLessons.length} Lessons
              </span>
            </div>
            <h3 class="font-headline-md text-headline-md text-on-surface font-semibold mt-4 group-hover:text-tertiary transition-colors">
              Module 2 — Learn the Basics
            </h3>
            <p class="font-body-sm text-body-sm text-on-surface-variant mt-2 leading-relaxed">
              ${allLessons.length} bite-sized lessons across C, C++, Java and Python, from variables to recursion, memory, exceptions and concurrency.
            </p>
          </div>
          <div class="mt-6 pt-4 border-t border-outline-variant/60 flex items-center justify-between">
            <span class="font-label-sm text-label-sm text-outline">${Math.round((completedLessons / (allLessons.length || 1)) * 100)}% Completed</span>
            <a class="font-code-md text-code-md text-tertiary font-medium flex items-center gap-1.5 hover:gap-2.5 transition-all" href="#/learn">
              <span>Start Lessons (${completedLessons}/${allLessons.length})</span>
              <span class="material-symbols-outlined text-sm" data-icon="arrow_forward">arrow_forward</span>
            </a>
          </div>
        </article>

        <!-- Module 3: Why Did It Fail? -->
        <article class="lg:col-span-2 bg-surface-container-low border border-outline-variant rounded-xl p-5 flex flex-col justify-between hover:border-error transition-all duration-200 group relative overflow-hidden">
          <div class="absolute -right-12 -top-12 w-28 h-28 bg-error/5 rounded-full pointer-events-none group-hover:scale-150 transition-transform"></div>
          <div>
            <div class="flex items-start justify-between gap-3">
              <div class="w-10 h-10 rounded-lg bg-surface-container border border-outline-variant flex items-center justify-center text-error group-hover:border-error transition-colors">
                <span class="material-symbols-outlined text-2xl" data-icon="warning">warning</span>
              </div>
              <span class="bg-surface-container-high text-on-surface-variant border border-outline-variant font-label-sm text-label-sm px-2 py-0.5 rounded font-semibold">
                Diagnostics
              </span>
            </div>
            <h3 class="font-headline-md text-headline-md text-on-surface font-semibold mt-4 group-hover:text-error transition-colors">
              Module 3 — Why Did It Fail?
            </h3>
            <p class="font-body-sm text-body-sm text-on-surface-variant mt-2 leading-relaxed">
              Error Academy & root cause analysis. Explore syntax, segmentation faults, and dangerous linker traps.
            </p>
          </div>
          <div class="mt-6 pt-4 border-t border-outline-variant/60 flex items-center justify-between">
            <span class="font-label-sm text-label-sm text-outline">Root-Cause Lab</span>
            <a class="font-code-md text-code-md text-error font-medium flex items-center gap-1.5 hover:gap-2.5 transition-all" href="#/errors">
              <span>Explore Errors</span>
              <span class="material-symbols-outlined text-sm" data-icon="arrow_forward">arrow_forward</span>
            </a>
          </div>
        </article>

        <!-- Module 4: Code IQ Arena (Row 2, 3 cols wide) -->
        <article class="lg:col-span-3 bg-surface-container-low border border-outline-variant rounded-xl p-5 flex flex-col justify-between hover:border-secondary transition-all duration-200 group relative overflow-hidden">
          <div class="absolute -right-12 -top-12 w-28 h-28 bg-secondary/5 rounded-full pointer-events-none group-hover:scale-150 transition-transform"></div>
          <div>
            <div class="flex items-start justify-between gap-3">
              <div class="w-10 h-10 rounded-lg bg-surface-container border border-outline-variant flex items-center justify-center text-secondary group-hover:border-secondary transition-colors">
                <span class="material-symbols-outlined text-2xl" data-icon="psychology">psychology</span>
              </div>
              <span class="bg-secondary/10 text-secondary border border-secondary/30 font-label-sm text-label-sm px-2 py-0.5 rounded font-semibold">
                Rapid-Fire
              </span>
            </div>
            <h3 class="font-headline-md text-headline-md text-on-surface font-semibold mt-4 group-hover:text-secondary transition-colors">
              Module 4 — Code IQ Arena
            </h3>
            <p class="font-body-sm text-body-sm text-on-surface-variant mt-2 leading-relaxed">
              Rapid-fire activities: predict terminal output, click the buggy line, and sequence runtime code blocks.
            </p>
          </div>
          <div class="mt-6 pt-4 border-t border-outline-variant/60 flex items-center justify-between">
            <span class="font-label-sm text-label-sm text-outline">${player.completedCodeIq ? player.completedCodeIq.length : 0} Drills Solved</span>
            <a class="font-code-md text-code-md text-secondary font-medium flex items-center gap-1.5 hover:gap-2.5 transition-all" href="#/codeiq">
              <span>Play Arena (${player.completedCodeIq ? player.completedCodeIq.length : 0} done)</span>
              <span class="material-symbols-outlined text-sm" data-icon="arrow_forward">arrow_forward</span>
            </a>
          </div>
        </article>

        <!-- Module 5: Boss Battles (Row 2, 3 cols wide) -->
        <article class="lg:col-span-3 bg-surface-container-low border border-outline-variant rounded-xl p-5 flex flex-col justify-between hover:border-error transition-all duration-200 group relative overflow-hidden">
          <div class="absolute -right-12 -top-12 w-28 h-28 bg-error/5 rounded-full pointer-events-none group-hover:scale-150 transition-transform"></div>
          <div>
            <div class="flex items-start justify-between gap-3">
              <div class="w-10 h-10 rounded-lg bg-surface-container border border-outline-variant flex items-center justify-center text-error group-hover:border-error transition-colors">
                <span class="material-symbols-outlined text-2xl" data-icon="crisis_alert">crisis_alert</span>
              </div>
              <div class="flex items-center gap-2">
                <span class="bg-error/15 text-error border border-error/30 font-label-sm text-label-sm px-2 py-0.5 rounded font-semibold uppercase tracking-wider">
                  HIGH STAKES
                </span>
                <span class="font-label-sm text-label-sm text-outline flex items-center gap-1">
                  <span class="material-symbols-outlined text-sm" data-icon="timer">timer</span> Countdown Timer
                </span>
              </div>
            </div>
            <h3 class="font-headline-md text-headline-md text-on-surface font-semibold mt-4 group-hover:text-error transition-colors">
              Module 5 — Boss Battles
            </h3>
            <p class="font-body-sm text-body-sm text-on-surface-variant mt-2 leading-relaxed">
              High-stakes multi-bug trials under countdown timer against corrupt system demons. Test your compiler intuition under pressure.
            </p>
          </div>
          <div class="mt-6 pt-4 border-t border-outline-variant/60 flex items-center justify-between">
            <span class="font-label-sm text-label-sm text-outline flex items-center gap-1">
              <span class="material-symbols-outlined text-sm">lock</span> Available for Level 1 Hunters
            </span>
            <a class="font-code-md text-code-md text-primary font-medium flex items-center gap-1.5 hover:gap-2.5 transition-all" href="#/boss">
              <span>Challenge Bosses</span>
              <span class="material-symbols-outlined text-sm" data-icon="arrow_forward">arrow_forward</span>
            </a>
          </div>
        </article>
      </div>
    </section>
  </div>
  `;
}

export function init(params) {}
export function cleanup() {}
