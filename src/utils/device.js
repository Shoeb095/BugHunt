// device.js: "Chrome on Android"-style summary of a stored User-Agent string. Shared by the server (which records it)
// and the admin page (which shows it). Display only: never used for access decisions.
//
// Order matters. Android User-Agents contain "Linux" ("Linux; Android 14; ..."), and iPhone / iPad ones contain
// "Mac OS X" ("CPU iPhone OS 17_4 like Mac OS X"), so mobile platforms are matched BEFORE Linux and macOS.
// Chrome's "desktop site" mode on Android sends a plain "X11; Linux x86_64" User-Agent; the server therefore also
// stores the Sec-CH-UA-Platform client hint, which still says "Android", and that hint wins when present.

export const PLATFORM_HINT_PREFIX = ' | platform=';

/** The string to store for a request: the User-Agent plus the platform client hint when the browser sent one. */
export function deviceRecord(userAgent, platformHint) {
  const ua = String(userAgent || '').replace(/\s+/g, ' ').trim().slice(0, 240);
  const hint = String(platformHint || '').replace(/["\s]/g, '').slice(0, 24);
  return hint ? `${ua}${PLATFORM_HINT_PREFIX}${hint}` : ua;
}

const HINT_OS = { android: 'Android', ios: 'iOS', windows: 'Windows', macos: 'macOS', chromeos: 'ChromeOS', linux: 'Linux' };

/** The operating system named by a stored record. */
export function detectOs(record) {
  const s = String(record || '');
  const hint = /\| platform=([A-Za-z ]+)/.exec(s);
  if (hint) {
    const os = HINT_OS[hint[1].replace(/\s+/g, '').toLowerCase()];
    if (os) return os;
  }
  if (/Android/i.test(s)) return 'Android';
  if (/iPhone|iPad|iPod/.test(s)) return 'iOS';
  if (/Windows/.test(s)) return 'Windows';
  if (/CrOS/.test(s)) return 'ChromeOS';
  if (/Mac OS X|Macintosh/.test(s)) return 'macOS';
  if (/Linux|X11/.test(s)) return 'Linux';
  return 'Unknown OS';
}

export function detectBrowser(record) {
  const s = String(record || '');
  if (/Edg(e|A|iOS)?\//.test(s)) return 'Edge';
  if (/OPR\/|Opera/.test(s)) return 'Opera';
  if (/SamsungBrowser\//.test(s)) return 'Samsung Internet';
  if (/Firefox\/|FxiOS/.test(s)) return 'Firefox';
  if (/Chrome\/|CriOS/.test(s)) return 'Chrome';
  if (/Safari\//.test(s)) return 'Safari';
  if (/curl|node|undici|python|axios/i.test(s)) return 'Script';
  return 'Browser';
}

export function deviceSummary(record) {
  const s = String(record || '').trim();
  if (!s) return 'Unknown device';
  if (/^created by administrator$/i.test(s)) return 'Created by administrator';
  return `${detectBrowser(s)} on ${detectOs(s)}`;
}
