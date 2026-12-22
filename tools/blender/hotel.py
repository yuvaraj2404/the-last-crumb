# The Grand Marigold Hotel (run by build.py).
TEX = ['parquet', 'checker', 'whitetile', 'floortile', 'planks', 'panels', 'brick', 'marble', 'wood', 'jacquard', 'velvet', 'linen', 'plaster', 'paleblue', 'whitepanels', 'greentile', 'fansivory', 'fansgreen', 'ruggreen', 'rugred', 'medallion']
STYLE = {  # wall, metres per repeat, lower wall, floor, metres per repeat, ceiling, metres per repeat
    'lobby': ('fansgreen', 3.0, 'panels', 'marble', 4.0, 'plaster', 6), 'ballroom': ('fansivory', 3.4, 'whitepanels', 'parquet', 3.6, 'plaster', 6),
    'kitchen': ('whitetile', 3.0, 'greentile', 'checker', 4.4, 'plaster', 6), 'laundry': ('paleblue', 4.0, 'whitetile', 'floortile', 3.0, 'plaster', 6),
    'hall': ('jacquard', 1.2, 'panels', 'planks', 3.2, 'plaster', 6), 'pantry': ('brick', 3.0, 'brick', 'planks', 3.4, 'plaster', 6),
}


def floors():
    carpet('ruggreen', -13.4, -3.4, 7.8, 7.8, 0.012)
    carpet('rugred', 1, 8.6, 6.8, 6.8, 0.012)
    disc('medallion', CFG['cake']['x'], CFG['cake']['z'], 3.3, 0.008)


def trimwork():
    for r in CFG['rooms']:
        dark = r['id'] in ('lobby', 'hall', 'pantry')
        m = 'wood' if dark else 'whitepanels' if False else 'ivory'
        for axis, face, sign, a, b, doors in sides(r):
            cuts = [a] + [v for d in doors for v in (d - DOOR_W / 2 - 0.12, d + DOOR_W / 2 + 0.12)] + [b]
            for i in range(0, len(cuts), 2):
                mid, ln = (cuts[i] + cuts[i + 1]) / 2, cuts[i + 1] - cuts[i]
                for y, h, dep in ((0, 0.3, 0.07), (DADO - 0.05, 0.11, 0.1)) if r['id'] not in ('kitchen', 'laundry') else ((0, 0.2, 0.05),):
                    at = face + sign * dep / 2
                    trim.box(m, *((mid, y, at, ln, h, dep) if axis == 'z' else (at, y, mid, dep, h, ln)), tile=2.4)
            mid = (a + b) / 2
            for y, h, dep in ((H - 0.26, 0.26, 0.16), (H - 0.42, 0.12, 0.08)):
                at = face + sign * dep / 2
                trim.box('ivory', *((mid, y, at, b - a, h, dep) if axis == 'z' else (at, y, mid, dep, h, b - a)), step=1.0)
    for w in CFG['walls']:
        for d in w['doors']:
            trim.box('wood', *((w['at'], 0, d, T + 0.1, 0.018, DOOR_W) if w['axis'] == 'x' else (d, 0, w['at'], DOOR_W, 0.018, T + 0.1)), tile=2.2, step=0.4, bevel=0)
            for s in (-1, 1):
                e = d + s * (DOOR_W / 2 + 0.02)
                for ww, dep, y, h in ((0.2, T + 0.12, 0, DOOR_H + 0.1), (0.3, T + 0.2, 0, 0.42)):
                    trim.box('wood', *((w['at'], y, e, dep, h, ww) if w['axis'] == 'x' else (e, y, w['at'], ww, h, dep)), tile=2.2, step=0.5)
            for ww, dep, y, h in ((DOOR_W + 0.44, T + 0.14, DOOR_H, 0.26), (DOOR_W + 0.66, T + 0.3, DOOR_H + 0.26, 0.09)):
                trim.box('wood', *((w['at'], y, d, dep, h, ww) if w['axis'] == 'x' else (d, y, w['at'], ww, h, dep)), tile=2.2, step=0.5)


def windows():
    for x, z, deg in CFG['windows']:
        at, a = local(x, z, deg), math.radians(deg)
        y0, wh, ww = 2.35, 3.1, 1.9
        glow.quad('window', [P(*at(-ww / 2, y0, 0.03)), P(*at(ww / 2, y0, 0.03)), P(*at(ww / 2, y0 + wh, 0.03)), P(*at(-ww / 2, y0 + wh, 0.03))], [(0, 0), (1, 0), (1, 1), (0, 1)])
        bar = lambda u, y, w, h, out=0.07, dep=0.1: trim.box('ivory', *at(u, y, out), w, h, dep, ry=a, step=0.6, bevel=0.01)
        for u in (-ww / 2 - 0.05, ww / 2 + 0.05): bar(u, y0 - 0.1, 0.14, wh + 0.2)
        bar(0, y0, 0.07, wh)
        for y in (y0 - 0.1, y0 + wh): bar(0, y, ww + 0.24, 0.13)
        for k in (1, 2): bar(0, y0 + wh * k / 3 - 0.02, ww, 0.05)
        bar(0, y0 - 0.2, ww + 0.5, 0.1, 0.14, 0.28)
        trim.tube('brass', [at(-1.85, y0 + wh + 0.42, 0.26), at(1.85, y0 + wh + 0.42, 0.26)], 0.04)
        for s in (-1, 1): trim.ball('brass', *at(s * 1.9, y0 + wh + 0.42, 0.26), 0.08, 14)
        # Pleated velvet, gathered a little at the tie
        for s in (-1, 1):
            N, M = 46, 14
            grid = []
            for j in range(M + 1):
                v = j / M
                y = y0 + wh + 0.38 - v * (wh + 0.38 + y0 - 0.12)
                pinch = 1 - 0.42 * math.exp(-((v - 0.62) / 0.16) ** 2)
                row = []
                for i in range(N + 1):
                    q = i / N
                    u = s * (1.72 - q * 0.86 * pinch)
                    fold = math.sin(q * 39 + s) * 0.05 + math.sin(q * 17 + 2 * s + v) * 0.035
                    row.append(curtain.bm.verts.new(P(*at(u, y, 0.24 + fold * (0.7 + 0.5 * v)))))
                grid.append(row)
            for j in range(M):
                for i in range(N):
                    quad = (grid[j][i], grid[j + 1][i], grid[j + 1][i + 1], grid[j][i + 1])
                    fc = curtain.bm.faces.new(quad if s < 0 else quad[::-1])
                    fc.smooth, fc.material_index = True, curtain.mat('velvet')
                    uv = ((i / N, j / M), (i / N, (j + 1) / M), ((i + 1) / N, (j + 1) / M), ((i + 1) / N, j / M))
                    for l, t in zip(fc.loops, uv if s < 0 else uv[::-1]):
                        l[curtain.uv].uv = (t[0] * 1.3, -t[1] * 3.4)


def furnish(p):
    k, x, z = p['kind'], p['x'], p['z']
    seed = int(abs(x * 31 + z * 17))
    if k == 'table':
        place('round_wooden_table_01', x, z, seed * 40, 1.72, tris=3000)
        tablecloth(x, z, 1.27, 1.765, 0.62, seed)
        place('brass_candleholders', x, z, seed * 77, 1.45, 1.77, 3400, ['holder_03'])
        lamp(x, 3.25, z, 26, size=0.12)
        for i in range(5):
            a = i / 5 * math.tau + seed
            px, pz = x + math.cos(a) * 0.86, z + math.sin(a) * 0.86
            misc.lathe('enamel', px, 1.768, pz, [(0.001, 0.004), (0.13, 0.005), (0.15, 0.012), (0.225, 0.034), (0.228, 0.04), (0.15, 0.02), (0.001, 0.012)], 30)
            misc.lathe('goldfoil', px, 1.768, pz, [(0.222, 0.036), (0.231, 0.041), (0.222, 0.043)], 30)
            misc.box('linen', px, 1.785, pz, 0.12, 0.03, 0.2, tile=0.6, ry=-a, bevel=0.01)
            wineglass(x + math.cos(a + 0.36) * 0.66, 1.768, z + math.sin(a + 0.36) * 0.66)
        if seed % 2: place('brass_goblets', x + 0.45, z - 0.3, seed * 20, 1.5, 1.768, 2400)
        else: place('strawberry_chocolate_cake', x - 0.45, z + 0.25, 30, 2.0, 1.768, 3000)
    elif k == 'stage':
        w, d = p['w'], p['d']
        misc.box('planks', x, 0, z, w, 0.32, d, tile=2.4)
        misc.box('panels', x, 0, z + d / 2 + 0.01, w, 0.34, 0.03, tile=3.0)
        misc.box('brass', x, 0.32, z + d / 2, w, 0.02, 0.06, bevel=0.004)
        piano(x - 1.5, 0.33, z)
        for i, s in enumerate((1.0, 2.6)):
            misc.lathe('ivory', x + s, 0.33, z - 0.2, [(0.28, 0), (0.28, 0.08), (0.2, 0.14), (0.18, 1.2), (0.25, 1.3), (0.26, 1.36), (0.001, 1.361)], 28)
            place('marble_bust_01' if i else 'antique_ceramic_vase_01', x + s, z - 0.2, -10, 1.7, 1.69, 5000)
        for i in range(17):  # balloons
            side = -1 if i % 2 else 1
            bx, by, bz = x + side * (3.0 + (i % 4) * 0.27), 3.0 + ((i * 7) % 9) * 0.23, z - 0.7 + ((i * 3) % 5) * 0.2
            misc.ball(('pearl', 'goldfoil', 'blush', 'pearl')[i % 4], bx, by, bz, 0.27, 24, 1.17)
            misc.tube('ivory', [(bx, by - 0.31, bz), (x + side * 3.3, 0.34, z - 0.4)], 0.004, 3)
    elif k == 'counter':
        w, d = p['w'], p['d']
        misc.box('wood', x + 0.05, 0.12, z, w - 0.12, 1.18, d, tile=2.0)
        misc.box('rubber', x + 0.12, 0, z, w - 0.2, 0.12, d - 0.05)
        for i in range(8):  # framed doors with brass knobs
            cz, fx = z - d / 2 + (i + 0.5) * d / 8, x - w / 2 + 0.09
            misc.box('greentile' if False else 'wood', fx, 0.18, cz, 0.05, 1.06, d / 8 - 0.05, tile=1.7, bevel=0.008)
            misc.box('panels', fx - 0.02, 0.32, cz, 0.05, 0.78, d / 8 - 0.32, tile=2.6, bevel=0.014)
            misc.ball('brass', fx - 0.06, 0.78, cz + (0.42 if i % 2 == 0 else -0.42), 0.04, 14)
        misc.box('marble', x, 1.3, z, w + 0.06, 0.09, d + 0.06, tile=3.0)
        place('brass_pot_01', x, z - 3.5, 20, 1.9, 1.39, 2200)
        place('brass_pot_01', x - 0.1, z - 2.7, 80, 1.4, 1.39, 2200)
        place('tea_set_01', x, z - 0.8, 90, 1.7, 1.39, 4000)
        place('carrot_cake', x, z + 1.2, 0, 2.3, 1.39, 2500)
        for i in range(5): place('croissant', x - 0.1 + (i % 2) * 0.25, z + 2.4 + i * 0.16, i * 50, 1.9, 1.4, 900)
        place('wicker_basket_01', x, z + 3.7, 90, 2.0, 1.39, 5000)
        for i in range(7): place('food_apple_01', x - 0.2 + (i % 3) * 0.2, z + 3.45 + (i // 3) * 0.22, i * 60, 2.0, 1.45 + (i % 2) * 0.05, 700)
    elif k == 'stove':
        w, d = p['w'], p['d']
        for s in (-1.95, 0.35): place('electric_stove', x + s, z, 0, (1.75, 1.6, 1.7), tris=6500)
        for s, ww in ((-0.8, 1.35), (1.85, 1.95)):
            misc.box('greentile' if False else 'wood', x + s, 0, z, ww, 1.28, d - 0.06, tile=2.0)
            misc.box('marble', x + s, 1.28, z, ww + 0.04, 0.09, d, tile=3.0)
            for q in (-1, 1): misc.tube('brass', [(x + s + q * 0.16, 0.6, z + d / 2 + 0.02), (x + s + q * 0.16, 0.95, z + d / 2 + 0.02)], 0.018)
        place('brass_pot_01', x + 1.6, z, 0, 2.1, 1.37, 2200)
        place('wooden_crate_01', x - 0.8, z, 5, 1.3, 1.37, 3000)
        # Steel hood
        hood = [(-1.5, 3.3, 0.62), (1.5, 3.3, 0.62), (0.5, 4.3, 0.2), (-0.5, 4.3, 0.2)]
        back = z - d / 2 - 0.1
        pts = [P(x - 0.8 + u, y, back + (dep + 0.55)) for u, y, dep in hood]
        misc.quad('steel', [pts[0], pts[1], pts[2], pts[3]], [(0, 0)] * 4)
        misc.quad('steel', [P(x - 2.3, 3.3, back), pts[0], pts[3], P(x - 1.3, 4.3, back)], [(0, 0)] * 4)
        misc.quad('steel', [pts[1], P(x + 0.7, 3.3, back), P(x - 0.3, 4.3, back), pts[2]], [(0, 0)] * 4)
        misc.box('steel', x - 0.8, 4.28, back + 0.36, 1.0, H - 4.28, 0.72, bevel=0.01)
        misc.box('steel', x - 0.8, 3.18, back + 0.6, 3.04, 0.14, 1.2, bevel=0.01)
    elif k == 'island':
        for i in (-1, 1): place('wooden_table_02', x, z + i * p['d'] / 4, 90, (2.02, 1.85, 2.45), tris=400)
        place('wooden_crate_01', x, z - 1.6, 12, 1.5, 1.48, 3000)
        for i in range(6): place('food_apple_01', x - 0.3 + (i % 3) * 0.24, z - 0.6 + (i // 3) * 0.24, i * 50, 2.1, 1.48, 700)
        place('strawberry_chocolate_cake', x, z + 0.5, 0, 2.6, 1.48, 4000)
        place('wine_bottles_01', x + 0.1, z + 1.6, 70, 2.1, 1.48, 1500, ['bordeaux'])
    elif k == 'desk':
        w, d = p['w'], p['d']
        misc.box('panels', x, 0, z, w, 1.72, d, tile=3.8)
        misc.box('marble', x, 1.72, z, w + 0.2, 0.1, d + 0.2, tile=3.0)
        misc.box('wood', x, 0, z, w + 0.1, 0.22, d + 0.1, tile=2.0)
        place('mantel_clock_01', x - 1.9, z, 0, 2.6, 1.82, 5000)
        place('antique_ceramic_vase_01', x + 2.2, z, 0, 1.9, 1.82, 2600)
        misc.lathe('brass', x + 0.5, 1.82, z + 0.2, [(0.13, 0), (0.135, 0.02), (0.12, 0.09), (0.05, 0.14), (0.02, 0.15), (0.02, 0.17), (0.001, 0.18)], 24)
        for s in (-1, 1): misc.box('linen', x - 0.4 + s * 0.2, 1.822, z + 0.12, 0.38, 0.03, 0.5, tile=0.8, bevel=0.006)
    elif k == 'sofa': place('sofa_03', x, z, 90, (1.46, 1.6, 1.5), tris=6000)
    elif k == 'coffee':
        place('gothic_coffee_table', x, z, 0, (1.24, 1.75, 1.8), tris=5000)
        place('tea_set_01', x, z, 80, 1.5, 0.985, 4000)
    elif k == 'plant':
        place('potted_plant_04', x, z, seed * 50, 6.0, tris=6000)
    elif k == 'clock': place('vintage_grandfather_clock_01', x, z, 45, 1.75, tris=7000)
    elif k == 'washers':
        w, d = p['w'], p['d']; n = 6; s = w / n
        for i in range(n):
            u = x - w / 2 + (i + 0.5) * s
            misc.box('enamel', u, 0.04, z, s - 0.05, 1.6, d - 0.04, bevel=0.035)
            front = z - d / 2 + 0.02
            face_z = Matrix.Rotation(math.pi / 2, 4, 'X')
            misc.lathe('steel', u, 0.78, front, [(0.3, -0.01), (0.42, 0.0), (0.44, 0.03), (0.42, 0.06), (0.35, 0.07), (0.33, 0.03)], 36, lean=Matrix.Rotation(-math.pi / 2, 4, 'X') @ Matrix.Diagonal((1, 1, 1, 1)))
            misc.lathe('porthole', u, 0.78, front, [(0.35, 0.05), (0.25, 0.1), (0.12, 0.125), (0.001, 0.13)], 32, lean=Matrix.Rotation(-math.pi / 2, 4, 'X'))
            misc.box('steel', u, 1.36, front - 0.005, s - 0.2, 0.18, 0.02, bevel=0.004)
            misc.lathe('rubber', u - 0.38, 1.45, front, [(0.06, 0), (0.058, 0.05), (0.001, 0.055)], 20, lean=Matrix.Rotation(-math.pi / 2, 4, 'X'))
        for i in range(6): misc.box('linen', x + 2.0, 1.64 + i * 0.1, z, 0.78, 0.095, 0.56, tile=1.1, ry=(i % 3 - 1) * 0.05, bevel=0.035)
        place('wicker_basket_01', x - 1.6, z, 0, 2.3, 1.64, 5000)
    elif k == 'folding':
        for i in (-1, 1): place('wooden_table_02', x + i * p['w'] / 4, z, 0, (1.78, 1.75, 2.35), tris=400)
        for u, n in ((-1.35, 5), (-0.3, 8), (1.2, 4)):
            for i in range(n): misc.box(('linen', 'linen', 'jacquard')[i % 3], x + u, 1.4 + i * 0.09, z + (i % 2) * 0.02, 0.72, 0.085, 0.54, tile=1.0, ry=((i * 7) % 5 - 2) * 0.03, bevel=0.03)
    elif k == 'basket':
        place('wicker_basket_01', x, z, 30, (3.3, 6.4, 3.6), tris=4000)
        for i in range(9): misc.ball('linen', x + math.cos(i * 2.4) * 0.3, 0.72 + (i % 3) * 0.05, z + math.sin(i * 2.4) * 0.25, 0.24, 14, 0.6)
    elif k == 'bench':
        for i in (-1, 1): place('painted_wooden_bench', x + i * p['w'] / 4, z, 180, (1.46, 1.35, 1.7), tris=600)
    elif k == 'shelf':
        for s in (-1, 1):
            for i in (-1, 1): place('wooden_bookshelf_worn', x + i * p['w'] / 4, z + s * 0.24, 0 if s > 0 else 180, (1.8, 1.75, 0.8), tris=3500)
            for j, y in enumerate((0.18, 0.79, 1.4, 2.0, 2.62)):
                for i in range(4):
                    q = (i + j * 2 + (s > 0)) % 5
                    px = x - p['w'] / 2 + 0.62 + i * 1.26
                    if q < 2:
                        for u, b in ((-0.3, 'bordeaux'), (0.0, 'burgundy'), (0.3, 'champagne')): place('wine_bottles_01', px + u, z + s * 0.26, 0, 1.3, y, 260, [b])
                    elif q == 2: place('wooden_crate_01', px, z + s * 0.26, 0, (0.95, 1.0, 0.75), y, 700)
                    elif q == 3: place('brass_pot_01', px, z + s * 0.26, i * 40, 1.25, y, 500)
    elif k == 'barrel': place('wine_barrel_01', x, z, seed * 30, 1.62, tris=4200)


def piano(x, y, z):
    outline = [(-0.85, -0.75), (0.85, -0.75), (0.85, 0.05), (0.78, 0.3), (0.55, 0.45), (0.25, 0.5), (0.0, 0.62), (-0.18, 0.85), (-0.36, 1.05), (-0.62, 1.1), (-0.82, 0.95), (-0.85, 0.7)]
    def slab(y0, y1, m='lacquer', tilt=0.0):
        up = lambda u, v, h: P(x + u, h + (u + 0.85) * tilt, z - v)
        for ring in ([up(u, v, y1) for u, v in outline],):
            f = misc.bm.faces.new([misc.bm.verts.new(p) for p in ring]); f.material_index = misc.mat(m)
        f = misc.bm.faces.new([misc.bm.verts.new(up(u, v, y0)) for u, v in outline[::-1]]); f.material_index = misc.mat(m)
        for a, b in zip(outline, outline[1:] + outline[:1]): misc.quad(m, [up(*a, y0), up(*b, y0), up(*b, y1), up(*a, y1)], [(0, 0)] * 4)
    slab(y + 0.72, y + 1.12)
    slab(y + 1.14, y + 1.17, tilt=0.0) if False else slab(y + 1.16, y + 1.19, tilt=0.42)
    misc.box('lacquer', x, y + 0.72, z + 0.9, 1.7, 0.16, 0.34, bevel=0.01)
    misc.box('ivory', x, y + 0.88, z + 0.9, 1.5, 0.03, 0.26, step=0.3, bevel=0.004)
    for i in range(24):
        if i % 7 not in (2, 6): misc.box('lacquer', x - 0.72 + i * 0.0625, y + 0.905, z + 0.85, 0.028, 0.025, 0.15, bevel=0.003)
    for u, v in ((-0.7, -0.6), (0.7, -0.6), (-0.6, 0.8)): misc.lathe('lacquer', x + u, y, z - v, [(0.05, 0), (0.05, 0.04), (0.035, 0.1), (0.07, 0.6), (0.075, 0.74)], 18)
    misc.tube('brass', [(x + 0.55, y + 1.15, z - 0.1), (x + 0.72, y + 1.78, z - 0.1)], 0.012)
    misc.box('lacquer', x, y + 0.55, z + 1.0 + 0.12, 0.9, 0.1, 0.34, bevel=0.03) if False else None


def dress():
    holes()
    # Chandeliers and lamps: (model, x, z, scale, watts, colour)
    WARM, SOFT, COOL = (1, 0.64, 0.34), (1, 0.8, 0.58), (1, 0.9, 0.78)
    for model, x, z, s, watts, col in (
        ('Chandelier_03', 2, -5, 2.7, 1250, WARM), ('Chandelier_03', -4.4, -9.6, 1.7, 380, WARM), ('Chandelier_03', 8.4, 0, 1.7, 380, WARM),
        ('Chandelier_01', -14, -4.2, 2.3, 1500, WARM), ('Chandelier_01', 1, 9, 2.0, 1150, WARM),
        ('hanging_industrial_lamp', 15.6, -9.6, 1.5, 620, SOFT), ('hanging_industrial_lamp', 15.6, -5, 1.5, 620, SOFT), ('hanging_industrial_lamp', 15.6, -0.6, 1.5, 620, SOFT),
        ('hanging_industrial_lamp', -15.6, 8.6, 1.5, 620, COOL), ('hanging_industrial_lamp', -9.6, 8.8, 1.5, 620, COOL),
        ('hanging_industrial_lamp', 13.6, 8.8, 1.5, 1300, SOFT), ('hanging_industrial_lamp', 17.6, 12.3, 1.4, 1000, SOFT), ('hanging_industrial_lamp', 10, 11.8, 1.4, 950, SOFT),
    ):
        big = 'Chandelier' in model
        o = place(model, x, z, 20, s, H, 7000 if s > 2.5 else 4500 if big else 1500)
        drop = -min(v.co.z for v in o.data.vertices) + H
        lamp(x, H - drop * (0.72 if big else 1.0) - (0 if big else 0.12), z, watts, col, 0.5 if s > 2 else 0.3)
        trim.lathe('brass', x, H - 0.1, z, [(0.05, 0), (0.18, 0.05), (0.2, 0.1)], 20)

    for x, z, deg, y, s, m in ((-13, 3.8, 180, 3.0, 3.6, 'fancy_picture_frame_01'), (-10, 3.8, 180, 3.0, 2.4, 'fancy_picture_frame_01'), (-5.8, 11.9, 90, 2.8, 3.0, 'fancy_picture_frame_01'), (-5.8, 6.3, 90, 2.9, 2.6, 'ornate_mirror_01'), (6, 14, 180, 2.8, 3.0, 'fancy_picture_frame_01'), (-7.8, -4.8, 90, 2.7, 4.0, 'ornate_mirror_01'), (11.8, -4.8, -90, 2.7, 4.0, 'ornate_mirror_01'), (-8.2, -4.8, -90, 3.0, 3.6, 'fancy_picture_frame_01')):
        o = place(m, x, z, deg, s, y, 3000)
        lo = min(v.co.z for v in o.data.vertices)
        o.data.transform(Matrix.Translation((0, 0, y - lo)))
        # Hang it on the wall, not half inside it.
        a, axis = math.radians(deg), 1 if deg in (0, 180) else 0
        ds = [v.co[axis] for v in o.data.vertices]
        out = P(math.sin(a), 0, math.cos(a)) * ((max(ds) - min(ds)) / 2 + 0.015)
        o.data.transform(Matrix.Translation(out))
