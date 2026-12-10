// landing.js — Minimalist Compiler-Style Landing Page for HUNT
import { getPlayer, savePlayer, initPlayer } from '../game/player.js';
import { getChallengesByDifficulty, getAllChallenges } from '../data/challenges.js';
import { getZones } from '../data/zones.js';
import { getAllRanks } from '../game/xp.js';
import { navigate } from '../router.js';
import { themeToggleHtml } from '../utils/theme.js';
import { escapeHtml } from '../utils/helpers.js';
import { isLoggedIn, renderLoginModal, initLoginModal } from '../game/auth.js';

// Interactive snippets for live compiler demo on the hero
const DEMO_SNIPPETS = {
  c: {
    lang: 'C (GCC 13)',
    file: 'main.c',
    buggy: `#include <stdio.h>\n\nint main() {\n    float score = 98.5;\n    // BUG: Wrong format specifier for float\n    printf("Final Score: %d\\n", score);\n    return 0;\n}`,
    fixed: `#include <stdio.h>\n\nint main() {\n    float score = 98.5;\n    // FIXED: Use %f for floating point\n    printf("Final Score: %.1f\\n", score);\n    return 0;\n}`,
    diagBug: `[HUNT Virtual GCC 13.2.0 - Target: x86_64-elf]\nmain.c:6:27: warning: format '%d' expects argument of type 'int', but argument has type 'double' [-Wformat=]\n  6 |     printf("Final Score: %d\\n", score);\n    |                          ~^\n    |                          %f\nProgram output:\nFinal Score: 0\n(Exit code 0, logic defect detected)`,
    diagFix: `[HUNT Virtual GCC 13.2.0 - Target: x86_64-elf]\n✓ Compilation successful: main.c -> a.out (0 warnings)\n----------------------------------------\nFinal Score: 98.5\n----------------------------------------\nProgram exited with code 0 (runtime: 14ms)`
  },
  cpp: {
    lang: 'C++ (Clang 17)',
    file: 'solution.cpp',
    buggy: `#include <iostream>\n#include <vector>\n\n// BUG: Passed by value (copy), caller vector not mutated\nvoid add_bonus(std::vector<int> scores) {\n    scores.push_back(100);\n}`,
    fixed: `#include <iostream>\n#include <vector>\n\n// FIXED: Passed by reference with &\nvoid add_bonus(std::vector<int> &scores) {\n    scores.push_back(100);\n}`,
    diagBug: `[HUNT Virtual Clang / G++ 17.0.1]\nsolution.cpp:5:33: warning: parameter 'scores' passed by value; modifications will not persist [-Wunused-value]\n  -> In C++, mutating collections requires pass-by-reference: 'std::vector<int>& scores'`,
    diagFix: `[HUNT Virtual Clang / G++ 17.0.1]\n✓ Compilation successful: solution.cpp -> ./solution (0 errors, 0 warnings)\n----------------------------------------\nVector updated in-place: size = 1, back = 100\n----------------------------------------\nProcess terminated with code 0 (runtime: 18ms)`
  },
  java: {
    lang: 'Java (OpenJDK 21)',
    file: 'Auth.java',
    buggy: `public class Auth {\n    public static boolean verify(String input) {\n        // BUG: '==' compares object reference addresses, not characters\n        if (input == "HUNTER_KEY") {\n            return true;\n        }\n        return false;\n    }\n}`,
    fixed: `public class Auth {\n    public static boolean verify(String input) {\n        // FIXED: String.equals() compares text contents\n        if ("HUNTER_KEY".equals(input)) {\n            return true;\n        }\n        return false;\n    }\n}`,
    diagBug: `[HUNT Virtual OpenJDK 21.0.2 - javac & JVM HotSpot]\nAuth.java:4: warning: comparing Strings with '==' tests object identity, not value equality [-Wstring-compare]\n        if (input == "HUNTER_KEY")\n            ^~~~~~~~~~~~~~~~~~~~~\n  note: use "HUNTER_KEY".equals(input) instead\nTest result: FAILED (Strings created via new String() fail comparison)`,
    diagFix: `[HUNT Virtual OpenJDK 21.0.2 - javac & JVM HotSpot]\n✓ javac compiled Auth.java without warnings\n✓ Running JVM: java Auth\n----------------------------------------\nVerification passed: String value equality affirmed.\n----------------------------------------\nBUILD SUCCESSFUL (Total time: 24ms)`
  },
  python: {
    lang: 'Python (3.12)',
    file: 'main.py',
    buggy: `def two_sum(arr, target):\n    l, r = 0, len(arr) # BUG: out of bounds index\n    while l < r:\n        s = arr[l] + arr[r]\n        if s == target: return True\n        elif s < target: l += 1\n        else: r -= 1\n    return False`,
    fixed: `def two_sum(arr, target):\n    l, r = 0, len(arr) - 1 # FIXED: valid right pointer index\n    while l < r:\n        s = arr[l] + arr[r]\n        if s == target: return True\n        elif s < target: l += 1\n        else: r -= 1\n    return False`,
    diagBug: `[HUNT Python 3.12 Virtual Runtime]\nTraceback (most recent call last):\n  File "main.py", line 4, in two_sum\n    s = arr[l] + arr[r]\nIndexError: list index out of range (r was initialized to len(arr))`,
    diagFix: `[HUNT Python 3.12 Virtual Runtime]\n----------------------------------------\ntwo_sum([2, 7, 11, 15], 9) -> True\ntwo_sum([1, 2, 3], 10) -> False\n----------------------------------------\nProcess finished with exit code 0 (runtime: 11ms)`
  }
};

let currentDemoLang = 'c';
let demoMode = 'buggy'; // 'buggy' or 'fixed'

export function render(params) {
  const player = getPlayer();
  const ranks = Object.values(getAllRanks()).slice(0, 7);

  return `
  <div class="landing-page">
    <style>
      .landing-page {
        color: var(--text-primary);
        background: var(--bg-primary);
        font-family: var(--font-body);
      }

      /* Clean Nav */
      .landing-nav-bar {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 1rem 2rem;
        border-bottom: 1px solid var(--border-color);
        background: var(--bg-secondary);
        position: sticky;
        top: 0;
        z-index: 100;
      }

      .landing-brand {
        display: flex;
        align-items: center;
        gap: 0.6rem;
        font-family: var(--font-code);
        font-weight: 700;
        font-size: 1.1rem;
        color: var(--text-heading);
        text-decoration: none;
      }

      .brand-dot {
        width: 8px;
        height: 8px;
        background: var(--accent-primary);
        border-radius: 50%;
      }

      .landing-nav-links {
        display: flex;
        gap: 1.5rem;
        align-items: center;
      }

      /* Desktop: the wrapper disappears from layout, so the links sit in the nav exactly as before. */
      .landing-nav-menu { display: contents; }
      .landing-menu-btn { display: none; }

      .nav-link-item {
        color: var(--text-secondary);
        text-decoration: none;
        font-size: 0.875rem;
        font-weight: 500;
        transition: color 0.15s ease;
      }
      .nav-link-item:hover { color: var(--text-heading); }

      .btn-nav-auth {
        background: var(--bg-tertiary);
        border: 1px solid var(--border-color);
        color: var(--text-heading);
        padding: 0.4rem 0.9rem;
        border-radius: var(--radius-sm);
        font-size: 0.85rem;
        font-weight: 600;
        cursor: pointer;
        text-decoration: none;
        transition: all 0.15s ease;
      }
      .btn-nav-auth:hover {
        background: var(--bg-card-hover, var(--bg-262a33));
        border-color: var(--accent-secondary, var(--bd-7bd0ff));
        color: var(--accent-secondary, var(--tx-7bd0ff));
      }

      /* Hero Section */
      .hero-wrap {
        padding: 4rem 1.5rem 3rem;
        max-width: 1160px;
        margin: 0 auto;
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
      }

      .hero-badge-tag {
        display: inline-flex;
        align-items: center;
        gap: 0.5rem;
        padding: 0.25rem 0.8rem;
        border-radius: var(--radius-full);
        background: var(--bg-secondary);
        border: 1px solid var(--border-color);
        font-family: var(--font-code);
        font-size: 0.78rem;
        color: var(--text-secondary);
        margin-bottom: 1.5rem;
      }

      .hero-title {
        font-size: clamp(2.4rem, 5vw, 3.8rem);
        font-weight: 800;
        letter-spacing: -0.03em;
        line-height: 1.1;
        color: var(--text-heading);
        margin: 0 0 1.25rem 0;
        max-width: 800px;
      }

      .hero-sub {
        font-size: 1.1rem;
        line-height: 1.6;
        color: var(--text-secondary);
        max-width: 640px;
        margin: 0 0 2rem 0;
      }

      .hero-ctas {
        display: flex;
        gap: 1rem;
        flex-wrap: wrap;
        justify-content: center;
        margin-bottom: 3.5rem;
      }

      .btn-hero-primary {
        background: var(--primary-container, var(--bg-10b981));
        color: var(--on-accent-2);
        border: 1px solid rgba(var(--rgb-4edea3), 0.3);
        padding: 0.75rem 1.8rem;
        border-radius: var(--radius-sm);
        font-weight: 700;
        font-size: 0.95rem;
        cursor: pointer;
        text-decoration: none;
        box-shadow: 0 4px 15px rgba(var(--rgb-4edea3), 0.2);
        transition: all 0.15s ease;
      }
      .btn-hero-primary:hover {
        background: var(--primary, var(--bg-4edea3));
        color: var(--on-accent-2);
        box-shadow: var(--glow-primary);
        transform: translateY(-2px);
      }

      .btn-hero-secondary {
        background: var(--bg-secondary);
        color: var(--text-primary);
        border: 1px solid var(--border-color);
        padding: 0.75rem 1.5rem;
        border-radius: var(--radius-sm);
        font-weight: 600;
        font-size: 0.95rem;
        cursor: pointer;
        text-decoration: none;
        transition: all 0.15s ease;
      }
      .btn-hero-secondary:hover {
        background: var(--bg-tertiary);
        color: var(--text-heading);
      }

      /* Live Interactive Compiler Showcase */
      .live-compiler-card {
        width: 100%;
        max-width: 860px;
        background: var(--bg-0d1117);
        border: 1px solid var(--border-color);
        border-radius: var(--radius-lg);
        overflow: hidden;
        text-align: left;
        box-shadow: 0 20px 48px rgba(0, 0, 0, 0.5);
      }

      .compiler-window-bar {
        background: var(--bg-161b22);
        border-bottom: 1px solid var(--border-color);
        padding: 0.5rem 1rem;
        display: flex;
        justify-content: space-between;
        align-items: center;
        flex-wrap: wrap;
        gap: 0.5rem;
      }

      .window-dots {
        display: flex;
        gap: 6px;
      }
      .w-dot {
        width: 10px;
        height: 10px;
        border-radius: 50%;
        background: var(--bg-30363d);
      }

      .demo-lang-tabs {
        display: flex;
        gap: 4px;
        background: var(--bg-0d1117);
        padding: 2px;
        border-radius: var(--radius-sm);
        border: 1px solid var(--border-color);
      }

      .demo-tab-btn {
        background: transparent;
        border: none;
        color: var(--text-secondary);
        font-family: var(--font-code);
        font-size: 0.75rem;
        padding: 0.3rem 0.65rem;
        border-radius: 3px;
        cursor: pointer;
        transition: all 0.15s ease;
      }
      .demo-tab-btn:hover { color: var(--text-primary); }
      .demo-tab-btn.active {
        background: var(--bg-tertiary);
        color: var(--tx-f0f6fc);
        font-weight: 600;
      }

      .compiler-demo-controls {
        display: flex;
        gap: 0.5rem;
      }

      .btn-demo-action {
        padding: 0.3rem 0.75rem;
        font-size: 0.75rem;
        font-weight: 600;
        border-radius: 3px;
        cursor: pointer;
        border: 1px solid var(--border-color);
        transition: all 0.15s ease;
      }

      .btn-action-diag {
        background: var(--bg-tertiary);
        color: var(--text-primary);
      }
      .btn-action-diag:hover { background: var(--bg-283038); }

      .btn-action-fix {
        background: rgba(var(--rgb-3fb950), 0.15);
        color: var(--accent-primary);
        border-color: rgba(var(--rgb-3fb950), 0.3);
      }
      .btn-action-fix:hover { background: rgba(var(--rgb-3fb950), 0.25); }

      .compiler-demo-code {
        margin: 0;
        padding: 1.25rem 1.5rem;
        font-family: var(--font-code);
        font-size: 0.85rem;
        line-height: 1.55;
        color: var(--tx-e6edf3);
        background: var(--bg-090d12);
        overflow-x: auto;
        min-height: 160px;
        white-space: pre;
      }

      .compiler-demo-terminal {
        border-top: 1px solid var(--border-color);
        background: var(--bg-05080c);
        padding: 1rem 1.5rem;
        font-family: var(--font-code);
        font-size: 0.8rem;
        line-height: 1.5;
        min-height: 110px;
        white-space: pre-wrap;
      }

      /* Stats Counter Strip */
      .numbers-strip {
        background: var(--bg-secondary);
        border-top: 1px solid var(--border-color);
        border-bottom: 1px solid var(--border-color);
        padding: 2.5rem 1.5rem;
      }

      .numbers-grid {
        max-width: 1040px;
        margin: 0 auto;
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
        gap: 2rem;
      }

      .number-item h3 {
        font-family: var(--font-code);
        font-size: 1.8rem;
        font-weight: 700;
        color: var(--text-heading);
        margin: 0 0 0.25rem 0;
      }

      .number-item p {
        margin: 0;
        font-size: 0.85rem;
        color: var(--text-muted);
      }

      /* 5 Pillars Section */
      .pillars-section {
        max-width: 1120px;
        margin: 0 auto;
        padding: 5rem 1.5rem;
      }

      .section-heading-area {
        margin-bottom: 3rem;
        text-align: left;
      }

      .section-eyebrow {
        font-family: var(--font-code);
        font-size: 0.78rem;
        color: var(--accent-secondary);
        text-transform: uppercase;
        letter-spacing: 0.05em;
        margin-bottom: 0.5rem;
      }

      .section-main-title {
        font-size: 1.8rem;
        font-weight: 700;
        color: var(--text-heading);
        margin: 0 0 0.5rem 0;
        letter-spacing: -0.02em;
      }

      .section-desc {
        color: var(--text-secondary);
        font-size: 0.95rem;
        margin: 0;
        max-width: 600px;
      }

      .pillars-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
        gap: 1.5rem;
      }

      .pillar-card {
        background: var(--bg-secondary);
        border: 1px solid var(--border-color);
        border-radius: var(--radius-md);
        padding: 1.5rem;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        transition: border-color 0.15s ease;
      }
      .pillar-card:hover { border-color: var(--bd-444d56); }

      .pillar-header {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        margin-bottom: 0.75rem;
      }

      .pillar-icon {
        font-size: 1.3rem;
      }

      .pillar-num {
        font-family: var(--font-code);
        font-size: 0.75rem;
        color: var(--text-muted);
      }

      .pillar-card h3 {
        font-size: 1.1rem;
        font-weight: 700;
        color: var(--text-heading);
        margin: 0 0 0.5rem 0;
      }

      .pillar-card p {
        color: var(--text-secondary);
        font-size: 0.875rem;
        line-height: 1.5;
        margin: 0 0 1.25rem 0;
        flex: 1;
      }

      .pillar-tag {
        font-size: 0.72rem;
        font-family: var(--font-code);
        padding: 0.2rem 0.5rem;
        border-radius: var(--radius-sm);
        background: var(--bg-tertiary);
        color: var(--text-secondary);
        display: inline-block;
        border: 1px solid var(--border-color);
      }

      /* Languages Grid */
      .langs-showcase {
        background: var(--bg-secondary);
        border-top: 1px solid var(--border-color);
        border-bottom: 1px solid var(--border-color);
        padding: 4.5rem 1.5rem;
      }

      .langs-grid {
        max-width: 1040px;
        margin: 0 auto;
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
        gap: 1.25rem;
      }

      .lang-box {
        background: var(--bg-primary);
        border: 1px solid var(--border-color);
        border-radius: var(--radius-md);
        padding: 1.25rem;
      }

      .lang-box-name {
        font-size: 1rem;
        font-weight: 700;
        color: var(--text-heading);
        margin-bottom: 0.4rem;
        font-family: var(--font-code);
      }

      .lang-box-topics {
        font-size: 0.8rem;
        color: var(--text-secondary);
        line-height: 1.5;
        margin: 0;
      }

      /* Footer */
      .landing-footer {
        padding: 3rem 1.5rem;
        text-align: center;
        border-top: 1px solid var(--border-color);
      }

      .footer-quote {
        font-size: 1.05rem;
        font-style: italic;
        color: var(--text-secondary);
        margin-bottom: 1rem;
      }

      .footer-sub {
        font-size: 0.8rem;
        color: var(--text-muted);
        font-family: var(--font-code);
      }

      .footer-credit {
        font-size: 0.9rem;
        color: var(--text-secondary);
        margin: 1.25rem 0 0.35rem;
      }

      .footer-credit a {
        color: var(--accent-primary, var(--tx-4edea3));
        font-weight: 600;
        text-decoration: none;
        border-bottom: 1px solid transparent;
        transition: border-color 0.15s ease;
      }

      .footer-credit a:hover { border-bottom-color: currentColor; }

      .footer-copy {
        font-size: 0.78rem;
        color: var(--text-muted);
        margin: 0 0 0.35rem;
      }

      .footer-tagline {
        font-size: 0.72rem;
        letter-spacing: 0.14em;
        color: var(--text-muted);
        font-family: var(--font-code);
        margin: 0;
      }
    </style>

    <!-- Top Navigation -->
    <header class="landing-nav-bar">
      <a href="#/" class="landing-brand">
        <span class="brand-dot"></span>
        <span>BUG HUNT</span>
      </a>

      <nav class="landing-nav-links" aria-label="Primary">
        <div class="landing-nav-menu" id="landingNavMenu">
          <a href="#/learn" class="nav-link-item">Learn</a>
          <a href="#/map" class="nav-link-item">Bug Hunt</a>
          <a href="#/errors" class="nav-link-item">Why It Failed</a>
          <a href="#/codeiq" class="nav-link-item">Code IQ</a>
          <a href="#/boss" class="nav-link-item">Boss Battles</a>
          <a href="#/interviews" class="nav-link-item">Interview Vault</a>
        </div>
        ${themeToggleHtml()}
        ${isLoggedIn() 
          ? `<a href="#/dashboard" class="btn-nav-auth">Dashboard &rarr;</a>` 
          : `<button class="btn-nav-auth" id="btn-login-header">Sign In</button>`
        }
        <button type="button" class="landing-menu-btn" id="landingMenuBtn" aria-label="Open menu" aria-expanded="false" aria-controls="landingNavMenu">☰</button>
      </nav>
    </header>

    <!-- Hero -->
    <section class="hero-wrap">
      <div class="hero-badge-tag">
        <span>●</span> C · C++ · Java · Python Virtual Compiler Suite
      </div>

      <h1 class="hero-title">Find the bug.<br>Fix the code. Become the Hunter.</h1>

      <p class="hero-sub">
        A gamified, compiler-first debugging practice ground. Learn programming by dissecting errors, fixing broken syntax, and mastering real compilation diagnostics.
      </p>

      <div class="hero-ctas">
        ${isLoggedIn() 
          ? `<button class="btn-hero-primary" id="btn-enter-workspace">Continue to Dashboard &rarr;</button>` 
          : `<button class="btn-hero-primary" id="btn-start-hunting">Start Debugging Free</button>`
        }
        ${isLoggedIn()
          ? `<a href="#/map" class="btn-hero-secondary">Explore 6 Zones</a>`
          : `<a href="#/map" class="btn-hero-secondary" id="btn-quick-preview">⚡ Quick Preview (No Login)</a>`
        }
      </div>

      <!-- Live Interactive Compiler Showcase -->
      <div class="live-compiler-card">
        <div class="compiler-window-bar">
          <div style="display: flex; align-items: center; gap: 0.75rem;">
            <div class="window-dots">
              <span class="w-dot"></span>
              <span class="w-dot"></span>
              <span class="w-dot"></span>
            </div>
            <span style="font-family: var(--font-code); font-size: 0.78rem; color: var(--text-muted);" id="demo-filename">main.c</span>
          </div>

          <div class="demo-lang-tabs" id="demo-lang-tabs">
            <button class="demo-tab-btn active" data-lang="c">C</button>
            <button class="demo-tab-btn" data-lang="cpp">C++</button>
            <button class="demo-tab-btn" data-lang="java">Java</button>
            <button class="demo-tab-btn" data-lang="python">Python</button>
          </div>

          <div class="compiler-demo-controls">
            <button class="btn-demo-action btn-action-diag" id="btn-demo-diag">▶ Run Diagnostic</button>
            <button class="btn-demo-action btn-action-fix" id="btn-demo-fix">✓ Apply Fix</button>
          </div>
        </div>

        <pre class="compiler-demo-code" id="demo-code-view">${escapeHtml(DEMO_SNIPPETS.c.buggy)}</pre>

        <div class="compiler-demo-terminal" id="demo-terminal-view" style="color: var(--tx-f85149);">
${escapeHtml(DEMO_SNIPPETS.c.diagBug)}
        </div>
      </div>
    </section>

    <!-- Numbers Strip -->
    <section class="numbers-strip">
      <div class="numbers-grid">
        <div class="number-item">
          <h3>${Math.floor(getAllChallenges().length / 50) * 50}+</h3>
          <p>Hand-crafted debugging challenges</p>
        </div>
        <div class="number-item">
          <h3>4 Languages</h3>
          <p>C (GCC), C++ (Clang), Java, Python</p>
        </div>
        <div class="number-item">
          <h3>6 Systems</h3>
          <p>Lessons, Hunts, Errors, Code IQ, Bosses, Interviews</p>
        </div>
        <div class="number-item">
          <h3>0ms</h3>
          <p>Safe in-browser compiler simulation</p>
        </div>
      </div>
    </section>

    <!-- 6 Core Learning Systems -->
    <section class="pillars-section">
      <div class="section-heading-area">
        <div class="section-eyebrow">Platform Architecture</div>
        <h2 class="section-main-title">Six Core Learning Systems</h2>
        <p class="section-desc">Designed to replace passive video lectures with hands-on diagnostic practice and clear cause-and-effect understanding.</p>
      </div>

      <div class="pillars-grid">
        <div class="pillar-card">
          <div>
            <div class="pillar-header">
              <span class="pillar-icon">🐛</span>
              <span class="pillar-num">MODULE 01</span>
            </div>
            <h3>Bug Hunt</h3>
            <p>Broken snippets with simulated compiler execution. Every submission teaches 5 foundational takeaways: what failed, why, the concept, the fix, and future prevention.</p>
          </div>
          <span class="pillar-tag">Compiler Simulator · 6 Zones</span>
        </div>

        <div class="pillar-card">
          <div>
            <div class="pillar-header">
              <span class="pillar-icon">📖</span>
              <span class="pillar-num">MODULE 02</span>
            </div>
            <h3>Learn the Basics</h3>
            <p>12 bite-sized interactive lessons (2–5 mins each) covering types, loops, arrays, functions, pointers, and memory with immediate verification.</p>
          </div>
          <span class="pillar-tag">12 Core Lessons · XP Rewards</span>
        </div>

        <div class="pillar-card">
          <div>
            <div class="pillar-header">
              <span class="pillar-icon">⚠️</span>
              <span class="pillar-num">MODULE 03</span>
            </div>
            <h3>Why Did It Fail?</h3>
            <p>Comprehensive error learning center across Syntax, Logical, Runtime, Type, Memory, and Compilation categories with side-by-side diffs.</p>
          </div>
          <span class="pillar-tag">Searchable Root Cause Hub</span>
        </div>

        <div class="pillar-card">
          <div>
            <div class="pillar-header">
              <span class="pillar-icon">⚡</span>
              <span class="pillar-num">MODULE 04</span>
            </div>
            <h3>Code IQ</h3>
            <p>Rapid interactive drills: predict stdout, click the incorrect line, arrange code blocks, and test syntax instincts under zero pressure.</p>
          </div>
          <span class="pillar-tag">Quick Drills & Quizzes</span>
        </div>

        <div class="pillar-card">
          <div>
            <div class="pillar-header">
              <span class="pillar-icon">⚔️</span>
              <span class="pillar-num">MODULE 05</span>
            </div>
            <h3>Boss Battles</h3>
            <p>High-stakes multi-bug trials featuring Boss HP gauges, memory leaks, multi-threaded deadlocks, and kernel algorithms.</p>
          </div>
          <span class="pillar-tag">Multi-Bug Trials · Boss HP</span>
        </div>

        <div class="pillar-card">
          <div>
            <div class="pillar-header">
              <span class="pillar-icon">🎯</span>
              <span class="pillar-num">MODULE 06</span>
            </div>
            <h3>Interview Vault</h3>
            <p>Placement-style rounds in three modes: trap MCQs, typed answers with no options (exact output, float precision, Big-O), and multi-line debugging, tagged by company pattern.</p>
          </div>
          <span class="pillar-tag">MCQ · Type-In · Debugging</span>
        </div>
      </div>
    </section>

    <!-- Language Coverage Showcase -->
    <section class="langs-showcase">
      <div style="max-width: 1040px; margin: 0 auto 2.5rem; text-align: left;">
        <div class="section-eyebrow">Language Matrix</div>
        <h2 class="section-main-title">Rigorous Polyglot Coverage</h2>
      </div>

      <div class="langs-grid">
        <div class="lang-box">
          <div class="lang-box-name">C (GCC 13)</div>
          <p class="lang-box-topics">Semicolons, printf format specifiers, pointer arithmetic, memory bounds, fork() PID semantics, and atomic spinlocks.</p>
        </div>

        <div class="lang-box">
          <div class="lang-box-name">C++ (Clang / G++)</div>
          <p class="lang-box-topics">std:: namespace scoping, pass-by-reference vector mutations, delete[] vs delete, virtual destructors, and smart pointer cycles.</p>
        </div>

        <div class="lang-box">
          <div class="lang-box-name">Java (OpenJDK 21)</div>
          <p class="lang-box-topics">String == vs .equals(), null auto-unboxing, ConcurrentModificationException, unclosed stream leaks, and hashCode contracts.</p>
        </div>

        <div class="lang-box">
          <div class="lang-box-name">Python (3.12)</div>
          <p class="lang-box-topics">Indentation syntax, mutable default parameters (memo={}), two-pointer indexing bounds, and heapq tuple comparisons.</p>
        </div>
      </div>
    </section>

    <!-- Footer -->
    <footer class="landing-footer">
      <p class="footer-quote">"Every mistake is an opportunity to learn."</p>
      <p class="footer-sub">BUG HUNT · Gamified Programming Learning & Debugging Platform · Zero Cost · Client-Side Execution</p>
      <p class="footer-credit">Designed &amp; Developed by <a href="https://github.com/Shoeb095" target="_blank" rel="noopener noreferrer">Mohammed Shoeb ↗</a></p>
      <p class="footer-copy">© 2026 Bug Hunter. An independent multi-language debugging arena.</p>
      <p class="footer-tagline">READ THE CODE. SPOT THE FLAW. SHIP THE FIX.</p>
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
      menuBtn.textContent = open ? '✕' : '☰';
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
