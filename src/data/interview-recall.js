// interview-recall.js: Interview Vault, Mode 2 "Active Recall (Type-In)". No options: the learner types the exact output
// or the tight Big-O bound. 24 items, 6 per language, in the style of written placement rounds.
//
// answerType  'output'      exact stdout; whitespace runs (including line breaks) compare as one space, case and every
//                           digit matter, so 0.30 and 0.3 are different answers
//             'complexity'  a Big-O bound; O(n^2), o(n²), O(n * n) and n^2 are the same answer (see recall.js)
// Evidence (scripts/interview-vault-tests.js, never run by the app):
//   port   Python program that prints the answer; executed and compared with the recall normaliser
//   model  Python ops(n) for complexity items; executed and its growth measured, as for the flashcards
// C, C++ and Java items carry a Python port where the arithmetic is identical in both languages; otherwise they cite
// the language rule in `explanation` and are hand-traced (no compiler here).

const R = String.raw;

export const recallItems = [
  // ------------------------------------------------------------------ C
  {
    id: 'iv-r-01', company: 'tcs', tier: 'fresher', language: 'c', year: '2026', sourceType: 'Pattern', topic: 'Floating Point',
    title: 'IEEE-754 Strikes Again',
    code: R`double a = 0.1, b = 0.2;
printf("%.17f\n", a + b);
printf("%d\n", a + b == 0.3);`,
    question: 'Type the exact output (two lines; a space between them is fine).',
    answerType: 'output',
    answer: '0.30000000000000004 0',
    port: R`a, b = 0.1, 0.2
print(f"{a + b:.17f}")
print(int(a + b == 0.3))`,
    explanation: '0.1 and 0.2 have no exact binary representation; their double sum is 0.3000000000000000444..., which %.17f shows as 0.30000000000000004. It is not equal to the double nearest 0.3, so the comparison yields 0.'
  },
  {
    id: 'iv-r-02', company: 'accenture', tier: 'fresher', language: 'c', year: '2024', sourceType: 'Pattern', topic: 'Integer Division',
    title: 'Two Averages',
    code: R`int total = 7, count = 2;
double avg1 = total / count;
double avg2 = (double)total / count;
printf("%.2f %.2f\n", avg1, avg2);`,
    question: 'Type the exact output.',
    answerType: 'output',
    answer: '3.00 3.50',
    port: R`print(f"{7 // 2:.2f} {7 / 2:.2f}")`,
    explanation: 'total / count is int division, so avg1 is 3 converted to 3.0 and prints as 3.00. Casting total to double first gives a real division: 3.50. %.2f always prints two decimals.'
  },
  {
    id: 'iv-r-03', company: 'infosys', tier: 'fresher', language: 'c', year: '2023', sourceType: 'Pattern', topic: 'Increment Operators',
    title: 'Pre and Post Increment',
    code: R`int i = 5;
int j = i++ * 2;
int k = ++i * 2;
printf("%d %d %d\n", i, j, k);`,
    question: 'Type the exact output.',
    answerType: 'output',
    answer: '7 10 14',
    port: R`i = 5
j = i * 2; i += 1     # i++ uses the old value
i += 1; k = i * 2     # ++i uses the new value
print(i, j, k)`,
    explanation: 'i++ yields 5 (then i becomes 6), so j = 10. ++i makes i 7 first, so k = 14. Each statement modifies i only once, so this is well defined.'
  },
  {
    id: 'iv-r-04', company: 'wipro', tier: 'fresher', language: 'c', year: '2025', sourceType: 'Pattern', topic: 'Recursion',
    title: 'Every Other Number',
    code: R`int f(int n) {
    if (n <= 1) return 1;
    return n + f(n - 2);
}
printf("%d\n", f(7));`,
    question: 'Type the exact output.',
    answerType: 'output',
    answer: '16',
    port: R`def f(n):
    if n <= 1:
        return 1
    return n + f(n - 2)
print(f(7))`,
    explanation: 'f(7) = 7 + f(5) = 7 + 5 + f(3) = 7 + 5 + 3 + f(1) = 7 + 5 + 3 + 1 = 16.'
  },
  {
    id: 'iv-r-05', company: 'zoho', tier: 'experienced', language: 'c', year: '2026', sourceType: 'Style', topic: 'Time Complexity',
    title: 'Doubling Outer Loop',
    code: R`for (int i = 1; i < n; i *= 2)
    for (int j = 0; j < n; j++)
        count++;`,
    question: 'Type the tightest time complexity in terms of n.',
    answerType: 'complexity',
    answer: 'O(n log n)',
    model: R`def ops(n):
    c = 0
    i = 1
    while i < n:
        c += n
        i *= 2
    return c`,
    explanation: 'The outer loop doubles i, so it runs about log2(n) times; the inner loop always runs n times. n work per outer step times log n steps = O(n log n).'
  },
  {
    id: 'iv-r-06', company: 'qualcomm', tier: 'experienced', language: 'c', year: '2025', sourceType: 'Style', topic: 'Bit Manipulation',
    title: 'AND, OR, XOR',
    code: R`unsigned x = 13;
printf("%u %u %u\n", x & 6, x | 6, x ^ 6);`,
    question: 'Type the exact output.',
    answerType: 'output',
    answer: '4 15 11',
    port: R`x = 13
print(x & 6, x | 6, x ^ 6)`,
    explanation: '13 = 1101 and 6 = 0110. AND keeps common bits: 0100 = 4. OR sets either: 1111 = 15. XOR keeps differing bits: 1011 = 11.'
  },

  // ------------------------------------------------------------------ C++
  {
    id: 'iv-r-07', company: 'capgemini', tier: 'fresher', language: 'cpp', year: '2024', sourceType: 'Pattern', topic: 'Operator Precedence',
    title: 'Three Expressions, One Line',
    code: R`int a = 2, b = 3, c = 4;
std::cout << a + b * c << " "
          << (a + b) * c << " "
          << a * b % c << "\n";`,
    question: 'Type the exact output.',
    answerType: 'output',
    answer: '14 20 2',
    port: R`a, b, c = 2, 3, 4
print(a + b * c, (a + b) * c, a * b % c)`,
    explanation: '* binds tighter than +, so 2 + 12 = 14. Parentheses force (2 + 3) * 4 = 20. * and % share a precedence level and group left to right: (2 * 3) % 4 = 2.'
  },
  {
    id: 'iv-r-08', company: 'amazon', tier: 'fresher', language: 'cpp', year: '2025', sourceType: 'Style', topic: 'Time Complexity',
    title: 'Two Pointers on a Sorted Array',
    code: R`int i = 0, j = n - 1;
while (i < j) {
    if (a[i] + a[j] < target) i++;
    else j--;
}`,
    question: 'Type the worst-case time complexity in terms of n.',
    answerType: 'complexity',
    answer: 'O(n)',
    model: R`def ops(n):
    i, j, c = 0, n - 1, 0
    while i < j:
        c += 1
        i += 1
    return c`,
    explanation: 'Every iteration moves i up or j down by one, and the loop stops when they meet, so there are at most n - 1 iterations of O(1) work: O(n).'
  },
  {
    id: 'iv-r-09', company: 'oracle', tier: 'experienced', language: 'cpp', year: '2026', sourceType: 'Style', topic: 'Integer Division',
    title: 'Truncation Toward Zero',
    code: R`std::cout << 7 / 2 << " " << 7 % -3 << " " << -7 / 2 << "\n";`,
    question: 'Type the exact output (C++11 or later).',
    answerType: 'output',
    answer: '3 1 -3',
    port: R`import math
print(int(7 / 2), int(math.fmod(7, -3)), int(-7 / 2))`,
    explanation: 'Since C++11, integer division truncates toward zero, so 7 / 2 = 3 and -7 / 2 = -3 (not -4 as in Python\'s //). The remainder takes the sign of the dividend: 7 % -3 = 1.'
  },
  {
    id: 'iv-r-10', company: 'cisco', tier: 'fresher', language: 'cpp', year: '2023', sourceType: 'Style', topic: 'Floating Point',
    title: 'Fixed Three Decimals',
    code: R`double x = 2.0 / 3;
std::cout << std::fixed << std::setprecision(3) << x << "\n";`,
    question: 'Type the exact output.',
    answerType: 'output',
    answer: '0.667',
    port: R`print(f"{2.0 / 3:.3f}")`,
    explanation: '2.0 / 3 is 0.6666...; std::fixed with setprecision(3) prints exactly three digits after the point, rounding to 0.667.'
  },
  {
    id: 'iv-r-11', company: 'samsung', tier: 'fresher', language: 'cpp', year: '2024', sourceType: 'Style', topic: 'Static Storage',
    title: 'A Counter That Remembers',
    code: R`int calls() {
    static int n = 0;
    return ++n;
}
// in main:
calls(); calls();
std::cout << calls() * 10 << "\n";`,
    question: 'Type the exact output.',
    answerType: 'output',
    answer: '30',
    port: R`n = 0
def calls():
    global n
    n += 1
    return n
calls(); calls()
print(calls() * 10)`,
    explanation: 'A static local is initialised once and keeps its value between calls. The third call returns 3, and 3 * 10 = 30.'
  },
  {
    id: 'iv-r-12', company: 'hcltech', tier: 'experienced', language: 'cpp', year: '2025', sourceType: 'Pattern', topic: 'Time Complexity',
    title: 'Halving Outer, Shrinking Inner',
    code: R`for (int i = n; i > 0; i /= 2)
    for (int j = 0; j < i; j++)
        count++;`,
    question: 'Type the tightest time complexity in terms of n.',
    answerType: 'complexity',
    answer: 'O(n)',
    model: R`def ops(n):
    c = 0
    i = n
    while i > 0:
        c += i
        i //= 2
    return c`,
    explanation: 'The inner loop runs i times and i halves each round: n + n/2 + n/4 + ... < 2n. It looks like n log n, but the geometric series sums to O(n).'
  },

  // ------------------------------------------------------------------ Java
  {
    id: 'iv-r-13', company: 'tcs', tier: 'fresher', language: 'java', year: '2026', sourceType: 'Pattern', topic: 'Char Arithmetic',
    title: 'Compound Assignment on a char',
    code: R`char c = 'A';
c += 2;
System.out.println(c);
System.out.println('A' + 2);`,
    question: 'Type the exact output (two lines).',
    answerType: 'output',
    answer: 'C 67',
    port: R`print(chr(ord("A") + 2))
print(ord("A") + 2)`,
    explanation: 'c += 2 includes an implicit cast back to char, so c becomes \'C\'. In \'A\' + 2 the char is promoted to int and println(int) prints 67.'
  },
  {
    id: 'iv-r-14', company: 'infosys', tier: 'fresher', language: 'java', year: '2024', sourceType: 'Pattern', topic: 'Integer Overflow',
    title: 'One Past MAX_VALUE',
    code: R`int big = Integer.MAX_VALUE;
big++;
System.out.println(big);`,
    question: 'Type the exact output.',
    answerType: 'output',
    answer: '-2147483648',
    port: R`v = 2**31 - 1 + 1
print((v + 2**31) % 2**32 - 2**31)`,
    explanation: 'Java ints are 32-bit two\'s complement and overflow wraps silently: 2147483647 + 1 becomes -2147483648 (Integer.MIN_VALUE). Use Math.addExact to get an exception instead.'
  },
  {
    id: 'iv-r-15', company: 'accenture', tier: 'fresher', language: 'java', year: '2023', sourceType: 'Pattern', topic: 'String Concatenation',
    title: 'Left to Right With +',
    code: R`String s = 1 + 2 + "3" + 4 + 5;
System.out.println(s);`,
    question: 'Type the exact output.',
    answerType: 'output',
    answer: '3345',
    port: R`print(str(1 + 2) + "3" + str(4) + str(5))`,
    explanation: '+ groups left to right. 1 + 2 is integer addition (3); once a String appears, every following + is concatenation: "3" + "3" + "4" + "5" = "3345".'
  },
  {
    id: 'iv-r-16', company: 'cognizant', tier: 'fresher', language: 'java', year: '2025', sourceType: 'Pattern', topic: 'Rounding',
    title: 'Math.round and Casting',
    code: R`System.out.println(Math.round(2.5) + " "
    + Math.round(-2.5) + " " + (int) -2.7);`,
    question: 'Type the exact output.',
    answerType: 'output',
    answer: '3 -2 -2',
    port: R`import math
print(math.floor(2.5 + 0.5), math.floor(-2.5 + 0.5), int(-2.7))`,
    explanation: 'Math.round rounds half UP (it is floor(x + 0.5)), so 2.5 -> 3 and -2.5 -> -2. A cast truncates toward zero: (int) -2.7 is -2.'
  },
  {
    id: 'iv-r-17', company: 'deloitte', tier: 'experienced', language: 'java', year: '2026', sourceType: 'Pattern', topic: 'Time Complexity',
    title: 'Pair Sum With a HashSet',
    code: R`Set<Integer> seen = new HashSet<>();
for (int x : nums) {
    if (seen.contains(target - x)) return true;
    seen.add(x);
}
return false;`,
    question: 'Type the expected (average-case) time complexity in terms of n = nums.length.',
    answerType: 'complexity',
    answer: 'O(n)',
    model: R`def ops(n):
    seen = set()
    c = 0
    for x in range(n):
        c += 1
        if (-1 - x) in seen:
            break
        seen.add(x)
    return c`,
    explanation: 'One pass over n elements; HashSet contains and add are O(1) on average, so the whole scan is O(n) time and O(n) extra space. The worst case with many collisions is worse, but interviewers expect the average bound.'
  },
  {
    id: 'iv-r-18', company: 'techmahindra', tier: 'fresher', language: 'java', year: '2025', sourceType: 'Pattern', topic: 'Floating Point',
    title: 'printf With One Decimal',
    code: R`double r = 10 / 4;
System.out.printf("%.1f %.1f%n", r, 10 / 4.0);`,
    question: 'Type the exact output.',
    answerType: 'output',
    answer: '2.0 2.5',
    port: R`print(f"{10 // 4:.1f} {10 / 4.0:.1f}")`,
    explanation: '10 / 4 is int division (2), widened to 2.0 for r. 10 / 4.0 is a double division, 2.5. %.1f prints exactly one decimal.'
  },

  // ------------------------------------------------------------------ Python
  {
    id: 'iv-r-19', company: 'tcs', tier: 'fresher', language: 'python', year: '2024', sourceType: 'Pattern', topic: 'Integer Division',
    title: 'Floor Division of a Negative',
    code: R`print(-7 // 2, -7 % 2, int(-7 / 2))`,
    question: 'Type the exact output.',
    answerType: 'output',
    answer: '-4 1 -3',
    port: R`print(-7 // 2, -7 % 2, int(-7 / 2))`,
    explanation: '// floors toward negative infinity, so -3.5 becomes -4, and % takes the sign of the divisor: -7 % 2 = 1 (because -4 * 2 + 1 = -7). int() truncates toward zero: -3.'
  },
  {
    id: 'iv-r-20', company: 'wipro', tier: 'experienced', language: 'python', year: '2025', sourceType: 'Pattern', topic: 'Rounding',
    title: "Banker's Rounding and Binary Decimals",
    code: R`print(round(2.5), round(3.5), f"{2.675:.2f}")`,
    question: 'Type the exact output.',
    answerType: 'output',
    answer: '2 4 2.67',
    port: R`print(round(2.5), round(3.5), f"{2.675:.2f}")`,
    explanation: 'round() uses round-half-to-even, so 2.5 -> 2 and 3.5 -> 4. 2.675 is stored as 2.67499999..., so formatting to two decimals gives 2.67, not 2.68.'
  },
  {
    id: 'iv-r-21', company: 'amazon', tier: 'fresher', language: 'python', year: '2026', sourceType: 'Style', topic: 'Time Complexity',
    title: 'Membership Test on a List',
    code: R`def has_dup(nums):
    seen = []
    for x in nums:
        if x in seen:
            return True
        seen.append(x)
    return False`,
    question: 'Type the worst-case time complexity in terms of n = len(nums).',
    answerType: 'complexity',
    answer: 'O(n^2)',
    model: R`def ops(n):
    c = 0
    for i in range(n):
        c += i      # "x in seen" scans the i items seen so far
    return c`,
    explanation: '"x in seen" scans a list, which is O(i) when i items are stored. Summed over n items that is 0 + 1 + ... + (n - 1) = O(n^2). A set makes each test O(1) on average and the function O(n).'
  },
  {
    id: 'iv-r-22', company: 'zoho', tier: 'fresher', language: 'python', year: '2023', sourceType: 'Style', topic: 'Slicing',
    title: 'Three Slices',
    code: R`s = "debug"
print(s[::-1], s[1:4], s[-2:] * 2)`,
    question: 'Type the exact output.',
    answerType: 'output',
    answer: 'gubed ebu ugug',
    port: R`s = "debug"
print(s[::-1], s[1:4], s[-2:] * 2)`,
    explanation: 's[::-1] reverses the string. s[1:4] takes indexes 1, 2, 3 (end excluded): "ebu". s[-2:] is the last two characters "ug", repeated twice.'
  },
  {
    id: 'iv-r-23', company: 'cisco', tier: 'experienced', language: 'python', year: '2024', sourceType: 'Style', topic: 'Time Complexity',
    title: 'Naive Recursive Fibonacci',
    code: R`def fib(n):
    if n < 2:
        return n
    return fib(n - 1) + fib(n - 2)`,
    question: 'Type the time complexity in terms of n (the usual textbook upper bound).',
    answerType: 'complexity',
    answer: 'O(2^n)',
    model: R`def ops(n):
    calls = [0]
    def fib(k):
        calls[0] += 1
        if k < 2:
            return k
        return fib(k - 1) + fib(k - 2)
    fib(n)
    return calls[0]`,
    explanation: 'Each call makes two more, so the call tree has exponential size: the textbook bound is O(2^n) (the tight bound is about O(1.618^n)). Memoisation or iteration brings it to O(n).'
  },
  {
    id: 'iv-r-24', company: 'oracle', tier: 'fresher', language: 'python', year: '2025', sourceType: 'Style', topic: 'Floating Point',
    title: 'Ten Tenths',
    code: R`total = 0.0
for _ in range(10):
    total += 0.1
print(0.1 + 0.2 == 0.3, total, 3 * 0.1)`,
    question: 'Type the exact output.',
    answerType: 'output',
    answer: 'False 0.9999999999999999 0.30000000000000004',
    port: R`total = 0.0
for _ in range(10):
    total += 0.1
print(0.1 + 0.2 == 0.3, total, 3 * 0.1)`,
    explanation: 'Binary floating point cannot store 0.1 exactly, and the errors accumulate: ten += additions give 0.9999999999999999 and 3 * 0.1 gives 0.30000000000000004. Compare floats with math.isclose. (Since Python 3.12, sum() uses compensated summation, so sum([0.1] * 10) is exactly 1.0: one more reason not to rely on exact float results.)'
  }
];
