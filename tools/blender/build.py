"""Blender: builds one map from shared/maps.js, bakes real bounced light, exports raw/out/<map>.glb and <map>-light.png.
    Blender -b --python tools/blender/build.py -- <map> [--quick] [--shot]
Every map has its own file next to this one with its materials (STYLE, TEX) and furniture (furnish, dress); it is run inside this file.
Floors and walls get a lightmap (second UV set). Furniture stores its light in vertex colours.
Both are saved as sqrt(light / SCALE) so that 8 bits are enough."""
import bpy, bmesh, json, math, os, random, sys, time
import numpy as np
from mathutils import Matrix, Vector, Euler

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
RAW, OUT = ROOT + '/raw/', ROOT + '/raw/out/'
MAP = sys.argv[sys.argv.index('--') + 1]
CFG = json.load(open(RAW + 'maps.json'))[MAP]
QUICK, SHOT = '--quick' in sys.argv, '--shot' in sys.argv
LM, SAMPLES, VSAMPLES = (1024, 32, 24) if QUICK else (3072, 700, 1600)
random.seed(7)
H, DOOR_H, DOOR_W, T = CFG['height'], CFG['door'], CFG['doorWidth'], CFG['wallThickness']
B = CFG['bounds']
FILE = 'light' if MAP == 'hotel' else MAP + '-light'

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
P = lambda x, y, z: Vector((x, -z, y))  # game axes (y up) to Blender axes (z up)



def material(name, tex=None, color=(1, 1, 1), rough=0.5, metal=0.0, alpha=1.0, emit=None, double=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.use_backface_culling = not double
    t = m.node_tree
    t.nodes.clear()
    b, out = t.nodes.new('ShaderNodeBsdfPrincipled'), t.nodes.new('ShaderNodeOutputMaterial')
    t.links.new(b.outputs[0], out.inputs[0])
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value, b.inputs['Metallic'].default_value, b.inputs['Alpha'].default_value = rough, metal, alpha
    if emit:
        b.inputs['Emission Color'].default_value = (*emit[0], 1)
        b.inputs['Emission Strength'].default_value = emit[1]
    if tex:
        def image(kind, data):
            n = t.nodes.new('ShaderNodeTexImage')
            n.image = bpy.data.images.load(f'{RAW}tex/{tex}_{kind}.jpg', check_existing=True)
            if data:
                n.image.colorspace_settings.name = 'Non-Color'
            return n
        t.links.new(image('Diffuse', False).outputs[0], b.inputs['Base Color'])
        sep = t.nodes.new('ShaderNodeSeparateColor')
        t.links.new(image('arm', True).outputs[0], sep.inputs[0])
        t.links.new(sep.outputs[1], b.inputs['Roughness'])
        t.links.new(sep.outputs[2], b.inputs['Metallic'])
        nm = t.nodes.new('ShaderNodeNormalMap')
        t.links.new(image('nor_gl', True).outputs[0], nm.inputs['Color'])
        t.links.new(nm.outputs[0], b.inputs['Normal'])
    return m

MAT = {}
for name, args in {
    'brass': dict(color=(0.72, 0.47, 0.17), rough=0.24, metal=1), 'steel': dict(color=(0.62, 0.63, 0.65), rough=0.3, metal=1), 'copper': dict(color=(0.78, 0.36, 0.2), rough=0.26, metal=1), 'iron': dict(color=(0.05, 0.05, 0.055), rough=0.5, metal=0.7),
    'goldfoil': dict(color=(0.83, 0.55, 0.2), rough=0.2, metal=1), 'lacquer': dict(color=(0.006, 0.006, 0.008), rough=0.07), 'enamel': dict(color=(0.82, 0.81, 0.78), rough=0.18), 'ivory': dict(color=(0.8, 0.76, 0.66), rough=0.3),
    'whitepaint': dict(color=(0.74, 0.77, 0.74), rough=0.38), 'greenpaint': dict(color=(0.05, 0.16, 0.11), rough=0.36), 'rubber': dict(color=(0.02, 0.02, 0.022), rough=0.6), 'porthole': dict(color=(0.012, 0.018, 0.025), rough=0.05),
    'pearl': dict(color=(0.86, 0.8, 0.74), rough=0.16), 'blush': dict(color=(0.78, 0.46, 0.42), rough=0.18), 'wax': dict(color=(0.86, 0.79, 0.62), rough=0.4), 'cheese': dict(color=(0.86, 0.56, 0.13), rough=0.42), 'rind': dict(color=(0.62, 0.4, 0.16), rough=0.7), 'redwax': dict(color=(0.5, 0.03, 0.03), rough=0.25),
    'leaf': dict(color=(0.05, 0.15, 0.035), rough=0.42, double=True), 'leaflight': dict(color=(0.13, 0.27, 0.06), rough=0.45, double=True), 'petal': dict(color=(0.86, 0.42, 0.52), rough=0.6, double=True), 'petalpale': dict(color=(0.93, 0.72, 0.76), rough=0.6, double=True), 'barkskin': dict(color=(0.09, 0.055, 0.04), rough=0.85),
    'rope': dict(color=(0.42, 0.31, 0.18), rough=0.9), 'net': dict(color=(0.2, 0.25, 0.2), rough=0.9, double=True), 'fish': dict(color=(0.42, 0.48, 0.52), rough=0.18, metal=0.55), 'straw': dict(color=(0.55, 0.4, 0.15), rough=0.9, double=True), 'coal': dict(color=(0.015, 0.012, 0.012), rough=0.9),
    'glass': dict(color=(1, 1, 1), rough=0.02, alpha=0.16, double=True), 'window': dict(color=(0, 0, 0), rough=0.05), 'void': dict(color=(0.004, 0.003, 0.003), rough=1),
    'flame': dict(color=(0, 0, 0), emit=((1, 0.55, 0.18), 12)), 'ember': dict(color=(0, 0, 0), emit=((1, 0.42, 0.12), 3)), 'tube': dict(color=(0, 0, 0), emit=((0.85, 0.93, 1), 6)),
}.items(): MAT[name] = material(name, **args)
DOUBLE = ('linen', 'velvet', 'bannerred', 'bannerblue')


# ---------- shapes ----------

class Shape:
    """Collects faces with materials and tiling UVs (in metres per repeat)."""

    def __init__(self, name):
        self.bm = bmesh.new()
        self.uv = self.bm.loops.layers.uv.new('UVMap')
        self.name, self.mats = name, []

    def mat(self, m):
        if m not in self.mats:
            self.mats.append(m)
        return self.mats.index(m)

    def quad(self, m, pts, uvs, smooth=False):
        f = self.bm.faces.new([self.bm.verts.new(p) for p in pts])
        f.material_index, f.smooth = self.mat(m), smooth
        for l, uv in zip(f.loops, uvs):
            l[self.uv].uv = uv
        return f

    def box(self, m, x, y, z, w, h, d, tile=2.0, ry=0.0, step=0.7, bevel=0.012):
        """Box centred on x, z standing on y, cut into cells so that vertex light has detail."""
        rot = Matrix.Rotation(ry, 4, 'Z')
        base = P(x, y, z)
        sub = bmesh.new()
        uvl = sub.loops.layers.uv.new('UVMap')
        bmesh.ops.create_cube(sub, size=1)
        for v in sub.verts:
            v.co = Vector((v.co.x * w, v.co.y * d, (v.co.z + 0.5) * h))
        if bevel:
            bmesh.ops.bevel(sub, geom=sub.edges[:], offset=min(bevel, w / 4, h / 4, d / 4), segments=1, affect='EDGES')
        for axis, size, lo in ((0, w, -w / 2), (1, d, -d / 2), (2, h, 0)):
            n = max(1, round(size / step))
            for i in range(1, n):
                co = Vector((0, 0, 0)); co[axis] = lo + size * i / n
                no = Vector((0, 0, 0)); no[axis] = 1
                bmesh.ops.bisect_plane(sub, geom=sub.verts[:] + sub.edges[:] + sub.faces[:], plane_co=co, plane_no=no)
        sub.normal_update()
        for f in sub.faces:
            a = max(range(3), key=lambda i: abs(f.normal[i]))
            for l in f.loops:
                c = l.vert.co
                # Grain runs along the longest side.
                u, v = ((c.y, c.z), (c.x, c.z), (c.x, c.y))[a]
                l[uvl].uv = (u / tile + x * 0.37, v / tile + z * 0.21)
            f.material_index = self.mat(m)
        me = bpy.data.meshes.new('t')
        sub.to_mesh(me)
        sub.free()
        me.transform(Matrix.Translation(base) @ rot)
        self.bm.from_mesh(me)
        bpy.data.meshes.remove(me)

    def lathe(self, m, x, y, z, prof, n=32, squash=1.0, ry=0.0, lean=None, tile=0):
        """Turned shape from (radius, height) pairs. tile = metres per repeat, for big things made of stone."""
        wide = max(r for r, _ in prof) * math.tau / tile if tile else 4
        far = [0]
        for (r0, h0), (r1, h1) in zip(prof, prof[1:]): far.append(far[-1] + (math.hypot(r1 - r0, h1 - h0) / tile if tile else 1))
        rings = []
        M = Matrix.Translation(P(x, y, z)) @ (lean or Matrix()) @ Matrix.Rotation(ry, 4, 'Z')
        for r, h in prof:
            rings.append([self.bm.verts.new(M @ Vector((math.cos(i / n * math.tau) * r, math.sin(i / n * math.tau) * r * squash, h))) for i in range(n)])
        for j in range(len(rings) - 1):
            for i in range(n):
                k = (i + 1) % n
                f = self.bm.faces.new((rings[j][i], rings[j][k], rings[j + 1][k], rings[j + 1][i]))
                f.material_index, f.smooth = self.mat(m), True
                for l, uv in zip(f.loops, ((i / n * wide, far[j]), ((i + 1) / n * wide, far[j]), ((i + 1) / n * wide, far[j + 1]), (i / n * wide, far[j + 1]))):
                    l[self.uv].uv = uv

    def ball(self, m, x, y, z, r, n=20, sy=1.0):
        self.lathe(m, x, y, z, [(max(1e-4, math.sin(a) * r), -math.cos(a) * r * sy) for a in [math.pi * i / (n // 2) for i in range(n // 2 + 1)]], n)

    def tube(self, m, pts, r, n=8, tile=0):
        """Round bar through a list of game-space points. tile = metres per repeat, if its material has a picture."""
        pts = [P(*p) for p in pts]
        far = [0]
        for p, q in zip(pts, pts[1:]): far.append(far[-1] + (q - p).length)
        turns = max(1, round(r * math.tau / tile)) if tile else 0
        rings = []
        for i, p in enumerate(pts):
            d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
            a = d.orthogonal().normalized() if not rings else (axis - d * axis.dot(d)).normalized()
            axis, b = a, d.cross(a)
            rings.append([self.bm.verts.new(p + (a * math.cos(k / n * math.tau) + b * math.sin(k / n * math.tau)) * r) for k in range(n)])
        # Outside must face out, whichever way the points run.
        c, q = rings[0][0].co, rings[0][1].co
        flip = 1 if (q - c).cross(rings[1][0].co - c).dot(c - pts[0]) > 0 else -1
        for j in range(len(rings) - 1):
            for i in range(n):
                k = (i + 1) % n
                f = self.bm.faces.new((rings[j][i], rings[j][k], rings[j + 1][k], rings[j + 1][i])[::flip])
                f.material_index, f.smooth = self.mat(m), True
                for l, (a, b) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))[::flip]):
                    l[self.uv].uv = (a / n * turns, far[b] / tile) if tile else (0, 0)

    def done(self):
        me = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(me)
        self.bm.free()
        for m in self.mats:
            me.materials.append(MAT[m])
        o = bpy.data.objects.new(self.name, me)
        scene.collection.objects.link(o)
        return o

# ---------- the map's own file ----------

DADO, SHELL_GLASS, MOON, SKY = 1.9, False, 38, (0.02, 0.025, 0.04)
floors = trimwork = windows = dress = lambda: None
own_shell = None  # a map without rooms builds its own ground and walls
exec(compile(open(f'{HERE}/{MAP}.py').read(), f'{MAP}.py', 'exec'), globals())

# ---------- floors, walls and ceilings (lightmapped) ----------
room_faces = {}
arch, trim, glow, misc = Shape('arch'), Shape('trim'), Shape('glow'), Shape('misc')
curtain, cloth, glassware = Shape('curtain'), Shape('cloth'), Shape('glassware')


def sides(r):
    for axis, at, sign, a, b in (('z', r['z0'], 1, r['x0'], r['x1']), ('z', r['z1'], -1, r['x0'], r['x1']), ('x', r['x0'], 1, r['z0'], r['z1']), ('x', r['x1'], -1, r['z0'], r['z1'])):
        outer = at in ((B['z0'], B['z1']) if axis == 'z' else (B['x0'], B['x1']))
        doors = [] if outer else sorted(d for w in CFG['walls'] if w['axis'] == axis and w['at'] == at for d in w['doors'] if a < d < b)
        yield axis, at + (0 if outer else T / 2 * sign), sign, a, b, doors


def wall(m, axis, face, sign, a, b, y0, y1, tile):
    p, e = (b, a) if (sign < 0) == (axis == 'z') else (a, b)
    at = (lambda s, y: P(s, y, face)) if axis == 'z' else (lambda s, y: P(face, y, s))
    into = glow if m == 'window' else arch
    into.quad(m, [at(p, y0), at(e, y0), at(e, y1), at(p, y1)], [(p / tile, y0 / tile), (e / tile, y0 / tile), (e / tile, y1 / tile), (p / tile, y1 / tile)])


def shell():
    """STYLE: room -> wall, metres per repeat, lower wall, floor, metres per repeat, ceiling, metres per repeat."""
    for r in CFG['rooms']:
        w, wt, dado, fl, ft, ce, ct = STYLE[r['id']]
        x0, x1, z0, z1 = r['x0'], r['x1'], r['z0'], r['z1']
        arch.quad(fl, [P(x0, 0, z1), P(x1, 0, z1), P(x1, 0, z0), P(x0, 0, z0)], [(x0 / ft, -z1 / ft), (x1 / ft, -z1 / ft), (x1 / ft, -z0 / ft), (x0 / ft, -z0 / ft)])
        (glow if ce == 'window' else arch).quad(ce, [P(x0, H, z0), P(x1, H, z0), P(x1, H, z1), P(x0, H, z1)], [(x0 / ct, z0 / ct), (x1 / ct, z0 / ct), (x1 / ct, z1 / ct), (x0 / ct, z1 / ct)])
        for axis, face, sign, a, b, doors in sides(r):
            outer = face in (B['x0'], B['x1'], B['z0'], B['z1'])
            cuts = [a] + [v for d in doors for v in (d - DOOR_W / 2, d + DOOR_W / 2)] + [b]
            for i in range(0, len(cuts), 2):
                wall(dado, axis, face, sign, cuts[i], cuts[i + 1], 0, DADO, 3.8 if 'panels' in dado else wt)
                wall('window' if SHELL_GLASS and outer else w, axis, face, sign, cuts[i], cuts[i + 1], DADO, H, wt)
            for d in doors:
                wall(w, axis, face, sign, d - DOOR_W / 2, d + DOOR_W / 2, DOOR_H, H, wt)


def carpet(m, x, z, w, d, y):
    arch.quad(m, [P(x - w / 2, y, z + d / 2), P(x + w / 2, y, z + d / 2), P(x + w / 2, y, z - d / 2), P(x - w / 2, y, z - d / 2)], [(0, 0), (1, 0), (1, 1), (0, 1)])


def disc(m, x, z, r, y, n=48, tile=None):
    f = arch.bm.faces.new([arch.bm.verts.new(P(x + math.cos(-i / n * math.tau) * r, y, z + math.sin(-i / n * math.tau) * r)) for i in range(n)])
    f.material_index = arch.mat(m)
    for l in f.loops:
        v = l.vert.co
        l[arch.uv].uv = (0.5 + (v.x - x) / (2 * r), 0.5 + (v.y + z) / (2 * r)) if not tile else (v.x / tile, v.y / tile)


def along(axis, mid, y, at, ln, h, dep):
    """Box arguments for something that runs along a wall."""
    return (mid, y, at, ln, h, dep) if axis == 'z' else (at, y, mid, dep, h, ln)


def door_frames(m, post=((0.2, 0.12, 0, None), (0.3, 0.2, 0, 0.42)), top=((0.44, 0.14, 0, 0.26), (0.66, 0.3, 0.26, 0.09)), sill=None, tile=2.2, bevel=0.012):
    for w in CFG['walls']:
        for d in w['doors']:
            ax = 'z' if w['axis'] == 'z' else 'x'
            trim.box(sill or m, *along(ax, d, 0, w['at'], DOOR_W, 0.018, T + 0.1), tile=tile, step=0.4, bevel=0)
            for s in (-1, 1):
                for ww, dep, y, h in post: trim.box(m, *along(ax, d + s * (DOOR_W / 2 + ww / 2 - 0.08), y, w['at'], ww, h or DOOR_H + 0.1, T + dep), tile=tile, step=0.5, bevel=bevel)
            for ww, dep, y, h in top: trim.box(m, *along(ax, d, DOOR_H + y, w['at'], DOOR_W + ww, h, T + dep), tile=tile, step=0.5, bevel=bevel)


def rail(m, rooms, y, h, dep, tile=2.4, gap=0.12, over=False):
    """A strip along the walls: skirting, dado rail, cornice (over = runs above the doors)."""
    for r in CFG['rooms']:
        if rooms and r['id'] not in rooms: continue
        for axis, face, sign, a, b, doors in sides(r):
            cuts = [a, b] if over else [a] + [v for d in doors for v in (d - DOOR_W / 2 - gap, d + DOOR_W / 2 + gap)] + [b]
            for i in range(0, len(cuts), 2):
                trim.box(m, *along(axis, (cuts[i] + cuts[i + 1]) / 2, y, face + sign * dep / 2, cuts[i + 1] - cuts[i], h, dep), tile=tile, step=0.9)


def beams(m, room, y, w, h, count, axis='x', tile=2.4):
    """Ceiling beams across a room. axis = the direction they run in."""
    r = next(q for q in CFG['rooms'] if q['id'] == room)
    a0, a1, b0, b1 = (r['x0'], r['x1'], r['z0'], r['z1']) if axis == 'x' else (r['z0'], r['z1'], r['x0'], r['x1'])
    for i in range(count):
        at = b0 + (b1 - b0) * (i + 0.5) / count
        trim.box(m, *along('z' if axis == 'x' else 'x', (a0 + a1) / 2, y, at, a1 - a0, h, w), tile=tile, step=1.0, bevel=0.03)


def local(x, z, deg):
    """Placement helper: (along the wall, height, out from the wall) to game space."""
    a = math.radians(deg)
    return lambda u, y, out: (x + math.cos(a) * u + math.sin(a) * out, y, z - math.sin(a) * u + math.cos(a) * out)


def on_wall(p):
    r = next(r for r in CFG['rooms'] if r['x0'] < p['x'] < r['x1'] and r['z0'] < p['z'] < r['z1'])
    axis, face, sign = min(((ax, fc, sg) for ax, fc, sg, *_ in sides(r)), key=lambda s: abs((p['z'] if s[0] == 'z' else p['x']) - s[1]))
    return (p['x'], face, 0 if sign > 0 else 180) if axis == 'z' else (face, p['z'], 90 if sign > 0 else -90)


def hole(p, w, h, rim):
    at = local(*on_wall(p))
    arc = [(-w / 2, 0)] + [(-math.cos(a) * w / 2, h - w / 2 + math.sin(a) * w / 2) for a in [math.pi * i / 16 for i in range(17)]] + [(w / 2, 0)]
    f = glow.bm.faces.new([glow.bm.verts.new(P(*at(u, y, 0.085 if rim != 'home' else 0.09))) for u, y in arc[::-1]])
    f.material_index = glow.mat('void')
    f = glow.bm.faces.new([glow.bm.verts.new(P(*at(u * 0.55, y * 0.55, 0.095))) for u, y in arc[::-1]])
    f.material_index = glow.mat('ember')
    trim.tube('brass' if rim != 'home' else 'wood', [at(u, y, 0.09) for u, y in arc], 0.055 if rim != 'home' else 0.11, 10)
    return at


def holes(rim='wood', mat='jacquard'):
    """Tunnels and the two rat holes with their lamps and door mats."""
    for t in CFG['tunnels']:
        for p in (t['a'], t['b']): hole(p, 0.8, 0.85, 'brass')
    out = [hole(p, 2.3, 1.75, 'home') for p in CFG['homes']]
    for home, u in [(h, u) for h in out for u in (-1.28, 1.28)]:
        x, y, z = home(u, 1.5, 0.22)
        trim.lathe('brass', x, y, z, [(0.001, 0), (0.1, 0.02), (0.11, 0.05), (0.03, 0.08)], 18)
        glow.ball('flame', x, y + 0.2, z, 0.06, 12, 1.6)
        trim.lathe('glass', x, y + 0.05, z, [(0.05, 0), (0.1, 0.1), (0.09, 0.24), (0.06, 0.32)], 18)
        trim.tube('brass', [home(u, 1.5, 0), home(u, 1.46, 0.12), home(u, 1.5, 0.22)], 0.02)
    for home in out:
        x, y, z = home(0, 0, 0.85)
        trim.box('jacquard', x, 0, z, 1.0, 0.03, 1.9, tile=1.0, bevel=0)
    for home in out: lamp(*home(0, 0.7, 0.6), 110, (1, 0.5, 0.2), 0.3)


# ---------- scanned models ----------

protos = {}


def proto(model, parts=None, tris=None, ground=False):
    key = f'{model} {parts} {tris} {ground}'
    if key in protos:
        return protos[key]
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=f'{RAW}models/{model}/{model}.gltf')
    new = [o for o in bpy.data.objects if o not in before]
    bpy.context.view_layer.update()  # or a scale on a parent is missed
    keep = [o for o in new if o.type == 'MESH' and (not parts or any(p in o.name for p in parts))]
    for o in keep:
        m = o.matrix_world.copy(); o.parent = None; o.matrix_world = m
    for o in new:
        if o not in keep:
            bpy.data.objects.remove(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in keep: o.select_set(True)
    bpy.context.view_layer.objects.active = keep[0]
    if len(keep) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if o.data.shape_keys: o.shape_key_clear()  # or it cannot be thinned out
    n = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if tris and n > tris:
        mod = o.modifiers.new('d', 'DECIMATE'); mod.ratio = tris / n
        bpy.ops.object.modifier_apply(modifier='d')
    vs = np.array([v.co for v in o.data.vertices])
    o.data.transform(Matrix.Translation(-Vector(((vs[:, 0].min() + vs[:, 0].max()) / 2, (vs[:, 1].min() + vs[:, 1].max()) / 2, vs[:, 2].min() if ground else 0))))
    protos[key] = o.data
    bpy.data.objects.remove(o)
    return protos[key]


PLACED = []


def place(model, x, z, deg=0, scale=1.0, y=0.0, tris=None, parts=None, tilt=0, ground=False, roll=0):
    """scale: number, or (width, height, depth) in the model's own directions."""
    s = scale if isinstance(scale, tuple) else (scale,) * 3
    o = bpy.data.objects.new(model, proto(model, parts, tris, ground).copy())
    o.data.transform(Matrix.Translation(P(x, y, z)) @ Matrix.Rotation(math.radians(deg), 4, 'Z') @ Matrix.Rotation(math.radians(tilt), 4, 'X') @ Matrix.Rotation(math.radians(roll), 4, 'Y') @ Matrix.Diagonal((s[0], s[2], s[1], 1)))
    scene.collection.objects.link(o)
    PLACED.append(o)
    return o


LIGHTS = []


def lamp(x, y, z, watts, color=(1, 0.66, 0.36), size=0.15):
    d = bpy.data.lights.new('l', 'POINT')
    d.energy, d.color, d.shadow_soft_size = watts, color, size
    o = bpy.data.objects.new('l', d)
    o.location = P(x, y, z)
    scene.collection.objects.link(o)
    LIGHTS.append(o)


def hang(model, x, z, deg, scale, y, tris=3000, parts=None, tilt=0):
    """Puts something on a wall, not half inside it. y = its lowest point."""
    o = place(model, x, z, deg, scale, y, tris, parts, tilt)
    lo = min(v.co.z for v in o.data.vertices)
    o.data.transform(Matrix.Translation((0, 0, y - lo)))
    a, axis = math.radians(deg), 1 if deg in (0, 180) else 0
    ds = [v.co[axis] for v in o.data.vertices]
    o.data.transform(Matrix.Translation(P(math.sin(a), 0, math.cos(a)) * ((max(ds) - min(ds)) / 2 + 0.015)))
    return o


def pendant(model, x, z, deg, scale, tris, watts, color, size=0.3, low=1.0, y=None):
    """A lamp that hangs from the ceiling, with its light."""
    o = place(model, x, z, deg, scale, y or H, tris)
    drop = -min(v.co.z for v in o.data.vertices) + (y or H)
    lamp(x, (y or H) - drop * low - (0.12 if low == 1 else 0), z, watts, color, size)


def wineglass(x, y, z, s=1.0):
    glassware.lathe('glass', x, y, z, [(0.085 * s, 0), (0.08 * s, 0.008), (0.012 * s, 0.02 * s), (0.011 * s, 0.2 * s), (0.05 * s, 0.24 * s), (0.092 * s, 0.33 * s), (0.09 * s, 0.42 * s), (0.07 * s, 0.5 * s)], 18)


def tablecloth(x, z, r, top, drop, seed):
    """Heavy linen: flat on the table, then falling in uneven folds."""
    n, rnd = 120, random.Random(seed)
    ph = [rnd.random() * 6.28 for _ in range(4)]
    rings = []
    for q, dy in [(0.0, 0)] + [(r * k, 0) for k in (0.35, 0.7, 0.96)] + [(r + 0.015, -0.012), (r + 0.03, -0.05)]:
        rings.append([(q, dy)] * n)
    for j in range(1, 9):
        s = j / 8
        ring = []
        for i in range(n):
            a = i / n * math.tau
            w = math.sin(a * 13 + ph[0]) + 0.6 * math.sin(a * 21 + ph[1]) + 0.5 * math.sin(a * 7 + ph[2])
            ring.append((r + 0.035 + s * (0.07 + 0.055 * w), -0.05 - s * drop * (1 + 0.03 * math.sin(a * 4 + ph[3]))))
        rings.append(ring)
    vs = [[misc_v(x + math.cos(i / n * math.tau) * q, top + dy, z + math.sin(i / n * math.tau) * q) for i, (q, dy) in enumerate(ring)] for ring in rings[1:]]
    mid = misc_v(x, top, z)
    uv = lambda v: ((v.co.x - x) / 1.4 + (v.co.z - top) * 0.3, (v.co.y + z) / 1.4 + (v.co.z - top) * 0.3)
    def face(*v):
        f = cloth.bm.faces.new(v); f.smooth, f.material_index = True, cloth.mat('linen')
        for l in f.loops: l[cloth.uv].uv = uv(l.vert)
    for i in range(n):
        k = (i + 1) % n
        face(mid, vs[0][k], vs[0][i])
        for j in range(len(vs) - 1): face(vs[j][i], vs[j][k], vs[j + 1][k], vs[j + 1][i])


misc_v = lambda x, y, z: cloth.bm.verts.new(P(x, y, z))


def candle(x, y, z, h=0.3, r=0.035, watts=0):
    misc.lathe('wax', x, y, z, [(r, 0), (r, h), (r * 0.4, h + 0.004), (0.001, h)], 12)
    glow.ball('flame', x, y + h + 0.05, z, r * 0.8, 8, 2.0)
    if watts: lamp(x, y + h + 0.1, z, watts, (1, 0.6, 0.28), 0.05)


def candlestick(x, y, z, h=0.5, m='brass', watts=0):
    misc.lathe(m, x, y, z, [(0.12, 0), (0.125, 0.015), (0.05, 0.05), (0.022, 0.09), (0.03, h * 0.5), (0.02, h * 0.55), (0.024, h * 0.92), (0.07, h), (0.065, h + 0.012), (0.001, h + 0.01)], 18)
    candle(x, y + h, z, 0.24, 0.03, watts)


def torch(x, z, deg, y=2.7, watts=160):
    """Burning torch in an iron holder on a wall."""
    at = local(x, z, deg)
    trim.box('iron', *at(0, y - 0.1, 0.03), 0.16, 0.5, 0.06, ry=math.radians(deg))
    trim.tube('iron', [at(0, y, 0.02), at(0, y - 0.02, 0.2), at(0, y + 0.12, 0.3)], 0.025)
    trim.lathe('iron', *at(0, y + 0.1, 0.3), [(0.03, 0), (0.09, 0.1), (0.12, 0.26), (0.1, 0.26), (0.001, 0.2)], 12)
    trim.lathe('oldwood' if 'oldwood' in MAT else 'barkskin', *at(0, y - 0.35, 0.3), [(0.03, 0), (0.045, 0.6), (0.001, 0.6)], 10)
    for i, (dy, r) in enumerate(((0.34, 0.095), (0.48, 0.065), (0.6, 0.035))): glow.ball('flame', *at(0.012 * (-1) ** i, y + dy, 0.3), r, 10, 1.7)
    lamp(*at(0, y + 0.5, 0.5), watts, (1, 0.5, 0.18), 0.12)


def candlewheel(x, z, y, r, watts, n=10, m='iron'):
    """Iron wheel full of candles on chains."""
    ring = [(x + math.cos(i / 40 * math.tau) * r, y, z + math.sin(i / 40 * math.tau) * r) for i in range(41)]
    trim.tube(m, ring, 0.045, 6)
    for i in range(4):
        a = i / 4 * math.tau
        trim.tube(m, [(x, y, z), (x + math.cos(a) * r, y, z + math.sin(a) * r)], 0.03, 6)
        trim.tube(m, [(x + math.cos(a) * r, y, z + math.sin(a) * r), (x, y + 1.5, z)], 0.014, 5)
    trim.tube(m, [(x, y + 1.5, z), (x, H, z)], 0.02, 5)
    trim.lathe(m, x, y - 0.12, z, [(0.001, 0), (0.09, 0.04), (0.1, 0.16), (0.03, 0.24)], 14)
    for i in range(n):
        a = (i + 0.5) / n * math.tau
        cx, cz = x + math.cos(a) * r, z + math.sin(a) * r
        trim.lathe(m, cx, y + 0.02, cz, [(0.03, 0), (0.09, 0.03), (0.085, 0.045), (0.001, 0.04)], 12)
        candle(cx, y + 0.06, cz, 0.24, 0.034)
    lamp(x, y + 0.5, z, watts, (1, 0.6, 0.28), r * 0.7)


def hearth(x, z, deg, w, d, m='castlewall', watts=420):
    """Open fireplace. deg = the way it faces."""
    at, a = local(x, z, deg), math.radians(deg)
    bx = lambda mm, u, y, out, ww, h, dd, **k: misc.box(mm, *at(u, y, out), ww, h, dd, ry=a, **k)
    for s in (-1, 1): bx(m, s * (w / 2 - 0.3), 0, 0, 0.6, 2.1, d, tile=2.4, bevel=0.03)
    bx(m, 0, 2.1, 0, w, 0.45, d, tile=2.4, bevel=0.03)
    bx('beamwood', 0, 2.55, 0.05, w + 0.3, 0.16, d + 0.2, tile=2, bevel=0.02)
    bx(m, 0, 2.7, -d * 0.12, w * 0.72, H - 2.7, d * 0.7, tile=2.4, step=0.8)
    bx('coal', 0, 0, -d / 2 + 0.06, w - 1.1, 2.1, 0.1)
    bx('coal', 0, 0, 0, w - 1.1, 0.06, d)
    for i in range(5): misc.tube('barkskin', [at(-0.6 + i * 0.1, 0.16 + (i % 2) * 0.14, -0.2 + i * 0.08), at(0.6 - (i % 3) * 0.12, 0.16 + ((i + 1) % 2) * 0.14, 0.15 - i * 0.06)], 0.085, 8)
    for i in range(16):  # tongues of flame, tall in the middle
        u, o = -0.62 + (i * 0.383) % 1.24, -0.2 + (i * 0.23) % 0.4
        t = (1 - abs(u) / 0.75) * (0.55 + (i * 7 % 5) * 0.13)
        glow.lathe('flame', *at(u, 0.26, o), [(0.001, 0), (0.075, 0.05), (0.085, 0.14), (0.05, 0.3 + t * 0.2), (0.022, 0.42 + t * 0.42), (0.001, 0.5 + t * 0.6)], 7, 0.6, a)
    lamp(*at(0, 0.8, 0.45), watts, (1, 0.46, 0.15), 0.3)


def crates(x, z, w, d, seed=0):
    """A pile of wooden crates that fills w by d."""
    s = min(w, d)
    place('wooden_crate_01', x - w / 2 + s * 0.45, z, 4 + seed * 7, s * 1.05, 0, 3000, ground=True)
    top = max(v.co.z for v in PLACED[-1].data.vertices)
    if w - s * 0.9 > 0.5: place('wooden_crate_01', x + w / 2 - (w - s * 0.9) / 2, z + 0.03, -8, (min(1.0, (w - s * 0.9)) * 1.0, 0.8, s * 0.95), 0, 2500, ground=True)
    place('wooden_crate_01', x - w / 2 + s * 0.48, z - 0.02, 20 + seed * 9, s * 0.72, top, 2500, ground=True)


def shelf(x, z, w, faces=(1, -1), fill=None, m=3500):
    """Worn bookcases; fill(px, y, pz, i, j) puts something on a board."""
    n = max(1, round(w / 2.5))
    for s in faces:
        off = 0.24 * s if len(faces) > 1 else 0
        for i in range(n): place('wooden_bookshelf_worn', x - w / 2 + (i + 0.5) * w / n, z + off, 0 if s > 0 else 180, (1.8 * (w / n) / 2.5, 1.75, 0.8), tris=m)
        for j, y in enumerate((0.18, 0.79, 1.4, 2.0, 2.62)):
            for i in range(round(w / 1.25)):
                if fill: fill(x - w / 2 + 0.62 + i * 1.26, y, z + off * 1.08, i, j)


def cheesewheel(x, y, z, r=0.32, h=0.2, m='cheese', ry=0.0):
    misc.lathe(m, x, y, z, [(0.001, 0), (r * 0.93, 0), (r, h * 0.18), (r * 1.01, h * 0.5), (r, h * 0.82), (r * 0.93, h), (0.001, h)], 22, ry=ry)


def cards(m, x, y, z, n, size, spread, seed=0, flat=False):
    """A cloud of small leaves or petals: n quads in an ellipsoid of half-size spread."""
    rnd = random.Random(seed)
    for _ in range(n):
        while True:
            q = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1)))
            if 0.35 < q.length < 1: break
        c = P(x + q.x * spread[0], y + q.z * spread[1], z + q.y * spread[2])
        a = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 0.15 if flat else 1))).normalized()
        b = a.cross(Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1)))).normalized()
        s = size * rnd.uniform(0.6, 1.25)
        misc.quad(m, [c - a * s, c + b * s * 0.6, c + a * s, c - b * s * 0.6], [(0, 0), (1, 0), (1, 1), (0, 1)], True)


def frond(m, x, y, z, ang, length, droop, width, n=9):
    """A palm leaf: a bent rib with leaflets on both sides."""
    dx, dz = math.cos(ang), math.sin(ang)
    pts = []
    for i in range(n + 1):
        t = i / n
        out = length * t * (1 - 0.25 * t)
        pts.append(Vector((x + dx * out, y + length * 0.55 * t - droop * t * t, z + dz * out)))
    misc.tube(m, [tuple(p) for p in pts], 0.018, 4)
    for i in range(1, n + 1):
        t = i / n
        w = width * math.sin(math.pi * min(1, t * 0.92 + 0.08)) + 0.05
        p, q = pts[i - 1].lerp(pts[i], 0.2), pts[i - 1].lerp(pts[i], 0.95)
        for s in (-1, 1):
            tip = q + Vector((-dz * s * w + dx * w * 0.35, -w * 0.28, dx * s * w + dz * w * 0.35))
            misc.quad(m, [P(*p), P(*q), P(*tip), P(*(p.lerp(tip, 0.62)))], [(0, 0), (1, 0), (1, 1), (0, 1)], True)


def palm(x, z, h, y=0.0, n=13, length=1.7, m='leaf', lean=0.25):
    a = x * 3.1 + z
    trunk = [(x + math.cos(a) * lean * (i / 7) ** 2, y + h * i / 7, z + math.sin(a) * lean * (i / 7) ** 2) for i in range(8)]
    misc.tube('barkskin', trunk, 0.1, 9)
    for i in range(8): misc.lathe('barkskin', *trunk[i], [(0.1, -0.03), (0.13, 0), (0.1, 0.05)], 9)
    tx, ty, tz = trunk[-1]
    for i in range(n): frond(m if i % 3 else 'leaflight', tx, ty, tz, i / n * math.tau * 1.62 + a, length * (0.8 + (i % 4) * 0.1), length * (0.55 + (i % 5) * 0.17), 0.42)


def branches(m, start, direction, length, r, depth, rnd, tips):
    """A tree that splits into smaller and smaller branches."""
    pts, d = [start], direction.normalized()
    for i in range(4):
        d = (d + Vector((rnd.gauss(0, 0.16), rnd.gauss(0.05, 0.1), rnd.gauss(0, 0.16)))).normalized()
        pts.append(pts[-1] + d * length / 4)
    misc.tube(m, [tuple(p) for p in pts], r, 7 if depth > 1 else 5, 0.9 if m == 'bark' else 0)
    if not depth: return tips.append(pts[-1])
    for i in range(3 if depth > 1 else 2):
        a = i / 3 * math.tau + rnd.random() * 2
        branches(m, pts[-1], d + Vector((math.cos(a) * 0.85, 0.12, math.sin(a) * 0.85)), length * 0.74, r * 0.62, depth - 1, rnd, tips)
    if depth > 1: tips.append(pts[-1])


def blossom(x, z, y=0.0, h=1.7, seed=3, petals=150):
    rnd, tips = random.Random(seed), []
    branches('barkskin', Vector((x, y, z)), Vector((0.1, 1, 0.05)), h, 0.15, 3, rnd, tips)
    for i, t in enumerate(tips): cards('petal' if i % 3 else 'petalpale', t.x, t.y, t.z, petals, 0.085, (0.62, 0.42, 0.62), seed * 100 + i)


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


# ---------- build ----------

for t in TEX: MAT[t] = material(t, t, double=t in DOUBLE)
(own_shell or shell)()
floors()
trimwork()
windows()
for p in CFG['props']: furnish(p)
dress()
ARCH = arch.done()
for x, z, deg in CFG['windows']:
    d = bpy.data.lights.new('moon', 'AREA')
    d.shape, d.size, d.size_y, d.energy, d.color = 'RECTANGLE', 1.8, 3.0, MOON, (0.42, 0.58, 1)
    o = bpy.data.objects.new('moon', d)
    o.location = P(*local(x, z, deg)(0, 3.9, 0.45))
    o.rotation_euler = Euler((math.pi / 2, 0, math.radians(deg)), 'XYZ')
    scene.collection.objects.link(o)

SHAPES = [s.done() for s in (trim, curtain, misc, cloth) if s.mats]
if not glassware.mats: glassware.quad('glass', [P(0, -9, 0), P(0.01, -9, 0), P(0.01, -9, 0.01), P(0, -9, 0.01)], [(0, 0)] * 4)
GLASS, GLOW = glassware.done(), glow.done()
print('BUILT', len(PLACED), 'models')
use = {}
for o in PLACED: use[o.name.split('.')[0]] = use.get(o.name.split('.')[0], 0) + sum(len(p.vertices) - 2 for p in o.data.polygons)
print('USE', sorted(use.items(), key=lambda k: -k[1])[:9])

# One mesh per room and material keeps draw calls low and lets rooms out of view be skipped.
def by_room(objs, tag):
    out, groups = [], {r['id']: [o for o in objs if o.get('room') == r['id']] for r in CFG['rooms']}
    for r in CFG['rooms']:
        inside = groups[r['id']]
        if not inside: continue
        bpy.ops.object.select_all(action='DESELECT')
        for o in inside: o.select_set(True)
        bpy.context.view_layer.objects.active = inside[0]
        if len(inside) > 1: bpy.ops.object.join()
        o = bpy.context.view_layer.objects.active
        o.name = f'{tag}_{r["id"]}'
        out.append(o)
    return out


def room_of(co):
    x, z = co.x, -co.y
    return next((r['id'] for r in CFG['rooms'] if r['x0'] <= x <= r['x1'] and r['z0'] <= z <= r['z1']), CFG['main'])


def split_rooms(o, tag):
    """Cuts one mesh into a mesh per room by face centre."""
    ids = [room_of(p.center + p.normal * 0.05) for p in o.data.polygons]
    out = []
    for r in CFG['rooms']:
        if r['id'] not in ids: continue
        c = o.copy(); c.data = o.data.copy(); scene.collection.objects.link(c)
        bm = bmesh.new(); bm.from_mesh(c.data); bm.faces.ensure_lookup_table()
        bmesh.ops.delete(bm, geom=[bm.faces[i] for i, q in enumerate(ids) if q != r['id']], context='FACES')
        bm.to_mesh(c.data); bm.free()
        c.name, c['room'] = f'{tag}_{r["id"]}', r['id']
        out.append(c)
    bpy.data.objects.remove(o)
    return out


for o in PLACED:
    vs = o.data.vertices
    o['room'] = room_of(sum((v.co for v in vs), Vector()) / len(vs))
def refine(o, limit=0.42):
    """Light is stored per corner, so big flat faces need more corners or they come out in dark patches."""
    if len(o.data.polygons) > 9000: return
    bm = bmesh.new(); bm.from_mesh(o.data)
    for _ in range(3):
        long = [e for e in bm.edges if e.calc_length() > limit]
        if not long or len(bm.faces) > 14000: break
        bmesh.ops.subdivide_edges(bm, edges=long, cuts=1, use_grid_fill=False)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    bm.to_mesh(o.data); bm.free()


for o in PLACED: refine(o)
pieces = [q for s in SHAPES for q in split_rooms(s, 's')]
PROPS = by_room(PLACED + pieces, 'props')
print('TRIS', {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in PROPS})

# ---------- a look before the long bake ----------

if SHOT:
    scene.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'METAL'; prefs.get_devices()
    for d in prefs.devices: d.use = d.type == 'METAL'
    scene.cycles.device, scene.cycles.samples, scene.cycles.use_denoising = 'GPU', 24, True
    scene.world = bpy.data.worlds.new('w'); scene.world.use_nodes = True
    scene.world.node_tree.nodes['Background'].inputs[0].default_value = (*SKY, 1)
    GLOW.visible_shadow = GLASS.visible_shadow = False
    scene.render.resolution_x, scene.render.resolution_y = 720, 450
    scene.view_settings.view_transform = 'AgX'; scene.view_settings.exposure = 0.6
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); scene.collection.objects.link(cam); scene.camera = cam
    cam.data.angle = math.radians(82)
    for i, (x, y, z, tx, ty, tz) in enumerate(SHOTS):
        cam.location = P(x, y, z); cam.rotation_euler = (P(tx, ty, tz) - P(x, y, z)).to_track_quat('-Z', 'Y').to_euler()
        scene.render.image_settings.file_format = 'JPEG'
        scene.render.filepath = f'{OUT}shot-{MAP}-{i}.jpg'
        bpy.ops.render.render(write_still=True)
    print('SHOTS DONE'); sys.exit(0)

# ---------- bake ----------

scene.render.engine = 'CYCLES'
prefs = bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type = 'METAL'
prefs.get_devices()
for d in prefs.devices: d.use = d.type == 'METAL'
cy = scene.cycles
cy.device, cy.max_bounces, cy.diffuse_bounces, cy.use_denoising = 'GPU', 6, 5, False
cy.caustics_reflective = cy.caustics_refractive = False
cy.sample_clamp_indirect = 4
scene.world = bpy.data.worlds.new('w')
scene.world.use_nodes = True
scene.world.node_tree.nodes['Background'].inputs[0].default_value = (*SKY, 1)
GLOW.visible_shadow = GLASS.visible_shadow = False
bake = scene.render.bake
bake.use_pass_direct = bake.use_pass_indirect = True
bake.use_pass_color = False
SCALE = 6.0
t0 = time.time()
# Bare metal has no diffuse light to store, so everything is baked as if it were not metal.
metals = []
for m in bpy.data.materials:
    if not m.node_tree: continue
    for n in m.node_tree.nodes:
        if n.type == 'BSDF_PRINCIPLED':
            s = n.inputs['Metallic']
            metals.append((m.node_tree, s, s.links[0].from_socket if s.links else None, s.default_value))
            for l in list(s.links): m.node_tree.links.remove(l)
            s.default_value = 0

bpy.ops.object.select_all(action='DESELECT')
ARCH.select_set(True)
bpy.context.view_layer.objects.active = ARCH
light_uv = ARCH.data.uv_layers.new(name='Light')
ARCH.data.uv_layers.active = light_uv
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.0025, area_weight=0, correct_aspect=True, scale_to_bounds=False)
bpy.ops.object.mode_set(mode='OBJECT')
img = bpy.data.images.new('light', LM, LM, float_buffer=True, alpha=True)
img.generated_color = (0, 0, 0, 0)
for m in ARCH.data.materials:
    n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.name, n.image = 'BAKE', img
    m.node_tree.nodes.active = n
# Floors are double lit by nothing: keep every wall two-sided for light
for m in ARCH.data.materials: m.use_backface_culling = False
cy.samples = SAMPLES
bake.margin, bake.use_clear, bake.target = 6, True, 'IMAGE_TEXTURES'
bpy.ops.object.bake(type='DIFFUSE')
px = np.empty(LM * LM * 4, np.float32); img.pixels.foreach_get(px); px = px.reshape(LM, LM, 4)
print('LIGHTMAP', round(time.time() - t0), 's mean', px[..., :3][px[..., 3] > 0].mean(0), 'p99', np.percentile(px[..., :3], 99.5), 'used', (px[..., 3] > 0).mean())
out = bpy.data.images.new('light8', LM, LM, alpha=False)
out.colorspace_settings.name = 'Non-Color'
flat = np.dstack([np.sqrt(np.clip(px[..., :3] / SCALE, 0, 1)), np.ones((LM, LM), np.float32)])
out.pixels.foreach_set(flat.ravel().astype(np.float32))
out.filepath_raw, out.file_format = OUT + FILE + '.png', 'PNG'
out.save()
for m in ARCH.data.materials: m.node_tree.nodes.remove(m.node_tree.nodes['BAKE'])

bake.target = 'VERTEX_COLORS'
cy.samples = VSAMPLES
for o in PROPS:
    for old in list(o.data.color_attributes): o.data.color_attributes.remove(old)  # some scans bring their own, and that would be exported instead
    a = o.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    o.data.color_attributes.active_color = a
    o.data.color_attributes.render_color_index = 0
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.bake(type='DIFFUSE')
    v = np.empty(len(a.data) * 4, np.float32); a.data.foreach_get('color', v); v = v.reshape(-1, 4)
    v[:, :3] = np.sqrt(np.clip(v[:, :3] / SCALE, 0, 1)); v[:, 3] = 1
    a.data.foreach_set('color', v.ravel())
    print('BAKED', o.name, round(time.time() - t0), 's mean', (v[:, :3] ** 2 * SCALE).mean(0).round(3))

for tree, s, src, v in metals:
    s.default_value = v
    if src: tree.links.new(src, s)
ROOMS = split_rooms(ARCH, 'arch')
GLOWS, GLASSES = [GLOW], [GLASS]
GLOW.name, GLASS.name = 'glow', 'glass'
bpy.ops.object.select_all(action='DESELECT')
for o in PROPS + ROOMS + GLOWS + GLASSES: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT + MAP + '.glb', export_format='GLB', use_selection=True, export_yup=True, export_animations=False, export_vertex_color='ACTIVE', export_active_vertex_color_when_no_material=True, export_extras=False)
print('WROTE', MAP, round(time.time() - t0), 's')