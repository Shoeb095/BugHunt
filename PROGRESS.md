# UI Redesign Progress

Last checked: 2026-12-18 (`npm test` passed across all 9 suites and `npm run build` passed: `91 modules transformed`, `dist/` built in `2.39s`).

## Finished

- **Color Tokens & Themes** ([`src/styles/theme.css`](src/styles/theme.css), [`src/styles/index.css`](src/styles/index.css), [`src/styles/light-app.css`](src/styles/light-app.css), [`src/utils/theme.js`](src/utils/theme.js), [`index.html`](index.html), [`scripts/theme-tests.js`](scripts/theme-tests.js))
  - Switched Dark Mode tokens to matte zinc (`#09090B` / `#111113`, `#27272A` borders, `#F4F4F5` / `#A1A1AA` text).
  - Aligned Light Mode (`#FAFAFA`) and signed-in Light Mode (`#F7F7F5`) to `#FFFFFF` cards, `#E4E4E7` borders, and `#18181B` / `#52525B` text.
  - Updated primary brand/CTA accent to `#3D7A56` (hover `#2F6F4E`, white button foreground `#FFFFFF`) and removed neon `--glow-*` shadows and `index.html` glow helpers.
- **Shared Assets & Styles** ([`src/utils/icons.js`](src/utils/icons.js), [`src/utils/icon-data.js`](src/utils/icon-data.js), [`src/styles/refresh.css`](src/styles/refresh.css), [`src/styles/polish.css`](src/styles/polish.css), [`src/styles/components.css`](src/styles/components.css), [`src/styles/mobile.css`](src/styles/mobile.css), `public/`)
  - Replaced emoji UI glyphs with unified SVG icons and added favicon/manifest assets.
  - Removed `backdrop-filter` blurs from `.navbar`, `.hunt-header`, and `.modal-overlay`.
  - Removed neon `text-shadow` / `drop-shadow` / `box-shadow` blooms on badges, hearts, coins, tabs, and dashboard module hover states.
- **Landing Page** ([`src/pages/landing.js`](src/pages/landing.js))
  - Removed navbar `backdrop-filter: blur(10px)` and heavy shadows on `.live-compiler-card` and `.btn-hero-primary`.
  - Styled primary actions (`.btn-hero-primary`, `.btn-action-fix`) as flat `#3D7A56` pills.
  - Adjusted `.lp-lang li` sizing/wrapping so `ConcurrentModificationException` wraps cleanly without breaking mid-word.
- **Auth Modal & Cleanup** ([`src/game/auth.js`](src/game/auth.js), [`src/main.js`](src/main.js))
  - Removed `.login-modal-glow` and the glowing robot mascot (`mascotMarkup` / `initMascot`), and deleted unused `src/game/auth-mascot.js`.
  - Removed overlay `backdrop-filter: blur(4px)` and updated `.login-btn` / `.login-preview-btn` to flat pill styling.
- **App Workspaces & Secondary Pages** ([`src/pages/hunt.js`](src/pages/hunt.js), [`src/pages/map.js`](src/pages/map.js), [`src/pages/leaderboard.js`](src/pages/leaderboard.js), [`src/pages/results.js`](src/pages/results.js), [`src/pages/profile.js`](src/pages/profile.js), [`src/pages/boss.js`](src/pages/boss.js), [`src/pages/interviews.js`](src/pages/interviews.js), [`src/pages/achievements.js`](src/pages/achievements.js), [`src/pages/contest.js`](src/pages/contest.js), [`src/pages/dashboard.js`](src/pages/dashboard.js), [`src/pages/admin.js`](src/pages/admin.js))
  - Removed modal/drawer `backdrop-filter: blur(4px)` in Hunt and Map.
  - Added `min-height: 0` on `.hunt-editor-col` and lowered `.editor-scroll-pane` `min-height` to `140px` in Hunt so shorter desktop viewports keep top code lines visible.
  - Flattened podium gradients/glows in Leaderboard, radial/linear gradients and star/title text shadows in Results, avatar/XP-bar glows in Profile, neon dot/button glows in Boss/Contest/Dashboard/Achievements, and drawer shadow in Admin.
  - Styled primary actions (`Submit fix`, `iv-btn-primary`, `.btn-submit-boss`, `.cx-submit`) as flat `#3D7A56` pills.
- **Verification**
  - Full `npm test` suite passed (`database`, `security`, `challenge`, `codeiq`, `interview-vault`, `boss-content`, `auth-api`, `theme`, `icon`).
  - `npm run build` passed (`91 modules transformed`, built in `2.39s`).

## Left To Do

- **Visual QA in Browser (Light & Dark Mode)**: Live browser inspection across `/`, `/#/map`, `/#/hunt/beginner-001`, `/#/leaderboard`, and the Sign-in modal (skipped here after browser subagent cancellation).
- **Push to `origin main`**: Run `git push origin main` locally if non-interactive terminal credentials prompt/fail.
