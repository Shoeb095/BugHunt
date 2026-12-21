// dashboard.js: the signed-in home. Player card, language picker and the six-step path.
import { getPlayer, getPlayerStats } from '../game/player.js';
import { getAuthUser } from '../game/auth.js';
import { getLevelFromXP } from '../game/xp.js';
import { getStreakInfo } from '../game/streaks.js';
import { getZones } from '../data/zones.js';
import { getAllChallenges } from '../data/challenges.js';
import { getAllLessons } from '../data/lessons.js';
import { allInterviewItems, COMPANIES } from '../data/interview-vault.js';
import { getAllCodeIqItems } from '../data/codeiq-data.js';
import { getAllErrors } from '../data/errors-data.js';
import { bossBattles } from '../data/boss-data.js';
import { TRACKS, getTrack, setTrack, trackLabel, countFor } from '../utils/track.js';
import { icon, brand, langIcon, MODULE_ICONS } from '../utils/icons.js';
import { navigate } from '../router.js';
import { formatNumber, escapeHtml } from '../utils/helpers.js';
import { getReviewMistakes, syncMistakesFromServer, REVIEW_THRESHOLD } from '../game/feedback.js';
import { MODULE_BY_ID, LANGUAGE_LABEL } from '../data/catalog.js';
import { getCachedActiveContests } from '../utils/api.js';
import { buildGoogleCalendarUrl } from '../utils/calendar.js';
import { adaptiveBannerHtml, adaptiveBannerCss } from '../game/adaptive.js';
import { bindSmartPracticeButtons } from '../game/smart-practice.js';

/** Public contest banners: live contests (join + calendar) and upcoming contests (open + calendar). */
function contestBannerHtml(contests, upcoming = []) {
  const now = Date.now();
  const live = (contests || []).filter(c => Date.parse(c.starts_at) <= now && Date.parse(c.ends_at) >= now);
  const nextUp = (upcoming || []).filter(c => Date.parse(c.starts_at) > now && Date.parse(c.ends_at) >= now);
  if (!live.length && !nextUp.length) return '';

  const renderCard = (c, isLive) => {
    const timeLabel = isLive
      ? `Live now \u00B7 Ends ${new Date(c.ends_at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}`
      : `Upcoming \u00B7 Starts ${new Date(c.starts_at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}`;
    const calUrl = buildGoogleCalendarUrl(c);
    return `
      <div class="event-banner${isLive ? '' : ' is-upcoming'}">
        <span class="event-dot${isLive ? '' : ' is-upcoming'}" aria-hidden="true"></span>
        <div class="event-text">
          <strong>${escapeHtml(c.title)}</strong>
          <span>${escapeHtml(timeLabel)}</span>
        </div>
        <div class="event-actions">
          <a class="event-cal" href="${escapeHtml(calUrl)}" target="_blank" rel="noopener noreferrer">${icon('calendar', { size: 14, stroke: 2 })}<span>Add to Google Calendar</span></a>
          <a class="event-go" href="#/contest/${encodeURIComponent(c.slug)}">${isLive ? 'Join' : 'View'} ${icon('arrow-right', { size: 15, stroke: 2 })}</a>
        </div>
      </div>`;
  };

  return live.map(c => renderCard(c, true)).join('') + nextUp.map(c => renderCard(c, false)).join('');
}

let showMistakes = false;

/** "Review Mistakes": every question answered wrong REVIEW_THRESHOLD+ times, with a link to practise it again. */
function mistakesPanelHtml() {
  const list = getReviewMistakes();
  if (!showMistakes) return '';
  if (!list.length) {
    return `<div class="rm-panel"><p class="rm-empty">Nothing here yet. Questions you get wrong ${REVIEW_THRESHOLD} or more times show up here.</p></div>`;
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
  return `<button type="button" class="rm-pill${showMistakes ? ' is-on' : ''}" id="review-mistakes-pill" aria-expanded="${showMistakes}" aria-controls="review-mistakes-slot">${icon('history', { size: 16 })}Review mistakes <span class="rm-count">${n}</span></button>`;
}

export function render(params) {
  const player = getPlayer();
  if (!player) {
    setTimeout(() => navigate('/'), 0);
    return `<div class="p-8 text-center text-on-surface-variant">Loading…</div>`;
  }

  const levelInfo = getLevelFromXP(player.xp);
  const currentLevel = levelInfo.level;
  const nextLevelXP = levelInfo.xpForNextLevel;
  const xpProgress = Math.min(Math.round(levelInfo.progress * 100), 100);
  const rank = levelInfo.rank;
  const streakInfo = getStreakInfo(player);
  const zones = getZones();
  const allLessons = getAllLessons();
  const completedLessons = player.completedLessons ? player.completedLessons.length : 0;
  const completedBugs = player.completedMissions ? player.completedMissions.length : 0;
  const track = getTrack();
  const allChallenges = getAllChallenges();
  const bugStat = countFor(allChallenges, player.completedMissions, track);
  const iqStat = countFor(getAllCodeIqItems(), player.completedCodeIq, track);
  const bossStat = countFor(bossBattles, player.completedBosses, track);
  const vaultStat = countFor(allInterviewItems, player.completedInterviews, track);
  const errStat = countFor(getAllErrors(), player.completedErrors, track);
  const lessonStat = { done: completedLessons, total: allLessons.length };

  const trackCards = TRACKS.map((t, i) => {
    const st = countFor(allChallenges, player.completedMissions, t.id);
    const pct = Math.round((st.done / (st.total || 1)) * 100);
    const active = t.id === track;
    return `<button type="button" class="track-card press${active ? ' is-active' : ''}" data-track="${t.id}" aria-pressed="${active}" style="--i:${i}">
        <span class="track-card-top">
          <span class="track-card-mark" aria-hidden="true">${langIcon(t.id, { size: 24 })}</span>
          ${active ? icon('circle-check', { size: 18, cls: 'track-card-check' }) : ''}
        </span>
        <span class="track-card-name">${escapeHtml(t.label)}</span>
        <span class="track-card-count"><strong>${st.done}</strong> / ${st.total}</span>
        <span class="track-card-bar" aria-hidden="true"><span class="fill-grow" style="width:${pct}%"></span></span>
      </button>`;
  }).join('');

  const displayName = player.name || 'Hunter';
  const initial = displayName.charAt(0).toUpperCase();
  const auth = getAuthUser();
  const rawDate = auth?.created_at || player.joinDate || player.createdAt || '';
  const memberDate = (() => {
    const d = new Date(rawDate);
    return rawDate && !isNaN(d.getTime()) ? d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  })();
  const neededXP = Math.max(0, nextLevelXP - player.xp);

  const stat = (k, glyph, num, label) => `
      <div class="dx-stat" data-k="${k}">
        <span class="ico-tile is-sm">${icon(glyph, { size: 17 })}</span>
        <span class="min-w-0"><span class="dx-stat-num">${formatNumber(num)}</span><span class="dx-stat-label">${label}</span></span>
      </div>`;

  const VAULT_LOGOS = ['google', 'microsoft', 'amazon', 'nvidia', 'qualcomm', 'accenture'];
  const vaultLogos = `<span class="dm-logos" aria-label="Interview patterns from ${COMPANIES.length} companies">
      ${VAULT_LOGOS.map(id => brand(id, { size: 15 })).join('')}
      <span class="dm-logos-more">+${COMPANIES.length - VAULT_LOGOS.length}</span>
    </span>`;

  const modules = [
    { mod: 'learn', href: '#/learn', glyph: MODULE_ICONS.learn, title: 'Learn the basics', desc: 'Short lessons, each with a worked example in all four languages.', st: lessonStat },
    { mod: 'hunt', href: '#/map', glyph: MODULE_ICONS.hunt, title: 'Bug Hunt', desc: `Broken programs across ${zones.length} zones. Find the bug and fix it.`, st: bugStat },
    { mod: 'errors', href: '#/errors', glyph: MODULE_ICONS.errors, title: 'Why it failed', desc: 'Real compiler and runtime errors, with the broken and fixed code side by side.', st: errStat },
    { mod: 'codeiq', href: '#/codeiq', glyph: MODULE_ICONS.codeiq, title: 'Code IQ', desc: 'Predict the output, spot the bad line, put the code in order.', st: iqStat },
    { mod: 'boss', href: '#/boss', glyph: MODULE_ICONS.boss, title: 'Boss battles', desc: 'Long programs hiding eight or nine bugs each, against the clock.', st: bossStat },
    { mod: 'interview-vault', href: '#/interviews', glyph: MODULE_ICONS.vault, title: 'Interview Vault', desc: 'Placement-style MCQs, typed answers and debugging rounds.', st: vaultStat, extra: vaultLogos }
  ];

  const moduleCards = modules.map((m, i) => {
    const pct = Math.round((m.st.done / (m.st.total || 1)) * 100);
    return `
      <a class="dash-mod" data-mod="${m.mod}" href="${m.href}" style="--i:${i + 5}">
        <span class="dm-top">
          <span class="dash-mod-icon ico-tile">${icon(m.glyph, { size: 20 })}</span>
          <span class="dm-step" aria-label="Step ${i + 1} of 6">${i + 1} / 6</span>
        </span>
        <h3 class="dm-title">${m.title}</h3>
        <p class="dm-desc">${m.desc}</p>
        ${m.extra || ''}
        <span class="dm-foot">
          <span class="dm-bar" aria-hidden="true"><i class="fill-grow" style="width:${pct}%"></i></span>
          <span class="dm-count">${m.st.done} / ${m.st.total}</span>
          <span class="dm-go" aria-hidden="true">${icon('arrow-right', { size: 15, stroke: 2 })}</span>
        </span>
      </a>`;
  }).join('');

  return `
  <div class="dx flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
    <style>
      .track-cards { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 0.75rem; }
      @media (max-width: 900px) { .track-cards { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
      @media (max-width: 560px) { .track-cards { grid-template-columns: repeat(2, minmax(0, 1fr)); } .track-cards > :first-child { grid-column: 1 / -1; } }
      .track-card { display: flex; flex-direction: column; align-items: stretch; gap: 0.4rem; padding: 0.85rem 0.9rem 0.9rem; text-align: left; font: inherit; color: var(--text-primary); background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 0.85rem; cursor: pointer; }
      .track-card:hover { border-color: color-mix(in srgb, var(--accent-brand) 55%, var(--border-color)); }
      .track-card:focus-visible { outline: 2px solid var(--accent-brand); outline-offset: 2px; }
      .track-card-top { display: flex; align-items: center; justify-content: space-between; margin-bottom: 0.2rem; }
      .track-card-name { font-weight: 700; font-size: 0.95rem; color: var(--text-heading, var(--text-primary)); }
      .track-card-count { font-size: 0.8rem; color: var(--text-secondary); font-variant-numeric: tabular-nums; }
      .track-card-count strong { color: var(--text-primary); font-weight: 700; }
      .track-card-bar { display: block; height: 4px; border-radius: 999px; background: rgb(var(--ink) / calc(0.07 * var(--ink-k))); overflow: hidden; }
      .track-card-bar > span { display: block; height: 100%; min-width: 0; border-radius: inherit; background: var(--accent-brand); }
      .track-card.is-active { border-color: var(--accent-brand); box-shadow: inset 0 0 0 1px var(--accent-brand); background: color-mix(in srgb, var(--accent-brand) 7%, var(--bg-card)); }
      .event-banner { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.75rem 1rem; padding: 0.85rem 1.1rem; border-radius: 0.9rem; border: 1px solid var(--accent-brand); background: color-mix(in srgb, var(--accent-brand) 8%, var(--bg-card)); color: var(--text-heading); }
      .event-banner.is-upcoming { border-color: var(--border-color); background: var(--bg-card); }
      .event-banner + .event-banner { margin-top: 0.75rem; }
      .event-dot { flex: none; width: 0.55rem; height: 0.55rem; border-radius: 50%; background: var(--accent-brand); }
      .event-dot.is-upcoming { background: var(--text-muted); }
      .event-text { display: flex; flex-direction: column; gap: 0.1rem; min-width: 12rem; flex: 1; }
      .event-text span { font-size: 0.85rem; color: var(--text-secondary); overflow-wrap: anywhere; font-variant-numeric: tabular-nums; }
      .event-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }
      .event-cal { display: inline-flex; align-items: center; gap: 0.35rem; min-height: 2.15rem; padding: 0.35rem 0.8rem; border-radius: 999px; border: 1px solid var(--border-color); background: var(--bg-card); color: var(--text-primary); font-size: 0.8rem; font-weight: 600; text-decoration: none; white-space: nowrap; }
      .event-cal:hover { border-color: var(--accent-brand); color: var(--text-heading); }
      .event-go { flex: none; display: inline-flex; align-items: center; gap: 0.3rem; min-height: 2.15rem; padding: 0.35rem 0.9rem; border-radius: 999px; background: var(--accent-brand); color: var(--on-brand); font-size: 0.82rem; font-weight: 700; text-decoration: none; white-space: nowrap; }
      .event-go:hover { background: var(--accent-brand-strong); }
      #contest-banner-slot { margin-bottom: 1rem; }
      #contest-banner-slot:empty { display: none; margin-bottom: 0; }
      .rm-pill { display: inline-flex; align-items: center; gap: 0.45rem; min-height: 2.3rem; padding: 0.3rem 0.85rem; border-radius: 999px; border: 1px solid var(--border-color); background: var(--bg-card); color: var(--text-primary); font: inherit; font-size: 0.84rem; font-weight: 650; cursor: pointer; }
      .rm-pill .ico { color: var(--text-muted); }
      .rm-pill:hover, .rm-pill.is-on { border-color: var(--accent-brand); }
      .rm-pill.is-on { background: color-mix(in srgb, var(--accent-brand) 8%, var(--bg-card)); }
      .rm-count { min-width: 1.4rem; padding: 0 0.4rem; border-radius: 999px; background: rgba(var(--danger-rgb), 0.16); color: var(--text-heading); font-size: 0.75rem; text-align: center; }
      .rm-panel { margin-top: 0.9rem; border: 1px solid var(--border-color); border-radius: 0.85rem; background: var(--bg-card); animation: bhRise 0.3s cubic-bezier(0.2, 0.8, 0.2, 1) both; }
      .rm-empty { margin: 0; padding: 1rem; color: var(--text-secondary); font-size: 0.88rem; line-height: 1.5; }
      .rm-list { list-style: none; margin: 0; padding: 0; }
      .rm-item { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; padding: 0.7rem 1rem; border-top: 1px solid var(--border-color); }
      .rm-item:first-child { border-top: none; }
      .rm-main { display: flex; flex-direction: column; gap: 0.15rem; min-width: 0; }
      .rm-title { color: var(--text-heading); font-weight: 700; text-decoration: none; overflow-wrap: anywhere; }
      .rm-title:hover { text-decoration: underline; }
      .rm-meta { font-size: 0.78rem; color: var(--text-muted); }
      .rm-go { flex: none; padding: 0.35rem 0.8rem; border-radius: 999px; border: 1px solid var(--accent-brand); color: var(--text-heading); font-size: 0.8rem; font-weight: 700; text-decoration: none; white-space: nowrap; }
      ${adaptiveBannerCss()}
    </style>

    <div id="contest-banner-slot"></div>

    ${adaptiveBannerHtml(player, { track: getTrack() })}

    <section class="dx-player" aria-label="Your progress">
      <div class="dx-id">
        <div class="dx-avatar" aria-hidden="true">${escapeHtml(initial)}</div>
        <div class="min-w-0">
          <h1 class="dx-name">${escapeHtml(displayName)}</h1>
          <div class="dx-meta">
            <span class="dx-rank">${icon('shield-check', { size: 13, stroke: 2 })}${escapeHtml(rank.name)}</span>
            ${memberDate ? `<span class="with-ico">${icon('calendar', { size: 13 })}Joined ${escapeHtml(memberDate)}</span>` : ''}
          </div>
        </div>
      </div>
      <div class="dx-level">
        <div class="dx-level-row"><strong>Level ${currentLevel}</strong><span>${formatNumber(neededXP)} XP to level ${currentLevel + 1}</span></div>
        <div class="dx-bar" role="progressbar" aria-label="Level progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${xpProgress}"><i class="fill-grow" style="width:${xpProgress}%"></i></div>
        <div class="dx-level-row"><span>${formatNumber(player.xp)} XP</span><span>${formatNumber(nextLevelXP)}</span></div>
      </div>
      <div class="dx-stats">
        ${stat('bugs', 'bug', completedBugs, 'Bugs fixed')}
        ${stat('streak', 'flame', streakInfo.current, streakInfo.current === 1 ? 'Day streak' : 'Days in a row')}
        ${stat('iq', 'brain', player.completedCodeIq ? player.completedCodeIq.length : 0, 'Drills solved')}
        ${stat('coins', 'coins', player.coins, 'Coins')}
      </div>
    </section>

    <section aria-labelledby="dx-lang-h">
      <div class="dx-section-head">
        <div>
          <h2 class="dx-h2" id="dx-lang-h">Language</h2>
          <p class="dx-sub">Every module follows this choice.</p>
        </div>
        <span id="review-mistakes-pill-slot">${reviewPillHtml()}</span>
      </div>
      <div class="track-cards stagger" role="group" aria-label="Language">${trackCards}</div>
      <div id="review-mistakes-slot">${mistakesPanelHtml()}</div>
    </section>

    <section aria-labelledby="dx-path-h">
      <div class="dx-section-head">
        <div>
          <h2 class="dx-h2" id="dx-path-h">Your path</h2>
          <p class="dx-sub">Six steps, in order.${track === 'all' ? '' : ` Counts are for ${escapeHtml(trackLabel(track))}.`}</p>
        </div>
      </div>
      <div class="dx-mods stagger">${moduleCards}</div>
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
  bindSmartPracticeButtons(document.querySelector('.dx'));
  document.getElementById('review-mistakes-pill-slot')?.addEventListener('click', (e) => {
    if (!e.target.closest('#review-mistakes-pill')) return;
    showMistakes = !showMistakes;
    paintMistakes();
  });
  syncMistakesFromServer().then(changed => { if (changed) paintMistakes(); }).catch(() => {});
  getCachedActiveContests().then(res => {
    const slot = document.getElementById('contest-banner-slot');
    if (slot && res.ok) slot.innerHTML = contestBannerHtml(res.contests, res.upcoming);
  }).catch(() => {});
  document.querySelectorAll('[data-track]').forEach(btn => {
    btn.addEventListener('click', () => {
      setTrack(btn.getAttribute('data-track'));
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
  });
}
export function cleanup() {}
