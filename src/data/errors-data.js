// errors-data.js — Module 3: Why Did It Fail? (Error Learning Center)

export const errorCategories = [
  { id: 'all', name: 'All Categories' },
  { id: 'syntax', name: 'Syntax Errors' },
  { id: 'logical', name: 'Logical Errors' },
  { id: 'runtime', name: 'Runtime Errors' },
  { id: 'type', name: 'Type Errors' },
  { id: 'memory', name: 'Memory & Pointer Errors' },
  { id: 'compilation', name: 'Compilation & Linker Errors' }
];

export const errorEntries = [
  // 1. SYNTAX ERRORS
  {
    id: 'err-missing-semicolon',
    title: 'Missing Semicolon (error: expected \';\')',
    category: 'syntax',
    language: 'c',
    severity: 'Compilation Failure',
    meaning: 'The compiler reached the end of a statement without finding the required statement terminator.',
    whyItHappens: 'In C and C++, statements do not terminate by newline characters; the compiler parses tokens continuously until it sees a semicolon. If omitted, the compiler tries to glue the next statement onto the previous one, generating a parse syntax error.',
    brokenCode: `#include <stdio.h>\n\nint main() {\n    printf("Welcome to HUNT")\n    return 0;\n}`,
    fixedCode: `#include <stdio.h>\n\nint main() {\n    printf("Welcome to HUNT");\n    return 0;\n}`,
    compilerMessage: `main.c:4:30: error: expected ';' before 'return'\n    4 |     printf("Welcome to HUNT")\n      |                              ^\n      |                              ;\n    5 |     return 0;`,
    preventionTip: 'Form the habit of typing the semicolon immediately whenever completing any function call, assignment, or variable declaration in C.'
  },
  {
    id: 'err-missing-colon-py',
    title: 'Missing Colon (SyntaxError: expected \':\')',
    category: 'syntax',
    language: 'python',
    severity: 'Parser Failure',
    meaning: 'Python syntax requires a colon at the end of block header statements like if, for, while, def, and class.',
    whyItHappens: 'The Python interpreter parses block structures by pairing a header ending in `:` with an indented suite of code. Without the colon, the grammar parser cannot transition into the block state.',
    brokenCode: `for i in range(5)\n    print(i)`,
    fixedCode: `for i in range(5):\n    print(i)`,
    compilerMessage: `  File "main.py", line 1\n    for i in range(5)\n                    ^\nSyntaxError: expected ':'`,
    preventionTip: 'Remember the golden rule in Python: any statement that introduces an indented block below it (if, else, for, while, def, class, with, try) MUST end with a colon (:).'
  },

  // 2. LOGICAL ERRORS
  {
    id: 'err-assignment-in-if',
    title: 'Assignment inside Condition (if (x = 10))',
    category: 'logical',
    language: 'c',
    severity: 'Silent Logic Bug',
    meaning: 'The code accidentally assigns a new value to a variable inside an `if` expression instead of testing equality.',
    whyItHappens: 'A single `=` is an assignment operator, which returns the assigned value itself. In C, non-zero values evaluate to true, so `if (x = 10)` sets x to 10 and unconditionally executes the block, completely ignoring x\'s prior value.',
    brokenCode: `int status = 0;\nif (status = 1) {\n    // This ALWAYS executes regardless of status!\n    printf("Active\\n");\n}`,
    fixedCode: `int status = 0;\nif (status == 1) {\n    printf("Active\\n");\n}`,
    compilerMessage: `warning: suggest parentheses around assignment used as truth value [-Wparentheses]`,
    preventionTip: 'Use Yoda conditions in C (`if (1 == status)`) if prone to typos, or enable `-Wall -Werror` compiler flags which treat assignment in conditions as fatal warnings.'
  },
  {
    id: 'err-off-by-one-loop',
    title: 'Off-By-One Array Bound (arr[N] access)',
    category: 'logical',
    language: 'c',
    severity: 'Undefined Behavior / Corrupt Memory',
    meaning: 'The loop index iterates one step beyond the valid upper index of the array.',
    whyItHappens: 'An array of size $N$ has valid indices ranging from $0$ to $N - 1$. Writing `for (int i = 0; i <= N; i++)` checks index $N$, reading or writing into memory that belongs to adjacent variables or stack registers.',
    brokenCode: `int values[5] = {10, 20, 30, 40, 50};\nfor (int i = 0; i <= 5; i++) {\n    printf("%d\\n", values[i]); // values[5] is out of bounds!\n}`,
    fixedCode: `int values[5] = {10, 20, 30, 40, 50};\nfor (int i = 0; i < 5; i++) {\n    printf("%d\\n", values[i]);\n}`,
    compilerMessage: `runtime diagnostic: stack-buffer-overflow reading from values[5]`,
    preventionTip: 'When looping over array length $N$, always use the strict inequality `< N` when indexing from $0$.'
  },

  // 3. RUNTIME ERRORS
  {
    id: 'err-zero-division',
    title: 'ZeroDivisionError / SIGFPE',
    category: 'runtime',
    language: 'python',
    severity: 'Fatal Crash',
    meaning: 'The CPU or language runtime attempted to divide a number by zero or compute a modulo with zero.',
    whyItHappens: 'Division by zero is mathematically undefined. Modern operating systems trigger an arithmetic trap (SIGFPE in POSIX C) or throw a `ZeroDivisionError` in Python that halts program execution immediately if uncaught.',
    brokenCode: `total_items = 0\naverage = total_score / total_items`,
    fixedCode: `total_items = 0\nif total_items > 0:\n    average = total_score / total_items\nelse:\n    average = 0`,
    compilerMessage: `ZeroDivisionError: division by zero (Traceback line 2)`,
    preventionTip: 'Always sanitize denominators before dividing. Add an explicit check: `if denominator != 0:` or provide a safe fallback value.'
  },
  {
    id: 'err-recursion-overflow',
    title: 'Stack Overflow / RecursionError',
    category: 'runtime',
    language: 'python',
    severity: 'Call Stack Exhaustion',
    meaning: 'A recursive function called itself too many times without hitting a base case, exhausting the execution stack frame limit.',
    whyItHappens: 'Every function call pushes a return address and local variables onto the call stack. When a recursive base case is missing or unreachable, frames accumulate until memory allocated for the thread stack is completely exhausted.',
    brokenCode: `def countdown(n):\n    print(n)\n    countdown(n - 1) # Missing termination condition when n <= 0!`,
    fixedCode: `def countdown(n):\n    if n <= 0:\n        return\n    print(n)\n    countdown(n - 1)`,
    compilerMessage: `RecursionError: maximum recursion depth exceeded while calling a Python object`,
    preventionTip: 'Always write and verify the base case at the very top of recursive functions before writing the recursive step.'
  },

  // 4. TYPE ERRORS
  {
    id: 'err-str-int-concat',
    title: 'TypeError: can only concatenate str to str',
    category: 'type',
    language: 'python',
    severity: 'Type Safety Violation',
    meaning: 'Attempting to perform string concatenation (`+`) with an integer or float without explicit type conversion.',
    whyItHappens: 'Python is strongly typed and refuses to silently coerce numbers into strings during arithmetic or concatenation operations. The `+` operator has completely different meanings for strings (concatenation) versus numbers (addition).',
    brokenCode: `xp = 250\nprint("Earned: " + xp + " XP")`,
    fixedCode: `xp = 250\nprint("Earned: " + str(xp) + " XP")\n# Or modern f-strings:\nprint(f"Earned: {xp} XP")`,
    compilerMessage: `TypeError: can only concatenate str (not "int") to str`,
    preventionTip: 'Prefer Python 3 f-strings (`f"Score: {score}"`) instead of manual `+` string concatenations.'
  },
  {
    id: 'err-type-mismatch-c',
    title: 'Type Incompatibility in Assignment',
    category: 'type',
    language: 'c',
    severity: 'Compiler Warning / Truncation',
    meaning: 'Assigning a value of one data type into a storage location designated for an incompatible type.',
    whyItHappens: 'C allocates fixed byte sizes for primitives (e.g. 4 bytes for int, 8 bytes for double or pointers). Assigning an incompatible pointer or string literal into an integer violates type boundaries.',
    brokenCode: `int age = "Twenty"; // Trying to put a string pointer into an integer`,
    fixedCode: `char age[] = "Twenty";\n// or\nint age = 20;`,
    compilerMessage: `error: initialization of 'int' from 'char *' makes integer from pointer without a cast [-Wint-conversion]`,
    preventionTip: 'Ensure variable types match the exact kind of data you intend to store. Numbers go into `int`/`float`, text characters go into `char[]` or `char*`.'
  },

  // 5. MEMORY & POINTER ERRORS
  {
    id: 'err-null-pointer-deref',
    title: 'Null Pointer Dereference (Segmentation Fault)',
    category: 'memory',
    language: 'c',
    severity: 'Hardware Memory Fault / Crash',
    meaning: 'The program attempted to read or write memory at address 0 (NULL).',
    whyItHappens: 'Address 0 is intentionally marked unmapped by virtual memory management to catch invalid pointers. Dereferencing `*ptr` when `ptr == NULL` triggers an instantaneous CPU Memory Management Unit (MMU) fault, causing a SIGSEGV segmentation fault.',
    brokenCode: `int *ptr = NULL;\n*ptr = 42; // Crash! Cannot write to address 0x0`,
    fixedCode: `int val = 0;\nint *ptr = &val;\n*ptr = 42; // Safe: points to valid stack memory`,
    compilerMessage: `Process terminated with signal SIGSEGV, Segmentation fault.`,
    preventionTip: 'Always verify pointers are non-null before dereferencing: `if (ptr != NULL) { *ptr = 42; }`.'
  },
  {
    id: 'err-memory-leak',
    title: 'Memory Leak (malloc without free)',
    category: 'memory',
    language: 'c',
    severity: 'Resource Exhaustion',
    meaning: 'Heap memory was allocated but never released back to the operating system before all pointer references to it were lost.',
    whyItHappens: 'When `malloc()` is called, the OS reserves bytes on the heap. If the function exits or overwrites the pointer without calling `free()`, that memory remains reserved but completely unreachable until the process terminates.',
    brokenCode: `void process() {\n    char *buf = (char*)malloc(1024);\n    // do work...\n    return; // buf pointer is destroyed, but 1024 bytes leaked!\n}`,
    fixedCode: `void process() {\n    char *buf = (char*)malloc(1024);\n    // do work...\n    free(buf);\n    buf = NULL;\n    return;\n}`,
    compilerMessage: `Valgrind: 1,024 bytes in 1 blocks are definitely lost in loss record 1 of 1`,
    preventionTip: 'Pair every `malloc()` with an explicit `free()` along every possible return path of your function.'
  },

  // 6. COMPILATION & LINKER ERRORS
  {
    id: 'err-undeclared-identifier',
    title: 'Undeclared Identifier (error: use of undeclared identifier)',
    category: 'compilation',
    language: 'c',
    severity: 'Compiler Rejection',
    meaning: 'The compiler encountered a variable or function name that has not been defined or declared in the current or parent scope.',
    whyItHappens: 'C compilers process source code sequentially from top to bottom. If you use a variable before declaring its data type, or call a function before its prototype has been declared, the symbol table has no record of it.',
    brokenCode: `#include <stdio.h>\n\nint main() {\n    total = 100; // error: 'total' undeclared\n    printf("%d", total);\n    return 0;\n}`,
    fixedCode: `#include <stdio.h>\n\nint main() {\n    int total = 100;\n    printf("%d", total);\n    return 0;\n}`,
    compilerMessage: `main.c:4:5: error: 'total' undeclared (first use in this function)\n    4 |     total = 100;\n      |     ^~~~~`,
    preventionTip: 'Declare all variables with their appropriate data type before accessing them, and place function prototypes or headers at the top of your file.'
  },
  {
    id: 'err-undefined-reference',
    title: 'Undefined Reference (Linker Error: undefined reference to \`main\`)',
    category: 'compilation',
    language: 'c',
    severity: 'Linker Failure',
    meaning: 'The compilation stage succeeded, but the linker cannot find the entry point or implementation of a referenced function.',
    whyItHappens: 'Compilers turn C files into object code (`.o`), and linkers tie object files into an executable. An executable program MUST have exactly one `main()` function as its entry point. If misspelled (e.g. `mian()`), the linker aborts.',
    brokenCode: `#include <stdio.h>\n\nint mian() {\n    printf("Hello");\n    return 0;\n}`,
    fixedCode: `#include <stdio.h>\n\nint main() {\n    printf("Hello");\n    return 0;\n}`,
    compilerMessage: `/usr/bin/ld: /usr/lib/crt1.o: in function \`_start':\nundefined reference to \`main'\ncollect2: error: ld returned 1 exit status`,
    preventionTip: 'Ensure your program entry point is spelled exactly `main` in lowercase, and that all libraries called are properly linked with `-l` flags.'
  }
];

export function getAllErrors() {
  return errorEntries;
}

export function getErrorsByCategory(categoryId) {
  if (categoryId === 'all') return errorEntries;
  return errorEntries.filter(e => e.category === categoryId);
}

export function getErrorById(id) {
  return errorEntries.find(e => e.id === id);
}
