# The Old Cheese Works (run by build.py): a small-town dairy factory at night.
TEX = ['creambrick', 'mintbrick', 'factorybrick', 'epoxy', 'dairytile', 'steelfloor', 'whitetile', 'corrugated', 'concretewall', 'bluemetal', 'rust', 'planks', 'wood', 'linen', 'rawplank', 'castlewall', 'jacquard']
STYLE = {
    'vats': ('creambrick', 3.2, 'mintbrick', 'epoxy', 4, 'corrugated', 3), 'cold': ('whitetile', 3, 'whitetile', 'dairytile', 3, 'corrugated', 3),
    'lab': ('whitetile', 3, 'mintbrick', 'dairytile', 3, 'corrugated', 3), 'boiler': ('factorybrick', 3, 'factorybrick', 'steelfloor', 2.2, 'concretewall', 4),
    'packing': ('creambrick', 3.2, 'mintbrick', 'epoxy', 4, 'corrugated', 3), 'dock': ('factorybrick', 3, 'concretewall', 'epoxy', 4, 'corrugated', 3),
}
DADO, MOON, SKY = 1.7, 46, (0.02, 0.022, 0.03)
SHOTS = [(-3, 0.7, 0.9, 5, 1.8, -10), (12.6, 0.9, -5, -3, 1.6, -9), (-7.4, 0.8, -2, -19, 1.6, -10), (15, 0.9, -3, 19, 1.4, -11), (-7.4, 0.8, 8, -20, 1.6, 1), (-4.6, 0.8, 3.2, 8, 1.6, 11), (15, 0.8, 11, 20, 1.5, 0)]


def trimwork():
    door_frames('bluemetal', post=((0.18, 0.1, 0, None), (0.26, 0.18, 0, 0.9)), top=((0.36, 0.12, 0, 0.2),), sill='steelfloor', tile=1.6)
    for w in CFG['walls']:  # hazard stripes on the door posts
        for d in w['doors']:
            for s in (-1, 1):
                for i in range(5): trim.box('cheese' if i % 2 else 'rubber', *along('z' if w['axis'] == 'z' else 'x', d + s * (DOOR_W / 2 + 0.05), 0.92 + i * 0.14, w['at'], 0.27, 0.14, T + 0.13), step=1, bevel=0)
    rail('greenpaint', None, DADO - 0.03, 0.07, 0.02)
    rail('concretewall', None, 0, 0.18, 0.05)
    for room, n in (('vats', 5), ('packing', 5), ('cold', 4), ('dock', 3), ('lab', 2), ('boiler', 4)):  # steel roof beams
        beams('bluemetal', room, H - 0.5, 0.1, 0.36, n, 'z' if room in ('vats', 'packing', 'cold', 'boiler') else 'x', 1.6)
        beams('bluemetal', room, H - 0.54, 0.34, 0.05, n, 'z' if room in ('vats', 'packing', 'cold', 'boiler') else 'x', 1.6)
        beams('bluemetal', room, H - 0.16, 0.34, 0.05, n, 'z' if room in ('vats', 'packing', 'cold', 'boiler') else 'x', 1.6)


def windows():
    """Wide factory windows with many small panes."""
    for x, z, deg in CFG['windows']:
        at, a = local(x, z, deg), math.radians(deg)
        w, y0, h = 3.0, 2.7, 2.7
        glow.quad('window', [P(*at(-w / 2, y0, 0.03)), P(*at(w / 2, y0, 0.03)), P(*at(w / 2, y0 + h, 0.03)), P(*at(-w / 2, y0 + h, 0.03))], [(0, 0), (1, 0), (1, 1), (0, 1)])
        for i in range(8): trim.box('greenpaint', *at(-w / 2 + i * w / 7, y0, 0.06), 0.09 if i in (0, 7) else 0.035, h, 0.07, ry=a, step=2, bevel=0)
        for i in range(6): trim.box('greenpaint', *at(0, y0 + i * h / 5 - 0.02, 0.06), w + 0.08, 0.09 if i in (0, 5) else 0.035, 0.07, ry=a, step=2, bevel=0)
        trim.box('concretewall', *at(0, y0 - 0.16, 0.1), w + 0.4, 0.14, 0.24, ry=a, tile=2)


def pipe(m, pts, r=0.09):
    """A pipe with rounded corners and flanges at the ends."""
    out = [Vector(pts[0])]
    for i in range(1, len(pts) - 1):
        a, b, c = Vector(pts[i - 1]), Vector(pts[i]), Vector(pts[i + 1])
        k = min(0.35, (a - b).length / 2, (c - b).length / 2)
        p, q = b + (a - b).normalized() * k, b + (c - b).normalized() * k
        out += [p.lerp(b, t).lerp(b.lerp(q, t), t) for t in (0, 0.25, 0.5, 0.75, 1)]
    out.append(Vector(pts[-1]))
    misc.tube(m, [tuple(p) for p in out], r, 10)
    for p, q in ((Vector(pts[0]), Vector(pts[1])), (Vector(pts[-1]), Vector(pts[-2]))):
        d = (q - p).normalized() * 0.05
        misc.tube(m, [tuple(p), tuple(p + d)], r * 1.55, 12)


def gauge(x, y, z, deg, r=0.16):
    at = local(x, z, deg)
    lean = Matrix.Rotation(math.radians(deg), 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'X')
    misc.lathe('brass', *at(0, y, 0), [(r, 0), (r * 1.08, 0.05), (r * 0.95, 0.08), (r * 0.9, 0.05)], 24, lean=lean)
    misc.lathe('enamel', *at(0, y, 0), [(r * 0.92, 0.05), (0.001, 0.051)], 24, lean=lean)
    misc.tube('rubber', [at(0, y, 0.062), at(r * 0.5, y + r * 0.5, 0.062)], 0.009, 4)


def vat(x, z, r):
    """A copper cheese kettle on legs with a domed lid, rivets, pipes and a tap."""
    for i in range(4):
        a = i / 4 * math.tau + math.pi / 4
        misc.lathe('iron', x + math.cos(a) * (r - 0.25), 0, z + math.sin(a) * (r - 0.25), [(0.14, 0), (0.14, 0.03), (0.07, 0.06), (0.07, 0.62)], 12)
    misc.lathe('copper', x, 0, z, [(0.001, 0.42), (0.5, 0.44), (r * 0.8, 0.54), (r * 0.97, 0.78), (r - 0.03, 1.0), (r - 0.03, 1.08), (r - 0.03, 1.2), (r - 0.03, 1.48), (r - 0.03, 1.64), (r - 0.03, 1.8), (r - 0.03, 1.96), (r - 0.03, 2.22), (r - 0.03, 2.38), (r - 0.03, 2.5), (r * 0.96, 2.56), (r * 0.7, 2.86), (r * 0.35, 3.06), (0.24, 3.1), (0.24, 3.24), (0.001, 3.25)], 56)
    for y in (1.0, 1.72, 2.46): misc.lathe('brass', x, y, z, [(r - 0.03, -0.045), (r + 0.015, -0.03), (r + 0.015, 0.03), (r - 0.03, 0.045)], 56)
    for y in (1.36, 2.1):
        for i in range(28):
            a = i / 28 * math.tau
            misc.ball('copper', x + math.cos(a) * (r - 0.02), y, z + math.sin(a) * (r - 0.02), 0.026, 6)
    gauge(x + 0.5, 1.95, z + math.sqrt(r * r - 0.25) - 0.02, 0, 0.15)
    misc.tube('brass', [(x, 0.75, z + r * 0.94), (x, 0.75, z + r + 0.14), (x, 0.6, z + r + 0.16)], 0.05, 10)
    pipe('steel', [(x, 3.2, z), (x, 4.6, z), (x, 4.6, -11.7)], 0.11)


def furnish(p):
    k, x, z = p['kind'], p['x'], p['z']
    seed = int(abs(x * 31 + z * 17))
    w, d, r = p.get('w', 0), p.get('d', 0), p.get('r', 0)
    if k == 'vat': vat(x, z, r)
    elif k == 'conveyor':
        misc.box('rubber', x, 1.2, z, w, 0.05, d - 0.24, step=1.2, bevel=0)
        for s in (-1, 1): misc.box('bluemetal', x, 1.08, z + s * (d / 2 - 0.08), w, 0.24, 0.07, tile=1.6, bevel=0.01)
        for i in range(24): misc.tube('steel', [(x - w / 2 + 0.2 + i * (w - 0.4) / 23, 1.16, z - d / 2 + 0.1), (x - w / 2 + 0.2 + i * (w - 0.4) / 23, 1.16, z + d / 2 - 0.1)], 0.045, 7)
        for i in range(6):
            px = x - w / 2 + 0.35 + i * (w - 0.7) / 5
            for s in (-1, 1): misc.box('bluemetal', px, 0, z + s * (d / 2 - 0.1), 0.1, 1.1, 0.1, tile=1.6, step=1.2, bevel=0.01)
            misc.box('bluemetal', px, 0.35, z, 0.07, 0.07, d - 0.2, tile=1.6, step=1.2, bevel=0)
        for i in range(9): cheesewheel(x - w / 2 + 0.8 + i * 1.18, 1.25, z + ((i * 7) % 3 - 1) * 0.05, 0.36, 0.24, ('cheese', 'cheese', 'redwax')[i % 3])
    elif k == 'gauges':
        misc.box('bluemetal', x, 0, z, w, 1.1, d, tile=1.6, bevel=0.02)
        misc.box('bluemetal', x, 1.1, z - d * 0.2, w, 1.5, d * 0.5, tile=1.6, bevel=0.02)
        for i in range(3): gauge(x - 0.55 + i * 0.55, 2.2, z + d * 0.06, 0, 0.19)
        for i in range(8): misc.ball(('redwax', 'cheese', 'greenpaint')[i % 3], x - 0.7 + i * 0.2, 1.72, z + d * 0.07, 0.045, 10)
        for i in range(5): misc.tube('steel', [(x - 0.6 + i * 0.3, 1.1, z + 0.18), (x - 0.6 + i * 0.3, 1.32, z + 0.26)], 0.018, 6)
        for i in range(3): pipe('steel', [(x - 0.5 + i * 0.5, 2.6, z - 0.15), (x - 0.5 + i * 0.5, H - 0.6, z - 0.15)], 0.06)
    elif k == 'cheeserack':
        n = 4
        for i in range(n + 1):
            for s in (-1, 1): misc.box('wood', x - w / 2 + 0.07 + i * (w - 0.14) / n, 0, z + s * (d / 2 - 0.07), 0.13, 3.5, 0.13, tile=2, step=1.2, bevel=0.012)
        for j, y in enumerate((0.3, 1.0, 1.7, 2.4, 3.1)):
            misc.box('rawplank', x, y, z, w, 0.07, d, tile=2.6, step=1.4, bevel=0.008)
            for i in range(12):
                if (i * 5 + j * 3 + seed) % 11 == 0: continue
                rr = 0.3 + ((i + j) % 3) * 0.02
                cheesewheel(x - w / 2 + 0.42 + i * (w - 0.84) / 11, y + 0.07, z, rr, 0.24, ('cheese', 'rind', 'cheese', 'redwax', 'wax')[(i * 2 + j * 3) % 5])
    elif k == 'crates': crates(x, z, w, d, seed % 3)
    elif k == 'labbench':
        place('metal_office_desk', x, z, 0, 1.76, 0, 5000, ground=True)
        place('chemistry_set', x - 0.6, z, 0, 1.75, 1.41, 9000); place('industrial_microscope', x + 1.0, z - 0.05, 200, 1.75, 1.41, 7000, ground=True)
        place('metal_stool_01', x + 0.4, z + 1.25, 20, 1.55, 0, 3000)
        cheesewheel(x + 0.35, 1.41, z + 0.3, 0.2, 0.13)
        misc.box('linen', x + 1.5, 1.41, z + 0.35, 0.4, 0.05, 0.5, tile=0.8, bevel=0.01)
    elif k == 'steelshelf':
        for q in (-1, 0, 1): place('steel_frame_shelves_01', x, z + q * d / 3, 90, 1.35, 0, 1600, ground=True)
        for j in range(4):
            for i in range(6):
                pz, y = z - d / 2 + 0.4 + i * (d - 0.8) / 5, 0.32 + j * 0.75
                if (i + j) % 3 == 0: place('plastic_crate_01', x, pz, 90, 1.4, y, 900, ground=True)
                elif (i + j) % 3 == 1: misc.lathe('glass' if False else ('enamel', 'copper', 'steel')[(i * j) % 3], x, y, pz, [(0.13, 0), (0.14, 0.03), (0.14, 0.34), (0.06, 0.42), (0.06, 0.48), (0.001, 0.48)], 16)
                else: cheesewheel(x, y, pz, 0.22, 0.16, ('redwax', 'cheese')[i % 2])
    elif k == 'gasbottles':
        for i in range(3): place('propane_tank', x + math.cos(i * 2.1) * 0.3, z + math.sin(i * 2.1) * 0.3, i * 60, 1.65, 0, 1800)
    elif k == 'boiler':
        misc.lathe('concretewall', x, 0, z, [(r, 0), (r, 0.25), (r - 0.05, 0.28), (0.001, 0.28)], 28)
        misc.lathe('rust' if x < -17 else 'bluemetal', x, 0.28, z, [(r - 0.12, 0), (r - 0.12, 0.12)] + [(r - 0.12, 0.3 + i * 0.22) for i in range(15)] + [(r * 0.8, 3.85), (r * 0.4, 4.05), (0.001, 4.1)], 40)
        for y in (0.5, 1.4, 2.4, 3.5): misc.lathe('iron', x, y, z, [(r - 0.12, -0.06), (r - 0.05, -0.05), (r - 0.05, 0.05), (r - 0.12, 0.06)], 40)
        for y in (0.95, 1.95, 2.95):
            for i in range(24): misc.ball('iron', x + math.cos(i / 24 * math.tau) * (r - 0.11), y, z + math.sin(i / 24 * math.tau) * (r - 0.11), 0.035, 6)
        fz = z + r - 0.1  # the fire door
        misc.box('iron', x, 0.6, fz, 0.95, 0.8, 0.16, bevel=0.04)
        f = glow.quad('ember', [P(x - 0.32, 0.72, fz + 0.085), P(x + 0.32, 0.72, fz + 0.085), P(x + 0.32, 1.22, fz + 0.085), P(x - 0.32, 1.22, fz + 0.085)], [(0, 0), (1, 0), (1, 1), (0, 1)])
        for i in range(5): misc.box('iron', x - 0.28 + i * 0.14, 0.7, fz + 0.1, 0.035, 0.54, 0.03, bevel=0)
        lamp(x, 1.0, fz + 0.45, 210, (1, 0.4, 0.12), 0.3)
        gauge(x + 0.45, 2.2, z + math.sqrt((r - 0.12) ** 2 - 0.2), 0, 0.2)
        pipe('rust', [(x, 4.3, z), (x, H, z)], 0.28)
        pipe('steel', [(x + 0.9, 3.4, z + 0.4), (x + 0.9, 5.2, z + 0.4), (-6.4, 5.2, z + 0.4)], 0.1)
        pipe('copper', [(x - 0.6, 3.5, z + 0.8), (x - 0.6, 4.7, z + 0.8), (x - 0.6, 4.7, 11.7)], 0.07)
    elif k == 'generator':
        place('portable_generator', x, z, 180, 2.5, 0.22, 11000, ground=True)
        misc.box('concretewall', x, 0, z, w, 0.22, d, tile=2)
    elif k == 'toolbench':
        for q in (-1, 1): place('wooden_table_02', x + q * w / 4, z, 0, (1.15, 1.6, 1.6), tris=400)
        place('drill_press_01', x + 0.7, z + 0.1, 180, 1.6, 1.28, 9000, ground=True); place('metal_tool_chest', x - 0.55, z, 180, 1.6, 1.28, 5000, ground=True)
    elif k == 'oildrum': place('Barrel_01' if seed % 2 else 'barrel_03', x, z, seed * 40, 1.6, 0, 1800, ground=True)
    elif k == 'packtable':
        for q in (-1, 1): place('wooden_table_02', x + q * w / 4, z, 0, (1.95, 1.75, 2.3), tris=400)
        for i in range(5):
            px = x - 1.75 + i * 0.87
            if i % 2: cheesewheel(px, 1.4, z + 0.1, 0.34, 0.24, ('cheese', 'redwax')[i % 4 // 2]); cheesewheel(px + 0.02, 1.64, z + 0.08, 0.33, 0.24, 'cheese')
            else: place('cardboard_box_01', px, z - 0.1, i * 17, 1.4, 1.4, 1500, ground=True)
        place('CheeseBox_01', x + 0.2, z + 0.55, 15, 2.6, 1.4, 800, ground=True)
        misc.box('linen', x - 0.7, 1.4, z + 0.5, 0.7, 0.03, 0.4, tile=1, ry=0.1, bevel=0.01)
    elif k == 'boxes':
        for i, (u, y, s, a) in enumerate(((-0.5, 0, 2.0, 4), (0.45, 0, 2.1, -6), (-0.35, 0.69, 1.8, 14), (0.4, 0.72, 1.6, -20), (0.0, 1.32, 1.5, 8))): place('cardboard_box_01', x + u * w / 2, z + (i % 2) * 0.1 - 0.05, 90 + a, s, y, 2200, ground=True)
    elif k == 'pallet':
        for i in range(6): misc.box('rawplank', x, 0.2, z - d / 2 + 0.16 + i * (d - 0.32) / 5, w, 0.05, 0.26, tile=2, step=1.2, bevel=0.008)
        for s in (-1, 0, 1): misc.box('rawplank', x + s * (w / 2 - 0.1), 0, z, 0.14, 0.2, d, tile=2, step=1.2, bevel=0.008)
        for i in range(3):
            for j in range(3):
                for q in range(2 if d > 2 else 2):
                    if j == 2 and (i + q) % 2: continue
                    cheesewheel(x - w / 2 + 0.45 + i * (w - 0.9) / 2, 0.25 + j * 0.27, z + (q - 0.5) * (d / 2 - 0.05), 0.36, 0.26, ('redwax', 'cheese', 'rind')[(i + j + q) % 3])


def dress():
    holes()
    for x, z, watts in ((-1.8, -4.8, 700), (4, -4.8, 1000), (10, -4.8, 700), (-1, 7, 700), (8.6, 7, 700), (18, 1.5, 560), (18, 8.6, 560), (-14, 6.6, 420)): pendant('hanging_industrial_lamp', x, z, 20, 1.6, 1500, watts, (1, 0.84, 0.62), 0.3)
    for x, z, ln, axis, watts in ((-14.4, -7.1, 8, 'x', 700), (-14.4, -2.9, 8, 'x', 420), (18, -8.8, 5, 'x', 420), (18, -5, 5, 'x', 420)):  # strip lights
        trim.box('whitepaint', x, 5.0, z, ln, 0.1, 0.3, step=2)
        for s in (-1, 1):
            misc_y = 4.94
            glow.quad('tube', [P(x - ln / 2 + 0.1, misc_y, z + s * 0.08 + 0.04), P(x + ln / 2 - 0.1, misc_y, z + s * 0.08 + 0.04), P(x + ln / 2 - 0.1, misc_y, z + s * 0.08 - 0.04), P(x - ln / 2 + 0.1, misc_y, z + s * 0.08 - 0.04)][::-1], [(0, 0)] * 4)
            trim.tube('iron', [(x + s * ln * 0.4, 5.1, z), (x + s * ln * 0.4, H, z)], 0.012, 4)
        for q in (-0.35, 0, 0.35): lamp(x + q * ln, 4.75, z, watts / 3, (0.82, 0.92, 1), 0.5)
    # Air duct through the big hall, with grilles
    misc.lathe('steel', -5.8, 5.7, -2.6, [(0.36, 0), (0.36, 19.6)], 24, lean=Matrix.Rotation(math.pi / 2, 4, 'Y'))
    for i in range(9): misc.lathe('steel', -5.6 + i * 2.4, 5.7, -2.6, [(0.36, 0), (0.4, 0.02), (0.4, 0.07), (0.36, 0.09)], 24, lean=Matrix.Rotation(math.pi / 2, 4, 'Y'))
    for i in range(3): pipe(('steel', 'copper', 'steel')[i], [(-5.7, 3.9 + i * 0.26, 1.7), (13.7, 3.9 + i * 0.26, 1.7)], (0.09, 0.06, 0.07)[i])
    for i in range(2): pipe(('rust', 'steel')[i], [(13.7, 3.6 + i * 0.3, 11.75), (-5.7, 3.6 + i * 0.3, 11.75)], 0.09)
    hang('rollershutter_door', 22, 9.4, -90, (2.6, 1.6, 1.0), 0, 552, ['rollershutter_door'] if False else None)
    for x, z, deg in ((-5.8, -3.6, 90), (13.8, -3.6, -90), (-6.2, 9.4, -90), (14.2, 4, 90)): hang('korean_fire_extinguisher_01', x, z, deg, 1.5, 1.0, 3500)
    for x, z, deg in ((6.8, 1.8, 180), (-12.6, -1.2, 180), (21.98, -3.4, -90)): hang('power_box_01', x, z, deg, 1.7, 1.9, 3500)
    hang('wall_clock', 7.2, 2.2, 0, 2.6, 4.2, 2500); hang('wall_clock', 1.2, 1.8, 180, 2.6, 5.0, 2500) if False else None
    place('hand_truck', 13.2, 3.4, 200, 1.6, 0, 6000, ground=True); place('WetFloorSign_01', 8.6, -6.6, 20, 1.5, 0, ground=True); place('WetFloorSign_01', -9.8, -7.1, 70, 1.5, 0, ground=True)
    place('metal_trash_can', -5.3, 2.7, 0, 1.4, 0, 3500, ['metal_trash_can'], ground=True) if False else None
    for i in range(5): cheesewheel(-20.9, 0.0 + i * 0.24, -11.2, 0.42, 0.24, ('cheese', 'redwax', 'rind')[i % 3])
    for i in range(3): cheesewheel(-19.9, 0.0 + i * 0.24, -11.3, 0.42, 0.24, ('redwax', 'cheese', 'rind')[i % 3])
