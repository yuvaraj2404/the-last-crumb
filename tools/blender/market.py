# Harvest Moon Market (run by build.py): a walled market yard under the open sky, in autumn.
TEX = ['wetcobble', 'litter', 'hay', 'hedgeleaf', 'bark', 'castlewall', 'mossbrick', 'tavernwall', 'stucco', 'oldbrick', 'beamwood', 'brownplanks', 'slats', 'planks', 'wood', 'flagstone', 'linen', 'velvet', 'water', 'jacquard', 'studded']
MAT.update({
    'pumpkin': material('pumpkin', color=(0.74, 0.22, 0.025), rough=0.42), 'gourd': material('gourd', color=(0.62, 0.42, 0.1), rough=0.45), 'stem': material('stem', color=(0.16, 0.17, 0.06), rough=0.8),
    'leafrust': material('leafrust', color=(0.42, 0.1, 0.02), rough=0.6, double=True), 'leafgold': material('leafgold', color=(0.62, 0.3, 0.03), rough=0.6, double=True), 'leafred': material('leafred', color=(0.33, 0.03, 0.015), rough=0.6, double=True),
    'grass': material('grass', color=(0.1, 0.15, 0.03), rough=0.7, double=True), 'lampglow': material('lampglow', color=(0.12, 0.06, 0.02), rough=0.3, emit=((1, 0.52, 0.17), 1.5)),
})
MOON_AT = Vector((-0.39, 0.6, 0.7))  # where sky.js paints the moon, seen from the yard
SKY, WALL_TOP = (0.018, 0.028, 0.06), 4.4
X0, X1, Z0, Z1 = B['x0'], B['x1'], B['z0'], B['z1']
GATES = [('z', Z1, 0, 3.8), ('x', X0, 2.4, 2.6)]  # locked: axis, wall, middle, width
# from, to, height, wall, gable to the front, door, shop window
HOUSES = [(-22, -13.6, 6.4, 'tavernwall', True, -20.4, -16.8), (-13.6, -5.6, 5.7, 'stucco', False, -11.6, -8.2), (-5.6, 4.6, 7.4, 'castlewall', True, 0, None), (4.6, 12, 5.6, 'oldbrick', False, 5.7, 9.6), (12, 22, 6.6, 'tavernwall', True, 16, 19.3)]
SHOTS = [(1.6, 0.7, 3.4, -2, 2.2, -14), (7, 1.0, -12.6, -8, 1.8, 3), (-9.4, 0.8, -8.4, -18, 1.6, -14), (9.2, 0.8, -1.9, 17, 1.8, -12), (-9.4, 0.8, 1.2, -18, 1.4, 11), (3.2, 0.8, 5.8, -3, 1.8, 15), (9.4, 0.8, 11.6, 19, 1.4, 3), (0, 9.5, 14, 0, 0, -6)]


def own_shell():
    """Ground, the wall around the yard and the house fronts. No roof."""
    for r in CFG['rooms']:
        m, t = ('litter', 2.4) if r['id'] in ('green', 'patch') else ('wetcobble', 3.2)
        x0, x1, z0, z1 = r['x0'], r['x1'], r['z0'], r['z1']
        arch.quad(m, [P(x0, 0, z1), P(x1, 0, z1), P(x1, 0, z0), P(x0, 0, z0)], [(x0 / t, -z1 / t), (x1 / t, -z1 / t), (x1 / t, -z0 / t), (x0 / t, -z0 / t)])
    for axis, at, sign, a, b in (('z', Z1, -1, X0, X1), ('x', X0, 1, Z0, Z1), ('x', X1, -1, Z0, Z1)):
        gaps = [(g[2] - g[3] / 2, g[2] + g[3] / 2) for g in GATES if g[0] == axis and g[1] == at]
        cuts = [a] + [v for g in gaps for v in g] + [b]
        for i in range(0, len(cuts), 2): wall('castlewall', axis, at, sign, cuts[i], cuts[i + 1], 0, WALL_TOP, 3.4)
    for x0, x1, h, m, *_ in HOUSES: wall(m, 'z', Z0, 1, x0, x1, 0, h, 3.6)


def floors():
    f = next(q for q in CFG['props'] if q['kind'] == 'fountain')
    disc('water', f['x'], f['z'], f['r'] - 0.3, 0.016, 48, 2.2)


def busy(axis, at, u, pad):
    """Is there a hole, a tunnel or a gate in the wall here?"""
    if any(g[0] == axis and g[1] == at and abs(u - g[2]) < g[3] / 2 + pad for g in GATES): return True
    spots = [(h, 1.6) for h in CFG['homes']] + [(e, 0.7) for t in CFG['tunnels'] for e in (t['a'], t['b'])]
    return any(abs(u - (q['x'] if axis == 'z' else q['z'])) < s + pad and abs(at - (q['z'] if axis == 'z' else q['x'])) < 1.5 for q, s in spots)


def lantern(x, y, z, watts, s=1.0):
    """Iron street lantern with a flame in it."""
    trim.lathe('iron', x, y, z, [(0.05 * s, 0), (0.15 * s, 0.04 * s), (0.16 * s, 0.08 * s), (0.001, 0.08 * s)], 6)
    trim.lathe('iron', x, y + 0.5 * s, z, [(0.25 * s, 0), (0.26 * s, 0.03 * s), (0.1 * s, 0.2 * s), (0.03 * s, 0.24 * s), (0.04 * s, 0.3 * s), (0.001, 0.33 * s)], 6)
    for i in range(6):
        a = i / 6 * math.tau
        trim.tube('iron', [(x + math.cos(a) * 0.15 * s, y + 0.06 * s, z - math.sin(a) * 0.15 * s), (x + math.cos(a) * 0.23 * s, y + 0.51 * s, z - math.sin(a) * 0.23 * s)], 0.012 * s, 4)
    glow.ball('flame', x, y + 0.26 * s, z, 0.075 * s, 10, 1.6)
    glassware.lathe('glass', x, y + 0.07 * s, z, [(0.14 * s, 0), (0.22 * s, 0.43 * s)], 6)
    lamp(x, y + 0.28 * s, z, watts, (1, 0.62, 0.3), 0.14)


def trimwork():
    # Kerb stones between the cobbles and the leaves
    for x, z, w, d in ((8, -7.5, 0.34, 15), (-8, 10, 0.34, 10), (15, 0, 14, 0.34), (-15, 0, 14, 0.34)): trim.box('flagstone', x, 0, z, w, 0.018, d, tile=2.4, step=0.5, bevel=0)
    for axis, at, sign, a, b in (('z', Z1, -1, X0, X1), ('x', X0, 1, Z0, Z1), ('x', X1, -1, Z0, Z1)):
        gaps = [(g[2] - g[3] / 2, g[2] + g[3] / 2) for g in GATES if g[0] == axis and g[1] == at]
        cuts = [a] + [v for g in gaps for v in g] + [b]
        for i in range(0, len(cuts), 2):
            mid, ln = (cuts[i] + cuts[i + 1]) / 2, cuts[i + 1] - cuts[i]
            trim.box('flagstone', *along(axis, mid, WALL_TOP, at - sign * 0.12, ln + 0.1, 0.2, 0.62), tile=2.4, step=0.8, bevel=0.03)
            trim.box('castlewall', *along(axis, mid, 0, at + sign * 0.04, ln, 0.3, 0.08), tile=3, step=0.9)
        n = round((b - a) / 4.4)
        for i in range(n + 1):  # buttresses with lanterns
            u = a + 0.3 + (b - a - 0.6) * i / n
            if busy(axis, at, u, 0.5): continue
            trim.box('castlewall', *along(axis, u, 0, at + sign * 0.1, 0.7, WALL_TOP + 0.3, 0.24), tile=3, step=0.8, bevel=0.04)
            trim.box('flagstone', *along(axis, u, WALL_TOP + 0.3, at, 0.86, 0.16, 0.8), tile=2.4, bevel=0.03)
            if i % 2 and 0 < i < n:
                q = along(axis, u, 3.15, at + sign * 0.5, 0, 0, 0)
                trim.tube('iron', [along(axis, u, 3.75, at + sign * 0.2, 0, 0, 0)[:3], along(axis, u, 4.0, at + sign * 0.34, 0, 0, 0)[:3], along(axis, u, 3.93, at + sign * 0.5, 0, 0, 0)[:3]], 0.025, 6)
                lantern(*q[:3], 170, 0.95)
    for axis, at, mid, w in GATES:
        for s in (-1, 1):
            trim.box('castlewall', *along(axis, mid + s * (w / 2 + 0.32), 0, at, 0.72, WALL_TOP + 0.7, 0.72), tile=3, step=0.7, bevel=0.04)
            trim.box('flagstone', *along(axis, mid + s * (w / 2 + 0.32), WALL_TOP + 0.7, at, 0.9, 0.18, 0.9), tile=2.4, bevel=0.03)
            x, y, z = along(axis, mid + s * (w / 2 + 0.32), WALL_TOP + 0.88, at, 0, 0, 0)[:3]
            misc.ball('castlewall', x, y + 0.26, z, 0.28, 16)
        g = lambda u, y: along(axis, mid + u, y, at, 0, 0, 0)[:3]
        top = lambda u: 3.5 + 0.7 * (1 - (abs(u) / (w / 2)) ** 2)
        n = round(w / 0.17)
        for i in range(n + 1):
            u = (i / n - 0.5) * (w - 0.1)
            trim.tube('iron', [g(u, 0.03), g(u, top(u) + 0.2)], 0.02 if i % 5 else 0.034, 5)
            trim.lathe('iron', *g(u, top(u) + 0.18), [(0.001, 0), (0.04, 0.05), (0.001, 0.2)], 5)
        for y in (0.22, 1.25, 1.42): trim.tube('iron', [g(-w / 2, y), g(w / 2, y)], 0.03, 6)
        trim.tube('iron', [g((i / 14 - 0.5) * w, top((i / 14 - 0.5) * w)) for i in range(15)], 0.034, 6)
        misc.box('brass', *along(axis, mid, 1.2, at, 0.24, 0.3, 0.12), bevel=0.03)
        for i in range(9): misc.lathe('iron', *g(-0.4 + i * 0.1, 1.36 - 0.12 * math.sin(i / 8 * math.pi)), [(0.02, -0.05), (0.05, 0), (0.02, 0.05)], 7)
        # The lane outside
        out = 1 if at > 0 else -1
        misc.box('litter', *along(axis, mid, -0.08, at + out * 6.6, 16, 0.07, 13), tile=2.4, step=1.1, bevel=0)


def shopwindow(x, w, seed):
    y0, h, z = 0.95, 1.7, Z0
    misc.quad('lampglow', [P(x - w / 2, y0, z + 0.05), P(x + w / 2, y0, z + 0.05), P(x + w / 2, y0 + h, z + 0.05), P(x - w / 2, y0 + h, z + 0.05)], [(0, 0)] * 4)
    n = round(w / 0.55)
    for i in range(n + 1): trim.box('beamwood', x - w / 2 + i * w / n, y0, z + 0.1, 0.13 if i in (0, n) else 0.05, h, 0.12 if i in (0, n) else 0.07, step=1, tile=2)
    for y, hh in ((y0 - 0.14, 0.16), (y0 + h * 0.62, 0.05), (y0 + h, 0.18)): trim.box('beamwood', x, y, z + 0.14, w + 0.26, hh, 0.26 if hh > 0.1 else 0.07, step=0.8, tile=2)
    for i in range(round(w / 0.42)):  # what they sell, dark against the light
        px = x - w / 2 + 0.3 + i * 0.42
        if (i + seed) % 3 == 0: misc.lathe('wood', px, y0 + 0.02, z + 0.09, [(0.09, 0), (0.12, 0.12), (0.05, 0.3), (0.05, 0.4), (0.001, 0.4)], 10, 0.4)
        else: cheesewheel(px, y0 + 0.02, z + 0.1, 0.14, 0.12 + 0.1 * (i % 2), 'rind')
    lamp(x, 2.0, z + 0.7, 130, (1, 0.6, 0.27), 0.6)
    m, k = ('velvet', 'linen'), round((w + 0.7) / 0.42)
    for i in range(k):  # striped awning, above everybody's head
        a, b = (x - (w + 0.7) / 2 + j * (w + 0.7) / k for j in (i, i + 1))
        cloth.quad(m[i % 2], [P(a, 3.24, z + 1.15), P(b, 3.24, z + 1.15), P(b, 3.72, z + 0.04), P(a, 3.72, z + 0.04)], [(a, 0), (b, 0), (b, 1), (a, 1)])
        cloth.quad(m[i % 2], [P(a, 3.06, z + 1.16), P(b, 3.06, z + 1.16), P(b, 3.24, z + 1.15), P(a, 3.24, z + 1.15)], [(a, 0), (b, 0), (b, 0.2), (a, 0.2)])


def upper(x, y, w, h, lit):
    z = Z0
    misc.quad('lampglow' if lit else 'porthole', [P(x - w / 2, y, z + 0.04), P(x + w / 2, y, z + 0.04), P(x + w / 2, y + h, z + 0.04), P(x - w / 2, y + h, z + 0.04)], [(0, 0)] * 4)
    for i in range(3): trim.box('whitepaint', x + (i - 1) * w / 2, y, z + 0.08, 0.09 if i != 1 else 0.05, h, 0.09, step=1)
    for j in range(3): trim.box('whitepaint', x, y + j * h / 2 - 0.04, z + 0.08, w + 0.1, 0.08 if j != 1 else 0.05, 0.1, step=1)
    for s in (-1, 1): trim.box('greenpaint', x + s * (w / 2 + 0.27), y - 0.03, z + 0.05, 0.44, h + 0.06, 0.05, step=1.2)
    trim.box('brownplanks', x, y - 0.32, z + 0.16, w + 0.2, 0.2, 0.26, tile=2)
    cards('leafred' if lit else 'leafgold', x, y - 0.04, z + 0.18, 34, 0.07, (w / 2 + 0.06, 0.13, 0.13), int(x * 7) + 90)


def windows():
    """The row of houses on the north side."""
    for q, (x0, x1, h, m, gable, door, shop) in enumerate(HOUSES):
        w, mid, back = x1 - x0, (x0 + x1) / 2, Z0 - 4.5
        misc.box('slats', mid, 0, Z0 - 2.35, w - 0.02, h, 4.5, tile=3, step=2.4, bevel=0)
        roof = lambda pts: misc.quad('slats', [P(*p) for p in pts], [(0, 0), (w / 2.4, 0), (w / 2.4, 1.6), (0, 1.6)])
        if gable:
            up = w * 0.42
            f = misc.bm.faces.new([misc.bm.verts.new(P(*p)) for p in ((x0, h, Z0), (x1, h, Z0), (mid, h + up, Z0))]); f.material_index = misc.mat('stucco' if m == 'castlewall' else m)
            for l, uv in zip(f.loops, ((0, 0), (w / 3.6, 0), (w / 7.2, up / 3.6))): l[misc.uv].uv = uv
            N = 5
            for s, e in ((-1, x0 - 0.35), (1, x1 + 0.35)):
                for i in range(N):  # overlapping rows of shingles
                    a, b = i / N, (i + 1) / N + 0.02
                    pa, pb = ((e + (mid - e) * t, h - 0.3 + (up + 0.3) * t + 0.05 * (t == a)) for t in (a, b))
                    pts = [(pa[0], pa[1], Z0 + 0.5), (pa[0], pa[1], back), (pb[0], pb[1], back), (pb[0], pb[1], Z0 + 0.5)]
                    roof(pts if s > 0 else [pts[1], pts[0], pts[3], pts[2]])
                trim.tube('beamwood', [(e, h - 0.3, Z0 + 0.46), (mid, h + up, Z0 + 0.46)], 0.11, 6)
            upper(mid, h + 0.5, 0.9, 1.1, q == 0)
        else:
            for i in range(6):
                a, b = i / 6, (i + 1) / 6 + 0.02
                roof([(x0, h - 0.1 + 3 * a + 0.05, Z0 + 0.5 - 4 * a), (x1, h - 0.1 + 3 * a + 0.05, Z0 + 0.5 - 4 * a), (x1, h - 0.1 + 3 * b, Z0 + 0.5 - 4 * b), (x0, h - 0.1 + 3 * b, Z0 + 0.5 - 4 * b)])
            trim.box('beamwood', mid, h - 0.2, Z0 + 0.42, w, 0.16, 0.16, tile=2, step=1)
        cx = x0 + w * 0.78
        misc.box('oldbrick', cx, h, Z0 - 2.2, 0.9, 3.9, 0.9, tile=2.4); misc.box('flagstone', cx, h + 3.9, Z0 - 2.2, 1.1, 0.16, 1.1, tile=2)
        for s in (-0.2, 0.2): misc.lathe('oldbrick', cx + s, h + 4.06, Z0 - 2.2, [(0.14, 0), (0.12, 0.4), (0.15, 0.42), (0.001, 0.36)], 10)
        # Stone foot, then timber frame
        cuts = [x0] + sorted(v for u, ww in ((door, 1.7 if q != 2 else 2.7), *[(e['x'], 1.0) for t in CFG['tunnels'] for e in (t['a'], t['b']) if e['z'] < Z0 + 1 and x0 < e['x'] < x1]) for v in (u - ww / 2, u + ww / 2)) + [x1]
        for i in range(0, len(cuts), 2): trim.box('castlewall', (cuts[i] + cuts[i + 1]) / 2, 0, Z0 + 0.05, cuts[i + 1] - cuts[i], 0.7, 0.1, tile=3, step=0.8)
        if m != 'castlewall':
            for y in (3.85, h - 0.24): trim.box('beamwood', mid, y, Z0 + 0.07, w, 0.24, 0.16, tile=2.2, step=0.9, bevel=0.02)
            n = round(w / 2.1)
            for i in range(n + 1):
                x = x0 + 0.13 + (w - 0.26) * i / n
                trim.box('beamwood', x, 3.95, Z0 + 0.06, 0.2, h - 4.1, 0.12, tile=2.2, step=0.8, bevel=0.02)
                if i in (0, n): trim.box('beamwood', x, 0.7, Z0 + 0.06, 0.24, 3.2, 0.14, tile=2.2, step=0.8, bevel=0.02)
            for i in range(n): 
                if i % 2: upper(x0 + 0.13 + (w - 0.26) * (i + 0.5) / n, 4.3, 0.82, min(1.05, h - 5.0), (i + q) % 4 != 1)
        # Door with a step and a lamp
        dw = 1.3 if q != 2 else 2.2
        misc.box('studded', door, 0.06, Z0 + 0.05, dw, 2.8, 0.08, tile=2.2, step=0.6)
        for s in (-1, 1): trim.box('beamwood' if q != 2 else 'flagstone', door + s * (dw / 2 + 0.1), 0, Z0 + 0.1, 0.22, 2.95, 0.22, tile=2, step=0.7)
        trim.box('beamwood' if q != 2 else 'flagstone', door, 2.9, Z0 + 0.12, dw + 0.6, 0.26, 0.28, tile=2, step=0.7)
        misc.box('flagstone', door, 0, Z0 + 0.22, dw + 0.3, 0.05, 0.42, tile=2)
        misc.ball('brass', door + dw * 0.32, 1.35, Z0 + 0.13, 0.05, 10)
        lantern(door + dw / 2 + 0.45, 2.75, Z0 + 0.36, 150, 0.8)
        trim.tube('iron', [(door + dw / 2 + 0.45, 3.5, Z0 + 0.02), (door + dw / 2 + 0.45, 3.52, Z0 + 0.36), (door + dw / 2 + 0.45, 3.38, Z0 + 0.36)], 0.022, 5)
        if shop: shopwindow(shop, 3.0, q)
    # The market hall has a clock instead of a shop
    cx, cy = -0.5, 6.0
    misc.lathe('stucco', cx, cy, Z0 + 0.04, [(1.1, 0), (1.08, 0.1), (1.0, 0.14), (0.92, 0.1), (0.001, 0.1)], 40, lean=Matrix.Rotation(math.pi / 2, 4, 'X'))
    misc.lathe('lampglow', cx, cy, Z0 + 0.1, [(0.87, 0), (0.86, 0.06), (0.001, 0.06)], 40, lean=Matrix.Rotation(math.pi / 2, 4, 'X'))
    for i in range(12):
        a = i / 12 * math.tau
        misc.box('iron', cx + math.sin(a) * 0.72, cy + math.cos(a) * 0.72 - 0.06, Z0 + 0.175, 0.05 if i % 3 else 0.09, 0.12, 0.02, bevel=0)
    for a, ln in ((0.0, 0.62), (0.26, 0.42)): misc.tube('iron', [(cx, cy, Z0 + 0.2), (cx - math.sin(a) * ln, cy + math.cos(a) * ln, Z0 + 0.2)], 0.028, 5)
    for x in (-4.2, 3.2): upper(x, 4.6, 0.9, 1.5, True)


# ---------- what stands in the yard ----------

def pumpkin(x, y, z, r, seed=0, face=None, m='pumpkin'):
    """Ribbed pumpkin; face = the way a carved one looks, in degrees."""
    n, k, rings = 30, 7, []
    at = lambda i, j, g=1.0: (lambda a, t: (x + math.cos(a) * math.sin(t) ** 0.8 * r * g * (0.9 + 0.1 * abs(math.sin(a * 5 + seed)) ** 0.6), y + r * 0.74 * (1 - math.cos(t) * (1 - 0.16 * (math.sin(t) < 0.5))), z + math.sin(a) * math.sin(t) ** 0.8 * r * g * (0.9 + 0.1 * abs(math.sin(a * 5 + seed)) ** 0.6)))(i / n * math.tau, math.pi * (0.02 + 0.96 * j / k))
    for j in range(k + 1): rings.append([misc.bm.verts.new(P(*at(i, j))) for i in range(n)])
    for j in range(k):
        for i in range(n):
            q = (i + 1) % n
            f = misc.bm.faces.new((rings[j][q], rings[j][i], rings[j + 1][i], rings[j + 1][q])); f.smooth, f.material_index = True, misc.mat(m)
    misc.tube('stem', [(x, y + r * 1.24, z), (x + r * 0.05, y + r * 1.5, z), (x + r * 0.2, y + r * 1.68, z + r * 0.08)], r * 0.1, 6)
    if face is None: return
    c, s = math.sin(math.radians(face)), math.cos(math.radians(face))
    def cut(pts):
        f = misc.bm.faces.new([misc.bm.verts.new(P(x + (c * o + s * u) * r, y + r * 0.74 + v * r, z + (s * o - c * u) * r)) for u, v in pts for o in [math.sqrt(max(0.05, 1 - u * u - (v * 1.15) ** 2)) * 1.005]]); f.material_index = misc.mat('lampglow')
    cut([(-0.46, 0.1), (-0.14, 0.1), (-0.28, 0.4)]); cut([(0.14, 0.1), (0.46, 0.1), (0.28, 0.4)])
    for i in range(5): cut([(-0.5 + i * 0.2, -0.16 - 0.1 * (1 - abs(i - 2) / 2)), (-0.42 + i * 0.2, -0.34 - 0.1 * (1 - abs(i - 2) / 2)), (-0.3 + i * 0.2, -0.34 - 0.1 * (1 - abs(i - 1.5) / 2)), (-0.3 + i * 0.2, -0.16 - 0.1 * (1 - abs(i - 1.5) / 2))])
    lamp(x + c * r * 2.6, y + r * 0.7, z + s * r * 2.6, 3, (1, 0.5, 0.16), 0.1)


def bale(x, y, z, w, h, d, ry=0.0, seed=0):
    misc.box('hay', x, y, z, w, h, d, tile=1.1, ry=ry, step=0.4, bevel=0.06)
    c, s = math.cos(ry), math.sin(ry)
    for u in (-0.26, 0.26): misc.tube('rope', [(x + u * w * c + v * d * s, y + t * h, z - u * w * s + v * d * c) for v, t in ((-0.505, 0.02), (-0.505, 1.0), (0, 1.012), (0.505, 1.0), (0.505, 0.02))], 0.014, 4)
    rnd = random.Random(seed)
    for _ in range(150):  # loose straws
        u, v, t = rnd.uniform(-0.5, 0.5), rnd.choice((-0.5, 0.5)), rnd.uniform(0.02, 1)
        if rnd.random() < 0.4: u, v, t = rnd.uniform(-0.5, 0.5), rnd.uniform(-0.5, 0.5), 1
        p = Vector((x + u * w * c + v * d * s, y + t * h, z - u * w * s + v * d * c))
        q = p + Vector((rnd.gauss(0, 0.09), rnd.gauss(0.01, 0.05), rnd.gauss(0, 0.09))) + Vector((v * s, 0, v * c)) * 0.12 * (t < 1)
        misc.quad('straw', [P(*p), P(p.x + 0.008, p.y + 0.008, p.z), P(q.x + 0.006, q.y + 0.006, q.z), P(*q)], [(0, 0)] * 4)


def autumn(x, z, h, seed, y=0.0, leaves=170, near=True):
    """A tree in autumn; its branches start above Gus's head."""
    rnd, tips = random.Random(seed), []
    for i in range(6 if near else 0):
        a = i / 6 * math.tau + seed
        misc.tube('bark', [(x + math.cos(a) * 0.1, y + 0.5, z + math.sin(a) * 0.1), (x + math.cos(a) * 0.26, y + 0.14, z + math.sin(a) * 0.26), (x + math.cos(a) * 0.5, y - 0.03, z + math.sin(a) * 0.5)], 0.1, 6, 0.9)
    branches('bark', Vector((x, y - 0.05, z)), Vector((rnd.uniform(-0.08, 0.08), 1, rnd.uniform(-0.08, 0.08))), h, 0.24, 3, rnd, tips)
    for i, t in enumerate(tips): cards(('leafgold', 'leafrust', 'leafgold', 'leafred')[(i + seed) % 4], t.x, t.y, t.z, leaves, 0.13 if near else 0.2, (1.0, 0.7, 1.0), seed * 100 + i)
    if near: 
        for i, m in enumerate(('leafgold', 'leafrust')): cards(m, x, 0.02, z, 170, 0.07, (3.0, 0.004, 3.0), seed + i, True)


def hedge(x, z, w, d, h=3.3):
    misc.box('hedgeleaf', x, 0, z, w - 0.16, h - 0.08, d - 0.16, tile=1.3, step=0.5, bevel=0.1)
    rnd = random.Random(int(x * 13 + z * 7))
    for _ in range(int((w + d) * 2 * h * 34 + w * d * 34)):  # leaves standing off the sides and the top
        side = rnd.random() < (w * h) / (w * h + d * h + w * d * 0.5)
        if rnd.random() < 0.12: p, o = Vector((rnd.uniform(-w, w) / 2, h, rnd.uniform(-d, d) / 2)), Vector((0, 1, 0))
        elif side: s = rnd.choice((-1, 1)); p, o = Vector((rnd.uniform(-w, w) / 2, rnd.uniform(0.02, h), s * d / 2)), Vector((0, 0, s))
        else: s = rnd.choice((-1, 1)); p, o = Vector((s * w / 2, rnd.uniform(0.02, h), rnd.uniform(-d, d) / 2)), Vector((s, 0, 0))
        c = P(x + p.x - o.x * 0.06, p.y, z + p.z - o.z * 0.06)
        n = (P(*o) + Vector((rnd.gauss(0, 0.5), rnd.gauss(0, 0.5), rnd.gauss(0.2, 0.5)))).normalized()
        a = n.orthogonal().normalized(); b = n.cross(a); an = rnd.uniform(0, 6.28); s1 = rnd.uniform(0.045, 0.09)
        e, f = a * math.cos(an) + b * math.sin(an), b * math.cos(an) - a * math.sin(an)
        misc.quad('leaflight' if rnd.random() < 0.3 else 'leaf' if rnd.random() < 0.93 else 'leafgold', [c - e * s1, c + f * s1 * 0.6, c + e * s1 * 1.2, c - f * s1 * 0.6], [(0, 0), (1, 0), (1, 1), (0, 1)])


def stall(x, z, w, d, seed):
    """Market stall: striped roof, counter, and cloth down to the ground that rats slip under."""
    turn = d > w
    L, D = max(w, d), min(w, d)
    g = (lambda u, y, v: (x + v, y, z + u)) if turn else (lambda u, y, v: (x + u, y, z + v))
    bx = lambda m, u, y, v, lu, h, lv, **k: misc.box(m, *g(u, y, v), *((lv, h, lu) if turn else (lu, h, lv)), **k)
    bx('brownplanks', 0, 1.0, 0, L - 0.1, 0.08, D - 0.1, tile=2.2, bevel=0.015)
    for s in (-1, 1):
        for q in (-1, 1): bx('beamwood', s * (L / 2 - 0.08), 0, q * (D / 2 - 0.08), 0.12, 2.95, 0.12, tile=2, step=0.9)
    for q in (-1, 1):
        n, m = round(L / 0.11), ('velvet', 'linen')[seed % 2]  # pleats
        p = lambda i, y: P(*g(-L / 2 + 0.06 + i * (L - 0.12) / n, y, q * (D / 2 + 0.02 + 0.035 * (i % 2) * (1.05 - y))))
        for i in range(n):
            for y0, y1 in ((0.05, 0.35), (0.35, 0.7), (0.7, 1.05)): cloth.quad(m, [p(i, y0), p(i + 1, y0), p(i + 1, y1), p(i, y1)], [(i * 0.1, y0), (i * 0.1 + 0.1, y0), (i * 0.1 + 0.1, y1), (i * 0.1, y1)], True)
    k = round((L + 0.3) / 0.4)
    for i in range(k):  # a ridge roof in two colours
        a, b = (-(L + 0.3) / 2 + j * (L + 0.3) / k for j in (i, i + 1))
        m = 'linen' if i % 2 else 'velvet'
        for q in (-1, 1):
            cloth.quad(m, [P(*g(a, 2.86, q * (D / 2 + 0.18))), P(*g(b, 2.86, q * (D / 2 + 0.18))), P(*g(b, 3.6, 0)), P(*g(a, 3.6, 0))], [(a, 0), (b, 0), (b, 1), (a, 1)])
            cloth.quad(m, [P(*g(a, 2.68, q * (D / 2 + 0.19))), P(*g(b, 2.68, q * (D / 2 + 0.19))), P(*g(b, 2.86, q * (D / 2 + 0.18))), P(*g(a, 2.86, q * (D / 2 + 0.18)))], [(a, 0), (b, 0), (b, 0.2), (a, 0.2)])
    trim.tube('beamwood', [g(-L / 2 - 0.12, 3.58, 0), g(L / 2 + 0.12, 3.58, 0)], 0.04, 6)
    rnd = random.Random(seed)
    for i in range(4):  # what is for sale
        u, kind = -L / 2 + 0.55 + i * (L - 1.1) / 3, (i + seed) % 5
        if kind < 3: bx('planks', u, 1.08, 0, 0.8, 0.16, D - 0.5, tile=2, bevel=0.01)
        if kind == 0:
            for j in range(12): place('food_apple_01', *g(u - 0.26 + (j % 3) * 0.26, 0, -0.5 + (j // 3) * 0.33)[::2], j * 40, 2.1, 1.25, 220)
        elif kind == 1:
            for j in range(5): pumpkin(*g(u + 0.2 * (-1) ** j, 1.23, -0.52 + j * 0.26), 0.15 + 0.03 * (j % 3), j, m='gourd' if j % 2 else 'pumpkin')
        elif kind == 2:
            for j in range(8): place('croissant', *g(u - 0.18 + (j % 2) * 0.36, 0, -0.5 + (j // 2) * 0.33)[::2], j * 50, 1.5, 1.26, 280)
        elif kind == 3:
            for j in range(3): cheesewheel(*g(u, 1.08, -0.5 + j * 0.5), 0.23, 0.17, ('cheese', 'rind', 'redwax')[j]); cheesewheel(*g(u, 1.25, -0.5 + j * 0.5), 0.17, 0.13, ('rind', 'cheese', 'cheese')[j])
        else:
            for j in range(3): place('jug_01', *g(u, 0, -0.45 + j * 0.45)[::2], j * 70, 1.5, 1.08, 700, ground=True)
    lx, ly, lz = g(0, 2.5, 0)
    trim.tube('iron', [(lx, 3.56, lz), (lx, ly + 0.6, lz)], 0.012, 4)
    lantern(lx, ly - 0.02, lz, 120, 0.8)


def cask(x, y, z, r, ln, along_x=False):
    """A barrel on its side."""
    lean = Matrix.Rotation(math.pi / 2, 4, 'Y') if along_x else Matrix.Rotation(math.pi / 2, 4, 'X')
    o = (x - ln / 2, y, z) if along_x else (x, y, z - ln / 2)
    prof = [(0.001, 0.04), (r * 0.78, 0.04), (r * 0.8, 0), (r * 0.93, ln * 0.2), (r, ln * 0.5), (r * 0.93, ln * 0.8), (r * 0.8, ln), (r * 0.78, ln - 0.04), (0.001, ln - 0.04)]
    misc.lathe('wood', *o, prof, 22, lean=lean)
    for t in (0.06, 0.24, 0.76, 0.94):
        q = r * (0.8 + 0.2 * math.sin(math.pi * t) ** 0.8) + 0.008
        misc.lathe('iron', *o, [(q - 0.02, ln * t - 0.03), (q + 0.004, ln * t - 0.03), (q + 0.004, ln * t + 0.03), (q - 0.02, ln * t + 0.03)], 22, lean=lean)


def furnish(p):
    k, x, z = p['kind'], p['x'], p['z']
    seed = int(abs(x * 31 + z * 17))
    w, d, r = p.get('w', 0), p.get('d', 0), p.get('r', 0)
    if k == 'fountain':
        misc.lathe('flagstone', x, 0, z, [(r - 0.02, 0), (r, 0.12), (r - 0.1, 0.2), (r - 0.1, 0.52), (r + 0.02, 0.6), (r + 0.02, 0.72), (r - 0.34, 0.72), (r - 0.34, 0.6), (r - 0.3, 0.5), (r - 0.3, 0)], 48, tile=2.4)
        misc.lathe('stucco', x, 0, z, [(0.6, 0), (0.6, 0.3), (0.3, 0.44), (0.2, 0.7), (0.24, 1.05), (0.5, 1.2), (1.15, 1.42), (1.2, 1.52), (1.1, 1.52), (0.3, 1.32), (0.17, 1.5), (0.14, 2.0), (0.22, 2.12), (0.62, 2.28), (0.65, 2.36), (0.56, 2.36), (0.12, 2.22), (0.1, 2.5), (0.001, 2.55)], 36)
        place('concrete_cat_statue', x, z, 0, 3.4, 2.34, 5000, ground=True)
        for i in range(12):  # water falling from bowl to bowl
            a = i / 12 * math.tau
            glassware.tube('glass', [(x + math.cos(a) * q, y, z + math.sin(a) * q) for q, y in ((1.18, 1.5), (1.27, 1.42), (1.32, 0.9), (1.34, 0.03))], 0.022, 5)
    elif k == 'stall': stall(x, z, w, d, seed)
    elif k == 'lamppost':
        misc.lathe('iron', x, 0, z, [(0.24, 0), (0.25, 0.1), (0.16, 0.2), (0.13, 0.5), (0.15, 0.56), (0.07, 0.72), (0.055, 2.4), (0.08, 2.46), (0.05, 2.54), (0.045, 3.6), (0.09, 3.7), (0.001, 3.74)], 12)
        for s in (-1, 1): misc.tube('iron', [(x, 3.3, z), (x + s * 0.3, 3.36, z), (x + s * 0.34, 3.46, z)], 0.02, 5)
        lantern(x, 3.72, z, 500, 1.35)
    elif k == 'planter':
        misc.lathe('castlewall', x, 0, z, [(0.44, 0), (0.46, 0.08), (0.36, 0.16), (0.4, 0.24), (0.6, 0.72), (0.7, 0.78), (0.7, 0.9), (0.6, 0.9), (0.001, 0.8)], 28)
        misc.ball('hedgeleaf', x, 1.55, z, 0.56, 18)
        cards('leaf', x, 1.55, z, 520, 0.075, (0.66, 0.66, 0.66), seed); cards('leaflight', x, 1.55, z, 160, 0.07, (0.68, 0.68, 0.68), seed + 1)
        for i in range(5): pumpkin(x + math.cos(i * 1.26 + 0.4) * 0.52, 0.0, z + math.sin(i * 1.26 + 0.4) * 0.52, 0.13 + 0.03 * (i % 3), i, m='pumpkin' if i % 2 else 'gourd')
    elif k == 'crates': crates(x, z, w, d, seed % 3)
    elif k == 'barrel': place('wine_barrel_01', x, z, seed * 30, 1.62, tris=4200)
    elif k == 'cheesestand':
        def fill(px, y, pz, i, j):
            for u in (-0.36, 0.02, 0.4):
                if (i + j * 2 + int(u * 5)) % 5 != 3: cheesewheel(px + u, y, pz, 0.17, 0.14 + 0.05 * ((i + j) % 3), ('cheese', 'rind', 'redwax')[(i * 2 + j + int(u * 3)) % 3])
        shelf(x, z, w, (1, -1), fill, 3000)
    elif k == 'hedge': hedge(x, z, w, d)
    elif k == 'tree': autumn(x, z, 3.4, seed % 50)
    elif k == 'picnic':
        for q in (-1, 1):
            place('wooden_table_02', x + q * w / 4, z, 0, (1.42, 1.5, 1.7), tris=400)
            for s in (-1, 1): place('painted_wooden_bench', x + q * w / 4, z + s * 0.85, 0 if s < 0 else 180, (0.98, 0.8, 0.8), tris=600)
        for i in range(4): place('metal_jug' if i % 2 else 'wooden_bowl_01', x - 1.1 + i * 0.7, z + 0.15 * (-1) ** i, i * 50, 1.3, 1.2, 900, ground=True)
        candle(x + 0.1, 1.2, z, 0.2, 0.05, 30)
    elif k == 'statue':
        misc.lathe('stucco', x, 0, z, [(0.8, 0), (0.8, 0.14), (0.62, 0.22), (0.56, 0.3), (0.54, 1.0), (0.62, 1.08), (0.7, 1.16), (0.7, 1.24), (0.001, 1.24)], 8)
        place('horse_statue_01', x, z, 200, 4.2, 1.24, 6000, ground=True)
    elif k == 'gardenbench':
        turn = d > w
        for q in (-1, 1): place('painted_wooden_bench', x + (0 if turn else q * w / 4), z + (q * d / 4 if turn else 0), -90 if turn else 180, (1.2, 1.35, 1.6), tris=600)
    elif k == 'hay':
        turn = 0.0 if w > d else math.pi / 2
        L, D = max(w, d), min(w, d)
        g = (lambda u: (x + u, z)) if w > d else (lambda u: (x, z + u))
        for j, (us, y) in enumerate((((-L / 4, L / 4), 0), ((-L / 4, L / 4), 0.84), ((0.05,), 1.68))):
            for i, u in enumerate(us): bale(g(u)[0], y, g(u)[1], L / 2 - 0.04, 0.84, D - 0.06 - 0.08 * j, turn + (0.05 if (i + j) % 2 else -0.03), seed + i + j * 3)
        pumpkin(*(lambda q: (q[0], 1.68, q[1]))(g(-L / 3)), 0.27, 1, 0 if z < 8 else 180)
    elif k == 'pumpkins':
        rnd = random.Random(seed)
        for i, (a, q, s) in enumerate(((0, 0, 0.42), (0.4, 0.55, 0.3), (1.5, 0.56, 0.26), (2.6, 0.52, 0.32), (3.7, 0.55, 0.25), (4.7, 0.56, 0.3), (5.6, 0.58, 0.22))): pumpkin(x + math.cos(a) * q, 0, z + math.sin(a) * q, s, i, (40 + seed * 50) % 360 if i == 2 else None, 'gourd' if i == 4 else 'pumpkin')
        pumpkin(x + 0.05, 0.53, z + 0.02, 0.27, 3, 90 if x < -14 else 200)
        cards('leaf', x, 0.1, z, 60, 0.12, (0.95, 0.1, 0.95), seed)
    elif k == 'wagon':
        misc.box('planks', x, 0.95, z, w, 0.1, d - 0.5, tile=2.2, bevel=0.02)
        for s in (-1, 1):
            misc.box('planks', x, 1.05, z + s * (d / 2 - 0.3), w, 0.42, 0.07, tile=2.2, bevel=0.02)
            misc.box('planks', x + s * (w / 2 - 0.05), 1.05, z, 0.07, 0.42, d - 0.6, tile=2.2, bevel=0.02)
            for u, q in ((-1.15, 0.6), (1.1, 0.74)):
                cx, cz = x + u, z + s * (d / 2 - 0.1)
                misc.tube('wood', [(cx + math.cos(i / 28 * math.tau) * q, q + 0.04 + math.sin(i / 28 * math.tau) * q, cz) for i in range(29)], 0.055, 6)
                for i in range(8): misc.tube('wood', [(cx, q + 0.04, cz), (cx + math.cos(i / 8 * math.tau) * q, q + 0.04 + math.sin(i / 8 * math.tau) * q, cz)], 0.03, 5)
                misc.tube('iron', [(cx, q + 0.04, cz - 0.12), (cx, q + 0.04, cz + 0.12)], 0.1, 10)
        for i in range(16): pumpkin(x - w / 2 + 0.38 + (i % 8) * 0.435, 1.05 + 0.02 * (i % 3), z - 0.3 + 0.58 * (i // 8), 0.21 + 0.05 * (i * 7 % 3) / 2, i, m='gourd' if i % 5 == 2 else 'pumpkin')
        for i in range(5): pumpkin(x - 1.1 + i * 0.55, 1.36, z, 0.23, i, 180 if i == 2 else None)
    elif k == 'scarecrow':
        misc.tube('beamwood', [(x, 0, z), (x, 2.3, z)], 0.05, 7); misc.tube('beamwood', [(x - 0.95, 1.75, z), (x + 0.95, 1.8, z)], 0.04, 7)
        misc.lathe('linen', x, 0.85, z, [(0.3, 0), (0.25, 0.3), (0.24, 0.7), (0.3, 0.95), (0.1, 1.12), (0.001, 1.12)], 14, 0.6)
        for s in (-1, 1):
            misc.tube('linen', [(x + s * 0.2, 1.8, z), (x + s * 0.55, 1.76, z), (x + s * 0.82, 1.7, z)], 0.11, 9)
            cards('straw', x + s * 0.92, 1.72, z, 40, 0.09, (0.14, 0.1, 0.1), seed + s)
        cards('straw', x, 0.85, z, 90, 0.11, (0.28, 0.12, 0.18), seed)
        pumpkin(x, 1.98, z, 0.26, 2, 150)
        misc.lathe('straw', x, 2.3, z, [(0.44, 0), (0.42, 0.02), (0.2, 0.06), (0.16, 0.26), (0.05, 0.36), (0.001, 0.36)], 18)
    elif k == 'bandstand':
        misc.lathe('flagstone', x, 0, z, [(r, 0), (r, 0.42), (r + 0.06, 0.46), (r + 0.06, 0.55), (r - 0.2, 0.55)], 8, ry=math.pi / 8, tile=2.4)
        misc.lathe('planks', x, 0, z, [(r - 0.2, 0.55), (0.001, 0.56)], 8, ry=math.pi / 8)
        ring = [(x + math.cos((i + 0.5) / 8 * math.tau) * (r - 0.2), z + math.sin((i + 0.5) / 8 * math.tau) * (r - 0.2)) for i in range(8)]
        for i, (px, pz) in enumerate(ring):
            misc.lathe('whitepaint', px, 0.55, pz, [(0.12, 0), (0.12, 0.2), (0.065, 0.26), (0.06, 3.1), (0.11, 3.2), (0.11, 3.36)], 10)
            qx, qz = ring[(i + 1) % 8]
            trim.tube('whitepaint', [(px, 3.8, pz), (qx, 3.8, qz)], 0.08, 6)
            trim.tube('whitepaint', [(px + (qx - px) * t, 3.74 - 0.34 * (abs(t * 2 - 1) ** 2.2), pz + (qz - pz) * t) for t in [j / 10 for j in range(11)]], 0.03, 5)
            if i != 5:  # open towards the square
                for y in (0.85, 1.5): trim.tube('whitepaint', [(px, y, pz), (qx, y, qz)], 0.035, 6)
                for j in range(1, 7): trim.tube('whitepaint', [(px + (qx - px) * j / 7, 0.85, pz + (qz - pz) * j / 7), (px + (qx - px) * j / 7, 1.5, pz + (qz - pz) * j / 7)], 0.018, 4)
            for j in range(4): glow.ball('flame', px + (qx - px) * (j + 0.5) / 4, 3.62, pz + (qz - pz) * (j + 0.5) / 4, 0.045, 8, 1.2)
        misc.lathe('copper', x, 0, z, [(r + 0.25, 3.84), (r + 0.25, 3.92), (r * 0.62, 4.5), (0.42, 5.2), (0.36, 5.3), (0.36, 5.7), (0.46, 5.74), (0.05, 6.2), (0.001, 6.8)], 8, ry=math.pi / 8)
        misc.lathe('planks', x, 0, z, [(0.001, 4.3), (r + 0.2, 3.84)], 8, ry=math.pi / 8)
        for i in range(3): place('wooden_stool_01', x - 0.9 + i * 0.9, z + 0.5 * (i % 2), i * 60, 1.6, 0.56, 1500)
        cask(x + 0.2, 1.0, z - 0.7, 0.4, 0.75)
        lantern(x, 3.4, z, 420, 1.2)
    elif k == 'well':
        misc.lathe('castlewall', x, 0, z, [(r - 0.04, 0), (r - 0.06, 0.86), (r + 0.02, 0.9), (r + 0.02, 1.05), (r - 0.34, 1.05), (r - 0.32, 0.9), (r - 0.32, 0.2)], 28, tile=3)
        glow.lathe('void', x, 0, z, [(r - 0.32, 0.24), (0.001, 0.24)], 24)
        for s in (-1, 1): misc.box('beamwood', x + s * (r - 0.16), 0.95, z, 0.16, 2.2, 0.16, tile=2)
        misc.tube('wood', [(x - r + 0.1, 2.2, z), (x + r + 0.12, 2.2, z)], 0.09, 10)
        misc.lathe('rope', x - 0.25, 2.2, z, [(0.09, 0), (0.15, 0.03), (0.15, 0.47), (0.09, 0.5)], 14, lean=Matrix.Rotation(math.pi / 2, 4, 'Y'))
        misc.tube('rope', [(x, 2.1, z + 0.1), (x, 1.6, z + 0.1)], 0.02, 5)
        lantern(x + 0.5, 2.35, z, 170, 0.75); trim.tube('iron', [(x + 0.5, 3.3, z), (x + 0.5, 2.8, z)], 0.012, 4)
        place('wooden_bucket_01', x, z + 0.1, 20, 1.3, 1.08, 2000, ground=True)
        for s in (-1, 1): 
            for i in range(4): misc.quad('slats', [P(x - s * (r + 0.2), 3.0 + i * 0.2, z + s * (1.0 - i * 0.25)), P(x + s * (r + 0.2), 3.0 + i * 0.2, z + s * (1.0 - i * 0.25)), P(x + s * (r + 0.2), 3.24 + i * 0.2, z + s * (0.75 - i * 0.25)), P(x - s * (r + 0.2), 3.24 + i * 0.2, z + s * (0.75 - i * 0.25))], [(0, 0), (1, 0), (1, 0.3), (0, 0.3)])
    elif k == 'casks':
        q = d / 2 - 0.12
        for i in range(3): cask(x - w / 2 + 0.68 + i * 1.32, q, z, q, d - 0.1)
        for i in range(2): cask(x - w / 2 + 1.34 + i * 1.32, q * 2.7, z, q, d - 0.1)
        for i in range(4): misc.box('beamwood', x - w / 2 + 0.05 + i * 1.3, 0, z, 0.2, 0.22, d, tile=2)
    elif k == 'cafetable':
        misc.lathe('wood', x, 1.3, z, [(0.001, 0), (0.72, 0), (0.75, 0.03), (0.72, 0.06), (0.001, 0.06)], 36)
        misc.lathe('iron', x, 0, z, [(0.4, 0), (0.42, 0.03), (0.09, 0.12), (0.05, 0.3), (0.05, 1.1), (0.16, 1.28), (0.001, 1.3)], 20)
        for i in range(3):
            a = i / 3 * math.tau + seed
            place('gallinera_chair', x + math.cos(a) * 0.95, z + math.sin(a) * 0.95, -math.degrees(a) - 90, 1.6, 0, 2200)
        for i in range(3): place('metal_jug', x + math.cos(i * 2.1) * 0.42, z + math.sin(i * 2.1) * 0.42, i * 90, 1.2, 1.36, 900)
        pumpkin(x + 0.3, 1.36, z - 0.28, 0.14, 1); lantern(x, 1.36, z, 110, 0.7)


def lawn(room, n, seed):
    """Tufts of grass between the fallen leaves, thinner where everybody walks."""
    r, rnd = next(q for q in CFG['rooms'] if q['id'] == room), random.Random(seed)
    inside = lambda p, x, z: math.hypot(x - p['x'], z - p['z']) < p['r'] if 'r' in p else abs(x - p['x']) < p['w'] / 2 and abs(z - p['z']) < p['d'] / 2
    for _ in range(n):
        x, z = rnd.uniform(r['x0'] + 0.2, r['x1'] - 0.2), rnd.uniform(r['z0'] + 0.2, r['z1'] - 0.2)
        if any(inside(p, x, z) and p['kind'] != 'wagon' for p in CFG['props']) or any(math.hypot(x - h['x'], z - h['z']) < 1.6 for h in CFG['homes']): continue
        edge = min(x - r['x0'], r['x1'] - x, z - r['z0'], r['z1'] - z)
        if rnd.random() < min(0.75, edge * 0.16): continue
        for _ in range(9):
            a, h = rnd.uniform(0, 6.28), rnd.uniform(0.07, 0.2)
            px, pz, lx, lz = x + rnd.gauss(0, 0.06), z + rnd.gauss(0, 0.06), math.cos(a) * h * 0.5, math.sin(a) * h * 0.5
            f = misc.bm.faces.new([misc.bm.verts.new(P(*q)) for q in ((px - lz * 0.12, 0, pz + lx * 0.12), (px + lz * 0.12, 0, pz - lx * 0.12), (px + lx, h, pz + lz))]); f.material_index = misc.mat('grass' if rnd.random() < 0.8 else 'straw')


def dress():
    holes('wood')
    s = bpy.data.lights.new('moonsun', 'SUN'); s.energy, s.color, s.angle = 0.75, (0.5, 0.66, 1), math.radians(1)
    o = bpy.data.objects.new('moonsun', s); o.rotation_euler = (P(*MOON_AT) - P(0, 0, 0)).to_track_quat('Z', 'Y').to_euler(); scene.collection.objects.link(o)
    lawn('green', 2600, 4); lawn('patch', 2600, 5)
    # Lights from house to lamp post to bandstand
    for a, b, y in (((-4.6, -7.8), (4.6, -7.8), 5.0), ((-4.4, 1.2), (4.4, 1.2), 5.0), ((-13, -14.6), (-4.6, -7.8), 5.2), ((13, -14.6), (4.6, -7.8), 5.2), ((-4.4, 1.2), (0, 10.6), 5.0), ((4.4, 1.2), (0, 10.6), 5.0), ((-21.8, -8), (-4.6, -7.8), 5.2), ((21.8, 4), (4.4, 1.2), 5.2), ((21.8, 13), (4, 7.2), 5.0), ((21.8, -3), (12.6, 14.8), 5.4)): lantern_string(a, b, y, 0.7, round(math.hypot(a[0] - b[0], a[1] - b[1]) / 0.75), 90)
    for x, z in ((-4.6, -7.8), (4.6, -7.8), (-4.4, 1.2), (4.4, 1.2), (4, 7.2)): trim.tube('iron', [(x, 4.4, z), (x, 5.05, z)], 0.02, 5)
    # The wood outside looks over the wall
    for i, (x, z) in enumerate(((-26, -9), (-27, -1), (-26.4, 8), (-25, 15.6), (-15, 19), (-6.6, 20.4), (6.4, 19.6), (14.4, 19.4), (25.6, 15), (26.6, 7), (26, -1.6), (26.8, -10))): autumn(x, z, 3.9 + (i * 7 % 4) * 0.45, 60 + i, -0.1, 58, False)
    # Ivy on the wall
    rnd = random.Random(11)
    for x, z, deg in ((X0, -10.8, 90), (X0, 11.4, 90), (X1, -8, -90), (X1, 1.8, -90), (X1, 12, -90), (-12, Z1, 180), (-18.6, Z1, 180), (11.4, Z1, 180), (18, Z1, 180), (4, Z1, 180)):
        at = local(x, z, deg)
        for j in range(6):
            u, y, pts = rnd.uniform(-1.1, 1.1), 0.05, []
            while y < rnd.uniform(3, 4.6):
                pts.append(at(u, y, 0.05)); y += 0.3; u += rnd.uniform(-0.18, 0.18)
            if len(pts) > 1: misc.tube('barkskin', pts, 0.014, 4)
            for q in pts[1:]: cards(('leafred', 'leaf', 'leafrust')[rnd.randrange(3)], q[0] + math.sin(math.radians(deg)) * 0.04, q[1], q[2] + math.cos(math.radians(deg)) * 0.04, 9, 0.085, (0.05 if deg in (90, -90) else 0.22, 0.22, 0.05 if deg == 180 else 0.22), rnd.randrange(9999))
