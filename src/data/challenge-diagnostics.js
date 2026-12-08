// challenge-diagnostics.js — realistic compiler / runtime output for every buggy starter.
//
// Each spec is a compact tuple: [at, kind, text, col?, more?]
//   at   substring that locates the faulty line in buggyCode. Line/column are computed from it,
//        so the numbers shown to the player can never drift from the code they see.
//        A trailing "#2" picks the 2nd matching line (e.g. 'with lock2:#2').
//   kind 'e'   compiler error           'w' compiler warning        'syn' Python SyntaxError
//        'py'  Python traceback         'r' runtime crash / sanitizer report
//        'x'   failed assertion / wrong output (a logic bug that still compiles and runs)
//   text message; may contain {loc} which expands to "file:line"
//   col  'end' puts the caret at the end of the line (e.g. a missing semicolon)
//   more optional extra lines appended verbatim (used when a challenge has several defects)

const FILE_BY_LANG = { c: 'main.c', cpp: 'main.cpp', python: 'main.py' };

function langOf(challenge) {
  return String(challenge.language || 'c').toLowerCase().replace('c++', 'cpp');
}

function fileFor(challenge) {
  const lang = langOf(challenge);
  if (lang === 'java') {
    const m = /public\s+(?:final\s+)?class\s+(\w+)/.exec(challenge.buggyCode || '');
    return (m ? m[1] : 'Solution') + '.java';
  }
  return FILE_BY_LANG[lang] || 'main.c';
}

function locate(code, rawAt) {
  const m = /^(.*)#(\d+)$/.exec(rawAt);
  const at = m ? m[1] : rawAt;
  let want = m ? Number(m[2]) : 1;
  const lines = String(code || '').split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const idx = lines[i].indexOf(at);
    if (idx >= 0 && --want === 0) return { line: i + 1, col: idx + 1, src: lines[i], lines, index: i };
  }
  return null;
}

// Name of the Python function that encloses a line, for realistic tracebacks.
function enclosingDef(where) {
  const indentOf = l => l.length - l.trimStart().length;
  const own = /^\s*def\s+(\w+)/.exec(where.src);
  if (own) return own[1];
  const myIndent = indentOf(where.src);
  for (let i = where.index - 1; i >= 0; i--) {
    const l = where.lines[i];
    if (!l.trim()) continue;
    const d = /^\s*def\s+(\w+)/.exec(l);
    if (d && indentOf(l) < myIndent) return d[1];
  }
  return '<module>';
}

/**
 * Turn a spec into the text a real toolchain would print.
 * Returns '' when the spec's anchor text is not found (the test-suite catches that).
 */
export function buildDiagnostic(challenge, spec) {
  if (!spec) return '';
  const [at, kind, rawText, colMode, more] = spec;
  const where = locate(challenge.buggyCode, at);
  if (!where) return '';
  const file = fileFor(challenge);
  const lang = langOf(challenge);
  const loc = `${file}:${where.line}`;
  const text = rawText.replace(/\{loc\}/g, loc);
  const col = colMode === 'end' ? where.src.length + 1 : where.col;
  const caret = ' '.repeat(Math.max(0, col - 1)) + '^';
  const gutter = String(where.line);
  let out = '';

  if (kind === 'e' || kind === 'w') {
    const label = kind === 'e' ? 'error' : 'warning';
    if (lang === 'java') {
      out = `${file}:${where.line}: ${label}: ${text}\n${where.src}\n${caret}`;
    } else {
      out = `${file}:${where.line}:${col}: ${label}: ${text}\n` +
        ` ${gutter} | ${where.src}\n` +
        ` ${' '.repeat(gutter.length)} | ${caret}`;
    }
  } else if (kind === 'syn') {
    const trimmed = where.src.trim();
    const pad = colMode === 'end' ? trimmed.length : 0;
    out = `  File "${file}", line ${where.line}\n    ${trimmed}\n    ${' '.repeat(pad)}^\n${text}`;
  } else if (kind === 'py') {
    out = `Traceback (most recent call last):\n  File "${file}", line ${where.line}, in ${enclosingDef(where)}\n    ${where.src.trim()}\n${text}`;
  } else {
    out = text; // 'r' and 'x' carry their own wording
  }

  if (more) out += '\n' + more;
  return out;
}

export const DIAGNOSTIC_SPECS = {
  // ---------------- Bug Village · C ----------------
  'beginner-001': ['if (flags & 2 == 2)', 'w', "suggest parentheses around comparison in operand of '&' [-Wparentheses]", undefined,
    'Expected output: Bit 1 set\nActual output:   (nothing)\n2 == 2 evaluates to 1 first, and (6 & 1) is 0.'],
  'beginner-002': ['if (x = 10)', 'w', 'suggest parentheses around assignment used as truth value [-Wparentheses]'],
  'beginner-003': ['done / total * 100', 'x', 'Expected output: Progress: 75.0%\nActual output:   Progress: 0.0%\nint / int truncates 75/100 to 0 before multiplying by 100 ({loc}).'],
  'beginner-004': ['printf("Pi is', 'w', "format '%d' expects argument of type 'int', but argument 2 has type 'double' [-Wformat=]"],
  'beginner-005': ['i >= 1; i++', 'x', 'Timeout / signed overflow: i starts at 5 and increments instead of decrementing ({loc}).'],
  'beginner-006': ['for (int i = 0; i > 5', 'x', 'Expected output:\n0\n1\n2\n3\n4\nActual output: (nothing)\nThe condition i > 5 is false on the very first check ({loc}).'],
  'beginner-007': ['int sum = 0;#2', 'w', "declaration of 'sum' shadows a previous local [-Wshadow]", undefined,
    'Expected output: Sum: 20\nActual output:   Sum: 0\nThe inner sum resets on every iteration while outer sum stays 0.'],
  'beginner-008': ['printf("Price', 'w', "format '%f' expects argument of type 'double', but argument 2 has type 'int' [-Wformat=]"],
  'beginner-009': ['total = total + 5', 'w', "'total' is used uninitialized [-Wuninitialized]"],
  'beginner-010': ['arr[3])', 'w', "array subscript 3 is above array bounds of 'int[3]' [-Warray-bounds]"],
  'beginner-boss': ['sum += scores[i]', 'w', "'sum' may be used uninitialized [-Wuninitialized]", undefined,
    'Expected output: Avg: 27.5\nActual: garbage/UB + out-of-bounds read scores[4] + integer division sum/4.'],

  // ---------------- Bug Village · Python ----------------
  'beginner-011': ['backup = scores', 'x', 'Expected output: 3\nActual output:   4\nbackup and scores point to the same list object ({loc}).'],
  'beginner-012': ['if is_member or is_admin', 'x', 'Expected output: Blocked\nActual output:   Allowed\n`and` binds tighter than `or`, bypassing the ban check ({loc}).'],
  'beginner-013': ['ordered = nums.sort()', 'x', 'Expected output: [1, 2, 3]\nActual output:   None\nlist.sort() sorts in-place and returns None ({loc}).'],
  'beginner-014': ['print("I am "', 'py', 'TypeError: can only concatenate str (not "int") to str'],
  'beginner-015': ['range(1, 5)', 'x', 'Expected output: 1 2 3 4 5 (one per line)\nActual output:   1 2 3 4\nrange(1, 5) stops before 5 ({loc}).'],

  // ---------------- Logic Forest · C ----------------
  'intermediate-001': ['while (i < 5)', 'x', 'Timeout: program exceeded 5000 ms.\nExpected: 0 1 2 3 4, then exit.\nActual: prints "0" forever. i is never incremented ({loc}).'],
  'intermediate-002': ['i < 5', 'x', 'assert(sum_to_five() == 15) failed: got 10.\nThe loop stops before i == 5 ({loc}).'],
  'intermediate-003': ['if (year % 4', 'x', 'assert(is_leap(1900) == 0) failed: got 1.\nThe && / || are mixed up: every multiple of 4 is accepted without checking the century rule ({loc}).'],
  'intermediate-004': ['p++', 'x', 'assert(value == 6) failed: after increment(&value) value is still 5.\n"p++" moves the pointer itself instead of changing the int it points to ({loc}).'],
  'intermediate-005': ['printf("One")', 'x', 'Expected output: One\nActual output:   OneTwo\ncase 1 falls through into case 2 because there is no break ({loc}).'],
  'intermediate-006': ['if (n == 0) return 0', 'x', 'assert(factorial(5) == 120) failed: got 0.\nThe base case returns 0, so every product collapses to 0 ({loc}).'],
  'intermediate-012': ["c >= '0' ||", 'x', "assert(is_digit('a') == 0) failed: got 1.\n\"||\" makes the range test true for every character ({loc})."],
  'intermediate-013': ['return b', 'x', 'assert(max(3, 9) == 9) failed: got 3.\nThe two return branches are swapped ({loc}).'],

  // ---------------- Logic Forest · Python ----------------
  'intermediate-007': ['lst=[]', 'x', 'Expected output:\n[1]\n[2]\nActual output:\n[1]\n[1, 2]\nThe default list is created once and shared between calls ({loc}).'],
  'intermediate-008': ['nums[-3:0]', 'x', 'Expected output: [3, 4, 5]\nActual output:   []\nThe slice [-3:0] stops at index 0, so it is empty ({loc}).'],
  'intermediate-009': ['lambda: i', 'x', 'Expected output: [0, 1, 2]\nActual output:   [2, 2, 2]\nEvery lambda closes over the same variable i ({loc}).'],
  'intermediate-010': ['length / 2', 'x', 'Expected output: 2\nActual output:   2.5\n"/" is true division in Python 3; use // for integer division ({loc}).'],
  'intermediate-011': ['else:', 'x', 'Expected output: True\nActual output:   False\nThe function returns on the first loop iteration ({loc}).'],
  'intermediate-014': ["d['b']", 'py', "KeyError: 'b'"],
  'intermediate-015': ['if nums == False', 'x', 'Expected output: Empty\nActual output:   (nothing)\n[] == False is False in Python, so the branch never runs ({loc}).'],
  'intermediate-boss': ['int(i ** 0.5)', 'x', 'Expected output: [2, 3, 5, 7]\nActual output:   [1, 2, 3, 4, 5, 7, 9]\n1 is not prime, and range(2, int(sqrt(i))) misses exact squares 4 and 9 ({loc}).'],

  // ---------------- Runtime Factory · C ----------------
  'advanced-001': ['printf("%d", *ptr)', 'r', "Segmentation fault (core dumped)\nAddressSanitizer: SEGV on unknown address 0x000000000000\n    #0 main {loc} (dereference of NULL pointer 'ptr')"],
  'advanced-002': ['strcpy(buffer', 'r', '*** stack smashing detected ***: terminated\nAddressSanitizer: stack-buffer-overflow\n    WRITE of size 12 into buffer[5] at {loc}'],
  'advanced-003': ['if (len <= 0', 'r', 'LeakSanitizer: detected memory leaks\nDirect leak of 256 byte(s) in 1 object(s) when process_packet(-5) returns early at {loc}'],
  'advanced-004': ['return &x', 'w', 'function returns address of local variable [-Wreturn-local-addr]'],
  'advanced-005': ['printf("%d", *p)', 'r', 'AddressSanitizer: heap-use-after-free on address 0x602000000010\n    READ of size 4 at {loc}: *p is read after free(p)'],
  'advanced-006': ['recurse();', 'r', 'AddressSanitizer: stack-overflow (call depth > 261000)\n    #0 recurse {loc}\nSegmentation fault (core dumped)'],
  'advanced-boss': ['strcpy(str', 'r', 'AddressSanitizer: heap-buffer-overflow: strcpy writes 12 bytes into a 5-byte region at {loc}\nAddressSanitizer: attempting double-free on 0x602000000010 (second free(str) at main.c:7)'],

  // ---------------- Runtime Factory · Python ----------------
  'advanced-007': ['sum([1, 2, "3"])', 'py', "TypeError: unsupported operand type(s) for +: 'int' and 'str'"],
  'advanced-008': ['print(lst[i])', 'py', 'IndexError: list index out of range', undefined, 'Output before the crash: 1 2 3'],
  'advanced-009': ["counts['b'] += 1", 'py', "KeyError: 'b'"],
  'advanced-010': ['return fib(n-1)', 'py', 'RecursionError: maximum recursion depth exceeded'],

  // ---------------- Memory Graveyard · Python ----------------
  'dsa-001': ['low = mid', 'x', 'Timeout: binary_search([1, 2, 3, 4, 5], 5) never returns.\nlow and high stop moving once they are adjacent ({loc}); use mid + 1 / mid - 1.'],
  'dsa-004': ['self.items.pop()', 'py', 'IndexError: pop from empty list'],
  'dsa-006': ['left.pop()', 'x', 'assert merge([1, 3, 5], [2, 4, 6]) == [1, 2, 3, 4, 5, 6] failed: got [5, 3, 1, 2, 4, 6].\npop() removes the last element, not the smallest one ({loc}).'],
  'dsa-007': ['print(node.val)', 'x', 'Expected in-order output: 1 2 3 4 5\nActual output:   a pre-order walk (root first)\nThe node is printed before its left subtree ({loc}).'],
  'dsa-008': ['while table[idx]', 'py', 'IndexError: list index out of range', undefined, 'The probe index runs past the end of the table instead of wrapping around to 0.'],
  'dsa-009': ['for i in range(1, len(arr))', 'x', 'assert rotate([1, 2, 3, 4]) == [4, 1, 2, 3] failed: got [4, 1, 1, 1].\nShifting left-to-right overwrites values before they are copied ({loc}).'],
  'dsa-010': ['heap[i] > heap[parent]', 'x', 'Heap invariant violated: sift_up on a min-heap moved the LARGER child above its parent ({loc}).'],
  'dsa-boss': ['x < pivot', 'x', 'assert quicksort([3, 1, 2, 3]) == [1, 2, 3, 3] failed: got [1, 2, 3].\nElements equal to the pivot are dropped by the two strict comparisons ({loc}).'],

  // ---------------- Memory Graveyard · C ----------------
  'dsa-002': ['void swap(int a, int b)', 'x', 'assert(x == 2 && y == 1) failed after swap(x, y): got x == 1, y == 2.\nC passes arguments by value, so only the copies were swapped ({loc}).'],
  'dsa-003': ['current->next = current->next->next', 'r', 'AddressSanitizer: heap-use-after-free\n    READ of size 8 at {loc}: current->next->next is read after free(current->next)'],
  'dsa-005': ['tail = 1', 'x', 'Queue wrap error: after MAX_SIZE enqueues the tail jumps to 1, skipping slot 0 and leaving a hole ({loc}).'],

  // ---------------- Algorithm Arena ----------------
  'algo-001': ['visited.add(node)', 'x', "Node 'c' is dequeued and expanded twice for graph {'a': ['b', 'c'], 'b': ['c'], 'c': []}.\nA node is only marked visited after it is dequeued, so it can be queued many times ({loc})."],
  'algo-002': ['def fib(n, memo={})', 'x', 'assert fib(0) == 0 failed: RecursionError: maximum recursion depth exceeded (fib(0) recurses on n = -1, -2, ...).\nThe default memo={} is also created once and shared between calls ({loc}).'],
  'algo-003': ['if node in visited: return True', 'x', "assert has_cycle({'a': ['b', 'c'], 'b': ['d'], 'c': ['d'], 'd': []}) == False failed: got True.\nReaching a node twice by different paths is not a cycle; track the current DFS path ({loc})."],
  'algo-004': ['s = arr[l] + arr[r]', 'py', 'IndexError: list index out of range'],
  'algo-005': ['heapq.heappush(q, (1, Task("B")))', 'py', "TypeError: '<' not supported between instances of 'Task' and 'Task'"],
  'algo-006': ['x->right = y;', 'x', 'Red-black invariant violated: y->parent still points at its old parent after rotate_right, so tree traversal breaks ({loc}).'],
  'algo-007': ['lru = self.tail.prev', 'x', 'assert len(cache.cache) <= capacity failed: the evicted key is still in the hash table.\nA later get() returns a node that was already unlinked ({loc}).'],

  // ---------------- Kernel Fortress ----------------
  'kernel-001': ['return max(processes', 'x', 'assert get_next_process([(1, 3), (2, 1), (3, 2)]) == (2, 1) failed: got (1, 3).\nA lower priority number means HIGHER priority ({loc}).'],
  'kernel-002': ['with lock2:#2', 'x', 'Deadlock detected: thread_a holds lock1 and waits for lock2 while thread_b holds lock2 and waits for lock1 ({loc}).\nAcquire locks in one global order.'],
  'kernel-003': ['self.cache.pop(0)', 'x', 'FIFO violation: the page evicted is the newest one (index 0), not the oldest ({loc}).'],
  'kernel-004': ['pid > 0', 'x', 'Output: the parent prints "I am child" and the child prints "I am parent".\nfork() returns 0 in the child and the child\'s PID in the parent ({loc}).'],
  'kernel-005': ['b > blocks[best_idx]', 'x', 'assert best_fit([100, 500, 200, 300], 150) == 2 failed: got 1.\nBest fit must choose the SMALLEST block that still fits ({loc}).'],
  'kernel-006': ['while (lock->locked == 1)', 'x', 'ThreadSanitizer: data race at {loc}\nTwo threads can both read locked == 0 before either writes 1: acquisition is not atomic (use __sync_lock_test_and_set).'],
  'kernel-007': ['vaddr >> 36', 'x', 'assert(get_pml4_index(0x0000FF8000000000) == 0x1FF) failed: got 0xF8.\nThe PML4 index lives in bits 47:39, so shift by 39, not 36 ({loc}).'],

  // ---------------- C++ ----------------
  'cpp-001': ['cout <<', 'e', "'cout' was not declared in this scope; did you mean 'std::cout'?"],
  'cpp-002': ['void append_bonus', 'x', "assert(scores.size() == 4) failed: got 3.\nappend_bonus received a copy, so the caller's vector never changes ({loc})."],
  'cpp-003': ['delete arr', 'w', "'void operator delete(void*)' called on pointer returned from a mismatched allocation function [-Wmismatched-new-delete]", undefined,
    "main.cpp:2:18: note: returned from 'void* operator new [](std::size_t)'"],
  'cpp-004': ['~Base()', 'w', "'class Base' has virtual functions but non-virtual destructor [-Wnon-virtual-dtor]", undefined,
    'Runtime: deleting a Derived through a Base* skips ~Derived(), so buf is never freed.'],
  'cpp-005': ['v.erase(it)', 'r', 'AddressSanitizer: heap-use-after-free\n    iterator invalidated by vector::erase at {loc}\nhint: it = v.erase(it); only advance the iterator when nothing was erased'],
  'cpp-006': ['std::shared_ptr<Node> prev', 'x', 'LeakSanitizer: detected memory leaks\nDirect leak of 2 object(s) of type Node: next/prev form a shared_ptr cycle, so the reference count never reaches 0 ({loc}).'],

  // ---------------- Java ----------------
  'java-001': ['input == "HUNTER_KEY"', 'x', 'Test failed: Auth.verify(new String("HUNTER_KEY")) returned false, expected true.\n== compares object references, not string contents ({loc}).'],
  'java-002': ['int bonus = baseBonus', 'r', 'Exception in thread "main" java.lang.NullPointerException: Cannot invoke "java.lang.Integer.intValue()" because "baseBonus" is null\n\tat Calculator.addBonus({loc})'],
  'java-003': ['messages.remove(msg)', 'r', 'Exception in thread "main" java.util.ConcurrentModificationException\n\tat java.base/java.util.ArrayList$Itr.checkForComodification(ArrayList.java:1095)\n\tat java.base/java.util.ArrayList$Itr.next(ArrayList.java:1049)\n\tat Cleaner.removeSpam({loc})'],
  'java-004': ['BufferedReader br', 'x', "Resource leak: BufferedReader 'br' is never closed (opened at {loc}).\nRepeated calls end in java.io.IOException: Too many open files"],
  'java-005': ['public boolean equals', 'w', '[overrides] Class Point overrides equals, but neither it nor any superclass overrides hashCode method', undefined,
    'Runtime: new HashSet<>(List.of(new Point(1, 2))).contains(new Point(1, 2)) returns false, expected true'],
  'java-006': ['private static ServiceRegistry instance', 'x', "Data race: another thread may observe a non-null 'instance' before its constructor has finished (double-checked locking without volatile). Field declared at {loc}."]
};

/** Attach `diagnostic` to a challenge object using its inline `diag` spec or the table above. */
export function attachDiagnostic(challenge) {
  if (!challenge || challenge.mode === 'predict-output' || challenge.diagnostic) return challenge;
  const spec = challenge.diag || DIAGNOSTIC_SPECS[challenge.id];
  const built = buildDiagnostic(challenge, spec);
  if (built) challenge.diagnostic = built;
  return challenge;
}
