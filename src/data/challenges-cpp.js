// challenges-cpp.js — 18 additional progressive C++ challenges (Easy -> Medium -> Hard)
const r = String.raw;
const clean = s => String(s).replace(/^\r?\n/, '').replace(/\r?\n$/, '');

function makeCpp({ id, title, desc, zone, difficulty, category, buggy, fixed, out = '', why, hints, diag, alts = [], tags = [] }) {
  const xpMap = { Easy: 100, Medium: 150, Hard: 250 };
  const coinMap = { Easy: 20, Medium: 30, Hard: 50 };
  const buggyCode = clean(buggy);
  const correctCode = clean(fixed);
  const altSolutions = alts
    .map(([from, to]) => correctCode.replace(from, to))
    .filter(code => code !== correctCode);
  const ch = {
    id,
    title,
    description: desc,
    language: 'cpp',
    category: category || 'logic',
    difficulty,
    zone,
    mode: 'bug-hunt',
    buggyCode,
    correctCode,
    expectedOutput: out,
    explanation: why,
    hints,
    xpReward: xpMap[difficulty],
    coinReward: coinMap[difficulty],
    timeLimit: difficulty === 'Hard' ? 360 : 300,
    tags: ['cpp', ...tags],
    diag
  };
  if (altSolutions.length) ch.altSolutions = altSolutions;
  return ch;
}

export const extraCppChallenges = [
  // ================= EASY (7) =================
  makeCpp({
    id: 'cpp-007',
    title: 'Switch Fallthrough Command',
    desc: 'Command code 1 executes both START and STOP handlers because case 1 falls through.',
    zone: 'bug-village',
    difficulty: 'Easy',
    category: 'logic',
    buggy: r`
#include <iostream>

int main() {
    int cmd = 1;
    switch (cmd) {
        case 1:
            std::cout << "START ";
        case 2:
            std::cout << "STOP";
            break;
    }
    return 0;
}`,
    fixed: r`
#include <iostream>

int main() {
    int cmd = 1;
    switch (cmd) {
        case 1:
            std::cout << "START ";
            break;
        case 2:
            std::cout << "STOP";
            break;
    }
    return 0;
}`,
    out: 'START ',
    why: 'C++ switch cases fall through into subsequent cases until a `break` or `return` is reached. Add `break;` at the end of `case 1`.',
    hints: ['Why does `STOP` print when `cmd` is `1`?', 'Execution falls into `case 2` after `case 1`.', 'Add `break;` after `std::cout << "START ";`.'],
    diag: ['std::cout << "START "', 'x', 'Expected output: START \nActual output:   START STOP\ncase 1 has no break, so execution falls through into case 2 ({loc}).'],
    tags: ['switch', 'control-flow']
  }),
  makeCpp({
    id: 'cpp-008',
    title: 'Uninitialized Sum Accumulator',
    desc: 'Summing a vector starts with an uninitialized local `total`, producing stack garbage.',
    zone: 'bug-village',
    difficulty: 'Easy',
    category: 'memory',
    buggy: r`
#include <vector>

int sum_scores(const std::vector<int>& scores) {
    int total;
    for (int s : scores) {
        total += s;
    }
    return total;
}`,
    fixed: r`
#include <vector>

int sum_scores(const std::vector<int>& scores) {
    int total = 0;
    for (int s : scores) {
        total += s;
    }
    return total;
}`,
    why: 'Local primitive variables in C++ are not zero-initialized by default. Reading `total` in `total += s` reads indeterminate memory (undefined behavior). Initialize `int total = 0;`.',
    hints: ['What is the starting value of `int total;` in C++?', 'Local ints contain garbage unless initialized.', 'Initialize `int total = 0;`.'],
    alts: [['int total = 0;', 'int total{0};']],
    diag: ['total += s', 'w', "'total' is used uninitialized [-Wuninitialized]"],
    tags: ['variables', 'ub']
  }),
  makeCpp({
    id: 'cpp-009',
    title: 'Shift vs Addition Precedence',
    desc: 'Computing `2^k + 1` evaluates `1 << (k + 1)` because `+` has higher precedence than `<<`.',
    zone: 'bug-village',
    difficulty: 'Easy',
    category: 'logic',
    buggy: r`
#include <iostream>

int main() {
    int k = 4;
    int result = 1 << k + 1;
    std::cout << result << std::endl;
    return 0;
}`,
    fixed: r`
#include <iostream>

int main() {
    int k = 4;
    int result = (1 << k) + 1;
    std::cout << result << std::endl;
    return 0;
}`,
    out: '17',
    why: 'In C++, `+` binds tighter than `<<`, so `1 << k + 1` means `1 << 5` (32) instead of `(1 << 4) + 1` (17).',
    hints: ['Check operator precedence between `+` and `<<`.', '`k + 1` runs before the left shift.', 'Parenthesize `(1 << k) + 1`.'],
    diag: ['1 << k + 1', 'w', "operator '<<' has lower precedence than '+'; '+' will be evaluated first [-Wshift-op-parentheses]"],
    tags: ['precedence', 'bitwise']
  }),
  makeCpp({
    id: 'cpp-010',
    title: 'Bounds Check Order Trap',
    desc: 'The loop checks `v[i]` before checking `i < v.size()`, reading out of bounds when the target is absent.',
    zone: 'bug-village',
    difficulty: 'Easy',
    category: 'logic',
    buggy: r`
#include <vector>

bool contains_val(const std::vector<int>& v, int target) {
    std::size_t i = 0;
    while (v[i] != target && i < v.size()) {
        ++i;
    }
    return i < v.size();
}`,
    fixed: r`
#include <vector>

bool contains_val(const std::vector<int>& v, int target) {
    std::size_t i = 0;
    while (i < v.size() && v[i] != target) {
        ++i;
    }
    return i < v.size();
}`,
    why: 'Logical `&&` evaluates left-to-right and short-circuits only if the left operand is false. Checking `v[i]` first accesses `v[v.size()]` before `i < v.size()` can stop it.',
    hints: ['Which side of `&&` is evaluated first?', 'When `i == v.size()`, `v[i]` runs before the bounds check.', 'Swap the operands: `i < v.size() && v[i] != target`.'],
    diag: ['v[i] != target && i < v.size()', 'r', 'AddressSanitizer: heap-buffer-overflow\n    READ of size 4 at {loc}: v[v.size()] accessed before checking i < v.size()'],
    tags: ['short-circuit', 'vector']
  }),
  makeCpp({
    id: 'cpp-011',
    title: 'Wrong Loop Step Direction',
    desc: 'Searching backward from the end increments `i` instead of decrementing it.',
    zone: 'bug-village',
    difficulty: 'Easy',
    category: 'logic',
    buggy: r`
#include <vector>

int last_zero(const std::vector<int>& v) {
    for (int i = static_cast<int>(v.size()) - 1; i >= 0; ++i) {
        if (v[i] == 0) return i;
    }
    return -1;
}`,
    fixed: r`
#include <vector>

int last_zero(const std::vector<int>& v) {
    for (int i = static_cast<int>(v.size()) - 1; i >= 0; --i) {
        if (v[i] == 0) return i;
    }
    return -1;
}`,
    why: 'The reverse scan starts at `v.size() - 1` and checks `i >= 0`, so `++i` walks forward past `v.size()` into out-of-bounds memory. Use `--i`.',
    hints: ['Trace `i` after the first check if `v.back() != 0`.', 'Is `i` moving toward `0` or away from `0`?', 'Change `++i` to `--i`.'],
    alts: [['--i', 'i--']],
    diag: ['i >= 0; ++i', 'r', 'AddressSanitizer: heap-buffer-overflow\n    READ of size 4 at {loc}: reverse loop increments i past v.size()'],
    tags: ['loops', 'off-by-one']
  }),
  makeCpp({
    id: 'cpp-012',
    title: 'C-String Pointer Comparison',
    desc: 'Comparing two `const char*` strings with `==` compares memory addresses instead of characters.',
    zone: 'bug-village',
    difficulty: 'Easy',
    category: 'logic',
    buggy: r`
#include <cstring>

bool is_ok(const char* status) {
    return status == "OK";
}`,
    fixed: r`
#include <cstring>

bool is_ok(const char* status) {
    return std::strcmp(status, "OK") == 0;
}`,
    why: 'In C++, `==` on `const char*` checks whether two pointers hold the same address, not whether their characters match. Use `std::strcmp(status, "OK") == 0` (or `std::string`).',
    hints: ['What does `==` compare when both sides are `const char*`?', 'Pointer equality fails for dynamically built `"OK"` buffers.', 'Use `std::strcmp(status, "OK") == 0`.'],
    alts: [['std::strcmp(status, "OK") == 0', 'strcmp(status, "OK") == 0'], ['std::strcmp(status, "OK") == 0', 'std::string(status) == "OK"']],
    diag: ['status == "OK"', 'w', "comparison with string literal results in unspecified behavior [-Waddress]", undefined,
      'assert(is_ok(buf) == true) failed for heap-allocated "OK" string.'],
    tags: ['strings', 'pointers']
  }),
  makeCpp({
    id: 'cpp-013',
    title: 'Off-by-One Inclusive Range',
    desc: 'Summing `[left, right]` inclusive stops at `right - 1`.',
    zone: 'logic-forest',
    difficulty: 'Easy',
    category: 'logic',
    buggy: r`
int range_sum(int left, int right) {
    int sum = 0;
    for (int i = left; i < right; ++i) {
        sum += i;
    }
    return sum;
}`,
    fixed: r`
int range_sum(int left, int right) {
    int sum = 0;
    for (int i = left; i <= right; ++i) {
        sum += i;
    }
    return sum;
}`,
    why: 'Because the range `[left, right]` is inclusive on both ends, `i < right` omits `right`. Use `i <= right`.',
    hints: ['Trace `range_sum(1, 4)`: expected `1+2+3+4 = 10`, got `6`.', 'Is `right` included in `i < right`?', 'Change `<` to `<=`.'],
    diag: ['i < right', 'x', 'assert(range_sum(1, 4) == 10) failed: got 6.\nright is excluded by strict < ({loc}).'],
    tags: ['loops', 'off-by-one']
  }),

  // ================= MEDIUM (9) =================
  makeCpp({
    id: 'cpp-014',
    title: 'Signed-Unsigned Comparison Trap',
    desc: 'Checking `v.size() >= min_required` returns `false` when `min_required` is `-1` because signed `-1` promotes to `SIZE_MAX`.',
    zone: 'logic-forest',
    difficulty: 'Medium',
    category: 'types',
    buggy: r`
#include <vector>

bool has_enough(const std::vector<int>& v, int min_required) {
    return v.size() >= min_required;
}`,
    fixed: r`
#include <vector>

bool has_enough(const std::vector<int>& v, int min_required) {
    return min_required <= 0 || v.size() >= static_cast<std::size_t>(min_required);
}`,
    why: 'When comparing unsigned `std::size_t` (`v.size()`) with signed `int` (`-1`), C++ converts `-1` to `SIZE_MAX`, so `2 >= SIZE_MAX` evaluates to `false`! Guard `min_required <= 0` before casting to `std::size_t`.',
    hints: ['What happens when `-1` is promoted to unsigned `std::size_t`?', 'On 64-bit systems, `-1` becomes `18446744073709551615`.', 'Handle `min_required <= 0` first, then cast `static_cast<std::size_t>(min_required)`.'],
    alts: [['min_required <= 0 || v.size() >= static_cast<std::size_t>(min_required)', 'static_cast<long long>(v.size()) >= min_required']],
    diag: ['v.size() >= min_required', 'w', "comparison of integer expressions of different signedness: 'std::vector<int>::size_type' and 'int' [-Wsign-compare]", undefined,
      'assert(has_enough({1, 2}, -1) == true) failed: got false.'],
    tags: ['unsigned', 'types']
  }),
  makeCpp({
    id: 'cpp-015',
    title: 'Product Overflow Before Widening',
    desc: 'Computing total bytes as `long long` overflows 32-bit `int` multiplication before assignment.',
    zone: 'logic-forest',
    difficulty: 'Medium',
    category: 'types',
    buggy: r`
long long total_bytes(int megabytes) {
    long long bytes = megabytes * 1024 * 1024;
    return bytes;
}`,
    fixed: r`
long long total_bytes(int megabytes) {
    long long bytes = static_cast<long long>(megabytes) * 1024 * 1024;
    return bytes;
}`,
    why: 'Both `megabytes` and `1024` are 32-bit `int`s, so `megabytes * 1024 * 1024` overflows signed `int` for `megabytes >= 2048` before widening to `long long`. Cast the first operand to `long long`.',
    hints: ['What type is `megabytes * 1024 * 1024` evaluated in before assigning to `bytes`?', 'For `megabytes = 4096`, `int` multiplication overflows.', 'Cast `static_cast<long long>(megabytes)` (or use `1024LL`).'],
    alts: [['static_cast<long long>(megabytes) * 1024 * 1024', 'megabytes * 1024LL * 1024LL'], ['static_cast<long long>(megabytes) * 1024 * 1024', '(long long)megabytes * 1024 * 1024']],
    diag: ['megabytes * 1024 * 1024', 'r', 'runtime error: signed integer overflow: 4194304 * 1024 cannot be represented in type int ({loc})'],
    tags: ['overflow', 'types']
  }),
  makeCpp({
    id: 'cpp-016',
    title: 'Midpoint Integer Overflow',
    desc: 'Binary search crashes on billion-element arrays because `lo + hi` overflows `int`.',
    zone: 'logic-forest',
    difficulty: 'Medium',
    category: 'dsa',
    buggy: r`
#include <vector>

int binary_search(const std::vector<int>& a, int key) {
    int lo = 0, hi = static_cast<int>(a.size()) - 1;
    while (lo <= hi) {
        int mid = (lo + hi) / 2;
        if (a[mid] == key) return mid;
        if (a[mid] < key) lo = mid + 1;
        else hi = mid - 1;
    }
    return -1;
}`,
    fixed: r`
#include <vector>

int binary_search(const std::vector<int>& a, int key) {
    int lo = 0, hi = static_cast<int>(a.size()) - 1;
    while (lo <= hi) {
        int mid = lo + (hi - lo) / 2;
        if (a[mid] == key) return mid;
        if (a[mid] < key) lo = mid + 1;
        else hi = mid - 1;
    }
    return -1;
}`,
    why: 'When `lo + hi > INT_MAX`, signed addition overflows into negative numbers (UB) and produces a negative `mid` index. Computing `lo + (hi - lo) / 2` stays within bounds.',
    hints: ['What happens when `lo = 1.5e9` and `hi = 2.0e9`?', 'Signed integer addition overflows before `/ 2`.', 'Use `lo + (hi - lo) / 2`.'],
    alts: [['lo + (hi - lo) / 2', 'lo + ((hi - lo) >> 1)']],
    diag: ['(lo + hi) / 2', 'r', 'runtime error: signed integer overflow: 1500000000 + 1999999999 cannot be represented in type int ({loc})'],
    tags: ['binary-search', 'overflow']
  }),
  makeCpp({
    id: 'cpp-017',
    title: 'Range-For Copies Elements',
    desc: 'Doubling every element in a vector leaves the original vector unchanged.',
    zone: 'logic-forest',
    difficulty: 'Medium',
    category: 'logic',
    buggy: r`
#include <vector>

void double_all(std::vector<int>& nums) {
    for (auto x : nums) {
        x *= 2;
    }
}`,
    fixed: r`
#include <vector>

void double_all(std::vector<int>& nums) {
    for (auto& x : nums) {
        x *= 2;
    }
}`,
    why: '`for (auto x : nums)` binds `x` by value, creating a local copy of each element. Mutating `x` does not update `nums`. Use `auto& x` to bind by reference.',
    hints: ['Is `x` a reference to the vector element or a copy?', 'Modifying `x` leaves `nums` untouched.', 'Change `auto x` to `auto& x`.'],
    alts: [['auto& x', 'int& x']],
    diag: ['for (auto x : nums)', 'x', 'assert(nums == {2, 4, 6}) failed after double_all({1, 2, 3}): got {1, 2, 3}.\nRange-for iterates by value ({loc}).'],
    tags: ['references', 'loops']
  }),
  makeCpp({
    id: 'cpp-018',
    title: 'Broken Power Base Case',
    desc: 'Recursive `power(base, exp)` always returns `0` because the base case returns `0`.',
    zone: 'runtime-factory',
    difficulty: 'Medium',
    category: 'logic',
    buggy: r`
long long power(long long base, int exp) {
    if (exp == 0) return 0;
    return base * power(base, exp - 1);
}`,
    fixed: r`
long long power(long long base, int exp) {
    if (exp == 0) return 1;
    return base * power(base, exp - 1);
}`,
    why: 'Any number raised to power 0 is 1, not 0. Returning 0 at the base case collapses the entire multiplication chain to 0.',
    hints: ['What is `base^0` mathematically?', 'Multiplying by 0 at the bottom makes every recursive return 0.', 'Return `1` when `exp == 0`.'],
    diag: ['if (exp == 0) return 0', 'x', 'assert(power(2, 5) == 32) failed: got 0.\nThe base case multiplies the whole recursion by 0 ({loc}).'],
    tags: ['recursion', 'base-case']
  }),
  makeCpp({
    id: 'cpp-019',
    title: 'Object Slicing in Polymorphism',
    desc: 'Passing `Event` by value slices off derived class overrides when logging.',
    zone: 'runtime-factory',
    difficulty: 'Medium',
    category: 'oop',
    buggy: r`
#include <string>

struct Event {
    virtual std::string kind() const { return "base"; }
};

std::string describe(const Event e) {
    return e.kind();
}`,
    fixed: r`
#include <string>

struct Event {
    virtual std::string kind() const { return "base"; }
};

std::string describe(const Event& e) {
    return e.kind();
}`,
    why: 'Passing a polymorphic object by value (`const Event e`) slices off the derived portion and resets the vptr to `Event`, so virtual dispatch always calls `Event::kind()`. Pass by `const Event&`.',
    hints: ['Why does `describe(DerivedEvent{})` always return `"base"`?', 'Pass-by-value copies only the `Event` base subobject (object slicing).', 'Change `const Event e` to `const Event& e`.'],
    diag: ['const Event e', 'x', 'Object slicing at {loc}: describe(DerivedEvent()) returned "base" instead of "derived".\nPass polymorphic base types by reference or pointer.'],
    tags: ['oop', 'polymorphism', 'slicing']
  }),
  makeCpp({
    id: 'cpp-020',
    title: 'Skipping Elements on Erase',
    desc: 'Removing negative numbers via index loop skips consecutive negative elements.',
    zone: 'memory-graveyard',
    difficulty: 'Medium',
    category: 'dsa',
    buggy: r`
#include <vector>

void drop_negatives(std::vector<int>& v) {
    for (std::size_t i = 0; i < v.size(); ++i) {
        if (v[i] < 0) {
            v.erase(v.begin() + i);
        }
    }
}`,
    fixed: r`
#include <vector>

void drop_negatives(std::vector<int>& v) {
    for (std::size_t i = 0; i < v.size(); ) {
        if (v[i] < 0) {
            v.erase(v.begin() + i);
        } else {
            ++i;
        }
    }
}`,
    why: 'When `v.erase` deletes element `i`, element `i + 1` shifts left into slot `i`. Unconditionally executing `++i` skips checking that shifted element.',
    hints: ['Trace `v = {-1, -2, 3}`: after erasing `-1` at index 0, where is `-2`?', 'The loop increments `i` to 1, skipping index 0.', 'Only increment `i` when an element is NOT erased.'],
    diag: ['++i', 'x', 'assert(v == {3}) failed for {-1, -2, 3}: got {-2, 3}.\nErasing at i shifts the next element into i, which ++i skips ({loc}).'],
    tags: ['vector', 'erase', 'loops']
  }),
  makeCpp({
    id: 'cpp-021',
    title: 'Dangling string_view to Temporary',
    desc: 'Returning a `std::string_view` bound to a local `std::string` creates a dangling view.',
    zone: 'memory-graveyard',
    difficulty: 'Medium',
    category: 'memory',
    buggy: r`
#include <string>
#include <string_view>

std::string_view make_tag(int id) {
    std::string s = "TAG-" + std::to_string(id);
    return s;
}`,
    fixed: r`
#include <string>

std::string make_tag(int id) {
    std::string s = "TAG-" + std::to_string(id);
    return s;
}`,
    why: '`std::string_view` is non-owning. When `make_tag` returns, local `s` is destroyed and the returned `string_view` points to freed memory. Return `std::string` by value.',
    hints: ['Does `std::string_view` own the characters it points to?', 'What happens to local `s` when `make_tag` returns?', 'Change return type from `std::string_view` to `std::string`.'],
    diag: ['return s;', 'w', 'address of stack memory associated with local variable \'s\' returned [-Wreturn-stack-address]'],
    tags: ['string_view', 'lifetime']
  }),
  makeCpp({
    id: 'cpp-022',
    title: 'Shared Static Cache Corruption',
    desc: 'A `static` accumulator inside a helper retains values from previous unrelated calls.',
    zone: 'algorithm-arena',
    difficulty: 'Medium',
    category: 'logic',
    buggy: r`
#include <vector>

int sum_positive(const std::vector<int>& nums) {
    static int total = 0;
    for (int x : nums) {
        if (x > 0) total += x;
    }
    return total;
}`,
    fixed: r`
#include <vector>

int sum_positive(const std::vector<int>& nums) {
    int total = 0;
    for (int x : nums) {
        if (x > 0) total += x;
    }
    return total;
}`,
    why: 'A `static` local variable persists across all invocations of the function. Subsequent calls accumulate onto previous totals instead of starting from 0.',
    hints: ['What does the `static` keyword do to a local variable?', 'Call `sum_positive({5})` twice: why does the second call return 10?', 'Remove `static` so `total` starts at 0 on every call.'],
    diag: ['static int total = 0', 'x', 'assert(sum_positive({5}) == 5) failed on 2nd call: got 10.\nstatic local variable retains state across calls ({loc}).'],
    tags: ['static', 'scope']
  }),

  // ================= HARD (2) =================
  makeCpp({
    id: 'cpp-023',
    title: 'Rule-of-Three Shallow Copy Double Free',
    desc: 'Copying a `Buffer` that owns raw heap memory triggers a double-free crash on destruction.',
    zone: 'runtime-factory',
    difficulty: 'Hard',
    category: 'memory',
    buggy: r`
#include <algorithm>

class Buffer {
    int* data;
    int size;
public:
    Buffer(int n) : data(new int[n]()), size(n) {}
    ~Buffer() { delete[] data; }
};`,
    fixed: r`
#include <algorithm>

class Buffer {
    int* data;
    int size;
public:
    Buffer(int n) : data(new int[n]()), size(n) {}
    Buffer(const Buffer& other) : data(new int[other.size]), size(other.size) {
        std::copy(other.data, other.data + size, data);
    }
    ~Buffer() { delete[] data; }
};`,
    why: 'Without a user-defined copy constructor (Rule of Three), C++ generates a shallow member-wise copy. Two `Buffer` objects share the same `data` pointer and both call `delete[] data` in `~Buffer()`, causing a double free.',
    hints: ['What happens when `Buffer b = a;` runs using the compiler-generated copy constructor?', 'Both `a.data` and `b.data` point to the exact same heap array.', 'Implement a deep-copy constructor `Buffer(const Buffer& other)`.'],
    diag: ['~Buffer() { delete[] data; }', 'r', 'AddressSanitizer: attempting double-free on 0x604000000010\n    #0 ~Buffer() {loc}: Buffer lacks a deep-copy constructor (Rule of Three violation)'],
    tags: ['rule-of-three', 'memory', 'oop']
  }),
  makeCpp({
    id: 'cpp-024',
    title: 'Unsequenced Modification UB',
    desc: 'Writing `out[i] = i++;` modifies and reads `i` unsequenced, producing undefined behavior.',
    zone: 'kernel-fortress',
    difficulty: 'Hard',
    category: 'memory',
    buggy: r`
#include <vector>

void fill_seq(std::vector<int>& out) {
    int i = 0;
    while (i < static_cast<int>(out.size())) {
        out[i] = i++;
    }
}`,
    fixed: r`
#include <vector>

void fill_seq(std::vector<int>& out) {
    int i = 0;
    while (i < static_cast<int>(out.size())) {
        out[i] = i;
        ++i;
    }
}`,
    why: 'In C++, the assignment `out[i] = i++` has unsequenced value computation/side effects on `i` across `=` (until C++17 made RHS sequenced before LHS, wait — pre-C++17 it is UB, and even in C++17 `out[i++] = i` is UB and `out[i] = i++` writes `0` into `out[0]` or `out[1]` depending on evaluation order!). Separating `out[i] = i;` and `++i;` removes all ambiguity and UB.',
    hints: ['Is `i` evaluated on the left-hand side before or after `i++` runs?', 'Mixing `i` and `i++` in the same assignment expression causes undefined/order-dependent behavior.', 'Assign `out[i] = i;` first, then increment `++i;` on the next statement.'],
    alts: [['out[i] = i;\n        ++i;', 'out[i] = i;\n        i++;']],
    diag: ['out[i] = i++;', 'w', "operation on 'i' may be undefined [-Wsequence-point]"],
    tags: ['ub', 'sequence-point']
  })
];
