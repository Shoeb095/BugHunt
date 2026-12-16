// contest-check.js: what a campus contest may contain, what each question is worth, and whether an answer is right.
// Shared by the contest page and the server: the server re-checks every contest answer with exactly these rules, so
// a score cannot be faked from the browser. Nothing is executed: code answers go through the token verifier.
import { catalogItem } from '../data/catalog.js';
import { getChallengeById } from '../data/challenges.js';
import { getBossById } from '../data/boss-data.js';
import { getInterviewItem } from '../data/interview-vault.js';
import { codeIqItems } from '../data/codeiq-data.js';
import { verifySubmission } from './verifier.js';
import { checkRecallAnswer } from './recall.js';
import { baseXpForEntry } from './xp-ladder.js';

export const CONTEST_MODULES = Object.freeze(['bughunt', 'interview', 'codeiq', 'boss']);
export const CONTEST_SLUG_REGEX = /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/;
export const MAX_CONTEST_QUESTIONS = 40;

/** The catalog entry for an id that can go into a contest, or null. */
export function contestItem(id) {
  const entry = catalogItem(id);
  return entry && CONTEST_MODULES.includes(entry.module) ? entry : null;
}

/** Points for solving a question in a contest: its base value on the XP ladder. */
export function contestPoints(id) {
  return baseXpForEntry(contestItem(id));
}

/** The full question data (code, options, ...) for rendering. */
export function contestQuestion(id) {
  const entry = contestItem(id);
  if (!entry) return null;
  switch (entry.module) {
    case 'bughunt': return getChallengeById(id) || null;
    case 'boss': return getBossById(id) || null;
    case 'interview': return getInterviewItem(id) || null;
    case 'codeiq': return codeIqItems.find(q => q.id === id) || null;
    default: return null;
  }
}

/**
 * Is `answer` a correct solution of question `id`? `answer` is { code } for code questions, { text } for typed and
 * predict-the-output answers, { choice } for multiple choice, { line } for find-the-line and { order } for ordering.
 */
export function checkContestAnswer(id, answer) {
  const entry = contestItem(id);
  const q = contestQuestion(id);
  if (!entry || !q || !answer || typeof answer !== 'object') return false;
  const text = (v) => (typeof v === 'string' ? v : '');
  try {
    switch (entry.module) {
      case 'bughunt':
        return verifySubmission(q, q.mode === 'predict-output' ? text(answer.text) : text(answer.code)).passed;
      case 'boss':
        return verifySubmission(q, text(answer.code)).passed;
      case 'interview':
        if (q.kind === 'viva') return Number.isInteger(answer.choice) && answer.choice === q.correctIndex;
        if (q.kind === 'recall') return checkRecallAnswer(q, text(answer.text)).correct;
        return verifySubmission(q, text(answer.code)).passed;
      case 'codeiq':
        if (q.type === 'find-line') return Number.isInteger(answer.line) && answer.line === q.incorrectLineNumber;
        if (q.type === 'order-code') return Array.isArray(answer.order) && answer.order.length === q.correctOrder.length && answer.order.join('|') === q.correctOrder.join('|');
        return Number.isInteger(answer.choice) && answer.choice === q.correctIndex;
      default:
        return false;
    }
  } catch {
    return false;
  }
}

/** Contest state at `now`: 'upcoming', 'live' or 'ended'. */
export function contestStatus(contest, now = Date.now()) {
  const start = Date.parse(contest.starts_at);
  const end = Date.parse(contest.ends_at);
  if (now < start) return 'upcoming';
  if (now > end) return 'ended';
  return 'live';
}

/** A participant's personal deadline: their countdown from joining, never later than the contest end. */
export function entryDeadline(contest, joinedAt) {
  const end = Date.parse(contest.ends_at);
  const byDuration = Date.parse(joinedAt) + Math.max(1, Number(contest.duration_minutes) || 0) * 60000;
  return new Date(Math.min(end, byDuration)).toISOString();
}

/** Rank rows of { username, score, solved, finished_at }: higher score first, then the earlier finish. */
export function rankStandings(rows) {
  return [...rows]
    .sort((a, b) => (b.score - a.score) || (Date.parse(a.finished_at || '9999') - Date.parse(b.finished_at || '9999')) || String(a.username).localeCompare(String(b.username)))
    .map((r, i) => ({ ...r, rank: i + 1 }));
}
