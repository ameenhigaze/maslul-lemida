# מודל הפיקוד הפנאומטי, זהה למחולל ב-pneu/control.html: קבוצות קסקדה ואותות כפולים.
import re
def model(s):
    toks = re.findall(r'([A-Z])\s*([+\-])', s.upper()); L = []; st = []
    for a, d in toks:
        if a not in L: L.append(a)
        st.append({'c': L.index(a), 'd': 1 if d == '+' else -1})
    ext0 = [next(x for x in st if x['c'] == c)['d'] < 0 for c in range(len(L))]
    g, used = 0, set()
    for x in st:
        if x['c'] in used: g += 1; used = set()
        used.add(x['c']); x['g'] = g; x['sw'] = (x['c'], 1 if x['d'] > 0 else 0)
    m = len(st); pos = [1 if e else 0 for e in ext0]; before = []
    for x in st: before.append(pos[:]); pos[x['c']] = 1 if x['d'] > 0 else 0
    conf = []
    for k, x in enumerate(st):
        o = next(i for i, y in enumerate(st) if y['c'] == x['c'] and i != k); t = st[(o - 1 + m) % m]['sw']
        if before[k][t[0]] == t[1]: conf.append((k, o, t))
    return {'L': L, 'st': st, 'n': g + 1, 'conf': conf, 'ext0': ext0}
NG = lambda s: model(s)['n']
NCYL = lambda s: len(model(s)['L'])
CONF = lambda s: len(model(s)['conf'])
def GROUPS(s):
    M = model(s); R = ['I', 'II', 'III', 'IV', 'V', 'VI']
    return ' | '.join(R[g] + ': ' + ' '.join(M['L'][x['c']] + ('+' if x['d'] > 0 else '−') for x in M['st'] if x['g'] == g) for g in range(M['n']))
def MERGEABLE(s):
    M = model(s); a = {x['c'] for x in M['st'] if x['g'] == 0}; b = {x['c'] for x in M['st'] if x['g'] == M['n'] - 1}
    return M['n'] > 1 and not (a & b)
def SW(s, k):  # המפסק שמפעיל את צעד k (מספור מ-0), למשל 'a1'
    M = model(s); x = M['st'][(k - 1) % len(M['st'])]; return M['L'][x['c']].lower() + str(x['sw'][1])
