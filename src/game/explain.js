// explain.js — the compact "Why This Bug Happened" callout shown after a mission is solved.
//
// Every mission already carries a 1-3 sentence `explanation` of the underlying language behaviour. This turns
// it into display text: whitespace tidied, capped at three sentences, with a language label so the learner sees
// which runtime's rules are being described.
const LANG_LABELS = { c: 'C', cpp: 'C++', java: 'Java', python: 'Python' };
const MAX_SENTENCES = 3;
const MAX_CHARS = 420;

export function languageLabel(language) {
  const key = String(language || 'c').toLowerCase().replace('c++', 'cpp');
  return LANG_LABELS[key] || key.toUpperCase();
}

/** Split into sentences without cutting inside `inline code` such as `scores.copy()` or `x.equals(y)`. */
function splitSentences(text) {
  const out = [];
  let current = '';
  let inCode = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    current += ch;
    if (ch === '`') inCode = !inCode;
    if (!inCode && /[.!?]/.test(ch) && (i + 1 === text.length || /\s/.test(text[i + 1]))) {
      out.push(current.trim());
      current = '';
    }
  }
  if (current.trim()) out.push(current.trim());
  return out;
}

/**
 * The root-cause text for a mission: { language, text }. Never empty: falls back to the briefing and the
 * last hint, so even a mission without an explanation still teaches something.
 */
export function getRootCause(challenge) {
  const language = languageLabel(challenge && challenge.language);
  const source = [challenge && challenge.explanation, challenge && challenge.description]
    .find(t => typeof t === 'string' && t.trim().length >= 20);
  let text = source ? source.replace(/\s+/g, ' ').trim() : 'The compiler or runtime follows strict rules here, and the original line broke one of them. Compare it with the fixed version to see which.';

  const sentences = splitSentences(text);
  if (sentences.length > MAX_SENTENCES) text = sentences.slice(0, MAX_SENTENCES).join(' ');
  if (text.length > MAX_CHARS) text = text.slice(0, MAX_CHARS - 1).replace(/\s+\S*$/, '') + '…';
  return { language, text };
}

/** HTML-safe markup: the text is escaped first, then `code` spans become <code>. */
export function renderRootCauseText(text, escape) {
  return escape(text).replace(/`([^`]+)`/g, '<code>$1</code>');
}
