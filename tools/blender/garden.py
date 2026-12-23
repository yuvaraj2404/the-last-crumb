# The Winter Garden (run by build.py): an iron glasshouse by moonlight.
TEX = ['jacquard', 'encaustic', 'terrazzo', 'brickfloor', 'mossbrick', 'soil', 'stucco', 'water', 'planks', 'wood', 'linen', 'flagstone', 'castlewall', 'velvet']
STYLE = {
    'palmhouse': ('stucco', 4, 'mossbrick', 'encaustic', 3.2, 'window', 9), 'orchids': ('stucco', 4, 'mossbrick', 'terrazzo', 2.6, 'window', 9),
    'ferns': ('stucco', 4, 'mossbrick', 'brickfloor', 2.4, 'window', 9), 'potting': ('stucco', 4, 'mossbrick', 'brickfloor', 2.4, 'window', 9),
    'terrace': ('stucco', 4, 'mossbrick', 'terrazzo', 2.6, 'window', 9), 'cafe': ('stucco', 4, 'mossbrick', 'encaustic', 3.2, 'window', 9),
}
DADO, SHELL_GLASS, MOON, SKY = 1.0, True, 70, (0.075, 0.125, 0.25)
SHOTS = [(-2.4, 0.7, 4.2, 2, 2.2, -10), (9.6, 0.9, -11.2, -4, 1.8, 0), (-10.4, 0.8, -3, -17, 1.6, -11), (12.2, 0.8, 0.2, 17, 1.8, -11), (-10.4, 0.8, 12, -17, 1.4, 2), (-7.6, 0.8, 6, 5, 1.6, 13), (12.2, 0.8, 12.8, 17, 1.4, 3)]


def floors():
    p = next(q for q in CFG['props'] if q['kind'] == 'pond')
    disc('water', p['x'], p['z'], p['r'] - 0.25, 0.016, 48, 2.2)


def trimwork():
    door_frames('whitepaint', post=((0.16, 0.12, 0, None), (0.26, 0.2, 0, 0.3)), top=((0.4, 0.14, 0, 0.18), (0.56, 0.26, 0.18, 0.08)), sill='flagstone')
    for w in CFG['walls']:  # a fan of iron over every door
        for d in w['doors']:
            f = (lambda u, y: (w['at'], y, d + u)) if w['axis'] == 'x' else (lambda u, y: (d + u, y, w['at']))
            for s in (-0.24, 0.24):
                g = (lambda u, y: (w['at'] + s, y, d + u)) if w['axis'] == 'x' else (lambda u, y: (d + u, y, w['at'] + s))
                trim.tube('whitepaint', [g(math.cos(a) * 1.4, DOOR_H + 0.26 + math.sin(a) * 1.1) for a in [math.pi * i / 16 for i in range(17)]], 0.045, 6)
                for i in range(1, 8): trim.tube('whitepaint', [g(0, DOOR_H + 0.26), g(math.cos(math.pi * i / 8) * 1.4, DOOR_H + 0.26 + math.sin(math.pi * i / 8) * 1.1)], 0.022, 5)
    rail('whitepaint', None, DADO - 0.05, 0.12, 0.16, gap=0.15)
    rail('flagstone', None, 0, 0.14, 0.06, gap=0.15)
    rail('whitepaint', None, H - 0.22, 0.22, 0.16, over=True)
    # Glazing bars: columns, thin bars and hoops up the outer walls
    for r in CFG['rooms']:
        for axis, face, sign, a, b, doors in sides(r):
            if face not in (B['x0'], B['x1'], B['z0'], B['z1']): continue
            n = max(2, round((b - a) / 1.0))
            for i in range(n + 1):
                big = i % 3 == 0
                trim.box('whitepaint', *along(axis, a + (b - a) * i / n, DADO, face + sign * (0.09 if big else 0.04), 0.13 if big else 0.045, H - DADO, 0.18 if big else 0.07), step=1.6, bevel=0.01)
            for y in (2.5, 4.0, 5.6): trim.box('whitepaint', *along(axis, (a + b) / 2, y, face + sign * 0.05, b - a, 0.07 if y != 4.0 else 0.12, 0.09), step=1.6, bevel=0.008)
        # The roof
        x0, x1, z0, z1 = r['x0'], r['x1'], r['z0'], r['z1']
        nx, nz = max(2, round((x1 - x0) / 1.5)), max(2, round((z1 - z0) / 2.4))
        for i in range(1, nx): trim.box('whitepaint', x0 + (x1 - x0) * i / nx, H - 0.1, (z0 + z1) / 2, 0.06, 0.1, z1 - z0, step=2, bevel=0)
        for i in range(1, nz):
            z = z0 + (z1 - z0) * i / nz
            trim.box('whitepaint', (x0 + x1) / 2, H - 0.34, z, x1 - x0, 0.12, 0.1, step=2, bevel=0.01)
            trim.tube('whitepaint', [(x0 + (x1 - x0) * k / 12, H - 0.36 - 0.75 * (abs(k / 6 - 1) ** 2.4), z) for k in range(13)], 0.045, 6)
        for i in range(1, nz, 1):
            for x, s in ((x0 + 0.24, 1), (x1 - 0.24, -1)):
                z = z0 + (z1 - z0) * i / nz
                trim.tube('whitepaint', [(x, H - 1.35, z), (x + s * 0.5, H - 0.75, z), (x + s * 0.95, H - 0.42, z)], 0.035, 6)


def plant(model, part, x, y, z, s, deg=0, ground=True): return place(model, x, z, deg, s, y, None, [part], ground=ground)


GREENS = (('fern_02', 'fern_02_b', 1.7), ('fern_02', 'fern_02_a', 2.3), ('fern_02', 'fern_02_d', 2.2), ('calathea_orbifolia_01', '_01_d', 3.4), ('fern_02', 'fern_02_a', 1.9), ('fern_02', 'fern_02_d', 2.6))
BLOOMS = (('flower_gazania', '_c_', 2.6), ('flower_empodium', '_a_', 1.9), ('flower_gazania', '_b_', 2.6), ('flower_empodium', '_d_', 2.4), ('flower_empodium', '_b_', 2.2), ('flower_gazania', '_d_', 2.4))


def bigleaf(x, y, z, ang, h, length, w, m='leaf'):
    """Banana leaf: a long arching blade."""
    dx, dz = math.cos(ang), math.sin(ang)
    mid = [Vector((x + dx * length * t * 0.9, y + h * (1 - (1 - t) ** 2) - 0.75 * t ** 3 * h * 0.8, z + dz * length * t * 0.9)) for t in [i / 8 for i in range(9)]]
    misc.tube(m, [tuple(p) for p in mid], 0.022, 5)
    for i in range(8):
        a, b = i / 8, (i + 1) / 8
        wa, wb = (w * math.sin(math.pi * min(1, max(0, (t - 0.18) / 0.82)) ** 0.8) for t in (a, b))
        for s in (-1, 1):
            q = lambda p, ww: P(p.x - dz * s * ww, p.y + ww * 0.28, p.z + dx * s * ww)
            misc.quad(m, [P(*mid[i]), P(*mid[i + 1]), q(mid[i + 1], wb), q(mid[i], wa)], [(0, 0), (0, 1), (1, 1), (1, 0)], True)


def bed(x, z, w, d, seed):
    """A raised bed: brick rim, dark earth, layers of plants with something tall in the middle."""
    rnd = random.Random(seed)
    for s in (-1, 1):
        misc.box('mossbrick', x, 0, z + s * (d / 2 - 0.12), w, 0.56, 0.24, tile=2.0, bevel=0.02)
        misc.box('mossbrick', x + s * (w / 2 - 0.12), 0, z, 0.24, 0.56, d - 0.48, tile=2.0, bevel=0.02)
        misc.box('flagstone', x, 0.56, z + s * (d / 2 - 0.12), w + 0.06, 0.07, 0.32, tile=2.4, bevel=0.015)
        misc.box('flagstone', x + s * (w / 2 - 0.12), 0.56, z, 0.32, 0.07, d - 0.5, tile=2.4, bevel=0.015)
    misc.box('soil', x, 0.4, z, w - 0.48, 0.1, d - 0.48, tile=1.6, step=0.5, bevel=0)
    long_x = w > d
    n = int(max(w, d) / 0.62)
    for i in range(n):
        t = (i + 0.5) / n - 0.5
        for s in (-1, 1):
            u, v = t * (max(w, d) - 0.8), s * (min(w, d) / 2 - 0.42)
            px, pz = (x + u, z + v) if long_x else (x + v, z + u)
            model, part, sc = (BLOOMS if (i + s) % 3 == 0 else GREENS)[rnd.randrange(6)]
            plant(model, part, px + rnd.uniform(-0.08, 0.08), 0.48, pz + rnd.uniform(-0.08, 0.08), sc * rnd.uniform(0.85, 1.1), rnd.uniform(0, 360))
    return rnd


def furnish(p):
    k, x, z = p['kind'], p['x'], p['z']
    seed = int(abs(x * 31 + z * 17))
    w, d, r = p.get('w', 0), p.get('d', 0), p.get('r', 0)
    if k == 'pond':
        misc.lathe('flagstone', x, 0, z, [(r - 0.05, 0), (r - 0.05, 0.14), (r - 0.05, 0.28), (r, 0.33), (r + 0.02, 0.4), (r - 0.14, 0.41), (r - 0.3, 0.4), (r - 0.26, 0.34), (r - 0.26, 0.16), (r - 0.26, 0.0)], 56)
        misc.lathe('stucco', x, 0, z, [(0.62, 0), (0.62, 0.16), (0.3, 0.26), (0.17, 0.5), (0.2, 0.86), (0.4, 0.98), (0.98, 1.16), (1.02, 1.24), (0.94, 1.24), (0.3, 1.08), (0.15, 1.2), (0.12, 1.7), (0.2, 1.8), (0.55, 1.95), (0.57, 2.02), (0.5, 2.02), (0.12, 1.9), (0.09, 2.2), (0.16, 2.32), (0.1, 2.46), (0.001, 2.6)], 40)
        for i in range(17):
            a, q = i * 2.4, r - 0.55 - (i % 4) * 0.32
            px, pz, s = x + math.cos(a) * q, z + math.sin(a) * q, 0.17 + (i % 3) * 0.05
            f = misc.bm.faces.new([misc.bm.verts.new(P(px + math.cos(-t) * s, 0.032 + (i % 3) * 0.003, pz + math.sin(-t) * s)) for t in [a + 0.25 + j / 14 * 5.8 for j in range(15)]] + [misc.bm.verts.new(P(px, 0.032, pz))])
            f.material_index = misc.mat('leaflight' if i % 2 else 'leaf')
            if i % 4 == 0:
                for ring, (n, tilt, ln) in enumerate(((9, 0.5, 0.17), (7, 1.0, 0.14), (5, 1.35, 0.1))):
                    for j in range(n):
                        b = j / n * math.tau + ring * 0.3
                        base, tip = Vector((px, 0.05, pz)), Vector((px + math.cos(b) * ln * math.cos(tilt), 0.05 + ln * math.sin(tilt), pz + math.sin(b) * ln * math.cos(tilt)))
                        m = (base + tip) / 2; side = Vector((-math.sin(b), 0, math.cos(b))) * 0.035
                        misc.quad('petalpale' if ring else 'petal', [P(*base), P(*(m + side)), P(*tip), P(*(m - side))], [(0, 0)] * 4, True)
    elif k == 'bed':
        rnd = bed(x, z, w, d, seed)
        if abs(x) < 9 and z > -8:  # blossom trees on both sides of the cake
            blossom(x, z, 0.45, 1.75, seed, 105)
        elif z < -11:
            for i, s in enumerate((-1.5, 0.1, 1.7)): palm(x + s, z + (0.1 if i % 2 else -0.15), 3.0 + (i * 7 % 3) * 0.7, 0.45, 12, 1.6)
            for i in range(9): bigleaf(x + 0.9, 0.5, z, i * 0.7 + seed, 1.9 + (i % 3) * 0.3, 1.0, 0.2, 'leaflight' if i % 3 == 0 else 'leaf')
        else:
            for q in (-1.9, 1.8): palm(x, z + q, 2.9, 0.45, 12, 1.5)
            for i in range(9): bigleaf(x, 0.5, z, i * 0.7, 2.0 + (i % 3) * 0.3, 1.05, 0.21, 'leaflight' if i % 3 == 0 else 'leaf')
            for q in (-2.4, 0.9): plant('anthurium_botany_01', '_01_b', x - 0.3, 0.48, z + q, 1.9, q * 40)
    elif k == 'planter':
        misc.lathe('castlewall', x, 0, z, [(0.4, 0), (0.42, 0.06), (0.34, 0.14), (0.36, 0.2), (0.52, 0.72), (0.6, 0.78), (0.6, 0.88), (0.52, 0.88), (0.5, 0.78), (0.001, 0.76)], 32)
        if seed % 2: palm(x, z, 1.7, 0.76, 13, 1.05, lean=0.1)
        else:
            for i in range(8): bigleaf(x, 0.76, z, i * 0.79, 1.7 + (i % 3) * 0.25, 0.75, 0.17, 'leaf' if i % 3 else 'leaflight')
        for i in range(4): plant(*GREENS[(seed + i) % 6][:2], x + math.cos(i * 1.57) * 0.32, 0.78, z + math.sin(i * 1.57) * 0.32, 0.95, i * 90)
    elif k == 'staging':
        for y, dd, off in ((1.18, d, 0), (1.62, 0.62, 0)):
            misc.box('planks', x, y, z + off, w, 0.05, dd, tile=2.0, bevel=0.01)
            for s in (-1, 1): misc.box('greenpaint', x, y - 0.05, z + off + s * (dd / 2 - 0.03), w, 0.07, 0.05, bevel=0.008)
        for i in range(4):
            px = x - w / 2 + 0.12 + i * (w - 0.24) / 3
            for s in (-1, 1): misc.tube('greenpaint', [(px, 0, z + s * (d / 2 - 0.08)), (px, 1.18, z + s * (d / 2 - 0.08))], 0.035, 6)
            misc.tube('greenpaint', [(px, 0.3, z - d / 2 + 0.08), (px, 0.3, z + d / 2 - 0.08)], 0.022, 5)
        for i in range(9):
            px = x - w / 2 + 0.35 + i * (w - 0.7) / 8
            for q, (y, oz) in enumerate(((1.23, 0.55), (1.67, 0.0), (1.23, -0.55))):
                if (i * 3 + q + seed) % 7 == 0: continue
                place('planter_pot_clay', px, z + oz, i * 40, 1.45, y, 260, ground=True)
                model, part, sc = (BLOOMS if (i + q) % 2 else GREENS)[(i * 5 + q * 2 + seed) % 6]
                plant(model, part, px, y + 0.26, z + oz, sc * 0.72, i * 77 + q * 40)
    elif k == 'plantshelf':
        for i, q in enumerate((-1, 1)): place('wooden_bookshelf_worn', x, z + q * d / 4, 90, (1.8, 1.75, 0.8), tris=3000)
        for j, y in enumerate((0.18, 0.79, 1.4, 2.0, 2.62)):
            for i in range(5):
                pz = z - d / 2 + 0.55 + i * (d - 1.1) / 4
                if (i + j * 2) % 4 == 3: place('watering_can_metal_01' if j % 2 else 'wicker_basket_01', x, pz, 90 + i * 20, 1.5, y, 1800, ground=True)
                else:
                    place('planter_pot_clay', x, pz, i * 50, 1.35, y, 260, ground=True)
                    model, part, sc = (GREENS if (i + j) % 2 else BLOOMS)[(i * 3 + j) % 6]
                    plant(model, part, x, y + 0.24, pz, sc * 0.6, i * 60)
    elif k == 'rockery':
        place('rock_moss_set_01', x, z, 30, 1.05, -0.12, 5000, ['rock04'], ground=True)
        for i in range(7): plant(*GREENS[i % 6][:2], x + math.cos(i * 0.9) * 1.05, 0.0, z + math.sin(i * 0.9) * 1.0, 1.5, i * 50)
    elif k == 'gardenbench':
        turn = 90 if d > w else 0
        for q in (-1, 1): place('painted_wooden_bench', x + (0 if turn else q * w / 4), z + (q * d / 4 if turn else 0), turn if x > 0 and z < 0 else 180 if z > 5 else turn, (1.2, 1.35, 1.6), tris=600)
    elif k == 'potbench':
        for q in (-1, 1): place('wooden_table_02', x + q * w / 4, z, 0, (1.95, 1.75, 2.2), tris=400)
        for i in range(7):
            px, pz = x - 1.8 + i * 0.5, z + (0.35 if i % 2 else -0.3)
            place('planter_pot_clay', px, pz, i * 33, 1.5, 1.4, 260, ground=True)
            if i % 3: plant(*GREENS[i % 6][:2], px, 1.68, pz, 1.2, i * 70)
        place('trowel_01', x + 1.7, z + 0.2, 40, 1.8, 1.41, 1500, ground=True); place('watering_can_metal_01', x + 1.5, z - 0.35, 120, 1.9, 1.4, 3000, ground=True)
        place('seeding_tray_01', x + 0.3, z + 0.35, 10, 2.4, 1.4, 1500, ground=True)
        place('garden_gnome', x - 1.7, z - 1.15, 160, 1.6, 0, 4000)
        cards('soil', x, 1.42, z, 60, 0.05, (1.8, 0.01, 0.6), 2, True)
    elif k == 'compost': place('compost_bags', x, z, 180, 1.42, 0, 9000, ground=True)
    elif k == 'barrel': place('wine_barrel_01', x, z, seed * 30, 1.62, tris=4200)
    elif k == 'statue':
        misc.lathe('stucco', x, 0, z, [(0.8, 0), (0.8, 0.14), (0.62, 0.22), (0.56, 0.3), (0.54, 1.0), (0.62, 1.08), (0.7, 1.16), (0.7, 1.24), (0.001, 1.24)], 8)
        place('concrete_cat_statue', x, z, 160, 6.2, 1.24, 9000, ground=True)
        for i in range(10): plant(*BLOOMS[i % 6][:2], x + math.cos(i * 0.63) * 0.72, 0.0, z + math.sin(i * 0.63) * 0.72, 1.5, i * 50)
    elif k == 'cafetable':
        misc.lathe('stucco', x, 1.3, z, [(0.001, 0), (0.72, 0), (0.75, 0.03), (0.72, 0.06), (0.001, 0.06)], 36)
        misc.lathe('iron', x, 0, z, [(0.4, 0), (0.42, 0.03), (0.09, 0.12), (0.05, 0.3), (0.05, 1.1), (0.16, 1.28), (0.001, 1.3)], 20)
        for i in range(3):
            a = i / 3 * math.tau + seed
            place('gallinera_chair', x + math.cos(a) * 0.95, z + math.sin(a) * 0.95, -math.degrees(a) - 90, 1.6, 0, 2600)
        place('tea_set_01', x, z, seed * 20, 1.35, 1.365, 2600)
        candle(x + 0.45, 1.36, z - 0.2, 0.16, 0.05, 14)
    elif k == 'coffeecart': place('CoffeeCart_01', x + 0.05, z, -90, 1.12, 0, 14000)


def lantern_string(a, b, y, sag, n, watts):
    """Little warm lamps on a wire."""
    pts = [(a[0] + (b[0] - a[0]) * t, y - sag * 4 * t * (1 - t), a[1] + (b[1] - a[1]) * t) for t in [i / 16 for i in range(17)]]
    trim.tube('iron', pts, 0.012, 4)
    for i in range(n):
        t = (i + 0.5) / n
        x, yy, z = a[0] + (b[0] - a[0]) * t, y - sag * 4 * t * (1 - t), a[1] + (b[1] - a[1]) * t
        trim.lathe('brass', x, yy - 0.12, z, [(0.02, 0.12), (0.035, 0.08), (0.001, 0.04)], 8)
        glow.ball('flame', x, yy - 0.12, z, 0.055, 10, 1.25)
    for t in (0.25, 0.75): lamp(a[0] + (b[0] - a[0]) * t, y - sag * 0.8 - 0.25, a[1] + (b[1] - a[1]) * t, watts, (1, 0.62, 0.3), 0.3)


def dress():
    holes()
    for x, z, s, wt in ((1, -3.2, 1.9, 900), (-14.5, -8, 1.5, 800), (15.5, -6, 1.5, 620), (-14.5, 6, 1.5, 820), (1, 9.6, 1.5, 620), (15.5, 7.4, 1.5, 620)): pendant('lantern_chandelier_01', x, z, 0, s * 1.15, 3500, wt, (1, 0.72, 0.42), 0.25)
    lantern_string((-8.6, 4.6), (10.6, 4.6), 5.2, 0.7, 13, 60); lantern_string((-8.6, -7), (10.6, -7), 5.6, 0.8, 13, 60)
    lantern_string((-8.6, 13.4), (10.6, 6), 5.0, 0.6, 13, 50); lantern_string((11.4, 1.6), (19.6, 13), 4.9, 0.6, 9, 50)
    # Moonlight through the glass roof: the bars and leaves draw its pattern on the floor
    s = bpy.data.lights.new('moonsun', 'SUN'); s.energy, s.color, s.angle = 2.1, (0.5, 0.66, 1), math.radians(1.2)
    o = bpy.data.objects.new('moonsun', s); o.rotation_euler = Euler((math.radians(34), math.radians(18), 0)); scene.collection.objects.link(o)
    # Climbers on the inner walls
    rnd = random.Random(11)
    for x, z, deg in ((-8.8, -3.4, 90), (10.8, -5.4, -90), (-3, 4.8, 180), (4.4, 5.2, 0), (-9.2, 6, -90), (11.2, -5, 90), (11.2, 4, 90), (-12, -1.8, 0)):
        at = local(x, z, deg)
        for j in range(5):
            u, y, pts = rnd.uniform(-0.8, 0.8), 0.1, []
            while y < rnd.uniform(3.6, 6):
                pts.append(at(u, y, 0.05)); y += 0.3; u += rnd.uniform(-0.16, 0.16)
            misc.tube('barkskin', pts, 0.014, 4)
            for q in pts[1:]:
                for _ in range(7):
                    c = at(0, 0, 0); v = P(q[0] + rnd.uniform(-0.16, 0.16), q[1] + rnd.uniform(-0.18, 0.18), q[2] + rnd.uniform(-0.16, 0.16)); s1 = 0.075 * rnd.uniform(0.6, 1.2)
                    n = P(math.sin(math.radians(deg)), 0.25, math.cos(math.radians(deg))) - P(0, 0, 0); a = n.orthogonal().normalized(); b = n.cross(a).normalized(); an = rnd.uniform(0, 6.28)
                    e, f = a * math.cos(an) + b * math.sin(an), b * math.cos(an) - a * math.sin(an)
                    misc.quad('leaf' if rnd.random() < 0.7 else 'leaflight', [v - e * s1, v + f * s1 * 0.7, v + e * s1 * 1.2, v - f * s1 * 0.7], [(0, 0), (1, 0), (1, 1), (0, 1)])
    # Fallen petals under the blossom trees
    for x, z in ((-5.6, -4), (7.6, -5.2)): cards('petalpale', x, 0.02, z, 260, 0.05, (2.4, 0.004, 3.2), 5, True)
