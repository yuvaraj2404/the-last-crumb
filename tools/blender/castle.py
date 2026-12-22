# Castle Crumbleton (run by build.py).
TEX = ['castlewall', 'slab', 'flagstone', 'cryptwall', 'oldbrick', 'beamwood', 'studded', 'rugcastle', 'bannerred', 'bannerblue', 'velvet', 'linen', 'wood', 'planks', 'jacquard']
STYLE = {
    'greathall': ('castlewall', 3.4, 'castlewall', 'slab', 4.6, 'beamwood', 3), 'chapel': ('castlewall', 3.4, 'castlewall', 'slab', 4.6, 'castlewall', 4),
    'armoury': ('castlewall', 3.4, 'castlewall', 'flagstone', 3.6, 'beamwood', 3), 'gate': ('castlewall', 3.4, 'castlewall', 'flagstone', 3.6, 'beamwood', 3),
    'crypt': ('cryptwall', 3.2, 'cryptwall', 'flagstone', 3.6, 'castlewall', 4), 'scullery': ('oldbrick', 2.8, 'oldbrick', 'flagstone', 3.6, 'beamwood', 3),
}
MOON, SKY = 70, (0.012, 0.018, 0.035)
SHOTS = [(-2.2, 0.7, 1.0, 1.5, 1.5, -9), (6.5, 1.2, -11.5, -5, 1.6, 0), (-10.6, 0.8, 0.0, -16, 1.6, -9), (10.4, 0.8, -2.2, 18, 1.4, -10), (-11.4, 0.8, 11.0, -18, 1.4, 4), (10.4, 0.8, 11.4, 18, 1.4, 2), (7, 0.9, 4.2, -5, 1.6, 12)]


def floors():
    carpet('rugcastle', 0, -5.2, 6.4, 9.6, 0.012)
    carpet('rugcastle', -15, -9.8, 2.2, 5.6, 0.012)


def trimwork():
    door_frames('slab', post=((0.42, 0.26, 0, None), (0.52, 0.34, 0, 0.5)), top=((0.9, 0.26, 0, 0.5),), tile=2.6, bevel=0.03)
    for w in CFG['walls']:  # keystones
        for d in w['doors']: trim.box('castlewall', *along('z' if w['axis'] == 'z' else 'x', d, DOOR_H - 0.12, w['at'], 0.5, 0.75, T + 0.42), tile=2, bevel=0.04)
    rail('slab', None, 0, 0.34, 0.09, tile=2.6, gap=0.4)
    rail('castlewall', None, H - 0.4, 0.4, 0.2, tile=2.6, over=True)
    beams('beamwood', 'greathall', H - 0.62, 0.42, 0.5, 5)
    beams('beamwood', 'gate', H - 0.55, 0.36, 0.42, 3)
    beams('beamwood', 'armoury', H - 0.55, 0.36, 0.42, 4)
    beams('beamwood', 'scullery', H - 0.55, 0.36, 0.42, 4)
    # Stone ribs under the vaults
    beams('slab', 'chapel', H - 0.4, 0.5, 0.36, 4)
    beams('slab', 'crypt', H - 0.4, 0.5, 0.36, 3)
    for x in (-8.75, 8.75):  # props under the hall's beams
        for i in range(5):
            z = -13 + 16 * (i + 0.5) / 5
            trim.box('slab', x, H - 1.5, z, 0.36, 0.9, 0.5, tile=2, bevel=0.05)


def windows():
    """Tall pointed windows with a stone frame and iron bars."""
    for x, z, deg in CFG['windows']:
        at, a = local(x, z, deg), math.radians(deg)
        y0, h, w = 2.5, 3.3, 1.5
        arc = [(-w / 2, 0), (-w / 2, h * 0.62)] + [(-w / 2 + w * (1 - math.cos(t)) * 0.5, h * 0.62 + math.sin(t) ** 0.8 * h * 0.38) for t in [math.pi / 2 * i / 7 for i in range(1, 8)]]
        arc += [(-u, v) for u, v in arc[-2::-1]]
        f = glow.bm.faces.new([glow.bm.verts.new(P(*at(u, y0 + v, 0.03))) for u, v in arc]); f.material_index = glow.mat('window')
        for l in f.loops: l[glow.uv].uv = (0.5, 0.5)
        trim.tube('slab', [at(u * 1.06, y0 + v * 1.02, 0.08) for u, v in arc], 0.13, 8)
        trim.box('slab', *at(0, y0 - 0.16, 0.14), w + 0.7, 0.2, 0.34, ry=a, tile=2, bevel=0.03)
        for u in (-0.25, 0.25): trim.tube('iron', [at(u, y0, 0.06), at(u, y0 + h * 0.88, 0.06)], 0.022, 6)
        for v in (0.18, 0.36, 0.54, 0.7): trim.tube('iron', [at(-w / 2, y0 + h * v, 0.06), at(w / 2, y0 + h * v, 0.06)], 0.018, 6)


def flag(m, x, z, deg, y, w, h):
    """Heavy banner on a pole, hanging in soft folds."""
    at = local(x, z, deg)
    N, M = 18, 12
    grid = [[curtain.bm.verts.new(P(*at((i / N - 0.5) * w, y - h * j / M - (0.16 * w * (1 - abs(i / N - 0.5) * 2) if j == M else 0), 0.16 + math.sin(i / N * 11 + j * 0.3) * 0.035 * (0.3 + j / M)))) for i in range(N + 1)] for j in range(M + 1)]
    for j in range(M):
        for i in range(N):
            f = curtain.bm.faces.new((grid[j][i], grid[j + 1][i], grid[j + 1][i + 1], grid[j][i + 1]))
            f.smooth, f.material_index = True, curtain.mat(m)
            for l, (p, q) in zip(f.loops, ((i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j))): l[curtain.uv].uv = (p / N, 1 - q / M)
    trim.tube('iron', [at(-w / 2 - 0.15, y + 0.03, 0.17), at(w / 2 + 0.15, y + 0.03, 0.17)], 0.03, 8)
    for s in (-1, 1): trim.ball('goldfoil', *at(s * (w / 2 + 0.18), y + 0.03, 0.17), 0.06, 12)


def furnish(p):
    k, x, z = p['kind'], p['x'], p['z']
    seed = int(abs(x * 31 + z * 17))
    w, d = p.get('w', 0), p.get('d', 0)
    if k == 'banquet':
        misc.box('wood', x, 1.38, z, w, 0.14, d, tile=2.4, bevel=0.03)
        for u in (-0.42, 0, 0.42):
            for s in (-0.3, 0.3): misc.box('wood', x + s * w, 0, z + u * d, 0.16, 1.38, 0.2, tile=2, bevel=0.03)
            misc.box('wood', x, 0.32, z + u * d, w * 0.7, 0.14, 0.14, tile=2)
        misc.box('wood', x, 0.34, z, 0.14, 0.12, d * 0.84, tile=2)
        misc.box('velvet', x, 1.522, z, 0.62, 0.012, d + 0.02, tile=1.2, bevel=0)
        for s in (-1, 1): misc.box('velvet', x, 1.02, z + s * (d / 2 + 0.012), 0.62, 0.51, 0.012, tile=1.2, bevel=0)
        for i in range(6):
            pz = z - d / 2 + 0.75 + i * (d - 1.5) / 5
            for s in (-1, 1):
                misc.lathe('steel' if i % 2 else 'wood', x + s * 0.62, 1.522, pz, [(0.001, 0.004), (0.14, 0.005), (0.21, 0.03), (0.215, 0.036), (0.14, 0.016), (0.001, 0.012)], 26)
                if (i + s) % 3: place('brass_goblets', x + s * 0.36, pz + 0.26, seed * i * 20, 0.62, 1.525, 500, ['01'] if False else None)
        for i, u in enumerate((-0.3, 0.02, 0.33)): candlestick(x, 1.534, z + u * d, 0.42, 'goldfoil', 26 if i == 1 else 0)
        place('wooden_bowl_01', x + 0.05, z - 1.1, 0, 2.2, 1.53, 1500)
        for i in range(6): place('food_apple_01', x + 0.05 + math.cos(i * 1.1) * 0.16, z - 1.1 + math.sin(i * 1.1) * 0.16, i * 50, 1.9, 1.6 + (i % 2) * 0.05, 500)
        place('jug_01', x - 0.1, z + 1.25, seed, 1.9, 1.53, 1400)
        place('strawberry_chocolate_cake' if seed % 2 else 'carrot_cake', x, z + 2.6 if seed % 2 else z - 2.7, 30, 2.0, 1.53, 2500)
        for i in range(4): place('croissant', x + 0.1 * (i % 2), z + 0.5 + i * 0.13, i * 60, 1.8, 1.54, 700)
    elif k == 'dais':
        misc.box('slab', x, 0, z, w, 0.34, d, tile=3)
        misc.box('slab', x, 0.34, z - 0.2, w - 0.9, 0.24, d - 0.5, tile=3)
        misc.box('velvet', x, 0.35, z + d / 2 - 0.3, 1.5, 0.012, 0.6, tile=1.2, bevel=0)
        for s in (-1.15, 1.15):  # two thrones
            misc.box('wood', x + s, 0.58, z - 0.2, 1.2, 0.62, 1.05, tile=1.6, bevel=0.03)
            misc.box('velvet', x + s, 1.2, z - 0.14, 1.0, 0.14, 0.86, tile=1, bevel=0.05)
            misc.box('wood', x + s, 1.2, z - 0.7, 1.24, 2.2, 0.16, tile=1.6, bevel=0.03)
            misc.box('velvet', x + s, 1.45, z - 0.61, 0.92, 1.5, 0.05, tile=1, bevel=0.02)
            for q in (-1, 1):
                misc.box('wood', x + s + q * 0.54, 1.2, z - 0.15, 0.14, 0.46, 0.95, tile=1.6, bevel=0.03)
                misc.ball('goldfoil', x + s + q * 0.54, 1.72, z + 0.3, 0.09, 14)
                misc.lathe('goldfoil', x + s + q * 0.56, 3.38, z - 0.7, [(0.05, 0), (0.09, 0.05), (0.04, 0.12), (0.08, 0.2), (0.001, 0.32)], 14)
            misc.lathe('goldfoil', x + s, 3.36, z - 0.7, [(0.16, 0), (0.2, 0.08), (0.14, 0.12), (0.19, 0.28), (0.001, 0.29)], 8)
    elif k == 'hearth': hearth(x, z, 180, w, d, watts=250)
    elif k == 'pillar':
        prof = [(0.55, 0), (0.55, 0.28), (0.46, 0.36), (0.4, 0.44), (0.38, 0.5), (0.36, H - 1.5), (0.4, H - 1.42), (0.42, H - 1.3), (0.56, H - 1.0), (0.62, H - 0.7), (0.62, H - 0.6)]
        misc.lathe('slab', x, 0, z, prof, 16)
        for y in np.linspace(0.9, H - 1.7, 6): misc.lathe('slab', x, float(y), z, [(0.365, 0), (0.385, 0.03), (0.365, 0.06)], 16)
        torch(x + (-0.38 if x > 0 else 0.38), z, -90 if x > 0 else 90, 2.6, 130)
    elif k == 'pew':
        misc.box('wood', x, 0.66, z, w, 0.09, 0.52, tile=2, bevel=0.02)
        misc.box('wood', x, 0.72, z + 0.3, w, 0.86, 0.08, tile=2, bevel=0.02)
        for s in (-1, 0, 1): misc.box('wood', x + s * (w / 2 - 0.06), 0, z + 0.05, 0.1, 1.0 if s else 0.66, 0.66, tile=2, bevel=0.04)
        for s in (-1, 1): misc.ball('wood', x + s * (w / 2 - 0.06), 1.62, z + 0.3, 0.09, 12)
    elif k == 'altar':
        misc.box('slab', x, 0, z, w + 0.3, 0.2, d + 0.2, tile=3)
        misc.box('slab', x, 0.2, z, w - 0.3, 1.3, d - 0.3, tile=2.4, bevel=0.03)
        misc.box('slab', x, 1.5, z, w, 0.16, d, tile=2.4, bevel=0.03)
        misc.box('linen', x, 1.662, z, w * 0.72, 0.014, d + 0.03, tile=1.4, bevel=0)
        misc.box('linen', x, 1.0, z + d / 2 + 0.012, w * 0.72, 0.67, 0.012, tile=1.4, bevel=0)
        for s in (-1, -0.72, 0.72, 1): candlestick(x + s * 1.4, 1.67, z, 0.62 if abs(s) == 1 else 0.44, 'goldfoil', 60 if abs(s) == 1 else 0)
        place('book_encyclopedia_set_01', x, z + 0.1, 90, 1.8, 1.68, 600, ['book01'], tilt=0, roll=90, ground=True)
        place('brass_goblets', x - 0.5, z + 0.05, 0, 1.2, 1.675, 1600)
        for i in range(12): candle(x - 1.6 + i * 0.29, 0.2, z + d / 2 + 0.02, 0.14 + (i * 5 % 4) * 0.05, 0.04)
    elif k == 'statue':
        misc.box('slab', x, 0, z, 1.05, 0.9, 1.05, tile=2, bevel=0.04)
        misc.box('slab', x, 0.9, z, 0.92, 0.12, 0.92, tile=2, bevel=0.03)
        place('gothic_statue', x, z, 45 if x < -15 else -45 if z < 0 else 200, 0.82, 1.02, 6000, ground=True)
    elif k == 'cannon': place('cannon_01', x, z, 160, 1.22, 0, 9000)
    elif k == 'weapons':
        misc.box('studded', x + 0.3, 0.3, z, 0.16, 2.9, d, tile=2.4, bevel=0.02)
        misc.box('beamwood', x + 0.16, 0, z, 0.55, 0.3, d, tile=2.4, bevel=0.03)
        misc.box('beamwood', x + 0.2, 3.2, z, 0.42, 0.14, d + 0.1, tile=2.4, bevel=0.03)
        for i in range(3): hang('kite_shield', x + 0.2, z - 2 + i * 2, -90, 1.25, 1.1, 2600, ['body'])
        for i in range(4): hang('antique_estoc', x + 0.2, z - 2.75 + i * 1.83, -90, 1.5, 0.55, 1500, tilt=90)
        for i in range(2): hang('ornate_war_hammer', x + 0.2, z - 1 + i * 2, -90, 2.0, 1.6, 1500)
    elif k == 'crates': crates(x, z, w, d, seed % 3)
    elif k == 'chest':
        place('treasure_chest', x, z, 0 if z < 0 else 180, 1.95, 0, 9000)
        for i in range(26):
            a, r = i * 2.4, 0.1 * math.sqrt(i)
            misc.lathe('goldfoil', x + math.cos(a) * r * 0.9, 0.0 + (0.012 if i % 2 else 0.0), z + (0.62 if z < 0 else -0.62) + math.sin(a) * r * 0.22, [(0.001, 0), (0.05, 0), (0.05, 0.014), (0.001, 0.014)], 10)
    elif k == 'tomb':
        misc.box('slab', x, 0, z, w, 0.22, d, tile=3, bevel=0.03)
        misc.box('castlewall', x, 0.22, z, w - 0.3, 0.95, d - 0.3, tile=2.4, bevel=0.03)
        misc.box('slab', x, 1.17, z, w - 0.1, 0.2, d - 0.1, tile=3, bevel=0.05)
        place('antique_estoc', x, z, 0, 1.7, 1.39, 1500)
        place('kite_shield', x, z - 0.25, 180, 1.0, 1.42, 2600, ['body'], tilt=-90, ground=True)
        for s in (-1, 1):
            for q in (-1, 1): candle(x + s * (w / 2 - 0.2), 1.37, z + q * (d / 2 - 0.2), 0.2 + 0.06 * (s + q), 0.045)
    elif k == 'barrel': place('wine_barrel_01', x, z, seed * 30, 1.62, tris=4200)
    elif k == 'cart':
        misc.box('planks', x, 0.95, z, w, 0.1, d - 0.5, tile=2.2, bevel=0.02)
        for s in (-1, 1):
            misc.box('planks', x, 1.05, z + s * (d / 2 - 0.3), w, 0.42, 0.07, tile=2.2, bevel=0.02)
            cx, cz = x + 0.35, z + s * (d / 2 - 0.1)
            ring = [(cx + math.cos(i / 28 * math.tau) * 0.72, 0.76 + math.sin(i / 28 * math.tau) * 0.72, cz) for i in range(29)]
            misc.tube('wood', ring, 0.06, 6)
            for i in range(8): misc.tube('wood', [(cx, 0.76, cz), (cx + math.cos(i / 8 * math.tau) * 0.7, 0.76 + math.sin(i / 8 * math.tau) * 0.7, cz)], 0.032, 5)
            misc.tube('iron', [(cx, 0.76, cz - 0.12), (cx, 0.76, cz + 0.12)], 0.1, 10)
            misc.tube('wood', [(x - w / 2, 0.98, z + s * 0.45), (x - w / 2 - 0.75, 0.5, z + s * 0.4)], 0.045, 7)
        misc.tube('wood', [(x + 0.35, 0.76, z - d / 2 + 0.1), (x + 0.35, 0.76, z + d / 2 - 0.1)], 0.05, 8)
        place('wooden_crate_02', x - 0.7, z, 90, 1.35, 1.06, 1800)
        place('wooden_barrels_01', x + 0.75, z - 0.02, 0, 0.95, 1.06, 3000, ['barrel02'])
        cards('straw', x, 1.14, z, 320, 0.13, (1.5, 0.12, 0.5), 4, True)
    elif k == 'butcher':
        misc.box('wood', x, 1.24, z, w, 0.24, d, tile=2, bevel=0.03)
        for s in (-1, 1):
            for q in (-1, 1): misc.box('wood', x + s * (w / 2 - 0.2), 0, z + q * (d / 2 - 0.2), 0.24, 1.24, 0.24, tile=2, bevel=0.03)
        misc.box('wood', x, 0.42, z, w - 0.5, 0.07, d - 0.5, tile=2)
        place('brass_pot_01', x - 1.4, z, 20, 2.0, 1.48, 2000); place('brass_pot_01', x - 0.6, z + 0.3, 70, 1.5, 1.48, 1800)
        cheesewheel(x + 0.5, 1.48, z - 0.2, 0.38, 0.26); cheesewheel(x + 0.55, 1.74, z - 0.18, 0.3, 0.2, 'rind')
        place('wooden_bowl_01', x + 1.4, z + 0.3, 0, 2.2, 1.48, 1400)
        for i in range(5): place('food_apple_01', x + 1.4 + math.cos(i * 1.26) * 0.15, z + 0.3 + math.sin(i * 1.26) * 0.15, i * 60, 1.9, 1.55, 500)
        place('wooden_bucket_01', x - 1, z, 0, 1.7, 0.49, 1500); place('wicker_basket_01', x + 0.9, z, 20, 2.0, 0.49, 3500)
    elif k == 'larder':
        def fill(px, y, pz, i, j):
            q = (i + j * 2) % 5
            if q == 0: place('brass_pot_01', px, pz, i * 40, 1.25, y, 700)
            elif q == 1: cheesewheel(px - 0.2, y, pz, 0.26, 0.17); cheesewheel(px + 0.3, y, pz, 0.24, 0.17, 'redwax')
            elif q == 2: place('jug_01', px, pz, i * 70, 1.5, y, 900)
            elif q == 3:
                for u in (-0.3, 0, 0.3): place('wine_bottles_01', px + u, pz, 0, 1.3, y, 260, ['bordeaux'])
        shelf(x, z, w, (-1,), fill)


def dress():
    holes()
    candlewheel(0, -5.2, 4.5, 1.7, 1250, 14)
    candlewheel(-5.4, -9.8, 4.9, 0.95, 300, 8); candlewheel(5.4, 0.2, 4.9, 0.95, 300, 8)
    candlewheel(-15, -6, 4.4, 1.2, 560, 10); candlewheel(0, 8.2, 4.4, 1.25, 720, 10)
    pendant('lantern_chandelier_01', 15, -7, 0, 1.9, 4500, 760, (1, 0.62, 0.3), 0.25)
    pendant('lantern_chandelier_01', 15, 5.6, 0, 1.9, 4500, 720, (1, 0.6, 0.28), 0.25)
    pendant('lantern_chandelier_01', 18.6, 10.6, 0, 1.5, 3500, 360, (1, 0.6, 0.28), 0.25)
    for x, z, deg in ((-8.8, -9.6, 90), (-8.8, -1.4, 90), (8.8, -4.4, -90), (8.8, -11, -90), (-9.2, -10.6, -90), (-20.98, -1, 90), (9.2, -4.6, 90), (-9.2, 4.2, -90), (-9.2, 10.6, -90), (-8.8, 10.6, 90), (8.8, 5.2, -90), (9.2, 3, 90), (20.98, -10.9, -90)): torch(x, z, deg)
    lamp(-15.3, 3.4, 9.4, 170, (0.55, 0.72, 1), 0.6)
    for x, z, deg, m in ((-8.8, -7.6, 90, 'bannerred'), (-8.8, -2.9, 90, 'bannerblue'), (8.8, -2.2, -90, 'bannerred'), (8.8, -5.8, -90, 'bannerblue'), (-9.2, -2.4, -90, 'bannerblue')): flag(m, x, z, deg, 5.6, 1.5, 2.9)
    flag('bannerred', 0, -13, 0, 6.3, 2.6, 2.6)
    flag('bannerblue', 0, 3.2, 0, 5.4, 1.9, 2.6)
    hang('large_castle_door', 0, 13, 180, (1.85, 1.6, 1.7), 0, 5000)
    for s in (-1, 1): hang('lion_head', s * 2.6, 13, 180, 1.8, 2.3, 3500)
