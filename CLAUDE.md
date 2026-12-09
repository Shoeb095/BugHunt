# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

HUNT (`hunt:://debug`) is a gamified debugging/programming learning platform (C, C++, Java, Python). It is a vanilla-JS single-page app (Vite, no framework, no linter) with a small Node backend using the built-in `node:sqlite` (requires a recent Node, e.g. v22.5+/24).

## Commands

```powershell
npm run dev       # Vite dev server on :5173 (also serves /api/* via a Vite plugin, see below)
npm run build     # builds to dist/
npm start         # node server/index.js — production server on :3001, serves dist/ + /api/*
npm test          # database + security + challenge-content + boss-content + auth/API suites (plain scripts, no test runner)
node scripts/challenge-tests.js   # run a single suite; database/auth tests use a temp DB via HUNT_DB_PATH
```

`.env.example` documents `VITE_*` settings (payload limits, session TTL, lockout). `server.py` is a legacy static server on :8000 with no API. The other `scripts/*.py` are one-off LevelDB/Chrome profile recovery utilities, unrelated to the app.

## Architecture

**Backend is shared by dev and prod.** `server/api.js` exports `handleApiRoute(req, res)`, a hand-rolled router (if-chain on `pathname` + method) for `/api/health`, `/api/auth/{register,login,logout,me}`, `/api/player/{profile,progress}`, `/api/leaderboard`. It is mounted two ways: as Vite dev middleware in `vite.config.js`, and by `server/index.js` (which also serves `dist/` with SPA fallback). Add new endpoints in `api.js` and both pick them up.

**Persistence:** `server/db.js` exposes one async interface (`db.prepare(sql).get/all/run`, `db.exec`, `db.batch`; always `await`) over two drivers: Turso via `@libsql/client` when `TURSO_DATABASE_URL` + `TURSO_AUTH_TOKEN` are set (used on Vercel), otherwise a local SQLite file `data/hunt.db` (`node:sqlite`, WAL). `HUNT_DB_PATH` forces a local file and never Turso (tests rely on this); add `HUNT_DB_DRIVER=libsql` to run the suites through the libsql code path. Numbered SQL files in `server/migrations/` run on import (top-level await); local backups go to `data/backups/`. Vercel: `api/router.js` wraps `handleApiRoute` (a `vercel.json` rewrite `/api/:path*` → `/api/router?__path=:path*`, because Vercel's `[...path]` catch-all only matched one segment) and the function is pinned to `bom1` next to the Turso DB; everything else rewrites to the SPA. Usernames are immutable (API returns 403, migration `003` adds a DB trigger). `server/auth.js` handles PBKDF2 hashing, sessions, and login lockout. `data/` holds real local data; don't delete or commit it casually.

**Frontend** (`src/`):
- `main.js` registers hash routes (`#/dashboard`, etc.) via `router.js` (`registerRoute`, `:param` patterns, per-page cleanup) and renders the navbar/shell. Each file in `pages/` exports a page renderer.
- `game/` holds game logic: `engine.js` (mission lifecycle, attempts, hints, XP/coins), `player.js`, `xp.js`, `streaks.js`, `achievements.js`, `hints.js`, `auth.js` (client auth wrapper), and `compiler-simulator.js`.
- `data/` holds static content (challenges, lessons, zones, bosses, errors, achievements).
- `utils/api.js` is the fetch client (session token in `localStorage` under `hunt_session_token`); `utils/storage.js` wraps `localStorage` with the `KEYS` registry.

**Guests / Quick Preview:** logged-out visitors can view `#/leaderboard` (top 3 and own row in full, the rest star-masked by the API), browse the map and play exactly one Easy mission per language (`src/data/preview-challenges.js`, enforced by `isGuestPlayable` in `main.js`); everything else shows the login modal. Guest solves are kept only in `localStorage` (`bughunt_preview_solves`, `src/game/preview-store.js`), never written to the database; they ride along with the sign-up request and `server/api.js` (`sanitizePreviewSolves`) credits them from the preview table. The completion modal in `hunt.js` has a "Why This Bug Happened" callout (`src/game/explain.js`) and a Share Result button (`src/utils/share.js`, also on the leaderboard). **Solution XP:** revealing the full solution awards a flat 30% of the mission XP (`solutionXP` in `hints.js`), remembered per challenge in `player.solutionsViewed`.

**Admin & passwords:** `/api/admin/*` (users list with full names, create-user, toggle-user, delete-user) goes through `requireAdmin` in `server/api.js`: a valid session AND username `Shoeb_095` (case-insensitive); every other account gets 403. The `#/admin` page (`pages/admin.js`) and the dropdown link are only convenience gating (`isAdminUser` in `game/auth.js`). Migration `004` adds `users.is_disabled` (login 403 "Account disabled by administrator", sessions dropped, hidden from the leaderboard) and `login_logs` (successful logins/sign-ups, newest 200 kept). `DELETE /api/admin/login-logs` ({fromDate, toDate, optional tzOffset}) removes only the login_logs rows inside that inclusive day range (the admin page's From/To pickers filter the same rows client-side). `POST /api/change-password` verifies the current password, applies the sign-up rules, and signs out other devices. Migrations reach Turso when `server/db.js` is imported with the Turso env set (Vercel cold start, or a one-off script).

**Hybrid state model:** player progress lives in `localStorage` for immediate play and is synced to the server (`/api/player/progress`, profile, leaderboard) for logged-in users. The server treats client data as untrusted and validates rewards.

**No server-side code execution.** User code is never run; `compiler-simulator.js` only normalizes (strips comments/whitespace) and compares code to the expected solution, with a 64 KB payload cap. Keep it that way.

Security docs (`SECURITY.md`, `SECURITY_AUDIT.md`, `SECURITY_CHECKLIST.md`, `THREAT_MODEL.md`) describe the intended controls (output escaping via `escapeHtml` in `utils/helpers.js`, password policy, lockout); consult them before changing auth or rendering user-supplied data.

`stitch_screens/` and `user_design_template.html` are static design mockups, not part of the build.

## Boss battles

Twenty bosses (5 each for C, C++, Java, Python), assembled in `src/data/boss-data.js` from `src/data/bosses/{c,cpp,java,python}-bosses.js`. A boss is written as a CLEAN reference program plus 8-9 bug **patches** (`find` -> `replace`, listed in source order) through `defineBoss` in `boss-builder.js`; the starter code is generated by applying the patches, so it can never carry "// Bug N" hints, and each patch has a behavioural `symptom` (shown in the Failing Tests panel, never a line number) and a `why` (shown only after a win or a purchase). The verifier runs in `strictCounts` mode for bosses (a fix pattern that also occurs elsewhere must occur as often as in the reference). `bugFixStates` (verifier.js) drives the per-bug test list and the HP bar, using one-bug variants from `bugVariants`.

**Show Solution** costs 100 XP: `POST /api/player/boss-solution` (migration `005`, `player_progress.boss_solutions_viewed`) deducts `BOSS_SOLUTION_PENALTY_XP` clamped at 0, once per boss, free for an already defeated boss. The viewed list is server-owned; `/api/player/progress` ignores XP increases from a client that has not yet seen the penalty, and `completeBoss` pays 0 XP/0 coins for a viewed boss. Python bosses are executed by `scripts/verify-python-bosses.mjs` (harnesses in `scripts/boss-tests/`); C, C++ and Java bosses have no compiler available and are checked structurally by `scripts/boss-content-tests.js`.

## Challenge content

`src/data/challenges.js` = original missions; `challenges-extra.js` adds more (ids like `c-bv-01`) and exports `extraChallengeIdsByZone`, which `zones.js` splices into each zone. At load every mission gets `altSolutions` (`challenge-alternatives.js`) and a `diagnostic` built from a spec (`challenge-diagnostics.js`, line numbers computed from `buggyCode`; new missions carry an inline `diag`). Verification is token-based (`src/game/verifier.js`), so `correctCode` plus formatting variants and `altSolutions` pass. `scripts/challenge-tests.js` checks all of this and executes the Python references.

## Interview Vault

`#/interviews` (`src/pages/interviews.js`, content in `src/data/interview-{vault,viva,debug}.js`). Tab A = 28 MCQ flashcards (+15 XP), Tab B = 16 multi-line debugging rounds (+35 XP, checked by the token verifier, nothing executes). Company labels are interview *patterns*, not claims about real papers. First solves are stored in `player.completedInterviews` and synced through `/api/player/progress` (migration `006`, union-merged like other ID lists). `scripts/interview-vault-tests.js` executes the Python references and the Big-O `model`s; C/C++/Java items are hand-traced and structurally checked only (no compilers here), so re-trace by hand when editing them. The desktop header only fits eight nav links from 1360px (`polish.css`); below that the hamburger is shown, because `index.css` `.hidden !important` overrides Tailwind's `lg:flex`.

## Themes, language track and question order (v2.1.0)

**Dual theme.** `src/styles/theme.css` defines every colour as a CSS variable: `:root` is the original dark theme (do not change those values; `scripts/theme-tests.js` snapshots them), `html[data-theme="light"]` overrides them (#fafafa / #ffffff surfaces, #e2e8f0 hairlines, #0f172a / #475569 text, emerald #15803d for filled controls). The Tailwind CDN config in `index.html` maps colours to `rgb(var(--c-NAME) / <alpha-value>)`. Page styles never hard-code hex: a literal `#abc123` is written `var(--bg-abc123)` / `var(--tx-abc123)` / `var(--bd-abc123)` / `rgba(var(--rgb-abc123), a)`; each such variable resolves to that exact hex in dark and to a role-based value in light, so add BOTH definitions when you introduce a new literal (the theme test fails otherwise). White overlays use `rgb(var(--ink) / calc(a * var(--ink-k)))`. `src/utils/theme.js` toggles `data-theme`, stores `bughunt_theme` (default light) and renders the nav button; an inline script in `<head>` applies it before paint. **Signed-in light views** get a second, warmer palette: `main.js` (`setViewKind`) and the `<head>` script set `data-view="landing"` on the public page `#/` and `data-view="app"` everywhere else, and `html[data-theme="light"][data-view="app"]` in theme.css overrides the light values (#f7f6f2 canvas, #ffffff cards, #e4e2dc hairlines, #111827 / #4b5563 text, #15803d actions, #fbfbfa editors). Component rules for it (dashboard module colours 1-6, editor gutters, admin tables) live in `src/styles/light-app.css`, where every selector must start with that same scope; the theme test enforces it so the landing page and dark mode never change. In dev, `theme.js` is evaluated twice (`main.js?v=4` vs plain imports), so the header switch needs two clicks there; production bundles one copy. Bump the `?v=` on the CSS links in `index.html` after editing CSS, or the dev browser serves the old file.

**Language track.** `src/utils/track.js` stores the chosen language (`bughunt_track`: all/c/cpp/java/python). The dashboard selector sets it; the Bug Hunt map, Why Did It Fail, CodeIQ, Boss Battles, Interview Vault and the lesson example tabs read it at render time and write it back when the learner changes their own filter.

**Per-account order.** `users.shuffle_salt` (migration `007`) is issued at sign-up (or lazily for older accounts), returned by register/login/`/api/auth/me`/profile and cached in `hunt_auth`. `src/game/order.js` shuffles with a deterministic hash of `userId:salt:scope:itemId`; Bug Hunt zone lists keep Easy -> Medium -> Hard and shuffle inside each difficulty. `POST /api/player/shuffle` rotates the salt (the "Shuffle order" button). Guests keep the authored order. Order never affects what counts as solved (progress is keyed by id).

**Lessons** carry a worked example per language (`src/data/lesson-examples.js`, shown as C / C++ / Java / Python tabs). `challenges-parity.js` holds ten extra C/C++/Java missions, and `challenges-balance-{c,cpp,java}.js` bring every track to the same size as Python. `challenges-complexity.js` adds the same eight time-complexity problems in all four languages (a correct but too-slow starter; the fix changes the Big-O, e.g. O(n²) -> O(n), O(e) -> O(log e)). Its Python slow starters are proven slow by the 4 s timeout in `challenge-tests.js`. Both files use `balance-builder.js`: write the CORRECT program plus `bug: [find, replace]` patches that generate the starter. Keep every language at the same mission count (116 each) when adding more. C/C++/Java missions are hand-traced only.
