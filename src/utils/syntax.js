// syntax.js — High-Precision Syntax Highlighter for C, C++, Java, Python (Stitch Design System)

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function highlightCode(code, lang = 'c') {
  if (!code) return '';
  const l = (lang || 'c').toLowerCase();
  const isPython = l === 'python' || l === 'py';
  
  const lines = code.split('\n');
  return lines.map((line) => highlightLine(line, l, isPython)).join('\n');
}

function findCommentStart(line, isPython) {
  let quote = '';
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quote) {
      if (ch === '\\') i++;
      else if (ch === quote) quote = '';
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (isPython ? ch === '#' : (ch === '/' && line[i + 1] === '/')) {
      return i;
    }
  }
  return -1;
}

function highlightLine(line, lang, isPython) {
  if (!line) return '';

  // Single-line comments (a comment marker inside a string literal does not count)
  const commentIdx = findCommentStart(line, isPython);
  if (commentIdx !== -1) {
    const codePart = line.substring(0, commentIdx);
    const commentPart = line.substring(commentIdx);
    return highlightTokens(codePart, lang, isPython) + 
      `<span style="color: var(--syn-64748b); font-style: italic;">${escapeHtml(commentPart)}</span>`;
  }

  // Preprocessor directives in C/C++ (#include <...>, #define, etc.)
  if (!isPython && line.trim().startsWith('#')) {
    const match = line.match(/^(\s*)(#\w+)(\s*)(.*)$/);
    if (match) {
      const [, indent, directive, space, rest] = match;
      let highlightedRest = escapeHtml(rest);
      if (directive === '#include') {
        highlightedRest = highlightedRest.replace(/(&lt;[^&]+&gt;|"[^"]+")/g, '<span style="color: var(--syn-06b6d4);">$1</span>');
      }
      return `${indent}<span style="color: var(--syn-f43f5e); font-weight: 600;">${directive}</span>${space}${highlightedRest}`;
    }
  }

  return highlightTokens(line, lang, isPython);
}

function highlightTokens(text, lang, isPython) {
  if (!text) return '';

  const tokenRegex = /("(?:\\.|[^"\\])*"?|'(?:\\.|[^'\\])*'?|\b\d+(?:\.\d+)?\b|\b[a-zA-Z_]\w*\b|::|<<|>>|&&|\|\||==|!=|<=|>=|->|\+\+|--|\+=|-=|\*=|\/=|<|>|\+|-|\*|\/|%|=|!|&|\||\^|~|[{}()\[\];,:]|[^\s\w"']+|\s+)/g;

  const keywords = new Set([
    'return', 'if', 'else', 'while', 'for', 'do', 'switch', 'case', 'break', 'continue', 'default',
    'struct', 'class', 'public', 'private', 'protected', 'static', 'const', 'sizeof', 'new', 'delete',
    'namespace', 'using', 'template', 'typename', 'try', 'catch', 'throw', 'virtual', 'override',
    'def', 'in', 'is', 'not', 'and', 'or', 'import', 'from', 'as', 'lambda', 'yield', 'pass',
    'raise', 'except', 'finally', 'elif', 'global', 'nonlocal', 'assert', 'with'
  ]);

  const types = new Set([
    'int', 'char', 'float', 'double', 'void', 'bool', 'boolean', 'long', 'short', 'unsigned', 'signed',
    'size_t', 'auto', 'int32_t', 'int64_t', 'uint32_t', 'uint64_t', 'String', 'Integer', 'Float',
    'Double', 'Boolean', 'List', 'Dict', 'Set', 'Tuple', 'vector', 'string', 'map'
  ]);

  const constants = new Set(['true', 'false', 'NULL', 'nullptr', 'None', 'True', 'False', 'null']);

  const stdTokens = new Set(['std', 'cout', 'cin', 'cerr', 'endl', 'System', 'out', 'println', 'print']);

  const operators = new Set([
    '<<', '>>', '&&', '||', '==', '!=', '<=', '>=', '->', '::',
    '++', '--', '+=', '-=', '*=', '/=', '<', '>', '+', '-', '*', '/', '%', '=', '!',
    '&', '|', '^', '~'
  ]);

  const commonFunctions = new Set([
    'main', 'printf', 'scanf', 'malloc', 'free', 'exit', 'len', 'range', 'append', 'push_back', 'size'
  ]);

  return text.replace(tokenRegex, (token) => {
    const safe = escapeHtml(token);
    // Strings
    if (token[0] === '"' || token[0] === "'") {
      return `<span style="color: var(--syn-10b981);">${safe}</span>`;
    }

    // Numbers
    if (/^\d+(?:\.\d+)?$/.test(token)) {
      return `<span style="color: var(--syn-fb923c);">${safe}</span>`;
    }

    // Keywords
    if (keywords.has(token)) {
      return `<span style="color: var(--syn-f43f5e); font-weight: 600;">${safe}</span>`;
    }

    // Types
    if (types.has(token)) {
      return `<span style="color: var(--syn-38bdf8);">${safe}</span>`;
    }

    // Constants
    if (constants.has(token)) {
      return `<span style="color: var(--syn-fb923c); font-weight: 500;">${safe}</span>`;
    }

    // Namespaces & Standard IO
    if (stdTokens.has(token)) {
      return `<span style="color: var(--syn-06b6d4);">${safe}</span>`;
    }

    // Operators
    if (operators.has(token)) {
      return `<span style="color: var(--syn-c084fc);">${safe}</span>`;
    }

    // Functions
    if (commonFunctions.has(token)) {
      return `<span style="color: var(--syn-facc15); font-weight: 500;">${safe}</span>`;
    }

    // Punctuation
    if (/^[{}()\[\];,:]$/.test(token)) {
      return `<span style="color: var(--syn-dfe2ee);">${safe}</span>`;
    }

    return `<span style="color: var(--syn-dfe2ee);">${safe}</span>`;
  });
}
