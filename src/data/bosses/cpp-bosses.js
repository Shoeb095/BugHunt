// cpp-bosses.js — five C++ boss encounters (9 bugs each). See boss-builder.js for how the buggy program is derived.
// Note: no C++ compiler is available in the project's test environment, so these are checked structurally
// (every patch applies exactly once, bug counts, verifier accept/reject) and reviewed by hand, not executed.
import { defineBoss } from '../boss-builder.js';

export const cppBosses = [
  // ---------------------------------------------------------------------------------------------------------
  defineBoss({
    id: 'boss-cpp-iterators',
    name: 'The Iterator Siren',
    title: 'Singer of Invalidated Positions',
    zone: 'Template Tundra',
    icon: 'list-ordered',
    language: 'cpp',
    difficulty: 'Brutal',
    subtitle: 'Erase idioms, dangling references, comparators, reserve vs resize, algorithms and division',
    briefing: 'The Siren sings to std::vector and the iterators follow her off a cliff. Erasing while iterating, returning references to temporaries, comparators that break ties the wrong way, algorithms used without their partner steps. Every function compiles with -Wall and misbehaves at runtime. Nine defects.',
    timeLimitSeconds: 1000,
    xpReward: 1000,
    coinReward: 250,
    correctCode: String.raw`#include <algorithm>
#include <iostream>
#include <string>
#include <vector>

struct Record {
    std::string name;
    int score;
};

std::vector<int> evens_only(std::vector<int> values) {
    for (auto it = values.begin(); it != values.end();) {
        if (*it % 2 != 0) {
            it = values.erase(it);
        } else {
            ++it;
        }
    }
    return values;
}

const Record &best(const std::vector<Record> &records) {
    return *std::max_element(records.begin(), records.end(),
                             [](const Record &a, const Record &b) { return a.score < b.score; });
}

std::vector<int> prefix_sums(const std::vector<int> &v) {
    std::vector<int> out;
    out.reserve(v.size());
    int running = 0;
    for (size_t i = 0; i < v.size(); ++i) {
        running += v[i];
        out.push_back(running);
    }
    return out;
}

int count_distinct(const std::vector<int> &v) {
    std::vector<int> copy(v);
    std::sort(copy.begin(), copy.end());
    copy.erase(std::unique(copy.begin(), copy.end()), copy.end());
    return static_cast<int>(copy.size());
}

void double_all(std::vector<int> &v) {
    for (int &x : v) x *= 2;
}

double average(const std::vector<int> &v) {
    if (v.empty()) return 0.0;
    long long total = 0;
    for (int x : v) total += x;
    return static_cast<double>(total) / v.size();
}

void remove_below(std::vector<Record> &records, int threshold) {
    records.erase(std::remove_if(records.begin(), records.end(),
                                 [threshold](const Record &r) { return r.score < threshold; }),
                  records.end());
}

int main() {
    std::vector<Record> records = {{"ana", 90}, {"bo", 90}, {"cy", 40}, {"di", 55}};
    std::vector<int> nums = {3, 1, 3, 4, 8, 7};
    double_all(nums);
    std::cout << evens_only(nums).size() << " " << best(records).name << " "
              << prefix_sums(nums).back() << " " << count_distinct(nums) << " "
              << average(nums) << "\n";
    remove_below(records, 50);
    std::cout << records.size() << "\n";
    return 0;
}
`,
    patches: [
      {
        name: 'Erase result is discarded',
        find: 'it = values.erase(it);',
        replace: 'values.erase(it);',
        symptom: 'evens_only({1, 2, 3, 4, 5}) -> expected {2, 4}, got a crash or skipped elements (AddressSanitizer: heap-use-after-free on the erased iterator)',
        why: 'erase invalidates the iterator it is given and returns the next valid one. Keep using the returned iterator.'
      },
      {
        name: 'Reference into a by-value copy',
        find: 'const Record &best(const std::vector<Record> &records) {',
        replace: 'const Record &best(const std::vector<Record> records) {',
        symptom: 'reading best(records).name -> AddressSanitizer: heap-use-after-free (reference to a vector copy that is already destroyed)',
        why: 'The parameter is a copy that dies when the function returns, so the returned reference dangles. Take the vector by const reference.'
      },
      {
        name: 'Comparator that prefers later ties',
        find: 'return a.score < b.score; });',
        replace: 'return a.score <= b.score; });',
        symptom: 'best() with ana = 90 and bo = 90 -> expected "ana" (first maximum), got "bo"',
        why: 'max_element needs a strict weak ordering. With <= an equal element is treated as smaller, so every later tie replaces the current maximum.'
      },
      {
        name: 'reserve replaced by resize',
        find: 'out.reserve(v.size());',
        replace: 'out.resize(v.size());',
        symptom: 'prefix_sums({1, 2, 3}) -> expected {1, 3, 6}, got {0, 0, 0, 1, 3, 6}',
        why: 'resize creates that many zero elements, and push_back then appends after them. reserve only allocates capacity.'
      },
      {
        name: 'Loop runs one past the end',
        find: 'for (size_t i = 0; i < v.size(); ++i) {',
        replace: 'for (size_t i = 0; i <= v.size(); ++i) {',
        symptom: 'prefix_sums on any input: AddressSanitizer reports heap-buffer-overflow READ one element past the vector',
        why: 'Valid indexes stop at size() - 1. The loop condition must be i < v.size().'
      },
      {
        name: 'unique without sorting first',
        find: '    std::sort(copy.begin(), copy.end());\n',
        replace: '',
        symptom: 'count_distinct({3, 1, 3}) -> expected 2, got 3',
        why: 'std::unique only collapses ADJACENT duplicates. The range has to be sorted so equal values are neighbours.'
      },
      {
        name: 'Range-for copies each element',
        find: 'for (int &x : v) x *= 2;',
        replace: 'for (int x : v) x *= 2;',
        symptom: 'double_all({1, 2, 3}) -> expected {2, 4, 6}, got {1, 2, 3} (unchanged)',
        why: 'Without the reference, x is a copy of each element, so the multiplication is applied to a temporary.'
      },
      {
        name: 'Average uses integer division',
        find: 'return static_cast<double>(total) / v.size();',
        replace: 'return total / v.size();',
        symptom: 'average({1, 2}) -> expected 1.5, got 1; average({-4, 2}) -> expected -1, got a huge positive number',
        why: 'A long long divided by size_t is an integer (unsigned) division, so the fraction is lost and negative sums wrap. Cast to double first.'
      },
      {
        name: 'remove_if without the end iterator',
        find: '                  records.end());\n}',
        replace: '                  );\n}',
        symptom: 'remove_below(records, 50) with two failing records -> expected both removed, got one removed and one stale element left',
        why: 'remove_if only moves the kept elements forward. The tail must be erased with the range overload erase(newEnd, end()); the single-iterator overload removes one element.'
      }
    ]
  }),

  // ---------------------------------------------------------------------------------------------------------
  defineBoss({
    id: 'boss-cpp-raii',
    name: 'The Destructor Lich',
    title: 'Undead Master of Ownership',
    zone: 'Template Tundra',
    icon: 'skull',
    language: 'cpp',
    difficulty: 'Brutal',
    subtitle: 'Rule of five, delete[] vs delete, shared_ptr cycles, virtual destructors and use-after-move',
    briefing: 'The Lich rises every time an owner fails to let go. A buffer class that frees with the wrong operator, copies that share one block, an assignment that eats itself, a move that forgets to steal, parents and children that keep each other alive forever. Nine defects, all legal C++.',
    timeLimitSeconds: 1100,
    xpReward: 1100,
    coinReward: 270,
    correctCode: String.raw`#include <cstring>
#include <iostream>
#include <memory>
#include <string>
#include <utility>
#include <vector>

class Buffer {
public:
    explicit Buffer(size_t n) : size_(n), data_(new char[n]) {
        std::memset(data_, 0, n);
    }
    Buffer(const Buffer &other) : size_(other.size_), data_(new char[other.size_]) {
        std::memcpy(data_, other.data_, size_);
    }
    Buffer &operator=(const Buffer &other) {
        if (this == &other) return *this;
        char *fresh = new char[other.size_];
        std::memcpy(fresh, other.data_, other.size_);
        delete[] data_;
        data_ = fresh;
        size_ = other.size_;
        return *this;
    }
    Buffer(Buffer &&other) noexcept : size_(other.size_), data_(other.data_) {
        other.size_ = 0;
        other.data_ = nullptr;
    }
    ~Buffer() { delete[] data_; }
    size_t size() const { return size_; }
    char *data() { return data_; }

private:
    size_t size_;
    char *data_;
};

void fill(Buffer &b, char c) {
    std::memset(b.data(), c, b.size());
}

struct Child;

struct Parent {
    std::string name;
    std::vector<std::shared_ptr<Child>> kids;
};

struct Child {
    std::string name;
    std::weak_ptr<Parent> parent;
};

class Shape {
public:
    virtual ~Shape() = default;
    virtual double area() const = 0;
};

class Circle : public Shape {
public:
    explicit Circle(double r) : r_(r), label_(16) {}
    double area() const override { return 3.141592653589793 * r_ * r_; }

private:
    double r_;
    Buffer label_;
};

size_t keep(std::vector<std::string> &sink, std::string s) {
    size_t n = s.size();
    sink.push_back(std::move(s));
    return n;
}

int main() {
    std::vector<Buffer> buffers;
    for (int i = 0; i < 4; ++i) buffers.emplace_back(8);
    fill(buffers[0], 'x');
    Buffer copy = buffers[0];
    Buffer moved = std::move(buffers[1]);
    copy = copy;

    auto parent = std::make_shared<Parent>();
    parent->name = "root";
    auto child = std::make_shared<Child>();
    child->name = "leaf";
    child->parent = parent;
    parent->kids.push_back(child);

    std::unique_ptr<Shape> shape = std::make_unique<Circle>(2.0);
    std::vector<std::string> sink;
    std::cout << copy.size() << " " << moved.size() << " " << shape->area() << " " << keep(sink, "hello") << "\n";
    return 0;
}
`,
    patches: [
      {
        name: 'Copy constructor shares the block',
        find: String.raw`Buffer(const Buffer &other) : size_(other.size_), data_(new char[other.size_]) {
        std::memcpy(data_, other.data_, size_);
    }`,
        replace: String.raw`Buffer(const Buffer &other) : size_(other.size_), data_(other.data_) {}`,
        symptom: 'Buffer b = a; both go out of scope -> AddressSanitizer: attempting double-free; writing through b also changes a',
        why: 'Copying the pointer makes two owners of one allocation. A copy constructor must allocate its own block and copy the bytes.'
      },
      {
        name: 'Assignment frees before it copies',
        find: String.raw`        if (this == &other) return *this;
        char *fresh = new char[other.size_];
        std::memcpy(fresh, other.data_, other.size_);
        delete[] data_;
        data_ = fresh;
        size_ = other.size_;`,
        replace: String.raw`        delete[] data_;
        data_ = new char[other.size_];
        std::memcpy(data_, other.data_, other.size_);
        size_ = other.size_;`,
        symptom: 'b = b; -> AddressSanitizer: heap-use-after-free READ in memcpy (the source was just freed)',
        why: 'Releasing the old block before copying breaks self-assignment, and a throwing new[] would leave the object holding a freed pointer. Allocate and copy first, then swap in.'
      },
      {
        name: 'Move constructor is not noexcept',
        find: 'Buffer(Buffer &&other) noexcept : size_(other.size_), data_(other.data_) {',
        replace: 'Buffer(Buffer &&other) : size_(other.size_), data_(other.data_) {',
        symptom: 'std::vector<Buffer> growing from 1 to 1000 elements -> expected moves, got a full deep copy of every buffer on each reallocation',
        why: 'std::vector only uses a move constructor during reallocation when it is noexcept (move_if_noexcept); otherwise it copies to keep the strong guarantee.'
      },
      {
        name: 'Moved-from object keeps the pointer',
        find: '        other.data_ = nullptr;\n',
        replace: '',
        symptom: 'Buffer m = std::move(a); both destroyed -> AddressSanitizer: attempting double-free',
        why: 'After stealing the pointer the source must be nulled so its destructor deletes nothing.'
      },
      {
        name: 'Array allocated with new[] freed with delete',
        find: '~Buffer() { delete[] data_; }',
        replace: '~Buffer() { delete data_; }',
        symptom: 'AddressSanitizer: alloc-dealloc-mismatch (operator new [] vs operator delete) in ~Buffer',
        why: 'Memory from new[] must be released with delete[]. Using plain delete is undefined behaviour.'
      },
      {
        name: 'fill overruns by one byte',
        find: 'std::memset(b.data(), c, b.size());',
        replace: 'std::memset(b.data(), c, b.size() + 1);',
        symptom: 'fill(Buffer(8), \'x\') -> AddressSanitizer: heap-buffer-overflow WRITE of size 9',
        why: 'The buffer holds exactly size() bytes. Writing size() + 1 overruns the allocation.'
      },
      {
        name: 'Parent and child own each other',
        find: 'std::weak_ptr<Parent> parent;',
        replace: 'std::shared_ptr<Parent> parent;',
        symptom: 'LeakSanitizer: Parent and Child still allocated at exit (their destructors never run; use_count never reaches 0)',
        why: 'Two shared_ptr objects pointing at each other form a reference cycle. The back-reference must be a weak_ptr.'
      },
      {
        name: 'Base class destructor is not virtual',
        find: 'virtual ~Shape() = default;',
        replace: '~Shape() = default;',
        symptom: 'deleting a Circle through unique_ptr<Shape> -> LeakSanitizer: 16 bytes leaked from the Circle\'s Buffer member (~Circle never ran)',
        why: 'Deleting a derived object through a base pointer needs a virtual destructor, otherwise only the base part is destroyed (undefined behaviour).'
      },
      {
        name: 'Size read after the string was moved',
        find: String.raw`    size_t n = s.size();
    sink.push_back(std::move(s));
    return n;`,
        replace: String.raw`    sink.push_back(std::move(s));
    return s.size();`,
        symptom: 'keep(sink, "hello") -> expected 5, got 0',
        why: 'A moved-from std::string is in a valid but unspecified state, in practice empty. Read what you need before moving.'
      }
    ]
  }),

  // ---------------------------------------------------------------------------------------------------------
  defineBoss({
    id: 'boss-cpp-template',
    name: 'The Template Hydra',
    title: 'Multiplier of Instantiations',
    zone: 'Template Tundra',
    icon: 'braces',
    language: 'cpp',
    difficulty: 'Brutal',
    subtitle: 'Generic container invariants, copy semantics, growth, specialisation and swap',
    briefing: 'The Hydra is a hand-written Stack<T> and a few helper templates. Capacity that is never initialised, copies that alias, growth that frees nothing and then something too soon, a specialisation that vanished, a swap that duplicates. Every instantiation shares one of nine flaws.',
    timeLimitSeconds: 1100,
    xpReward: 1200,
    coinReward: 290,
    correctCode: String.raw`#include <cstddef>
#include <cstring>
#include <iostream>
#include <stdexcept>
#include <string>
#include <utility>

template <typename T>
class Stack {
public:
    Stack() : data_(nullptr), size_(0), cap_(0) {}
    Stack(const Stack &) = delete;
    Stack &operator=(const Stack &) = delete;
    ~Stack() { delete[] data_; }

    void push(const T &value) {
        if (size_ == cap_) grow();
        data_[size_++] = value;
    }

    T pop() {
        if (size_ == 0) throw std::out_of_range("pop from empty stack");
        return std::move(data_[--size_]);
    }

    const T &top() const {
        if (size_ == 0) throw std::out_of_range("top of empty stack");
        return data_[size_ - 1];
    }

    bool empty() const { return size_ == 0; }
    std::size_t size() const { return size_; }

private:
    void grow() {
        std::size_t newcap = cap_ == 0 ? 4 : cap_ * 2;
        T *fresh = new T[newcap];
        for (std::size_t i = 0; i < size_; ++i) fresh[i] = std::move(data_[i]);
        delete[] data_;
        data_ = fresh;
        cap_ = newcap;
    }

    T *data_;
    std::size_t size_;
    std::size_t cap_;
};

template <typename T>
const T &max_of(const T &a, const T &b) {
    return a < b ? b : a;
}

template <>
const char *const &max_of<const char *>(const char *const &a, const char *const &b) {
    return std::strcmp(a, b) < 0 ? b : a;
}

template <typename T>
void swap_values(T &a, T &b) {
    T tmp = std::move(a);
    a = std::move(b);
    b = std::move(tmp);
}

int main() {
    Stack<int> s;
    for (int i = 1; i <= 6; ++i) s.push(i * 10);
    int a = 1, b = 2;
    swap_values(a, b);
    const char *x = "apple";
    const char *y = "pear";
    std::cout << s.pop() << " " << s.top() << " " << s.size() << " " << a << b << " "
              << max_of<const char *>(x, y) << " " << max_of(3, 9) << "\n";
    return 0;
}
`,
    patches: [
      {
        name: 'Capacity is never initialised',
        find: ': data_(nullptr), size_(0), cap_(0) {}',
        replace: ': data_(nullptr), size_(0) {}',
        symptom: 'first push on a fresh Stack<int> -> MemorySanitizer: use-of-uninitialized-value (cap_); the stack writes through a null data_',
        why: 'cap_ is a plain std::size_t, so without an initialiser it holds garbage. size_ == cap_ is then false and grow() never allocates the first block.'
      },
      {
        name: 'Copying is silently allowed',
        find: '    Stack(const Stack &) = delete;\n',
        replace: '',
        symptom: 'Stack<int> t = s; both destroyed -> AddressSanitizer: attempting double-free on the shared array',
        why: 'The class owns raw memory, so the compiler-generated shallow copy makes two owners. Delete the copy constructor (or implement a deep copy).'
      },
      {
        name: 'Destructor does not release the array',
        find: '~Stack() { delete[] data_; }',
        replace: '~Stack() {}',
        symptom: 'LeakSanitizer: 16 bytes leaked from grow() when a Stack<int> goes out of scope',
        why: 'The array allocated in grow() is owned by the stack and must be freed in its destructor.'
      },
      {
        name: 'Pre-increment writes one slot too far',
        find: 'data_[size_++] = value;',
        replace: 'data_[++size_] = value;',
        symptom: 'push(10) on an empty stack then top() -> expected 10, got 0; four pushes -> AddressSanitizer heap-buffer-overflow WRITE',
        why: 'The new element belongs at index size_ BEFORE the increment. ++size_ skips slot 0 and overruns the array one push early.'
      },
      {
        name: 'Growth from zero stays at zero',
        find: 'std::size_t newcap = cap_ == 0 ? 4 : cap_ * 2;',
        replace: 'std::size_t newcap = cap_ * 2;',
        symptom: 'first push -> AddressSanitizer: heap-buffer-overflow WRITE of size 4 in push (capacity is still 0)',
        why: 'Doubling zero gives zero. The initial capacity must be seeded explicitly.'
      },
      {
        name: 'Copy loop drops the last element',
        find: 'for (std::size_t i = 0; i < size_; ++i) fresh[i] = std::move(data_[i]);',
        replace: 'for (std::size_t i = 0; i + 1 < size_; ++i) fresh[i] = std::move(data_[i]);',
        symptom: 'push 5 values: after the array grows, pop of the 4th value -> expected 40, got 0',
        why: 'All size_ live elements must be transferred to the new block. i + 1 < size_ leaves the last one behind.'
      },
      {
        name: 'Old block is leaked on growth',
        find: '        delete[] data_;\n        data_ = fresh;',
        replace: '        data_ = fresh;',
        symptom: 'LeakSanitizer: 16 bytes leaked from grow() after each reallocation of a growing Stack',
        why: 'After copying the elements the old array has no owner left. It has to be deleted before the pointer is replaced.'
      },
      {
        name: 'C-string specialisation is gone',
        find: String.raw`template <>
const char *const &max_of<const char *>(const char *const &a, const char *const &b) {
    return std::strcmp(a, b) < 0 ? b : a;
}

`,
        replace: '',
        symptom: 'max_of<const char *>("apple", "pear") -> expected "pear", got whichever literal has the higher address',
        why: 'The primary template compares pointers with <, not the characters they point to. const char * needs a specialisation that uses strcmp.'
      },
      {
        name: 'Swap copies one value over the other',
        find: 'b = std::move(tmp);',
        replace: 'b = a;',
        symptom: 'swap_values(a, b) with a = 1, b = 2 -> expected a = 2, b = 1, got a = 2, b = 2',
        why: 'By the third line a already holds the old b, so b = a duplicates it. The saved temporary has to be assigned to b.'
      }
    ]
  }),

  // ---------------------------------------------------------------------------------------------------------
  defineBoss({
    id: 'boss-cpp-strings',
    name: 'The Hashing Kraken',
    title: 'Tentacled Terror of Text and Maps',
    zone: 'Template Tundra',
    icon: 'hash',
    language: 'cpp',
    difficulty: 'Brutal',
    subtitle: 'string_view lifetime, char signedness, strict weak ordering, map semantics and unsigned loops',
    briefing: 'The Kraken lives in std::map and std::string and reaches out through string_view. Views over destroyed strings, tolower on negative chars, comparators that are not strict, inserts that refuse to overwrite, loops that count down an unsigned index. Nine defects.',
    timeLimitSeconds: 1100,
    xpReward: 1250,
    coinReward: 300,
    correctCode: String.raw`#include <algorithm>
#include <cctype>
#include <iostream>
#include <map>
#include <set>
#include <string>
#include <string_view>
#include <vector>

struct Entry {
    std::string word;
    int count;
};

std::string name_of(int id) {
    return "user" + std::to_string(id);
}

bool starts_with(std::string_view s, std::string_view prefix) {
    return s.size() >= prefix.size() && s.compare(0, prefix.size(), prefix) == 0;
}

std::string lower(std::string s) {
    std::transform(s.begin(), s.end(), s.begin(),
                   [](unsigned char c) { return static_cast<char>(std::tolower(c)); });
    return s;
}

std::string join(const std::vector<std::string> &parts, const std::string &sep) {
    std::string out;
    for (size_t i = 0; i < parts.size(); ++i) {
        if (i > 0) out += sep;
        out += parts[i];
    }
    return out;
}

size_t count_unique(const std::vector<std::string> &words) {
    std::set<std::string> unique(words.begin(), words.end());
    return unique.size();
}

int lookup_or(const std::map<std::string, int> &m, const std::string &key, int fallback) {
    auto it = m.find(key);
    return it == m.end() ? fallback : it->second;
}

void set_score(std::map<std::string, int> &m, const std::string &key, int value) {
    m[key] = value;
}

void drop_rare(std::map<std::string, int> &m, int minimum) {
    for (auto it = m.begin(); it != m.end();) {
        if (it->second < minimum) {
            it = m.erase(it);
        } else {
            ++it;
        }
    }
}

void sort_entries(std::vector<Entry> &entries) {
    std::sort(entries.begin(), entries.end(), [](const Entry &a, const Entry &b) {
        if (a.count != b.count) return a.count > b.count;
        return a.word < b.word;
    });
}

int main() {
    std::map<std::string, int> scores;
    set_score(scores, "ana", 3);
    set_score(scores, "ana", 7);
    set_score(scores, "bo", 1);
    drop_rare(scores, 2);
    std::vector<Entry> entries = {{"b", 2}, {"a", 2}, {"c", 5}};
    sort_entries(entries);
    std::cout << name_of(7) << " " << starts_with("abc", "abc") << " " << lower("HeLLo") << " "
              << join({"x", "y", "z"}, ",") << " " << count_unique({"a", "b", "a"}) << " "
              << lookup_or(scores, "ana", -1) << " " << entries[0].word << "\n";
    return 0;
}
`,
    patches: [
      {
        name: 'View over a string that is already gone',
        find: String.raw`std::string name_of(int id) {
    return "user" + std::to_string(id);
}`,
        replace: String.raw`std::string_view name_of(int id) {
    std::string name = "user" + std::to_string(id);
    return name;
}`,
        symptom: 'printing name_of(7) -> AddressSanitizer: stack-use-after-return (the view points into a destroyed local string)',
        why: 'A string_view does not own its characters. Returning one that refers to a local std::string leaves it dangling; return the std::string by value.'
      },
      {
        name: 'Prefix check is off by one at the boundary',
        find: 'return s.size() >= prefix.size() &&',
        replace: 'return s.size() > prefix.size() &&',
        symptom: 'starts_with("abc", "abc") -> expected true, got false',
        why: 'A string is a valid prefix of itself, so equal lengths must be accepted: >= not >.'
      },
      {
        name: 'tolower called on a signed char',
        find: '[](unsigned char c) { return static_cast<char>(std::tolower(c)); });',
        replace: '[](char c) { return static_cast<char>(std::tolower(c)); });',
        symptom: 'lower("CAF\\u00c9") with a UTF-8 byte above 127 -> undefined behaviour (negative argument to tolower); sanitizer: out-of-range table index',
        why: 'std::tolower requires a value representable as unsigned char (or EOF). Negative chars from non-ASCII text are undefined behaviour, so convert through unsigned char.'
      },
      {
        name: 'Separator added before the first element',
        find: 'if (i > 0) out += sep;',
        replace: 'if (i >= 0) out += sep;',
        symptom: 'join({"x", "y", "z"}, ",") -> expected "x,y,z", got ",x,y,z"',
        why: 'i is unsigned, so i >= 0 is always true. The separator must go only between elements: i > 0.'
      },
      {
        name: 'multiset counts duplicates',
        find: 'std::set<std::string> unique(words.begin(), words.end());',
        replace: 'std::multiset<std::string> unique(words.begin(), words.end());',
        symptom: 'count_unique({"a", "b", "a"}) -> expected 2, got 3',
        why: 'A multiset keeps equal elements. Only std::set collapses duplicates.'
      },
      {
        name: 'Fallback condition is inverted',
        find: 'return it == m.end() ? fallback : it->second;',
        replace: 'return it != m.end() ? fallback : it->second;',
        symptom: 'lookup_or(scores, "missing", -1) -> expected -1, got a crash (dereferencing end()); lookup_or of a present key returns the fallback',
        why: 'The fallback applies when find() returned end(). Inverting the test dereferences end() for missing keys and ignores existing ones.'
      },
      {
        name: 'insert does not overwrite',
        find: '    m[key] = value;',
        replace: '    m.insert({key, value});',
        symptom: 'set_score(m, "ana", 3) then set_score(m, "ana", 7) -> expected 7, got 3',
        why: 'map::insert does nothing when the key already exists. Use operator[] or insert_or_assign to update.'
      },
      {
        name: 'Erased iterator is used again',
        find: '            it = m.erase(it);',
        replace: '            m.erase(it);',
        symptom: 'drop_rare(m, 2) with a rare entry -> AddressSanitizer: heap-use-after-free in the loop condition',
        why: 'erase invalidates the iterator. Assign its return value back to it so the loop continues from the next valid element.'
      },
      {
        name: 'Comparator is not a strict ordering',
        find: 'if (a.count != b.count) return a.count > b.count;',
        replace: 'if (a.count != b.count) return a.count >= b.count;',
        symptom: 'sort_entries on entries that share counts -> expected a stable alphabetical tie-break, got inconsistent order; on large inputs std::sort reads out of bounds',
        why: 'std::sort requires a strict weak ordering: comp(x, x) must be false. >= makes equal elements compare as "less", which breaks the algorithm.'
      }
    ]
  }),

  // ---------------------------------------------------------------------------------------------------------
  defineBoss({
    id: 'boss-cpp-threads',
    name: 'The Thread Warden',
    title: 'Jailer of Lost Wake-ups',
    zone: 'Template Tundra',
    icon: 'workflow',
    language: 'cpp',
    difficulty: 'Brutal',
    subtitle: 'Priority-queue ordering, mutex scope, condition variables, thread lifetime and lambda captures',
    briefing: 'The Warden schedules jobs by priority and hands them to a pool of worker threads through a blocking queue. The ordering is inverted, the lock vanishes the instant it is taken, wake-ups are lost, threads are never joined and a lambda holds a reference to a dead stack. Nine defects.',
    timeLimitSeconds: 1200,
    xpReward: 1400,
    coinReward: 330,
    correctCode: String.raw`#include <condition_variable>
#include <functional>
#include <iostream>
#include <mutex>
#include <queue>
#include <thread>
#include <utility>
#include <vector>

struct Job {
    int priority;
    int id;
};

struct JobOrder {
    bool operator()(const Job &a, const Job &b) const {
        if (a.priority != b.priority) return a.priority < b.priority;
        return a.id > b.id;
    }
};

class Counter {
public:
    void add(int n) {
        std::lock_guard<std::mutex> lock(mu_);
        value_ += n;
    }
    int get() const {
        std::lock_guard<std::mutex> lock(mu_);
        return value_;
    }

private:
    mutable std::mutex mu_;
    int value_ = 0;
};

template <typename T>
class BlockingQueue {
public:
    void push(T value) {
        {
            std::lock_guard<std::mutex> lock(mu_);
            items_.push(std::move(value));
        }
        cv_.notify_one();
    }

    bool pop(T &out) {
        std::unique_lock<std::mutex> lock(mu_);
        cv_.wait(lock, [this] { return closed_ || !items_.empty(); });
        if (items_.empty()) return false;
        out = std::move(items_.front());
        items_.pop();
        return true;
    }

    void close() {
        {
            std::lock_guard<std::mutex> lock(mu_);
            closed_ = true;
        }
        cv_.notify_all();
    }

private:
    std::mutex mu_;
    std::condition_variable cv_;
    std::queue<T> items_;
    bool closed_ = false;
};

int run_jobs(int workers, int jobs) {
    BlockingQueue<int> queue;
    Counter total;
    std::vector<std::thread> pool;
    for (int w = 0; w < workers; ++w) {
        pool.emplace_back([&queue, &total] {
            int item;
            while (queue.pop(item)) total.add(item);
        });
    }
    for (int i = 1; i <= jobs; ++i) queue.push(i);
    queue.close();
    for (auto &t : pool) t.join();
    return total.get();
}

std::function<int(int)> make_adder(int base) {
    return [base](int x) { return base + x; };
}

int main() {
    std::priority_queue<Job, std::vector<Job>, JobOrder> pending;
    pending.push({1, 1});
    pending.push({5, 2});
    pending.push({1, 3});
    pending.push({3, 4});
    std::cout << pending.top().id << " " << run_jobs(4, 100) << " " << make_adder(5)(10) << "\n";
    return 0;
}
`,
    patches: [
      {
        name: 'Priority order is reversed',
        find: 'if (a.priority != b.priority) return a.priority < b.priority;',
        replace: 'if (a.priority != b.priority) return a.priority > b.priority;',
        symptom: 'jobs with priorities 5, 1, 3 -> expected the 5 to run first, got the 1 first',
        why: 'std::priority_queue treats the comparator as "less than" and pops the LARGEST element. For the highest priority to come out first, a lower priority must compare as less.'
      },
      {
        name: 'Ties run newest first',
        find: 'return a.id > b.id;',
        replace: 'return a.id < b.id;',
        symptom: 'three jobs with equal priority and ids 1, 2, 3 -> expected 1, 2, 3 (first come first served), got 3, 2, 1',
        why: 'Because the queue pops the largest element, the older (smaller) id has to compare as GREATER. a.id > b.id does that; < reverses it.'
      },
      {
        name: 'Lock is released immediately',
        find: String.raw`    void add(int n) {
        std::lock_guard<std::mutex> lock(mu_);`,
        replace: String.raw`    void add(int n) {
        std::lock_guard<std::mutex>{mu_};`,
        symptom: 'four threads adding 1..100 -> expected 5050, got a smaller or varying total; ThreadSanitizer: data race on value_',
        why: 'A lock_guard that is not bound to a name is a temporary destroyed at the end of the statement, so the mutex is unlocked before value_ is touched.'
      },
      {
        name: 'Producer never wakes the consumer',
        find: '        cv_.notify_one();\n    }\n\n    bool pop',
        replace: '    }\n\n    bool pop',
        symptom: 'a worker blocked on an empty queue never sees the item pushed after it started -> run_jobs hangs forever',
        why: 'Changing the queue is not enough: a thread sleeping in wait() only continues after notify_one or notify_all.'
      },
      {
        name: 'Wait is guarded by if instead of a predicate loop',
        find: '        cv_.wait(lock, [this] { return closed_ || !items_.empty(); });',
        replace: '        if (items_.empty() && !closed_) cv_.wait(lock);',
        symptom: 'with several workers on one item: ThreadSanitizer / AddressSanitizer: front() on an empty queue after a spurious or stolen wake-up',
        why: 'A condition variable can wake spuriously, and another worker may take the item first. The condition must be re-checked in a loop, which wait(lock, predicate) does.'
      },
      {
        name: 'Empty closed queue is not detected',
        find: '        if (items_.empty()) return false;\n',
        replace: '',
        symptom: 'pop() after close() with nothing left -> expected false, got undefined behaviour (front() on an empty queue)',
        why: 'The wait also ends when the queue is closed. If it is closed and empty there is nothing to hand out, so pop has to report that.'
      },
      {
        name: 'Close wakes only one worker',
        find: '        cv_.notify_all();',
        replace: '        cv_.notify_one();',
        symptom: 'run_jobs(4, 100) -> hangs: three of four workers stay blocked after close()',
        why: 'Every waiting worker has to observe closed_. notify_one wakes a single thread; use notify_all.'
      },
      {
        name: 'Threads are not joined',
        find: '    for (auto &t : pool) t.join();\n',
        replace: '',
        symptom: 'run_jobs returns -> terminate called without an active exception (joinable std::thread destroyed)',
        why: 'Destroying a std::thread that is still joinable calls std::terminate. Join every worker before the pool goes out of scope.'
      },
      {
        name: 'Lambda captures a local by reference',
        find: 'return [base](int x) { return base + x; };',
        replace: 'return [&base](int x) { return base + x; };',
        symptom: 'make_adder(5)(10) -> expected 15, got AddressSanitizer: stack-use-after-return',
        why: 'The closure outlives the function call, so it must capture base by value. A reference capture points to a parameter that is already destroyed.'
      }
    ]
  })
];
