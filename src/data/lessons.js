// lessons.js — Module 2: Learn the Basics (19 bite-sized interactive lessons across C, C++, Java and Python)
//
// Lesson shape:
//   id, title (NO leading number: the page numbers them), category, minutes, summary,
//   concept       text; `code` and **bold** are rendered by the lesson page
//   exampleCode   multi-language example, shown verbatim
//   commonMistakes[]
//   exercise      fix-it task: { prompt, initialCode, solution, accept?: [alternatives], hint }
//   check         one multiple-choice micro-check: { question, options[], correctIndex, explanation }
//   relatedChallengeId (optional) a mission that practises the same idea

/** XP for finishing a lesson, and the bonus for passing its micro-check on the first try of the session. */
import { lessonExamples } from './lesson-examples.js';

export const LESSON_XP = 15;
export const LESSON_CHECK_BONUS = 10; // v3 ladder: lessons pay 15-25 XP

export const lessons = [
  {
    id: 'variables',
    title: 'Variables & Storage',
    category: 'fundamentals',
    minutes: 3,
    summary: 'Variables are named storage containers in memory for holding information your program needs.',
    concept: 'A variable is a labeled box in memory. You give it a name, put a value inside, and can read or change that value later.\n\n- **Statically typed** languages (C, C++, Java) make you declare what kind of value the box holds: `int health = 100;`.\n- **Dynamically typed** languages (Python) let the box hold anything, and the type belongs to the value, not the name.\n- Names are **case-sensitive** in all four languages: `Score` and `score` are different variables.',
    exampleCode: `// C / C++ / Java: the type comes first
int health = 100;
health = health - 25;      // health is now 75

# Python: no type written, the value decides
player_name = "Hunter"
level = 1
level = "one"              # legal in Python, a compile error in C/Java`,
    commonMistakes: [
      'Using a variable before declaring it (a compile error in C, C++ and Java; a NameError in Python).',
      'Using a reserved keyword or a name with spaces (`int for = 5;`).',
      'Forgetting that names are case-sensitive: `Score` is not `score`.',
      'Reading a local variable in C/C++ before giving it a value: it holds leftover garbage, not 0.'
    ],
    exercise: {
      prompt: 'Declare an integer variable named `ammo` initialized to `30` in C syntax.',
      initialCode: 'ammo = 30;',
      solution: 'int ammo = 30;',
      hint: 'Specify the data type `int` before the variable name.'
    },
    check: {
      question: 'In C, what does an uninitialized local variable `int x;` contain?',
      options: ['Always 0', 'Unspecified leftover memory (garbage)', 'NULL', 'The compiler refuses to build'],
      correctIndex: 1,
      explanation: 'Only globals and statics are zero-filled. A local `int x;` keeps whatever bytes were on the stack, so reading it is undefined behavior.'
    },
    relatedChallengeId: 'beginner-003'
  },
  {
    id: 'data-types',
    title: 'Data Types: Int, Float & Char',
    category: 'fundamentals',
    minutes: 4,
    summary: 'Computers handle whole numbers, decimals and text characters using distinct data types.',
    concept: 'Computers store data in binary bits. How those bits are interpreted depends on the data type:\n\n- **int**: whole numbers (-3, 0, 42). Does not store decimals.\n- **float / double**: decimal numbers (3.14, -0.001). Not exact: `0.1 + 0.2` is `0.30000000000000004`.\n- **char**: a single character such as `\'A\'`, in single quotes.\n\nStoring a decimal into an integer truncates the fraction without rounding. Integer division also truncates: `5 / 2` is `2`.',
    exampleCode: `// C / C++ / Java
int count = 5;
double price = 9.99;
char grade = 'A';
int rounded = (int) 9.99;     // 9, the fraction is cut off
int half = 5 / 2;             // 2, not 2.5

# Python: / is true division, // is floor division
print(5 / 2)    # 2.5
print(5 // 2)   # 2`,
    commonMistakes: [
      'Using double quotes for a single char (`char c = "A";` is invalid C) or single quotes for strings.',
      'Printing a float with `%d` instead of `%f` in C.',
      'Assuming integer division keeps the remainder: `5 / 2` gives `2` in C, C++ and Java.',
      'Comparing floating-point numbers with `==` instead of checking a small tolerance.'
    ],
    exercise: {
      prompt: 'Fix the variable declaration so `pi` accurately stores `3.1415` without losing decimal places.',
      initialCode: 'int pi = 3.1415;',
      solution: 'double pi = 3.1415;',
      accept: ['float pi = 3.1415;', 'float pi = 3.1415f;'],
      hint: 'Change `int` to `float` or `double`.'
    },
    check: {
      question: 'What does `7 / 2` evaluate to in Java, when both operands are int?',
      options: ['3.5', '4', '3', '3.0'],
      correctIndex: 2,
      explanation: 'Both operands are int, so the division is integer division and the fraction is discarded: 3.'
    },
    relatedChallengeId: 'beginner-008'
  },
  {
    id: 'operators',
    title: 'Operators: Math & Comparisons',
    category: 'fundamentals',
    minutes: 4,
    summary: 'Operators calculate values, assign storage and compare items.',
    concept: 'The most important distinction in coding is between **assignment** and **equality**:\n\n- `=` is assignment: store the right-hand value into the left-hand variable.\n- `==` is equality: check whether two values are identical and produce true or false.\n\nUsing `=` inside an `if` is one of the most notorious bugs in C and C++. Also remember **short-circuiting**: in `a && b`, `b` is not evaluated at all when `a` is false, which is what makes `if (p != NULL && p->ok)` safe.',
    exampleCode: `int x = 10;              // assignment
if (x == 10) { /* equality check */ }

// Logical: && (AND)  || (OR)  ! (NOT)
if (p != NULL && p->ok) { }   // safe: p->ok never runs when p is NULL

# Python spells them out
if x == 10 and not done:
    pass`,
    commonMistakes: [
      'Writing `if (x = 5)` instead of `if (x == 5)` in C or C++.',
      'Confusing bitwise `&` with logical `&&`, or `|` with `||`.',
      'Dividing by zero (`10 / 0`), which crashes integer math.',
      'Relying on operator precedence instead of adding parentheses.'
    ],
    exercise: {
      prompt: 'Fix the condition so it checks whether `score` is equal to 100 instead of reassigning it.',
      initialCode: 'if (score = 100) { win(); }',
      solution: 'if (score == 100) { win(); }',
      hint: 'Use double equals `==` for comparison.'
    },
    check: {
      question: 'In `if (list != NULL && list->count > 0)`, what happens when `list` is NULL?',
      options: ['A crash, both sides are always evaluated', 'The right side is skipped, so there is no crash', 'The condition is true', 'A compile error'],
      correctIndex: 1,
      explanation: '`&&` short-circuits: once the left side is false the whole expression is false, so `list->count` is never touched.'
    },
    relatedChallengeId: 'beginner-002'
  },
  {
    id: 'type-casting',
    title: 'Type Casting & Overflow',
    category: 'fundamentals',
    minutes: 5,
    summary: 'Convert between types on purpose, and know what happens when a number no longer fits in its type.',
    concept: 'A **cast** converts a value from one type to another. Conversions can lose information:\n\n- **Narrowing** (double to int, long to int) drops the fraction or the high bits.\n- **Overflow**: fixed-size integers wrap around. A 32-bit `int` holds at most 2,147,483,647; adding 1 gives -2,147,483,648 in Java (and is undefined behavior for signed int in C and C++).\n- **Order matters**: `(double) a / b` converts first, then divides. `(double) (a / b)` divides as integers first, and the damage is already done.\n\nPython integers never overflow (they grow as needed), but `int("12.5")` still raises a ValueError.',
    exampleCode: `// C / C++ / Java
int total = 7, count = 2;
double wrong = total / count;           // 3.0, integer division happened first
double right = (double) total / count;  // 3.5

int big = 2147483647;
big = big + 1;                          // Java: -2147483648 (wraps)
long safe = (long) 2147483647 + 1;      // 2147483648, widen BEFORE adding

# Python: no overflow, but bad conversions raise
n = 2 ** 100                # fine
int("12.5")                 # ValueError`,
    commonMistakes: [
      'Casting the result of an integer division instead of casting an operand first.',
      'Multiplying two ints and storing in a long: the multiplication already overflowed as int.',
      'Assuming a signed overflow "just wraps" in C/C++: it is undefined behavior.',
      'Casting a pointer or long to int and losing the upper 32 bits.'
    ],
    exercise: {
      prompt: 'Fix the average so it keeps its decimal part. `total` and `count` are ints.',
      initialCode: 'double avg = total / count;',
      solution: 'double avg = (double) total / count;',
      accept: ['double avg = (double)total / count;', 'double avg = total / (double) count;', 'double avg = total / (double)count;', 'double avg = 1.0 * total / count;'],
      hint: 'Cast one operand to double BEFORE the division happens.'
    },
    check: {
      question: 'In Java, what does `int x = Integer.MAX_VALUE; x = x + 1;` leave in x?',
      options: ['An exception is thrown', 'Integer.MIN_VALUE (it wraps)', 'Integer.MAX_VALUE (it stays)', '0'],
      correctIndex: 1,
      explanation: 'Java int arithmetic wraps silently in two\'s complement: MAX_VALUE + 1 becomes MIN_VALUE. Use Math.addExact to get an exception instead.'
    }
  },
  {
    id: 'bitwise',
    title: 'Bitwise & Shift Operations',
    category: 'fundamentals',
    minutes: 5,
    summary: 'Work directly on the individual bits of a number: flags, masks, and fast multiply or divide by powers of two.',
    concept: 'Every integer is a row of bits. Bitwise operators act on each bit independently:\n\n- `&` AND: 1 only where both bits are 1 (used to **test** or **clear** bits).\n- `|` OR: 1 where either bit is 1 (used to **set** bits).\n- `^` XOR: 1 where the bits differ (used to **toggle** bits).\n- `~` NOT flips every bit.\n- `<<` and `>>` shift bits left or right. `x << n` multiplies by 2 to the power n; `x >> n` divides.\n\nA **mask** like `1 << 3` has only bit 3 set. Testing a flag is `(flags & mask) != 0`. Java also has `>>>`, an unsigned right shift that fills with zeros.',
    exampleCode: `// C / C++ / Java
int flags = 0;
flags |= (1 << 3);              // set bit 3      -> 0b1000
flags ^= (1 << 0);              // toggle bit 0   -> 0b1001
flags &= ~(1 << 3);             // clear bit 3    -> 0b0001
boolean on = (flags & (1 << 0)) != 0;   // test bit 0 -> true

int x = 5 & 3;                  // 101 & 011 = 001 = 1
int y = 6 << 2;                 // 24, same as 6 * 4

# Python has the same operators
mask = 1 << 3
print(bool(flags & mask))`,
    commonMistakes: [
      'Writing `flags & 1 << 3 != 0`: comparison binds tighter than `&`, so parenthesize the mask test.',
      'Using `&&` when you meant `&` (logical vs bitwise).',
      'Shifting by a negative amount or by the full width of the type: undefined in C and C++.',
      'Right-shifting a negative signed number and expecting zeros to fill in (use `>>>` in Java, unsigned types in C).'
    ],
    exercise: {
      prompt: 'Write the expression that is true when bit 3 of `flags` is set.',
      initialCode: '// is bit 3 of flags set?\n',
      solution: '(flags & (1 << 3)) != 0',
      accept: ['(flags & 8) != 0', 'flags & (1 << 3)', '((flags >> 3) & 1) == 1', '((flags >> 3) & 1)', '(flags & (1 << 3)) > 0'],
      hint: 'Build a mask with only bit 3 set (`1 << 3`), AND it with flags, and compare to 0.'
    },
    check: {
      question: 'What is `5 & 3`? (5 is 101 in binary, 3 is 011)',
      options: ['8', '7', '1', '6'],
      correctIndex: 2,
      explanation: '101 AND 011 keeps only the bit that is 1 in both numbers: 001, which is 1. (OR would give 7, XOR 6.)'
    }
  },
  {
    id: 'conditionals',
    title: 'Conditionals & Decision Making',
    category: 'control-flow',
    minutes: 3,
    summary: 'Control which instructions execute based on logical conditions.',
    concept: 'Programs make decisions with `if`, `else if` and `else`. Execution takes the first branch whose condition is true (non-zero in C, `True` in Python).\n\nFor multi-way branching on integer constants, `switch` is cleaner, but in C, C++ and Java each case **falls through** into the next one unless you end it with `break`. Python has no `switch` before 3.10: it uses `match` or if/elif chains.',
    exampleCode: `// C / C++ / Java
if (speed > 100) {
    alert("Too fast!");
} else if (speed > 50) {
    alert("Normal");
} else {
    alert("Slow");
}

switch (level) {
    case 1:  rank = "Rookie"; break;     // break stops the fall-through
    case 2:  rank = "Hunter"; break;
    default: rank = "Unknown";
}

# Python: indentation is the block
if speed > 100:
    print("Too fast!")
elif speed > 50:
    print("Normal")
else:
    print("Slow")`,
    commonMistakes: [
      'Omitting curly braces so only the first line of the body belongs to the `if`.',
      'Missing `break;` in a switch case, causing fall-through into the next case.',
      'Testing conditions in the wrong order: `x > 10` before `x > 100` hides the second branch.',
      'Incorrect indentation in Python conditional blocks.'
    ],
    exercise: {
      prompt: 'Fix the switch statement so `case 1` does not fall through into `case 2`.',
      initialCode: 'case 1: printf("One"); case 2: printf("Two"); break;',
      solution: 'case 1: printf("One"); break; case 2: printf("Two"); break;',
      hint: 'Add a `break;` statement right after `printf("One");`.'
    },
    check: {
      question: 'A C switch has `case 1: a(); case 2: b(); break;`. If the value is 1, what runs?',
      options: ['Only a()', 'Only b()', 'a() and then b()', 'Nothing'],
      correctIndex: 2,
      explanation: 'Without a break, execution falls through from case 1 into case 2, so both a() and b() run.'
    },
    relatedChallengeId: 'intermediate-005'
  },
  {
    id: 'loops',
    title: 'Loops & Iteration',
    category: 'control-flow',
    minutes: 4,
    summary: 'Repeat tasks efficiently with for loops and while loops without duplicating code.',
    concept: 'Loops repeat a block while a condition remains true.\n\n- **for**: used when the number of iterations is known (0 up to N-1).\n- **while**: used when looping until an event or condition changes.\n\nEvery loop MUST make progress toward ending, otherwise it runs forever. The classic defect is the **off-by-one error**: `i <= n` instead of `i < n` runs one extra time. Also be careful when you change a collection while looping over it.',
    exampleCode: `// C / C++ / Java for loop: init; condition; step
for (int i = 0; i < 5; i++) {
    printf("%d\\n", i);          // 0 1 2 3 4
}

# Python
for i in range(5):              # 0..4
    print(i)

count = 3
while count > 0:
    print(count)
    count -= 1                  # without this the loop never ends`,
    commonMistakes: [
      'Off-by-one errors: `i <= 5` over an array of size 5 reads one element too many.',
      'Forgetting to update the loop variable in a `while` loop, causing an infinite loop.',
      'A stray semicolon after the `for (...)` header, which makes the body an empty statement.',
      'Removing items from a list or vector while iterating over it.'
    ],
    exercise: {
      prompt: 'Fix the loop so it prints numbers from 0 up to (and including) 4.',
      initialCode: 'for (int i = 0; i > 5; i++) { printf("%d", i); }',
      solution: 'for (int i = 0; i < 5; i++) { printf("%d", i); }',
      hint: 'Change the comparison operator from `>` to `<`.'
    },
    check: {
      question: 'How many times does `for (int i = 1; i <= 10; i += 3)` run its body?',
      options: ['3', '4', '10', '9'],
      correctIndex: 1,
      explanation: 'i takes the values 1, 4, 7, 10. The last value is still <= 10, so the body runs 4 times.'
    },
    relatedChallengeId: 'intermediate-001'
  },
  {
    id: 'arrays',
    title: 'Arrays & Zero-Indexing',
    category: 'data-structures',
    minutes: 4,
    summary: 'Store sequences of data and navigate their zero-based positions.',
    concept: 'An array is a contiguous block of memory holding items of the same type. Indexing starts at **0**. If an array has size N, the first element is index 0 and the last valid element is index N - 1.\n\nAccessing index N is an off-by-one error. **C and C++ do not check**: you read garbage or crash. **Java** throws `ArrayIndexOutOfBoundsException`, and **Python** raises `IndexError`, so the mistake is at least loud there. Python also accepts negative indexes: `a[-1]` is the last element.',
    exampleCode: `// C / C++ / Java
int scores[3] = {90, 85, 95};
int first = scores[0];          // 90
int last  = scores[2];          // 95
// scores[3] is OUT OF BOUNDS: garbage in C, an exception in Java

# Python
scores = [90, 85, 95]
print(scores[-1])               # 95
print(len(scores))              # 3`,
    commonMistakes: [
      'Accessing `arr[len]` instead of `arr[len - 1]`.',
      'Believing C arrays know their own length: a function receiving one gets only a pointer, so pass the size too.',
      'Assuming a C array can be resized after it is declared.',
      'Using `sizeof(arr)` on a pointer parameter: it returns the pointer size, not the array size.'
    ],
    exercise: {
      prompt: 'Fix the index so it reads the 3rd (and last) element of an array of size 3.',
      initialCode: 'int val = arr[3];',
      solution: 'int val = arr[2];',
      hint: 'Since indexes start at 0, the third item is at index 2.'
    },
    check: {
      question: 'An array has 8 elements. What is the highest valid index in C, C++ or Java?',
      options: ['8', '7', '9', '0'],
      correctIndex: 1,
      explanation: 'Indexes run from 0 to N - 1, so 8 elements are indexes 0 through 7.'
    },
    relatedChallengeId: 'beginner-010'
  },
  {
    id: 'strings',
    title: 'Strings & Character Buffers',
    category: 'data-structures',
    minutes: 4,
    summary: 'Understand text representation, null terminators in C, and immutable strings in Java and Python.',
    concept: 'In C, a string is an array of characters ending with a sentinel byte, the **null terminator** (`\'\\0\'`). Without it, `printf("%s")` and `strlen()` keep reading memory past the end until something crashes. A 5-letter word needs a 6-byte buffer.\n\nIn **Java and Python**, strings are **immutable** objects: every "change" builds a new string, so concatenating in a long loop is slow (use StringBuilder or `"".join`). In Java, compare contents with `.equals()`, never `==`.',
    exampleCode: `// C: reserve one extra byte for the terminator
char greeting[6] = "Hello";          // 5 letters + '\\0'
if (strcmp(a, b) == 0) { }           // compare CONTENTS (== compares addresses)

// Java
String role = "admin";
if (role.equals(input)) { }          // contents, null-safe when the literal is first
StringBuilder sb = new StringBuilder();
for (int i = 0; i < 1000; i++) sb.append(i);

# Python
msg = f"Hunter level: {level}"
line = ",".join(names)               # fast way to build a long string`,
    commonMistakes: [
      'Allocating `char buf[5]` for the word "Hello" (it needs 6 bytes for the terminator).',
      'Comparing strings in C with `==`, which compares memory addresses; use `strcmp`.',
      'Using `==` to compare Java Strings instead of `.equals()`.',
      'Building one huge string with `+=` inside a loop.'
    ],
    exercise: {
      prompt: 'Fix the string comparison in C to properly test if `str` equals `"admin"`.',
      initialCode: 'if (str == "admin")',
      solution: 'if (strcmp(str, "admin") == 0)',
      hint: 'In C, use `strcmp(a, b) == 0` to compare string contents.'
    },
    check: {
      question: 'How many bytes does `char name[] = "Hunter";` occupy in C?',
      options: ['5', '6', '7', '8'],
      correctIndex: 2,
      explanation: '"Hunter" has 6 characters plus the terminating \'\\0\', so 7 bytes.'
    },
    relatedChallengeId: 'beginner-014'
  },
  {
    id: 'functions',
    title: 'Functions & Scope',
    category: 'architecture',
    minutes: 4,
    summary: 'Encapsulate reusable logic, accept parameters, and return results.',
    concept: 'Functions split programs into modular, testable pieces.\n\n- **Parameters**: values passed in as input.\n- **Return type**: the type of value sent back to the caller.\n- **Scope**: variables created inside a function are local to it; they live on the call stack and are destroyed when the function returns.\n\nC, C++ and Java pass arguments **by value** (a copy). Java passes a copy of the *reference* to objects, so the callee can change the object but cannot re-point the caller\'s variable. Python behaves like Java.',
    exampleCode: `// C / C++ / Java: return_type name(param_type param_name)
int add(int a, int b) {
    return a + b;
}

// The classic scope bug: returning the address of a local
int *bad(void) {
    int local = 5;
    return &local;      // local is destroyed on return: dangling pointer
}

# Python
def calculate_xp(missions, per_mission=15):
    return missions * per_mission`,
    commonMistakes: [
      'Declaring a non-void return type but forgetting the `return` statement.',
      'Returning a pointer or reference to a local variable that no longer exists.',
      'Expecting a swap(a, b) of two ints to change the caller\'s variables (they were copies).',
      'Using a global variable when a parameter would do, making the function untestable.'
    ],
    exercise: {
      prompt: 'Add the missing return statement to return `x + 1` from this C function.',
      initialCode: 'int increment(int x) {\n    int res = x + 1;\n}',
      solution: 'int increment(int x) {\n    int res = x + 1;\n    return res;\n}',
      accept: ['int increment(int x) {\n    return x + 1;\n}'],
      hint: 'Add `return res;` before the closing brace.'
    },
    check: {
      question: 'Why is returning `&local` (the address of a local variable) a bug?',
      options: ['The compiler cannot take addresses of locals', 'The local is destroyed when the function returns, so the pointer dangles', 'It makes the function run twice', 'It converts the value to a string'],
      correctIndex: 1,
      explanation: 'Locals live in the function\'s stack frame. After return that memory is reused, so the caller holds a pointer to dead storage.'
    },
    relatedChallengeId: 'beginner-005'
  },
  {
    id: 'recursion',
    title: 'Recursion',
    category: 'architecture',
    minutes: 5,
    summary: 'Solve a problem by letting a function call itself on a smaller piece of the same problem.',
    concept: 'A **recursive** function solves a problem by calling itself on a smaller input. Every correct recursion has two parts:\n\n- A **base case** that stops the chain and returns directly.\n- A **recursive step** that moves strictly closer to the base case.\n\nEach call adds a **stack frame**. Forget the base case, or never move toward it, and the frames pile up until a stack overflow (`StackOverflowError` in Java, `RecursionError` in Python, a segfault in C). Naive recursion can also repeat work: plain Fibonacci recomputes the same values exponentially many times, which is fixed by caching (memoization) or by a loop.',
    exampleCode: `// C / C++ / Java: factorial
int fact(int n) {
    if (n <= 1) return 1;          // base case
    return n * fact(n - 1);        // smaller problem
}

// Fibonacci with memoization (Java)
long fib(int n, long[] memo) {
    if (n < 2) return n;
    if (memo[n] != 0) return memo[n];
    return memo[n] = fib(n - 1, memo) + fib(n - 2, memo);
}

# Python
def depth(node):
    if node is None:               # base case
        return 0
    return 1 + max(depth(node.left), depth(node.right))`,
    commonMistakes: [
      'Missing base case, so the function never stops.',
      'A recursive step that does not shrink the input (`f(n)` instead of `f(n - 1)`).',
      'Base case that misses an input, e.g. only `n == 0` when the function can be called with a negative number.',
      'Exponential blow-up from recomputing the same sub-problems (naive Fibonacci).'
    ],
    exercise: {
      prompt: 'This factorial never stops. Add a base case that returns 1 when `n` is 1 or less.',
      initialCode: 'int fact(int n) { return n * fact(n - 1); }',
      solution: 'int fact(int n) { if (n <= 1) return 1; return n * fact(n - 1); }',
      accept: ['int fact(int n) { if (n <= 1) { return 1; } return n * fact(n - 1); }', 'int fact(int n) { if (n < 2) return 1; return n * fact(n - 1); }', 'int fact(int n) { if (n == 0) return 1; return n * fact(n - 1); }', 'int fact(int n) { if (n == 1) return 1; return n * fact(n - 1); }'],
      hint: 'Put `if (n <= 1) return 1;` before the recursive call.'
    },
    check: {
      question: 'What error does a recursive function with no reachable base case eventually cause?',
      options: ['A syntax error', 'Stack overflow', 'Integer division by zero', 'A memory leak only'],
      correctIndex: 1,
      explanation: 'Each call consumes a stack frame. With no base case the frames never get released and the stack is exhausted.'
    }
  },
  {
    id: 'pointers',
    title: 'Pointers & References',
    category: 'memory',
    minutes: 5,
    summary: 'Demystify memory addresses, pointer syntax, dereferencing, and how Java and Python references differ.',
    concept: 'Every variable lives at a numeric memory address.\n\n- A **pointer** (C/C++) is a variable that stores another variable\'s address.\n- The **address-of operator** `&x` gives "where x lives".\n- The **dereference operator** `*p` accesses the value at that address.\n- A C++ **reference** (`int &r = x;`) is a permanent alias for x: it cannot be null or re-pointed.\n\nJava and Python have **references** but no pointer arithmetic: an object variable holds a handle to an object, and the dangerous failure there is a **null** reference, not a wild address.',
    exampleCode: `// C / C++
int num = 42;
int *ptr = &num;        // ptr stores num's address
printf("%d\\n", *ptr);   // 42
*ptr = 100;             // changes num directly

void inc(int *p) { (*p)++; }    // increments the value pointed to
int *np = NULL;
// *np = 1;             // crash: NULL dereference

// C++ reference
void inc2(int &r) { r++; }

// Java: a reference can be null
String s = null;
// s.length();          // NullPointerException`,
    commonMistakes: [
      'Confusing `*ptr` (the value) with `ptr` (the address).',
      'Writing `p++` when you meant `(*p)++`: the first moves the pointer, the second changes the value.',
      'Dereferencing a NULL or uninitialized (wild) pointer.',
      'Calling a method on a null reference in Java, or comparing to None incorrectly in Python (`is None`, not `== None`).'
    ],
    exercise: {
      prompt: 'Fix the function so it increments the integer value pointed to by `p`, not the address.',
      initialCode: 'void inc(int *p) { p++; }',
      solution: 'void inc(int *p) { (*p)++; }',
      hint: 'Wrap the dereference in parentheses: `(*p)++`.'
    },
    check: {
      question: 'Given `int x = 5; int *p = &x; *p = 9;`, what is the value of x afterwards?',
      options: ['5', '9', 'The address of x', 'Undefined'],
      correctIndex: 1,
      explanation: '`*p = 9` writes through the pointer to the memory where x lives, so x becomes 9.'
    },
    relatedChallengeId: 'intermediate-004'
  },
  {
    id: 'memory-management',
    title: 'Memory: Stack vs Heap',
    category: 'memory',
    minutes: 5,
    summary: 'Master dynamic allocation, object lifetimes, and avoiding leaks and use-after-free.',
    concept: 'A running process divides memory into segments:\n\n- **Stack**: automatic and fast. Local variables live here and vanish when their function returns.\n- **Heap**: manual, flexible storage for dynamically sized data. In C you `malloc()` and MUST `free()`; in C++ you `new`/`delete` (or better, use smart pointers); Java and Python have a **garbage collector**, but you can still leak by keeping references alive in a long-lived collection.\n\nThe classic heap bugs: **leak** (never freed), **use-after-free** (used after freed), **double free**, and **buffer overflow** (writing past the end of the block).',
    exampleCode: `// C: allocate 10 ints on the heap
int *arr = (int *) malloc(10 * sizeof(int));
if (arr == NULL) { return -1; }     // allocation can fail
/* ... use arr ... */
free(arr);
arr = NULL;                         // guard against use-after-free

// C++: no manual free needed
auto p = std::make_unique<int[]>(10);

// Java / Python: the GC frees unreachable objects
List<byte[]> cache = new ArrayList<>();   // ...but a cache that only grows is still a leak`,
    commonMistakes: [
      'Forgetting `free()` on an early-return path, leaking memory.',
      'Using memory after calling `free()` (use-after-free).',
      'Calling `free()` twice on the same pointer (double free).',
      'Allocating `n` bytes when you need `n * sizeof(type)`.'
    ],
    exercise: {
      prompt: 'Write the statement to release dynamic memory allocated to pointer `buffer`.',
      initialCode: '// release buffer\n',
      solution: 'free(buffer);',
      hint: 'Call the `free()` function passing `buffer` as parameter.'
    },
    check: {
      question: 'After `free(p);`, what should a careful C programmer do with `p`?',
      options: ['Use it again, the data is still valid', 'Set it to NULL', 'Call free(p) a second time to be safe', 'Nothing, p becomes NULL automatically'],
      correctIndex: 1,
      explanation: 'free() does not clear the pointer. Setting it to NULL makes any accidental later use fail loudly and makes a second free harmless.'
    },
    relatedChallengeId: 'advanced-001'
  },
  {
    id: 'data-structures',
    title: 'Basic Data Structures',
    category: 'data-structures',
    minutes: 5,
    summary: 'Explore linked lists, stacks (LIFO), queues (FIFO) and hash maps.',
    concept: 'Arrays give fast access by index, but inserting or deleting in the middle shifts everything after it.\n\n- **Linked list**: a chain of nodes, each holding data and a pointer to the next node. Cheap insertion, no random access.\n- **Stack**: Last-In, First-Out. Push and pop at the top, like a pile of plates.\n- **Queue**: First-In, First-Out. Enter at the rear, leave from the front, like a ticket line.\n- **Hash map / dictionary**: key to value lookup in about O(1) average time (`HashMap` in Java, `unordered_map` in C++, `dict` in Python).',
    exampleCode: `// C: a linked list node and a traversal
struct Node { int data; struct Node *next; };

struct Node *curr = head;
while (curr != NULL) {
    printf("%d -> ", curr->data);
    curr = curr->next;            // forget this line and the loop never ends
}

// Java
Deque<Integer> stack = new ArrayDeque<>();
stack.push(1); stack.push(2);
int top = stack.pop();            // 2 (LIFO)

# Python
from collections import deque
q = deque([1, 2, 3])
first = q.popleft()               # 1 (FIFO), O(1)`,
    commonMistakes: [
      'Losing the head pointer of a linked list during traversal.',
      'Reading `node->next->data` without checking that `node->next` is not NULL.',
      'Mixing up LIFO (stack) and FIFO (queue) logic.',
      'Using a Python list as a queue with `pop(0)`, which is O(n) per call.'
    ],
    exercise: {
      prompt: 'Fix the linked list loop so it advances to the next node on each iteration.',
      initialCode: 'while (curr != NULL) { printf("%d", curr->data); }',
      solution: 'while (curr != NULL) { printf("%d", curr->data); curr = curr->next; }',
      hint: 'Add `curr = curr->next;` inside the loop body.'
    },
    check: {
      question: 'You push 1, 2, 3 onto a stack and pop once. Which value comes out?',
      options: ['1', '2', '3', 'It depends on the language'],
      correctIndex: 2,
      explanation: 'A stack is Last-In, First-Out, so the most recently pushed value (3) is popped first.'
    },
    relatedChallengeId: 'dsa-001'
  },
  {
    id: 'complexity',
    title: 'Time & Space Complexity',
    category: 'data-structures',
    minutes: 5,
    summary: 'Measure how an algorithm\'s running time and memory grow with input size, using Big-O notation.',
    concept: '**Big-O** describes how the cost of an algorithm grows as the input size n grows, ignoring constants:\n\n- **O(1)**: constant. Array index, hash lookup (average).\n- **O(log n)**: halves the problem each step. Binary search.\n- **O(n)**: touches each element once. A simple loop.\n- **O(n log n)**: good sorts (merge sort, Timsort).\n- **O(n squared)**: a loop inside a loop over the same data.\n- **O(2 to the n)**: tries every subset; hopeless past about n = 40.\n\n**Space complexity** counts extra memory the same way. Often you trade one for the other: a hash set uses O(n) extra memory to turn an O(n squared) duplicate check into O(n).',
    exampleCode: `// O(n^2): compares every pair
boolean hasDuplicate(int[] a) {
    for (int i = 0; i < a.length; i++)
        for (int j = i + 1; j < a.length; j++)
            if (a[i] == a[j]) return true;
    return false;
}

// O(n) time, O(n) extra space
boolean hasDuplicateFast(int[] a) {
    Set<Integer> seen = new HashSet<>();
    for (int x : a) if (!seen.add(x)) return true;
    return false;
}

# Python: a hidden O(n) cost inside a loop makes it O(n^2)
for x in items:
    if x in some_list:        # O(n) scan each time
        pass
lookup = set(some_list)       # build once, then "x in lookup" is O(1)`,
    commonMistakes: [
      'Hiding a linear operation inside a loop (`list.remove`, `x in list`, `str +=`), turning O(n) into O(n squared).',
      'Optimizing code that is not the bottleneck instead of measuring first.',
      'Forgetting that recursion uses O(depth) stack space.',
      'Assuming a hash map is always O(1): hostile or degenerate keys can degrade it.'
    ],
    exercise: {
      prompt: 'Python: removing from the front of a list is O(n). Use the deque method that removes from the left end in O(1).',
      initialCode: 'x = queue.pop(0)',
      solution: 'x = queue.popleft()',
      hint: 'A `collections.deque` has a `popleft()` method.'
    },
    check: {
      question: 'A loop runs inside another loop, and both iterate over the same n items. What is the time complexity?',
      options: ['O(n)', 'O(log n)', 'O(n squared)', 'O(1)'],
      correctIndex: 2,
      explanation: 'n iterations of the outer loop times n iterations of the inner loop is n times n, so O(n squared).'
    }
  },
  {
    id: 'oop-basics',
    title: 'Object-Oriented Principles',
    category: 'architecture',
    minutes: 5,
    summary: 'Model real-world entities using classes, objects, attributes and methods.',
    concept: 'Object-Oriented Programming packages data (attributes) and behavior (methods) into objects built from class blueprints. Core pillars:\n\n1. **Encapsulation**: bundle data with the code that uses it and hide internal state behind methods.\n2. **Inheritance**: a child class reuses and specializes a parent class.\n3. **Polymorphism**: call the same method on different object types and get type-specific behavior.\n\nIn C++ a base class that is used polymorphically needs a **virtual destructor**, otherwise deleting through a base pointer skips the derived destructor and leaks.',
    exampleCode: `# Python
class BugHunter:
    def __init__(self, name, rank="Rookie"):
        self.name = name
        self.rank = rank
        self.xp = 0

    def award_xp(self, amount):
        self.xp += amount
        return f"{self.name} now has {self.xp} XP"

// Java: polymorphism
abstract class Shape { abstract double area(); }
class Circle extends Shape {
    double r;
    Circle(double r) { this.r = r; }
    double area() { return Math.PI * r * r; }
}

// C++: virtual destructor for a polymorphic base
struct Base { virtual ~Base() {} };`,
    commonMistakes: [
      'Forgetting `self` as the first parameter of a Python instance method.',
      'Modifying a class variable when you meant to modify an instance attribute.',
      'Deleting a derived object through a base pointer without a virtual destructor in C++.',
      'Deep inheritance trees where composition would be simpler.'
    ],
    exercise: {
      prompt: 'Fix the Python class method so it correctly includes the instance receiver parameter.',
      initialCode: 'class Robot:\n    def speak():\n        return "Beep"',
      solution: 'class Robot:\n    def speak(self):\n        return "Beep"',
      hint: 'Instance methods in Python must have `self` as their first parameter.'
    },
    check: {
      question: 'Which OOP pillar lets a `List<Shape>` call `area()` and get a circle\'s or a square\'s own result?',
      options: ['Encapsulation', 'Polymorphism', 'Serialization', 'Overloading only'],
      correctIndex: 1,
      explanation: 'Polymorphism: the same call dispatches to the method of the actual object type at runtime.'
    },
    relatedChallengeId: 'predict-009'
  },
  {
    id: 'exceptions',
    title: 'Exception Handling',
    category: 'architecture',
    minutes: 5,
    summary: 'Detect and recover from runtime failures with try/catch, and clean up resources reliably.',
    concept: 'An **exception** is an object that signals something went wrong and unwinds the call stack until some code **catches** it. If nothing catches it, the program dies.\n\n- Java: `try { } catch (IOException e) { } finally { }`. Checked exceptions must be declared or caught; `try-with-resources` closes files automatically.\n- Python: `try / except ValueError / else / finally`.\n- C++: `try { } catch (const std::exception &e) { }`.\n- C has no exceptions: functions return error codes (or NULL) that you must check.\n\nGood practice: catch the **most specific** type you can handle, never silently swallow errors, and put cleanup in `finally` (or RAII / `with`).',
    exampleCode: `// Java
try (BufferedReader r = new BufferedReader(new FileReader(path))) {
    String line = r.readLine();
} catch (FileNotFoundException e) {
    System.err.println("No such file: " + path);
} catch (IOException e) {
    throw new UncheckedIOException(e);
}

# Python
try:
    n = int(text)
except ValueError:
    n = 0                     # handle ONLY what you expect
finally:
    print("done")

// C++
try { risky(); }
catch (const std::out_of_range &e) { std::cerr << e.what(); }

/* C: no exceptions, check return values */
FILE *f = fopen(path, "r");
if (f == NULL) { perror("fopen"); return 1; }`,
    commonMistakes: [
      'A bare `except:` or `catch (Exception e) {}` that hides real bugs.',
      'Catching an exception and doing nothing: the failure disappears silently.',
      'Forgetting cleanup, so a file or lock stays open when an exception skips the normal path.',
      'In C, ignoring the return value of fopen, malloc or scanf.'
    ],
    exercise: {
      prompt: 'Make this Python handler catch only the error that `int(text)` raises for bad input, not every possible error.',
      initialCode: 'try:\n    n = int(text)\nexcept:\n    n = 0',
      solution: 'try:\n    n = int(text)\nexcept ValueError:\n    n = 0',
      hint: 'int("abc") raises a ValueError. Name it after `except`.'
    },
    check: {
      question: 'Why is an empty handler such as `catch (Exception e) { }` considered dangerous?',
      options: ['It makes the program slower', 'It hides failures so bugs go unnoticed', 'It is a syntax error', 'It prevents the finally block from running'],
      correctIndex: 1,
      explanation: 'Swallowing the exception means the program continues in a broken state with no trace of what went wrong.'
    }
  },
  {
    id: 'file-io',
    title: 'File I/O & Streams',
    category: 'architecture',
    minutes: 5,
    summary: 'Read and write files safely, check for failure, and always release the file handle.',
    concept: 'A **stream** is a sequence of bytes you read from or write to: a file, the keyboard, a network socket. The workflow is always **open, use, close**.\n\n- Opening can **fail** (missing file, no permission), so check the result.\n- Open handles are a limited resource: always close them, even when an error occurs.\n- Text vs binary: text mode translates line endings and encodes characters, binary mode moves raw bytes.\n- Buffered output may not reach the disk until you **flush or close**.\n\nPrefer scoped constructs: Python `with`, Java `try-with-resources`, C++ `std::ifstream` (closes in its destructor).',
    exampleCode: `/* C */
FILE *f = fopen("scores.txt", "r");
if (f == NULL) { perror("fopen"); return 1; }
char line[128];
while (fgets(line, sizeof line, f) != NULL) { /* process line */ }
fclose(f);

// C++
std::ifstream in("scores.txt");
if (!in) { std::cerr << "cannot open\\n"; }
std::string s;
while (std::getline(in, s)) { }

// Java
try (BufferedReader r = Files.newBufferedReader(Path.of("scores.txt"))) {
    String line;
    while ((line = r.readLine()) != null) { }
}

# Python
with open("scores.txt", encoding="utf-8") as f:
    for line in f:
        print(line.strip())`,
    commonMistakes: [
      'Not checking whether `fopen` or `open` succeeded before using the handle.',
      'Forgetting `fclose` / `close()`, leaking a file descriptor.',
      'Looping with `while (!feof(f))`, which processes the last line twice; test the read call itself.',
      'Reading a file as text with the wrong encoding.'
    ],
    exercise: {
      prompt: 'Rewrite this Python so the file is closed automatically, even if an error occurs, using a `with` block.',
      initialCode: 'f = open("log.txt")\ndata = f.read()',
      solution: 'with open("log.txt") as f:\n    data = f.read()',
      accept: ['with open("log.txt", "r") as f:\n    data = f.read()'],
      hint: 'Use `with open("log.txt") as f:` and indent the read underneath.'
    },
    check: {
      question: 'What does `fopen("data.txt", "r")` return when the file does not exist?',
      options: ['An empty file handle', 'NULL', '0 bytes read', 'It creates the file'],
      correctIndex: 1,
      explanation: 'In read mode fopen returns NULL on failure. Using that NULL handle later is a classic crash.'
    }
  },
  {
    id: 'concurrency',
    title: 'Concurrency Basics',
    category: 'advanced',
    minutes: 6,
    summary: 'Run work on several threads, and understand race conditions, locks and deadlocks.',
    concept: 'A **thread** is an independent path of execution inside one process. Threads share memory, which is what makes them powerful and dangerous.\n\n- **Race condition**: two threads read-modify-write the same variable (`count++` is read, add, write: three steps) and updates get lost. The result changes from run to run.\n- **Mutex / lock / synchronized**: only one thread at a time may enter the critical section.\n- **Atomic** types make single operations indivisible.\n- **Deadlock**: thread A holds lock 1 and waits for lock 2 while thread B holds lock 2 and waits for lock 1. Fix it by always acquiring locks in the same order.\n\nNote: Python\'s GIL lets only one thread run Python bytecode at a time, but `count += 1` still is not atomic, so you still need a lock.',
    exampleCode: `// Java: lost-update race and its fixes
class Counter {
    private int count = 0;
    public synchronized void increment() { count++; }   // one thread at a time
    public synchronized int get() { return count; }
}
// or: private final AtomicInteger count = new AtomicInteger();  count.incrementAndGet();

// C++
std::mutex m;
int hits = 0;
void work() { std::lock_guard<std::mutex> g(m); ++hits; }
std::thread t1(work), t2(work);
t1.join(); t2.join();

# Python
import threading
lock = threading.Lock()
total = 0
def add():
    global total
    with lock:
        total += 1

/* C (POSIX) */
pthread_mutex_lock(&m);  shared++;  pthread_mutex_unlock(&m);`,
    commonMistakes: [
      'Updating shared variables from several threads without a lock or atomic type.',
      'Forgetting to `join()` threads, so main exits (or reads results) too early.',
      'Acquiring two locks in different orders in different places, causing a deadlock.',
      'Holding a lock while doing slow work (I/O), which wipes out the benefit of threads.'
    ],
    exercise: {
      prompt: 'This Java method has a race condition on `count++`. Add the keyword that lets only one thread run it at a time.',
      initialCode: 'public void increment() { count++; }',
      solution: 'public synchronized void increment() { count++; }',
      hint: 'Add the `synchronized` modifier before the return type.'
    },
    check: {
      question: 'Two threads each run `count++` 1000 times with no locking. What can the final count be?',
      options: ['Always exactly 2000', 'Anything up to 2000, often less', 'Always 1000', 'The program refuses to compile'],
      correctIndex: 1,
      explanation: '`count++` is three steps (read, add, write). Interleaved threads overwrite each other\'s updates, so increments get lost.'
    }
  }
];

// Every lesson carries a worked example in each of the four languages (see lesson-examples.js)
lessons.forEach(l => { l.languageExamples = lessonExamples[l.id] || null; });

export function getAllLessons() {
  return lessons;
}

export function getLessonById(id) {
  return lessons.find(l => l.id === id);
}
