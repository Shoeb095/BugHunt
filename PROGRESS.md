# UI Redesign Progress

Last checked: 2026-12-18 (`npm run build` passed: `91 modules transformed`, `dist/` built in `1.99s`).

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
  - Adjusted `.lp-lang li` sizing/wrapping so `ConcurrentModificationException` does not split mid-word via `overflow-wrap: anywhere`.
- **Auth Modal** ([`src/game/auth.js`](src/game/auth.js), [`src/main.js`](src/main.js))
  - Removed `.login-modal-glow` and the glowing robot mascot (`mascotMarkup` / `initMascot`) from the Sign in / Create account modal.
  - Removed overlay `backdrop-filter: blur(4px)` and updated `.login-btn` / `.login-preview-btn` to flat pill styling.
- **App Workspaces** ([`src/pages/hunt.js`](src/pages/hunt.js), [`src/pages/map.js`](src/pages/map.js), [`src/pages/leaderboard.js`](src/pages/leaderboard.js), [`src/pages/results.js`](src/pages/results.js), [`src/pages/profile.js`](src/pages/profile.js))
  - Removed modal/drawer `backdrop-filter: blur(4px)` in Hunt and Map.
  - Flattened podium gradients/glows in Leaderboard, radial/linear gradients and pulsing text glow in Results, and avatar/XP-bar shimmer glows in Profile.
  - Styled Hunt `Run` / `Submit fix` buttons as flat pills (`#3D7A56` primary submit) and reduced default console height (`140px`) + workspace subbar height (`40px`) to reduce viewport overflow.

## Left To Do

- **Visual QA in Browser (Light & Dark Mode)**: Inspect `/`, `/#/map`, `/#/hunt/*` (verify initial editor scroll/top lines 1-5 and footer spacing), `/#/leaderboard`, and the Sign-in modal across Light and Dark modes with console error checks.
- **Full Test Suite Run**: Re-run the full `npm test` pipeline (`database`, `security`, `challenge`, `codeiq`, `interview-vault`, `boss-content`, `auth-api`, `theme`, and `icon` tests) after the final edits. (`node scripts/theme-tests.js` passed 20/20 before the final component/page CSS edits; it has not been re-run since.)
- **Remaining Secondary Pages & Cleanup**: Audit other pages (`dashboard.js`, `boss.js`, `codeiq.js`, `interviews.js`, `learn.js`, `errors.js`, `settings.js`, `achievements.js`, `admin.js`, `admin-contests.js`, `contest.js`) for any remaining legacy shadows/gradients, and remove or archive unused `src/game/auth-mascot.js` if not needed.
