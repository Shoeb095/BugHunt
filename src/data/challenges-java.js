// challenges-java.js — 18 additional progressive Java challenges (Easy -> Medium -> Hard)
const r = String.raw;
const clean = s => String(s).replace(/^\r?\n/, '').replace(/\r?\n$/, '');

function makeJava({ id, title, desc, zone, difficulty, category, buggy, fixed, out = '', why, hints, diag, alts = [], tags = [] }) {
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
    language: 'java',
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
    tags: ['java', ...tags],
    diag
  };
  if (altSolutions.length) ch.altSolutions = altSolutions;
  return ch;
}

export const extraJavaChallenges = [
  // ================= EASY (5) =================
  makeJava({
    id: 'java-007',
    title: 'Accumulator Reset Inside Loop',
    desc: 'Summing an array always returns only the last element because `total` is re-declared inside the loop.',
    zone: 'bug-village',
    difficulty: 'Easy',
    category: 'logic',
    buggy: r`
public class Accumulator {
    public static int sumAll(int[] nums) {
        int total = 0;
        for (int n : nums) {
            total = 0;
            total += n;
        }
        return total;
    }
}`,
    fixed: r`
public class Accumulator {
    public static int sumAll(int[] nums) {
        int total = 0;
        for (int n : nums) {
            total += n;
        }
        return total;
    }
}`,
    why: 'Resetting `total = 0;` at the start of every loop iteration discards all prior elements and returns only the last item.',
    hints: ['What happens to `total` at the top of each iteration?', 'Trace `sumAll(new int[]{3, 5, 7})`: it returns `7`.', 'Remove `total = 0;` inside the loop.'],
    diag: ['total = 0;#2', 'x', 'assert Accumulator.sumAll(new int[]{3, 5, 7}) == 15 failed: got 7.\ntotal is reset inside the loop ({loc}).'],
    tags: ['loops', 'accumulator']
  }),
  makeJava({
    id: 'java-008',
    title: 'Shallow Array Reference Copy',
    desc: 'Modifying `copy` mutates the `original` array as well because both variables reference the same array.',
    zone: 'bug-village',
    difficulty: 'Easy',
    category: 'logic',
    buggy: r`
public class Snapshot {
    public static int[] zeroFirst(int[] original) {
        int[] copy = original;
        copy[0] = 0;
        return copy;
    }
}`,
    fixed: r`
public class Snapshot {
    public static int[] zeroFirst(int[] original) {
        int[] copy = original.clone();
        copy[0] = 0;
        return copy;
    }
}`,
    why: 'Assigning `int[] copy = original;` copies the array reference, not the contents. Mutating `copy[0]` overwrites `original[0]`. Use `original.clone()` or `Arrays.copyOf`.',
    hints: ['Does `copy = original` allocate a new array?', 'Both references point to the same array on the heap.', 'Use `original.clone()`.'],
    alts: [['original.clone()', 'java.util.Arrays.copyOf(original, original.length)']],
    diag: ['int[] copy = original', 'x', 'assert original[0] == 9 after zeroFirst(original) failed: original[0] became 0.\ncopy aliases original ({loc}).'],
    tags: ['arrays', 'aliasing']
  }),
  makeJava({
    id: 'java-009',
    title: 'Wrong Loop Update Direction',
    desc: 'Searching an array backward increments `i` instead of decrementing it, causing an ArrayIndexOutOfBoundsException.',
    zone: 'bug-village',
    difficulty: 'Easy',
    category: 'logic',
    buggy: r`
public class Finder {
    public static int lastMatch(int[] arr, int target) {
        for (int i = arr.length - 1; i >= 0; i++) {
            if (arr[i] == target) return i;
        }
        return -1;
    }
}`,
    fixed: r`
public class Finder {
    public static int lastMatch(int[] arr, int target) {
        for (int i = arr.length - 1; i >= 0; i--) {
            if (arr[i] == target) return i;
        }
        return -1;
    }
}`,
    why: 'Starting at `arr.length - 1` and checking `i >= 0` while executing `i++` immediately steps past `arr.length` and throws `ArrayIndexOutOfBoundsException`. Use `i--`.',
    hints: ['Trace `i` after index `arr.length - 1` fails to match.', 'Should `i` increase or decrease?', 'Change `i++` to `i--`.'],
    diag: ['i >= 0; i++', 'r', 'Exception in thread "main" java.lang.ArrayIndexOutOfBoundsException: Index 4 out of bounds for length 4\n\tat Finder.lastMatch({loc})'],
    tags: ['loops', 'arrays']
  }),
  makeJava({
    id: 'java-010',
    title: 'Null Check Short-Circuit Order',
    desc: 'Checking `s.isEmpty()` before checking `s == null` throws a NullPointerException when `s` is null.',
    zone: 'bug-village',
    difficulty: 'Easy',
    category: 'runtime',
    buggy: r`
public class Validator {
    public static boolean isBlank(String s) {
        return s.isEmpty() || s == null;
    }
}`,
    fixed: r`
public class Validator {
    public static boolean isBlank(String s) {
        return s == null || s.isEmpty();
    }
}`,
    why: 'In Java, `||` evaluates left-to-right. Calling `s.isEmpty()` before checking `s == null` dereferences a null reference before the null guard can run.',
    hints: ['Which side of `||` runs first when `s` is `null`?', 'Calling a method on `null` throws NullPointerException.', 'Check `s == null` first: `s == null || s.isEmpty()`.'],
    diag: ['s.isEmpty() || s == null', 'r', 'Exception in thread "main" java.lang.NullPointerException: Cannot invoke "String.isEmpty()" because "s" is null\n\tat Validator.isBlank({loc})'],
    tags: ['null-safety', 'short-circuit']
  }),
  makeJava({
    id: 'java-011',
    title: 'Bitshift Precedence Trap',
    desc: 'Computing `1 << k + 1` shifts by `k + 1` instead of computing `(1 << k) + 1`.',
    zone: 'logic-forest',
    difficulty: 'Easy',
    category: 'logic',
    buggy: r`
public class Bits {
    public static int powerPlusOne(int k) {
        return 1 << k + 1;
    }
}`,
    fixed: r`
public class Bits {
    public static int powerPlusOne(int k) {
        return (1 << k) + 1;
    }
}`,
    why: 'In Java, `+` has higher precedence than `<<`, so `1 << k + 1` evaluates as `1 << (k + 1)`. Parenthesize `(1 << k) + 1`.',
    hints: ['Which operator binds tighter in Java: `+` or `<<`?', 'For `k = 3`, `1 << 3 + 1` returns `16` instead of `9`.', 'Write `(1 << k) + 1`.'],
    diag: ['1 << k + 1', 'x', 'assert Bits.powerPlusOne(3) == 9 failed: got 16.\n+ binds tighter than << ({loc}).'],
    tags: ['precedence', 'bitwise']
  }),

  // ================= MEDIUM (9) =================
  makeJava({
    id: 'java-012',
    title: 'Int Overflow Before Long Widening',
    desc: 'Multiplying `count * 1024 * 1024 * 1024` overflows 32-bit `int` before storing in `long`.',
    zone: 'logic-forest',
    difficulty: 'Medium',
    category: 'types',
    buggy: r`
public class Storage {
    public static long gigabytesToBytes(int gb) {
        long bytes = gb * 1024 * 1024 * 1024;
        return bytes;
    }
}`,
    fixed: r`
public class Storage {
    public static long gigabytesToBytes(int gb) {
        long bytes = (long) gb * 1024 * 1024 * 1024;
        return bytes;
    }
}`,
    why: 'All operands in `gb * 1024 * 1024 * 1024` are 32-bit `int`, so for `gb >= 2` the product overflows `Integer.MAX_VALUE` into negative numbers before widening to `long`. Cast `gb` to `long`.',
    hints: ['What type does Java use for `int * int` even if assigned to a `long`?', 'For `gb = 2`, the `int` product overflows to `-2147483648`.', 'Cast `(long) gb * 1024 * 1024 * 1024` (or use `1024L`).'],
    alts: [['(long) gb * 1024 * 1024 * 1024', 'gb * 1024L * 1024L * 1024L']],
    diag: ['gb * 1024 * 1024 * 1024', 'x', 'assert Storage.gigabytesToBytes(2) == 2147483648L failed: got -2147483648.\n32-bit int multiplication overflowed before widening ({loc}).'],
    tags: ['overflow', 'types']
  }),
  makeJava({
    id: 'java-013',
    title: 'Shared Static Balance Field',
    desc: 'Every `Account` instance shares the same `balance` because the field is marked `static`.',
    zone: 'logic-forest',
    difficulty: 'Medium',
    category: 'oop',
    buggy: r`
public class Account {
    private static int balance = 0;

    public void deposit(int amount) {
        balance += amount;
    }

    public int getBalance() {
        return balance;
    }
}`,
    fixed: r`
public class Account {
    private int balance = 0;

    public void deposit(int amount) {
        balance += amount;
    }

    public int getBalance() {
        return balance;
    }
}`,
    why: '`static` fields belong to the class rather than individual instances, causing deposits into one `Account` to overwrite every other `Account`. Remove `static`.',
    hints: ['Why does depositing into `acctA` change `acctB.getBalance()`?', 'Look at the modifier on `balance`.', 'Remove `static` from `private static int balance`.'],
    diag: ['private static int balance', 'x', 'assert acctB.getBalance() == 0 failed after acctA.deposit(100): got 100.\nbalance is static and shared across all Account instances ({loc}).'],
    tags: ['oop', 'static']
  }),
  makeJava({
    id: 'java-014',
    title: 'Midpoint Overflow in Search',
    desc: 'Using `(lo + hi) / 2` overflows signed 32-bit `int` on huge arrays and produces a negative index.',
    zone: 'logic-forest',
    difficulty: 'Medium',
    category: 'dsa',
    buggy: r`
public class BinSearch {
    public static int midIndex(int lo, int hi) {
        return (lo + hi) / 2;
    }
}`,
    fixed: r`
public class BinSearch {
    public static int midIndex(int lo, int hi) {
        return lo + (hi - lo) / 2;
    }
}`,
    why: 'When `lo + hi > Integer.MAX_VALUE`, `(lo + hi)` overflows to a negative integer and dividing by 2 returns a negative index. Use `lo + (hi - lo) / 2` or `(lo + hi) >>> 1`.',
    hints: ['What happens when `lo = 1_500_000_000` and `hi = 2_000_000_000`?', 'The sum wraps around past `Integer.MAX_VALUE`.', 'Use `lo + (hi - lo) / 2` or `(lo + hi) >>> 1`.'],
    alts: [['lo + (hi - lo) / 2', '(lo + hi) >>> 1']],
    diag: ['(lo + hi) / 2', 'x', 'assert BinSearch.midIndex(1_500_000_000, 2_000_000_000) == 1_750_000_000 failed: got -397483648 ({loc}).'],
    tags: ['overflow', 'binary-search']
  }),
  makeJava({
    id: 'java-015',
    title: 'Reassigning List Parameter Reference',
    desc: 'Calling `reset(items)` fails to clear the caller’s list because reassigning the parameter only updates the local reference.',
    zone: 'runtime-factory',
    difficulty: 'Medium',
    category: 'logic',
    buggy: r`
import java.util.ArrayList;
import java.util.List;

public class Cleaner {
    public static void reset(List<String> items) {
        items = new ArrayList<>();
    }
}`,
    fixed: r`
import java.util.List;

public class Cleaner {
    public static void reset(List<String> items) {
        items.clear();
    }
}`,
    why: 'Java passes object references by value. Reassigning `items = new ArrayList<>()` only changes the local parameter variable and leaves the caller’s list untouched. Mutate the list in-place with `items.clear()`.',
    hints: ['Does `items = new ArrayList<>()` change the caller’s variable?', 'Java passes object references by value.', 'Call `items.clear()` instead of reassigning `items`.'],
    diag: ['items = new ArrayList<>()', 'x', 'assert list.isEmpty() after Cleaner.reset(list) failed: list still contains its elements.\nParameter reassignment is local ({loc}).'],
    tags: ['references', 'collections']
  }),
  makeJava({
    id: 'java-016',
    title: 'Ignored String Immutability',
    desc: 'Calling `s.trim()` without capturing the return value leaves leading and trailing spaces intact.',
    zone: 'runtime-factory',
    difficulty: 'Medium',
    category: 'logic',
    buggy: r`
public class Sanitizer {
    public static String clean(String input) {
        input.trim();
        return input;
    }
}`,
    fixed: r`
public class Sanitizer {
    public static String clean(String input) {
        return input.trim();
    }
}`,
    why: '`java.lang.String` is immutable. Calling `input.trim()` returns a new trimmed `String` and leaves `input` unchanged. Return `input.trim()` or reassign `input = input.trim()`.',
    hints: ['Are Java Strings mutable?', 'What happens to the result of `input.trim()`?', 'Return `input.trim()`.'],
    alts: [['return input.trim();', 'input = input.trim();\n        return input;']],
    diag: ['input.trim();', 'x', 'assert Sanitizer.clean("  ok  ").equals("ok") failed: got "  ok  ".\nString.trim() returns a new String and does not mutate input ({loc}).'],
    tags: ['strings', 'immutability']
  }),
  makeJava({
    id: 'java-017',
    title: 'Broken Recursion Base Case',
    desc: 'Recursive power helper returns `0` when exponent reaches `0`, zeroing every result.',
    zone: 'runtime-factory',
    difficulty: 'Medium',
    category: 'logic',
    buggy: r`
public class MathPow {
    public static long pow(long base, int exp) {
        if (exp == 0) return 0;
        return base * pow(base, exp - 1);
    }
}`,
    fixed: r`
public class MathPow {
    public static long pow(long base, int exp) {
        if (exp == 0) return 1;
        return base * pow(base, exp - 1);
    }
}`,
    why: 'Any number to the 0th power is `1`. Returning `0` at `exp == 0` causes every recursive multiplication to evaluate to `0`.',
    hints: ['What is `base^0`?', 'Tracing `pow(2, 3)` yields `2 * 2 * 2 * 0`.', 'Change `return 0;` to `return 1;`.'],
    diag: ['if (exp == 0) return 0', 'x', 'assert MathPow.pow(2, 3) == 8 failed: got 0 ({loc}).'],
    tags: ['recursion', 'base-case']
  }),
  makeJava({
    id: 'java-018',
    title: 'Indexed Remove Skips Elements',
    desc: 'Removing negative elements in a forward indexed loop skips adjacent negative items.',
    zone: 'memory-graveyard',
    difficulty: 'Medium',
    category: 'dsa',
    buggy: r`
import java.util.List;

public class Filter {
    public static void dropNegatives(List<Integer> nums) {
        for (int i = 0; i < nums.size(); i++) {
            if (nums.get(i) < 0) {
                nums.remove(i);
            }
        }
    }
}`,
    fixed: r`
import java.util.List;

public class Filter {
    public static void dropNegatives(List<Integer> nums) {
        nums.removeIf(n -> n < 0);
    }
}`,
    why: 'Removing index `i` shifts element `i + 1` left into position `i`, and the loop’s `i++` skips over it. Use `nums.removeIf(n -> n < 0)` or decrement `i` after removing.',
    hints: ['Trace `[-1, -2, 3]`: after removing `-1` at index 0, where does `-2` move?', 'The loop advances `i` to 1, skipping index 0.', 'Use `nums.removeIf(n -> n < 0);` (or `i--;` after `remove(i)`).'],
    alts: [
      ['nums.removeIf(n -> n < 0);', 'for (int i = nums.size() - 1; i >= 0; i--) {\n            if (nums.get(i) < 0) nums.remove(i);\n        }'],
      // the hint offers "i--; after remove(i)", so that classic fix is accepted too
      ['nums.removeIf(n -> n < 0);', 'for (int i = 0; i < nums.size(); i++) {\n            if (nums.get(i) < 0) {\n                nums.remove(i);\n                i--;\n            }\n        }']
    ],
    diag: ['nums.remove(i)', 'x', 'assert nums.equals(List.of(3)) for [-1, -2, 3] failed: got [-2, 3].\nRemoving at i shifts the next element into i, which i++ skips ({loc}).'],
    tags: ['collections', 'lists']
  }),
  makeJava({
    id: 'java-019',
    title: 'Map Default Not Stored',
    desc: 'Incrementing a frequency counter using `getOrDefault` never writes the updated count back into the map.',
    zone: 'memory-graveyard',
    difficulty: 'Medium',
    category: 'dsa',
    buggy: r`
import java.util.Map;

public class Counter {
    public static void countWord(Map<String, Integer> freq, String word) {
        freq.getOrDefault(word, 0);
        int next = freq.getOrDefault(word, 0) + 1;
    }
}`,
    fixed: r`
import java.util.Map;

public class Counter {
    public static void countWord(Map<String, Integer> freq, String word) {
        freq.put(word, freq.getOrDefault(word, 0) + 1);
    }
}`,
    why: '`getOrDefault` only reads from the `Map` without inserting or updating any entry. You must call `freq.put(word, freq.getOrDefault(word, 0) + 1)` (or `freq.merge(word, 1, Integer::sum)`).',
    hints: ['Does `getOrDefault` modify the map?', 'Where is `next` written back to `freq`?', 'Call `freq.put(word, freq.getOrDefault(word, 0) + 1);`.'],
    alts: [['freq.put(word, freq.getOrDefault(word, 0) + 1);', 'freq.merge(word, 1, Integer::sum);']],
    diag: ['int next = freq.getOrDefault', 'x', 'assert freq.get("bug") == 1 failed: got null.\ngetOrDefault never writes to the Map ({loc}).'],
    tags: ['hashmap', 'collections']
  }),
  makeJava({
    id: 'java-020',
    title: 'Subtraction Comparator Overflow',
    desc: 'A comparator using `a - b` overflows on extreme integers and reverses the sort order.',
    zone: 'algorithm-arena',
    difficulty: 'Medium',
    category: 'dsa',
    buggy: r`
import java.util.Comparator;

public class NumCompare implements Comparator<Integer> {
    @Override
    public int compare(Integer a, Integer b) {
        return a - b;
    }
}`,
    fixed: r`
import java.util.Comparator;

public class NumCompare implements Comparator<Integer> {
    @Override
    public int compare(Integer a, Integer b) {
        return Integer.compare(a, b);
    }
}`,
    why: 'For `a = -2_000_000_000` and `b = 2_000_000_000`, `a - b` overflows 32-bit `int` to `+294_967_296`, falsely claiming `a > b`. Always use `Integer.compare(a, b)`.',
    hints: ['What happens to `a - b` when `a` is `Integer.MIN_VALUE` and `b` is `1`?', 'Signed integer overflow flips the sign of the comparison.', 'Return `Integer.compare(a, b)`.'],
    diag: ['return a - b;', 'x', 'assert compare(Integer.MIN_VALUE, 1) < 0 failed: got 2147483647 (> 0).\na - b overflowed int ({loc}).'],
    tags: ['comparator', 'overflow']
  }),

  // ================= HARD (4) =================
  makeJava({
    id: 'java-021',
    title: 'Covariant ArrayStoreException',
    desc: 'Storing an `Integer` into an `Object[]` backed by `new String[4]` compiles cleanly but crashes at runtime.',
    zone: 'runtime-factory',
    difficulty: 'Hard',
    category: 'types',
    buggy: r`
public class Slots {
    public static Object[] makeMixed() {
        Object[] items = new String[4];
        items[0] = 42;
        return items;
    }
}`,
    fixed: r`
public class Slots {
    public static Object[] makeMixed() {
        Object[] items = new Object[4];
        items[0] = 42;
        return items;
    }
}`,
    why: 'Java arrays are covariant (`String[]` is a subtype of `Object[]`), but the runtime array object remembers its element type (`String`). Writing an `Integer` into it throws `ArrayStoreException`. Allocate `new Object[4]`.',
    hints: ['What is the actual runtime type of `items`?', 'Java arrays enforce their runtime element type on every store.', 'Allocate `new Object[4]` instead of `new String[4]`.'],
    diag: ['items[0] = 42;', 'r', 'Exception in thread "main" java.lang.ArrayStoreException: java.lang.Integer\n\tat Slots.makeMixed({loc})'],
    tags: ['arrays', 'covariance', 'types']
  }),
  makeJava({
    id: 'java-022',
    title: 'Lazy Stream Never Executes',
    desc: 'Adding elements inside `stream.map(...)` produces an empty list because no terminal operation consumes the stream.',
    zone: 'algorithm-arena',
    difficulty: 'Hard',
    category: 'logic',
    buggy: r`
import java.util.ArrayList;
import java.util.List;

public class Pipeline {
    public static List<Integer> doubleAll(List<Integer> nums) {
        List<Integer> out = new ArrayList<>();
        nums.stream().map(n -> out.add(n * 2));
        return out;
    }
}`,
    fixed: r`
import java.util.ArrayList;
import java.util.List;

public class Pipeline {
    public static List<Integer> doubleAll(List<Integer> nums) {
        List<Integer> out = new ArrayList<>();
        nums.stream().map(n -> n * 2).forEach(out::add);
        return out;
    }
}`,
    why: '`Stream.map()` is an intermediate, lazy operation: nothing executes until a terminal operation (like `.forEach`, `.collect`, or `.toList()`) is invoked.',
    hints: ['Is `.map(...)` an intermediate or terminal stream operation?', 'Without a terminal operation, the lambda inside `.map` never runs.', 'Add a terminal operation such as `.forEach(out::add)`, or return the stream collected with `.toList()`.'],
    alts: [
      ['nums.stream().map(n -> n * 2).forEach(out::add);\n        return out;', 'return nums.stream().map(n -> n * 2).toList();'],
      ['nums.stream().map(n -> n * 2).forEach(out::add);', 'out.addAll(nums.stream().map(n -> n * 2).toList());']
    ],
    diag: ['nums.stream().map', 'x', 'assert Pipeline.doubleAll(List.of(1, 2)).equals(List.of(2, 4)) failed: got [].\nmap() is lazy and never ran without a terminal operation ({loc}).'],
    tags: ['streams', 'lazy-evaluation']
  }),
  makeJava({
    id: 'java-023',
    title: 'Constructor Virtual Dispatch Trap',
    desc: 'Calling an overridable method from a superclass constructor runs the subclass override before subclass fields are initialized.',
    zone: 'memory-graveyard',
    difficulty: 'Hard',
    category: 'oop',
    buggy: r`
public class BaseWidget {
    public BaseWidget() {
        init();
    }
    protected void init() {}
}

class LabelWidget extends BaseWidget {
    private String label = "READY";
    @Override
    protected void init() {
        System.out.println(label.length());
    }
}`,
    fixed: r`
public class BaseWidget {
    public BaseWidget() {
        initBase();
    }
    private void initBase() {}
}

class LabelWidget extends BaseWidget {
    private String label = "READY";
    protected void init() {
        System.out.println(label.length());
    }
}`,
    why: 'During `new LabelWidget()`, `BaseWidget()` runs BEFORE `LabelWidget` field initializers (`label = "READY"`). Dynamic dispatch invokes `LabelWidget.init()` while `label` is still `null`, throwing `NullPointerException`. Never call overridable methods from constructors; make constructor helpers `private` (or `final`).',
    hints: ['In what order do `BaseWidget()` and `private String label = "READY"` execute?', 'When `BaseWidget()` calls `init()`, what is `label` in `LabelWidget`?', 'Do not invoke overridable methods from `BaseWidget()` — call a `private` helper instead.'],
    diag: ['System.out.println(label.length())', 'r', 'Exception in thread "main" java.lang.NullPointerException: Cannot invoke "String.length()" because "this.label" is null\n\tat LabelWidget.init({loc})'],
    tags: ['oop', 'inheritance', 'constructors']
  }),
  makeJava({
    id: 'java-024',
    title: 'Mutated HashSet Key Lost Forever',
    desc: 'Mutating a `Tag` object’s `name` after adding it to a `HashSet` makes `set.contains(tag)` return `false`.',
    zone: 'kernel-fortress',
    difficulty: 'Hard',
    category: 'dsa',
    buggy: r`
import java.util.HashSet;
import java.util.Objects;
import java.util.Set;

public class TagStore {
    static class Tag {
        String name;
        Tag(String name) { this.name = name; }
        @Override public int hashCode() { return Objects.hash(name); }
        @Override public boolean equals(Object o) {
            return o instanceof Tag && Objects.equals(name, ((Tag) o).name);
        }
    }
    public static boolean check() {
        Set<Tag> set = new HashSet<>();
        Tag t = new Tag("v1");
        set.add(t);
        t.name = "v2";
        return set.contains(t);
    }
}`,
    fixed: r`
import java.util.HashSet;
import java.util.Objects;
import java.util.Set;

public class TagStore {
    static class Tag {
        final String name;
        Tag(String name) { this.name = name; }
        @Override public int hashCode() { return Objects.hash(name); }
        @Override public boolean equals(Object o) {
            return o instanceof Tag && Objects.equals(name, ((Tag) o).name);
        }
    }
    public static boolean check() {
        Set<Tag> set = new HashSet<>();
        Tag t = new Tag("v1");
        set.add(t);
        set.remove(t);
        t = new Tag("v2");
        set.add(t);
        return set.contains(t);
    }
}`,
    why: '`HashSet` places `t` in the bucket for `hash("v1")`. Mutating `t.name = "v2"` changes `t.hashCode()` while it remains stranded in the `"v1"` bucket, so `set.contains(t)` probes the `"v2"` bucket and returns `false`. Keys in hash-based collections must be immutable (`final`) or removed before replacing.',
    hints: ['Which hash bucket is `t` stored in when `set.add(t)` runs?', 'What happens when `t.name` changes while `t` is inside the `HashSet`?', 'Make `name` `final` and remove/re-add a new `Tag("v2")` instead of mutating in place.'],
    diag: ['t.name = "v2";', 'x', 'assert TagStore.check() == true failed: got false.\nMutating a field used in hashCode() strands the entry in the wrong HashSet bucket ({loc}).'],
    tags: ['hashset', 'hashcode', 'immutability']
  })
];
