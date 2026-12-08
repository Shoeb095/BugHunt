def t1(s):
    assert s.parse_amount("1,250.75") == 1250.75

def t2(s):
    assert s.parse_amount("(42.50)") == -42.5

def t3(s):
    rows = s.read_ledger(["rent, 100, home", "food, 5, fun"])
    assert rows[0]["line"] == 1 and rows[1]["line"] == 2

def t4(s):
    rows = s.read_ledger(["   # note", "", "rent, 100, home"])
    assert len(rows) == 1 and rows[0]["name"] == "rent"

def t5(s):
    rows = [{"tag": "food", "amount": 10}, {"tag": "food", "amount": 5}]
    assert s.total_by_tag(rows) == {"food": 15}

def t6(s):
    assert s.percent_of(1, 3) == 33.3
    assert s.percent_of(5, 0) == 0.0

def t7(s):
    assert s.moving_average([1, 2, 3, 4], 2) == [1.5, 2.5, 3.5]

def t8(s):
    assert s.top_n({"a": 5, "b": 9, "c": 7}, 2) == ["b", "c"]

def t9(s):
    assert s.find_sorted([1, 3, 5], 9) == -1
    assert s.find_sorted([1, 3, 5], 5) == 2
    assert s.find_sorted([1, 3, 5], 1) == 0

TESTS = [t1, t2, t3, t4, t5, t6, t7, t8, t9]
