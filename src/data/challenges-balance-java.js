// challenges-balance-java.js: 68 Java missions that bring the Java track level with Python (108 missions).
// Traced by hand: there is no JDK here, so these are checked structurally only (see balance-builder.js).
import { mission } from './balance-builder.js';

const r = String.raw;
const java = o => mission('java', o);

export const balanceJavaChallenges = [
  // ======================= Bug Village =======================
  java({
    id: 'java-x01', t: 'Two Chars Become a Number', z: 'bv', d: 'E', cat: 'types',
    desc: 'Printing the initials a and b shows 195.',
    code: r`
public class Initials {
    public static void main(String[] args) {
        char first = 'a', last = 'b';
        System.out.println("" + first + last);
    }
}`,
    bug: ['"" + first + last', 'first + last'],
    out: 'ab',
    why: "`char + char` is numeric addition ('a' is 97, 'b' is 98). Starting the expression with a String makes every `+` a concatenation.",
    hints: ['What type is first + last?', 'chars are numbers in arithmetic.', 'Start with "" + ...'],
    diag: ['first + last', 'x', 'Expected output: ab\nActual output:   195\nchar + char adds the codes 97 + 98 ({loc}).'],
    tags: ['char', 'strings']
  }),
  java({
    id: 'java-x02', t: 'Math.round Returns a long', z: 'bv', d: 'E', cat: 'syntax',
    desc: 'Rounding a double score into an int does not compile.',
    code: r`
public class Rounder {
    public static void main(String[] args) {
        double score = 87.6;
        int rounded = (int) Math.round(score);
        System.out.println(rounded);
    }
}`,
    bug: ['(int) Math.round(score)', 'Math.round(score)'],
    out: '88',
    why: '`Math.round(double)` returns a long, and Java does not narrow long to int implicitly. Cast explicitly when you know the value fits.',
    hints: ['What type does Math.round(double) return?', 'long to int loses range.', 'Cast with (int).'],
    diag: ['int rounded = Math.round', 'e', 'incompatible types: possible lossy conversion from long to int'],
    tags: ['conversion', 'compile-error']
  }),
  java({
    id: 'java-x03', t: 'Case-Sensitive Command', z: 'bv', d: 'E',
    desc: 'Typing QUIT in capitals is reported as an unknown command.',
    code: r`
public class Command {
    public static void main(String[] args) {
        String input = "QUIT";
        if (input.equalsIgnoreCase("quit")) {
            System.out.println("bye");
        } else {
            System.out.println("unknown");
        }
    }
}`,
    bug: ['input.equalsIgnoreCase("quit")', 'input.equals("quit")'],
    out: 'bye',
    why: '`equals` compares characters exactly, so "QUIT" and "quit" differ. `equalsIgnoreCase` ignores letter case.',
    hints: ['Is "QUIT".equals("quit") true?', 'equals is case-sensitive.', 'Use equalsIgnoreCase.'],
    diag: ['input.equals("quit")', 'x', 'Expected output: bye\nActual output:   unknown\nequals is case-sensitive ({loc}).'],
    tags: ['strings']
  }),
  java({
    id: 'java-x04', t: 'String length Without Parentheses', z: 'bv', d: 'E', cat: 'syntax',
    desc: 'Getting the length of a name does not compile.',
    code: r`
public class Name {
    public static void main(String[] args) {
        String name = "Nova";
        System.out.println(name.length());
    }
}`,
    bug: ['name.length()', 'name.length'],
    out: '4',
    why: 'For a String, length is a METHOD: `name.length()`. Only arrays have a `length` field.',
    hints: ['Is length a field or a method on String?', 'Arrays and Strings differ here.', 'Add the parentheses.'],
    diag: ['name.length', 'e', 'cannot find symbol\n  symbol:   variable length\n  location: variable name of type String'],
    tags: ['strings', 'compile-error']
  }),
  java({
    id: 'java-x05', t: 'length() on an Array', z: 'bv', d: 'E', cat: 'syntax',
    desc: 'Counting the scores does not compile: arrays have no length() method.',
    code: r`
public class Scores {
    public static void main(String[] args) {
        int[] scores = {70, 85, 90};
        System.out.println(scores.length);
    }
}`,
    bug: ['scores.length', 'scores.length()'],
    out: '3',
    why: 'An array\'s size is the final field `length`, written without parentheses. `length()` is the String method.',
    hints: ['Is scores a String or an array?', 'Arrays expose a field.', 'Remove the parentheses.'],
    diag: ['scores.length()', 'e', 'cannot find symbol\n  symbol:   method length()\n  location: variable scores of type int[]'],
    tags: ['arrays', 'compile-error']
  }),
  java({
    id: 'java-x06', t: 'Missing Return', z: 'bv', d: 'E', cat: 'syntax',
    desc: '`sign` does not compile: there is no return for zero.',
    code: r`
public class Sign {
    static int sign(int x) {
        if (x > 0) return 1;
        if (x < 0) return -1;
        return 0;
    }

    public static void main(String[] args) {
        System.out.println(sign(-4) + " " + sign(0));
    }
}`,
    bug: ['        return 0;\n    }\n\n    public static void main', '    }\n\n    public static void main'],
    out: '-1 0',
    why: 'Java checks that every path through a non-void method returns a value. When x is 0 neither if matches, so a final return is required.',
    hints: ['Which statement runs for x == 0?', 'The compiler checks every path.', 'Add return 0; at the end.'],
    diag: ['if (x < 0) return -1;', 'e', 'missing return statement'],
    tags: ['methods', 'compile-error']
  }),
  java({
    id: 'java-x07', t: 'Char Compared With a String', z: 'bv', d: 'E', cat: 'syntax',
    desc: 'Comparing a char grade with "A" does not compile.',
    code: r`
public class Grade {
    public static void main(String[] args) {
        char grade = 'A';
        if (grade == 'A') {
            System.out.println("top");
        } else {
            System.out.println("keep going");
        }
    }
}`,
    bug: ["grade == 'A'", 'grade == "A"'],
    out: 'top',
    why: '"A" is a String and grade is a char; Java cannot compare them with ==. Use the char literal \'A\'.',
    hints: ['What type is "A"?', 'Single quotes make a char.', "Compare with 'A'."],
    diag: ['grade == "A"', 'e', "bad operand types for binary operator '=='\n  first type:  char\n  second type: String"],
    tags: ['char', 'compile-error']
  }),
  java({
    id: 'java-x08', t: 'Odd Check Misses Negatives', z: 'bv', d: 'E',
    desc: '`isOdd(-5)` returns false.',
    code: r`
public class Parity {
    static boolean isOdd(int n) {
        return n % 2 != 0;
    }

    public static void main(String[] args) {
        System.out.println(isOdd(5) + " " + isOdd(-5));
    }
}`,
    bug: ['n % 2 != 0', 'n % 2 == 1'],
    out: 'true true',
    why: 'In Java the remainder has the sign of the dividend, so -5 % 2 is -1. Test for a non-zero remainder.',
    hints: ['What is -5 % 2 in Java?', 'It is -1.', 'Use n % 2 != 0.'],
    diag: ['n % 2 == 1', 'x', 'Expected output: true true\nActual output:   true false\n-5 % 2 is -1 ({loc}).'],
    tags: ['modulo', 'negative']
  }),
  java({
    id: 'java-x09', t: 'Variable Used Outside Its Block', z: 'bv', d: 'E', cat: 'syntax',
    desc: 'The total is declared inside the loop and cannot be printed after it.',
    code: r`
public class Total {
    public static void main(String[] args) {
        int sum = 0;
        for (int i = 1; i <= 4; i++) {
            sum += i;
        }
        System.out.println(sum);
    }
}`,
    bug: ['        int sum = 0;\n        for (int i = 1; i <= 4; i++) {\n            sum += i;', '        for (int i = 1; i <= 4; i++) {\n            int sum = 0;\n            sum += i;'],
    out: '10',
    why: 'A variable declared inside a block exists only in that block (and here is also reset every iteration). Declare the total before the loop so it lives on after it.',
    hints: ['Where is sum visible?', 'The loop body is its own scope.', 'Declare sum before the loop.'],
    diag: ['System.out.println(sum);', 'e', 'cannot find symbol\n  symbol:   variable sum\n  location: class Total'],
    tags: ['scope', 'compile-error']
  }),
  java({
    id: 'java-x10', t: 'Printing an Array Directly', z: 'bv', d: 'E',
    desc: 'Printing the levels shows [I@1b6d3586 instead of the numbers.',
    code: r`
import java.util.Arrays;

public class Show {
    public static void main(String[] args) {
        int[] levels = {1, 2, 3};
        System.out.println(Arrays.toString(levels));
    }
}`,
    bug: ['Arrays.toString(levels)', 'levels'],
    out: '[1, 2, 3]',
    why: 'Arrays do not override toString, so printing one shows its type code and hash. `Arrays.toString` formats the elements.',
    hints: ['What does [I@ mean?', 'Arrays use Object.toString.', 'Use Arrays.toString(levels).'],
    diag: ['System.out.println(levels);', 'x', 'Expected output: [1, 2, 3]\nActual output:   [I@1b6d3586\nThe array uses Object.toString ({loc}).'],
    tags: ['arrays', 'tostring']
  }),
  java({
    id: 'java-x11', t: 'Next Letter as a Number', z: 'bv', d: 'E', cat: 'types',
    desc: "The letter after 'a' is printed as 98.",
    code: r`
public class NextLetter {
    public static void main(String[] args) {
        char c = 'a';
        System.out.println((char) (c + 1));
    }
}`,
    bug: ['(char) (c + 1)', 'c + 1'],
    out: 'b',
    why: '`c + 1` promotes the char to int, so println prints the number 98. Cast the result back to char.',
    hints: ['What type is c + 1?', 'char + int is an int.', 'Cast with (char).'],
    diag: ['println(c + 1)', 'x', 'Expected output: b\nActual output:   98\nc + 1 is an int ({loc}).'],
    tags: ['char', 'conversion']
  }),
  java({
    id: 'java-x12', t: 'substring End Is Exclusive', z: 'bv', d: 'E',
    desc: 'The middle of "hello" should be "ell" but prints "el".',
    code: r`
public class Slice {
    public static void main(String[] args) {
        String word = "hello";
        System.out.println(word.substring(1, 4));
    }
}`,
    bug: ['word.substring(1, 4)', 'word.substring(1, 3)'],
    out: 'ell',
    why: '`substring(begin, end)` includes begin and EXCLUDES end. Indexes 1 to 3 inclusive are substring(1, 4).',
    hints: ['Is the end index included?', 'substring(1, 3) has 2 characters.', 'Use substring(1, 4).'],
    diag: ['word.substring(1, 3)', 'x', 'Expected output: ell\nActual output:   el\nThe end index is exclusive ({loc}).'],
    tags: ['strings', 'off-by-one']
  }),
  java({
    id: 'java-x13', t: 'Static main Calls an Instance Method', z: 'bv', d: 'E', cat: 'syntax',
    desc: '`main` cannot call `greet` because greet is not static.',
    code: r`
public class Greeter {
    static String greet(String name) {
        return "Hi, " + name;
    }

    public static void main(String[] args) {
        System.out.println(greet("Ada"));
    }
}`,
    bug: ['    static String greet', '    String greet'],
    out: 'Hi, Ada',
    why: 'A static method has no `this`, so it cannot call an instance method without an object. Make greet static (it uses no instance state).',
    hints: ['Is there an object in main?', 'Instance methods need one.', 'Declare greet static.'],
    diag: ['System.out.println(greet', 'e', 'non-static method greet(String) cannot be referenced from a static context'],
    tags: ['static', 'compile-error']
  }),
  java({
    id: 'java-x14', t: 'Assignment in an if', z: 'bv', d: 'E', cat: 'syntax',
    desc: 'The game-over check does not compile.',
    code: r`
public class Lives {
    public static void main(String[] args) {
        int lives = 3;
        if (lives == 0) {
            System.out.println("game over");
        } else {
            System.out.println("lives: " + lives);
        }
    }
}`,
    bug: ['if (lives == 0)', 'if (lives = 0)'],
    out: 'lives: 3',
    why: '`lives = 0` assigns and has type int, but an if needs a boolean. Java refuses it; comparison is `==`.',
    hints: ['= or == ?', 'The condition must be boolean.', 'Use ==.'],
    diag: ['if (lives = 0)', 'e', 'incompatible types: int cannot be converted to boolean'],
    tags: ['conditions', 'compile-error']
  }),
  java({
    id: 'java-x15', t: 'Maximum of Three Forgets One', z: 'bv', d: 'E',
    desc: 'The best of 4, 9 and 12 is reported as 9.',
    code: r`
public class Best {
    public static void main(String[] args) {
        int a = 4, b = 9, c = 12;
        int best = Math.max(a, Math.max(b, c));
        System.out.println(best);
    }
}`,
    bug: ['Math.max(a, Math.max(b, c))', 'Math.max(a, b)'],
    out: '12',
    why: '`Math.max` takes two arguments, so c was never compared. Nest the calls to cover all three values.',
    hints: ['Which values reach Math.max?', 'c is ignored.', 'Use Math.max(a, Math.max(b, c)).'],
    diag: ['Math.max(a, b)', 'x', 'Expected output: 12\nActual output:   9\nc is never compared ({loc}).'],
    tags: ['math']
  }),

  // ======================= Logic Forest =======================
  java({
    id: 'java-x16', t: 'abs That Stays Negative', z: 'lf', d: 'M', cat: 'types',
    desc: 'The size of an offset of Integer.MIN_VALUE is printed as a negative number.',
    code: r`
public class Distance {
    public static void main(String[] args) {
        int offset = Integer.MIN_VALUE;
        long size = Math.abs((long) offset);
        System.out.println(size);
    }
}`,
    bug: ['Math.abs((long) offset)', 'Math.abs(offset)'],
    out: '2147483648',
    why: 'An int ranges from -2147483648 to 2147483647, so the absolute value of MIN_VALUE does not fit and `Math.abs(int)` returns MIN_VALUE unchanged. Widen to long before taking the absolute value.',
    hints: ['What is the largest int?', '-(-2147483648) overflows.', 'Cast to long first.'],
    diag: ['Math.abs(offset)', 'x', 'Expected output: 2147483648\nActual output:   -2147483648\nMath.abs(Integer.MIN_VALUE) overflows ({loc}).'],
    tags: ['overflow', 'math']
  }),
  java({
    id: 'java-x17', t: 'Arrays.asList of an int[]', z: 'lf', d: 'M',
    desc: 'A list built from three ids has size 1.',
    code: r`
import java.util.Arrays;
import java.util.List;

public class Wrap {
    public static void main(String[] args) {
        Integer[] ids = {4, 8, 15};
        List<Integer> list = Arrays.asList(ids);
        System.out.println(list.size());
    }
}`,
    bug: [['Integer[] ids', 'int[] ids'], ['List<Integer> list', 'List<int[]> list']],
    out: '3',
    why: '`Arrays.asList(T...)` cannot treat int as T (generics need objects), so an int[] becomes ONE element of type int[]. Use Integer[] (or IntStream.boxed()).',
    hints: ['What is T when you pass an int[]?', 'The whole array is one element.', 'Use Integer[].'],
    diag: ['Arrays.asList(ids)', 'x', 'Expected output: 3\nActual output:   1\nThe int[] became a single list element ({loc}).'],
    tags: ['generics', 'arrays']
  }),
  java({
    id: 'java-x18', t: 'split on a Dot', z: 'lf', d: 'M',
    desc: 'Splitting "2.1.0" on "." returns no parts at all.',
    code: r`
public class Version {
    public static void main(String[] args) {
        String version = "2.1.0";
        String[] parts = version.split("\\.");
        System.out.println(parts.length);
    }
}`,
    bug: ['split("\\\\.")', 'split(".")'],
    out: '3',
    why: '`split` takes a regular expression, and "." matches ANY character. Every character is a separator, all parts are empty, and trailing empty strings are dropped. Escape the dot: "\\\\.".',
    hints: ['Is the argument of split plain text?', 'In a regex, . means any character.', 'Use "\\\\." .'],
    diag: ['split(".")', 'x', 'Expected output: 3\nActual output:   0\n"." is a regex that matches every character ({loc}).'],
    tags: ['regex', 'strings']
  }),
  java({
    id: 'java-x19', t: 'Uppercase Names Sort First', z: 'lf', d: 'M',
    desc: 'The roster [bo, Cy, ada] sorts as [Cy, ada, bo].',
    code: r`
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

public class Roster {
    public static void main(String[] args) {
        List<String> names = new ArrayList<>(List.of("bo", "Cy", "ada"));
        names.sort(String.CASE_INSENSITIVE_ORDER);
        System.out.println(names);
    }
}`,
    bug: ['names.sort(String.CASE_INSENSITIVE_ORDER);', 'Collections.sort(names);'],
    out: '[ada, bo, Cy]',
    why: 'Natural String order compares UTF-16 codes, and every uppercase letter comes before every lowercase one. Sort with String.CASE_INSENSITIVE_ORDER for alphabetical order.',
    hints: ["Which is smaller, 'C' or 'a'?", 'Natural order is by character code.', 'Use String.CASE_INSENSITIVE_ORDER.'],
    diag: ['Collections.sort(names);', 'x', 'Expected output: [ada, bo, Cy]\nActual output:   [Cy, ada, bo]\nUppercase letters sort before lowercase ({loc}).'],
    tags: ['sorting', 'strings']
  }),
  java({
    id: 'java-x20', t: 'Every Row Is the Same Row', z: 'lf', d: 'M',
    desc: 'Setting grid[0][0] also changes grid[2][0].',
    code: r`
import java.util.Arrays;

public class Grid {
    public static void main(String[] args) {
        int[][] grid = new int[3][];
        for (int r = 0; r < 3; r++) grid[r] = new int[3];
        grid[0][0] = 7;
        System.out.println(grid[2][0]);
    }
}`,
    bug: ['for (int r = 0; r < 3; r++) grid[r] = new int[3];', 'Arrays.fill(grid, new int[3]);'],
    out: '0',
    why: '`Arrays.fill(grid, new int[3])` evaluates `new int[3]` once and stores that same row reference in every slot. Create a new array for each row.',
    hints: ['How many row arrays are created?', 'fill copies one reference.', 'Allocate each row in a loop.'],
    diag: ['Arrays.fill(grid, new int[3]);', 'x', 'Expected output: 0\nActual output:   7\nAll three rows are the same array ({loc}).'],
    tags: ['arrays', 'references']
  }),
  java({
    id: 'java-x21', t: 'equals That Never Overrides', z: 'lf', d: 'M', cat: 'oop',
    desc: 'A HashSet does not find a Point equal to the one it holds.',
    code: r`
import java.util.HashSet;
import java.util.Objects;
import java.util.Set;

public class Point {
    final int x, y;

    Point(int x, int y) { this.x = x; this.y = y; }

    @Override
    public boolean equals(Object o) {
        if (!(o instanceof Point)) return false;
        Point p = (Point) o;
        return x == p.x && y == p.y;
    }

    @Override
    public int hashCode() { return Objects.hash(x, y); }

    public static void main(String[] args) {
        Set<Point> seen = new HashSet<>();
        seen.add(new Point(1, 2));
        System.out.println(seen.contains(new Point(1, 2)));
    }
}`,
    bug: ['    @Override\n    public boolean equals(Object o) {\n        if (!(o instanceof Point)) return false;\n        Point p = (Point) o;\n        return x == p.x && y == p.y;\n    }', '    public boolean equals(Point p) {\n        return x == p.x && y == p.y;\n    }'],
    out: 'true',
    why: '`equals(Point)` OVERLOADS equals instead of overriding `equals(Object)`. Collections call equals(Object), which still compares identity. Take an Object parameter, and add @Override so the compiler catches the mistake.',
    hints: ['Which equals does HashSet call?', 'equals(Point) is a different method.', 'Override equals(Object o).'],
    diag: ['public boolean equals(Point p)', 'x', 'Expected output: true\nActual output:   false\nequals(Point) overloads instead of overriding ({loc}).'],
    tags: ['equals', 'overriding']
  }),
  java({
    id: 'java-x22', t: 'Comparing StringBuilders', z: 'lf', d: 'E',
    desc: 'Two builders that both hold "bug" are reported as different.',
    code: r`
public class Echo {
    public static void main(String[] args) {
        StringBuilder a = new StringBuilder("bug");
        StringBuilder b = new StringBuilder("bug");
        System.out.println(a.toString().equals(b.toString()));
    }
}`,
    bug: ['a.toString().equals(b.toString())', 'a.equals(b)'],
    out: 'true',
    why: 'StringBuilder does not override equals, so `a.equals(b)` compares object identity. Compare the built Strings.',
    hints: ['Does StringBuilder override equals?', 'It inherits Object.equals.', 'Compare a.toString() with b.toString().'],
    diag: ['a.equals(b)', 'x', 'Expected output: true\nActual output:   false\nStringBuilder.equals is identity ({loc}).'],
    tags: ['strings', 'equals']
  }),
  java({
    id: 'java-x23', t: 'Post-Increment in a return', z: 'lf', d: 'E',
    desc: 'The first ticket number is 0 instead of 1.',
    code: r`
public class Ticket {
    private int count = 0;

    int next() {
        return ++count;
    }

    public static void main(String[] args) {
        Ticket t = new Ticket();
        System.out.println(t.next());
    }
}`,
    bug: ['return ++count;', 'return count++;'],
    out: '1',
    why: '`count++` evaluates to the OLD value and increments afterwards. `++count` increments first and returns the new value.',
    hints: ['What value does count++ produce?', 'Post-increment returns the old value.', 'Use ++count.'],
    diag: ['return count++;', 'x', 'Expected output: 1\nActual output:   0\ncount++ returns the value before the increment ({loc}).'],
    tags: ['operators']
  }),
  java({
    id: 'java-x24', t: 'x = x++ Changes Nothing', z: 'lf', d: 'E',
    desc: 'Three steps are counted as 0.',
    code: r`
public class Steps {
    public static void main(String[] args) {
        int steps = 0;
        for (int i = 0; i < 3; i++) {
            steps += 1;
        }
        System.out.println(steps);
    }
}`,
    bug: ['steps += 1;', 'steps = steps++;'],
    out: '3',
    why: '`steps++` evaluates to the old value, increments steps, and then the assignment writes the old value back. The increment is lost every time.',
    hints: ['What does steps++ evaluate to?', 'The assignment happens last.', 'Use steps += 1 or steps++ alone.'],
    diag: ['steps = steps++;', 'x', 'Expected output: 3\nActual output:   0\nThe assignment overwrites the increment ({loc}).'],
    tags: ['operators']
  }),
  java({
    id: 'java-x25', t: 'Money in a double', z: 'lf', d: 'M', cat: 'types',
    desc: 'Three items at 0.10 cost 0.30000000000000004.',
    code: r`
import java.math.BigDecimal;

public class Wallet {
    public static void main(String[] args) {
        BigDecimal price = new BigDecimal("0.10");
        BigDecimal total = price.multiply(new BigDecimal("3"));
        System.out.println(total);
    }
}`,
    bug: ['        BigDecimal price = new BigDecimal("0.10");\n        BigDecimal total = price.multiply(new BigDecimal("3"));', '        double price = 0.10;\n        double total = price * 3;'],
    out: '0.30',
    why: 'double is binary floating point and cannot store 0.10 exactly, so money math picks up tiny errors. BigDecimal built from a String stores decimal values exactly.',
    hints: ['Can a double hold 0.1 exactly?', 'The error shows up after multiplying.', 'Use BigDecimal with String constructors.'],
    diag: ['double total = price * 3;', 'x', 'Expected output: 0.30\nActual output:   0.30000000000000004\nBinary floating point cannot represent 0.10 exactly ({loc}).'],
    tags: ['bigdecimal', 'precision']
  }),
  java({
    id: 'java-x26', t: 'break Leaves Only the Inner Loop', z: 'lf', d: 'M',
    desc: 'The search should stop at the first 9, but it keeps checking the next rows.',
    code: r`
public class Finder {
    public static void main(String[] args) {
        int[][] grid = {{1, 2}, {3, 9}, {9, 4}};
        int checked = 0;
        search:
        for (int[] row : grid) {
            for (int v : row) {
                checked++;
                if (v == 9) break search;
            }
        }
        System.out.println(checked);
    }
}`,
    bug: [['        search:\n', ''], ['break search;', 'break;']],
    out: '4',
    why: 'A plain `break` only exits the innermost loop, so the outer loop moves on to the next row. A labeled break (`break search;`) exits both loops.',
    hints: ['Which loop does break exit?', 'The outer loop keeps going.', 'Label the outer loop and break to it.'],
    diag: ['if (v == 9) break;', 'x', 'Expected output: 4\nActual output:   5\nbreak only leaves the inner loop ({loc}).'],
    tags: ['loops', 'break']
  }),
  java({
    id: 'java-x27', t: 'Wrap-Around With %', z: 'lf', d: 'M',
    desc: 'Going back from the first slide should wrap to the last, but it throws.',
    code: r`
public class Carousel {
    public static void main(String[] args) {
        String[] slides = {"a", "b", "c"};
        int current = 0;
        int prev = Math.floorMod(current - 1, slides.length);
        System.out.println(slides[prev]);
    }
}`,
    bug: ['Math.floorMod(current - 1, slides.length)', '(current - 1) % slides.length'],
    out: 'c',
    why: 'In Java `-1 % 3` is -1, not 2, so the index is negative. `Math.floorMod` always returns a value between 0 and n - 1.',
    hints: ['What is -1 % 3 in Java?', 'The remainder keeps the sign.', 'Use Math.floorMod.'],
    diag: ['System.out.println(slides[prev]);', 'r', 'Exception in thread "main" java.lang.ArrayIndexOutOfBoundsException: Index -1 out of bounds for length 3\n\tat Carousel.main({loc})'],
    tags: ['modulo', 'arrays']
  }),
  java({
    id: 'java-x28', t: 'indexOf Compared With Zero', z: 'lf', d: 'E',
    desc: 'A log line that starts with "error" does not raise an alert.',
    code: r`
public class Search {
    public static void main(String[] args) {
        String log = "error: disk full";
        if (log.indexOf("error") >= 0) {
            System.out.println("alert");
        } else {
            System.out.println("ok");
        }
    }
}`,
    bug: ['log.indexOf("error") >= 0', 'log.indexOf("error") > 0'],
    out: 'alert',
    why: '`indexOf` returns the position of the match, which is 0 at the start, and -1 when there is none. `> 0` rejects a match at position 0.',
    hints: ['Where is "error" in the log?', 'Position 0 is a match.', 'Use >= 0 (or contains).'],
    diag: ['log.indexOf("error") > 0', 'x', 'Expected output: alert\nActual output:   ok\nThe match is at index 0 ({loc}).'],
    tags: ['strings']
  }),
  java({
    id: 'java-x29', t: 'contains Gets an Integer', z: 'lf', d: 'M', cat: 'types',
    desc: 'The banned list contains 5L, but `contains(5)` says no.',
    code: r`
import java.util.List;

public class Ids {
    public static void main(String[] args) {
        List<Long> banned = List.of(5L, 9L);
        System.out.println(banned.contains(5L));
    }
}`,
    bug: ['banned.contains(5L)', 'banned.contains(5)'],
    out: 'true',
    why: '`contains` takes an Object, so 5 is boxed to an Integer, and Integer.equals(Long) is false even for the same number. Pass a long literal (5L).',
    hints: ['What is 5 boxed to?', 'Integer and Long are never equal.', 'Use 5L.'],
    diag: ['banned.contains(5)', 'x', 'Expected output: true\nActual output:   false\nInteger 5 is not equal to Long 5 ({loc}).'],
    tags: ['boxing', 'collections']
  }),
  java({
    id: 'java-x30', t: 'next() Called Twice', z: 'lf', d: 'M',
    desc: 'Summing the positive values gives -3: each loop pass consumes two elements.',
    code: r`
import java.util.Iterator;
import java.util.List;

public class Positives {
    public static void main(String[] args) {
        List<Integer> values = List.of(3, -1, 4, -2);
        int sum = 0;
        Iterator<Integer> it = values.iterator();
        while (it.hasNext()) {
            int v = it.next();
            if (v > 0) sum += v;
        }
        System.out.println(sum);
    }
}`,
    bug: ['            int v = it.next();\n            if (v > 0) sum += v;', '            if (it.next() > 0) sum += it.next();'],
    out: '7',
    why: 'Every call to `next()` advances the iterator. The test reads one element and the sum adds the NEXT one. Read once into a variable.',
    hints: ['How many elements does one pass consume?', 'next() moves forward each time.', 'Store it.next() in a variable.'],
    diag: ['sum += it.next();', 'x', 'Expected output: 7\nActual output:   -3\nThe second next() adds the following element ({loc}).'],
    tags: ['iterators']
  }),

  // ======================= Runtime Factory =======================
  java({
    id: 'java-x31', t: 'parseInt on a Decimal', z: 'rf', d: 'E', cat: 'runtime',
    desc: 'Parsing "3.5" throws NumberFormatException.',
    code: r`
public class Parse {
    public static void main(String[] args) {
        String raw = "3.5";
        double value = Double.parseDouble(raw);
        System.out.println(value * 2);
    }
}`,
    bug: ['double value = Double.parseDouble(raw);', 'int value = Integer.parseInt(raw);'],
    out: '7.0',
    why: '`Integer.parseInt` accepts only an optional sign and digits; the decimal point makes it throw. Parse fractional input with Double.parseDouble.',
    hints: ['Is "3.5" an integer?', 'parseInt rejects the dot.', 'Use Double.parseDouble.'],
    diag: ['Integer.parseInt(raw)', 'r', 'Exception in thread "main" java.lang.NumberFormatException: For input string: "3.5"\n\tat Parse.main({loc})'],
    tags: ['parsing', 'exceptions']
  }),
  java({
    id: 'java-x32', t: '%d Given a double', z: 'rf', d: 'M', cat: 'runtime',
    desc: 'Formatting a ratio throws IllegalFormatConversionException.',
    code: r`
public class Report {
    public static void main(String[] args) {
        double ratio = 0.75;
        System.out.println(String.format("%.2f", ratio));
    }
}`,
    bug: ['"%.2f"', '"%d"'],
    out: '0.75',
    why: '`%d` is for integral types; formatting a Double with it throws at runtime. Use `%f` (here `%.2f`) for floating-point values.',
    hints: ['Which conversion is for decimals?', '%d means integer.', 'Use %.2f.'],
    diag: ['String.format("%d"', 'r', 'Exception in thread "main" java.util.IllegalFormatConversionException: d != java.lang.Double\n\tat Report.main({loc})'],
    tags: ['format', 'exceptions']
  }),
  java({
    id: 'java-x33', t: 'Casting an Integer to String', z: 'rf', d: 'M', cat: 'runtime',
    desc: 'Reading a number out of a List<Object> as a String throws ClassCastException.',
    code: r`
import java.util.ArrayList;
import java.util.List;

public class Labels {
    public static void main(String[] args) {
        List<Object> items = new ArrayList<>();
        items.add(42);
        String label = String.valueOf(items.get(0));
        System.out.println(label.length());
    }
}`,
    bug: ['String.valueOf(items.get(0))', '(String) items.get(0)'],
    out: '2',
    why: 'A cast does not convert: the object is an Integer, so casting it to String throws. `String.valueOf` produces the text form of any object.',
    hints: ['What is the real type of items.get(0)?', 'A cast cannot turn an Integer into a String.', 'Use String.valueOf.'],
    diag: ['(String) items.get(0)', 'r', 'Exception in thread "main" java.lang.ClassCastException: class java.lang.Integer cannot be cast to class java.lang.String\n\tat Labels.main({loc})'],
    tags: ['casts', 'exceptions']
  }),
  java({
    id: 'java-x34', t: 'Win Rate With No Games', z: 'rf', d: 'M', cat: 'runtime',
    desc: 'A new player with no games crashes the stats page.',
    code: r`
public class Stats {
    static int winRate(int wins, int games) {
        if (games == 0) return 0;
        return wins * 100 / games;
    }

    public static void main(String[] args) {
        System.out.println(winRate(0, 0));
    }
}`,
    bug: ['        if (games == 0) return 0;\n', ''],
    out: '0',
    why: 'Integer division by zero throws ArithmeticException in Java. Handle the zero-games case before dividing.',
    hints: ['What is games here?', 'int / 0 throws.', 'Return early when games is 0.'],
    diag: ['return wins * 100 / games;', 'r', 'Exception in thread "main" java.lang.ArithmeticException: / by zero\n\tat Stats.winRate({loc})'],
    tags: ['division', 'exceptions']
  }),
  java({
    id: 'java-x35', t: 'Array of Missing Names', z: 'rf', d: 'M', cat: 'runtime',
    desc: 'Adding up name lengths throws NullPointerException: two slots were never filled.',
    code: r`
public class Party {
    public static void main(String[] args) {
        String[] names = new String[3];
        java.util.Arrays.fill(names, "");
        names[1] = "Ada";
        int total = 0;
        for (String n : names) total += n.length();
        System.out.println(total);
    }
}`,
    bug: ['        java.util.Arrays.fill(names, "");\n', ''],
    out: '3',
    why: 'A new array of objects is filled with null, not empty strings. Calling length() on a null slot throws. Fill the array with "" first (or skip nulls).',
    hints: ['What is in names[0]?', 'Object arrays start as null.', 'Fill the array with "".'],
    diag: ['total += n.length()', 'r', 'Exception in thread "main" java.lang.NullPointerException: Cannot invoke "String.length()" because "n" is null\n\tat Party.main({loc})'],
    tags: ['null', 'arrays']
  }),
  java({
    id: 'java-x36', t: 'List Field Never Created', z: 'rf', d: 'M', cat: 'runtime',
    desc: 'Adding the first item to a Bag throws NullPointerException.',
    code: r`
import java.util.ArrayList;
import java.util.List;

public class Bag {
    private final List<String> items = new ArrayList<>();

    void add(String item) {
        items.add(item);
    }

    public static void main(String[] args) {
        Bag bag = new Bag();
        bag.add("rope");
        System.out.println(bag.items.size());
    }
}`,
    bug: ['private final List<String> items = new ArrayList<>();', 'private List<String> items;'],
    out: '1',
    why: 'An object field without an initialiser is null. Declaring the List type does not create a list. Initialise it (here as a final field).',
    hints: ['What is items before the first add?', 'Fields default to null.', 'Initialise it with new ArrayList<>().'],
    diag: ['items.add(item);', 'r', 'Exception in thread "main" java.lang.NullPointerException: Cannot invoke "java.util.List.add(Object)" because "this.items" is null\n\tat Bag.add({loc})'],
    tags: ['null', 'fields']
  }),
  java({
    id: 'java-x37', t: 'Getter That Calls Itself', z: 'rf', d: 'M', cat: 'runtime',
    desc: 'Reading the hero\'s name throws StackOverflowError.',
    code: r`
public class Hero {
    private final String name;

    Hero(String name) { this.name = name; }

    String getName() {
        return name;
    }

    public static void main(String[] args) {
        System.out.println(new Hero("Nova").getName());
    }
}`,
    bug: ['        return name;', '        return getName();'],
    out: 'Nova',
    why: 'The getter calls itself instead of reading the field, so it recurses until the stack overflows. Return the field.',
    hints: ['What does getName() call?', 'There is no base case.', 'Return the name field.'],
    diag: ['return getName();', 'r', 'Exception in thread "main" java.lang.StackOverflowError\n\tat Hero.getName({loc})\n\tat Hero.getName({loc})\n\t...'],
    tags: ['recursion']
  }),
  java({
    id: 'java-x38', t: 'args[0] Without a Check', z: 'rf', d: 'E', cat: 'runtime',
    desc: 'Running the program without arguments throws ArrayIndexOutOfBoundsException.',
    code: r`
public class Greet {
    public static void main(String[] args) {
        String who = args.length > 0 ? args[0] : "hunter";
        System.out.println("Hello, " + who);
    }
}`,
    bug: ['args.length > 0 ? args[0] : "hunter"', 'args[0]'],
    out: 'Hello, hunter',
    why: 'With no command-line arguments `args` is an empty array, so args[0] does not exist. Check the length and fall back to a default.',
    hints: ['How long is args with no arguments?', 'Index 0 needs length >= 1.', 'Check args.length first.'],
    diag: ['String who = args[0];', 'r', 'Exception in thread "main" java.lang.ArrayIndexOutOfBoundsException: Index 0 out of bounds for length 0\n\tat Greet.main({loc})'],
    tags: ['arrays', 'arguments']
  }),
  java({
    id: 'java-x39', t: 'Optional.get on Empty', z: 'rf', d: 'M', cat: 'runtime',
    desc: 'Searching for a name that starts with "z" throws NoSuchElementException.',
    code: r`
import java.util.List;
import java.util.Optional;

public class Lookup {
    public static void main(String[] args) {
        List<String> names = List.of("ada", "bo");
        Optional<String> match = names.stream().filter(n -> n.startsWith("z")).findFirst();
        System.out.println(match.orElse("none"));
    }
}`,
    bug: ['match.orElse("none")', 'match.get()'],
    out: 'none',
    why: '`Optional.get()` throws when the Optional is empty. `orElse` supplies a fallback value instead.',
    hints: ['Did findFirst find anything?', 'get() throws on an empty Optional.', 'Use orElse("none").'],
    diag: ['match.get()', 'r', 'Exception in thread "main" java.util.NoSuchElementException: No value present\n\tat Lookup.main({loc})'],
    tags: ['optional', 'streams']
  }),
  java({
    id: 'java-x40', t: 'Negative Free Space', z: 'rf', d: 'M', cat: 'runtime',
    desc: 'When more slots are used than exist, allocating the free list throws.',
    code: r`
public class Buffer {
    public static void main(String[] args) {
        int used = 12, capacity = 8;
        int free = Math.max(0, capacity - used);
        int[] slots = new int[free];
        System.out.println(slots.length);
    }
}`,
    bug: ['Math.max(0, capacity - used)', 'capacity - used'],
    out: '0',
    why: 'capacity - used is -4 here, and an array cannot have a negative size. Clamp the value at 0.',
    hints: ['What is capacity - used?', 'Array sizes must be >= 0.', 'Use Math.max(0, ...).'],
    diag: ['new int[free]', 'r', 'Exception in thread "main" java.lang.NegativeArraySizeException: -4\n\tat Buffer.main({loc})'],
    tags: ['arrays', 'exceptions']
  }),

  // ======================= Memory Graveyard =======================
  java({
    id: 'java-x41', t: 'FileWriter Never Closed', z: 'mg', d: 'M', cat: 'memory',
    desc: 'The game prints "saved", but save.txt is empty.',
    code: r`
import java.io.FileWriter;
import java.io.IOException;

public class SaveGame {
    public static void main(String[] args) throws IOException {
        try (FileWriter w = new FileWriter("save.txt")) {
            w.write("level=3");
        }
        System.out.println("saved");
    }
}`,
    bug: ['        try (FileWriter w = new FileWriter("save.txt")) {\n            w.write("level=3");\n        }', '        FileWriter w = new FileWriter("save.txt");\n        w.write("level=3");'],
    out: 'saved',
    why: 'FileWriter buffers its output; the text reaches the file only when the writer is flushed or closed, and the file handle leaks until then. try-with-resources closes it automatically.',
    hints: ['When is the buffered text written?', 'Nothing closes the writer.', 'Use try-with-resources.'],
    diag: ['w.write("level=3");', 'x', 'save.txt is empty after the run: the writer was never closed, so its buffer was never flushed ({loc}).'],
    tags: ['resources', 'io']
  }),
  java({
    id: 'java-x42', t: 'clone() Copies Only the Rows', z: 'mg', d: 'H', cat: 'memory',
    desc: 'Changing the copy of the board also changes the original.',
    code: r`
public class Board {
    public static void main(String[] args) {
        int[][] board = {{1, 2}, {3, 4}};
        int[][] copy = new int[board.length][];
        for (int r = 0; r < board.length; r++) copy[r] = board[r].clone();
        copy[0][0] = 9;
        System.out.println(board[0][0]);
    }
}`,
    bug: ['        int[][] copy = new int[board.length][];\n        for (int r = 0; r < board.length; r++) copy[r] = board[r].clone();', '        int[][] copy = board.clone();'],
    out: '1',
    why: '`clone()` on a 2D array is shallow: it copies the outer array of row references, so both boards share the same rows. Clone each row.',
    hints: ['What does the outer array hold?', 'clone copies references.', 'Clone every row.'],
    diag: ['board.clone()', 'x', 'Expected output: 1\nActual output:   9\nThe two boards share their rows ({loc}).'],
    tags: ['clone', 'references']
  }),
  java({
    id: 'java-x43', t: 'Getter Hands Out the Internal List', z: 'mg', d: 'M', cat: 'oop',
    desc: 'Any caller can empty the team through `getMembers()`.',
    code: r`
import java.util.ArrayList;
import java.util.List;

public class Team {
    private final List<String> members = new ArrayList<>();

    void join(String name) { members.add(name); }

    List<String> getMembers() {
        return List.copyOf(members);
    }

    public static void main(String[] args) {
        Team team = new Team();
        team.join("ada");
        try {
            team.getMembers().clear();
        } catch (UnsupportedOperationException e) {
            System.out.println("read-only");
        }
        System.out.println(team.members.size());
    }
}`,
    bug: ['return List.copyOf(members);', 'return members;'],
    out: 'read-only\n1',
    why: 'Returning the field hands out a reference to the private list, so callers can change it. Return an unmodifiable copy (List.copyOf) to keep the class in control.',
    hints: ['Whose list does the caller get?', 'private does not protect the object.', 'Return List.copyOf(members).'],
    diag: ['return members;', 'x', 'Expected output: read-only, then 1\nActual output:   0\nclear() emptied the private list ({loc}).'],
    tags: ['encapsulation']
  }),
  java({
    id: 'java-x44', t: 'Cache That Never Forgets', z: 'mg', d: 'H', cat: 'memory',
    desc: 'The page cache should hold 2 entries but keeps every page ever loaded.',
    code: r`
import java.util.LinkedHashMap;
import java.util.Map;

public class Cache {
    static final int LIMIT = 2;
    static final Map<Integer, String> cache = new LinkedHashMap<>(16, 0.75f, true) {
        @Override
        protected boolean removeEldestEntry(Map.Entry<Integer, String> eldest) {
            return size() > LIMIT;
        }
    };

    public static void main(String[] args) {
        for (int id = 1; id <= 5; id++) cache.put(id, "page" + id);
        System.out.println(cache.size() + " " + cache.keySet());
    }
}`,
    bug: ['    static final Map<Integer, String> cache = new LinkedHashMap<>(16, 0.75f, true) {\n        @Override\n        protected boolean removeEldestEntry(Map.Entry<Integer, String> eldest) {\n            return size() > LIMIT;\n        }\n    };', '    static final Map<Integer, String> cache = new LinkedHashMap<>();'],
    out: '2 [4, 5]',
    why: 'A static map that is only ever added to grows until the heap runs out. LinkedHashMap in access order with removeEldestEntry evicts the least recently used entry past the limit.',
    hints: ['Is anything ever removed?', 'A static map lives as long as the program.', 'Override removeEldestEntry.'],
    diag: ['new LinkedHashMap<>();', 'x', 'Expected output: 2 [4, 5]\nActual output:   5 [1, 2, 3, 4, 5]\nThe cache never evicts ({loc}).'],
    tags: ['cache', 'lru']
  }),
  java({
    id: 'java-x45', t: 'Strings Built the Slow Way', z: 'mg', d: 'M', cat: 'memory',
    desc: 'Building a 100000-character log with `+=` takes far too long.',
    code: r`
public class Ledger {
    public static void main(String[] args) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < 100000; i++) {
            sb.append(i % 10);
        }
        String log = sb.toString();
        System.out.println(log.length());
    }
}`,
    bug: [['        StringBuilder sb = new StringBuilder();', '        String log = "";'], ['            sb.append(i % 10);', '            log += i % 10;'], ['        String log = sb.toString();\n', '']],
    out: '100000',
    why: 'Strings are immutable, so each `+=` copies the whole string into a new one: about 5 billion character copies and 100000 garbage strings. A StringBuilder appends in place.',
    hints: ['What does += do to an immutable String?', 'Each step copies everything so far.', 'Use a StringBuilder.'],
    diag: ['log += i % 10;', 'x', 'Timeout: 100000 concatenations copy the growing string every time ({loc}).'],
    tags: ['strings', 'performance']
  }),
  java({
    id: 'java-x46', t: 'Boxed Long in a Hot Loop', z: 'mg', d: 'M', cat: 'memory',
    desc: 'Summing a million numbers allocates a million objects.',
    code: r`
public class SumAll {
    public static void main(String[] args) {
        long sum = 0L;
        for (int i = 0; i < 1000000; i++) {
            sum += i;
        }
        System.out.println(sum);
    }
}`,
    bug: ['long sum = 0L;', 'Long sum = 0L;'],
    out: '499999500000',
    why: 'With a boxed `Long`, each `+=` unboxes, adds and boxes a NEW Long object. Use the primitive `long` for arithmetic.',
    hints: ['Long or long?', 'Each += creates an object.', 'Use the primitive long.'],
    diag: ['Long sum = 0L;', 'x', 'Profiler: 1,000,000 Long objects allocated and the loop runs about 10x slower ({loc}).'],
    tags: ['boxing', 'performance']
  }),
  java({
    id: 'java-x47', t: 'Growing the Array to the Same Size', z: 'mg', d: 'M', cat: 'memory',
    desc: 'The full array is "grown" before the push, but the next write still runs off the end.',
    code: r`
import java.util.Arrays;

public class GrowArray {
    public static void main(String[] args) {
        int[] data = {1, 2, 3, 4};
        int size = 4;
        if (size == data.length) data = Arrays.copyOf(data, data.length * 2);
        data[size++] = 5;
        System.out.println(data.length + " " + data[4]);
    }
}`,
    bug: ['Arrays.copyOf(data, data.length * 2)', 'Arrays.copyOf(data, size)'],
    out: '8 5',
    why: '`Arrays.copyOf(data, size)` copies into an array of the SAME length (size equals the length here). The new length must be larger, typically double.',
    hints: ['What length does the copy have?', 'size equals data.length.', 'Grow to data.length * 2.'],
    diag: ['data[size++] = 5;', 'r', 'Exception in thread "main" java.lang.ArrayIndexOutOfBoundsException: Index 4 out of bounds for length 4\n\tat GrowArray.main({loc})'],
    tags: ['arrays', 'resizing']
  }),
  java({
    id: 'java-x48', t: 'Clearing a subList View', z: 'mg', d: 'M',
    desc: 'Clearing the podium list also deletes the top two scores from the full list.',
    code: r`
import java.util.ArrayList;
import java.util.List;

public class Podium {
    public static void main(String[] args) {
        List<Integer> scores = new ArrayList<>(List.of(90, 80, 70, 60));
        List<Integer> top = new ArrayList<>(scores.subList(0, 2));
        top.clear();
        System.out.println(scores.size());
    }
}`,
    bug: ['new ArrayList<>(scores.subList(0, 2))', 'scores.subList(0, 2)'],
    out: '4',
    why: '`subList` returns a VIEW of the original list, so clearing it removes those elements from `scores`. Copy it into a new ArrayList for an independent list.',
    hints: ['Is subList a copy?', 'It is backed by the original list.', 'Wrap it in new ArrayList<>(...).'],
    diag: ['List<Integer> top = scores.subList(0, 2);', 'x', 'Expected output: 4\nActual output:   2\nThe subList view writes through to scores ({loc}).'],
    tags: ['collections', 'views']
  }),
  java({
    id: 'java-x49', t: 'nCopies Shares One List', z: 'mg', d: 'H',
    desc: 'Adding a player to team 0 also adds them to team 2.',
    code: r`
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

public class Teams {
    public static void main(String[] args) {
        List<List<String>> teams = new ArrayList<>();
        for (int i = 0; i < 3; i++) teams.add(new ArrayList<>());
        teams.get(0).add("ada");
        System.out.println(teams.get(2).size());
    }
}`,
    bug: ['        List<List<String>> teams = new ArrayList<>();\n        for (int i = 0; i < 3; i++) teams.add(new ArrayList<>());', '        List<List<String>> teams = new ArrayList<>(Collections.nCopies(3, new ArrayList<>()));'],
    out: '0',
    why: '`Collections.nCopies(3, x)` holds the SAME object three times, so all teams are one list. Create a new list for each team.',
    hints: ['How many ArrayList objects are created?', 'nCopies repeats one reference.', 'Add a new ArrayList in a loop.'],
    diag: ['Collections.nCopies(3, new ArrayList<>())', 'x', 'Expected output: 0\nActual output:   1\nAll three teams are the same list ({loc}).'],
    tags: ['collections', 'references']
  }),
  java({
    id: 'java-x50', t: 'Static List That Only Grows', z: 'mg', d: 'M', cat: 'memory',
    desc: 'Each new session should start with an empty event log, but the log keeps growing.',
    code: r`
import java.util.ArrayList;
import java.util.List;

public class Session {
    private final List<String> events = new ArrayList<>();

    void log(String e) { events.add(e); }

    public static void main(String[] args) {
        for (int round = 0; round < 3; round++) {
            Session s = new Session();
            s.log("start");
            s.log("end");
            System.out.println(s.events.size());
        }
    }
}`,
    bug: ['private final List<String> events', 'private static final List<String> events'],
    out: '2\n2\n2',
    why: 'A static field belongs to the class, not to each object: every Session shares one list, and since the class lives as long as the program, nothing in it is ever collected. Make it an instance field.',
    hints: ['How many lists exist?', 'static means one per class.', 'Remove static.'],
    diag: ['private static final List<String> events', 'x', 'Expected output: 2 2 2\nActual output:   2 4 6\nAll sessions append to one static list ({loc}).'],
    tags: ['static', 'leak']
  }),
  java({
    id: 'java-x51', t: 'asList Writes Through', z: 'mg', d: 'M',
    desc: 'Editing the draft loadout also changes the saved array.',
    code: r`
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

public class Draft {
    public static void main(String[] args) {
        String[] saved = {"sword", "shield"};
        List<String> draft = new ArrayList<>(Arrays.asList(saved));
        draft.set(0, "bow");
        System.out.println(saved[0]);
    }
}`,
    bug: ['new ArrayList<>(Arrays.asList(saved))', 'Arrays.asList(saved)'],
    out: 'sword',
    why: '`Arrays.asList` wraps the array without copying it, so `set` writes into the array. Copy into a new ArrayList for an independent list.',
    hints: ['Does Arrays.asList copy?', 'It is backed by the array.', 'Wrap it in new ArrayList<>(...).'],
    diag: ['List<String> draft = Arrays.asList(saved);', 'x', 'Expected output: sword\nActual output:   bow\nThe list is a view of the array ({loc}).'],
    tags: ['collections', 'views']
  }),

  // ======================= Algorithm Arena =======================
  java({
    id: 'java-x52', t: 'binarySearch on Unsorted Data', z: 'aa', d: 'M', cat: 'dsa',
    desc: 'The catalog holds id 42, but binarySearch does not find it.',
    code: r`
import java.util.Arrays;

public class Catalog {
    public static void main(String[] args) {
        int[] ids = {42, 7, 19, 3};
        Arrays.sort(ids);
        System.out.println(Arrays.binarySearch(ids, 42) >= 0);
    }
}`,
    bug: ['        Arrays.sort(ids);\n', ''],
    out: 'true',
    why: 'Binary search assumes sorted input: it discards half of the array on each step based on that order. On unsorted data the result is undefined.',
    hints: ['What does binarySearch assume?', 'It skips the half where 42 "cannot" be.', 'Sort the array first.'],
    diag: ['Arrays.binarySearch(ids, 42)', 'x', 'Expected output: true\nActual output:   false\nThe array is not sorted ({loc}).'],
    tags: ['binary-search']
  }),
  java({
    id: 'java-x53', t: 'Recursive Sum Without a Stop', z: 'aa', d: 'M', cat: 'dsa',
    desc: 'The recursive sum runs past the end of the array.',
    code: r`
public class SumRec {
    static int sum(int[] a, int i) {
        if (i == a.length) return 0;
        return a[i] + sum(a, i + 1);
    }

    public static void main(String[] args) {
        System.out.println(sum(new int[]{3, 4, 5}, 0));
    }
}`,
    bug: ['        if (i == a.length) return 0;\n', ''],
    out: '12',
    why: 'Every recursion needs a base case. When i reaches the length there is nothing left to add, so return 0 instead of reading a[i].',
    hints: ['When should the recursion stop?', 'a[3] does not exist.', 'Return 0 when i == a.length.'],
    diag: ['return a[i] + sum', 'r', 'Exception in thread "main" java.lang.ArrayIndexOutOfBoundsException: Index 3 out of bounds for length 3\n\tat SumRec.sum({loc})'],
    tags: ['recursion']
  }),
  java({
    id: 'java-x54', t: 'Anagram Check Sorts One Side', z: 'aa', d: 'E', cat: 'dsa',
    desc: '"listen" and "silent" are reported as not anagrams.',
    code: r`
import java.util.Arrays;

public class Anagram {
    static boolean isAnagram(String a, String b) {
        char[] x = a.toCharArray();
        char[] y = b.toCharArray();
        Arrays.sort(x);
        Arrays.sort(y);
        return Arrays.equals(x, y);
    }

    public static void main(String[] args) {
        System.out.println(isAnagram("listen", "silent"));
    }
}`,
    bug: ['        Arrays.sort(y);\n', ''],
    out: 'true',
    why: 'Two words are anagrams when their SORTED letters are equal. Sorting only one side compares sorted letters with the original order.',
    hints: ['Are both arrays sorted?', 'y keeps its original order.', 'Sort y too.'],
    diag: ['return Arrays.equals(x, y);', 'x', 'Expected output: true\nActual output:   false\nOnly x was sorted ({loc}).'],
    tags: ['sorting', 'strings']
  }),
  java({
    id: 'java-x55', t: 'Counting With get() + 1', z: 'aa', d: 'M', cat: 'dsa',
    desc: 'Counting letters throws NullPointerException on the first letter.',
    code: r`
import java.util.HashMap;
import java.util.Map;

public class Freq {
    public static void main(String[] args) {
        Map<Character, Integer> counts = new HashMap<>();
        for (char c : "hello".toCharArray()) {
            counts.put(c, counts.getOrDefault(c, 0) + 1);
        }
        System.out.println(counts.get('l'));
    }
}`,
    bug: ['counts.getOrDefault(c, 0) + 1', 'counts.get(c) + 1'],
    out: '2',
    why: 'For a key that is not in the map yet, `get` returns null, and unboxing null for `+ 1` throws. `getOrDefault(c, 0)` (or `merge`) starts the count at 0.',
    hints: ['What does get return for a new key?', 'null + 1 unboxes null.', 'Use getOrDefault(c, 0).'],
    diag: ['counts.get(c) + 1', 'r', 'Exception in thread "main" java.lang.NullPointerException: Cannot invoke "java.lang.Integer.intValue()" because the return value of "java.util.Map.get(Object)" is null\n\tat Freq.main({loc})'],
    tags: ['hashmap', 'counting']
  }),
  java({
    id: 'java-x56', t: 'Merge Forgets the Leftovers', z: 'aa', d: 'M', cat: 'dsa',
    desc: 'Merging [1, 5] and [2, 3, 8] ends with a 0 instead of 8.',
    code: r`
import java.util.Arrays;

public class Merge {
    static int[] merge(int[] a, int[] b) {
        int[] out = new int[a.length + b.length];
        int i = 0, j = 0, k = 0;
        while (i < a.length && j < b.length) out[k++] = a[i] <= b[j] ? a[i++] : b[j++];
        while (i < a.length) out[k++] = a[i++];
        while (j < b.length) out[k++] = b[j++];
        return out;
    }

    public static void main(String[] args) {
        System.out.println(Arrays.toString(merge(new int[]{1, 5}, new int[]{2, 3, 8})));
    }
}`,
    bug: ['        while (j < b.length) out[k++] = b[j++];\n', ''],
    out: '[1, 2, 3, 5, 8]',
    why: 'The main loop stops when either array runs out; the rest of the other array must be copied afterwards. Here b still holds 8.',
    hints: ['Which array runs out first?', '8 is never copied.', 'Copy what is left of b.'],
    diag: ['while (i < a.length) out[k++]', 'x', 'Expected output: [1, 2, 3, 5, 8]\nActual output:   [1, 2, 3, 5, 0]\nThe remaining elements of b are never copied.'],
    tags: ['merge', 'arrays']
  }),
  java({
    id: 'java-x57', t: 'Transpose That Swaps Back', z: 'aa', d: 'M', cat: 'dsa',
    desc: 'Transposing a 2x2 matrix leaves it unchanged.',
    code: r`
import java.util.Arrays;

public class Transpose {
    public static void main(String[] args) {
        int[][] m = {{1, 2}, {3, 4}};
        for (int i = 0; i < m.length; i++) {
            for (int j = i + 1; j < m.length; j++) {
                int t = m[i][j];
                m[i][j] = m[j][i];
                m[j][i] = t;
            }
        }
        System.out.println(Arrays.deepToString(m));
    }
}`,
    bug: ['int j = i + 1;', 'int j = 0;'],
    out: '[[1, 3], [2, 4]]',
    why: 'An in-place transpose swaps each pair across the diagonal once. Looping j over the whole row swaps (i, j) and later (j, i) again, undoing the first swap. Only visit j > i.',
    hints: ['How many times is m[0][1] swapped?', 'The second swap undoes the first.', 'Start j at i + 1.'],
    diag: ['int j = 0;', 'x', 'Expected output: [[1, 3], [2, 4]]\nActual output:   [[1, 2], [3, 4]]\nEvery pair is swapped twice ({loc}).'],
    tags: ['matrix']
  }),
  java({
    id: 'java-x58', t: 'Rotate Past the Length', z: 'aa', d: 'M', cat: 'dsa',
    desc: 'Rotating a 3-element array by 4 throws.',
    code: r`
import java.util.Arrays;

public class Rotate {
    static int[] rotate(int[] a, int k) {
        int n = a.length;
        k = k % n;
        int[] out = new int[n];
        System.arraycopy(a, n - k, out, 0, k);
        System.arraycopy(a, 0, out, k, n - k);
        return out;
    }

    public static void main(String[] args) {
        System.out.println(Arrays.toString(rotate(new int[]{1, 2, 3}, 4)));
    }
}`,
    bug: ['        k = k % n;\n', ''],
    out: '[3, 1, 2]',
    why: 'Rotating by n is the same as not rotating, so only k % n matters. Without the reduction, n - k is negative and arraycopy rejects it.',
    hints: ['What is n - k when k is 4?', 'Rotating by 3 changes nothing.', 'Reduce k with k % n.'],
    diag: ['System.arraycopy(a, n - k', 'r', 'Exception in thread "main" java.lang.ArrayIndexOutOfBoundsException: arraycopy: source index -1 out of bounds for int[3]\n\tat Rotate.rotate({loc})'],
    tags: ['arrays', 'rotation']
  }),
  java({
    id: 'java-x59', t: 'Partition Forgets the Pivot', z: 'aa', d: 'H', cat: 'dsa',
    desc: 'Quicksort leaves [5, 2, 8, 1, 9, 3] as [2, 1, 8, 5, 9, 3].',
    code: r`
import java.util.Arrays;

public class Quick {
    static void sort(int[] a, int lo, int hi) {
        if (lo >= hi) return;
        int p = partition(a, lo, hi);
        sort(a, lo, p - 1);
        sort(a, p + 1, hi);
    }

    static int partition(int[] a, int lo, int hi) {
        int pivot = a[hi];
        int i = lo;
        for (int j = lo; j < hi; j++) {
            if (a[j] < pivot) {
                swap(a, i, j);
                i++;
            }
        }
        swap(a, i, hi);
        return i;
    }

    static void swap(int[] a, int i, int j) {
        int t = a[i];
        a[i] = a[j];
        a[j] = t;
    }

    public static void main(String[] args) {
        int[] a = {5, 2, 8, 1, 9, 3};
        sort(a, 0, a.length - 1);
        System.out.println(Arrays.toString(a));
    }
}`,
    bug: ['        swap(a, i, hi);\n        return i;', '        return i;'],
    out: '[1, 2, 3, 5, 8, 9]',
    why: 'Lomuto partition must finish by moving the pivot from a[hi] into slot i, its final position. Without that swap, index i does not hold the pivot, and the recursion splits around the wrong element.',
    hints: ['Where is the pivot when partition returns?', 'It is still at a[hi].', 'Swap a[i] and a[hi] before returning.'],
    diag: ['        return i;', 'x', 'Expected output: [1, 2, 3, 5, 8, 9]\nActual output:   [2, 1, 8, 5, 9, 3]\nThe pivot never moves into position i ({loc}).'],
    tags: ['quicksort', 'sorting']
  }),
  java({
    id: 'java-x60', t: 'Bracket Check Ignores Leftovers', z: 'aa', d: 'M', cat: 'dsa',
    desc: '"(()" is reported as balanced.',
    code: r`
import java.util.ArrayDeque;
import java.util.Deque;

public class Brackets {
    static boolean balanced(String s) {
        Deque<Character> stack = new ArrayDeque<>();
        for (char c : s.toCharArray()) {
            if (c == '(') stack.push(c);
            else if (c == ')') {
                if (stack.isEmpty()) return false;
                stack.pop();
            }
        }
        return stack.isEmpty();
    }

    public static void main(String[] args) {
        System.out.println(balanced("(()") + " " + balanced("(())"));
    }
}`,
    bug: ['        return stack.isEmpty();', '        return true;'],
    out: 'false true',
    why: 'Reaching the end without an unmatched ")" is not enough: any "(" still on the stack was never closed. The string is balanced only if the stack is empty at the end.',
    hints: ['What is left on the stack for "(()"?', 'One "(" was never closed.', 'Return stack.isEmpty().'],
    diag: ['        return true;', 'x', 'Expected output: false true\nActual output:   true true\nUnclosed brackets are left on the stack ({loc}).'],
    tags: ['stack']
  }),
  java({
    id: 'java-x61', t: 'Flood Fill Off the Grid', z: 'aa', d: 'M', cat: 'dsa',
    desc: 'Flood-filling from the top-left corner throws ArrayIndexOutOfBoundsException.',
    code: r`
public class Flood {
    static int fill(int[][] g, int r, int c) {
        if (r < 0 || c < 0 || r >= g.length || c >= g[0].length) return 0;
        if (g[r][c] != 1) return 0;
        g[r][c] = 2;
        return 1 + fill(g, r + 1, c) + fill(g, r - 1, c) + fill(g, r, c + 1) + fill(g, r, c - 1);
    }

    public static void main(String[] args) {
        int[][] g = {{1, 1, 0}, {0, 1, 0}, {0, 1, 1}};
        System.out.println(fill(g, 0, 0));
    }
}`,
    bug: ['        if (r < 0 || c < 0 || r >= g.length || c >= g[0].length) return 0;\n', ''],
    out: '5',
    why: 'The fill tries all four neighbours, including ones outside the grid (row -1 from the top row). Check the bounds before reading g[r][c].',
    hints: ['What is r for the upward neighbour of row 0?', 'g[-1] does not exist.', 'Return 0 for out-of-range cells.'],
    diag: ['if (g[r][c] != 1)', 'r', 'Exception in thread "main" java.lang.ArrayIndexOutOfBoundsException: Index -1 out of bounds for length 3\n\tat Flood.fill({loc})'],
    tags: ['flood-fill', 'recursion']
  }),
  java({
    id: 'java-x62', t: 'Sieve One Slot Short', z: 'aa', d: 'M', cat: 'dsa',
    desc: 'Counting primes up to 13 throws when it reaches 13.',
    code: r`
public class Primes {
    public static void main(String[] args) {
        int n = 13;
        boolean[] composite = new boolean[n + 1];
        int count = 0;
        for (int i = 2; i <= n; i++) {
            if (composite[i]) continue;
            count++;
            for (int j = i * i; j <= n; j += i) composite[j] = true;
        }
        System.out.println(count);
    }
}`,
    bug: ['new boolean[n + 1]', 'new boolean[n]'],
    out: '6',
    why: 'The sieve indexes 0 to n inclusive, which is n + 1 slots. With n slots, composite[13] does not exist.',
    hints: ['What is the largest index used?', 'Indexes 0..n need n + 1 slots.', 'Allocate n + 1.'],
    diag: ['if (composite[i]) continue;', 'r', 'Exception in thread "main" java.lang.ArrayIndexOutOfBoundsException: Index 13 out of bounds for length 13\n\tat Primes.main({loc})'],
    tags: ['sieve', 'off-by-one']
  }),
  java({
    id: 'java-x63', t: 'Reversing a List Loses the Rest', z: 'aa', d: 'H', cat: 'dsa',
    desc: 'Reversing 1 -> 2 -> 3 returns a list that only contains 1.',
    code: r`
public class Reverse {
    static class Node {
        int val;
        Node next;
        Node(int val, Node next) { this.val = val; this.next = next; }
    }

    static Node reverse(Node head) {
        Node prev = null, cur = head;
        while (cur != null) {
            Node next = cur.next;
            cur.next = prev;
            prev = cur;
            cur = next;
        }
        return prev;
    }

    public static void main(String[] args) {
        Node list = new Node(1, new Node(2, new Node(3, null)));
        StringBuilder sb = new StringBuilder();
        for (Node n = reverse(list); n != null; n = n.next) sb.append(n.val).append(' ');
        System.out.println(sb.toString().trim());
    }
}`,
    bug: ['            Node next = cur.next;\n            cur.next = prev;\n            prev = cur;\n            cur = next;', '            cur.next = prev;\n            prev = cur;\n            cur = cur.next;'],
    out: '3 2 1',
    why: 'Once `cur.next` is pointed back at prev, the link to the rest of the list is gone, so `cur = cur.next` walks backwards (to null). Save the next node before relinking.',
    hints: ['What is cur.next right after cur.next = prev?', 'The forward link was overwritten.', 'Store cur.next in a variable first.'],
    diag: ['cur = cur.next;', 'x', 'Expected output: 3 2 1\nActual output:   1\ncur.next was already redirected to prev ({loc}).'],
    tags: ['linked-list']
  }),
  java({
    id: 'java-x64', t: 'Memo That Is Never Written', z: 'aa', d: 'H', cat: 'dsa',
    desc: '`fib(80)` never finishes: the memo is read but never filled.',
    code: r`
import java.util.HashMap;
import java.util.Map;

public class Fib {
    static final Map<Integer, Long> memo = new HashMap<>();

    static long fib(int n) {
        if (n <= 1) return n;
        if (memo.containsKey(n)) return memo.get(n);
        long value = fib(n - 1) + fib(n - 2);
        memo.put(n, value);
        return value;
    }

    public static void main(String[] args) {
        System.out.println(fib(80));
    }
}`,
    bug: ['        memo.put(n, value);\n', ''],
    out: '23416728348467685',
    why: 'Memoisation only helps if results are stored. Without `memo.put`, every call recomputes both subtrees and the running time is exponential.',
    hints: ['Does anything ever go into memo?', 'containsKey is always false.', 'Store each result before returning it.'],
    diag: ['long value = fib(n - 1)', 'x', 'Timeout: fib(80) did not finish in 10 s.\nThe memo is never written, so every value is recomputed ({loc}).'],
    tags: ['memoization', 'dp']
  }),

  // ======================= Kernel Fortress =======================
  java({
    id: 'java-x65', t: 'Shared HashMap Counter', z: 'kf', d: 'H', cat: 'concurrency',
    desc: 'Two voting threads each cast 10000 votes, but the total is lower.',
    code: r`
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

public class Votes {
    public static void main(String[] args) throws InterruptedException {
        Map<String, Integer> votes = new ConcurrentHashMap<>();
        Runnable voter = () -> {
            for (int i = 0; i < 10000; i++) votes.merge("yes", 1, Integer::sum);
        };
        Thread a = new Thread(voter), b = new Thread(voter);
        a.start();
        b.start();
        a.join();
        b.join();
        System.out.println(votes.get("yes"));
    }
}`,
    bug: [['new ConcurrentHashMap<>()', 'new HashMap<>()'], ['votes.merge("yes", 1, Integer::sum)', 'votes.put("yes", votes.getOrDefault("yes", 0) + 1)']],
    out: '20000',
    why: 'HashMap is not thread-safe, and read-then-put is not atomic even on a safe map: two threads read the same count and both write count + 1. ConcurrentHashMap.merge performs the update atomically.',
    hints: ['Can both threads read the same old count?', 'get then put is two steps.', 'Use ConcurrentHashMap.merge.'],
    diag: ['votes.put("yes"', 'x', 'Run 1: 13377\nRun 2: 15102\nExpected 20000: concurrent read-modify-write loses votes ({loc}).'],
    tags: ['threads', 'concurrenthashmap']
  }),
  java({
    id: 'java-x66', t: 'wait() Without the Monitor', z: 'kf', d: 'H', cat: 'concurrency',
    desc: 'Receiving a message throws IllegalMonitorStateException.',
    code: r`
public class Mailbox {
    private String message;

    synchronized void send(String m) {
        message = m;
        notifyAll();
    }

    synchronized String receive() throws InterruptedException {
        while (message == null) wait();
        return message;
    }

    public static void main(String[] args) throws InterruptedException {
        Mailbox box = new Mailbox();
        new Thread(() -> box.send("hello")).start();
        System.out.println(box.receive());
    }
}`,
    bug: ['    synchronized String receive()', '    String receive()'],
    out: 'hello',
    why: '`wait()` releases the object\'s monitor, so the caller must hold it; otherwise Java throws IllegalMonitorStateException. Reading `message` without the lock is also a data race. Make receive synchronized.',
    hints: ['Which lock does wait() release?', 'The caller must own the monitor.', 'Declare receive synchronized.'],
    diag: ['while (message == null) wait();', 'r', 'Exception in thread "main" java.lang.IllegalMonitorStateException: current thread is not owner\n\tat java.base/java.lang.Object.wait(Native Method)\n\tat Mailbox.receive({loc})'],
    tags: ['wait-notify', 'monitors']
  }),
  java({
    id: 'java-x67', t: 'Executor That Never Shuts Down', z: 'kf', d: 'H', cat: 'concurrency',
    desc: 'The program prints 42 but never exits.',
    code: r`
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

public class Jobs {
    public static void main(String[] args) throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(2);
        Future<Integer> result = pool.submit(() -> 6 * 7);
        System.out.println(result.get());
        pool.shutdown();
    }
}`,
    bug: ['        pool.shutdown();\n', ''],
    out: '42',
    why: 'A fixed thread pool keeps its non-daemon worker threads alive waiting for more tasks, and the JVM does not exit while they run. Call shutdown() when no more tasks will be submitted.',
    hints: ['Which threads are still alive after main returns?', 'Pool workers are not daemon threads.', 'Call pool.shutdown().'],
    diag: ['System.out.println(result.get());', 'x', 'Prints 42, then the JVM never exits: the pool workers keep waiting for tasks ({loc}).'],
    tags: ['executor', 'threads']
  }),
  java({
    id: 'java-x68', t: 'Stop Flag the Worker Never Sees', z: 'kf', d: 'H', cat: 'concurrency',
    desc: 'Setting `running = false` does not stop the worker thread.',
    code: r`
public class Worker {
    private static volatile boolean running = true;

    public static void main(String[] args) throws InterruptedException {
        Thread t = new Thread(() -> {
            long spins = 0;
            while (running) spins++;
            System.out.println("stopped");
        });
        t.start();
        Thread.sleep(100);
        running = false;
        t.join();
    }
}`,
    bug: ['private static volatile boolean running', 'private static boolean running'],
    out: 'stopped',
    why: 'Without `volatile` (or a lock) there is no guarantee one thread ever sees another\'s write: the JIT may read `running` once and loop forever. `volatile` makes every read see the latest write.',
    hints: ['Is the write in main guaranteed to be visible?', 'The JIT may hoist the read out of the loop.', 'Declare running volatile.'],
    diag: ['while (running) spins++;', 'x', 'Timeout: the worker never prints "stopped"; the JIT hoisted the read of running out of the loop ({loc}).'],
    tags: ['volatile', 'visibility']
  })
];
