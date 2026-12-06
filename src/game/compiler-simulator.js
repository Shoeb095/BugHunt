// compiler-simulator.js — Safe Client-Side Virtual Compiler & Runtime Engine for HUNT (C, C++, Java, Python)

import { verifySubmission, tokenize } from './verifier.js';

const MAX_CODE_PAYLOAD_BYTES = 64 * 1024; // 64 KB maximum payload limit to prevent client DoS / memory exhaustion

/**
 * Canonical token form of a program (comments and whitespace removed, strings and
 * preprocessor lines preserved). Kept for backwards compatibility with older callers.
 */
export function normalizeCode(code, language = 'c') {
  if (!code || typeof code !== 'string') return '';
  if (code.length > MAX_CODE_PAYLOAD_BYTES) return '';
  return tokenize(code, language).tokens.join(' ');
}

/**
 * True when userCode is a valid fix for the challenge (see verifier.js for the rules).
 * Accepts either a challenge object or, for legacy callers, a reference solution string.
 */
export function compareCode(userCode, challengeOrCorrectCode, language = 'c') {
  if (!userCode || !challengeOrCorrectCode) return false;
  const challenge = typeof challengeOrCorrectCode === 'string'
    ? { language, buggyCode: '', correctCode: challengeOrCorrectCode }
    : challengeOrCorrectCode;
  return verifySubmission(challenge, userCode).passed;
}

/**
 * Executes a simulated compilation & run of user code against a challenge
 * Returns structured result: { success, exitCode, stdout, stderr, diagnostics, runtimeMs }
 */
export function simulateExecution(userCode, challenge) {
  const rawLang = (challenge && challenge.language ? challenge.language : 'c').toLowerCase();
  const lang = rawLang === 'c++' ? 'cpp' : rawLang;
  const startTime = performance.now();

  if (typeof userCode !== 'string') {
    return {
      success: false,
      exitCode: 1,
      stdout: '',
      stderr: 'compiler error: invalid source buffer type',
      diagnostics: ['Input must be a valid string.'],
      runtimeMs: 0
    };
  }

  if (userCode.length > MAX_CODE_PAYLOAD_BYTES) {
    return {
      success: false,
      exitCode: 1,
      stdout: '',
      stderr: `[HUNT Security Sandbox]: Payload rejected. Source buffer size (${userCode.length} bytes) exceeds maximum allowable limit (${MAX_CODE_PAYLOAD_BYTES} bytes).`,
      diagnostics: ['Buffer size limit exceeded. Submissions must be 64KB or smaller.'],
      runtimeMs: 0
    };
  }
  
  if (!userCode.trim()) {
    let emptyStderr = '';
    if (lang === 'c') emptyStderr = 'gcc: fatal error: no input files\ncompilation terminated.';
    else if (lang === 'cpp') emptyStderr = 'clang++: fatal error: no input files\ncompilation terminated.';
    else if (lang === 'java') emptyStderr = 'error: no source files provided to javac';
    else emptyStderr = 'python: error: empty script';

    return {
      success: false,
      exitCode: 1,
      stdout: '',
      stderr: emptyStderr,
      diagnostics: ['Empty code cannot be compiled or executed.'],
      runtimeMs: 0
    };
  }

  const isFixed = challenge && challenge.correctCode ? verifySubmission(challenge, userCode).passed : false;

  // SUCCESS CASE: Fixed according to challenge solution
  if (isFixed) {
    const elapsed = Math.round(performance.now() - startTime + Math.floor(Math.random() * 8 + 14));
    const outputText = challenge.expectedOutput !== undefined && challenge.expectedOutput !== ''
      ? challenge.expectedOutput 
      : 'Program executed cleanly with zero defects.';
    
    let simulatedBanner = '';
    if (lang === 'c') {
      simulatedBanner = `[HUNT Virtual GCC 13.2.0 - Target: x86_64-elf]\n` +
        `✓ Compilation successful: main.c -> a.out (0 errors, 0 warnings)\n` +
        `----------------------------------------\n` +
        `${outputText}\n` +
        `----------------------------------------\n` +
        `Program exited with code 0 (runtime: ${elapsed}ms)`;
    } else if (lang === 'cpp') {
      simulatedBanner = `[HUNT Virtual Clang / G++ 17.0.1 - Target: x86_64-pc-linux-gnu]\n` +
        `✓ Compilation successful: solution.cpp -> ./solution (0 errors, 0 warnings)\n` +
        `----------------------------------------\n` +
        `${outputText}\n` +
        `----------------------------------------\n` +
        `Process terminated with return code 0 (runtime: ${elapsed}ms)`;
    } else if (lang === 'java') {
      simulatedBanner = `[HUNT Virtual OpenJDK 21.0.2 - javac & JVM HotSpot]\n` +
        `✓ javac compiled 1 source file without warnings\n` +
        `✓ Running JVM: java Solution\n` +
        `----------------------------------------\n` +
        `${outputText}\n` +
        `----------------------------------------\n` +
        `BUILD SUCCESSFUL (Total time: ${elapsed}ms)`;
    } else {
      simulatedBanner = `[HUNT Python 3.12 Virtual Runtime]\n` +
        `----------------------------------------\n` +
        `${outputText}\n` +
        `----------------------------------------\n` +
        `Process finished with exit code 0 (runtime: ${elapsed}ms)`;
    }

    return {
      success: true,
      exitCode: 0,
      stdout: simulatedBanner,
      stderr: '',
      diagnostics: [],
      runtimeMs: elapsed
    };
  }

  // FAILURE CASE: authored per-challenge diagnostics win over the generic heuristics below
  if (challenge && typeof challenge.diagnostic === 'string' && challenge.diagnostic.trim()) {
    const banner = lang === 'c' ? '[HUNT Virtual GCC 13.2.0 - Target: x86_64-elf]'
      : lang === 'cpp' ? '[HUNT Virtual Clang / G++ 17.0.1 - Target: x86_64-pc-linux-gnu]'
      : lang === 'java' ? '[HUNT Virtual OpenJDK 21.0.2 - javac & JVM HotSpot]'
      : '[HUNT Python 3.12 Virtual Runtime]';
    const verdict = verifySubmission(challenge, userCode);
    return {
      success: false,
      exitCode: 1,
      stdout: '',
      stderr: banner + '\n' + challenge.diagnostic.trim() + (verdict.summary ? '\n\nverifier: ' + verdict.summary : ''),
      diagnostics: [challenge.diagnostic.trim().split('\n')[0]],
      runtimeMs: Math.round(performance.now() - startTime + 12)
    };
  }

  // FAILURE CASE: Compile & runtime diagnostic simulation
  const diagnostics = [];
  let simulatedStderr = '';
  const lines = userCode.split('\n');

  if (lang === 'c') {
    // Check 1: Missing semicolon
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if ((line.startsWith('printf(') || line.startsWith('int ') || line.startsWith('float ') || line.startsWith('return ') || line.includes('sum =') || line.includes('total =')) && !line.endsWith(';') && !line.endsWith('{') && !line.endsWith('}')) {
        diagnostics.push(`Line ${i + 1}: expected ';' at end of statement`);
        simulatedStderr += `main.c:${i + 1}:${lines[i].length + 1}: error: expected ';' before end of line\n` +
          `  ${i + 1} | ${lines[i]}\n` +
          `    | ${' '.repeat(Math.max(1, lines[i].length))}^\n` +
          `    | ${' '.repeat(Math.max(1, lines[i].length))};\n`;
      }
    }

    // Check 2: Single '=' inside if condition
    const ifAssignmentMatch = userCode.match(/if\s*\(\s*([a-zA-Z_]\w*)\s*=\s*(\d+|"[^"]*")\s*\)/);
    if (ifAssignmentMatch) {
      diagnostics.push(`Condition uses assignment '=' instead of equality '=='`);
      simulatedStderr += `main.c: warning: suggest parentheses around assignment used as truth value [-Wparentheses]\n` +
        `  -> Logic Warning: Value ${ifAssignmentMatch[2]} is assigned to variable '${ifAssignmentMatch[1]}' inside conditional.\n`;
    }

    // Check 3: Format specifier mismatch
    if (userCode.includes('float') && userCode.includes('printf(') && userCode.includes('%d')) {
      diagnostics.push(`Format specifier mismatch: %d expects int, but argument is float`);
      simulatedStderr += `main.c: warning: format '%d' expects argument of type 'int', but argument has type 'double' [-Wformat=]\n`;
    }
    if (userCode.includes('int sum') && userCode.includes('%f')) {
      diagnostics.push(`Format specifier mismatch: %f expects float/double, but sum is int`);
      simulatedStderr += `main.c: warning: format '%f' expects argument of type 'double', but argument has type 'int' [-Wformat=]\n`;
    }

    // Check 4: Missing return
    if (userCode.includes('int main') && !userCode.includes('return')) {
      diagnostics.push(`Control reaches end of non-void function without return statement`);
      simulatedStderr += `main.c: warning: control reaches end of non-void function [-Wreturn-type]\n`;
    }

    // Check 5: Fork parent/child check
    if (userCode.includes('pid > 0') && userCode.includes('I am child')) {
      diagnostics.push(`Logic Error: fork() returns 0 to the child process, but code tests for > 0`);
      simulatedStderr += `main.c: logic failure: child process logic assigned to parent branch (pid > 0 is parent).\n`;
    }

    // Check 6: Spinlock atomics
    if (userCode.includes('lock->locked == 1') && !userCode.includes('__sync')) {
      diagnostics.push(`Concurrency Defect: Spinlock check is non-atomic; susceptible to TOCTOU race`);
      simulatedStderr += `main.c: concurrency warning: non-atomic read of volatile variable creates race window.\n`;
    }

    if (!simulatedStderr) {
      simulatedStderr = `main.c: error: output verification failed against mission test cases.\n` +
        `Review the bug description and verify statement logic.\n`;
      diagnostics.push('Output verification failed against mission test cases.');
    }

    const elapsed = Math.round(performance.now() - startTime + 15);
    return {
      success: false,
      exitCode: 1,
      stdout: '',
      stderr: `[HUNT Virtual GCC 13.2.0 - Target: x86_64-elf]\n` + simulatedStderr + `\nCompilation failed with exit code 1.`,
      diagnostics,
      runtimeMs: elapsed
    };

  } else if (lang === 'cpp') {
    // C++ SIMULATION
    // Check 1: Missing std::cout or std::endl
    if (userCode.includes('cout <<') && !userCode.includes('std::cout') && !userCode.includes('using namespace std')) {
      diagnostics.push(`error: 'cout' was not declared in this scope; did you mean 'std::cout'?`);
      simulatedStderr += `solution.cpp:4:5: error: 'cout' was not declared in this scope; did you mean 'std::cout'?\n` +
        `    4 |     cout << "Hello, C++ Hunter!" << std::endl;\n` +
        `      |     ^~~~\n` +
        `      |     std::cout\n` +
        `/usr/include/c++/13/iostream:61:18: note: 'std::cout' is declared here\n`;
    }

    // Check 2: Pass by value vector
    if (userCode.includes('vector<int> scores') && !userCode.includes('&scores') && !userCode.includes('& scores')) {
      diagnostics.push(`warning: parameter 'scores' passed by value; modifications will not persist`);
      simulatedStderr += `solution.cpp:3:39: warning: parameter 'scores' passed by value; changes inside append_bonus will not mutate the caller's vector [-Wunused-value]\n` +
        `  -> Suggestion: Use reference 'std::vector<int> &scores' to mutate caller vector.\n`;
    }

    // Check 3: Scalar delete with new[]
    if (userCode.includes('new int[') && userCode.includes('delete arr') && !userCode.includes('delete[] arr')) {
      diagnostics.push(`error: 'delete' used to free array allocated with 'new[]'; invokes undefined behavior`);
      simulatedStderr += `solution.cpp:3:5: warning: 'delete' applied to array type 'int[]'; did you mean 'delete[]'? [-Wmismatched-new-delete]\n` +
        `    3 |     delete arr;\n` +
        `      |     ^~~~~~~~~~\n` +
        `      |     delete[] arr;\n`;
    }

    // Check 4: Base destructor not virtual
    if (userCode.includes('class Base') && userCode.includes('~Base()') && !userCode.includes('virtual ~Base()')) {
      diagnostics.push(`warning: deleting object of polymorphic class 'Base' which has non-virtual destructor`);
      simulatedStderr += `solution.cpp:3:5: warning: destructor in polymorphic class 'Base' should be virtual [-Wnon-virtual-dtor]\n` +
        `    3 |     ~Base() {}\n` +
        `      |     ^~~~~~~\n` +
        `      |     virtual ~Base() {}\n`;
    }

    // Check 5: vector erase iterator invalidation
    if (userCode.includes('v.erase(it)') && !userCode.includes('it = v.erase(it)')) {
      diagnostics.push(`runtime error: iterator invalidated after 'v.erase(it)'; loop condition will segfault`);
      simulatedStderr += `solution.cpp: runtime error: vector iterator invalidation during erase traversal\n` +
        `  -> In C++, vector::erase() returns the next valid iterator: 'it = v.erase(it);'\n`;
    }

    // Check 6: shared_ptr cycle
    if (userCode.includes('std::shared_ptr<Node> prev') && userCode.includes('std::shared_ptr<Node> next')) {
      diagnostics.push(`memory leak: circular reference between 'next' and 'prev' prevents object destruction`);
      simulatedStderr += `solution.cpp: memory diagnostics: cyclic shared_ptr detected; reference count cannot reach 0.\n` +
        `  -> Suggestion: use 'std::weak_ptr<Node> prev;' to break reference cycle.\n`;
    }

    if (!simulatedStderr) {
      simulatedStderr = `solution.cpp: error: output verification failed against mission test cases.\n` +
        `Verify C++ type safety, references, and pointer lifetimes.\n`;
      diagnostics.push('Output verification failed against C++ mission criteria.');
    }

    const elapsed = Math.round(performance.now() - startTime + 18);
    return {
      success: false,
      exitCode: 1,
      stdout: '',
      stderr: `[HUNT Virtual Clang / G++ 17.0.1 - Target: x86_64-pc-linux-gnu]\n` + simulatedStderr + `\nCompilation failed with exit code 1.`,
      diagnostics,
      runtimeMs: elapsed
    };

  } else if (lang === 'java') {
    // JAVA SIMULATION
    // Check 1: String comparison with ==
    if (userCode.includes('input == "') || userCode.includes('== "HUNTER_KEY"')) {
      diagnostics.push(`warning: comparing Strings with '==' checks memory addresses, not string value`);
      simulatedStderr += `Auth.java:3: warning: comparing Strings with '==' checks reference equality [-Wstring-compare]\n` +
        `        if (input == "HUNTER_KEY") {\n` +
        `            ^~~~~~~~~~~~~~~~~~~~~\n` +
        `  note: use String.equals(Object) instead: "HUNTER_KEY".equals(input)\n`;
    }

    // Check 2: Auto unboxing null
    if (userCode.includes('int bonus = baseBonus') && !userCode.includes('!= null')) {
      diagnostics.push(`NullPointerException: Attempt to unbox null 'Integer' wrapper into primitive 'int'`);
      simulatedStderr += `Exception in thread "main" java.lang.NullPointerException: Cannot invoke "java.lang.Integer.intValue()" because "baseBonus" is null\n` +
        `    at Calculator.addBonus(Calculator.java:3)\n` +
        `    at Calculator.main(Calculator.java:7)\n`;
    }

    // Check 3: ConcurrentModificationException in enhanced for-loop
    if (userCode.includes('for (String msg : messages)') && userCode.includes('messages.remove(')) {
      diagnostics.push(`ConcurrentModificationException: Collection modified during enhanced for-loop iteration`);
      simulatedStderr += `Exception in thread "main" java.util.ConcurrentModificationException\n` +
        `    at java.base/java.util.ArrayList$Itr.checkForComodification(ArrayList.java:1013)\n` +
        `    at java.base/java.util.ArrayList$Itr.next(ArrayList.java:967)\n` +
        `    at Cleaner.removeSpam(Cleaner.java:5)\n` +
        `  note: use messages.removeIf(msg -> msg.contains("spam")) or Iterator.remove()\n`;
    }

    // Check 4: Unclosed stream resource
    if (userCode.includes('BufferedReader br =') && !userCode.includes('try (') && !userCode.includes('try(')) {
      diagnostics.push(`ResourceLeak: 'BufferedReader' is never closed, causing OS file descriptor leak`);
      simulatedStderr += `Reader.java:4: warning: [try] resource 'br' should be managed with try-with-resources statement\n` +
        `        BufferedReader br = new BufferedReader(new FileReader(path));\n` +
        `        ^~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~\n`;
    }

    // Check 5: equals without hashCode
    if (userCode.includes('boolean equals(Object o)') && !userCode.includes('hashCode()')) {
      diagnostics.push(`warning: class overrides 'equals' but does not override 'hashCode'`);
      simulatedStderr += `Point.java:5: warning: class overrides 'equals' but does not override 'hashCode' [-Woverrides]\n` +
        `  note: equal objects must have equal hash codes to function in HashMaps & HashSets\n`;
    }

    // Check 6: Singleton non-volatile
    if (userCode.includes('private static ServiceRegistry instance;') && !userCode.includes('volatile')) {
      diagnostics.push(`Concurrency Warning: double-checked locking idiom is unsafe without 'volatile'`);
      simulatedStderr += `ServiceRegistry.java:2: warning: field 'instance' must be declared volatile in double-checked locking idiom to prevent memory reordering race conditions\n`;
    }

    if (!simulatedStderr) {
      simulatedStderr = `Solution.java: error: output verification failed against mission test cases.\n` +
        `Review JVM object semantics, reference equality, and exceptions.\n`;
      diagnostics.push('Output verification failed against Java mission criteria.');
    }

    const elapsed = Math.round(performance.now() - startTime + 20);
    return {
      success: false,
      exitCode: 1,
      stdout: '',
      stderr: `[HUNT Virtual OpenJDK 21.0.2 - javac & JVM HotSpot]\n` + simulatedStderr + `\nBUILD FAILED with exit code 1.`,
      diagnostics,
      runtimeMs: elapsed
    };

  } else {
    // PYTHON SIMULATION
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      // Missing colon in for/if/while/def
      if ((line.startsWith('for ') || line.startsWith('if ') || line.startsWith('while ') || line.startsWith('def ')) && !line.endsWith(':')) {
        diagnostics.push(`Line ${i + 1}: SyntaxError: expected ':'`);
        simulatedStderr += `  File "main.py", line ${i + 1}\n    ${line}\n    ${' '.repeat(Math.max(1, line.length))}^\nSyntaxError: expected ':'\n`;
      }
    }

    // String concat with integer
    if (userCode.match(/\+\s*[a-zA-Z_]\w*\s*\+/)) {
      if (userCode.includes('age = 20') || userCode.includes('int')) {
        diagnostics.push(`TypeError: can only concatenate str (not "int") to str`);
        simulatedStderr += `Traceback (most recent call last):\n  File "main.py", line 2, in <module>\nTypeError: can only concatenate str (not "int") to str\n`;
      }
    }

    // Two sum len(arr) out-of-bounds
    if (userCode.includes('r = len(arr)') && !userCode.includes('r = len(arr) - 1')) {
      diagnostics.push(`IndexError: list index out of range (r starts at len(arr))`);
      simulatedStderr += `Traceback (most recent call last):\n  File "main.py", line 4, in two_sum\n    s = arr[l] + arr[r]\nIndexError: list index out of range\n`;
    }

    // Mutable default argument memo={}
    if (userCode.includes('memo={}') && !userCode.includes('memo=None')) {
      diagnostics.push(`Logic Warning: Mutable default argument 'memo={}' retains state across unrelated calls`);
      simulatedStderr += `main.py: warning: default argument 'memo' is mutable; state persists across calls.\n`;
    }

    // Fallback Python error
    if (!simulatedStderr) {
      simulatedStderr = `AssertionError: Returned output did not match mission specification.\n`;
      diagnostics.push('Code executed, but output assertion failed.');
    }

    const elapsed = Math.round(performance.now() - startTime + 12);
    return {
      success: false,
      exitCode: 1,
      stdout: '',
      stderr: `[HUNT Python 3.12 Virtual Runtime]\n` + simulatedStderr,
      diagnostics,
      runtimeMs: elapsed
    };
  }
}

/**
 * Produces the required 5-part educational explanation for any challenge
 */
export function generateFivePointExplanation(challenge) {
  if (!challenge) {
    return {
      whatWasWrong: 'An unexpected error prevented the program from executing correctly.',
      whyItOccurred: 'The syntax or logic violated language runtime expectations.',
      conceptInvolved: 'Core Programming Semantics',
      correctSolution: 'Examine the corrected snippet to align syntax and types.',
      preventionTip: 'Read compiler diagnostics and trace execution line by line.'
    };
  }

  // If challenge has custom 5-part fields already, return them
  if (challenge.whatWasWrong && challenge.whyItOccurred) {
    return {
      whatWasWrong: challenge.whatWasWrong,
      whyItOccurred: challenge.whyItOccurred,
      conceptInvolved: challenge.conceptInvolved || challenge.category,
      correctSolution: challenge.correctSolution || challenge.correctCode,
      preventionTip: challenge.preventionTip || 'Test edge cases during development.'
    };
  }

  // Synthesize from existing explanation and tags
  const concept = challenge.tags ? challenge.tags.join(', ') : challenge.category || 'Syntax & Logic';
  const explanation = challenge.explanation || 'The bug prevented standard evaluation.';
  
  return {
    whatWasWrong: challenge.description || 'The code contained an improper syntax or logic pattern.',
    whyItOccurred: explanation,
    conceptInvolved: `${(challenge.language || 'c').toUpperCase()} · ${concept}`,
    correctSolution: challenge.correctCode || 'Inspect the solution snippet.',
    preventionTip: challenge.hints && challenge.hints.length > 0 
      ? challenge.hints[challenge.hints.length - 1] 
      : 'Always review compiler warnings and verify test cases.'
  };
}
