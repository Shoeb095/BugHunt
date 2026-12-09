// errors-data.js — Module 3: Why Did It Fail? (Error Learning Center)
//
// Only failures that teach something are listed here. Typos the compiler points at directly (a missing
// semicolon or colon, an undeclared name, a misspelled main) are deliberately NOT part of the library:
// the compiler already tells you exactly where those are. These entries cover the bugs that compile fine,
// crash later, or quietly return the wrong answer.

export const errorCategories = [
  { id: 'all', name: 'All Categories' },
  { id: 'logical', name: 'Logical Errors' },
  { id: 'runtime', name: 'Runtime Errors' },
  { id: 'type', name: 'Type Errors' },
  { id: 'memory', name: 'Memory & Pointer Errors' },
  { id: 'compilation', name: 'Compilation & Linker Errors' }
];

export const errorEntries = [
  // 1. LOGICAL ERRORS
  {
    id: 'err-assignment-in-if',
    title: 'Assignment inside Condition (if (x = 10))',
    category: 'logical',
    language: 'c',
    severity: 'Silent Logic Bug',
    meaning: 'The code accidentally assigns a new value to a variable inside an `if` expression instead of testing equality.',
    whyItHappens: 'A single `=` is an assignment operator, which returns the assigned value itself. In C, non-zero values evaluate to true, so `if (x = 10)` sets x to 10 and unconditionally executes the block, completely ignoring x\'s prior value.',
    brokenCode: `int status = 0;
if (status = 1) {
    // This ALWAYS executes regardless of status!
    printf("Active\\n");
}`,
    fixedCode: `int status = 0;
if (status == 1) {
    printf("Active\\n");
}`,
    compilerMessage: `warning: suggest parentheses around assignment used as truth value [-Wparentheses]`,
    preventionTip: 'Use Yoda conditions in C (`if (1 == status)`) if prone to typos, or enable `-Wall -Werror` compiler flags which treat assignment in conditions as fatal warnings.'
  },
  {
    id: 'err-off-by-one-loop',
    title: 'Off-By-One Array Bound (arr[N] access)',
    category: 'logical',
    language: 'c',
    severity: 'Undefined Behavior / Corrupt Memory',
    meaning: 'The loop index iterates one step beyond the valid upper index of the array.',
    whyItHappens: 'An array of size N has valid indices ranging from 0 to N - 1. Writing `for (int i = 0; i <= N; i++)` checks index N, reading or writing into memory that belongs to adjacent variables or stack registers. Nothing stops the program: the compiler accepts it and the output often looks almost right.',
    brokenCode: `int values[5] = {10, 20, 30, 40, 50};
for (int i = 0; i <= 5; i++) {
    printf("%d\\n", values[i]); // values[5] is out of bounds!
}`,
    fixedCode: `int values[5] = {10, 20, 30, 40, 50};
for (int i = 0; i < 5; i++) {
    printf("%d\\n", values[i]);
}`,
    compilerMessage: `runtime diagnostic: stack-buffer-overflow reading from values[5]`,
    preventionTip: 'When looping over array length N, always use the strict inequality `< N` when indexing from 0, and compile with `-fsanitize=address` while testing.'
  },
  {
    id: 'err-binary-search-overflow',
    title: 'Integer Overflow in Binary Search (mid = (lo + hi) / 2)',
    category: 'logical',
    language: 'java',
    severity: 'Latent Bug (hides for years)',
    meaning: 'The midpoint calculation adds two large indices together, the sum exceeds the maximum int value and wraps to a negative number.',
    whyItHappens: 'In Java (and C, C++, C#), `int` is 32 bits and silently wraps around on overflow. With an array of more than about one billion elements, `lo + hi` can exceed 2,147,483,647 and becomes negative, so `mid` is negative and the next array access throws ArrayIndexOutOfBoundsException. This exact bug sat in the JDK\'s own binarySearch for nearly a decade because nobody tested arrays that large.',
    brokenCode: `int lo = 0, hi = a.length - 1;
while (lo <= hi) {
    int mid = (lo + hi) / 2;   // lo + hi can overflow int
    if (a[mid] < key)      lo = mid + 1;
    else if (a[mid] > key) hi = mid - 1;
    else                   return mid;
}
return -1;`,
    fixedCode: `int lo = 0, hi = a.length - 1;
while (lo <= hi) {
    int mid = lo + (hi - lo) / 2;   // never exceeds hi
    // or: int mid = (lo + hi) >>> 1;
    if (a[mid] < key)      lo = mid + 1;
    else if (a[mid] > key) hi = mid - 1;
    else                   return mid;
}
return -1;`,
    compilerMessage: `Exception in thread "main" java.lang.ArrayIndexOutOfBoundsException: Index -1073741824 out of bounds for length 2000000000\n\tat Search.find(Search.java:6)`,
    preventionTip: 'Never add two values that can both be large before dividing. Write the midpoint as `lo + (hi - lo) / 2`, and unit-test your algorithms with boundary sizes such as Integer.MAX_VALUE.'
  },
  {
    id: 'err-python-mutable-default',
    title: 'Mutable Default Argument (def add(item, bag=[]))',
    category: 'logical',
    language: 'python',
    severity: 'Shared State Leak',
    meaning: 'A list or dict used as a default parameter value is created once, when the function is defined, and then shared by every call that omits the argument.',
    whyItHappens: 'Default values are evaluated a single time at `def` execution, not on each call. The same list object therefore survives between calls, so each call that mutates it also changes what the next caller sees. Tests that call the function once pass; production, which calls it repeatedly, returns data from other callers.',
    brokenCode: `def add_item(item, bag=[]):
    bag.append(item)
    return bag

print(add_item("sword"))   # ['sword']
print(add_item("shield"))  # ['sword', 'shield']  <- surprise!`,
    fixedCode: `def add_item(item, bag=None):
    if bag is None:
        bag = []          # a fresh list for every call
    bag.append(item)
    return bag

print(add_item("sword"))   # ['sword']
print(add_item("shield"))  # ['shield']`,
    compilerMessage: `No error is raised. Output of the second call:\n['sword', 'shield']   # expected ['shield']`,
    preventionTip: 'Use `None` as the default for any mutable parameter and create the list or dict inside the function body. Linters flag this as B006 (flake8-bugbear) or W0102 (pylint).'
  },
  {
    id: 'err-java-string-equality',
    title: 'Comparing Objects with == (Strings and boxed Integers)',
    category: 'logical',
    language: 'java',
    severity: 'Intermittent Wrong Result',
    meaning: 'In Java `==` compares object references, not contents, so two equal strings or boxed numbers can compare as different.',
    whyItHappens: 'String literals are interned, so `"admin" == "admin"` is true and the bug seems fine in tests. A string built at runtime (from input, a file, or concatenation) is a new object, so `==` is false even though the text is identical. Boxed Integers behave the same way above the cache range of -128 to 127.',
    brokenCode: `String role = scanner.nextLine();   // user types: admin
if (role == "admin") {
    grantAccess();                  // never runs
}

Integer a = 1000, b = 1000;
System.out.println(a == b);         // false`,
    fixedCode: `String role = scanner.nextLine();
if ("admin".equals(role)) {         // also null-safe
    grantAccess();
}

Integer a = 1000, b = 1000;
System.out.println(a.equals(b));    // true`,
    compilerMessage: `No compiler error. Result: grantAccess() is skipped for a correct "admin" login; a == b prints false.`,
    preventionTip: 'Compare object contents with `.equals()` (put the known literal on the left to avoid NullPointerException). Reserve `==` for primitives and for deliberate identity checks.'
  },

  // 2. RUNTIME ERRORS
  {
    id: 'err-zero-division',
    title: 'ZeroDivisionError / SIGFPE',
    category: 'runtime',
    language: 'python',
    severity: 'Fatal Crash',
    meaning: 'The CPU or language runtime attempted to divide a number by zero or compute a modulo with zero.',
    whyItHappens: 'Division by zero is mathematically undefined. Modern operating systems trigger an arithmetic trap (SIGFPE in POSIX C) or throw a `ZeroDivisionError` in Python that halts program execution immediately if uncaught. It usually hides behind an empty collection: the average of zero items.',
    brokenCode: `scores = []
average = sum(scores) / len(scores)`,
    fixedCode: `scores = []
if scores:
    average = sum(scores) / len(scores)
else:
    average = 0`,
    compilerMessage: `ZeroDivisionError: division by zero (Traceback line 2)`,
    preventionTip: 'Always sanitize denominators before dividing. Add an explicit check such as `if denominator != 0:` or provide a safe fallback value for empty input.'
  },
  {
    id: 'err-recursion-overflow',
    title: 'Stack Overflow / RecursionError',
    category: 'runtime',
    language: 'python',
    severity: 'Call Stack Exhaustion',
    meaning: 'A recursive function called itself too many times without hitting a base case, exhausting the execution stack frame limit.',
    whyItHappens: 'Every function call pushes a return address and local variables onto the call stack. When a recursive base case is missing or unreachable, frames accumulate until memory allocated for the thread stack is completely exhausted.',
    brokenCode: `def countdown(n):
    print(n)
    countdown(n - 1)   # no termination condition when n <= 0`,
    fixedCode: `def countdown(n):
    if n <= 0:
        return
    print(n)
    countdown(n - 1)`,
    compilerMessage: `RecursionError: maximum recursion depth exceeded while calling a Python object`,
    preventionTip: 'Always write and verify the base case at the very top of recursive functions before writing the recursive step.'
  },
  {
    id: 'err-java-npe',
    title: 'NullPointerException (calling a method on null)',
    category: 'runtime',
    language: 'java',
    severity: 'Unchecked Exception / Crash',
    meaning: 'The program used a reference that points to nothing: it called a method, read a field or indexed an array through a null reference.',
    whyItHappens: 'A Java reference variable that was never assigned, or that a lookup returned as null (Map.get on a missing key, a failed search, an optional field), holds null. The compiler cannot know which paths leave it null, so the first `.method()` call on it throws at runtime, often far from where the null originated.',
    brokenCode: `Map<String, Player> roster = new HashMap<>();
roster.put("ada", new Player("Ada"));

Player p = roster.get("grace");     // key missing -> null
System.out.println(p.getName());    // NullPointerException`,
    fixedCode: `Map<String, Player> roster = new HashMap<>();
roster.put("ada", new Player("Ada"));

Player p = roster.get("grace");
if (p != null) {
    System.out.println(p.getName());
} else {
    System.out.println("No such player");
}
// or: Optional.ofNullable(roster.get("grace")).map(Player::getName).orElse("No such player");`,
    compilerMessage: `Exception in thread "main" java.lang.NullPointerException: Cannot invoke "Player.getName()" because "p" is null\n\tat Main.main(Main.java:6)`,
    preventionTip: 'Treat every Map.get, search result and external input as possibly null. Prefer Optional for return values, `getOrDefault` for maps, and `Objects.requireNonNull` at API boundaries so failures surface where the null entered.'
  },
  {
    id: 'err-cpp-iterator-invalidation',
    title: 'Iterator Invalidation (erase / push_back while looping)',
    category: 'runtime',
    language: 'cpp',
    severity: 'Undefined Behavior',
    meaning: 'A container was modified while an iterator into it was still in use, so the iterator no longer points at valid memory.',
    whyItHappens: 'When a std::vector grows it may reallocate its buffer, and `erase` shifts every later element. Existing iterators, pointers and references then point at freed or shifted memory. Using them is undefined behavior: it may skip elements, crash, or appear to work in a small test.',
    brokenCode: `std::vector<int> v = {1, 2, 3, 4, 5, 6};
for (auto it = v.begin(); it != v.end(); ++it) {
    if (*it % 2 == 0)
        v.erase(it);     // 'it' is invalid after erase
}`,
    fixedCode: `std::vector<int> v = {1, 2, 3, 4, 5, 6};
for (auto it = v.begin(); it != v.end(); ) {
    if (*it % 2 == 0)
        it = v.erase(it);   // erase returns the next valid iterator
    else
        ++it;
}
// or, in C++20: std::erase_if(v, [](int x) { return x % 2 == 0; });`,
    compilerMessage: `==1234==ERROR: AddressSanitizer: heap-use-after-free on address 0x602000000014\nREAD of size 4 at 0x602000000014 thread T0`,
    preventionTip: 'Never keep an iterator across an insert or erase on the same container. Reassign it from the return value of erase/insert, or use the erase-remove idiom or std::erase_if.'
  },

  // 3. TYPE ERRORS
  // (the trivial "can only concatenate str" and "int = string" entries were dropped: the message names the line)
  {
    id: 'err-unsigned-wraparound',
    title: 'Unsigned Wraparound (size_t i >= 0 never ends)',
    category: 'type',
    language: 'c',
    severity: 'Infinite Loop / Out-of-Bounds',
    meaning: 'An unsigned counter was decremented past zero, so it wrapped to a huge positive value instead of going negative.',
    whyItHappens: '`size_t`, `unsigned` and every sizeof result are unsigned: 0 - 1 is 18446744073709551615 on a 64-bit machine, not -1. A countdown loop whose condition is `i >= 0` is therefore always true, and `i` walks off the front of the array. Mixing signed and unsigned in a comparison causes the sibling bug: the signed side is silently converted, so `-1 < 1u` is false.',
    brokenCode: `int vals[4] = {1, 2, 3, 4};
for (size_t i = 3; i >= 0; i--) {   // always true for an unsigned type
    printf("%d\\n", vals[i]);
}`,
    fixedCode: `int vals[4] = {1, 2, 3, 4};
for (size_t i = 4; i-- > 0; ) {      // test, then decrement: visits 3, 2, 1, 0
    printf("%d\\n", vals[i]);
}
// or use a signed index: for (int i = 3; i >= 0; i--)`,
    compilerMessage: `warning: comparison of unsigned expression in '>= 0' is always true [-Wtype-limits]\nruntime: prints 4 3 2 1 then reads vals[18446744073709551615] -> SIGSEGV`,
    preventionTip: 'Never use an unsigned type for a counter that must reach or pass zero. Compile with -Wall -Wextra -Wsign-compare and treat these warnings as errors.'
  },

  // 4. MEMORY & POINTER ERRORS
  {
    id: 'err-null-pointer-deref',
    title: 'Null Pointer Dereference (Segmentation Fault)',
    category: 'memory',
    language: 'c',
    severity: 'Hardware Memory Fault / Crash',
    meaning: 'The program attempted to read or write memory at address 0 (NULL).',
    whyItHappens: 'Address 0 is intentionally marked unmapped by virtual memory management to catch invalid pointers. Dereferencing `*ptr` when `ptr == NULL` triggers an instantaneous CPU Memory Management Unit (MMU) fault, causing a SIGSEGV segmentation fault. In real code the NULL usually comes from an unchecked malloc or fopen.',
    brokenCode: `FILE *f = fopen("missing.txt", "r");   // returns NULL when the file does not exist
char line[64];
fgets(line, sizeof line, f);           // Crash: f is NULL`,
    fixedCode: `FILE *f = fopen("missing.txt", "r");
if (f == NULL) {
    perror("fopen");
    return 1;
}
char line[64];
fgets(line, sizeof line, f);
fclose(f);`,
    compilerMessage: `Process terminated with signal SIGSEGV, Segmentation fault.`,
    preventionTip: 'Always verify pointers returned by malloc, calloc, fopen and lookup functions are non-null before dereferencing them.'
  },
  {
    id: 'err-memory-leak',
    title: 'Memory Leak (malloc without free)',
    category: 'memory',
    language: 'c',
    severity: 'Resource Exhaustion',
    meaning: 'Heap memory was allocated but never released back to the operating system before all pointer references to it were lost.',
    whyItHappens: 'When `malloc()` is called, the OS reserves bytes on the heap. If the function exits, returns early, or overwrites the pointer without calling `free()`, that memory remains reserved but completely unreachable until the process terminates. Early-return error paths are the usual culprit.',
    brokenCode: `int process(const char *path) {
    char *buf = malloc(1024);
    if (read_file(path, buf) < 0)
        return -1;          // leaked on the error path
    handle(buf);
    free(buf);
    return 0;
}`,
    fixedCode: `int process(const char *path) {
    char *buf = malloc(1024);
    if (buf == NULL) return -1;
    int rc = 0;
    if (read_file(path, buf) < 0)
        rc = -1;
    else
        handle(buf);
    free(buf);              // released on every path
    return rc;
}`,
    compilerMessage: `Valgrind: 1,024 bytes in 1 blocks are definitely lost in loss record 1 of 1`,
    preventionTip: 'Pair every `malloc()` with exactly one `free()` along every possible return path. Funnel exits through a single cleanup label, or use RAII (smart pointers) in C++.'
  },
  {
    id: 'err-use-after-free',
    title: 'Use-After-Free (reading memory after free())',
    category: 'memory',
    language: 'c',
    severity: 'Memory Corruption / Security Vulnerability',
    meaning: 'The program kept using a pointer after the block it points to was returned to the allocator.',
    whyItHappens: '`free(p)` does not change `p`: it still holds the old address. The allocator may immediately hand that block to a later malloc, so the stale pointer now aliases someone else\'s data. Reads return garbage, writes corrupt unrelated objects, and exploits abuse exactly this. It often "works" in testing because the freed memory has not yet been reused.',
    brokenCode: `char *name = malloc(16);
strcpy(name, "hunter");
free(name);
/* ... later ... */
printf("%s\\n", name);   // use after free`,
    fixedCode: `char *name = malloc(16);
strcpy(name, "hunter");
printf("%s\\n", name);   // use it BEFORE freeing
free(name);
name = NULL;            // a later accidental use now faults loudly`,
    compilerMessage: `==4821==ERROR: AddressSanitizer: heap-use-after-free on address 0x602000000010\nREAD of size 7 at 0x602000000010 thread T0\n    #0 0x4011a3 in main main.c:6`,
    preventionTip: 'Set a pointer to NULL immediately after freeing it, keep ownership of each allocation in exactly one place, and run tests under AddressSanitizer or Valgrind.'
  },
  {
    id: 'err-cpp-dangling-reference',
    title: 'Dangling Reference (returning a reference to a local)',
    category: 'memory',
    language: 'cpp',
    severity: 'Undefined Behavior',
    meaning: 'A function returned a reference or pointer to a local variable that is destroyed the moment the function returns.',
    whyItHappens: 'Locals live in the function\'s stack frame. When the function returns, that frame is reused by the next call, so the caller\'s reference now names memory holding something else. It frequently still prints the right value once, then fails when another call overwrites the frame, which makes it look random. The same trap exists for `std::string_view` and `c_str()` of a temporary.',
    brokenCode: `const std::string& makeLabel(int id) {
    std::string label = "player-" + std::to_string(id);
    return label;               // label is destroyed here
}

const std::string& s = makeLabel(7);
std::cout << s << "\\n";         // reads a dead object`,
    fixedCode: `std::string makeLabel(int id) {
    return "player-" + std::to_string(id);   // return by value (moved, not copied)
}

std::string s = makeLabel(7);
std::cout << s << "\\n";`,
    compilerMessage: `warning: reference to local variable 'label' returned [-Wreturn-local-addr]\n==77==ERROR: AddressSanitizer: stack-use-after-return`,
    preventionTip: 'Return by value (move semantics make it cheap). Only return references to data that outlives the call: members, statics, or arguments the caller owns. Keep -Wall on: the compiler catches the simple cases.'
  },

  // 5. COMPILATION & LINKER ERRORS
  {
    id: 'err-cpp-vtable-undefined',
    title: 'undefined reference to `vtable for Shape\'',
    category: 'compilation',
    language: 'cpp',
    severity: 'Linker Failure',
    meaning: 'Every file compiled, but the linker cannot find the virtual table for a class because a virtual function was declared and never defined.',
    whyItHappens: 'A class with virtual functions needs a vtable, and the compiler emits it in the translation unit that defines the class\'s first non-inline, non-pure virtual function (the key function). If you declare `virtual void draw();` but never write `Shape::draw()`, no file emits the vtable, and the error is reported against the constructor, far from the missing definition.',
    brokenCode: `// shape.h
struct Shape {
    Shape() {}
    virtual void draw();        // declared, never defined
    virtual ~Shape() {}
};

// main.cpp
int main() { Shape s; }`,
    fixedCode: `// shape.h
struct Shape {
    Shape() {}
    virtual void draw() = 0;    // pure virtual: derived classes must define it
    virtual ~Shape() {}
};
// ...or define it in shape.cpp:  void Shape::draw() { /* ... */ }`,
    compilerMessage: `/usr/bin/ld: main.o: in function \`Shape::Shape()':\nmain.cpp:(.text._ZN5ShapeC2Ev+0xf): undefined reference to \`vtable for Shape'\ncollect2: error: ld returned 1 exit status`,
    preventionTip: 'Define or pure-virtualize every virtual function you declare, and make sure the .cpp file that defines them is part of the build. Mark overrides with `override` so mismatched signatures are caught at compile time.'
  },
  // ---- Parity additions (v2.1.0): three more entries for each of C++, Java and Python ----
  {
    id: 'err-cpp-object-slicing',
    title: 'Object Slicing (passing a derived object by value)',
    category: 'logical',
    language: 'cpp',
    severity: 'Silent Wrong Behavior',
    meaning: 'A derived object is copied into a base-class parameter, so the derived part is cut off and virtual calls run the base version.',
    whyItHappens: 'Passing by value copies only the Base subobject. The copy has no Derived members and its dynamic type is Base, so a virtual function resolves to Base::speak. The code compiles cleanly and prints the wrong text.',
    brokenCode: `struct Animal { virtual std::string speak() const { return "..."; } virtual ~Animal() {} };
struct Dog : Animal { std::string speak() const override { return "Woof"; } };

void announce(Animal a) {              // by value: Dog is sliced to Animal
    std::cout << a.speak() << "\\n";    // prints "..."
}
int main() { Dog d; announce(d); }`,
    fixedCode: `void announce(const Animal &a) {       // by reference keeps the real Dog
    std::cout << a.speak() << "\\n";    // prints "Woof"
}
int main() { Dog d; announce(d); }`,
    compilerMessage: `No diagnostic. Output: ...   (expected: Woof)`,
    preventionTip: 'Pass polymorphic types by reference, pointer or smart pointer, never by value. Giving the base class a deleted copy constructor turns slicing into a compile error.'
  },
  {
    id: 'err-cpp-delete-mismatch',
    title: 'new[] Released with delete (mismatched allocation)',
    category: 'memory',
    language: 'cpp',
    severity: 'Undefined Behavior',
    meaning: 'Memory allocated with `new[]` is released with plain `delete`, or the other way round.',
    whyItHappens: '`new[]` records an element count so `delete[]` can run every destructor and free the whole block. Plain `delete` assumes one object: it runs one destructor and may pass the wrong pointer to the allocator, corrupting the heap. It often appears to work for int arrays, which is why it survives testing.',
    brokenCode: `std::string *names = new std::string[3];
names[0] = "Ada";
delete names;        // wrong: must be delete[]`,
    fixedCode: `std::vector<std::string> names(3);   // no manual delete at all
names[0] = "Ada";
// or, if raw arrays are unavoidable:  delete[] names;`,
    compilerMessage: `AddressSanitizer: alloc-dealloc-mismatch (operator new [] vs operator delete) on 0x602000000010`,
    preventionTip: 'Prefer std::vector, std::array or std::unique_ptr<T[]> so the matching release is automatic. Build debug runs with -fsanitize=address.'
  },
  {
    id: 'err-cpp-narrowing',
    title: 'Narrowing Conversion in Brace Initialization',
    category: 'type',
    language: 'cpp',
    severity: 'Compile Error',
    meaning: 'Brace initialization refuses a conversion that could lose information, such as double to int.',
    whyItHappens: 'List-initialization `{}` forbids implicit narrowing conversions. `int hp{3.5};` would silently drop .5 with `=`, so the language makes it an error instead. The same rule rejects `char c{300};` and `int n{someLong};` when the value is not a constant that fits.',
    brokenCode: `int hp{3.5};          // error: narrowing
std::vector<int> v{1, 2, 3.0};   // error: 3.0 narrows to int`,
    fixedCode: `int hp{static_cast<int>(3.5)};   // explicit: you chose to truncate
std::vector<double> v{1, 2, 3.0};  // or store the values as double`,
    compilerMessage: `error: narrowing conversion of '3.5000000000000000e+0' from 'double' to 'int' [-Wnarrowing]`,
    preventionTip: 'Use braces for initialization on purpose: the compiler then catches lossy conversions. When truncation is intended, write the static_cast so a reader can see it.'
  },
  {
    id: 'err-java-concurrent-modification',
    title: 'ConcurrentModificationException (removing inside for-each)',
    category: 'runtime',
    language: 'java',
    severity: 'Runtime Exception',
    meaning: 'A collection is structurally changed while a for-each loop is iterating over it.',
    whyItHappens: 'The for-each loop uses an Iterator that counts modifications. Calling `list.remove(...)` directly bumps the collection\'s counter, and the next `iterator.next()` notices the mismatch and throws. Removing the second-to-last element can skip the exception and silently miss items, which is worse.',
    brokenCode: `List<String> items = new ArrayList<>(List.of("bad", "a", "c"));
for (String s : items) {
    if (s.equals("bad")) items.remove(s);   // throws on the next iteration
}`,
    fixedCode: `List<String> items = new ArrayList<>(List.of("bad", "a", "c"));
items.removeIf(s -> s.equals("bad"));        // one safe pass
// or use an explicit Iterator and call it.remove()`,
    compilerMessage: `Exception in thread "main" java.util.ConcurrentModificationException\\n\\tat java.base/java.util.ArrayList$Itr.checkForComodification(ArrayList.java:1095)`,
    preventionTip: 'Never call remove/add on the collection you are looping over. Use removeIf, Iterator.remove(), or collect the items to drop and remove them after the loop.'
  },
  {
    id: 'err-java-integer-division',
    title: 'Integer Division Before Widening (double avg = sum / n)',
    category: 'type',
    language: 'java',
    severity: 'Silent Wrong Answer',
    meaning: 'The result is stored in a double, but the division was already done on two ints, so the fraction is gone.',
    whyItHappens: 'Java evaluates `sum / count` with int arithmetic, truncating toward zero, and only then widens the int to double. Assigning to a double does not change how the right-hand side is computed. 7 / 2 is 3, so `avg` becomes 3.0.',
    brokenCode: `int sum = 7, count = 2;
double avg = sum / count;       // 3.0, not 3.5
System.out.println(avg);`,
    fixedCode: `int sum = 7, count = 2;
double avg = (double) sum / count;   // widen one operand BEFORE dividing
System.out.println(avg);             // 3.5`,
    compilerMessage: `No error. Output: 3.0   (expected: 3.5)`,
    preventionTip: 'When a ratio matters, cast one operand to double first, or write a literal such as 2.0. Remember the target type only affects the final assignment.'
  },
  {
    id: 'err-java-switch-fallthrough',
    title: 'Missing break in a switch Statement (fall-through)',
    category: 'logical',
    language: 'java',
    severity: 'Silent Logic Bug',
    meaning: 'Execution continues into the next case label because the case does not end with break, return or yield.',
    whyItHappens: 'In a classic `switch` statement the case labels are just jump targets. Once a matching label is reached, every following statement runs until a `break`. Level 1 below also executes the code for level 2 and the default.',
    brokenCode: `switch (level) {
    case 1:  rank = "Rookie";        // no break
    case 2:  rank = "Hunter"; break;
    default: rank = "Unknown";
}
// level == 1  ->  rank is "Hunter"`,
    fixedCode: `rank = switch (level) {          // switch expression: no fall-through possible
    case 1 -> "Rookie";
    case 2 -> "Hunter";
    default -> "Unknown";
};`,
    compilerMessage: `No error. level = 1 gives rank = "Hunter"   (expected: "Rookie")\\n(javac -Xlint:fallthrough warns: [fallthrough] possible fall-through into case)`,
    preventionTip: 'Prefer the arrow form of switch, which never falls through. If you must use colon labels, compile with -Xlint:fallthrough and comment any intentional fall-through.'
  },
  {
    id: 'err-python-late-binding',
    title: 'Late-Binding Closures (lambdas created in a loop)',
    category: 'logical',
    language: 'python',
    severity: 'Silent Wrong Answer',
    meaning: 'Functions created in a loop all see the loop variable\'s final value, not the value it had when each was created.',
    whyItHappens: 'A closure captures the variable, not its current value. The lookup of `i` happens when the lambda is called, which is after the loop has finished and left `i` at 2. Every lambda therefore returns 2.',
    brokenCode: `funcs = [lambda: i for i in range(3)]
print([f() for f in funcs])     # [2, 2, 2]`,
    fixedCode: `funcs = [lambda i=i: i for i in range(3)]   # default argument freezes the value now
print([f() for f in funcs])     # [0, 1, 2]`,
    compilerMessage: `No error. Output: [2, 2, 2]   (expected: [0, 1, 2])`,
    preventionTip: 'Bind the value at creation time with a default argument or functools.partial. Linters report this as B023 (flake8-bugbear).'
  },
  {
    id: 'err-python-unbound-local',
    title: 'UnboundLocalError (assigning to a global without declaring it)',
    category: 'runtime',
    language: 'python',
    severity: 'Runtime Exception',
    meaning: 'A function reads a variable that also appears on the left of an assignment, so Python treats it as local and finds it empty.',
    whyItHappens: 'Python decides whether a name is local by scanning the whole function body. Because `score += 10` assigns to `score`, it is local for the entire function, and the read on the same line happens before any local value exists.',
    brokenCode: `score = 0
def add_points():
    score += 10          # UnboundLocalError
add_points()`,
    fixedCode: `score = 0
def add_points():
    global score         # declare that we mean the module-level name
    score += 10
add_points()
print(score)             # 10`,
    compilerMessage: `Traceback (most recent call last):\\n  File "main.py", line 3, in add_points\\n    score += 10\\nUnboundLocalError: cannot access local variable 'score' where it is not associated with a value`,
    preventionTip: 'Return new values instead of mutating globals. If shared state is needed, keep it in an object or pass it in, and use `global` or `nonlocal` only when you mean it.'
  },
  {
    id: 'err-python-str-int-concat',
    title: 'TypeError: Concatenating str and int',
    category: 'type',
    language: 'python',
    severity: 'Runtime Exception',
    meaning: 'The + operator was used between a string and a number, and Python will not convert one for you.',
    whyItHappens: 'Python is dynamically typed but strongly typed: it never converts silently between unrelated types. `"Score: " + 10` has no defined meaning, so `str.__add__` returns NotImplemented and Python raises TypeError.',
    brokenCode: `score = 10
print("Score: " + score)     # TypeError`,
    fixedCode: `score = 10
print(f"Score: {score}")     # f-string converts for you
print("Score: " + str(score))`,
    compilerMessage: `Traceback (most recent call last):\\n  File "main.py", line 2, in <module>\\n    print("Score: " + score)\\nTypeError: can only concatenate str (not "int") to str`,
    preventionTip: 'Build text with f-strings or str.format. Run a type checker such as mypy so these mismatches show up before the program runs.'
  }

];

export function getAllErrors() {
  return errorEntries;
}

export function getErrorsByCategory(categoryId) {
  if (categoryId === 'all') return errorEntries;
  return errorEntries.filter(e => e.category === categoryId);
}

export function getErrorById(id) {
  return errorEntries.find(e => e.id === id);
}
