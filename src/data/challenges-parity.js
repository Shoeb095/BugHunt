// challenges-parity.js: v2.1.0 additions that narrow the gap between the language tracks in Bug Hunt.
// Ten missions (4 C++, 4 Java, 2 C). Every bug here is a classic that compiles (or fails in a well-known way) and
// was traced by hand: this project has no C, C++ or Java toolchain, so these are structurally checked only.

const r = String.raw;
const clean = s => String(s).replace(/^\r?\n/, '').replace(/\r?\n$/, '');

const XP = { Easy: 100, Medium: 150, Hard: 250 };
const COINS = { Easy: 20, Medium: 30, Hard: 50 };

function make(language, { id, title, desc, zone, difficulty, category = 'logic', buggy, fixed, out = '', why, hints, diag, alts = [], tags = [] }) {
  const buggyCode = clean(buggy);
  const correctCode = clean(fixed);
  const altSolutions = alts.map(([from, to]) => correctCode.replace(from, to)).filter(code => code !== correctCode);
  const ch = {
    id, title, description: desc, language, category, difficulty, zone, mode: 'bug-hunt',
    buggyCode, correctCode, expectedOutput: out, explanation: why, hints,
    xpReward: XP[difficulty], coinReward: COINS[difficulty], timeLimit: difficulty === 'Hard' ? 360 : 300,
    tags: [language, ...tags], diag
  };
  if (altSolutions.length) ch.altSolutions = altSolutions;
  return ch;
}
const cpp = o => make('cpp', o);
const java = o => make('java', o);
const c = o => make('c', o);

export const parityChallenges = [
  // ======================= C++ =======================
  cpp({
    id: 'cpp-p01', title: 'Reverse Loop That Never Ends', zone: 'bug-village', difficulty: 'Easy', category: 'logic',
    desc: 'Printing a vector backwards with an unsigned index never stops: `i >= 0` is always true for `size_t`.',
    buggy: r`
#include <iostream>
#include <vector>

int main() {
    std::vector<int> v = {1, 2, 3};
    for (size_t i = v.size() - 1; i >= 0; i--) {
        std::cout << v[i] << " ";
    }
    std::cout << "\n";
    return 0;
}`,
    fixed: r`
#include <iostream>
#include <vector>

int main() {
    std::vector<int> v = {1, 2, 3};
    for (size_t i = v.size(); i > 0; i--) {
        std::cout << v[i - 1] << " ";
    }
    std::cout << "\n";
    return 0;
}`,
    out: '3 2 1',
    why: '`size_t` is unsigned, so `i >= 0` is always true: after `i` reaches 0, `i--` wraps to a huge number and `v[i]` reads far out of bounds. Counting from `size()` down to 1 and indexing with `i - 1` never goes below zero.',
    hints: ['Can an unsigned integer ever be negative?', 'After i == 0 the next `i--` wraps around to 18446744073709551615.', 'Loop `while i > 0` and read `v[i - 1]`.'],
    diag: ['i >= 0', 'w', "comparison of unsigned expression in '>= 0' is always true [-Wtype-limits]", undefined, 'Runtime: after printing v[0] the index wraps and v[18446744073709551615] is read (segmentation fault).'],
    tags: ['unsigned', 'loops']
  }),
  cpp({
    id: 'cpp-p02', title: 'Lookup That Creates Entries', zone: 'logic-forest', difficulty: 'Medium', category: 'logic',
    desc: 'Checking stock with `operator[]` silently inserts every unknown item into the map.',
    buggy: r`
#include <iostream>
#include <map>
#include <string>

int main() {
    std::map<std::string, int> stock = {{"sword", 2}};
    bool hasShield = stock["shield"] > 0;
    std::cout << hasShield << " " << stock.size() << "\n";
    return 0;
}`,
    fixed: r`
#include <iostream>
#include <map>
#include <string>

int main() {
    std::map<std::string, int> stock = {{"sword", 2}};
    auto it = stock.find("shield");
    bool hasShield = it != stock.end() && it->second > 0;
    std::cout << hasShield << " " << stock.size() << "\n";
    return 0;
}`,
    out: '0 1',
    why: '`std::map::operator[]` inserts a default-constructed value when the key is missing, so a read-only check grows the map (size 2). `find` looks without inserting.',
    hints: ['Print stock.size() after the check: is it still 1?', '`operator[]` is not a pure read on a non-const map.', 'Use `find()` and compare the iterator with `end()`.'],
    diag: ['stock["shield"]', 'x', 'Expected output: 0 1\nActual output:   0 2\nstock["shield"] inserted a new entry with value 0 ({loc}).'],
    tags: ['map', 'stl']
  }),
  cpp({
    id: 'cpp-p03', title: 'Pointer to a Dead String', zone: 'runtime-factory', difficulty: 'Medium', category: 'memory',
    desc: 'The function returns `c_str()` of a local `std::string`, which is destroyed when the function returns.',
    buggy: r`
#include <iostream>
#include <string>

const char *hunterName() {
    std::string name = "Hunter";
    return name.c_str();
}

int main() {
    std::cout << hunterName() << "\n";
    return 0;
}`,
    fixed: r`
#include <iostream>
#include <string>

std::string hunterName() {
    std::string name = "Hunter";
    return name;
}

int main() {
    std::cout << hunterName() << "\n";
    return 0;
}`,
    out: 'Hunter',
    why: '`name` lives on the stack and its buffer is freed when `hunterName` returns, so the returned `const char *` dangles. Returning the `std::string` by value moves or copies the text safely.',
    hints: ['Who owns the characters that `c_str()` points at?', 'The local string is destroyed at the closing brace.', 'Change the return type to `std::string` and return `name`.'],
    diag: ['return name.c_str();', 'w', "address of local variable 'name' returned: the pointer refers to storage destroyed on return", undefined, 'Runtime: AddressSanitizer reports stack-use-after-return when the result is printed.'],
    tags: ['dangling', 'string']
  }),
  cpp({
    id: 'cpp-p04', title: 'Double Free from a Shallow Copy', zone: 'memory-graveyard', difficulty: 'Hard', category: 'memory',
    desc: 'The compiler-generated copy constructor copies the raw pointer, so two objects free the same array.',
    buggy: r`
#include <iostream>

class Buffer {
    int *data;
public:
    Buffer() : data(new int[4]{1, 2, 3, 4}) {}
    ~Buffer() { delete[] data; }
    int first() const { return data[0]; }
};

int main() {
    Buffer a;
    Buffer b = a;
    std::cout << b.first() << "\n";
    return 0;
}`,
    fixed: r`
#include <iostream>

class Buffer {
    int *data;
public:
    Buffer() : data(new int[4]{1, 2, 3, 4}) {}
    Buffer(const Buffer &other) : data(new int[4]) {
        for (int i = 0; i < 4; i++) data[i] = other.data[i];
    }
    Buffer &operator=(const Buffer &) = delete;
    ~Buffer() { delete[] data; }
    int first() const { return data[0]; }
};

int main() {
    Buffer a;
    Buffer b = a;
    std::cout << b.first() << "\n";
    return 0;
}`,
    out: '1',
    why: 'The default copy constructor copies the `data` pointer, so `a` and `b` own the same array and both destructors call `delete[]` on it: a double free. A deep-copying constructor gives each object its own array (the rule of three: copy constructor, assignment, destructor).',
    hints: ['How many arrays exist after `Buffer b = a;`?', 'Both destructors run at the end of main.', 'Write a copy constructor that allocates a new array and copies the values, and delete the copy assignment.'],
    diag: ['Buffer b = a;', 'r', 'AddressSanitizer: attempting double-free on 0x602000000010 in thread T0\n    #1 Buffer::~Buffer() at {loc}: both a and b delete[] the same array'],
    tags: ['rule-of-three', 'double-free']
  }),

  // ======================= Java =======================
  java({
    id: 'java-p01', title: 'Average That Lost Its Fraction', zone: 'bug-village', difficulty: 'Easy', category: 'logic',
    desc: '`average(new int[]{1, 2})` returns `1.0` instead of `1.5` because the division is done on ints.',
    buggy: r`
public class Stats {
    public static double average(int[] values) {
        int sum = 0;
        for (int v : values) {
            sum += v;
        }
        return sum / values.length;
    }
}`,
    fixed: r`
public class Stats {
    public static double average(int[] values) {
        int sum = 0;
        for (int v : values) {
            sum += v;
        }
        return (double) sum / values.length;
    }
}`,
    out: '1.5',
    why: '`sum / values.length` is int divided by int, so it truncates to 1 and only then widens to 1.0. Casting one operand to `double` first makes it a floating-point division.',
    hints: ['What is 3 / 2 when both are ints?', 'Widening to double happens after the division.', 'Cast `sum` to `double` before dividing.'],
    diag: ['return sum / values.length;', 'x', 'assert Stats.average(new int[]{1, 2}) == 1.5 failed: got 1.0.\nInteger division truncates before the result is widened to double ({loc}).'],
    tags: ['division', 'types']
  }),
  java({
    id: 'java-p02', title: 'Reverse String Off the End', zone: 'logic-forest', difficulty: 'Easy', category: 'logic',
    desc: 'Reversing a string starts at `s.length()`, which is one past the last valid index.',
    buggy: r`
public class Rev {
    public static String reverse(String s) {
        StringBuilder sb = new StringBuilder();
        for (int i = s.length(); i >= 0; i--) {
            sb.append(s.charAt(i));
        }
        return sb.toString();
    }
}`,
    fixed: r`
public class Rev {
    public static String reverse(String s) {
        StringBuilder sb = new StringBuilder();
        for (int i = s.length() - 1; i >= 0; i--) {
            sb.append(s.charAt(i));
        }
        return sb.toString();
    }
}`,
    out: 'cba',
    why: 'Valid indexes run from 0 to `length() - 1`. Starting at `length()` makes the very first `charAt` throw StringIndexOutOfBoundsException.',
    hints: ['What is the last valid index of "abc"?', '`charAt(3)` on a 3-letter string fails.', 'Start the loop at `s.length() - 1`.'],
    diag: ['for (int i = s.length();', 'r', 'Exception in thread "main" java.lang.StringIndexOutOfBoundsException: Index 3 out of bounds for length 3\n\tat Rev.reverse(Rev.java:5)'],
    tags: ['strings', 'off-by-one']
  }),
  java({
    id: 'java-p03', title: 'Adding to an Immutable List', zone: 'runtime-factory', difficulty: 'Medium', category: 'logic',
    desc: '`List.of(...)` returns a fixed list, so the later `add` throws.',
    buggy: r`
import java.util.List;

public class Inventory {
    public static void main(String[] args) {
        List<Integer> nums = List.of(1, 2, 3);
        nums.add(4);
        System.out.println(nums.size());
    }
}`,
    fixed: r`
import java.util.ArrayList;
import java.util.List;

public class Inventory {
    public static void main(String[] args) {
        List<Integer> nums = new ArrayList<>(List.of(1, 2, 3));
        nums.add(4);
        System.out.println(nums.size());
    }
}`,
    out: '4',
    why: '`List.of` creates an immutable list; any structural change throws UnsupportedOperationException. Copy it into an `ArrayList` when you need to add or remove.',
    hints: ['Which kind of list does `List.of` build?', 'The exception is thrown by `add`, not by `of`.', 'Wrap it: `new ArrayList<>(List.of(1, 2, 3))`.'],
    diag: ['nums.add(4);', 'r', 'Exception in thread "main" java.lang.UnsupportedOperationException\n\tat java.base/java.util.ImmutableCollections.uoe(ImmutableCollections.java:142)\n\tat Inventory.main(Inventory.java:6)'],
    tags: ['collections', 'immutable']
  }),
  java({
    id: 'java-p04', title: 'Lock on a Brand-New Object', zone: 'kernel-fortress', difficulty: 'Hard', category: 'concurrency',
    desc: 'Each call synchronizes on `new Object()`, so no two threads ever share a lock and the counter loses updates.',
    buggy: r`
public class SafeCounter {
    private int count = 0;

    public void increment() {
        synchronized (new Object()) {
            count++;
        }
    }

    public int get() {
        return count;
    }
}`,
    fixed: r`
public class SafeCounter {
    private int count = 0;
    private final Object lock = new Object();

    public void increment() {
        synchronized (lock) {
            count++;
        }
    }

    public int get() {
        synchronized (lock) {
            return count;
        }
    }
}`,
    out: '2000',
    why: 'Mutual exclusion only works when threads contend for the SAME monitor. A fresh `new Object()` on every call is a different lock each time, so `count++` still races. Use one shared final lock object, and read under the same lock.',
    hints: ['How many lock objects exist after 1000 calls?', 'Two threads must synchronize on the same object to exclude each other.', 'Create `private final Object lock` once and use it in both methods.'],
    diag: ['synchronized (new Object())', 'x', 'Two threads each calling increment() 1000 times: expected get() == 2000, got 1734.\nEvery call locks a different object, so nothing is excluded ({loc}).'],
    tags: ['threads', 'synchronized']
  }),

  // ======================= C =======================
  c({
    id: 'c-p01', title: 'Writing to a String Literal', zone: 'bug-village', difficulty: 'Easy', category: 'memory',
    desc: 'The program tries to change the first letter of a string literal, which lives in read-only memory.',
    buggy: r`
#include <stdio.h>

int main(void) {
    char *word = "hello";
    word[0] = 'H';
    printf("%s\n", word);
    return 0;
}`,
    fixed: r`
#include <stdio.h>

int main(void) {
    char word[] = "hello";
    word[0] = 'H';
    printf("%s\n", word);
    return 0;
}`,
    out: 'Hello',
    why: 'A string literal is stored in read-only memory, so `word[0] = ...` through a `char *` is undefined behavior and usually a segmentation fault. `char word[] = "hello";` copies the text into a writable array.',
    hints: ['Where does the literal "hello" live?', 'A `char *` to a literal points at read-only data.', 'Declare `char word[] = "hello";` so the array owns a writable copy.'],
    diag: ['word[0] = ', 'r', 'Segmentation fault (core dumped): write to read-only string literal at {loc}'],
    tags: ['strings', 'segfault']
  }),
  c({
    id: 'c-p02', title: 'sizeof on an Array Parameter', zone: 'memory-graveyard', difficulty: 'Medium', category: 'memory',
    desc: 'Inside the function `sizeof(arr)` is the size of a pointer, so the element count is wrong.',
    buggy: r`
#include <stdio.h>

int count(int arr[]) {
    return sizeof(arr) / sizeof(arr[0]);
}

int main(void) {
    int nums[5] = {1, 2, 3, 4, 5};
    printf("%d\n", count(nums));
    return 0;
}`,
    fixed: r`
#include <stdio.h>

int count(int arr[], int n) {
    (void) arr;
    return n;
}

int main(void) {
    int nums[5] = {1, 2, 3, 4, 5};
    printf("%d\n", count(nums, (int)(sizeof(nums) / sizeof(nums[0]))));
    return 0;
}`,
    out: '5',
    why: 'An array parameter decays to a pointer, so `sizeof(arr)` is 8 on a 64-bit machine and the result is 8 / 4 = 2. The length must be computed where the array is declared and passed in alongside it.',
    hints: ['What type does `arr` really have inside `count`?', 'A pointer is 8 bytes on a 64-bit system.', 'Pass the element count as a second parameter.'],
    diag: ['sizeof(arr) / sizeof(arr[0])', 'w', "'sizeof' on array function parameter 'arr' will return size of 'int *' [-Wsizeof-array-argument]", undefined, 'Runtime: prints 2 instead of 5.'],
    tags: ['arrays', 'sizeof']
  })
];
