def t1(s):
    c = s.LRUCache(2)
    c.put("a", 1); c.put("b", 2); c.put("a", 9); c.put("c", 3)
    assert list(c.items) == ["a", "c"]

def t2(s):
    c = s.LRUCache(2)
    c.put("a", 1); c.put("b", 2); c.put("c", 3)
    assert list(c.items) == ["b", "c"]

def t3(s):
    c = s.LRUCache(2)
    c.put("a", 1)
    for _ in range(3):
        c.get("a")
    c.get("zzz")
    assert c.hit_rate() == 0.75

def t4(s):
    assert [m(10) for m in s.make_multipliers([2, 3, 4])] == [20, 30, 40]

def t5(s):
    s.add_tag("a")
    assert s.add_tag("b") == ["b"]

def t6(s):
    orders = [{"expires": e} for e in (1, 2, 3, 4, 10)]
    result = s.purge_expired(orders, 5)
    assert [o["expires"] for o in result] == [10]
    assert len(orders) == 5

def t7(s):
    cart = {"items": [1, 2]}
    clone = s.clone_cart(cart)
    clone["items"].append(3)
    assert cart["items"] == [1, 2]

def t8(s):
    status = "".join(["pa", "id"])
    assert s.is_paid(status) is True

def t9(s):
    assert s.summarize([]) == {"count": 0, "avg": 0.0}

TESTS = [t1, t2, t3, t4, t5, t6, t7, t8, t9]
