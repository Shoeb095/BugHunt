// challenges-balance-cpp.js: 68 C++ missions that bring the C++ track level with Python (108 missions).
// Traced by hand: there is no C++ compiler here, so these are checked structurally only (see balance-builder.js).
import { mission } from './balance-builder.js';

const r = String.raw;
const cpp = o => mission('cpp', o);

export const balanceCppChallenges = [
  // ======================= Bug Village =======================
  cpp({
    id: 'cpp-x01', t: 'Char Plus a Literal', z: 'bv', d: 'E', cat: 'types',
    desc: 'Building "bug" from a char and "ug" prints garbage: the char is added to a pointer, not appended.',
    code: r`
#include <iostream>
#include <string>

int main() {
    char first = 'b';
    std::string word = std::string(1, first) + "ug";
    std::cout << word << "\n";
    return 0;
}`,
    bug: ['std::string(1, first) + "ug"', 'first + "ug"'],
    out: 'bug',
    why: '`first + "ug"` is char + const char*, which is pointer arithmetic: it moves the pointer 98 characters past the literal. Make one side a std::string so `+` means concatenation.',
    hints: ['What type is "ug"?', 'A char plus a pointer moves the pointer.', 'Wrap the char: std::string(1, first).'],
    diag: ['first + "ug"', 'w', "adding 'char' to a string does not append to the string [-Wstring-plus-int]", undefined, 'Runtime: the pointer "ug" + 98 points far past the literal, so word is built from unrelated memory.'],
    tags: ['strings', 'pointers']
  }),
  cpp({
    id: 'cpp-x02', t: 'Half Stored in an int', z: 'bv', d: 'E', cat: 'types',
    desc: 'Half of 7 prints as 3 because the result is stored in an int.',
    code: r`
#include <iostream>

int main() {
    double half = 7 / 2.0;
    std::cout << half << "\n";
    return 0;
}`,
    bug: ['double half', 'int half'],
    out: '3.5',
    why: '`7 / 2.0` is 3.5, but assigning it to an int truncates it to 3. Store fractional results in a double.',
    hints: ['Is the division itself correct?', 'Look at the variable type.', 'Declare half as double.'],
    diag: ['int half', 'x', 'Expected output: 3.5\nActual output:   3\n3.5 is truncated when stored in an int ({loc}).'],
    tags: ['conversion']
  }),
  cpp({
    id: 'cpp-x03', t: 'Grade Initialised From a String', z: 'bv', d: 'E', cat: 'syntax',
    desc: 'The program does not compile: a char is initialised with "A".',
    code: r`
#include <iostream>

int main() {
    char grade = 'A';
    std::cout << "Grade: " << grade << "\n";
    return 0;
}`,
    bug: ["char grade = 'A';", 'char grade = "A";'],
    out: 'Grade: A',
    why: 'Double quotes make a string literal (const char[2]), which cannot be stored in a char. Single quotes make a char.',
    hints: ['What type is "A"?', 'Single and double quotes mean different things.', "Use 'A'."],
    diag: ['char grade = "A";', 'e', "invalid conversion from 'const char*' to 'char' [-fpermissive]"],
    tags: ['char', 'compile-error']
  }),
  cpp({
    id: 'cpp-x04', t: 'sign() Falls Off the End', z: 'bv', d: 'E',
    desc: '`sign(0)` returns a random number: no return statement covers zero.',
    code: r`
#include <iostream>

int sign(int x) {
    if (x > 0) return 1;
    if (x < 0) return -1;
    return 0;
}

int main() {
    std::cout << sign(5) << " " << sign(0) << "\n";
    return 0;
}`,
    bug: ['    return 0;\n}\n\nint main', '}\n\nint main'],
    out: '1 0',
    why: 'Flowing off the end of a non-void function is undefined behavior: the caller gets whatever is in the return register. Every path must return a value.',
    hints: ['Which branch runs for 0?', 'Neither if matches.', 'Add return 0; at the end.'],
    diag: ['if (x < 0) return -1;', 'w', 'control reaches end of non-void function [-Wreturn-type]', undefined, 'Runtime: sign(0) returns whatever is left in the return register.'],
    tags: ['functions', 'return']
  }),
  cpp({
    id: 'cpp-x05', t: 'Five Zeros Too Many', z: 'bv', d: 'E',
    desc: 'After pushing 5 scores the vector holds 10 values and starts with 0.',
    code: r`
#include <iostream>
#include <vector>

int main() {
    std::vector<int> scores;
    scores.reserve(5);
    for (int i = 1; i <= 5; i++) scores.push_back(i * 10);
    std::cout << scores.size() << " " << scores.front() << "\n";
    return 0;
}`,
    bug: ['    std::vector<int> scores;\n    scores.reserve(5);', '    std::vector<int> scores(5);'],
    out: '5 10',
    why: '`std::vector<int> scores(5)` creates five zeros, and push_back adds after them. To pre-allocate without creating elements, use reserve().',
    hints: ['What does vector<int>(5) contain?', 'push_back appends after existing elements.', 'Start empty and call reserve(5).'],
    diag: ['std::vector<int> scores(5);', 'x', 'Expected output: 5 10\nActual output:   10 0\nThe constructor already created five zeros ({loc}).'],
    tags: ['vector']
  }),
  cpp({
    id: 'cpp-x06', t: 'substr Takes a Length', z: 'bv', d: 'E',
    desc: 'Extracting characters 2 to 4 of "debugging" gives "buggi": the second argument is a length, not an end index.',
    code: r`
#include <iostream>
#include <string>

int main() {
    std::string s = "debugging";
    std::cout << s.substr(2, 3) << "\n";
    return 0;
}`,
    bug: ['s.substr(2, 3)', 's.substr(2, 5)'],
    out: 'bug',
    why: '`substr(pos, count)` takes a starting position and a number of characters. Characters 2, 3 and 4 are 3 characters starting at 2.',
    hints: ['What does the second parameter of substr mean?', 'It is a count.', 'Use substr(2, 3).'],
    diag: ['s.substr(2, 5)', 'x', 'Expected output: bug\nActual output:   buggi\nsubstr took 5 characters ({loc}).'],
    tags: ['strings']
  }),
  cpp({
    id: 'cpp-x07', t: 'toupper Prints a Number', z: 'bv', d: 'E', cat: 'types',
    desc: 'Printing the uppercase letter shows 81 instead of Q.',
    code: r`
#include <iostream>
#include <cctype>

int main() {
    char c = 'q';
    std::cout << static_cast<char>(std::toupper(c)) << "\n";
    return 0;
}`,
    bug: ['static_cast<char>(std::toupper(c))', 'std::toupper(c)'],
    out: 'Q',
    why: '`std::toupper` returns an int, and `cout << int` prints the number. Cast the result back to char to print the letter.',
    hints: ['What type does toupper return?', "81 is the code of 'Q'.", 'static_cast<char> the result.'],
    diag: ['std::toupper(c)', 'x', 'Expected output: Q\nActual output:   81\ntoupper returns an int ({loc}).'],
    tags: ['char', 'conversion']
  }),
  cpp({
    id: 'cpp-x08', t: 'std::max of Mixed Types', z: 'bv', d: 'E', cat: 'syntax',
    desc: '`std::max(3, 4.5)` does not compile.',
    code: r`
#include <iostream>
#include <algorithm>

int main() {
    double best = std::max(3.0, 4.5);
    std::cout << best << "\n";
    return 0;
}`,
    bug: ['std::max(3.0, 4.5)', 'std::max(3, 4.5)'],
    out: '4.5',
    why: '`std::max` is a template with ONE type parameter, so both arguments must have the same type. 3 is an int and 4.5 a double; write 3.0 (or std::max<double>).',
    hints: ['What are the types of 3 and 4.5?', 'Template deduction needs one type T.', 'Write 3.0.'],
    diag: ['std::max(3, 4.5)', 'e', "no matching function for call to 'max(int, double)'"],
    tags: ['templates', 'compile-error']
  }),
  cpp({
    id: 'cpp-x09', t: 'Ternary Swallowed by <<', z: 'bv', d: 'E',
    desc: 'Printing the larger of two numbers prints 0 and no newline.',
    code: r`
#include <iostream>

int main() {
    int a = 3, b = 8;
    std::cout << (a > b ? a : b) << "\n";
    return 0;
}`,
    bug: ['std::cout << (a > b ? a : b) << "\\n";', 'std::cout << (a > b) ? a : b;'],
    out: '8',
    why: '`<<` binds tighter than `?:`, so the statement is `(std::cout << (a > b)) ? a : b;`: it prints the comparison (0) and throws the ternary result away. Parenthesise the whole conditional.',
    hints: ['What does cout actually receive?', 'Which binds tighter, << or ?: ?', 'Wrap the whole ternary in parentheses.'],
    diag: ['(a > b) ? a : b', 'w', "operator '?:' has lower precedence than '<<'; '<<' will be evaluated first [-Wparentheses]", undefined, 'Expected output: 8\nActual output:   0'],
    tags: ['precedence']
  }),
  cpp({
    id: 'cpp-x10', t: 'isEven Upside Down', z: 'bv', d: 'E',
    desc: '`isEven(4)` returns false and `isEven(7)` returns true.',
    code: r`
#include <iostream>

bool isEven(int n) {
    return n % 2 == 0;
}

int main() {
    std::cout << std::boolalpha << isEven(4) << " " << isEven(7) << "\n";
    return 0;
}`,
    bug: ['return n % 2 == 0;', 'return n % 2;'],
    out: 'true false',
    why: '`n % 2` is 0 for even numbers, and 0 converts to false. The function returns "is odd". Compare the remainder with 0.',
    hints: ['What is 4 % 2?', '0 converts to false.', 'Return n % 2 == 0.'],
    diag: ['return n % 2;', 'x', 'Expected output: true false\nActual output:   false true\nThe remainder is returned as a bool ({loc}).'],
    tags: ['bool', 'modulo']
  }),
  cpp({
    id: 'cpp-x11', t: 'Sort Stops One Short', z: 'bv', d: 'E',
    desc: 'Sorting {4, 1, 3, 2} gives 1 3 4 2: the last element is never sorted.',
    code: r`
#include <iostream>
#include <vector>
#include <algorithm>

int main() {
    std::vector<int> v = {4, 1, 3, 2};
    std::sort(v.begin(), v.end());
    for (int x : v) std::cout << x << " ";
    std::cout << "\n";
    return 0;
}`,
    bug: ['std::sort(v.begin(), v.end());', 'std::sort(v.begin(), v.end() - 1);'],
    out: '1 2 3 4',
    why: 'STL ranges are half-open: `end()` already points one past the last element. `end() - 1` leaves the last element out of the sort.',
    hints: ['Where does end() point?', 'The range [begin, end) already excludes end.', 'Pass v.end().'],
    diag: ['v.end() - 1', 'x', 'Expected output: 1 2 3 4\nActual output:   1 3 4 2\nThe last element was outside the sorted range ({loc}).'],
    tags: ['stl', 'iterators']
  }),
  cpp({
    id: 'cpp-x12', t: 'Total That Starts With Garbage', z: 'bv', d: 'E',
    desc: 'Adding 5 and 7 to a fresh Score prints a random number.',
    code: r`
#include <iostream>

struct Score {
    int total = 0;
    void add(int points) { total += points; }
};

int main() {
    Score s;
    s.add(5);
    s.add(7);
    std::cout << s.total << "\n";
    return 0;
}`,
    bug: ['int total = 0;', 'int total;'],
    out: '12',
    why: 'A local struct without an initialiser for `total` leaves it with whatever was on the stack. A default member initialiser (`= 0`) fixes every constructor at once.',
    hints: ['What is total before the first add?', 'Built-in members are not zeroed automatically.', 'Write int total = 0;'],
    diag: ['total += points', 'w', "'s.Score::total' is used uninitialized [-Wuninitialized]", undefined, 'Expected output: 12\nActual output:   32779 (varies)'],
    tags: ['initialisation', 'structs']
  }),
  cpp({
    id: 'cpp-x13', t: 'Assignment Where a Comparison Belongs', z: 'bv', d: 'E', cat: 'syntax',
    desc: 'The login check does not compile: it assigns "admin" instead of comparing.',
    code: r`
#include <iostream>
#include <string>

int main() {
    std::string name = "guest";
    if (name == "admin") {
        std::cout << "welcome, admin\n";
    } else {
        std::cout << "welcome, " << name << "\n";
    }
    return 0;
}`,
    bug: ['if (name == "admin")', 'if (name = "admin")'],
    out: 'welcome, guest',
    why: '`=` assigns and returns the string, which cannot be converted to bool. Comparison is `==`.',
    hints: ['= or == ?', 'The condition must be a bool.', 'Use ==.'],
    diag: ['if (name = "admin")', 'e', "could not convert 'name.operator=(\"admin\")' from 'std::string' to 'bool'"],
    tags: ['conditions', 'compile-error']
  }),

  // ======================= Logic Forest =======================
  cpp({
    id: 'cpp-x14', t: 'Level-Up on a Copy', z: 'lf', d: 'E',
    desc: 'The hero is still level 1 after `levelUp(hero)`.',
    code: r`
#include <iostream>
#include <string>

struct Player {
    std::string name;
    int level;
};

void levelUp(Player &p) {
    p.level++;
}

int main() {
    Player hero{"Nova", 1};
    levelUp(hero);
    std::cout << hero.level << "\n";
    return 0;
}`,
    bug: ['void levelUp(Player &p)', 'void levelUp(Player p)'],
    out: '2',
    why: 'A by-value parameter is a copy, so the increment is lost when the function returns. Take the Player by reference.',
    hints: ['Which Player object is changed?', 'Parameters are copies unless they are references.', 'Use Player &p.'],
    diag: ['void levelUp(Player p)', 'x', 'Expected output: 2\nActual output:   1\nlevelUp changed a copy ({loc}).'],
    tags: ['references', 'functions']
  }),
  cpp({
    id: 'cpp-x15', t: 'accumulate Starts From an int', z: 'lf', d: 'M',
    desc: 'The sum of 1.5, 2.25 and 3.75 is reported as 6.',
    code: r`
#include <iostream>
#include <vector>
#include <numeric>

int main() {
    std::vector<double> prices = {1.5, 2.25, 3.75};
    double total = std::accumulate(prices.begin(), prices.end(), 0.0);
    std::cout << total << "\n";
    return 0;
}`,
    bug: ['prices.end(), 0.0)', 'prices.end(), 0)'],
    out: '7.5',
    why: '`std::accumulate` uses the type of its initial value for the running total. With `0` it is an int, so every step truncates. Start from `0.0`.',
    hints: ['What type is the accumulator?', 'It comes from the third argument.', 'Pass 0.0.'],
    diag: ['prices.end(), 0)', 'x', 'Expected output: 7.5\nActual output:   6\nThe running total is an int ({loc}).'],
    tags: ['stl', 'conversion']
  }),
  cpp({
    id: 'cpp-x16', t: 'remove Without erase', z: 'lf', d: 'M',
    desc: 'After removing the zeros the vector still has 5 elements.',
    code: r`
#include <iostream>
#include <vector>
#include <algorithm>

int main() {
    std::vector<int> v = {1, 0, 2, 0, 3};
    v.erase(std::remove(v.begin(), v.end(), 0), v.end());
    std::cout << v.size() << "\n";
    return 0;
}`,
    bug: ['v.erase(std::remove(v.begin(), v.end(), 0), v.end());', 'std::remove(v.begin(), v.end(), 0);'],
    out: '3',
    why: '`std::remove` cannot change a container\'s size: it moves the kept elements forward and returns the new logical end. `erase` from there to `end()` actually shrinks the vector.',
    hints: ['Does std::remove know about the vector?', 'It returns an iterator.', 'Use the erase-remove idiom.'],
    diag: ['std::remove(v.begin(), v.end(), 0);', 'w', "ignoring return value of 'std::remove', declared with attribute 'nodiscard' [-Wunused-result]", undefined, 'Expected output: 3\nActual output:   5'],
    tags: ['stl', 'erase-remove']
  }),
  cpp({
    id: 'cpp-x17', t: 'unique on Unsorted Data', z: 'lf', d: 'M',
    desc: 'Removing duplicates from {3, 1, 3, 2, 1} removes nothing.',
    code: r`
#include <iostream>
#include <vector>
#include <algorithm>

int main() {
    std::vector<int> v = {3, 1, 3, 2, 1};
    std::sort(v.begin(), v.end());
    v.erase(std::unique(v.begin(), v.end()), v.end());
    std::cout << v.size() << "\n";
    return 0;
}`,
    bug: ['    std::sort(v.begin(), v.end());\n', ''],
    out: '3',
    why: '`std::unique` only collapses ADJACENT equal elements. Sorting first brings equal values together.',
    hints: ['Which duplicates are next to each other?', 'unique compares neighbours only.', 'Sort before calling unique.'],
    diag: ['v.erase(std::unique', 'x', 'Expected output: 3\nActual output:   5\nNo two equal values are adjacent ({loc}).'],
    tags: ['stl']
  }),
  cpp({
    id: 'cpp-x18', t: 'find() Compared With Zero', z: 'lf', d: 'M',
    desc: 'A log line that starts with "bug" is reported as "no match".',
    code: r`
#include <iostream>
#include <string>

int main() {
    std::string log = "bug found";
    if (log.find("bug") != std::string::npos) {
        std::cout << "match\n";
    } else {
        std::cout << "no match\n";
    }
    return 0;
}`,
    bug: ['log.find("bug") != std::string::npos', 'log.find("bug") > 0'],
    out: 'match',
    why: '`find` returns the position of the match, which is 0 here, and `std::string::npos` when there is none. `> 0` rejects a match at position 0 and accepts npos. Compare with npos.',
    hints: ['What does find return for a match at the start?', 'What does it return for no match?', 'Compare with std::string::npos.'],
    diag: ['log.find("bug") > 0', 'x', 'Expected output: match\nActual output:   no match\nThe match is at position 0 ({loc}).'],
    tags: ['strings', 'npos']
  }),
  cpp({
    id: 'cpp-x19', t: 'NULL Picks the Wrong Overload', z: 'lf', d: 'M',
    desc: '`show(NULL)` is meant to call the text overload, but NULL is an integer.',
    code: r`
#include <iostream>

void show(int n) { std::cout << "number " << n << "\n"; }
void show(const char *s) { std::cout << "text " << (s ? s : "(none)") << "\n"; }

int main() {
    show(nullptr);
    return 0;
}`,
    bug: ['show(nullptr);', 'show(NULL);'],
    out: 'text (none)',
    why: '`NULL` is an integer constant (0 or __null), so overload resolution treats it as a number: MSVC calls show(int), gcc and clang call it ambiguous. `nullptr` has its own pointer type and picks the pointer overload.',
    hints: ['What type does NULL have?', 'Overloads on int and pointer compete for it.', 'Use nullptr.'],
    diag: ['show(NULL);', 'e', "call of overloaded 'show(NULL)' is ambiguous", undefined, 'With MSVC, NULL is plain 0 and show(int) prints "number 0".'],
    tags: ['nullptr', 'overloading']
  }),
  cpp({
    id: 'cpp-x20', t: 'Deny Unless Both', z: 'lf', d: 'M',
    desc: 'Only users who are neither admin nor owner should be denied, but admins are denied too.',
    code: r`
#include <iostream>

bool denied(bool isAdmin, bool isOwner) {
    return !isAdmin && !isOwner;
}

int main() {
    std::cout << std::boolalpha << denied(true, false) << " " << denied(false, false) << "\n";
    return 0;
}`,
    bug: ['!isAdmin && !isOwner', '!isAdmin || !isOwner'],
    out: 'false true',
    why: '"Neither A nor B" is `!A && !B` (De Morgan: `!(A || B)`). `!A || !B` means "not both", which denies anyone missing either role.',
    hints: ['Is an admin who is not the owner denied?', 'Apply De Morgan to !(isAdmin || isOwner).', 'Use && between the negations.'],
    diag: ['!isAdmin || !isOwner', 'x', 'Expected output: false true\nActual output:   true true\nAn admin who is not the owner is denied ({loc}).'],
    tags: ['boolean-logic']
  }),
  cpp({
    id: 'cpp-x21', t: 'Ten Dimes Are Not a Dollar', z: 'lf', d: 'E', cat: 'types',
    desc: 'Adding 0.1 ten times and comparing with 1.0 prints "short".',
    code: r`
#include <iostream>
#include <cmath>

int main() {
    double total = 0.0;
    for (int i = 0; i < 10; i++) total += 0.1;
    std::cout << (std::fabs(total - 1.0) < 1e-9 ? "one dollar" : "short") << "\n";
    return 0;
}`,
    bug: ['std::fabs(total - 1.0) < 1e-9', 'total == 1.0'],
    out: 'one dollar',
    why: '0.1 cannot be stored exactly in binary, so ten additions give 0.9999999999999999. Compare doubles with a tolerance.',
    hints: ['Print total with 17 digits.', 'Rounding error accumulates.', 'Compare with an epsilon.'],
    diag: ['total == 1.0', 'w', "comparing floating point with == or != is unsafe [-Wfloat-equal]", undefined, 'Expected output: one dollar\nActual output:   short'],
    tags: ['float', 'precision']
  }),
  cpp({
    id: 'cpp-x22', t: 'Parameter Shadows the Member', z: 'lf', d: 'M', cat: 'oop',
    desc: 'A Point built from (3, 4) prints random coordinates.',
    code: r`
#include <iostream>

class Point {
public:
    int x, y;
    Point(int x, int y) : x(x), y(y) {}
};

int main() {
    Point p(3, 4);
    std::cout << p.x << " " << p.y << "\n";
    return 0;
}`,
    bug: ['Point(int x, int y) : x(x), y(y) {}', 'Point(int x, int y) { x = x; y = y; }'],
    alts: [['Point(int x, int y) : x(x), y(y) {}', 'Point(int x, int y) { this->x = x; this->y = y; }']],
    out: '3 4',
    why: 'Inside the body, `x` names the parameter, so `x = x` assigns the parameter to itself and the members stay uninitialised. Use a member initialiser list or `this->x = x`.',
    hints: ['Which x does "x = x" refer to?', 'The parameter hides the member.', 'Use : x(x), y(y) or this->x.'],
    diag: ['{ x = x; y = y; }', 'w', "explicitly assigning value of variable of type 'int' to itself [-Wself-assign]", undefined, 'Expected output: 3 4\nActual output:   (random values)'],
    tags: ['shadowing', 'constructors']
  }),
  cpp({
    id: 'cpp-x23', t: 'Every Id Is 1', z: 'lf', d: 'E',
    desc: 'The third call to `nextId()` returns 1.',
    code: r`
#include <iostream>

int nextId() {
    static int id = 0;
    return ++id;
}

int main() {
    nextId();
    nextId();
    std::cout << nextId() << "\n";
    return 0;
}`,
    bug: ['static int id = 0;', 'int id = 0;'],
    out: '3',
    why: 'A plain local is created fresh on every call, so the counter restarts at 0. A `static` local is initialised once and keeps its value between calls.',
    hints: ['When is id created?', 'Locals die at the end of each call.', 'Make it static.'],
    diag: ['int id = 0;', 'x', 'Expected output: 3\nActual output:   1\nid is reset on every call ({loc}).'],
    tags: ['static']
  }),
  cpp({
    id: 'cpp-x24', t: 'Counting a String Instead of a Char', z: 'lf', d: 'E', cat: 'syntax',
    desc: 'Counting the a\'s in "banana" does not compile.',
    code: r`
#include <iostream>
#include <string>
#include <algorithm>

int main() {
    std::string word = "banana";
    long n = std::count(word.begin(), word.end(), 'a');
    std::cout << n << "\n";
    return 0;
}`,
    bug: ["word.end(), 'a')", 'word.end(), "a")'],
    out: '3',
    why: 'The elements of a std::string are chars, so the value to count must be a char. "a" is a const char*, and comparing a char with a pointer is an error.',
    hints: ['What is the element type of std::string?', '"a" is a pointer.', "Count 'a'."],
    diag: ['word.end(), "a")', 'e', 'ISO C++ forbids comparison between pointer and integer [-fpermissive]'],
    tags: ['stl', 'char']
  }),
  cpp({
    id: 'cpp-x25', t: 'The Dangling else', z: 'lf', d: 'M',
    desc: 'An empty shop never prints "sold out": the else belongs to the wrong if.',
    code: r`
#include <iostream>

int main() {
    int stock = 0;
    bool vip = false;
    if (stock > 0) {
        if (vip) std::cout << "reserved\n";
    } else {
        std::cout << "sold out\n";
    }
    return 0;
}`,
    bug: ['    if (stock > 0) {\n        if (vip) std::cout << "reserved\\n";\n    } else {\n        std::cout << "sold out\\n";\n    }', '    if (stock > 0)\n        if (vip) std::cout << "reserved\\n";\n    else\n        std::cout << "sold out\\n";'],
    out: 'sold out',
    why: 'An else always binds to the nearest unmatched if, whatever the indentation says. Without braces it belongs to `if (vip)`, so nothing prints when stock is 0.',
    hints: ['Which if owns the else?', 'Indentation means nothing to the compiler.', 'Add braces around the inner if.'],
    diag: ['    else', 'w', "suggest explicit braces to avoid ambiguous 'else' [-Wdangling-else]", undefined, 'Expected output: sold out\nActual output:   (nothing)'],
    tags: ['conditions', 'braces']
  }),
  cpp({
    id: 'cpp-x26', t: 'Sorted by the Wrong Field', z: 'lf', d: 'M',
    desc: 'The leaderboard should start with the highest score, but it is sorted by name.',
    code: r`
#include <iostream>
#include <vector>
#include <string>
#include <algorithm>

int main() {
    std::vector<std::pair<std::string, int>> players = {{"ada", 30}, {"bo", 90}, {"cy", 60}};
    std::sort(players.begin(), players.end(), [](const auto &a, const auto &b) {
        return a.second > b.second;
    });
    std::cout << players[0].first << "\n";
    return 0;
}`,
    bug: ['std::sort(players.begin(), players.end(), [](const auto &a, const auto &b) {\n        return a.second > b.second;\n    });', 'std::sort(players.begin(), players.end());'],
    out: 'bo',
    why: 'Pairs compare by `first`, then `second`, so the default sort orders by name. Pass a comparator that orders by score, highest first.',
    hints: ['How does std::pair compare?', 'first is the name.', 'Sort with a lambda on .second.'],
    diag: ['std::sort(players.begin(), players.end());', 'x', 'Expected output: bo\nActual output:   ada\nThe default pair ordering sorts by name ({loc}).'],
    tags: ['sorting', 'lambda']
  }),
  cpp({
    id: 'cpp-x27', t: 'Braces Make a Different Vector', z: 'lf', d: 'M',
    desc: 'A vector meant to have three empty slots has only two elements.',
    code: r`
#include <iostream>
#include <vector>

int main() {
    std::vector<int> slots(3, 0);
    std::cout << slots.size() << "\n";
    return 0;
}`,
    bug: ['slots(3, 0)', 'slots{3, 0}'],
    out: '3',
    why: 'Brace initialisation prefers the initializer_list constructor, so `{3, 0}` is a vector holding 3 and 0. Parentheses call the (count, value) constructor.',
    hints: ['What are the elements of slots{3, 0}?', 'Braces mean a list of values.', 'Use parentheses: slots(3, 0).'],
    diag: ['slots{3, 0}', 'x', 'Expected output: 3\nActual output:   2\n{3, 0} is a two-element list ({loc}).'],
    tags: ['vector', 'initialisation']
  }),

  // ======================= Runtime Factory =======================
  cpp({
    id: 'cpp-x28', t: 'transform Into an Empty String', z: 'rf', d: 'M', cat: 'runtime',
    desc: 'Uppercasing "hunt" into a new string prints an empty line.',
    code: r`
#include <iostream>
#include <string>
#include <algorithm>
#include <cctype>
#include <iterator>

int main() {
    std::string s = "hunt";
    std::string out;
    std::transform(s.begin(), s.end(), std::back_inserter(out),
                   [](unsigned char c) { return static_cast<char>(std::toupper(c)); });
    std::cout << out << "\n";
    return 0;
}`,
    bug: ['std::back_inserter(out)', 'out.begin()'],
    out: 'HUNT',
    why: '`std::transform` writes through the output iterator but never grows the container. Writing through `begin()` of an empty string is undefined behavior and its size stays 0. `std::back_inserter` calls push_back for each element.',
    hints: ['How many characters does out have?', 'transform does not resize the destination.', 'Use std::back_inserter(out).'],
    diag: ['out.begin()', 'x', 'Expected output: HUNT\nActual output:   (empty line)\ntransform writes past the end of an empty string ({loc}).'],
    tags: ['stl', 'iterators']
  }),
  cpp({
    id: 'cpp-x29', t: 'at() One Past the End', z: 'rf', d: 'E', cat: 'runtime',
    desc: 'Reading the last element with `at(size())` throws.',
    code: r`
#include <iostream>
#include <vector>

int main() {
    std::vector<int> v = {7, 8, 9};
    std::cout << v.at(v.size() - 1) << "\n";
    return 0;
}`,
    bug: ['v.at(v.size() - 1)', 'v.at(v.size())'],
    out: '9',
    why: 'Valid indexes are 0 to size() - 1. `at` checks the bounds and throws std::out_of_range for index size().',
    hints: ['What is the last valid index?', 'size() is one past it.', 'Use v.size() - 1.'],
    diag: ['v.at(v.size())', 'r', "terminate called after throwing an instance of 'std::out_of_range'\n  what():  vector::_M_range_check: __n (which is 3) >= this->size() (which is 3)\nAborted (core dumped)"],
    tags: ['vector', 'exceptions']
  }),
  cpp({
    id: 'cpp-x30', t: 'Largest of Nothing', z: 'rf', d: 'M', cat: 'runtime',
    desc: 'Asking for the best score of an empty list crashes.',
    code: r`
#include <iostream>
#include <vector>
#include <algorithm>

int best(const std::vector<int> &v) {
    if (v.empty()) return 0;
    return *std::max_element(v.begin(), v.end());
}

int main() {
    std::vector<int> none;
    std::cout << best(none) << "\n";
    return 0;
}`,
    bug: ['    if (v.empty()) return 0;\n', ''],
    out: '0',
    why: 'For an empty range `max_element` returns `end()`, and dereferencing `end()` is undefined behavior. Handle the empty case first.',
    hints: ['What does max_element return for an empty range?', 'end() points at no element.', 'Return early when v is empty.'],
    diag: ['return *std::max_element', 'r', 'Segmentation fault (core dumped)\nmax_element returned end() for an empty vector, and *end() was read ({loc}).'],
    tags: ['stl', 'edge-case']
  }),
  cpp({
    id: 'cpp-x31', t: 'dynamic_cast Not Checked', z: 'rf', d: 'M', cat: 'runtime',
    desc: 'Treating a Square as a Circle crashes, because the failed cast is never checked.',
    code: r`
#include <iostream>

struct Shape { virtual ~Shape() = default; };
struct Circle : Shape { double r = 2.0; };
struct Square : Shape { double side = 3.0; };

int main() {
    Shape *s = new Square();
    Circle *c = dynamic_cast<Circle *>(s);
    if (c) {
        std::cout << c->r << "\n";
    } else {
        std::cout << "not a circle\n";
    }
    delete s;
    return 0;
}`,
    bug: ['    if (c) {\n        std::cout << c->r << "\\n";\n    } else {\n        std::cout << "not a circle\\n";\n    }', '    std::cout << c->r << "\\n";'],
    out: 'not a circle',
    why: 'A pointer `dynamic_cast` returns nullptr when the object is not of the target type. Check the result before using it.',
    hints: ['What does dynamic_cast return on failure?', 's really points to a Square.', 'Test c before dereferencing.'],
    diag: ['c->r', 'r', 'Segmentation fault (core dumped)\ndynamic_cast returned nullptr because s points to a Square, and c->r dereferences it at {loc}.'],
    tags: ['casts', 'polymorphism']
  }),
  cpp({
    id: 'cpp-x32', t: 'Using a Moved-From unique_ptr', z: 'rf', d: 'M', cat: 'runtime',
    desc: 'After moving the sword into the inventory, the program reads it through the old pointer.',
    code: r`
#include <iostream>
#include <memory>

int main() {
    auto sword = std::make_unique<int>(12);
    auto inventory = std::move(sword);
    std::cout << *inventory << "\n";
    return 0;
}`,
    bug: ['std::cout << *inventory', 'std::cout << *sword'],
    out: '12',
    why: 'Moving a unique_ptr transfers ownership and leaves the source null. Use the new owner.',
    hints: ['Who owns the int after the move?', 'A moved-from unique_ptr is null.', 'Dereference inventory.'],
    diag: ['*sword', 'r', 'Segmentation fault (core dumped)\nsword is null after std::move, and it is dereferenced at {loc}.'],
    tags: ['unique_ptr', 'move']
  }),
  cpp({
    id: 'cpp-x33', t: 'operator== Calls Itself', z: 'rf', d: 'H', cat: 'runtime',
    desc: 'Comparing two positions crashes with a stack overflow.',
    code: r`
#include <iostream>

struct Pos {
    int x, y;
    bool operator==(const Pos &o) const { return x == o.x && y == o.y; }
};

int main() {
    Pos a{1, 2}, b{1, 2};
    std::cout << std::boolalpha << (a == b) << "\n";
    return 0;
}`,
    bug: ['return x == o.x && y == o.y;', 'return *this == o;'],
    out: 'true',
    why: '`*this == o` calls the same operator== again, forever, until the stack overflows. Compare the members.',
    hints: ['Which function does *this == o call?', 'There is no base case.', 'Compare x and y directly.'],
    diag: ['return *this == o;', 'w', 'all paths through this function will call itself [-Winfinite-recursion]', undefined, 'Runtime: Segmentation fault (stack overflow).'],
    tags: ['operators', 'recursion']
  }),
  cpp({
    id: 'cpp-x34', t: 'pop() Returns Nothing', z: 'rf', d: 'E', cat: 'syntax',
    desc: 'Reading and removing the top of a stack in one call does not compile.',
    code: r`
#include <iostream>
#include <stack>

int main() {
    std::stack<int> s;
    s.push(4);
    s.push(9);
    int top = s.top();
    s.pop();
    std::cout << top << " " << s.size() << "\n";
    return 0;
}`,
    bug: ['    int top = s.top();\n    s.pop();', '    int top = s.pop();'],
    out: '9 1',
    why: '`std::stack::pop` returns void; reading and removing are separate steps. Read with `top()`, then call `pop()`.',
    hints: ['What does pop() return?', 'top() reads, pop() removes.', 'Call top() first, then pop().'],
    diag: ['int top = s.pop();', 'e', 'void value not ignored as it ought to be'],
    tags: ['stack', 'stl']
  }),
  cpp({
    id: 'cpp-x35', t: 'Erasing From a Map While Walking It', z: 'rf', d: 'H', cat: 'runtime',
    desc: 'Removing defeated monsters from a map crashes: the loop increments an erased iterator.',
    code: r`
#include <iostream>
#include <map>
#include <string>

int main() {
    std::map<std::string, int> hp = {{"bat", 0}, {"orc", 5}, {"rat", 0}};
    for (auto it = hp.begin(); it != hp.end();) {
        if (it->second == 0) it = hp.erase(it);
        else ++it;
    }
    std::cout << hp.size() << "\n";
    return 0;
}`,
    bug: ['    for (auto it = hp.begin(); it != hp.end();) {\n        if (it->second == 0) it = hp.erase(it);\n        else ++it;\n    }', '    for (auto it = hp.begin(); it != hp.end(); ++it) {\n        if (it->second == 0) hp.erase(it);\n    }'],
    out: '1',
    why: '`erase` invalidates the erased iterator, so `++it` afterwards is undefined behavior. `erase` returns the next valid iterator: use it, and only increment when nothing was erased.',
    hints: ['What happens to it after erase(it)?', 'erase returns the next iterator.', 'it = hp.erase(it), else ++it.'],
    diag: ['hp.erase(it);', 'r', 'AddressSanitizer: heap-use-after-free READ\n++it advances an iterator whose node was erased at {loc}.'],
    tags: ['iterators', 'map']
  }),
  cpp({
    id: 'cpp-x36', t: 'optional Without a Value', z: 'rf', d: 'M', cat: 'runtime',
    desc: 'Looking up an unknown player throws instead of falling back to level 1.',
    code: r`
#include <iostream>
#include <optional>
#include <string>

std::optional<int> findLevel(const std::string &name) {
    if (name == "nova") return 7;
    return std::nullopt;
}

int main() {
    std::cout << findLevel("zed").value_or(1) << "\n";
    return 0;
}`,
    bug: ['findLevel("zed").value_or(1)', 'findLevel("zed").value()'],
    out: '1',
    why: '`value()` throws std::bad_optional_access when the optional is empty. `value_or(fallback)` returns the fallback instead.',
    hints: ['Does findLevel("zed") hold a value?', 'value() throws when empty.', 'Use value_or(1).'],
    diag: ['.value()', 'r', "terminate called after throwing an instance of 'std::bad_optional_access'\n  what():  bad optional access\nAborted (core dumped)"],
    tags: ['optional', 'exceptions']
  }),
  cpp({
    id: 'cpp-x37', t: 'Writing to v[0] of an Empty Vector', z: 'rf', d: 'E', cat: 'runtime',
    desc: 'The first score is written with `scores[0] = 50` into an empty vector.',
    code: r`
#include <iostream>
#include <vector>

int main() {
    std::vector<int> scores;
    scores.push_back(50);
    std::cout << scores[0] << "\n";
    return 0;
}`,
    bug: ['scores.push_back(50);', 'scores[0] = 50;'],
    out: '50',
    why: '`operator[]` never adds elements; on an empty vector index 0 does not exist. `push_back` appends a new element.',
    hints: ['How many elements does scores have?', 'operator[] does not grow the vector.', 'Use push_back.'],
    diag: ['scores[0] = 50;', 'r', 'Segmentation fault (core dumped)\nThe vector has no storage yet, so scores[0] writes through a null data pointer ({loc}).'],
    tags: ['vector']
  }),
  cpp({
    id: 'cpp-x38', t: 'stoi of an Empty Field', z: 'rf', d: 'M', cat: 'runtime',
    desc: 'Parsing an empty CSV field throws std::invalid_argument.',
    code: r`
#include <iostream>
#include <string>

int main() {
    std::string field = "";
    int n = field.empty() ? 0 : std::stoi(field);
    std::cout << n << "\n";
    return 0;
}`,
    bug: ['int n = field.empty() ? 0 : std::stoi(field);', 'int n = std::stoi(field);'],
    out: '0',
    why: '`std::stoi` throws std::invalid_argument when no digits can be parsed, and an empty string has none. Check for the empty field first.',
    hints: ['What can stoi parse from ""?', 'It throws instead of returning 0.', 'Handle the empty case before calling stoi.'],
    diag: ['int n = std::stoi(field);', 'r', "terminate called after throwing an instance of 'std::invalid_argument'\n  what():  stoi\nAborted (core dumped)"],
    tags: ['parsing', 'exceptions']
  }),

  // ======================= Memory Graveyard =======================
  cpp({
    id: 'cpp-x39', t: 'Enemies That Are Never Deleted', z: 'mg', d: 'M', cat: 'memory',
    desc: 'Every wave allocates an enemy with `new` and nothing ever deletes it.',
    code: r`
#include <iostream>
#include <memory>

struct Enemy {
    int hp = 30;
};

int main() {
    for (int wave = 0; wave < 3; wave++) {
        auto e = std::make_unique<Enemy>();
        std::cout << e->hp << " ";
    }
    std::cout << "\n";
    return 0;
}`,
    bug: ['auto e = std::make_unique<Enemy>();', 'Enemy *e = new Enemy();'],
    out: '30 30 30',
    why: 'A raw pointer from `new` is not freed when it goes out of scope. `std::make_unique` returns an owner that deletes the Enemy at the end of each iteration.',
    hints: ['Who deletes the Enemy?', 'Raw pointers do not own anything.', 'Use std::make_unique<Enemy>().'],
    diag: ['Enemy *e = new Enemy();', 'x', 'LeakSanitizer: detected memory leaks\nDirect leak of 12 byte(s) in 3 object(s) allocated from main ({loc}).'],
    tags: ['leak', 'unique_ptr']
  }),
  cpp({
    id: 'cpp-x40', t: 'Lambda Holding a Dead Reference', z: 'mg', d: 'H', cat: 'memory',
    desc: 'The returned counter lambda captures a local by reference, and that local dies when the function returns.',
    code: r`
#include <iostream>
#include <functional>

std::function<int()> makeCounter() {
    int start = 10;
    return [start]() { return start + 1; };
}

int main() {
    auto f = makeCounter();
    std::cout << f() << "\n";
    return 0;
}`,
    bug: ['[start]()', '[&start]()'],
    out: '11',
    why: 'Capturing by reference stores the address of `start`, which is destroyed when makeCounter returns. A lambda that outlives its scope must capture by value.',
    hints: ['How long does start live?', 'The lambda is called after makeCounter returned.', 'Capture start by value.'],
    diag: ['[&start]()', 'r', 'AddressSanitizer: stack-use-after-return READ of size 4\nThe lambda reads start after makeCounter returned ({loc}).'],
    tags: ['lambda', 'dangling']
  }),
  cpp({
    id: 'cpp-x41', t: 'Addresses of a Copy', z: 'mg', d: 'M', cat: 'memory',
    desc: 'Pointers collected in a range-for point at the loop variable, not into the vector.',
    code: r`
#include <iostream>
#include <vector>

int main() {
    std::vector<int> hp = {10, 20, 30};
    std::vector<int *> refs;
    for (int &x : hp) refs.push_back(&x);
    *refs[0] = 99;
    std::cout << hp[0] << "\n";
    return 0;
}`,
    bug: ['for (int &x : hp)', 'for (int x : hp)'],
    out: '99',
    why: '`for (int x : hp)` copies each element into a loop variable, so `&x` is the address of that short-lived copy. Bind by reference to get addresses inside the vector.',
    hints: ['What is x in each iteration?', 'A by-value loop variable is a copy.', 'Use int &x.'],
    diag: ['for (int x : hp)', 'x', 'Expected output: 99\nActual output:   10\nEvery pointer refers to the loop variable, which no longer exists ({loc}).'],
    tags: ['references', 'dangling']
  }),
  cpp({
    id: 'cpp-x42', t: 'Two Owners for One Pointer', z: 'mg', d: 'H', cat: 'memory',
    desc: 'Two shared_ptrs are built from the same raw pointer and both delete it.',
    code: r`
#include <iostream>
#include <memory>

int main() {
    auto a = std::make_shared<int>(5);
    std::shared_ptr<int> b = a;
    std::cout << *b << " " << a.use_count() << "\n";
    return 0;
}`,
    bug: ['    auto a = std::make_shared<int>(5);\n    std::shared_ptr<int> b = a;', '    int *raw = new int(5);\n    std::shared_ptr<int> a(raw);\n    std::shared_ptr<int> b(raw);'],
    out: '5 2',
    why: 'Each shared_ptr built from a raw pointer starts its own reference count, so both think they are the only owner and both delete the int. Copy the shared_ptr to share one count.',
    hints: ['How many control blocks exist?', 'use_count() prints 1, not 2.', 'Create one shared_ptr and copy it.'],
    diag: ['std::shared_ptr<int> b(raw);', 'r', 'free(): double free detected in tcache 2\nAborted (core dumped)\na and b each have their own count and each delete raw ({loc}).'],
    tags: ['shared_ptr', 'double-free']
  }),
  cpp({
    id: 'cpp-x43', t: 'unique_ptr for an Array', z: 'mg', d: 'M', cat: 'memory',
    desc: 'An array from `new int[4]` is owned by `unique_ptr<int>`, which frees it with the wrong delete.',
    code: r`
#include <iostream>
#include <memory>

int main() {
    std::unique_ptr<int[]> grid(new int[4]{1, 2, 3, 4});
    std::cout << grid[3] << "\n";
    return 0;
}`,
    bug: [['std::unique_ptr<int[]> grid', 'std::unique_ptr<int> grid'], ['grid[3]', 'grid.get()[3]']],
    out: '4',
    why: '`unique_ptr<int>` calls `delete`, but memory from `new[]` must be released with `delete[]`. `unique_ptr<int[]>` uses `delete[]` and also provides operator[].',
    hints: ['Which delete does unique_ptr<int> use?', 'new[] needs delete[].', 'Use std::unique_ptr<int[]>.'],
    diag: ['std::unique_ptr<int> grid', 'r', 'AddressSanitizer: alloc-dealloc-mismatch (operator new [] vs operator delete) at the end of main ({loc}).'],
    tags: ['unique_ptr', 'arrays']
  }),
  cpp({
    id: 'cpp-x44', t: 'reserve Is Not resize', z: 'mg', d: 'M', cat: 'memory',
    desc: 'After filling three slots the vector still reports size 0.',
    code: r`
#include <iostream>
#include <vector>

int main() {
    std::vector<int> v;
    v.resize(3);
    for (int i = 0; i < 3; i++) v[i] = i + 1;
    std::cout << v.size() << "\n";
    return 0;
}`,
    bug: ['v.resize(3);', 'v.reserve(3);'],
    out: '3',
    why: '`reserve` only allocates capacity; the vector still has no elements, so `v[i]` writes outside its size. `resize` creates the elements.',
    hints: ['What is the size after reserve(3)?', 'Capacity is not size.', 'Use resize(3).'],
    diag: ['v[i] = i + 1', 'x', 'Expected output: 3\nActual output:   0\nreserve does not create elements, so v[i] writes past the size (undefined behavior) ({loc}).'],
    tags: ['vector', 'capacity']
  }),
  cpp({
    id: 'cpp-x45', t: 'Pointer Into a Temporary String', z: 'mg', d: 'H', cat: 'memory',
    desc: '`c_str()` of a temporary concatenation is kept after the temporary is destroyed.',
    code: r`
#include <iostream>
#include <string>

int main() {
    std::string first = "Bug", last = "Hunter";
    std::string full = first + " " + last;
    const char *name = full.c_str();
    std::cout << name << "\n";
    return 0;
}`,
    bug: ['    std::string full = first + " " + last;\n    const char *name = full.c_str();', '    const char *name = (first + " " + last).c_str();'],
    out: 'Bug Hunter',
    why: 'The result of `first + " " + last` is a temporary that is destroyed at the end of the full expression, taking its buffer with it. Store the string in a named variable that outlives the pointer.',
    hints: ['When is the temporary string destroyed?', 'c_str() points into its buffer.', 'Keep the string in a variable.'],
    diag: ['std::cout << name', 'r', 'AddressSanitizer: stack-use-after-scope READ\nThe temporary string died at the end of the previous line, so name dangles ({loc}).'],
    tags: ['dangling', 'strings']
  }),
  cpp({
    id: 'cpp-x46', t: 'weak_ptr Used Without Checking', z: 'mg', d: 'M', cat: 'memory',
    desc: 'The watcher dereferences `lock()` after the target is gone.',
    code: r`
#include <iostream>
#include <memory>

int main() {
    std::weak_ptr<int> watcher;
    {
        auto target = std::make_shared<int>(42);
        watcher = target;
    }
    if (auto t = watcher.lock()) {
        std::cout << *t << "\n";
    } else {
        std::cout << "target gone\n";
    }
    return 0;
}`,
    bug: ['    if (auto t = watcher.lock()) {\n        std::cout << *t << "\\n";\n    } else {\n        std::cout << "target gone\\n";\n    }', '    std::cout << *watcher.lock() << "\\n";'],
    out: 'target gone',
    why: 'A weak_ptr does not keep its object alive. `lock()` returns an empty shared_ptr once the object is destroyed, so check it before dereferencing.',
    hints: ['Is target still alive after the inner block?', 'lock() can return null.', 'Test the result of lock().'],
    diag: ['*watcher.lock()', 'r', 'Segmentation fault (core dumped)\nlock() returned an empty shared_ptr and it was dereferenced at {loc}.'],
    tags: ['weak_ptr']
  }),
  cpp({
    id: 'cpp-x47', t: 'Move Constructor Leaves Two Owners', z: 'mg', d: 'H', cat: 'memory',
    desc: 'After moving a Buffer, both objects still point at the same array and both delete it.',
    code: r`
#include <iostream>
#include <utility>

class Buffer {
    int *data;
public:
    Buffer() : data(new int[8]()) {}
    Buffer(Buffer &&other) noexcept : data(other.data) { other.data = nullptr; }
    Buffer(const Buffer &) = delete;
    Buffer &operator=(const Buffer &) = delete;
    ~Buffer() { delete[] data; }
    bool empty() const { return data == nullptr; }
};

int main() {
    Buffer a;
    Buffer b(std::move(a));
    std::cout << std::boolalpha << a.empty() << " " << b.empty() << "\n";
    return 0;
}`,
    bug: [' : data(other.data) { other.data = nullptr; }', ' : data(other.data) {}'],
    out: 'true false',
    why: 'A move constructor must leave the source in a safe empty state. If `other.data` is not set to nullptr, both destructors delete the same array.',
    hints: ['What does a still point at after the move?', 'Both destructors run.', 'Null out other.data.'],
    diag: ['data(other.data) {}', 'r', 'free(): double free detected in tcache 2\nAborted (core dumped)\na and b both delete[] the same array ({loc}).'],
    tags: ['move-semantics', 'rule-of-five']
  }),
  cpp({
    id: 'cpp-x48', t: 'Self-Assignment Deletes the Source', z: 'mg', d: 'H', cat: 'memory',
    desc: '`n = n` (through an alias) frees the text and then copies from the freed buffer.',
    code: r`
#include <iostream>
#include <cstring>

class Name {
    char *text;
public:
    explicit Name(const char *s) : text(new char[std::strlen(s) + 1]) { std::strcpy(text, s); }
    Name(const Name &) = delete;
    Name &operator=(const Name &other) {
        if (this == &other) return *this;
        delete[] text;
        text = new char[std::strlen(other.text) + 1];
        std::strcpy(text, other.text);
        return *this;
    }
    ~Name() { delete[] text; }
    const char *get() const { return text; }
};

int main() {
    Name n("nova");
    Name &alias = n;
    n = alias;
    std::cout << n.get() << "\n";
    return 0;
}`,
    bug: ['        if (this == &other) return *this;\n', ''],
    out: 'nova',
    why: 'When an object is assigned to itself, `other.text` IS `text`, so `delete[] text` destroys the source before it is copied. Return early on self-assignment (or copy before deleting).',
    hints: ['What is other when you write n = n?', 'delete[] text also deletes other.text.', 'Check this == &other first.'],
    diag: ['std::strlen(other.text)', 'r', 'AddressSanitizer: heap-use-after-free READ of size 1\nother.text was deleted on the line before ({loc}).'],
    tags: ['self-assignment', 'rule-of-three']
  }),
  cpp({
    id: 'cpp-x49', t: 'Vector of Raw Pointers Never Freed', z: 'mg', d: 'M', cat: 'memory',
    desc: 'Four bullets are created with `new`, and clearing the vector does not delete them.',
    code: r`
#include <iostream>
#include <vector>

struct Bullet {
    int damage = 5;
};

int main() {
    std::vector<Bullet *> bullets;
    for (int i = 0; i < 4; i++) bullets.push_back(new Bullet());
    int total = 0;
    for (Bullet *b : bullets) total += b->damage;
    std::cout << total << "\n";
    for (Bullet *b : bullets) delete b;
    bullets.clear();
    return 0;
}`,
    bug: ['    for (Bullet *b : bullets) delete b;\n', ''],
    out: '20',
    why: 'A vector of raw pointers only destroys the pointers, not what they point to. Delete each object (or store std::unique_ptr<Bullet>).',
    hints: ['Does clear() delete the Bullets?', 'The vector owns pointers, not objects.', 'Delete each Bullet before clearing.'],
    diag: ['bullets.push_back(new Bullet());', 'x', 'LeakSanitizer: detected memory leaks\nDirect leak of 16 byte(s) in 4 object(s) allocated from main ({loc}).'],
    tags: ['leak', 'ownership']
  }),

  // ======================= Algorithm Arena =======================
  cpp({
    id: 'cpp-x50', t: 'lower_bound Is Not find', z: 'aa', d: 'M', cat: 'dsa',
    desc: '`contains(v, 5)` returns true for a sorted vector that holds no 5.',
    code: r`
#include <iostream>
#include <vector>
#include <algorithm>

bool contains(const std::vector<int> &v, int x) {
    auto it = std::lower_bound(v.begin(), v.end(), x);
    return it != v.end() && *it == x;
}

int main() {
    std::vector<int> v = {2, 4, 6, 8};
    std::cout << std::boolalpha << contains(v, 5) << " " << contains(v, 6) << "\n";
    return 0;
}`,
    bug: ['return it != v.end() && *it == x;', 'return it != v.end();'],
    out: 'false true',
    why: '`lower_bound` returns the first element NOT LESS than x, which is where x would go, not proof that x is present. Check that the element found equals x.',
    hints: ['What does lower_bound return for 5?', 'It points at 6.', 'Also compare *it with x.'],
    diag: ['return it != v.end();', 'x', 'Expected output: false true\nActual output:   true true\nlower_bound(5) points at 6 ({loc}).'],
    tags: ['binary-search', 'stl']
  }),
  cpp({
    id: 'cpp-x51', t: 'Dijkstra With a Max-Heap', z: 'aa', d: 'H', cat: 'dsa',
    desc: 'The shortest distance from 0 to 1 is reported as 4, but the path through node 2 costs 2.',
    code: r`
#include <iostream>
#include <vector>
#include <queue>
#include <climits>
#include <functional>

int main() {
    // edges: 0->1 (4), 0->2 (1), 2->1 (1)
    std::vector<std::vector<std::pair<int, int>>> adj(3);
    adj[0] = {{1, 4}, {2, 1}};
    adj[2] = {{1, 1}};
    std::vector<int> dist(3, INT_MAX);
    std::vector<bool> done(3, false);
    std::priority_queue<std::pair<int, int>, std::vector<std::pair<int, int>>, std::greater<>> pq;
    dist[0] = 0;
    pq.push({0, 0});
    while (!pq.empty()) {
        auto [d, u] = pq.top();
        pq.pop();
        if (done[u]) continue;
        done[u] = true;
        for (auto [v, w] : adj[u]) {
            if (!done[v] && d + w < dist[v]) {
                dist[v] = d + w;
                pq.push({dist[v], v});
            }
        }
    }
    std::cout << dist[1] << "\n";
    return 0;
}`,
    bug: ['std::priority_queue<std::pair<int, int>, std::vector<std::pair<int, int>>, std::greater<>> pq;', 'std::priority_queue<std::pair<int, int>> pq;'],
    out: '2',
    why: 'std::priority_queue is a MAX-heap by default, so Dijkstra pops the farthest node first and finalises node 1 at distance 4 before the shorter path is found. Use std::greater to get a min-heap.',
    hints: ['Which pair does pq.top() return by default?', 'Dijkstra needs the smallest distance first.', 'Pass std::greater<> as the comparator.'],
    diag: ['std::priority_queue<std::pair<int, int>> pq;', 'x', 'Expected output: 2\nActual output:   4\nThe max-heap pops (4, 1) before (1, 2) ({loc}).'],
    tags: ['dijkstra', 'priority-queue']
  }),
  cpp({
    id: 'cpp-x52', t: 'BFS Marks Too Late', z: 'aa', d: 'M', cat: 'dsa',
    desc: 'BFS on a diamond-shaped graph visits node 3 twice.',
    code: r`
#include <iostream>
#include <vector>
#include <queue>

int main() {
    std::vector<std::vector<int>> adj = {{1, 2}, {3}, {3}, {}};
    std::vector<bool> seen(4, false);
    std::queue<int> q;
    q.push(0);
    seen[0] = true;
    int visits = 0;
    while (!q.empty()) {
        int u = q.front();
        q.pop();
        visits++;
        for (int v : adj[u]) {
            if (!seen[v]) {
                seen[v] = true;
                q.push(v);
            }
        }
    }
    std::cout << visits << "\n";
    return 0;
}`,
    bug: [
      ['    q.push(0);\n    seen[0] = true;', '    q.push(0);'],
      ['        q.pop();\n        visits++;', '        q.pop();\n        seen[u] = true;\n        visits++;'],
      ['            if (!seen[v]) {\n                seen[v] = true;\n                q.push(v);\n            }', '            if (!seen[v]) q.push(v);']
    ],
    out: '4',
    why: 'If a node is marked only when it is dequeued, it can be enqueued again by another neighbour while it waits in the queue. Mark nodes as seen when you enqueue them.',
    hints: ['How many times is node 3 pushed?', 'Both 1 and 2 see 3 as unseen.', 'Set seen[v] = true when pushing.'],
    diag: ['if (!seen[v]) q.push(v);', 'x', 'Expected output: 4\nActual output:   5\nNode 3 is queued by both 1 and 2 ({loc}).'],
    tags: ['bfs', 'graphs']
  }),
  cpp({
    id: 'cpp-x53', t: 'DFS Around a Cycle', z: 'aa', d: 'M', cat: 'dsa',
    desc: 'A depth-first search over a 3-node cycle crashes with a stack overflow.',
    code: r`
#include <iostream>
#include <vector>

void dfs(const std::vector<std::vector<int>> &adj, int u, std::vector<bool> &seen, int &count) {
    if (seen[u]) return;
    seen[u] = true;
    count++;
    for (int v : adj[u]) dfs(adj, v, seen, count);
}

int main() {
    std::vector<std::vector<int>> adj = {{1}, {2}, {0}};
    std::vector<bool> seen(3, false);
    int count = 0;
    dfs(adj, 0, seen, count);
    std::cout << count << "\n";
    return 0;
}`,
    bug: ['    if (seen[u]) return;\n    seen[u] = true;\n', ''],
    out: '3',
    why: 'In a graph with a cycle, DFS without a visited set goes 0 -> 1 -> 2 -> 0 -> ... forever. Return when a node has already been seen and mark it before recursing.',
    hints: ['What happens after node 2?', 'The edge 2 -> 0 closes a cycle.', 'Track visited nodes.'],
    diag: ['for (int v : adj[u]) dfs(', 'r', 'Segmentation fault (core dumped)\nThe recursion loops around the cycle 0 -> 1 -> 2 -> 0 until the stack overflows ({loc}).'],
    tags: ['dfs', 'graphs']
  }),
  cpp({
    id: 'cpp-x54', t: 'Memo Passed by Value', z: 'aa', d: 'H', cat: 'dsa',
    desc: '`fib(90)` with memoisation never finishes: every call gets its own copy of the memo.',
    code: r`
#include <iostream>
#include <vector>

long long fib(int n, std::vector<long long> &memo) {
    if (n <= 1) return n;
    if (memo[n] != -1) return memo[n];
    return memo[n] = fib(n - 1, memo) + fib(n - 2, memo);
}

int main() {
    std::vector<long long> memo(91, -1);
    std::cout << fib(90, memo) << "\n";
    return 0;
}`,
    bug: ['std::vector<long long> &memo)', 'std::vector<long long> memo)'],
    out: '2880067194370816120',
    why: 'Passing the vector by value copies it into every call, so results stored deeper in the recursion are lost when the call returns and the algorithm is exponential again. Pass the memo by reference.',
    hints: ['Does the caller ever see memo[n] set by a callee?', 'Each call works on its own copy.', 'Take the memo by reference.'],
    diag: ['std::vector<long long> memo)', 'x', 'Timeout: fib(90) did not finish in 10 s.\nEach call copies the memo, so nothing is remembered ({loc}).'],
    tags: ['memoization', 'references']
  }),
  cpp({
    id: 'cpp-x55', t: 'Two Pointers on Unsorted Data', z: 'aa', d: 'M', cat: 'dsa',
    desc: 'Looking for two numbers that sum to 6 in {8, 1, 5, 3} reports false, although 1 + 5 = 6.',
    code: r`
#include <iostream>
#include <vector>
#include <algorithm>

int main() {
    std::vector<int> v = {8, 1, 5, 3};
    std::sort(v.begin(), v.end());
    int lo = 0, hi = (int)v.size() - 1, target = 6;
    bool found = false;
    while (lo < hi) {
        int s = v[lo] + v[hi];
        if (s == target) { found = true; break; }
        if (s < target) lo++;
        else hi--;
    }
    std::cout << std::boolalpha << found << "\n";
    return 0;
}`,
    bug: ['    std::sort(v.begin(), v.end());\n', ''],
    out: 'true',
    why: 'Moving `lo` up or `hi` down only makes the sum bigger or smaller when the array is sorted. On unsorted data the pointers skip the right pair.',
    hints: ['Why does lowering hi make the sum smaller?', 'That only holds for sorted data.', 'Sort first.'],
    diag: ['while (lo < hi)', 'x', 'Expected output: true\nActual output:   false\nThe two-pointer scan assumes v is sorted ({loc}).'],
    tags: ['two-pointers']
  }),
  cpp({
    id: 'cpp-x56', t: 'Sliding Window Drops the Wrong Element', z: 'aa', d: 'M', cat: 'dsa',
    desc: 'The best sum of 2 consecutive values in {1, 4, 2, 9, 3} is reported as 10 instead of 12.',
    code: r`
#include <iostream>
#include <vector>
#include <algorithm>

int main() {
    std::vector<int> v = {1, 4, 2, 9, 3};
    int k = 2, sum = 0, best = 0;
    for (int i = 0; i < (int)v.size(); i++) {
        sum += v[i];
        if (i >= k) sum -= v[i - k];
        if (i >= k - 1) best = std::max(best, sum);
    }
    std::cout << best << "\n";
    return 0;
}`,
    bug: ['sum -= v[i - k];', 'sum -= v[i - k + 1];'],
    out: '12',
    why: 'When v[i] enters a window of size k, the element that leaves is v[i - k]. Subtracting v[i - k + 1] removes an element that is still in the window.',
    hints: ['Which element leaves the window when i = 2?', 'The window is v[i-k+1..i].', 'Subtract v[i - k].'],
    diag: ['sum -= v[i - k + 1];', 'x', 'Expected output: 12\nActual output:   10\nThe wrong element leaves the window ({loc}).'],
    tags: ['sliding-window']
  }),
  cpp({
    id: 'cpp-x57', t: 'Total That Wraps', z: 'aa', d: 'M', cat: 'dsa',
    desc: 'Summing three values of 2 billion prints 1705032704.',
    code: r`
#include <iostream>
#include <vector>

int main() {
    std::vector<int> v(3, 2000000000);
    long long total = 0;
    for (int x : v) total += x;
    std::cout << total << "\n";
    return 0;
}`,
    bug: ['long long total = 0;', 'int total = 0;'],
    out: '6000000000',
    why: 'Each value fits in an int, but the running sum does not (INT_MAX is about 2.1 billion). Accumulate in a 64-bit type.',
    hints: ['What is INT_MAX?', 'The second addition already overflows.', 'Use long long for the total.'],
    diag: ['int total = 0;', 'x', 'Expected output: 6000000000\nActual output:   1705032704\nThe int total overflows ({loc}).'],
    tags: ['overflow']
  }),
  cpp({
    id: 'cpp-x58', t: 'next_permutation From the Middle', z: 'aa', d: 'M', cat: 'dsa',
    desc: 'Counting all orderings of "cab" gives 2 instead of 6.',
    code: r`
#include <iostream>
#include <string>
#include <algorithm>

int main() {
    std::string s = "cab";
    std::sort(s.begin(), s.end());
    int count = 0;
    do {
        count++;
    } while (std::next_permutation(s.begin(), s.end()));
    std::cout << count << "\n";
    return 0;
}`,
    bug: ['    std::sort(s.begin(), s.end());\n', ''],
    out: '6',
    why: '`next_permutation` steps to the next LARGER ordering and returns false after the largest. Starting from "cab" only "cab" and "cba" are left. Sort first to start from the smallest ordering.',
    hints: ['Which permutations come after "cab"?', 'next_permutation stops at the largest ordering.', 'Sort the string first.'],
    diag: ['do {', 'x', 'Expected output: 6\nActual output:   2\nThe loop starts in the middle of the permutation order ({loc}).'],
    tags: ['permutations', 'stl']
  }),
  cpp({
    id: 'cpp-x59', t: 'Knapsack Reuses an Item', z: 'aa', d: 'H', cat: 'dsa',
    desc: 'The 0/1 knapsack answer is 6, which needs the same item twice.',
    code: r`
#include <iostream>
#include <vector>
#include <algorithm>

int main() {
    std::vector<int> weight = {2, 3}, value = {3, 4};
    int cap = 4;
    std::vector<int> dp(cap + 1, 0);
    for (size_t i = 0; i < weight.size(); i++) {
        for (int c = cap; c >= weight[i]; c--) {
            dp[c] = std::max(dp[c], dp[c - weight[i]] + value[i]);
        }
    }
    std::cout << dp[cap] << "\n";
    return 0;
}`,
    bug: ['for (int c = cap; c >= weight[i]; c--)', 'for (int c = weight[i]; c <= cap; c++)'],
    out: '4',
    why: 'In the 1D table, dp[c - w] must still describe the previous item. Going upward, dp[c - w] has already been updated with the current item, so it can be taken again (that is the unbounded knapsack). Iterate capacities downward.',
    hints: ['Which item fills capacity 4 with value 6?', 'Item 0 is used twice.', 'Loop c from cap down to weight[i].'],
    diag: ['c <= cap; c++', 'x', 'Expected output: 4\nActual output:   6\nItem 0 (weight 2, value 3) is taken twice ({loc}).'],
    tags: ['dp', 'knapsack']
  }),
  cpp({
    id: 'cpp-x60', t: 'findRoot Never Climbs', z: 'aa', d: 'H', cat: 'dsa',
    desc: 'Union-find lookup crashes with a stack overflow: it recurses on the same node.',
    code: r`
#include <iostream>
#include <vector>

int findRoot(std::vector<int> &parent, int x) {
    if (parent[x] == x) return x;
    return parent[x] = findRoot(parent, parent[x]);
}

int main() {
    std::vector<int> parent = {0, 0, 1, 3};
    std::cout << findRoot(parent, 2) << " " << findRoot(parent, 3) << "\n";
    return 0;
}`,
    bug: ['return parent[x] = findRoot(parent, parent[x]);', 'return parent[x] = findRoot(parent, x);'],
    out: '0 3',
    why: 'The recursion has to move up the tree: findRoot(parent[x]). Calling findRoot(x) again makes no progress and recurses forever.',
    hints: ['Does the argument change between calls?', 'The next step is the parent.', 'Recurse on parent[x].'],
    diag: ['findRoot(parent, x);', 'r', 'Segmentation fault (core dumped)\nfindRoot(2) calls findRoot(2) again until the stack overflows ({loc}).'],
    tags: ['union-find', 'recursion']
  }),
  cpp({
    id: 'cpp-x61', t: 'Sieve Strides by Two', z: 'aa', d: 'M', cat: 'dsa',
    desc: 'The sieve finds 4 primes up to 30 instead of 10.',
    code: r`
#include <iostream>
#include <vector>

int main() {
    int n = 30;
    std::vector<bool> composite(n + 1, false);
    int primes = 0;
    for (int i = 2; i <= n; i++) {
        if (composite[i]) continue;
        primes++;
        for (int j = i * i; j <= n; j += i) composite[j] = true;
    }
    std::cout << primes << "\n";
    return 0;
}`,
    bug: ['j += i)', 'j += 2)'],
    out: '10',
    why: 'The multiples of i are i*i, i*i + i, i*i + 2i, ... Stepping by 2 marks every other number from i*i, so for i = 3 the primes 11, 13, 17, 19, 23 and 29 are crossed out.',
    hints: ['Which numbers does i = 3 cross out?', '11 is marked composite.', 'Step by i.'],
    diag: ['j += 2)', 'x', 'Expected output: 10\nActual output:   4\nFrom 9 upward, every odd number is crossed out ({loc}).'],
    tags: ['sieve', 'primes']
  }),
  cpp({
    id: 'cpp-x62', t: 'Palindrome Built From the Front', z: 'aa', d: 'E', cat: 'dsa',
    desc: '"bug" is reported as a palindrome: the "reversed" copy is not reversed.',
    code: r`
#include <iostream>
#include <string>

bool isPalindrome(const std::string &s) {
    std::string r(s.rbegin(), s.rend());
    return r == s;
}

int main() {
    std::cout << std::boolalpha << isPalindrome("racecar") << " " << isPalindrome("bug") << "\n";
    return 0;
}`,
    bug: ['std::string r(s.rbegin(), s.rend());', 'std::string r(s.begin(), s.end());'],
    out: 'true false',
    why: 'Constructing from `begin(), end()` copies the string in its original order, so it always equals itself. Reverse iterators (`rbegin()`, `rend()`) build the reversed copy.',
    hints: ['Is r actually reversed?', 'begin/end walk forwards.', 'Use rbegin() and rend().'],
    diag: ['std::string r(s.begin(), s.end());', 'x', 'Expected output: true false\nActual output:   true true\nr is an exact copy of s ({loc}).'],
    tags: ['strings', 'iterators']
  }),
  cpp({
    id: 'cpp-x63', t: 'Topological Queue Starts Full', z: 'aa', d: 'H', cat: 'dsa',
    desc: 'The topological order prints 0 1 2 1 2: every node was queued at the start.',
    code: r`
#include <iostream>
#include <vector>
#include <queue>

int main() {
    // edges: 0->1, 0->2, 1->2
    std::vector<std::vector<int>> adj = {{1, 2}, {2}, {}};
    std::vector<int> indeg(3, 0);
    for (const auto &edges : adj)
        for (int v : edges) indeg[v]++;
    std::queue<int> q;
    for (int u = 0; u < 3; u++)
        if (indeg[u] == 0) q.push(u);
    std::vector<int> order;
    while (!q.empty()) {
        int u = q.front();
        q.pop();
        order.push_back(u);
        for (int v : adj[u])
            if (--indeg[v] == 0) q.push(v);
    }
    for (int u : order) std::cout << u << " ";
    std::cout << "\n";
    return 0;
}`,
    bug: ['        if (indeg[u] == 0) q.push(u);', '        q.push(u);'],
    out: '0 1 2',
    why: 'Kahn\'s algorithm starts only with nodes that have no incoming edges; the others are queued when their last prerequisite is removed. Queuing everything up front emits nodes before their prerequisites, and again later.',
    hints: ['Which nodes have indegree 0?', 'Nodes 1 and 2 are queued twice.', 'Start with indeg[u] == 0 only.'],
    diag: ['        q.push(u);', 'x', 'Expected output: 0 1 2\nActual output:   0 1 2 1 2\nNodes with prerequisites were queued at the start ({loc}).'],
    tags: ['topological-sort', 'graphs']
  }),

  // ======================= Kernel Fortress =======================
  cpp({
    id: 'cpp-x64', t: 'Counter Without an Atomic', z: 'kf', d: 'H', cat: 'concurrency',
    desc: 'Two threads each add 100000 hits, but the total is lower and changes between runs.',
    code: r`
#include <iostream>
#include <atomic>
#include <thread>

int main() {
    std::atomic<int> hits{0};
    auto work = [&hits]() {
        for (int i = 0; i < 100000; i++) hits++;
    };
    std::thread a(work), b(work);
    a.join();
    b.join();
    std::cout << hits << "\n";
    return 0;
}`,
    bug: ['std::atomic<int> hits{0};', 'int hits = 0;'],
    out: '200000',
    why: '`hits++` on a plain int is a read, an add and a write, and two threads interleave them, losing updates (a data race, undefined behavior). std::atomic<int> makes each increment indivisible.',
    hints: ['Is ++ a single step on the CPU?', 'Two threads can read the same old value.', 'Use std::atomic<int>.'],
    diag: ['int hits = 0;', 'x', 'Run 1: 137204\nRun 2: 151883\nExpected 200000: concurrent ++ on a plain int loses updates ({loc}).'],
    tags: ['threads', 'atomic']
  }),
  cpp({
    id: 'cpp-x65', t: 'Thread Destroyed While Joinable', z: 'kf', d: 'H', cat: 'concurrency',
    desc: 'The program aborts at the end of main: the worker thread was never joined.',
    code: r`
#include <iostream>
#include <thread>

int main() {
    int result = 0;
    std::thread worker([&result]() { result = 7; });
    worker.join();
    std::cout << result << "\n";
    return 0;
}`,
    bug: ['    worker.join();\n', ''],
    out: '7',
    why: 'Destroying a std::thread that is still joinable calls std::terminate. Joining also guarantees `result` has been written before it is read.',
    hints: ['What does ~thread() do if the thread is joinable?', 'result may also be read too early.', 'Call worker.join() before printing.'],
    diag: ['std::cout << result', 'r', 'terminate called without an active exception\nAborted (core dumped)\nworker is still joinable when it is destroyed at the end of main.'],
    tags: ['threads', 'join']
  }),
  cpp({
    id: 'cpp-x66', t: 'Threads Share the Loop Variable', z: 'kf', d: 'H', cat: 'concurrency',
    desc: 'Each thread should mark its own slot, but they capture `i` by reference.',
    code: r`
#include <iostream>
#include <vector>
#include <thread>
#include <mutex>

int main() {
    std::vector<std::thread> pool;
    std::vector<int> seen(3, 0);
    std::mutex m;
    for (int i = 0; i < 3; i++) {
        pool.emplace_back([i, &seen, &m]() {
            std::lock_guard<std::mutex> lock(m);
            seen[i]++;
        });
    }
    for (auto &t : pool) t.join();
    std::cout << seen[0] << seen[1] << seen[2] << "\n";
    return 0;
}`,
    bug: ['[i, &seen, &m]', '[&i, &seen, &m]'],
    out: '111',
    why: 'Capturing `i` by reference means every thread reads the shared loop variable whenever it runs, by which time it may be 1, 2, 3 or already out of scope. Capture i by value so each thread keeps its own index.',
    hints: ['When does each thread read i?', 'The loop keeps changing i.', 'Capture i by value.'],
    diag: ['[&i, &seen, &m]', 'x', 'Run 1: 021\nRun 2: 003 (seen[3] written out of bounds)\nThreads read the loop variable after it has moved on ({loc}).'],
    tags: ['threads', 'lambda']
  }),
  cpp({
    id: 'cpp-x67', t: 'Two Locks, Opposite Order', z: 'kf', d: 'H', cat: 'concurrency',
    desc: 'Transfers in both directions sometimes freeze the program: each thread holds one lock and waits for the other.',
    code: r`
#include <iostream>
#include <thread>
#include <mutex>

std::mutex accountA, accountB;
int balanceA = 100, balanceB = 100;

void moveAtoB(int amount) {
    std::scoped_lock lock(accountA, accountB);
    balanceA -= amount;
    balanceB += amount;
}

void moveBtoA(int amount) {
    std::scoped_lock lock(accountB, accountA);
    balanceB -= amount;
    balanceA += amount;
}

int main() {
    std::thread t1([] { for (int i = 0; i < 10000; i++) moveAtoB(1); });
    std::thread t2([] { for (int i = 0; i < 10000; i++) moveBtoA(1); });
    t1.join();
    t2.join();
    std::cout << balanceA + balanceB << "\n";
    return 0;
}`,
    bug: [
      ['    std::scoped_lock lock(accountA, accountB);', '    std::lock_guard<std::mutex> first(accountA);\n    std::lock_guard<std::mutex> second(accountB);'],
      ['    std::scoped_lock lock(accountB, accountA);', '    std::lock_guard<std::mutex> first(accountB);\n    std::lock_guard<std::mutex> second(accountA);']
    ],
    out: '200',
    why: 't1 locks A then B while t2 locks B then A. If each takes its first lock at the same moment, both wait forever. std::scoped_lock locks several mutexes with a deadlock-avoidance algorithm, whatever order they are listed in.',
    hints: ['Which locks does each thread hold while waiting?', 'Opposite acquisition order can deadlock.', 'Lock both at once with std::scoped_lock.'],
    diag: ['std::lock_guard<std::mutex> second(accountA);', 'x', 'Timeout: t1 holds accountA and waits for accountB, t2 holds accountB and waits for accountA ({loc}).'],
    tags: ['deadlock', 'mutex']
  }),
  cpp({
    id: 'cpp-x68', t: 'Waiting Without a Predicate', z: 'kf', d: 'H', cat: 'concurrency',
    desc: 'Main sometimes waits forever: if the producer notifies first, the notification is lost.',
    code: r`
#include <iostream>
#include <thread>
#include <mutex>
#include <condition_variable>

std::mutex m;
std::condition_variable cv;
bool ready = false;

int main() {
    std::thread producer([] {
        {
            std::lock_guard<std::mutex> lock(m);
            ready = true;
        }
        cv.notify_one();
    });
    {
        std::unique_lock<std::mutex> lock(m);
        cv.wait(lock, [] { return ready; });
    }
    producer.join();
    std::cout << "ready\n";
    return 0;
}`,
    bug: ['cv.wait(lock, [] { return ready; });', 'cv.wait(lock);'],
    out: 'ready',
    why: 'A notification is not stored: if notify_one runs before main starts waiting, plain `wait` blocks forever. Waits can also wake spuriously. The predicate overload checks `ready` before sleeping and after every wake-up.',
    hints: ['What if the producer finishes before main waits?', 'Notifications are not queued.', 'Wait with a predicate on ready.'],
    diag: ['cv.wait(lock);', 'x', 'Timeout: the producer notified before main called wait, so main sleeps forever ({loc}).'],
    tags: ['condition-variable', 'threads']
  })
];
