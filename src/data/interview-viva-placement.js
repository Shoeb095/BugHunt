// interview-viva-placement.js: Interview Vault, Mode 1 additions. Sixteen conceptual and trap MCQs in the style of
// Indian mass-recruiting and product-company written rounds (4 per language). Same shape as interview-viva.js:
// 3-8 line snippet, four strictly distinct options, one correct answer.
// `port` = a Python program that prints the correct option; scripts/interview-vault-tests.js executes it. Items that
// rest on a language rule (undefined behaviour, struct padding, the Java string pool...) cite the rule instead.
// Company tags describe the interview *pattern* a question is modelled on; they are not official past-paper claims.

const R = String.raw;

export const placementVivaItems = [
  // ------------------------------------------------------------------ C
  {
    id: 'iv-v-29', company: 'tcs', tier: 'fresher', language: 'c', year: '2026', sourceType: 'Pattern', topic: 'Undefined Behaviour',
    title: 'Two Increments in One Expression',
    code: R`#include <stdio.h>
int main(void) {
    int a = 5;
    printf("%d\n", a++ + ++a);
    return 0;
}`,
    question: 'What does the C standard say this program prints?',
    options: ['11', '12', 'Nothing defined: a is modified twice without a sequence point (undefined behaviour)', '10'],
    correctIndex: 2,
    explanation: 'a++ and ++a both modify a inside one expression, and the two operands of + are unsequenced relative to each other. Modifying the same object twice without sequencing is undefined behaviour (C11 6.5p2), so the standard defines no output. GCC often prints 12 and Clang 11, which is exactly why the "answer" in many question banks is unreliable.',
    howToSay: 'Say: "This is undefined behaviour: a is written twice between sequence points. Different compilers give 11 or 12, so the only correct answer is that the program is invalid." Then show the fix: split it into two statements.'
  },
  {
    id: 'iv-v-30', company: 'zoho', tier: 'fresher', language: 'c', year: '2023', sourceType: 'Style', topic: 'Memory Layout',
    title: 'Struct Padding',
    code: R`struct S {
    char c;
    int i;
    char d;
};
printf("%zu\n", sizeof(struct S));`,
    question: 'On a typical 64-bit GCC or Clang target (4-byte int aligned to 4), what is printed?',
    options: ['6', '12', '8', '9'],
    correctIndex: 1,
    explanation: 'c sits at offset 0, then 3 padding bytes so i starts on a 4-byte boundary (offset 4), d lands at offset 8, and the struct is padded to a multiple of its strictest alignment (4), giving 12. Reordering the members as int, char, char shrinks it to 8.',
    howToSay: 'Say: "Members are aligned to their natural boundary and the total is rounded up to the largest alignment: 1 + 3 padding + 4 + 1 + 3 padding = 12. Ordering members from largest to smallest reduces padding."'
  },
  {
    id: 'iv-v-31', company: 'cognizant', tier: 'fresher', language: 'c', year: '2024', sourceType: 'Pattern', topic: 'Pointer Arithmetic',
    title: 'Walking an Array With a Pointer',
    code: R`int a[] = {10, 20, 30, 40};
int *p = a;
p += 2;
printf("%d %d\n", *p, *(p - 1));`,
    question: 'What does this print?',
    options: ['30 20', '20 10', '30 10', '12 8'],
    correctIndex: 0,
    port: R`a = [10, 20, 30, 40]
p = 0
p += 2
print(a[p], a[p - 1])`,
    explanation: 'Pointer arithmetic counts in elements, not bytes: p += 2 moves p from a[0] to a[2] (8 bytes for 4-byte ints). *p is a[2] = 30 and *(p - 1) is a[1] = 20.',
    howToSay: 'Say: "Adding k to an int pointer advances it by k elements, so p points at a[2]. Dereferencing gives 30, and p - 1 is a[1], 20."'
  },
  {
    id: 'iv-v-32', company: 'samsung', tier: 'experienced', language: 'c', year: '2025', sourceType: 'Style', topic: 'Integer Conversions',
    title: 'Signed Meets Unsigned',
    code: R`unsigned int u = 1;
int i = -1;
if (i < u) printf("less\n");
else printf("not less\n");`,
    question: 'What does this print?',
    options: ['less', 'Compile error', 'Undefined behaviour', 'not less'],
    correctIndex: 3,
    explanation: 'In i < u the usual arithmetic conversions turn the int into unsigned int, so -1 becomes UINT_MAX (4294967295), which is not less than 1. The conversion is well defined, so this is not undefined behaviour; compilers warn with -Wsign-compare.',
    howToSay: 'Say: "Mixing signed and unsigned of the same rank converts the signed side to unsigned. -1 becomes the largest unsigned value, so the comparison is false. Cast explicitly or keep both signed."'
  },

  // ------------------------------------------------------------------ C++
  {
    id: 'iv-v-33', company: 'amazon', tier: 'experienced', language: 'cpp', year: '2026', sourceType: 'Style', topic: 'Virtual Dispatch',
    title: 'Virtual Call From a Constructor',
    code: R`struct Base {
    Base() { hello(); }
    virtual void hello() { std::cout << "Base"; }
};
struct Derived : Base { void hello() override { std::cout << "Derived"; } };
Derived d;`,
    question: 'What does constructing d print?',
    options: ['Base', 'Derived', 'BaseDerived', 'Compile error'],
    correctIndex: 0,
    explanation: 'While Base\'s constructor runs, the object is still a Base: the Derived part has not been constructed yet, so the virtual call resolves to Base::hello. Virtual dispatch to the most-derived override only works after construction finishes (and stops again during destruction).',
    howToSay: 'Say: "Inside a base constructor the dynamic type is the base, so the call is not dispatched to Derived. Never rely on virtual calls in constructors or destructors."'
  },
  {
    id: 'iv-v-34', company: 'capgemini', tier: 'fresher', language: 'cpp', year: '2024', sourceType: 'Pattern', topic: 'Integer Division',
    title: 'Division Before Conversion',
    code: R`int a = 7, b = 2;
double r = a / b;
std::cout << r;`,
    question: 'What does this print?',
    options: ['3.5', '3', '4', '3.50'],
    correctIndex: 1,
    port: R`print(7 // 2)`,
    explanation: 'a / b divides two ints, which truncates to 3, and only then is 3 converted to 3.0 for r. std::cout prints the double 3.0 as "3" by default. Write static_cast<double>(a) / b to get 3.5.',
    howToSay: 'Say: "The right-hand side is evaluated in int arithmetic first, so the fraction is lost before the assignment. Cast one operand to double."'
  },
  {
    id: 'iv-v-35', company: 'oracle', tier: 'fresher', language: 'cpp', year: '2023', sourceType: 'Style', topic: 'STL Containers',
    title: 'Size Versus Capacity',
    code: R`std::vector<int> v(3);
v.reserve(10);
std::cout << v.size() << " " << v.capacity();`,
    question: 'With libstdc++ (GCC), what does this print?',
    options: ['3 10', '10 10', '0 10', '3 3'],
    correctIndex: 0,
    explanation: 'vector<int> v(3) creates three zero elements, so size() is 3. reserve(10) only grows the allocated capacity to at least 10; it never changes size(). libstdc++ allocates exactly the requested 10.',
    howToSay: 'Say: "size is how many elements exist, capacity is how many fit before reallocating. reserve changes capacity only; resize changes size."'
  },
  {
    id: 'iv-v-36', company: 'deloitte', tier: 'fresher', language: 'cpp', year: '2025', sourceType: 'Pattern', topic: 'References',
    title: 'One Reference, One Copy',
    code: R`void f(int &x, int y) {
    x += y;
    y += x;
}
int a = 2, b = 3;
f(a, b);
std::cout << a << " " << b;`,
    question: 'What does this print?',
    options: ['5 8', '2 3', '5 3', '2 8'],
    correctIndex: 2,
    port: R`a, b = 2, 3
x, y = a, b
x += y
y += x
a = x  # x is a reference to a; y is only a copy of b
print(a, b)`,
    explanation: 'x is a reference, so x += y changes a to 5. y is a copy of b, so y += x makes the local copy 8 and leaves b at 3.',
    howToSay: 'Say: "Pass-by-reference aliases the caller\'s variable, pass-by-value copies it. a becomes 5; b is untouched."'
  },

  // ------------------------------------------------------------------ Java
  {
    id: 'iv-v-37', company: 'tcs', tier: 'fresher', language: 'java', year: '2026', sourceType: 'Pattern', topic: 'Java String Pool',
    title: 'Compile-Time Constants and new String',
    code: R`String a = "hunt";
String b = "hu" + "nt";
String c = new String("hunt");
System.out.println((a == b) + " " + (a == c));`,
    question: 'What does this print?',
    options: ['true true', 'true false', 'false false', 'false true'],
    correctIndex: 1,
    explanation: '"hu" + "nt" is a constant expression, folded at compile time into the literal "hunt", so a and b refer to the same pooled String. new String(...) always creates a new object, so a == c compares two different references.',
    howToSay: 'Say: "== compares references. Constant expressions are interned, new String never is. Use equals() for content."'
  },
  {
    id: 'iv-v-38', company: 'infosys', tier: 'fresher', language: 'java', year: '2025', sourceType: 'Pattern', topic: 'Autoboxing',
    title: 'The Integer Cache Boundary',
    code: R`Integer x = 127, y = 127;
Integer p = 128, q = 128;
System.out.println((x == y) + " " + (p == q));`,
    question: 'With default JVM settings, what does this print?',
    options: ['true true', 'false false', 'true false', 'false true'],
    correctIndex: 2,
    explanation: 'Autoboxing calls Integer.valueOf, which returns cached objects for -128..127. Both 127s are the same cached object; each 128 is a new object, so == (reference comparison) is false. Compare boxed values with equals().',
    howToSay: 'Say: "Integer.valueOf caches -128 to 127, so == happens to work there and fails above it. Always use equals() or compare primitives."'
  },
  {
    id: 'iv-v-39', company: 'wipro', tier: 'fresher', language: 'java', year: '2024', sourceType: 'Pattern', topic: 'Exception Handling',
    title: 'return Inside finally',
    code: R`static int f() {
    try { return 1; }
    finally { return 2; }
}
System.out.println(f());`,
    question: 'What does this print?',
    options: ['1', 'Compile error', '12', '2'],
    correctIndex: 3,
    explanation: 'The finally block always runs before the method returns. A return in finally replaces the pending return value (and would also swallow any exception), so f() returns 2. Compilers allow it but linters flag it.',
    howToSay: 'Say: "finally runs last, and its return overrides the try\'s. That is why returning from finally is considered bad practice: it can hide exceptions."'
  },
  {
    id: 'iv-v-40', company: 'hcltech', tier: 'fresher', language: 'java', year: '2025', sourceType: 'Pattern', topic: 'Collections',
    title: 'remove(int) or remove(Object)',
    code: R`List<Integer> list = new ArrayList<>(List.of(10, 20, 30));
list.remove(1);
list.remove(Integer.valueOf(10));
System.out.println(list);`,
    question: 'What does this print?',
    options: ['[30]', '[20, 30]', '[10, 30]', '[10]'],
    correctIndex: 0,
    port: R`lst = [10, 20, 30]
del lst[1]          # remove(int index)
lst.remove(10)      # remove(Object)
print("[" + ", ".join(map(str, lst)) + "]")`,
    explanation: 'remove(1) picks the remove(int index) overload and deletes 20, leaving [10, 30]. remove(Integer.valueOf(10)) picks remove(Object) and deletes the value 10, leaving [30].',
    howToSay: 'Say: "With a List<Integer>, an int argument means an index. To remove a value, pass an Integer object."'
  },

  // ------------------------------------------------------------------ Python
  {
    id: 'iv-v-41', company: 'techmahindra', tier: 'fresher', language: 'python', year: '2026', sourceType: 'Pattern', topic: 'Python Runtime',
    title: 'The Shared Default List',
    code: R`def add(item, bag=[]):
    bag.append(item)
    return bag

add(1)
print(add(2))`,
    question: 'What does this print?',
    options: ['[2]', '[1, 2]', '[1]', '[2, 1]'],
    correctIndex: 1,
    port: R`def add(item, bag=[]):
    bag.append(item)
    return bag

add(1)
print(add(2))`,
    explanation: 'Default values are evaluated once, when def runs, so every call without a bag shares the same list. The first call leaves [1] in it and the second appends 2. Use bag=None and create a new list inside.',
    howToSay: 'Say: "Mutable defaults are created once per function, not per call. The fix is the None-sentinel idiom."'
  },
  {
    id: 'iv-v-42', company: 'cisco', tier: 'experienced', language: 'python', year: '2023', sourceType: 'Style', topic: 'Python Scoping',
    title: 'Closures Capture Variables, Not Values',
    code: R`fns = []
for i in range(3):
    fns.append(lambda: i)
print([f() for f in fns])`,
    question: 'What does this print?',
    options: ['[0, 1, 2]', '[0, 0, 0]', '[2, 2, 2]', '[1, 2, 3]'],
    correctIndex: 2,
    port: R`fns = []
for i in range(3):
    fns.append(lambda: i)
print([f() for f in fns])`,
    explanation: 'Each lambda looks up i when it is CALLED, not when it is created (late binding). By then the loop has finished and i is 2. Bind the value with a default argument: lambda i=i: i.',
    howToSay: 'Say: "Python closures are late-binding: they capture the variable, not its current value. Use a default argument or functools.partial to freeze it."'
  },
  {
    id: 'iv-v-43', company: 'amazon', tier: 'fresher', language: 'python', year: '2024', sourceType: 'Style', topic: 'Python Mutability',
    title: 'Multiplying a Nested List',
    code: R`grid = [[0] * 2] * 2
grid[0][0] = 1
print(grid)`,
    question: 'What does this print?',
    options: ['[[1, 0], [0, 0]]', '[[1, 1], [0, 0]]', '[[1, 1], [1, 1]]', '[[1, 0], [1, 0]]'],
    correctIndex: 3,
    port: R`grid = [[0] * 2] * 2
grid[0][0] = 1
print(grid)`,
    explanation: 'The outer * 2 repeats the REFERENCE to one inner list, so both rows are the same object and a change through one row shows in both. Build rows independently: [[0] * 2 for _ in range(2)].',
    howToSay: 'Say: "List multiplication copies references, not objects. For a grid, use a comprehension so each row is a new list."'
  },
  {
    id: 'iv-v-44', company: 'samsung', tier: 'fresher', language: 'python', year: '2025', sourceType: 'Style', topic: 'Python Scoping',
    title: 'Assigning to a Global Without Declaring It',
    code: R`count = 0
def bump():
    count += 1
    return count
print(bump())`,
    question: 'What happens when this runs?',
    options: ['It prints 1', 'It prints 0', 'UnboundLocalError is raised', 'NameError is raised'],
    correctIndex: 2,
    port: R`count = 0
def bump():
    count += 1
    return count
try:
    print(bump())
except UnboundLocalError:
    print("UnboundLocalError is raised")`,
    explanation: 'Because bump assigns to count, the compiler makes count local to the whole function. count += 1 then reads the local before it has a value: UnboundLocalError (a subclass of NameError, but the specific error raised). Declare global count, or better, pass and return the value.',
    howToSay: 'Say: "Any assignment makes a name local for the entire function, so the read in += fails. Use global or nonlocal, or avoid shared mutable state."'
  }
];
