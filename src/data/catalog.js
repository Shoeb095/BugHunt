// catalog.js: one lookup over every question in the six modules, so votes, reports, attempts and admin analytics
// (which store only an id) can show a title, module, language, topic and link.
import { challenges } from './challenges.js';
import { lessons } from './lessons.js';
import { getAllErrors } from './errors-data.js';
import { codeIqItems } from './codeiq-data.js';
import { bossBattles } from './boss-data.js';
import { vivaItems, recallItems, debugItems } from './interview-vault.js';

/** The six learning modules, in curriculum order. */
export const MODULES = [
  { id: 'learn', n: 1, label: 'Learn Basics', short: 'Learn', route: '#/learn' },
  { id: 'bughunt', n: 2, label: 'Bug Hunt', short: 'Bug Hunt', route: '#/map' },
  { id: 'errors', n: 3, label: 'Why Did It Fail?', short: 'Why It Failed', route: '#/errors' },
  { id: 'codeiq', n: 4, label: 'CodeIQ Arena', short: 'CodeIQ', route: '#/codeiq' },
  { id: 'boss', n: 5, label: 'Boss Battles', short: 'Bosses', route: '#/boss' },
  { id: 'interview', n: 6, label: 'Interview Vault', short: 'Vault', route: '#/interviews' }
];
export const MODULE_BY_ID = Object.fromEntries(MODULES.map(m => [m.id, m]));

export const LANGUAGE_LABEL = { c: 'C', cpp: 'C++', java: 'Java', python: 'Python' };

const entries = new Map();
const add = (id, entry) => { if (id && !entries.has(id)) entries.set(id, { id, ...entry }); };

challenges.forEach(c => add(c.id, {
  module: 'bughunt', title: c.title, language: c.language, topic: c.category || '', difficulty: c.difficulty || '',
  route: `#/hunt/${c.id}`, mode: c.mode
}));
lessons.forEach((l, i) => add(l.id, { module: 'learn', title: `Lesson ${i + 1}: ${l.title}`, language: '', topic: l.category || '', route: '#/learn' }));
getAllErrors().forEach(e => add(e.id, { module: 'errors', title: e.title, language: e.language || '', topic: e.category || '', severity: e.severity || '', route: '#/errors' }));
codeIqItems.forEach(q => add(q.id, { module: 'codeiq', title: q.title, language: q.language, topic: q.type || '', points: q.points, route: '#/codeiq' }));
bossBattles.forEach(b => add(b.id, {
  module: 'boss', title: b.name || b.title, language: b.language, topic: b.zone || '', difficulty: b.difficulty || '', route: '#/boss',
  stage: bossBattles.filter(x => x.language === b.language).indexOf(b)
}));
vivaItems.forEach(i => add(i.id, { module: 'interview', title: i.title, language: i.language, topic: i.topic, company: i.company, year: String(i.year || ''), sourceType: i.sourceType || '', vaultMode: 'mcq', route: '#/interviews' }));
recallItems.forEach(i => add(i.id, { module: 'interview', title: i.title, language: i.language, topic: i.topic, company: i.company, year: String(i.year || ''), sourceType: i.sourceType || '', vaultMode: 'recall', route: '#/interviews' }));
debugItems.forEach(i => add(i.id, { module: 'interview', title: i.title, language: i.language, topic: i.topic, company: i.company, year: String(i.year || ''), sourceType: i.sourceType || '', vaultMode: 'debug', route: '#/interviews' }));

export function catalogItem(id) {
  return entries.get(id) || null;
}

/** Everything that can be completed, per module and language (for mastery bars and progress). */
export function catalogTotals() {
  const totals = { byModule: {}, byLanguage: { c: 0, cpp: 0, java: 0, python: 0 }, byVaultMode: { mcq: 0, recall: 0, debug: 0 } };
  for (const e of entries.values()) {
    totals.byModule[e.module] = (totals.byModule[e.module] || 0) + 1;
    if (totals.byLanguage[e.language] !== undefined) totals.byLanguage[e.language]++;
    if (e.vaultMode) totals.byVaultMode[e.vaultMode]++;
  }
  return totals;
}
