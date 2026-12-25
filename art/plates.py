import sys, os; sys.path.insert(0, os.path.dirname(__file__)); from kit import *
out, only = sys.argv[1], sys.argv[2:] 
# 100 px per unit wide at 1x: sprites are 360 units of the page across at most
sizes = [1.8, 1.65, 1.5, 1.35, 1.2, 1.05, .95]
for kind in ('rubber', 'iron', 'block'):
    for i, R in enumerate(sizes):
        n = f'{kind}-{i}'
        if only and n not in only: continue
        T = .62 if kind == 'block' else .46
        s = fresh(1120, 440, 3.7333, 64); plate(R, T, 'iron' if kind == 'iron' else 'rubber'); look(E, T/2); save(f'{out}/{n}.png')
