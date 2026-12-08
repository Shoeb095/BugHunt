// codeiq-data.js — Module 4: Code IQ (Interactive Rapid-Fire Programming Activities)
//
// 24 activities: one per (activity tab x language), i.e. 4 per tab and 6 per language (C, C++, Java, Python).
// Every item carries what its tab needs to render completely:
//   predict       code, options, correctIndex                     (what does it print?)
//   find-line     lines[{line,text}], incorrectLineNumber         (click the faulty line)
//   missing-code  codeTemplate containing `_____`, options        (fill the blank)
//   data-type     question, options, correctIndex                 (pick the type)
//   order-code    blocks[{id,text}], correctOrder[ids]            (arrange the lines)
//   quiz          question, options, correctIndex                 (rapid quiz)
// plus title, language, points, hint and explanation. Python `predict` items are executed by the test suite, and
// `validateCodeIqItem` (used by scripts/challenge-tests.js) rejects any item that would render a blank card.

export const codeIqCategories = [
  { id: 'all', name: 'All Activities' },
  { id: 'predict', name: 'Predict the Output' },
  { id: 'find-line', name: 'Find the Incorrect Line' },
  { id: 'missing-code', name: 'Fill the Missing Code' },
  { id: 'data-type', name: 'Choose the Data Type' },
  { id: 'order-code', name: 'Arrange Code Order' },
  { id: 'quiz', name: 'Rapid Quiz' }
];

export const CODEIQ_BLANK = '_____';

const DEFAULT_PROMPTS = {
  predict: 'Read the program and pick the exact text it prints.',
  'find-line': 'One line in this program is wrong. Click it, then submit.',
  'missing-code': `Pick the piece of code that belongs in the blank (${CODEIQ_BLANK}).`,
  'data-type': 'Choose the most suitable data type or structure.',
  'order-code': 'Put the lines in the order that makes a working program.',
  quiz: 'Choose the correct answer.'
};

const DEFAULT_HINTS = {
  predict: 'Trace the code line by line and write down every variable after each statement.',
  'find-line': 'Check each line for off-by-one limits, wrong operators, comparisons of references and wrong types.',
  'missing-code': 'Look at how the surrounding lines use the missing piece: what type or call must it be?',
  'data-type': 'Ask what range, precision or guarantee the value needs: whole number, decimal, text, flag or collection?',
  'order-code': 'Declare before you use, initialise before you read, and return last.',
  quiz: 'Eliminate the options that contradict the language rules you know, then choose from what is left.'
};

export const codeIqItems = [
  // ---------------------------------------------------------------------------------------------------------
  // 1. Predict the Output
  // ---------------------------------------------------------------------------------------------------------
  {
    id: 'iq-predict-1',
    type: 'predict',
    title: 'Pre vs Post Increment',
    language: 'c',
    points: 25,
    code: `#include <stdio.h>
int main() {
    int a = 5;
    int b = a++;
    int c = ++a;
    printf("%d %d %d", a, b, c);
    return 0;
}`,
    options: ['7 5 7', '6 5 6', '7 6 7', '5 5 7'],
    correctIndex: 0,
    hint: 'a++ yields the old value and then increments; ++a increments first and then yields the new value.',
    explanation: 'Initial a=5. b=a++ sets b=5, then a becomes 6. c=++a increments a to 7 first, then sets c=7. So a=7, b=5, c=7.'
  },
  {
    id: 'iq-predict-2',
    type: 'predict',
    title: 'String & Integer Multiplication',
    language: 'python',
    points: 20,
    code: `x = "3"
y = 2
print(x * y + "4")`,
    options: ['10', 'TypeError', '334', '324'],
    correctIndex: 2,
    hint: 'Multiplying a string by an int repeats the string. + then joins two strings.',
    explanation: '"3" * 2 produces "33". Then concatenating "4" yields "334".'
  },
  {
    id: 'iq-predict-3',
    type: 'predict',
    title: 'Reference Alias and Integer Division',
    language: 'cpp',
    points: 25,
    code: `#include <iostream>
int main() {
    int x = 7;
    int &r = x;
    r += 3;
    int y = r / 4;
    std::cout << x << " " << y << std::endl;
    return 0;
}`,
    options: ['7 1', '10 3', '7 2', '10 2'],
    correctIndex: 3,
    hint: 'A reference is another name for x. Then remember that int / int drops the fraction.',
    explanation: 'r is an alias of x, so r += 3 makes x equal to 10. y = 10 / 4 is integer division and gives 2. Output: 10 2.'
  },
  {
    id: 'iq-predict-4',
    type: 'predict',
    title: 'Char Arithmetic Promotes to int',
    language: 'java',
    points: 25,
    code: `public class Main {
    public static void main(String[] args) {
        char c = 'A';
        c += 2;
        System.out.println(c + 1);
    }
}`,
    options: ['D', '68', 'C1', '67'],
    correctIndex: 1,
    hint: 'c + 1 is an int expression, not a char one.',
    explanation: "c += 2 turns 'A' (65) into 'C' (67). In c + 1 the char is promoted to int, so the sum is the int 68, and println prints the number 68, not a letter."
  },

  // ---------------------------------------------------------------------------------------------------------
  // 2. Find the Incorrect Line
  // ---------------------------------------------------------------------------------------------------------
  {
    id: 'iq-find-line-1',
    type: 'find-line',
    title: 'Pointer Address Arithmetic Trap',
    language: 'c',
    points: 30,
    prompt: 'This program should print 10 through a pointer, but one line is wrong. Click it.',
    lines: [
      { line: 1, text: '#include <stdio.h>' },
      { line: 2, text: 'int main() {' },
      { line: 3, text: '    int count = 10;' },
      { line: 4, text: '    int *p = count;' },
      { line: 5, text: '    printf("%d", *p);' },
      { line: 6, text: '    return 0;' },
      { line: 7, text: '}' }
    ],
    incorrectLineNumber: 4,
    hint: 'What kind of value does a pointer variable hold?',
    explanation: 'Line 4 assigns the integer `count` directly to the pointer `int *p`. A pointer must hold an address, so it needs the address-of operator: `int *p = &count;`.'
  },
  {
    id: 'iq-find-line-2',
    type: 'find-line',
    title: 'Tuple Immutability Violation',
    language: 'python',
    points: 25,
    prompt: 'This script should print the coordinates, but it crashes. Click the line that raises the error.',
    lines: [
      { line: 1, text: 'coords = (10, 20, 30)' },
      { line: 2, text: 'x = coords[0]' },
      { line: 3, text: 'coords[1] = 99' },
      { line: 4, text: 'print(coords)' }
    ],
    incorrectLineNumber: 3,
    hint: 'Which Python sequence type cannot be changed after it is created?',
    explanation: "Line 3 attempts to mutate `coords[1]`. Tuples are immutable, so Python raises `TypeError: 'tuple' object does not support item assignment`."
  },
  {
    id: 'iq-find-line-3',
    type: 'find-line',
    title: 'Vector Loop Overrun',
    language: 'cpp',
    points: 30,
    prompt: 'This program should print 1 2 3 and stop, but it reads past the end of the vector. Click the faulty line.',
    lines: [
      { line: 1, text: '#include <iostream>' },
      { line: 2, text: '#include <vector>' },
      { line: 3, text: 'int main() {' },
      { line: 4, text: '    std::vector<int> v = {1, 2, 3};' },
      { line: 5, text: '    for (size_t i = 0; i <= v.size(); i++) {' },
      { line: 6, text: '        std::cout << v[i] << " ";' },
      { line: 7, text: '    }' },
      { line: 8, text: '    return 0;' },
      { line: 9, text: '}' }
    ],
    incorrectLineNumber: 5,
    hint: 'A vector of size 3 has valid indexes 0, 1 and 2.',
    explanation: 'Line 5 uses `i <= v.size()`, so the last iteration reads v[3], which does not exist (undefined behaviour). The condition must be `i < v.size()`.'
  },
  {
    id: 'iq-find-line-4',
    type: 'find-line',
    title: 'Comparing Strings with ==',
    language: 'java',
    points: 30,
    prompt: 'Both strings hold "hunt", yet the message is never printed. Click the faulty line.',
    lines: [
      { line: 1, text: 'public class Main {' },
      { line: 2, text: '    public static void main(String[] args) {' },
      { line: 3, text: '        String a = new String("hunt");' },
      { line: 4, text: '        String b = new String("hunt");' },
      { line: 5, text: '        if (a == b) {' },
      { line: 6, text: '            System.out.println("same text");' },
      { line: 7, text: '        }' },
      { line: 8, text: '    }' },
      { line: 9, text: '}' }
    ],
    incorrectLineNumber: 5,
    hint: 'In Java, == on objects asks "is it the very same object?"',
    explanation: 'Line 5 compares references with ==. `new String(...)` creates two different objects, so the test is false. Use `a.equals(b)` to compare the text.'
  },

  // ---------------------------------------------------------------------------------------------------------
  // 3. Fill the Missing Code
  // ---------------------------------------------------------------------------------------------------------
  {
    id: 'iq-missing-1',
    type: 'missing-code',
    title: 'Dynamic Array Allocation in C',
    language: 'c',
    points: 30,
    codeTemplate: `int *arr = (int*) _____ (5 * sizeof(int));
if (arr != NULL) {
    arr[0] = 42;
}`,
    options: ['new', 'allocate', 'malloc', 'calloc_bytes'],
    correctIndex: 2,
    hint: 'It is declared in <stdlib.h> and takes a size in bytes.',
    explanation: 'In the C standard library, dynamic memory on the heap is allocated with `malloc(bytes)`. `new` is C++, and `allocate` / `calloc_bytes` do not exist.'
  },
  {
    id: 'iq-missing-2',
    type: 'missing-code',
    title: 'List Comprehension Filter',
    language: 'python',
    points: 25,
    codeTemplate: `numbers = [1, 2, 3, 4, 5, 6]
evens = [n for n in numbers _____]`,
    options: ['where n % 2 == 0', 'if n % 2 == 0', 'filter n % 2 == 0', 'when n % 2 == 0'],
    correctIndex: 1,
    hint: 'Python reuses the same keyword it uses for ordinary conditions.',
    explanation: 'List comprehensions filter with a trailing `if <condition>`. `where`, `filter` and `when` are not Python syntax there.'
  },
  {
    id: 'iq-missing-3',
    type: 'missing-code',
    title: 'Creating a unique_ptr Safely',
    language: 'cpp',
    points: 30,
    codeTemplate: `#include <memory>

std::unique_ptr<int> p = std::_____<int>(42);
std::cout << *p << std::endl;`,
    options: ['make_shared', 'new_unique', 'create', 'make_unique'],
    correctIndex: 3,
    hint: 'The factory function is named after the smart pointer it returns.',
    explanation: '`std::make_unique<int>(42)` allocates the int and returns a `std::unique_ptr<int>`. `make_shared` returns a shared_ptr, and the other names do not exist.'
  },
  {
    id: 'iq-missing-4',
    type: 'missing-code',
    title: 'Length of a Java String',
    language: 'java',
    points: 25,
    codeTemplate: `String word = "debug";
int letters = word._____();
System.out.println(letters);`,
    options: ['len', 'size', 'length', 'count'],
    correctIndex: 2,
    hint: 'Arrays use .length without parentheses; Strings use a method with the same name.',
    explanation: 'Java strings expose their size through the `length()` method. `len` is Python, `size()` belongs to collections, and `count` does not exist on String.'
  },

  // ---------------------------------------------------------------------------------------------------------
  // 4. Choose the Correct Data Type
  // ---------------------------------------------------------------------------------------------------------
  {
    id: 'iq-type-1',
    type: 'data-type',
    title: 'GPS Coordinates Precision',
    language: 'c',
    points: 20,
    question: 'Which C data type should be used to store latitude 37.774929532 with high precision without truncation?',
    options: ['int', 'char', 'double', 'short'],
    correctIndex: 2,
    hint: 'You need a fractional value with about 15 significant digits.',
    explanation: '`double` provides 64-bit IEEE 754 precision (about 15-17 decimal digits), whereas `float` only holds about 7. Integer types cannot store the fraction at all.'
  },
  {
    id: 'iq-type-2',
    type: 'data-type',
    title: 'Unique User IDs Lookup',
    language: 'python',
    points: 20,
    question: 'Which Python data structure provides O(1) average time for checking whether a user ID exists and also enforces uniqueness?',
    options: ['list', 'set', 'tuple', 'deque'],
    correctIndex: 1,
    hint: 'Think of a hash table with only keys.',
    explanation: 'A `set` is backed by a hash table, so it keeps elements unique and tests membership (`uid in active_users`) in O(1) on average. A list needs a linear scan.'
  },
  {
    id: 'iq-type-3',
    type: 'data-type',
    title: 'Counting Vector Elements',
    language: 'cpp',
    points: 20,
    question: 'Which type is the safest choice for an index or element count of a std::vector, matching what v.size() returns?',
    options: ['int', 'std::size_t', 'char', 'float'],
    correctIndex: 1,
    hint: 'Containers report sizes with an unsigned type wide enough for any object.',
    explanation: '`std::vector::size()` returns an unsigned `size_type` (in practice `std::size_t`). Using `int` risks sign-compare warnings and truncation for huge sizes; char and float are unsuitable.'
  },
  {
    id: 'iq-type-4',
    type: 'data-type',
    title: 'Exact Money Amounts',
    language: 'java',
    points: 20,
    question: 'Which Java type should hold an invoice total such as 19.99 where binary rounding errors (like 0.1 + 0.2 != 0.3) are unacceptable?',
    options: ['double', 'float', 'BigDecimal', 'int'],
    correctIndex: 2,
    hint: 'Binary floating point cannot represent most decimal fractions exactly.',
    explanation: '`java.math.BigDecimal` stores exact decimal values with a chosen scale. `double` and `float` are binary approximations, and `int` cannot hold a fractional amount.'
  },

  // ---------------------------------------------------------------------------------------------------------
  // 5. Arrange Code in Order
  // ---------------------------------------------------------------------------------------------------------
  {
    id: 'iq-order-1',
    type: 'order-code',
    title: 'Linear Search Function in C',
    language: 'c',
    points: 35,
    instruction: 'Arrange these lines into a working C linear search function:',
    blocks: [
      { id: 'b1', text: 'int search(int arr[], int n, int target) {' },
      { id: 'b2', text: '    for (int i = 0; i < n; i++) {' },
      { id: 'b3', text: '        if (arr[i] == target) return i;' },
      { id: 'b4', text: '    }' },
      { id: 'b5', text: '    return -1;' },
      { id: 'b6', text: '}' }
    ],
    correctOrder: ['b1', 'b2', 'b3', 'b4', 'b5', 'b6'],
    hint: 'Signature first, then the loop that contains the test, then the not-found result.',
    explanation: 'The signature defines the inputs, the loop visits each element from 0 to n-1, the match returns its index early, and the function falls through to return -1 when nothing matched.'
  },
  {
    id: 'iq-order-2',
    type: 'order-code',
    title: 'Largest Element in Python',
    language: 'python',
    points: 35,
    instruction: 'Arrange these lines into a function that returns the largest number in a non-empty list:',
    blocks: [
      { id: 'b1', text: 'def largest(nums):' },
      { id: 'b2', text: '    best = nums[0]' },
      { id: 'b3', text: '    for n in nums[1:]:' },
      { id: 'b4', text: '        if n > best:' },
      { id: 'b5', text: '            best = n' },
      { id: 'b6', text: '    return best' }
    ],
    correctOrder: ['b1', 'b2', 'b3', 'b4', 'b5', 'b6'],
    hint: 'The running best must exist before the loop compares against it.',
    explanation: 'Start with the first element as the best so far, scan the rest, update when a bigger value shows up, and return only after the loop has finished.'
  },
  {
    id: 'iq-order-3',
    type: 'order-code',
    title: 'Reverse a String in C++',
    language: 'cpp',
    points: 35,
    instruction: 'Arrange these lines into a C++ function that returns a reversed copy of a string:',
    blocks: [
      { id: 'b1', text: '#include <algorithm>' },
      { id: 'b2', text: 'std::string reversed(std::string s) {' },
      { id: 'b3', text: '    std::reverse(s.begin(), s.end());' },
      { id: 'b4', text: '    return s;' },
      { id: 'b5', text: '}' }
    ],
    correctOrder: ['b1', 'b2', 'b3', 'b4', 'b5'],
    hint: 'The header comes before the function; the closing brace comes last.',
    explanation: 'The include makes std::reverse available, the by-value parameter is a private copy, reversing it in place changes only the copy, and the function then returns it.'
  },
  {
    id: 'iq-order-4',
    type: 'order-code',
    title: 'Sum an Array in Java',
    language: 'java',
    points: 35,
    instruction: 'Arrange these lines into a Java method that sums an int array:',
    blocks: [
      { id: 'b1', text: 'public static int sum(int[] values) {' },
      { id: 'b2', text: '    int total = 0;' },
      { id: 'b3', text: '    for (int v : values) {' },
      { id: 'b4', text: '        total += v;' },
      { id: 'b5', text: '    }' },
      { id: 'b6', text: '    return total;' },
      { id: 'b7', text: '}' }
    ],
    correctOrder: ['b1', 'b2', 'b3', 'b4', 'b5', 'b6', 'b7'],
    hint: 'Initialise the accumulator before the loop and return it after the loop.',
    explanation: 'total must start at 0 before the loop adds to it, the loop body sits inside its braces, and the return comes after the loop closes.'
  },

  // ---------------------------------------------------------------------------------------------------------
  // 6. Rapid Quiz
  // ---------------------------------------------------------------------------------------------------------
  {
    id: 'iq-quiz-1',
    type: 'quiz',
    title: 'Pointer Size on 64-Bit OS',
    language: 'c',
    points: 20,
    question: 'On a 64-bit operating system, what is the value of `sizeof(char*)`?',
    options: ['1 byte', '8 bytes', '4 bytes', 'Depends on string length'],
    correctIndex: 1,
    hint: 'A pointer stores an address, not the data it points to.',
    explanation: 'On a 64-bit architecture ALL pointers (`char*`, `int*`, `void*`) occupy 8 bytes because they hold a 64-bit address, no matter what they point to.'
  },
  {
    id: 'iq-quiz-2',
    type: 'quiz',
    title: 'Short-Circuit Evaluation',
    language: 'python',
    points: 20,
    question: 'In the expression `False and unknown_function()`, what happens to `unknown_function()`?',
    options: [
      'It executes first, then compares with False.',
      'It raises a NameError immediately.',
      'It is never called because `and` short-circuits on False.',
      'It runs in a separate thread.'
    ],
    correctIndex: 2,
    hint: 'Once the left side is False the result of `and` is already known.',
    explanation: 'Boolean `and` short-circuits. Because the left side is False the whole expression can never be True, so the right-hand operand is never evaluated.'
  },
  {
    id: 'iq-quiz-3',
    type: 'quiz',
    title: 'Vector Value Initialisation',
    language: 'cpp',
    points: 20,
    question: 'What does `std::vector<int> v(5);` contain immediately after construction?',
    options: ['Five uninitialised (garbage) ints', 'Five zeros', 'An empty vector with capacity 5', 'Five elements equal to 5'],
    correctIndex: 1,
    hint: 'The vector constructor value-initialises its elements.',
    explanation: 'The `vector(n)` constructor creates n value-initialised elements, which for int means 0. The size is 5 (not just capacity), and the elements are not garbage or 5.'
  },
  {
    id: 'iq-quiz-4',
    type: 'quiz',
    title: 'Integer Division Surprise',
    language: 'java',
    points: 20,
    question: 'What does `System.out.println(10 / 4 * 2.0);` print?',
    options: ['5.0', '4.0', '4', '5'],
    correctIndex: 1,
    hint: 'Evaluate left to right: the division happens before the double appears.',
    explanation: '10 / 4 is integer division and yields 2. Then 2 * 2.0 promotes to double and gives 4.0, which println prints as `4.0`.'
  }
];

/** Items with their prompt and hint always filled in (what the page and the tests consume). */
const normalized = codeIqItems.map(item => ({
  ...item,
  prompt: item.prompt || item.instruction || DEFAULT_PROMPTS[item.type] || '',
  hint: item.hint || DEFAULT_HINTS[item.type] || ''
}));

export function getAllCodeIqItems() {
  return normalized;
}

export function getCodeIqByCategory(type) {
  if (type === 'all') return normalized;
  return normalized.filter(item => item.type === type);
}

/**
 * Returns a list of problems (empty when the item renders and grades completely). Used by the page's safety net
 * and by scripts/challenge-tests.js.
 */
export function validateCodeIqItem(item) {
  const problems = [];
  const text = v => typeof v === 'string' && v.trim().length > 0;
  if (!text(item.id)) problems.push('missing id');
  if (!text(item.title)) problems.push('missing title');
  if (!['c', 'cpp', 'java', 'python'].includes(item.language)) problems.push(`bad language ${item.language}`);
  if (!text(item.prompt)) problems.push('missing prompt');
  if (!text(item.hint)) problems.push('missing hint');
  if (!text(item.explanation)) problems.push('missing explanation');
  if (!Number.isInteger(item.points) || item.points <= 0) problems.push('bad points');

  const optionsOk = () => {
    if (!Array.isArray(item.options) || item.options.length < 3) return problems.push('needs at least 3 options');
    if (!item.options.every(text)) problems.push('an option is empty');
    if (new Set(item.options).size !== item.options.length) problems.push('duplicate options');
    if (!Number.isInteger(item.correctIndex) || item.correctIndex < 0 || item.correctIndex >= item.options.length) {
      problems.push('correctIndex does not point at an option');
    }
  };

  switch (item.type) {
    case 'predict':
      if (!text(item.code)) problems.push('missing code');
      optionsOk();
      break;
    case 'missing-code':
      if (!text(item.codeTemplate) || !item.codeTemplate.includes(CODEIQ_BLANK)) problems.push(`codeTemplate needs a ${CODEIQ_BLANK} blank`);
      optionsOk();
      break;
    case 'data-type':
    case 'quiz':
      if (!text(item.question)) problems.push('missing question');
      optionsOk();
      break;
    case 'find-line': {
      if (!Array.isArray(item.lines) || item.lines.length < 3) { problems.push('needs at least 3 lines'); break; }
      if (!item.lines.every((l, i) => l.line === i + 1 && text(l.text))) problems.push('lines must be numbered 1..n with text');
      if (!item.lines.some(l => l.line === item.incorrectLineNumber)) problems.push('incorrectLineNumber is not one of the lines');
      break;
    }
    case 'order-code': {
      if (!Array.isArray(item.blocks) || item.blocks.length < 4) { problems.push('needs at least 4 blocks'); break; }
      const ids = item.blocks.map(b => b.id);
      if (!item.blocks.every(b => text(b.id) && text(b.text))) problems.push('a block is empty');
      if (new Set(ids).size !== ids.length) problems.push('duplicate block ids');
      if (!Array.isArray(item.correctOrder) || item.correctOrder.length !== ids.length ||
          !item.correctOrder.every(id => ids.includes(id)) || new Set(item.correctOrder).size !== ids.length) {
        problems.push('correctOrder must list every block id exactly once');
      }
      break;
    }
    default:
      problems.push(`unknown type ${item.type}`);
  }
  return problems;
}
