// interview-viva.js — Interview Vault, Tab A: Rapid Complexity & Viva Flashcards (28 MCQs, 7 per language).
// Snippets are 3-8 lines. Every item has exactly four distinct options and one correct answer.
//
// Machine-checkable evidence (executed by scripts/interview-vault-tests.js, never by the app):
//   model  Python `ops(n)` that really runs the snippet's loop structure and returns an operation count; the test measures
//          how that count grows and checks it matches the Big-O class in `bigO`.
//   port   Python program that prints the answer; it must equal the correct option.
// Items that rest on a language rule (Java string pool, UB, static hiding...) carry neither and cite the rule in `explanation`.
// Company tags describe the interview *pattern* a question is modelled on; they are not official past-paper claims.

const R = String.raw;

export const vivaItems = [
  // ------------------------------------------------------------------ C
  {
    id: 'iv-v-01', company: 'google', tier: 'fresher', language: 'c', year: '2026', sourceType: 'Style', topic: 'Time Complexity',
    title: 'Binary Search Step Count',
    code: R`/* a[] is sorted, length n */
int lo = 0, hi = n - 1, steps = 0;
while (lo <= hi) {
    int mid = lo + (hi - lo) / 2;
    steps++;
    if (a[mid] < x) lo = mid + 1; else hi = mid - 1;
}`,
    question: 'What is the worst-case time complexity of this loop in terms of n?',
    options: ['O(n)', 'O(n log n)', 'O(log n)', 'O(1)'],
    correctIndex: 2,
    bigO: 'O(log n)',
    model: R`def ops(n):
    lo, hi, steps = 0, n - 1, 0
    while lo <= hi:
        mid = lo + (hi - lo) // 2
        steps += 1
        lo = mid + 1  # x is larger than every element: worst case
    return steps`,
    explanation: 'Each iteration throws away half of the remaining range [lo, hi], so the range shrinks n, n/2, n/4, ... 1. That takes about log2(n) + 1 iterations, and every iteration does O(1) work. The loop only uses a few ints, so auxiliary space is O(1).',
    howToSay: 'Say: "The search space halves every iteration, so the iteration count is log base 2 of n. Each step is constant work, which gives O(log n) time and O(1) space." Then mention that the array must be sorted.'
  },
  {
    id: 'iv-v-02', company: 'microsoft', tier: 'fresher', language: 'c', year: '2025', sourceType: 'Style', topic: 'Time Complexity',
    title: 'Triangular Nested Loop',
    code: R`int count = 0;
for (int i = 0; i < n; i++) {
    for (int j = i; j < n; j++) {
        count++;
    }
}`,
    question: 'What is the time complexity of this nested loop?',
    options: ['O(n)', 'O(n log n)', 'O(n²)', 'O(2ⁿ)'],
    correctIndex: 2,
    bigO: 'O(n²)',
    model: R`def ops(n):
    c = 0
    for i in range(n):
        for j in range(i, n):
            c += 1
    return c`,
    explanation: 'The inner loop runs n - i times, so the total is n + (n-1) + ... + 1 = n(n+1)/2. Big-O drops the constant 1/2 and the lower-order term, leaving O(n²). Starting j at i halves the work but does not change the growth class.',
    howToSay: 'Say: "It is the sum 1 + 2 + ... + n, which is n(n+1)/2. That is quadratic, so O(n²), even though j starts at i."'
  },
  {
    id: 'iv-v-03', company: 'qualcomm', tier: 'experienced', language: 'c', year: '2024', sourceType: 'Style', topic: 'Bit Manipulation',
    title: 'Clearing the Lowest Set Bit',
    code: R`unsigned int x = 0xB4;
x &= x - 1;
x &= x - 1;
printf("%u", x);`,
    question: 'What does this program print?',
    options: ['160', '176', '144', '128'],
    correctIndex: 0,
    port: R`x = 0xB4
x &= x - 1
x &= x - 1
print(x)`,
    explanation: 'x & (x - 1) clears the lowest set bit (Kernighan\'s trick). 0xB4 = 1011 0100 (180). After the first step the lowest 1 is gone: 1011 0000 (176). After the second step: 1010 0000 = 160.',
    howToSay: 'Say: "x - 1 flips every bit from the lowest set bit downward, so AND-ing with x erases exactly that bit. Doing it twice removes the two lowest set bits." The same idiom counts set bits in O(popcount) time and tests for powers of two.'
  },
  {
    id: 'iv-v-04', company: 'nvidia', tier: 'fresher', language: 'c', year: '2025', sourceType: 'Style', topic: 'Pointers',
    title: 'Pointer Arithmetic Scaling',
    code: R`int a[] = {10, 20, 30, 40};
int *p = a;
p += 2;
printf("%d %ld", *p, (long)(p - a));`,
    question: 'What does this program print?',
    options: ['30 2', '20 2', '30 8', '30 1'],
    correctIndex: 0,
    port: R`a = [10, 20, 30, 40]
p = 0
p += 2
print(a[p], p)`,
    explanation: 'Pointer arithmetic is scaled by the element size: p += 2 moves two ints forward (8 bytes with a 4-byte int), so *p is a[2] = 30. Subtracting two pointers into the same array also yields a count of elements, not bytes: p - a is 2.',
    howToSay: 'Say: "The compiler multiplies the offset by sizeof(int), so p points at a[2]. Pointer difference is in elements, which is why p - a equals 2 and not 8."'
  },
  {
    id: 'iv-v-05', company: 'nvidia', tier: 'experienced', language: 'c', year: '2026', sourceType: 'Style', topic: 'Pointers',
    title: 'sizeof on an Array Parameter',
    code: R`void show(int arr[]) {
    printf("%zu ", sizeof(arr));
}
int a[10];
show(a);
printf("%zu", sizeof(a));`,
    question: 'On a typical 64-bit platform (4-byte int, 8-byte pointer), what is printed?',
    options: ['40 40', '8 10', '8 40', '4 40'],
    correctIndex: 2,
    explanation: 'An array parameter is adjusted to a pointer, so inside show() the expression sizeof(arr) is sizeof(int *) = 8. In the caller, a is a real array of 10 ints: sizeof(a) = 10 * 4 = 40. The array length is lost at the call, which is why C functions take a separate length argument.',
    howToSay: 'Say: "Arrays decay to a pointer to the first element when passed to a function, so sizeof sees a pointer. That is the array-to-pointer decay rule." Mention passing the length explicitly.'
  },
  {
    id: 'iv-v-06', company: 'mediatek', tier: 'fresher', language: 'c', year: '2023', sourceType: 'Style', topic: 'Array Boundaries',
    title: 'Reading One Past the End',
    code: R`int a[3] = {1, 2, 3};
int sum = 0;
for (int i = 0; i <= 3; i++) {
    sum += a[i];
}`,
    question: 'What does the C standard say about this loop?',
    options: [
      'Nothing is guaranteed: reading a[3] is undefined behavior',
      'sum is 6, because a[3] reads as 0',
      'The compiler rejects it: bounds are checked at compile time',
      'a[3] wraps around to a[0], so sum is 7'
    ],
    correctIndex: 0,
    explanation: 'Valid indexes are 0..2. The condition i <= 3 reads a[3], one past the end, which is undefined behavior: it may read garbage, crash, or appear to work. C does no bounds checking; the loop condition should be i < 3.',
    howToSay: 'Say: "An array of n elements has indexes 0 to n-1. Using <= n is the classic off-by-one; C will not stop it, so the behaviour is undefined." Then give the fix i < n.'
  },
  {
    id: 'iv-v-07', company: 'qualcomm', tier: 'fresher', language: 'c', year: '2024', sourceType: 'Style', topic: 'Recursion & Space',
    title: 'Recursive Factorial Cost',
    code: R`/* fact(n) for n >= 0 */
long fact(int n) {
    if (n <= 1) return 1;
    return n * fact(n - 1);
}`,
    question: 'What are the time complexity and the auxiliary (call-stack) space complexity?',
    options: ['Time O(n), space O(1)', 'Time O(n²), space O(n)', 'Time O(log n), space O(log n)', 'Time O(n), space O(n)'],
    correctIndex: 3,
    bigO: 'O(n)',
    model: R`def ops(n):
    calls = 0
    k = n
    while True:
        calls += 1
        if k <= 1:
            return calls
        k -= 1`,
    explanation: 'fact makes exactly n calls, one per value from n down to 1, so time is O(n). None of the calls return until the deepest one does, so n stack frames exist at the same time: auxiliary space is O(n). An iterative loop would cut the space to O(1).',
    howToSay: 'Say: "Linear time, and linear stack depth because each pending multiplication keeps a frame alive." Offer the loop version for O(1) space, and mention deep recursion can overflow the stack.'
  },

  // ------------------------------------------------------------------ C++
  {
    id: 'iv-v-08', company: 'nvidia', tier: 'experienced', language: 'cpp', year: '2025', sourceType: 'Style', topic: 'Time Complexity',
    title: 'Doubling Outer Loop',
    code: R`for (int i = 1; i < n; i *= 2) {
    for (int j = 0; j < n; j++) {
        work();
    }
}`,
    question: 'What is the time complexity, counting calls to work()?',
    options: ['O(n)', 'O(n²)', 'O(n log n)', 'O(log n)'],
    correctIndex: 2,
    bigO: 'O(n log n)',
    model: R`def ops(n):
    c = 0
    i = 1
    while i < n:
        c += n
        i *= 2
    return c`,
    explanation: 'The outer variable doubles (1, 2, 4, ...), so it runs about log2(n) times. The inner loop always costs n. Multiplying independent loop counts gives n * log2(n) = O(n log n).',
    howToSay: 'Say: "The outer loop is logarithmic because i doubles, the inner loop is linear, and the loops are independent, so I multiply: n log n." Contrast with i++ which would give n squared.'
  },
  {
    id: 'iv-v-09', company: 'mediatek', tier: 'experienced', language: 'cpp', year: '2026', sourceType: 'Style', topic: 'Pointer & Reference Traps',
    title: 'Returning a Reference to a Local',
    code: R`const int& smallest(int a, int b) {
    int m = a < b ? a : b;
    return m;
}
int main() {
    std::cout << smallest(3, 9);
}`,
    question: 'Which statement is correct?',
    options: [
      'Undefined behavior: the reference refers to a local that is destroyed when the function returns',
      'It always prints 3',
      'It prints 9',
      'It does not compile: a function cannot return a reference'
    ],
    correctIndex: 0,
    explanation: 'm lives on smallest()\'s stack frame and is destroyed on return, so the returned reference dangles. Reading it is undefined behavior: it may print 3 today and garbage tomorrow. Compilers usually warn (-Wreturn-local-addr). Return by value instead: int smallest(int, int).',
    howToSay: 'Say: "That is a dangling reference to automatic storage. Return by value for small types; only return a reference to something that outlives the call, such as a member or a parameter passed by reference."'
  },
  {
    id: 'iv-v-10', company: 'infosys', tier: 'fresher', language: 'cpp', year: '2024', sourceType: 'Pattern', topic: 'Integer Overflow',
    title: 'The Midpoint Overflow',
    code: R`int lo = 2000000000;
int hi = 2000000000;
int mid = (lo + hi) / 2;
std::cout << mid;`,
    question: 'Which statement is correct? (INT_MAX is 2147483647)',
    options: [
      'lo + hi overflows int (undefined behavior); the safe form is lo + (hi - lo) / 2',
      'It prints 2000000000 on every compiler',
      'It always prints 0',
      'It does not compile: the literal is too large for int'
    ],
    correctIndex: 0,
    explanation: 'lo + hi is 4,000,000,000, which exceeds INT_MAX. Signed overflow is undefined behavior in C++ (in practice it wraps to a negative number and mid goes negative). Both literals fit in int, so it compiles. lo + (hi - lo) / 2 never exceeds hi, so it cannot overflow. This is the famous binary-search bug.',
    howToSay: 'Say: "Adding two large ints can overflow before the division happens. I compute lo + (hi - lo) / 2, which stays between lo and hi."'
  },
  {
    id: 'iv-v-11', company: 'qualcomm', tier: 'fresher', language: 'cpp', year: '2023', sourceType: 'Style', topic: 'Pointer & Reference Traps',
    title: 'Range-for Copies the Element',
    code: R`std::vector<int> v = {1, 2, 3};
for (auto x : v) {
    x *= 2;
}
for (int x : v) std::cout << x << " ";`,
    question: 'What is printed?',
    options: ['2 4 6', 'Compile error: cannot modify the loop variable', '1 2 3', 'Undefined behavior'],
    correctIndex: 2,
    port: R`v = [1, 2, 3]
for x in v:
    x *= 2
print(*v)`,
    explanation: 'auto x deduces int, so x is a copy of each element; doubling the copy leaves the vector unchanged. The output is 1 2 3. To modify the elements, bind by reference: for (auto& x : v).',
    howToSay: 'Say: "auto drops references, so the loop variable is a copy. I need auto& to mutate, or const auto& to avoid copying large objects."'
  },
  {
    id: 'iv-v-12', company: 'microsoft', tier: 'fresher', language: 'cpp', year: '2025', sourceType: 'Style', topic: 'Time Complexity',
    title: 'Naive Fibonacci',
    code: R`int fib(int n) {
    if (n <= 1) return n;
    return fib(n - 1) + fib(n - 2);
}`,
    question: 'What is the time complexity of this recursive fib(n)?',
    options: ['O(2ⁿ)', 'O(n)', 'O(n²)', 'O(n log n)'],
    correctIndex: 0,
    bigO: 'O(2ⁿ)',
    model: R`def ops(n):
    calls = [1, 1]
    for k in range(2, n + 1):
        calls.append(1 + calls[k - 1] + calls[k - 2])
    return calls[n]`,
    explanation: 'Every call spawns two more, and the same sub-problems are recomputed again and again. The call tree has an exponential number of nodes: about 1.618^n, which is bounded above by O(2^n). Memoization or a loop brings it down to O(n).',
    howToSay: 'Say: "The recurrence T(n) = T(n-1) + T(n-2) + 1 branches twice per level, so it is exponential. Overlapping sub-problems mean dynamic programming or memoization makes it linear."'
  },
  {
    id: 'iv-v-13', company: 'mediatek', tier: 'experienced', language: 'cpp', year: '2026', sourceType: 'Style', topic: 'Bit Manipulation',
    title: 'Set, Set, Clear',
    code: R`uint32_t flags = 0;
flags |= (1u << 3);
flags |= (1u << 5);
flags &= ~(1u << 3);
std::cout << flags;`,
    question: 'What is printed?',
    options: ['40', '8', '32', '0'],
    correctIndex: 2,
    port: R`flags = 0
flags |= 1 << 3
flags |= 1 << 5
flags &= ~(1 << 3) & 0xFFFFFFFF
print(flags)`,
    explanation: 'Setting bit 3 gives 8, setting bit 5 gives 8 + 32 = 40. Then ~(1u << 3) is a mask of all ones except bit 3, so AND-ing clears only that bit: 40 - 8 = 32.',
    howToSay: 'Say: "OR with a one-bit mask sets, AND with the inverted mask clears. Use unsigned masks (1u) so the shifts and the complement are well defined."'
  },
  {
    id: 'iv-v-14', company: 'accenture', tier: 'fresher', language: 'cpp', year: '2025', sourceType: 'Pattern', topic: 'Time Complexity',
    title: 'Sort Then Scan',
    code: R`bool has_duplicate(std::vector<int> v) {
    std::sort(v.begin(), v.end());
    for (size_t i = 1; i < v.size(); i++)
        if (v[i] == v[i - 1]) return true;
    return false;
}`,
    question: 'What is the overall time complexity for a vector of n elements?',
    options: ['O(n log n)', 'O(n²)', 'O(n)', 'O(log n)'],
    correctIndex: 0,
    bigO: 'O(n log n)',
    model: R`import math

def ops(n):
    return int(n * math.log2(n)) + n`,
    explanation: 'std::sort costs O(n log n) comparisons and the single pass afterwards costs O(n). The sum is O(n log n) + O(n), and the larger term dominates. The vector is taken by value, so the copy adds O(n) space.',
    howToSay: 'Say: "Sorting dominates at n log n, the scan is linear, so the total is n log n. A hash set would give O(n) average time at the cost of O(n) extra space."'
  },

  // ------------------------------------------------------------------ Java
  {
    id: 'iv-v-15', company: 'infosys', tier: 'fresher', language: 'java', year: '2024', sourceType: 'Pattern', topic: 'Array Boundaries',
    title: 'Loop Runs One Time Too Many',
    code: R`int[] a = new int[5];
for (int i = 0; i <= a.length; i++) {
    a[i] = i * 2;
}
System.out.println("done");`,
    question: 'What happens when this code runs?',
    options: [
      'It prints done after silently writing a[5]',
      'It prints done; the write to a[5] is ignored',
      'It does not compile: the index is out of range',
      'ArrayIndexOutOfBoundsException is thrown when i is 5, so done is never printed'
    ],
    correctIndex: 3,
    explanation: 'Valid indexes are 0..4. When i reaches 5, a[5] is checked at runtime and Java throws ArrayIndexOutOfBoundsException; the stack unwinds before println runs. This is a runtime check, not a compile-time one. Use i < a.length.',
    howToSay: 'Say: "Java bounds-checks every array access at runtime, so the off-by-one becomes an exception instead of memory corruption. The loop condition must be i < length."'
  },
  {
    id: 'iv-v-16', company: 'google', tier: 'fresher', language: 'java', year: '2025', sourceType: 'Style', topic: 'Java OOP & Strings',
    title: 'String Pool vs new String',
    code: R`String a = "hunt";
String b = "hunt";
String c = new String("hunt");
System.out.println((a == b) + " " + (a == c) + " " + a.equals(c));`,
    question: 'What is printed?',
    options: ['true true true', 'true false false', 'false false true', 'true false true'],
    correctIndex: 3,
    explanation: 'String literals are interned, so a and b refer to the same pooled object (a == b is true). new String("hunt") always creates a distinct object (a == c is false), but the characters are equal, so equals() is true. Use equals() for content and == only for identity.',
    howToSay: 'Say: "== compares references, equals() compares content. Literals share one pooled instance; new always allocates a fresh object."'
  },
  {
    id: 'iv-v-17', company: 'accenture', tier: 'fresher', language: 'java', year: '2026', sourceType: 'Pattern', topic: 'Java OOP & Strings',
    title: 'Static Hiding vs Overriding',
    code: R`class A { static String who() { return "A"; } String me() { return "A"; } }
class B extends A { static String who() { return "B"; } String me() { return "B"; } }
// inside main:
A x = new B();
System.out.println(x.who() + x.me());`,
    question: 'What is printed?',
    options: ['BB', 'AA', 'AB', 'BA'],
    correctIndex: 2,
    explanation: 'Instance methods are overridden and dispatched on the runtime type: x.me() runs B.me() and returns "B". Static methods are hidden, not overridden, and are resolved at compile time from the declared type A, so x.who() calls A.who() and returns "A". The result is AB.',
    howToSay: 'Say: "Static methods do not take part in polymorphism; they bind to the reference type at compile time. Instance methods bind at runtime to the object\'s class."'
  },
  {
    id: 'iv-v-18', company: 'microsoft', tier: 'experienced', language: 'java', year: '2023', sourceType: 'Style', topic: 'Time Complexity',
    title: 'Draining an ArrayList from the Front',
    code: R`List<Integer> list = new ArrayList<>();
for (int i = 0; i < n; i++) list.add(i);
while (!list.isEmpty()) {
    list.remove(0);
}`,
    question: 'What is the total time complexity of the while loop?',
    options: ['O(n)', 'O(n log n)', 'O(n²)', 'O(1)'],
    correctIndex: 2,
    bigO: 'O(n²)',
    model: R`def ops(n):
    c = 0
    size = n
    while size:
        c += size - 1  # remove(0) shifts every remaining element left
        size -= 1
    return c`,
    explanation: 'ArrayList.remove(0) shifts every remaining element one slot to the left, which costs O(size). Over n removals the shifts total (n-1) + (n-2) + ... + 0 = n(n-1)/2, i.e. O(n²). Removing from the end, or using ArrayDeque/LinkedList as a queue, makes each removal O(1).',
    howToSay: 'Say: "Removing from the front of an array-backed list is linear because of the shift, and we do it n times. For queue behaviour I would use ArrayDeque."'
  },
  {
    id: 'iv-v-19', company: 'google', tier: 'fresher', language: 'java', year: '2024', sourceType: 'Style', topic: 'Integer Overflow',
    title: 'Widening Too Late',
    code: R`int a = 100000;
int b = a * a;
long c = a * a;
long d = (long) a * a;
System.out.println(b + " " + c + " " + d);`,
    question: 'What is printed?',
    options: [
      '1410065408 1410065408 10000000000',
      '10000000000 10000000000 10000000000',
      '1410065408 10000000000 10000000000',
      '1410065408 1410065408 1410065408'
    ],
    correctIndex: 0,
    port: R`def wrap(v):
    return ((v + 2**31) % 2**32) - 2**31

a = 100000
b = wrap(a * a)
c = wrap(a * a)
d = a * a
print(b, c, d)`,
    explanation: 'a * a is evaluated in int arithmetic and wraps modulo 2^32 before any widening: 10^10 mod 2^32 = 1,410,065,408. Assigning that int to a long (c) does not recover the lost bits. Casting one operand first, (long) a * a, makes the multiplication happen in 64 bits.',
    howToSay: 'Say: "Java evaluates the right-hand side using the operand types, not the target type. I widen an operand before multiplying, or use Math.multiplyExact to fail loudly."'
  },
  {
    id: 'iv-v-20', company: 'qualcomm', tier: 'experienced', language: 'java', year: '2025', sourceType: 'Style', topic: 'Java OOP & Strings',
    title: 'The Integer Cache',
    code: R`Integer a = 127, b = 127;
Integer c = 128, d = 128;
System.out.println((a == b) + " " + (c == d));`,
    question: 'What is printed?',
    options: ['true true', 'true false', 'false false', 'false true'],
    correctIndex: 1,
    explanation: 'Autoboxing uses Integer.valueOf, which the language specification requires to return cached instances for values from -128 to 127. So a == b compares the same cached object (true). 128 is outside the guaranteed cache, so c and d are different objects and == is false. Compare boxed values with equals().',
    howToSay: 'Say: "== on Integer compares references. Small values are cached, so the bug hides until the value passes 127. Always use equals() or unbox."'
  },
  {
    id: 'iv-v-21', company: 'google', tier: 'experienced', language: 'java', year: '2026', sourceType: 'Style', topic: 'Time Complexity',
    title: 'Shrinking Inner Loop',
    code: R`int count = 0;
for (int i = n; i > 0; i /= 2) {
    for (int j = 0; j < i; j++) {
        count++;
    }
}`,
    question: 'What is the time complexity?',
    options: ['O(n log n)', 'O(n)', 'O(log n)', 'O(n²)'],
    correctIndex: 1,
    bigO: 'O(n)',
    model: R`def ops(n):
    c = 0
    i = n
    while i > 0:
        c += i
        i //= 2
    return c`,
    explanation: 'The inner loop runs i times while i halves: n + n/2 + n/4 + ... < 2n. A geometric series is dominated by its first term, so the total is O(n), not O(n log n). The outer loop count of log n is a trap: the inner cost is not constant.',
    howToSay: 'Say: "Do not multiply blindly. The inner bound shrinks geometrically, so the sum is a geometric series bounded by 2n, which is O(n)."'
  },

  // ------------------------------------------------------------------ Python
  {
    id: 'iv-v-22', company: 'accenture', tier: 'fresher', language: 'python', year: '2024', sourceType: 'Pattern', topic: 'Python Runtime Edge Cases',
    title: 'The Shared Default List',
    code: R`def add(x, bag=[]):
    bag.append(x)
    return bag

print(add(1), add(2))`,
    question: 'What is printed?',
    options: ['[1] [2]', '[1, 2] [1, 2]', '[1] [1, 2]', 'TypeError'],
    correctIndex: 1,
    port: R`def add(x, bag=[]):
    bag.append(x)
    return bag

print(add(1), add(2))`,
    explanation: 'The default list is created once, when the function is defined, and shared by every call that omits bag. Both calls return that same object. By the time print runs, it holds [1, 2], so the same list is printed twice. Use bag=None and create a new list inside.',
    howToSay: 'Say: "Default values are evaluated once at definition time. A mutable default is shared state across calls; the idiom is None plus an explicit check."'
  },
  {
    id: 'iv-v-23', company: 'google', tier: 'experienced', language: 'python', year: '2023', sourceType: 'Style', topic: 'Time Complexity',
    title: 'Membership Test on a Slice',
    code: R`def has_duplicate(a):
    for i in range(len(a)):
        if a[i] in a[i + 1:]:
            return True
    return False`,
    question: 'What is the worst-case time complexity for a list of n items?',
    options: ['O(n)', 'O(n log n)', 'O(n³)', 'O(n²)'],
    correctIndex: 3,
    bigO: 'O(n²)',
    model: R`def ops(n):
    c = 0
    for i in range(n):
        c += n - i - 1  # building the slice copies the tail
        c += n - i - 1  # the in-operator scans it linearly (no duplicate: worst case)
        c += 1
    return c`,
    explanation: 'For each i, a[i + 1:] copies up to n - i - 1 items and the in operator scans them linearly. Summed over i that is O(n²). The slice also allocates O(n) temporary memory per iteration. A set gives O(n) average time.',
    howToSay: 'Say: "A list membership test is linear, and I do it inside a loop, so it is quadratic. Slicing makes it worse by copying. A set of seen values brings it to linear."'
  },
  {
    id: 'iv-v-24', company: 'infosys', tier: 'fresher', language: 'python', year: '2025', sourceType: 'Pattern', topic: 'Time & Space Complexity',
    title: 'Hash Set Pair Finder',
    code: R`def pair_exists(nums, target):
    seen = set()
    for x in nums:
        if target - x in seen:
            return True
        seen.add(x)
    return False`,
    question: 'What are the time and space complexities (average case for set operations)?',
    options: [
      'Time O(n), space O(1)',
      'Time O(n), space O(n)',
      'Time O(n²), space O(1)',
      'Time O(n log n), space O(n)'
    ],
    correctIndex: 1,
    bigO: 'O(n)',
    model: R`def ops(n):
    c = 0
    seen = set()
    for x in range(n):
        c += 1  # one O(1) membership test and one O(1) insert
        seen.add(x)
    return c`,
    explanation: 'One pass over n items; set membership and insertion are O(1) on average, so time is O(n). In the worst case the set holds every element, so space is O(n). It trades memory for speed compared with the O(n²) double loop.',
    howToSay: 'Say: "Single pass with constant-time hash lookups, so linear time; the set can hold all n values, so linear space. Hash collisions could degrade the worst case, which I would mention if asked."'
  },
  {
    id: 'iv-v-25', company: 'accenture', tier: 'fresher', language: 'python', year: '2026', sourceType: 'Pattern', topic: 'Python Runtime Edge Cases',
    title: 'Floor Division and Modulo',
    code: R`a, b = -7, 2
q, r = a // b, a % b
print(q, r, int(a / b))`,
    question: 'What is printed?',
    options: ['-3 -1 -3', '-4 1 -3', '-4 -1 -3', '-3 1 -4'],
    correctIndex: 1,
    port: R`a, b = -7, 2
q, r = a // b, a % b
print(q, r, int(a / b))`,
    explanation: 'Python\'s // floors toward negative infinity: -7 // 2 = -4. The modulo keeps the sign of the divisor so that a == (a // b) * b + a % b: -7 = (-4) * 2 + 1, hence 1. int(a / b) truncates -3.5 toward zero, giving -3. C and Java truncate toward zero, which is why their remainder can be negative.',
    howToSay: 'Say: "Python floors for // and keeps the identity a = (a // b) * b + a % b. Truncation toward zero, as in C or Java, gives a different quotient for negatives."'
  },
  {
    id: 'iv-v-26', company: 'accenture', tier: 'experienced', language: 'python', year: '2025', sourceType: 'Pattern', topic: 'Python Runtime Edge Cases',
    title: 'Late-Binding Closures',
    code: R`fns = []
for i in range(3):
    fns.append(lambda: i)
print([f() for f in fns])`,
    question: 'What is printed?',
    options: ['[0, 1, 2]', '[3, 3, 3]', 'NameError', '[2, 2, 2]'],
    correctIndex: 3,
    port: R`fns = []
for i in range(3):
    fns.append(lambda: i)
print([f() for f in fns])`,
    explanation: 'A closure captures the variable i, not its value at the time of creation. After the loop ends i is 2, and every lambda looks it up when called. Bind the current value with a default argument: lambda i=i: i.',
    howToSay: 'Say: "Closures bind late, by variable, not by value. I freeze the value with a default argument or functools.partial."'
  },
  {
    id: 'iv-v-27', company: 'microsoft', tier: 'fresher', language: 'python', year: '2024', sourceType: 'Style', topic: 'Time Complexity',
    title: 'Top-K by Sorting',
    code: R`def top_k(nums, k):
    ordered = sorted(nums, reverse=True)
    return ordered[:k]`,
    question: 'What is the time complexity of top_k for n numbers (k <= n)?',
    options: ['O(n)', 'O(k)', 'O(n²)', 'O(n log n)'],
    correctIndex: 3,
    bigO: 'O(n log n)',
    model: R`import math

def ops(n):
    return int(n * math.log2(n))`,
    explanation: 'sorted() uses Timsort: O(n log n) comparisons regardless of k. Slicing the first k items adds O(k). If only the k largest are needed, heapq.nlargest runs in O(n log k) and a selection algorithm can do it in O(n) on average.',
    howToSay: 'Say: "Full sort dominates, so n log n. If k is small I would use a heap of size k to get n log k."'
  },
  {
    id: 'iv-v-28', company: 'mediatek', tier: 'experienced', language: 'python', year: '2025', sourceType: 'Style', topic: 'Time & Space Complexity',
    title: 'List Comprehension vs Generator',
    code: R`n = 10_000_000
a = sum([x * x for x in range(n)])
b = sum(x * x for x in range(n))`,
    question: 'Which statement about auxiliary space is correct?',
    options: [
      'Both use O(1) extra space',
      'a builds a full list first (O(n)); b streams values one at a time (O(1))',
      'b builds a full list first (O(n)); a streams values one at a time (O(1))',
      'Both use O(n) extra space'
    ],
    correctIndex: 1,
    explanation: 'The square brackets build the whole list of n integers before sum() starts, so peak extra memory is O(n). The generator expression produces one value at a time for sum() to consume: O(1) extra space. Both take O(n) time.',
    howToSay: 'Say: "Same time, different memory. A list comprehension materialises everything; a generator is lazy. On large inputs, or embedded targets, that difference matters."'
  }
];
