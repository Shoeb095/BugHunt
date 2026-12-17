// landing.js: the public home page (#/). Hero with a live bug-and-fix demo, the six modules, languages, companies.
import { getPlayer, savePlayer, initPlayer } from '../game/player.js';
import { getAllChallenges } from '../data/challenges.js';
import { bossBattles } from '../data/boss-data.js';
import { allInterviewItems, COMPANIES } from '../data/interview-vault.js';
import { icon, brand, logoMark, MODULE_ICONS } from '../utils/icons.js';
import { navigate } from '../router.js';
import { themeToggleHtml } from '../utils/theme.js';
import { escapeHtml } from '../utils/helpers.js';
import { isLoggedIn, renderLoginModal, initLoginModal } from '../game/auth.js';

// The hero demo: one classic bug per language, and what the real toolchain or a test run prints for it.
const DEMO_SNIPPETS = {
  c: {
    file: 'main.c',
    buggy: `#include <stdio.h>\n\nint main() {\n    float score = 98.5;\n    // BUG: Wrong format specifier for float\n    printf("Final Score: %d\\n", score);\n    return 0;\n}`,
    fixed: `#include <stdio.h>\n\nint main() {\n    float score = 98.5;\n    // FIXED: Use %f for floating point\n    printf("Final Score: %.1f\\n", score);\n    return 0;\n}`,
    diagBug: `$ gcc -Wall main.c && ./a.out\nmain.c:6:27: warning: format '%d' expects argument of type 'int', but argument 2 has type 'double' [-Wformat=]\n  6 |     printf("Final Score: %d\\n", score);\n    |                          ~^\n    |                          %f\nFinal Score: 1717986918\n(undefined behaviour: the number printed can be anything)`,
    diagFix: `$ gcc -Wall main.c && ./a.out\nFinal Score: 98.5`
  },
  cpp: {
    file: 'solution.cpp',
    buggy: `#include <iostream>\n#include <vector>\n\n// BUG: Passed by value (copy), caller vector not mutated\nvoid add_bonus(std::vector<int> scores) {\n    scores.push_back(100);\n}`,
    fixed: `#include <iostream>\n#include <vector>\n\n// FIXED: Passed by reference with &\nvoid add_bonus(std::vector<int> &scores) {\n    scores.push_back(100);\n}`,
    diagBug: `$ g++ solution.cpp test.cpp && ./a.out\ntest: add_bonus(scores), then scores.size() == 1\nFAILED: size is 0\n(add_bonus changed a copy; the caller's vector never saw the push_back)`,
    diagFix: `$ g++ solution.cpp test.cpp && ./a.out\ntest: add_bonus(scores), then scores.size() == 1\npassed: size 1, back() == 100`
  },
  java: {
    file: 'Auth.java',
    buggy: `public class Auth {\n    public static boolean verify(String input) {\n        // BUG: '==' compares object reference addresses, not characters\n        if (input == "HUNTER_KEY") {\n            return true;\n        }\n        return false;\n    }\n}`,
    fixed: `public class Auth {\n    public static boolean verify(String input) {\n        // FIXED: String.equals() compares text contents\n        if ("HUNTER_KEY".equals(input)) {\n            return true;\n        }\n        return false;\n    }\n}`,
    diagBug: `$ javac Auth.java AuthTest.java && java AuthTest\nverify(new String("HUNTER_KEY")) returned false, expected true\n(== compared two different String objects, not their text)`,
    diagFix: `$ javac Auth.java AuthTest.java && java AuthTest\nverify(new String("HUNTER_KEY")) returned true`
  },
  python: {
    file: 'main.py',
    buggy: `def two_sum(arr, target):\n    l, r = 0, len(arr) # BUG: out of bounds index\n    while l < r:\n        s = arr[l] + arr[r]\n        if s == target: return True\n        elif s < target: l += 1\n        else: r -= 1\n    return False`,
    fixed: `def two_sum(arr, target):\n    l, r = 0, len(arr) - 1 # FIXED: valid right pointer index\n    while l < r:\n        s = arr[l] + arr[r]\n        if s == target: return True\n        elif s < target: l += 1\n        else: r -= 1\n    return False`,
    diagBug: `$ python main.py\nTraceback (most recent call last):\n  File "main.py", line 4, in two_sum\n    s = arr[l] + arr[r]\nIndexError: list index out of range`,
    diagFix: `$ python main.py\ntwo_sum([2, 7, 11, 15], 9) -> True\ntwo_sum([1, 2, 3], 10) -> False`
  }
};

let currentDemoLang = 'c';
let demoMode = 'buggy'; // 'buggy' or 'fixed'

const LP_MODULES = [
  { mod: 'learn', glyph: MODULE_ICONS.learn, title: 'Learn the basics', desc: 'Short lessons with the same example in all four languages.' },
  { mod: 'hunt', glyph: MODULE_ICONS.hunt, title: 'Bug Hunt', desc: 'Broken programs, one bug each, spread over six zones.' },
  { mod: 'errors', glyph: MODULE_ICONS.errors, title: 'Why it failed', desc: 'Real compiler and runtime errors, explained line by line.' },
  { mod: 'codeiq', glyph: MODULE_ICONS.codeiq, title: 'Code IQ', desc: 'Predict the output, find the bad line, put code in order.' },
  { mod: 'boss', glyph: MODULE_ICONS.boss, title: 'Boss battles', desc: 'Long programs hiding eight or nine bugs, against a timer.' },
  { mod: 'interview-vault', glyph: MODULE_ICONS.vault, title: 'Interview Vault', desc: 'Placement-style MCQs, typed answers and debugging rounds.' }
];

const LP_LANGS = [
  { id: 'c', name: 'C', bugs: ['printf format specifiers', 'pointer arithmetic', 'off-by-one array bounds'] },
  { id: 'cpp', name: 'C++', bugs: ['copies instead of references', 'delete vs delete[]', 'missing virtual destructors'] },
  { id: 'java', name: 'Java', bugs: ['== instead of .equals()', 'null unboxing', 'ConcurrentModificationException'] },
  { id: 'python', name: 'Python', bugs: ['mutable default arguments', 'index off the end of a list', 'heapq tuple comparisons'] }
];

export function render(params) {
  const missions = getAllChallenges().length;
  const signedIn = isLoggedIn();

  return `
  <div class="landing-page">
    <style>
      .landing-page { color: var(--text-primary); background: var(--bg-primary); font-family: var(--font-body); }
      .lp-wrap { max-width: 1120px; margin: 0 auto; padding: 0 1.5rem; }

      /* nav */
      .landing-nav-bar { display: flex; justify-content: space-between; align-items: center; gap: 1rem; padding: 0.85rem 1.5rem; border-bottom: 1px solid var(--border-color); background: var(--bg-secondary); position: sticky; top: 0; z-index: 100; }
      .landing-brand { display: flex; align-items: center; gap: 0.55rem; color: var(--text-heading); font-weight: 750; font-size: 1.06rem; letter-spacing: -0.025em; text-decoration: none; }
      .landing-nav-links { display: flex; align-items: center; gap: 1.4rem; }
      .landing-nav-menu { display: contents; }
      .landing-menu-btn { display: none; position: relative; }
      .landing-menu-btn .ico { position: absolute; inset: 0; margin: auto; transition: opacity 0.2s ease, transform 0.25s ease; }
      .landing-menu-btn[aria-expanded="true"] .mm-open, .landing-menu-btn[aria-expanded="false"] .mm-close { opacity: 0; transform: rotate(90deg) scale(0.6); }
      .nav-link-item { color: var(--text-secondary); font-size: 0.88rem; font-weight: 500; text-decoration: none; transition: color 0.15s ease; }
      .nav-link-item:hover { color: var(--text-heading); }
      .btn-nav-auth { display: inline-flex; align-items: center; gap: 0.4rem; padding: 0.45rem 0.95rem; border-radius: 999px; border: 1px solid var(--border-color); background: var(--bg-card); color: var(--text-heading); font: inherit; font-size: 0.86rem; font-weight: 650; text-decoration: none; cursor: pointer; transition: border-color 0.15s ease, background-color 0.15s ease; }
      .btn-nav-auth:hover { border-color: var(--accent-brand); }

      /* hero: words on the left, the live demo on the right */
      .hero-wrap { display: grid; grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr); gap: 3rem; align-items: center; max-width: 1120px; margin: 0 auto; padding: 4.5rem 1.5rem 4rem; }
      .hero-langs { display: flex; align-items: center; gap: 0.6rem; margin-bottom: 1.4rem; color: var(--text-muted); }
      .hero-langs .ico { color: var(--text-secondary); }
      .hero-langs span { font-size: 0.84rem; margin-left: 0.25rem; }
      .hero-title { margin: 0; font-size: clamp(2.4rem, 5.2vw, 3.6rem); line-height: 1.02; font-weight: 800; letter-spacing: -0.045em; color: var(--text-heading); }
      .hero-title span { display: block; }
      .hero-sub { margin: 1.25rem 0 0; max-width: 30rem; font-size: 1.06rem; line-height: 1.6; color: var(--text-secondary); }
      .hero-ctas { display: flex; flex-wrap: wrap; gap: 0.75rem; margin-top: 2rem; }
      .btn-hero-primary, .btn-hero-secondary { display: inline-flex; align-items: center; justify-content: center; gap: 0.5rem; padding: 0.75rem 1.35rem; border-radius: 999px; font: inherit; font-size: 0.94rem; font-weight: 650; text-decoration: none; cursor: pointer; transition: transform 0.12s ease, border-color 0.15s ease, background-color 0.15s ease; }
      .btn-hero-primary { background: var(--accent-brand); color: var(--on-brand); border: 1px solid var(--accent-brand); }
      .btn-hero-primary:hover { background: var(--accent-brand-strong); border-color: var(--accent-brand-strong); }
      .btn-hero-primary .ico { transition: transform 0.2s ease; }
      .btn-hero-primary:hover .ico { transform: translateX(3px); }
      .btn-hero-secondary { background: var(--bg-card); color: var(--text-heading); border: 1px solid var(--border-color); }
      .btn-hero-secondary:hover { border-color: var(--text-muted); background: var(--bg-tertiary); }
      .btn-hero-secondary .ico { color: var(--accent-xp); }
      .btn-hero-primary:active, .btn-hero-secondary:active { transform: scale(0.98); }
      .hero-facts { display: flex; flex-wrap: wrap; gap: 0.5rem 1.75rem; margin: 2.25rem 0 0; padding: 0; list-style: none; }
      .hero-facts li { font-size: 0.84rem; color: var(--text-muted); }
      .hero-facts strong { display: block; font-size: 1.3rem; font-weight: 750; letter-spacing: -0.02em; color: var(--text-heading); font-variant-numeric: tabular-nums; }

      .live-compiler-card { border-radius: 0.85rem; overflow: hidden; background: var(--bg-code); border: 1px solid var(--border-color); text-align: left; }
      .compiler-window-bar { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; padding: 0.7rem 0.9rem; border-bottom: 1px solid var(--border-color); background: var(--bg-card); }
      .demo-file { display: inline-flex; align-items: center; gap: 0.45rem; font-family: var(--font-code); font-size: 0.78rem; color: var(--text-muted); }
      .demo-lang-tabs { display: flex; gap: 0.25rem; padding: 0.2rem; border-radius: 0.6rem; background: var(--bg-tertiary); }
      .demo-tab-btn { display: inline-flex; align-items: center; gap: 0.35rem; padding: 0.3rem 0.6rem; border: 0; border-radius: 0.45rem; background: transparent; color: var(--text-muted); font: inherit; font-size: 0.78rem; font-weight: 650; cursor: pointer; transition: color 0.15s ease, background-color 0.15s ease; }
      .demo-tab-btn:hover { color: var(--text-heading); }
      .demo-tab-btn.active { background: var(--bg-card); color: var(--text-heading); border: 1px solid var(--border-color); }
      .compiler-demo-controls { display: flex; gap: 0.4rem; }
      .btn-demo-action { display: inline-flex; align-items: center; gap: 0.35rem; padding: 0.38rem 0.75rem; border-radius: 0.5rem; font: inherit; font-size: 0.78rem; font-weight: 650; cursor: pointer; border: 1px solid var(--border-color); background: var(--bg-card); color: var(--text-primary); transition: border-color 0.15s ease, background-color 0.15s ease; }
      .btn-demo-action:hover { border-color: var(--text-muted); background: var(--bg-tertiary); }
      .btn-action-fix { border-radius: 999px; padding: 0.38rem 0.9rem; border-color: var(--accent-brand); background: var(--accent-brand); color: var(--on-brand); }
      .btn-action-fix:hover { border-color: var(--accent-brand-strong); background: var(--accent-brand-strong); }
      .compiler-demo-code { margin: 0; padding: 1.1rem 1.2rem; min-height: 11.5rem; font-family: var(--font-code); font-size: 0.82rem; line-height: 1.65; color: var(--text-primary); white-space: pre; overflow-x: auto; }
      .compiler-demo-terminal { padding: 0.9rem 1.2rem 1.1rem; min-height: 7rem; border-top: 1px dashed var(--border-color); background: rgb(var(--ink) / calc(0.025 * var(--ink-k))); font-family: var(--font-code); font-size: 0.76rem; line-height: 1.6; white-space: pre-wrap; }
      .demo-swap { animation: lpSwap 0.35s cubic-bezier(0.2, 0.8, 0.2, 1) both; }
      @keyframes lpSwap { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }

      /* sections */
      .lp-section { padding: 4.5rem 0; border-top: 1px solid var(--border-color); }
      .lp-h2 { margin: 0; font-size: clamp(1.5rem, 3vw, 2rem); font-weight: 780; letter-spacing: -0.035em; color: var(--text-heading); }
      .lp-lede { margin: 0.6rem 0 0; max-width: 34rem; font-size: 1rem; line-height: 1.55; color: var(--text-secondary); }

      .lp-mods { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1px; margin-top: 2.25rem; border: 1px solid var(--border-color); border-radius: 1rem; overflow: hidden; background: var(--border-color); counter-reset: lpstep; }
      .lp-mod { display: flex; flex-direction: column; gap: 0.5rem; padding: 1.5rem; background: var(--bg-card); counter-increment: lpstep; }
      .lp-mod .ico-tile { --tile-ink: var(--mod-ink); margin-bottom: 0.5rem; }
      .lp-mod h3 { margin: 0; font-size: 1.02rem; font-weight: 700; color: var(--text-heading); display: flex; align-items: baseline; gap: 0.5rem; }
      .lp-mod h3::before { content: counter(lpstep); font-size: 0.78rem; font-weight: 650; color: var(--text-muted); font-variant-numeric: tabular-nums; }
      .lp-mod p { margin: 0; font-size: 0.9rem; line-height: 1.5; color: var(--text-secondary); }

      .lp-langs { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 1rem; margin-top: 2.25rem; }
      .lp-lang { padding: 1.25rem; border-radius: 0.85rem; background: var(--bg-card); border: 1px solid var(--border-color); }
      .lp-lang-head { display: flex; align-items: center; gap: 0.75rem; margin-bottom: 1rem; color: var(--text-heading); }
      .lp-lang-head .ico { color: var(--text-heading); }
      .lp-lang-head strong { font-size: 1.1rem; font-weight: 750; letter-spacing: -0.02em; }
      .lp-lang ul { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 0.5rem; }
      .lp-lang li { display: flex; align-items: flex-start; gap: 0.45rem; font-size: 0.82rem; line-height: 1.45; color: var(--text-secondary); min-width: 0; }
      .lp-lang li span { min-width: 0; overflow-wrap: break-word; }
      .lp-lang li .ico { margin-top: 0.14rem; color: var(--accent-brand); flex-shrink: 0; }

      .lp-cos { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-top: 2rem; }
      .lp-co { display: inline-flex; align-items: center; gap: 0.5rem; padding: 0.45rem 0.8rem 0.45rem 0.6rem; border-radius: 999px; background: var(--bg-card); border: 1px solid var(--border-color); font-size: 0.85rem; font-weight: 600; color: var(--text-primary); }
      .lp-co .ico { color: var(--co); }
      .lp-note { margin: 1.25rem 0 0; font-size: 0.82rem; color: var(--text-muted); }

      .lp-cta { display: flex; align-items: center; justify-content: space-between; gap: 1.5rem; flex-wrap: wrap; padding: 2.25rem; border-radius: 1.25rem; background: var(--bg-card); border: 1px solid var(--border-color); }
      .lp-cta h2 { margin: 0; font-size: 1.5rem; font-weight: 780; letter-spacing: -0.03em; color: var(--text-heading); }
      .lp-cta p { margin: 0.35rem 0 0; color: var(--text-secondary); }

      .landing-footer { display: flex; align-items: center; justify-content: space-between; gap: 1rem; flex-wrap: wrap; max-width: 1120px; margin: 0 auto; padding: 2rem 1.5rem 2.5rem; font-size: 0.84rem; color: var(--text-muted); }
      .landing-footer .lp-foot-brand { display: inline-flex; align-items: center; gap: 0.5rem; font-weight: 700; color: var(--text-secondary); }
      .landing-footer a { display: inline-flex; align-items: center; gap: 0.15rem; color: var(--accent-brand); font-weight: 650; text-decoration: none; }
      .landing-footer a:hover { text-decoration: underline; text-underline-offset: 3px; }

      /* first paint: the hero settles in once */
      .lp-rise { animation: bhRise 0.6s cubic-bezier(0.2, 0.8, 0.2, 1) both; }
      .lp-rise-2 { animation-delay: 0.08s; } .lp-rise-3 { animation-delay: 0.16s; } .lp-rise-4 { animation-delay: 0.24s; }
      @media (prefers-reduced-motion: reduce) { .lp-rise, .demo-swap { animation: none; } }

      @media (max-width: 960px) {
        .hero-wrap { grid-template-columns: 1fr; gap: 2.5rem; padding-top: 3rem; }
        .lp-mods { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        .lp-langs { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      }
      @media (max-width: 768px) {
        .landing-menu-btn { display: inline-flex; width: 44px; height: 44px; }
      }
      @media (max-width: 600px) {
        .lp-mods, .lp-langs { grid-template-columns: 1fr; }
        .lp-section { padding: 3rem 0; }
        .lp-cta { padding: 1.5rem; }
        .hero-facts { gap: 0.5rem 1.25rem; }
      }
    </style>

    <header class="landing-nav-bar">
      <a href="#/" class="landing-brand" aria-label="Bug Hunt home">${logoMark({ size: 28 })}<span>Bug Hunt</span></a>

      <nav class="landing-nav-links" aria-label="Primary">
        <div class="landing-nav-menu" id="landingNavMenu">
          <a href="#/learn" class="nav-link-item">Learn</a>
          <a href="#/map" class="nav-link-item">Bug Hunt</a>
          <a href="#/errors" class="nav-link-item">Why it failed</a>
          <a href="#/codeiq" class="nav-link-item">Code IQ</a>
          <a href="#/boss" class="nav-link-item">Bosses</a>
          <a href="#/interviews" class="nav-link-item">Interviews</a>
          <a href="#/leaderboard" class="nav-link-item">Leaderboard</a>
        </div>
        ${themeToggleHtml()}
        ${signedIn
          ? `<a href="#/dashboard" class="btn-nav-auth">Dashboard</a>`
          : `<button class="btn-nav-auth" id="btn-login-header">${icon('log-in', { size: 15 })}Sign in</button>`
        }
        <button type="button" class="landing-menu-btn" id="landingMenuBtn" aria-label="Open menu" aria-expanded="false" aria-controls="landingNavMenu">${icon('menu', { size: 22, cls: 'mm-open' })}${icon('x', { size: 22, cls: 'mm-close' })}</button>
      </nav>
    </header>

    <section class="hero-wrap">
      <div>
        <div class="hero-langs lp-rise" aria-label="C, C++, Java and Python">
          ${['c', 'cpp', 'java', 'python'].map(l => brand(l, { size: 22 })).join('')}
          <span>C, C++, Java, Python</span>
        </div>
        <h1 class="hero-title lp-rise lp-rise-2">Find the bug.<span>Fix the code.</span></h1>
        <p class="hero-sub lp-rise lp-rise-3">Debugging practice for students. Each mission is a short program with something wrong in it. Fix it, then see exactly why it broke.</p>
        <div class="hero-ctas lp-rise lp-rise-4">
          ${signedIn
            ? `<button class="btn-hero-primary" id="btn-enter-workspace">Open dashboard${icon('arrow-right', { size: 17, stroke: 2 })}</button>
               <a href="#/map" class="btn-hero-secondary">${icon('map', { size: 17 })}Bug Hunt map</a>`
            : `<button class="btn-hero-primary" id="btn-start-hunting">Start free${icon('arrow-right', { size: 17, stroke: 2 })}</button>
               <a href="#/map" class="btn-hero-secondary" id="btn-quick-preview">${icon('zap', { size: 17 })}Try a mission first</a>`
          }
        </div>
        <ul class="hero-facts lp-rise lp-rise-4">
          <li><strong>${missions}</strong>missions</li>
          <li><strong>${bossBattles.length}</strong>boss battles</li>
          <li><strong>${allInterviewItems.length}</strong>interview questions</li>
        </ul>
      </div>

      <div class="live-compiler-card lp-rise lp-rise-3">
        <div class="compiler-window-bar">
          <span class="demo-file">${icon('file-text', { size: 14 })}<span id="demo-filename">main.c</span></span>
          <div class="demo-lang-tabs" id="demo-lang-tabs" role="group" aria-label="Demo language">
            <button class="demo-tab-btn active" data-lang="c">C</button>
            <button class="demo-tab-btn" data-lang="cpp">C++</button>
            <button class="demo-tab-btn" data-lang="java">Java</button>
            <button class="demo-tab-btn" data-lang="python">Python</button>
          </div>
          <div class="compiler-demo-controls">
            <button class="btn-demo-action btn-action-diag" id="btn-demo-diag">${icon('play', { size: 13, stroke: 2 })}Run</button>
            <button class="btn-demo-action btn-action-fix" id="btn-demo-fix">${icon('check', { size: 13, stroke: 2.4 })}Apply fix</button>
          </div>
        </div>
        <pre class="compiler-demo-code" id="demo-code-view">${escapeHtml(DEMO_SNIPPETS.c.buggy)}</pre>
        <div class="compiler-demo-terminal" id="demo-terminal-view" style="color: var(--accent-danger);">${escapeHtml(DEMO_SNIPPETS.c.diagBug)}</div>
      </div>
    </section>

    <section class="lp-section">
      <div class="lp-wrap">
        <h2 class="lp-h2">Six ways to practise</h2>
        <p class="lp-lede">They build on each other, but you can start anywhere.</p>
        <div class="lp-mods">
          ${LP_MODULES.map(m => `
            <div class="lp-mod" data-mod="${m.mod}">
              <span class="ico-tile">${icon(m.glyph, { size: 20 })}</span>
              <h3>${m.title}</h3>
              <p>${m.desc}</p>
            </div>`).join('')}
        </div>
      </div>
    </section>

    <section class="lp-section">
      <div class="lp-wrap">
        <h2 class="lp-h2">The bugs each language is known for</h2>
        <p class="lp-lede">Every track has the same number of missions, written around the mistakes people really make in that language.</p>
        <div class="lp-langs">
          ${LP_LANGS.map(l => `
            <div class="lp-lang">
              <div class="lp-lang-head">${brand(l.id, { size: 30 })}<strong>${l.name}</strong></div>
              <ul>${l.bugs.map(b => `<li>${icon('bug', { size: 15 })}<span>${escapeHtml(b)}</span></li>`).join('')}</ul>
            </div>`).join('')}
        </div>
      </div>
    </section>

    <section class="lp-section">
      <div class="lp-wrap">
        <h2 class="lp-h2">Interview patterns</h2>
        <p class="lp-lede">Vault questions are tagged with the company whose rounds they resemble, from campus drives to product companies.</p>
        <div class="lp-cos">
          ${COMPANIES.map(c => `<span class="lp-co" style="--co:${c.color}">${brand(c.id, { size: 16 })}${escapeHtml(c.label.replace(/\s*\(.*\)$/, ''))}</span>`).join('')}
        </div>
        <p class="lp-note">These are practice questions in each company's style, not leaked papers.</p>
      </div>
    </section>

    <section class="lp-section">
      <div class="lp-wrap">
        <div class="lp-cta">
          <div>
            <h2>Start with one bug.</h2>
            <p>Free, and your progress saves to your account.</p>
          </div>
          ${signedIn
            ? `<a class="btn-hero-primary" href="#/dashboard">Open dashboard${icon('arrow-right', { size: 17, stroke: 2 })}</a>`
            : `<a class="btn-hero-primary" href="#/map">Try a mission${icon('arrow-right', { size: 17, stroke: 2 })}</a>`}
        </div>
      </div>
    </section>

    <footer class="landing-footer">
      <span class="lp-foot-brand">${logoMark({ size: 18 })}Bug Hunt</span>
      <span>Built by <a href="https://github.com/Shoeb095" target="_blank" rel="noopener noreferrer">Mohammed Shoeb${icon('arrow-up-right', { size: 13 })}</a></span>
    </footer>
  </div>
  `;
}

export function init(params) {
  // Mobile (<= 768px) slide-down menu; on desktop the button is hidden and the links are always shown
  const navBar = document.querySelector('.landing-nav-bar');
  const menuBtn = document.getElementById('landingMenuBtn');
  if (navBar && menuBtn) {
    const setOpen = (open) => {
      navBar.classList.toggle('is-open', open);
      menuBtn.setAttribute('aria-expanded', String(open));
      menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    };
    menuBtn.addEventListener('click', () => setOpen(!navBar.classList.contains('is-open')));
    document.getElementById('landingNavMenu')?.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });
  }

  // Auth flow triggers
  const startBtn = document.getElementById('btn-start-hunting');
  const enterBtn = document.getElementById('btn-enter-workspace');
  const headerLoginBtn = document.getElementById('btn-login-header');

  const openAuth = () => {
    if (isLoggedIn()) {
      navigate('/dashboard');
      return;
    }
    const app = document.getElementById('app');
    document.querySelectorAll('.login-overlay').forEach(el => el.remove()); // never stack two modals
    const container = document.createElement('div');
    container.innerHTML = renderLoginModal();
    app.appendChild(container.firstElementChild);

    initLoginModal((username, isNewAccount) => {
      if (isNewAccount) {
        initPlayer(username);
      } else {
        const player = getPlayer();
        if (player.name !== username) {
          player.name = username;
          savePlayer(player);
        }
      }
      navigate('/dashboard');
    });
  };

  if (startBtn) startBtn.addEventListener('click', openAuth);
  if (enterBtn) enterBtn.addEventListener('click', () => navigate('/dashboard'));
  if (headerLoginBtn) headerLoginBtn.addEventListener('click', openAuth);

  // Live Compiler Showcase tabs & buttons
  const tabsWrap = document.getElementById('demo-lang-tabs');
  const codeView = document.getElementById('demo-code-view');
  const termView = document.getElementById('demo-terminal-view');
  const filenameEl = document.getElementById('demo-filename');
  const btnDiag = document.getElementById('btn-demo-diag');
  const btnFix = document.getElementById('btn-demo-fix');

  const updateDemo = (lang, mode) => {
    currentDemoLang = lang;
    demoMode = mode;
    const data = DEMO_SNIPPETS[lang];
    if (!data) return;

    if (filenameEl) filenameEl.textContent = data.file;
    if (codeView) codeView.textContent = mode === 'fixed' ? data.fixed : data.buggy;
    [codeView, termView].forEach(el => { if (!el) return; el.classList.remove('demo-swap'); void el.offsetWidth; el.classList.add('demo-swap'); });
    if (termView) {
      if (mode === 'fixed') {
        termView.style.color = 'var(--accent-success)';
        termView.textContent = data.diagFix;
      } else {
        termView.style.color = 'var(--accent-danger)';
        termView.textContent = data.diagBug;
      }
    }
  };

  if (tabsWrap) {
    tabsWrap.querySelectorAll('.demo-tab-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        tabsWrap.querySelectorAll('.demo-tab-btn').forEach(b => b.classList.remove('active'));
        e.currentTarget.classList.add('active');
        const lang = e.currentTarget.getAttribute('data-lang');
        updateDemo(lang, 'buggy');
      });
    });
  }

  if (btnDiag) {
    btnDiag.addEventListener('click', () => {
      updateDemo(currentDemoLang, 'buggy');
    });
  }

  if (btnFix) {
    btnFix.addEventListener('click', () => {
      updateDemo(currentDemoLang, 'fixed');
    });
  }
}

export function cleanup() {}
