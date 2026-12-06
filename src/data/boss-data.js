// boss-data.js — Module 5: Boss Battles (Special High-Stakes Multi-Bug Encounters)

export const bossBattles = [
  {
    id: 'boss-village-elder',
    name: 'The Village Elder',
    title: 'Guardian of Syntax',
    zone: 'Bug Village',
    icon: '🧙‍♂️',
    maxHp: 3,
    timeLimitSeconds: 300,
    xpReward: 600,
    coinReward: 150,
    difficulty: 'Challenging',
    subtitle: 'Triple-Syntax Corruption in C',
    briefing: 'The Village Elder tests your mastery of the fundamentals. This single C program contains 3 distinct syntax mistakes: a missing semicolon, an invalid loop signature delimiter, and an incorrect float format specifier in printf. Fix all 3 to deplete the boss HP to 0!',
    language: 'c',
    stageCount: 3,
    buggyCode: `#include <stdio.h>\n\nint main() {\n    int sum = 0\n    for (int i = 0; i <= 3 i++) {\n        sum = sum + i;\n    }\n    printf("Sum is %f", sum);\n    return 0;\n}`,
    correctCode: `#include <stdio.h>\n\nint main() {\n    int sum = 0;\n    for (int i = 0; i <= 3; i++) {\n        sum = sum + i;\n    }\n    printf("Sum is %d", sum);\n    return 0;\n}`,
    bugs: [
      { id: 1, name: 'Missing Semicolon', line: 4, desc: 'Missing semicolon after int sum = 0' },
      { id: 2, name: 'Malformed For-Loop', line: 5, desc: 'Missing semicolon between condition and increment in for loop' },
      { id: 3, name: 'Format Mismatch', line: 8, desc: 'Used %f float specifier to print an integer' }
    ],
    hints: [
      'Line 4 is missing statement punctuation.',
      'Check the two semicolons inside the for(...) parentheses.',
      'Integer sum should be printed using %d, not %f.'
    ]
  },
  {
    id: 'boss-logic-phantom',
    name: 'The Logic Phantom',
    title: 'Twister of Loops & Pointers',
    zone: 'Logic Forest',
    icon: '👻',
    maxHp: 3,
    timeLimitSeconds: 360,
    xpReward: 750,
    coinReward: 200,
    difficulty: 'Hard',
    subtitle: 'Pointer arithmetic, loop termination, and break fallthrough',
    briefing: 'The Phantom manipulates memory pointers and conditional flow. Fix the loop boundaries, pointer dereference, and switch fallthrough to banish the specter.',
    language: 'c',
    stageCount: 3,
    buggyCode: `#include <stdio.h>\n\nvoid increment_score(int *p) {\n    p++; // Bug 1: advancing pointer instead of value\n}\n\nint main() {\n    int score = 0;\n    int mode = 1;\n    \n    switch (mode) {\n        case 1: printf("Start "); // Bug 2: fallthrough\n        case 2: printf("Running\\n"); break;\n    }\n    \n    for (int i = 0; i > 3; i++) { // Bug 3: inverted condition\n        increment_score(&score);\n    }\n    return 0;\n}`,
    correctCode: `#include <stdio.h>\n\nvoid increment_score(int *p) {\n    (*p)++;\n}\n\nint main() {\n    int score = 0;\n    int mode = 1;\n    \n    switch (mode) {\n        case 1: printf("Start "); break;\n        case 2: printf("Running\\n"); break;\n    }\n    \n    for (int i = 0; i < 3; i++) {\n        increment_score(&score);\n    }\n    return 0;\n}`,
    bugs: [
      { id: 1, name: 'Pointer Increment', line: 4, desc: 'p++ moves address rather than (*p)++' },
      { id: 2, name: 'Switch Fallthrough', line: 12, desc: 'case 1 lacks a break statement' },
      { id: 3, name: 'Reversed Comparison', line: 16, desc: 'i > 3 prevents loop from ever executing' }
    ],
    hints: [
      'Use (*p)++ to increment the pointed integer value.',
      'Add break; after printf("Start ");.',
      'Change i > 3 to i < 3.'
    ]
  },
  {
    id: 'boss-memory-golem',
    name: 'The Memory Golem',
    title: 'Beast of Dangling Allocations',
    zone: 'Memory Graveyard',
    icon: '🗿',
    maxHp: 3,
    timeLimitSeconds: 420,
    xpReward: 900,
    coinReward: 250,
    difficulty: 'Extreme',
    subtitle: 'Dynamic Allocation, Heap Leak, and Buffer Overflow',
    briefing: 'The Memory Golem feeds on unallocated heap buffers and segmentation faults. Repair the malloc sizing, check for NULL return, and free the allocated buffer before returning!',
    language: 'c',
    stageCount: 3,
    buggyCode: `#include <stdio.h>\n#include <stdlib.h>\n\nint* create_buffer(int size) {\n    // Bug 1: allocated size in bytes without sizeof(int)\n    int *buf = (int*)malloc(size);\n    // Bug 2: missing NULL check\n    for (int i = 0; i < size; i++) {\n        buf[i] = i * 10;\n    }\n    return buf;\n}\n\nint main() {\n    int *data = create_buffer(5);\n    // Bug 3: data is never freed before program exit\n    return 0;\n}`,
    correctCode: `#include <stdio.h>\n#include <stdlib.h>\n\nint* create_buffer(int size) {\n    int *buf = (int*)malloc(size * sizeof(int));\n    if (buf == NULL) return NULL;\n    for (int i = 0; i < size; i++) {\n        buf[i] = i * 10;\n    }\n    return buf;\n}\n\nint main() {\n    int *data = create_buffer(5);\n    free(data);\n    return 0;\n}`,
    bugs: [
      { id: 1, name: 'Allocation Sizing', line: 6, desc: 'malloc(size) needs malloc(size * sizeof(int))' },
      { id: 2, name: 'Missing Null Check', line: 7, desc: 'Must check if buf == NULL before accessing' },
      { id: 3, name: 'Memory Leak', line: 16, desc: 'free(data) must be called before main returns' }
    ],
    hints: [
      'In C, malloc expects total bytes: size * sizeof(int).',
      'Check if (buf == NULL) return NULL; before using it.',
      'Always call free(data); in main.'
    ]
  },
  {
    id: 'boss-kernel-overlord',
    name: 'The Kernel Overlord',
    title: 'Ruler of Concurrency & Ring 0',
    zone: 'Kernel Fortress',
    icon: '⚡',
    maxHp: 3,
    timeLimitSeconds: 480,
    xpReward: 1200,
    coinReward: 350,
    difficulty: 'Legendary',
    subtitle: 'Race Condition, Lock Inversion & Address Shift',
    briefing: 'The Ultimate Boss of HUNT. The Kernel Overlord rules low-level scheduling and concurrency. Solve the race condition, correct the page table shift, and eliminate circular deadlock.',
    language: 'c',
    stageCount: 3,
    buggyCode: `// 64-bit Kernel Synchronization & Translation\ntypedef struct { volatile int locked; } spinlock_t;\n\nvoid spin_lock(spinlock_t *lock) {\n    while (lock->locked == 1) {} // Bug 1: Non-atomic spinlock\n    lock->locked = 1;\n}\n\nuint64_t get_pml4_index(uint64_t vaddr) {\n    return (vaddr >> 36) & 0x1FF; // Bug 2: PML4 starts at bit 39, not 36\n}`,
    correctCode: `// 64-bit Kernel Synchronization & Translation\ntypedef struct { volatile int locked; } spinlock_t;\n\nvoid spin_lock(spinlock_t *lock) {\n    while (__sync_lock_test_and_set(&(lock->locked), 1)) {}\n}\n\nuint64_t get_pml4_index(uint64_t vaddr) {\n    return (vaddr >> 39) & 0x1FF;\n}`,
    bugs: [
      { id: 1, name: 'Race Condition in Spinlock', line: 5, desc: 'Non-atomic check-then-set allows simultaneous acquisition' },
      { id: 2, name: 'PML4 Shift Offset', line: 10, desc: 'PML4 requires a 39-bit right shift in x86-64 4-level paging' }
    ],
    hints: [
      'Use the compiler atomic builtin __sync_lock_test_and_set.',
      'PML4 index calculation requires shifting by 39 bits.'
    ]
  }
];

export function getAllBossBattles() {
  return bossBattles;
}

export function getBossById(id) {
  return bossBattles.find(b => b.id === id);
}
