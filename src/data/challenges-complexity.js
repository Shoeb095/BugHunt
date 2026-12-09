// challenges-complexity.js: time-complexity missions, eight per language (C, C++, Java, Python), so every Bug Hunt
// track grows by the same amount. Each starter is a CORRECT but too-slow program; the fix changes its Big-O
// (stated in the description and explanation). Expected outputs were computed with Python.
// The Python references are executed by scripts/challenge-tests.js (the slow starters hit its 4 s timeout);
// C, C++ and Java were traced by hand (no compilers here), as with the other balance missions.
import { mission } from './balance-builder.js';

const r = String.raw;
const c = o => mission('c', { ...o, tags: ['time-complexity', 'big-o', ...(o.tags || [])] });
const cpp = o => mission('cpp', { ...o, tags: ['time-complexity', 'big-o', ...(o.tags || [])] });
const java = o => mission('java', { ...o, tags: ['time-complexity', 'big-o', ...(o.tags || [])] });
const py = o => mission('python', { ...o, tags: ['time-complexity', 'big-o', ...(o.tags || [])] });

const TLE = 'Time limit exceeded (1.0 s).';

export const complexityChallenges = [
  // =============================================================== C
  c({
    id: 'c-t01', t: 'Distinct Values in Quadratic Time', z: 'aa', d: 'M', cat: 'dsa',
    desc: 'Counting the distinct values among 200 000 numbers rescans every earlier number each time: O(n²). The values are below 100 003, so a lookup table makes it O(n).',
    code: r`
#include <stdio.h>

#define N 200000
#define MOD 100003

static int values[N];
static char seen[MOD];

int main(void) {
    for (int i = 0; i < N; i++) values[i] = (int)((long long)i * i % MOD);
    int distinct = 0;
    for (int i = 0; i < N; i++) {
        if (!seen[values[i]]) {
            seen[values[i]] = 1;
            distinct++;
        }
    }
    printf("%d\n", distinct);
    return 0;
}`,
    bug: [
      ['static char seen[MOD];\n', ''],
      ['        if (!seen[values[i]]) {\n            seen[values[i]] = 1;\n            distinct++;\n        }', '        int repeat = 0;\n        for (int j = 0; j < i; j++) {\n            if (values[j] == values[i]) { repeat = 1; break; }\n        }\n        if (!repeat) distinct++;']
    ],
    out: '50002',
    why: 'The inner loop makes the work grow with the square of n: billions of comparisons for 200 000 values. Because every value is below MOD, a `seen` array answers "have I met this value?" in O(1), so the whole pass is O(n). Before: O(n²). After: O(n + MOD).',
    hints: ['How many comparisons does the inner loop make in total?', 'The values are small, non-negative integers.', 'Mark each value in a seen[MOD] array instead of rescanning.'],
    diag: ['for (int j = 0; j < i; j++)', 'x', TLE + '\nThe nested scan at {loc} performs about 10^10 comparisons for n = 200000.'],
    tags: ['hashing']
  }),
  c({
    id: 'c-t02', t: 'Queue That Shifts Every Element', z: 'aa', d: 'M', cat: 'dsa',
    desc: 'Each dequeue moves the whole array one slot left with memmove, so draining 300 000 tickets costs O(n²). Keep a head index instead.',
    code: r`
#include <stdio.h>
#include <string.h>

#define N 300000

static int queue[N];

int main(void) {
    int head = 0, size = N;
    for (int i = 0; i < N; i++) queue[i] = i;
    long long checksum = 0;
    while (head < size) {
        int ticket = queue[head++];
        checksum = (checksum * 31 + ticket) % 1000000007;
    }
    printf("%lld\n", checksum);
    return 0;
}`,
    bug: [
      ['int head = 0, size = N;', 'int size = N;'],
      ['    while (head < size) {\n        int ticket = queue[head++];', '    while (size > 0) {\n        int ticket = queue[0];\n        memmove(queue, queue + 1, (size - 1) * sizeof(int));\n        size--;']
    ],
    out: '684092224',
    why: 'Removing the front element by shifting everything else costs O(n) per dequeue, O(n²) for the whole queue (about 180 GB of copying here). Advancing a head index makes each dequeue O(1). Before: O(n²). After: O(n).',
    hints: ['How many bytes does each memmove copy?', 'The front of the queue can simply move.', 'Read queue[head++] instead of shifting the array.'],
    diag: ['memmove(queue', 'x', TLE + '\nEvery dequeue at {loc} shifts the remaining tickets: O(n) each, O(n²) in total.'],
    tags: ['queue']
  }),
  c({
    id: 'c-t03', t: 'Counting by Rescanning', z: 'aa', d: 'M', cat: 'dsa',
    desc: 'Finding the most frequent value recounts the whole array for every element: 10 billion comparisons for 100 000 values.',
    code: r`
#include <stdio.h>

#define N 100000

static int values[N];
static int counts[1000];

int main(void) {
    for (int i = 0; i < N; i++) values[i] = (int)(((long long)i * i * 7 + 3) % 1000);
    for (int i = 0; i < N; i++) counts[values[i]]++;
    int bestValue = -1, bestCount = 0;
    for (int i = 0; i < N; i++) {
        int c = counts[values[i]];
        if (c > bestCount) {
            bestValue = values[i];
            bestCount = c;
        }
    }
    printf("%d %d\n", bestValue, bestCount);
    return 0;
}`,
    bug: [
      ['static int counts[1000];\n', ''],
      ['    for (int i = 0; i < N; i++) counts[values[i]]++;\n', ''],
      ['        int c = counts[values[i]];', '        int c = 0;\n        for (int j = 0; j < N; j++) if (values[j] == values[i]) c++;']
    ],
    out: '178 4000',
    why: 'Recounting a value costs a full O(n) pass, and it is done for each of the n elements. One counting pass into a table, then O(1) lookups, gives the same answer in linear time. Before: O(n²). After: O(n).',
    hints: ['How many times is each value counted?', 'Count everything once, up front.', 'Fill counts[1000] in one loop, then read counts[values[i]].'],
    diag: ['for (int j = 0; j < N; j++) if', 'x', TLE + '\nThe full rescan at {loc} runs once per element: 10^10 comparisons.'],
    tags: ['counting']
  }),
  c({
    id: 'c-t04', t: 'Power by a Trillion Multiplications', z: 'aa', d: 'H', cat: 'dsa',
    desc: '3^(10^12) mod 1 000 000 007 is computed with one multiplication per unit of the exponent. Square-and-multiply needs about 40 steps.',
    code: r`
#include <stdio.h>

long long modPow(long long base, long long exp, long long mod) {
    long long result = 1;
    base %= mod;
    while (exp > 0) {
        if (exp % 2 == 1) result = result * base % mod;
        base = base * base % mod;
        exp /= 2;
    }
    return result;
}

int main(void) {
    printf("%lld\n", modPow(3, 1000000000000LL, 1000000007));
    return 0;
}`,
    bug: ['    while (exp > 0) {\n        if (exp % 2 == 1) result = result * base % mod;\n        base = base * base % mod;\n        exp /= 2;\n    }', '    for (long long i = 0; i < exp; i++) result = result * base % mod;'],
    out: '570188345',
    why: 'A loop that multiplies exp times is O(exp): 10^12 iterations take hours. Halving the exponent each step (squaring the base, multiplying in when the low bit is set) is O(log exp), about 40 iterations. Before: O(e). After: O(log e).',
    hints: ['How many iterations does the loop run?', 'x^12 = (x^6)^2 = ((x^3)^2)^2.', 'Use square-and-multiply on the bits of exp.'],
    diag: ['for (long long i = 0; i < exp; i++)', 'x', TLE + '\nThe loop at {loc} runs 10^12 times.'],
    tags: ['math', 'exponentiation']
  }),
  c({
    id: 'c-t05', t: 'GCD by Subtraction', z: 'lf', d: 'M', cat: 'dsa',
    desc: '`gcd(10^12, 6)` subtracts 6 about 167 billion times. The remainder form of Euclid finishes in a few steps.',
    code: r`
#include <stdio.h>

long long gcd(long long a, long long b) {
    while (b != 0) {
        long long t = a % b;
        a = b;
        b = t;
    }
    return a;
}

int main(void) {
    printf("%lld\n", gcd(1000000000000LL, 6));
    return 0;
}`,
    bug: ['    while (b != 0) {\n        long long t = a % b;\n        a = b;\n        b = t;\n    }', '    while (a != b) {\n        if (a > b) a -= b;\n        else b -= a;\n    }'],
    out: '2',
    why: 'Subtracting the smaller number repeatedly takes O(max(a, b) / min(a, b)) steps. Replacing a run of subtractions with one `%` gives Euclid\'s algorithm, which needs O(log min(a, b)) steps. Before: O(a / b). After: O(log b).',
    hints: ['How many times is 6 subtracted from 10^12?', 'Many subtractions of b equal one remainder.', 'Use a % b.'],
    diag: ['if (a > b) a -= b;', 'x', TLE + '\nThe subtraction at {loc} repeats about 1.7 * 10^11 times.'],
    tags: ['math', 'gcd']
  }),
  c({
    id: 'c-t06', t: 'Prime Test Past the Square Root', z: 'lf', d: 'E', cat: 'dsa',
    desc: 'Testing whether 1 000 000 000 039 is prime tries every divisor below n: about a trillion divisions.',
    code: r`
#include <stdio.h>

int isPrime(long long n) {
    if (n < 2) return 0;
    for (long long i = 2; i * i <= n; i++) {
        if (n % i == 0) return 0;
    }
    return 1;
}

int main(void) {
    printf("%d\n", isPrime(1000000000039LL));
    return 0;
}`,
    bug: ['i * i <= n', 'i < n'],
    out: '1',
    why: 'If n = a * b, one of the factors is at most sqrt(n), so no divisor above sqrt(n) needs checking. That cuts 10^12 iterations down to 10^6. Before: O(n). After: O(sqrt n).',
    hints: ['If n has a divisor, how large can the smaller one be?', 'Divisors come in pairs around sqrt(n).', 'Loop while i * i <= n.'],
    diag: ['i < n;', 'x', TLE + '\nFor a prime n the loop at {loc} runs n - 2 = 10^12 times.'],
    tags: ['math', 'primes']
  }),
  c({
    id: 'c-t07', t: 'Range Sums Added One by One', z: 'aa', d: 'H', cat: 'dsa',
    desc: 'Each of 100 000 range queries adds up to 50 000 numbers again. A prefix-sum table answers each query with one subtraction.',
    code: r`
#include <stdio.h>

#define N 100000

static int values[N];
static long long prefix[N + 1];

int main(void) {
    for (int i = 0; i < N; i++) values[i] = i % 1000;
    for (int i = 0; i < N; i++) prefix[i + 1] = prefix[i] + values[i];
    long long total = 0;
    for (int q = 0; q < 100000; q++) {
        int left = (int)((long long)q * 7919 % N);
        int right = left + 50000 < N - 1 ? left + 50000 : N - 1;
        total += prefix[right + 1] - prefix[left];
    }
    printf("%lld\n", total);
    return 0;
}`,
    bug: [
      ['static long long prefix[N + 1];\n', ''],
      ['    for (int i = 0; i < N; i++) prefix[i + 1] = prefix[i] + values[i];\n', ''],
      ['        total += prefix[right + 1] - prefix[left];', '        for (int k = left; k <= right; k++) total += values[k];']
    ],
    out: '1877329125000',
    why: 'Summing each range from scratch costs O(range length) per query, O(n * q) overall (about 4 * 10^9 additions). With prefix[k] = sum of the first k values, any range sum is prefix[r + 1] - prefix[l]. Before: O(n * q). After: O(n + q).',
    hints: ['How many additions do all the queries perform together?', 'Precompute running totals once.', 'Answer each query as prefix[right + 1] - prefix[left].'],
    diag: ['for (int k = left; k <= right; k++)', 'x', TLE + '\nThe inner loop at {loc} performs about 4 * 10^9 additions across all queries.'],
    tags: ['prefix-sum']
  }),
  c({
    id: 'c-t08', t: 'strlen in the Loop Condition', z: 'rf', d: 'M', cat: 'runtime',
    desc: 'Uppercasing a 1 000 000-character string calls `strlen` on every iteration, and the string changes inside the loop, so the compiler cannot hoist it.',
    code: r`
#include <stdio.h>
#include <string.h>
#include <ctype.h>

#define N 1000000

static char text[N + 1];

int main(void) {
    for (int i = 0; i < N; i++) text[i] = (char)('a' + i % 26);
    text[N] = '\0';
    size_t len = strlen(text);
    for (size_t i = 0; i < len; i++) {
        text[i] = (char)toupper((unsigned char)text[i]);
    }
    printf("%.5s %zu\n", text, len);
    return 0;
}`,
    bug: [
      ['    size_t len = strlen(text);\n', ''],
      ['i < len;', 'i < strlen(text);'],
      ['printf("%.5s %zu\\n", text, len);', 'printf("%.5s %zu\\n", text, strlen(text));']
    ],
    out: 'ABCDE 1000000',
    why: '`strlen` walks the whole string to find the terminator, so calling it in the loop condition makes an O(n) loop O(n²): 5 * 10^11 byte reads here. The length does not change, so compute it once before the loop. Before: O(n²). After: O(n).',
    hints: ['What does strlen cost?', 'The loop condition runs n + 1 times.', 'Store strlen(text) in a variable before the loop.'],
    diag: ['i < strlen(text);', 'x', TLE + '\nstrlen at {loc} rescans 1 000 000 bytes on every iteration.'],
    tags: ['strings']
  }),

  // =============================================================== C++
  cpp({
    id: 'cpp-t01', t: 'Distinct Values With std::find', z: 'aa', d: 'M', cat: 'dsa',
    desc: 'Every value is looked up with `std::find` in a growing vector, which is O(n) per lookup and O(n²) overall.',
    code: r`
#include <iostream>
#include <unordered_set>
#include <vector>

int main() {
    std::vector<int> values;
    for (long long i = 0; i < 200000; i++) values.push_back(static_cast<int>(i * i % 100003));
    std::unordered_set<int> seen;
    for (int v : values) seen.insert(v);
    std::cout << seen.size() << "\n";
    return 0;
}`,
    bug: [
      ['#include <unordered_set>\n', '#include <algorithm>\n'],
      ['    std::unordered_set<int> seen;\n    for (int v : values) seen.insert(v);', '    std::vector<int> seen;\n    for (int v : values) {\n        if (std::find(seen.begin(), seen.end(), v) == seen.end()) seen.push_back(v);\n    }']
    ],
    out: '50002',
    why: '`std::find` scans the vector element by element, so 200 000 lookups into up to 50 000 entries cost about 10^10 comparisons. `std::unordered_set` checks membership in O(1) on average. Before: O(n * d). After: O(n).',
    hints: ['What does std::find cost on a vector?', 'You only need membership, not order.', 'Insert into a std::unordered_set and print its size().'],
    diag: ['std::find(seen.begin()', 'x', TLE + '\nThe linear std::find at {loc} runs once per value over up to 50002 entries.'],
    tags: ['hashing', 'stl']
  }),
  cpp({
    id: 'cpp-t02', t: 'Popping the Front of a Vector', z: 'aa', d: 'M', cat: 'dsa',
    desc: '`queue.erase(queue.begin())` shifts every remaining element, so draining 300 000 tickets is O(n²).',
    code: r`
#include <deque>
#include <iostream>

int main() {
    std::deque<int> queue;
    for (int i = 0; i < 300000; i++) queue.push_back(i);
    long long checksum = 0;
    while (!queue.empty()) {
        int ticket = queue.front();
        queue.pop_front();
        checksum = (checksum * 31 + ticket) % 1000000007;
    }
    std::cout << checksum << "\n";
    return 0;
}`,
    bug: [
      ['#include <deque>\n#include <iostream>', '#include <iostream>\n#include <vector>'],
      ['std::deque<int> queue;', 'std::vector<int> queue;'],
      ['queue.pop_front();', 'queue.erase(queue.begin());']
    ],
    out: '684092224',
    why: 'A vector stores its elements contiguously, so erasing the first one moves all the others: O(n) per pop. `std::deque` removes from the front in O(1). Before: O(n²). After: O(n).',
    hints: ['What happens to the other elements when the first is erased?', 'Pick a container built for both ends.', 'Use std::deque and pop_front().'],
    diag: ['queue.erase(queue.begin());', 'x', TLE + '\nEach erase at {loc} shifts the remaining elements: O(n²) in total.'],
    tags: ['queue', 'stl']
  }),
  cpp({
    id: 'cpp-t03', t: 'std::count Inside a Loop', z: 'aa', d: 'M', cat: 'dsa',
    desc: 'The most frequent value is found by calling `std::count` over the whole vector for each element: O(n²).',
    code: r`
#include <iostream>
#include <unordered_map>
#include <vector>

int main() {
    std::vector<int> values;
    for (long long i = 0; i < 100000; i++) values.push_back(static_cast<int>((i * i * 7 + 3) % 1000));
    std::unordered_map<int, int> counts;
    for (int v : values) counts[v]++;
    int bestValue = -1, bestCount = 0;
    for (int v : values) {
        int c = counts[v];
        if (c > bestCount) {
            bestValue = v;
            bestCount = c;
        }
    }
    std::cout << bestValue << " " << bestCount << "\n";
    return 0;
}`,
    bug: [
      ['#include <unordered_map>\n', '#include <algorithm>\n'],
      ['    std::unordered_map<int, int> counts;\n    for (int v : values) counts[v]++;\n', ''],
      ['int c = counts[v];', 'int c = static_cast<int>(std::count(values.begin(), values.end(), v));']
    ],
    out: '178 4000',
    why: 'Each `std::count` is a full O(n) pass, and it runs n times. Counting once into an `unordered_map` and looking values up afterwards is O(n). Before: O(n²). After: O(n).',
    hints: ['How many passes over values does the program make?', 'Count every value in a single pass.', 'Fill an unordered_map<int, int> first, then read counts[v].'],
    diag: ['std::count(values.begin()', 'x', TLE + '\nstd::count at {loc} scans all 100000 values once per element.'],
    tags: ['counting', 'stl']
  }),
  cpp({
    id: 'cpp-t04', t: 'Modular Power, One Step at a Time', z: 'aa', d: 'H', cat: 'dsa',
    desc: 'Raising 3 to the power 10^12 modulo 1 000 000 007 with a plain loop needs a trillion multiplications.',
    code: r`
#include <iostream>

long long modPow(long long base, long long exp, long long mod) {
    long long result = 1;
    base %= mod;
    while (exp > 0) {
        if (exp % 2 == 1) result = result * base % mod;
        base = base * base % mod;
        exp /= 2;
    }
    return result;
}

int main() {
    std::cout << modPow(3, 1000000000000LL, 1000000007) << "\n";
    return 0;
}`,
    bug: ['    while (exp > 0) {\n        if (exp % 2 == 1) result = result * base % mod;\n        base = base * base % mod;\n        exp /= 2;\n    }', '    for (long long i = 0; i < exp; i++) result = result * base % mod;'],
    out: '570188345',
    why: 'Multiplying exp times is O(exp). Square-and-multiply processes one bit of the exponent per step, so 10^12 needs about 40 iterations. Before: O(e). After: O(log e).',
    hints: ['How many times does the loop body run?', 'Use the binary digits of the exponent.', 'Square the base each step and multiply it in when exp is odd.'],
    diag: ['for (long long i = 0; i < exp; i++)', 'x', TLE + '\nThe loop at {loc} runs 10^12 times.'],
    tags: ['math', 'exponentiation']
  }),
  cpp({
    id: 'cpp-t05', t: 'Euclid Without the Remainder', z: 'lf', d: 'M', cat: 'dsa',
    desc: 'The greatest common divisor of 10^12 and 6 is found by repeated subtraction: about 1.7 * 10^11 steps.',
    code: r`
#include <iostream>

long long gcd(long long a, long long b) {
    while (b != 0) {
        long long t = a % b;
        a = b;
        b = t;
    }
    return a;
}

int main() {
    std::cout << gcd(1000000000000LL, 6) << "\n";
    return 0;
}`,
    bug: ['    while (b != 0) {\n        long long t = a % b;\n        a = b;\n        b = t;\n    }', '    while (a != b) {\n        if (a > b) a -= b;\n        else b -= a;\n    }'],
    out: '2',
    why: 'Subtraction removes one copy of the smaller number per step; `%` removes all of them at once. The remainder form converges in O(log min(a, b)) steps. Before: O(a / b). After: O(log b).',
    hints: ['How many subtractions does gcd(10^12, 6) need?', 'a % b is a - (a / b) * b.', 'Replace the subtraction loop with the remainder loop.'],
    diag: ['if (a > b) a -= b;', 'x', TLE + '\nThe subtraction at {loc} repeats about 1.7 * 10^11 times.'],
    tags: ['math', 'gcd']
  }),
  cpp({
    id: 'cpp-t06', t: 'Trial Division Too Far', z: 'lf', d: 'E', cat: 'dsa',
    desc: 'The prime check tries every divisor up to n - 1, which is 10^12 divisions for a 13-digit prime.',
    code: r`
#include <iostream>

bool isPrime(long long n) {
    if (n < 2) return false;
    for (long long i = 2; i * i <= n; i++) {
        if (n % i == 0) return false;
    }
    return true;
}

int main() {
    std::cout << (isPrime(1000000000039LL) ? "prime" : "composite") << "\n";
    return 0;
}`,
    bug: ['i * i <= n', 'i < n'],
    out: 'prime',
    why: 'A composite n always has a divisor no larger than sqrt(n), so trial division can stop there: 10^6 iterations instead of 10^12. Before: O(n). After: O(sqrt n).',
    hints: ['Where can the smaller factor of n be?', 'sqrt(10^12) is 10^6.', 'Stop when i * i > n.'],
    diag: ['i < n;', 'x', TLE + '\nFor a prime n the loop at {loc} runs about 10^12 times.'],
    tags: ['math', 'primes']
  }),
  cpp({
    id: 'cpp-t07', t: 'accumulate for Every Query', z: 'aa', d: 'H', cat: 'dsa',
    desc: '100 000 range-sum queries each call `std::accumulate` over up to 50 000 elements. Prefix sums answer each one in O(1).',
    code: r`
#include <algorithm>
#include <iostream>
#include <numeric>
#include <vector>

int main() {
    const int n = 100000;
    std::vector<int> values(n);
    for (int i = 0; i < n; i++) values[i] = i % 1000;
    std::vector<long long> prefix(n + 1, 0);
    for (int i = 0; i < n; i++) prefix[i + 1] = prefix[i] + values[i];
    long long total = 0;
    for (int q = 0; q < 100000; q++) {
        int left = static_cast<int>(1LL * q * 7919 % n);
        int right = std::min(n - 1, left + 50000);
        total += prefix[right + 1] - prefix[left];
    }
    std::cout << total << "\n";
    return 0;
}`,
    bug: [
      ['    std::vector<long long> prefix(n + 1, 0);\n    for (int i = 0; i < n; i++) prefix[i + 1] = prefix[i] + values[i];\n', ''],
      ['total += prefix[right + 1] - prefix[left];', 'total += std::accumulate(values.begin() + left, values.begin() + right + 1, 0LL);']
    ],
    out: '1877329125000',
    why: '`std::accumulate` over a range is O(length), so all queries together cost O(n * q). Building prefix[k] = sum of the first k values once makes every query a single subtraction. Before: O(n * q). After: O(n + q).',
    hints: ['How many elements do the accumulate calls touch in total?', 'Precompute running totals.', 'Use prefix[right + 1] - prefix[left].'],
    diag: ['std::accumulate(values.begin() + left', 'x', TLE + '\nThe calls at {loc} add about 4 * 10^9 elements in total.'],
    tags: ['prefix-sum', 'stl']
  }),
  cpp({
    id: 'cpp-t08', t: 'String Copied on Every Append', z: 'rf', d: 'M', cat: 'runtime',
    desc: 'Reversing a 500 000-character string with `reversed = reversed + c` builds a brand-new string each iteration.',
    code: r`
#include <iostream>
#include <string>

int main() {
    std::string text;
    for (int i = 0; i < 500000; i++) text += static_cast<char>('a' + i % 26);
    std::string reversed;
    for (int i = static_cast<int>(text.size()) - 1; i >= 0; i--) {
        reversed += text[i];
    }
    std::cout << reversed.substr(0, 5) << " " << reversed.size() << "\n";
    return 0;
}`,
    bug: ['reversed += text[i];', 'reversed = reversed + text[i];'],
    out: 'tsrqp 500000',
    why: '`reversed + c` creates a temporary that copies all of `reversed`, so the loop copies 1 + 2 + ... + n characters: O(n²), about 1.25 * 10^11 bytes. `+=` appends in place with amortised O(1) growth. Before: O(n²). After: O(n).',
    hints: ['How many characters does reversed + c copy?', 'operator+ returns a new string.', 'Append in place with +=.'],
    diag: ['reversed = reversed + text[i];', 'x', TLE + '\nEach iteration at {loc} copies the whole string built so far.'],
    tags: ['strings']
  }),

  // =============================================================== Java
  java({
    id: 'java-t01', t: 'contains() on an ArrayList', z: 'aa', d: 'M', cat: 'dsa',
    desc: 'Distinct values are collected with `list.contains`, a linear scan, for each of 200 000 numbers.',
    code: r`
import java.util.HashSet;
import java.util.Set;

public class Distinct {
    public static void main(String[] args) {
        int[] values = new int[200000];
        for (int i = 0; i < values.length; i++) values[i] = (int) ((long) i * i % 100003);
        Set<Integer> seen = new HashSet<>();
        for (int v : values) seen.add(v);
        System.out.println(seen.size());
    }
}`,
    bug: [
      ['import java.util.HashSet;\nimport java.util.Set;', 'import java.util.ArrayList;\nimport java.util.List;'],
      ['        Set<Integer> seen = new HashSet<>();\n        for (int v : values) seen.add(v);', '        List<Integer> seen = new ArrayList<>();\n        for (int v : values) {\n            if (!seen.contains(v)) seen.add(v);\n        }']
    ],
    out: '50002',
    why: '`ArrayList.contains` compares against every element, so the loop is O(n * d), about 10^10 equals() calls. A `HashSet` answers membership in O(1) on average and ignores duplicates for you. Before: O(n * d). After: O(n).',
    hints: ['What does contains() cost on an ArrayList?', 'You only need to know whether a value was seen.', 'Use a HashSet and print its size().'],
    diag: ['seen.contains(v)', 'x', TLE + '\nThe linear contains() at {loc} runs for all 200000 values.'],
    tags: ['hashing', 'collections']
  }),
  java({
    id: 'java-t02', t: 'remove(0) From an ArrayList', z: 'aa', d: 'M', cat: 'dsa',
    desc: 'The ticket queue is an ArrayList, and `remove(0)` shifts every remaining ticket left.',
    code: r`
import java.util.ArrayDeque;
import java.util.Deque;

public class Tickets {
    public static void main(String[] args) {
        Deque<Integer> queue = new ArrayDeque<>();
        for (int i = 0; i < 300000; i++) queue.add(i);
        long checksum = 0;
        while (!queue.isEmpty()) {
            int ticket = queue.poll();
            checksum = (checksum * 31 + ticket) % 1000000007;
        }
        System.out.println(checksum);
    }
}`,
    bug: [
      ['import java.util.ArrayDeque;\nimport java.util.Deque;', 'import java.util.ArrayList;\nimport java.util.List;'],
      ['Deque<Integer> queue = new ArrayDeque<>();', 'List<Integer> queue = new ArrayList<>();'],
      ['queue.poll()', 'queue.remove(0)']
    ],
    out: '684092224',
    why: '`ArrayList.remove(0)` copies the rest of the backing array one slot left, O(n) per call and O(n²) for the queue. `ArrayDeque.poll()` removes the head in O(1). Before: O(n²). After: O(n).',
    hints: ['What does remove(0) do to the other elements?', 'Use a structure designed for queues.', 'Switch to ArrayDeque and poll().'],
    diag: ['queue.remove(0)', 'x', TLE + '\nEach remove(0) at {loc} shifts the remaining elements.'],
    tags: ['queue', 'collections']
  }),
  java({
    id: 'java-t03', t: 'Frequency by Nested Loops', z: 'aa', d: 'M', cat: 'dsa',
    desc: 'The most common value is found by recounting all 100 000 values for each element.',
    code: r`
import java.util.HashMap;
import java.util.Map;

public class Frequent {
    public static void main(String[] args) {
        int n = 100000;
        int[] values = new int[n];
        for (int i = 0; i < n; i++) values[i] = (int) (((long) i * i * 7 + 3) % 1000);
        Map<Integer, Integer> counts = new HashMap<>();
        for (int v : values) counts.merge(v, 1, Integer::sum);
        int bestValue = -1, bestCount = 0;
        for (int v : values) {
            int c = counts.get(v);
            if (c > bestCount) {
                bestValue = v;
                bestCount = c;
            }
        }
        System.out.println(bestValue + " " + bestCount);
    }
}`,
    bug: [
      ['import java.util.HashMap;\nimport java.util.Map;\n\n', ''],
      ['        Map<Integer, Integer> counts = new HashMap<>();\n        for (int v : values) counts.merge(v, 1, Integer::sum);\n', ''],
      ['            int c = counts.get(v);', '            int c = 0;\n            for (int w : values) if (w == v) c++;']
    ],
    out: '178 4000',
    why: 'The inner loop is a full O(n) pass executed n times: 10^10 comparisons. Counting once with `merge` into a HashMap, then reading the count, is O(n). Before: O(n²). After: O(n).',
    hints: ['How often is each value counted?', 'Count in one pass before the search.', 'Use a HashMap with counts.merge(v, 1, Integer::sum).'],
    diag: ['for (int w : values) if (w == v) c++;', 'x', TLE + '\nThe recount at {loc} visits all 100000 values per element.'],
    tags: ['counting', 'collections']
  }),
  java({
    id: 'java-t04', t: 'modPow by Brute Force', z: 'aa', d: 'H', cat: 'dsa',
    desc: '3^(10^12) mod 1 000 000 007 is computed with 10^12 multiplications.',
    code: r`
public class ModPow {
    static long modPow(long base, long exp, long mod) {
        long result = 1;
        base %= mod;
        while (exp > 0) {
            if (exp % 2 == 1) result = result * base % mod;
            base = base * base % mod;
            exp /= 2;
        }
        return result;
    }

    public static void main(String[] args) {
        System.out.println(modPow(3, 1000000000000L, 1000000007));
    }
}`,
    bug: ['        while (exp > 0) {\n            if (exp % 2 == 1) result = result * base % mod;\n            base = base * base % mod;\n            exp /= 2;\n        }', '        for (long i = 0; i < exp; i++) result = result * base % mod;'],
    out: '570188345',
    why: 'The loop is O(exp). Square-and-multiply halves the exponent every step, so it needs O(log exp), about 40 iterations here. Both stay below 2^63 because every factor is reduced modulo 10^9 + 7. Before: O(e). After: O(log e).',
    hints: ['How many multiplications does the loop do?', 'b^e = (b^(e/2))^2, times b if e is odd.', 'Use square-and-multiply.'],
    diag: ['for (long i = 0; i < exp; i++)', 'x', TLE + '\nThe loop at {loc} runs 10^12 times.'],
    tags: ['math', 'exponentiation']
  }),
  java({
    id: 'java-t05', t: 'GCD That Counts Down', z: 'lf', d: 'M', cat: 'dsa',
    desc: '`gcd(10^12, 6)` subtracts the smaller number over and over: about 1.7 * 10^11 iterations.',
    code: r`
public class Gcd {
    static long gcd(long a, long b) {
        while (b != 0) {
            long t = a % b;
            a = b;
            b = t;
        }
        return a;
    }

    public static void main(String[] args) {
        System.out.println(gcd(1000000000000L, 6));
    }
}`,
    bug: ['        while (b != 0) {\n            long t = a % b;\n            a = b;\n            b = t;\n        }', '        while (a != b) {\n            if (a > b) a -= b;\n            else b -= a;\n        }'],
    out: '2',
    why: 'Repeated subtraction takes O(a / b) steps when one number is much larger. Euclid\'s remainder step removes all those subtractions at once and finishes in O(log min(a, b)). Before: O(a / b). After: O(log b).',
    hints: ['How many times does 6 fit into 10^12?', 'A remainder replaces a run of subtractions.', 'Loop on b != 0 with a % b.'],
    diag: ['if (a > b) a -= b;', 'x', TLE + '\nThe subtraction at {loc} repeats about 1.7 * 10^11 times.'],
    tags: ['math', 'gcd']
  }),
  java({
    id: 'java-t06', t: 'Primality in Linear Time', z: 'lf', d: 'E', cat: 'dsa',
    desc: 'Checking whether 1 000 000 000 039 is prime divides by every number below it.',
    code: r`
public class Primes {
    static boolean isPrime(long n) {
        if (n < 2) return false;
        for (long i = 2; i * i <= n; i++) {
            if (n % i == 0) return false;
        }
        return true;
    }

    public static void main(String[] args) {
        System.out.println(isPrime(1000000000039L));
    }
}`,
    bug: ['i * i <= n', 'i < n'],
    out: 'true',
    why: 'Any factorisation n = a * b has min(a, b) <= sqrt(n), so trial division may stop at sqrt(n): 10^6 iterations instead of 10^12. Before: O(n). After: O(sqrt n).',
    hints: ['Divisors come in pairs.', 'One of each pair is at most sqrt(n).', 'Loop while i * i <= n.'],
    diag: ['i < n;', 'x', TLE + '\nFor a prime n the loop at {loc} runs about 10^12 times.'],
    tags: ['math', 'primes']
  }),
  java({
    id: 'java-t07', t: 'Range Queries Without Prefix Sums', z: 'aa', d: 'H', cat: 'dsa',
    desc: '100 000 queries each sum up to 50 000 array elements from scratch.',
    code: r`
public class RangeSums {
    public static void main(String[] args) {
        int n = 100000;
        int[] values = new int[n];
        for (int i = 0; i < n; i++) values[i] = i % 1000;
        long[] prefix = new long[n + 1];
        for (int i = 0; i < n; i++) prefix[i + 1] = prefix[i] + values[i];
        long total = 0;
        for (int q = 0; q < 100000; q++) {
            int left = (int) ((long) q * 7919 % n);
            int right = Math.min(n - 1, left + 50000);
            total += prefix[right + 1] - prefix[left];
        }
        System.out.println(total);
    }
}`,
    bug: [
      ['        long[] prefix = new long[n + 1];\n        for (int i = 0; i < n; i++) prefix[i + 1] = prefix[i] + values[i];\n', ''],
      ['            total += prefix[right + 1] - prefix[left];', '            for (int k = left; k <= right; k++) total += values[k];']
    ],
    out: '1877329125000',
    why: 'Re-adding every range costs O(length) per query, O(n * q) in total (about 4 * 10^9 additions). A prefix-sum array built once answers each query with one subtraction. Before: O(n * q). After: O(n + q).',
    hints: ['Count the additions over all queries.', 'Store running totals once.', 'total += prefix[right + 1] - prefix[left].'],
    diag: ['for (int k = left; k <= right; k++)', 'x', TLE + '\nThe loop at {loc} performs about 4 * 10^9 additions.'],
    tags: ['prefix-sum']
  }),
  java({
    id: 'java-t08', t: 'get(i) on a LinkedList', z: 'rf', d: 'M', cat: 'runtime',
    desc: 'Summing a 200 000-element LinkedList with `get(i)` walks the list from an end on every call.',
    code: r`
import java.util.LinkedList;
import java.util.List;

public class Scores {
    public static void main(String[] args) {
        List<Integer> scores = new LinkedList<>();
        for (int i = 0; i < 200000; i++) scores.add(i % 100);
        long total = 0;
        for (int s : scores) {
            total += s;
        }
        System.out.println(total);
    }
}`,
    bug: ['        for (int s : scores) {\n            total += s;', '        for (int i = 0; i < scores.size(); i++) {\n            total += scores.get(i);'],
    out: '9900000',
    why: '`LinkedList.get(i)` follows i links (from the nearer end), so indexing inside a loop is O(n²): about 10^10 node hops here. The for-each loop uses the iterator, which moves one link per step. Before: O(n²). After: O(n).',
    hints: ['How does a linked list find element i?', 'Indexing is not O(1) for every List.', 'Iterate with for-each instead of get(i).'],
    diag: ['scores.get(i)', 'x', TLE + '\nEach get(i) at {loc} walks up to 100000 nodes.'],
    tags: ['collections', 'linked-list']
  }),

  // =============================================================== Python
  py({
    id: 'py-t01', t: 'Membership Test on a List', z: 'aa', d: 'M', cat: 'dsa',
    desc: '`v not in seen` on a list scans it every time, so counting distinct values among 200 000 numbers is O(n²).',
    code: r`
def count_distinct(values):
    seen = set()
    for v in values:
        if v not in seen:
            seen.add(v)
    return len(seen)


values = [(i * i) % 100003 for i in range(200000)]
print(count_distinct(values))`,
    bug: [['seen = set()', 'seen = []'], ['seen.add(v)', 'seen.append(v)']],
    out: '50002',
    why: '`x in list` compares x with each element: O(len). Done for every value, that is about 10^10 comparisons. `x in set` is a hash lookup, O(1) on average. Before: O(n * d). After: O(n).',
    hints: ['What does "in" cost on a list?', 'Membership is what sets are for.', 'Make seen a set and use add().'],
    diag: ['if v not in seen:', 'x', TLE + '\nThe list membership test at {loc} is O(len(seen)).'],
    tags: ['hashing', 'sets']
  }),
  py({
    id: 'py-t02', t: 'pop(0) Drains the Queue Slowly', z: 'aa', d: 'M', cat: 'dsa',
    desc: '`list.pop(0)` shifts every remaining element, so processing 300 000 tickets is O(n²).',
    code: r`
from collections import deque

queue = deque(range(300000))
checksum = 0
while queue:
    ticket = queue.popleft()
    checksum = (checksum * 31 + ticket) % 1000000007
print(checksum)`,
    bug: [['from collections import deque\n\n', ''], ['deque(range(300000))', 'list(range(300000))'], ['queue.popleft()', 'queue.pop(0)']],
    out: '684092224',
    why: 'A Python list is an array; removing index 0 moves all later elements, O(n) per pop. `collections.deque` pops from the left in O(1). Before: O(n²). After: O(n).',
    hints: ['What happens to the list after pop(0)?', 'Use a double-ended queue.', 'collections.deque with popleft().'],
    diag: ['queue.pop(0)', 'x', TLE + '\nEach pop(0) at {loc} shifts up to 300000 references.'],
    tags: ['queue', 'deque']
  }),
  py({
    id: 'py-t03', t: 'list.count Inside a Loop', z: 'aa', d: 'M', cat: 'dsa',
    desc: 'The most frequent value is found by calling `values.count(v)` for every element: 10^10 comparisons.',
    code: r`
from collections import Counter

values = [(i * i * 7 + 3) % 1000 for i in range(100000)]
counts = Counter(values)
best_value, best_count = -1, 0
for v in values:
    c = counts[v]
    if c > best_count:
        best_value, best_count = v, c
print(best_value, best_count)`,
    bug: [['from collections import Counter\n\n', ''], ['counts = Counter(values)\n', ''], ['c = counts[v]', 'c = values.count(v)']],
    out: '178 4000',
    why: '`list.count` walks the whole list, and it is called once per element: O(n²). `Counter` counts everything in one pass, after which each lookup is O(1). Before: O(n²). After: O(n).',
    hints: ['How long does values.count(v) take?', 'Count every value once.', 'Build a collections.Counter and read counts[v].'],
    diag: ['values.count(v)', 'x', TLE + '\nvalues.count at {loc} scans 100000 items for each element.'],
    tags: ['counting', 'counter']
  }),
  py({
    id: 'py-t04', t: 'Power Loop With a Trillion Steps', z: 'aa', d: 'H', cat: 'dsa',
    desc: '`mod_pow(3, 10**12, 10**9 + 7)` multiplies once per unit of the exponent.',
    code: r`
def mod_pow(base, exp, mod):
    result = 1
    base %= mod
    while exp > 0:
        if exp % 2 == 1:
            result = result * base % mod
        base = base * base % mod
        exp //= 2
    return result


print(mod_pow(3, 10**12, 1000000007))`,
    bug: ['    while exp > 0:\n        if exp % 2 == 1:\n            result = result * base % mod\n        base = base * base % mod\n        exp //= 2', '    for _ in range(exp):\n        result = result * base % mod'],
    out: '570188345',
    alts: [['    result = 1\n    base %= mod\n    while exp > 0:\n        if exp % 2 == 1:\n            result = result * base % mod\n        base = base * base % mod\n        exp //= 2\n    return result', '    return pow(base, exp, mod)']],
    why: 'One multiplication per unit of the exponent is O(exp): 10^12 steps. Square-and-multiply handles one bit of the exponent per step, about 40 steps here (the built-in pow(base, exp, mod) does the same). Before: O(e). After: O(log e).',
    hints: ['How many times does the loop body run?', 'Work through the bits of exp.', 'Square base each step; multiply into result when exp is odd. Or use pow(base, exp, mod).'],
    diag: ['for _ in range(exp):', 'x', TLE + '\nThe loop at {loc} runs 10**12 times.'],
    tags: ['math', 'exponentiation']
  }),
  py({
    id: 'py-t05', t: 'GCD by Repeated Subtraction', z: 'lf', d: 'M', cat: 'dsa',
    desc: '`gcd(10**12, 6)` subtracts 6 about 167 billion times.',
    code: r`
def gcd(a, b):
    while b != 0:
        a, b = b, a % b
    return a


print(gcd(10**12, 6))`,
    bug: ['    while b != 0:\n        a, b = b, a % b', '    while a != b:\n        if a > b:\n            a -= b\n        else:\n            b -= a'],
    out: '2',
    alts: [['    while b != 0:\n        a, b = b, a % b\n    return a', '    import math\n    return math.gcd(a, b)']],
    why: 'Subtracting the smaller number one copy at a time takes O(a / b) steps. Euclid\'s remainder step does all of those subtractions at once, so it finishes in O(log min(a, b)). Before: O(a / b). After: O(log b).',
    hints: ['How many times can 6 be subtracted from 10**12?', 'a % b removes every copy of b at once.', 'Use a, b = b, a % b.'],
    diag: ['a -= b', 'x', TLE + '\nThe subtraction at {loc} repeats about 1.7 * 10**11 times.'],
    tags: ['math', 'gcd']
  }),
  py({
    id: 'py-t06', t: 'Divisors Checked All the Way Up', z: 'lf', d: 'E', cat: 'dsa',
    desc: '`is_prime(1000000000039)` tries every divisor below n.',
    code: r`
def is_prime(n):
    if n < 2:
        return False
    i = 2
    while i * i <= n:
        if n % i == 0:
            return False
        i += 1
    return True


print(is_prime(1000000000039))`,
    bug: ['while i * i <= n:', 'while i < n:'],
    out: 'True',
    why: 'If n = a * b then the smaller factor is at most sqrt(n), so the search can stop at sqrt(n): 10**6 iterations instead of 10**12. Before: O(n). After: O(sqrt n).',
    hints: ['Can both factors of n be larger than sqrt(n)?', 'sqrt(10**12) is 10**6.', 'Loop while i * i <= n.'],
    diag: ['while i < n:', 'x', TLE + '\nFor a prime n the loop at {loc} runs about 10**12 times.'],
    tags: ['math', 'primes']
  }),
  py({
    id: 'py-t07', t: 'sum() of a Slice per Query', z: 'aa', d: 'H', cat: 'dsa',
    desc: 'Each of 100 000 range queries slices and sums up to 50 000 values.',
    code: r`
values = [i % 1000 for i in range(100000)]
n = len(values)
prefix = [0] * (n + 1)
for i, v in enumerate(values):
    prefix[i + 1] = prefix[i] + v

total = 0
for q in range(100000):
    left = (q * 7919) % n
    right = min(n - 1, left + 50000)
    total += prefix[right + 1] - prefix[left]
print(total)`,
    bug: [['prefix = [0] * (n + 1)\nfor i, v in enumerate(values):\n    prefix[i + 1] = prefix[i] + v\n', ''], ['prefix[right + 1] - prefix[left]', 'sum(values[left:right + 1])']],
    out: '1877329125000',
    why: 'Slicing copies the range and `sum` walks it, both O(length), so the queries cost O(n * q) together. A prefix-sum list built once makes each query O(1). Before: O(n * q). After: O(n + q).',
    hints: ['How many elements do all the slices copy?', 'Store running totals.', 'total += prefix[right + 1] - prefix[left].'],
    diag: ['sum(values[left:right + 1])', 'x', TLE + '\nThe slice and sum at {loc} touch about 4 * 10**9 elements in total.'],
    tags: ['prefix-sum']
  }),
  py({
    id: 'py-t08', t: 'Leaderboard Sorted After Every Score', z: 'rf', d: 'M', cat: 'runtime',
    desc: 'To track the best score, the whole board is sorted after each of 200 000 inserts.',
    code: r`
scores = [(i * 7919) % 100003 for i in range(200000)]
board = []
best = 0
for s in scores:
    board.append(s)
    best = max(best, s)
print(best)`,
    bug: ['    best = max(best, s)', '    board.sort()\n    best = board[-1]'],
    out: '100002',
    why: 'Sorting the board after every insert costs at least O(len(board)) each time, O(n²) over the run (or worse). Only the maximum is needed, and a running max updates in O(1). Before: O(n²) or more. After: O(n).',
    hints: ['What does board.sort() cost each time?', 'You only need the largest value.', 'Keep best = max(best, s).'],
    diag: ['board.sort()', 'x', TLE + '\nThe sort at {loc} runs 200000 times over a growing list.'],
    tags: ['sorting']
  })
];
