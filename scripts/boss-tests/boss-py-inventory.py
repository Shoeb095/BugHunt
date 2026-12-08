def t1(s):
    tags = ["x"]
    item = s.Item("a", 1, tags)
    tags.append("y")
    assert item.tags == ["x"]

def t2(s):
    inv = s.Inventory()
    inv.add(s.Item("rope", 5))
    inv.add(s.Item("rope", 5))
    assert list(inv.stock.values()) == [2]

def t3(s):
    a, b = s.Inventory(), s.Inventory()
    a.add(s.Item("lamp", 3))
    assert len(b.stock) == 0

def t4(s):
    try:
        s.Inventory().add(s.Item("a", 1), 0)
    except ValueError:
        return
    raise AssertionError("qty 0 must be rejected")

def t5(s):
    inv = s.Inventory()
    item = s.Item("a", 1)
    inv.add(item, 3)
    inv.remove(item, 3)

def t6(s):
    inv = s.Inventory()
    item = s.Item("a", 1)
    inv.add(item, 3)
    inv.remove(item, 3)
    assert inv.names() == []
    inv.add(item, 3)
    inv.remove(item, 1)
    assert inv.stock[item] == 2

def t7(s):
    inv = s.Inventory()
    for name in "abc":
        inv.add(s.Item(name, 0.1))
    assert inv.total_value() == 0.3

def t8(s):
    assert s.Inventory().cheapest() is None

def t9(s):
    inv = s.Inventory()
    inv.add(s.Item("a", 1), 1)
    inv.add(s.Item("b", 1), 2)
    inv.add(s.Item("c", 1), 5)
    low = s.low_stock(inv)
    assert len(low) == 2
    assert len([i for i in low]) == 2 and len([i for i in low]) == 2

TESTS = [t1, t2, t3, t4, t5, t6, t7, t8, t9]
