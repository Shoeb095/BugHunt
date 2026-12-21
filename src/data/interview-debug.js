// interview-debug.js — Interview Vault, Tab B: Multi-Line Code Debugging Arena (16 challenges, 4 per language).
// Each buggyCode is 12-25 lines. correctCode is the reference fix; altSolutions are other accepted fixes. The in-app
// check is the token-based verifier (src/game/verifier.js): code is never executed in the browser.
//
// Test evidence (scripts/interview-vault-tests.js):
//   Python  -> every `tests[].call` is EXECUTED against buggyCode and correctCode; the printed repr() must equal
//              `buggy` and `expected` respectively. Items marked `slow` also run a timing comparison.
//   C/C++/Java -> no compiler is available in this environment, so these are hand-traced and structurally checked
//              (balanced tokens, verifier accepts the reference and rejects the starter). `buggy` describes the symptom.
// Company tags describe the interview pattern a challenge is modelled on; they are not official past-paper claims.

const R = String.raw;

export const debugItems = [
  // ======================================================================= Python
  {
    id: 'iv-d-01', company: 'google', tier: 'fresher', language: 'python', year: '2026', sourceType: 'Style',
    title: 'Binary Search Misses the Last Candidate',
    topic: 'Off-by-one in loop bounds',
    scenario: 'binary_search finds most values in a sorted list, but it sometimes reports -1 for a value that is clearly present: look-ups for the last element, and for one-element lists, fail. Fix the function so every present value is found and every absent value returns -1.',
    tests: [
      { name: 'Middle element', call: 'binary_search([1, 3, 5, 7, 9], 5)', expected: '2', buggy: '2' },
      { name: 'Largest element', call: 'binary_search([1, 3, 5, 7, 9], 9)', expected: '4', buggy: '-1' },
      { name: 'One-element list', call: 'binary_search([4], 4)', expected: '0', buggy: '-1' },
      { name: 'contains_all on present values', call: 'contains_all([2, 4, 6], [2, 6])', expected: 'True', buggy: 'False' }
    ],
    buggyCode: R`def binary_search(nums, target):
    """Return the index of target in the sorted list nums, or -1."""
    lo, hi = 0, len(nums) - 1
    while lo < hi:
        mid = (lo + hi) // 2
        if nums[mid] == target:
            return mid
        if nums[mid] < target:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1


def contains_all(nums, wanted):
    """True when every value in wanted appears in the sorted list nums."""
    return all(binary_search(nums, w) != -1 for w in wanted)`,
    correctCode: R`def binary_search(nums, target):
    """Return the index of target in the sorted list nums, or -1."""
    lo, hi = 0, len(nums) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        if nums[mid] == target:
            return mid
        if nums[mid] < target:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1


def contains_all(nums, wanted):
    """True when every value in wanted appears in the sorted list nums."""
    return all(binary_search(nums, w) != -1 for w in wanted)`,
    altSolutions: [],
    hints: [
      'Trace a one-element list: what are lo and hi, and does the loop body ever run?',
      'lo and hi are both inclusive indexes. When they are equal there is still one candidate left to check.'
    ],
    interviewer: {
      rootCause: 'The loop uses lo < hi although [lo, hi] is an inclusive range. When lo == hi exactly one candidate remains, and the loop exits without ever testing it. The loop condition must be lo <= hi.',
      edgeCases: 'Empty list (hi = -1, returns -1), single element, target at either end, target smaller or larger than everything, duplicates (any matching index is acceptable unless a first/last occurrence is requested).',
      complexity: 'O(log n) time because the range halves each iteration, O(1) extra space. State the loop invariant: "if the target exists, it lies in nums[lo..hi]".'
    }
  },
  {
    id: 'iv-d-02', company: 'accenture', tier: 'fresher', language: 'python', year: '2024', sourceType: 'Pattern',
    title: 'The Task Queue That Remembers',
    topic: 'Mutable default argument',
    scenario: 'Each team should get its own fresh task queue, so morning_standup() should always produce two lists of one task each and summary() should return (1, 1). Instead the numbers grow every time it is called. Fix add_task without changing its signature for callers.',
    tests: [
      { name: 'First summary()', call: 'summary()', expected: '(1, 1)', buggy: '(2, 2)' },
      { name: 'Second summary() must not accumulate', call: 'summary()', expected: '(1, 1)', buggy: '(4, 4)' }
    ],
    buggyCode: R`def add_task(task, queue=[]):
    """Append task to queue (a new queue when none is given) and return it."""
    queue.append(task)
    return queue


def morning_standup():
    team_a = add_task("write tests")
    team_b = add_task("review PR")
    return team_a, team_b


def summary():
    a, b = morning_standup()
    return len(a), len(b)`,
    correctCode: R`def add_task(task, queue=None):
    """Append task to queue (a new queue when none is given) and return it."""
    if queue is None:
        queue = []
    queue.append(task)
    return queue


def morning_standup():
    team_a = add_task("write tests")
    team_b = add_task("review PR")
    return team_a, team_b


def summary():
    a, b = morning_standup()
    return len(a), len(b)`,
    altSolutions: [
      R`def add_task(task, queue=None):
    """Append task to queue (a new queue when none is given) and return it."""
    queue = [] if queue is None else queue
    queue.append(task)
    return queue


def morning_standup():
    team_a = add_task("write tests")
    team_b = add_task("review PR")
    return team_a, team_b


def summary():
    a, b = morning_standup()
    return len(a), len(b)`
    ],
    hints: [
      'When does Python evaluate the expression [] in a default argument: on every call, or once?',
      'Use None as the default and create the list inside the function body when the caller did not supply one.'
    ],
    interviewer: {
      rootCause: 'Default argument values are evaluated once, when the def statement runs. The [] object is therefore shared by every call that omits queue, so both teams (and every later call) append to the same list. The fix is the None-sentinel idiom.',
      edgeCases: 'A caller passing their own empty list must still get that same list back (so test "is None", not "not queue"); callers passing a non-empty list are unaffected; thread safety is not the issue here, shared state is.',
      complexity: 'O(1) per call, O(1) extra space. The follow-up question is usually "what other defaults have this problem?": dicts, sets and any mutable instance such as datetime.now() evaluated at definition time.'
    }
  },
  {
    id: 'iv-d-03', company: 'microsoft', tier: 'experienced', language: 'python', year: '2023', sourceType: 'Style',
    title: 'Two-Sum Time Limit',
    topic: 'O(n²) nested loop to refactor',
    scenario: 'two_sum returns an index pair (i, j) with i < j whose values add up to target, or None. It is correct but the grader reports "Time Limit Exceeded" on lists of tens of thousands of numbers. Refactor it to run in linear time without changing its results for inputs that have a unique answer.',
    tests: [
      { name: 'Classic pair', call: 'two_sum([2, 7, 11, 15], 9)', expected: '(0, 1)', buggy: '(0, 1)' },
      { name: 'Pair at the end', call: 'two_sum([3, 2, 4], 6)', expected: '(1, 2)', buggy: '(1, 2)' },
      { name: 'No pair in 50,000 numbers (1 s limit)', call: 'two_sum(list(range(2500)), -1)', expected: 'None', buggy: 'None', slow: true, buggyNote: 'Time Limit Exceeded: about 1.25 billion comparisons at n = 50,000' }
    ],
    buggyCode: R`def two_sum(nums, target):
    """Return indices (i, j), i < j, with nums[i] + nums[j] == target, else None."""
    n = len(nums)
    for i in range(n):
        for j in range(i + 1, n):
            if nums[i] + nums[j] == target:
                return (i, j)
    return None


def pairs_for_targets(nums, targets):
    """Answer many queries against the same list."""
    return [two_sum(nums, t) for t in targets]`,
    correctCode: R`def two_sum(nums, target):
    """Return indices (i, j), i < j, with nums[i] + nums[j] == target, else None."""
    seen = {}
    for j, value in enumerate(nums):
        i = seen.get(target - value)
        if i is not None:
            return (i, j)
        seen[value] = j
    return None


def pairs_for_targets(nums, targets):
    """Answer many queries against the same list."""
    return [two_sum(nums, t) for t in targets]`,
    altSolutions: [
      R`def two_sum(nums, target):
    """Return indices (i, j), i < j, with nums[i] + nums[j] == target, else None."""
    seen = {}
    for j, value in enumerate(nums):
        if target - value in seen:
            return (seen[target - value], j)
        seen[value] = j
    return None


def pairs_for_targets(nums, targets):
    """Answer many queries against the same list."""
    return [two_sum(nums, t) for t in targets]`,
      R`def two_sum(nums, target):
    """Return indices (i, j), i < j, with nums[i] + nums[j] == target, else None."""
    seen = {}
    for j in range(len(nums)):
        need = target - nums[j]
        if need in seen:
            return (seen[need], j)
        seen[nums[j]] = j
    return None


def pairs_for_targets(nums, targets):
    """Answer many queries against the same list."""
    return [two_sum(nums, t) for t in targets]`
    ],
    hints: [
      'For every value you only need to know whether its complement target - value has already been seen. What structure answers that in O(1)?',
      'Walk the list once, store value -> index in a dict, and look up target - value before inserting the current value.'
    ],
    interviewer: {
      rootCause: 'The pair search compares every i with every later j: n(n-1)/2 comparisons. The question "have I seen target - x?" can be answered by a hash lookup in O(1) average time, collapsing the inner loop.',
      edgeCases: 'Duplicate values (the same number twice, such as [3, 3] with target 6), negative numbers and zero, no answer, a single element, and using the same index twice (look up before inserting the current value).',
      complexity: 'From O(n²) time and O(1) space to O(n) average time and O(n) space. Mention the trade-off, and that sorting plus two pointers gives O(n log n) time with O(1) extra space when indexes are not needed.'
    }
  },
  {
    id: 'iv-d-04', company: 'infosys', tier: 'fresher', language: 'python', year: '2025', sourceType: 'Pattern',
    title: 'Removing Failures Skips Some',
    topic: 'Mutating a list while iterating',
    scenario: 'remove_failed should drop every score below 40, but some failing scores survive, which also makes pass_rate wrong. Fix remove_failed so every failing score is removed and the passing scores keep their order.',
    tests: [
      { name: 'Two failures in a row', call: 'remove_failed([10, 20, 70, 80])', expected: '[70, 80]', buggy: '[20, 70, 80]' },
      { name: 'Two failures then a pass', call: 'remove_failed([5, 6, 90])', expected: '[90]', buggy: '[6, 90]' },
      { name: 'pass_rate', call: 'pass_rate([10, 20, 70, 80])', expected: '0.5', buggy: '0.75' }
    ],
    buggyCode: R`def remove_failed(results):
    """Drop every failing score (below 40) from the list and return it."""
    for r in results:
        if r < 40:
            results.remove(r)
    return results


def pass_rate(results):
    """Fraction of scores that pass."""
    kept = remove_failed(list(results))
    return len(kept) / len(results) if results else 0.0`,
    correctCode: R`def remove_failed(results):
    """Drop every failing score (below 40) from the list and return it."""
    for r in results[:]:
        if r < 40:
            results.remove(r)
    return results


def pass_rate(results):
    """Fraction of scores that pass."""
    kept = remove_failed(list(results))
    return len(kept) / len(results) if results else 0.0`,
    altSolutions: [
      R`def remove_failed(results):
    """Drop every failing score (below 40) from the list and return it."""
    for r in list(results):
        if r < 40:
            results.remove(r)
    return results


def pass_rate(results):
    """Fraction of scores that pass."""
    kept = remove_failed(list(results))
    return len(kept) / len(results) if results else 0.0`,
      R`def remove_failed(results):
    """Drop every failing score (below 40) from the list and return it."""
    results[:] = [r for r in results if r >= 40]
    return results


def pass_rate(results):
    """Fraction of scores that pass."""
    kept = remove_failed(list(results))
    return len(kept) / len(results) if results else 0.0`
    ],
    hints: [
      'After results.remove(r) every later item shifts one position to the left. What does the for loop do with its index?',
      'Iterate over a copy of the list (or build a new list with a comprehension) while changing the original.'
    ],
    interviewer: {
      rootCause: 'The for loop walks the list by an internal index. Removing an element shifts the tail left, so the element that slid into the removed slot is never visited. Consecutive failing scores therefore escape the check.',
      edgeCases: 'Adjacent failures, all failures, no failures, an empty list, duplicates (list.remove deletes the first match only, which is why a comprehension is cleaner), and whether the original list must be mutated or a new one returned.',
      complexity: 'A comprehension or copy-then-remove is O(n) for the copy, but repeated list.remove is O(n) each, so the remove-based version is O(n·k). The comprehension is O(n) time and O(n) extra space and is the idiomatic answer.'
    }
  },

  // ======================================================================= C
  {
    id: 'iv-d-05', company: 'microsoft', tier: 'fresher', language: 'c', year: '2026', sourceType: 'Style',
    title: 'The Midpoint That Overflows',
    topic: 'Integer overflow in (low + high) / 2',
    scenario: 'binary_search is correct on small test arrays, but a nightly job searching a sorted index of about 1.6 billion entries returns garbage or crashes. Make it correct for every valid array length without changing the algorithm.',
    tests: [
      { name: 'Find 7 in {1, 3, 5, 7}', expected: '3', buggy: '3' },
      { name: 'Missing value in {1, 3, 5, 7}', expected: '-1', buggy: '-1' },
      { name: 'n = 1,600,000,000, target near the end', expected: 'index of the target', buggy: 'low + high exceeds INT_MAX: mid becomes negative and a[mid] reads out of bounds' }
    ],
    buggyCode: R`#include <stdio.h>

/* Index of target in sorted array a[0..n-1], or -1. */
int binary_search(const int *a, int n, int target) {
    int low = 0;
    int high = n - 1;

    while (low <= high) {
        int mid = (low + high) / 2;
        if (a[mid] == target) {
            return mid;
        } else if (a[mid] < target) {
            low = mid + 1;
        } else {
            high = mid - 1;
        }
    }
    return -1;
}`,
    correctCode: R`#include <stdio.h>

/* Index of target in sorted array a[0..n-1], or -1. */
int binary_search(const int *a, int n, int target) {
    int low = 0;
    int high = n - 1;

    while (low <= high) {
        int mid = low + (high - low) / 2;
        if (a[mid] == target) {
            return mid;
        } else if (a[mid] < target) {
            low = mid + 1;
        } else {
            high = mid - 1;
        }
    }
    return -1;
}`,
    altSolutions: [
      R`#include <stdio.h>

/* Index of target in sorted array a[0..n-1], or -1. */
int binary_search(const int *a, int n, int target) {
    int low = 0;
    int high = n - 1;

    while (low <= high) {
        int mid = low + ((high - low) >> 1);
        if (a[mid] == target) {
            return mid;
        } else if (a[mid] < target) {
            low = mid + 1;
        } else {
            high = mid - 1;
        }
    }
    return -1;
}`
    ],
    hints: [
      'What is the largest value an int can hold, and what is low + high when both are around 1.6 billion?',
      'Compute the offset from low instead of adding the two indexes: low + (high - low) / 2.'
    ],
    interviewer: {
      rootCause: 'low + high can exceed INT_MAX for arrays of more than about 1.07 billion elements. Signed overflow is undefined behavior in C; in practice the sum wraps negative and a[mid] is read out of bounds. This exact bug sat in the JDK and many libraries for years.',
      edgeCases: 'n = 0 (high = -1, loop skipped), n = 1, target at either end, duplicates, and arrays larger than INT_MAX (use size_t or ptrdiff_t for indexes).',
      complexity: 'O(log n) time, O(1) space. Mention alternatives: (unsigned)(low + high) >> 1 also works because the unsigned sum cannot overflow for non-negative operands of this size.'
    }
  },
  {
    id: 'iv-d-06', company: 'qualcomm', tier: 'experienced', language: 'c', year: '2025', sourceType: 'Style',
    title: 'Device Name Smashes the Stack',
    topic: 'Buffer boundary overflow',
    scenario: 'init_device copies a user-supplied name into a fixed 16-byte field. With long names the program corrupts memory and may crash. Fix init_device so a long name is safely truncated (leaving room for the terminating character) and short names behave as before.',
    tests: [
      { name: 'Short name "uart0"', expected: 'uart0 on channel 1', buggy: 'uart0 on channel 1' },
      { name: 'Long name "modem-baseband-processor"', expected: 'modem-baseband- on channel 3', buggy: 'strcpy writes 25 bytes into a 16-byte field: stack/struct corruption (undefined behavior)' }
    ],
    buggyCode: R`#include <stdio.h>
#include <string.h>

#define NAME_MAX_LEN 16

typedef struct {
    char name[NAME_MAX_LEN];
    int  channel;
} Device;

void init_device(Device *d, const char *name, int channel) {
    strcpy(d->name, name);
    d->channel = channel;
}

int main(void) {
    Device d;
    init_device(&d, "modem-baseband-processor", 3);
    printf("%s on channel %d\n", d.name, d.channel);
    return 0;
}`,
    correctCode: R`#include <stdio.h>
#include <string.h>

#define NAME_MAX_LEN 16

typedef struct {
    char name[NAME_MAX_LEN];
    int  channel;
} Device;

void init_device(Device *d, const char *name, int channel) {
    strncpy(d->name, name, NAME_MAX_LEN - 1);
    d->name[NAME_MAX_LEN - 1] = '\0';
    d->channel = channel;
}

int main(void) {
    Device d;
    init_device(&d, "modem-baseband-processor", 3);
    printf("%s on channel %d\n", d.name, d.channel);
    return 0;
}`,
    altSolutions: [
      R`#include <stdio.h>
#include <string.h>

#define NAME_MAX_LEN 16

typedef struct {
    char name[NAME_MAX_LEN];
    int  channel;
} Device;

void init_device(Device *d, const char *name, int channel) {
    snprintf(d->name, NAME_MAX_LEN, "%s", name);
    d->channel = channel;
}

int main(void) {
    Device d;
    init_device(&d, "modem-baseband-processor", 3);
    printf("%s on channel %d\n", d.name, d.channel);
    return 0;
}`
    ],
    hints: [
      'How many bytes does strcpy write for a 24-character name, and how many does the name field hold?',
      'Copy at most NAME_MAX_LEN - 1 bytes and always write the terminating zero yourself (strncpy does not guarantee it). snprintf also works.'
    ],
    interviewer: {
      rootCause: 'strcpy copies until the source terminator with no regard for the destination size, so a 24-character name writes past name[16] into the neighbouring channel field and beyond: a classic buffer overflow (and a security vulnerability).',
      edgeCases: 'Name exactly 15, 16 and 17 characters, empty string, NULL name, and the strncpy pitfall that it does not add a terminator when the source fills the buffer (so terminate manually). Decide whether silent truncation or an error return is the right policy.',
      complexity: 'O(min(len, 15)) time and O(1) space. Say that you would prefer snprintf, or a return code, over strncpy, and that sizeof(d->name) is safer than a repeated macro.'
    }
  },
  {
    id: 'iv-d-07', company: 'nvidia', tier: 'experienced', language: 'c', year: '2024', sourceType: 'Style',
    title: 'Engine 40 Never Lights Up',
    topic: 'Bit masking & shift width',
    scenario: 'The status register is 64 bits wide, one bit per compute engine. set_engine works for engines 0..30 but engines 32 and above are silently lost or produce garbage, while clear_engine works for every engine. Fix set_engine so engine 40 sets bit 40.',
    tests: [
      { name: 'Set engines 3 and 40', expected: '0x10000000008', buggy: 'undefined behavior (typically 0x108: the shift count wraps and bit 40 is lost)' },
      { name: 'Clear engine 3 afterwards', expected: '0x10000000000', buggy: 'undefined behavior (typically 0x100)' }
    ],
    buggyCode: R`#include <stdio.h>
#include <stdint.h>

/* Hardware status register: one bit per compute engine (up to 64 engines). */
void set_engine(uint64_t *reg, int engine) {
    *reg |= 1 << engine;
}

void clear_engine(uint64_t *reg, int engine) {
    *reg &= ~(1ULL << engine);
}

int main(void) {
    uint64_t reg = 0;
    set_engine(&reg, 3);
    set_engine(&reg, 40);
    printf("0x%llx\n", (unsigned long long)reg);
    clear_engine(&reg, 3);
    printf("0x%llx\n", (unsigned long long)reg);
    return 0;
}`,
    correctCode: R`#include <stdio.h>
#include <stdint.h>

/* Hardware status register: one bit per compute engine (up to 64 engines). */
void set_engine(uint64_t *reg, int engine) {
    *reg |= 1ULL << engine;
}

void clear_engine(uint64_t *reg, int engine) {
    *reg &= ~(1ULL << engine);
}

int main(void) {
    uint64_t reg = 0;
    set_engine(&reg, 3);
    set_engine(&reg, 40);
    printf("0x%llx\n", (unsigned long long)reg);
    clear_engine(&reg, 3);
    printf("0x%llx\n", (unsigned long long)reg);
    return 0;
}`,
    altSolutions: [
      R`#include <stdio.h>
#include <stdint.h>

/* Hardware status register: one bit per compute engine (up to 64 engines). */
void set_engine(uint64_t *reg, int engine) {
    *reg |= ((uint64_t)1) << engine;
}

void clear_engine(uint64_t *reg, int engine) {
    *reg &= ~(1ULL << engine);
}

int main(void) {
    uint64_t reg = 0;
    set_engine(&reg, 3);
    set_engine(&reg, 40);
    printf("0x%llx\n", (unsigned long long)reg);
    clear_engine(&reg, 3);
    printf("0x%llx\n", (unsigned long long)reg);
    return 0;
}`
    ],
    hints: [
      'What type does the literal 1 have, and what happens when you shift an int by 40?',
      'Compare with clear_engine, which already works for every engine: what does it do differently with its 1?'
    ],
    interviewer: {
      rootCause: 'The literal 1 is a 32-bit signed int, so 1 << engine is evaluated in int width before being OR-ed into a 64-bit register. Shifting by 32 or more is undefined behavior (x86 masks the count to 5 bits, so bit 40 lands on bit 8). The mask must be 64-bit: 1ULL << engine (or (uint64_t)1 << engine).',
      edgeCases: 'engine 31 (1 << 31 overflows signed int into the sign bit), engine 63, an engine value of 64 or more or negative (validate it), and clearing a bit that is not set.',
      complexity: 'O(1) time and space. Show you know the invariants: use unsigned fixed-width types for registers, shift unsigned values only, and range-check the shift count.'
    }
  },
  {
    id: 'iv-d-08', company: 'mediatek', tier: 'experienced', language: 'c', year: '2025', sourceType: 'Style',
    title: 'Sensors That Vanish',
    topic: 'Dangling pointer to a local',
    scenario: 'make_sensor builds a sensor record and hands it to the caller, but main prints garbage or crashes instead of "1:70 2:85". Fix the ownership of the sensor data so the caller receives valid records and nothing leaks.',
    tests: [
      { name: 'Print two sensors', expected: '1:70 2:85', buggy: 'garbage or a crash: both pointers refer to the dead stack frame of make_sensor' }
    ],
    buggyCode: R`#include <stdio.h>

typedef struct {
    int id;
    int level;
} Sensor;

Sensor *make_sensor(int id, int level) {
    Sensor s;
    s.id = id;
    s.level = level;
    return &s;
}

int main(void) {
    Sensor *a = make_sensor(1, 70);
    Sensor *b = make_sensor(2, 85);
    printf("%d:%d %d:%d\n", a->id, a->level, b->id, b->level);
    return 0;
}`,
    correctCode: R`#include <stdio.h>
#include <stdlib.h>

typedef struct {
    int id;
    int level;
} Sensor;

Sensor *make_sensor(int id, int level) {
    Sensor *s = malloc(sizeof *s);
    if (s == NULL) {
        return NULL;
    }
    s->id = id;
    s->level = level;
    return s;
}

int main(void) {
    Sensor *a = make_sensor(1, 70);
    Sensor *b = make_sensor(2, 85);
    printf("%d:%d %d:%d\n", a->id, a->level, b->id, b->level);
    free(a);
    free(b);
    return 0;
}`,
    altSolutions: [],
    hints: [
      'Where does the local variable s live, and what happens to that memory when make_sensor returns?',
      'Allocate the record on the heap with malloc, check for NULL, and free it in the caller when done.'
    ],
    interviewer: {
      rootCause: 'make_sensor returns the address of an automatic (stack) variable. After the function returns, that storage is reclaimed and reused, so both pointers dangle (and may even alias the same address). The data must outlive the call: heap allocation, a caller-provided buffer, or return by value.',
      edgeCases: 'malloc returning NULL, forgetting free (a leak), double free, and the alternative of returning the struct by value, which needs no allocation for a small record.',
      complexity: 'O(1) time and O(1) space per sensor. Explain the ownership rule: whoever allocates documents who frees. Mention tools such as AddressSanitizer and Valgrind that catch this.'
    }
  },

  // ======================================================================= C++
  {
    id: 'iv-d-09', company: 'google', tier: 'fresher', language: 'cpp', year: '2026', sourceType: 'Style',
    title: 'The Reading That Does Not Exist',
    topic: 'Array / vector out-of-bounds traversal',
    scenario: 'max_reading should return the largest sensor reading, but on some runs it prints an enormous nonsense number or crashes. The input {12, 48, 7, 31} must print 48. Fix the function.',
    tests: [
      { name: 'Four readings {12, 48, 7, 31}', expected: '48', buggy: 'undefined behavior: reads one element past the end (may print 48, garbage or crash)' },
      { name: 'Single reading {5}', expected: '5', buggy: 'undefined behavior: reads readings[1]' },
      { name: 'Empty capture', expected: '-1', buggy: '-1' }
    ],
    buggyCode: R`#include <iostream>
#include <vector>

// Returns the largest reading, or -1 for an empty capture.
int max_reading(const std::vector<int>& readings) {
    if (readings.empty()) {
        return -1;
    }
    int best = readings[0];
    for (size_t i = 0; i <= readings.size(); i++) {
        if (readings[i] > best) {
            best = readings[i];
        }
    }
    return best;
}

int main() {
    std::vector<int> r = {12, 48, 7, 31};
    std::cout << max_reading(r) << std::endl;
    return 0;
}`,
    correctCode: R`#include <iostream>
#include <vector>

// Returns the largest reading, or -1 for an empty capture.
int max_reading(const std::vector<int>& readings) {
    if (readings.empty()) {
        return -1;
    }
    int best = readings[0];
    for (size_t i = 0; i < readings.size(); i++) {
        if (readings[i] > best) {
            best = readings[i];
        }
    }
    return best;
}

int main() {
    std::vector<int> r = {12, 48, 7, 31};
    std::cout << max_reading(r) << std::endl;
    return 0;
}`,
    altSolutions: [
      R`#include <iostream>
#include <vector>

// Returns the largest reading, or -1 for an empty capture.
int max_reading(const std::vector<int>& readings) {
    if (readings.empty()) {
        return -1;
    }
    int best = readings[0];
    for (size_t i = 1; i < readings.size(); i++) {
        if (readings[i] > best) {
            best = readings[i];
        }
    }
    return best;
}

int main() {
    std::vector<int> r = {12, 48, 7, 31};
    std::cout << max_reading(r) << std::endl;
    return 0;
}`
    ],
    hints: [
      'A vector of size 4 has valid indexes 0 to 3. What is the last index the loop uses?',
      'The loop condition should use < size(), not <= size().'
    ],
    interviewer: {
      rootCause: 'The condition i <= readings.size() makes the last iteration read readings[size()], one element beyond the end. operator[] does no bounds checking, so this is undefined behavior rather than an exception.',
      edgeCases: 'Empty vector (already guarded; readings[0] on an empty vector would also be UB), single element, all negative values (do not start best at 0), and equal maxima.',
      complexity: 'O(n) time, O(1) space. A strong answer also mentions std::max_element or a range-for loop, which remove the index bug entirely, and .at() for checked access in debug builds.'
    }
  },
  {
    id: 'iv-d-10', company: 'qualcomm', tier: 'experienced', language: 'cpp', year: '2023', sourceType: 'Style',
    title: 'Calibration With a Mystery Start',
    topic: 'Uninitialized memory',
    scenario: 'calibrated_sum should add the offset to each of the first n samples and return the total: for {10, 20, 30, 40} with offset 1 it must print 104. The output is different on every run (and differs between debug and release builds). Fix it.',
    tests: [
      { name: 'Samples {10, 20, 30, 40}, offset 1', expected: '104', buggy: 'unpredictable: indeterminate starting value + 104' },
      { name: 'n = 0', expected: '0', buggy: 'unpredictable: returns an uninitialized value' }
    ],
    buggyCode: R`#include <iostream>

// Sums the first n samples after a calibration offset is applied.
int calibrated_sum(const int* samples, int n, int offset) {
    int total;
    for (int i = 0; i < n; i++) {
        total += samples[i] + offset;
    }
    return total;
}

int main() {
    int samples[4] = {10, 20, 30, 40};
    std::cout << calibrated_sum(samples, 4, 1) << std::endl;
    return 0;
}`,
    correctCode: R`#include <iostream>

// Sums the first n samples after a calibration offset is applied.
int calibrated_sum(const int* samples, int n, int offset) {
    int total = 0;
    for (int i = 0; i < n; i++) {
        total += samples[i] + offset;
    }
    return total;
}

int main() {
    int samples[4] = {10, 20, 30, 40};
    std::cout << calibrated_sum(samples, 4, 1) << std::endl;
    return 0;
}`,
    altSolutions: [
      R`#include <iostream>

// Sums the first n samples after a calibration offset is applied.
int calibrated_sum(const int* samples, int n, int offset) {
    int total{};
    for (int i = 0; i < n; i++) {
        total += samples[i] + offset;
    }
    return total;
}

int main() {
    int samples[4] = {10, 20, 30, 40};
    std::cout << calibrated_sum(samples, 4, 1) << std::endl;
    return 0;
}`
    ],
    hints: [
      'What value does a local int have when it is declared without an initializer?',
      'The accumulator must be given a defined starting value before the first +=.'
    ],
    interviewer: {
      rootCause: 'A local int declared without an initializer holds an indeterminate value; reading it (here via +=) is undefined behavior. It often shows the previous contents of that stack slot, which is why results vary between runs, optimisation levels and machines.',
      edgeCases: 'n = 0 must return 0, n < 0, nullptr samples with n > 0, and integer overflow of total for large inputs (consider a wider accumulator).',
      complexity: 'O(n) time, O(1) space. Show systems awareness: compile with -Wall -Wextra (-Wuninitialized), run MemorySanitizer, and prefer initialising at declaration.'
    }
  },
  {
    id: 'iv-d-11', company: 'nvidia', tier: 'experienced', language: 'cpp', year: '2024', sourceType: 'Style',
    title: 'The Reverse Loop That Never Ends',
    topic: 'Unsigned underflow in a countdown loop',
    scenario: 'print_newest_first should print the frames from newest to oldest ("103 102 101 " for {101, 102, 103}), but it prints the three frames and then keeps going until the program crashes. Fix the loop without changing the vector type.',
    tests: [
      { name: 'Frames {101, 102, 103}', expected: '103 102 101 ', buggy: 'prints 103 102 101 and then continues: i wraps to 18446744073709551615 and reads far out of bounds' },
      { name: 'Empty capture', expected: '(only a newline)', buggy: 'size() - 1 wraps to the maximum value: immediate out-of-bounds read' }
    ],
    buggyCode: R`#include <iostream>
#include <vector>

// Prints the frames of a capture buffer from newest to oldest.
void print_newest_first(const std::vector<int>& frames) {
    for (size_t i = frames.size() - 1; i >= 0; i--) {
        std::cout << frames[i] << " ";
    }
    std::cout << std::endl;
}

int main() {
    std::vector<int> frames = {101, 102, 103};
    print_newest_first(frames);
    return 0;
}`,
    correctCode: R`#include <iostream>
#include <vector>

// Prints the frames of a capture buffer from newest to oldest.
void print_newest_first(const std::vector<int>& frames) {
    for (size_t i = frames.size(); i > 0; i--) {
        std::cout << frames[i - 1] << " ";
    }
    std::cout << std::endl;
}

int main() {
    std::vector<int> frames = {101, 102, 103};
    print_newest_first(frames);
    return 0;
}`,
    altSolutions: [
      R`#include <iostream>
#include <vector>

// Prints the frames of a capture buffer from newest to oldest.
void print_newest_first(const std::vector<int>& frames) {
    for (size_t i = frames.size(); i-- > 0;) {
        std::cout << frames[i] << " ";
    }
    std::cout << std::endl;
}

int main() {
    std::vector<int> frames = {101, 102, 103};
    print_newest_first(frames);
    return 0;
}`,
      R`#include <iostream>
#include <vector>

// Prints the frames of a capture buffer from newest to oldest.
void print_newest_first(const std::vector<int>& frames) {
    for (auto it = frames.rbegin(); it != frames.rend(); ++it) {
        std::cout << *it << " ";
    }
    std::cout << std::endl;
}

int main() {
    std::vector<int> frames = {101, 102, 103};
    print_newest_first(frames);
    return 0;
}`
    ],
    hints: [
      'size_t is unsigned. Can an unsigned i ever be less than 0, and what does i-- do at 0?',
      'Count from size() down to 1 and index with i - 1, or use the i-- > 0 idiom, or reverse iterators.'
    ],
    interviewer: {
      rootCause: 'size_t is unsigned, so i >= 0 is always true. When i is 0, i-- wraps to SIZE_MAX and the loop continues into out-of-bounds memory. For an empty vector, size() - 1 already wraps before the first iteration.',
      edgeCases: 'Empty vector, single element, and the compiler warning (-Wtype-limits) that flags "comparison of unsigned expression >= 0 is always true". Avoid switching to int because of signed/unsigned comparison pitfalls on huge sizes.',
      complexity: 'O(n) time, O(1) space. The idiomatic answers are reverse iterators (rbegin/rend) or the "i-- > 0" countdown; mention which you prefer and why.'
    }
  },
  {
    id: 'iv-d-12', company: 'mediatek', tier: 'experienced', language: 'cpp', year: '2025', sourceType: 'Style',
    title: 'The Pointer Into a Moving Buffer',
    topic: 'Dangling pointer after vector reallocation',
    scenario: 'The program stores a pointer to the first queued packet, queues two more, and then prints the first packet. It should print "first packet: 1 size 64" but prints stale or garbage values (or crashes) under AddressSanitizer. Fix it without copying the packets.',
    tests: [
      { name: 'Print the first packet', expected: 'first packet: 1 size 64', buggy: 'use-after-free: push_back reallocated the vector and `first` points into freed memory' }
    ],
    buggyCode: R`#include <iostream>
#include <vector>

struct Packet {
    int id;
    int size;
};

int main() {
    std::vector<Packet> queue;
    queue.push_back({1, 64});
    Packet* first = &queue[0];

    queue.push_back({2, 128});
    queue.push_back({3, 256});

    std::cout << "first packet: " << first->id << " size " << first->size << std::endl;
    return 0;
}`,
    correctCode: R`#include <iostream>
#include <vector>

struct Packet {
    int id;
    int size;
};

int main() {
    std::vector<Packet> queue;
    queue.push_back({1, 64});
    queue.push_back({2, 128});
    queue.push_back({3, 256});

    Packet* first = &queue[0];
    std::cout << "first packet: " << first->id << " size " << first->size << std::endl;
    return 0;
}`,
    altSolutions: [
      R`#include <iostream>
#include <vector>

struct Packet {
    int id;
    int size;
};

int main() {
    std::vector<Packet> queue;
    queue.reserve(3);
    queue.push_back({1, 64});
    Packet* first = &queue[0];

    queue.push_back({2, 128});
    queue.push_back({3, 256});

    std::cout << "first packet: " << first->id << " size " << first->size << std::endl;
    return 0;
}`
    ],
    hints: [
      'What does a vector do with its storage when push_back exceeds the current capacity?',
      'Either take the pointer after all push_backs are done, or reserve enough capacity up front so no reallocation can happen.'
    ],
    interviewer: {
      rootCause: 'When size would exceed capacity, push_back allocates a bigger buffer, moves the elements and frees the old one. That invalidates every pointer, reference and iterator into the old storage, so first dangles and dereferencing it is undefined behavior.',
      edgeCases: 'Growth is implementation-defined (capacity 1, 2, 4... in libstdc++), so the bug can hide on small inputs. Also erase and insert invalidate iterators, and std::list or std::deque have different guarantees.',
      complexity: 'push_back is amortised O(1); reserve(n) makes the allocation up front (O(n) once). A good answer: "do not hold raw pointers into a vector across operations that can grow it; hold an index instead".'
    }
  },

  // ======================================================================= Java
  {
    id: 'iv-d-13', company: 'infosys', tier: 'fresher', language: 'java', year: '2026', sourceType: 'Pattern',
    title: 'Admin Who Is Never Admin',
    topic: 'String == comparison',
    scenario: 'isAdmin should be true for the role "admin" no matter where the string came from, but the form value never matches and the user is always shown "Read only". Fix the comparison.',
    tests: [
      { name: 'Role read from a form (new String("admin"))', expected: 'Full access', buggy: 'Read only' },
      { name: 'Role "guest"', expected: 'Read only', buggy: 'Read only' }
    ],
    buggyCode: R`public class Login {
    static boolean isAdmin(String role) {
        return role == "admin";
    }

    static String describe(String role) {
        if (isAdmin(role)) {
            return "Full access";
        }
        return "Read only";
    }

    public static void main(String[] args) {
        String fromForm = new String("admin");
        System.out.println(describe(fromForm));
        System.out.println(describe("guest"));
    }
}`,
    correctCode: R`public class Login {
    static boolean isAdmin(String role) {
        return "admin".equals(role);
    }

    static String describe(String role) {
        if (isAdmin(role)) {
            return "Full access";
        }
        return "Read only";
    }

    public static void main(String[] args) {
        String fromForm = new String("admin");
        System.out.println(describe(fromForm));
        System.out.println(describe("guest"));
    }
}`,
    altSolutions: [
      R`public class Login {
    static boolean isAdmin(String role) {
        return role.equals("admin");
    }

    static String describe(String role) {
        if (isAdmin(role)) {
            return "Full access";
        }
        return "Read only";
    }

    public static void main(String[] args) {
        String fromForm = new String("admin");
        System.out.println(describe(fromForm));
        System.out.println(describe("guest"));
    }
}`
    ],
    hints: [
      'Does == on two String variables compare their characters or their object identity?',
      'Use equals(). Put the literal on the left side so a null role cannot cause a NullPointerException.'
    ],
    interviewer: {
      rootCause: '== compares references. A string coming from user input or new String(...) is a different object from the pooled literal "admin", so the test fails even though the characters match. Content comparison needs equals().',
      edgeCases: 'null role ("admin".equals(null) is false while role.equals("admin") throws), different case (equalsIgnoreCase if allowed), surrounding whitespace, and strings that happen to be interned (which makes == appear to work in tests).',
      complexity: 'equals() is O(L) in the string length, O(1) space. Explain the string pool and why relying on == for strings is a latent bug.'
    }
  },
  {
    id: 'iv-d-14', company: 'accenture', tier: 'fresher', language: 'java', year: '2024', sourceType: 'Pattern',
    title: 'Stock Check Throws on Unknown Items',
    topic: 'NullPointerException from unboxing',
    scenario: 'available(item) must return the stock count, and 0 for an item that was never added. The call for "router" currently crashes the program with a NullPointerException. Fix available so the program prints 5 and then 0.',
    tests: [
      { name: 'available("cable")', expected: '5', buggy: '5' },
      { name: 'available("router") (never added)', expected: '0', buggy: 'NullPointerException' }
    ],
    buggyCode: R`import java.util.HashMap;
import java.util.Map;

public class Inventory {
    private final Map<String, Integer> stock = new HashMap<>();

    public void add(String item, int qty) {
        stock.put(item, stock.getOrDefault(item, 0) + qty);
    }

    public int available(String item) {
        return stock.get(item);
    }

    public static void main(String[] args) {
        Inventory inv = new Inventory();
        inv.add("cable", 5);
        System.out.println(inv.available("cable"));
        System.out.println(inv.available("router"));
    }
}`,
    correctCode: R`import java.util.HashMap;
import java.util.Map;

public class Inventory {
    private final Map<String, Integer> stock = new HashMap<>();

    public void add(String item, int qty) {
        stock.put(item, stock.getOrDefault(item, 0) + qty);
    }

    public int available(String item) {
        return stock.getOrDefault(item, 0);
    }

    public static void main(String[] args) {
        Inventory inv = new Inventory();
        inv.add("cable", 5);
        System.out.println(inv.available("cable"));
        System.out.println(inv.available("router"));
    }
}`,
    altSolutions: [
      R`import java.util.HashMap;
import java.util.Map;

public class Inventory {
    private final Map<String, Integer> stock = new HashMap<>();

    public void add(String item, int qty) {
        stock.put(item, stock.getOrDefault(item, 0) + qty);
    }

    public int available(String item) {
        return stock.containsKey(item) ? stock.get(item) : 0;
    }

    public static void main(String[] args) {
        Inventory inv = new Inventory();
        inv.add("cable", 5);
        System.out.println(inv.available("cable"));
        System.out.println(inv.available("router"));
    }
}`,
      R`import java.util.HashMap;
import java.util.Map;

public class Inventory {
    private final Map<String, Integer> stock = new HashMap<>();

    public void add(String item, int qty) {
        stock.put(item, stock.getOrDefault(item, 0) + qty);
    }

    public int available(String item) {
        Integer qty = stock.get(item);
        return qty == null ? 0 : qty;
    }

    public static void main(String[] args) {
        Inventory inv = new Inventory();
        inv.add("cable", 5);
        System.out.println(inv.available("cable"));
        System.out.println(inv.available("router"));
    }
}`
    ],
    hints: [
      'What does Map.get return for a key that is not in the map, and what happens when that is unboxed into an int?',
      'Use getOrDefault(item, 0), or check for null / containsKey before unboxing.'
    ],
    interviewer: {
      rootCause: 'Map.get returns null for a missing key. The method returns a primitive int, so Java auto-unboxes the null Integer, which throws NullPointerException. The missing-key case must be handled before unboxing.',
      edgeCases: 'Missing key, a key explicitly mapped to null (HashMap allows it, so getOrDefault returns null for it, a subtle difference from containsKey), a null item, and integer overflow in add().',
      complexity: 'HashMap get is O(1) average, O(1) space. Mention returning OptionalInt or using a default constant as design alternatives.'
    }
  },
  {
    id: 'iv-d-15', company: 'google', tier: 'fresher', language: 'java', year: '2023', sourceType: 'Style',
    title: 'Lower Bound That Never Returns',
    topic: 'Off-by-one in a binary-search update',
    scenario: 'lowerBound returns the index of the first element that is not smaller than target (arr.length when there is none). For {2, 4, 4, 8, 10} it must print 1 for target 4 and 4 for target 9, but the program hangs forever on the first call. Fix it.',
    tests: [
      { name: 'lowerBound({2, 4, 4, 8, 10}, 4)', expected: '1', buggy: 'infinite loop (low stays 0, high stays 1)' },
      { name: 'lowerBound({2, 4, 4, 8, 10}, 9)', expected: '4', buggy: 'infinite loop' }
    ],
    buggyCode: R`public class Search {
    // Index of the first element >= target in a sorted array (arr.length if none).
    static int lowerBound(int[] arr, int target) {
        int low = 0;
        int high = arr.length;
        while (low < high) {
            int mid = low + (high - low) / 2;
            if (arr[mid] < target) {
                low = mid;
            } else {
                high = mid;
            }
        }
        return low;
    }

    public static void main(String[] args) {
        int[] data = {2, 4, 4, 8, 10};
        System.out.println(lowerBound(data, 4));
        System.out.println(lowerBound(data, 9));
    }
}`,
    correctCode: R`public class Search {
    // Index of the first element >= target in a sorted array (arr.length if none).
    static int lowerBound(int[] arr, int target) {
        int low = 0;
        int high = arr.length;
        while (low < high) {
            int mid = low + (high - low) / 2;
            if (arr[mid] < target) {
                low = mid + 1;
            } else {
                high = mid;
            }
        }
        return low;
    }

    public static void main(String[] args) {
        int[] data = {2, 4, 4, 8, 10};
        System.out.println(lowerBound(data, 4));
        System.out.println(lowerBound(data, 9));
    }
}`,
    altSolutions: [],
    hints: [
      'Trace low = 0, high = 1: what is mid, and do low or high change if arr[mid] < target?',
      'The range is half-open [low, high). When arr[mid] is too small, mid itself is excluded, so low must move past it.'
    ],
    interviewer: {
      rootCause: 'With a half-open range [low, high), a too-small arr[mid] must exclude mid by setting low = mid + 1. Using low = mid can leave low unchanged when high = low + 1 (mid equals low), so the range never shrinks and the loop never ends.',
      edgeCases: 'Empty array (returns 0), target smaller than all (returns 0), larger than all (returns arr.length), duplicates (must return the first occurrence), and a single element.',
      complexity: 'O(log n) time, O(1) space. State the invariant: "everything before low is < target, everything from high onwards is >= target", and show that each iteration strictly shrinks high - low.'
    }
  },
  {
    id: 'iv-d-16', company: 'microsoft', tier: 'experienced', language: 'java', year: '2025', sourceType: 'Style',
    title: 'Log Joiner Hits the Time Limit',
    topic: 'O(n²) string concatenation in a loop',
    scenario: 'join glues log lines together, each followed by a newline. It is correct, but joining a few hundred thousand lines takes minutes and the service times out. Refactor join so it runs in linear time and produces exactly the same output (including for an empty list).',
    tests: [
      { name: 'Three lines', expected: 'boot\\ninit\\nready\\n', buggy: 'boot\\ninit\\nready\\n' },
      { name: '200,000 lines (1 s limit)', expected: 'finishes in well under a second', buggy: 'Time Limit Exceeded: every concatenation copies the whole string so far (about 10¹² characters copied)' }
    ],
    buggyCode: R`import java.util.List;

public class Report {
    // Joins log lines into one block, each line terminated by a newline.
    static String join(List<String> lines) {
        String out = "";
        for (String line : lines) {
            out = out + line + "\n";
        }
        return out;
    }

    public static void main(String[] args) {
        System.out.print(join(List.of("boot", "init", "ready")));
    }
}`,
    correctCode: R`import java.util.List;

public class Report {
    // Joins log lines into one block, each line terminated by a newline.
    static String join(List<String> lines) {
        StringBuilder out = new StringBuilder();
        for (String line : lines) {
            out.append(line).append("\n");
        }
        return out.toString();
    }

    public static void main(String[] args) {
        System.out.print(join(List.of("boot", "init", "ready")));
    }
}`,
    altSolutions: [
      R`import java.util.List;

public class Report {
    // Joins log lines into one block, each line terminated by a newline.
    static String join(List<String> lines) {
        StringBuilder out = new StringBuilder();
        for (String line : lines) {
            out.append(line);
            out.append("\n");
        }
        return out.toString();
    }

    public static void main(String[] args) {
        System.out.print(join(List.of("boot", "init", "ready")));
    }
}`
    ],
    hints: [
      'Strings are immutable: what does out = out + line + "\\n" do with the characters already in out?',
      'Use a StringBuilder, append each line and the newline, and call toString() once at the end.'
    ],
    interviewer: {
      rootCause: 'String is immutable, so every concatenation allocates a new string and copies all characters accumulated so far. Over n lines that is 1 + 2 + ... + n line-lengths of copying: O(n²) time and heavy garbage. StringBuilder appends into a growing buffer.',
      edgeCases: 'Empty list must return "" (so String.join plus a trailing newline would be wrong), null lines (append writes "null"), very large totals (pre-size the builder when the total length is known), and StringBuffer vs StringBuilder (thread safety).',
      complexity: 'From O(n²) to amortised O(total characters) time, O(total characters) space. Note that the compiler may rewrite a single + expression, but not the accumulation across loop iterations.'
    }
  }
];
