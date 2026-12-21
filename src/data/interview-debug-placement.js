// interview-debug-placement.js: Interview Vault, Mode 3 additions. Eight multi-line debugging rounds (2 per language)
// in the style of placement and product-company technical interviews: shallow vs deep copy, exceptions, null
// references, concurrency, loop invariants, dangling pointers. Same shape as interview-debug.js.
// Python items are EXECUTED by scripts/interview-vault-tests.js (every test has a `call`); C, C++ and Java items are
// hand-traced and structurally checked (no compiler here). Company tags describe interview patterns, not past papers.

const R = String.raw;

export const placementDebugItems = [
  // ======================================================================= Python
  {
    id: 'iv-d-17', company: 'cognizant', tier: 'fresher', language: 'python', year: '2026', sourceType: 'Pattern',
    title: 'The Backup That Changes With the Board',
    topic: 'Shallow vs deep copy',
    scenario: 'make_backup should return an independent copy of a game board (a list of rows) so the board can be reset and restored later. After resetting a row, the backup shows the reset too, and editing a backup row changes the live board. Make the backup truly independent.',
    tests: [
      { name: 'Backup survives a reset', call: 'backup_survives_reset([[1, 2], [3, 4]])', expected: 'True', buggy: 'False' },
      { name: 'Backup has the same contents', call: 'make_backup([[1], [2]])', expected: '[[1], [2]]', buggy: '[[1], [2]]' },
      { name: 'Editing the backup leaves the board alone', call: '(lambda b: (make_backup(b)[0].append(9), b)[1])([[5]])', expected: '[[5]]', buggy: '[[5, 9]]' }
    ],
    buggyCode: R`def make_backup(board):
    """Return an independent copy of a 2-D board (a list of rows)."""
    return list(board)


def reset_row(board, r):
    """Set every cell of row r to 0 and return the board."""
    for c in range(len(board[r])):
        board[r][c] = 0
    return board


def backup_survives_reset(board):
    """True when clearing row 0 of the board leaves the backup unchanged."""
    backup = make_backup(board)
    reset_row(board, 0)
    return backup[0] != board[0]`,
    correctCode: R`import copy


def make_backup(board):
    """Return an independent copy of a 2-D board (a list of rows)."""
    return copy.deepcopy(board)


def reset_row(board, r):
    """Set every cell of row r to 0 and return the board."""
    for c in range(len(board[r])):
        board[r][c] = 0
    return board


def backup_survives_reset(board):
    """True when clearing row 0 of the board leaves the backup unchanged."""
    backup = make_backup(board)
    reset_row(board, 0)
    return backup[0] != board[0]`,
    altSolutions: [R`def make_backup(board):
    """Return an independent copy of a 2-D board (a list of rows)."""
    return [row[:] for row in board]


def reset_row(board, r):
    """Set every cell of row r to 0 and return the board."""
    for c in range(len(board[r])):
        board[r][c] = 0
    return board


def backup_survives_reset(board):
    """True when clearing row 0 of the board leaves the backup unchanged."""
    backup = make_backup(board)
    reset_row(board, 0)
    return backup[0] != board[0]`],
    hints: [
      'list(board) builds a new outer list. What does it put in it: new rows, or the same row objects?',
      'Each row must be copied too: copy.deepcopy(board), or [row[:] for row in board] for a list of flat rows.'
    ],
    interviewer: {
      rootCause: 'list(board) is a SHALLOW copy: a new outer list holding references to the same inner row lists. Mutating a row through either list is visible through both. A deep copy (copy.deepcopy, or copying each row) creates new row objects.',
      edgeCases: 'Empty board, ragged rows of different lengths, rows that themselves contain mutable objects (then only deepcopy is enough), and very large boards (deepcopy cost).',
      complexity: 'Copying is O(total cells) time and space either way; the shallow copy is O(rows) but wrong. Mention that tuples of tuples avoid the problem by being immutable.'
    }
  },
  {
    id: 'iv-d-18', company: 'oracle', tier: 'experienced', language: 'python', year: '2025', sourceType: 'Style',
    title: 'The Parser That Stops After One Line',
    topic: 'Exception handling: return in finally',
    scenario: 'parse_scores reads "name,score" lines and should skip malformed lines while keeping all the valid ones. It only ever returns the first line\'s result (or nothing at all when the first line is malformed), so best_player picks the wrong name. Fix the exception handling.',
    tests: [
      { name: 'Two valid lines', call: 'parse_scores(["ada,3", "bo,5"])', expected: "{'ada': 3, 'bo': 5}", buggy: "{'ada': 3}" },
      { name: 'Malformed line first', call: 'parse_scores(["oops", "cy,7"])', expected: "{'cy': 7}", buggy: '{}' },
      { name: 'Best player', call: 'best_player(["ada,3", "bo,5"])', expected: "'bo'", buggy: "'ada'" },
      { name: 'Nothing parses', call: 'best_player(["x"])', expected: 'None', buggy: 'None' }
    ],
    buggyCode: R`def parse_scores(lines):
    """Parse "name,score" lines, skipping malformed ones. Returns {name: score}."""
    scores = {}
    for line in lines:
        try:
            name, raw = line.split(",")
            scores[name.strip()] = int(raw)
        except ValueError:
            continue
        finally:
            return scores
    return scores


def best_player(lines):
    """Name with the highest score, or None when no line parses."""
    scores = parse_scores(lines)
    if not scores:
        return None
    return max(scores, key=scores.get)`,
    correctCode: R`def parse_scores(lines):
    """Parse "name,score" lines, skipping malformed ones. Returns {name: score}."""
    scores = {}
    for line in lines:
        try:
            name, raw = line.split(",")
            scores[name.strip()] = int(raw)
        except ValueError:
            continue
    return scores


def best_player(lines):
    """Name with the highest score, or None when no line parses."""
    scores = parse_scores(lines)
    if not scores:
        return None
    return max(scores, key=scores.get)`,
    altSolutions: [],
    hints: [
      'A finally block runs on EVERY exit from the try: normal completion, an exception, and continue.',
      'What does a return statement inside finally do to the loop that contains it?'
    ],
    interviewer: {
      rootCause: 'The finally block runs after the first iteration whatever happened, and its return leaves the function at once: the loop never reaches the second line. A return in finally also swallows exceptions. The finally block is not needed here at all.',
      edgeCases: 'Malformed lines (no comma, two commas, non-numeric score), blank lines, duplicate names (last one wins), surrounding whitespace, an empty input list.',
      complexity: 'O(n) time over n lines and O(k) space for k valid names; best_player adds an O(k) max scan. Say why you catch ValueError specifically rather than a bare except.'
    }
  },

  // ======================================================================= Java
  {
    id: 'iv-d-19', company: 'tcs', tier: 'fresher', language: 'java', year: '2024', sourceType: 'Pattern',
    title: 'In Stock or NullPointerException',
    topic: 'Null reference (auto-unboxing)',
    scenario: 'inStock reports whether an item has a positive quantity. It works for items that were added, but asking about an item that was never added crashes the program instead of returning false. Make the check safe for unknown items.',
    tests: [
      { name: 'inStock("sword") after adding 2', expected: 'true', buggy: 'true' },
      { name: 'inStock("shield") never added', expected: 'false', buggy: 'NullPointerException (Integer null is unboxed)' }
    ],
    buggyCode: R`import java.util.HashMap;
import java.util.Map;

public class Inventory {
    private final Map<String, Integer> stock = new HashMap<>();

    public void add(String item, int qty) {
        stock.put(item, stock.getOrDefault(item, 0) + qty);
    }

    public boolean inStock(String item) {
        return stock.get(item) > 0;
    }

    public static void main(String[] args) {
        Inventory inv = new Inventory();
        inv.add("sword", 2);
        System.out.println(inv.inStock("sword"));
        System.out.println(inv.inStock("shield"));
    }
}`,
    correctCode: R`import java.util.HashMap;
import java.util.Map;

public class Inventory {
    private final Map<String, Integer> stock = new HashMap<>();

    public void add(String item, int qty) {
        stock.put(item, stock.getOrDefault(item, 0) + qty);
    }

    public boolean inStock(String item) {
        return stock.getOrDefault(item, 0) > 0;
    }

    public static void main(String[] args) {
        Inventory inv = new Inventory();
        inv.add("sword", 2);
        System.out.println(inv.inStock("sword"));
        System.out.println(inv.inStock("shield"));
    }
}`,
    altSolutions: [R`import java.util.HashMap;
import java.util.Map;

public class Inventory {
    private final Map<String, Integer> stock = new HashMap<>();

    public void add(String item, int qty) {
        stock.put(item, stock.getOrDefault(item, 0) + qty);
    }

    public boolean inStock(String item) {
        Integer qty = stock.get(item);
        return qty != null && qty > 0;
    }

    public static void main(String[] args) {
        Inventory inv = new Inventory();
        inv.add("sword", 2);
        System.out.println(inv.inStock("sword"));
        System.out.println(inv.inStock("shield"));
    }
}`],
    hints: [
      'What does Map.get return for a key that is not in the map?',
      'Comparing an Integer with > unboxes it. Unboxing null throws.'
    ],
    interviewer: {
      rootCause: 'stock.get(item) returns null for a missing key, and "> 0" auto-unboxes the Integer by calling intValue() on null: NullPointerException. getOrDefault(item, 0), or an explicit null check, handles missing keys.',
      edgeCases: 'Unknown item, item added with quantity 0, negative quantities, a null item name (HashMap allows one null key), concurrent updates.',
      complexity: 'O(1) average per lookup. Mention that the NPE message since Java 14 names the null expression, which speeds up diagnosis.'
    }
  },
  {
    id: 'iv-d-20', company: 'amazon', tier: 'experienced', language: 'java', year: '2025', sourceType: 'Style',
    title: 'Page Views Lost Under Load',
    topic: 'Concurrency: check-then-act race',
    scenario: 'record() counts page views from many request threads. The map is a ConcurrentHashMap, yet after 10000 concurrent visits the count is below 10000, and the shortfall changes from run to run. Make each update atomic.',
    tests: [
      { name: 'One thread, 3 visits', expected: '3', buggy: '3' },
      { name: '8 threads, 10000 visits', expected: '10000', buggy: 'less than 10000, e.g. 9712 (varies per run)' }
    ],
    buggyCode: R`import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

public class PageViews {
    private final ConcurrentHashMap<String, Integer> views = new ConcurrentHashMap<>();

    public void record(String page) {
        Integer old = views.get(page);
        views.put(page, old == null ? 1 : old + 1);
    }

    public static void main(String[] args) throws InterruptedException {
        PageViews pv = new PageViews();
        ExecutorService pool = Executors.newFixedThreadPool(8);
        for (int i = 0; i < 10000; i++) pool.submit(() -> pv.record("/home"));
        pool.shutdown();
        pool.awaitTermination(10, TimeUnit.SECONDS);
        System.out.println(pv.views.get("/home"));
    }
}`,
    correctCode: R`import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

public class PageViews {
    private final ConcurrentHashMap<String, Integer> views = new ConcurrentHashMap<>();

    public void record(String page) {
        views.merge(page, 1, Integer::sum);
    }

    public static void main(String[] args) throws InterruptedException {
        PageViews pv = new PageViews();
        ExecutorService pool = Executors.newFixedThreadPool(8);
        for (int i = 0; i < 10000; i++) pool.submit(() -> pv.record("/home"));
        pool.shutdown();
        pool.awaitTermination(10, TimeUnit.SECONDS);
        System.out.println(pv.views.get("/home"));
    }
}`,
    altSolutions: [R`import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

public class PageViews {
    private final ConcurrentHashMap<String, Integer> views = new ConcurrentHashMap<>();

    public void record(String page) {
        views.compute(page, (k, v) -> v == null ? 1 : v + 1);
    }

    public static void main(String[] args) throws InterruptedException {
        PageViews pv = new PageViews();
        ExecutorService pool = Executors.newFixedThreadPool(8);
        for (int i = 0; i < 10000; i++) pool.submit(() -> pv.record("/home"));
        pool.shutdown();
        pool.awaitTermination(10, TimeUnit.SECONDS);
        System.out.println(pv.views.get("/home"));
    }
}`],
    hints: [
      'Each get and put is thread-safe on its own. Is the pair of them?',
      'Two threads can both read the same old value and both write old + 1. ConcurrentHashMap has atomic read-modify-write methods.'
    ],
    interviewer: {
      rootCause: 'get followed by put is a check-then-act sequence: between the two calls another thread can update the key, and one increment overwrites the other. A thread-safe map does not make a SEQUENCE of calls atomic. merge (or compute) performs the read-modify-write atomically per key.',
      edgeCases: 'First visit to a page (no key yet), very hot keys (contention: consider LongAdder values), awaitTermination timing out, and integer overflow for huge counts (use Long).',
      complexity: 'O(1) average per record. Contrast synchronized (one lock for everything) with ConcurrentHashMap\'s per-bin locking, and mention LongAdder for high-contention counters.'
    }
  },

  // ======================================================================= C
  {
    id: 'iv-d-21', company: 'zoho', tier: 'fresher', language: 'c', year: '2026', sourceType: 'Style',
    title: 'Reverse That Undoes Itself',
    topic: 'Loop invariant: swap only to the middle',
    scenario: 'reverse should reverse a string in place. Odd-length strings come out right, but "abcd" becomes "dbca", and an empty string makes the program read far outside the array. Fix the loop so every length works.',
    tests: [
      { name: 'Even length "abcd"', expected: 'dcba', buggy: 'dbca' },
      { name: 'Odd length "abc"', expected: 'cba', buggy: 'cba' },
      { name: 'Empty string ""', expected: '"" (unchanged)', buggy: 'reads s[SIZE_MAX]: out-of-bounds access or a crash' }
    ],
    buggyCode: R`#include <stdio.h>
#include <string.h>

void reverse(char *s) {
    size_t n = strlen(s);
    for (size_t i = 0; i <= n / 2; i++) {
        char t = s[i];
        s[i] = s[n - 1 - i];
        s[n - 1 - i] = t;
    }
}

int main(void) {
    char a[] = "abcd";
    char b[] = "abc";
    reverse(a);
    reverse(b);
    printf("%s %s\n", a, b);
    return 0;
}`,
    correctCode: R`#include <stdio.h>
#include <string.h>

void reverse(char *s) {
    size_t n = strlen(s);
    for (size_t i = 0; i < n / 2; i++) {
        char t = s[i];
        s[i] = s[n - 1 - i];
        s[n - 1 - i] = t;
    }
}

int main(void) {
    char a[] = "abcd";
    char b[] = "abc";
    reverse(a);
    reverse(b);
    printf("%s %s\n", a, b);
    return 0;
}`,
    altSolutions: [],
    hints: [
      'Trace "abcd": which pairs are swapped, and is any pair swapped twice?',
      'Each swap handles two positions. How many swaps does a string of length n need, and what happens when n is 0?'
    ],
    interviewer: {
      rootCause: 'With i <= n / 2 the loop runs one step too far: for even n it swaps the middle pair back, and for n == 0 it computes s[n - 1 - 0] with an unsigned size_t, which wraps to SIZE_MAX. The invariant is "positions before i are already swapped", so the loop must stop at i < n / 2.',
      edgeCases: 'Empty string, one character, even and odd lengths, string literals (read-only: reversing "abc" through a char * crashes), and very long strings.',
      complexity: 'O(n) time for strlen plus n/2 swaps, O(1) extra space. A two-pointer version (i from the front, j from the back, while i < j) avoids the size_t underflow entirely.'
    }
  },
  {
    id: 'iv-d-22', company: 'samsung', tier: 'experienced', language: 'c', year: '2023', sourceType: 'Style',
    title: 'The Pointer realloc Left Behind',
    topic: 'Dangling pointer after realloc',
    scenario: 'The program grows a dynamic array from 2 to 8 slots while appending five values, then prints the first and last values. The last value is right, but the first is garbage (or the program crashes under AddressSanitizer). Fix it so both values are read from the live block.',
    tests: [
      { name: 'First value', expected: '10', buggy: 'garbage or a crash: first points into the block realloc released' },
      { name: 'Last value', expected: '50', buggy: '50' }
    ],
    buggyCode: R`#include <stdio.h>
#include <stdlib.h>

int main(void) {
    int cap = 2, len = 0;
    int *data = malloc(cap * sizeof(int));
    if (!data) return 1;
    int *first = &data[0];
    for (int v = 1; v <= 5; v++) {
        if (len == cap) {
            cap *= 2;
            int *grown = realloc(data, cap * sizeof(int));
            if (!grown) { free(data); return 1; }
            data = grown;
        }
        data[len++] = v * 10;
    }
    printf("%d %d\n", *first, data[len - 1]);
    free(data);
    return 0;
}`,
    correctCode: R`#include <stdio.h>
#include <stdlib.h>

int main(void) {
    int cap = 2, len = 0;
    int *data = malloc(cap * sizeof(int));
    if (!data) return 1;
    int *first = &data[0];
    for (int v = 1; v <= 5; v++) {
        if (len == cap) {
            cap *= 2;
            int *grown = realloc(data, cap * sizeof(int));
            if (!grown) { free(data); return 1; }
            data = grown;
        }
        data[len++] = v * 10;
    }
    first = &data[0];
    printf("%d %d\n", *first, data[len - 1]);
    free(data);
    return 0;
}`,
    altSolutions: [],
    hints: [
      'realloc may move the block to a new address. What happens to pointers into the old block?',
      'data is updated after every realloc. first is not.'
    ],
    interviewer: {
      rootCause: 'realloc can move the allocation and free the old block. data is reassigned to the new address, but first still points into the freed memory, so *first is a use-after-free. Re-derive pointers (or store indexes) after any operation that can reallocate.',
      edgeCases: 'realloc returning the same address (the bug hides), realloc failure (keep the old pointer and free it, as the code does), growing from 0, and the same trap with C++ vector iterators after push_back.',
      complexity: 'Doubling the capacity gives amortised O(1) appends and O(n) total copying. Store an index instead of a pointer when the buffer can move.'
    }
  },

  // ======================================================================= C++
  {
    id: 'iv-d-23', company: 'deloitte', tier: 'fresher', language: 'cpp', year: '2024', sourceType: 'Pattern',
    title: 'Two Labels, One Buffer',
    topic: 'Shallow copy in a copy constructor',
    scenario: 'Copying a Label and then editing the copy also edits the original, and the program crashes on exit with a double free. The class owns a heap buffer. Give the copy its own buffer.',
    tests: [
      { name: 'Copy is independent', expected: 'map cap', buggy: 'cap cap' },
      { name: 'Clean shutdown', expected: 'each Label frees its own buffer', buggy: 'double free when a and b are destroyed (crash)' }
    ],
    buggyCode: R`#include <iostream>
#include <cstring>

class Label {
    char *text;
public:
    explicit Label(const char *s) : text(new char[std::strlen(s) + 1]) { std::strcpy(text, s); }
    Label(const Label &other) : text(other.text) {}
    Label &operator=(const Label &) = delete;
    ~Label() { delete[] text; }
    void set(char c) { text[0] = c; }
    const char *get() const { return text; }
};

int main() {
    Label a("map");
    Label b = a;
    b.set('c');
    std::cout << a.get() << " " << b.get() << "\n";
    return 0;
}`,
    correctCode: R`#include <iostream>
#include <cstring>

class Label {
    char *text;
public:
    explicit Label(const char *s) : text(new char[std::strlen(s) + 1]) { std::strcpy(text, s); }
    Label(const Label &other) : text(new char[std::strlen(other.text) + 1]) { std::strcpy(text, other.text); }
    Label &operator=(const Label &) = delete;
    ~Label() { delete[] text; }
    void set(char c) { text[0] = c; }
    const char *get() const { return text; }
};

int main() {
    Label a("map");
    Label b = a;
    b.set('c');
    std::cout << a.get() << " " << b.get() << "\n";
    return 0;
}`,
    altSolutions: [],
    hints: [
      'After "Label b = a;", how many char buffers exist?',
      'The copy constructor must allocate a new buffer and copy the characters, just like the other constructor does.'
    ],
    interviewer: {
      rootCause: 'The copy constructor copies the POINTER, so a and b share one buffer: a write through b shows in a, and both destructors delete[] the same memory (double free). A class that owns a resource needs a deep copy (rule of three/five), or should hold a std::string instead.',
      edgeCases: 'Self-assignment if operator= is implemented, empty strings, exceptions during allocation, and moves (a move constructor can steal the pointer and null the source).',
      complexity: 'Deep copy is O(length) time and space per copy. The modern answer: use std::string and follow the rule of zero.'
    }
  },
  {
    id: 'iv-d-24', company: 'capgemini', tier: 'experienced', language: 'cpp', year: '2025', sourceType: 'Pattern',
    title: 'lowerBound That Never Returns',
    topic: 'Binary search loop invariant',
    scenario: 'lowerBound should return the first index whose value is at least x (or v.size() when every value is smaller). For many inputs it hangs forever. Fix the update so the search range always shrinks.',
    tests: [
      { name: 'lowerBound({1, 3, 3, 7}, 3)', expected: '1', buggy: 'never returns: lo = mid makes no progress' },
      { name: 'lowerBound({1, 3, 3, 7}, 8)', expected: '4', buggy: 'never returns' }
    ],
    buggyCode: R`#include <iostream>
#include <vector>

// first index i with v[i] >= x, or v.size() when every element is smaller
size_t lowerBound(const std::vector<int> &v, int x) {
    size_t lo = 0, hi = v.size();
    while (lo < hi) {
        size_t mid = lo + (hi - lo) / 2;
        if (v[mid] < x) lo = mid;
        else hi = mid;
    }
    return lo;
}

int main() {
    std::vector<int> v = {1, 3, 3, 7};
    std::cout << lowerBound(v, 3) << " " << lowerBound(v, 8) << "\n";
    return 0;
}`,
    correctCode: R`#include <iostream>
#include <vector>

// first index i with v[i] >= x, or v.size() when every element is smaller
size_t lowerBound(const std::vector<int> &v, int x) {
    size_t lo = 0, hi = v.size();
    while (lo < hi) {
        size_t mid = lo + (hi - lo) / 2;
        if (v[mid] < x) lo = mid + 1;
        else hi = mid;
    }
    return lo;
}

int main() {
    std::vector<int> v = {1, 3, 3, 7};
    std::cout << lowerBound(v, 3) << " " << lowerBound(v, 8) << "\n";
    return 0;
}`,
    altSolutions: [],
    hints: [
      'Trace lo = 0, hi = 1. What is mid, and does the range change when v[mid] < x?',
      'v[mid] < x means mid itself can never be the answer, so it can be excluded.'
    ],
    interviewer: {
      rootCause: 'The half-open range [lo, hi) must shrink every iteration. When hi - lo == 1, mid == lo, and "lo = mid" leaves the range unchanged, so the loop spins. Since v[mid] < x rules mid out, the correct update is lo = mid + 1.',
      edgeCases: 'Empty vector (returns 0), x smaller than everything (0), larger than everything (size), duplicates (must return the FIRST match), and size_t underflow if hi = v.size() - 1 is used with an empty vector.',
      complexity: 'O(log n) time, O(1) space. State the invariant: v[i] < x for all i < lo, and v[i] >= x for all i >= hi. std::lower_bound implements exactly this.'
    }
  }
];
