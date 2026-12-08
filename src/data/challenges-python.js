// challenges-python.js — 54 additional progressive Python challenges (18 Easy, 20 Medium, 16 Hard)
const r = String.raw;
const clean = s => String(s).replace(/^\r?\n/, '').replace(/\r?\n$/, '');

function makePy({ id, title, desc, zone, difficulty, category, buggy, fixed, out, why, hints, diag, alts = [], tags = [] }) {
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
    language: 'python',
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
    tags: ['python', ...tags],
    diag
  };
  if (altSolutions.length) ch.altSolutions = altSolutions;
  return ch;
}

export const extraPythonChallenges = [
  // ================= EASY (18) =================
  makePy({
    id: 'py-exp-01',
    title: 'Accumulator Reset in Loop',
    desc: 'Summing `[4, 7, 9]` prints `9` instead of `20` because `total` resets every iteration.',
    zone: 'bug-village',
    difficulty: 'Easy',
    buggy: r`
nums = [4, 7, 9]
for n in nums:
    total = 0
    total += n
print(total)`,
    fixed: r`
nums = [4, 7, 9]
total = 0
for n in nums:
    total += n
print(total)`,
    out: '20',
    why: '`total = 0` inside the loop resets the accumulator on every item, so only the final value `9` survives. Initialize `total = 0` before the loop.',
    hints: ['What happens to `total` at the start of each iteration?', 'Why does only the last element `9` appear?', 'Move `total = 0` before the `for` loop.'],
    diag: ['total = 0', 'x', 'Expected output: 20\nActual output:   9\ntotal resets to 0 on every iteration ({loc}).'],
    tags: ['loops', 'accumulator']
  }),
  makePy({
    id: 'py-exp-02',
    title: 'Inclusive Upper Bound',
    desc: 'Computing the sum of `1..5` inclusive yields `10` instead of `15`.',
    zone: 'bug-village',
    difficulty: 'Easy',
    buggy: r`
total = 0
for i in range(1, 5):
    total += i
print(total)`,
    fixed: r`
total = 0
for i in range(1, 6):
    total += i
print(total)`,
    out: '15',
    why: '`range(1, 5)` yields `1, 2, 3, 4` and stops before `5`. Use `range(1, 6)` to include `5`.',
    hints: ['What is the last number yielded by `range(1, 5)`?', '`range(start, stop)` excludes `stop`.', 'Change `5` to `6`.'],
    diag: ['range(1, 5)', 'x', 'Expected output: 15\nActual output:   10\nrange(1, 5) stops at 4 ({loc}).'],
    tags: ['loops', 'off-by-one']
  }),
  makePy({
    id: 'py-exp-03',
    title: 'Reversed Slice Step',
    desc: 'Reversing `"debug"` prints an empty string because slice `start` is smaller than `stop` with negative step.',
    zone: 'bug-village',
    difficulty: 'Easy',
    buggy: r`
word = "debug"
print(word[0:5:-1])`,
    fixed: r`
word = "debug"
print(word[::-1])`,
    out: 'gubed',
    why: 'With a negative step `-1`, `word[0:5:-1]` starts at `0` and steps left, never reaching `5`. Omit start and stop (`word[::-1]`) to reverse the whole string.',
    hints: ['In `word[0:5:-1]`, which direction does `-1` step from index `0`?', 'Stepping backward from index 0 stops immediately.', 'Use `word[::-1]`.'],
    diag: ['word[0:5:-1]', 'x', 'Expected output: gubed\nActual output:   (empty)\nNegative step from 0 to 5 yields nothing ({loc}).'],
    tags: ['slicing', 'strings']
  }),
  makePy({
    id: 'py-exp-04',
    title: 'Integer Truncation Trap',
    desc: 'Using `//` discards the half-point in an average calculation that expects `4.5`.',
    zone: 'bug-village',
    difficulty: 'Easy',
    buggy: r`
scores = [4, 5]
avg = sum(scores) // len(scores)
print(avg)`,
    fixed: r`
scores = [4, 5]
avg = sum(scores) / len(scores)
print(avg)`,
    out: '4.5',
    why: '`//` performs floor division, truncating `9 / 2` (`4.5`) down to `4`. Use true division `/` to keep the decimal.',
    hints: ['What is the difference between `/` and `//` in Python 3?', '`9 // 2` discards the `.5`.', 'Replace `//` with `/`.'],
    diag: ['sum(scores) // len(scores)', 'x', 'Expected output: 4.5\nActual output:   4\n// performs floor division ({loc}).'],
    tags: ['division', 'operators']
  }),
  makePy({
    id: 'py-exp-05',
    title: 'Off-by-One Last Index',
    desc: 'Fetching the last element via `len(items)` raises IndexError.',
    zone: 'bug-village',
    difficulty: 'Easy',
    buggy: r`
items = ["a", "b", "c"]
print(items[len(items)])`,
    fixed: r`
items = ["a", "b", "c"]
print(items[len(items) - 1])`,
    out: 'c',
    why: 'A list of length 3 has valid indices `0, 1, 2`. `items[len(items)]` accesses index 3, out of range. Use `len(items) - 1` (or `items[-1]`).',
    hints: ['What is `len(items)` vs the last valid index?', 'Indexing starts at 0.', 'Use `items[len(items) - 1]` or `items[-1]`.'],
    alts: [['items[len(items) - 1]', 'items[-1]']],
    diag: ['items[len(items)]', 'py', 'IndexError: list index out of range'],
    tags: ['lists', 'off-by-one']
  }),
  makePy({
    id: 'py-exp-06',
    title: 'Join vs String Plus',
    desc: 'Joining a list of numbers into comma-separated text fails with TypeError.',
    zone: 'bug-village',
    difficulty: 'Easy',
    buggy: r`
nums = [1, 2, 3]
print(",".join(nums))`,
    fixed: r`
nums = [1, 2, 3]
print(",".join(str(n) for n in nums))`,
    out: '1,2,3',
    why: '`str.join()` requires an iterable of strings, not integers. Convert each element with `str(n)` first.',
    hints: ['What element types does `",".join(...)` expect?', '`nums` contains `int` objects, not `str`.', 'Convert each number using `str(n) for n in nums`.'],
    alts: [['str(n) for n in nums', 'map(str, nums)']],
    diag: ['",".join(nums)', 'py', 'TypeError: sequence item 0: expected str instance, int found'],
    tags: ['strings', 'types']
  }),
  makePy({
    id: 'py-exp-07',
    title: 'Shallow Dict Copy Leak',
    desc: 'Copying `defaults` by reference mutates `defaults` whenever `cfg` is updated.',
    zone: 'bug-village',
    difficulty: 'Easy',
    buggy: r`
defaults = {"retries": 3}
cfg = defaults
cfg["retries"] = 5
print(defaults["retries"])`,
    fixed: r`
defaults = {"retries": 3}
cfg = defaults.copy()
cfg["retries"] = 5
print(defaults["retries"])`,
    out: '3',
    why: '`cfg = defaults` aliases the same dictionary object. Mutating `cfg` modifies `defaults`. Use `defaults.copy()` to make a separate dictionary.',
    hints: ['Are `cfg` and `defaults` two different dicts or the same object?', 'Assignment in Python binds another name to the same dict.', 'Use `defaults.copy()`.'],
    alts: [['defaults.copy()', 'dict(defaults)']],
    diag: ['cfg = defaults', 'x', 'Expected output: 3\nActual output:   5\ncfg aliases defaults ({loc}).'],
    tags: ['dict', 'aliasing']
  }),
  makePy({
    id: 'py-exp-08',
    title: 'Wrong While Update Step',
    desc: 'Counting down from 3 to 1 skips `2` or loops wrong because `n` steps by `+1` instead of `-1`.',
    zone: 'bug-village',
    difficulty: 'Easy',
    buggy: r`
n = 3
out = []
while n > 0 and len(out) < 5:
    out.append(n)
    n += 1
print(out)`,
    fixed: r`
n = 3
out = []
while n > 0 and len(out) < 5:
    out.append(n)
    n -= 1
print(out)`,
    out: '[3, 2, 1]',
    why: 'The countdown starts at `3` and tests `n > 0`, but `n += 1` counts up instead of down. Use `n -= 1`.',
    hints: ['Trace `n` on each step: `3, 4, 5, ...`', 'Which direction should `n` move to reach `0`?', 'Change `n += 1` to `n -= 1`.'],
    diag: ['n += 1', 'x', 'Expected output: [3, 2, 1]\nActual output:   [3, 4, 5, 6, 7]\nn increments instead of decrementing ({loc}).'],
    tags: ['loops', 'while']
  }),
  makePy({
    id: 'py-exp-09',
    title: 'Membership vs Equality Precedence',
    desc: 'Checking `not "a" in ["a", "b"]` vs `"x" == "x" in ["y"]` — here `not x == y` is miswritten as `(not x) in items`.',
    zone: 'bug-village',
    difficulty: 'Easy',
    buggy: r`
items = ["bug", "fix"]
target = "patch"
print((not target) in items)`,
    fixed: r`
items = ["bug", "fix"]
target = "patch"
print(target not in items)`,
    out: 'True',
    why: '`(not target)` evaluates to `False` (a boolean), and `False in ["bug", "fix"]` is `False`! Always write `target not in items`.',
    hints: ['What does `(not "patch")` evaluate to?', '`False in ["bug", "fix"]` checks if boolean `False` is in the list.', 'Use `target not in items`.'],
    alts: [['target not in items', 'not (target in items)']],
    diag: ['(not target) in items', 'x', 'Expected output: True\nActual output:   False\n(not target) evaluates to False before checking membership ({loc}).'],
    tags: ['operators', 'precedence']
  }),
  makePy({
    id: 'py-exp-10',
    title: 'Tuple Single-Element Trap',
    desc: 'Wrapping one item in `("ok")` creates a `str`, not a 1-element `tuple`, so `len(tags)` counts characters.',
    zone: 'bug-village',
    difficulty: 'Easy',
    buggy: r`
tags = ("ok")
print(len(tags))`,
    fixed: r`
tags = ("ok",)
print(len(tags))`,
    out: '1',
    why: 'Parentheses alone around `"ok"` only group an expression; a trailing comma `("ok",)` is what creates a single-element tuple.',
    hints: ['What is `type(("ok"))` in Python?', 'Without a comma, `("ok")` is just a string of length 2.', 'Add a trailing comma: `("ok",)`.'],
    diag: ['tags = ("ok")', 'x', 'Expected output: 1\nActual output:   2\n("ok") is a str, not a 1-tuple ({loc}).'],
    tags: ['tuples', 'types']
  }),
  makePy({
    id: 'py-exp-11',
    title: 'List Append Returns None',
    desc: 'Reassigning `nums = nums.append(4)` sets `nums` to `None`.',
    zone: 'bug-village',
    difficulty: 'Easy',
    buggy: r`
nums = [1, 2, 3]
nums = nums.append(4)
print(nums)`,
    fixed: r`
nums = [1, 2, 3]
nums.append(4)
print(nums)`,
    out: '[1, 2, 3, 4]',
    why: '`list.append()` mutates the list in-place and returns `None`. Assigning its return value overwrites `nums` with `None`.',
    hints: ['What does `nums.append(4)` return?', 'Mutating list methods return `None`.', 'Call `nums.append(4)` without assigning `nums =`.'],
    diag: ['nums = nums.append(4)', 'x', 'Expected output: [1, 2, 3, 4]\nActual output:   None\nlist.append() returns None ({loc}).'],
    tags: ['lists', 'methods']
  }),
  makePy({
    id: 'py-exp-12',
    title: 'Boolean Or-String Default Trap',
    desc: 'Checking `if name == "Alice" or "Bob":` is always truthy because non-empty `"Bob"` is True.',
    zone: 'bug-village',
    difficulty: 'Easy',
    buggy: r`
name = "Eve"
if name == "Alice" or "Bob":
    print("Allowed")
else:
    print("Denied")`,
    fixed: r`
name = "Eve"
if name == "Alice" or name == "Bob":
    print("Allowed")
else:
    print("Denied")`,
    out: 'Denied',
    why: '`name == "Alice" or "Bob"` parses as `(name == "Alice") or ("Bob")`. Because `"Bob"` is a non-empty string, it is always truthy, allowing `"Eve"` in! Compare `name == "Bob"` explicitly.',
    hints: ['How does Python parse `name == "Alice" or "Bob"`?', 'Is `"Bob"` ever falsy?', 'Write `name == "Alice" or name == "Bob"` (or `name in ("Alice", "Bob")`).'],
    alts: [['name == "Alice" or name == "Bob"', 'name in ("Alice", "Bob")'], ['name == "Alice" or name == "Bob"', 'name in ["Alice", "Bob"]']],
    diag: ['name == "Alice" or "Bob"', 'x', 'Expected output: Denied\nActual output:   Allowed\nNon-empty string "Bob" is always truthy ({loc}).'],
    tags: ['booleans', 'precedence']
  }),
  makePy({
    id: 'py-exp-13',
    title: 'String Replace Ignored Return',
    desc: 'Calling `s.replace(...)` without reassigning leaves the original string untouched.',
    zone: 'bug-village',
    difficulty: 'Easy',
    buggy: r`
msg = "bug_fixed"
msg.replace("_", "-")
print(msg)`,
    fixed: r`
msg = "bug_fixed"
msg = msg.replace("_", "-")
print(msg)`,
    out: 'bug-fixed',
    why: 'Python strings are immutable. `msg.replace(...)` returns a new string rather than changing `msg` in place. Assign `msg = msg.replace(...)`.',
    hints: ['Do Python strings mutate in place?', 'What happens to the return value of `msg.replace("_", "-")`?', 'Assign `msg = msg.replace("_", "-")`.'],
    diag: ['msg.replace("_", "-")', 'x', 'Expected output: bug-fixed\nActual output:   bug_fixed\nstr.replace() returns a new string ({loc}).'],
    tags: ['strings', 'immutability']
  }),
  makePy({
    id: 'py-exp-14',
    title: 'Swapped Min/Max Accumulator',
    desc: 'Finding the minimum starts `best = 0`, which fails when all inputs are positive (`[5, 8, 3]`).',
    zone: 'bug-village',
    difficulty: 'Easy',
    buggy: r`
nums = [5, 8, 3]
best = 0
for n in nums:
    if n < best:
        best = n
print(best)`,
    fixed: r`
nums = [5, 8, 3]
best = nums[0]
for n in nums:
    if n < best:
        best = n
print(best)`,
    out: '3',
    why: 'Initializing `best = 0` means no positive number in `[5, 8, 3]` is `< 0`, so `best` stays `0` instead of `3`. Initialize `best = nums[0]`.',
    hints: ['Is any number in `[5, 8, 3]` less than `0`?', 'Initializing `best` to `0` invents a value smaller than all elements.', 'Start with `best = nums[0]`.'],
    diag: ['best = 0', 'x', 'Expected output: 3\nActual output:   0\nNo element in [5, 8, 3] is < 0 ({loc}).'],
    tags: ['loops', 'logic']
  }),
  makePy({
    id: 'py-exp-15',
    title: 'Strip Strips Characters Not Suffix',
    desc: 'Using `s.rstrip(".py")` on `"happy.py"` strips the `y` and `p` from `"happy"` too!',
    zone: 'logic-forest',
    difficulty: 'Easy',
    buggy: r`
name = "happy.py"
print(name.rstrip(".py"))`,
    fixed: r`
name = "happy.py"
print(name.removesuffix(".py"))`,
    out: 'happy',
    why: '`str.rstrip(".py")` removes any trailing character in the SET `{".", "p", "y"}`, turning `"happy.py"` into `"ha"`! Use `removesuffix(".py")` to remove an exact suffix.',
    hints: ['Does `rstrip(".py")` treat `".py"` as a suffix or a set of characters?', 'Notice `p` and `y` at the end of `"happy"` get stripped too.', 'Use `name.removesuffix(".py")`.'],
    diag: ['name.rstrip(".py")', 'x', 'Expected output: happy\nActual output:   ha\nrstrip() removes any character in {".", "p", "y"} ({loc}).'],
    tags: ['strings', 'methods']
  }),
  makePy({
    id: 'py-exp-16',
    title: 'Dict Update Key Overwrite',
    desc: 'Setting `seen[x] = False` unconditionally hides earlier occurrences.',
    zone: 'logic-forest',
    difficulty: 'Easy',
    buggy: r`
counts = {}
for ch in "abca":
    counts[ch] = 1
print(counts["a"])`,
    fixed: r`
counts = {}
for ch in "abca":
    counts[ch] = counts.get(ch, 0) + 1
print(counts["a"])`,
    out: '2',
    why: '`counts[ch] = 1` overwrites the count to `1` every time `ch` appears instead of incrementing it. Use `counts.get(ch, 0) + 1`.',
    hints: ['What happens the second time `"a"` is seen?', '`counts[ch] = 1` resets it instead of incrementing.', 'Use `counts[ch] = counts.get(ch, 0) + 1`.'],
    diag: ['counts[ch] = 1', 'x', 'Expected output: 2\nActual output:   1\ncounts[ch] is overwritten to 1 instead of incremented ({loc}).'],
    tags: ['dict', 'counting']
  }),
  makePy({
    id: 'py-exp-17',
    title: 'Enumerate Start Off-by-One',
    desc: 'Printing 1-based line numbers outputs `0: a` because `enumerate` defaults to start=0.',
    zone: 'logic-forest',
    difficulty: 'Easy',
    buggy: r`
lines = ["first", "second"]
for idx, text in enumerate(lines):
    print(f"{idx}:{text}")`,
    fixed: r`
lines = ["first", "second"]
for idx, text in enumerate(lines, start=1):
    print(f"{idx}:{text}")`,
    out: '1:first\n2:second',
    why: '`enumerate(lines)` starts counting at `0` by default. Pass `start=1` (or `enumerate(lines, 1)`) for 1-based numbering.',
    hints: ['What is the default starting index of `enumerate()`?', 'Pass `start=1` as the second argument.', 'Write `enumerate(lines, start=1)` (or `enumerate(lines, 1)`).'],
    alts: [['enumerate(lines, start=1)', 'enumerate(lines, 1)']],
    diag: ['enumerate(lines)', 'x', 'Expected output:\n1:first\n2:second\nActual output:\n0:first\n1:second ({loc}).'],
    tags: ['loops', 'enumerate']
  }),
  makePy({
    id: 'py-exp-18',
    title: 'True Division Instead of Floor',
    desc: 'Computing whole minutes and remaining seconds prints `2.0833...m 5s` instead of `2m 5s`.',
    zone: 'logic-forest',
    difficulty: 'Easy',
    buggy: r`
total_sec = 125
mins = total_sec / 60
secs = total_sec % 60
print(f"{mins}m {secs}s")`,
    fixed: r`
total_sec = 125
mins = total_sec // 60
secs = total_sec % 60
print(f"{mins}m {secs}s")`,
    out: '2m 5s',
    why: '`125 / 60` uses true float division (`2.0833...`). Use floor division `//` (`125 // 60`) to get whole integer minutes (`2`).',
    hints: ['Which division operator produces whole integer minutes?', '`/` returns a float `2.0833...`.', 'Replace `/` with `//` on the `mins` line.'],
    diag: ['mins = total_sec / 60', 'x', 'Expected output: 2m 5s\nActual output:   2.0833333333333335m 5s\nTrue division / produced a float instead of integer floor division // ({loc}).'],
    tags: ['math', 'operators']
  }),

  // ================= MEDIUM (20) =================
  makePy({
    id: 'py-exp-19',
    title: 'Shallow Nested Copy Mutation',
    desc: '`copy.copy()` only copies the outer dictionary, so modifying a nested list mutates the original template too.',
    zone: 'logic-forest',
    difficulty: 'Medium',
    category: 'memory',
    buggy: r`
import copy

template = {"tags": ["base"]}
clone = copy.copy(template)
clone["tags"].append("extra")
print(template["tags"])`,
    fixed: r`
import copy

template = {"tags": ["base"]}
clone = copy.deepcopy(template)
clone["tags"].append("extra")
print(template["tags"])`,
    out: "['base']",
    why: '`copy.copy()` creates a shallow copy: `clone["tags"]` still points to the exact same list object as `template["tags"]`. Use `copy.deepcopy()` when copying nested mutable structures.',
    hints: ['Does `copy.copy()` copy inner lists inside a dictionary?', '`clone["tags"]` and `template["tags"]` still share the same list.', 'Use `copy.deepcopy(template)`.'],
    diag: ['copy.copy(template)', 'x', "Expected output: ['base']\nActual output:   ['base', 'extra']\nShallow copy shares the inner list ({loc})."],
    tags: ['copy', 'aliasing']
  }),
  makePy({
    id: 'py-exp-20',
    title: 'Closure Without Nonlocal',
    desc: 'Incrementing `count` inside a nested closure raises `UnboundLocalError`.',
    zone: 'logic-forest',
    difficulty: 'Medium',
    category: 'scope',
    buggy: r`
def make_counter():
    count = 0
    def inc():
        count += 1
        return count
    return inc

c = make_counter()
print(c())`,
    fixed: r`
def make_counter():
    count = 0
    def inc():
        nonlocal count
        count += 1
        return count
    return inc

c = make_counter()
print(c())`,
    out: '1',
    why: 'Assigning `count += 1` inside `inc()` causes Python to treat `count` as a local variable of `inc`, which has not been assigned yet (`UnboundLocalError`). Declare `nonlocal count`.',
    hints: ['Why does Python think `count` is local to `inc()`?', 'Rebinding an enclosing variable requires a keyword.', 'Add `nonlocal count` inside `inc()`.'],
    diag: ['count += 1', 'py', "UnboundLocalError: cannot access local variable 'count' where it is not associated with a value"],
    tags: ['closures', 'scope']
  }),
  makePy({
    id: 'py-exp-21',
    title: 'Late-Binding Comprehension Closures',
    desc: 'Generator of lambdas shares the loop variable `i`, returning `[4, 4, 4]` instead of `[0, 2, 4]`.',
    zone: 'logic-forest',
    difficulty: 'Medium',
    category: 'scope',
    buggy: r`
multipliers = [lambda x: x * i for i in range(3)]
print([m(2) for m in multipliers])`,
    fixed: r`
multipliers = [lambda x, i=i: x * i for i in range(3)]
print([m(2) for m in multipliers])`,
    out: '[0, 2, 4]',
    why: 'Closures look up `i` when called, after the comprehension finishes and `i == 2`. Binding `i=i` as a default parameter captures each iteration’s value at definition time.',
    hints: ['What is `i` when `m(2)` is finally called?', 'All three lambdas share the final value `i = 2`.', 'Capture `i` in a default parameter: `lambda x, i=i: x * i`.'],
    diag: ['lambda x: x * i', 'x', 'Expected output: [0, 2, 4]\nActual output:   [4, 4, 4]\nLate binding captures final i=2 ({loc}).'],
    tags: ['closures', 'lambdas']
  }),
  makePy({
    id: 'py-exp-22',
    title: 'Mutating Dict During Iteration',
    desc: 'Deleting keys from a dictionary while iterating over `.keys()` raises `RuntimeError`.',
    zone: 'runtime-factory',
    difficulty: 'Medium',
    category: 'runtime',
    buggy: r`
scores = {"a": 0, "b": 5, "c": 0}
for k in scores.keys():
    if scores[k] == 0:
        del scores[k]
print(scores)`,
    fixed: r`
scores = {"a": 0, "b": 5, "c": 0}
for k in list(scores.keys()):
    if scores[k] == 0:
        del scores[k]
print(scores)`,
    out: "{'b': 5}",
    why: 'Dict views (`scores.keys()`) cannot change size during iteration. Iterate over a snapshot `list(scores.keys())` (or rebuild with a dict comprehension).',
    hints: ['Why does Python forbid `del scores[k]` while iterating `scores.keys()`?', 'Create a separate list of keys first.', 'Use `list(scores.keys())` (or `list(scores)`).'],
    alts: [['list(scores.keys())', 'list(scores)']],
    diag: ['for k in scores.keys():', 'py', 'RuntimeError: dictionary changed size during iteration'],
    tags: ['dict', 'iteration']
  }),
  makePy({
    id: 'py-exp-23',
    title: 'Zip Truncates Longer List',
    desc: 'Pairing two unequal-length lists with `zip` drops the trailing item in the longer list.',
    zone: 'logic-forest',
    difficulty: 'Medium',
    category: 'logic',
    buggy: r`
keys = ["a", "b", "c"]
vals = [1, 2]
print(list(zip(keys, vals)))`,
    fixed: r`
from itertools import zip_longest

keys = ["a", "b", "c"]
vals = [1, 2]
print(list(zip_longest(keys, vals, fillvalue=0)))`,
    out: "[('a', 1), ('b', 2), ('c', 0)]",
    why: '`zip()` stops as soon as the shortest iterable is exhausted, silently dropping `"c"`. Use `itertools.zip_longest(..., fillvalue=0)` to pad missing entries.',
    hints: ['When does `zip(keys, vals)` stop?', 'Key `"c"` was dropped because `vals` only has 2 elements.', 'Import `zip_longest` from `itertools` with `fillvalue=0`.'],
    diag: ['zip(keys, vals)', 'x', "Expected output: [('a', 1), ('b', 2), ('c', 0)]\nActual output:   [('a', 1), ('b', 2)]\nzip() stops at the shortest iterable ({loc})."],
    tags: ['itertools', 'zip']
  }),
  makePy({
    id: 'py-exp-24',
    title: 'Mutable Default Cache in Method',
    desc: 'Two different `Bucket` instances share the same default list argument.',
    zone: 'logic-forest',
    difficulty: 'Medium',
    category: 'oop',
    buggy: r`
class Bucket:
    def __init__(self, items=[]):
        self.items = items

a = Bucket()
b = Bucket()
a.items.append("x")
print(b.items)`,
    fixed: r`
class Bucket:
    def __init__(self, items=None):
        self.items = [] if items is None else list(items)

a = Bucket()
b = Bucket()
a.items.append("x")
print(b.items)`,
    out: '[]',
    why: 'Default parameter `items=[]` is created once at function definition time, so `a.items` and `b.items` reference the exact same list. Default to `None` and allocate a new list per instance.',
    hints: ['When is `items=[]` evaluated in `def __init__`?', 'Both `a` and `b` receive the same default list object.', 'Use `items=None` and initialize `[]` inside `__init__`.'],
    diag: ['def __init__(self, items=[]):', 'x', "Expected output: []\nActual output:   ['x']\nMutable default list is shared across instances ({loc})."],
    tags: ['oop', 'default-args']
  }),
  makePy({
    id: 'py-exp-25',
    title: 'Broken Recursive Sum Base Case',
    desc: 'Recursive sum skips `nums[0]` when base case checks `len(nums) == 1` returning `0`.',
    zone: 'logic-forest',
    difficulty: 'Medium',
    category: 'logic',
    buggy: r`
def rec_sum(nums):
    if len(nums) <= 1:
        return 0
    return nums[0] + rec_sum(nums[1:])

print(rec_sum([2, 4, 6]))`,
    fixed: r`
def rec_sum(nums):
    if not nums:
        return 0
    return nums[0] + rec_sum(nums[1:])

print(rec_sum([2, 4, 6]))`,
    out: '12',
    why: 'Returning `0` when `len(nums) == 1` discards the last element `6`! Only an empty list (`if not nums:`) has a sum of `0`.',
    hints: ['Trace `rec_sum([6])`: what should it return?', 'Returning `0` for a 1-element list drops the final item.', 'Check `if not nums:` (or `len(nums) == 0`) instead of `<= 1`.'],
    alts: [['if not nums:', 'if len(nums) == 0:']],
    diag: ['if len(nums) <= 1:', 'x', 'Expected output: 12\nActual output:   6\nBase case discards the 1-element list ({loc}).'],
    tags: ['recursion', 'base-case']
  }),
  makePy({
    id: 'py-exp-26',
    title: 'Unbound Local Shadowing Global',
    desc: 'Reading `limit` inside a function before assigning `limit += 10` causes `UnboundLocalError`.',
    zone: 'runtime-factory',
    difficulty: 'Medium',
    category: 'scope',
    buggy: r`
limit = 100

def bump():
    if limit < 200:
        limit += 10

bump()
print(limit)`,
    fixed: r`
limit = 100

def bump():
    global limit
    if limit < 200:
        limit += 10

bump()
print(limit)`,
    out: '110',
    why: 'Because `limit += 10` assigns to `limit` inside `bump()`, Python treats `limit` as local everywhere in `bump()`, making `if limit < 200:` fail with `UnboundLocalError`. Add `global limit`.',
    hints: ['Why does `if limit < 200:` fail even though `limit` is defined at module level?', 'Any assignment to `limit` inside a function makes it local unless declared otherwise.', 'Add `global limit` at the top of `bump()`.'],
    diag: ['if limit < 200:', 'py', "UnboundLocalError: cannot access local variable 'limit' where it is not associated with a value"],
    tags: ['scope', 'global']
  }),
  makePy({
    id: 'py-exp-27',
    title: 'Removing Duplicates Loses Order',
    desc: 'Using `set()` to deduplicate scrambles the original order when `dict.fromkeys` preserves insertion order.',
    zone: 'memory-graveyard',
    difficulty: 'Medium',
    category: 'dsa',
    buggy: r`
items = [3, 1, 3, 2, 1]
unique = list(set(items))
print(unique)`,
    fixed: r`
items = [3, 1, 3, 2, 1]
unique = list(dict.fromkeys(items))
print(unique)`,
    out: "[3, 1, 2]",
    why: '`set()` is unordered and hashes items arbitrarily, destroying the `[3, 1, 2]` order. `list(dict.fromkeys(items))` deduplicates while preserving first-seen order.',
    hints: ['Does `set(items)` preserve the order `[3, 1, 2]`?', 'Dictionaries in Python 3.7+ preserve insertion order.', 'Use `list(dict.fromkeys(items))`.'],
    diag: ['list(set(items))', 'x', "Expected output: [3, 1, 2]\nActual output:   [1, 2, 3] (the set re-ordered the items) ({loc})."],
    tags: ['sets', 'dict', 'dedup']
  }),
  makePy({
    id: 'py-exp-28',
    title: 'Passing Mutated List Without Slice',
    desc: 'Sorting a list in-place inside a helper unexpectedly mutates the caller’s original sequence.',
    zone: 'runtime-factory',
    difficulty: 'Medium',
    category: 'logic',
    buggy: r`
def median(vals):
    vals.sort()
    return vals[len(vals) // 2]

raw = [30, 10, 20]
m = median(raw)
print(m, raw)`,
    fixed: r`
def median(vals):
    s = sorted(vals)
    return s[len(s) // 2]

raw = [30, 10, 20]
m = median(raw)
print(m, raw)`,
    out: '20 [30, 10, 20]',
    why: '`vals.sort()` mutates the caller’s `raw` list in-place! Use `sorted(vals)` to sort a new copy without side effects.',
    hints: ['Why did `raw` change from `[30, 10, 20]` to `[10, 20, 30]`?', '`vals.sort()` mutates the passed-in list.', 'Use `s = sorted(vals)` instead.'],
    diag: ['vals.sort()', 'x', 'Expected output: 20 [30, 10, 20]\nActual output:   20 [10, 20, 30]\nvals.sort() mutated the caller list ({loc}).'],
    tags: ['sorting', 'side-effects']
  }),
  makePy({
    id: 'py-exp-29',
    title: 'Dict Setdefault Evaluates Value Eagerly',
    desc: 'Calling `setdefault` with a counter function increments the counter even when the key already exists.',
    zone: 'runtime-factory',
    difficulty: 'Medium',
    category: 'logic',
    buggy: r`
calls = 0
def make_id():
    global calls
    calls += 1
    return calls

cache = {"a": 1}
cache.setdefault("a", make_id())
print(calls)`,
    fixed: r`
calls = 0
def make_id():
    global calls
    calls += 1
    return calls

cache = {"a": 1}
if "a" not in cache:
    cache["a"] = make_id()
print(calls)`,
    out: '0',
    why: 'Python evaluates function arguments eagerly before calling `cache.setdefault(...)`, so `make_id()` executes even though `"a"` is already present! Guard with `if "a" not in cache:`.',
    hints: ['When does `make_id()` execute in `cache.setdefault("a", make_id())`?', 'Arguments to a method call are evaluated BEFORE the method runs.', 'Replace `setdefault` with `if "a" not in cache: cache["a"] = make_id()`.'],
    diag: ['cache.setdefault("a", make_id())', 'x', 'Expected output: 0\nActual output:   1\nmake_id() was evaluated eagerly even though "a" existed ({loc}).'],
    tags: ['dict', 'evaluation-order']
  }),
  makePy({
    id: 'py-exp-30',
    title: 'Sliding Window Shrink Condition',
    desc: 'Using `if` instead of `while` shrinks the sliding window only once when total exceeds target.',
    zone: 'algorithm-arena',
    difficulty: 'Medium',
    category: 'dsa',
    buggy: r`
def min_subarray(nums, target):
    left = cur = 0
    best = float("inf")
    for right, val in enumerate(nums):
        cur += val
        if cur >= target:
            best = min(best, right - left + 1)
            cur -= nums[left]
            left += 1
    return best

print(min_subarray([1, 1, 1, 5], 5))`,
    fixed: r`
def min_subarray(nums, target):
    left = cur = 0
    best = float("inf")
    for right, val in enumerate(nums):
        cur += val
        while cur >= target:
            best = min(best, right - left + 1)
            cur -= nums[left]
            left += 1
    return best

print(min_subarray([1, 1, 1, 5], 5))`,
    out: '1',
    why: 'When `nums = [1, 1, 1, 5]` and `target = 5`, reaching `5` requires shrinking `left` multiple times to reach length `1`. An `if` shrinks only once (giving `4`). Use `while cur >= target:`.',
    hints: ['Trace when `right = 3` (`val = 5`) and `left = 0`.', 'How many times does `left` advance with `if cur >= target:`?', 'Change `if cur >= target:` to `while cur >= target:`.'],
    diag: ['if cur >= target:', 'x', 'Expected output: 1\nActual output:   4\nif shrinks the window only once instead of while cur >= target ({loc}).'],
    tags: ['sliding-window', 'algorithms']
  }),
  makePy({
    id: 'py-exp-31',
    title: 'BFS Shortest Path Counts Nodes Not Edges',
    desc: 'Counting steps in BFS increments distance inside the neighbor loop instead of storing per-node distance.',
    zone: 'algorithm-arena',
    difficulty: 'Medium',
    category: 'dsa',
    buggy: r`
from collections import deque

def shortest(graph, start, goal):
    q = deque([start])
    seen = {start}
    steps = 0
    while q:
        node = q.popleft()
        if node == goal:
            return steps
        for nxt in graph[node]:
            if nxt not in seen:
                seen.add(nxt)
                q.append(nxt)
                steps += 1
    return -1

g = {0: [1, 2], 1: [3], 2: [], 3: []}
print(shortest(g, 0, 3))`,
    fixed: r`
from collections import deque

def shortest(graph, start, goal):
    q = deque([(start, 0)])
    seen = {start}
    while q:
        node, steps = q.popleft()
        if node == goal:
            return steps
        for nxt in graph[node]:
            if nxt not in seen:
                seen.add(nxt)
                q.append((nxt, steps + 1))
    return -1

g = {0: [1, 2], 1: [3], 2: [], 3: []}
print(shortest(g, 0, 3))`,
    out: '2',
    why: 'A single `steps += 1` counter increments for every visited node across all branches (returning `3` instead of `2`!). Store `(node, steps)` per queue entry.',
    hints: ['Why does `steps` equal `3` when the path `0 -> 1 -> 3` has only 2 edges?', 'Sibling node `2` also incremented `steps`.', 'Store `(node, steps)` in the queue and enqueue `(nxt, steps + 1)`.'],
    diag: ['steps += 1', 'x', 'Expected output: 2\nActual output:   3\nGlobal steps counts total visited nodes instead of path depth ({loc}).'],
    tags: ['bfs', 'graphs']
  }),
  makePy({
    id: 'py-exp-32',
    title: 'Reversed Binary Search Condition',
    desc: 'Searching a descending array moves `low` and `high` the wrong way.',
    zone: 'algorithm-arena',
    difficulty: 'Medium',
    category: 'dsa',
    buggy: r`
def find_desc(arr, target):
    lo, hi = 0, len(arr) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        if arr[mid] == target:
            return mid
        elif arr[mid] < target:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1

print(find_desc([90, 70, 50, 30, 10], 70))`,
    fixed: r`
def find_desc(arr, target):
    lo, hi = 0, len(arr) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        if arr[mid] == target:
            return mid
        elif arr[mid] > target:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1

print(find_desc([90, 70, 50, 30, 10], 70))`,
    out: '1',
    why: 'In a descending array, larger values are on the LEFT and smaller values are on the RIGHT. When `arr[mid] < target`, search left (`hi = mid - 1`); when `arr[mid] > target`, search right (`lo = mid + 1`).',
    hints: ['Is `arr` sorted ascending or descending?', 'If `arr[mid] == 50` and `target == 70`, which half contains `70`?', 'Change `arr[mid] < target` to `arr[mid] > target`.'],
    diag: ['elif arr[mid] < target:', 'x', 'Expected output: 1\nActual output:   -1\nArray is descending, so larger values lie to the left ({loc}).'],
    tags: ['binary-search', 'dsa']
  }),
  makePy({
    id: 'py-exp-33',
    title: 'Two-Sum Reuses Same Element',
    desc: 'Checking `target - num in index_map` before updating or without checking `i != j` lets `3 + 3 = 6` match the same index twice.',
    zone: 'memory-graveyard',
    difficulty: 'Medium',
    category: 'dsa',
    buggy: r`
def two_sum(nums, target):
    seen = {n: i for i, n in enumerate(nums)}
    for i, n in enumerate(nums):
        comp = target - n
        if comp in seen:
            return [i, seen[comp]]
    return []

print(two_sum([3, 2, 4], 6))`,
    fixed: r`
def two_sum(nums, target):
    seen = {}
    for i, n in enumerate(nums):
        comp = target - n
        if comp in seen:
            return [seen[comp], i]
        seen[n] = i
    return []

print(two_sum([3, 2, 4], 6))`,
    out: '[1, 2]',
    why: 'Pre-building `seen` allows `n = 3` at index `0` to match itself (`6 - 3 = 3` at index `0`), returning `[0, 0]`. Check `comp in seen` BEFORE inserting `seen[n] = i` (or require `seen[comp] != i`).',
    hints: ['Trace `two_sum([3, 2, 4], 6)` on index `0` (`n = 3`).', 'Can index `0` be paired with itself?', 'Insert into `seen` only after checking for the complement.'],
    diag: ['if comp in seen:', 'x', 'Expected output: [1, 2]\nActual output:   [0, 0]\nIndex 0 matched itself ({loc}).'],
    tags: ['hashmap', 'two-sum']
  }),
  makePy({
    id: 'py-exp-34',
    title: 'Greedy Interval Sort Key',
    desc: 'Activity selection sorts intervals by start time instead of end time, picking fewer intervals.',
    zone: 'algorithm-arena',
    difficulty: 'Medium',
    category: 'dsa',
    buggy: r`
def max_meetings(intervals):
    intervals = sorted(intervals, key=lambda x: x[0])
    count, end = 0, float("-inf")
    for s, e in intervals:
        if s >= end:
            count += 1
            end = e
    return count

print(max_meetings([(0, 10), (1, 2), (3, 4)]))`,
    fixed: r`
def max_meetings(intervals):
    intervals = sorted(intervals, key=lambda x: x[1])
    count, end = 0, float("-inf")
    for s, e in intervals:
        if s >= end:
            count += 1
            end = e
    return count

print(max_meetings([(0, 10), (1, 2), (3, 4)]))`,
    out: '2',
    why: 'Greedy interval scheduling must pick the interval that finishes earliest (`key=lambda x: x[1]`), not the one that starts earliest (`x[0]`). Sorting by `x[0]` picks `(0, 10)` and blocks `(1, 2)` and `(3, 4)`.',
    hints: ['Why does `(0, 10)` block both `(1, 2)` and `(3, 4)`?', 'Which property should greedy interval selection sort by?', 'Sort by end time: `key=lambda x: x[1]`.'],
    diag: ['key=lambda x: x[0]', 'x', 'Expected output: 2\nActual output:   1\nGreedy interval scheduling must sort by end time x[1] ({loc}).'],
    tags: ['greedy', 'sorting']
  }),
  makePy({
    id: 'py-exp-35',
    title: 'DP Coin Change Overwrites With Inf',
    desc: 'Initializing `dp[0] = float("inf")` or missing `dp[0] = 0` prevents any coin sum from improving.',
    zone: 'algorithm-arena',
    difficulty: 'Medium',
    category: 'dsa',
    buggy: r`
def min_coins(coins, amount):
    dp = [float("inf")] * (amount + 1)
    for a in range(1, amount + 1):
        for c in coins:
            if a - c >= 0:
                dp[a] = min(dp[a], dp[a - c] + 1)
    return dp[amount] if dp[amount] != float("inf") else -1

print(min_coins([1, 2, 5], 11))`,
    fixed: r`
def min_coins(coins, amount):
    dp = [float("inf")] * (amount + 1)
    dp[0] = 0
    for a in range(1, amount + 1):
        for c in coins:
            if a - c >= 0:
                dp[a] = min(dp[a], dp[a - c] + 1)
    return dp[amount] if dp[amount] != float("inf") else -1

print(min_coins([1, 2, 5], 11))`,
    out: '3',
    why: '`dp[0]` remained `inf`, so `dp[c] = min(inf, inf + 1)` stayed `inf` for every amount! Base case `dp[0] = 0` is required so zero coins make amount `0`.',
    hints: ['What is `dp[0]` before the loops begin?', 'How many coins are needed to make amount `0`?', 'Set `dp[0] = 0` after initializing `dp`.'],
    diag: ['dp = [float("inf")]', 'x', 'Expected output: 3\nActual output:   -1\ndp[0] was never initialized to 0 ({loc}).'],
    tags: ['dp', 'algorithms']
  }),
  makePy({
    id: 'py-exp-36',
    title: 'Parenthesis Matching Extra Open',
    desc: 'Returning `True` at the end ignores unclosed opening brackets left on the stack.',
    zone: 'memory-graveyard',
    difficulty: 'Medium',
    category: 'dsa',
    buggy: r`
def is_valid(s):
    stack = []
    pairs = {")": "(", "]": "[", "}": "{"}
    for ch in s:
        if ch in "([{":
            stack.append(ch)
        elif not stack or stack.pop() != pairs[ch]:
            return False
    return True

print(is_valid("(()"))`,
    fixed: r`
def is_valid(s):
    stack = []
    pairs = {")": "(", "]": "[", "}": "{"}
    for ch in s:
        if ch in "([{":
            stack.append(ch)
        elif not stack or stack.pop() != pairs[ch]:
            return False
    return len(stack) == 0

print(is_valid("(()"))`,
    out: 'False',
    why: 'For `"(()"`, an unclosed `"("` remains on `stack` when the loop finishes. Returning `True` unconditionally misses unclosed openers. Return `not stack` (`len(stack) == 0`).',
    hints: ['Trace `is_valid("(()")`: what is inside `stack` after the loop?', 'Every opening bracket must have been popped.', 'Return `len(stack) == 0` (or `not stack`).'],
    alts: [['len(stack) == 0', 'not stack']],
    diag: ['return True', 'x', 'Expected output: False\nActual output:   True\nUnclosed brackets remain on stack at end of string ({loc}).'],
    tags: ['stack', 'strings']
  }),
  makePy({
    id: 'py-exp-37',
    title: 'Linked List Cycle Fast Pointer Step',
    desc: 'Checking `while fast:` without checking `fast.next` crashes on odd-length lists.',
    zone: 'memory-graveyard',
    difficulty: 'Medium',
    category: 'dsa',
    buggy: r`
class Node:
    def __init__(self, v, nxt=None):
        self.v, self.next = v, nxt

def has_cycle(head):
    slow = fast = head
    while fast:
        slow = slow.next
        fast = fast.next.next
        if slow is fast:
            return True
    return False

n = Node(1, Node(2, Node(3)))
print(has_cycle(n))`,
    fixed: r`
class Node:
    def __init__(self, v, nxt=None):
        self.v, self.next = v, nxt

def has_cycle(head):
    slow = fast = head
    while fast and fast.next:
        slow = slow.next
        fast = fast.next.next
        if slow is fast:
            return True
    return False

n = Node(1, Node(2, Node(3)))
print(has_cycle(n))`,
    out: 'False',
    why: 'When `fast` lands on the last node, `fast` is not `None`, but `fast.next` IS `None`, so `fast.next.next` raises `AttributeError`. Loop `while fast and fast.next:`.',
    hints: ['What is `fast.next` when `fast` reaches the tail node `Node(3)`?', 'Accessing `.next` on `None` throws AttributeError.', 'Check `while fast and fast.next:`.'],
    diag: ['fast = fast.next.next', 'py', "AttributeError: 'NoneType' object has no attribute 'next'"],
    tags: ['linked-list', 'two-pointers']
  }),
  makePy({
    id: 'py-exp-38',
    title: 'Round-Half-To-Even vs Custom Split',
    desc: 'Converting bytes to KB rounds down with `int()` instead of ceiling division `(size + 1023) // 1024`.',
    zone: 'kernel-fortress',
    difficulty: 'Medium',
    category: 'os',
    buggy: r`
def pages_needed(bytes_len, page_size=4096):
    return bytes_len // page_size

print(pages_needed(4097))`,
    fixed: r`
def pages_needed(bytes_len, page_size=4096):
    return (bytes_len + page_size - 1) // page_size

print(pages_needed(4097))`,
    out: '2',
    why: '`4097` bytes requires `2` 4KB pages, not `1`. Integer floor division rounds down; integer ceiling division is `(bytes_len + page_size - 1) // page_size`.',
    hints: ['How many 4096-byte pages are needed to hold 4097 bytes?', 'Floor division drops the extra 1 byte.', 'Use `(bytes_len + page_size - 1) // page_size`.'],
    diag: ['bytes_len // page_size', 'x', 'Expected output: 2\nActual output:   1\n4097 bytes overflows a single 4096-byte page ({loc}).'],
    tags: ['os', 'paging', 'math']
  }),

  // ================= HARD (16) =================
  makePy({
    id: 'py-exp-39',
    title: 'Chained Comparison Precedence Trap',
    desc: '`flag == 1 in items` chains as `(flag == 1) and (1 in items)` instead of comparing `flag` to `(1 in items)`.',
    zone: 'runtime-factory',
    difficulty: 'Hard',
    category: 'logic',
    buggy: r`
flag = False
items = [2, 3]
print(flag == 1 in items)`,
    fixed: r`
flag = False
items = [2, 3]
print(flag == (1 in items))`,
    out: 'True',
    why: 'Both `==` and `in` are comparison operators, so Python chains `flag == 1 in items` as `(flag == 1) and (1 in items)`, which evaluates to `False` even though `1 in items` is `False` and `flag == False` is `True`! Add parentheses: `flag == (1 in items)`.',
    hints: ['How does Python evaluate chained comparison operators like `a == b in c`?', '`flag == 1 in items` becomes `(flag == 1) and (1 in items)`.', 'Parenthesize `(1 in items)`.'],
    diag: ['flag == 1 in items', 'x', 'Expected output: True\nActual output:   False\nChained comparison evaluates (flag == 1) and (1 in items) ({loc}).'],
    tags: ['precedence', 'comparisons']
  }),
  makePy({
    id: 'py-exp-40',
    title: 'Shared Class-Level Mutable Attribute',
    desc: 'Declaring `log = []` at class scope shares one list across every `Agent` instance.',
    zone: 'runtime-factory',
    difficulty: 'Hard',
    category: 'oop',
    buggy: r`
class Agent:
    log = []
    def record(self, msg):
        self.log.append(msg)

a = Agent()
b = Agent()
a.record("boot")
print(b.log)`,
    fixed: r`
class Agent:
    def __init__(self):
        self.log = []
    def record(self, msg):
        self.log.append(msg)

a = Agent()
b = Agent()
a.record("boot")
print(b.log)`,
    out: '[]',
    why: '`log = []` defined in the class body is a class attribute shared by every instance of `Agent`. Initialize `self.log = []` inside `__init__` so each instance owns its own list.',
    hints: ['Where is `log = []` defined — on the class or on `self`?', '`a.log` and `b.log` resolve to the exact same class list.', 'Define `def __init__(self): self.log = []`.'],
    diag: ['log = []', 'x', "Expected output: []\nActual output:   ['boot']\nClass-level mutable list is shared across all Agent instances ({loc})."],
    tags: ['oop', 'class-attributes']
  }),
  makePy({
    id: 'py-exp-41',
    title: 'Integer Interning Is-vs-== Trap',
    desc: 'Using `is` works for cached small integers (`-5..256`) but silently breaks for `1000`.',
    zone: 'runtime-factory',
    difficulty: 'Hard',
    category: 'types',
    buggy: r`
def same_id(a, b):
    return a is b

x = int("1000")
y = int("1000")
print(same_id(x, y))`,
    fixed: r`
def same_id(a, b):
    return a == b

x = int("1000")
y = int("1000")
print(same_id(x, y))`,
    out: 'True',
    why: 'CPython caches small integers `[-5, 256]`, so `100 is 100` happens to be `True`, but `int("1000") is int("1000")` compares two distinct `int` objects and returns `False`. Always compare values with `==`.',
    hints: ['Why did `same_id(10, 10)` return `True` while `same_id(1000, 1000)` returned `False`?', '`is` checks object identity, not numeric equality.', 'Replace `is` with `==`.'],
    diag: ['return a is b', 'x', 'Expected output: True\nActual output:   False\nIntegers outside [-5, 256] are not interned; `is` checks identity ({loc}).'],
    tags: ['interning', 'identity']
  }),
  makePy({
    id: 'py-exp-42',
    title: 'Floating-Point Sum Drift',
    desc: 'Accumulating `0.1` ten times fails exact equality `total == 1.0` due to IEEE-754 representation.',
    zone: 'runtime-factory',
    difficulty: 'Hard',
    category: 'math',
    buggy: r`
total = 0.0
for _ in range(10):
    total += 0.1
print(total == 1.0)`,
    fixed: r`
import math

total = 0.0
for _ in range(10):
    total += 0.1
print(math.isclose(total, 1.0))`,
    out: 'True',
    why: 'Binary floating-point cannot represent `0.1` exactly, so summing `0.1` ten times gives `0.9999999999999999`. Use `math.isclose(total, 1.0)` (or `Decimal`) instead of `==`.',
    hints: ['What is the exact value of `total` after adding `0.1` ten times?', 'IEEE-754 binary floats accumulate rounding error.', 'Use `math.isclose(total, 1.0)`.'],
    alts: [['import math\n\ntotal = 0.0\nfor _ in range(10):\n    total += 0.1\nprint(math.isclose(total, 1.0))', 'total = 0.0\nfor _ in range(10):\n    total += 0.1\nprint(round(total, 9) == 1.0)']],
    diag: ['print(total == 1.0)', 'x', 'Expected output: True\nActual output:   False\ntotal is 0.9999999999999999 due to IEEE-754 float precision ({loc}).'],
    tags: ['float', 'precision']
  }),
  makePy({
    id: 'py-exp-43',
    title: 'Backtracking Appends Mutated Path',
    desc: 'Subsets backtracking appends `path` directly, so later `.pop()` calls empty every recorded subset.',
    zone: 'algorithm-arena',
    difficulty: 'Hard',
    category: 'dsa',
    buggy: r`
def subsets(nums):
    res = []
    def dfs(i, path):
        if i == len(nums):
            res.append(path)
            return
        dfs(i + 1, path)
        path.append(nums[i])
        dfs(i + 1, path)
        path.pop()
    dfs(0, [])
    return res

print(subsets([1, 2]))`,
    fixed: r`
def subsets(nums):
    res = []
    def dfs(i, path):
        if i == len(nums):
            res.append(path[:])
            return
        dfs(i + 1, path)
        path.append(nums[i])
        dfs(i + 1, path)
        path.pop()
    dfs(0, [])
    return res

print(subsets([1, 2]))`,
    out: '[[], [2], [1], [1, 2]]',
    why: '`res.append(path)` stores references to the SAME mutable `path` list, which `path.pop()` empties by the end of recursion, yielding `[[], [], [], []]`. Append a copy `path[:]` (or `path.copy()`).',
    hints: ['Why are all 4 entries in the output empty `[]`?', 'Every call pushed a reference to the single mutated `path` list.', 'Use `res.append(path[:])` (or `path.copy()`).'],
    alts: [['res.append(path[:])', 'res.append(path.copy())'], ['res.append(path[:])', 'res.append(list(path))']],
    diag: ['res.append(path)', 'x', 'Expected output: [[], [2], [1], [1, 2]]\nActual output:   [[], [], [], []]\nAll entries point to the same mutated path list ({loc}).'],
    tags: ['backtracking', 'recursion', 'aliasing']
  }),
  makePy({
    id: 'py-exp-44',
    title: 'Generator Exhaustion on Second Pass',
    desc: 'Checking `if any(items):` consumes the first matching element from a generator before iterating over `items`.',
    zone: 'runtime-factory',
    difficulty: 'Hard',
    category: 'iterators',
    buggy: r`
def process(nums):
    gen = (x * 10 for x in nums if x > 0)
    if any(gen):
        return list(gen)
    return []

print(process([1, 2, 3]))`,
    fixed: r`
def process(nums):
    items = [x * 10 for x in nums if x > 0]
    if any(items):
        return items
    return []

print(process([1, 2, 3]))`,
    out: '[10, 20, 30]',
    why: '`any(gen)` consumes the first element (`10`) from the single-use generator to prove truthiness, so `list(gen)` only receives `[20, 30]`. Materialize into a list first.',
    hints: ['Why did `10` disappear from the returned list?', '`any(gen)` advances the generator iterator.', 'Use a list comprehension `[x * 10 for x in nums if x > 0]` instead of a generator.'],
    diag: ['if any(gen):', 'x', 'Expected output: [10, 20, 30]\nActual output:   [20, 30]\nany(gen) consumed the first yielded item ({loc}).'],
    tags: ['generators', 'iterators']
  }),
  makePy({
    id: 'py-exp-45',
    title: 'Groupby Requires Pre-Sorted Input',
    desc: '`itertools.groupby` only groups consecutive equal keys, splitting non-adjacent `"a"` items into two groups.',
    zone: 'memory-graveyard',
    difficulty: 'Hard',
    category: 'dsa',
    buggy: r`
from itertools import groupby

items = ["a", "b", "a"]
groups = {k: len(list(g)) for k, g in groupby(items)}
print(groups["a"])`,
    fixed: r`
from itertools import groupby

items = ["a", "b", "a"]
groups = {k: len(list(g)) for k, g in groupby(sorted(items))}
print(groups["a"])`,
    out: '2',
    why: '`itertools.groupby()` starts a new group whenever the key changes, so the second `"a"` overwrites `groups["a"] = 1`. Sort `items` first with `sorted(items)`.',
    hints: ['Does `itertools.groupby` gather identical keys globally or only consecutive ones?', 'The second `"a"` overwrote the first group in the dict.', 'Pass `sorted(items)` to `groupby()`.'],
    diag: ['groupby(items)', 'x', 'Expected output: 2\nActual output:   1\ngroupby() only merges consecutive equal keys ({loc}).'],
    tags: ['itertools', 'groupby']
  }),
  makePy({
    id: 'py-exp-46',
    title: 'Property Self-Recursion Overflow',
    desc: 'Accessing `self.age` inside `@age.setter` triggers infinite recursion until `RecursionError`.',
    zone: 'runtime-factory',
    difficulty: 'Hard',
    category: 'oop',
    buggy: r`
class User:
    def __init__(self, age):
        self.age = age
    @property
    def age(self):
        return self._age
    @age.setter
    def age(self, val):
        self.age = val

u = User(25)
print(u.age)`,
    fixed: r`
class User:
    def __init__(self, age):
        self.age = age
    @property
    def age(self):
        return self._age
    @age.setter
    def age(self, val):
        self._age = val

u = User(25)
print(u.age)`,
    out: '25',
    why: 'Writing `self.age = val` inside the `age` setter calls the `age` setter again recursively! Store the backing value on `self._age`.',
    hints: ['What runs when `self.age = val` executes inside `@age.setter`?', 'It calls the same setter method endlessly.', 'Assign to the private backing attribute `self._age = val`.'],
    diag: ['self.age = val', 'py', 'RecursionError: maximum recursion depth exceeded'],
    tags: ['oop', 'properties', 'recursion']
  }),
  makePy({
    id: 'py-exp-47',
    title: 'Finally Return Swallows Exception',
    desc: 'Putting `return` inside `finally:` silently discards the exception raised in `try:`.',
    zone: 'runtime-factory',
    difficulty: 'Hard',
    category: 'runtime',
    buggy: r`
def safe_div(a, b):
    try:
        return a / b
    finally:
        return -1

print(safe_div(10, 2))`,
    fixed: r`
def safe_div(a, b):
    try:
        return a / b
    except ZeroDivisionError:
        return -1

print(safe_div(10, 2))`,
    out: '5.0',
    why: 'A `return` inside `finally:` overrides any `return` value from `try:` AND suppresses unhandled exceptions! Handle division by zero with `except ZeroDivisionError:` instead.',
    hints: ['Why did `safe_div(10, 2)` return `-1` instead of `5.0`?', '`finally` always executes and its `return` overrides `try`\'s return.', 'Use `except ZeroDivisionError:` instead of `finally:`.'],
    diag: ['return -1', 'x', 'Expected output: 5.0\nActual output:   -1\nreturn inside finally overrides try return ({loc}).'],
    tags: ['exceptions', 'finally']
  }),
  makePy({
    id: 'py-exp-48',
    title: 'Union-Find Missing Root Update',
    desc: '`union(x, y)` sets `parent[x] = y` instead of `parent[find(x)] = find(y)`, disconnecting subtrees.',
    zone: 'memory-graveyard',
    difficulty: 'Hard',
    category: 'dsa',
    buggy: r`
parent = list(range(4))

def find(x):
    while parent[x] != x:
        x = parent[x]
    return x

def union(x, y):
    parent[x] = y

union(0, 1)
union(1, 2)
union(0, 3)
print(find(1) == find(3))`,
    fixed: r`
parent = list(range(4))

def find(x):
    while parent[x] != x:
        x = parent[x]
    return x

def union(x, y):
    rx, ry = find(x), find(y)
    if rx != ry:
        parent[rx] = ry

union(0, 1)
union(1, 2)
union(0, 3)
print(find(1) == find(3))`,
    out: 'True',
    why: '`parent[x] = y` reparents `x` directly rather than connecting the ROOTS `find(x)` and `find(y)`, detaching `0` from `1 -> 2` when `union(0, 3)` runs! Always link roots.',
    hints: ['What happens when `union(0, 3)` runs if `0` already belonged to `{0, 1, 2}`?', 'Reparenting `0` directly orphans `0` from `1` and `2`.', 'Compute `rx, ry = find(x), find(y)` and set `parent[rx] = ry`.'],
    diag: ['parent[x] = y', 'x', 'Expected output: True\nActual output:   False\nunion() linked nodes directly instead of linking their roots ({loc}).'],
    tags: ['union-find', 'graphs']
  }),
  makePy({
    id: 'py-exp-49',
    title: 'Dijkstra Stale Heap Entry Not Skipped',
    desc: 'Popping an outdated `(dist, node)` from the min-heap re-relaxes neighbors with stale distances.',
    zone: 'algorithm-arena',
    difficulty: 'Hard',
    category: 'dsa',
    buggy: r`
import heapq

def dijkstra(graph, start):
    dist = {u: float("inf") for u in graph}
    dist[start] = 0
    pq = [(0, start)]
    pops = 0
    while pq:
        d, u = heapq.heappop(pq)
        pops += 1
        for v, w in graph[u]:
            if d + w < dist[v]:
                dist[v] = d + w
                heapq.heappush(pq, (dist[v], v))
    return pops

g = {0: [(1, 10), (2, 1)], 2: [(1, 1)], 1: [(3, 1)], 3: []}
print(dijkstra(g, 0))`,
    fixed: r`
import heapq

def dijkstra(graph, start):
    dist = {u: float("inf") for u in graph}
    dist[start] = 0
    pq = [(0, start)]
    pops = 0
    while pq:
        d, u = heapq.heappop(pq)
        if d > dist[u]:
            continue
        pops += 1
        for v, w in graph[u]:
            if d + w < dist[v]:
                dist[v] = d + w
                heapq.heappush(pq, (dist[v], v))
    return pops

g = {0: [(1, 10), (2, 1)], 2: [(1, 1)], 1: [(3, 1)], 3: []}
print(dijkstra(g, 0))`,
    out: '4',
    why: 'Because `heapq` does not support decrease-key, node `1` enters the heap twice (`(10, 1)` and `(2, 1)`). Without `if d > dist[u]: continue`, the stale `(10, 1)` entry is processed too, inflating work to `O(E^2)` in dense graphs.',
    hints: ['Why is node `1` popped twice (`pops == 5`) instead of once?', 'When `(10, 1)` is popped, `dist[1]` is already `2`.', 'Add `if d > dist[u]: continue` right after `heappop(pq)`.'],
    diag: ['pops += 1', 'x', 'Expected output: 4\nActual output:   5\nStale heap entry (10, 1) was processed instead of skipped ({loc}).'],
    tags: ['dijkstra', 'graphs', 'heapq']
  }),
  makePy({
    id: 'py-exp-50',
    title: 'Trie Prefix Matches Whole Word',
    desc: '`search("app")` returns `True` after inserting `"apple"` because `is_end` is never checked.',
    zone: 'memory-graveyard',
    difficulty: 'Hard',
    category: 'dsa',
    buggy: r`
class Trie:
    def __init__(self):
        self.root = {}
    def insert(self, word):
        cur = self.root
        for ch in word:
            cur = cur.setdefault(ch, {})
        cur["#"] = True
    def search(self, word):
        cur = self.root
        for ch in word:
            if ch not in cur:
                return False
            cur = cur[ch]
        return True

t = Trie()
t.insert("apple")
print(t.search("app"))`,
    fixed: r`
class Trie:
    def __init__(self):
        self.root = {}
    def insert(self, word):
        cur = self.root
        for ch in word:
            cur = cur.setdefault(ch, {})
        cur["#"] = True
    def search(self, word):
        cur = self.root
        for ch in word:
            if ch not in cur:
                return False
            cur = cur[ch]
        return "#" in cur

t = Trie()
t.insert("apple")
print(t.search("app"))`,
    out: 'False',
    why: 'Walking all characters of `"app"` succeeds because `"app"` is a prefix of `"apple"`. `search` must verify `"#" in cur` to confirm a full word ends at that node.',
    hints: ['What marker does `insert` place at the end of a complete word?', '`return True` checks `startsWith`, not full-word `search`.', 'Return `"#" in cur` instead of `True`.'],
    diag: ['return True', 'x', 'Expected output: False\nActual output:   True\nsearch("app") matched prefix without checking end-of-word marker "#" ({loc}).'],
    tags: ['trie', 'dsa']
  }),
  makePy({
    id: 'py-exp-51',
    title: 'Bisect Left vs Right Duplicate Boundary',
    desc: 'Using `bisect_left` to find the insertion point AFTER duplicates returns the first index instead of the end.',
    zone: 'algorithm-arena',
    difficulty: 'Hard',
    category: 'dsa',
    buggy: r`
from bisect import bisect_left

scores = [10, 20, 20, 30]
print(bisect_left(scores, 20))`,
    fixed: r`
from bisect import bisect_right

scores = [10, 20, 20, 30]
print(bisect_right(scores, 20))`,
    out: '3',
    why: '`bisect_left` returns the leftmost index where `20` can be inserted (`1`), whereas `bisect_right` returns the index strictly AFTER all existing `20`s (`3`), which is needed for upper-bound counting.',
    hints: ['What is the difference between `bisect_left` and `bisect_right` on duplicates?', 'We want the index right after all `20`s (`3`).', 'Use `bisect_right` instead of `bisect_left`.'],
    diag: ['bisect_left(scores, 20)', 'x', 'Expected output: 3\nActual output:   1\nbisect_left returns the start of duplicates rather than past the end ({loc}).'],
    tags: ['bisect', 'binary-search']
  }),
  makePy({
    id: 'py-exp-52',
    title: 'Topological Sort Missing Zero-Indegree Enqueue',
    desc: 'Kahn’s algorithm enqueues neighbors unconditionally before their in-degree reaches zero.',
    zone: 'algorithm-arena',
    difficulty: 'Hard',
    category: 'dsa',
    buggy: r`
from collections import deque

def topo_order(n, edges):
    adj = [[] for _ in range(n)]
    indeg = [0] * n
    for u, v in edges:
        adj[u].append(v)
        indeg[v] += 1
    q = deque([i for i in range(n) if indeg[i] == 0])
    order = []
    while q:
        u = q.popleft()
        order.append(u)
        for v in adj[u]:
            indeg[v] -= 1
            q.append(v)
    return order

print(topo_order(3, [(0, 2), (1, 2)]))`,
    fixed: r`
from collections import deque

def topo_order(n, edges):
    adj = [[] for _ in range(n)]
    indeg = [0] * n
    for u, v in edges:
        adj[u].append(v)
        indeg[v] += 1
    q = deque([i for i in range(n) if indeg[i] == 0])
    order = []
    while q:
        u = q.popleft()
        order.append(u)
        for v in adj[u]:
            indeg[v] -= 1
            if indeg[v] == 0:
                q.append(v)
    return order

print(topo_order(3, [(0, 2), (1, 2)]))`,
    out: '[0, 1, 2]',
    why: 'Node `2` has two prerequisites (`0` and `1`). Enqueueing `v` before `indeg[v] == 0` pushes node `2` twice and outputs `[0, 1, 2, 2]` before `1` even clears its dependency! Guard with `if indeg[v] == 0:`.',
    hints: ['Why did node `2` appear twice in `order`?', 'When `0` finishes, node `2` still depends on `1`.', 'Only `q.append(v)` when `indeg[v] == 0`.'],
    diag: ['q.append(v)', 'x', 'Expected output: [0, 1, 2]\nActual output:   [0, 1, 2, 2]\nNeighbor v was enqueued before its in-degree reached 0 ({loc}).'],
    tags: ['topological-sort', 'graphs']
  }),
  makePy({
    id: 'py-exp-53',
    title: 'Decorator Loses Wrapped Metadata & Args',
    desc: 'A timing/logging decorator drops return values from the wrapped function.',
    zone: 'kernel-fortress',
    difficulty: 'Hard',
    category: 'functions',
    buggy: r`
def trace(fn):
    def wrapper(*args, **kwargs):
        fn(*args, **kwargs)
    return wrapper

@trace
def add(a, b):
    return a + b

print(add(3, 4))`,
    fixed: r`
def trace(fn):
    def wrapper(*args, **kwargs):
        return fn(*args, **kwargs)
    return wrapper

@trace
def add(a, b):
    return a + b

print(add(3, 4))`,
    out: '7',
    why: '`wrapper` calls `fn(*args, **kwargs)` but ignores its result, causing `add(3, 4)` to return `None`. Return the call’s result (`return fn(*args, **kwargs)`).',
    hints: ['What does `wrapper` return after invoking `fn`?', 'Without `return`, every decorated function evaluates to `None`.', 'Add `return` before `fn(*args, **kwargs)`.'],
    diag: ['fn(*args, **kwargs)', 'x', 'Expected output: 7\nActual output:   None\nDecorator wrapper discarded the return value of fn ({loc}).'],
    tags: ['decorators', 'functions']
  }),
  makePy({
    id: 'py-exp-54',
    title: 'MRO Cooperative Super Call Skipped',
    desc: 'In diamond inheritance, calling `Base.__init__(self)` directly skips sibling `MixB.__init__` in the MRO.',
    zone: 'kernel-fortress',
    difficulty: 'Hard',
    category: 'oop',
    buggy: r`
class Base:
    def __init__(self):
        self.flags = []

class MixA(Base):
    def __init__(self):
        Base.__init__(self)
        self.flags.append("A")

class MixB(Base):
    def __init__(self):
        super().__init__()
        self.flags.append("B")

class Combined(MixA, MixB):
    pass

print(Combined().flags)`,
    fixed: r`
class Base:
    def __init__(self):
        self.flags = []

class MixA(Base):
    def __init__(self):
        super().__init__()
        self.flags.append("A")

class MixB(Base):
    def __init__(self):
        super().__init__()
        self.flags.append("B")

class Combined(MixA, MixB):
    pass

print(Combined().flags)`,
    out: "['B', 'A']",
    why: 'Calling `Base.__init__(self)` hardcodes the parent and bypasses `MixB` in `Combined.__mro__` (`Combined -> MixA -> MixB -> Base`). Using `super().__init__()` follows the cooperative MRO so both `MixB` and `MixA` run once.',
    hints: ['What is `Combined.__mro__`?', 'Calling `Base.__init__(self)` jumps past `MixB`.', 'Replace `Base.__init__(self)` with `super().__init__()`.'],
    diag: ['Base.__init__(self)', 'x', "Expected output: ['B', 'A']\nActual output:   ['A']\nDirect Base.__init__ bypassed MixB in the MRO ({loc})."],
    tags: ['oop', 'mro', 'super']
  })
];
