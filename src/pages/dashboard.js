// dashboard.js — hunt:://debug Dashboard (Cyber Minimalist Layout)
import { getPlayer, getPlayerStats } from '../game/player.js';
import { getAuthUser } from '../game/auth.js';
import { getLevelFromXP } from '../game/xp.js';
import { getStreakInfo } from '../game/streaks.js';
import { getUnlockedAchievements } from '../game/achievements.js';
import { getZones, getZoneProgress } from '../data/zones.js';
import { getAllChallenges } from '../data/challenges.js';
import { getAllLessons } from '../data/lessons.js';
import { allInterviewItems, COMPANIES } from '../data/interview-vault.js';
import { getAllCodeIqItems } from '../data/codeiq-data.js';
import { getAllErrors } from '../data/errors-data.js';
import { bossBattles } from '../data/boss-data.js';
import { TRACKS, getTrack, setTrack, trackLabel, countFor } from '../utils/track.js';
import { getCurrentMission } from '../game/engine.js';
import { navigate } from '../router.js';
import { formatNumber, escapeHtml } from '../utils/helpers.js';
import { getReviewMistakes, syncMistakesFromServer, REVIEW_THRESHOLD } from '../game/feedback.js';
import { MODULE_BY_ID, LANGUAGE_LABEL } from '../data/catalog.js';
import { apiActiveContests } from '../utils/api.js';

/** "Active Campus Event — Join Now": public contests, only while they are live (the server also filters by time). */
function contestBannerHtml(contests) {
  const live = (contests || []).filter(c => Date.parse(c.starts_at) <= Date.now() && Date.parse(c.ends_at) >= Date.now());
  if (!live.length) return '';
  return live.map(c => `
    <a class="event-banner" href="#/contest/${encodeURIComponent(c.slug)}">
      <span class="event-dot" aria-hidden="true"></span>
      <span class="event-text"><strong>Active Campus Event — Join Now</strong><span>${escapeHtml(c.title)} · ends ${escapeHtml(new Date(c.ends_at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }))}</span></span>
      <span class="event-go">Join →</span>
    </a>`).join('');
}

let showMistakes = false;

/** "Review Mistakes": every question answered wrong REVIEW_THRESHOLD+ times, with a link to practise it again. */
function mistakesPanelHtml() {
  const list = getReviewMistakes();
  if (!showMistakes) return '';
  if (!list.length) {
    return `<div class="rm-panel"><p class="rm-empty">Nothing to review yet. Any question you get wrong ${REVIEW_THRESHOLD} or more times is bookmarked here automatically, so you can come back to your weak spots.</p></div>`;
  }
  return `<div class="rm-panel"><ul class="rm-list">${list.slice(0, 30).map(m => {
    const item = m.item;
    const mod = MODULE_BY_ID[m.module] || MODULE_BY_ID[item && item.module] || { label: m.module, n: '' };
    const route = (item && item.route) || (mod.route || '#/dashboard');
    return `<li class="rm-item">
      <div class="rm-main">
        <a class="rm-title" href="${escapeHtml(route)}">${escapeHtml((item && item.title) || m.title || m.id)}</a>
        <span class="rm-meta">${escapeHtml(mod.n ? `${mod.n}. ${mod.label}` : mod.label)}${m.language ? ` · ${escapeHtml(LANGUAGE_LABEL[m.language] || m.language)}` : ''} · ${m.fails} wrong${m.solves ? ' · since solved' : ''}</span>
      </div>
      <a class="rm-go" href="${escapeHtml(route)}">Practise again</a>
    </li>`;
  }).join('')}</ul></div>`;
}

function reviewPillHtml() {
  const n = getReviewMistakes().length;
  return `<button type="button" class="rm-pill${showMistakes ? ' is-on' : ''}" id="review-mistakes-pill" aria-expanded="${showMistakes}" aria-controls="review-mistakes-slot">📌 Review Mistakes <span class="rm-count">${n}</span></button>`;
}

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
  const track = getTrack();
  const trackName = trackLabel(track);
  const langPhrase = track === 'all' ? 'C, C++, Java, and Python' : trackName;
  const allChallenges = getAllChallenges();
  const bugStat = countFor(allChallenges, player.completedMissions, track);
  const iqStat = countFor(getAllCodeIqItems(), player.completedCodeIq, track);
  const bossStat = countFor(bossBattles, player.completedBosses, track);
  const vaultStat = countFor(allInterviewItems, player.completedInterviews, track);
  const errorTotal = track === 'all' ? getAllErrors().length : getAllErrors().filter(e => e.language === track).length;
  const vaultTotal = vaultStat.total;
  const vaultDone = vaultStat.done;
  const vaultPct = Math.round((vaultDone / (vaultTotal || 1)) * 100);
  const TRACK_BADGES = { all: 'All', c: 'C', cpp: 'C++', java: 'Java', python: 'Py' };
  const trackCards = TRACKS.map(t => {
    const st = countFor(allChallenges, player.completedMissions, t.id);
    const pct = Math.round((st.done / (st.total || 1)) * 100);
    const active = t.id === track;
    return `<button type="button" class="track-card${active ? ' is-active' : ''}" data-track="${t.id}" aria-pressed="${active}">
        <span class="track-card-top">
          <span class="track-card-badge" aria-hidden="true">${escapeHtml(TRACK_BADGES[t.id] || t.label)}</span>
          ${active ? '<span class="track-card-check material-symbols-outlined" aria-hidden="true">check_circle</span>' : ''}
        </span>
        <span class="track-card-name">${escapeHtml(t.label)}</span>
        <span class="track-card-count"><strong>${st.done}</strong>/${st.total} solved</span>
        <span class="track-card-bar" aria-hidden="true"><span style="width:${pct}%"></span></span>
      </button>`;
  }).join('');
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
    <!-- 0. LANGUAGE TRACK SELECTOR -->
    <div id="contest-banner-slot"></div>
    <section class="track-panel" aria-label="Language track">
      <style>
        .track-panel { display: flex; flex-direction: column; gap: 0.85rem; }
        .track-panel-title { margin: 0; font-size: 1.05rem; font-weight: 700; color: var(--text-heading, var(--text-primary)); }
        .track-panel-sub { margin: 0.15rem 0 0; font-size: 0.85rem; color: var(--text-secondary); }
        .track-cards { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 0.75rem; }
        @media (max-width: 900px) { .track-cards { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
        @media (max-width: 560px) { .track-cards { grid-template-columns: repeat(2, minmax(0, 1fr)); } .track-cards > :first-child { grid-column: 1 / -1; } }
        .track-card { display: flex; flex-direction: column; align-items: stretch; gap: 0.45rem; padding: 0.85rem 0.9rem 0.9rem; text-align: left; font: inherit; color: var(--text-primary); background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 0.75rem; cursor: pointer; transition: border-color .15s ease, background-color .15s ease, box-shadow .15s ease; }
        .track-card:hover { border-color: color-mix(in srgb, var(--accent-brand) 55%, var(--border-color)); }
        .track-card:focus-visible { outline: 2px solid var(--accent-brand); outline-offset: 2px; }
        .track-card-top { display: flex; align-items: center; justify-content: space-between; min-height: 1.9rem; }
        .track-card-badge { display: inline-flex; align-items: center; justify-content: center; min-width: 2.1rem; height: 1.9rem; padding: 0 0.45rem; border-radius: 0.45rem; font-family: var(--font-code, monospace); font-size: 0.78rem; font-weight: 700; color: var(--text-secondary); background: var(--bg-tertiary); border: 1px solid var(--border-color); }
        .track-card-check { font-size: 1.15rem; color: var(--accent-brand); }
        .track-card-name { font-weight: 700; font-size: 0.95rem; color: var(--text-heading, var(--text-primary)); }
        .track-card-count { font-size: 0.8rem; color: var(--text-secondary); font-variant-numeric: tabular-nums; }
        .track-card-count strong { color: var(--text-primary); font-weight: 700; }
        .track-card-bar { display: block; height: 4px; border-radius: 999px; background: rgb(var(--ink) / calc(0.07 * var(--ink-k))); overflow: hidden; }
        .track-card-bar > span { display: block; height: 100%; min-width: 0; border-radius: inherit; background: var(--accent-brand); }
        .track-card.is-active { border-color: var(--accent-brand); box-shadow: inset 0 0 0 1px var(--accent-brand); background: color-mix(in srgb, var(--accent-brand) 7%, var(--bg-card)); }
        .event-banner { display: flex; align-items: center; gap: 0.8rem; padding: 0.85rem 1.1rem; margin-bottom: 1rem; border-radius: 0.9rem; border: 1px solid var(--accent-brand); background: color-mix(in srgb, var(--accent-brand) 9%, var(--bg-card)); color: var(--text-heading); text-decoration: none; }
        .event-banner:hover { background: color-mix(in srgb, var(--accent-brand) 14%, var(--bg-card)); }
        .event-dot { flex: none; width: 0.65rem; height: 0.65rem; border-radius: 50%; background: var(--accent-brand); box-shadow: 0 0 0 4px color-mix(in srgb, var(--accent-brand) 25%, transparent); animation: eventPulse 1.4s ease-in-out infinite; }
        .event-text { display: flex; flex-direction: column; gap: 0.1rem; min-width: 0; flex: 1; }
        .event-text span { font-size: 0.85rem; color: var(--text-secondary); overflow-wrap: anywhere; }
        .event-go { flex: none; font-weight: 800; color: var(--accent-brand); }
        @keyframes eventPulse { 50% { opacity: 0.4; } }
        @media (prefers-reduced-motion: reduce) { .event-dot { animation: none; } }
        .rm-head { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 0.6rem 1rem; }
        .rm-pill { display: inline-flex; align-items: center; gap: 0.45rem; min-height: 2.4rem; padding: 0.3rem 0.9rem; border-radius: 999px; border: 1px solid var(--border-color); background: var(--bg-card); color: var(--text-primary); font: inherit; font-size: 0.85rem; font-weight: 700; cursor: pointer; }
        .rm-pill:hover, .rm-pill.is-on { border-color: var(--accent-brand); }
        .rm-pill.is-on { background: color-mix(in srgb, var(--accent-brand) 8%, var(--bg-card)); }
        .rm-count { min-width: 1.4rem; padding: 0 0.4rem; border-radius: 999px; background: rgba(var(--danger-rgb), 0.16); color: var(--text-heading); font-size: 0.75rem; text-align: center; }
        .rm-panel { margin-top: 0.9rem; border: 1px solid var(--border-color); border-radius: 0.8rem; background: var(--bg-card); }
        .rm-empty { margin: 0; padding: 1rem; color: var(--text-secondary); font-size: 0.88rem; line-height: 1.5; }
        .rm-list { list-style: none; margin: 0; padding: 0; }
        .rm-item { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; padding: 0.7rem 1rem; border-top: 1px solid var(--border-color); }
        .rm-item:first-child { border-top: none; }
        .rm-main { display: flex; flex-direction: column; gap: 0.15rem; min-width: 0; }
        .rm-title { color: var(--text-heading); font-weight: 700; text-decoration: none; overflow-wrap: anywhere; }
        .rm-title:hover { text-decoration: underline; }
        .rm-meta { font-size: 0.78rem; color: var(--text-muted); }
        .rm-go { flex: none; padding: 0.35rem 0.8rem; border-radius: 999px; border: 1px solid var(--accent-brand); color: var(--text-heading); font-size: 0.8rem; font-weight: 700; text-decoration: none; white-space: nowrap; }
        .track-card.is-active .track-card-badge { color: var(--on-brand); background: var(--accent-brand); border-color: var(--accent-brand); }
      </style>
      <div class="rm-head">
        <div>
          <h2 class="track-panel-title">Choose your language</h2>
          <p class="track-panel-sub">Counts show Bug Hunt missions solved. Your choice carries into every module.</p>
        </div>
        <span id="review-mistakes-pill-slot">${reviewPillHtml()}</span>
      </div>
      <div class="track-cards" role="group" aria-label="Language">${trackCards}</div>
      <div id="review-mistakes-slot">${mistakesPanelHtml()}</div>
    </section>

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
            <span>Your learning path</span>
            <span class="text-xs bg-surface-container-high px-2 py-0.5 rounded font-label-sm text-on-surface-variant">${zones.length} Zones</span>
          </h2>
          <p class="font-body-sm text-body-sm text-outline mt-0.5">Six steps, in order: learn the basics, practise debugging, understand the failure, train with drills, fight a boss, then prepare for interviews.${track === 'all' ? '' : ` Showing the ${escapeHtml(trackName)} track.`}</p>
        </div>
      </div>

      <!-- Modules Bento Grid (Row 1: 3 columns, Row 2: 2 columns matching Image 3) -->
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4">
        <!-- Step 1: Learn Basics -->
        <article data-mod="learn" class="dash-mod lg:col-span-2 bg-surface-container-low border border-outline-variant rounded-xl p-5 flex flex-col justify-between hover:border-tertiary transition-all duration-200 group relative overflow-hidden">
          <div class="dash-mod-orb absolute -right-12 -top-12 w-28 h-28 bg-tertiary/5 rounded-full pointer-events-none group-hover:scale-150 transition-transform"></div>
          <div>
            <div class="flex items-start justify-between gap-3">
              <div class="dash-mod-icon w-10 h-10 rounded-lg bg-surface-container border border-outline-variant flex items-center justify-center text-tertiary group-hover:border-tertiary transition-colors">
                <span class="material-symbols-outlined text-2xl" data-icon="menu_book">menu_book</span>
              </div>
              <span class="bg-surface-container-high text-on-surface-variant border border-outline-variant font-label-sm text-label-sm px-2 py-0.5 rounded font-semibold">
                ${allLessons.length} Lessons
              </span>
            </div>
            <h3 class="font-headline-md text-headline-md text-on-surface font-semibold mt-4 group-hover:text-tertiary transition-colors">
              1. Learn Basics
            </h3>
            <p class="font-body-sm text-body-sm text-on-surface-variant mt-2 leading-relaxed">
              ${allLessons.length} bite-sized lessons across C, C++, Java and Python, from variables to recursion, memory, exceptions and concurrency.
            </p>
          </div>
          <div class="mt-6 pt-4 border-t border-outline-variant/60 flex items-center justify-between">
            <span class="font-label-sm text-label-sm text-outline">${Math.round((completedLessons / (allLessons.length || 1)) * 100)}% Completed</span>
            <a class="dash-mod-cta font-code-md text-code-md text-tertiary font-medium flex items-center gap-1.5 hover:gap-2.5 transition-all" href="#/learn">
              <span>Start Lessons (${completedLessons}/${allLessons.length})</span>
              <span class="material-symbols-outlined text-sm" data-icon="arrow_forward">arrow_forward</span>
            </a>
          </div>
        </article>

        <!-- Step 2: Practice Debugging -->
        <article data-mod="hunt" class="dash-mod lg:col-span-2 bg-surface-container-low border border-outline-variant rounded-xl p-5 flex flex-col justify-between hover:border-primary transition-all duration-200 group relative overflow-hidden">
          <div class="dash-mod-orb absolute -right-12 -top-12 w-28 h-28 bg-primary/5 rounded-full pointer-events-none group-hover:scale-150 transition-transform"></div>
          <div>
            <div class="flex items-start justify-between gap-3">
              <div class="dash-mod-icon w-10 h-10 rounded-lg bg-surface-container border border-outline-variant flex items-center justify-center text-primary group-hover:border-primary transition-colors">
                <span class="material-symbols-outlined text-2xl" data-icon="pest_control">pest_control</span>
              </div>
              <span class="bg-primary/10 text-primary border border-primary/30 font-label-sm text-label-sm px-2 py-0.5 rounded font-semibold">
                Zone Active
              </span>
            </div>
            <h3 class="font-headline-md text-headline-md text-on-surface font-semibold mt-4 group-hover:text-primary transition-colors">
              2. Practice Debugging (Bug Hunt)
            </h3>
            <p class="font-body-sm text-body-sm text-on-surface-variant mt-2 leading-relaxed">
              ${bugStat.total} broken ${langPhrase} code challenges across ${zones.length} system zones. Fix compiler and logic bugs.
            </p>
          </div>
          <div class="mt-6 pt-4 border-t border-outline-variant/60 flex items-center justify-between">
            <span class="font-label-sm text-label-sm text-outline">${bugStat.done} / ${bugStat.total} Solved</span>
            <a class="dash-mod-cta font-code-md text-code-md text-primary font-medium flex items-center gap-1.5 hover:gap-2.5 transition-all" href="#/map">
              <span>Enter Map</span>
              <span class="material-symbols-outlined text-sm" data-icon="arrow_forward">arrow_forward</span>
            </a>
          </div>
        </article>

        <!-- Step 3: Why Did It Fail? -->
        <article data-mod="errors" class="dash-mod lg:col-span-2 bg-surface-container-low border border-outline-variant rounded-xl p-5 flex flex-col justify-between hover:border-error transition-all duration-200 group relative overflow-hidden">
          <div class="dash-mod-orb absolute -right-12 -top-12 w-28 h-28 bg-error/5 rounded-full pointer-events-none group-hover:scale-150 transition-transform"></div>
          <div>
            <div class="flex items-start justify-between gap-3">
              <div class="dash-mod-icon w-10 h-10 rounded-lg bg-surface-container border border-outline-variant flex items-center justify-center text-error group-hover:border-error transition-colors">
                <span class="material-symbols-outlined text-2xl" data-icon="warning">warning</span>
              </div>
              <span class="bg-surface-container-high text-on-surface-variant border border-outline-variant font-label-sm text-label-sm px-2 py-0.5 rounded font-semibold">
                Diagnostics
              </span>
            </div>
            <h3 class="font-headline-md text-headline-md text-on-surface font-semibold mt-4 group-hover:text-error transition-colors">
              3. Why Did It Fail?
            </h3>
            <p class="font-body-sm text-body-sm text-on-surface-variant mt-2 leading-relaxed">
              ${errorTotal} error write-ups for ${langPhrase}: why the compiler or runtime rejected the code, with the broken and fixed version side by side.
            </p>
          </div>
          <div class="mt-6 pt-4 border-t border-outline-variant/60 flex items-center justify-between">
            <span class="font-label-sm text-label-sm text-outline">${errorTotal} Errors Explained</span>
            <a class="dash-mod-cta font-code-md text-code-md text-error font-medium flex items-center gap-1.5 hover:gap-2.5 transition-all" href="#/errors">
              <span>Explore Errors</span>
              <span class="material-symbols-outlined text-sm" data-icon="arrow_forward">arrow_forward</span>
            </a>
          </div>
        </article>

        <!-- Step 4: CodeIQ Arena -->
        <article data-mod="codeiq" class="dash-mod lg:col-span-3 bg-surface-container-low border border-outline-variant rounded-xl p-5 flex flex-col justify-between hover:border-secondary transition-all duration-200 group relative overflow-hidden">
          <div class="dash-mod-orb absolute -right-12 -top-12 w-28 h-28 bg-secondary/5 rounded-full pointer-events-none group-hover:scale-150 transition-transform"></div>
          <div>
            <div class="flex items-start justify-between gap-3">
              <div class="dash-mod-icon w-10 h-10 rounded-lg bg-surface-container border border-outline-variant flex items-center justify-center text-secondary group-hover:border-secondary transition-colors">
                <span class="material-symbols-outlined text-2xl" data-icon="psychology">psychology</span>
              </div>
              <span class="bg-secondary/10 text-secondary border border-secondary/30 font-label-sm text-label-sm px-2 py-0.5 rounded font-semibold">
                Rapid-Fire
              </span>
            </div>
            <h3 class="font-headline-md text-headline-md text-on-surface font-semibold mt-4 group-hover:text-secondary transition-colors">
              4. CodeIQ Arena
            </h3>
            <p class="font-body-sm text-body-sm text-on-surface-variant mt-2 leading-relaxed">
              Rapid-fire activities: predict terminal output, click the buggy line, and sequence runtime code blocks.
            </p>
          </div>
          <div class="mt-6 pt-4 border-t border-outline-variant/60 flex items-center justify-between">
            <span class="font-label-sm text-label-sm text-outline">${iqStat.done} / ${iqStat.total} Drills Solved</span>
            <a class="dash-mod-cta font-code-md text-code-md text-secondary font-medium flex items-center gap-1.5 hover:gap-2.5 transition-all" href="#/codeiq">
              <span>Play Arena</span>
              <span class="material-symbols-outlined text-sm" data-icon="arrow_forward">arrow_forward</span>
            </a>
          </div>
        </article>

        <!-- Step 5: Boss Battles -->
        <article data-mod="boss" class="dash-mod lg:col-span-3 bg-surface-container-low border border-outline-variant rounded-xl p-5 flex flex-col justify-between hover:border-error transition-all duration-200 group relative overflow-hidden">
          <div class="dash-mod-orb absolute -right-12 -top-12 w-28 h-28 bg-error/5 rounded-full pointer-events-none group-hover:scale-150 transition-transform"></div>
          <div>
            <div class="flex items-start justify-between gap-3">
              <div class="dash-mod-icon w-10 h-10 rounded-lg bg-surface-container border border-outline-variant flex items-center justify-center text-error group-hover:border-error transition-colors">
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
              5. Boss Battles
            </h3>
            <p class="font-body-sm text-body-sm text-on-surface-variant mt-2 leading-relaxed">
              High-stakes multi-bug trials under countdown timer against corrupt system demons. Test your compiler intuition under pressure.
            </p>
          </div>
          <div class="mt-6 pt-4 border-t border-outline-variant/60 flex items-center justify-between">
            <span class="font-label-sm text-label-sm text-outline flex items-center gap-1">
              <span class="material-symbols-outlined text-sm">lock</span> ${bossStat.done} / ${bossStat.total} Bosses Defeated
            </span>
            <a class="dash-mod-cta font-code-md text-code-md text-primary font-medium flex items-center gap-1.5 hover:gap-2.5 transition-all" href="#/boss">
              <span>Challenge Bosses</span>
              <span class="material-symbols-outlined text-sm" data-icon="arrow_forward">arrow_forward</span>
            </a>
          </div>
        </article>

        <!-- Step 6: Interview Vault (featured, full width) -->
        <article class="dash-vault dash-mod md:col-span-2 lg:col-span-6" style="grid-column: 1 / -1;" data-module="interview-vault" data-mod="interview-vault">
          <style>
            .dash-vault { position: relative; overflow: hidden; border-radius: 0.75rem; padding: 1.5rem 1.75rem; border: 1px solid rgba(var(--rgb-22c55e), 0.45);
              background: linear-gradient(120deg, rgba(var(--rgb-22c55e), 0.10), transparent 60%), var(--bg-card);
              box-shadow: 0 0 0 1px rgba(var(--rgb-22c55e), 0.06), 0 10px 30px -18px rgba(var(--rgb-22c55e), 0.5); transition: border-color .2s ease, box-shadow .2s ease; }
            .dash-vault:hover { border-color: var(--bd-22c55e); box-shadow: 0 0 0 1px rgba(var(--rgb-22c55e), 0.25), 0 14px 36px -16px rgba(var(--rgb-22c55e), 0.6); }
            .dash-vault::before { content: ''; position: absolute; right: -60px; top: -60px; width: 220px; height: 220px; border-radius: 50%; background: rgba(var(--rgb-22c55e), 0.07); pointer-events: none; }
            .dash-vault-inner { position: relative; display: flex; flex-wrap: wrap; align-items: center; gap: 1.25rem 2rem; justify-content: space-between; }
            .dash-vault-main { flex: 1 1 380px; min-width: 0; }
            .dash-vault-head { display: flex; align-items: center; flex-wrap: wrap; gap: 0.75rem; }
            .dash-vault-icon { width: 2.5rem; height: 2.5rem; border-radius: 0.5rem; display: flex; align-items: center; justify-content: center; color: var(--tx-22c55e); background: rgba(var(--rgb-22c55e), 0.1); border: 1px solid rgba(var(--rgb-22c55e), 0.4); }
            .dash-vault-badge { font-size: 0.72rem; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; padding: 0.15rem 0.6rem; border-radius: 0.3rem; color: var(--on-brand); background: var(--bg-22c55e); }
            .dash-vault h3 { margin: 0.9rem 0 0; color: var(--text-primary); font-weight: 700; }
            .dash-vault p { margin: 0.5rem 0 0; line-height: 1.55; }
            .dash-vault-companies { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem 0.5rem; margin-top: 0.9rem; font-size: 0.8rem; font-weight: 600; }
            .dash-vault-companies .dot { color: var(--tx-475569); }
            .dash-vault-company { display: inline-flex; align-items: center; gap: 0.35rem; }
            .dash-vault-company i { width: 0.5rem; height: 0.5rem; border-radius: 50%; display: inline-block; }
            .dash-vault-side { flex: 0 1 300px; min-width: 240px; display: flex; flex-direction: column; gap: 0.9rem; }
            .dash-vault-count { display: flex; align-items: baseline; justify-content: space-between; gap: 0.75rem; }
            .dash-vault-count strong { font-size: 1.6rem; color: var(--tx-22c55e); font-variant-numeric: tabular-nums; }
            .dash-vault-bar { height: 0.45rem; border-radius: 999px; background: rgba(var(--rgb-94a3b8), 0.18); overflow: hidden; }
            .dash-vault-bar span { display: block; height: 100%; background: var(--bg-22c55e); border-radius: 999px; }
            .dash-vault-cta { display: inline-flex; align-items: center; justify-content: center; gap: 0.5rem; padding: 0.7rem 1.1rem; border-radius: 0.5rem; background: var(--bg-22c55e); color: var(--on-brand); font-weight: 700; text-decoration: none; transition: background .15s ease, transform .1s ease; }
            .dash-vault-cta:hover { background: var(--bg-4ade80); }
            .dash-vault-cta:active { transform: scale(0.98); }
          </style>
          <div class="dash-vault-inner">
            <div class="dash-vault-main">
              <div class="dash-vault-head">
                <div class="dash-vault-icon"><span class="material-symbols-outlined text-2xl" data-icon="work">work</span></div>
                <span class="dash-vault-badge">Interview Prep</span>
                <span class="font-label-sm text-label-sm text-outline">Fresher &amp; Experienced tracks</span>
              </div>
              <h3 class="font-headline-md text-headline-md">6. Interview Vault</h3>
              <p class="font-body-sm text-body-sm text-on-surface-variant">
                ${vaultTotal} company-style ${track === 'all' ? '' : trackName + ' '}questions: rapid complexity and viva flashcards, plus real multi-line debugging rounds on binary search, overflow, dangling pointers and more.
              </p>
              <div class="dash-vault-companies" aria-label="Interview patterns from these companies">
                ${COMPANIES.map(c => `<span class="dash-vault-company" style="color:${c.color}"><i style="background:${c.color}"></i>${escapeHtml(c.label)}</span>`).join('<span class="dot">•</span>')}
              </div>
            </div>
            <div class="dash-vault-side">
              <div class="dash-vault-count">
                <span class="font-label-sm text-label-sm text-outline">Interview progress</span>
                <span><strong>${vaultDone}</strong><span class="font-label-sm text-label-sm text-outline"> / ${vaultTotal} solved</span></span>
              </div>
              <div class="dash-vault-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${vaultTotal}" aria-valuenow="${vaultDone}" aria-label="Interview Vault progress"><span style="width:${vaultPct}%"></span></div>
              <a class="dash-vault-cta" href="#/interviews">
                <span>Enter Interview Vault</span>
                <span aria-hidden="true">→</span>
              </a>
            </div>
          </div>
        </article>
      </div>
    </section>
  </div>
  `;
}

function paintMistakes() {
  const pill = document.getElementById('review-mistakes-pill-slot');
  const slot = document.getElementById('review-mistakes-slot');
  if (pill) pill.innerHTML = reviewPillHtml();
  if (slot) slot.innerHTML = mistakesPanelHtml();
}

export function init(params) {
  document.getElementById('review-mistakes-pill-slot')?.addEventListener('click', (e) => {
    if (!e.target.closest('#review-mistakes-pill')) return;
    showMistakes = !showMistakes;
    paintMistakes();
  });
  syncMistakesFromServer().then(changed => { if (changed) paintMistakes(); }).catch(() => {});
  apiActiveContests().then(res => {
    const slot = document.getElementById('contest-banner-slot');
    if (slot && res.ok) slot.innerHTML = contestBannerHtml(res.contests);
  }).catch(() => {});
  document.querySelectorAll('[data-track]').forEach(btn => {
    btn.addEventListener('click', () => {
      setTrack(btn.getAttribute('data-track'));
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
  });
}
export function cleanup() {}
