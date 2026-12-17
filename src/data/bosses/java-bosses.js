// java-bosses.js — five Java boss encounters (9 bugs each). See boss-builder.js for how the buggy program is derived.
// Note: no JDK is available in the project's test environment, so these are checked structurally
// (every patch applies exactly once, bug counts, verifier accept/reject) and reviewed by hand, not executed.
import { defineBoss } from '../boss-builder.js';

export const javaBosses = [
  // ---------------------------------------------------------------------------------------------------------
  defineBoss({
    id: 'boss-java-ledger',
    name: 'The Ledger Golem',
    title: 'Auditor of Silent Overflows',
    zone: 'Exception Citadel',
    icon: 'landmark',
    language: 'java',
    difficulty: 'Brutal',
    subtitle: 'equals/hashCode contract, overflow, defensive copies, lock ordering, BigDecimal and string identity',
    briefing: 'The Golem keeps the books for a tiny bank. Balances that wrap around without a sound, value objects that break the equals and hashCode contract, an audit log anyone can erase, transfers that deadlock when two customers pay each other, interest that cannot be divided. Nine defects, none of which the compiler reports.',
    timeLimitSeconds: 1100,
    xpReward: 1000,
    coinReward: 250,
    correctCode: String.raw`import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

public class Main {
    static final class Money {
        private final long cents;

        Money(long cents) {
            this.cents = cents;
        }

        long cents() {
            return cents;
        }

        Money plus(Money other) {
            return new Money(Math.addExact(cents, other.cents));
        }

        @Override
        public boolean equals(Object o) {
            if (this == o) return true;
            if (!(o instanceof Money)) return false;
            return cents == ((Money) o).cents;
        }

        @Override
        public int hashCode() {
            return Long.hashCode(cents);
        }

        @Override
        public String toString() {
            String sign = cents < 0 ? "-" : "";
            long abs = Math.abs(cents);
            return sign + (abs / 100) + "." + String.format("%02d", abs % 100);
        }
    }

    static final class Account {
        private final String id;
        private Money balance = new Money(0);
        private final List<String> log = new ArrayList<>();

        Account(String id) {
            this.id = id;
        }

        synchronized void deposit(Money m) {
            if (m.cents() <= 0) throw new IllegalArgumentException("deposit must be positive");
            balance = balance.plus(m);
            log.add("D:" + m);
        }

        synchronized void withdraw(Money m) {
            if (m.cents() <= 0) throw new IllegalArgumentException("withdrawal must be positive");
            if (m.cents() > balance.cents()) throw new IllegalStateException("insufficient funds");
            balance = new Money(balance.cents() - m.cents());
            log.add("W:" + m);
        }

        synchronized Money balance() {
            return balance;
        }

        synchronized List<String> log() {
            return Collections.unmodifiableList(new ArrayList<>(log));
        }
    }

    static void transfer(Account from, Account to, Money amount) {
        Account first = from.id.compareTo(to.id) < 0 ? from : to;
        Account second = first == from ? to : from;
        synchronized (first) {
            synchronized (second) {
                from.withdraw(amount);
                to.deposit(amount);
            }
        }
    }

    static BigDecimal interest(BigDecimal principal, BigDecimal ratePercent, int months) {
        BigDecimal monthly = ratePercent.divide(BigDecimal.valueOf(1200), 10, RoundingMode.HALF_EVEN);
        return principal.multiply(monthly).multiply(BigDecimal.valueOf(months)).setScale(2, RoundingMode.HALF_EVEN);
    }

    static boolean isAdmin(String role) {
        return "ADMIN".equals(role);
    }

    public static void main(String[] args) {
        Account a = new Account("A-1");
        Account b = new Account("B-2");
        a.deposit(new Money(10_000));
        transfer(a, b, new Money(2_500));
        transfer(b, a, new Money(500));
        System.out.println(a.balance() + " " + b.balance() + " " + new Money(-150) + " " + a.log().size());
        System.out.println(interest(new BigDecimal("1000.00"), new BigDecimal("5"), 12) + " " + isAdmin(new String("ADMIN")));
    }
}
`,
    patches: [
      {
        name: 'Addition silently wraps around',
        find: 'Math.addExact(cents, other.cents)',
        replace: 'cents + other.cents',
        symptom: 'balance of Long.MAX_VALUE cents plus one more cent -> expected ArithmeticException, got a large NEGATIVE balance',
        why: 'long arithmetic overflows without any error. Math.addExact throws ArithmeticException instead of producing a wrong balance.'
      },
      {
        name: 'equals throws for other types',
        find: '            if (!(o instanceof Money)) return false;\n',
        replace: '',
        symptom: 'new Money(500).equals("500") -> expected false, got ClassCastException',
        why: 'equals must accept any object. The type test has to run before the cast.'
      },
      {
        name: 'equals without hashCode',
        find: String.raw`        @Override
        public int hashCode() {
            return Long.hashCode(cents);
        }

`,
        replace: '',
        symptom: 'set.add(new Money(500)); set.contains(new Money(500)) on a HashSet -> expected true, got false',
        why: 'Objects that are equal must have equal hash codes. Without an overridden hashCode, equal Money objects land in different buckets.'
      },
      {
        name: 'Negative amounts print a doubled sign',
        find: String.raw`            String sign = cents < 0 ? "-" : "";
            long abs = Math.abs(cents);
            return sign + (abs / 100) + "." + String.format("%02d", abs % 100);`,
        replace: String.raw`            return String.format("%d.%02d", cents / 100, cents % 100);`,
        symptom: 'new Money(-150).toString() -> expected "-1.50", got "-1.-50"; new Money(-50) -> expected "-0.50", got "0.-50"',
        why: 'The remainder of a negative long is negative, and the sign of a value between -1 and 0 disappears from the integer part. Format the sign and the absolute value separately.'
      },
      {
        name: 'Cannot withdraw the exact balance',
        find: 'if (m.cents() > balance.cents()) throw',
        replace: 'if (m.cents() >= balance.cents()) throw',
        symptom: 'balance 100.00, withdraw 100.00 -> expected balance 0.00, got IllegalStateException: insufficient funds',
        why: 'Withdrawing exactly what is there is valid. Only an amount GREATER than the balance is insufficient.'
      },
      {
        name: 'Audit log exposes its internal list',
        find: 'return Collections.unmodifiableList(new ArrayList<>(log));',
        replace: 'return log;',
        symptom: 'account.log().clear() -> expected UnsupportedOperationException (or no effect on the account), got the whole audit history wiped',
        why: 'Returning the mutable field lets callers change private state. Return a read-only snapshot instead.'
      },
      {
        name: 'Lock order depends on the direction of the transfer',
        find: String.raw`        Account first = from.id.compareTo(to.id) < 0 ? from : to;
        Account second = first == from ? to : from;
        synchronized (first) {
            synchronized (second) {`,
        replace: String.raw`        synchronized (from) {
            synchronized (to) {`,
        symptom: 'two threads running transfer(a, b, ...) and transfer(b, a, ...) at the same time -> both block forever (jstack: found one Java-level deadlock)',
        why: 'Each thread takes its own source lock first and then waits for the other. Always lock the accounts in one global order, for example by id.'
      },
      {
        name: 'BigDecimal division with no scale',
        find: 'ratePercent.divide(BigDecimal.valueOf(1200), 10, RoundingMode.HALF_EVEN)',
        replace: 'ratePercent.divide(BigDecimal.valueOf(1200))',
        symptom: 'interest(1000.00, 5, 12) -> expected 50.00, got ArithmeticException: Non-terminating decimal expansion; no exact decimal representation',
        why: 'divide(BigDecimal) must produce an exact result and throws when the quotient repeats forever (5 / 1200). Supply a scale and a rounding mode.'
      },
      {
        name: 'Strings compared with ==',
        find: 'return "ADMIN".equals(role);',
        replace: 'return role == "ADMIN";',
        symptom: 'isAdmin(new String("ADMIN")) and a role read from user input -> expected true, got false',
        why: '== compares object identity, not contents. Only interned literals happen to match. Use equals.'
      }
    ]
  }),

  // ---------------------------------------------------------------------------------------------------------
  defineBoss({
    id: 'boss-java-collections',
    name: 'The Collection Chimera',
    title: 'Beast of Mutable Views',
    zone: 'Exception Citadel',
    icon: 'library',
    language: 'java',
    difficulty: 'Brutal',
    subtitle: 'Fixed-size lists, concurrent modification, boxing equality, remove overloads, comparators and map idioms',
    briefing: 'The Chimera has the head of an ArrayList, the body of a HashMap and the tail of a LinkedHashMap. It hands you fixed-size lists, throws ConcurrentModificationException, compares boxed integers by identity, removes by index when you meant by value, and caches that never evict the right entry. Nine defects.',
    timeLimitSeconds: 1100,
    xpReward: 1100,
    coinReward: 270,
    correctCode: String.raw`import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public class Main {
    static List<Integer> listOf(Integer... xs) {
        return new ArrayList<>(Arrays.asList(xs));
    }

    static void removeNegatives(List<Integer> list) {
        Iterator<Integer> it = list.iterator();
        while (it.hasNext()) {
            if (it.next() < 0) it.remove();
        }
    }

    static void removeValue(List<Integer> list, int value) {
        list.remove(Integer.valueOf(value));
    }

    static boolean sameValue(Integer a, Integer b) {
        return a.equals(b);
    }

    static List<Integer> topN(List<Integer> values, int n) {
        List<Integer> copy = new ArrayList<>(values);
        copy.sort(Comparator.reverseOrder());
        return new ArrayList<>(copy.subList(0, Math.min(n, copy.size())));
    }

    static int compareByScore(int a, int b) {
        return Integer.compare(a, b);
    }

    static Map<String, List<String>> groupByInitial(List<String> words) {
        Map<String, List<String>> map = new LinkedHashMap<>();
        for (String w : words) {
            map.computeIfAbsent(w.substring(0, 1), k -> new ArrayList<>()).add(w);
        }
        return map;
    }

    static final class Lru<K, V> extends LinkedHashMap<K, V> {
        private final int capacity;

        Lru(int capacity) {
            super(16, 0.75f, true);
            this.capacity = capacity;
        }

        @Override
        protected boolean removeEldestEntry(Map.Entry<K, V> eldest) {
            return size() > capacity;
        }
    }

    public static void main(String[] args) {
        List<Integer> xs = listOf(5, -3, 8, -1, 9);
        xs.add(2);
        removeNegatives(xs);
        removeValue(xs, 8);
        System.out.println(xs + " " + sameValue(1000, 1000) + " " + topN(xs, 10) + " " + compareByScore(Integer.MIN_VALUE, 1));
        System.out.println(groupByInitial(Arrays.asList("apple", "avocado", "banana")));
        Lru<String, Integer> cache = new Lru<>(2);
        cache.put("a", 1);
        cache.put("b", 2);
        cache.get("a");
        cache.put("c", 3);
        System.out.println(cache.keySet());
    }
}
`,
    patches: [
      {
        name: 'Fixed-size list returned as if it were growable',
        find: 'return new ArrayList<>(Arrays.asList(xs));',
        replace: 'return Arrays.asList(xs);',
        symptom: 'listOf(5, -3, 8).add(2) -> expected [5, -3, 8, 2], got UnsupportedOperationException',
        why: 'Arrays.asList is a fixed-size view of the array: set works, add and remove throw. Copy it into an ArrayList.'
      },
      {
        name: 'Element removed during a for-each loop',
        find: String.raw`        Iterator<Integer> it = list.iterator();
        while (it.hasNext()) {
            if (it.next() < 0) it.remove();
        }`,
        replace: String.raw`        for (Integer v : list) {
            if (v < 0) list.remove(v);
        }`,
        symptom: 'removeNegatives([5, -3, 8, -1, 9]) -> expected [5, 8, 9], got ConcurrentModificationException',
        why: 'The for-each loop uses an iterator that notices the structural change made behind its back. Remove through the iterator itself, or use removeIf.'
      },
      {
        name: 'remove(int) picks the index overload',
        find: 'list.remove(Integer.valueOf(value));',
        replace: 'list.remove(value);',
        symptom: 'removeValue([5, 8, 9], 8) -> expected [5, 9], got [5, 8] (the element at INDEX 8 was requested: IndexOutOfBoundsException for larger values)',
        why: 'List has remove(int index) and remove(Object o). Passing a primitive int selects the index version. Box it to remove by value.'
      },
      {
        name: 'Boxed values compared by identity',
        find: 'return a.equals(b);',
        replace: 'return a == b;',
        symptom: 'sameValue(127, 127) -> true but sameValue(1000, 1000) -> expected true, got false',
        why: 'Integer values outside the -128..127 cache are separate objects, so == compares references. Use equals.'
      },
      {
        name: 'Top-N overruns a short list',
        find: 'copy.subList(0, Math.min(n, copy.size()))',
        replace: 'copy.subList(0, n)',
        symptom: 'topN([4, 9], 5) -> expected [9, 4], got IndexOutOfBoundsException: toIndex = 5',
        why: 'subList requires toIndex <= size(). Clamp n to the list length.'
      },
      {
        name: 'Comparator subtracts instead of comparing',
        find: 'return Integer.compare(a, b);',
        replace: 'return a - b;',
        symptom: 'compareByScore(Integer.MIN_VALUE, 1) -> expected a negative number, got a positive one (and sorting such data throws "Comparison method violates its general contract")',
        why: 'a - b overflows when the operands have different signs and large magnitudes. Integer.compare never overflows.'
      },
      {
        name: 'put replaces the list it should reuse',
        find: 'map.computeIfAbsent(w.substring(0, 1), k -> new ArrayList<>()).add(w);',
        replace: 'map.put(w.substring(0, 1), new ArrayList<>()).add(w);',
        symptom: 'groupByInitial(["apple", "avocado"]) -> expected {a=[apple, avocado]}, got NullPointerException (put returns the previous value, which is null)',
        why: 'put returns the old mapping, not the new list, and it also discards earlier words for the same key. computeIfAbsent returns the list stored for the key.'
      },
      {
        name: 'Cache keeps insertion order instead of access order',
        find: 'super(16, 0.75f, true);',
        replace: 'super(16, 0.75f, false);',
        symptom: 'LRU(2): put a, put b, get a, put c -> expected keys [a, c] (b evicted), got [b, c] (a evicted although it was just used)',
        why: 'The third constructor argument selects access order. With false the map evicts the oldest INSERTED entry, which is not LRU.'
      },
      {
        name: 'Cache evicts one entry too early',
        find: 'return size() > capacity;',
        replace: 'return size() >= capacity;',
        symptom: 'LRU(2) holding two entries -> expected both kept, got only one (the eldest is removed as soon as the cache is full)',
        why: 'removeEldestEntry runs after each insertion. Evict only when the size has EXCEEDED the capacity.'
      }
    ]
  }),

  // ---------------------------------------------------------------------------------------------------------
  defineBoss({
    id: 'boss-java-text',
    name: 'The String Specter',
    title: 'Haunter of Immutable Text',
    zone: 'Exception Citadel',
    icon: 'ghost',
    language: 'java',
    difficulty: 'Brutal',
    subtitle: 'split and regex, character arithmetic, negative modulo, identity comparison and empty-input edge cases',
    briefing: 'The Specter lives in text-processing helpers that look harmless: a word reverser, a palindrome test, a Caesar cipher, a vowel counter, a safe parser, an initials builder and a tag stripper. Each breaks on the input you did not try. Nine defects.',
    timeLimitSeconds: 1000,
    xpReward: 1050,
    coinReward: 260,
    correctCode: String.raw`public class Main {
    static String reverseWords(String s) {
        String[] parts = s.trim().split("\\s+");
        StringBuilder sb = new StringBuilder();
        for (int i = parts.length - 1; i >= 0; i--) {
            sb.append(parts[i]);
            if (i > 0) sb.append(' ');
        }
        return sb.toString();
    }

    static boolean isPalindrome(String s) {
        int i = 0, j = s.length() - 1;
        while (i < j) {
            char a = s.charAt(i), b = s.charAt(j);
            if (!Character.isLetterOrDigit(a)) { i++; continue; }
            if (!Character.isLetterOrDigit(b)) { j--; continue; }
            if (Character.toLowerCase(a) != Character.toLowerCase(b)) return false;
            i++;
            j--;
        }
        return true;
    }

    static String caesar(String s, int shift) {
        StringBuilder sb = new StringBuilder();
        int k = ((shift % 26) + 26) % 26;
        for (char c : s.toCharArray()) {
            if (Character.isUpperCase(c)) sb.append((char) ('A' + (c - 'A' + k) % 26));
            else if (Character.isLowerCase(c)) sb.append((char) ('a' + (c - 'a' + k) % 26));
            else sb.append(c);
        }
        return sb.toString();
    }

    static int countVowels(String s) {
        int n = 0;
        for (char c : s.toCharArray()) {
            if ("aeiou".indexOf(Character.toLowerCase(c)) >= 0) n++;
        }
        return n;
    }

    static int parseIntSafe(String s, int fallback) {
        try {
            return Integer.parseInt(s.trim());
        } catch (NumberFormatException e) {
            return fallback;
        }
    }

    static boolean sameIgnoreCase(String a, String b) {
        return a.equalsIgnoreCase(b);
    }

    static String initials(String name) {
        StringBuilder sb = new StringBuilder();
        for (String p : name.trim().split("\\s+")) {
            if (!p.isEmpty()) sb.append(Character.toUpperCase(p.charAt(0)));
        }
        return sb.toString();
    }

    static String stripTags(String html) {
        return html.replaceAll("<[^>]*>", "");
    }

    public static void main(String[] args) {
        System.out.println(reverseWords("  the   quick  fox ") + "|" + isPalindrome("A man, a plan, a canal: Panama"));
        System.out.println(caesar("Hello, World", -3) + "|" + countVowels("Alphabet") + "|" + parseIntSafe(" 42 ", -1));
        System.out.println(sameIgnoreCase("Java", "jAVA") + "|" + initials("") + "|" + stripTags("<b>bold</b> and <i>it</i>"));
    }
}
`,
    patches: [
      {
        name: 'Split on a single space',
        find: 's.trim().split("\\\\s+")',
        replace: 's.split(" ")',
        symptom: 'reverseWords("  the   quick  fox ") -> expected "fox quick the", got extra blanks between the words',
        why: 'split(" ") yields an empty token for every extra space. Trim first and split on the regex \\s+ so runs of whitespace count as one separator.'
      },
      {
        name: 'Palindrome test is case-sensitive',
        find: 'if (Character.toLowerCase(a) != Character.toLowerCase(b)) return false;',
        replace: 'if (a != b) return false;',
        symptom: 'isPalindrome("A man, a plan, a canal: Panama") -> expected true, got false',
        why: '\'A\' and \'a\' are different chars. Both sides have to be lower-cased (or upper-cased) before they are compared.'
      },
      {
        name: 'Negative shift is not normalised',
        find: 'int k = ((shift % 26) + 26) % 26;',
        replace: 'int k = shift % 26;',
        symptom: 'caesar("Hello", -3) -> expected "Ebiil", got StringIndexOutOfBounds / characters below \'A\' (negative offset)',
        why: 'In Java the remainder keeps the sign of the dividend, so -3 % 26 is -3. Add 26 and take the remainder again to land in 0..25.'
      },
      {
        name: 'Lower-case letters offset from the upper-case base',
        find: "sb.append((char) ('a' + (c - 'a' + k) % 26));",
        replace: "sb.append((char) ('a' + (c - 'A' + k) % 26));",
        symptom: 'caesar("abc", 1) -> expected "bcd", got "\\u0083\\u0084\\u0085" (garbage characters)',
        why: 'The position of a lower-case letter in the alphabet is c - \'a\'. Using \'A\' adds 32 to every index.'
      },
      {
        name: 'indexOf result compared with > 0',
        find: '"aeiou".indexOf(Character.toLowerCase(c)) >= 0',
        replace: '"aeiou".indexOf(Character.toLowerCase(c)) > 0',
        symptom: 'countVowels("Alphabet") -> expected 3, got 2 (every \'a\' is missed)',
        why: 'indexOf returns the index, and \'a\' sits at index 0. "Found" means >= 0, not > 0.'
      },
      {
        name: 'Input is parsed without trimming',
        find: 'return Integer.parseInt(s.trim());',
        replace: 'return Integer.parseInt(s);',
        symptom: 'parseIntSafe(" 42 ", -1) -> expected 42, got -1',
        why: 'Integer.parseInt rejects surrounding whitespace with NumberFormatException, so the caller ends up with the fallback. Trim the text first.'
      },
      {
        name: 'Case-insensitive compare by identity',
        find: 'return a.equalsIgnoreCase(b);',
        replace: 'return a.toLowerCase() == b.toLowerCase();',
        symptom: 'sameIgnoreCase("Java", "jAVA") -> expected true, got false',
        why: 'toLowerCase() creates new String objects, and == compares their references. Use equalsIgnoreCase (or equals on the lower-cased values).'
      },
      {
        name: 'Empty token is not skipped',
        find: 'if (!p.isEmpty()) sb.append(Character.toUpperCase(p.charAt(0)));',
        replace: 'sb.append(Character.toUpperCase(p.charAt(0)));',
        symptom: 'initials("") -> expected "", got StringIndexOutOfBoundsException: index 0 (split of "" gives one empty token)',
        why: '"".split("\\\\s+") returns an array holding one empty string, and charAt(0) on it fails. Skip empty tokens.'
      },
      {
        name: 'Greedy tag pattern',
        find: 'html.replaceAll("<[^>]*>", "")',
        replace: 'html.replaceAll("<.*>", "")',
        symptom: 'stripTags("<b>bold</b> and <i>it</i>") -> expected "bold and it", got "" (everything between the first < and the last > is removed)',
        why: '.* is greedy and matches as much as possible, so one match swallows the text between tags. Use [^>]* to stop at the first closing bracket.'
      }
    ]
  }),

  // ---------------------------------------------------------------------------------------------------------
  defineBoss({
    id: 'boss-java-threads',
    name: 'The Monitor Wyrm',
    title: 'Coiled Around Every Lock',
    zone: 'Exception Citadel',
    icon: 'lock-keyhole',
    language: 'java',
    difficulty: 'Brutal',
    subtitle: 'Double-checked locking, visibility, wait/notify, executors and thread joins',
    briefing: 'The Wyrm guards a lazily created singleton, a shared counter map, a one-slot mailbox, a parallel sum and a worker fleet. Nothing deadlocks every time and nothing fails the same way twice, which is how it likes it. Nine concurrency defects.',
    timeLimitSeconds: 1200,
    xpReward: 1300,
    coinReward: 310,
    correctCode: String.raw`import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicInteger;

public class Main {
    static final class Registry {
        private static volatile Registry instance;
        private final Map<String, Integer> data = new ConcurrentHashMap<>();

        private Registry() {}

        static Registry get() {
            Registry local = instance;
            if (local == null) {
                synchronized (Registry.class) {
                    local = instance;
                    if (local == null) {
                        local = new Registry();
                        instance = local;
                    }
                }
            }
            return local;
        }

        void increment(String key) {
            data.merge(key, 1, Integer::sum);
        }

        int value(String key) {
            return data.getOrDefault(key, 0);
        }
    }

    static final class Mailbox {
        private final Object lock = new Object();
        private String message;

        void put(String m) throws InterruptedException {
            synchronized (lock) {
                while (message != null) lock.wait();
                message = m;
                lock.notifyAll();
            }
        }

        String take() throws InterruptedException {
            synchronized (lock) {
                while (message == null) lock.wait();
                String m = message;
                message = null;
                lock.notifyAll();
                return m;
            }
        }
    }

    static int sumInParallel(List<Integer> values, int threads) throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(threads);
        try {
            List<Future<Integer>> parts = new ArrayList<>();
            int chunk = (values.size() + threads - 1) / threads;
            for (int start = 0; start < values.size(); start += chunk) {
                final int from = start;
                final int to = Math.min(values.size(), start + chunk);
                parts.add(pool.submit(() -> {
                    int s = 0;
                    for (int i = from; i < to; i++) s += values.get(i);
                    return s;
                }));
            }
            int total = 0;
            for (Future<Integer> f : parts) total += f.get();
            return total;
        } finally {
            pool.shutdown();
        }
    }

    static int countEvens(int[] nums, int threads) throws InterruptedException {
        AtomicInteger count = new AtomicInteger();
        Thread[] workers = new Thread[threads];
        for (int t = 0; t < threads; t++) {
            final int offset = t;
            workers[t] = new Thread(() -> {
                for (int i = offset; i < nums.length; i += threads) {
                    if (nums[i] % 2 == 0) count.incrementAndGet();
                }
            });
            workers[t].start();
        }
        for (Thread w : workers) w.join();
        return count.get();
    }

    public static void main(String[] args) throws Exception {
        Registry.get().increment("hits");
        Mailbox box = new Mailbox();
        Thread producer = new Thread(() -> {
            try {
                box.put("hello");
            } catch (InterruptedException ignored) {
            }
        });
        producer.start();
        System.out.println(Registry.get().value("hits") + " " + box.take() + " "
            + sumInParallel(List.of(1, 2, 3, 4, 5, 6, 7), 3) + " " + countEvens(new int[] {1, 2, 3, 4, 6}, 2));
    }
}
`,
    patches: [
      {
        name: 'Singleton field is not volatile',
        find: 'private static volatile Registry instance;',
        replace: 'private static Registry instance;',
        symptom: 'under load a thread sees a non-null Registry whose fields are still default values (data == null -> NullPointerException)',
        why: 'Without volatile the reference can be published before the constructor\'s writes are visible to other threads. Double-checked locking needs a volatile field.'
      },
      {
        name: 'Shared map is not thread-safe',
        find: 'new ConcurrentHashMap<>();',
        replace: 'new java.util.HashMap<>();',
        symptom: 'eight threads incrementing keys -> expected the exact count, got lost updates and occasionally an infinite loop inside HashMap.resize',
        why: 'HashMap is not safe for concurrent writers. ConcurrentHashMap supports concurrent updates.'
      },
      {
        name: 'Second null check is missing',
        find: String.raw`                    local = instance;
                    if (local == null) {
                        local = new Registry();
                        instance = local;
                    }`,
        replace: String.raw`                    local = new Registry();
                    instance = local;`,
        symptom: 'two threads calling Registry.get() at the same time -> expected the same instance, got two different Registry objects',
        why: 'Two threads can both pass the first check and queue on the lock. Inside the synchronized block the field must be tested again.'
      },
      {
        name: 'Read-modify-write on a concurrent map',
        find: 'data.merge(key, 1, Integer::sum);',
        replace: 'data.put(key, data.getOrDefault(key, 0) + 1);',
        symptom: 'eight threads x 1000 increments of one key -> expected 8000, got fewer (lost updates)',
        why: 'getOrDefault followed by put is two separate steps, so another thread can write in between. merge performs the whole update atomically.'
      },
      {
        name: 'Waiting with if instead of while',
        find: 'while (message == null) lock.wait();',
        replace: 'if (message == null) lock.wait();',
        symptom: 'two consumers and a spurious wake-up: take() returns null (the message was consumed by the other thread)',
        why: 'A wake-up does not guarantee the condition. The condition must be re-tested in a loop around wait().'
      },
      {
        name: 'Consumer does not wake the producer',
        find: String.raw`                message = null;
                lock.notifyAll();`,
        replace: String.raw`                message = null;`,
        symptom: 'second put() after a take() -> blocks forever (jstack: producer WAITING on the mailbox lock)',
        why: 'put waits until the slot is empty. take frees the slot, so it has to notify the waiting producer.'
      },
      {
        name: 'Chunk size ignores the remainder',
        find: 'int chunk = (values.size() + threads - 1) / threads;',
        replace: 'int chunk = values.size() / threads;',
        symptom: 'sumInParallel([1..7], 3) -> expected 28, got 21 (last element dropped); sumInParallel([1, 2], 3) -> hangs (chunk == 0)',
        why: 'Integer division rounds down, so the tail is skipped and a chunk of 0 never advances the loop. Round the chunk size up.'
      },
      {
        name: 'Range end is not clamped',
        find: 'final int to = Math.min(values.size(), start + chunk);',
        replace: 'final int to = start + chunk;',
        symptom: 'sumInParallel([1..7], 3) -> expected 28, got ExecutionException caused by IndexOutOfBoundsException: Index 7',
        why: 'The last chunk can extend past the list. The upper bound must be limited to values.size().'
      },
      {
        name: 'Worker threads are never joined',
        find: '        for (Thread w : workers) w.join();\n',
        replace: '',
        symptom: 'countEvens([1, 2, 3, 4, 6], 2) -> expected 3, got 0 or 1 (the count is read while the workers are still running)',
        why: 'start() returns immediately. Without join the method reads the counter before the threads have finished.'
      }
    ]
  }),

  // ---------------------------------------------------------------------------------------------------------
  defineBoss({
    id: 'boss-java-graph',
    name: 'The Dijkstra Djinn',
    title: 'Genie of Shortest Paths',
    zone: 'Exception Citadel',
    icon: 'route',
    language: 'java',
    difficulty: 'Brutal',
    subtitle: 'Graph construction, priority-queue comparators, relaxation, BFS state and cycle detection',
    briefing: 'The Djinn grants one wish: shortest paths. It builds a graph that is missing half its edges, orders its queue with a comparator that overflows, relaxes with a narrowed integer, forgets to mark the source, walks breadth-first with a stack, and cannot see a self-loop. Nine defects.',
    timeLimitSeconds: 1200,
    xpReward: 1400,
    coinReward: 330,
    correctCode: String.raw`import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Deque;
import java.util.List;
import java.util.PriorityQueue;

public class Main {
    record Edge(int to, int weight) {}

    static List<List<Edge>> build(int n, int[][] edges) {
        List<List<Edge>> g = new ArrayList<>();
        for (int i = 0; i < n; i++) g.add(new ArrayList<>());
        for (int[] e : edges) {
            g.get(e[0]).add(new Edge(e[1], e[2]));
            g.get(e[1]).add(new Edge(e[0], e[2]));
        }
        return g;
    }

    static long[] dijkstra(List<List<Edge>> g, int src) {
        long[] dist = new long[g.size()];
        Arrays.fill(dist, Long.MAX_VALUE);
        dist[src] = 0;
        PriorityQueue<long[]> pq = new PriorityQueue<>((a, b) -> Long.compare(a[0], b[0]));
        pq.add(new long[] {0, src});
        while (!pq.isEmpty()) {
            long[] cur = pq.poll();
            int u = (int) cur[1];
            if (cur[0] > dist[u]) continue;
            for (Edge e : g.get(u)) {
                long nd = dist[u] + e.weight();
                if (nd < dist[e.to()]) {
                    dist[e.to()] = nd;
                    pq.add(new long[] {nd, e.to()});
                }
            }
        }
        return dist;
    }

    static int[] bfsLevels(List<List<Edge>> g, int src) {
        int[] level = new int[g.size()];
        Arrays.fill(level, -1);
        Deque<Integer> queue = new ArrayDeque<>();
        level[src] = 0;
        queue.add(src);
        while (!queue.isEmpty()) {
            int u = queue.poll();
            for (Edge e : g.get(u)) {
                if (level[e.to()] == -1) {
                    level[e.to()] = level[u] + 1;
                    queue.add(e.to());
                }
            }
        }
        return level;
    }

    static boolean hasCycle(int n, int[][] directed) {
        int[] indeg = new int[n];
        List<List<Integer>> adj = new ArrayList<>();
        for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
        for (int[] e : directed) {
            adj.get(e[0]).add(e[1]);
            indeg[e[1]]++;
        }
        Deque<Integer> ready = new ArrayDeque<>();
        for (int i = 0; i < n; i++) if (indeg[i] == 0) ready.add(i);
        int seen = 0;
        while (!ready.isEmpty()) {
            int u = ready.poll();
            seen++;
            for (int v : adj.get(u)) {
                if (--indeg[v] == 0) ready.add(v);
            }
        }
        return seen != n;
    }

    public static void main(String[] args) {
        int[][] edges = {{0, 1, 4}, {0, 2, 1}, {2, 1, 2}, {1, 3, 1_500_000_000}, {2, 3, 2_000_000_000}};
        List<List<Edge>> g = build(4, edges);
        System.out.println(Arrays.toString(dijkstra(g, 0)) + " " + Arrays.toString(bfsLevels(g, 0)));
        System.out.println(hasCycle(3, new int[][] {{0, 1}, {1, 2}}) + " " + hasCycle(2, new int[][] {{0, 1}, {1, 0}}) + " " + hasCycle(1, new int[][] {{0, 0}}));
    }
}
`,
    patches: [
      {
        name: 'Node lists are one short',
        find: 'for (int i = 0; i < n; i++) g.add(new ArrayList<>());',
        replace: 'for (int i = 0; i < n - 1; i++) g.add(new ArrayList<>());',
        symptom: 'build(4, edges) -> IndexOutOfBoundsException: Index 3 out of bounds for length 3 as soon as an edge touches the last node',
        why: 'A graph with n nodes needs n adjacency lists, indexes 0 to n - 1. The loop must run n times.'
      },
      {
        name: 'Undirected edge is stored only one way',
        find: '            g.get(e[1]).add(new Edge(e[0], e[2]));\n',
        replace: '',
        symptom: 'dijkstra from node 3 on the sample graph -> expected finite distances to 0, 1 and 2, got unreachable (Long.MAX_VALUE) everywhere',
        why: 'The graph is undirected, so each edge has to be recorded in both endpoints\' lists.'
      },
      {
        name: 'Comparator narrows a long difference to int',
        find: '(a, b) -> Long.compare(a[0], b[0])',
        replace: '(a, b) -> (int) (a[0] - b[0])',
        symptom: 'priority queue with distances 3_000_000_000 and 1 -> expected the 1 first, got the larger value first (the long difference wraps when cast to int)',
        why: 'The difference of two longs can exceed the int range and the cast flips its sign. Long.compare is overflow-safe.'
      },
      {
        name: 'Stale-entry check skips the valid entry',
        find: 'if (cur[0] > dist[u]) continue;',
        replace: 'if (cur[0] >= dist[u]) continue;',
        symptom: 'dijkstra(g, 0) -> expected [0, 3, 1, 4_500_000_000], got [0, MAX, MAX, MAX] (nothing is ever relaxed)',
        why: 'An entry is stale only when its distance is GREATER than the best known one. The entry that equals dist[u] is the one to process.'
      },
      {
        name: 'Distance narrowed to int',
        find: 'long nd = dist[u] + e.weight();',
        replace: 'int nd = (int) (dist[u] + e.weight());',
        symptom: 'edge weights of 1_500_000_000 and 2_000_000_000 -> expected a distance of 3_500_000_000 or more, got a wrapped negative distance',
        why: 'Path lengths accumulate and can exceed Integer.MAX_VALUE. Keep the running distance in a long.'
      },
      {
        name: 'Source level is never set',
        find: '        level[src] = 0;\n',
        replace: '',
        symptom: 'bfsLevels(g, 0) -> expected [0, 1, 1, 2], got [1, 0, 0, 1] (the source is treated as unvisited and relabelled)',
        why: 'The start node must be marked as visited at level 0 before the search begins, otherwise it is discovered again as a neighbour.'
      },
      {
        name: 'Queue used as a stack',
        find: 'int u = queue.poll();',
        replace: 'int u = queue.pollLast();',
        symptom: 'bfsLevels on a graph where a node is reachable by a short and a long path -> expected the short level, got the long one (depth-first order)',
        why: 'Breadth-first search takes nodes from the FRONT of the queue. Taking from the back turns it into a depth-first walk and the levels are no longer shortest.'
      },
      {
        name: 'Edge counted against the wrong endpoint',
        find: 'indeg[e[1]]++;',
        replace: 'indeg[e[0]]++;',
        symptom: 'hasCycle(3, {{0, 1}, {1, 2}}) -> expected false, got true (in-degrees count outgoing edges)',
        why: 'In-degree counts edges that ENTER a node, which is the target e[1] of a directed edge.'
      },
      {
        name: 'Self-loop slips past the cycle test',
        find: 'return seen != n;',
        replace: 'return seen < n - 1;',
        symptom: 'hasCycle(1, {{0, 0}}) -> expected true, got false',
        why: 'A cycle exists whenever even one node could not be processed. Compare seen with n exactly: seen != n.'
      }
    ]
  })
];
