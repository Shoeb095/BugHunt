// track.js: the learner's chosen language track (All / C / C++ / Java / Python).
// One value, stored in localStorage, read by the dashboard, Bug Hunt map, Why Did It Fail, CodeIQ Arena, Boss Battles
// and the Interview Vault so the choice follows the learner from module to module.
export const TRACK_KEY = 'bughunt_track';
export const TRACKS = [
  { id: 'all', label: 'All Languages' },
  { id: 'c', label: 'C' },
  { id: 'cpp', label: 'C++' },
  { id: 'java', label: 'Java' },
  { id: 'python', label: 'Python' }
];
export const TRACK_IDS = TRACKS.map(t => t.id);
export const TRACK_CHANGED_EVENT = 'hunt:trackchange';

export function getTrack() {
  try {
    const v = localStorage.getItem(TRACK_KEY);
    return TRACK_IDS.includes(v) ? v : 'all';
  } catch { return 'all'; }
}

export function setTrack(id) {
  const next = TRACK_IDS.includes(id) ? id : 'all';
  try { localStorage.setItem(TRACK_KEY, next); } catch { /* storage unavailable: the choice lasts for this page only */ }
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(TRACK_CHANGED_EVENT, { detail: next }));
  return next;
}

export function trackLabel(id) {
  return (TRACKS.find(t => t.id === id) || TRACKS[0]).label;
}

/** `{ done, total }` for items that carry a `.language` and an `.id`, limited to `track` ('all' = everything). */
export function countFor(items, doneIds, track = 'all') {
  const done = new Set(doneIds || []);
  const list = track === 'all' ? items : items.filter(i => (i.language || 'c') === track);
  return { done: list.filter(i => done.has(i.id)).length, total: list.length };
}
