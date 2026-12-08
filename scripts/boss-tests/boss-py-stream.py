def t1(s):
    assert list(s.chunked([1, 2, 3, 4, 5, 6, 7], 3)) == [[1, 2, 3], [4, 5, 6], [7]]

def t2(s):
    items = ["delta", "alpha", "delta", "charlie", "bravo", "alpha", "echo", "foxtrot", "golf"]
    assert s.dedupe_keep_order(items) == ["delta", "alpha", "charlie", "bravo", "echo", "foxtrot", "golf"]

def t3(s):
    assert s.safe_int("12") == 12
    assert s.safe_int("x", 7) == 7
    assert s.safe_int(None, -1) == -1

def t4(s):
    data = [3, 1, 2]
    assert s.median(data) == 2
    assert data == [3, 1, 2]

def t5(s):
    assert s.median([1, 2, 3, 4]) == 2.5

def t6(s):
    assert s.word_counts("The cat. the dog!") == {"the": 2, "cat": 1, "dog": 1}

def t7(s):
    assert s.rotate([1, 2, 3, 4, 5], 7) == [4, 5, 1, 2, 3]
    assert s.rotate([1, 2, 3], 0) == [1, 2, 3]
    assert s.rotate([], 3) == []

def t8(s):
    assert s.flatten([1, [2, [3, 4]], 5]) == [1, 2, 3, 4, 5]
    assert s.flatten([(1, 2), [3]]) == [1, 2, 3]

def t9(s):
    tick = s.make_counter()
    assert tick() == 1 and tick() == 2
    assert s.make_counter(10)() == 11

TESTS = [t1, t2, t3, t4, t5, t6, t7, t8, t9]
