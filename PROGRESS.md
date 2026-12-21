# BugHunt UI Redesign & Upgrades — Status

All redesign audit items and the three zero-cost upgrades are complete and verified:

## Completed
- **Visual Redesign & UI Audit Cleanups**:
  - Removed remaining translucent backdrop blur, heavy drop shadows, neon glow utilities, and legacy fallback colors in `src/game/preview.js`, `src/pages/learn.js`, `src/pages/hunt.js`, and `src/pages/leaderboard.js`.
  - Fixed `src/styles/mobile.css` top navbar header spacing and pill wrapping on narrow viewports (`390x844`) across `/#/dashboard`, `/#/map`, and `/#/interviews`.
- **Interview Vault Year + Source Metadata & Filter Bar**:
  - Audited all `92` questions across the 3 modes (`44` Viva/MCQ, `24` Active Recall, `24` Debugging; matches Landing Page stats via `allInterviewItems.length`).
  - Tagged all `92` items (`src/data/interview-viva.js`, `interview-viva-placement.js`, `interview-recall.js`, `interview-debug.js`, `interview-debug-placement.js`) with balanced `year` (`2026`, `2025`, `2024`, `2023`) and honest `sourceType` (`Pattern`, `Style`, `2026 Prep`), validated by `validateInterviewItem()` and surfaced in `src/data/catalog.js` and `src/pages/admin-contests.js`.
  - Added the Year pill filter row (`All Years | 2026 | 2025 | 2024 | 2023 & Earlier`), monospace metadata badges (e.g., `Accenture · 2025 · Pattern`), and updated pattern disclaimer footer in `src/pages/interviews.js`.
- **Zero-Cost Adaptive Skill-Rating Engine**:
  - Added non-destructive SQLite/Turso migration `server/migrations/010_adaptive_skill.sql` (`skill_rating` default `1000`, `weak_tags` default `'{}'`).
  - Built pure rating/tag/recommendation engine `src/game/adaptive.js` and shared navigation launcher `src/game/smart-practice.js`, updating rating strictly on submit/completion in `server/api.js`, `src/game/player.js`, `src/game/engine.js`, `src/pages/interviews.js`, `src/pages/boss.js`, and `src/pages/hunt.js`.
  - Added the flat **Smart Practice · Adaptive Mode** banner and `48px` `#3D7A56` CTA above the Dashboard progress card (`src/pages/dashboard.js`) and above the 6 static zones (`src/pages/map.js`).
- **Free Contest Reminders**:
  - Added `src/utils/calendar.js` (`buildGoogleCalendarUrl`, UTC date formatting, and 60s cached public contest fetcher) and widened `/api/contests/active` (`server/api.js`) single cached query to include `upcoming` public contests alongside live `contests`.
  - Added **Add to Google Calendar** buttons on Dashboard live/upcoming contest cards (`src/pages/dashboard.js`) and `/contest/:slug` lobby views (`src/pages/contest.js`), plus the monochrome Notification Bell icon + badge dot + contest dropdown in `src/main.js` and `src/utils/icon-data.js`.
