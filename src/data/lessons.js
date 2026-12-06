// lessons.js — Module 2: Learn the Basics (12 bite-sized interactive lessons)

export const lessons = [
  {
    id: 'variables',
    title: '1. Variables & Storage',
    category: 'basics',
    duration: '3 min',
    summary: 'Variables are named storage containers in memory for holding information your program needs.',
    concept: `In programming, a variable is like a labeled cardboard box. You give it a name, put a value inside, and can inspect or change that value later. In statically typed languages like C, you must specify what type of item can fit inside the box before putting it in. In dynamically typed languages like Python, the box adapts automatically to whatever you place inside.`,
    codeSnippet: `// C Example: Storing an integer\nint health = 100;\nhealth = health - 25; // health is now 75\n\n# Python Example:\nplayer_name = "Hunter"\nlevel = 1`,
    commonMistakes: [
      'Using a variable before declaring it (in C).',
      'Using variable names with spaces or reserved keywords (e.g. `int for = 5;`).',
      'Forgetting that variable names are case-sensitive (`Score` is different from `score`).'
    ],
    exercise: {
      prompt: 'Declare an integer variable named `ammo` initialized to `30` in C syntax.',
      initialCode: 'ammo = 30;',
      solution: 'int ammo = 30;',
      hint: 'Specify the data type `int` before the variable name.'
    },
    relatedChallengeId: 'beginner-003'
  },
  {
    id: 'data-types',
    title: '2. Data Types: Int, Float & Char',
    category: 'basics',
    duration: '4 min',
    summary: 'Computers handle numbers with and without decimals, as well as text characters, using distinct data types.',
    concept: `Computers store data in binary bits (0s and 1s). How those bits are interpreted depends on the data type:
- **int**: Whole numbers (-3, 0, 42). Does not store decimals.
- **float / double**: Decimal numbers (3.14, -0.001).
- **char**: A single character ('A', 'z', '?'), enclosed in single quotes.
Storing a decimal into an integer truncates the decimal part without rounding.`,
    codeSnippet: `int count = 5;\nfloat price = 9.99f;\nchar grade = 'A';\n\n// Warning: truncation occurs here!\nint rounded = 9.99; // rounded becomes 9!`,
    commonMistakes: [
      'Using single quotes for strings or double quotes for single chars (`char c = "A";` is invalid C).',
      'Using `%d` in `printf` to display a float instead of `%f`.',
      'Assuming integer division keeps the remainder (`5 / 2` gives `2`, not `2.5`).'
    ],
    exercise: {
      prompt: 'Fix the variable declaration so `pi` accurately stores `3.1415` without losing decimal places.',
      initialCode: 'int pi = 3.1415;',
      solution: 'float pi = 3.1415;',
      hint: 'Change `int` to `float` or `double`.'
    },
    relatedChallengeId: 'beginner-008'
  },
  {
    id: 'operators',
    title: '3. Operators: Math & Comparisons',
    category: 'basics',
    duration: '4 min',
    summary: 'Operators allow you to calculate values, assign storage, and compare items.',
    concept: `The most crucial distinction in coding is between **assignment** and **equality**:
- \`=\` is the assignment operator: "Store the right-side value into the left-side variable."
- \`==\` is the equality comparison: "Check if the two values are identical and evaluate to true/false."
Using \`=\` inside an \`if\` statement is one of the most notorious bugs in programming history!`,
    codeSnippet: `int x = 10; // Assignment\n\nif (x == 10) { // Equality check\n    // Runs only if x equals 10\n}\n\n// Logical operators:\n// && (AND), || (OR), ! (NOT)`,
    commonMistakes: [
      'Writing `if (x = 5)` instead of `if (x == 5)`.',
      'Confusing bitwise `&` with logical `&&`.',
      'Division by zero (`10 / 0`) causing immediate crashes.'
    ],
    exercise: {
      prompt: 'Fix the condition so it checks whether `score` is equal to 100 instead of reassigning it.',
      initialCode: 'if (score = 100) { win(); }',
      solution: 'if (score == 100) { win(); }',
      hint: 'Use double equals `==` for comparison.'
    },
    relatedChallengeId: 'beginner-002'
  },
  {
    id: 'conditionals',
    title: '4. Conditionals & Decision Making',
    category: 'control-flow',
    duration: '3 min',
    summary: 'Control which instructions execute based on dynamic logical conditions.',
    concept: `Programs make decisions using \`if\`, \`else if\`, and \`else\` blocks. Execution branches down the first path whose expression evaluates to true (non-zero in C, \`True\` in Python).
For multi-way branching against integer constants, the \`switch\` statement in C provides clean structure, but requires explicit \`break\` statements to prevent falling through into subsequent cases.`,
    codeSnippet: `if (speed > 100) {\n    alert("Too fast!");\n} else if (speed > 50) {\n    alert("Normal");\n} else {\n    alert("Slow");\n}`,
    commonMistakes: [
      'Missing curly braces `{}` in C when an `if` body has multiple lines.',
      'Missing `break;` statements in C switch cases causing fallthrough.',
      'Incorrect indentation in Python conditional blocks.'
    ],
    exercise: {
      prompt: 'Fix the switch statement so `case 1` does not fall through into `case 2`.',
      initialCode: 'case 1: printf("One"); case 2: printf("Two"); break;',
      solution: 'case 1: printf("One"); break; case 2: printf("Two"); break;',
      hint: 'Add a `break;` statement right after `printf("One");`.'
    },
    relatedChallengeId: 'intermediate-005'
  },
  {
    id: 'loops',
    title: '5. Loops & Iteration',
    category: 'control-flow',
    duration: '4 min',
    summary: 'Repeat tasks efficiently with for loops and while loops without duplicate code.',
    concept: `Loops repeat a block of instructions while a test condition remains true.
- **for loop**: Used when the number of iterations is known ahead of time (e.g. iterating 0 to N-1).
- **while loop**: Used when looping until a specific event or condition changes.
Every loop MUST make progress toward its termination condition, otherwise it runs forever (an infinite loop).`,
    codeSnippet: `// C for loop: initialization; condition; increment\nfor (int i = 0; i < 5; i++) {\n    printf("%d\\n", i); // Prints 0, 1, 2, 3, 4\n}\n\n// Python while loop:\ncount = 3\nwhile count > 0:\n    print(count)\n    count -= 1`,
    commonMistakes: [
      'Off-by-one errors: writing `i <= 5` when iterating over an array of size 5.',
      'Forgetting to increment the loop variable inside a `while` loop, causing an infinite loop.',
      'Putting a semicolon right after the `for` statement (`for (...); { ... }`), which empties the loop.'
    ],
    exercise: {
      prompt: 'Fix the loop so it prints numbers from 0 up to (and including) 4.',
      initialCode: 'for (int i = 0; i > 5; i++) { printf("%d", i); }',
      solution: 'for (int i = 0; i < 5; i++) { printf("%d", i); }',
      hint: 'Change the comparison operator from `>` to `<`.'
    },
    relatedChallengeId: 'intermediate-001'
  },
  {
    id: 'arrays',
    title: '6. Arrays & Zero-Indexing',
    category: 'data-structures',
    duration: '4 min',
    summary: 'Store consecutive sequences of data and navigate their zero-based positions.',
    concept: `An array is a contiguous block of memory storing multiple items of the exact same type.
Crucially, array indexing starts at **0**, not 1!
If an array has size $N$:
- The first element is at index $0$.
- The final valid element is at index $N - 1$.
Accessing index $N$ is an "off-by-one" out-of-bounds error that leads to garbage values or segmentation faults.`,
    codeSnippet: `int scores[3] = {90, 85, 95};\n\nint first = scores[0]; // 90\nint last  = scores[2]; // 95\n\n// DANGER: scores[3] is OUT OF BOUNDS!`,
    commonMistakes: [
      'Attempting to access `arr[len]` instead of `arr[len - 1]`.',
      'Forgetting that array sizes in C cannot be resized after allocation on the stack.',
      'Passing an array to a function and forgetting that it decays into a pointer.'
    ],
    exercise: {
      prompt: 'Fix the index so it reads the 3rd (and last) element of an array of size 3.',
      initialCode: 'int val = arr[3];',
      solution: 'int val = arr[2];',
      hint: 'Since indexes start at 0, the third item is at index 2.'
    },
    relatedChallengeId: 'beginner-010'
  },
  {
    id: 'strings',
    title: '7. Strings & Character Buffers',
    category: 'basics',
    duration: '4 min',
    summary: 'Understand text representation, null terminators in C, and immutable strings in Python.',
    concept: `In C, a string is simply an array of characters ending with a special sentinel byte called the **null terminator** (\`'\\0'\`). Without this \`'\\0'\`, functions like \`printf("%s")\` and \`strlen()\` keep reading memory past the end of the buffer until they crash!
In Python, strings are first-class immutable objects with built-in memory management and formatting methods.`,
    codeSnippet: `// C String: Must have space for the '\\0' byte!\nchar greeting[6] = "Hello"; // 5 letters + 1 '\\0' byte = 6 bytes\n\n# Python String formatting:\nmsg = f"Hunter level: {level}"`,
    commonMistakes: [
      'Allocating `char buf[5]` for a 5-letter word like `"Hello"` (needs 6 bytes for the null terminator).',
      'Comparing strings in C using `==` (`str1 == str2` compares memory addresses, not characters! Use `strcmp`).',
      'Attempting to concatenate numbers and strings in Python without `str()`.`'
    ],
    exercise: {
      prompt: 'Fix the string comparison in C to properly test if `str` equals `"admin"`.',
      initialCode: 'if (str == "admin")',
      solution: 'if (strcmp(str, "admin") == 0)',
      hint: 'In C, use `strcmp(a, b) == 0` to compare string contents.'
    },
    relatedChallengeId: 'beginner-014'
  },
  {
    id: 'functions',
    title: '8. Functions & Scope',
    category: 'architecture',
    duration: '4 min',
    summary: 'Encapsulate reusable logic, accept parameters, and return computational results.',
    concept: `Functions divide programs into modular, testable building blocks.
- **Parameters**: Values passed into the function as input.
- **Return Type**: The type of value the function sends back to the caller.
- **Scope**: Variables created inside a function are local to it; they are allocated on the call stack and destroyed as soon as the function returns.`,
    codeSnippet: `// C function signature: return_type name(param_type param_name)\nint add(int a, int b) {\n    return a + b;\n}\n\n# Python function:\ndef calculate_xp(missions):\n    return missions * 50`,
    commonMistakes: [
      'Declaring a non-void return type in C but forgetting the `return` statement.',
      'Returning a pointer to a local stack variable that gets destroyed upon function exit.',
      'Modifying a parameter in Python expecting caller value to change when passing immutable primitives.'
    ],
    exercise: {
      prompt: 'Add the missing return statement to return `x + 1` from this C function.',
      initialCode: 'int increment(int x) {\n    int res = x + 1;\n}',
      solution: 'int increment(int x) {\n    int res = x + 1;\n    return res;\n}',
      hint: 'Add `return res;` before the closing brace.'
    },
    relatedChallengeId: 'beginner-005'
  },
  {
    id: 'pointers',
    title: '9. Pointers & Memory Addresses',
    category: 'advanced',
    duration: '5 min',
    summary: 'Demystify direct memory addresses, pointer syntax, and dereferencing.',
    concept: `Every variable in memory resides at a unique numerical hexadecimal address.
- A **pointer** is a variable that stores another variable's memory address.
- The **address-of operator** (\`&\`) gets the address: \`&x\` gives "where x lives".
- The **dereference operator** (\`*\`) accesses the value stored at that address: \`*p\` gives "what is inside the address p points to".`,
    codeSnippet: `int num = 42;\nint *ptr = &num; // ptr stores the address of num\n\nprintf("%p\\n", ptr);  // Prints address (e.g. 0x7ffd98)\nprintf("%d\\n", *ptr); // Prints 42 (dereferenced value)\n\n*ptr = 100; // Changes num to 100 directly!`,
    commonMistakes: [
      'Confusing `*ptr` (the value) with `ptr` (the address).',
      'Incrementing the pointer address (`ptr++`) instead of incrementing the pointed value (`(*ptr)++`).',
      'Dereferencing a `NULL` or uninitialized wild pointer.'
    ],
    exercise: {
      prompt: 'Fix the function so it increments the integer value pointed to by `p`, not the address.',
      initialCode: 'void inc(int *p) { p++; }',
      solution: 'void inc(int *p) { (*p)++; }',
      hint: 'Wrap the dereference in parentheses: `(*p)++`.'
    },
    relatedChallengeId: 'intermediate-004'
  },
  {
    id: 'memory-management',
    title: '10. Memory: Stack vs Heap',
    category: 'advanced',
    duration: '5 min',
    summary: 'Master dynamic allocation, buffer lifecycles, and avoiding memory leaks.',
    concept: `A running process divides memory into primary segments:
- **Stack**: Automatically managed, blazing fast. Local variables live here and are automatically freed when their function scope exits.
- **Heap**: Manually managed, flexible storage for dynamically sized data. In C, you allocate with \`malloc()\` / \`calloc()\` and MUST release with \`free()\`.
If you allocate heap memory and forget to \`free()\` it before losing all pointer references, it creates a **memory leak**.`,
    codeSnippet: `// Allocating 10 integers on the heap\nint *arr = (int*)malloc(10 * sizeof(int));\nif (arr == NULL) {\n    // Allocation failed!\n    return -1;\n}\n\n// Always clean up when finished!\nfree(arr);\narr = NULL; // Good practice to prevent dangling pointer`,
    commonMistakes: [
      'Forgetting to call `free()`, causing progressive memory exhaustion.',
      'Using memory after calling `free()` (Use-After-Free vulnerability).',
      'Calling `free()` twice on the exact same pointer (Double Free).'
    ],
    exercise: {
      prompt: 'Write the statement to safely release dynamic memory allocated to pointer `buffer`.',
      initialCode: '// release buffer\n',
      solution: 'free(buffer);',
      hint: 'Call the `free()` function passing `buffer` as parameter.'
    },
    relatedChallengeId: 'advanced-001'
  },
  {
    id: 'data-structures',
    title: '11. Basic Data Structures',
    category: 'dsa',
    duration: '5 min',
    summary: 'Explore node-based linked lists, stacks (LIFO), and queues (FIFO).',
    concept: `While arrays offer quick direct access by index, inserting or deleting in the middle requires shifting elements.
- **Linked List**: A chain of nodes where each node contains data and a pointer to the \`next\` node.
- **Stack**: Last-In, First-Out (LIFO). Elements are pushed and popped from the top (like a stack of plates).
- **Queue**: First-In, First-Out (FIFO). Elements enter at the rear and exit from the front (like a ticket line).`,
    codeSnippet: `struct Node {\n    int data;\n    struct Node *next;\n};\n\n// Traversing a linked list:\nstruct Node *curr = head;\nwhile (curr != NULL) {\n    printf("%d -> ", curr->data);\n    curr = curr->next;\n}`,
    commonMistakes: [
      'Losing the head pointer of a linked list during traversal.',
      'Accessing `node->next->data` without checking if `node->next` is `NULL`.',
      'Swapping FIFO vs LIFO logic in queue/stack implementations.'
    ],
    exercise: {
      prompt: 'Fix the linked list loop so it advances to the next node on each iteration.',
      initialCode: 'while (curr != NULL) { printf("%d", curr->data); }',
      solution: 'while (curr != NULL) { printf("%d", curr->data); curr = curr->next; }',
      hint: 'Add `curr = curr->next;` inside the loop body.'
    },
    relatedChallengeId: 'dsa-001'
  },
  {
    id: 'oop-basics',
    title: '12. Object-Oriented Principles',
    category: 'architecture',
    duration: '5 min',
    summary: 'Model real-world entities using classes, objects, attributes, and methods.',
    concept: `Object-Oriented Programming (OOP) packages data (attributes) and behavior (methods) into self-contained objects based on class blueprints.
Core Pillars:
1. **Encapsulation**: Bundling data and hiding internal representation.
2. **Inheritance**: Creating specialized child classes that reuse parent functionality.
3. **Polymorphism**: Interacting with different object types through a shared interface.`,
    codeSnippet: `class BugHunter:\n    def __init__(self, name, rank="Rookie"):\n        self.name = name\n        self.rank = rank\n        self.xp = 0\n        \n    def award_xp(self, amount):\n        self.xp += amount\n        return f"{self.name} now has {self.xp} XP"`,
    commonMistakes: [
      'Forgetting `self` as the first argument in Python instance methods.',
      'Modifying class variables when intending to modify instance attributes.',
      'Over-engineering simple tasks with deep inheritance trees.'
    ],
    exercise: {
      prompt: 'Fix the Python class method so it correctly includes the instance receiver parameter.',
      initialCode: 'class Robot:\n    def speak():\n        return "Beep"',
      solution: 'class Robot:\n    def speak(self):\n        return "Beep"',
      hint: 'Instance methods in Python must have `self` as their first parameter.'
    },
    relatedChallengeId: 'predict-009'
  }
];

export function getAllLessons() {
  return lessons;
}

export function getLessonById(id) {
  return lessons.find(l => l.id === id);
}
