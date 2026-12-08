def t1(s):
    g = s.build_graph([("a", "b", 4)])
    assert g["b"] == [("a", 4)]

def t2(s):
    g = s.build_graph([("a", "b", 1), ("a", "c", 1), ("b", "d", 1)])
    assert s.bfs_order(g, "a") == ["a", "b", "c", "d"]

def t3(s):
    g = s.build_graph([("a", "b", 1), ("a", "c", 1), ("b", "d", 1), ("c", "e", 1)])
    assert s.bfs_order(g, "a") == ["a", "b", "c", "d", "e"]

def t4(s):
    g = s.build_graph([("a", "b", 1), ("b", "c", 1), ("c", "a", 1)])
    g["z"] = []
    assert s.has_path(g, "a", "z") is False
    assert s.has_path(g, "a", "c") is True

def t5(s):
    g = s.build_graph([("a", "b", 1), ("b", "c", 2), ("a", "c", 5)])
    assert s.dijkstra(g, "a") == {"a": 0, "b": 1, "c": 3}

def t6(s):
    g = s.build_graph([("a", "b", 1), ("b", "c", 2)])
    assert s.dijkstra(g, "a")["c"] == 3

def t7(s):
    g = s.build_graph([("a", "b", 1)])
    g["c"] = []
    assert s.components(g) == [["a", "b"], ["c"]]

def t8(s):
    dag = {"a": ["b", "c"], "b": ["d"], "c": ["d"], "d": []}
    assert s.count_paths(dag, "a", "d") == 2
    assert s.count_paths(dag, "a", "c") == 1

def t9(s):
    g = s.build_graph([("a", "b", 1), ("b", "c", 1)])
    assert s.shortest_hops(g, "a", "c") == 2
    assert s.shortest_hops(g, "a", "a") == 0
    assert s.shortest_hops(g, "a", "zzz") == -1

TESTS = [t1, t2, t3, t4, t5, t6, t7, t8, t9]
