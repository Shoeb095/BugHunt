// codeiq-data.js — Module 4: Code IQ (Interactive Rapid-Fire Programming Activities)

export const codeIqCategories = [
  { id: 'all', name: 'All Activities' },
  { id: 'predict', name: 'Predict the Output' },
  { id: 'find-line', name: 'Find the Incorrect Line' },
  { id: 'missing-code', name: 'Fill the Missing Code' },
  { id: 'data-type', name: 'Choose the Data Type' },
  { id: 'order-code', name: 'Arrange Code Order' },
  { id: 'quiz', name: 'Rapid Quiz' }
];

export const codeIqItems = [
  // 1. Predict the Output
  {
    id: 'iq-predict-1',
    type: 'predict',
    title: 'Pre vs Post Increment',
    language: 'c',
    points: 25,
    code: `#include <stdio.h>\nint main() {\n    int a = 5;\n    int b = a++;\n    int c = ++a;\n    printf("%d %d %d", a, b, c);\n    return 0;\n}`,
    options: ['7 5 7', '6 5 6', '7 6 7', '5 5 7'],
    correctIndex: 0,
    explanation: 'Initial a=5. b=a++ sets b=5, then a becomes 6. c=++a increments a to 7 first, then sets c=7. So a=7, b=5, c=7.'
  },
  {
    id: 'iq-predict-2',
    type: 'predict',
    title: 'String & Integer Multiplication',
    language: 'python',
    points: 20,
    code: `x = "3"\ny = 2\nprint(x * y + "4")`,
    options: ['"334"', '"10"', '"324"', 'TypeError'],
    correctIndex: 0,
    explanation: '"3" * 2 produces "33". Then concatenating "4" yields "334".'
  },
  {
    id: 'iq-predict-3',
    type: 'predict',
    title: 'Boolean Integer Arithmetic',
    language: 'python',
    points: 25,
    code: `print(True + True * False + 5)`,
    options: ['6', '5', '7', 'True'],
    correctIndex: 0,
    explanation: 'In Python, True is 1 and False is 0. Multiplication takes precedence: True * False = 1 * 0 = 0. Then 1 + 0 + 5 = 6.'
  },

  // 2. Find the Incorrect Line
  {
    id: 'iq-find-line-1',
    type: 'find-line',
    title: 'Pointer Address Arithmetic Trap',
    language: 'c',
    points: 30,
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
    explanation: 'Line 4 assigns integer `count` directly to pointer `int *p`. It must take the address using the address-of operator: `int *p = &count;`.'
  },
  {
    id: 'iq-find-line-2',
    type: 'find-line',
    title: 'Tuple Immutability Violation',
    language: 'python',
    points: 25,
    lines: [
      { line: 1, text: 'coords = (10, 20, 30)' },
      { line: 2, text: 'x = coords[0]' },
      { line: 3, text: 'coords[1] = 99' },
      { line: 4, text: 'print(coords)' }
    ],
    incorrectLineNumber: 3,
    explanation: 'Line 3 attempts to mutate item `coords[1]`. In Python, tuples are immutable; modifying elements raises `TypeError: \'tuple\' object does not support item assignment`.'
  },

  // 3. Fill the Missing Code
  {
    id: 'iq-missing-1',
    type: 'missing-code',
    title: 'Dynamic Array Allocation in C',
    language: 'c',
    points: 30,
    codeTemplate: `int *arr = (int*) _____ (5 * sizeof(int));\nif (arr != NULL) {\n    arr[0] = 42;\n}`,
    options: ['malloc', 'allocate', 'new', 'calloc_bytes'],
    correctIndex: 0,
    explanation: 'In C standard library `<stdlib.h>`, dynamic memory allocation on the heap is performed using `malloc(bytes)`.'
  },
  {
    id: 'iq-missing-2',
    type: 'missing-code',
    title: 'List Comprehension Filter',
    language: 'python',
    points: 25,
    codeTemplate: `numbers = [1, 2, 3, 4, 5, 6]\nevens = [n for n in numbers _____]`,
    options: ['if n % 2 == 0', 'where n % 2 == 0', 'filter n % 2 == 0', 'when n % 2 == 0'],
    correctIndex: 0,
    explanation: 'Python list comprehensions use the trailing `if <condition>` syntax to filter elements.'
  },

  // 4. Choose the Correct Data Type
  {
    id: 'iq-type-1',
    type: 'data-type',
    title: 'GPS Coordinates Precision',
    language: 'c',
    points: 20,
    question: 'Which C data type should be used to store latitude 37.774929532 with high precision without truncation?',
    options: ['double', 'int', 'char', 'short'],
    correctIndex: 0,
    explanation: '`double` provides 64-bit IEEE 754 double precision floating point (~15-17 decimal digits of precision), whereas `float` only has ~7 digits.'
  },
  {
    id: 'iq-type-2',
    type: 'data-type',
    title: 'Unique User IDs Lookup',
    language: 'python',
    points: 20,
    question: 'Which Python data structure provides O(1) average time complexity for checking if a user ID exists and enforces uniqueness?',
    options: ['set', 'list', 'tuple', 'deque'],
    correctIndex: 0,
    explanation: 'A `set` uses an underlying hash table to guarantee element uniqueness and provide O(1) membership testing (`id in active_users`).'
  },

  // 5. Arrange Code in Order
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
    explanation: 'The function signature defines inputs, the loop traverses each element from 0 to n-1, returns the matching index early, and falls through to return -1 if unfound.'
  },

  // 6. Quick Quiz
  {
    id: 'iq-quiz-1',
    type: 'quiz',
    title: 'Pointer Size on 64-Bit OS',
    language: 'c',
    points: 20,
    question: 'On a 64-bit operating system, what is the value of `sizeof(char*)`?',
    options: ['8 bytes', '1 byte', '4 bytes', 'Depends on string length'],
    correctIndex: 0,
    explanation: 'On a 64-bit architecture, ALL memory pointers (`char*`, `int*`, `void*`) occupy 8 bytes (64 bits) because they must store a 64-bit virtual memory address.'
  },
  {
    id: 'iq-quiz-2',
    type: 'quiz',
    title: 'Short-Circuit Evaluation',
    language: 'python',
    points: 20,
    question: 'In the expression `False and unknown_function()`, what happens to `unknown_function()`?',
    options: [
      'It is never called or executed because `and` short-circuits on False.',
      'It executes first, then compares with False.',
      'It raises a NameError immediately.',
      'It runs in a separate thread.'
    ],
    correctIndex: 0,
    explanation: 'Boolean `and` short-circuits. Because the left side is False, the overall expression can never be True, so the interpreter never evaluates the right-hand operand.'
  }
];

export function getAllCodeIqItems() {
  return codeIqItems;
}

export function getCodeIqByCategory(type) {
  if (type === 'all') return codeIqItems;
  return codeIqItems.filter(item => item.type === type);
}
