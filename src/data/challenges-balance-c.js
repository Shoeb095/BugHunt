// challenges-balance-c.js: 58 C missions that bring the C track level with Python (108 missions).
// Traced by hand: there is no C compiler here, so these are checked structurally only (see balance-builder.js).
import { mission } from './balance-builder.js';

const r = String.raw;
const c = o => mission('c', o);

export const balanceCChallenges = [
  // ======================= Bug Village =======================
  c({
    id: 'c-x01', t: 'Grade Compared to a String', z: 'bv', d: 'E', cat: 'types',
    desc: 'A single-letter grade is compared with "A" (a string) instead of \'A\' (a character), so top marks are never recognised.',
    code: r`
#include <stdio.h>

int main(void) {
    char grade = 'A';
    if (grade == 'A') {
        printf("Top marks\n");
    } else {
        printf("Keep going\n");
    }
    return 0;
}`,
    bug: ["grade == 'A'", 'grade == "A"'],
    out: 'Top marks',
    why: '"A" is a string literal, so the comparison is between a char and a pointer to read-only text, which is never equal. Single quotes make a char constant: \'A\'.',
    hints: ['What is the type of "A" in C?', 'Double quotes make a char array; single quotes make one char.', 'Compare with \'A\'.'],
    diag: ['grade == "A"', 'w', 'comparison between pointer and integer', undefined, 'Expected output: Top marks\nActual output:   Keep going'],
    tags: ['char', 'strings']
  }),
  c({
    id: 'c-x02', t: 'Odd Check Misses Negatives', z: 'bv', d: 'E',
    desc: '`isOdd(-3)` returns 0 because the remainder of a negative number is negative in C.',
    code: r`
#include <stdio.h>

int isOdd(int n) {
    return n % 2 != 0;
}

int main(void) {
    printf("%d %d\n", isOdd(3), isOdd(-3));
    return 0;
}`,
    bug: ['n % 2 != 0', 'n % 2 == 1'],
    out: '1 1',
    why: 'In C the remainder takes the sign of the dividend, so -3 % 2 is -1, not 1. Testing for a non-zero remainder works for both signs.',
    hints: ['What is -3 % 2 in C?', 'The remainder can be -1.', 'Check `n % 2 != 0` instead.'],
    diag: ['n % 2 == 1', 'x', 'Expected output: 1 1\nActual output:   1 0\n-3 % 2 is -1, so the test at {loc} fails for negative odd numbers.'],
    tags: ['modulo', 'negative']
  }),
  c({
    id: 'c-x03', t: 'abs on a Double', z: 'bv', d: 'E', cat: 'types',
    desc: 'The drift of -2.5 is reported as 2.0 because `abs` only works on ints.',
    code: r`
#include <stdio.h>
#include <stdlib.h>
#include <math.h>

int main(void) {
    double drift = -2.5;
    double size = fabs(drift);
    printf("%.1f\n", size);
    return 0;
}`,
    bug: ['fabs(drift)', 'abs(drift)'],
    out: '2.5',
    why: '`abs` takes and returns an int, so -2.5 is truncated to -2 before the sign is removed. `fabs` from <math.h> is the floating-point version.',
    hints: ['What parameter type does abs() take?', '-2.5 becomes -2 on the way in.', 'Use fabs() for doubles.'],
    diag: ['abs(drift)', 'w', "using integer absolute value function 'abs' when argument is of floating point type [-Wabsolute-value]", undefined, 'Expected output: 2.5\nActual output:   2.0'],
    tags: ['math', 'conversion']
  }),
  c({
    id: 'c-x04', t: 'Digit Characters Added as Codes', z: 'bv', d: 'E',
    desc: 'Summing the digits of "472" prints 157 instead of 13: the code adds character codes, not digit values.',
    code: r`
#include <stdio.h>

int main(void) {
    const char *code = "472";
    int sum = 0;
    for (int i = 0; code[i] != '\0'; i++) {
        sum += code[i] - '0';
    }
    printf("%d\n", sum);
    return 0;
}`,
    bug: ["sum += code[i] - '0';", 'sum += code[i];'],
    out: '13',
    why: "The character '4' has code 52, not 4. Subtracting '0' (code 48) turns a digit character into its value, because the digit codes are consecutive.",
    hints: ["What number is stored for the character '4'?", "'4' is 52 in ASCII.", "Subtract '0' from each digit character."],
    diag: ['sum += code[i];', 'x', "Expected output: 13\nActual output:   157\n'4' + '7' + '2' adds the codes 52 + 55 + 50 ({loc})."],
    tags: ['char', 'ascii']
  }),
  c({
    id: 'c-x05', t: 'Maximum That Starts at Zero', z: 'bv', d: 'E',
    desc: 'The warmest of four freezing temperatures is reported as 0, a value that is not even in the list.',
    code: r`
#include <stdio.h>

int main(void) {
    int temps[4] = {-7, -3, -12, -5};
    int max = temps[0];
    for (int i = 1; i < 4; i++) {
        if (temps[i] > max) max = temps[i];
    }
    printf("%d\n", max);
    return 0;
}`,
    bug: ['int max = temps[0];', 'int max = 0;'],
    out: '-3',
    why: 'Starting the maximum at 0 assumes some value is at least 0. With all-negative data nothing beats 0, so 0 is returned. Start from the first element instead.',
    hints: ['Is any temperature greater than 0?', 'The starting value must come from the data.', 'Initialise max with temps[0].'],
    diag: ['int max = 0;', 'x', 'Expected output: -3\nActual output:   0\nNo temperature is above the starting value 0 ({loc}).'],
    tags: ['arrays', 'initialisation']
  }),
  c({
    id: 'c-x06', t: 'Floats That Almost Match', z: 'bv', d: 'E', cat: 'types',
    desc: '0.1 + 0.2 is compared with 0.3 using `==`, and the books never balance.',
    code: r`
#include <stdio.h>
#include <math.h>

int main(void) {
    double total = 0.1 + 0.2;
    if (fabs(total - 0.3) < 1e-9) {
        printf("balanced\n");
    } else {
        printf("off\n");
    }
    return 0;
}`,
    bug: ['fabs(total - 0.3) < 1e-9', 'total == 0.3'],
    out: 'balanced',
    why: '0.1 and 0.2 have no exact binary representation, so their sum is 0.30000000000000004. Compare floating-point values with a small tolerance instead of `==`.',
    hints: ['Print total with %.17f.', 'Binary doubles cannot store 0.1 exactly.', 'Check that the difference is below a tiny epsilon.'],
    diag: ['total == 0.3', 'w', "comparing floating-point with '==' or '!=' is unsafe [-Wfloat-equal]", undefined, 'Expected output: balanced\nActual output:   off'],
    tags: ['float', 'precision']
  }),
  c({
    id: 'c-x07', t: 'Uppercase Test With OR', z: 'bv', d: 'E',
    desc: "`isUpper('q')` returns 1: the range check joins its two halves with `||`.",
    code: r`
#include <stdio.h>

int isUpper(char c) {
    return c >= 'A' && c <= 'Z';
}

int main(void) {
    printf("%d %d\n", isUpper('Q'), isUpper('q'));
    return 0;
}`,
    bug: ["c >= 'A' && c <= 'Z'", "c >= 'A' || c <= 'Z'"],
    out: '1 0',
    why: "Every character is either at least 'A' or at most 'Z', so the OR version is always true. A range check needs both bounds to hold: `&&`.",
    hints: ["Is 'q' >= 'A'?", 'An OR of the two bounds accepts everything.', 'Both conditions must be true: use &&.'],
    diag: ["c >= 'A' || c <= 'Z'", 'x', "Expected output: 1 0\nActual output:   1 1\nThe condition at {loc} is true for every character."],
    tags: ['conditions', 'char']
  }),
  c({
    id: 'c-x08', t: 'sizeof Is Not strlen', z: 'bv', d: 'E',
    desc: 'The length of the name "Ada" prints as 20.',
    code: r`
#include <stdio.h>
#include <string.h>

int main(void) {
    char name[20] = "Ada";
    printf("%zu\n", strlen(name));
    return 0;
}`,
    bug: ['strlen(name)', 'sizeof(name)'],
    out: '3',
    why: '`sizeof` gives the size of the whole array (20 bytes), no matter what is stored in it. `strlen` counts characters up to the terminating zero.',
    hints: ['How big is the array, and how long is the text in it?', 'sizeof is decided at compile time.', 'Use strlen() for the text length.'],
    diag: ['sizeof(name)', 'x', 'Expected output: 3\nActual output:   20\nsizeof reports the array capacity, not the string length ({loc}).'],
    tags: ['strings', 'sizeof']
  }),

  // ======================= Logic Forest =======================
  c({
    id: 'c-x09', t: 'Leap Year Shortcut', z: 'lf', d: 'E',
    desc: '1900 is reported as a leap year because the century rule is missing.',
    code: r`
#include <stdio.h>

int isLeap(int year) {
    return (year % 4 == 0 && year % 100 != 0) || year % 400 == 0;
}

int main(void) {
    printf("%d %d %d\n", isLeap(2024), isLeap(1900), isLeap(2000));
    return 0;
}`,
    bug: ['(year % 4 == 0 && year % 100 != 0) || year % 400 == 0', 'year % 4 == 0'],
    out: '1 0 1',
    why: 'A year divisible by 4 is a leap year unless it is divisible by 100, except that years divisible by 400 are leap years again. 1900 is divisible by 100 but not 400.',
    hints: ['Was 1900 a leap year?', 'Century years are special.', 'Add the % 100 and % 400 rules.'],
    diag: ['return year % 4 == 0;', 'x', 'Expected output: 1 0 1\nActual output:   1 1 1\nisLeap(1900) ignores the century rule ({loc}).'],
    tags: ['conditions', 'dates']
  }),
  c({
    id: 'c-x10', t: 'Swap That Swaps Nothing', z: 'lf', d: 'E',
    desc: 'After `swap(x, y)` the two values are unchanged, because the function receives copies.',
    code: r`
#include <stdio.h>

void swap(int *a, int *b) {
    int tmp = *a;
    *a = *b;
    *b = tmp;
}

int main(void) {
    int x = 1, y = 2;
    swap(&x, &y);
    printf("%d %d\n", x, y);
    return 0;
}`,
    bug: [
      ['void swap(int *a, int *b) {', 'void swap(int a, int b) {'],
      ['int tmp = *a;\n    *a = *b;\n    *b = tmp;', 'int tmp = a;\n    a = b;\n    b = tmp;'],
      ['swap(&x, &y);', 'swap(x, y);']
    ],
    out: '2 1',
    why: 'C passes arguments by value: the function swaps its own copies and main never sees it. Passing the addresses and swapping through the pointers changes the caller\'s variables.',
    hints: ['Which variables does swap() actually change?', 'Parameters are copies.', 'Take int * parameters and call swap(&x, &y).'],
    diag: ['swap(x, y);', 'x', 'Expected output: 2 1\nActual output:   1 2\nswap() exchanged its own copies of x and y ({loc}).'],
    tags: ['pointers', 'functions']
  }),
  c({
    id: 'c-x11', t: 'Factorial Times Zero', z: 'lf', d: 'E',
    desc: '5! prints as 0 because the first factor multiplied in is 0.',
    code: r`
#include <stdio.h>

int main(void) {
    int n = 5;
    long result = 1;
    for (int i = 1; i <= n; i++) {
        result *= i;
    }
    printf("%ld\n", result);
    return 0;
}`,
    bug: ['int i = 1;', 'int i = 0;'],
    out: '120',
    why: 'The loop starts at i = 0, and anything multiplied by 0 stays 0. A product loop must start at 1.',
    hints: ['What is result after the first iteration?', 'result *= 0 wipes everything.', 'Start the loop at 1.'],
    diag: ['int i = 0;', 'x', 'Expected output: 120\nActual output:   0\nThe first iteration multiplies by 0 ({loc}).'],
    tags: ['loops', 'math']
  }),
  c({
    id: 'c-x12', t: 'strcmp Read as True', z: 'lf', d: 'E',
    desc: 'Typing the right command reports "unknown command", because `strcmp` returns 0 on a match.',
    code: r`
#include <stdio.h>
#include <string.h>

int main(void) {
    const char *input = "start";
    if (strcmp(input, "start") == 0) {
        printf("starting\n");
    } else {
        printf("unknown command\n");
    }
    return 0;
}`,
    bug: ['strcmp(input, "start") == 0', 'strcmp(input, "start")'],
    out: 'starting',
    why: '`strcmp` returns 0 when the strings are equal (and a negative or positive number otherwise), so using it directly as a condition is true for different strings. Compare the result with 0.',
    hints: ['What does strcmp return for equal strings?', '0 is false in an if.', 'Write strcmp(...) == 0.'],
    diag: ['if (strcmp(input, "start"))', 'x', 'Expected output: starting\nActual output:   unknown command\nstrcmp returned 0 (equal), which the if treats as false ({loc}).'],
    tags: ['strings', 'strcmp']
  }),
  c({
    id: 'c-x13', t: 'Mirror Index Off by One', z: 'lf', d: 'M',
    desc: '"level" is not recognised as a palindrome: the first letter is compared with the terminating zero.',
    code: r`
#include <stdio.h>
#include <string.h>

int isPalindrome(const char *s) {
    int n = strlen(s);
    for (int i = 0; i < n / 2; i++) {
        if (s[i] != s[n - 1 - i]) return 0;
    }
    return 1;
}

int main(void) {
    printf("%d\n", isPalindrome("level"));
    return 0;
}`,
    bug: ['s[n - 1 - i]', 's[n - i]'],
    out: '1',
    why: 'The last character is at index n - 1, so the mirror of i is n - 1 - i. With n - i, the first comparison reads s[n], the terminating zero.',
    hints: ['What is s[5] for "level"?', 'Indexes run from 0 to n - 1.', 'Compare s[i] with s[n - 1 - i].'],
    diag: ['s[n - i]', 'x', "Expected output: 1\nActual output:   0\nFirst comparison: s[0] = 'l' against s[5] = '\\0' ({loc})."],
    tags: ['strings', 'off-by-one']
  }),
  c({
    id: 'c-x14', t: 'Every Number Is Composite', z: 'lf', d: 'M',
    desc: '`isPrime(7)` returns 0 because the loop eventually divides 7 by itself.',
    code: r`
#include <stdio.h>

int isPrime(int n) {
    if (n < 2) return 0;
    for (int i = 2; i * i <= n; i++) {
        if (n % i == 0) return 0;
    }
    return 1;
}

int main(void) {
    printf("%d %d\n", isPrime(7), isPrime(9));
    return 0;
}`,
    bug: ['i * i <= n', 'i <= n'],
    out: '1 0',
    why: 'With `i <= n` the loop reaches i == n, and n % n is always 0, so every number looks composite. Divisors only need checking up to the square root.',
    hints: ['What happens when i reaches 7?', 'n % n == 0 for every n.', 'Stop when i * i > n.'],
    diag: ['i <= n', 'x', 'Expected output: 1 0\nActual output:   0 0\nThe loop tests i == n, and n % n is 0 ({loc}).'],
    tags: ['math', 'loops']
  }),
  c({
    id: 'c-x15', t: 'Digit Sum Upside Down', z: 'lf', d: 'E',
    desc: '`digitSum(482)` never returns: the divide and the remainder are swapped.',
    code: r`
#include <stdio.h>

int digitSum(int n) {
    int sum = 0;
    while (n > 0) {
        sum += n % 10;
        n /= 10;
    }
    return sum;
}

int main(void) {
    printf("%d\n", digitSum(482));
    return 0;
}`,
    bug: ['sum += n % 10;\n        n /= 10;', 'sum += n / 10;\n        n %= 10;'],
    out: '14',
    why: '`n % 10` is the last digit and `n / 10` removes it. Swapped, n becomes 2 after one pass and 2 % 10 is still 2, so the loop never ends.',
    hints: ['Which operator gives the last digit?', 'After one pass, what is n?', 'Add n % 10, then divide n by 10.'],
    diag: ['n %= 10;', 'x', 'Timeout: digitSum(482) never returns.\nAfter one pass n is 2, and 2 % 10 is still 2 ({loc}).'],
    tags: ['loops', 'math']
  }),
  c({
    id: 'c-x16', t: 'Grade Ladder in the Wrong Order', z: 'lf', d: 'E',
    desc: 'A score of 95 gets a C: the lowest threshold is checked first.',
    code: r`
#include <stdio.h>

char grade(int score) {
    if (score >= 90) return 'A';
    else if (score >= 70) return 'B';
    else if (score >= 50) return 'C';
    return 'F';
}

int main(void) {
    printf("%c %c\n", grade(95), grade(72));
    return 0;
}`,
    bug: ["    if (score >= 90) return 'A';\n    else if (score >= 70) return 'B';\n    else if (score >= 50) return 'C';", "    if (score >= 50) return 'C';\n    else if (score >= 70) return 'B';\n    else if (score >= 90) return 'A';"],
    out: 'A B',
    why: 'An if/else-if chain stops at the first true condition. 95 >= 50 is true, so the C branch wins before the higher thresholds are tested. Check the highest bar first.',
    hints: ['Which condition is true first for 95?', 'Only one branch of the chain runs.', 'Order the checks from 90 down to 50.'],
    diag: ["if (score >= 50) return 'C';", 'x', 'Expected output: A B\nActual output:   C C\nEvery passing score matches the first branch ({loc}).'],
    tags: ['conditions']
  }),
  c({
    id: 'c-x17', t: 'Clearing a Flag With AND', z: 'lf', d: 'M',
    desc: 'Unmuting should leave the other two flags set, but all of them disappear except the muted one.',
    code: r`
#include <stdio.h>

#define FLAG_MUTED 0x4

int main(void) {
    unsigned flags = 0x7;
    flags &= ~FLAG_MUTED;
    printf("%u\n", flags);
    return 0;
}`,
    bug: ['flags &= ~FLAG_MUTED;', 'flags = flags & FLAG_MUTED;'],
    out: '3',
    why: '`flags & FLAG_MUTED` keeps ONLY the muted bit. To clear one bit, AND with its complement: `flags &= ~FLAG_MUTED`.',
    hints: ['What is 0x7 & 0x4?', 'AND with a mask keeps the mask bits.', 'Use the inverted mask ~FLAG_MUTED.'],
    diag: ['flags = flags & FLAG_MUTED;', 'x', 'Expected output: 3\nActual output:   4\nANDing with the mask keeps only the bit you meant to clear ({loc}).'],
    tags: ['bitwise', 'flags']
  }),
  c({
    id: 'c-x18', t: 'Unsigned Gap', z: 'lf', d: 'M', cat: 'types',
    desc: 'The gap between 3 and 5 prints as 4294967294 instead of -2.',
    code: r`
#include <stdio.h>

int main(void) {
    unsigned int start = 3, end = 5;
    long gap = (long)start - (long)end;
    printf("%ld\n", gap);
    return 0;
}`,
    bug: ['long gap = (long)start - (long)end;', 'long gap = start - end;'],
    out: '-2',
    why: '`start - end` is computed in unsigned arithmetic, where 3 - 5 wraps around to 4294967294, and only then converted to long. Convert both operands to a signed type first.',
    hints: ['What type is start - end?', 'Unsigned subtraction cannot go below zero.', 'Cast each operand to long before subtracting.'],
    diag: ['long gap = start - end;', 'x', 'Expected output: -2\nActual output:   4294967294\nThe subtraction wraps in unsigned arithmetic before it is widened ({loc}).'],
    tags: ['unsigned', 'conversion']
  }),
  c({
    id: 'c-x19', t: 'Zero Has No Digits', z: 'lf', d: 'E',
    desc: '`countDigits(0)` returns 0, because the loop body never runs for zero.',
    code: r`
#include <stdio.h>

int countDigits(int n) {
    int count = 0;
    do {
        count++;
        n /= 10;
    } while (n > 0);
    return count;
}

int main(void) {
    printf("%d %d\n", countDigits(0), countDigits(905));
    return 0;
}`,
    bug: ['    do {\n        count++;\n        n /= 10;\n    } while (n > 0);', '    while (n > 0) {\n        count++;\n        n /= 10;\n    }'],
    out: '1 3',
    why: 'A while loop tests first, so for n = 0 the body never runs and the count stays 0. A do-while runs once before testing, which counts the single digit of 0.',
    hints: ['How many digits does 0 have?', 'Does the loop body run at all for 0?', 'Use a do-while loop.'],
    diag: ['while (n > 0) {', 'x', 'Expected output: 1 3\nActual output:   0 3\nFor n = 0 the loop at {loc} never runs.'],
    tags: ['loops', 'edge-case']
  }),
  c({
    id: 'c-x20', t: 'Rounding Negative Numbers', z: 'lf', d: 'M', cat: 'types',
    desc: 'Rounding -2.6 gives -2: adding 0.5 and truncating only works for positive values.',
    code: r`
#include <stdio.h>
#include <math.h>

int main(void) {
    double loss = -2.6;
    long rounded = lround(loss);
    printf("%ld\n", rounded);
    return 0;
}`,
    bug: ['lround(loss)', '(long)(loss + 0.5)'],
    out: '-3',
    why: 'Casting truncates toward zero, so -2.6 + 0.5 = -2.1 becomes -2. `lround` rounds half away from zero for both signs.',
    hints: ['What is (long)(-2.1)?', 'Truncation moves negatives up, toward zero.', 'Use lround() from <math.h>.'],
    diag: ['(long)(loss + 0.5)', 'x', 'Expected output: -3\nActual output:   -2\n-2.1 is truncated toward zero ({loc}).'],
    tags: ['rounding', 'math']
  }),

  // ======================= Runtime Factory =======================
  c({
    id: 'c-x21', t: 'Average of Nothing', z: 'rf', d: 'M', cat: 'runtime',
    desc: 'Averaging an empty list crashes with a floating point exception.',
    code: r`
#include <stdio.h>

int average(const int *v, int n) {
    if (n == 0) return 0;
    int sum = 0;
    for (int i = 0; i < n; i++) sum += v[i];
    return sum / n;
}

int main(void) {
    int none[1] = {0};
    printf("%d\n", average(none, 0));
    return 0;
}`,
    bug: ['    if (n == 0) return 0;\n', ''],
    out: '0',
    why: 'Integer division by zero is undefined and traps on most CPUs (SIGFPE). Handle the empty case before dividing.',
    hints: ['What is n in this call?', 'sum / 0 with ints crashes.', 'Return early when n is 0.'],
    diag: ['return sum / n;', 'r', 'Floating point exception (core dumped)\nInteger division by zero: n is 0 at {loc}.'],
    tags: ['division', 'edge-case']
  }),
  c({
    id: 'c-x22', t: 'Freeing a Moved Pointer', z: 'rf', d: 'H', cat: 'memory',
    desc: 'The program aborts in `free()`: it frees the pointer it used to walk the block, not the start of the block.',
    code: r`
#include <stdio.h>
#include <stdlib.h>

int main(void) {
    int *data = malloc(3 * sizeof(int));
    if (!data) return 1;
    int *p = data;
    for (int i = 0; i < 3; i++) *p++ = i * 10;
    printf("%d\n", data[2]);
    free(data);
    return 0;
}`,
    bug: ['free(data);', 'free(p);'],
    out: '20',
    why: '`free` must receive exactly the address `malloc` returned. After the loop `p` points one past the end of the block, so freeing it corrupts the heap.',
    hints: ['Where does p point after the loop?', 'free() needs the original address.', 'Free data, not p.'],
    diag: ['free(p);', 'r', 'free(): invalid pointer\nAborted (core dumped)\np was advanced 3 ints past the start, so free() at {loc} receives an address malloc never returned.'],
    tags: ['free', 'pointers']
  }),
  c({
    id: 'c-x23', t: 'Copy Into a Tiny Buffer', z: 'rf', d: 'M', cat: 'memory',
    desc: '"hello" is copied into a 4-byte buffer and the stack protector kills the program.',
    code: r`
#include <stdio.h>
#include <string.h>

int main(void) {
    char dst[6];
    strcpy(dst, "hello");
    printf("%s\n", dst);
    return 0;
}`,
    bug: ['char dst[6];', 'char dst[4];'],
    out: 'hello',
    why: '"hello" needs 6 bytes: five letters plus the terminating zero. Writing them into 4 bytes overflows into neighbouring stack memory.',
    hints: ['How many bytes does "hello" occupy?', 'Count the hidden zero at the end.', 'Make the buffer at least 6 bytes.'],
    diag: ['strcpy(dst, "hello");', 'w', "'strcpy' writing 6 bytes into a region of size 4 overflows the destination [-Wstringop-overflow=]", undefined, 'Runtime: *** stack smashing detected ***: terminated'],
    tags: ['buffer-overflow', 'strings']
  }),
  c({
    id: 'c-x24', t: 'strchr Found Nothing', z: 'rf', d: 'M', cat: 'runtime',
    desc: 'Printing the domain of an address without an @ crashes the program.',
    code: r`
#include <stdio.h>
#include <string.h>

int main(void) {
    const char *email = "player.example.com";
    const char *at = strchr(email, '@');
    if (at != NULL) {
        printf("%s\n", at + 1);
    } else {
        printf("no domain\n");
    }
    return 0;
}`,
    bug: ['    if (at != NULL) {\n        printf("%s\\n", at + 1);\n    } else {\n        printf("no domain\\n");\n    }', '    printf("%s\\n", at + 1);'],
    out: 'no domain',
    why: '`strchr` returns NULL when the character is absent. NULL + 1 is not a valid string, so printf dereferences a garbage address. Check the result before using it.',
    hints: ['What does strchr return when there is no @?', 'NULL + 1 is still not a valid pointer.', 'Test at != NULL first.'],
    diag: ['at + 1', 'r', 'Segmentation fault (core dumped)\nstrchr returned NULL (there is no @), and NULL + 1 was printed at {loc}.'],
    tags: ['null', 'strings']
  }),
  c({
    id: 'c-x25', t: 'File That Was Never Opened', z: 'rf', d: 'M', cat: 'runtime',
    desc: 'When scores.txt is missing the program crashes instead of reporting it.',
    code: r`
#include <stdio.h>

int main(void) {
    FILE *f = fopen("scores.txt", "r");
    if (f == NULL) {
        printf("missing file\n");
        return 1;
    }
    int score = 0;
    fscanf(f, "%d", &score);
    printf("%d\n", score);
    fclose(f);
    return 0;
}`,
    bug: ['    if (f == NULL) {\n        printf("missing file\\n");\n        return 1;\n    }\n', ''],
    out: 'missing file',
    why: '`fopen` returns NULL when the file cannot be opened. Passing NULL to `fscanf` is undefined behavior and usually a segmentation fault. Always check the handle.',
    hints: ['What does fopen return for a missing file?', 'fscanf(NULL, ...) crashes.', 'Check f == NULL and report it.'],
    diag: ['fscanf(f,', 'r', 'Segmentation fault (core dumped)\nscores.txt does not exist, fopen returned NULL, and fscanf used it at {loc}.'],
    tags: ['files', 'null']
  }),
  c({
    id: 'c-x26', t: 'Factorial Past int', z: 'rf', d: 'M', cat: 'types',
    desc: '15! is printed as 2004310016: the result no longer fits in an int.',
    code: r`
#include <stdio.h>

int main(void) {
    long long f = 1;
    for (int i = 1; i <= 15; i++) f *= i;
    printf("%lld\n", f);
    return 0;
}`,
    bug: [['    long long f = 1;', '    int f = 1;'], ['printf("%lld\\n", f);', 'printf("%d\\n", f);']],
    out: '1307674368000',
    why: 'INT_MAX is 2147483647 and 13! already exceeds it. Signed overflow is undefined; in practice the value wraps. A 64-bit `long long` holds 15! easily.',
    hints: ['What is INT_MAX?', '13! = 6227020800.', 'Use long long and %lld.'],
    diag: ['int f = 1;', 'x', 'Expected output: 1307674368000\nActual output:   2004310016\nThe product overflows a 32-bit int from 13! onward ({loc}).'],
    tags: ['overflow', 'integers']
  }),
  c({
    id: 'c-x27', t: 'Fibonacci Falls Through', z: 'rf', d: 'M', cat: 'runtime',
    desc: '`fib(10)` crashes: `fib(0)` is not a base case, so the recursion never stops.',
    code: r`
#include <stdio.h>

int fib(int n) {
    if (n <= 1) return n;
    return fib(n - 1) + fib(n - 2);
}

int main(void) {
    printf("%d\n", fib(10));
    return 0;
}`,
    bug: ['if (n <= 1) return n;', 'if (n == 1) return 1;'],
    out: '55',
    why: 'fib(2) calls fib(0), which is not caught by `n == 1`, so it calls fib(-1), fib(-2) and so on until the stack overflows. Both 0 and 1 must be base cases.',
    hints: ['What does fib(0) do?', 'Follow fib(2) -> fib(0) -> fib(-1).', 'Use n <= 1 as the base case.'],
    diag: ['return fib(n - 1)', 'r', 'Segmentation fault (core dumped)\nfib(0) is not a base case, so it calls fib(-1), fib(-2), ... until the stack overflows ({loc}).'],
    tags: ['recursion', 'stack-overflow']
  }),
  c({
    id: 'c-x28', t: '%s Given a Char', z: 'rf', d: 'E', cat: 'types',
    desc: 'Printing one initial crashes because `%s` treats the character as an address.',
    code: r`
#include <stdio.h>

int main(void) {
    char initial = 'J';
    printf("%c\n", initial);
    return 0;
}`,
    bug: ['printf("%c', 'printf("%s'],
    out: 'J',
    why: "`%s` expects a pointer to a string. The char 'J' (74) is passed instead, so printf reads memory at address 74 and crashes. `%c` prints a single character.",
    hints: ['Which format prints one character?', '%s needs a char *.', 'Use %c.'],
    diag: ['printf("%s', 'w', "format '%s' expects argument of type 'char *', but argument 2 has type 'int' [-Wformat=]", undefined, 'Runtime: printf reads address 0x4a as a string (segmentation fault).'],
    tags: ['printf', 'format']
  }),

  // ======================= Memory Graveyard =======================
  c({
    id: 'c-x29', t: 'malloc Forgot sizeof', z: 'mg', d: 'M', cat: 'memory',
    desc: 'Space for 5 ints is requested as `malloc(5)`, which is 5 bytes.',
    code: r`
#include <stdio.h>
#include <stdlib.h>

int main(void) {
    int n = 5;
    int *squares = malloc(n * sizeof(int));
    if (!squares) return 1;
    for (int i = 0; i < n; i++) squares[i] = i * i;
    printf("%d\n", squares[4]);
    free(squares);
    return 0;
}`,
    bug: ['malloc(n * sizeof(int))', 'malloc(n)'],
    out: '16',
    why: '`malloc` counts bytes. Five ints need `5 * sizeof(int)` = 20 bytes; `malloc(5)` gives 5, and the loop writes past the block.',
    hints: ['What unit does malloc use?', 'An int is usually 4 bytes.', 'Multiply by sizeof(int).'],
    diag: ['squares[i] = i * i', 'r', 'AddressSanitizer: heap-buffer-overflow WRITE of size 4\nmalloc(n) reserved 5 bytes, not 5 ints ({loc}).'],
    tags: ['malloc', 'sizeof']
  }),
  c({
    id: 'c-x30', t: 'realloc Lost the Block', z: 'mg', d: 'H', cat: 'memory',
    desc: 'If `realloc` fails, the only pointer to the original block is overwritten with NULL.',
    code: r`
#include <stdio.h>
#include <stdlib.h>

int main(void) {
    int *items = malloc(2 * sizeof(int));
    if (!items) return 1;
    items[0] = 1;
    items[1] = 2;
    int *bigger = realloc(items, 4 * sizeof(int));
    if (!bigger) {
        free(items);
        return 1;
    }
    items = bigger;
    items[2] = 3;
    printf("%d\n", items[2]);
    free(items);
    return 0;
}`,
    bug: ['    int *bigger = realloc(items, 4 * sizeof(int));\n    if (!bigger) {\n        free(items);\n        return 1;\n    }\n    items = bigger;', '    items = realloc(items, 4 * sizeof(int));\n    if (!items) return 1;'],
    out: '3',
    why: 'On failure `realloc` returns NULL but leaves the old block allocated. Assigning straight back to `items` loses the only pointer to it, so it can never be freed. Use a temporary.',
    hints: ['What happens to the old block when realloc fails?', 'items = NULL loses the address.', 'Assign to a temporary and check it first.'],
    diag: ['items = realloc', 'x', 'Leak check with a failing allocator: realloc returned NULL, items was overwritten, and the original 8-byte block can no longer be freed ({loc}).'],
    tags: ['realloc', 'leak']
  }),
  c({
    id: 'c-x31', t: 'Leak in Every Iteration', z: 'mg', d: 'M', cat: 'memory',
    desc: 'Each pass of the loop allocates a copy of a name and never frees it.',
    code: r`
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

int main(void) {
    const char *names[3] = {"ada", "bo", "cy"};
    size_t total = 0;
    for (int i = 0; i < 3; i++) {
        char *copy = malloc(strlen(names[i]) + 1);
        if (!copy) return 1;
        strcpy(copy, names[i]);
        total += strlen(copy);
        free(copy);
    }
    printf("%zu\n", total);
    return 0;
}`,
    bug: ['        free(copy);\n', ''],
    out: '7',
    why: 'Every malloc needs a matching free. The pointer `copy` goes out of scope at the end of each iteration, so without `free(copy)` each block is lost.',
    hints: ['How many mallocs and frees run?', 'copy disappears at the end of each pass.', 'Free the copy before the iteration ends.'],
    diag: ['char *copy = malloc', 'x', 'LeakSanitizer: detected memory leaks\nDirect leak of 10 byte(s) in 3 object(s) allocated from main ({loc}).'],
    tags: ['leak', 'malloc']
  }),
  c({
    id: 'c-x32', t: 'Returning a Local Array', z: 'mg', d: 'M', cat: 'memory',
    desc: '`makeRow` returns the address of an array that dies when the function returns.',
    code: r`
#include <stdio.h>
#include <stdlib.h>

int *makeRow(int n) {
    int *row = malloc(n * sizeof(int));
    if (!row) return NULL;
    for (int i = 0; i < n; i++) row[i] = i + 1;
    return row;
}

int main(void) {
    int *row = makeRow(3);
    if (!row) return 1;
    printf("%d\n", row[2]);
    free(row);
    return 0;
}`,
    bug: ['    int *row = malloc(n * sizeof(int));\n    if (!row) return NULL;', '    int row[3];'],
    out: '3',
    why: 'A local array lives in the function\'s stack frame, which is reused as soon as the function returns. Allocate the row on the heap and let the caller free it.',
    hints: ['Where does a local array live?', 'The frame is gone after return.', 'Allocate with malloc and free in main.'],
    diag: ['return row;', 'w', 'function returns address of local variable [-Wreturn-local-addr]', undefined, 'Runtime: row[2] prints a leftover stack value, then free() aborts on a stack address.'],
    tags: ['dangling', 'stack']
  }),
  c({
    id: 'c-x33', t: 'Sum of Garbage', z: 'mg', d: 'M', cat: 'memory',
    desc: 'Counters allocated with `malloc` start with whatever was in memory, so the total is random.',
    code: r`
#include <stdio.h>
#include <stdlib.h>

int main(void) {
    int *counts = calloc(4, sizeof(int));
    if (!counts) return 1;
    counts[1] += 2;
    counts[3] += 5;
    int sum = 0;
    for (int i = 0; i < 4; i++) sum += counts[i];
    printf("%d\n", sum);
    free(counts);
    return 0;
}`,
    bug: ['calloc(4, sizeof(int))', 'malloc(4 * sizeof(int))'],
    out: '7',
    why: '`malloc` does not initialise memory, so `+=` adds to garbage. `calloc` zero-fills the block, which is what counters need.',
    hints: ['What values does malloc memory hold?', '+= reads the old value first.', 'Use calloc to get zeroed memory.'],
    diag: ['malloc(4 * sizeof(int))', 'x', 'Valgrind: Conditional jump or move depends on uninitialised value(s)\nmalloc does not zero memory, so the counters start with garbage ({loc}).'],
    tags: ['calloc', 'uninitialised']
  }),
  c({
    id: 'c-x34', t: 'Freed Twice', z: 'mg', d: 'H', cat: 'memory',
    desc: 'A cleanup path frees the buffer a second time and the allocator aborts.',
    code: r`
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

int main(void) {
    char *buf = malloc(16);
    if (!buf) return 1;
    strcpy(buf, "ready");
    printf("%s\n", buf);
    free(buf);
    buf = NULL;
    free(buf);
    return 0;
}`,
    bug: ['    buf = NULL;\n', ''],
    out: 'ready',
    why: 'Freeing the same block twice corrupts the heap. Setting the pointer to NULL right after `free` makes any later `free(buf)` a harmless no-op.',
    hints: ['How many times is the block freed?', 'free(NULL) does nothing.', 'Set buf to NULL after the first free.'],
    diag: ['strcpy(buf, "ready");', 'r', 'free(): double free detected in tcache 2\nAborted (core dumped)\nThe second free(buf) receives a pointer that was already released.'],
    tags: ['double-free']
  }),
  c({
    id: 'c-x35', t: 'One Byte Short', z: 'mg', d: 'M', cat: 'memory',
    desc: 'The copy of "bug" is allocated with `strlen(src)` bytes, leaving no room for the terminator.',
    code: r`
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

int main(void) {
    const char *src = "bug";
    char *copy = malloc(strlen(src) + 1);
    if (!copy) return 1;
    strcpy(copy, src);
    printf("%s\n", copy);
    free(copy);
    return 0;
}`,
    bug: ['malloc(strlen(src) + 1)', 'malloc(strlen(src))'],
    out: 'bug',
    why: '`strlen` does not count the terminating zero, but `strcpy` writes it. A string copy needs `strlen + 1` bytes.',
    hints: ['How many bytes does strcpy write for "bug"?', 'strlen leaves out the zero byte.', 'Allocate strlen(src) + 1.'],
    diag: ['strcpy(copy, src);', 'r', 'AddressSanitizer: heap-buffer-overflow WRITE of size 4\nstrcpy writes 3 letters plus the terminating zero into a 3-byte block ({loc}).'],
    tags: ['strings', 'off-by-one']
  }),
  c({
    id: 'c-x36', t: 'sizeof the Pointer', z: 'mg', d: 'M', cat: 'memory',
    desc: 'A Player is allocated with `sizeof(p)`, the size of a pointer, not of the struct.',
    code: r`
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

typedef struct {
    char name[32];
    int level;
} Player;

int main(void) {
    Player *p = malloc(sizeof(*p));
    if (!p) return 1;
    strcpy(p->name, "Nova");
    p->level = 7;
    printf("%s %d\n", p->name, p->level);
    free(p);
    return 0;
}`,
    bug: ['malloc(sizeof(*p))', 'malloc(sizeof(p))'],
    out: 'Nova 7',
    why: '`p` is a pointer (8 bytes); `*p` is the Player (36 bytes). Writing `level` at offset 32 goes past the 8-byte block.',
    hints: ['What is sizeof(p) for a pointer?', 'Compare with sizeof(Player).', 'Use sizeof(*p).'],
    diag: ['p->level = 7;', 'r', 'AddressSanitizer: heap-buffer-overflow WRITE of size 4\nsizeof(p) is the 8-byte pointer, not the 36-byte Player ({loc}).'],
    tags: ['sizeof', 'structs']
  }),
  c({
    id: 'c-x37', t: 'memset Clears a Quarter', z: 'mg', d: 'E', cat: 'memory',
    desc: 'Resetting the hit counters only clears the first one.',
    code: r`
#include <stdio.h>
#include <string.h>

int main(void) {
    int hits[4] = {9, 9, 9, 9};
    memset(hits, 0, sizeof(hits));
    printf("%d %d\n", hits[0], hits[3]);
    return 0;
}`,
    bug: ['memset(hits, 0, sizeof(hits));', 'memset(hits, 0, 4);'],
    out: '0 0',
    why: '`memset` takes a byte count. 4 bytes covers one int; the array is `sizeof(hits)` = 16 bytes.',
    hints: ['What unit is the third argument of memset?', '4 bytes is one int.', 'Pass sizeof(hits).'],
    diag: ['memset(hits, 0, 4);', 'x', 'Expected output: 0 0\nActual output:   0 9\nOnly the first 4 bytes were cleared ({loc}).'],
    tags: ['memset', 'sizeof']
  }),
  c({
    id: 'c-x38', t: 'Freeing the Struct First', z: 'mg', d: 'H', cat: 'memory',
    desc: 'The item is freed before its name, so the name pointer is read from freed memory.',
    code: r`
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

typedef struct {
    char *name;
} Item;

int main(void) {
    Item *it = malloc(sizeof(*it));
    if (!it) return 1;
    it->name = malloc(8);
    if (!it->name) { free(it); return 1; }
    strcpy(it->name, "potion");
    printf("%s\n", it->name);
    char *name = it->name;
    free(it);
    free(name);
    return EXIT_SUCCESS;
}`,
    bug: ['    char *name = it->name;\n    free(it);\n    free(name);', '    free(it);\n    free(it->name);'],
    alts: [['char *name = it->name;\n    free(it);\n    free(name);', 'free(it->name);\n    free(it);']],
    out: 'potion',
    why: 'Once `it` is freed, reading `it->name` is a use-after-free. Take the name pointer out of the struct first (or free the name before the struct), then free the struct.',
    hints: ['Where is the name pointer stored?', 'After free(it), it->name is in freed memory.', 'Save it->name in a local first, or free it->name before it.'],
    diag: ['free(it->name);', 'r', 'AddressSanitizer: heap-use-after-free READ of size 8\nit was already freed, so reading it->name at {loc} touches released memory.'],
    tags: ['use-after-free', 'structs']
  }),
  c({
    id: 'c-x39', t: 'memcpy Over Itself', z: 'mg', d: 'H', cat: 'memory',
    desc: 'Shifting text two places right with `memcpy` duplicates letters, because source and destination overlap.',
    code: r`
#include <stdio.h>
#include <string.h>

int main(void) {
    char text[16] = "abcdef";
    memmove(text + 2, text, 4);
    printf("%s\n", text);
    return 0;
}`,
    bug: ['memmove(text + 2, text, 4);', 'memcpy(text + 2, text, 4);'],
    out: 'ababcd',
    why: '`memcpy` requires the two regions not to overlap; a forward copy overwrites "cd" before reading it. `memmove` is defined for overlapping regions.',
    hints: ['Do the source and destination share bytes?', 'A forward copy reads bytes it already overwrote.', 'Use memmove.'],
    diag: ['memcpy(text + 2', 'x', 'Expected output: ababcd\nActual output:   ababab (with a byte-by-byte forward copy)\nThe regions overlap, which memcpy does not allow ({loc}).'],
    tags: ['memcpy', 'overlap']
  }),

  // ======================= Algorithm Arena =======================
  c({
    id: 'c-x40', t: 'Search That Gives Up Early', z: 'aa', d: 'E', cat: 'dsa',
    desc: 'Linear search reports -1 for a value that is in the array: it returns on the first mismatch.',
    code: r`
#include <stdio.h>

int find(const int *v, int n, int target) {
    for (int i = 0; i < n; i++) {
        if (v[i] == target) return i;
    }
    return -1;
}

int main(void) {
    int v[5] = {4, 8, 15, 16, 23};
    printf("%d\n", find(v, 5, 16));
    return 0;
}`,
    bug: ['        if (v[i] == target) return i;\n    }', '        if (v[i] == target) return i;\n        else return -1;\n    }'],
    out: '3',
    why: 'Returning -1 inside the loop means only the first element is ever checked. "Not found" can only be decided after the loop has seen every element.',
    hints: ['How many elements are compared?', 'The else returns on the first mismatch.', 'Return -1 only after the loop.'],
    diag: ['else return -1;', 'x', 'Expected output: 3\nActual output:   -1\nThe search stops at v[0] ({loc}).'],
    tags: ['search', 'loops']
  }),
  c({
    id: 'c-x41', t: 'Binary Search That Stalls', z: 'aa', d: 'M', cat: 'dsa',
    desc: 'Searching for a missing value never finishes: `hi = mid` can leave the range unchanged.',
    code: r`
#include <stdio.h>

int search(const int *v, int n, int target) {
    int lo = 0, hi = n - 1;
    while (lo <= hi) {
        int mid = lo + (hi - lo) / 2;
        if (v[mid] == target) return mid;
        if (v[mid] < target) lo = mid + 1;
        else hi = mid - 1;
    }
    return -1;
}

int main(void) {
    int v[6] = {2, 5, 9, 14, 20, 31};
    printf("%d\n", search(v, 6, 3));
    return 0;
}`,
    bug: ['else hi = mid - 1;', 'else hi = mid;'],
    out: '-1',
    why: 'With an inclusive range (`lo <= hi`), `mid` has already been checked, so the next range must exclude it. When lo == hi == mid, `hi = mid` changes nothing and the loop spins.',
    hints: ['Trace lo and hi when they meet at index 1.', 'v[mid] was already compared.', 'Use hi = mid - 1.'],
    diag: ['else hi = mid;', 'x', 'Timeout: search(v, 6, 3) never returns.\nWith lo = hi = 1, hi = mid leaves the range unchanged ({loc}).'],
    tags: ['binary-search']
  }),
  c({
    id: 'c-x42', t: 'Insertion Sort Skips the Front', z: 'aa', d: 'M', cat: 'dsa',
    desc: 'The largest number stays at the front: the inner loop never compares with index 0.',
    code: r`
#include <stdio.h>

void insertionSort(int *v, int n) {
    for (int i = 1; i < n; i++) {
        int key = v[i];
        int j = i - 1;
        while (j >= 0 && v[j] > key) {
            v[j + 1] = v[j];
            j--;
        }
        v[j + 1] = key;
    }
}

int main(void) {
    int v[5] = {5, 2, 4, 1, 3};
    insertionSort(v, 5);
    for (int i = 0; i < 5; i++) printf("%d ", v[i]);
    printf("\n");
    return 0;
}`,
    bug: ['j >= 0 &&', 'j > 0 &&'],
    out: '1 2 3 4 5',
    why: 'Index 0 is a valid position to shift from. With `j > 0`, nothing is ever moved past the first element, so 5 stays at the front.',
    hints: ['Is v[0] ever compared with key?', 'j must be allowed to reach 0.', 'Use j >= 0.'],
    diag: ['j > 0 &&', 'x', 'Expected output: 1 2 3 4 5\nActual output:   5 1 2 3 4\nv[0] is never compared ({loc}).'],
    tags: ['sorting']
  }),
  c({
    id: 'c-x43', t: 'LCM That Overflows', z: 'aa', d: 'M', cat: 'dsa',
    desc: 'The least common multiple of 60000 and 90000 comes out as 36834.',
    code: r`
#include <stdio.h>

int gcd(int a, int b) {
    while (b != 0) {
        int t = a % b;
        a = b;
        b = t;
    }
    return a;
}

int lcm(int a, int b) {
    return a / gcd(a, b) * b;
}

int main(void) {
    printf("%d\n", lcm(60000, 90000));
    return 0;
}`,
    bug: ['return a / gcd(a, b) * b;', 'return a * b / gcd(a, b);'],
    out: '180000',
    why: '60000 * 90000 = 5400000000 does not fit in an int, so the product overflows before the division. Dividing first keeps the intermediate value small.',
    hints: ['What is 60000 * 90000?', 'INT_MAX is about 2.1 billion.', 'Divide by the gcd before multiplying.'],
    diag: ['return a * b / gcd(a, b);', 'x', 'Expected output: 180000\nActual output:   36834\nThe product wraps before the division ({loc}).'],
    tags: ['math', 'overflow']
  }),
  c({
    id: 'c-x44', t: 'Fast Power Squares Too Soon', z: 'aa', d: 'M', cat: 'dsa',
    desc: '`power(3, 5)` returns 59049 instead of 243: the base is squared before it is used.',
    code: r`
#include <stdio.h>

long long power(long long base, int exp) {
    long long result = 1;
    while (exp > 0) {
        if (exp % 2 == 1) result *= base;
        base *= base;
        exp /= 2;
    }
    return result;
}

int main(void) {
    printf("%lld\n", power(3, 5));
    return 0;
}`,
    bug: ['        if (exp % 2 == 1) result *= base;\n        base *= base;', '        base *= base;\n        if (exp % 2 == 1) result *= base;'],
    out: '243',
    why: 'In each step `base` stands for 3^(2^k). Multiplying the result in must happen before squaring, otherwise every factor is one power too high.',
    hints: ['Trace the first step with exp = 5.', 'result picks up 9 instead of 3.', 'Multiply into result first, then square base.'],
    diag: ['        base *= base;', 'x', 'Expected output: 243\nActual output:   59049\nbase is squared before it is multiplied into result ({loc}).'],
    tags: ['math', 'exponentiation']
  }),
  c({
    id: 'c-x45', t: 'Reverse That Reverses Twice', z: 'aa', d: 'E', cat: 'dsa',
    desc: 'Reversing {1, 2, 3, 4} leaves it unchanged.',
    code: r`
#include <stdio.h>

void reverse(int *v, int n) {
    for (int i = 0; i < n / 2; i++) {
        int t = v[i];
        v[i] = v[n - 1 - i];
        v[n - 1 - i] = t;
    }
}

int main(void) {
    int v[4] = {1, 2, 3, 4};
    reverse(v, 4);
    for (int i = 0; i < 4; i++) printf("%d ", v[i]);
    printf("\n");
    return 0;
}`,
    bug: ['i < n / 2', 'i < n'],
    out: '4 3 2 1',
    why: 'Each swap handles a pair. Going all the way to n swaps every pair a second time, which puts it back. Stop at the middle.',
    hints: ['How many swaps does a 4-element array need?', 'The second half undoes the first.', 'Loop while i < n / 2.'],
    diag: ['i < n;', 'x', 'Expected output: 4 3 2 1\nActual output:   1 2 3 4\nEvery pair is swapped twice ({loc}).'],
    tags: ['arrays']
  }),
  c({
    id: 'c-x46', t: 'Best Subarray Starts at Zero', z: 'aa', d: 'M', cat: 'dsa',
    desc: 'The best subarray sum of an all-negative array is reported as 0, which no subarray has.',
    code: r`
#include <stdio.h>

int maxSubarray(const int *v, int n) {
    int best = v[0], cur = v[0];
    for (int i = 1; i < n; i++) {
        cur = cur + v[i] > v[i] ? cur + v[i] : v[i];
        if (cur > best) best = cur;
    }
    return best;
}

int main(void) {
    int v[4] = {-8, -3, -6, -2};
    printf("%d\n", maxSubarray(v, 4));
    return 0;
}`,
    bug: ['int best = v[0], cur = v[0];', 'int best = 0, cur = 0;'],
    out: '-2',
    why: 'Kadane\'s algorithm needs a non-empty subarray. Starting `best` at 0 pretends the empty subarray is allowed, so an all-negative input returns 0. Start from the first element.',
    hints: ['Which subarray has sum 0?', 'The answer must come from the data.', 'Initialise best and cur with v[0].'],
    diag: ['int best = 0, cur = 0;', 'x', 'Expected output: -2\nActual output:   0\nbest never drops below its starting value 0 ({loc}).'],
    tags: ['kadane', 'dp']
  }),
  c({
    id: 'c-x47', t: 'Two Sum Uses One Number Twice', z: 'aa', d: 'E', cat: 'dsa',
    desc: 'Looking for two numbers that add up to 12 returns "6 6", but there is only one 6.',
    code: r`
#include <stdio.h>

int main(void) {
    int v[4] = {6, 2, 10, 4};
    int target = 12;
    for (int i = 0; i < 4; i++) {
        for (int j = i + 1; j < 4; j++) {
            if (v[i] + v[j] == target) {
                printf("%d %d\n", v[i], v[j]);
                return 0;
            }
        }
    }
    printf("none\n");
    return 0;
}`,
    bug: ['int j = i + 1;', 'int j = i;'],
    out: '2 10',
    why: 'Starting the inner loop at i pairs each element with itself. The second index must start after the first.',
    hints: ['What is the first pair tested?', 'i and j can be equal.', 'Start j at i + 1.'],
    diag: ['int j = i;', 'x', 'Expected output: 2 10\nActual output:   6 6\nv[0] was paired with itself ({loc}).'],
    tags: ['pairs', 'loops']
  }),
  c({
    id: 'c-x48', t: 'Fibonacci Table One Short', z: 'aa', d: 'M', cat: 'dsa',
    desc: 'Filling fib[0..10] into an array of 10 slots writes past the end.',
    code: r`
#include <stdio.h>

int main(void) {
    int n = 10;
    long long fib[11];
    fib[0] = 0;
    fib[1] = 1;
    for (int i = 2; i <= n; i++) fib[i] = fib[i - 1] + fib[i - 2];
    printf("%lld\n", fib[n]);
    return 0;
}`,
    bug: ['long long fib[11];', 'long long fib[10];'],
    out: '55',
    why: 'Indexes 0 to n need n + 1 slots. With 10 slots, fib[10] is outside the array.',
    hints: ['How many values are in fib[0..10]?', 'The last valid index is size - 1.', 'Declare fib[n + 1], here fib[11].'],
    diag: ['fib[i] = fib[i - 1]', 'r', 'AddressSanitizer: stack-buffer-overflow WRITE of size 8\nfib has 10 slots (0..9), but the loop writes fib[10] ({loc}).'],
    tags: ['dp', 'off-by-one']
  }),
  c({
    id: 'c-x49', t: 'Matrix Product Overwrites', z: 'aa', d: 'M', cat: 'dsa',
    desc: 'The product of two 2x2 matrices keeps only the last term of each dot product.',
    code: r`
#include <stdio.h>

int main(void) {
    int a[2][2] = {{1, 2}, {3, 4}};
    int b[2][2] = {{5, 6}, {7, 8}};
    int c[2][2] = {{0, 0}, {0, 0}};
    for (int i = 0; i < 2; i++)
        for (int j = 0; j < 2; j++)
            for (int k = 0; k < 2; k++)
                c[i][j] += a[i][k] * b[k][j];
    printf("%d %d %d %d\n", c[0][0], c[0][1], c[1][0], c[1][1]);
    return 0;
}`,
    bug: ['c[i][j] += a', 'c[i][j] = a'],
    out: '19 22 43 50',
    why: 'Each entry is a sum over k. Assigning with `=` replaces the running total on every k, leaving only the last product.',
    hints: ['What is c[0][0] after k = 0 and after k = 1?', 'The entry should accumulate.', 'Use += .'],
    diag: ['c[i][j] = a', 'x', 'Expected output: 19 22 43 50\nActual output:   14 16 28 32\nOnly the k = 1 term survives ({loc}).'],
    tags: ['matrix']
  }),
  c({
    id: 'c-x50', t: 'Selection Sort Compares the Wrong Slot', z: 'aa', d: 'M', cat: 'dsa',
    desc: 'Selection sort leaves {4, 1, 3, 2} as 2 1 3 4: it picks the last smaller element, not the smallest.',
    code: r`
#include <stdio.h>

void selectionSort(int *v, int n) {
    for (int i = 0; i < n - 1; i++) {
        int min = i;
        for (int j = i + 1; j < n; j++) {
            if (v[j] < v[min]) min = j;
        }
        int t = v[i];
        v[i] = v[min];
        v[min] = t;
    }
}

int main(void) {
    int v[4] = {4, 1, 3, 2};
    selectionSort(v, 4);
    for (int i = 0; i < 4; i++) printf("%d ", v[i]);
    printf("\n");
    return 0;
}`,
    bug: ['if (v[j] < v[min]) min = j;', 'if (v[j] < v[i]) min = j;'],
    out: '1 2 3 4',
    why: 'Comparing with v[i] picks the LAST element smaller than v[i], not the smallest one. Compare with the best candidate so far, v[min].',
    hints: ['In the first pass, which index does min end on?', 'v[i] never changes during the inner loop.', 'Compare against v[min].'],
    diag: ['v[j] < v[i]', 'x', 'Expected output: 1 2 3 4\nActual output:   2 1 3 4\nThe first pass picks index 3 (value 2) instead of index 1 (value 1) ({loc}).'],
    tags: ['sorting']
  }),
  c({
    id: 'c-x51', t: 'Bubble Sort Flag Never Resets', z: 'aa', d: 'M', cat: 'dsa',
    desc: 'Bubble sort never finishes: the "swapped" flag is never cleared before a pass.',
    code: r`
#include <stdio.h>

void bubbleSort(int *v, int n) {
    int swapped = 1;
    while (swapped) {
        swapped = 0;
        for (int j = 0; j < n - 1; j++) {
            if (v[j] > v[j + 1]) {
                int t = v[j];
                v[j] = v[j + 1];
                v[j + 1] = t;
                swapped = 1;
            }
        }
    }
}

int main(void) {
    int v[3] = {3, 1, 2};
    bubbleSort(v, 3);
    printf("%d %d %d\n", v[0], v[1], v[2]);
    return 0;
}`,
    bug: ['        swapped = 0;\n', ''],
    out: '1 2 3',
    why: 'The loop stops when a full pass makes no swaps. If the flag is never reset to 0, it stays 1 forever and the while loop never exits.',
    hints: ['When can swapped become 0?', 'Each pass must start with no swaps recorded.', 'Reset swapped = 0 at the top of the while body.'],
    diag: ['while (swapped)', 'x', 'Timeout: bubbleSort never returns.\nswapped stays 1 after the array is sorted ({loc}).'],
    tags: ['sorting', 'loops']
  }),
  c({
    id: 'c-x52', t: 'Range Sum One Step Short', z: 'aa', d: 'M', cat: 'dsa',
    desc: 'The sum of v[1..3] from a prefix-sum table leaves out v[3].',
    code: r`
#include <stdio.h>

int main(void) {
    int v[5] = {2, 4, 6, 8, 10};
    int prefix[6] = {0};
    for (int i = 0; i < 5; i++) prefix[i + 1] = prefix[i] + v[i];
    int l = 1, r = 3;
    printf("%d\n", prefix[r + 1] - prefix[l]);
    return 0;
}`,
    bug: ['prefix[r + 1] - prefix[l]', 'prefix[r] - prefix[l]'],
    out: '18',
    why: 'prefix[k] holds the sum of the first k elements (v[0..k-1]). The inclusive range l..r is prefix[r + 1] - prefix[l].',
    hints: ['What does prefix[3] contain?', 'prefix[k] excludes v[k].', 'Use prefix[r + 1].'],
    diag: ['prefix[r] - prefix[l]', 'x', 'Expected output: 18\nActual output:   10\nprefix[3] stops before v[3] ({loc}).'],
    tags: ['prefix-sum']
  }),
  c({
    id: 'c-x53', t: 'Merge Drops the Tail', z: 'aa', d: 'M', cat: 'dsa',
    desc: 'Merging {1, 4, 9} and {2, 3} gives 1 2 3: the rest of the first array is lost.',
    code: r`
#include <stdio.h>

int main(void) {
    int a[3] = {1, 4, 9};
    int b[2] = {2, 3};
    int out[5];
    int i = 0, j = 0, k = 0;
    while (i < 3 && j < 2) out[k++] = a[i] <= b[j] ? a[i++] : b[j++];
    while (i < 3) out[k++] = a[i++];
    while (j < 2) out[k++] = b[j++];
    for (int m = 0; m < k; m++) printf("%d ", out[m]);
    printf("\n");
    return 0;
}`,
    bug: ['    while (i < 3) out[k++] = a[i++];\n', ''],
    out: '1 2 3 4 9',
    why: 'The main loop stops as soon as one array runs out. Whatever is left in the other array must be copied afterwards.',
    hints: ['Which array runs out first?', '4 and 9 are never copied.', 'Copy the remaining elements of a.'],
    diag: ['while (j < 2) out[k++]', 'x', 'Expected output: 1 2 3 4 9\nActual output:   1 2 3\nThe leftover elements of a are never copied.'],
    tags: ['merge', 'sorting']
  }),
  c({
    id: 'c-x54', t: 'Counting Bits Forever', z: 'aa', d: 'H', cat: 'dsa',
    desc: 'Counting the set bits of -1 never finishes: right-shifting a negative int keeps the sign bit.',
    code: r`
#include <stdio.h>

int popcount(unsigned int x) {
    int count = 0;
    while (x != 0) {
        count += x & 1;
        x >>= 1;
    }
    return count;
}

int main(void) {
    int flags = -1;
    printf("%d\n", popcount(flags));
    return 0;
}`,
    bug: ['int popcount(unsigned int x)', 'int popcount(int x)'],
    out: '32',
    why: 'Right-shifting a negative signed int is implementation-defined, and gcc and clang shift in copies of the sign bit, so -1 >> 1 is still -1. An unsigned shift brings in zeros.',
    hints: ['What is -1 >> 1 on gcc?', 'The sign bit is copied in.', 'Make the parameter unsigned.'],
    diag: ['int popcount(int x)', 'x', 'Timeout: popcount(-1) never returns.\n-1 >> 1 stays -1, so x never reaches 0 ({loc}).'],
    tags: ['bitwise', 'unsigned']
  }),

  // ======================= Kernel Fortress =======================
  c({
    id: 'c-x55', t: 'Main Exits Before the Worker', z: 'kf', d: 'H', cat: 'concurrency',
    desc: 'The result is printed before the worker thread has necessarily written it.',
    code: r`
#include <stdio.h>
#include <pthread.h>

void *worker(void *arg) {
    int *result = arg;
    *result = 42;
    return NULL;
}

int main(void) {
    pthread_t t;
    int result = 0;
    pthread_create(&t, NULL, worker, &result);
    pthread_join(t, NULL);
    printf("%d\n", result);
    return 0;
}`,
    bug: ['    pthread_join(t, NULL);\n', ''],
    out: '42',
    why: 'Creating a thread does not wait for it. Without `pthread_join`, main may print before the worker runs, and returning from main ends the whole process. Join before reading the result.',
    hints: ['Who waits for the worker?', 'pthread_create returns immediately.', 'Call pthread_join before printing.'],
    diag: ['printf("%d\\n", result);', 'x', 'Run 1: 0\nRun 2: 42\nmain reads result without waiting for the worker ({loc}).'],
    tags: ['pthreads', 'join']
  }),
  c({
    id: 'c-x56', t: 'Every Thread Gets the Same Id', z: 'kf', d: 'H', cat: 'concurrency',
    desc: 'Three threads are given `&i`, so they read the loop counter after it has moved on.',
    code: r`
#include <stdio.h>
#include <pthread.h>

void *greet(void *arg) {
    int id = *(int *)arg;
    printf("thread %d\n", id);
    return NULL;
}

int main(void) {
    pthread_t t[3];
    int ids[3];
    for (int i = 0; i < 3; i++) {
        ids[i] = i;
        pthread_create(&t[i], NULL, greet, &ids[i]);
    }
    for (int i = 0; i < 3; i++) pthread_join(t[i], NULL);
    return 0;
}`,
    bug: [['    int ids[3];\n', ''], ['        ids[i] = i;\n        pthread_create(&t[i], NULL, greet, &ids[i]);', '        pthread_create(&t[i], NULL, greet, &i);']],
    out: 'thread 0, thread 1 and thread 2, in any order',
    why: 'All threads receive the address of the same variable `i`, which keeps changing (and goes out of scope). Each thread needs its own storage, such as one slot of an ids array.',
    hints: ['How many different addresses are passed?', 'i changes while the threads start.', 'Give each thread its own int.'],
    diag: ['greet, &i);', 'x', 'Run: thread 1, thread 3, thread 3\nEvery thread reads the shared loop variable i after it has moved on ({loc}).'],
    tags: ['pthreads', 'race']
  }),
  c({
    id: 'c-x57', t: 'printf Inside a Signal Handler', z: 'kf', d: 'H', cat: 'os',
    desc: 'The SIGINT handler prints directly, which can deadlock when the signal arrives in the middle of another printf.',
    code: r`
#include <stdio.h>
#include <signal.h>

static volatile sig_atomic_t stop = 0;

void onInterrupt(int sig) {
    (void)sig;
    stop = 1;
}

int main(void) {
    signal(SIGINT, onInterrupt);
    raise(SIGINT);
    if (stop) printf("shutting down\n");
    return 0;
}`,
    bug: [['    stop = 1;', '    printf("shutting down\\n");'], ['    if (stop) printf("shutting down\\n");\n', '']],
    out: 'shutting down',
    why: '`printf` is not async-signal-safe: if the signal interrupts main while it holds the stdio lock, the handler waits for that lock forever. A handler should only set a `volatile sig_atomic_t` flag that main checks.',
    hints: ['Which functions may a signal handler call?', 'printf takes an internal lock.', 'Set a sig_atomic_t flag and print from main.'],
    diag: ['printf("shutting down', 'x', 'Stress test (SIGINT while main is inside printf): deadlock in __lll_lock_wait.\nThe handler re-enters stdio at {loc}.'],
    tags: ['signals', 'async-signal-safe']
  }),
  c({
    id: 'c-x58', t: 'Reader Waits for an EOF That Never Comes', z: 'kf', d: 'H', cat: 'os',
    desc: 'The child reads the pipe until EOF, but it never closes its own copy of the write end.',
    code: r`
#include <stdio.h>
#include <unistd.h>
#include <sys/wait.h>

int main(void) {
    int fd[2];
    if (pipe(fd) != 0) return 1;
    pid_t pid = fork();
    if (pid == 0) {
        close(fd[1]);
        char buf[32];
        ssize_t n, total = 0;
        while ((n = read(fd[0], buf, sizeof(buf))) > 0) total += n;
        printf("child read %zd bytes\n", total);
        return 0;
    }
    close(fd[0]);
    write(fd[1], "ping", 4);
    close(fd[1]);
    waitpid(pid, NULL, 0);
    return 0;
}`,
    bug: ['        close(fd[1]);\n', ''],
    out: 'child read 4 bytes',
    why: '`read` reports EOF only when every write end of the pipe is closed. After `fork` the child holds a copy of fd[1]; until it closes it, its own open write end keeps the pipe alive and read blocks forever.',
    hints: ['How many processes hold fd[1] after fork?', 'EOF needs all write ends closed.', 'Close fd[1] in the child before reading.'],
    diag: ['while ((n = read(', 'x', 'Timeout: the child blocks in read() forever and the parent waits in waitpid().\nThe child still holds its own copy of fd[1] ({loc}).'],
    tags: ['pipes', 'fork']
  })
];
