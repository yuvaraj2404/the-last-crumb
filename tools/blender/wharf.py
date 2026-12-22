# Smugglers' Wharf (run by build.py): a boathouse, a tavern and what is hidden behind them.
TEX = ['slats', 'plankwall', 'oldplanks', 'brownplanks', 'wetplanks', 'dockstone', 'tavernwall', 'castlewall', 'beamwood', 'water', 'planks', 'wood', 'linen', 'velvet', 'jacquard', 'rawplank']
STYLE = {
    'boathouse': ('slats', 3, 'brownplanks', 'wetplanks', 3.4, 'oldplanks', 3.4), 'tavern': ('tavernwall', 4, 'brownplanks', 'wetplanks', 3.4, 'oldplanks', 3.4),
    'netloft': ('plankwall', 3, 'plankwall', 'wetplanks', 3.4, 'oldplanks', 3.4), 'market': ('slats', 3, 'castlewall', 'dockstone', 3.2, 'oldplanks', 3.4),
    'store': ('castlewall', 3.4, 'castlewall', 'dockstone', 3.2, 'oldplanks', 3.4),
}
DADO, MOON, SKY = 1.6, 95, (0.02, 0.045, 0.06)
SHOTS = [(-1.2, 0.8, 1.2, -9, 1.8, -10), (-18.4, 0.8, 0.4, -4, 2.2, -12), (4.4, 0.8, 2, 14, 1.6, -11), (18.4, 0.8, 1.4, 8, 1.5, -9), (-8.4, 0.8, 9.6, -17, 1.4, 7), (-6, 0.8, 4.2, 4, 1.4, 12), (9.4, 0.8, 10.4, 18, 1.4, 5)]


def floors():
    p = next(q for q in CFG['props'] if q['kind'] == 'dockwater')
    x, z, w, d = p['x'], p['z'], p['w'] - 0.5, p['d'] - 0.5
    arch.quad('water', [P(x - w / 2, 0.014, z + d / 2), P(x + w / 2, 0.014, z + d / 2), P(x + w / 2, 0.014, z - d / 2), P(x - w / 2, 0.014, z - d / 2)], [(0, 0), (w / 3.4, 0), (w / 3.4, d / 3.4), (0, d / 3.4)])


def trimwork():
    door_frames('beamwood', post=((0.3, 0.2, 0, None),), top=((0.8, 0.24, 0, 0.36),), sill='oldplanks', tile=2.2, bevel=0.03)
    rail('beamwood', None, 0, 0.26, 0.08)
    rail('beamwood', ('tavern', 'market', 'store'), DADO - 0.06, 0.14, 0.1, gap=0.3)
    rail('beamwood', None, H - 0.34, 0.34, 0.2, over=True)
    for room, n, axis in (('boathouse', 7, 'z'), ('tavern', 6, 'z'), ('netloft', 4, 'z'), ('market', 5, 'z'), ('store', 4, 'z')): beams('beamwood', room, H - 0.75, 0.32, 0.4, n, axis)
    for r in CFG['rooms']:  # posts against the walls with braces up to the beams
        for axis, face, sign, a, b, doors in sides(r):
            n = max(1, round((b - a) / 3.6))
            for i in range(1, n):
                u = a + (b - a) * i / n
                if any(abs(u - q) < DOOR_W / 2 + 0.55 for q in doors): continue
                if any((abs(u - (wx if axis == 'z' else wz)) < 1.35 and abs(face - (wz if axis == 'z' else wx)) < 0.1) for wx, wz, _ in CFG['windows']): continue
                spots = CFG['homes'] + [e for t in CFG['tunnels'] for e in (t['a'], t['b'])]
                if any(abs(u - (q['x'] if axis == 'z' else q['z'])) < (1.7 if 'r' in q else 0.8) and abs(face - (q['z'] if axis == 'z' else q['x'])) < 1.5 for q in spots): continue
                trim.box('beamwood', *along(axis, u, 0, face + sign * 0.13, 0.28, H - 0.5, 0.26), tile=2.2, step=1.2, bevel=0.03)


def windows():
    """Small square panes in heavy frames, one shutter hanging open."""
    for x, z, deg in CFG['windows']:
        at, a = local(x, z, deg), math.radians(deg)
        w, y0, h = 1.9, 2.4, 2.4
        glow.quad('window', [P(*at(-w / 2, y0, 0.03)), P(*at(w / 2, y0, 0.03)), P(*at(w / 2, y0 + h, 0.03)), P(*at(-w / 2, y0 + h, 0.03))], [(0, 0), (1, 0), (1, 1), (0, 1)])
        for i in range(4): trim.box('beamwood', *at(-w / 2 + i * w / 3, y0 - 0.1, 0.08), 0.18 if i in (0, 3) else 0.06, h + 0.2, 0.14 if i in (0, 3) else 0.08, ry=a, step=1.2, tile=2)
        for i in range(4): trim.box('beamwood', *at(0, y0 + i * h / 3 - (0.12 if i == 0 else 0.03), 0.08), w + 0.3, 0.16 if i in (0, 3) else 0.06, 0.16 if i in (0, 3) else 0.08, ry=a, step=1.2, tile=2)
        for s in (-1, 1): trim.box('brownplanks', *at(s * (w / 2 + 0.62), y0 - 0.05, 0.07), 0.98, h + 0.1, 0.07, ry=a, step=1.2, tile=2)


def rowboat(x, y, z, L, W, ry=0.0, m='oldplanks', h=0.75):
    """Clinker-built rowing boat: ribs, thwarts and oars."""
    rot = lambda u, v, t: (x + u * math.cos(ry) + t * math.sin(ry), y + v, z - u * math.sin(ry) + t * math.cos(ry))
    N, M = 16, 7
    def hull(i, j, inset=0.0):
        t = i / N * 2 - 1
        wide = (W / 2 - inset) * (1 - abs(t) ** 2.6) ** 0.7 + 0.02
        q = j / M
        return rot(t * (L / 2 - inset), h * (q ** 1.5) + 0.28 * abs(t) ** 3 + inset * 0.6, wide * math.sin(q * math.pi / 2) ** 0.75)
    for side in (-1, 1):
        for inset in (0.0, 0.05):
            for i in range(N):
                for j in range(M):
                    f = lambda a, b: P(*(lambda p: p)(hull(a, b, inset))) if side == 1 else P(*rot(((a / N * 2 - 1)) * (L / 2 - inset), 0, 0)) + (P(*hull(a, b, inset)) - P(*rot(((a / N * 2 - 1)) * (L / 2 - inset), 0, 0))) @ Matrix.Identity(3)
                    pts = [hull(i, j, inset), hull(i + 1, j, inset), hull(i + 1, j + 1, inset), hull(i, j + 1, inset)]
                    if side == -1:  # mirror across the keel
                        def mir(p):
                            dx, dz = p[0] - x, p[2] - z
                            u, t = dx * math.cos(ry) - dz * math.sin(ry), dx * math.sin(ry) + dz * math.cos(ry)
                            return rot(u, p[1] - y, -t)
                        pts = [mir(p) for p in pts]
                    pts = [P(*p) for p in pts]
                    if (side == 1) == (inset > 0): pts = pts[::-1]
                    misc.quad(m, pts, [(i / 4, j / 5), ((i + 1) / 4, j / 5), ((i + 1) / 4, (j + 1) / 5), (i / 4, (j + 1) / 5)], True)
        edge = [hull(i, M) for i in range(N + 1)]
        if side == -1:
            e2 = []
            for p in edge:
                dx, dz = p[0] - x, p[2] - z
                e2.append(rot(dx * math.cos(ry) - dz * math.sin(ry), p[1] - y, -(dx * math.sin(ry) + dz * math.cos(ry))))
            edge = e2
        misc.tube('beamwood', edge, 0.045, 6)
    for u in (-0.5, 0.05, 0.55):
        ww = W * (1 - abs(u) ** 2.6) ** 0.7 * 0.92
        a, b = rot(u * L / 2, h * 0.66, 0), 0
        misc.box('brownplanks', a[0], a[1], a[2], 0.28, 0.05, ww, ry=ry, tile=2, step=1.2)
    for s in (-1, 1): misc.tube('rawplank', [rot(-L * 0.3, h * 0.86, s * 0.2), rot(L * 0.4, h * 0.94, s * 0.42)], 0.03, 6)


def furnish(p):
    k, x, z = p['kind'], p['x'], p['z']
    seed = int(abs(x * 31 + z * 17))
    w, d, r = p.get('w', 0), p.get('d', 0), p.get('r', 0)
    if k == 'dockwater':
        for s in (-1, 1):  # heavy timber around the basin
            misc.box('beamwood', x, 0, z + s * (d / 2 - 0.14), w, 0.3, 0.28, tile=2.2, bevel=0.04)
            misc.box('beamwood', x + s * (w / 2 - 0.14), 0, z, 0.28, 0.3, d - 0.56, tile=2.2, bevel=0.04)
        for u, v in ((-1, -1), (1, -1), (-1, 1), (1, 1), (1, 0), (-1, 0)):
            px, pz = x + u * (w / 2 - 0.2), z + v * (d / 2 - 0.2)
            misc.lathe('beamwood', px, 0, pz, [(0.17, 0), (0.17, 1.15), (0.14, 1.22), (0.001, 1.23)], 12)
            for q in range(4): misc.lathe('rope', px, 0.62 + q * 0.065, pz, [(0.17, -0.03), (0.21, 0), (0.17, 0.03)], 14)
        for part, tris in (('ship_pinnace_hull', 14000), ('ship_pinnace_deck', 5000), ('ship_pinnace_aft', 9000), ('ship_pinnace_details', 8000), ('ship_pinnace_rigging', 9000), ('ship_pinnace_sails', 5000)):
            pass
        ship(x - 0.9, z)
        rowboat(x + 3.1, -0.2, z + 0.8, 3.4, 1.35, 1.25)
        misc.tube('rope', [(x + 3.5, 0.55, z - 0.6), (x + 4.0, 0.42, z - 1.2), (x + 4.3, 0.75, z - 0.05)], 0.022, 5)
    elif k == 'crates': crates(x, z, w, d, seed % 3)
    elif k == 'barrel': place('wine_barrel_01', x, z, seed * 30, 1.62, tris=4200)
    elif k == 'ropepile':
        for j in range(5):
            rr = 0.52 - j * 0.05
            misc.tube('rope', [(x + math.cos(i / 24 * math.tau) * rr, 0.07 + j * 0.12, z + math.sin(i / 24 * math.tau) * rr) for i in range(25)], 0.065, 7)
    elif k == 'bar':
        misc.box('brownplanks', x, 0, z, w, 1.62, d - 0.24, tile=2.4, bevel=0.02)
        misc.box('wood', x, 1.62, z, w + 0.1, 0.12, d + 0.1, tile=2.2, bevel=0.03)
        misc.tube('brass', [(x - w / 2 + 0.1, 0.34, z + d / 2 + 0.06), (x + w / 2 - 0.1, 0.34, z + d / 2 + 0.06)], 0.035, 8)
        for i in range(7): misc.box('beamwood', x - w / 2 + 0.1 + i * (w - 0.2) / 6, 0, z + d / 2 - 0.1, 0.16, 1.6, 0.1, tile=2, step=1.2)
        for i in range(9): place('brass_goblets' if i % 3 == 0 else 'metal_jug', x - 3.9 + i * 0.95, z + 0.12 * (-1) ** i, i * 40, 0.75 if i % 3 == 0 else 1.45, 1.745, 900)
        place('bronze_whale_statue', x + 3.5, z, 60, 0.62, 1.74, 2600)
        for i, q in enumerate((-3.1, -1.9, 0.4)):  # kegs with taps
            misc.lathe('wood', x + q, 2.18, z - 0.42, [(0.3, 0), (0.4, 0.25), (0.42, 0.42), (0.4, 0.6), (0.3, 0.84), (0.001, 0.84)], 24, lean=Matrix.Rotation(-math.pi / 2, 4, 'X') @ Matrix.Rotation(math.pi, 4, 'X')) if False else None
        # Bottles on the wall behind
        for j, y in enumerate((1.5, 2.3, 3.1)):
            misc.box('wood', x, y, -13.72, w - 0.6, 0.07, 0.46, tile=2.2, bevel=0.01)
            for i in range(22):
                if (i * 5 + j * 3) % 9 == 0: continue
                place('wine_bottles_01', x - w / 2 + 0.55 + i * (w - 1.1) / 21, -13.7, i * 30, 1.5, y + 0.07, 260, [('bordeaux', 'burgundy', 'champagne')[(i + j) % 3]])
        for q in (-1, 1): misc.box('beamwood', x + q * (w / 2 - 0.3), 1.2, -13.75, 0.14, 2.6, 0.5, tile=2, step=1.2)
        for q in (-0.36, 0, 0.36): lamp(x + q * w, 3.9, -12.9, 90, (1, 0.6, 0.28), 0.2)
    elif k == 'taverntable':
        place('round_wooden_table_02', x, z, seed * 30, (2.45, 1.95, 2.45), 0, 3000)
        for i in range(3):
            a = i / 3 * math.tau + seed
            place('wooden_stool_01', x + math.cos(a) * 1.12, z + math.sin(a) * 1.12, i * 70, 1.75, 0, 1800)
        place('vintage_oil_lamp', x, z, seed, 1.15, 1.47, 3500)
        glow.ball('flame', x, 1.82, z, 0.045, 8, 1.6); lamp(x, 1.95, z, 46, (1, 0.58, 0.24), 0.08)
        for i in range(4):
            a = i * 1.57 + seed
            place('metal_jug' if i % 2 else 'brass_goblets', x + math.cos(a) * 0.55, z + math.sin(a) * 0.55, i * 50, 1.2 if i % 2 else 0.72, 1.47, 900)
    elif k == 'hearth': hearth(x, z, -90, d, w)
    elif k == 'rowboat':
        rowboat(x, 0.35, z, w, d - 0.2, 0.0, 'plankwall', 0.85)
        for s in (-1.3, 1.3): misc.box('beamwood', x + s, 0, z, 0.2, 0.4, d - 0.5, tile=2)
    elif k == 'netrack':
        for s in (-1, 1): misc.box('beamwood', x + s * (w / 2 - 0.06), 0, z, 0.12, 3.0, 0.14, tile=2, step=1.2)
        misc.tube('beamwood', [(x - w / 2, 2.92, z), (x + w / 2, 2.92, z)], 0.06, 8)
        sag = lambda u, v: (x + u, 2.9 - v * 2.5, z + 0.1 + 0.22 * math.sin(v * 2.6) * (1 + 0.25 * math.sin(u * 5)))
        for i in range(17): misc.tube('net', [sag(-w / 2 + 0.12 + i * (w - 0.24) / 16, v / 10) for v in range(11)], 0.009, 3)
        for j in range(1, 14): misc.tube('net', [sag(-w / 2 + 0.12 + i * (w - 0.24) / 16, j / 13) for i in range(17)], 0.009, 3)
        for i in range(5): misc.ball('redwax' if i % 2 else 'wax', *sag(-w / 2 + 0.3 + i * 0.5, 0.98), 0.09, 12)
    elif k == 'trestle':
        misc.box('planks', x, 1.34, z, w, 0.09, d, tile=2.2, bevel=0.02)
        for s in (-1, 1):
            for q in (-1, 1): misc.tube('beamwood', [(x + s * (w / 2 - 0.5) + q * 0.3, 0, z + q * 0.45), (x + s * (w / 2 - 0.5), 1.36, z)], 0.06, 7)
        place('seadogs_compass', x - 0.6, z + 0.2, 30, 3.0, 1.43, 3500, ground=True); place('fish_knife', x + 0.3, z + 0.3, 70, 2.4, 1.44, 900, ground=True)
        misc.box('linen', x - 0.5, 1.432, z, 1.3, 0.006, 0.9, tile=1.2, ry=0.12, bevel=0)
        place('wooden_lantern_01', x + 1.3, z - 0.2, 20, 1.5, 1.43, 3500, ground=True); lamp(x + 1.3, 1.9, z - 0.2, 60, (1, 0.6, 0.26), 0.06); glow.ball('flame', x + 1.3, 1.72, z - 0.2, 0.05, 8, 1.6)
        place('lifebuoy', x + 0.6, z, 0, 1.2, 1.5, 3000, tilt=80, ground=True) if False else None
    elif k == 'stall':
        misc.box('rawplank', x, 1.0, z, w, 0.08, d, tile=2.2, bevel=0.015)
        for s in (-1, 1):
            for q in (-1, 1): misc.box('beamwood', x + s * (w / 2 - 0.08), 0, z + q * (d / 2 - 0.08), 0.13, 3.1 if s < 0 else 2.75, 0.13, tile=2, step=1.2)
        for i in range(10):  # striped awning
            a, b = z - d / 2 - 0.15 + i * (d + 0.3) / 10, z - d / 2 - 0.15 + (i + 1) * (d + 0.3) / 10
            m = 'velvet' if i % 2 else 'linen'
            misc.quad(m, [P(x - w / 2 - 0.1, 3.12, a), P(x - w / 2 - 0.1, 3.12, b), P(x + w / 2 + 0.4, 2.68, b), P(x + w / 2 + 0.4, 2.68, a)], [(0, a), (0, b), (2, b), (2, a)])
            misc.quad(m, [P(x + w / 2 + 0.4, 2.68, a), P(x + w / 2 + 0.4, 2.68, b), P(x + w / 2 + 0.4, 2.4, b), P(x + w / 2 + 0.4, 2.46, (a + b) / 2), P(x + w / 2 + 0.4, 2.4, a)][:4], [(0, a), (0, b), (0.3, b), (0.3, a)])
        for i in range(4):
            pz = z - d / 2 + 0.55 + i * (d - 1.1) / 3
            misc.box('planks', x, 1.08, pz, w - 0.4, 0.16, 0.76, tile=2, bevel=0.01)
            if (i + seed) % 2:
                for f in range(11):  # fish on ice
                    fx, fz, a = x - 0.62 + (f % 6) * 0.25, pz + (0.17 if f > 5 else -0.17), 0.3 + (f % 3) * 0.12
                    misc.lathe('fish', fx, 1.28, fz - 0.15, [(0.001, 0), (0.05, 0.07), (0.066, 0.16), (0.04, 0.28), (0.012, 0.35), (0.05, 0.42), (0.001, 0.425)], 8, 0.55, 0, Matrix.Rotation(-math.pi / 2, 4, 'X') @ Matrix.Rotation(a, 4, 'Y'))
            else:
                for f in range(9): place('food_apple_01', x - 0.55 + (f % 5) * 0.27, pz + (0.15 if f > 4 else -0.15), f * 40, 2.1, 1.24, 450)
        candle(x + w / 2 - 0.2, 1.08, z + d / 2 - 0.25, 0.2, 0.05, 18)
    elif k == 'cannon': place('cannon_01', x, z, 80, 1.22, 0, 9000)
    elif k == 'shipshelf':
        def fill(px, y, pz, i, j):
            q = (i + j * 2) % 5
            if q == 0:
                for u, b in ((-0.3, 'bordeaux'), (0.0, 'burgundy'), (0.3, 'champagne')): place('wine_bottles_01', px + u, pz, 0, 1.3, y, 260, [b])
            elif q == 1: place('wicker_basket_02', px, pz, i * 30, 1.8, y, 2000, ground=True)
            elif q == 2: place('wooden_crate_01', px, pz, 0, (0.95, 1.0, 0.75), y, 700)
            elif q == 3: misc.tube('rope', [(px + math.cos(t / 20 * math.tau * 3) * (0.22 - t * 0.002), y + 0.05 + t * 0.006, pz + math.sin(t / 20 * math.tau * 3) * 0.2) for t in range(41)], 0.035, 6)
        shelf(x, z, w, (1, -1), fill)
    elif k == 'chest': place('treasure_chest', x, z, 180, 1.8, 0, 9000)


def ship(x, z):
    """The hidden pinnace, moored low in the water."""
    box = [v.co.copy() for part in ('hull',) for v in proto('ship_pinnace', ('ship_pinnace_hull',), 14000).vertices]
    s = 0.2
    for part, tris in (('ship_pinnace_hull', 14000), ('ship_pinnace_deck', 5000), ('ship_pinnace_aft', 9000), ('ship_pinnace_details', 9000), ('ship_pinnace_rigging', 9000), ('ship_pinnace_sails', 5000)):
        o = whole('ship_pinnace', part, tris)
        o.data.transform(Matrix.Translation(P(x, -0.62, z)) @ Matrix.Rotation(0, 4, 'Z') @ Matrix.Scale(s, 4))


def whole(model, part, tris):
    """Like place(), but the part keeps its position inside the model."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=f'{RAW}models/{model}/{model}.gltf')
    new = [o for o in bpy.data.objects if o not in before]
    bpy.context.view_layer.update()
    keep = next(o for o in new if o.type == 'MESH' and o.name.startswith(part))
    m = keep.matrix_world.copy(); keep.parent = None; keep.data.transform(m); keep.matrix_world = Matrix()
    for o in new:
        if o is not keep: bpy.data.objects.remove(o)
    n = sum(len(p.vertices) - 2 for p in keep.data.polygons)
    if n > tris:
        bpy.ops.object.select_all(action='DESELECT'); keep.select_set(True); bpy.context.view_layer.objects.active = keep
        mod = keep.modifiers.new('d', 'DECIMATE'); mod.ratio = tris / n
        bpy.ops.object.modifier_apply(modifier='d')
    PLACED.append(keep)
    return keep


def lantern(x, y, z, watts, s=1.7):
    place('wooden_lantern_01', x, z, x * 40, s, y, 4000, ground=True)
    glow.ball('flame', x, y + 0.34 * s / 1.7, z, 0.06, 8, 1.6)
    lamp(x, y - 0.14, z, watts, (1, 0.62, 0.3), 0.2)


def dress():
    holes()
    for x, z, watts in ((-2.6, -6, 1100), (-6.4, 0.2, 480), (-13, 1.2, 480), (-4, -12, 480), (-15, -12.6, 420), (-18.4, -6.6, 420), (11.5, -5.6, 760), (7, 0.8, 320), (16.6, -9.6, 420), (-13.5, 8.6, 760), (-17.6, 11.6, 380), (0.5, 6, 640), (0.5, 11.4, 520), (14, 9.6, 700), (17.6, 5.6, 420)):  # lanterns on chains
        y = 3.7 if watts > 500 else 3.3
        lantern(x, y, z, watts, 2.4 if watts > 500 else 1.8)
        trim.tube('iron', [(x, y + 0.75, z), (x, H - 0.7, z)], 0.014, 4)
    for x, z, deg, y in ((-20, -8, 90, 2.6), (3.2, -5.6, 90, 3.6), (-7.2, 11.6, -90, 2.4), (-6.8, 12.6, 90, 2.4)): hang('lifebuoy', x, z, deg, 1.5, y, 3000)
    hang('life_jacket', 2.8, -3.2, -90, 1.4, 1.8, 3000); hang('dartboard', 19.98, -11, -90, 2.0, 2.3, 3000)
    place('ocean_buoy', -18.7, -11.6, 30, 1.15, -0.02, 5000, ground=True) if False else None
    place('old_military_crate', 9.4, 12.9, 0, 1.6, 0, 5000, ground=True) if False else None
    # Bunting of fishing floats across the boathouse
    for za, zb in ((-13.6, -1.5), (-3, 2.6)):
        pts = [(-19.6 + 22 * t, 5.2 - 0.9 * 4 * t * (1 - t), za + (zb - za) * t) for t in [i / 24 for i in range(25)]]
        misc.tube('rope', pts, 0.016, 4)
        for i, q in enumerate(pts[1:-1:2]): misc.ball(('redwax', 'wax', 'cheese')[i % 3], q[0], q[1] - 0.1, q[2], 0.1, 12)
