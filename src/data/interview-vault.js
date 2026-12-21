// interview-vault.js — Interview Vault module (#/interviews): company/tier metadata, normalised items, validators.
// Three modes. Mode 1 Conceptual & Trap MCQs: interview-viva.js + interview-viva-placement.js. Mode 2 Active Recall
// (type-in, no options): interview-recall.js, checked by src/game/recall.js. Mode 3 Multi-Line Debugging:
// interview-debug.js + interview-debug-placement.js, checked by the token verifier.
import { vivaItems as rawViva } from './interview-viva.js';
import { placementVivaItems } from './interview-viva-placement.js';
import { recallItems as rawRecall } from './interview-recall.js';
import { debugItems as rawDebug } from './interview-debug.js';
import { placementDebugItems } from './interview-debug-placement.js';

export const VIVA_XP = 60;
export const RECALL_XP = 90;
export const DEBUG_XP = 120;

/** Company tags are interview *patterns*, not claims about specific official papers.
 *  `color` is a CSS variable (see theme.css) so each theme can use a readable shade. */
export const COMPANIES = [
  { id: 'google', label: 'Google', color: 'var(--co-google)' },
  { id: 'microsoft', label: 'Microsoft', color: 'var(--co-microsoft)' },
  { id: 'nvidia', label: 'NVIDIA', color: 'var(--co-nvidia)' },
  { id: 'qualcomm', label: 'Qualcomm', color: 'var(--co-qualcomm)' },
  { id: 'mediatek', label: 'MediaTek', color: 'var(--co-mediatek)' },
  { id: 'amazon', label: 'Amazon', color: 'var(--co-amazon)' },
  { id: 'oracle', label: 'Oracle', color: 'var(--co-oracle)' },
  { id: 'cisco', label: 'Cisco', color: 'var(--co-cisco)' },
  { id: 'samsung', label: 'Samsung R&D', color: 'var(--co-samsung)' },
  { id: 'zoho', label: 'Zoho', color: 'var(--co-zoho)' },
  { id: 'tcs', label: 'TCS (NQT / Digital)', color: 'var(--co-tcs)' },
  { id: 'infosys', label: 'Infosys (SP / DSE)', color: 'var(--co-infosys)' },
  { id: 'wipro', label: 'Wipro', color: 'var(--co-wipro)' },
  { id: 'cognizant', label: 'Cognizant (GenC)', color: 'var(--co-cognizant)' },
  { id: 'accenture', label: 'Accenture', color: 'var(--co-accenture)' },
  { id: 'capgemini', label: 'Capgemini', color: 'var(--co-capgemini)' },
  { id: 'hcltech', label: 'HCLTech', color: 'var(--co-hcltech)' },
  { id: 'techmahindra', label: 'Tech Mahindra', color: 'var(--co-techmahindra)' },
  { id: 'deloitte', label: 'Deloitte', color: 'var(--co-deloitte)' }
];

export const TIERS = [
  { id: 'fresher', label: 'Fresher / Campus', color: 'var(--tier-fresher)' },
  { id: 'experienced', label: 'Experienced / Systems', color: 'var(--tier-experienced)' }
];

export const LANGUAGES = [
  { id: 'c', label: 'C' },
  { id: 'cpp', label: 'C++' },
  { id: 'java', label: 'Java' },
  { id: 'python', label: 'Python' }
];

export const COMPANY_BY_ID = Object.fromEntries(COMPANIES.map(c => [c.id, c]));
export const TIER_BY_ID = Object.fromEntries(TIERS.map(t => [t.id, t]));

export const YEARS = ['2026', '2025', '2024', '2023'];
export const SOURCE_TYPES = ['Pattern', 'Style', '2026 Prep'];
export const YEAR_FILTERS = [
  { id: 'all', label: 'All Years' },
  { id: '2026', label: '2026' },
  { id: '2025', label: '2025' },
  { id: '2024', label: '2024' },
  { id: '2023', label: '2023 & Earlier' }
];

export function matchesYearFilter(itemYear, yearFilter) {
  if (!yearFilter || yearFilter === 'all') return true;
  const y = String(itemYear ?? '').trim();
  if (!y) return false;
  if (yearFilter === '2023') return Number(y) <= 2023;
  return y === String(yearFilter);
}

export const vivaItems = [...rawViva, ...placementVivaItems].map(item => ({
  ...item,
  kind: 'viva',
  xp: VIVA_XP,
  question: item.question || 'What is the correct answer?'
}));

export const recallItems = rawRecall.map(item => ({
  ...item,
  kind: 'recall',
  xp: RECALL_XP
}));

export const debugItems = [...rawDebug, ...placementDebugItems].map(item => ({
  ...item,
  kind: 'debug',
  xp: DEBUG_XP,
  // the shape verifier.js expects
  mode: 'fix-code'
}));

export const allInterviewItems = [...vivaItems, ...recallItems, ...debugItems];

export function getInterviewItem(id) {
  return allInterviewItems.find(i => i.id === id) || null;
}

/** Filter by tier ('all' | id), company ('all' | id), language ('all' | id) and year ('all' | '2026' | '2025' | '2024' | '2023'). */
export function filterItems(items, { tier = 'all', company = 'all', language = 'all', year = 'all' } = {}) {
  return items.filter(i =>
    (tier === 'all' || i.tier === tier) &&
    (company === 'all' || i.company === company) &&
    (language === 'all' || i.language === language) &&
    matchesYearFilter(i.year, year));
}

const nonEmpty = v => typeof v === 'string' && v.trim().length > 0;
const countLines = s => String(s).split('\n').length;

/** Shared checks; returns a list of problems (empty = fine). Used by the page as a safety net and by the tests. */
export function validateInterviewItem(item) {
  const problems = [];
  if (!nonEmpty(item.id) || !/^[a-zA-Z0-9_\-.:]{1,64}$/.test(item.id)) problems.push('bad id');
  if (!COMPANY_BY_ID[item.company]) problems.push(`unknown company ${item.company}`);
  if (!TIER_BY_ID[item.tier]) problems.push(`unknown tier ${item.tier}`);
  if (!LANGUAGES.some(l => l.id === item.language)) problems.push(`unknown language ${item.language}`);
  const yr = String(item.year ?? '');
  if (!/^\d{4}$/.test(yr) || Number(yr) < 2020 || Number(yr) > 2027) problems.push(`bad year ${item.year}`);
  if (!SOURCE_TYPES.includes(item.sourceType)) problems.push(`unknown sourceType ${item.sourceType}`);
  if (!nonEmpty(item.title)) problems.push('missing title');
  if (!nonEmpty(item.topic)) problems.push('missing topic');

  if (item.kind === 'viva') {
    if (!nonEmpty(item.code)) problems.push('empty code snippet');
    else {
      const lines = item.code.split('\n').filter(l => l.trim()).length;
      if (lines < 3 || lines > 8) problems.push(`snippet has ${lines} non-empty lines (needs 3-8)`);
    }
    if (!nonEmpty(item.question)) problems.push('missing question');
    if (!Array.isArray(item.options) || item.options.length !== 4) problems.push('needs exactly 4 options');
    else {
      if (!item.options.every(nonEmpty)) problems.push('an option is empty');
      if (new Set(item.options.map(o => o.trim().toLowerCase())).size !== 4) problems.push('duplicate options');
      if (!Number.isInteger(item.correctIndex) || item.correctIndex < 0 || item.correctIndex > 3) problems.push('correctIndex is not an option');
    }
    if (!nonEmpty(item.explanation)) problems.push('missing explanation');
    if (!nonEmpty(item.howToSay)) problems.push('missing viva tip');
    if (item.xp !== VIVA_XP) problems.push('wrong xp');
  } else if (item.kind === 'recall') {
    if (!nonEmpty(item.code)) problems.push('empty code snippet');
    else {
      const lines = item.code.split('\n').filter(l => l.trim()).length;
      if (lines < 1 || lines > 12) problems.push(`snippet has ${lines} non-empty lines (needs 1-12)`);
    }
    if (!nonEmpty(item.question)) problems.push('missing question');
    if (!['output', 'complexity'].includes(item.answerType)) problems.push(`unknown answerType ${item.answerType}`);
    if (!nonEmpty(item.answer)) problems.push('missing answer');
    if ('options' in item) problems.push('active recall items must not have options');
    if (!nonEmpty(item.explanation)) problems.push('missing explanation');
    if (item.xp !== RECALL_XP) problems.push('wrong xp');
  } else if (item.kind === 'debug') {
    if (!nonEmpty(item.scenario)) problems.push('missing scenario');
    if (/\bline\s*\d+/i.test(item.scenario || '')) problems.push('scenario reveals a line number');
    if (!nonEmpty(item.buggyCode)) problems.push('empty starter code');
    else {
      const n = countLines(item.buggyCode);
      if (n < 12 || n > 25) problems.push(`starter code has ${n} lines (needs 12-25)`);
    }
    if (!nonEmpty(item.correctCode)) problems.push('empty reference fix');
    if (item.buggyCode && item.correctCode && item.buggyCode.trim() === item.correctCode.trim()) problems.push('fix equals starter');
    if (!Array.isArray(item.tests) || item.tests.length < 1) problems.push('needs at least one test');
    else if (!item.tests.every(t => nonEmpty(t.name) && nonEmpty(t.expected) && nonEmpty(t.buggy))) problems.push('a test lacks name/expected/buggy');
    if (!Array.isArray(item.hints) || item.hints.length < 2 || !item.hints.every(nonEmpty)) problems.push('needs 2 hints');
    const iv = item.interviewer || {};
    if (!nonEmpty(iv.rootCause) || !nonEmpty(iv.edgeCases) || !nonEmpty(iv.complexity)) problems.push('interviewer breakdown incomplete');
    if (item.xp !== DEBUG_XP) problems.push('wrong xp');
  } else {
    problems.push(`unknown kind ${item.kind}`);
  }
  return problems;
}
