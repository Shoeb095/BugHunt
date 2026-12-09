// challenges-extra.js — additional bug-hunt missions (C, C++, Java, Python) for every zone.
//
// Code samples use String.raw so C escapes such as \n stay literal.
// `alts` lists [from, to] replacements applied to correctCode to produce other valid fixes
// (they become `altSolutions`, which the verifier always accepts).
// `diag` is a compact diagnostic spec; see challenge-diagnostics.js.

import { extraCppChallenges } from './challenges-cpp.js';
import { extraJavaChallenges } from './challenges-java.js';
import { extraPythonChallenges } from './challenges-python.js';
import { parityChallenges } from './challenges-parity.js';
import { balanceCChallenges } from './challenges-balance-c.js';
import { balanceCppChallenges } from './challenges-balance-cpp.js';
import { balanceJavaChallenges } from './challenges-balance-java.js';
import { complexityChallenges } from './challenges-complexity.js';

const r = String.raw;
const clean = s => String(s).replace(/^\r?\n/, '').replace(/\r?\n$/, '');

const ZONES = {
  'bug-village':      { difficulty: 'beginner', category: 'syntax', xp: 60,  coins: 12, time: 300 },
  'logic-forest':     { difficulty: 'intermediate', category: 'logic', xp: 120, coins: 24, time: 300 },
  'runtime-factory':  { difficulty: 'advanced', category: 'memory', xp: 220, coins: 44, time: 300 },
  'memory-graveyard': { difficulty: 'advanced', category: 'dsa', xp: 220, coins: 44, time: 300 },
  'algorithm-arena':  { difficulty: 'advanced', category: 'dsa', xp: 220, coins: 44, time: 300 },
  'kernel-fortress':  { difficulty: 'advanced', category: 'os', xp: 240, coins: 48, time: 360 }
};

function mk(zone, language, o) {
  const z = ZONES[zone];
  const buggyCode = clean(o.buggy);
  const correctCode = clean(o.fixed);
  const altSolutions = (o.alts || [])
    .map(([from, to]) => correctCode.replace(from, to))
    .filter(code => code !== correctCode);
  const challenge = {
    id: o.id,
    title: o.title,
    description: o.desc,
    language,
    category: o.category || z.category,
    difficulty: o.difficulty || z.difficulty,
    zone,
    mode: 'bug-hunt',
    buggyCode,
    correctCode,
    expectedOutput: o.out || '',
    explanation: o.why,
    hints: o.hints,
    xpReward: o.xp || z.xp,
    coinReward: o.coins || z.coins,
    timeLimit: o.time || z.time,
    tags: o.tags || [language]
  };
  if (altSolutions.length) challenge.altSolutions = altSolutions;
  if (o.diag) challenge.diag = o.diag;
  return challenge;
}

const bv = (lang, o) => mk('bug-village', lang, o);
const lf = (lang, o) => mk('logic-forest', lang, o);
const rf = (lang, o) => mk('runtime-factory', lang, o);
const mg = (lang, o) => mk('memory-graveyard', lang, o);
const aa = (lang, o) => mk('algorithm-arena', lang, o);
const kf = (lang, o) => mk('kernel-fortress', lang, o);

export const extraChallenges = [
  // =====================================================================
  // BUG VILLAGE — real core logic & subtle fundamentals
  // =====================================================================
  bv('c', {
    id: 'c-bv-01', title: 'Shift Precedence Trap',
    desc: 'Computing `2^n + 1` produces `1 << (n + 1)` instead of `(1 << n) + 1` because `+` binds tighter than `<<`.',
    buggy: r`
#include <stdio.h>

int main() {
    int n = 3;
    int val = 1 << n + 1;
    printf("%d\n", val);
    return 0;
}`,
    fixed: r`
#include <stdio.h>

int main() {
    int n = 3;
    int val = (1 << n) + 1;
    printf("%d\n", val);
    return 0;
}`,
    out: '9',
    why: 'In C, addition (+) has higher precedence than bitwise shift (<<), so `1 << n + 1` evaluates as `1 << 4` (16) instead of `(1 << 3) + 1` (9).',
    hints: ['Check C operator precedence between `+` and `<<`.', 'Without parentheses, `n + 1` is computed before the bitshift.', 'Wrap `(1 << n)` in parentheses.'],
    diag: ['1 << n + 1', 'w', "operator '<<' has lower precedence than '+'; '+' will be evaluated first [-Wshift-op-parentheses]"],
    tags: ['c', 'precedence', 'bitwise']
  }),
  bv('c', {
    id: 'c-bv-02', title: 'Half an Average',
    desc: 'The average of 7 and 2 items should be 3.5, but the program prints 3.0.',
    buggy: r`
#include <stdio.h>

int main() {
    int total = 7;
    int count = 2;
    float avg = total / count;
    printf("Average: %.1f\n", avg);
    return 0;
}`,
    fixed: r`
#include <stdio.h>

int main() {
    int total = 7;
    int count = 2;
    float avg = (float)total / count;
    printf("Average: %.1f\n", avg);
    return 0;
}`,
    out: 'Average: 3.5',
    why: 'Dividing two ints performs integer division, which discards the fraction before the result is stored in the float. Cast one operand to float first so the division happens in floating point.',
    hints: ['The variable is a float, but what type is total / count?', 'Integer division truncates 3.5 to 3 before it is assigned.', 'Cast one operand: (float)total / count.'],
    alts: [['(float)total / count', 'total / (float)count'], ['(float)total / count', '(double)total / count'], ['(float)total / count', 'total / (double)count']],
    diag: ['float avg = total / count', 'x', 'Expected output: Average: 3.5\nActual output:   Average: 3.0\nInteger division truncates before the value is stored in a float ({loc}).'],
    tags: ['c', 'types', 'division']
  }),
  bv('cpp', {
    id: 'cpp-bv-01', title: 'Integer Division in Average',
    desc: 'Computing the average of two integer scores drops the `.5` even though the result type is `double`.',
    buggy: r`
#include <iostream>

int main() {
    int a = 5, b = 4;
    double avg = (a + b) / 2;
    std::cout << avg << std::endl;
    return 0;
}`,
    fixed: r`
#include <iostream>

int main() {
    int a = 5, b = 4;
    double avg = (a + b) / 2.0;
    std::cout << avg << std::endl;
    return 0;
}`,
    out: '4.5',
    why: '`(a + b) / 2` divides an `int` by an `int`, performing integer division (4) before converting to `double`. Divide by `2.0` or `static_cast<double>(a + b)` to keep the fraction.',
    hints: ['What are the operand types in `(a + b) / 2`?', 'Integer division truncates `9 / 2` to `4` before storing in `avg`.', 'Divide by `2.0` instead of `2`.'],
    alts: [['(a + b) / 2.0', 'static_cast<double>(a + b) / 2'], ['(a + b) / 2.0', '(double)(a + b) / 2']],
    diag: ['(a + b) / 2', 'x', 'Expected output: 4.5\nActual output:   4\nint / int truncates before conversion to double ({loc}).'],
    tags: ['cpp', 'types', 'division']
  }),
  bv('cpp', {
    id: 'cpp-bv-02', title: 'Bitmask Precedence Trap',
    desc: 'Checking a permissions bitmask fails because `==` binds tighter than `&`.',
    buggy: r`
#include <iostream>

int main() {
    int perms = 6; // READ(2) | WRITE(4)
    if (perms & 4 == 4) {
        std::cout << "Writable" << std::endl;
    }
    return 0;
}`,
    fixed: r`
#include <iostream>

int main() {
    int perms = 6; // READ(2) | WRITE(4)
    if ((perms & 4) == 4) {
        std::cout << "Writable" << std::endl;
    }
    return 0;
}`,
    out: 'Writable',
    why: 'In C++, `==` has higher precedence than `&`, so `perms & 4 == 4` parses as `perms & (4 == 4)`, which evaluates to `6 & 1` (`0`). Use `(perms & 4) == 4`.',
    hints: ['Which operator runs first: `&` or `==`?', '`4 == 4` evaluates to `1`, and `6 & 1` is `0`.', 'Wrap `(perms & 4)` in parentheses.'],
    diag: ['perms & 4 == 4', 'w', "suggest parentheses around comparison in operand of '&' [-Wparentheses]"],
    tags: ['cpp', 'precedence', 'bitwise']
  }),
  bv('java', {
    id: 'java-bv-01', title: 'Off-by-One Inclusive Sum',
    desc: 'Summing numbers from 1 to `n` inclusive stops one step early and misses `n`.',
    buggy: r`
public class Adder {
    public static int sumTo(int n) {
        int total = 0;
        for (int i = 1; i < n; i++) {
            total += i;
        }
        return total;
    }
}`,
    fixed: r`
public class Adder {
    public static int sumTo(int n) {
        int total = 0;
        for (int i = 1; i <= n; i++) {
            total += i;
        }
        return total;
    }
}`,
    out: '',
    why: 'Using `i < n` stops at `n - 1`, excluding `n` itself. To sum `1..n` inclusive, the loop condition must be `i <= n`.',
    hints: ['Trace `sumTo(5)`: what is the last value of `i` added to `total`?', 'Strict `<` excludes `n`.', 'Change `i < n` to `i <= n`.'],
    diag: ['i < n', 'x', 'assert Adder.sumTo(5) == 15 failed: got 10.\nLoop stops before adding n ({loc}).'],
    tags: ['java', 'loops', 'off-by-one']
  }),
  bv('java', {
    id: 'java-bv-02', title: 'String Concatenation Precedence',
    desc: 'Printing `"Sum: " + a + b` concatenates the digits instead of adding the two numbers.',
    buggy: r`
public class Formatter {
    public static String formatSum(int a, int b) {
        return "Sum: " + a + b;
    }
}`,
    fixed: r`
public class Formatter {
    public static String formatSum(int a, int b) {
        return "Sum: " + (a + b);
    }
}`,
    out: '',
    why: 'The `+` operator evaluates left-to-right. `"Sum: " + a` creates a `String`, turning the second `+ b` into string concatenation (`"Sum: 34"` instead of `"Sum: 7"`). Parenthesize `(a + b)`.',
    hints: ['Trace `"Sum: " + 3 + 4` from left to right.', 'Once the left side is a String, `+` performs concatenation instead of addition.', 'Wrap `(a + b)` in parentheses.'],
    diag: ['"Sum: " + a + b', 'x', 'assert formatSum(3, 4).equals("Sum: 7") failed: got "Sum: 34".\nLeft-to-right + turned numeric addition into string concatenation ({loc}).'],
    tags: ['java', 'strings', 'precedence']
  }),
  bv('python', {
    id: 'py-bv-01', title: 'Operator Precedence in Power',
    desc: 'Squaring -3 prints -9 instead of +9 because ** binds tighter than unary minus.',
    buggy: r`
val = -3 ** 2
print(val)`,
    fixed: r`
val = (-3) ** 2
print(val)`,
    out: '9',
    why: 'In Python, exponentiation (`**`) has higher precedence than unary minus (`-`). So `-3 ** 2` means `-(3 ** 2)` = `-9`. Use `(-3) ** 2` to square the negative number.',
    hints: ['Which binds tighter in Python: unary `-` or `**`?', '`-3 ** 2` is evaluated as `-(3 ** 2)`.', 'Wrap `(-3)` in parentheses.'],
    diag: ['val = -3 ** 2', 'x', 'Expected output: 9\nActual output:   -9\n** binds tighter than unary minus ({loc}).'],
    tags: ['python', 'precedence', 'math']
  }),
  bv('python', {
    id: 'py-bv-02', title: 'Immutable Hunter',
    desc: 'The code tries to capitalise a name by changing its first letter in place.',
    buggy: r`
name = "hunter"
name[0] = "H"
print(name)`,
    fixed: r`
name = "hunter"
name = "H" + name[1:]
print(name)`,
    out: 'Hunter',
    why: 'Python strings are immutable, so individual characters cannot be assigned. Build a new string instead, by joining the new first letter with the rest of the old one.',
    hints: ['Can a Python string be changed after it is created?', "name[0] = ... tries to modify the string in place.", 'Create a new string: "H" + name[1:].'],
    alts: [['name = "H" + name[1:]', 'name = name.capitalize()'], ['name = "H" + name[1:]', 'name = name.title()'], ['name = "H" + name[1:]', 'name = name[0].upper() + name[1:]']],
    diag: ['name[0] = "H"', 'py', "TypeError: 'str' object does not support item assignment"],
    tags: ['python', 'strings', 'immutability']
  }),

  // =====================================================================
  // LOGIC FOREST — programs that run but give wrong answers
  // =====================================================================
  lf('c', {
    id: 'c-lf-01', title: 'One Slot Too Far',
    desc: 'A sum helper adds up the array 1, 2, 3, 4 but prints a huge, changing number.',
    buggy: r`
#include <stdio.h>

int sum(int *a, int n) {
    int total = 0;
    for (int i = 0; i <= n; i++) {
        total += a[i];
    }
    return total;
}

int main() {
    int a[] = {1, 2, 3, 4};
    printf("%d\n", sum(a, 4));
    return 0;
}`,
    fixed: r`
#include <stdio.h>

int sum(int *a, int n) {
    int total = 0;
    for (int i = 0; i < n; i++) {
        total += a[i];
    }
    return total;
}

int main() {
    int a[] = {1, 2, 3, 4};
    printf("%d\n", sum(a, 4));
    return 0;
}`,
    out: '10',
    why: 'An array of n elements has valid indexes 0 to n-1. The condition i <= n makes the loop read a[n], one element past the end, and adds garbage from the stack to the total.',
    hints: ['How many valid indexes does an array of 4 elements have?', 'The loop runs one time too many.', 'Change <= to < in the loop condition.'],
    alts: [['i < n;', 'i <= n - 1;']],
    diag: ['i <= n', 'x', 'Expected output: 10\nActual output:   a different value on every run (e.g. 32786).\na[4] is read past the end of the array ({loc}).'],
    tags: ['c', 'arrays', 'off-by-one']
  }),
  lf('c', {
    id: 'c-lf-02', title: 'The Inverted Password Check',
    desc: 'The right password is rejected. Everyone else gets in.',
    buggy: r`
#include <stdio.h>
#include <string.h>

int main() {
    const char *input = "admin";
    if (strcmp(input, "admin")) {
        printf("Access granted\n");
    } else {
        printf("Access denied\n");
    }
    return 0;
}`,
    fixed: r`
#include <stdio.h>
#include <string.h>

int main() {
    const char *input = "admin";
    if (strcmp(input, "admin") == 0) {
        printf("Access granted\n");
    } else {
        printf("Access denied\n");
    }
    return 0;
}`,
    out: 'Access granted',
    why: 'strcmp returns 0 when the two strings are equal and a non-zero number when they differ. Using its result directly as a condition therefore means "the strings are different".',
    hints: ['What does strcmp return for two equal strings?', 'A return value of 0 is false in a condition.', 'Compare the result with == 0.'],
    alts: [['strcmp(input, "admin") == 0', '!strcmp(input, "admin")']],
    diag: ['if (strcmp(input', 'x', 'Expected output: Access granted\nActual output:   Access denied\nstrcmp returns 0 for equal strings, so the condition is inverted ({loc}).'],
    tags: ['c', 'strings', 'strcmp']
  }),
  lf('cpp', {
    id: 'cpp-lf-01', title: 'Reading Past the Vector',
    desc: 'Printing a vector sometimes shows an extra random number, and sanitizers complain.',
    buggy: r`
#include <iostream>
#include <vector>

int main() {
    std::vector<int> v = {5, 8, 13};
    for (std::size_t i = 0; i <= v.size(); ++i) {
        std::cout << v[i] << " ";
    }
    std::cout << std::endl;
    return 0;
}`,
    fixed: r`
#include <iostream>
#include <vector>

int main() {
    std::vector<int> v = {5, 8, 13};
    for (std::size_t i = 0; i < v.size(); ++i) {
        std::cout << v[i] << " ";
    }
    std::cout << std::endl;
    return 0;
}`,
    out: '5 8 13',
    why: 'v.size() is the number of elements, so the last valid index is size() - 1. With <= the loop reads v[3], which is outside the vector and is undefined behaviour.',
    hints: ['What is the largest valid index of a vector with 3 elements?', 'The loop condition lets i reach v.size().', 'Use i < v.size().'],
    alts: [['i < v.size()', 'i + 1 <= v.size()']],
    diag: ['std::cout << v[i]', 'r', 'AddressSanitizer: heap-buffer-overflow\n    READ of size 4 at {loc}: v[3] is one element past the end of a 3-element vector'],
    tags: ['cpp', 'vector', 'off-by-one']
  }),
  lf('cpp', {
    id: 'cpp-lf-02', title: 'The Endless Countdown',
    desc: 'Printing a vector backwards never stops.',
    buggy: r`
#include <iostream>
#include <vector>

void print_reverse(const std::vector<int>& v) {
    for (std::size_t i = v.size() - 1; i >= 0; --i) {
        std::cout << v[i] << " ";
    }
}`,
    fixed: r`
#include <iostream>
#include <vector>

void print_reverse(const std::vector<int>& v) {
    for (std::size_t i = v.size(); i > 0; --i) {
        std::cout << v[i - 1] << " ";
    }
}`,
    out: '',
    why: 'std::size_t is unsigned, so i >= 0 is always true: decrementing past 0 wraps around to a huge number. Loop while i > 0 and read v[i - 1] instead.',
    hints: ['What happens when an unsigned variable goes below 0?', 'i >= 0 can never be false for an unsigned type.', 'Count i from size() down to 1 and index with i - 1.'],
    diag: ['i >= 0', 'w', "comparison of unsigned expression in '>= 0' is always true [-Wtype-limits]"],
    tags: ['cpp', 'unsigned', 'loops']
  }),
  lf('java', {
    id: 'java-lf-01', title: 'Zero Percent',
    desc: 'Half of the work is done, yet the progress bar says 0 percent.',
    buggy: r`
public class Stats {
    public static double percent(int part, int whole) {
        return part / whole * 100;
    }
}`,
    fixed: r`
public class Stats {
    public static double percent(int part, int whole) {
        return (double) part / whole * 100;
    }
}`,
    out: '',
    why: 'part / whole divides two ints, so 1 / 4 becomes 0 before it is multiplied by 100. Convert one operand to double first so the division keeps its fraction.',
    hints: ['What is 1 / 4 when both numbers are ints?', 'The integer division happens before the multiplication.', 'Cast part to double: (double) part / whole * 100.'],
    alts: [['(double) part / whole * 100', 'part * 100.0 / whole'], ['(double) part / whole * 100', '100.0 * part / whole'], ['(double) part / whole * 100', 'part / (double) whole * 100']],
    diag: ['return part / whole * 100', 'x', 'assert percent(1, 4) == 25.0 failed: got 0.0.\nint / int truncates to 0 before the multiplication ({loc}).'],
    tags: ['java', 'types', 'division']
  }),
  lf('java', {
    id: 'java-lf-02', title: 'Monday Becomes Tuesday',
    desc: 'Day 1 should be labelled Mon, but the switch returns Tue.',
    buggy: r`
public class Planner {
    public static String label(int day) {
        String name = "Unknown";
        switch (day) {
            case 1:
                name = "Mon";
            case 2:
                name = "Tue";
                break;
            default:
                name = "Other";
        }
        return name;
    }
}`,
    fixed: r`
public class Planner {
    public static String label(int day) {
        String name = "Unknown";
        switch (day) {
            case 1:
                name = "Mon";
                break;
            case 2:
                name = "Tue";
                break;
            default:
                name = "Other";
        }
        return name;
    }
}`,
    out: '',
    why: 'A switch case keeps executing the following cases until it meets a break (fall-through). Without a break after case 1, the code continues into case 2 and overwrites the label.',
    hints: ['What happens at the end of a case that has no break?', 'Execution falls into the next case.', 'Add break; after name = "Mon";.'],
    diag: ['name = "Mon"', 'x', 'assert label(1).equals("Mon") failed: got "Tue".\ncase 1 has no break, so execution falls through into case 2 ({loc}).'],
    tags: ['java', 'switch', 'fall-through']
  }),
  lf('python', {
    id: 'py-lf-01', title: 'Identity Crisis',
    desc: 'Comparing a built string with "admin" says it is not an admin.',
    buggy: r`
def is_admin(role):
    return role is "admin"

print(is_admin("".join(["ad", "min"])))`,
    fixed: r`
def is_admin(role):
    return role == "admin"

print(is_admin("".join(["ad", "min"])))`,
    out: 'True',
    why: '"is" checks whether two names point at the same object, not whether they have equal contents. Two equal strings built at runtime are different objects. Use == to compare values.',
    hints: ['"is" and "==" do not mean the same thing in Python.', 'The two strings are equal but are not the same object.', 'Replace is with ==.'],
    diag: ['role is "admin"', 'x', 'main.py:2: SyntaxWarning: "is" with \'str\' literal. Did you mean "=="?\nExpected output: True\nActual output:   False'],
    tags: ['python', 'comparison', 'identity']
  }),
  lf('python', {
    id: 'py-lf-02', title: 'Skipping While Deleting',
    desc: 'Removing even numbers from a list leaves some of them behind.',
    buggy: r`
nums = [1, 2, 4, 5, 6, 8]
for n in nums:
    if n % 2 == 0:
        nums.remove(n)
print(nums)`,
    fixed: r`
nums = [1, 2, 4, 5, 6, 8]
for n in nums[:]:
    if n % 2 == 0:
        nums.remove(n)
print(nums)`,
    out: '[1, 5]',
    why: 'Removing items from a list while looping over it shifts the remaining items left, so the loop skips the element after each removal. Iterate over a copy (nums[:]) and modify the original.',
    hints: ['What happens to the indexes when an item is removed from the middle of a list?', 'The loop skips the item that moves into the removed slot.', 'Loop over a copy: for n in nums[:].'],
    alts: [['nums[:]', 'list(nums)'], ['nums[:]', 'nums.copy()']],
    diag: ['for n in nums:', 'x', 'Expected output: [1, 5]\nActual output:   [1, 4, 5, 8]\nThe list is shortened while it is being iterated, so elements are skipped ({loc}).'],
    tags: ['python', 'lists', 'iteration']
  }),

  // =====================================================================
  // RUNTIME FACTORY — memory and crashes
  // =====================================================================
  rf('c', {
    id: 'c-rf-01', title: 'The Missing Terminator',
    desc: 'A string copy helper corrupts the heap on every call.',
    buggy: r`
#include <stdlib.h>
#include <string.h>

char *copy_string(const char *s) {
    char *out = malloc(strlen(s));
    strcpy(out, s);
    return out;
}`,
    fixed: r`
#include <stdlib.h>
#include <string.h>

char *copy_string(const char *s) {
    char *out = malloc(strlen(s) + 1);
    strcpy(out, s);
    return out;
}`,
    out: '',
    why: 'strlen does not count the terminating NUL byte, but strcpy writes it. The buffer must be strlen(s) + 1 bytes long, otherwise strcpy writes one byte past the allocation.',
    hints: ['How many bytes does strcpy write for the string "abc"?', 'strlen("abc") is 3, but the copy needs room for the terminating character.', 'Allocate strlen(s) + 1 bytes.'],
    alts: [['strlen(s) + 1', '1 + strlen(s)']],
    diag: ['malloc(strlen(s))', 'r', 'AddressSanitizer: heap-buffer-overflow on address 0x602000000013\n    WRITE of size 1 at strcpy ({loc}): the NUL terminator lands one byte past the allocation'],
    tags: ['c', 'malloc', 'strings', 'buffer-overflow']
  }),
  rf('c', {
    id: 'c-rf-02', title: 'Dangling After Free',
    desc: 'Releasing a buffer twice crashes the program with a double free.',
    buggy: r`
#include <stdlib.h>

void release(int **p) {
    free(*p);
}`,
    fixed: r`
#include <stdlib.h>

void release(int **p) {
    free(*p);
    *p = NULL;
}`,
    out: '',
    why: 'After free the pointer still holds the old address. Calling release again frees the same block twice. Setting the pointer to NULL makes a second free(NULL) harmless.',
    hints: ['What does the pointer contain after free() returns?', 'The address is still stored, so it looks valid.', 'Set *p = NULL; right after free(*p);.'],
    diag: ['free(*p)', 'r', 'AddressSanitizer: attempting double-free on 0x602000000010\n    #1 release {loc}: the caller still holds the old pointer after free'],
    tags: ['c', 'free', 'pointers']
  }),
  rf('cpp', {
    id: 'cpp-rf-01', title: 'Label Gone Out of Scope',
    desc: 'A function returns a reference to a string that no longer exists.',
    buggy: r`
#include <string>

const std::string& make_label() {
    std::string label = "HUNT";
    return label;
}`,
    fixed: r`
#include <string>

std::string make_label() {
    std::string label = "HUNT";
    return label;
}`,
    out: '',
    why: 'label is a local variable that is destroyed when the function returns, so the returned reference points at dead memory. Return the string by value; move semantics make this cheap.',
    hints: ['Where does the local variable label live, and when is it destroyed?', 'The function hands back a reference to something that is about to disappear.', 'Return std::string by value instead of const std::string&.'],
    diag: ['return label', 'w', "reference to local variable 'label' returned [-Wreturn-local-addr]"],
    tags: ['cpp', 'references', 'lifetime']
  }),
  rf('cpp', {
    id: 'cpp-rf-02', title: 'Reference Into a Moving Vector',
    desc: 'A reference to the first element is read after the vector grows.',
    buggy: r`
#include <vector>

int first_after_push(std::vector<int>& v) {
    int& first = v[0];
    v.push_back(99);
    return first;
}`,
    fixed: r`
#include <vector>

int first_after_push(std::vector<int>& v) {
    int first = v[0];
    v.push_back(99);
    return first;
}`,
    out: '',
    why: 'push_back may reallocate the vector and move every element to new memory, which invalidates existing references and iterators. Keep a copy of the value, not a reference into the container.',
    hints: ['What can push_back do to the memory that holds the elements?', 'The reference may point at the old, freed buffer.', 'Store the value in an int instead of an int&.'],
    diag: ['int& first', 'r', 'AddressSanitizer: heap-use-after-free\n    READ of size 4 at the return statement: the reference bound at {loc} points into the old buffer freed by push_back'],
    tags: ['cpp', 'vector', 'iterator-invalidation']
  }),
  rf('java', {
    id: 'java-rf-01', title: 'Index Equals Length',
    desc: 'Fetching the last element of an array always crashes.',
    buggy: r`
public class Buffer {
    public static int last(int[] data) {
        return data[data.length];
    }
}`,
    fixed: r`
public class Buffer {
    public static int last(int[] data) {
        return data[data.length - 1];
    }
}`,
    out: '',
    why: 'Array indexes run from 0 to length - 1. Index data.length is one past the last element and throws ArrayIndexOutOfBoundsException.',
    hints: ['If an array has 3 elements, what is the index of the last one?', 'Valid indexes stop at length - 1.', 'Use data[data.length - 1].'],
    diag: ['data[data.length]', 'r', 'Exception in thread "main" java.lang.ArrayIndexOutOfBoundsException: Index 3 out of bounds for length 3\n\tat Buffer.last({loc})'],
    tags: ['java', 'arrays', 'exceptions']
  }),
  rf('java', {
    id: 'java-rf-02', title: 'Cached Integers',
    desc: 'Two equal Integer objects are sometimes equal and sometimes not.',
    buggy: r`
public class Compare {
    public static boolean same(Integer a, Integer b) {
        return a == b;
    }
}`,
    fixed: r`
public class Compare {
    public static boolean same(Integer a, Integer b) {
        return a.equals(b);
    }
}`,
    out: '',
    why: '== on two Integer objects compares references. Java caches small values (-128 to 127), so same(100, 100) works but same(1000, 1000) is false. Use equals to compare the values.',
    hints: ['What does == compare when both sides are objects?', 'It works for small numbers only because Java reuses cached objects.', 'Call a.equals(b).'],
    alts: [['a.equals(b)', 'a.intValue() == b.intValue()'], ['a.equals(b)', 'a.compareTo(b) == 0']],
    diag: ['return a == b', 'x', 'assert same(1000, 1000) failed: got false.\n== compares Integer references, and values above 127 are separate objects ({loc}).'],
    tags: ['java', 'boxing', 'equality']
  }),
  rf('python', {
    id: 'py-rf-01', title: 'Three Rows, One List',
    desc: 'Setting one cell of a 3x3 grid changes a whole column.',
    buggy: r`
grid = [[0] * 3] * 3
grid[0][0] = 1
print(grid)`,
    fixed: r`
grid = [[0] * 3 for _ in range(3)]
grid[0][0] = 1
print(grid)`,
    out: '[[1, 0, 0], [0, 0, 0], [0, 0, 0]]',
    why: '[row] * 3 repeats a reference to the same row list three times, so all rows are one object. Build each row separately, for example with a list comprehension.',
    hints: ['How many separate row lists does [[0] * 3] * 3 create?', 'All three entries point at the same list.', 'Use [[0] * 3 for _ in range(3)].'],
    alts: [['[[0] * 3 for _ in range(3)]', '[[0 for _ in range(3)] for _ in range(3)]']],
    diag: ['grid = [[0] * 3] * 3', 'x', 'Expected output: [[1, 0, 0], [0, 0, 0], [0, 0, 0]]\nActual output:   [[1, 0, 0], [1, 0, 0], [1, 0, 0]]\nAll rows are the same list object ({loc}).'],
    tags: ['python', 'lists', 'aliasing']
  }),
  rf('python', {
    id: 'py-rf-02', title: 'The Spent Generator',
    desc: 'Summing a sequence works, but asking for its maximum afterwards fails.',
    buggy: r`
squares = (n * n for n in range(4))
print(sum(squares))
print(max(squares))`,
    fixed: r`
squares = [n * n for n in range(4)]
print(sum(squares))
print(max(squares))`,
    out: '14\n9',
    why: 'A generator expression can be consumed only once. sum() uses it up, so max() sees an empty sequence. Use a list comprehension (square brackets) when the values are needed more than once.',
    hints: ['Can you iterate over a generator twice?', 'sum() already consumed every value.', 'Replace the parentheses with square brackets to build a list.'],
    alts: [['[n * n for n in range(4)]', 'list(n * n for n in range(4))']],
    diag: ['print(max(squares))', 'py', 'ValueError: max() iterable argument is empty'],
    tags: ['python', 'generators', 'iterators']
  }),

  // =====================================================================
  // MEMORY GRAVEYARD — data structures
  // =====================================================================
  mg('c', {
    id: 'c-mg-01', title: 'Orphaned List',
    desc: 'Every push to the front of the linked list throws away the rest of the list.',
    buggy: r`
#include <stdlib.h>

typedef struct Node { int val; struct Node *next; } Node;

void push_front(Node **head, int val) {
    Node *n = malloc(sizeof(Node));
    n->val = val;
    n->next = NULL;
    *head = n;
}`,
    fixed: r`
#include <stdlib.h>

typedef struct Node { int val; struct Node *next; } Node;

void push_front(Node **head, int val) {
    Node *n = malloc(sizeof(Node));
    n->val = val;
    n->next = *head;
    *head = n;
}`,
    out: '',
    why: 'The new node must point at the current head before it becomes the head. Setting next to NULL disconnects the old list, which is leaked.',
    hints: ['What should the new node point to?', 'The old head is lost when *head is overwritten.', 'Set n->next = *head; before updating *head.'],
    diag: ['n->next = NULL', 'x', 'After push_front(&h, 1); push_front(&h, 2); the list has length 1, expected 2.\nThe old head is unreachable (LeakSanitizer: 16 bytes leaked) ({loc}).'],
    tags: ['c', 'linked-list', 'pointers']
  }),
  mg('c', {
    id: 'c-mg-02', title: 'Stack of Nine',
    desc: 'A fixed-size stack accepts one push too many and overwrites memory.',
    buggy: r`
#define CAP 8
int stack[CAP];
int top = 0;

void push(int v) {
    if (top > CAP) return;
    stack[top++] = v;
}`,
    fixed: r`
#define CAP 8
int stack[CAP];
int top = 0;

void push(int v) {
    if (top >= CAP) return;
    stack[top++] = v;
}`,
    out: '',
    why: 'With CAP slots the valid indexes are 0 to CAP-1. When top equals CAP the stack is already full, so the guard must be top >= CAP. With > the ninth push writes stack[8].',
    hints: ['When top == CAP, how many items are stored?', 'The guard lets one extra push through.', 'Use top >= CAP.'],
    alts: [['top >= CAP', 'top == CAP']],
    diag: ['top > CAP', 'r', 'AddressSanitizer: global-buffer-overflow\n    WRITE of size 4 at {loc}: stack[8] is just past the 8-element array'],
    tags: ['c', 'stack', 'bounds']
  }),
  mg('cpp', {
    id: 'cpp-mg-01', title: 'Peeking an Empty Stack',
    desc: 'Asking an empty std::stack for its top element makes the program crash at random.',
    buggy: r`
#include <stack>

int safe_top(std::stack<int>& s) {
    return s.top();
}`,
    fixed: r`
#include <stack>

int safe_top(std::stack<int>& s) {
    return s.empty() ? -1 : s.top();
}`,
    out: '',
    why: 'Calling top() on an empty container adapter is undefined behaviour. Check empty() first and return a sentinel (or throw) when there is nothing to read.',
    hints: ['What does top() return when the stack has no elements?', 'There is no guard against an empty stack.', 'Test s.empty() before calling s.top().'],
    alts: [['s.empty() ? -1 : s.top()', '!s.empty() ? s.top() : -1']],
    diag: ['s.top()', 'r', 'AddressSanitizer: heap-buffer-overflow\n    READ of size 4 at {loc}: std::stack::top() on an empty stack is undefined behaviour'],
    tags: ['cpp', 'stack', 'undefined-behavior']
  }),
  mg('cpp', {
    id: 'cpp-mg-02', title: 'Lookup That Writes',
    desc: 'Checking whether a user exists makes every checked name appear in the map.',
    buggy: r`
#include <map>
#include <string>

bool has_user(std::map<std::string, int>& users, const std::string& name) {
    return users[name] != 0;
}`,
    fixed: r`
#include <map>
#include <string>

bool has_user(std::map<std::string, int>& users, const std::string& name) {
    return users.count(name) > 0;
}`,
    out: '',
    why: 'operator[] inserts a default-constructed value when the key is missing, so a plain lookup silently grows the map. Use count(), find() or contains() to test for a key without changing the container.',
    hints: ['What does map::operator[] do when the key does not exist?', 'The lookup itself modifies the map.', 'Use users.count(name) > 0.'],
    alts: [['users.count(name) > 0', 'users.find(name) != users.end()'], ['users.count(name) > 0', 'users.count(name) != 0'], ['users.count(name) > 0', 'users.contains(name)']],
    diag: ['users[name] != 0', 'x', 'assert users.size() == 1 failed after has_user(users, "ghost"): size is 2.\noperator[] inserted a default entry for the missing key ({loc}).'],
    tags: ['cpp', 'map', 'stl']
  }),
  mg('java', {
    id: 'java-mg-01', title: 'Remove by Index',
    desc: 'Removing the id 5 from a cart deletes the wrong entry or crashes.',
    buggy: r`
import java.util.ArrayList;
import java.util.List;

public class Cart {
    public static void removeId(List<Integer> ids, int id) {
        ids.remove(id);
    }
}`,
    fixed: r`
import java.util.ArrayList;
import java.util.List;

public class Cart {
    public static void removeId(List<Integer> ids, int id) {
        ids.remove(Integer.valueOf(id));
    }
}`,
    out: '',
    why: 'List.remove has two overloads: remove(int index) and remove(Object o). Passing a primitive int picks the index version. Box the value with Integer.valueOf to remove by value.',
    hints: ['Which overload of remove is chosen for an int argument?', 'It removes the element at that position, not the element with that value.', 'Pass Integer.valueOf(id).'],
    alts: [['Integer.valueOf(id)', '(Integer) id']],
    diag: ['ids.remove(id)', 'x', 'assert ids == [1, 2, 3] after removeId([1, 5, 3, 2], 5) failed: IndexOutOfBoundsException: Index 5 out of bounds for length 4.\nremove(int) treats the argument as a position ({loc}).'],
    tags: ['java', 'collections', 'overloading']
  }),
  mg('java', {
    id: 'java-mg-02', title: 'The Fixed-Size Roster',
    desc: 'Adding a guest to a roster built with Arrays.asList throws an exception.',
    buggy: r`
import java.util.Arrays;
import java.util.List;

public class Roster {
    public static List<String> withExtra(String a, String b) {
        List<String> names = Arrays.asList(a, b);
        names.add("Guest");
        return names;
    }
}`,
    fixed: r`
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

public class Roster {
    public static List<String> withExtra(String a, String b) {
        List<String> names = new ArrayList<>(Arrays.asList(a, b));
        names.add("Guest");
        return names;
    }
}`,
    out: '',
    why: 'Arrays.asList returns a fixed-size list backed by the array: you can set elements but not add or remove them. Copy it into a new ArrayList when the size must change.',
    hints: ['Is the list returned by Arrays.asList resizable?', 'add() is not supported on that list.', 'Wrap it: new ArrayList<>(Arrays.asList(a, b)).'],
    diag: ['names.add("Guest")', 'r', 'Exception in thread "main" java.lang.UnsupportedOperationException\n\tat java.base/java.util.AbstractList.add(AbstractList.java:155)\n\tat Roster.withExtra({loc})'],
    tags: ['java', 'collections', 'lists']
  }),
  mg('python', {
    id: 'py-mg-01', title: 'Queue That Acts Like a Stack',
    desc: 'The first item in should be the first item out, but the newest one comes out.',
    buggy: r`
from collections import deque

q = deque()
q.append("a")
q.append("b")
q.append("c")
print(q.pop())`,
    fixed: r`
from collections import deque

q = deque()
q.append("a")
q.append("b")
q.append("c")
print(q.popleft())`,
    out: 'a',
    why: 'A queue is first-in, first-out. deque.pop() removes from the right end (the newest item), while popleft() removes from the left end (the oldest).',
    hints: ['Which end of the deque does pop() remove from?', 'append adds to the right; FIFO removes from the left.', 'Use q.popleft().'],
    diag: ['print(q.pop())', 'x', 'Expected output: a\nActual output:   c\npop() removes from the right end, which makes this a stack ({loc}).'],
    tags: ['python', 'queue', 'deque']
  }),
  mg('python', {
    id: 'py-mg-02', title: 'Unhashable Path',
    desc: 'Using a list as a dictionary key crashes the program.',
    buggy: r`
visited = {}
path = [1, 2]
visited[path] = True
print(len(visited))`,
    fixed: r`
visited = {}
path = [1, 2]
visited[tuple(path)] = True
print(len(visited))`,
    out: '1',
    why: 'Dictionary keys must be hashable, which excludes mutable containers such as lists. Convert the list to an immutable tuple before using it as a key.',
    hints: ['What must be true about a dictionary key?', 'Lists are mutable, so they cannot be hashed.', 'Use tuple(path) as the key.'],
    diag: ['visited[path] = True', 'py', "TypeError: unhashable type: 'list'"],
    tags: ['python', 'dict', 'hashing']
  }),

  // =====================================================================
  // ALGORITHM ARENA — classic algorithms
  // =====================================================================
  aa('c', {
    id: 'c-aa-01', title: 'Midpoint Overflow',
    desc: 'Binary search works for small arrays but crashes on arrays with about two billion elements.',
    buggy: r`
int bsearch_int(int *a, int n, int key) {
    int lo = 0, hi = n - 1;
    while (lo <= hi) {
        int mid = (lo + hi) / 2;
        if (a[mid] == key) return mid;
        if (a[mid] < key) lo = mid + 1;
        else hi = mid - 1;
    }
    return -1;
}`,
    fixed: r`
int bsearch_int(int *a, int n, int key) {
    int lo = 0, hi = n - 1;
    while (lo <= hi) {
        int mid = lo + (hi - lo) / 2;
        if (a[mid] == key) return mid;
        if (a[mid] < key) lo = mid + 1;
        else hi = mid - 1;
    }
    return -1;
}`,
    out: '',
    why: 'lo + hi can exceed INT_MAX for very large arrays and wrap to a negative number, giving a negative mid. lo + (hi - lo) / 2 never overflows because hi - lo is always in range.',
    hints: ['What happens when lo + hi is larger than the biggest int?', 'The sum overflows before it is divided by two.', 'Compute the midpoint as lo + (hi - lo) / 2.'],
    alts: [['lo + (hi - lo) / 2', 'lo + ((hi - lo) >> 1)']],
    diag: ['(lo + hi) / 2', 'x', 'bsearch_int on an array of 2,000,000,000 ints: runtime error: signed integer overflow: 1500000000 + 1999999999 cannot be represented in type int\nmid becomes negative and a[mid] segfaults ({loc}).'],
    tags: ['c', 'binary-search', 'overflow']
  }),
  aa('c', {
    id: 'c-aa-02', title: 'Bubble Past the End',
    desc: 'A bubble sort reads one element beyond the array on its last comparison.',
    buggy: r`
void bubble_sort(int *a, int n) {
    for (int i = 0; i < n - 1; i++) {
        for (int j = 0; j < n; j++) {
            if (a[j] > a[j + 1]) {
                int t = a[j];
                a[j] = a[j + 1];
                a[j + 1] = t;
            }
        }
    }
}`,
    fixed: r`
void bubble_sort(int *a, int n) {
    for (int i = 0; i < n - 1; i++) {
        for (int j = 0; j < n - 1; j++) {
            if (a[j] > a[j + 1]) {
                int t = a[j];
                a[j] = a[j + 1];
                a[j + 1] = t;
            }
        }
    }
}`,
    out: '',
    why: 'The inner loop compares a[j] with a[j + 1]. When j reaches n - 1, a[j + 1] is a[n], which is out of bounds. The inner loop must stop at n - 1.',
    hints: ['Which element is a[j + 1] when j is the last index?', 'The inner loop goes one step too far.', 'Change j < n to j < n - 1.'],
    alts: [['j < n - 1; j++', 'j < n - 1 - i; j++'], ['j < n - 1; j++', 'j + 1 < n; j++']],
    diag: ['j < n;', 'r', 'AddressSanitizer: stack-buffer-overflow\n    READ of size 4 at {loc}: a[j + 1] is a[n] when j == n - 1'],
    tags: ['c', 'sorting', 'bounds']
  }),
  aa('cpp', {
    id: 'cpp-aa-01', title: 'A Comparator That Lies',
    desc: 'Sorting numbers in descending order crashes on large inputs with duplicates.',
    buggy: r`
#include <algorithm>
#include <vector>

void sort_desc(std::vector<int>& v) {
    std::sort(v.begin(), v.end(), [](int a, int b) { return a <= b; });
}`,
    fixed: r`
#include <algorithm>
#include <vector>

void sort_desc(std::vector<int>& v) {
    std::sort(v.begin(), v.end(), [](int a, int b) { return a > b; });
}`,
    out: '',
    why: 'std::sort requires a strict weak ordering: comp(x, x) must be false. With <= an element compares as "before" itself, which is undefined behaviour and can make the algorithm run off the ends. A descending order is a > b.',
    hints: ['What should comp(x, x) return for a valid comparator?', 'The comparator returns true for equal elements and the order is not descending anyway.', 'Use a > b.'],
    alts: [['a > b', 'b < a']],
    diag: ['return a <= b', 'r', 'Segmentation fault (core dumped)\n    inside std::__unguarded_partition ({loc}): the comparator is not a strict weak ordering (comp(x, x) is true)'],
    tags: ['cpp', 'sort', 'comparator']
  }),
  aa('cpp', {
    id: 'cpp-aa-02', title: 'Euclid Divides Instead',
    desc: 'The greatest common divisor of 12 and 8 comes out as 8.',
    buggy: r`
int gcd(int a, int b) {
    if (b == 0) return a;
    return gcd(b, a / b);
}`,
    fixed: r`
int gcd(int a, int b) {
    if (b == 0) return a;
    return gcd(b, a % b);
}`,
    out: '',
    why: "Euclid's algorithm replaces (a, b) by (b, a mod b). Using integer division a / b instead of the remainder a % b produces a different sequence and the wrong answer.",
    hints: ["Euclid's algorithm keeps the remainder, not the quotient.", 'a / b is the quotient.', 'Use a % b.'],
    diag: ['a / b', 'x', 'assert(gcd(12, 8) == 4) failed: got 8.\nThe recursion uses the quotient a / b instead of the remainder a % b ({loc}).'],
    tags: ['cpp', 'recursion', 'gcd']
  }),
  aa('java', {
    id: 'java-aa-01', title: 'Binary Search That Never Ends',
    desc: 'Searching for the last element of a sorted array hangs forever.',
    buggy: r`
public class Search {
    public static int find(int[] a, int key) {
        int lo = 0, hi = a.length - 1;
        while (lo <= hi) {
            int mid = (lo + hi) >>> 1;
            if (a[mid] == key) return mid;
            if (a[mid] < key) lo = mid;
            else hi = mid - 1;
        }
        return -1;
    }
}`,
    fixed: r`
public class Search {
    public static int find(int[] a, int key) {
        int lo = 0, hi = a.length - 1;
        while (lo <= hi) {
            int mid = (lo + hi) >>> 1;
            if (a[mid] == key) return mid;
            if (a[mid] < key) lo = mid + 1;
            else hi = mid - 1;
        }
        return -1;
    }
}`,
    out: '',
    why: 'When a[mid] < key the key can only be to the right of mid, so the search range must start at mid + 1. Setting lo = mid can leave lo unchanged and the loop repeats forever.',
    hints: ['If a[mid] is too small, is mid itself still a candidate?', 'lo can stay the same on every iteration.', 'Use lo = mid + 1.'],
    alts: [['lo = mid + 1', 'lo = 1 + mid']],
    diag: ['lo = mid;', 'x', 'Timeout: find(new int[]{1, 2, 3, 4, 5}, 5) did not return within 5000 ms.\nlo stays at 3 and mid stays at 3 ({loc}).'],
    tags: ['java', 'binary-search', 'infinite-loop']
  }),
  aa('java', {
    id: 'java-aa-02', title: 'Selection Sort Backwards',
    desc: 'The sort finishes without errors but the array ends up in descending order.',
    buggy: r`
public class Sorter {
    public static void selectionSort(int[] a) {
        for (int i = 0; i < a.length - 1; i++) {
            int min = i;
            for (int j = i + 1; j < a.length; j++) {
                if (a[j] > a[min]) min = j;
            }
            int t = a[i];
            a[i] = a[min];
            a[min] = t;
        }
    }
}`,
    fixed: r`
public class Sorter {
    public static void selectionSort(int[] a) {
        for (int i = 0; i < a.length - 1; i++) {
            int min = i;
            for (int j = i + 1; j < a.length; j++) {
                if (a[j] < a[min]) min = j;
            }
            int t = a[i];
            a[i] = a[min];
            a[min] = t;
        }
    }
}`,
    out: '',
    why: 'Selection sort repeatedly picks the smallest remaining element. The comparison a[j] > a[min] picks the largest instead, so the array ends up sorted in descending order.',
    hints: ['The variable is called min. What comparison finds a smaller value?', 'The condition selects bigger elements.', 'Change > to <.'],
    alts: [['a[j] < a[min]', 'a[min] > a[j]']],
    diag: ['a[j] > a[min]', 'x', 'assert Arrays.equals(a, new int[]{1, 2, 3}) failed for input {3, 1, 2}: got {3, 2, 1}.\nThe inner loop tracks the maximum, not the minimum ({loc}).'],
    tags: ['java', 'sorting', 'selection-sort']
  }),
  aa('python', {
    id: 'py-aa-01', title: 'One-Sided Palindrome',
    desc: 'The word racecar is reported as not a palindrome.',
    buggy: r`
def is_palindrome(s):
    left, right = 0, len(s) - 1
    while left < right:
        if s[left] != s[right]:
            return False
        left += 1
    return True

print(is_palindrome("racecar"))`,
    fixed: r`
def is_palindrome(s):
    left, right = 0, len(s) - 1
    while left < right:
        if s[left] != s[right]:
            return False
        left += 1
        right -= 1
    return True

print(is_palindrome("racecar"))`,
    out: 'True',
    why: 'A two-pointer scan must move both pointers towards the centre. Only moving left means right stays at the last character, so the second comparison is wrong.',
    hints: ['After comparing the outer characters, how should both pointers move?', 'Only the left pointer advances.', 'Add right -= 1 inside the loop.'],
    diag: ['left += 1', 'x', 'Expected output: True\nActual output:   False\nright never moves inward, so s[1] is compared with the last character ({loc}).'],
    tags: ['python', 'two-pointers', 'strings']
  }),
  aa('python', {
    id: 'py-aa-02', title: 'Prefix Sum Fencepost',
    desc: 'The sum of items 1 through 3 (inclusive) of a list is off by the last element.',
    buggy: r`
def range_sum(prefix, l, r):
    return prefix[r] - prefix[l]

nums = [3, 1, 4, 1, 5]
prefix = [0]
for n in nums:
    prefix.append(prefix[-1] + n)
print(range_sum(prefix, 1, 3))`,
    fixed: r`
def range_sum(prefix, l, r):
    return prefix[r + 1] - prefix[l]

nums = [3, 1, 4, 1, 5]
prefix = [0]
for n in nums:
    prefix.append(prefix[-1] + n)
print(range_sum(prefix, 1, 3))`,
    out: '6',
    why: 'prefix[i] holds the sum of the first i items, so prefix[r + 1] - prefix[l] is the sum of items l through r inclusive. Using prefix[r] leaves out item r.',
    hints: ['prefix[3] is the sum of how many items?', 'The range is inclusive, but the subtraction stops one item early.', 'Use prefix[r + 1] - prefix[l].'],
    alts: [['prefix[r + 1] - prefix[l]', '-prefix[l] + prefix[r + 1]']],
    diag: ['return prefix[r] - prefix[l]', 'x', 'Expected output: 6\nActual output:   5\nprefix[r] excludes item r from an inclusive range ({loc}).'],
    tags: ['python', 'prefix-sum', 'off-by-one']
  }),

  // =====================================================================
  // KERNEL FORTRESS — concurrency and operating systems
  // =====================================================================
  kf('c', {
    id: 'c-kf-01', title: 'The Lock Nobody Takes',
    desc: 'Two threads each add 100000 to a counter, but the total is always smaller than 200000.',
    buggy: r`
#include <pthread.h>

int counter = 0;
pthread_mutex_t lock = PTHREAD_MUTEX_INITIALIZER;

void *worker(void *arg) {
    for (int i = 0; i < 100000; i++) {
        counter++;
    }
    return NULL;
}`,
    fixed: r`
#include <pthread.h>

int counter = 0;
pthread_mutex_t lock = PTHREAD_MUTEX_INITIALIZER;

void *worker(void *arg) {
    for (int i = 0; i < 100000; i++) {
        pthread_mutex_lock(&lock);
        counter++;
        pthread_mutex_unlock(&lock);
    }
    return NULL;
}`,
    out: '',
    why: 'counter++ is a read-modify-write sequence, not one atomic step. Two threads can read the same value and both write back value + 1, losing an update. Hold the mutex around the increment.',
    hints: ['Is counter++ a single indivisible operation?', 'The mutex is declared but never used.', 'Wrap counter++ in pthread_mutex_lock(&lock) and pthread_mutex_unlock(&lock).'],
    diag: ['counter++', 'x', 'ThreadSanitizer: data race at {loc}\nExpected counter: 200000\nActual counter:   e.g. 137412. Updates from the two threads overwrite each other.'],
    tags: ['c', 'pthreads', 'mutex', 'race-condition']
  }),
  kf('c', {
    id: 'c-kf-02', title: 'The Zombie Child',
    desc: 'The child process exits right away but stays in the process table as <defunct> while the parent sleeps.',
    buggy: r`
#include <unistd.h>
#include <stdlib.h>

int main() {
    pid_t pid = fork();
    if (pid == 0) {
        exit(0);
    }
    sleep(30);
    return 0;
}`,
    fixed: r`
#include <unistd.h>
#include <stdlib.h>
#include <sys/wait.h>

int main() {
    pid_t pid = fork();
    if (pid == 0) {
        exit(0);
    }
    waitpid(pid, NULL, 0);
    sleep(30);
    return 0;
}`,
    out: '',
    why: 'A terminated child remains a zombie, holding its exit status, until the parent collects it with wait or waitpid. Reaping it frees the process-table entry.',
    hints: ['Who is responsible for cleaning up a finished child process?', 'ps shows the child as defunct while the parent sleeps.', 'Call waitpid(pid, NULL, 0) after fork and include <sys/wait.h>.'],
    alts: [['waitpid(pid, NULL, 0);', 'wait(NULL);']],
    diag: ['sleep(30)', 'x', 'ps -o pid,stat,cmd: the child PID is listed as "Z+  [a.out] <defunct>" for the whole 30 seconds.\nThe parent never calls wait()/waitpid() before {loc}.'],
    tags: ['c', 'fork', 'processes', 'zombie']
  }),
  kf('cpp', {
    id: 'cpp-kf-01', title: 'Early Return Keeps the Lock',
    desc: 'After the limit is reached, every later call to update blocks forever.',
    buggy: r`
#include <mutex>

std::mutex m;
int shared_value = 0;

void update() {
    m.lock();
    if (shared_value > 100) return;
    shared_value++;
    m.unlock();
}`,
    fixed: r`
#include <mutex>

std::mutex m;
int shared_value = 0;

void update() {
    std::lock_guard<std::mutex> guard(m);
    if (shared_value > 100) return;
    shared_value++;
}`,
    out: '',
    why: 'The early return skips m.unlock(), so the mutex stays locked and the next caller deadlocks. std::lock_guard releases the mutex automatically when it goes out of scope, on every exit path.',
    hints: ['Which path leaves update() without calling unlock()?', 'The early return exits while the mutex is still locked.', 'Use std::lock_guard<std::mutex> guard(m); instead of manual lock/unlock.'],
    alts: [['std::lock_guard<std::mutex> guard(m);', 'std::scoped_lock guard(m);'], ['std::lock_guard<std::mutex> guard(m);', 'std::unique_lock<std::mutex> guard(m);']],
    diag: ['m.lock()', 'x', 'Deadlock: the call to update() after shared_value passes 100 returns without unlocking, and the next m.lock() ({loc}) blocks forever.'],
    tags: ['cpp', 'mutex', 'raii', 'deadlock']
  }),
  kf('cpp', {
    id: 'cpp-kf-02', title: 'The Flag the Compiler Hoisted',
    desc: 'A consumer thread spins on a plain bool and sometimes never sees the producer finish.',
    buggy: r`
#include <thread>

bool ready = false;
int payload = 0;

void producer() {
    payload = 42;
    ready = true;
}

void consumer() {
    while (!ready) {}
}`,
    fixed: r`
#include <thread>
#include <atomic>

std::atomic<bool> ready(false);
int payload = 0;

void producer() {
    payload = 42;
    ready = true;
}

void consumer() {
    while (!ready) {}
}`,
    out: '',
    why: 'A plain bool shared between threads is a data race. The compiler may keep it in a register and the consumer then loops forever, and writes may be seen out of order. std::atomic gives well-defined, ordered visibility.',
    hints: ['Is it safe to read and write a plain bool from two threads?', 'The loop may never see the new value.', 'Declare std::atomic<bool> ready(false); and include <atomic>.'],
    alts: [['std::atomic<bool> ready(false);', 'std::atomic<bool> ready{false};']],
    diag: ['bool ready = false', 'x', 'ThreadSanitizer: data race on ready ({loc})\nWith -O2 the compiler hoists the load out of the loop in consumer(), which then spins forever.'],
    tags: ['cpp', 'atomic', 'threads', 'memory-model']
  }),
  kf('java', {
    id: 'java-kf-01', title: 'A Lock Nobody Shares',
    desc: 'A synchronized counter still loses updates when many threads call increment.',
    buggy: r`
public class Counter {
    private int count = 0;

    public void increment() {
        synchronized (new Object()) {
            count++;
        }
    }
}`,
    fixed: r`
public class Counter {
    private int count = 0;

    public void increment() {
        synchronized (this) {
            count++;
        }
    }
}`,
    out: '',
    why: 'A synchronized block only excludes other threads that lock the same object. new Object() creates a fresh lock on every call, so no two threads ever compete. Lock on a shared object such as this.',
    hints: ['Which object does each thread lock on?', 'Every call creates a brand-new lock object.', 'Synchronize on this (or a shared final lock field).'],
    diag: ['synchronized (new Object())', 'x', 'assert counter.get() == 200000 failed: got 164873 after two threads call increment() 100000 times each.\nEach call locks its own private object ({loc}).'],
    tags: ['java', 'synchronized', 'race-condition']
  }),
  kf('java', {
    id: 'java-kf-02', title: 'Run Is Not Start',
    desc: 'A task submitted to a background thread runs on the main thread and blocks the caller.',
    buggy: r`
public class Launcher {
    public static void launch(Runnable task) {
        Thread t = new Thread(task);
        t.run();
    }
}`,
    fixed: r`
public class Launcher {
    public static void launch(Runnable task) {
        Thread t = new Thread(task);
        t.start();
    }
}`,
    out: '',
    why: 'Thread.run() is just an ordinary method call that executes the task in the calling thread. Thread.start() creates a new thread of execution and calls run() on it.',
    hints: ['Which Thread method actually creates a new thread?', 'run() executes in the caller.', 'Call t.start().'],
    diag: ['t.run()', 'x', 'assert Thread.currentThread() != main failed: the task ran on thread "main" and launch() only returned after it finished ({loc}).'],
    tags: ['java', 'threads', 'concurrency']
  }),
  kf('python', {
    id: 'py-kf-01', title: 'Quantum Never Reaches Zero',
    desc: 'A round-robin scheduler loops forever once a process has less work left than one quantum.',
    buggy: r`
def round_robin(burst_times, quantum):
    remaining = list(burst_times)
    order = []
    while any(remaining):
        for i in range(len(remaining)):
            if remaining[i] > 0:
                remaining[i] -= quantum
                order.append(i)
    return order

print(round_robin([3, 5], 2))`,
    fixed: r`
def round_robin(burst_times, quantum):
    remaining = list(burst_times)
    order = []
    while any(remaining):
        for i in range(len(remaining)):
            if remaining[i] > 0:
                remaining[i] = max(0, remaining[i] - quantum)
                order.append(i)
    return order

print(round_robin([3, 5], 2))`,
    out: '[0, 1, 0, 1, 1]',
    why: 'When a process has less than one quantum left, subtracting the full quantum makes remaining negative. any() treats negative numbers as true, so the while loop never ends. Clamp the remaining time at zero.',
    hints: ['What is any([-1, -1])?', 'Remaining time can drop below zero.', 'Use max(0, remaining[i] - quantum).'],
    diag: ['while any(remaining)', 'x', 'Timeout: round_robin([3, 5], 2) never returns.\nremaining becomes [-1, -1], and any() still sees true values ({loc}).'],
    tags: ['python', 'scheduling', 'round-robin']
  }),
  kf('python', {
    id: 'py-kf-02', title: 'The Lock That Stayed Closed',
    desc: 'After the counter reaches its limit, the next call to increment hangs forever.',
    buggy: r`
import threading

lock = threading.Lock()
counter = 0

def increment():
    global counter
    lock.acquire()
    if counter >= 3:
        return
    counter += 1
    lock.release()

for _ in range(5):
    increment()
print(counter)`,
    fixed: r`
import threading

lock = threading.Lock()
counter = 0

def increment():
    global counter
    with lock:
        if counter >= 3:
            return
        counter += 1

for _ in range(5):
    increment()
print(counter)`,
    out: '3',
    why: 'The early return leaves the function without calling lock.release(), so the lock stays held and the next acquire() blocks forever. A with-statement releases the lock on every exit path.',
    hints: ['Which path through increment() never releases the lock?', 'The early return skips release().', 'Use "with lock:" instead of acquire() and release().'],
    diag: ['lock.acquire()', 'x', 'Timeout: the 5th call to increment() blocks forever on lock.acquire() ({loc}).\nThe 4th call returned early while still holding the lock.'],
    tags: ['python', 'threading', 'lock', 'deadlock']
  })
];

export const allExtraChallenges = [
  ...extraChallenges,
  ...extraCppChallenges,
  ...extraJavaChallenges,
  ...extraPythonChallenges,
  ...parityChallenges,
  ...balanceCChallenges,
  ...balanceCppChallenges,
  ...balanceJavaChallenges,
  ...complexityChallenges
];

/** Zone id → ids of the extra missions, in authoring order (used by zones.js). */
export const extraChallengeIdsByZone = allExtraChallenges.reduce((map, c) => {
  (map[c.zone] = map[c.zone] || []).push(c.id);
  return map;
}, {});
