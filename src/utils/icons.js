// One icon system for the whole app: inline SVG, drawn in currentColor so every icon follows the theme.
// UI glyphs are 24px stroke icons; language and company marks are filled glyphs. Nothing here is an emoji
// and nothing loads a font, so icons never flash as raw ligature text.
import { GLYPHS, BRANDS } from './icon-data.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function a11y(label) {
  return label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"';
}

/**
 * icon('bug') -> inline <svg>. Options: size (px, default 18), cls (extra classes), label (makes it a labelled
 * image instead of decorative), stroke (stroke width, default 1.75).
 */
export function icon(name, { size = 18, cls = '', label = '', stroke = 1.75 } = {}) {
  const body = GLYPHS[name] || GLYPHS['circle-dot'];
  return `<svg class="ico${cls ? ' ' + cls : ''}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round" focusable="false" ${a11y(label)}>${body}</svg>`;
}

/** brand('python') / brand('google'): filled mark in currentColor. Unknown ids fall back to a monogram. */
export function brand(id, { size = 18, cls = '', label = '' } = {}) {
  const b = BRANDS[id] || { vb: '0 0 24 24', body: `<text x="12" y="12" dy=".36em" text-anchor="middle" font-size="12" font-weight="800" font-family="Geist, system-ui, sans-serif">${esc(String(id).charAt(0).toUpperCase())}</text>` };
  return `<svg class="ico ico-brand${cls ? ' ' + cls : ''}" width="${size}" height="${size}" viewBox="${b.vb}" fill="currentColor" focusable="false" ${a11y(label)}>${b.body}</svg>`;
}

/** Language id (c, cpp, java, python) -> its mark; 'all' gets the stacked-layers glyph. */
export function langIcon(lang, opts = {}) {
  const id = String(lang || '').toLowerCase().replace('c++', 'cpp');
  if (BRANDS[id] && ['c', 'cpp', 'java', 'python'].includes(id)) return brand(id, opts);
  return icon('layers', opts);
}

// ---- Content icons. Zones, bosses and achievements carry a glyph name in their own data (`icon: 'castle'`);
// each one names what the thing is about (a boss's glyph is the data structure it is built around). ----

// The six learning modules, in path order. Shared by the landing page and the dashboard.
export const MODULE_ICONS = {
  learn: 'book-open',
  hunt: 'bug',
  errors: 'triangle-alert',
  codeiq: 'brain',
  boss: 'swords',
  vault: 'briefcase'
};

const glyphOf = (item, fallback) => (item && GLYPHS[item.icon] ? item.icon : fallback);
export const zoneIcon = (zone, opts) => icon(glyphOf(zone, 'map'), opts);
export const bossIcon = (boss, opts) => icon(glyphOf(boss, 'skull'), opts);
export const achievementIcon = (ach, opts) => icon(glyphOf(ach, 'award'), opts);

/**
 * The HUNT mark: a reticle drawn from two code chevrons, with the target dot in the middle.
 * `tile` draws the filled square used for the favicon and app icon; without it the mark is a bare outline glyph.
 */
export function logoMark({ size = 22, cls = '', tile = true } = {}) {
  const strokes = '<path d="M11.8 9.6 6 16l5.8 6.4"/><path d="M20.2 9.6 26 16l-5.8 6.4"/><path d="M16 5v3.6M16 23.4V27"/>';
  if (!tile) {
    return `<svg class="ico hunt-mark${cls ? ' ' + cls : ''}" width="${size}" height="${size}" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${strokes}<circle cx="16" cy="16" r="2.7" fill="currentColor" stroke="none"/></svg>`;
  }
  return `<svg class="hunt-mark is-tile${cls ? ' ' + cls : ''}" width="${size}" height="${size}" viewBox="0 0 32 32" aria-hidden="true" focusable="false"><rect width="32" height="32" rx="8.5" fill="var(--mark-bg)"/><g fill="none" stroke="var(--mark-fg)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${strokes}</g><circle cx="16" cy="16" r="2.7" fill="var(--mark-fg)"/></svg>`;
}
