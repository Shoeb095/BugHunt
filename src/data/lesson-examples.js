// lesson-examples.js: one worked example per language for every lesson in Module 2 (Learn Basics).
//
// The lesson page shows these as C / C++ / Java / Python tabs so a learner on any track sees their own language,
// not a mixed snippet. Where a language has no direct equivalent (pointers in Python, classes in C, exceptions in
// C), the example shows the idiom that language really uses and says so in a comment.
// C, C++ and Java samples are hand-traced (no compiler in this project); the Python ones run under Python 3.

const r = String.raw;

export const lessonExamples = {
  variables: {
    c: r`#include <stdio.h>

int main(void) {
    int health = 100;          /* the type comes first */
    health = health - 25;      /* health is now 75 */
    printf("%d\n", health);
    return 0;
}`,
    cpp: r`#include <iostream>

int main() {
    int health = 100;          // the type comes first
    health = health - 25;      // health is now 75
    auto level = 1;            // auto lets the compiler infer int
    std::cout << health << " " << level << "\n";
    return 0;
}`,
    java: r`public class Main {
    public static void main(String[] args) {
        int health = 100;          // the type comes first
        health = health - 25;      // health is now 75
        var level = 1;             // var infers int, it is still statically typed
        System.out.println(health + " " + level);
    }
}`,
    python: r`# No type is written: the value decides
health = 100
health = health - 25       # health is now 75
level = 1
level = "one"              # legal in Python, a compile error in C, C++ and Java
print(health, level)`
  },

  'data-types': {
    c: r`#include <stdio.h>

int main(void) {
    int count = 5;
    double price = 9.99;
    char grade = 'A';
    int rounded = (int) 9.99;   /* 9: the fraction is cut off */
    int half = 5 / 2;           /* 2, not 2.5: both operands are int */
    printf("%d %d %d\n", count, rounded, half);
    return 0;
}`,
    cpp: r`#include <iostream>

int main() {
    int count = 5;
    double price = 9.99;
    char grade = 'A';
    int rounded = static_cast<int>(9.99);   // 9: the fraction is cut off
    int half = 5 / 2;                       // 2, not 2.5
    std::cout << count << " " << rounded << " " << half << "\n";
    return 0;
}`,
    java: r`public class Main {
    public static void main(String[] args) {
        int count = 5;
        double price = 9.99;
        char grade = 'A';
        int rounded = (int) 9.99;   // 9: the fraction is cut off
        int half = 5 / 2;           // 2, not 2.5
        System.out.println(count + " " + rounded + " " + half);
    }
}`,
    python: r`count = 5
price = 9.99
grade = "A"            # one-character string; Python has no separate char type
print(int(9.99))       # 9
print(5 / 2)           # 2.5  (/ is true division)
print(5 // 2)          # 2    (// is floor division)`
  },

  operators: {
    c: r`#include <stdio.h>

int main(void) {
    int x = 10;                        /* = assigns, == compares */
    int *p = NULL;
    if (x == 10) { printf("ten\n"); }
    if (p != NULL && *p > 0) { }       /* && stops early: *p never runs when p is NULL */
    return 0;
}`,
    cpp: r`#include <iostream>

int main() {
    int x = 10;                        // = assigns, == compares
    int *p = nullptr;
    if (x == 10) { std::cout << "ten\n"; }
    if (p != nullptr && *p > 0) { }    // && short-circuits: *p never runs when p is null
    return 0;
}`,
    java: r`public class Main {
    public static void main(String[] args) {
        int x = 10;                         // = assigns, == compares
        String s = null;
        if (x == 10) { System.out.println("ten"); }
        if (s != null && s.length() > 0) { }  // && short-circuits: s.length() never runs on null
    }
}`,
    python: r`x = 10
done = False
if x == 10 and not done:      # Python spells the logical operators: and, or, not
    print("ten")
items = None
if items is not None and len(items) > 0:   # 'and' short-circuits too
    print("has items")`
  },

  'type-casting': {
    c: r`#include <stdio.h>

int main(void) {
    int total = 7, count = 2;
    double wrong = total / count;            /* 3.0: integer division happened first */
    double right = (double) total / count;   /* 3.5 */
    long safe = (long) 2147483647 + 1;       /* widen BEFORE adding */
    printf("%.1f %.1f %ld\n", wrong, right, safe);
    return 0;
}`,
    cpp: r`#include <iostream>

int main() {
    int total = 7, count = 2;
    double wrong = total / count;                      // 3.0
    double right = static_cast<double>(total) / count; // 3.5
    long long safe = static_cast<long long>(2147483647) + 1;   // widen BEFORE adding
    std::cout << wrong << " " << right << " " << safe << "\n";
    return 0;
}`,
    java: r`public class Main {
    public static void main(String[] args) {
        int total = 7, count = 2;
        double wrong = total / count;            // 3.0
        double right = (double) total / count;   // 3.5
        int big = Integer.MAX_VALUE;
        big = big + 1;                           // -2147483648: int wraps around
        long safe = (long) Integer.MAX_VALUE + 1; // 2147483648: widen BEFORE adding
        System.out.println(wrong + " " + right + " " + big + " " + safe);
    }
}`,
    python: r`total, count = 7, 2
print(total / count)        # 3.5, / is already true division
n = 2 ** 100                # no overflow: integers grow as needed
print(n)
try:
    int("12.5")             # a bad conversion raises instead of wrapping
except ValueError as e:
    print("ValueError:", e)`
  },

  bitwise: {
    c: r`#include <stdio.h>

int main(void) {
    unsigned flags = 0;
    flags |= (1u << 3);             /* set bit 3     -> 0b1000 */
    flags ^= (1u << 0);             /* toggle bit 0  -> 0b1001 */
    flags &= ~(1u << 3);            /* clear bit 3   -> 0b0001 */
    int on = (flags & (1u << 0)) != 0;   /* test bit 0 -> 1 */
    printf("%u %d %d %d\n", flags, on, 5 & 3, 6 << 2);   /* 1 1 1 24 */
    return 0;
}`,
    cpp: r`#include <iostream>

int main() {
    unsigned flags = 0;
    flags |= (1u << 3);             // set bit 3
    flags ^= (1u << 0);             // toggle bit 0
    flags &= ~(1u << 3);            // clear bit 3
    bool on = (flags & (1u << 0)) != 0;
    std::cout << flags << " " << on << " " << (5 & 3) << " " << (6 << 2) << "\n";   // 1 1 1 24
    return 0;
}`,
    java: r`public class Main {
    public static void main(String[] args) {
        int flags = 0;
        flags |= (1 << 3);              // set bit 3
        flags ^= (1 << 0);              // toggle bit 0
        flags &= ~(1 << 3);             // clear bit 3
        boolean on = (flags & (1 << 0)) != 0;
        System.out.println(flags + " " + on + " " + (5 & 3) + " " + (6 << 2));   // 1 true 1 24
    }
}`,
    python: r`flags = 0
flags |= 1 << 3             # set bit 3
flags ^= 1 << 0             # toggle bit 0
flags &= ~(1 << 3)          # clear bit 3
on = bool(flags & (1 << 0))
print(flags, on, 5 & 3, 6 << 2)    # 1 True 1 24`
  },

  conditionals: {
    c: r`#include <stdio.h>

int main(void) {
    int speed = 70, level = 2;
    const char *rank;
    if (speed > 100)      printf("Too fast!\n");
    else if (speed > 50)  printf("Normal\n");
    else                  printf("Slow\n");

    switch (level) {
        case 1:  rank = "Rookie"; break;     /* break stops the fall-through */
        case 2:  rank = "Hunter"; break;
        default: rank = "Unknown";
    }
    printf("%s\n", rank);
    return 0;
}`,
    cpp: r`#include <iostream>
#include <string>

int main() {
    int speed = 70, level = 2;
    std::string rank;
    if (speed > 100)      std::cout << "Too fast!\n";
    else if (speed > 50)  std::cout << "Normal\n";
    else                  std::cout << "Slow\n";

    switch (level) {
        case 1:  rank = "Rookie"; break;     // break stops the fall-through
        case 2:  rank = "Hunter"; break;
        default: rank = "Unknown";
    }
    std::cout << rank << "\n";
    return 0;
}`,
    java: r`public class Main {
    public static void main(String[] args) {
        int speed = 70, level = 2;
        if (speed > 100)      System.out.println("Too fast!");
        else if (speed > 50)  System.out.println("Normal");
        else                  System.out.println("Slow");

        String rank = switch (level) {       // switch expression: no fall-through
            case 1 -> "Rookie";
            case 2 -> "Hunter";
            default -> "Unknown";
        };
        System.out.println(rank);
    }
}`,
    python: r`speed, level = 70, 2
if speed > 100:               # indentation is the block
    print("Too fast!")
elif speed > 50:
    print("Normal")
else:
    print("Slow")

rank = {1: "Rookie", 2: "Hunter"}.get(level, "Unknown")    # a dict lookup replaces a switch
print(rank)`
  },

  loops: {
    c: r`#include <stdio.h>

int main(void) {
    for (int i = 0; i < 5; i++) {      /* init; condition; step */
        printf("%d\n", i);             /* 0 1 2 3 4 */
    }
    int count = 3;
    while (count > 0) {
        printf("%d\n", count);
        count--;                        /* without this the loop never ends */
    }
    return 0;
}`,
    cpp: r`#include <iostream>
#include <vector>

int main() {
    for (int i = 0; i < 5; i++) {              // init; condition; step
        std::cout << i << "\n";                // 0 1 2 3 4
    }
    std::vector<int> v = {10, 20, 30};
    for (int x : v) std::cout << x << "\n";    // range-based for
    int count = 3;
    while (count > 0) { std::cout << count-- << "\n"; }
    return 0;
}`,
    java: r`public class Main {
    public static void main(String[] args) {
        for (int i = 0; i < 5; i++) {          // init; condition; step
            System.out.println(i);             // 0 1 2 3 4
        }
        int[] v = {10, 20, 30};
        for (int x : v) System.out.println(x); // enhanced for
        int count = 3;
        while (count > 0) { System.out.println(count--); }
    }
}`,
    python: r`for i in range(5):              # 0..4
    print(i)

count = 3
while count > 0:
    print(count)
    count -= 1                  # without this the loop never ends`
  },

  arrays: {
    c: r`#include <stdio.h>

int main(void) {
    int scores[3] = {90, 85, 95};
    int first = scores[0];          /* 90 */
    int last  = scores[2];          /* 95 */
    /* scores[3] is OUT OF BOUNDS: undefined behavior, usually garbage, no error */
    printf("%d %d\n", first, last);
    return 0;
}`,
    cpp: r`#include <iostream>
#include <vector>

int main() {
    std::vector<int> scores = {90, 85, 95};
    std::cout << scores[0] << " " << scores[2] << "\n";   // 90 95
    // scores[3] with [] is undefined behavior; scores.at(3) throws std::out_of_range
    std::cout << scores.size() << "\n";                  // 3
    return 0;
}`,
    java: r`public class Main {
    public static void main(String[] args) {
        int[] scores = {90, 85, 95};
        System.out.println(scores[0] + " " + scores[2]);   // 90 95
        System.out.println(scores.length);                 // 3
        // scores[3] throws ArrayIndexOutOfBoundsException
    }
}`,
    python: r`scores = [90, 85, 95]
print(scores[0], scores[2])     # 90 95
print(scores[-1])               # 95: negative indexes count from the end
print(len(scores))              # 3
# scores[3] raises IndexError`
  },

  strings: {
    c: r`#include <stdio.h>
#include <string.h>

int main(void) {
    char greeting[6] = "Hello";          /* 5 letters + '\0' terminator */
    char other[6]    = "Hello";
    if (strcmp(greeting, other) == 0) {  /* compare CONTENTS (== compares addresses) */
        printf("same\n");
    }
    return 0;
}`,
    cpp: r`#include <iostream>
#include <string>

int main() {
    std::string greeting = "Hello";
    std::string other = "Hel";
    other += "lo";
    if (greeting == other) {             // std::string == compares contents
        std::cout << "same\n";
    }
    return 0;
}`,
    java: r`public class Main {
    public static void main(String[] args) {
        String role = "admin";
        String input = new String("admin");
        if (role.equals(input)) { System.out.println("same"); }   // contents; == compares references
        StringBuilder sb = new StringBuilder();                   // build long strings here, not with +=
        for (int i = 0; i < 5; i++) sb.append(i);
        System.out.println(sb);
    }
}`,
    python: r`level = 3
msg = f"Hunter level: {level}"
names = ["a", "b", "c"]
line = ",".join(names)               # the fast way to build a long string
print(msg, line)
print("admin" == "adm" + "in")       # True: == compares contents`
  },

  functions: {
    c: r`#include <stdio.h>

int add(int a, int b) {             /* return_type name(param_type param_name) */
    return a + b;
}

/* The classic scope bug: returning the address of a local */
/* int *bad(void) { int local = 5; return &local; }   local is destroyed on return */

int main(void) {
    printf("%d\n", add(2, 3));       /* 5 */
    return 0;
}`,
    cpp: r`#include <iostream>

int add(int a, int b) {
    return a + b;
}

// Returning a reference to a local is the same dangling bug:
// int &bad() { int local = 5; return local; }

int main() {
    std::cout << add(2, 3) << "\n";   // 5
    return 0;
}`,
    java: r`public class Main {
    static int add(int a, int b) {    // returnType name(paramType paramName)
        return a + b;
    }
    public static void main(String[] args) {
        System.out.println(add(2, 3));   // 5
        // Java passes primitives by value, so add() can never change the caller's ints
    }
}`,
    python: r`def calculate_xp(missions, per_mission=15):     # default argument
    return missions * per_mission

print(calculate_xp(4))        # 60
print(calculate_xp(4, 20))    # 80`
  },

  recursion: {
    c: r`#include <stdio.h>

int fact(int n) {
    if (n <= 1) return 1;          /* base case */
    return n * fact(n - 1);        /* smaller problem */
}

int main(void) {
    printf("%d\n", fact(5));       /* 120 */
    return 0;
}`,
    cpp: r`#include <iostream>

long long fact(int n) {
    if (n <= 1) return 1;            // base case
    return n * fact(n - 1);          // smaller problem
}

int main() {
    std::cout << fact(5) << "\n";    // 120
    return 0;
}`,
    java: r`public class Main {
    static long fib(int n, long[] memo) {
        if (n < 2) return n;                         // base case
        if (memo[n] != 0) return memo[n];            // already computed
        return memo[n] = fib(n - 1, memo) + fib(n - 2, memo);
    }
    public static void main(String[] args) {
        System.out.println(fib(10, new long[11]));   // 55
    }
}`,
    python: r`def fact(n):
    if n <= 1:                     # base case
        return 1
    return n * fact(n - 1)         # smaller problem

print(fact(5))                     # 120
# Python stops runaway recursion at about 1000 frames with RecursionError`
  },

  pointers: {
    c: r`#include <stdio.h>

void inc(int *p) { (*p)++; }        /* increments the value pointed to */

int main(void) {
    int num = 42;
    int *ptr = &num;                /* ptr stores num's address */
    printf("%d\n", *ptr);           /* 42 */
    *ptr = 100;                     /* changes num directly */
    inc(&num);                      /* num is now 101 */
    int *np = NULL;
    /* *np = 1;  crash: NULL dereference */
    printf("%d\n", num);
    return 0;
}`,
    cpp: r`#include <iostream>

void inc(int &r) { r++; }           // a reference: an alias, never null, never re-seated

int main() {
    int num = 42;
    int *ptr = &num;                // raw pointer: holds num's address
    *ptr = 100;                     // changes num directly
    inc(num);                       // num is now 101
    std::cout << num << "\n";
    return 0;
}`,
    java: r`public class Main {
    public static void main(String[] args) {
        // Java has no pointer arithmetic; every object variable is a reference that can be null
        String s = null;
        // s.length();               // NullPointerException
        int[] a = {1, 2, 3};
        int[] b = a;                 // b and a refer to the SAME array
        b[0] = 99;
        System.out.println(a[0]);    // 99
    }
}`,
    python: r`# No pointers: names are references to objects
a = [1, 2, 3]
b = a                  # same list, two names
b[0] = 99
print(a[0])            # 99
print(a is b)          # True: identity, like comparing addresses
c = a.copy()           # a real copy
print(c is a)          # False
s = None               # s.upper() would raise AttributeError`
  },

  'memory-management': {
    c: r`#include <stdlib.h>

int main(void) {
    int *arr = (int *) malloc(10 * sizeof(int));   /* 10 ints on the heap */
    if (arr == NULL) { return -1; }                /* allocation can fail */
    /* ... use arr ... */
    free(arr);
    arr = NULL;                                    /* guard against use-after-free */
    return 0;
}`,
    cpp: r`#include <memory>

int main() {
    auto p = std::make_unique<int[]>(10);   // freed automatically when p goes out of scope
    p[0] = 7;
    // no delete[] needed; prefer smart pointers and std::vector over raw new
    return 0;
}`,
    java: r`import java.util.*;

public class Main {
    public static void main(String[] args) {
        List<byte[]> cache = new ArrayList<>();   // the GC frees unreachable objects...
        cache.add(new byte[1024]);
        // ...but a cache that only ever grows is still a memory leak
        cache.clear();
    }
}`,
    python: r`import sys
data = [0] * 10
print(sys.getrefcount(data) >= 2)   # memory is reference-counted and freed automatically
cache = {}
cache["k"] = data
cache.clear()                       # a dict that only grows is still a leak`
  },

  'data-structures': {
    c: r`#include <stdio.h>

struct Node { int data; struct Node *next; };

int main(void) {
    struct Node c = {3, NULL}, b = {2, &c}, a = {1, &b};
    struct Node *curr = &a;
    while (curr != NULL) {
        printf("%d -> ", curr->data);
        curr = curr->next;            /* forget this line and the loop never ends */
    }
    printf("NULL\n");
    return 0;
}`,
    cpp: r`#include <iostream>
#include <stack>

int main() {
    std::stack<int> st;
    st.push(1); st.push(2);
    int top = st.top();       // 2 (LIFO)
    st.pop();
    std::cout << top << " " << st.size() << "\n";   // 2 1
    return 0;
}`,
    java: r`import java.util.*;

public class Main {
    public static void main(String[] args) {
        Deque<Integer> stack = new ArrayDeque<>();
        stack.push(1); stack.push(2);
        int top = stack.pop();                  // 2 (LIFO)
        System.out.println(top + " " + stack.size());   // 2 1
    }
}`,
    python: r`from collections import deque

q = deque([1, 2, 3])
first = q.popleft()               # 1 (FIFO), O(1)
stack = []
stack.append(1); stack.append(2)
top = stack.pop()                 # 2 (LIFO)
print(first, top)`
  },

  complexity: {
    c: r`#include <stdio.h>

/* O(n^2): compares every pair */
int has_duplicate(const int *a, int n) {
    for (int i = 0; i < n; i++)
        for (int j = i + 1; j < n; j++)
            if (a[i] == a[j]) return 1;
    return 0;
}

int main(void) {
    int a[] = {4, 7, 4};
    printf("%d\n", has_duplicate(a, 3));   /* 1 */
    return 0;
}`,
    cpp: r`#include <iostream>
#include <unordered_set>
#include <vector>

// O(n) time, O(n) extra space
bool hasDuplicate(const std::vector<int> &a) {
    std::unordered_set<int> seen;
    for (int x : a) if (!seen.insert(x).second) return true;
    return false;
}

int main() {
    std::cout << hasDuplicate({4, 7, 4}) << "\n";   // 1
    return 0;
}`,
    java: r`import java.util.*;

public class Main {
    // O(n^2): compares every pair
    static boolean hasDuplicate(int[] a) {
        for (int i = 0; i < a.length; i++)
            for (int j = i + 1; j < a.length; j++)
                if (a[i] == a[j]) return true;
        return false;
    }
    // O(n) time, O(n) extra space
    static boolean hasDuplicateFast(int[] a) {
        Set<Integer> seen = new HashSet<>();
        for (int x : a) if (!seen.add(x)) return true;
        return false;
    }
    public static void main(String[] args) {
        System.out.println(hasDuplicate(new int[]{4, 7, 4}) + " " + hasDuplicateFast(new int[]{4, 7, 4}));
    }
}`,
    python: r`some_list = [3, 1, 4, 1, 5]
items = [1, 2, 9]
# A hidden O(n) cost inside a loop makes it O(n^2)
for x in items:
    if x in some_list:          # O(n) scan each time
        pass
lookup = set(some_list)         # build once, then "x in lookup" is O(1)
print([x for x in items if x in lookup])`
  },

  'oop-basics': {
    c: r`#include <stdio.h>

/* C has no classes: a struct plus functions that take it is the closest idiom */
struct Hunter { const char *name; int xp; };

void award_xp(struct Hunter *h, int amount) { h->xp += amount; }

int main(void) {
    struct Hunter h = {"Ada", 0};
    award_xp(&h, 15);
    printf("%s now has %d XP\n", h.name, h.xp);
    return 0;
}`,
    cpp: r`#include <iostream>
#include <string>

struct Base { virtual ~Base() {} virtual double area() const = 0; };   // virtual destructor for a polymorphic base
struct Circle : Base {
    double r;
    explicit Circle(double r) : r(r) {}
    double area() const override { return 3.14159 * r * r; }
};

int main() {
    Base *s = new Circle(2.0);
    std::cout << s->area() << "\n";
    delete s;                       // safe because ~Base is virtual
    return 0;
}`,
    java: r`abstract class Shape { abstract double area(); }

class Circle extends Shape {
    double r;
    Circle(double r) { this.r = r; }
    double area() { return Math.PI * r * r; }
}

public class Main {
    public static void main(String[] args) {
        Shape s = new Circle(2.0);          // polymorphism: Shape reference, Circle behaviour
        System.out.println(s.area());
    }
}`,
    python: r`class BugHunter:
    def __init__(self, name, rank="Rookie"):
        self.name = name
        self.rank = rank
        self.xp = 0

    def award_xp(self, amount):
        self.xp += amount
        return f"{self.name} now has {self.xp} XP"

print(BugHunter("Ada").award_xp(15))`
  },

  exceptions: {
    c: r`#include <stdio.h>

/* C has no exceptions: check return values and errno */
int main(void) {
    FILE *f = fopen("data.txt", "r");
    if (f == NULL) { perror("fopen"); return 1; }
    fclose(f);
    return 0;
}`,
    cpp: r`#include <iostream>
#include <stdexcept>
#include <vector>

int main() {
    std::vector<int> v = {1, 2, 3};
    try {
        std::cout << v.at(10) << "\n";                       // throws instead of undefined behavior
    } catch (const std::out_of_range &e) {                   // catch by const reference
        std::cerr << "caught: " << e.what() << "\n";
    }
    return 0;
}`,
    java: r`import java.io.*;

public class Main {
    public static void main(String[] args) {
        String path = "data.txt";
        try (BufferedReader r = new BufferedReader(new FileReader(path))) {   // closed automatically
            System.out.println(r.readLine());
        } catch (FileNotFoundException e) {
            System.err.println("No such file: " + path);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}`,
    python: r`text = "abc"
try:
    n = int(text)
except ValueError:
    n = 0                     # handle ONLY what you expect
finally:
    print("done")
print(n)`
  },

  'file-io': {
    c: r`#include <stdio.h>

int main(void) {
    FILE *f = fopen("scores.txt", "r");
    if (f == NULL) { perror("fopen"); return 1; }
    char line[128];
    while (fgets(line, sizeof line, f) != NULL) { /* process line */ }
    fclose(f);
    return 0;
}`,
    cpp: r`#include <fstream>
#include <iostream>
#include <string>

int main() {
    std::ifstream in("scores.txt");
    if (!in) { std::cerr << "cannot open\n"; return 1; }
    std::string s;
    while (std::getline(in, s)) { /* process s */ }
    return 0;                       // the file closes when 'in' goes out of scope
}`,
    java: r`import java.io.*;
import java.nio.file.*;

public class Main {
    public static void main(String[] args) throws IOException {
        try (BufferedReader r = Files.newBufferedReader(Path.of("scores.txt"))) {
            String line;
            while ((line = r.readLine()) != null) { /* process line */ }
        }
    }
}`,
    python: r`with open("scores.txt", encoding="utf-8") as f:     # closes the file for you
    for line in f:
        print(line.strip())`
  },

  concurrency: {
    c: r`#include <pthread.h>
#include <stdio.h>

static int shared = 0;
static pthread_mutex_t m = PTHREAD_MUTEX_INITIALIZER;

static void *work(void *arg) {
    (void) arg;
    for (int i = 0; i < 1000; i++) {
        pthread_mutex_lock(&m);
        shared++;                     /* one thread at a time */
        pthread_mutex_unlock(&m);
    }
    return NULL;
}

int main(void) {
    pthread_t a, b;
    pthread_create(&a, NULL, work, NULL);
    pthread_create(&b, NULL, work, NULL);
    pthread_join(a, NULL); pthread_join(b, NULL);
    printf("%d\n", shared);           /* 2000 */
    return 0;
}`,
    cpp: r`#include <iostream>
#include <mutex>
#include <thread>

std::mutex m;
int hits = 0;

void work() {
    for (int i = 0; i < 1000; i++) { std::lock_guard<std::mutex> g(m); ++hits; }
}

int main() {
    std::thread t1(work), t2(work);
    t1.join(); t2.join();
    std::cout << hits << "\n";        // 2000
    return 0;
}`,
    java: r`class Counter {
    private int count = 0;
    public synchronized void increment() { count++; }    // one thread at a time
    public synchronized int get() { return count; }
}

public class Main {
    public static void main(String[] args) throws InterruptedException {
        Counter c = new Counter();
        Runnable work = () -> { for (int i = 0; i < 1000; i++) c.increment(); };
        Thread t1 = new Thread(work), t2 = new Thread(work);
        t1.start(); t2.start(); t1.join(); t2.join();
        System.out.println(c.get());   // 2000
    }
}`,
    python: r`import threading

lock = threading.Lock()
total = 0

def add():
    global total
    for _ in range(1000):
        with lock:
            total += 1

threads = [threading.Thread(target=add) for _ in range(2)]
for t in threads: t.start()
for t in threads: t.join()
print(total)                          # 2000`
  }
};

export const LESSON_LANGUAGES = [
  { id: 'c', label: 'C' },
  { id: 'cpp', label: 'C++' },
  { id: 'java', label: 'Java' },
  { id: 'python', label: 'Python' }
];
