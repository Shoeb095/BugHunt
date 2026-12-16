import { BUG_HUNT_XP } from '../game/xp-ladder.js';
import { allExtraChallenges } from './challenges-extra.js';
import { applyAlternatives } from './challenge-alternatives.js';
import { attachDiagnostic } from './challenge-diagnostics.js';

const baseChallenges = [
  // =============== BUG VILLAGE (EASY) ===============
  {
    id: 'beginner-001', title: 'Bitwise Precedence Trap', description: 'Checking whether bit 1 is set in flags fails because == binds tighter than &.', language: 'c', category: 'logic', difficulty: 'Easy', zone: 'bug-village', mode: 'bug-hunt',
    buggyCode: `#include <stdio.h>\n\nint main() {\n    int flags = 6;\n    if (flags & 2 == 2) {\n        printf("Bit 1 set\\n");\n    }\n    return 0;\n}`,
    correctCode: `#include <stdio.h>\n\nint main() {\n    int flags = 6;\n    if ((flags & 2) == 2) {\n        printf("Bit 1 set\\n");\n    }\n    return 0;\n}`,
    expectedOutput: 'Bit 1 set',
    explanation: 'In C, == has higher precedence than &. `flags & 2 == 2` evaluates as `flags & (2 == 2)` which is `6 & 1 == 0`. Wrap `(flags & 2)` in parentheses.',
    hints: ['Check C operator precedence between `&` and `==`.', '`2 == 2` evaluates first to `1`, then `6 & 1` is `0`.', 'Wrap `(flags & 2)` in parentheses before comparing with `== 2`.'],
    xpReward: 100, coinReward: 20, timeLimit: 300, tags: ['precedence', 'bitwise', 'c']
  },
  {
    id: 'beginner-002', title: 'Assignment in Condition', description: 'The program assigns 10 to x inside the if condition instead of comparing x to 10.', language: 'c', category: 'logic', difficulty: 'Easy', zone: 'bug-village', mode: 'bug-hunt',
    buggyCode: `#include <stdio.h>\n\nint main() {\n    int x = 5;\n    if (x = 10) {\n        printf("x is 10\\n");\n    }\n    return 0;\n}`,
    correctCode: `#include <stdio.h>\n\nint main() {\n    int x = 5;\n    if (x == 10) {\n        printf("x is 10\\n");\n    }\n    return 0;\n}`,
    expectedOutput: '',
    explanation: 'The = operator is for assignment, while == is for comparison. Using = inside the if statement assigns 10 to x, which evaluates to true.',
    hints: ['Check the operator inside the if condition.', 'Single \'=\' assigns a value. Double \'==\' checks for equality.'],
    xpReward: 100, coinReward: 20, timeLimit: 300, tags: ['operators', 'c']
  },
  {
    id: 'beginner-003', title: 'Integer Division Percent', description: 'Computing 75 out of 100 as a percentage always outputs 0.0% because integer division runs before multiplication.', language: 'c', category: 'logic', difficulty: 'Easy', zone: 'bug-village', mode: 'bug-hunt',
    buggyCode: `#include <stdio.h>\n\nint main() {\n    int done = 75;\n    int total = 100;\n    double pct = done / total * 100;\n    printf("Progress: %.1f%%\\n", pct);\n    return 0;\n}`,
    correctCode: `#include <stdio.h>\n\nint main() {\n    int done = 75;\n    int total = 100;\n    double pct = (double)done / total * 100;\n    printf("Progress: %.1f%%\\n", pct);\n    return 0;\n}`,
    expectedOutput: 'Progress: 75.0%',
    explanation: '`done / total` divides two integers (`75 / 100`), truncating to `0` before multiplying by `100`. Cast `done` to `double` first.',
    hints: ['What does `75 / 100` evaluate to when both operands are `int`?', 'Integer division truncates to `0` before `* 100` executes.', 'Cast `done` with `(double)done / total * 100`.'],
    xpReward: 100, coinReward: 20, timeLimit: 300, tags: ['division', 'types', 'c']
  },
  {
    id: 'beginner-004', title: 'Wrong Format Specifier', description: 'The program prints a floating-point number using an integer format specifier, producing garbage bits.', language: 'c', category: 'types', difficulty: 'Easy', zone: 'bug-village', mode: 'bug-hunt',
    buggyCode: `#include <stdio.h>\n\nint main() {\n    float pi = 3.14;\n    printf("Pi is: %d\\n", pi);\n    return 0;\n}`,
    correctCode: `#include <stdio.h>\n\nint main() {\n    float pi = 3.14;\n    printf("Pi is: %f\\n", pi);\n    return 0;\n}`,
    expectedOutput: 'Pi is: 3.140000',
    explanation: 'The %d specifier is for integers. To print a float/double promoted argument in printf, you must use %f.',
    hints: ['Check the specifier inside printf (%d vs %f).', 'Use \'%f\' to print floating-point numbers.'],
    xpReward: 100, coinReward: 20, timeLimit: 300, tags: ['printf', 'c']
  },
  {
    id: 'beginner-005', title: 'Wrong Loop Update Direction', description: 'Counting down from 5 to 1 increments the counter instead of decrementing it.', language: 'c', category: 'logic', difficulty: 'Easy', zone: 'bug-village', mode: 'bug-hunt',
    buggyCode: `#include <stdio.h>\n\nint main() {\n    for (int i = 5; i >= 1; i++) {\n        printf("%d\\n", i);\n    }\n    return 0;\n}`,
    correctCode: `#include <stdio.h>\n\nint main() {\n    for (int i = 5; i >= 1; i--) {\n        printf("%d\\n", i);\n    }\n    return 0;\n}`,
    expectedOutput: '5\n4\n3\n2\n1',
    explanation: 'Starting at 5 and testing `i >= 1` while executing `i++` causes `i` to grow indefinitely until signed overflow. Use `i--` to count down.',
    hints: ['Trace `i` after the first iteration: 5 becomes 6.', 'Which direction should `i` move to reach 1 from 5?', 'Change `i++` to `i--`.'],
    xpReward: 100, coinReward: 20, timeLimit: 300, tags: ['loops', 'c']
  },
  {
    id: 'beginner-006', title: 'Wrong Loop Condition', description: 'The loop condition `i > 5` is false on entry when `i` starts at 0, so nothing prints.', language: 'c', category: 'logic', difficulty: 'Easy', zone: 'bug-village', mode: 'bug-hunt',
    buggyCode: `#include <stdio.h>\n\nint main() {\n    for (int i = 0; i > 5; i++) {\n        printf("%d\\n", i);\n    }\n    return 0;\n}`,
    correctCode: `#include <stdio.h>\n\nint main() {\n    for (int i = 0; i < 5; i++) {\n        printf("%d\\n", i);\n    }\n    return 0;\n}`,
    expectedOutput: '0\n1\n2\n3\n4\n',
    explanation: 'The loop condition i > 5 is false from the start since i starts at 0. Changing > to < makes the loop run while i is less than 5.',
    hints: ['Check the comparison sign in the for loop.', 'Change \'>\' to \'<\' so the loop runs while i is less than 5.'],
    xpReward: 100, coinReward: 20, timeLimit: 300, tags: ['loops', 'c']
  },
  {
    id: 'beginner-007', title: 'Accumulator Reset in Loop', description: 'Summing array elements keeps returning only the last element because the accumulator resets on every iteration.', language: 'c', category: 'logic', difficulty: 'Easy', zone: 'bug-village', mode: 'bug-hunt',
    buggyCode: `#include <stdio.h>\n\nint main() {\n    int nums[] = {4, 7, 9};\n    int sum = 0;\n    for (int i = 0; i < 3; i++) {\n        int sum = 0;\n        sum += nums[i];\n    }\n    printf("Sum: %d\\n", sum);\n    return 0;\n}`,
    correctCode: `#include <stdio.h>\n\nint main() {\n    int nums[] = {4, 7, 9};\n    int sum = 0;\n    for (int i = 0; i < 3; i++) {\n        sum += nums[i];\n    }\n    printf("Sum: %d\\n", sum);\n    return 0;\n}`,
    expectedOutput: 'Sum: 20',
    explanation: 'Declaring `int sum = 0;` inside the loop shadows the outer `sum` variable and resets the inner copy on every iteration, leaving the outer `sum` at 0.',
    hints: ['Notice how many `sum` variables exist in `main`.', 'Inner block `int sum = 0;` shadows the outer `sum`.', 'Remove the inner `int sum = 0;` declaration inside the loop.'],
    xpReward: 100, coinReward: 20, timeLimit: 300, tags: ['scope', 'loops', 'c']
  },
  {
    id: 'beginner-008', title: 'Truncating Float to Int', description: 'Storing a decimal value into an integer type loses the fraction before printing with %f.', language: 'c', category: 'types', difficulty: 'Easy', zone: 'bug-village', mode: 'bug-hunt',
    buggyCode: `#include <stdio.h>\n\nint main() {\n    int price = 19.99;\n    printf("Price: %f\\n", price);\n    return 0;\n}`,
    correctCode: `#include <stdio.h>\n\nint main() {\n    float price = 19.99;\n    printf("Price: %f\\n", price);\n    return 0;\n}`,
    expectedOutput: 'Price: 19.990000',
    explanation: 'Integers cannot store decimal values and %f causes undefined behavior when passed an int. Use float to preserve the decimal portion.',
    hints: ['Integers cannot store decimal values.', 'Change \'int price\' to \'float price\'.'],
    xpReward: 100, coinReward: 20, timeLimit: 300, tags: ['types', 'c']
  },
  {
    id: 'beginner-009', title: 'Uninitialized Variable', description: 'Adding a value to an uninitialized local variable reads indeterminate stack garbage.', language: 'c', category: 'memory', difficulty: 'Easy', zone: 'bug-village', mode: 'bug-hunt',
    buggyCode: `#include <stdio.h>\n\nint main() {\n    int total;\n    total = total + 5;\n    printf("Total: %d\\n", total);\n    return 0;\n}`,
    correctCode: `#include <stdio.h>\n\nint main() {\n    int total = 0;\n    total = total + 5;\n    printf("Total: %d\\n", total);\n    return 0;\n}`,
    expectedOutput: 'Total: 5',
    explanation: 'Local variables contain garbage values if not initialized before use. Always initialize accumulators to 0.',
    hints: ['Local variables contain garbage values if not initialized before use.', 'Set `total = 0` during declaration.'],
    xpReward: 100, coinReward: 20, timeLimit: 300, tags: ['variables', 'c']
  },
  {
    id: 'beginner-010', title: 'Array Index Off-by-One', description: 'Accessing the last element of a 3-item array at index 3 reads past the end of the array.', language: 'c', category: 'logic', difficulty: 'Easy', zone: 'bug-village', mode: 'bug-hunt',
    buggyCode: `#include <stdio.h>\n\nint main() {\n    int arr[3] = {10, 20, 30};\n    printf("%d\\n", arr[3]);\n    return 0;\n}`,
    correctCode: `#include <stdio.h>\n\nint main() {\n    int arr[3] = {10, 20, 30};\n    printf("%d\\n", arr[2]);\n    return 0;\n}`,
    expectedOutput: '30',
    explanation: 'Array indexing starts at 0. An array of size 3 has valid indices 0, 1, 2.',
    hints: ['Array indexing starts at 0. An array of size 3 has valid indices 0, 1, 2.', 'Change `arr[3]` to `arr[2]`.'],
    xpReward: 100, coinReward: 20, timeLimit: 300, tags: ['arrays', 'c']
  },
  {
    id: 'beginner-011', title: 'Shallow List Copy Mutation', description: 'Backing up scores with `backup = scores` causes mutations on `scores` to overwrite the backup too.', language: 'python', category: 'logic', difficulty: 'Easy', zone: 'bug-village', mode: 'bug-hunt',
    buggyCode: `scores = [10, 20, 30]\nbackup = scores\nscores.append(40)\nprint(len(backup))`,
    correctCode: `scores = [10, 20, 30]\nbackup = scores.copy()\nscores.append(40)\nprint(len(backup))`,
    expectedOutput: '3',
    explanation: '`backup = scores` only copies the list reference, so both names point to the same list object. Use `scores.copy()` (or `scores[:]`) to make an independent shallow copy.',
    hints: ['Does `backup = scores` create a new list or an alias?', 'Mutating `scores` also changes `backup` when they share the same list.', 'Use `scores.copy()` when creating `backup`.'],
    xpReward: 100, coinReward: 20, timeLimit: 300, tags: ['lists', 'aliasing', 'python']
  },
  {
    id: 'beginner-012', title: 'Boolean Precedence Bypass', description: 'Banned members are still allowed in because `and` binds tighter than `or`.', language: 'python', category: 'logic', difficulty: 'Easy', zone: 'bug-village', mode: 'bug-hunt',
    buggyCode: `is_member = True\nis_admin = False\nis_banned = True\nif is_member or is_admin and not is_banned:\n    print("Allowed")\nelse:\n    print("Blocked")`,
    correctCode: `is_member = True\nis_admin = False\nis_banned = True\nif (is_member or is_admin) and not is_banned:\n    print("Allowed")\nelse:\n    print("Blocked")`,
    expectedOutput: 'Blocked',
    explanation: 'In Python, `and` has higher precedence than `or`. Without parentheses, the condition evaluates `is_member or (is_admin and not is_banned)`, letting banned members pass.',
    hints: ['Which binds tighter in Python: `or` or `and`?', 'Trace with `is_member=True` and `is_banned=True`.', 'Group `(is_member or is_admin)` in parentheses.'],
    xpReward: 100, coinReward: 20, timeLimit: 300, tags: ['booleans', 'precedence', 'python']
  },
  {
    id: 'beginner-013', title: 'Sort Returns None', description: 'Sorting a list assigns None instead of the sorted items.', language: 'python', category: 'logic', difficulty: 'Easy', zone: 'bug-village', mode: 'bug-hunt',
    buggyCode: `nums = [3, 1, 2]\nordered = nums.sort()\nprint(ordered)`,
    correctCode: `nums = [3, 1, 2]\nordered = sorted(nums)\nprint(ordered)`,
    expectedOutput: '[1, 2, 3]',
    explanation: '`list.sort()` sorts the list in-place and returns `None`. Use `sorted(nums)` when you need a new sorted list returned.',
    hints: ['What does `nums.sort()` return?', 'In-place methods in Python return `None`.', 'Use `sorted(nums)` instead of `nums.sort()`.'],
    xpReward: 100, coinReward: 20, timeLimit: 300, tags: ['lists', 'sorting', 'python']
  },
  {
    id: 'beginner-014', title: 'String Concatenation', description: 'Trying to join a string and an integer raises a TypeError.', language: 'python', category: 'types', difficulty: 'Easy', zone: 'bug-village', mode: 'bug-hunt',
    buggyCode: `age = 20\nprint("I am " + age + " years old")`,
    correctCode: `age = 20\nprint("I am " + str(age) + " years old")`,
    expectedOutput: 'I am 20 years old',
    explanation: 'In Python, you cannot directly concatenate strings and integers. You must convert the integer to a string first using str().',
    hints: ['Look at the print statement.', 'Can you add a string and an integer?', 'Wrap age in str().'],
    xpReward: 100, coinReward: 20, timeLimit: 300, tags: ['types', 'python']
  },
  {
    id: 'beginner-015', title: 'Range Off-by-One', description: 'We want to print numbers from 1 to 5 inclusive.', language: 'python', category: 'logic', difficulty: 'Easy', zone: 'bug-village', mode: 'bug-hunt',
    buggyCode: `for i in range(1, 5):\n    print(i)`,
    correctCode: `for i in range(1, 6):\n    print(i)`,
    expectedOutput: '1\n2\n3\n4\n5',
    explanation: 'The range(start, stop) function in Python generates numbers up to, but NOT including, the stop value.',
    hints: ['Check the second argument to range().', 'Does range include the stop number?', 'Change 5 to 6.'],
    xpReward: 100, coinReward: 20, timeLimit: 300, tags: ['loops', 'python']
  },
  {
    id: 'beginner-boss', title: 'The Village Elder', description: 'This averaging utility hides 3 real bugs: an uninitialized accumulator, an off-by-one loop bound, and integer division truncation.', language: 'c', category: 'logic', difficulty: 'Medium', isBoss: true, zone: 'bug-village', mode: 'bug-hunt',
    buggyCode: `#include <stdio.h>\nint main() {\n    int scores[] = {10, 20, 30, 50};\n    int sum;\n    for (int i = 0; i <= 4; i++) {\n        sum += scores[i];\n    }\n    double avg = sum / 4;\n    printf("Avg: %.1f\\n", avg);\n    return 0;\n}`,
    correctCode: `#include <stdio.h>\nint main() {\n    int scores[] = {10, 20, 30, 50};\n    int sum = 0;\n    for (int i = 0; i < 4; i++) {\n        sum += scores[i];\n    }\n    double avg = (double)sum / 4;\n    printf("Avg: %.1f\\n", avg);\n    return 0;\n}`,
    expectedOutput: 'Avg: 27.5',
    explanation: '1. `sum` must be initialized to 0. 2. Loop bound `i <= 4` reads past `scores[3]`; use `i < 4`. 3. `sum / 4` performs integer division (27 instead of 27.5); cast `(double)sum / 4`.',
    hints: ['What value does `sum` start with?', 'How many valid indices does `scores` have?', 'Does `sum / 4` keep the `.5` fraction?'],
    xpReward: 150, coinReward: 30, timeLimit: 600, tags: ['boss', 'c']
  },

  // =============== LOGIC FOREST (INTERMEDIATE) ===============
  {
    id: 'intermediate-001', title: 'Infinite Loop', description: 'This loop never ends. Fix the condition or update the variable.', language: 'c', category: 'logic', difficulty: 'intermediate', zone: 'logic-forest', mode: 'bug-hunt',
    buggyCode: `#include <stdio.h>\nint main() {\n    int i = 0;\n    while (i < 5) {\n        printf("%d\\n", i);\n    }\n    return 0;\n}`,
    correctCode: `#include <stdio.h>\nint main() {\n    int i = 0;\n    while (i < 5) {\n        printf("%d\\n", i);\n        i++;\n    }\n    return 0;\n}`,
    expectedOutput: '0\n1\n2\n3\n4\n',
    explanation: 'The loop condition relies on i, but i is never incremented inside the loop, creating an infinite loop.',
    hints: ['Look at what happens to i inside the loop.', 'Does i ever change?', 'Add i++; inside the loop.'],
    xpReward: 100, coinReward: 20, timeLimit: 300, tags: ['loops', 'c']
  },
  {
    id: 'intermediate-002', title: 'Wrong Loop Bounds', description: 'Trying to sum numbers from 1 to 5.', language: 'c', category: 'logic', difficulty: 'intermediate', zone: 'logic-forest', mode: 'bug-hunt',
    buggyCode: `int sum_to_five() {\n    int sum = 0;\n    for(int i = 1; i < 5; i++) {\n        sum += i;\n    }\n    return sum;\n}`,
    correctCode: `int sum_to_five() {\n    int sum = 0;\n    for(int i = 1; i <= 5; i++) {\n        sum += i;\n    }\n    return sum;\n}`,
    expectedOutput: '',
    explanation: 'The loop stops before adding 5. The condition should be <= 5 to include the number 5.',
    hints: ['Check the loop condition.', 'Should the loop run when i is 5?', 'Change < to <=.'],
    xpReward: 100, coinReward: 20, timeLimit: 300, tags: ['loops', 'c']
  },
  {
    id: 'intermediate-003', title: 'Logic Error in Conditional', description: 'A leap year is divisible by 4, but not by 100 unless divisible by 400. This logic is flawed.', language: 'c', category: 'logic', difficulty: 'intermediate', zone: 'logic-forest', mode: 'bug-hunt',
    buggyCode: `int is_leap(int year) {\n    if (year % 4 == 0 || (year % 100 != 0 && year % 400 == 0)) return 1;\n    return 0;\n}`,
    correctCode: `int is_leap(int year) {\n    if (year % 4 == 0 && (year % 100 != 0 || year % 400 == 0)) return 1;\n    return 0;\n}`,
    expectedOutput: '',
    explanation: 'The logical operators were mixed up. It must be divisible by 4 AND (not divisible by 100 OR divisible by 400).',
    hints: ['Review the leap year rules.', 'Look closely at the && and || operators.', 'Swap the || and && in the if condition.'],
    xpReward: 100, coinReward: 20, timeLimit: 300, tags: ['logic', 'c']
  },
  {
    id: 'intermediate-004', title: 'Pointer Not Dereferenced', description: 'The function should increment the value pointed to by p, but it modifies the pointer address instead.', language: 'c', category: 'logic', difficulty: 'intermediate', zone: 'logic-forest', mode: 'bug-hunt',
    buggyCode: `void increment(int *p) {\n    p++;\n}`,
    correctCode: `void increment(int *p) {\n    (*p)++;\n}`,
    expectedOutput: '',
    explanation: 'p++ advances the pointer to the next memory location. (*p)++ increments the actual value stored at that address.',
    hints: ['Are you modifying the pointer or the value it points to?', 'How do you access the value at a pointer address?', 'Use (*p)++ instead of p++.'],
    xpReward: 100, coinReward: 20, timeLimit: 300, tags: ['pointers', 'c']
  },
  {
    id: 'intermediate-005', title: 'Switch Fallthrough', description: 'This switch statement runs case 1 and case 2 when x is 1.', language: 'c', category: 'logic', difficulty: 'intermediate', zone: 'logic-forest', mode: 'bug-hunt',
    buggyCode: `#include <stdio.h>\nint main() {\n    int x = 1;\n    switch(x) {\n        case 1:\n            printf("One");\n        case 2:\n            printf("Two");\n    }\n    return 0;\n}`,
    correctCode: `#include <stdio.h>\nint main() {\n    int x = 1;\n    switch(x) {\n        case 1:\n            printf("One");\n            break;\n        case 2:\n            printf("Two");\n            break;\n    }\n    return 0;\n}`,
    expectedOutput: 'One',
    explanation: 'In C, switch cases fall through to the next case automatically unless a break statement is used.',
    hints: ['Why is case 2 executing?', 'What stops a switch case from falling through?', 'Add break; after printf("One");.'],
    xpReward: 100, coinReward: 20, timeLimit: 300, tags: ['switch', 'c']
  },
  {
    id: 'intermediate-006', title: 'Incorrect Recursion Base Case', description: 'This factorial function never stops.', language: 'c', category: 'logic', difficulty: 'intermediate', zone: 'logic-forest', mode: 'bug-hunt',
    buggyCode: `int factorial(int n) {\n    if (n == 0) return 0;\n    return n * factorial(n - 1);\n}`,
    correctCode: `int factorial(int n) {\n    if (n == 0) return 1;\n    return n * factorial(n - 1);\n}`,
    expectedOutput: '',
    explanation: 'Factorial of 0 is 1, not 0. Returning 0 makes the entire multiplication result 0.',
    hints: ['What should factorial(0) return?', 'If it returns 0, the whole result is 0.', 'Change return 0 to return 1 in the base case.'],
    xpReward: 100, coinReward: 20, timeLimit: 300, tags: ['recursion', 'c']
  },
  {
    id: 'intermediate-007', title: 'Mutable Default Arguments', description: 'In Python, default list arguments behave surprisingly.', language: 'python', category: 'logic', difficulty: 'intermediate', zone: 'logic-forest', mode: 'bug-hunt',
    buggyCode: `def add_item(item, lst=[]):\n    lst.append(item)\n    return lst\n\nprint(add_item(1))\nprint(add_item(2))`,
    correctCode: `def add_item(item, lst=None):\n    if lst is None:\n        lst = []\n    lst.append(item)\n    return lst\n\nprint(add_item(1))\nprint(add_item(2))`,
    expectedOutput: '[1]\n[2]',
    explanation: 'Default arguments are evaluated once when the function is defined. If a mutable object like a list is used, the same list is shared across calls.',
    hints: ['Notice how the list remembers previous items.', 'When are default arguments evaluated in Python?', 'Use None as the default and create a new list inside.'],
    xpReward: 100, coinReward: 20, timeLimit: 300, tags: ['functions', 'python']
  },
  {
    id: 'intermediate-008', title: 'Wrong List Slicing', description: 'We want the last 3 elements of the list.', language: 'python', category: 'logic', difficulty: 'intermediate', zone: 'logic-forest', mode: 'bug-hunt',
    buggyCode: `nums = [1, 2, 3, 4, 5]\nprint(nums[-3:0])`,
    correctCode: `nums = [1, 2, 3, 4, 5]\nprint(nums[-3:])`,
    expectedOutput: '[3, 4, 5]',
    explanation: 'Slicing ends at index 0, which is before -3, returning an empty list. To get to the end, omit the second index.',
    hints: ['Look at the slice notation [-3:0].', 'Index 0 is the start of the list. Does this slice make sense?', 'Omit the 0 to slice to the end.'],
    xpReward: 100, coinReward: 20, timeLimit: 300, tags: ['lists', 'python']
  },
  {
    id: 'intermediate-009', title: 'Loop Variable Scope', description: 'Creating functions in a loop.', language: 'python', category: 'logic', difficulty: 'intermediate', zone: 'logic-forest', mode: 'bug-hunt',
    buggyCode: `funcs = []\nfor i in range(3):\n    funcs.append(lambda: i)\nprint([f() for f in funcs])`,
    correctCode: `funcs = []\nfor i in range(3):\n    funcs.append(lambda x=i: x)\nprint([f() for f in funcs])`,
    expectedOutput: '[0, 1, 2]',
    explanation: 'Lambdas inside a loop capture the variable by reference. By the time they are called, the loop has ended and i is 2.',
    hints: ['Why are all functions returning 2?', 'The lambda captures the variable i, not its value.', 'Use a default argument like lambda x=i: x.'],
    xpReward: 100, coinReward: 20, timeLimit: 300, tags: ['lambdas', 'python']
  },
  {
    id: 'intermediate-010', title: 'Integer vs Float Division', description: 'Python 3 division works differently than Python 2, but we specifically want integer division here.', language: 'python', category: 'logic', difficulty: 'intermediate', zone: 'logic-forest', mode: 'bug-hunt',
    buggyCode: `def get_midpoint(length):\n    return length / 2\n\nprint(get_midpoint(5))`,
    correctCode: `def get_midpoint(length):\n    return length // 2\n\nprint(get_midpoint(5))`,
    expectedOutput: '2',
    explanation: 'In Python 3, / performs float division. To perform integer (floor) division, use //.',
    hints: ['Look at the division operator.', 'How do you ensure the result is an integer in Python 3?', 'Change / to //.'],
    xpReward: 100, coinReward: 20, timeLimit: 300, tags: ['operators', 'python']
  },
  {
    id: 'intermediate-011', title: 'Return Inside Loop', description: 'This function should check if any number is even, but it only checks the first one.', language: 'python', category: 'logic', difficulty: 'intermediate', zone: 'logic-forest', mode: 'bug-hunt',
    buggyCode: `def has_even(nums):\n    for n in nums:\n        if n % 2 == 0:\n            return True\n        else:\n            return False\n\nprint(has_even([1, 2, 3]))`,
    correctCode: `def has_even(nums):\n    for n in nums:\n        if n % 2 == 0:\n            return True\n    return False\n\nprint(has_even([1, 2, 3]))`,
    expectedOutput: 'True',
    explanation: 'The else block returns False immediately on the first odd number, terminating the loop early.',
    hints: ['What happens on the first iteration if the number is odd?', 'Should the function return False immediately, or check all numbers first?', 'Move the return False outside the loop.'],
    xpReward: 100, coinReward: 20, timeLimit: 300, tags: ['loops', 'python']
  },
  {
    id: 'intermediate-012', title: 'Operator Precedence', description: 'We want to check if character c is a digit.', language: 'c', category: 'logic', difficulty: 'intermediate', zone: 'logic-forest', mode: 'bug-hunt',
    buggyCode: `int is_digit(char c) {\n    if (c >= '0' || c <= '9') return 1;\n    return 0;\n}`,
    correctCode: `int is_digit(char c) {\n    if (c >= '0' && c <= '9') return 1;\n    return 0;\n}`,
    expectedOutput: '',
    explanation: 'Using || means any character will return true (if it\'s below \'9\' OR above \'0\'). You need && to ensure it is BETWEEN \'0\' and \'9\'.',
    hints: ['Think about the logic: OR vs AND.', 'A character like \'A\' is >= \'0\'. Does it return 1?', 'Change || to &&.'],
    xpReward: 100, coinReward: 20, timeLimit: 300, tags: ['logic', 'c']
  },
  {
    id: 'intermediate-013', title: 'Function returning wrong value', description: 'This C function should return the maximum of two numbers.', language: 'c', category: 'logic', difficulty: 'intermediate', zone: 'logic-forest', mode: 'bug-hunt',
    buggyCode: `int max(int a, int b) {\n    if (a > b)\n        return b;\n    else\n        return a;\n}`,
    correctCode: `int max(int a, int b) {\n    if (a > b)\n        return a;\n    else\n        return b;\n}`,
    expectedOutput: '',
    explanation: 'The logic is reversed. It returns b when a is greater, making it a minimum function instead of maximum.',
    hints: ['Trace the logic with a=5, b=3.', 'What does it return when a > b?', 'Swap return a and return b.'],
    xpReward: 100, coinReward: 20, timeLimit: 300, tags: ['logic', 'c']
  },
  {
    id: 'intermediate-014', title: 'Dictionary Access', description: 'Trying to get a value that might not exist.', language: 'python', category: 'logic', difficulty: 'intermediate', zone: 'logic-forest', mode: 'bug-hunt',
    buggyCode: `d = {'a': 1}\nval = d['b']\nprint(val)`,
    correctCode: `d = {'a': 1}\nval = d.get('b', None)\nprint(val)`,
    expectedOutput: 'None',
    explanation: 'Directly accessing a missing key in a dictionary raises a KeyError. Using .get() allows providing a default fallback.',
    hints: ['What happens when you access a missing key?', 'How can you safely retrieve a dictionary value?', 'Use d.get("b", None).'],
    xpReward: 100, coinReward: 20, timeLimit: 300, tags: ['dictionaries', 'python']
  },
  {
    id: 'intermediate-015', title: 'Incorrect Boolean Logic', description: 'Checking if a list is empty.', language: 'python', category: 'logic', difficulty: 'intermediate', zone: 'logic-forest', mode: 'bug-hunt',
    buggyCode: `nums = []\nif nums == False:\n    print("Empty")`,
    correctCode: `nums = []\nif not nums:\n    print("Empty")`,
    expectedOutput: 'Empty',
    explanation: 'An empty list is truthy/falsy, but it is not strictly equal to the boolean False. Use `if not nums:` to check for emptiness.',
    hints: ['Is an empty list the same as the boolean False?', 'How do you check if a list is empty pythonically?', 'Use "if not nums:".'],
    xpReward: 100, coinReward: 20, timeLimit: 300, tags: ['booleans', 'python']
  },
  {
    id: 'intermediate-boss', title: 'The Forest Guardian', description: 'This prime sieve skips square roots and treats 1 as prime. Fix both logic defects.', language: 'python', category: 'logic', difficulty: 'Medium', isBoss: true, zone: 'logic-forest', mode: 'bug-hunt',
    buggyCode: `def get_primes(n):\n    primes = []\n    for i in range(1, n):\n        is_prime = True\n        for j in range(2, int(i ** 0.5)):\n            if i % j == 0:\n                is_prime = False\n                break\n        if is_prime:\n            primes.append(i)\n    return primes\n\nprint(get_primes(10))`,
    correctCode: `def get_primes(n):\n    primes = []\n    for i in range(2, n):\n        is_prime = True\n        for j in range(2, int(i ** 0.5) + 1):\n            if i % j == 0:\n                is_prime = False\n                break\n        if is_prime:\n            primes.append(i)\n    return primes\n\nprint(get_primes(10))`,
    expectedOutput: '[2, 3, 5, 7]',
    explanation: '1. 1 is not prime, so the outer loop must start at 2. 2. `range(2, int(i ** 0.5))` stops before `sqrt(i)`, causing perfect squares like 4 and 9 to pass as prime. Use `int(i ** 0.5) + 1`.',
    hints: ['Is 1 considered a prime number?', 'What does `get_primes(10)` return for 4 and 9?', 'Start outer loop at 2 and add `+ 1` to the inner range upper bound.'],
    xpReward: 150, coinReward: 30, timeLimit: 600, tags: ['boss', 'python']
  },

  // =============== RUNTIME FACTORY (ADVANCED) ===============
  {
    id: 'advanced-001', title: 'Segfault from Null Pointer', description: 'This C program crashes because of an invalid memory access.', language: 'c', category: 'memory', difficulty: 'advanced', zone: 'runtime-factory', mode: 'bug-hunt',
    buggyCode: `#include <stdio.h>\nint main() {\n    int *ptr = NULL;\n    printf("%d", *ptr);\n    return 0;\n}`,
    correctCode: `#include <stdio.h>\nint main() {\n    int val = 42;\n    int *ptr = &val;\n    printf("%d", *ptr);\n    return 0;\n}`,
    expectedOutput: '42',
    explanation: 'Dereferencing a NULL pointer causes a segmentation fault. You must point it to a valid memory address before dereferencing.',
    hints: ['Where is ptr pointing?', 'What happens when you dereference NULL?', 'Point ptr to a valid integer variable.'],
    xpReward: 200, coinReward: 40, timeLimit: 300, tags: ['pointers', 'memory', 'c']
  },
  {
    id: 'advanced-002', title: 'Buffer Overflow', description: 'Writing past the end of an array.', language: 'c', category: 'memory', difficulty: 'advanced', zone: 'runtime-factory', mode: 'bug-hunt',
    buggyCode: `#include <string.h>\n#include <stdio.h>\nint main() {\n    char buffer[5];\n    strcpy(buffer, "Hello World");\n    printf("%s", buffer);\n    return 0;\n}`,
    correctCode: `#include <string.h>\n#include <stdio.h>\nint main() {\n    char buffer[15];\n    strcpy(buffer, "Hello World");\n    printf("%s", buffer);\n    return 0;\n}`,
    expectedOutput: 'Hello World',
    explanation: 'strcpy does not check buffer limits. Copying a 11-char string into a 5-char buffer causes a buffer overflow.',
    hints: ['How large is the buffer?', 'How long is "Hello World"?', 'Increase the size of buffer to at least 12.'],
    xpReward: 200, coinReward: 40, timeLimit: 300, tags: ['memory', 'c']
  },
  {
    id: 'advanced-003', title: 'Leak on Early Error Return', description: 'When validation fails early, the heap buffer is leaked before returning an error code.', language: 'c', category: 'memory', difficulty: 'Hard', zone: 'runtime-factory', mode: 'bug-hunt',
    buggyCode: `#include <stdlib.h>\nint process_packet(int len) {\n    char *buf = malloc(256);\n    if (!buf) return -1;\n    if (len <= 0 || len > 256) return -1;\n    free(buf);\n    return 0;\n}`,
    correctCode: `#include <stdlib.h>\nint process_packet(int len) {\n    char *buf = malloc(256);\n    if (!buf) return -1;\n    if (len <= 0 || len > 256) {\n        free(buf);\n        return -1;\n    }\n    free(buf);\n    return 0;\n}`,
    expectedOutput: '',
    explanation: 'Returning `-1` on invalid `len` after `malloc` skips `free(buf)`, leaking 256 bytes on every rejected packet. Free `buf` on the error path (or validate `len` before allocating).',
    hints: ['Trace what happens when `len <= 0`.', 'Is `buf` freed before the second `return -1;`?', 'Free `buf` inside the `if (len <= 0 || len > 256)` branch before returning.'],
    xpReward: 250, coinReward: 50, timeLimit: 300, tags: ['memory', 'c']
  },
  {
    id: 'advanced-004', title: 'Dangling Pointer', description: 'Returning a pointer to a local variable.', language: 'c', category: 'memory', difficulty: 'advanced', zone: 'runtime-factory', mode: 'bug-hunt',
    buggyCode: `int* get_val() {\n    int x = 10;\n    return &x;\n}`,
    correctCode: `int* get_val() {\n    int *x = malloc(sizeof(int));\n    *x = 10;\n    return x;\n}`,
    expectedOutput: '',
    explanation: 'Local variables are destroyed when the function returns. Returning their address creates a dangling pointer. Use dynamic allocation (malloc).',
    hints: ['Where is x stored in memory?', 'What happens to the stack frame when the function returns?', 'Use malloc to allocate memory on the heap instead.'],
    xpReward: 200, coinReward: 40, timeLimit: 300, tags: ['pointers', 'c']
  },
  {
    id: 'advanced-005', title: 'Use After Free', description: 'Accessing memory after it has been freed.', language: 'c', category: 'memory', difficulty: 'advanced', zone: 'runtime-factory', mode: 'bug-hunt',
    buggyCode: `#include <stdlib.h>\n#include <stdio.h>\nint main() {\n    int *p = malloc(sizeof(int));\n    *p = 10;\n    free(p);\n    printf("%d", *p);\n    return 0;\n}`,
    correctCode: `#include <stdlib.h>\n#include <stdio.h>\nint main() {\n    int *p = malloc(sizeof(int));\n    *p = 10;\n    printf("%d", *p);\n    free(p);\n    return 0;\n}`,
    expectedOutput: '10',
    explanation: 'Once memory is freed, accessing it leads to undefined behavior. Move the free call after the last use.',
    hints: ['Look at the order of free and printf.', 'Can you access p after freeing it?', 'Move free(p) below printf.'],
    xpReward: 200, coinReward: 40, timeLimit: 300, tags: ['memory', 'c']
  },
  {
    id: 'advanced-006', title: 'Stack Overflow', description: 'Infinite recursion causes a stack overflow.', language: 'c', category: 'memory', difficulty: 'advanced', zone: 'runtime-factory', mode: 'bug-hunt',
    buggyCode: `void recurse() {\n    recurse();\n}`,
    correctCode: `void recurse(int n) {\n    if (n <= 0) return;\n    recurse(n - 1);\n}`,
    expectedOutput: '',
    explanation: 'Without a base case, recursion consumes stack memory endlessly until the program crashes.',
    hints: ['Does this function ever stop calling itself?', 'Add a base case and a decrementing parameter.'],
    xpReward: 200, coinReward: 40, timeLimit: 300, tags: ['recursion', 'c']
  },
  {
    id: 'advanced-007', title: 'TypeError in Python', description: 'Trying to add incompatible types.', language: 'python', category: 'runtime', difficulty: 'advanced', zone: 'runtime-factory', mode: 'bug-hunt',
    buggyCode: `total = sum([1, 2, "3"])`,
    correctCode: `total = sum([1, 2, int("3")])`,
    expectedOutput: '',
    explanation: 'Python cannot implicitly add strings and integers. You must explicitly cast the string to an int.',
    hints: ['Look at the types inside the list.', 'Can you add an integer and a string in Python?', 'Convert "3" to an int.'],
    xpReward: 200, coinReward: 40, timeLimit: 300, tags: ['types', 'python']
  },
  {
    id: 'advanced-008', title: 'IndexError', description: 'Looping too far into the list.', language: 'python', category: 'runtime', difficulty: 'advanced', zone: 'runtime-factory', mode: 'bug-hunt',
    buggyCode: `lst = [1, 2, 3]\nfor i in range(4):\n    print(lst[i])`,
    correctCode: `lst = [1, 2, 3]\nfor i in range(len(lst)):\n    print(lst[i])`,
    expectedOutput: '1\n2\n3',
    explanation: 'Attempting to access index 3 in a list of length 3 throws an IndexError. Use range(len(lst)) or iterate directly.',
    hints: ['How many items are in the list?', 'What does range(4) produce?', 'Use len(lst) instead of 4.'],
    xpReward: 200, coinReward: 40, timeLimit: 300, tags: ['lists', 'python']
  },
  {
    id: 'advanced-009', title: 'KeyError', description: 'Accessing missing dict key without protection.', language: 'python', category: 'runtime', difficulty: 'advanced', zone: 'runtime-factory', mode: 'bug-hunt',
    buggyCode: `counts = {'a': 1}\ncounts['b'] += 1`,
    correctCode: `counts = {'a': 1}\ncounts['b'] = counts.get('b', 0) + 1`,
    expectedOutput: '',
    explanation: '`counts[\'b\'] += 1` tries to read \'b\' before writing. If \'b\' isn\'t there, it raises KeyError.',
    hints: ['Is "b" in the dictionary?', 'How do you initialize a missing key?', 'Use .get() to provide a default value of 0.'],
    xpReward: 200, coinReward: 40, timeLimit: 300, tags: ['dictionaries', 'python']
  },
  {
    id: 'advanced-010', title: 'Infinite Recursion Python', description: 'Python has a recursion limit.', language: 'python', category: 'runtime', difficulty: 'advanced', zone: 'runtime-factory', mode: 'bug-hunt',
    buggyCode: `def fib(n):\n    return fib(n-1) + fib(n-2)`,
    correctCode: `def fib(n):\n    if n <= 1: return n\n    return fib(n-1) + fib(n-2)`,
    expectedOutput: '',
    explanation: 'Missing base case means this will hit Python\'s maximum recursion depth and throw RecursionError.',
    hints: ['When should the recursion stop?', 'What are the first Fibonacci numbers?', 'Add "if n <= 1: return n" at the top.'],
    xpReward: 200, coinReward: 40, timeLimit: 300, tags: ['recursion', 'python']
  },
  {
    id: 'advanced-boss', title: 'The Factory Overseer', description: 'A program plagued with memory issues. Fix them all.', language: 'c', category: 'memory', difficulty: 'boss', zone: 'runtime-factory', mode: 'bug-hunt',
    buggyCode: `#include <stdlib.h>\n#include <string.h>\nint main() {\n    char *str = malloc(5);\n    strcpy(str, "Hello World");\n    free(str);\n    free(str);\n    return 0;\n}`,
    correctCode: `#include <stdlib.h>\n#include <string.h>\nint main() {\n    char *str = malloc(12);\n    strcpy(str, "Hello World");\n    free(str);\n    return 0;\n}`,
    expectedOutput: '',
    explanation: 'Buffer overflow (malloc too small for "Hello World") and a Double Free (free called twice on same pointer).',
    hints: ['Check the size of the malloc.', 'Look at the number of free() calls.', 'Increase malloc size and remove the second free().'],
    xpReward: 500, coinReward: 100, timeLimit: 600, tags: ['boss', 'c']
  },

  // =============== MEMORY GRAVEYARD (DSA) ===============
  {
    id: 'dsa-001', title: 'Binary Search Off-by-One', description: 'This binary search might loop forever.', language: 'python', category: 'dsa', difficulty: 'advanced', zone: 'memory-graveyard', mode: 'bug-hunt',
    buggyCode: `def binary_search(arr, target):\n    low, high = 0, len(arr) - 1\n    while low <= high:\n        mid = (low + high) // 2\n        if arr[mid] == target: return mid\n        elif arr[mid] < target: low = mid\n        else: high = mid\n    return -1`,
    correctCode: `def binary_search(arr, target):\n    low, high = 0, len(arr) - 1\n    while low <= high:\n        mid = (low + high) // 2\n        if arr[mid] == target: return mid\n        elif arr[mid] < target: low = mid + 1\n        else: high = mid - 1\n    return -1`,
    expectedOutput: '',
    explanation: 'Setting low = mid or high = mid can cause infinite loops when low and high are adjacent. Always use mid + 1 or mid - 1.',
    hints: ['What happens if low and high are adjacent?', 'How do you eliminate the middle element from the search space?', 'Change to low = mid + 1 and high = mid - 1.'],
    xpReward: 200, coinReward: 40, timeLimit: 300, tags: ['algorithms', 'python']
  },
  {
    id: 'dsa-002', title: 'Bubble Sort Wrong Swap', description: 'Trying to swap elements in C.', language: 'c', category: 'dsa', difficulty: 'advanced', zone: 'memory-graveyard', mode: 'bug-hunt',
    buggyCode: `void swap(int a, int b) {\n    int temp = a;\n    a = b;\n    b = temp;\n}`,
    correctCode: `void swap(int *a, int *b) {\n    int temp = *a;\n    *a = *b;\n    *b = temp;\n}`,
    expectedOutput: '',
    explanation: 'C passes arguments by value. Swapping integers directly inside the function doesn\'t affect the originals. Pass pointers instead.',
    hints: ['Are a and b copies or references?', 'How do you modify the original variables in C?', 'Use pointers int *a and int *b.'],
    xpReward: 200, coinReward: 40, timeLimit: 300, tags: ['sorting', 'c']
  },
  {
    id: 'dsa-003', title: 'Linked List Losing Nodes', description: 'Deleting a node without preserving the rest of the list.', language: 'c', category: 'dsa', difficulty: 'advanced', zone: 'memory-graveyard', mode: 'bug-hunt',
    buggyCode: `void delete_next(Node* current) {\n    free(current->next);\n    current->next = current->next->next;\n}`,
    correctCode: `void delete_next(Node* current) {\n    Node* temp = current->next;\n    current->next = temp->next;\n    free(temp);\n}`,
    expectedOutput: '',
    explanation: 'If you free current->next first, you can\'t read current->next->next. You must save the pointer, update the link, then free.',
    hints: ['What happens when you free memory?', 'Can you access a pointer after it is freed?', 'Save current->next to a temporary variable first.'],
    xpReward: 200, coinReward: 40, timeLimit: 300, tags: ['linked-lists', 'c']
  },
  {
    id: 'dsa-004', title: 'Stack Overflow / Underflow', description: 'Popping from an empty stack.', language: 'python', category: 'dsa', difficulty: 'advanced', zone: 'memory-graveyard', mode: 'bug-hunt',
    buggyCode: `class Stack:\n    def __init__(self): self.items = []\n    def pop(self): return self.items.pop()`,
    correctCode: `class Stack:\n    def __init__(self): self.items = []\n    def pop(self):\n        if not self.items: return None\n        return self.items.pop()`,
    expectedOutput: '',
    explanation: 'Popping an empty list raises an IndexError. A robust Stack implementation should check if it\'s empty first.',
    hints: ['What happens if self.items is empty?', 'Add a check to prevent IndexError.', 'Return None if the stack is empty.'],
    xpReward: 200, coinReward: 40, timeLimit: 300, tags: ['stacks', 'python']
  },
  {
    id: 'dsa-005', title: 'Queue Circular Buffer Wrap', description: 'Index wrapping logic is flawed.', language: 'c', category: 'dsa', difficulty: 'advanced', zone: 'memory-graveyard', mode: 'bug-hunt',
    buggyCode: `void enqueue(int val) {\n    queue[tail] = val;\n    tail = tail + 1;\n    if (tail == MAX_SIZE) tail = 1;\n}`,
    correctCode: `void enqueue(int val) {\n    queue[tail] = val;\n    tail = (tail + 1) % MAX_SIZE;\n}`,
    expectedOutput: '',
    explanation: 'Indices in C are 0-based. Wrapping around should reset to 0, not 1. Using modulo % MAX_SIZE is the standard way to wrap.',
    hints: ['What index does C arrays start at?', 'Should tail wrap back to 1 or 0?', 'Use the modulo operator %.'],
    xpReward: 200, coinReward: 40, timeLimit: 300, tags: ['queues', 'c']
  },
  {
    id: 'dsa-006', title: 'Merge Sort Wrong Merge', description: 'Combining sorted arrays incorrectly.', language: 'python', category: 'dsa', difficulty: 'advanced', zone: 'memory-graveyard', mode: 'bug-hunt',
    buggyCode: `def merge(left, right):\n    res = []\n    while left and right:\n        if left[0] < right[0]: res.append(left.pop())\n        else: res.append(right.pop())\n    return res + left + right`,
    correctCode: `def merge(left, right):\n    res = []\n    while left and right:\n        if left[0] < right[0]: res.append(left.pop(0))\n        else: res.append(right.pop(0))\n    return res + left + right`,
    expectedOutput: '',
    explanation: 'pop() removes from the END of the list. We need to compare and remove from the START (index 0) using pop(0).',
    hints: ['Which element does pop() remove by default?', 'Where are we comparing elements?', 'Change pop() to pop(0).'],
    xpReward: 200, coinReward: 40, timeLimit: 300, tags: ['sorting', 'python']
  },
  {
    id: 'dsa-007', title: 'Tree Traversal Order', description: 'This should be an in-order traversal.', language: 'python', category: 'dsa', difficulty: 'advanced', zone: 'memory-graveyard', mode: 'bug-hunt',
    buggyCode: `def inorder(node):\n    if node:\n        print(node.val)\n        inorder(node.left)\n        inorder(node.right)`,
    correctCode: `def inorder(node):\n    if node:\n        inorder(node.left)\n        print(node.val)\n        inorder(node.right)`,
    expectedOutput: '',
    explanation: 'In-order traversal is Left -> Root -> Right. The buggy code does Pre-order (Root -> Left -> Right).',
    hints: ['What does "in-order" mean regarding the root node?', 'Move the print statement.', 'Place print(node.val) between the two recursive calls.'],
    xpReward: 200, coinReward: 40, timeLimit: 300, tags: ['trees', 'python']
  },
  {
    id: 'dsa-008', title: 'Hash Collision Handling', description: 'Linear probing goes wrong.', language: 'python', category: 'dsa', difficulty: 'advanced', zone: 'memory-graveyard', mode: 'bug-hunt',
    buggyCode: `def insert(table, key):\n    idx = hash(key) % len(table)\n    while table[idx] is not None:\n        idx = idx + 1\n    table[idx] = key`,
    correctCode: `def insert(table, key):\n    idx = hash(key) % len(table)\n    while table[idx] is not None:\n        idx = (idx + 1) % len(table)\n    table[idx] = key`,
    expectedOutput: '',
    explanation: 'If `idx + 1` goes past the end of the array, it causes an IndexError. It must wrap around using modulo.',
    hints: ['What happens if idx reaches the end of the table?', 'How do you wrap around to the beginning?', 'Use modulo len(table).'],
    xpReward: 200, coinReward: 40, timeLimit: 300, tags: ['hash-tables', 'python']
  },
  {
    id: 'dsa-009', title: 'Array Rotation Bug', description: 'Rotating an array right by 1 step.', language: 'python', category: 'dsa', difficulty: 'advanced', zone: 'memory-graveyard', mode: 'bug-hunt',
    buggyCode: `def rotate(arr):\n    last = arr[-1]\n    for i in range(1, len(arr)):\n        arr[i] = arr[i-1]\n    arr[0] = last\n    return arr`,
    correctCode: `def rotate(arr):\n    last = arr[-1]\n    for i in range(len(arr)-1, 0, -1):\n        arr[i] = arr[i-1]\n    arr[0] = last\n    return arr`,
    expectedOutput: '',
    explanation: 'Iterating left-to-right overwrites elements before they can be moved. You must iterate backwards.',
    hints: ['Trace the loop. What happens to arr[1] then arr[2]?', 'You are overwriting values too early.', 'Loop backwards from the end.'],
    xpReward: 200, coinReward: 40, timeLimit: 300, tags: ['arrays', 'python']
  },
  {
    id: 'dsa-010', title: 'Heap Property Violation', description: 'Sifting up a min-heap.', language: 'python', category: 'dsa', difficulty: 'advanced', zone: 'memory-graveyard', mode: 'bug-hunt',
    buggyCode: `def sift_up(heap, i):\n    parent = (i - 1) // 2\n    while i > 0 and heap[i] > heap[parent]:\n        heap[i], heap[parent] = heap[parent], heap[i]\n        i = parent\n        parent = (i - 1) // 2`,
    correctCode: `def sift_up(heap, i):\n    parent = (i - 1) // 2\n    while i > 0 and heap[i] < heap[parent]:\n        heap[i], heap[parent] = heap[parent], heap[i]\n        i = parent\n        parent = (i - 1) // 2`,
    expectedOutput: '',
    explanation: 'In a MIN-heap, the child must be SMALLER than the parent to sift up. The buggy code uses > which creates a max-heap.',
    hints: ['What is the rule for a Min-Heap?', 'Should the parent be smaller or larger?', 'Change > to < in the while condition.'],
    xpReward: 200, coinReward: 40, timeLimit: 300, tags: ['heaps', 'python']
  },
  {
    id: 'dsa-boss', title: 'The Graveyard Keeper', description: 'A broken QuickSort implementation. Fix the partitioning logic.', language: 'python', category: 'dsa', difficulty: 'boss', zone: 'memory-graveyard', mode: 'bug-hunt',
    buggyCode: `def quicksort(arr):\n    if len(arr) <= 1: return arr\n    pivot = arr[0]\n    left = [x for x in arr if x < pivot]\n    right = [x for x in arr if x > pivot]\n    return quicksort(left) + [pivot] + quicksort(right)`,
    correctCode: `def quicksort(arr):\n    if len(arr) <= 1: return arr\n    pivot = arr[0]\n    left = [x for x in arr[1:] if x <= pivot]\n    right = [x for x in arr[1:] if x > pivot]\n    return quicksort(left) + [pivot] + quicksort(right)`,
    expectedOutput: '',
    explanation: 'The buggy code compares all elements including the pivot against itself, and drops elements equal to the pivot.',
    hints: ['What happens if there are duplicate numbers?', 'Is the pivot itself being included in left or right?', 'Slice arr[1:] and use <=.'],
    xpReward: 500, coinReward: 100, timeLimit: 600, tags: ['boss', 'sorting', 'python']
  },

  // =============== ALGORITHM ARENA (DSA ADVANCED) ===============
  {
    id: 'algo-001', title: 'BFS Visited Check', description: 'Graph search getting stuck.', language: 'python', category: 'dsa', difficulty: 'advanced', zone: 'algorithm-arena', mode: 'bug-hunt',
    buggyCode: `def bfs(graph, start):\n    queue, visited = [start], set()\n    while queue:\n        node = queue.pop(0)\n        visited.add(node)\n        for neighbor in graph[node]:\n            if neighbor not in visited:\n                queue.append(neighbor)`,
    correctCode: `def bfs(graph, start):\n    queue, visited = [start], {start}\n    while queue:\n        node = queue.pop(0)\n        for neighbor in graph[node]:\n            if neighbor not in visited:\n                visited.add(neighbor)\n                queue.append(neighbor)`,
    expectedOutput: '',
    explanation: 'Adding to visited AFTER popping allows multiple copies of the same node to enter the queue, wasting memory and time. Mark visited BEFORE enqueueing.',
    hints: ['When should a node be marked as visited?', 'What happens if a node is enqueued multiple times before being popped?', 'Add to visited when appending to queue.'],
    xpReward: 200, coinReward: 40, timeLimit: 300, tags: ['graphs', 'python']
  },
  {
    id: 'algo-002', title: 'DP Base Case', description: 'Fibonacci with memoization.', language: 'python', category: 'dsa', difficulty: 'advanced', zone: 'algorithm-arena', mode: 'bug-hunt',
    buggyCode: `def fib(n, memo={}):\n    if n in memo: return memo[n]\n    if n == 1 or n == 2: return 1\n    memo[n] = fib(n-1) + fib(n-2)\n    return memo[n]`,
    correctCode: `def fib(n, memo=None):\n    if memo is None: memo = {}\n    if n in memo: return memo[n]\n    if n == 0: return 0\n    if n == 1: return 1\n    memo[n] = fib(n-1, memo) + fib(n-2, memo)\n    return memo[n]`,
    expectedOutput: '',
    explanation: 'Mutable default argument `memo={}` causes state to persist across unrelated function calls. Also missed base case 0 and failed to pass memo in recursive calls.',
    hints: ['Does memo persist across different top-level calls?', 'Are you passing memo down recursively?', 'Use memo=None and pass it in recursive calls.'],
    xpReward: 200, coinReward: 40, timeLimit: 300, tags: ['dp', 'python']
  },
  {
    id: 'algo-003', title: 'Cycle Detection', description: 'Detecting cycles in a directed graph.', language: 'python', category: 'dsa', difficulty: 'advanced', zone: 'algorithm-arena', mode: 'bug-hunt',
    buggyCode: `def has_cycle(graph):\n    visited = set()\n    def dfs(node):\n        if node in visited: return True\n        visited.add(node)\n        for n in graph[node]:\n            if dfs(n): return True\n        return False\n    for n in graph: \n        if dfs(n): return True\n    return False`,
    correctCode: `def has_cycle(graph):\n    visited = set()\n    path = set()\n    def dfs(node):\n        if node in path: return True\n        if node in visited: return False\n        visited.add(node)\n        path.add(node)\n        for n in graph[node]:\n            if dfs(n): return True\n        path.remove(node)\n        return False\n    for n in graph:\n        if dfs(n): return True\n    return False`,
    expectedOutput: '',
    explanation: 'A simple visited set cannot distinguish between a cross-edge and a back-edge in directed graphs. You need an active recursion stack (path) set.',
    hints: ['Does hitting a previously visited node mean there is a cycle?', 'What if it\'s just a different path to the same node?', 'Use a "path" set to track the current DFS branch.'],
    xpReward: 200, coinReward: 40, timeLimit: 300, tags: ['graphs', 'python']
  },
  {
    id: 'algo-004', title: 'Two-Pointer Off-by-One', description: 'Finding a pair that sums to target in a sorted array.', language: 'python', category: 'dsa', difficulty: 'advanced', zone: 'algorithm-arena', mode: 'bug-hunt',
    buggyCode: `def two_sum(arr, target):\n    l, r = 0, len(arr)\n    while l < r:\n        s = arr[l] + arr[r]\n        if s == target: return True\n        elif s < target: l += 1\n        else: r -= 1\n    return False`,
    correctCode: `def two_sum(arr, target):\n    l, r = 0, len(arr) - 1\n    while l < r:\n        s = arr[l] + arr[r]\n        if s == target: return True\n        elif s < target: l += 1\n        else: r -= 1\n    return False`,
    expectedOutput: '',
    explanation: 'Initial right pointer `r` is set to len(arr), which is out of bounds. It must be len(arr) - 1.',
    hints: ['Check the initial value of r.', 'What happens when you access arr[len(arr)]?', 'Change r = len(arr) - 1.'],
    xpReward: 200, coinReward: 40, timeLimit: 300, tags: ['two-pointer', 'python']
  },
  {
    id: 'algo-005', title: 'Priority Queue Bug', description: 'Tuple comparison in Python.', language: 'python', category: 'dsa', difficulty: 'advanced', zone: 'algorithm-arena', mode: 'bug-hunt',
    buggyCode: `import heapq\nclass Task:\n    def __init__(self, name): self.name = name\nq = []\nheapq.heappush(q, (1, Task("A")))\nheapq.heappush(q, (1, Task("B")))`,
    correctCode: `import heapq\nclass Task:\n    def __init__(self, name): self.name = name\n    def __lt__(self, other): return self.name < other.name\nq = []\nheapq.heappush(q, (1, Task("A")))\nheapq.heappush(q, (1, Task("B")))`,
    expectedOutput: '',
    explanation: 'When tuple priorities are equal (1 == 1), heapq tries to compare the Task objects, which causes a TypeError unless __lt__ is defined.',
    hints: ['What happens when two tuples have the same first element?', 'Can Python compare two Task objects by default?', 'Implement __lt__ in the Task class.'],
    xpReward: 200, coinReward: 40, timeLimit: 300, tags: ['heaps', 'python']
  },

  // =============== KERNEL FORTRESS (OS-THEMED) ===============
  {
    id: 'kernel-001', title: 'CPU Scheduling', description: 'Highest Priority First (lower number = higher priority).', language: 'python', category: 'os', difficulty: 'advanced', zone: 'kernel-fortress', mode: 'bug-hunt',
    buggyCode: `def get_next_process(processes):\n    # processes = [(pid, priority)]\n    return max(processes, key=lambda x: x[1])`,
    correctCode: `def get_next_process(processes):\n    # processes = [(pid, priority)]\n    return min(processes, key=lambda x: x[1])`,
    expectedOutput: '',
    explanation: 'In many OS models (like UNIX), a lower priority value means higher actual priority. Using max() picks the lowest priority task.',
    hints: ['Read the description: lower number = higher priority.', 'Which function finds the smallest value?', 'Use min() instead of max().'],
    xpReward: 200, coinReward: 40, timeLimit: 300, tags: ['os', 'scheduling', 'python']
  },
  {
    id: 'kernel-002', title: 'Deadlock Waiting', description: 'Two threads acquire locks in different orders.', language: 'python', category: 'os', difficulty: 'advanced', zone: 'kernel-fortress', mode: 'bug-hunt',
    buggyCode: `def thread_a(lock1, lock2):\n    with lock1:\n        with lock2:\n            print("A")\n\ndef thread_b(lock1, lock2):\n    with lock2:\n        with lock1:\n            print("B")`,
    correctCode: `def thread_a(lock1, lock2):\n    with lock1:\n        with lock2:\n            print("A")\n\ndef thread_b(lock1, lock2):\n    with lock1:\n        with lock2:\n            print("B")`,
    expectedOutput: '',
    explanation: 'Acquiring locks in a different order causes deadlocks. Always acquire locks in a consistent, global order.',
    hints: ['What happens if A holds lock1 and B holds lock2?', 'How do you prevent circular wait?', 'Make thread_b acquire lock1 then lock2.'],
    xpReward: 200, coinReward: 40, timeLimit: 300, tags: ['os', 'concurrency', 'python']
  },
  {
    id: 'kernel-003', title: 'Page Replacement FIFO', description: 'Implementing a FIFO cache.', language: 'python', category: 'os', difficulty: 'advanced', zone: 'kernel-fortress', mode: 'bug-hunt',
    buggyCode: `class FIFO:\n    def __init__(self, capacity):\n        self.cap, self.cache = capacity, []\n    def add(self, page):\n        if len(self.cache) >= self.cap:\n            self.cache.pop(0)\n        self.cache.insert(0, page)`,
    correctCode: `class FIFO:\n    def __init__(self, capacity):\n        self.cap, self.cache = capacity, []\n    def add(self, page):\n        if len(self.cache) >= self.cap:\n            self.cache.pop()\n        self.cache.insert(0, page)`,
    expectedOutput: '',
    explanation: 'Inserting at 0 means the newest item is at 0. The oldest item is at the end. Popping(0) removes the NEWEST item, which makes it LIFO, not FIFO.',
    hints: ['Where are new items added?', 'Where are the oldest items located?', 'Use pop() to remove the last item.'],
    xpReward: 200, coinReward: 40, timeLimit: 300, tags: ['os', 'memory', 'python']
  },
  {
    id: 'kernel-004', title: 'Process Fork', description: 'Checking process IDs in C.', language: 'c', category: 'os', difficulty: 'advanced', zone: 'kernel-fortress', mode: 'bug-hunt',
    buggyCode: `pid_t pid = fork();\nif (pid > 0) {\n    printf("I am child");\n} else {\n    printf("I am parent");\n}`,
    correctCode: `pid_t pid = fork();\nif (pid == 0) {\n    printf("I am child");\n} else {\n    printf("I am parent");\n}`,
    expectedOutput: '',
    explanation: 'fork() returns 0 to the child process and the child\'s PID (>0) to the parent process.',
    hints: ['What does fork() return to the child?', 'What does it return to the parent?', 'Child gets 0, parent gets PID > 0.'],
    xpReward: 200, coinReward: 40, timeLimit: 300, tags: ['os', 'processes', 'c']
  },
  {
    id: 'kernel-005', title: 'Memory Fragmentation', description: 'Finding the best fit block.', language: 'python', category: 'os', difficulty: 'advanced', zone: 'kernel-fortress', mode: 'bug-hunt',
    buggyCode: `def best_fit(blocks, req_size):\n    best_idx = -1\n    for i, b in enumerate(blocks):\n        if b >= req_size:\n            if best_idx == -1 or b > blocks[best_idx]:\n                best_idx = i\n    return best_idx`,
    correctCode: `def best_fit(blocks, req_size):\n    best_idx = -1\n    for i, b in enumerate(blocks):\n        if b >= req_size:\n            if best_idx == -1 or b < blocks[best_idx]:\n                best_idx = i\n    return best_idx`,
    expectedOutput: '',
    explanation: 'Best fit looks for the SMALLEST block that is large enough. The buggy code looks for the LARGEST block (Worst Fit).',
    hints: ['What is the definition of Best Fit?', 'Should the block be as small as possible or as large as possible?', 'Change b > blocks[best_idx] to b < blocks[best_idx].'],
    xpReward: 200, coinReward: 40, timeLimit: 300, tags: ['os', 'memory', 'python']
  },
  {
    id: 'kernel-006', title: 'Spinlock Race Condition', description: 'Atomic Test-and-Set spinlock implementation bug.', language: 'c', category: 'os', difficulty: 'boss', zone: 'kernel-fortress', mode: 'bug-hunt',
    buggyCode: `typedef struct {\n    volatile int locked;\n} spinlock_t;\n\nvoid spin_lock(spinlock_t *lock) {\n    while (lock->locked == 1) {\n        // busy wait\n    }\n    lock->locked = 1;\n}\n\nvoid spin_unlock(spinlock_t *lock) {\n    lock->locked = 0;\n}`,
    correctCode: `typedef struct {\n    volatile int locked;\n} spinlock_t;\n\nvoid spin_lock(spinlock_t *lock) {\n    while (__sync_lock_test_and_set(&(lock->locked), 1)) {\n        // busy wait with atomic acquisition\n    }\n}\n\nvoid spin_unlock(spinlock_t *lock) {\n    __sync_lock_release(&(lock->locked));\n}`,
    expectedOutput: '',
    explanation: 'A naive while(lock == 1) check is not atomic. Two threads can both observe locked == 0 simultaneously and enter the critical section. Hardware atomic primitives like __sync_lock_test_and_set are mandatory.',
    hints: ['Can two CPU cores read lock->locked == 0 at the exact same clock cycle?', 'How do you test and set a memory word in a single indivisible CPU instruction?', 'Use atomic __sync_lock_test_and_set.'],
    xpReward: 500, coinReward: 100, timeLimit: 400, tags: ['concurrency', 'atomics', 'c', 'hard']
  },
  {
    id: 'kernel-007', title: 'Virtual Address Translation', description: 'Page table multi-level index offset calculation in 64-bit architecture.', language: 'c', category: 'os', difficulty: 'boss', zone: 'kernel-fortress', mode: 'bug-hunt',
    buggyCode: `// 48-bit canonical virtual address translation (9 bits per level, 12-bit offset)\nuint64_t get_pml4_index(uint64_t vaddr) {\n    return (vaddr >> 36) & 0x1FF;\n}\n\nuint64_t get_pdpt_index(uint64_t vaddr) {\n    return (vaddr >> 30) & 0x1FF;\n}`,
    correctCode: `// 48-bit canonical virtual address translation (9 bits per level, 12-bit offset)\nuint64_t get_pml4_index(uint64_t vaddr) {\n    return (vaddr >> 39) & 0x1FF;\n}\n\nuint64_t get_pdpt_index(uint64_t vaddr) {\n    return (vaddr >> 30) & 0x1FF;\n}`,
    expectedOutput: '',
    explanation: 'In x86-64 4-level paging, PML4 (Level 4) starts at bit 39 (12 + 9*3 = 39), not bit 36. Shifting by 36 causes catastrophic page table corruption.',
    hints: ['Count the bits from offset: 12 bits page offset, 9 bits PT (21), 9 bits PD (30), 9 bits PDPT (39).', 'What bit index marks the start of PML4?', 'Change (vaddr >> 36) to (vaddr >> 39).'],
    xpReward: 500, coinReward: 100, timeLimit: 400, tags: ['memory-management', 'paging', 'c', 'hard']
  },
  {
    id: 'algo-006', title: 'Red-Black Tree Fixup', description: 'Repairing violation after right rotation.', language: 'c', category: 'dsa', difficulty: 'boss', zone: 'algorithm-arena', mode: 'bug-hunt',
    buggyCode: `typedef struct Node {\n    int key;\n    int color; // 0 = RED, 1 = BLACK\n    struct Node *left, *right, *parent;\n} Node;\n\nvoid rotate_right(Node **root, Node *y) {\n    Node *x = y->left;\n    y->left = x->right;\n    if (x->right != NULL) x->right->parent = y;\n    x->parent = y->parent;\n    if (y->parent == NULL) *root = x;\n    else if (y == y->parent->left) y->parent->left = x;\n    else y->parent->right = x;\n    x->right = y;\n    // Missing parent update for y\n}`,
    correctCode: `typedef struct Node {\n    int key;\n    int color; // 0 = RED, 1 = BLACK\n    struct Node *left, *right, *parent;\n} Node;\n\nvoid rotate_right(Node **root, Node *y) {\n    Node *x = y->left;\n    y->left = x->right;\n    if (x->right != NULL) x->right->parent = y;\n    x->parent = y->parent;\n    if (y->parent == NULL) *root = x;\n    else if (y == y->parent->left) y->parent->left = x;\n    else y->parent->right = x;\n    x->right = y;\n    y->parent = x;\n}`,
    expectedOutput: '',
    explanation: 'When rotating right, x becomes y\'s new parent. Omitting `y->parent = x;` leaves y with a dangling or circular pointer, corrupting the tree invariants.',
    hints: ['Whose child is y after rotation completes?', 'Who is y\'s new parent?', 'Add `y->parent = x;` at the end of the rotation.'],
    xpReward: 500, coinReward: 100, timeLimit: 400, tags: ['dsa', 'red-black-tree', 'c', 'hard']
  },
  {
    id: 'algo-007', title: 'LRU Cache Eviction Deadlock', description: 'Hash map and doubly linked list synchronization bug.', language: 'python', category: 'dsa', difficulty: 'boss', zone: 'algorithm-arena', mode: 'bug-hunt',
    buggyCode: `class LRUCache:\n    def __init__(self, capacity: int):\n        self.cap = capacity\n        self.cache = {} # key -> node\n        self.head, self.tail = Node(0, 0), Node(0, 0)\n        self.head.next, self.tail.prev = self.tail, self.head\n\n    def put(self, key: int, value: int) -> None:\n        if key in self.cache:\n            self._remove(self.cache[key])\n        elif len(self.cache) >= self.cap:\n            lru = self.tail.prev\n            self._remove(lru)\n            # forgot to delete key from hash table\n        node = Node(key, value)\n        self._add(node)\n        self.cache[key] = node`,
    correctCode: `class LRUCache:\n    def __init__(self, capacity: int):\n        self.cap = capacity\n        self.cache = {} # key -> node\n        self.head, self.tail = Node(0, 0), Node(0, 0)\n        self.head.next, self.tail.prev = self.tail, self.head\n\n    def put(self, key: int, value: int) -> None:\n        if key in self.cache:\n            self._remove(self.cache[key])\n        elif len(self.cache) >= self.cap:\n            lru = self.tail.prev\n            self._remove(lru)\n            del self.cache[lru.key]\n        node = Node(key, value)\n        self._add(node)\n        self.cache[key] = node`,
    expectedOutput: '',
    explanation: 'When evicting the least recently used item, removing the node from the linked list without removing its entry from `self.cache` breaks capacity guarantees and leaks phantom keys.',
    hints: ['Check what happens to self.cache when capacity is exceeded.', 'Is the evicted key deleted from the dictionary?', 'Add `del self.cache[lru.key]` after removing the node.'],
    xpReward: 450, coinReward: 90, timeLimit: 400, tags: ['dsa', 'lru-cache', 'python', 'hard']
  },

  // =============== PREDICT-THE-OUTPUT ===============
  {
    id: 'predict-001', title: 'Pointer Arithmetic', description: 'What does this C code output?', language: 'c', category: 'predict', difficulty: 'intermediate', zone: 'bug-village', mode: 'predict-output',
    buggyCode: `#include <stdio.h>\nint main() {\n    int arr[] = {10, 20, 30};\n    int *p = arr;\n    p++;\n    printf("%d", *p);\n    return 0;\n}`,
    correctCode: `#include <stdio.h>\nint main() {\n    int arr[] = {10, 20, 30};\n    int *p = arr;\n    p++;\n    printf("%d", *p);\n    return 0;\n}`,
    expectedOutput: '20',
    explanation: 'p points to arr[0]. p++ advances the pointer to the next integer, which is arr[1] (20).',
    hints: ['Where does p point initially?', 'What does incrementing a pointer do?', 'It points to the second element.'],
    xpReward: 100, coinReward: 20, timeLimit: 300, tags: ['pointers', 'c']
  },
  {
    id: 'predict-002', title: 'String Multiplication', description: 'What is the output in Python?', language: 'python', category: 'predict', difficulty: 'beginner', zone: 'bug-village', mode: 'predict-output',
    buggyCode: `print("Hi" * 3)`,
    correctCode: `print("Hi" * 3)`,
    expectedOutput: 'HiHiHi',
    explanation: 'Multiplying a string by an integer N concatenates the string N times.',
    hints: ['What does the * operator do with strings?', 'It repeats the string.', 'Print "Hi" three times with no spaces.'],
    xpReward: 50, coinReward: 10, timeLimit: 300, tags: ['strings', 'python']
  },
  {
    id: 'predict-003', title: 'Recursive Output', description: 'Trace the recursion.', language: 'python', category: 'predict', difficulty: 'advanced', zone: 'logic-forest', mode: 'predict-output',
    buggyCode: `def f(n):\n    if n <= 0: return\n    print(n, end="")\n    f(n-1)\nf(3)`,
    correctCode: `def f(n):\n    if n <= 0: return\n    print(n, end="")\n    f(n-1)\nf(3)`,
    expectedOutput: '321',
    explanation: 'The function prints n before calling itself with n-1, resulting in 3, then 2, then 1.',
    hints: ['Is the print statement before or after the recursive call?', 'It prints as it goes down the call stack.', 'Concatenate the numbers.'],
    xpReward: 100, coinReward: 20, timeLimit: 300, tags: ['recursion', 'python']
  },
  {
    id: 'predict-004', title: 'Post-Increment', description: 'Understand C increment operators.', language: 'c', category: 'predict', difficulty: 'intermediate', zone: 'logic-forest', mode: 'predict-output',
    buggyCode: `#include <stdio.h>\nint main() {\n    int a = 5;\n    int b = a++;\n    printf("%d %d", a, b);\n    return 0;\n}`,
    correctCode: `#include <stdio.h>\nint main() {\n    int a = 5;\n    int b = a++;\n    printf("%d %d", a, b);\n    return 0;\n}`,
    expectedOutput: '6 5',
    explanation: 'a++ is post-increment. It returns the current value of a (5) to assign to b, and then increments a to 6.',
    hints: ['What is the difference between ++a and a++?', 'a++ evaluates to the old value.', 'a becomes 6, but what does b get?'],
    xpReward: 100, coinReward: 20, timeLimit: 300, tags: ['operators', 'c']
  },
  {
    id: 'predict-005', title: 'List Comprehension', description: 'Filter and map in one line.', language: 'python', category: 'predict', difficulty: 'intermediate', zone: 'logic-forest', mode: 'predict-output',
    buggyCode: `nums = [1, 2, 3, 4]\nprint([x*2 for x in nums if x % 2 == 1])`,
    correctCode: `nums = [1, 2, 3, 4]\nprint([x*2 for x in nums if x % 2 == 1])`,
    expectedOutput: '[2, 6]',
    explanation: 'The condition filters for odd numbers (1, 3). Then it multiplies them by 2 -> (2, 6).',
    hints: ['Which numbers pass the if condition?', 'Multiply those numbers by 2.', 'Format exactly as a list: [a, b].'],
    xpReward: 100, coinReward: 20, timeLimit: 300, tags: ['lists', 'python']
  },
  {
    id: 'predict-006', title: 'Bitwise XOR', description: 'C Bitwise Operations.', language: 'c', category: 'predict', difficulty: 'advanced', zone: 'runtime-factory', mode: 'predict-output',
    buggyCode: `#include <stdio.h>\nint main() {\n    int x = 5; // 0101\n    int y = 3; // 0011\n    printf("%d", x ^ y);\n    return 0;\n}`,
    correctCode: `#include <stdio.h>\nint main() {\n    int x = 5;\n    int y = 3;\n    printf("%d", x ^ y);\n    return 0;\n}`,
    expectedOutput: '6',
    explanation: 'XOR outputs 1 if bits differ. 0101 ^ 0011 = 0110, which is 6 in decimal.',
    hints: ['Convert 5 and 3 to binary.', 'Apply the XOR rule to each bit.', 'Convert the result back to decimal.'],
    xpReward: 200, coinReward: 40, timeLimit: 300, tags: ['bitwise', 'c']
  },
  {
    id: 'predict-007', title: 'Short Circuiting', description: 'Boolean evaluation order.', language: 'python', category: 'predict', difficulty: 'intermediate', zone: 'logic-forest', mode: 'predict-output',
    buggyCode: `def f():\n    print("F", end="")\n    return False\ndef t():\n    print("T", end="")\n    return True\nx = t() or f()`,
    correctCode: `def f():\n    print("F", end="")\n    return False\ndef t():\n    print("T", end="")\n    return True\nx = t() or f()`,
    expectedOutput: 'T',
    explanation: '`or` short-circuits. If the first operand is True, it doesn\'t evaluate the second. So f() is never called.',
    hints: ['Look at the `or` operator.', 'Does Python evaluate f() if t() is already True?', 'It only prints T.'],
    xpReward: 100, coinReward: 20, timeLimit: 300, tags: ['booleans', 'python']
  },
  {
    id: 'predict-008', title: 'Type Coercion', description: 'Adding boolean and int.', language: 'python', category: 'predict', difficulty: 'beginner', zone: 'bug-village', mode: 'predict-output',
    buggyCode: `print(True + 2)`,
    correctCode: `print(True + 2)`,
    expectedOutput: '3',
    explanation: 'In Python, True is equivalent to integer 1, and False is 0. So 1 + 2 = 3.',
    hints: ['What integer value does True have?', 'True is 1.', 'Add 1 and 2.'],
    xpReward: 50, coinReward: 10, timeLimit: 300, tags: ['types', 'python']
  },
  {
    id: 'predict-009', title: 'Global Keyword', description: 'Scope rules in Python.', language: 'python', category: 'predict', difficulty: 'advanced', zone: 'runtime-factory', mode: 'predict-output',
    buggyCode: `x = 1\ndef modify():\n    global x\n    x = 2\nmodify()\nprint(x)`,
    correctCode: `x = 1\ndef modify():\n    global x\n    x = 2\nmodify()\nprint(x)`,
    expectedOutput: '2',
    explanation: 'The `global` keyword allows the function to modify the module-level variable x, changing it to 2.',
    hints: ['What does `global` do?', 'Does it create a new local variable or modify the outside one?', 'The outside x is changed.'],
    xpReward: 200, coinReward: 40, timeLimit: 300, tags: ['scope', 'python']
  },
  {
    id: 'predict-010', title: 'Integer Division Negatives', description: 'Floor division in Python is tricky.', language: 'python', category: 'predict', difficulty: 'advanced', zone: 'algorithm-arena', mode: 'predict-output',
    buggyCode: `print(-5 // 2)`,
    correctCode: `print(-5 // 2)`,
    expectedOutput: '-3',
    explanation: 'Python\'s // is floor division, which rounds DOWN towards negative infinity. -2.5 rounds down to -3.',
    hints: ['What is -5 / 2?', 'Which direction does floor division round?', 'It rounds towards negative infinity, not zero.'],
    xpReward: 200, coinReward: 40, timeLimit: 300, tags: ['math', 'python']
  },

  // =============== C++ CHALLENGES ===============
  {
    id: 'cpp-001', title: 'Missing Namespace Scope', description: 'std::cout stream used without std:: prefix or using namespace declaration.', language: 'cpp', category: 'syntax', difficulty: 'beginner', zone: 'bug-village', mode: 'bug-hunt',
    buggyCode: `#include <iostream>\n\nint main() {\n    cout << "Hello, C++ Hunter!" << std::endl;\n    return 0;\n}`,
    correctCode: `#include <iostream>\n\nint main() {\n    std::cout << "Hello, C++ Hunter!" << std::endl;\n    return 0;\n}`,
    expectedOutput: 'Hello, C++ Hunter!',
    explanation: 'In standard C++, standard I/O identifiers like cout, cin, and endl reside inside the `std` namespace. They must be qualified with `std::cout` or declared with `using namespace std;`.',
    hints: ['Check line 4: where does `cout` live in C++ standard library?', 'Add `std::` before `cout`.', 'Change `cout` to `std::cout`.'],
    xpReward: 60, coinReward: 15, timeLimit: 300, tags: ['namespaces', 'cpp', 'syntax']
  },
  {
    id: 'cpp-002', title: 'Vector Pass-by-Value', description: 'Function fails to mutate vector because it is passed by value (copy) rather than reference.', language: 'cpp', category: 'logic', difficulty: 'intermediate', zone: 'logic-forest', mode: 'bug-hunt',
    buggyCode: `#include <vector>\n\nvoid append_bonus(std::vector<int> scores) {\n    scores.push_back(100);\n}`,
    correctCode: `#include <vector>\n\nvoid append_bonus(std::vector<int> &scores) {\n    scores.push_back(100);\n}`,
    expectedOutput: '',
    explanation: 'In C++, passing an object without an ampersand (&) creates an expensive, separate copy. Mutating `scores` inside the function only mutates the copy, discarding changes upon return.',
    hints: ['Is scores passed by value or by reference?', 'How do you tell C++ to pass an argument by reference?', 'Add `&` after `std::vector<int>`.'],
    xpReward: 120, coinReward: 25, timeLimit: 300, tags: ['references', 'cpp', 'stl']
  },
  {
    id: 'cpp-003', title: 'Array Delete Mismatch', description: 'Heap array allocated with new[] is deallocated with scalar delete instead of delete[].', language: 'cpp', category: 'memory', difficulty: 'advanced', zone: 'runtime-factory', mode: 'bug-hunt',
    buggyCode: `int* allocate_scores(int count) {\n    int* arr = new int[count];\n    delete arr;\n    return nullptr;\n}`,
    correctCode: `int* allocate_scores(int count) {\n    int* arr = new int[count];\n    delete[] arr;\n    return nullptr;\n}`,
    expectedOutput: '',
    explanation: 'In C++, memory allocated via `new T[N]` MUST be released with `delete[]`. Using scalar `delete` invokes undefined behavior and fails to destroy subsequent array elements.',
    hints: ['Look at how `arr` was allocated: single object or array?', 'What is the syntax for deleting an array in C++?', 'Change `delete arr;` to `delete[] arr;`.'],
    xpReward: 200, coinReward: 40, timeLimit: 300, tags: ['memory', 'cpp', 'heap']
  },
  {
    id: 'cpp-004', title: 'Missing Virtual Destructor', description: 'Deleting derived object through base pointer without virtual destructor leads to resource leak and undefined behavior.', language: 'cpp', category: 'oop', difficulty: 'advanced', zone: 'memory-graveyard', mode: 'bug-hunt',
    buggyCode: `class Base {\npublic:\n    ~Base() {}\n};\n\nclass Derived : public Base {\n    int* buf = new int[50];\npublic:\n    ~Derived() { delete[] buf; }\n};`,
    correctCode: `class Base {\npublic:\n    virtual ~Base() {}\n};\n\nclass Derived : public Base {\n    int* buf = new int[50];\npublic:\n    ~Derived() { delete[] buf; }\n};`,
    expectedOutput: '',
    explanation: 'When deleting a polymorphic class instance via a base class pointer `Base* b = new Derived()`, the base class destructor must be marked `virtual`. Otherwise, only Base::~Base runs, leaking Derived resources.',
    hints: ['Can you safely delete a polymorphic object without a virtual destructor?', 'What keyword allows derived destructors to be invoked dynamically?', 'Add `virtual` before `~Base() {}`.'],
    xpReward: 250, coinReward: 50, timeLimit: 350, tags: ['oop', 'cpp', 'polymorphism']
  },
  {
    id: 'cpp-005', title: 'Vector Iterator Invalidation', description: 'Iterator becomes invalid when erasing from std::vector inside for-loop.', language: 'cpp', category: 'dsa', difficulty: 'advanced', zone: 'algorithm-arena', mode: 'bug-hunt',
    buggyCode: `#include <vector>\n\nvoid remove_zeros(std::vector<int>& v) {\n    for (auto it = v.begin(); it != v.end(); ++it) {\n        if (*it == 0) v.erase(it);\n    }\n}`,
    correctCode: `#include <vector>\n\nvoid remove_zeros(std::vector<int>& v) {\n    for (auto it = v.begin(); it != v.end(); ) {\n        if (*it == 0) it = v.erase(it);\n        else ++it;\n    }\n}`,
    expectedOutput: '',
    explanation: '`vector::erase()` invalidates the iterator pointing to the erased element and all subsequent elements. It returns the next valid iterator, which must be assigned: `it = v.erase(it)`.',
    hints: ['What does `v.erase(it)` return?', 'Why does `++it` fail right after erase?', 'Assign `it = v.erase(it)` and only `++it` when not erasing.'],
    xpReward: 250, coinReward: 50, timeLimit: 350, tags: ['iterators', 'cpp', 'stl']
  },
  {
    id: 'cpp-006', title: 'Smart Pointer Cycle Leak', description: 'Cyclic shared_ptr reference prevents destruction. Break reference cycle using std::weak_ptr.', language: 'cpp', category: 'os', difficulty: 'boss', zone: 'kernel-fortress', mode: 'bug-hunt',
    buggyCode: `#include <memory>\n\nstruct Node {\n    std::shared_ptr<Node> next;\n    std::shared_ptr<Node> prev;\n};`,
    correctCode: `#include <memory>\n\nstruct Node {\n    std::shared_ptr<Node> next;\n    std::weak_ptr<Node> prev;\n};`,
    expectedOutput: '',
    explanation: 'If two objects hold `std::shared_ptr` references to each other, their reference counts never drop to 0, resulting in a permanent heap leak. Use `std::weak_ptr` for back-pointers to break cycles.',
    hints: ['Two nodes point to each other with shared ownership.', 'What non-owning smart pointer breaks shared_ptr reference cycles?', 'Change `prev` to `std::weak_ptr<Node>`.'],
    xpReward: 500, coinReward: 100, timeLimit: 400, tags: ['memory', 'cpp', 'smart-pointers', 'boss']
  },

  // =============== JAVA CHALLENGES ===============
  {
    id: 'java-001', title: 'String Reference Equality', description: 'Comparing String contents in Java using == checks memory address instead of character contents.', language: 'java', category: 'syntax', difficulty: 'beginner', zone: 'bug-village', mode: 'bug-hunt',
    buggyCode: `public class Auth {\n    public static boolean verify(String input) {\n        if (input == "HUNTER_KEY") {\n            return true;\n        }\n        return false;\n    }\n}`,
    correctCode: `public class Auth {\n    public static boolean verify(String input) {\n        if ("HUNTER_KEY".equals(input)) {\n            return true;\n        }\n        return false;\n    }\n}`,
    expectedOutput: '',
    explanation: 'In Java, `==` tests object reference equality (whether two pointers point to the exact same memory address). To compare actual string text, always use `str1.equals(str2)`.',
    hints: ['Does `==` in Java compare characters or object references?', 'What method compares String values in Java?', 'Use `"HUNTER_KEY".equals(input)`.'],
    xpReward: 60, coinReward: 15, timeLimit: 300, tags: ['strings', 'java', 'equality']
  },
  {
    id: 'java-002', title: 'Auto-Unboxing NullPointerException', description: 'Unboxing a null wrapper object into a primitive causes an instantaneous NullPointerException.', language: 'java', category: 'runtime', difficulty: 'intermediate', zone: 'logic-forest', mode: 'bug-hunt',
    buggyCode: `public class Calculator {\n    public static int addBonus(Integer baseBonus) {\n        int bonus = baseBonus;\n        return bonus + 10;\n    }\n}`,
    correctCode: `public class Calculator {\n    public static int addBonus(Integer baseBonus) {\n        int bonus = (baseBonus != null) ? baseBonus : 0;\n        return bonus + 10;\n    }\n}`,
    expectedOutput: '',
    explanation: 'Assigning wrapper `Integer baseBonus` to primitive `int bonus` triggers automatic unboxing via `.intValue()`. If `baseBonus` is null, calling `.intValue()` throws a NullPointerException.',
    hints: ['What happens when baseBonus is null during auto-unboxing?', 'Check for null before assigning to a primitive int.', 'Use a ternary check `(baseBonus != null) ? baseBonus : 0`.'],
    xpReward: 120, coinReward: 25, timeLimit: 300, tags: ['primitives', 'java', 'null-safety']
  },
  {
    id: 'java-003', title: 'ConcurrentModificationException', description: 'Removing elements from a List inside an enhanced for-loop corrupts iterator state.', language: 'java', category: 'runtime', difficulty: 'advanced', zone: 'runtime-factory', mode: 'bug-hunt',
    buggyCode: `import java.util.List;\n\npublic class Cleaner {\n    public static void removeSpam(List<String> messages) {\n        for (String msg : messages) {\n            if (msg.contains("spam")) messages.remove(msg);\n        }\n    }\n}`,
    correctCode: `import java.util.List;\n\npublic class Cleaner {\n    public static void removeSpam(List<String> messages) {\n        messages.removeIf(msg -> msg.contains("spam"));\n    }\n}`,
    expectedOutput: '',
    explanation: 'Modifying a collection while iterating over it with an enhanced for-loop causes the internal iterator to detect a modCount mismatch, throwing ConcurrentModificationException. Use `removeIf()` or an explicit Iterator.',
    hints: ['Can you call `list.remove()` inside a `for (String s : list)` loop?', 'What modern Java List method safely removes matching elements?', 'Use `messages.removeIf(...)`.'],
    xpReward: 200, coinReward: 40, timeLimit: 300, tags: ['collections', 'java', 'iterators']
  },
  {
    id: 'java-004', title: 'Stream Resource Leak', description: 'Unclosed I/O streams leak OS file descriptors. Use try-with-resources to guarantee closing.', language: 'java', category: 'memory', difficulty: 'advanced', zone: 'memory-graveyard', mode: 'bug-hunt',
    buggyCode: `import java.io.*;\n\npublic class Reader {\n    public static String readFirstLine(String path) throws IOException {\n        BufferedReader br = new BufferedReader(new FileReader(path));\n        return br.readLine();\n    }\n}`,
    correctCode: `import java.io.*;\n\npublic class Reader {\n    public static String readFirstLine(String path) throws IOException {\n        try (BufferedReader br = new BufferedReader(new FileReader(path))) {\n            return br.readLine();\n        }\n    }\n}`,
    expectedOutput: '',
    explanation: 'Failing to close `BufferedReader` leaks the underlying OS file handle until garbage collection occurs. Modern Java uses `try (Resource r = ...) { }` which guarantees auto-closing even if exceptions are thrown.',
    hints: ['What happens to the open file if an IOException is thrown?', 'What construct auto-closes AutoCloseable resources in Java 7+?', 'Wrap the reader in `try (BufferedReader br = ...) { ... }`.'],
    xpReward: 250, coinReward: 50, timeLimit: 350, tags: ['io', 'java', 'resources']
  },
  {
    id: 'java-005', title: 'Broken HashCode Contract', description: 'Overriding equals without overriding hashCode violates HashMap lookup guarantees.', language: 'java', category: 'dsa', difficulty: 'advanced', zone: 'algorithm-arena', mode: 'bug-hunt',
    buggyCode: `public class Point {\n    int x, y;\n    public Point(int x, int y) { this.x = x; this.y = y; }\n    @Override\n    public boolean equals(Object o) {\n        if (!(o instanceof Point)) return false;\n        Point p = (Point) o;\n        return x == p.x && y == p.y;\n    }\n}`,
    correctCode: `import java.util.Objects;\n\npublic class Point {\n    int x, y;\n    public Point(int x, int y) { this.x = x; this.y = y; }\n    @Override\n    public boolean equals(Object o) {\n        if (!(o instanceof Point)) return false;\n        Point p = (Point) o;\n        return x == p.x && y == p.y;\n    }\n    @Override\n    public int hashCode() {\n        return Objects.hash(x, y);\n    }\n}`,
    expectedOutput: '',
    explanation: 'The Java Object contract states: equal objects MUST have identical hash codes. If `hashCode()` is not overridden, equal Points land in different HashMap buckets and cannot be retrieved.',
    hints: ['What other method must ALWAYS be overridden when overriding equals()?', 'How do you compute hash codes for (x, y)?', 'Implement `@Override public int hashCode() { return Objects.hash(x, y); }`.'],
    xpReward: 250, coinReward: 50, timeLimit: 350, tags: ['collections', 'java', 'hashmap']
  },
  {
    id: 'java-006', title: 'Singleton Volatile Reordering', description: 'Double-checked locking without volatile keyword suffers from CPU memory reordering race conditions.', language: 'java', category: 'os', difficulty: 'boss', zone: 'kernel-fortress', mode: 'bug-hunt',
    buggyCode: `public class ServiceRegistry {\n    private static ServiceRegistry instance;\n    private ServiceRegistry() {}\n    public static ServiceRegistry getInstance() {\n        if (instance == null) {\n            synchronized (ServiceRegistry.class) {\n                if (instance == null) instance = new ServiceRegistry();\n            }\n        }\n        return instance;\n    }\n}`,
    correctCode: `public class ServiceRegistry {\n    private static volatile ServiceRegistry instance;\n    private ServiceRegistry() {}\n    public static ServiceRegistry getInstance() {\n        if (instance == null) {\n            synchronized (ServiceRegistry.class) {\n                if (instance == null) instance = new ServiceRegistry();\n            }\n        }\n        return instance;\n    }\n}`,
    expectedOutput: '',
    explanation: 'Without `volatile`, the JVM and hardware can reorder object allocation: publishing the memory reference to `instance` BEFORE constructor execution finishes. Other threads can observe a non-null, partially constructed instance.',
    hints: ['What memory barrier keyword prevents instruction reordering in Java multithreading?', 'Add `volatile` to the static instance variable declaration.', 'Change to `private static volatile ServiceRegistry instance;`.'],
    xpReward: 500, coinReward: 100, timeLimit: 400, tags: ['concurrency', 'java', 'multithreading', 'boss']
  }
];

const DIFFICULTY_RANK = { Easy: 0, Medium: 1, Hard: 2 };
const XP_BY_DIFFICULTY = BUG_HUNT_XP; // v3 ladder: Easy 30, Medium 50, Hard 80 (src/game/xp-ladder.js)
const COINS_BY_DIFFICULTY = { Easy: 20, Medium: 30, Hard: 50 };

const DIFFICULTY_OVERRIDE = {
  // C Easy (14)
  'beginner-001': 'Easy', 'beginner-002': 'Easy', 'beginner-003': 'Easy', 'beginner-004': 'Easy', 'beginner-005': 'Easy',
  'beginner-006': 'Easy', 'beginner-007': 'Easy', 'beginner-008': 'Easy', 'beginner-009': 'Easy', 'beginner-010': 'Easy',
  'c-bv-01': 'Easy', 'c-bv-02': 'Easy', 'predict-001': 'Easy', 'predict-004': 'Easy',
  // C Medium (20)
  'intermediate-001': 'Medium', 'intermediate-002': 'Medium', 'intermediate-003': 'Medium', 'intermediate-004': 'Medium',
  'intermediate-005': 'Medium', 'intermediate-006': 'Medium', 'intermediate-012': 'Medium', 'intermediate-013': 'Medium',
  'c-lf-01': 'Medium', 'c-lf-02': 'Medium', 'beginner-boss': 'Medium', 'predict-006': 'Medium',
  'advanced-001': 'Medium', 'advanced-002': 'Medium', 'advanced-006': 'Medium',
  'dsa-002': 'Medium', 'dsa-005': 'Medium', 'c-mg-02': 'Medium', 'c-aa-01': 'Medium', 'c-aa-02': 'Medium',
  // C Hard (14)
  'advanced-003': 'Hard', 'advanced-004': 'Hard', 'advanced-005': 'Hard', 'advanced-boss': 'Hard',
  'c-rf-01': 'Hard', 'c-rf-02': 'Hard', 'c-mg-01': 'Hard', 'dsa-003': 'Hard',
  'kernel-004': 'Hard', 'c-kf-01': 'Hard', 'c-kf-02': 'Hard', 'algo-006': 'Hard', 'kernel-006': 'Hard', 'kernel-007': 'Hard',

  // C++ Easy (existing 4)
  'cpp-001': 'Easy', 'cpp-bv-01': 'Easy', 'cpp-bv-02': 'Easy', 'cpp-lf-01': 'Easy',
  // C++ Medium (existing 5)
  'cpp-002': 'Medium', 'cpp-lf-02': 'Medium', 'cpp-mg-01': 'Medium', 'cpp-mg-02': 'Medium', 'cpp-aa-02': 'Medium',
  // C++ Hard (existing 9)
  'cpp-003': 'Hard', 'cpp-004': 'Hard', 'cpp-005': 'Hard', 'cpp-rf-01': 'Hard', 'cpp-rf-02': 'Hard',
  'cpp-aa-01': 'Hard', 'cpp-kf-01': 'Hard', 'cpp-kf-02': 'Hard', 'cpp-006': 'Hard',

  // Java Easy (existing 6)
  'java-001': 'Easy', 'java-bv-01': 'Easy', 'java-bv-02': 'Easy', 'java-lf-01': 'Easy', 'java-lf-02': 'Easy', 'java-rf-01': 'Easy',
  // Java Medium (existing 5)
  'java-002': 'Medium', 'java-mg-01': 'Medium', 'java-mg-02': 'Medium', 'java-aa-01': 'Medium', 'java-aa-02': 'Medium',
  // Java Hard (existing 7)
  'java-003': 'Hard', 'java-004': 'Hard', 'java-005': 'Hard', 'java-rf-02': 'Hard', 'java-kf-01': 'Hard', 'java-kf-02': 'Hard', 'java-006': 'Hard',

  // Python Easy (existing 14)
  'beginner-011': 'Easy', 'beginner-012': 'Easy', 'beginner-013': 'Easy', 'beginner-014': 'Easy', 'beginner-015': 'Easy',
  'py-bv-01': 'Easy', 'py-bv-02': 'Easy', 'predict-002': 'Easy', 'predict-008': 'Easy', 'predict-005': 'Easy',
  'intermediate-008': 'Easy', 'intermediate-010': 'Easy', 'intermediate-011': 'Easy', 'intermediate-015': 'Easy',
  // Python Medium (existing 24)
  'intermediate-007': 'Medium', 'intermediate-009': 'Medium', 'intermediate-014': 'Medium', 'intermediate-boss': 'Medium',
  'advanced-007': 'Medium', 'advanced-008': 'Medium', 'advanced-009': 'Medium', 'advanced-010': 'Medium',
  'predict-003': 'Medium', 'predict-007': 'Medium', 'predict-009': 'Medium', 'predict-010': 'Medium',
  'py-lf-01': 'Medium', 'py-lf-02': 'Medium', 'py-rf-01': 'Medium', 'py-mg-01': 'Medium', 'py-mg-02': 'Medium',
  'py-aa-01': 'Medium', 'py-aa-02': 'Medium', 'dsa-001': 'Medium', 'dsa-004': 'Medium', 'dsa-006': 'Medium', 'dsa-007': 'Medium', 'dsa-009': 'Medium',
  // Python Hard (existing 16)
  'py-rf-02': 'Hard', 'dsa-008': 'Hard', 'dsa-010': 'Hard', 'dsa-boss': 'Hard',
  'algo-001': 'Hard', 'algo-002': 'Hard', 'algo-003': 'Hard', 'algo-004': 'Hard', 'algo-005': 'Hard', 'algo-007': 'Hard',
  'kernel-001': 'Hard', 'kernel-002': 'Hard', 'kernel-003': 'Hard', 'kernel-005': 'Hard', 'py-kf-01': 'Hard', 'py-kf-02': 'Hard'
};

const BOSS_IDS = new Set([
  'beginner-boss', 'intermediate-boss', 'advanced-boss', 'dsa-boss',
  'algo-006', 'algo-007', 'kernel-006', 'kernel-007', 'cpp-006', 'java-006'
]);

function normalizeChallenge(raw) {
  const legacyMap = { beginner: 'Easy', intermediate: 'Medium', advanced: 'Hard', boss: 'Hard' };
  const difficulty = DIFFICULTY_OVERRIDE[raw.id] || legacyMap[raw.difficulty] || (DIFFICULTY_RANK[raw.difficulty] !== undefined ? raw.difficulty : 'Medium');
  const isBoss = Boolean(raw.isBoss || raw.difficulty === 'boss' || BOSS_IDS.has(raw.id));
  return {
    ...raw,
    difficulty,
    isBoss,
    xpReward: XP_BY_DIFFICULTY[difficulty],
    coinReward: COINS_BY_DIFFICULTY[difficulty]
  };
}

/** Every mission normalized to Easy/Medium/Hard, ordered progressively Easy -> Medium -> Hard. */
export const challenges = [...baseChallenges, ...allExtraChallenges]
  .map(c => attachDiagnostic(applyAlternatives(normalizeChallenge(c))))
  .sort((a, b) => (DIFFICULTY_RANK[a.difficulty] ?? 9) - (DIFFICULTY_RANK[b.difficulty] ?? 9));

export function getAllChallenges() {
  return challenges;
}

export function getChallengeById(id) {
  return challenges.find(c => c.id === id);
}

export function getChallengesByZone(zoneId) {
  return challenges.filter(c => c.zone === zoneId);
}

export function getChallengesByDifficulty(difficulty) {
  return challenges.filter(c => c.difficulty === difficulty);
}

export function getChallengesByLanguage(language) {
  return challenges.filter(c => c.language === language);
}

export function getChallengesByMode(mode) {
  return challenges.filter(c => c.mode === mode);
}

export function getNextChallenge(currentId, zoneId) {
  const zoneChallenges = getChallengesByZone(zoneId);
  const index = zoneChallenges.findIndex(c => c.id === currentId);
  if (index >= 0 && index < zoneChallenges.length - 1) {
    return zoneChallenges[index + 1];
  }
  return null;
}

export function isBossChallenge(id) {
  const challenge = getChallengeById(id);
  return challenge ? Boolean(challenge.isBoss) : false;
}
