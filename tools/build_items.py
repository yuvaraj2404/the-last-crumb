"""Blender: turns the raw downloads into Gus, the rats and everything you can carry. Run through tools/build.sh."""
import bpy, os, math, sys
from mathutils import Matrix, Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW, OUT = ROOT + '/raw/', ROOT + '/raw/out/'


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def only(objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]


def load(model, parts=None, tris=None, name=None):
    """Imports a Poly Haven model as one mesh, standing on the floor, optionally only some of its parts."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=f'{RAW}models/{model}/{model}.gltf')
    new = [o for o in bpy.data.objects if o not in before]
    keep = [o for o in new if o.type == 'MESH' and (not parts or any(p in o.name for p in parts))]
    for o in new:
        if o not in keep and o.type == 'MESH':
            bpy.data.objects.remove(o)
    for o in keep:
        m = o.matrix_world.copy()
        o.parent = None
        o.matrix_world = m
    only(keep)
    if len(keep) > 1:
        bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    n = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if tris and n > tris:
        mod = o.modifiers.new('d', 'DECIMATE')
        mod.ratio = tris / n
        bpy.ops.object.modifier_apply(modifier='d')
    o.name = name or model
    return o


def fit(o, size, axis=None):
    """Centres on the floor and scales so that the longest side (or one axis) is `size` metres."""
    vs = [v.co for v in o.data.vertices]
    lo = Vector([min(v[i] for v in vs) for i in range(3)])
    hi = Vector([max(v[i] for v in vs) for i in range(3)])
    s = size / (max(hi - lo) if axis is None else (hi - lo)[axis])
    c = (lo + hi) / 2
    o.data.transform(Matrix.Scale(s, 4) @ Matrix.Translation((-c.x, -c.y, -lo.z)))
    return o


def export(path, objs, **kw):
    only(objs)
    bpy.ops.export_scene.gltf(filepath=OUT + path, export_format='GLB', use_selection=True, export_image_format='AUTO', export_yup=True, **kw)
    print('WROTE', path)


def gus():
    reset()
    bpy.ops.import_scene.fbx(filepath=RAW + 'gus/Construction_Male_05.fbx')
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    body = next(o for o in bpy.data.objects if o.type == 'MESH')
    for m, rough in zip(body.data.materials, (0.85, 0.55, 0.35)):
        part = m.name.split('_')[1]
        m.use_nodes = True
        t = m.node_tree
        t.nodes.clear()
        bsdf, out = t.nodes.new('ShaderNodeBsdfPrincipled'), t.nodes.new('ShaderNodeOutputMaterial')
        t.links.new(bsdf.outputs[0], out.inputs[0])
        bsdf.inputs['Roughness'].default_value = rough
        for kind in ('color', 'normal'):
            img = bpy.data.images.load(f'{RAW}gus/m104_{part}_{kind}.tga')
            img.scale(1024 if part != 'helmet' else 512, 1024 if part != 'helmet' else 512)
            node = t.nodes.new('ShaderNodeTexImage')
            node.image = img
            if kind == 'color':
                t.links.new(node.outputs[0], bsdf.inputs['Base Color'])
            else:
                img.colorspace_settings.name = 'Non-Color'
                nm = t.nodes.new('ShaderNodeNormalMap')
                t.links.new(node.outputs[0], nm.inputs['Color'])
                t.links.new(nm.outputs[0], bsdf.inputs['Normal'])
    arm.animation_data_create()
    for name in ('m_idle_look_around_01', 'm_walk_neutral_01', 'm_run_neutral_01'):
        before = set(bpy.data.objects)
        bpy.ops.import_scene.fbx(filepath=f'{RAW}gus/{name}.fbx')
        new = [o for o in bpy.data.objects if o not in before]
        act = next(o for o in new if o.type == 'ARMATURE').animation_data.action
        short = name.split('_')[1]
        act.name = short
        track = arm.animation_data.nla_tracks.new()
        track.name = short
        strip = track.strips.new(short, 1, act)
        if act.slots:
            strip.action_slot = act.slots[0]
        for o in new:
            bpy.data.objects.remove(o)
    arm.animation_data.action = None
    export('gus.glb', [arm, body], export_animation_mode='NLA_TRACKS', export_force_sampling=True, export_optimize_animation_size=True)


def rats():
    reset()
    objs = []
    for name, tris in (('rat_hi', 7000), ('rat_mid', 2600), ('rat_lo', 900)):
        o = load('street_rat', tris=tris, name=name)
        o.data.transform(Matrix.Scale(8.0, 4))
        objs.append(o)
    export('rat.glb', objs, export_animations=False)


def items():
    reset()
    objs = [
        fit(load('wooden_broom', tris=5000, name='broom'), 2.7, 2),
        fit(load('croissant', tris=1800, name='croissant'), 0.75),
        fit(load('brass_goblets', ['goblet_01'], 2200, 'goblet'), 0.72, 2),
        fit(load('antique_ceramic_vase_01', tris=2600, name='vase'), 1.05, 2),
        fit(load('mantel_clock_01', tris=5000, name='clock'), 1.15),
        fit(load('marble_bust_01', tris=6000, name='bust'), 1.35, 2),
        fit(load('strawberry_chocolate_cake', tris=6000, name='gateau'), 1.1),
        fit(load('wine_bottles_01', ['champagne'], 3000, 'champagne'), 1.0, 2),
        fit(load('carrot_cake', tris=2500, name='crumbcake'), 0.42),
        fit(load('food_apple_01', tris=900, name='apple'), 0.2),
        fit(load('wine_bottles_01', ['bordeaux'], 1400, 'bottle'), 0.66, 2),
    ]
    # The bottle is dragged lying down.
    b = objs[7]
    b.data.transform(Matrix.Translation((0, 0.5, 0.16)) @ Matrix.Rotation(math.pi / 2, 4, 'X'))
    objs += cake()
    for o in objs[-2:]:
        for m in o.data.materials:
            m.use_backface_culling = False
    export('items.glb', objs, export_animations=False)


def cake():
    """Two parts, so the tower can sway on its trolley."""
    import bmesh, random
    rnd = random.Random(3)

    def mat(name, color, rough, metal=0.0, sss=0.0):
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Base Color'].default_value = (*color, 1)
        b.inputs['Roughness'].default_value, b.inputs['Metallic'].default_value = rough, metal
        return m
    mats = {'fondant': mat('fondant', (0.83, 0.77, 0.68), 0.5), 'cream': mat('cream', (0.88, 0.83, 0.74), 0.38), 'gold': mat('gold', (0.8, 0.52, 0.18), 0.22, 1),
            'rose': mat('rose', (0.62, 0.2, 0.2), 0.55), 'blush': mat('blush', (0.8, 0.52, 0.46), 0.55), 'leaf': mat('leaf', (0.1, 0.17, 0.07), 0.6), 'wheel': mat('wheel', (0.015, 0.015, 0.016), 0.5)}
    names = list(mats)

    def start():
        return bmesh.new()

    def lathe(bm, m, prof, n, M=Matrix(), ridge=0.0, ridges=0, twist=0.0):
        rings = []
        for j, (r, h) in enumerate(prof):
            ring = []
            for i in range(n):
                a = i / n * math.tau + twist * j
                q = r * (1 + ridge * math.cos(a * ridges - twist * j * ridges))
                ring.append(bm.verts.new(M @ Vector((math.cos(a) * q, math.sin(a) * q, h))))
            rings.append(ring)
        for j in range(len(rings) - 1):
            for i in range(n):
                f = bm.faces.new((rings[j][i], rings[j][(i + 1) % n], rings[j + 1][(i + 1) % n], rings[j + 1][i]))
                f.smooth, f.material_index = True, names.index(m)

    def rose(bm, m, M, s):
        for k, (n, r, lean, h) in enumerate(((3, 0.1, 0.1, 0.62), (5, 0.24, 0.35, 0.56), (6, 0.4, 0.75, 0.44))):
            for i in range(n):
                a = i / n * math.tau + k * 0.7 + rnd.random() * 0.25
                R = M @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Translation((r * s, 0, 0.05 * s)) @ Matrix.Rotation(lean, 4, 'Y')
                grid = [[bm.verts.new(R @ Vector(((-0.16 * (1 - (u / 2 - 1) ** 2) + 0.1 * v * v * (0.4 + lean)) * s * (1.0), (u / 2 - 1) * (0.2 + 0.24 * math.sin(math.pi * min(1, v * 0.8 + 0.1))) * s, v * h * s * (1 - 0.12 * (u / 2 - 1) ** 2)))) for u in range(5)] for v in (0, 0.35, 0.7, 1.0)]
                for y in range(3):
                    for x in range(4):
                        f = bm.faces.new((grid[y][x], grid[y][x + 1], grid[y + 1][x + 1], grid[y + 1][x])); f.smooth, f.material_index = True, names.index(m)

    def finish(bm, name):
        me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
        for m in mats.values():
            me.materials.append(m)
        o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
        return o
    T = Matrix.Translation
    cart = start()
    lathe(cart, 'gold', [(0.001, 0.25), (0.86, 0.25), (0.92, 0.262), (0.935, 0.285), (0.92, 0.3), (0.88, 0.292), (0.001, 0.292)], 56)
    for i in range(4):
        a = math.pi / 4 + i * math.pi / 2
        M = T((math.cos(a) * 0.66, math.sin(a) * 0.66, 0.1))
        lathe(cart, 'wheel', [(0.001, -0.035), (0.085, -0.035), (0.1, -0.02), (0.1, 0.02), (0.085, 0.035), (0.001, 0.035)], 20, M @ Matrix.Rotation(math.pi / 2, 4, 'X'))
        lathe(cart, 'gold', [(0.03, 0.02), (0.03, 0.12), (0.06, 0.15)], 12, M)
    tower, y = start(), 0.0
    tiers = [(0.76, 0.5), (0.58, 0.46), (0.42, 0.42), (0.27, 0.36)]
    for t, (r, h) in enumerate(tiers):
        M = T((0, 0, y))
        lathe(tower, 'fondant', [(r, 0), (r, h - 0.05), (r - 0.012, h - 0.018), (r - 0.045, h), (0.001, h)], 64, M)
        lathe(tower, 'gold', [(r + 0.004, 0.115), (r + 0.007, 0.12), (r + 0.007, 0.145), (r + 0.004, 0.15)], 64, M)
        n = round(r * 34)
        for i in range(n):  # piped shells round the foot
            a = i / n * math.tau
            S = M @ T((math.cos(a) * (r + 0.02), math.sin(a) * (r + 0.02), 0.035)) @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Rotation(0.35, 4, 'Y')
            lathe(tower, 'cream', [(0.001, -0.035), (0.036, -0.022), (0.042, 0.004), (0.026, 0.036), (0.001, 0.062)], 12, S, 0.16, 6, 0.25)
        if t % 2 == 0:  # fine swags of cream
            for i in range(10):
                pts = [(i + k / 10) / 10 * math.tau for k in range(11)]
                for k, a in enumerate(pts):
                    drop = math.sin(k / 10 * math.pi) * 0.1
                    lathe(tower, 'cream', [(0.001, -0.014), (0.013, 0), (0.001, 0.014)], 6, M @ T((math.cos(a) * (r + 0.006), math.sin(a) * (r + 0.006), h - 0.09 - drop)))
        y += h
    base = [sum(h for _, h in tiers[:i]) for i in range(5)]
    for i in range(26):  # sugar roses climbing in a spiral
        q = i / 25
        t = min(3, int(q * 4)); r, h = tiers[t]
        a = q * 7.4 + rnd.uniform(-0.1, 0.1)
        z = base[t] + h * (q * 4 - t) * 0.75 + 0.09
        out = Matrix.Rotation(a, 4, 'Z') @ T((r + 0.012, 0, z)) @ Matrix.Rotation(math.pi / 2 - 0.35, 4, 'Y')
        rose(tower, ('rose', 'blush', 'blush')[i % 3], out, rnd.uniform(0.13, 0.19))
        for s in (-1, 1):
            L = out @ Matrix.Rotation(s * 1.3 + i, 4, 'Z') @ T((0.07, 0, 0.0))
            v = [tower.verts.new(L @ Vector(p)) for p in ((0, 0, 0), (0.05, 0.028, 0.02), (0.11, 0, 0.012), (0.05, -0.028, 0.02))]
            f = tower.faces.new(v); f.material_index = names.index('leaf')
    for i in range(7):
        a = i / 7 * math.tau
        rose(tower, ('rose', 'blush')[i % 2], T((math.cos(a) * 0.12, math.sin(a) * 0.12, base[4])) @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Rotation(0.5, 4, 'Y'), 0.19)
    rose(tower, 'blush', T((0, 0, base[4] + 0.05)), 0.26)
    return [finish(cart, 'cake_cart'), finish(tower, 'cake_tower')]


for step in (sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['gus', 'rats', 'items']):
    {'gus': gus, 'rats': rats, 'items': items}[step]()
