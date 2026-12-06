// challenge-alternatives.js — other valid ways to fix the original bug-hunt challenges.
//
// The verifier already accepts any formatting of the reference fix, but some bugs have genuinely
// different correct solutions (i++ vs ++i, `i <= 4` vs `i < 5`, equals-argument order ...).
// Each entry maps a challenge id to a list of variants; a variant is a list of [from, to]
// replacements applied (first occurrence each) to that challenge's correctCode.
// A variant that does not change the code is ignored (the test-suite reports it).

export const ALT_FIXES = {
  'beginner-002': [[['x == 10', '10 == x']]],
  'beginner-004': [[['%f', '%lf']], [['%f', '%.6f']]],
  'beginner-006': [[['i < 5', 'i <= 4']]],
  'beginner-008': [[['float price', 'double price']]],
  'beginner-014': [
    [['print("I am " + str(age) + " years old")', 'print("I am", age, "years old")']],
    [['print("I am " + str(age) + " years old")', 'print(f"I am {age} years old")']]
  ],
  'intermediate-001': [[['i++;', '++i;']], [['i++;', 'i += 1;']], [['i++;', 'i = i + 1;']]],
  'intermediate-002': [[['i <= 5', 'i < 6']]],
  'intermediate-004': [[['(*p)++;', '*p += 1;']], [['(*p)++;', '++*p;']], [['(*p)++;', '*p = *p + 1;']]],
  'intermediate-008': [[['nums[-3:]', 'nums[2:]']]],
  'intermediate-009': [[['lambda x=i: x', 'lambda i=i: i']]],
  'intermediate-010': [[['length // 2', 'int(length / 2)']]],
  'intermediate-014': [[["d.get('b', None)", "d.get('b')"]]],
  'intermediate-015': [[['if not nums:', 'if len(nums) == 0:']], [['if not nums:', 'if nums == []:']]],
  'advanced-010': [[['if n <= 1: return n', 'if n < 2: return n']]],
  'kernel-004': [[['if (pid == 0) {', 'if (!pid) {']]],
  'cpp-001': [[
    ['#include <iostream>\n', '#include <iostream>\nusing namespace std;\n'],
    ['std::cout', 'cout'],
    ['std::endl', 'endl']
  ]],
  'java-001': [[['"HUNTER_KEY".equals(input)', 'input.equals("HUNTER_KEY")']]],
  'java-002': [
    [['(baseBonus != null) ? baseBonus : 0', 'baseBonus == null ? 0 : baseBonus']],
    [['(baseBonus != null) ? baseBonus : 0', 'baseBonus != null ? baseBonus : 0']]
  ]
};

/** Add `altSolutions` (deduplicated, never equal to the reference) to a challenge. */
export function applyAlternatives(challenge) {
  const variants = ALT_FIXES[challenge.id];
  if (!variants) return challenge;
  const seen = new Set([challenge.correctCode]);
  const out = [...(challenge.altSolutions || [])];
  for (const pairs of variants) {
    let code = challenge.correctCode;
    for (const [from, to] of pairs) code = code.replace(from, to);
    if (!seen.has(code)) { seen.add(code); out.push(code); }
  }
  if (out.length) challenge.altSolutions = out;
  return challenge;
}
