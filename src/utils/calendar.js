// calendar.js — Google Calendar URL builder and 60s client-side contest feed deduplication.
// Pure module (no browser-global top-level access so tests can import directly in Node).
export const CONTEST_PUBLIC_ORIGIN = 'https://bug-hunt-iota.vercel.app';
const CONTEST_FEED_TTL_MS = 60 * 1000;

let cachedFeed = null;
let cachedAt = 0;
let inflight = null;

export function toGoogleCalendarUtc(value) {
  const ms = typeof value === 'number' ? value : Date.parse(value);
  if (!Number.isFinite(ms)) return '';
  return new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

export function contestPublicUrl(slug) {
  const clean = encodeURIComponent(String(slug || '').trim());
  return `${CONTEST_PUBLIC_ORIGIN}/contest/${clean}`;
}

export function buildGoogleCalendarUrl(contest) {
  if (!contest) return '';
  const title = `[BugHunt Contest] ${String(contest.title || 'Coding Contest').trim()}`;
  const startUtc = toGoogleCalendarUtc(contest.starts_at);
  const endUtc = toGoogleCalendarUtc(contest.ends_at);
  const joinUrl = contestPublicUrl(contest.slug);

  const details = [
    `Join BugHunt Contest: ${joinUrl}`,
    contest.duration_minutes ? `Duration: ${contest.duration_minutes} minutes` : '',
    contest.description ? String(contest.description).trim() : '',
    'Reminder: Sign in 5 minutes early before starting your contest timer.'
  ].filter(Boolean).join('\n\n');

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title
  });
  if (startUtc && endUtc) {
    params.set('dates', `${startUtc}/${endUtc}`);
  }
  params.set('details', details);
  params.set('location', joinUrl);
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/**
 * Fetches live + upcoming public contests at most once per 60s without background polling.
 */
export function getPublicContests(fetcher, { force = false } = {}) {
  const now = Date.now();
  if (!force && cachedFeed && (now - cachedAt) < CONTEST_FEED_TTL_MS) {
    return Promise.resolve(cachedFeed);
  }
  if (inflight) return inflight;

  inflight = Promise.resolve()
    .then(() => fetcher())
    .then(res => {
      const nowMs = Date.now();
      const rawLive = Array.isArray(res?.contests) ? res.contests : [];
      const rawUpcoming = Array.isArray(res?.upcoming) ? res.upcoming : [];
      const feed = {
        ok: Boolean(res && res.ok),
        contests: rawLive.filter(c => Date.parse(c.starts_at) <= nowMs && Date.parse(c.ends_at) >= nowMs),
        upcoming: rawUpcoming.filter(c => Date.parse(c.starts_at) > nowMs && Date.parse(c.ends_at) >= nowMs)
      };
      if (res && res.ok) {
        cachedFeed = feed;
        cachedAt = nowMs;
      }
      return feed;
    })
    .catch(() => ({ ok: false, contests: [], upcoming: [] }))
    .finally(() => {
      inflight = null;
    });

  return inflight;
}

export function resetPublicContestCache() {
  cachedFeed = null;
  cachedAt = 0;
  inflight = null;
}
