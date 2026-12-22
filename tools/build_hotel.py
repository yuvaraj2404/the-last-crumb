"""Blender: builds the hotel from shared/config.js (as JSON), bakes real bounced light, exports raw/out/hotel.glb and light.png.
Floors and walls get a lightmap (second UV set). Furniture stores its light in vertex colours.
Both are saved as sqrt(light / SCALE) so that 8 bits are enough."""
import bpy, bmesh, json, math, os, random, sys, time
import numpy as np
from mathutils import Matrix, Vector, Euler

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW, OUT = ROOT + '/raw/', ROOT + '/raw/out/'
CFG = json.load(open(RAW + 'config.json'))
QUICK = '--quick' in sys.argv
LM, SAMPLES, VSAMPLES = (1024, 48, 32) if QUICK else (3072, 700, 2400)
random.seed(7)
H, DOOR_H, DOOR_W, T = CFG['WALL_H'], CFG['DOOR_H'], CFG['DOOR_W'], CFG['WALL_T']
B = CFG['BOUNDS']

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
P = lambda x, y, z: Vector((x, -z, y))  # game axes (y up) to Blender axes (z up)


# ---------- materials ----------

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


TEX = ['parquet', 'checker', 'whitetile', 'floortile', 'planks', 'panels', 'brick', 'marble', 'wood', 'jacquard', 'velvet', 'linen', 'plaster', 'paleblue', 'whitepanels', 'greentile', 'fansivory', 'fansgreen', 'ruggreen', 'rugred', 'medallion']
MAT = {t: material(t, t, double=t in ('linen', 'velvet')) for t in TEX}
MAT['brass'] = material('brass', color=(0.72, 0.47, 0.17), rough=0.24, metal=1)
MAT['steel'] = material('steel', color=(0.62, 0.63, 0.65), rough=0.3, metal=1)
MAT['lacquer'] = material('lacquer', color=(0.006, 0.006, 0.008), rough=0.07)
MAT['enamel'] = material('enamel', color=(0.82, 0.81, 0.78), rough=0.18)
MAT['ivory'] = material('ivory', color=(0.8, 0.76, 0.66), rough=0.3)
MAT['rubber'] = material('rubber', color=(0.02, 0.02, 0.022), rough=0.6)
MAT['porthole'] = material('porthole', color=(0.012, 0.018, 0.025), rough=0.05)
MAT['pearl'] = material('pearl', color=(0.86, 0.8, 0.74), rough=0.16)
MAT['blush'] = material('blush', color=(0.78, 0.46, 0.42), rough=0.18)
MAT['goldfoil'] = material('goldfoil', color=(0.83, 0.55, 0.2), rough=0.2, metal=1)
MAT['glass'] = material('glass', color=(1, 1, 1), rough=0.02, alpha=0.16, double=True)
MAT['flame'] = material('flame', color=(0, 0, 0), emit=((1, 0.55, 0.18), 12))
MAT['window'] = material('window', color=(0, 0, 0), rough=0.05)
MAT['void'] = material('void', color=(0.004, 0.003, 0.003), rough=1)
MAT['ember'] = material('ember', color=(0, 0, 0), emit=((1, 0.42, 0.12), 3))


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

    def lathe(self, m, x, y, z, prof, n=32, squash=1.0, ry=0.0, lean=None):
        """Turned shape from (radius, height) pairs."""
        rings = []
        M = Matrix.Translation(P(x, y, z)) @ (lean or Matrix()) @ Matrix.Rotation(ry, 4, 'Z')
        for r, h in prof:
            rings.append([self.bm.verts.new(M @ Vector((math.cos(i / n * math.tau) * r, math.sin(i / n * math.tau) * r * squash, h))) for i in range(n)])
        for j in range(len(rings) - 1):
            for i in range(n):
                k = (i + 1) % n
                f = self.bm.faces.new((rings[j][i], rings[j][k], rings[j + 1][k], rings[j + 1][i]))
                f.material_index, f.smooth = self.mat(m), True
                for l, uv in zip(f.loops, ((i / n * 4, j), ((i + 1) / n * 4, j), ((i + 1) / n * 4, j + 1), (i / n * 4, j + 1))):
                    l[self.uv].uv = uv

    def ball(self, m, x, y, z, r, n=20, sy=1.0):
        self.lathe(m, x, y, z, [(max(1e-4, math.sin(a) * r), -math.cos(a) * r * sy) for a in [math.pi * i / (n // 2) for i in range(n // 2 + 1)]], n)

    def tube(self, m, pts, r, n=8):
        """Round bar through a list of game-space points."""
        pts = [P(*p) for p in pts]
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
                for l in f.loops:
                    l[self.uv].uv = (0, 0)

    def done(self):
        me = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(me)
        self.bm.free()
        for m in self.mats:
            me.materials.append(MAT[m])
        o = bpy.data.objects.new(self.name, me)
        scene.collection.objects.link(o)
        return o


# ---------- floors, walls and ceilings (lightmapped) ----------

STYLE = {  # wall, metres per repeat; dado; floor, metres per repeat
    'lobby': ('fansgreen', 3.0, 'panels', 'marble', 4.0), 'ballroom': ('fansivory', 3.4, 'whitepanels', 'parquet', 3.6),
    'kitchen': ('whitetile', 3.0, 'greentile', 'checker', 4.4), 'laundry': ('paleblue', 4.0, 'whitetile', 'floortile', 3.0),
    'hall': ('jacquard', 1.2, 'panels', 'planks', 3.2), 'pantry': ('brick', 3.0, 'brick', 'planks', 3.4),
}
DADO = 1.9
room_faces = {}
arch = Shape('arch')


def sides(r):
    for axis, at, sign, a, b in (('z', r['z0'], 1, r['x0'], r['x1']), ('z', r['z1'], -1, r['x0'], r['x1']), ('x', r['x0'], 1, r['z0'], r['z1']), ('x', r['x1'], -1, r['z0'], r['z1'])):
        outer = at in ((B['z0'], B['z1']) if axis == 'z' else (B['x0'], B['x1']))
        doors = [] if outer else sorted(d for w in CFG['WALLS'] if w['axis'] == axis and w['at'] == at for d in w['doors'] if a < d < b)
        yield axis, at + (0 if outer else T / 2 * sign), sign, a, b, doors


def wall(m, axis, face, sign, a, b, y0, y1, tile):
    p, e = (b, a) if (sign < 0) == (axis == 'z') else (a, b)
    at = (lambda s, y: P(s, y, face)) if axis == 'z' else (lambda s, y: P(face, y, s))
    arch.quad(m, [at(p, y0), at(e, y0), at(e, y1), at(p, y1)], [(p / tile, y0 / tile), (e / tile, y0 / tile), (e / tile, y1 / tile), (p / tile, y1 / tile)])


for r in CFG['ROOMS']:
    start = len(arch.bm.faces)
    w, wt, dado, fl, ft = STYLE[r['id']]
    x0, x1, z0, z1 = r['x0'], r['x1'], r['z0'], r['z1']
    arch.quad(fl, [P(x0, 0, z1), P(x1, 0, z1), P(x1, 0, z0), P(x0, 0, z0)], [(x0 / ft, -z1 / ft), (x1 / ft, -z1 / ft), (x1 / ft, -z0 / ft), (x0 / ft, -z0 / ft)])
    arch.quad('plaster', [P(x0, H, z0), P(x1, H, z0), P(x1, H, z1), P(x0, H, z1)], [(x0 / 6, z0 / 6), (x1 / 6, z0 / 6), (x1 / 6, z1 / 6), (x0 / 6, z1 / 6)])
    for axis, face, sign, a, b, doors in sides(r):
        cuts = [a] + [v for d in doors for v in (d - DOOR_W / 2, d + DOOR_W / 2)] + [b]
        for i in range(0, len(cuts), 2):
            wall(dado, axis, face, sign, cuts[i], cuts[i + 1], 0, DADO, 3.8 if 'panels' in dado else wt)
            wall(w, axis, face, sign, cuts[i], cuts[i + 1], DADO, H, wt)
        for d in doors:
            wall(w, axis, face, sign, d - DOOR_W / 2, d + DOOR_W / 2, DOOR_H, H, wt)


def carpet(m, x, z, w, d, y):
    arch.quad(m, [P(x - w / 2, y, z + d / 2), P(x + w / 2, y, z + d / 2), P(x + w / 2, y, z - d / 2), P(x - w / 2, y, z - d / 2)], [(0, 0), (1, 0), (1, 1), (0, 1)])


carpet('ruggreen', -13.4, -3.4, 7.8, 7.8, 0.012)
carpet('rugred', 1, 8.6, 6.8, 6.8, 0.012)
# Round marble inlay under the cake
c, n = CFG['CAKE_START'], 48
f = arch.bm.faces.new([arch.bm.verts.new(P(c['x'] + math.cos(-i / n * math.tau) * 3.3, 0.008, c['z'] + math.sin(-i / n * math.tau) * 3.3)) for i in range(n)])
f.material_index = arch.mat('medallion')
for l in f.loops:
    v = l.vert.co
    l[arch.uv].uv = (0.5 + (v.x - c['x']) / 6.6, 0.5 + (v.y + c['z']) / 6.6)
ARCH = arch.done()

# ---------- trim, windows, holes ----------

trim, glow = Shape('trim'), Shape('glow')
for r in CFG['ROOMS']:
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
for w in CFG['WALLS']:
    for d in w['doors']:
        trim.box('wood', *((w['at'], 0, d, T + 0.1, 0.018, DOOR_W) if w['axis'] == 'x' else (d, 0, w['at'], DOOR_W, 0.018, T + 0.1)), tile=2.2, step=0.4, bevel=0)
        for s in (-1, 1):
            e = d + s * (DOOR_W / 2 + 0.02)
            for ww, dep, y, h in ((0.2, T + 0.12, 0, DOOR_H + 0.1), (0.3, T + 0.2, 0, 0.42)):
                trim.box('wood', *((w['at'], y, e, dep, h, ww) if w['axis'] == 'x' else (e, y, w['at'], ww, h, dep)), tile=2.2, step=0.5)
        for ww, dep, y, h in ((DOOR_W + 0.44, T + 0.14, DOOR_H, 0.26), (DOOR_W + 0.66, T + 0.3, DOOR_H + 0.26, 0.09)):
            trim.box('wood', *((w['at'], y, d, dep, h, ww) if w['axis'] == 'x' else (d, y, w['at'], ww, h, dep)), tile=2.2, step=0.5)

WINDOWS = [(-5.2, -14, 0), (9.4, -14, 0), (-16, -14, 0), (-11.4, -14, 0), (-20, -8.8, 90), (-20, 0.8, 90), (-20, 9, 90), (-9.6, 14, 180), (-16.4, 14, 180), (2, 14, 180), (20, -8, -90), (20, -3, -90), (20, 8, -90)]


def local(x, z, deg):
    """Placement helper: (along the wall, height, out from the wall) to game space."""
    a = math.radians(deg)
    return lambda u, y, out: (x + math.cos(a) * u + math.sin(a) * out, y, z - math.sin(a) * u + math.cos(a) * out)


curtain = Shape('curtain')
for x, z, deg in WINDOWS:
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


def on_wall(p):
    r = next(r for r in CFG['ROOMS'] if r['x0'] < p['x'] < r['x1'] and r['z0'] < p['z'] < r['z1'])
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


for t in CFG['TUNNELS']:
    for p in (t['a'], t['b']):
        hole(p, 0.8, 0.85, 'brass')
homes = [hole(p, 2.3, 1.75, 'home') for p in CFG['HOMES']]
for home, u in [(h, u) for h in homes for u in (-1.28, 1.28)]:
    x, y, z = home(u, 1.5, 0.22)
    trim.lathe('brass', x, y, z, [(0.001, 0), (0.1, 0.02), (0.11, 0.05), (0.03, 0.08)], 18)
    glow.ball('flame', x, y + 0.2, z, 0.06, 12, 1.6)
    trim.lathe('glass', x, y + 0.05, z, [(0.05, 0), (0.1, 0.1), (0.09, 0.24), (0.06, 0.32)], 18)
    trim.tube('brass', [home(u, 1.5, 0), home(u, 1.46, 0.12), home(u, 1.5, 0.22)], 0.02)
for home in homes:
    x, y, z = home(0, 0, 0.85)
    trim.box('jacquard', x, 0, z, 1.0, 0.03, 1.9, tile=1.0, bevel=0)

# ---------- scanned models ----------

protos = {}


def proto(model, parts=None, tris=None):
    key = f'{model} {parts} {tris}'
    if key in protos:
        return protos[key]
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=f'{RAW}models/{model}/{model}.gltf')
    new = [o for o in bpy.data.objects if o not in before]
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
    n = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if tris and n > tris:
        mod = o.modifiers.new('d', 'DECIMATE'); mod.ratio = tris / n
        bpy.ops.object.modifier_apply(modifier='d')
    vs = np.array([v.co for v in o.data.vertices])
    o.data.transform(Matrix.Translation(-Vector(((vs[:, 0].min() + vs[:, 0].max()) / 2, (vs[:, 1].min() + vs[:, 1].max()) / 2, 0))))
    protos[key] = o.data
    bpy.data.objects.remove(o)
    return protos[key]


PLACED = []


def place(model, x, z, deg=0, scale=1.0, y=0.0, tris=None, parts=None, tilt=0):
    """scale: number, or (width, height, depth) in the model's own directions."""
    s = scale if isinstance(scale, tuple) else (scale,) * 3
    o = bpy.data.objects.new(model, proto(model, parts, tris).copy())
    o.data.transform(Matrix.Translation(P(x, y, z)) @ Matrix.Rotation(math.radians(deg), 4, 'Z') @ Matrix.Rotation(math.radians(tilt), 4, 'X') @ Matrix.Diagonal((s[0], s[2], s[1], 1)))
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


misc = Shape('misc')
glassware = Shape('glassware')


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


cloth = Shape('cloth')
misc_v = lambda x, y, z: cloth.bm.verts.new(P(x, y, z))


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


for p in CFG['PROPS']:
    furnish(p)

# Chandeliers and lamps: (model, x, z, drop below the ceiling, scale, watts, colour)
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
place('ClassicConsole_01', 7.45, 7.0 - 0.0, -90, 1.0, 0, 5000) if False else None

for home in homes: lamp(*home(0, 0.7, 0.6), 110, (1, 0.5, 0.2), 0.3)
for x, z, deg in WINDOWS:
    d = bpy.data.lights.new('moon', 'AREA')
    d.shape, d.size, d.size_y, d.energy, d.color = 'RECTANGLE', 1.8, 3.0, 38, (0.42, 0.58, 1)
    o = bpy.data.objects.new('moon', d)
    o.location = P(*local(x, z, deg)(0, 3.9, 0.45))
    o.rotation_euler = Euler((math.pi / 2, 0, math.radians(deg)), 'XYZ')
    scene.collection.objects.link(o)

SHAPES = [trim.done(), curtain.done(), misc.done(), cloth.done()]
GLASS, GLOW = glassware.done(), glow.done()
print('BUILT', len(PLACED), 'models')
use = {}
for o in PLACED: use[o.name.split('.')[0]] = use.get(o.name.split('.')[0], 0) + sum(len(p.vertices) - 2 for p in o.data.polygons)
print('USE', sorted(use.items(), key=lambda k: -k[1])[:9])

# One mesh per room and material keeps draw calls low and lets rooms out of view be skipped.
def by_room(objs, tag):
    out, groups = [], {r['id']: [o for o in objs if o.get('room') == r['id']] for r in CFG['ROOMS']}
    for r in CFG['ROOMS']:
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
    return next((r['id'] for r in CFG['ROOMS'] if r['x0'] <= x <= r['x1'] and r['z0'] <= z <= r['z1']), 'ballroom')


def split_rooms(o, tag):
    """Cuts one mesh into a mesh per room by face centre."""
    ids = [room_of(p.center + p.normal * 0.05) for p in o.data.polygons]
    out = []
    for r in CFG['ROOMS']:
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
pieces = [q for s in SHAPES for q in split_rooms(s, 's')]
PROPS = by_room(PLACED + pieces, 'props')
print('TRIS', {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in PROPS})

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
scene.world.node_tree.nodes['Background'].inputs[0].default_value = (0.02, 0.025, 0.04, 1)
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
out.filepath_raw, out.file_format = OUT + 'light.png', 'PNG'
out.save()
for m in ARCH.data.materials: m.node_tree.nodes.remove(m.node_tree.nodes['BAKE'])

bake.target = 'VERTEX_COLORS'
cy.samples = VSAMPLES
for o in PROPS:
    a = o.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    o.data.color_attributes.active_color = a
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
bpy.ops.export_scene.gltf(filepath=OUT + 'hotel.glb', export_format='GLB', use_selection=True, export_yup=True, export_animations=False, export_vertex_color='ACTIVE', export_active_vertex_color_when_no_material=True, export_extras=False)
print('WROTE hotel.glb', round(time.time() - t0), 's')
