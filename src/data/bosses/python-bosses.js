// python-bosses.js — five Python boss encounters (9 bugs each). Reference programs are executed by
// scripts/challenge-tests.js against the harnesses in scripts/boss-tests/, so every claim below is checked.
import { defineBoss } from '../boss-builder.js';

export const pythonBosses = [
  // ---------------------------------------------------------------------------------------------------------
  defineBoss({
    id: 'boss-py-cache',
    name: 'The Cache Basilisk',
    title: 'Keeper of Stale State',
    zone: 'Python Peaks',
    icon: 'database-zap',
    language: 'python',
    difficulty: 'Brutal',
    subtitle: 'LRU eviction, closures, shared defaults, aliasing and identity checks',
    briefing: 'The Basilisk guards an order desk whose cache forgets the wrong things, whose helpers remember what they should not, and whose totals lie when the list is empty. Nine independent defects hide in this program. Nothing fails to parse: the code runs, and it is simply wrong. Read it like a reviewer, then repair every fault.',
    timeLimitSeconds: 900,
    xpReward: 1000,
    coinReward: 250,
    correctCode: String.raw`import copy
from collections import OrderedDict


class LRUCache:
    def __init__(self, capacity):
        self.capacity = capacity
        self.items = OrderedDict()
        self.hits = 0
        self.misses = 0

    def get(self, key):
        if key in self.items:
            self.items.move_to_end(key)
            self.hits += 1
            return self.items[key]
        self.misses += 1
        return None

    def put(self, key, value):
        if key in self.items:
            self.items.move_to_end(key)
        self.items[key] = value
        if len(self.items) > self.capacity:
            self.items.popitem(last=False)

    def hit_rate(self):
        total = self.hits + self.misses
        if total == 0:
            return 0.0
        return self.hits / total


def make_multipliers(factors):
    return [lambda x, f=f: x * f for f in factors]


def add_tag(tag, tags=None):
    if tags is None:
        tags = []
    tags.append(tag)
    return tags


def purge_expired(orders, now):
    return [o for o in orders if o["expires"] > now]


def clone_cart(cart):
    return copy.deepcopy(cart)


def is_paid(status):
    return status == "paid"


def average(values):
    if not values:
        return 0.0
    return sum(values) / len(values)


def summarize(orders):
    paid = [o["total"] for o in orders if is_paid(o["status"])]
    return {"count": len(paid), "avg": average(paid)}
`,
    patches: [
      {
        name: 'Updating a key does not refresh it',
        find: String.raw`        if key in self.items:
            self.items.move_to_end(key)
        self.items[key] = value`,
        replace: String.raw`        self.items[key] = value`,
        symptom: 'test_put_refreshes_recency: put a, put b, put a again, put c (capacity 2) -> expected keys [a, c], got [b, c]',
        why: 'Assigning to an existing key in an OrderedDict keeps its old position. Without move_to_end the freshly updated key still looks "oldest" and is evicted first.'
      },
      {
        name: 'Eviction removes the newest entry',
        find: 'self.items.popitem(last=False)',
        replace: 'self.items.popitem()',
        symptom: 'test_evicts_oldest: put a, b, c into capacity 2 -> expected keys [b, c], got [a, b]',
        why: 'popitem() pops the LAST (most recent) item by default. Evicting the least recently used entry needs popitem(last=False).'
      },
      {
        name: 'Hit rate is truncated',
        find: 'return self.hits / total',
        replace: 'return self.hits // total',
        symptom: 'test_hit_rate: 3 hits and 1 miss -> expected 0.75, got 0',
        why: 'Floor division throws the fraction away, so any rate below 100% reads as 0.'
      },
      {
        name: 'Closures share the loop variable',
        find: 'return [lambda x, f=f: x * f for f in factors]',
        replace: 'return [lambda x: x * f for f in factors]',
        symptom: 'test_multipliers: applying make_multipliers([2, 3, 4]) to 10 -> expected [20, 30, 40], got [40, 40, 40]',
        why: 'Python closures capture the variable, not its value, so every lambda sees the final f. Binding it as a default argument (f=f) freezes the value per lambda.'
      },
      {
        name: 'Mutable default shared between calls',
        find: 'def add_tag(tag, tags=None):',
        replace: 'def add_tag(tag, tags=[]):',
        symptom: 'test_add_tag_is_independent: add_tag("a") then add_tag("b") -> expected ["b"], got ["a", "b"]',
        why: 'A default value is created once, at definition time. Every call that omits tags mutates and returns the same list. The None sentinel gives each call a fresh list.'
      },
      {
        name: 'Removing from a list while iterating it',
        find: '    return [o for o in orders if o["expires"] > now]',
        replace: String.raw`    for o in orders:
        if o["expires"] <= now:
            orders.remove(o)
    return orders`,
        symptom: 'test_purge_expired: five orders, four expired -> expected 1 order left, got 3 (and the input list was mutated)',
        why: 'Deleting from a list shifts the later items left while the loop index keeps advancing, so every second expired order is skipped. Build a new list instead of mutating the one being walked.'
      },
      {
        name: 'Shallow copy of a nested cart',
        find: 'return copy.deepcopy(cart)',
        replace: 'return dict(cart)',
        symptom: 'test_clone_cart_is_independent: appending to the clone\'s items also changed the original cart',
        why: 'dict(cart) copies only the top level, so both carts point at the same inner list. copy.deepcopy duplicates the nested structure too.'
      },
      {
        name: 'Identity used instead of equality',
        find: 'return status == "paid"',
        replace: 'return status is "paid"',
        symptom: 'test_is_paid: a status built at runtime from "pa" + "id" -> expected True, got False',
        why: '"is" compares object identity. Equal strings created at runtime are different objects, so the check only works by accident for interned literals.'
      },
      {
        name: 'Average of nothing divides by zero',
        find: String.raw`    if not values:
        return 0.0
    return sum(values) / len(values)`,
        replace: String.raw`    return sum(values) / len(values)`,
        symptom: 'test_summarize_empty: summarize([]) -> expected {"count": 0, "avg": 0.0}, got ZeroDivisionError',
        why: 'An empty collection makes len() zero. The empty case needs its own early return before the division.'
      }
    ]
  }),

  // ---------------------------------------------------------------------------------------------------------
  defineBoss({
    id: 'boss-py-parser',
    name: 'The Parser Djinn',
    title: 'Lord of Malformed Ledgers',
    zone: 'Python Peaks',
    icon: 'scan-text',
    language: 'python',
    difficulty: 'Brutal',
    subtitle: 'Number parsing, accumulation, rounding order, windows and binary search',
    briefing: 'The Djinn reads accounting ledgers in a dozen messy formats and trusts none of them. Its parser mangles signs and separators, its totals double count, its percentages round at the wrong moment and its search falls off the end of the array. Nine faults, no hints in the source. Reproduce the failures in your head, then fix them all.',
    timeLimitSeconds: 900,
    xpReward: 1050,
    coinReward: 260,
    correctCode: String.raw`def parse_amount(text):
    text = text.strip().replace(",", "")
    if text.startswith("(") and text.endswith(")"):
        return -float(text[1:-1])
    return float(text)


def split_fields(line, sep=","):
    return [part.strip() for part in line.split(sep)]


def read_ledger(lines):
    rows = []
    for number, line in enumerate(lines, start=1):
        if not line.strip() or line.strip().startswith("#"):
            continue
        name, amount, tag = split_fields(line)
        rows.append({"line": number, "name": name, "amount": parse_amount(amount), "tag": tag})
    return rows


def total_by_tag(rows):
    totals = {}
    for row in rows:
        totals[row["tag"]] = totals.get(row["tag"], 0) + row["amount"]
    return totals


def percent_of(part, whole):
    if whole == 0:
        return 0.0
    return round(part / whole * 100, 1)


def moving_average(values, window):
    result = []
    for i in range(len(values) - window + 1):
        result.append(sum(values[i:i + window]) / window)
    return result


def top_n(totals, n):
    ranked = sorted(totals.items(), key=lambda kv: (-kv[1], kv[0]))
    return [name for name, _ in ranked[:n]]


def find_sorted(values, target):
    lo, hi = 0, len(values) - 1
    while lo <= hi:
        mid = lo + (hi - lo) // 2
        if values[mid] == target:
            return mid
        if values[mid] < target:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1
`,
    patches: [
      {
        name: 'Thousands separators are not stripped',
        find: 'text = text.strip().replace(",", "")',
        replace: 'text = text.strip()',
        symptom: 'test_parse_thousands: parse_amount("1,250.75") -> expected 1250.75, got ValueError',
        why: 'float() does not understand thousands separators. They must be removed before conversion.'
      },
      {
        name: 'Accounting parentheses lose their sign',
        find: 'return -float(text[1:-1])',
        replace: 'return float(text[1:-1])',
        symptom: 'test_parse_negative: parse_amount("(42.50)") -> expected -42.5, got 42.5',
        why: 'Parentheses mean a negative amount in accounting notation. The parsed magnitude must be negated.'
      },
      {
        name: 'Line numbers start at zero',
        find: 'enumerate(lines, start=1)',
        replace: 'enumerate(lines)',
        symptom: 'test_read_ledger_row_numbers: the first data row is labelled row 0 in error reports, expected row 1',
        why: 'enumerate counts from 0 unless told otherwise, but editors and error messages number lines from 1.'
      },
      {
        name: 'Indented comments are parsed as data',
        find: 'line.strip().startswith("#")',
        replace: 'line.startswith("#")',
        symptom: 'test_read_ledger_comments: a line "   # note" -> expected to be skipped, got ValueError (not enough values to unpack)',
        why: 'startswith("#") only sees a comment when it is the very first character. Leading whitespace has to be removed before the test.'
      },
      {
        name: 'First entry of every tag is counted twice',
        find: 'totals[row["tag"]] = totals.get(row["tag"], 0) + row["amount"]',
        replace: 'totals[row["tag"]] = totals.setdefault(row["tag"], row["amount"]) + row["amount"]',
        symptom: 'test_total_by_tag: food = 10 + 5 -> expected 15, got 25',
        why: 'setdefault stores the amount on first sight and returns it, and the amount is then added again. The accumulator must start from 0 for a new tag.'
      },
      {
        name: 'Rounding before scaling',
        find: 'return round(part / whole * 100, 1)',
        replace: 'return round(part / whole, 1) * 100',
        symptom: 'test_percent_of: percent_of(1, 3) -> expected 33.3, got 30.0',
        why: 'Rounding 0.3333 to one decimal gives 0.3 and only then multiplying gives 30. Scale first, round last.'
      },
      {
        name: 'Moving average drops the final window',
        find: 'range(len(values) - window + 1)',
        replace: 'range(len(values) - window)',
        symptom: 'test_moving_average: values [1,2,3,4], window 2 -> expected [1.5, 2.5, 3.5], got [1.5, 2.5]',
        why: 'n values contain n - window + 1 windows. The classic off-by-one omits the last one.'
      },
      {
        name: 'Top entries come back smallest first',
        find: 'key=lambda kv: (-kv[1], kv[0])',
        replace: 'key=lambda kv: kv[1]',
        symptom: 'test_top_n: totals {a: 5, b: 9, c: 7}, n=2 -> expected [b, c], got [a, c]',
        why: 'sorted() is ascending. Ranking by largest value needs a negated key (or reverse=True), and the name as a deterministic tie-break.'
      },
      {
        name: 'Binary search starts one past the end',
        find: 'lo, hi = 0, len(values) - 1',
        replace: 'lo, hi = 0, len(values)',
        symptom: 'test_find_sorted_missing_high: find_sorted([1, 3, 5], 9) -> expected -1, got IndexError',
        why: 'The last valid index is len - 1. Starting hi at len lets mid point one past the array when the target is larger than everything.'
      }
    ]
  }),

  // ---------------------------------------------------------------------------------------------------------
  defineBoss({
    id: 'boss-py-inventory',
    name: 'The Dataclass Dragon',
    title: 'Hoarder of Broken Contracts',
    zone: 'Python Peaks',
    icon: 'box',
    language: 'python',
    difficulty: 'Brutal',
    subtitle: 'Hash contracts, aliasing, float money, class-level state and exhausted generators',
    briefing: 'The Dragon sits on a hoard of items and quietly breaks every contract it signed: equal items that will not merge, inventories that share one shelf, money that drifts by a hair, a report that can only be read once. Nine defects, all of them legal Python. Make the hoard honest.',
    timeLimitSeconds: 900,
    xpReward: 1100,
    coinReward: 270,
    correctCode: String.raw`class Item:
    def __init__(self, name, price, tags=None):
        self.name = name
        self.price = price
        self.tags = list(tags) if tags else []

    def __eq__(self, other):
        return isinstance(other, Item) and self.name == other.name and self.price == other.price

    def __hash__(self):
        return hash((self.name, self.price))

    def __repr__(self):
        return f"Item({self.name!r}, {self.price})"


class Inventory:
    def __init__(self):
        self.stock = {}

    def add(self, item, qty=1):
        if qty <= 0:
            raise ValueError("qty must be positive")
        self.stock[item] = self.stock.get(item, 0) + qty

    def remove(self, item, qty=1):
        have = self.stock.get(item, 0)
        if qty > have:
            raise ValueError("not enough stock")
        if qty == have:
            del self.stock[item]
        else:
            self.stock[item] = have - qty

    def total_value(self):
        return round(sum(item.price * qty for item, qty in self.stock.items()), 2)

    def cheapest(self):
        return min(self.stock, key=lambda it: it.price, default=None)

    def names(self):
        return sorted(item.name for item in self.stock)


def low_stock(inv, limit=2):
    return [item for item, qty in inv.stock.items() if qty <= limit]
`,
    patches: [
      {
        name: 'Item keeps the caller\'s tag list',
        find: 'self.tags = list(tags) if tags else []',
        replace: 'self.tags = tags if tags else []',
        symptom: 'test_item_tags_copied: changing the list passed to Item() afterwards also changed item.tags',
        why: 'Storing the argument directly aliases the caller\'s list. list(tags) takes a private copy.'
      },
      {
        name: 'Hash breaks the equality contract',
        find: 'return hash((self.name, self.price))',
        replace: 'return hash((self.name, self.price, id(self)))',
        symptom: 'test_equal_items_merge: adding two equal Item("rope", 5) objects -> expected 1 stock entry with qty 2, got 2 entries',
        why: 'Objects that compare equal must have equal hashes. Mixing id(self) into the hash makes equal items land in different buckets, so dict keys never merge.'
      },
      {
        name: 'Every inventory shares one shelf',
        find: String.raw`    def __init__(self):
        self.stock = {}`,
        replace: String.raw`    stock = {}`,
        symptom: 'test_inventories_independent: adding to one Inventory also showed the item in a brand new Inventory',
        why: 'A dict assigned in the class body is one object shared by every instance. Per-instance state has to be created in __init__.'
      },
      {
        name: 'Zero quantity is accepted',
        find: 'if qty <= 0:',
        replace: 'if qty < 0:',
        symptom: 'test_add_zero_rejected: add(item, 0) -> expected ValueError, got a silent zero-quantity entry',
        why: 'The boundary value 0 is not a positive quantity. The guard must reject it as well as negatives.'
      },
      {
        name: 'Cannot remove the entire stock',
        find: 'if qty > have:',
        replace: 'if qty >= have:',
        symptom: 'test_remove_all: stock 3, remove(item, 3) -> expected success, got ValueError("not enough stock")',
        why: 'Removing exactly what you have is legal. The error is only for asking for more than exists.'
      },
      {
        name: 'Empty shelves stay in the table',
        find: String.raw`        if qty == have:
            del self.stock[item]
        else:
            self.stock[item] = have - qty`,
        replace: String.raw`        self.stock[item] = have - qty`,
        symptom: 'test_remove_cleans_up: after removing the last unit -> expected item gone from names(), got it listed with quantity 0',
        why: 'When the quantity reaches zero the key must be deleted, otherwise "out of stock" items keep showing up in reports.'
      },
      {
        name: 'Float money drifts',
        find: 'return round(sum(item.price * qty for item, qty in self.stock.items()), 2)',
        replace: 'return sum(item.price * qty for item, qty in self.stock.items())',
        symptom: 'test_total_value: three items at 0.10 -> expected 0.3, got 0.30000000000000004',
        why: 'Binary floating point cannot represent 0.1 exactly. Money totals must be rounded to cents before they are shown or compared.'
      },
      {
        name: 'Cheapest of an empty inventory crashes',
        find: 'key=lambda it: it.price, default=None)',
        replace: 'key=lambda it: it.price)',
        symptom: 'test_cheapest_empty: Inventory().cheapest() -> expected None, got ValueError (empty sequence)',
        why: 'min() raises on an empty iterable unless a default is supplied.'
      },
      {
        name: 'Low-stock report is a one-shot generator',
        find: 'return [item for item, qty in inv.stock.items() if qty <= limit]',
        replace: 'return (item for item, qty in inv.stock.items() if qty <= limit)',
        symptom: 'test_low_stock: len(low_stock(inv)) -> expected 2, got TypeError (generator has no len), and a second pass is empty',
        why: 'Parentheses build a lazy generator that can be consumed only once and has no length. Square brackets build a real list.'
      }
    ]
  }),

  // ---------------------------------------------------------------------------------------------------------
  defineBoss({
    id: 'boss-py-graph',
    name: 'The Pathfinding Sphinx',
    title: 'Riddler of Cycles and Weights',
    zone: 'Python Peaks',
    icon: 'waypoints',
    language: 'python',
    difficulty: 'Brutal',
    subtitle: 'Graph building, BFS ordering, recursion on cycles, Dijkstra and shared memo tables',
    briefing: 'The Sphinx asks one riddle per graph algorithm and eats everyone who answers with a plausible but wrong traversal. Edges that only point one way, queues that behave like stacks, visits that never end, distances that forget the road already travelled. Nine defects. Every function looks right at a glance.',
    timeLimitSeconds: 1000,
    xpReward: 1150,
    coinReward: 280,
    correctCode: String.raw`from collections import deque
import heapq


def build_graph(edges):
    graph = {}
    for a, b, w in edges:
        graph.setdefault(a, []).append((b, w))
        graph.setdefault(b, []).append((a, w))
    return graph


def bfs_order(graph, start):
    seen = {start}
    order = []
    queue = deque([start])
    while queue:
        node = queue.popleft()
        order.append(node)
        for nxt, _ in sorted(graph.get(node, [])):
            if nxt not in seen:
                seen.add(nxt)
                queue.append(nxt)
    return order


def has_path(graph, src, dst, seen=None):
    if seen is None:
        seen = set()
    if src == dst:
        return True
    seen.add(src)
    for nxt, _ in graph.get(src, []):
        if nxt not in seen and has_path(graph, nxt, dst, seen):
            return True
    return False


def dijkstra(graph, start):
    dist = {start: 0}
    heap = [(0, start)]
    while heap:
        d, node = heapq.heappop(heap)
        if d > dist.get(node, float("inf")):
            continue
        for nxt, w in graph.get(node, []):
            nd = d + w
            if nd < dist.get(nxt, float("inf")):
                dist[nxt] = nd
                heapq.heappush(heap, (nd, nxt))
    return dist


def components(graph):
    seen = set()
    groups = []
    for node in sorted(graph):
        if node in seen:
            continue
        stack = [node]
        group = []
        seen.add(node)
        while stack:
            cur = stack.pop()
            group.append(cur)
            for nxt, _ in graph[cur]:
                if nxt not in seen:
                    seen.add(nxt)
                    stack.append(nxt)
        groups.append(sorted(group))
    return groups


def count_paths(dag, node, target, memo=None):
    if memo is None:
        memo = {}
    if node == target:
        return 1
    if node in memo:
        return memo[node]
    total = 0
    for nxt in dag.get(node, []):
        total += count_paths(dag, nxt, target, memo)
    memo[node] = total
    return total


def shortest_hops(graph, start, goal):
    if start == goal:
        return 0
    seen = {start}
    queue = deque([(start, 0)])
    while queue:
        node, hops = queue.popleft()
        for nxt, _ in graph.get(node, []):
            if nxt == goal:
                return hops + 1
            if nxt not in seen:
                seen.add(nxt)
                queue.append((nxt, hops + 1))
    return -1
`,
    patches: [
      {
        name: 'Edges only point one way',
        find: String.raw`        graph.setdefault(a, []).append((b, w))
        graph.setdefault(b, []).append((a, w))`,
        replace: String.raw`        graph.setdefault(a, []).append((b, w))`,
        symptom: 'test_build_graph_undirected: edge (a, b, 4) -> expected b to list a as a neighbour, got KeyError / no neighbours',
        why: 'An undirected edge must be recorded in both adjacency lists, otherwise nodes that only appear as a destination have no entry at all.'
      },
      {
        name: 'The start node is never marked as visited',
        find: String.raw`    seen = {start}
    order = []`,
        replace: String.raw`    seen = set()
    order = []`,
        symptom: 'test_bfs_start_visited_once: on a-b, a-c, b-d -> expected [a, b, c, d], got [a, b, c, a, d]',
        why: 'The start node has to be in the seen set before the loop. Otherwise the first neighbour that links back to it queues it a second time.'
      },
      {
        name: 'The BFS queue is used as a stack',
        find: String.raw`        node = queue.popleft()
        order.append(node)`,
        replace: String.raw`        node = queue.pop()
        order.append(node)`,
        symptom: 'test_bfs_level_order: on a-b, a-c, b-d, c-e -> expected [a, b, c, d, e], got [a, c, e, b, d]',
        why: 'pop() takes from the right end, which turns the breadth-first queue into a depth-first stack. popleft() preserves arrival order.'
      },
      {
        name: 'Recursive search never records visited nodes',
        find: '    seen.add(src)\n    for nxt, _ in graph.get(src, []):',
        replace: '    for nxt, _ in graph.get(src, []):',
        symptom: 'test_has_path_cycle: has_path on a triangle with an unreachable target -> expected False, got RecursionError',
        why: 'Without marking the current node as visited a cycle makes the recursion loop forever.'
      },
      {
        name: 'Stale-entry check discards the start node',
        find: 'if d > dist.get(node, float("inf")):',
        replace: 'if d >= dist.get(node, float("inf")):',
        symptom: 'test_dijkstra: a-b 1, b-c 2, a-c 5 -> expected {a: 0, b: 1, c: 3}, got {a: 0}',
        why: 'An entry whose distance equals the recorded best is the valid one. Only strictly larger (stale) entries may be skipped.'
      },
      {
        name: 'Distance forgets the path so far',
        find: 'nd = d + w',
        replace: 'nd = w',
        symptom: 'test_dijkstra_accumulates: path a-b 1, b-c 2 -> expected dist[c] == 3, got 2',
        why: 'The candidate distance to a neighbour is the distance to the current node plus the edge weight.'
      },
      {
        name: 'Start node can be revisited inside a component',
        find: '        group = []\n        seen.add(node)\n',
        replace: '        group = []\n',
        symptom: 'test_components: two connected nodes and one isolated -> expected [[a, b], [c]], got [[a, a, b], [c]]',
        why: 'The start node must be marked seen before the walk, otherwise a neighbour pushes it onto the stack a second time.'
      },
      {
        name: 'Memo table is shared between calls',
        find: 'def count_paths(dag, node, target, memo=None):',
        replace: 'def count_paths(dag, node, target, memo={}):',
        symptom: 'test_count_paths_twice: a second call with a different target -> expected 1, got 3 (stale cached counts)',
        why: 'A mutable default argument is created once and shared, so counts cached for one target poison later calls. Use None and create the dict per call.'
      },
      {
        name: 'Hop count is one short',
        find: 'return hops + 1',
        replace: 'return hops',
        symptom: 'test_shortest_hops: a-b-c, from a to c -> expected 2 hops, got 1',
        why: 'The neighbour that matches the goal is one more edge away than the node being expanded.'
      }
    ]
  }),

  // ---------------------------------------------------------------------------------------------------------
  defineBoss({
    id: 'boss-py-stream',
    name: 'The Iterator Titan',
    title: 'Colossus of Slices and Scopes',
    zone: 'Python Peaks',
    icon: 'repeat',
    language: 'python',
    difficulty: 'Brutal',
    subtitle: 'Chunking, ordering, exception scope, medians, mutation, recursion and closures',
    briefing: 'The Titan streams data through nine small utilities, and each one breaks on an input the author never imagined: an uneven final chunk, a None, an even-sized list, a rotation larger than the list, a nested structure, a counter that cannot count. All nine functions parse and run. Make them correct.',
    timeLimitSeconds: 1000,
    xpReward: 1200,
    coinReward: 290,
    correctCode: String.raw`def chunked(items, size):
    for start in range(0, len(items), size):
        yield items[start:start + size]


def dedupe_keep_order(items):
    seen = set()
    result = []
    for item in items:
        if item not in seen:
            seen.add(item)
            result.append(item)
    return result


def safe_int(text, default=0):
    try:
        return int(text)
    except (ValueError, TypeError):
        return default


def median(values):
    ordered = sorted(values)
    n = len(ordered)
    mid = n // 2
    if n % 2 == 1:
        return ordered[mid]
    return (ordered[mid - 1] + ordered[mid]) / 2


def word_counts(text):
    counts = {}
    for word in text.lower().split():
        word = word.strip(".,!?;:")
        if word:
            counts[word] = counts.get(word, 0) + 1
    return counts


def rotate(items, k):
    if not items:
        return []
    k %= len(items)
    return items[-k:] + items[:-k]


def flatten(nested):
    flat = []
    for item in nested:
        if isinstance(item, (list, tuple)):
            flat.extend(flatten(item))
        else:
            flat.append(item)
    return flat


def make_counter(start=0):
    count = start

    def tick():
        nonlocal count
        count += 1
        return count

    return tick
`,
    patches: [
      {
        name: 'Last item of an uneven split is lost',
        find: 'range(0, len(items), size)',
        replace: 'range(0, len(items) - 1, size)',
        symptom: 'test_chunked: seven items in chunks of 3 -> expected [[1,2,3],[4,5,6],[7]], got [[1,2,3],[4,5,6]]',
        why: 'range stops before its end value. Using len(items) - 1 as the end silently drops a trailing one-element chunk.'
      },
      {
        name: 'Deduplication loses the original order',
        find: String.raw`    seen = set()
    result = []
    for item in items:
        if item not in seen:
            seen.add(item)
            result.append(item)
    return result`,
        replace: String.raw`    return list(set(items))`,
        symptom: 'test_dedupe_keep_order: ["b", "a", "b", "c", "a"] -> expected ["b", "a", "c"], got an arbitrary order',
        why: 'A set has no defined order. Order-preserving deduplication needs a seen-set plus a result list built in encounter order.'
      },
      {
        name: 'None is not handled by safe_int',
        find: 'except (ValueError, TypeError):',
        replace: 'except ValueError:',
        symptom: 'test_safe_int_none: safe_int(None, -1) -> expected -1, got TypeError',
        why: 'int(None) raises TypeError, not ValueError. A "safe" conversion has to catch both failure types.'
      },
      {
        name: 'Median sorts the caller\'s list in place',
        find: 'ordered = sorted(values)',
        replace: 'ordered = values\n    ordered.sort()',
        symptom: 'test_median_no_side_effects: median([3, 1, 2]) -> expected the input to stay [3, 1, 2], got [1, 2, 3]',
        why: 'ordered = values only creates a second name for the same list, so sort() reorders the caller\'s data. sorted() returns a new list.'
      },
      {
        name: 'Median of an even-sized list is truncated',
        find: 'return (ordered[mid - 1] + ordered[mid]) / 2',
        replace: 'return (ordered[mid - 1] + ordered[mid]) // 2',
        symptom: 'test_median_even: median([1, 2, 3, 4]) -> expected 2.5, got 2',
        why: 'The two middle values average to a fraction. Floor division discards it.'
      },
      {
        name: 'Word counts are case sensitive',
        find: 'for word in text.lower().split():',
        replace: 'for word in text.split():',
        symptom: 'test_word_counts: "The cat. the dog!" -> expected the=2, got The=1 and the=1',
        why: 'Counting "The" and "the" separately splits one word in two. Normalize the case before counting.'
      },
      {
        name: 'Rotation larger than the list',
        find: '    k %= len(items)\n',
        replace: '',
        symptom: 'test_rotate_wraps: rotate([1,2,3,4,5], 7) -> expected [4, 5, 1, 2, 3], got [1, 2, 3, 4, 5]',
        why: 'Rotating by k is the same as rotating by k modulo the length. Without the modulo the slice indexes run off the front of the list.'
      },
      {
        name: 'Nested lists are appended, not merged',
        find: 'flat.extend(flatten(item))',
        replace: 'flat.append(flatten(item))',
        symptom: 'test_flatten: [1, [2, [3, 4]], 5] -> expected [1, 2, 3, 4, 5], got [1, [2, [3, 4]], 5]',
        why: 'append adds the recursive result as ONE element (a list). extend splices its items into the flat list.'
      },
      {
        name: 'Counter cannot update its captured variable',
        find: '        nonlocal count\n',
        replace: '',
        symptom: 'test_make_counter: calling tick() -> expected 1, got UnboundLocalError',
        why: 'Assigning to count inside tick() makes it a local variable. nonlocal tells Python to rebind the enclosing function\'s variable instead.'
      }
    ]
  })
];
