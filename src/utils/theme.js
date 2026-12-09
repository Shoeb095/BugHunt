// theme.js: Light / Dark theme, persisted in localStorage as `bughunt_theme` ('light' | 'dark').
// A fresh visit gets Light. The same logic runs once in index.html's <head> before first paint, so there is no flash.
export const THEME_KEY = 'bughunt_theme';
export const THEMES = ['light', 'dark'];

export function getTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    return THEMES.includes(saved) ? saved : 'light';
  } catch {
    return 'light';
  }
}

export function applyTheme(theme) {
  const t = THEMES.includes(theme) ? theme : 'light';
  const root = document.documentElement;
  root.setAttribute('data-theme', t);
  root.classList.toggle('dark', t === 'dark');
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', t === 'dark' ? '#0f131c' : '#fafafa');
  return t;
}

export function setTheme(theme) {
  const t = applyTheme(theme);
  try { localStorage.setItem(THEME_KEY, t); } catch { /* private mode: the choice just lasts for this page view */ }
  window.dispatchEvent(new CustomEvent('hunt:themechange', { detail: { theme: t } }));
  return t;
}

export function toggleTheme() {
  return setTheme(getTheme() === 'dark' ? 'light' : 'dark');
}

/** Markup for the header switch (used by the app header and the landing page). It shows the theme you would switch TO. */
export function themeToggleHtml() {
  const dark = getTheme() === 'dark';
  const label = dark ? 'Switch to light mode' : 'Switch to dark mode';
  const icon = dark ? 'light_mode' : 'dark_mode';
  return `<button type="button" class="theme-toggle" data-theme-toggle aria-label="${label}" title="${label}" aria-pressed="${dark}"><span class="material-symbols-outlined" aria-hidden="true">${icon}</span></button>`;
}

/** Bring every rendered switch in line with the current theme. */
export function syncThemeToggles() {
  const dark = getTheme() === 'dark';
  const label = dark ? 'Switch to light mode' : 'Switch to dark mode';
  document.querySelectorAll('[data-theme-toggle]').forEach(btn => {
    btn.setAttribute('aria-label', label);
    btn.setAttribute('title', label);
    btn.setAttribute('aria-pressed', String(dark));
    const icon = btn.querySelector('.material-symbols-outlined');
    if (icon) icon.textContent = dark ? 'light_mode' : 'dark_mode';
  });
}

// One delegated listener for every switch on the page; nothing else has to wire it up.
if (typeof document !== 'undefined') {
  document.addEventListener('click', (e) => {
    if (!e.target.closest('[data-theme-toggle]')) return;
    toggleTheme();
    syncThemeToggles();
  });
}
