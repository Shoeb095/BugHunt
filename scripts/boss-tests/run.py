"""Runs one boss harness against a solution.py and prints the list of failing test numbers as JSON.

usage: python -I run.py <directory containing solution.py> <harness file>
Harness files define TESTS = [test_1, test_2, ...]; test N exercises patch N of the boss (patches are listed in
source order). Each test receives the imported solution module and fails by raising.
"""
import importlib.util
import json
import sys
import warnings

warnings.simplefilter("ignore")
sys.setrecursionlimit(400)

solution_dir, harness_path = sys.argv[1], sys.argv[2]
sys.path.insert(0, solution_dir)
import solution  # noqa: E402

spec = importlib.util.spec_from_file_location("harness", harness_path)
harness = importlib.util.module_from_spec(spec)
spec.loader.exec_module(harness)

failed = []
for number, test in enumerate(harness.TESTS, start=1):
    try:
        test(solution)
    except BaseException:  # a crash (including RecursionError) counts as a failing test
        failed.append(number)
print(json.dumps(failed))
