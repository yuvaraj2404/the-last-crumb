"""Blender: hats, cage, ring and power-ups. Modelled with real shapes and cloth, metal and leather, with soft contact shading baked in."""
import bpy, bmesh, math, os, random
from mathutils import Matrix, Vector, noise

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW, OUT = ROOT + '/raw/', ROOT + '/raw/out/'
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
TAU, rnd = math.tau, random.Random(5)
T, S = Matrix.Translation, lambda s: Matrix.Scale(s, 4)
R = lambda a, ax: Matrix.Rotation(a, 4, ax)


def mat(name, color, rough, metal=0.0, cloth=None, emit=0.0, scale=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.use_backface_culling = False
    t = m.node_tree
    b = t.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value, b.inputs['Metallic'].default_value = rough, metal
    if emit:
        b.inputs['Emission Color'].default_value, b.inputs['Emission Strength'].default_value = (*color, 1), emit
    if cloth:
        i, n = t.nodes.new('ShaderNodeTexImage'), t.nodes.new('ShaderNodeNormalMap')
        i.image = bpy.data.images.load(f'{RAW}textures/{cloth}_nor_gl.jpg', check_existing=True)
        i.image.colorspace_settings.name = 'Non-Color'
        n.inputs['Strength'].default_value = scale
        t.links.new(i.outputs[0], n.inputs['Color'])
        t.links.new(n.outputs[0], b.inputs['Normal'])
    return m


V, L = 'velour_velvet', 'rough_linen'
M = {
    'silk': mat('silk', (0.012, 0.012, 0.016), 0.34, cloth=V), 'satin': mat('satin', (0.3, 0.012, 0.025), 0.3, cloth=V), 'white': mat('white', (0.78, 0.76, 0.71), 0.82, cloth=L),
    'felt': mat('felt', (0.17, 0.075, 0.03), 0.9, cloth=V), 'leather': mat('leather', (0.05, 0.02, 0.009), 0.45, cloth=V), 'gold': mat('gold', (0.83, 0.54, 0.18), 0.2, 1), 'brass': mat('brass', (0.62, 0.4, 0.15), 0.3, 1),
    'velvet': mat('velvet', (0.33, 0.01, 0.03), 0.75, cloth=V), 'fur': mat('fur', (0.83, 0.8, 0.74), 1.0, cloth=L), 'ruby': mat('ruby', (0.4, 0.004, 0.02), 0.04), 'sapphire': mat('sapphire', (0.01, 0.05, 0.35), 0.04),
    'foil': mat('foil', (0.05, 0.3, 0.42), 0.26, 0.85), 'stripe': mat('stripe', (0.85, 0.62, 0.2), 0.25, 0.9), 'red': mat('red', (0.45, 0.02, 0.03), 0.7, cloth=L), 'blue': mat('blue', (0.02, 0.12, 0.36), 0.7, cloth=L), 'yellow': mat('yellow', (0.75, 0.42, 0.03), 0.7, cloth=L),
    'marigold': mat('marigold', (0.85, 0.27, 0.01), 0.62), 'ember': mat('ember', (0.6, 0.1, 0.008), 0.62), 'seed': mat('seed', (0.09, 0.03, 0.01), 0.9), 'leaf': mat('leaf', (0.05, 0.13, 0.03), 0.6), 'halo': mat('halo', (1, 0.66, 0.2), 0.3, emit=2.2),
    'steel': mat('steel', (0.55, 0.56, 0.58), 0.32, 1), 'dark': mat('dark', (0.01, 0.01, 0.012), 0.6), 'diamond': mat('diamond', (0.93, 0.97, 1), 0.0), 'china': mat('china', (0.82, 0.81, 0.77), 0.12), 'coffee': mat('coffee', (0.035, 0.012, 0.004), 0.12), 'crema': mat('crema', (0.36, 0.16, 0.05), 0.4),
    'butter': mat('butter', (0.88, 0.62, 0.2), 0.32), 'cheese': mat('cheese', (0.85, 0.5, 0.1), 0.45), 'rind': mat('rind', (0.55, 0.13, 0.03), 0.4), 'sack': mat('sack', (0.5, 0.36, 0.2), 0.95, cloth=L), 'flour': mat('flour', (0.9, 0.87, 0.8), 1.0), 'ink': mat('ink', (0.1, 0.03, 0.02), 0.9),
}


class Build:
    def __init__(self, name):
        self.bm, self.name, self.mats = bmesh.new(), name, []
        self.uv = self.bm.loops.layers.uv.new('UVMap')

    def mi(self, m):
        if m not in self.mats: self.mats.append(m)
        return self.mats.index(m)

    def surf(self, m, f, nu, nv, loop=True, smooth=True, uv=(6, 3), pick=None):
        """Surface from f(u, v) with u, v in 0..1. loop joins the u ends."""
        g = [[self.bm.verts.new(f(i / nu, j / nv)) for i in range(nu if loop else nu + 1)] for j in range(nv + 1)]
        for j in range(nv):
            for i in range(nu):
                k = (i + 1) % nu if loop else i + 1
                try: fc = self.bm.faces.new((g[j][i], g[j][k], g[j + 1][k], g[j + 1][i]))
                except ValueError: continue
                fc.material_index, fc.smooth = self.mi(pick(i / nu, j / nv) if pick else m), smooth
                for l, q in zip(fc.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))): l[self.uv].uv = (q[0] / nu * uv[0], q[1] / nv * uv[1])

    def lathe(self, m, prof, n=40, X=Matrix(), bend=None, **k):
        """Smooth turned shape: prof = (radius, height) points, joined by a curve."""
        def at(v):
            q = v * (len(prof) - 1); i = min(int(q), len(prof) - 2); a, b = prof[i], prof[i + 1]
            return a[0] + (b[0] - a[0]) * (q - i), a[1] + (b[1] - a[1]) * (q - i)
        def f(u, v):
            r, h = at(v); p = Vector((math.cos(u * TAU) * r, math.sin(u * TAU) * r, h))
            return X @ (bend(p, u, v) if bend else p)
        self.surf(m, f, n, len(prof) - 1, **k)

    def tube(self, m, pts, r, n=10, X=Matrix(), closed=False):
        pts = [Vector(p) for p in pts]; c = len(pts); axis = [None]
        rings = []
        for i, p in enumerate(pts):
            d = ((pts[(i + 1) % c] - pts[i - 1]) if closed else (pts[min(i + 1, c - 1)] - pts[max(i - 1, 0)])).normalized()
            a = d.orthogonal().normalized() if axis[0] is None else (axis[0] - d * axis[0].dot(d)).normalized(); axis[0] = a; b = d.cross(a)
            q = r(i / (c - 1)) if callable(r) else r
            rings.append([self.bm.verts.new(X @ (p + (a * math.cos(k / n * TAU) + b * math.sin(k / n * TAU)) * q)) for k in range(n)])
        for j in range(c if closed else c - 1):
            A, B = rings[j], rings[(j + 1) % c]
            for i in range(n):
                fc = self.bm.faces.new((A[i], A[(i + 1) % n], B[(i + 1) % n], B[i])); fc.material_index, fc.smooth = self.mi(m), True
                for l in fc.loops: l[self.uv].uv = (0, 0)

    def ball(self, m, p, r, n=16, sq=(1, 1, 1), rough=0.0):
        def f(u, v):
            a, b = u * TAU, v * math.pi; d = Vector((math.cos(a) * math.sin(b), math.sin(a) * math.sin(b), -math.cos(b)))
            return Vector(p) + Vector((d.x * sq[0], d.y * sq[1], d.z * sq[2])) * r * (1 + rough * noise.noise(d * 3.1 + Vector(p) * 9))
        self.surf(m, f, n, max(6, n // 2), uv=(3, 2))

    def box(self, m, X, w, d, h, bevel=0.01):
        b = bmesh.new(); bmesh.ops.create_cube(b, size=1)
        for v in b.verts: v.co = Vector((v.co.x * w, v.co.y * d, (v.co.z + 0.5) * h))
        bmesh.ops.bevel(b, geom=b.edges[:], offset=bevel, segments=3, affect='EDGES')
        uv = b.loops.layers.uv.new('UVMap')
        for f in b.faces:
            f.material_index, f.smooth = self.mi(m), True
            for l in f.loops: l[uv].uv = (l.vert.co.x * 4, l.vert.co.y * 4 + l.vert.co.z * 3)
        me = bpy.data.meshes.new('t'); b.to_mesh(me); b.free(); me.transform(X); self.bm.from_mesh(me); bpy.data.meshes.remove(me)

    def tuft(self, m, p, r, count, length):
        """Fluff: many thin blades standing out of a ball."""
        for _ in range(count):
            d = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized(); s = d.orthogonal().normalized() @ R(rnd.random() * TAU, d) if False else (R(rnd.random() * TAU, 4 and d) @ d.orthogonal()).normalized()
            a, w = Vector(p) + d * r, length * 0.16
            tip = a + d * length + Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))) * length * 0.3
            f = self.bm.faces.new([self.bm.verts.new(q) for q in (a - s * w, a + s * w, tip)]); f.material_index = self.mi(m)

    def done(self, merge=1e-5):
        bmesh.ops.remove_doubles(self.bm, verts=self.bm.verts, dist=merge)
        me = bpy.data.meshes.new(self.name); self.bm.to_mesh(me); self.bm.free()
        for m in self.mats: me.materials.append(M[m])
        o = bpy.data.objects.new(self.name, me); scene.collection.objects.link(o)
        return o


def petal(b, m, X, s, curl, wide=0.42):
    def f(u, v):
        q = (u - 0.5) * 2; w = wide * math.sin(math.pi * min(1, v * 0.82 + 0.12)) ** 0.8
        return X @ Vector((v * s * math.cos(curl * v), q * w * s, v * s * math.sin(curl * v) + (0.12 * (1 - q * q) + 0.05 * math.sin(q * 11) * v) * s * 0.5))
    b.surf(m, f, 6, 5, loop=False, uv=(1, 1))


OBJS = []
def hat(name):
    b = Build('hat_' + name)
    return b


# ---- hats: about 0.2 across, standing on z = 0 ----
b = hat('top')
b.lathe('silk', [(0.001, 0.205), (0.09, 0.205), (0.112, 0.203), (0.118, 0.196), (0.112, 0.16), (0.104, 0.11), (0.102, 0.07), (0.105, 0.03), (0.108, 0.012), (0.125, 0.004), (0.16, 0.004), (0.185, 0.012), (0.19, 0.018), (0.186, 0.021), (0.16, 0.0), (0.12, -0.004), (0.1, 0.0)], 56, bend=lambda p, u, v: p + Vector((0, 0, 0.028 * max(0, (p.xy.length - 0.11) / 0.08) * abs(math.cos(u * TAU)) ** 2)))
b.lathe('satin', [(0.1085, 0.014), (0.1085, 0.03), (0.1055, 0.05), (0.1045, 0.062), (0.103, 0.062)], 56)
b.box('satin', T((0.106, 0, 0.018)), 0.014, 0.05, 0.036, 0.004)
OBJS.append(b.done())

b = hat('chef')
b.lathe('white', [(0.094, 0.0), (0.099, 0.004), (0.101, 0.03), (0.101, 0.07), (0.098, 0.078)], 60, bend=lambda p, u, v: p * (1 + 0.012 * math.sin(u * TAU * 30)) if False else Vector((p.x * (1 + 0.013 * math.sin(u * TAU * 26)), p.y * (1 + 0.013 * math.sin(u * TAU * 26)), p.z)))
def puff(p, u, v):
    k = 1 + 0.09 * math.sin(u * TAU * 13 + 1.5 * math.sin(v * 5)) * math.sin(math.pi * min(1, v * 1.1)) + 0.12 * noise.noise(Vector((math.cos(u * TAU) * 1.6, math.sin(u * TAU) * 1.6, v * 2)))
    return Vector((p.x * k + v * 0.012, p.y * k, p.z * (1 + 0.1 * noise.noise(Vector((math.cos(u * TAU) * 2, math.sin(u * TAU) * 2, 7))))))
b.lathe('white', [(0.097, 0.074), (0.115, 0.09), (0.145, 0.115), (0.158, 0.145), (0.152, 0.175), (0.128, 0.198), (0.09, 0.21), (0.045, 0.207), (0.001, 0.2)], 78, bend=puff)
OBJS.append(b.done())

b = hat('crown')
b.lathe('fur', [(0.1, -0.012), (0.118, -0.008), (0.126, 0.006), (0.118, 0.022), (0.1, 0.024)], 48, bend=lambda p, u, v: p * (1 + 0.03 * noise.noise(p * 40)))
b.lathe('gold', [(0.106, 0.018), (0.112, 0.02), (0.112, 0.028), (0.107, 0.03), (0.108, 0.052), (0.113, 0.054), (0.113, 0.061), (0.107, 0.063), (0.103, 0.06), (0.103, 0.02)], 64)
b.lathe('velvet', [(0.1, 0.03), (0.104, 0.07), (0.1, 0.1), (0.08, 0.122), (0.045, 0.128), (0.001, 0.118)], 40, bend=puff)
for i in range(8):
    a = i / 8 * TAU; X = R(a, 'Z') @ T((0.108, 0, 0.058))
    if i % 2 == 0:
        for q, (l, w) in {-0.65: (0.045, 0.3), 0.65: (0.045, 0.3), 0: (0.066, 0.3)}.items(): petal(b, 'gold', X @ R(q, 'X') @ R(-math.pi / 2, 'Y'), l, 0.25, w)
        b.ball('gold', X @ Vector((0.004, 0, 0.07)), 0.009, 12)
        b.tube('gold', [(math.cos(a) * r, math.sin(a) * r, z) for r, z in ((0.108, 0.06), (0.112, 0.1), (0.098, 0.14), (0.062, 0.163), (0.02, 0.16), (0, 0.152))], 0.0055, 8)
        for k in range(1, 9): b.ball('china', (math.cos(a) * 0.115 * math.cos(k * 0.16), math.sin(a) * 0.115 * math.cos(k * 0.16), 0.075 + 0.094 * math.sin(k * 0.175)), 0.0058, 8)
    else: b.tube('gold', [X @ Vector((0, 0, 0)), X @ Vector((0.004, 0, 0.022))], 0.004, 8); b.ball('china', X @ Vector((0.005, 0, 0.03)), 0.01, 12)
    b.ball(('ruby', 'sapphire')[i % 2], R(a + 0.39, 'Z') @ Vector((0.11, 0, 0.041)), 0.0095, 12, (0.6, 1.15, 0.9))
b.ball('gold', (0, 0, 0.167), 0.016, 16); b.box('gold', T((0, 0, 0.18)), 0.007, 0.007, 0.034, 0.002); b.box('gold', T((0, 0, 0.192)), 0.007, 0.026, 0.008, 0.002)
OBJS.append(b.done())

b = hat('party')
b.surf('foil', lambda u, v: Vector((math.cos(u * TAU) * 0.1 * (1 - v) + 0.0005, math.sin(u * TAU) * 0.1 * (1 - v), v * 0.255)), 48, 24, pick=lambda u, v: 'stripe' if (u * 2 + v * 3.2) % 1 < 0.3 else 'foil')
b.tube('stripe', [(math.cos(i / 40 * TAU) * 0.1, math.sin(i / 40 * TAU) * 0.1, 0.002) for i in range(40)], 0.0045, 8, closed=True)
b.ball('stripe', (0, 0, 0.258), 0.014, 12); b.tuft('stripe', (0, 0, 0.26), 0.01, 260, 0.042)
OBJS.append(b.done())

b = hat('bow')
for s in (-1, 1):
    def loop(u, v, s=s):
        a = u * TAU; open_ = math.sin(math.pi * min(1, v * 1.02)) ** 0.7
        fold = 0.007 * math.sin(a * 5 + v * 6) * v
        return Vector((s * (0.012 + v * 0.115), math.sin(a) * (0.012 + 0.026 * open_ + fold), 0.055 + math.cos(a) * (0.014 + 0.047 * open_ + fold) + 0.02 * v))
    b.surf('satin', loop, 32, 16)
    b.surf('satin', lambda u, v, s=s: Vector((s * (0.006 + v * 0.082 + (u - 0.5) * 0.048 * (0.5 + v)), 0.022 + 0.01 * math.sin(u * 7 + v * 8) + v * 0.012, 0.05 - v * 0.058 - (0.012 * abs(u - 0.5) * 2 if v > 0.95 else 0))), 10, 12, loop=False)
b.ball('satin', (0, 0.006, 0.055), 0.024, 18, (0.85, 0.9, 1.1), 0.16)
OBJS.append(b.done())

b = hat('cowboy')
def brim(p, u, v):
    r = p.xy.length; k = max(0, (r - 0.1) / 0.12); side = math.cos(u * TAU)
    crease = math.exp(-((p.x / 0.032) ** 2)) * max(0, (p.z - 0.075) / 0.06) * 0.05 + sum(math.exp(-(((p.x - s * 0.055) / 0.03) ** 2 + ((p.y - 0.06) / 0.05) ** 2)) for s in (-1, 1)) * max(0, (p.z - 0.05) / 0.08) * 0.03
    return Vector((p.x * (0.93 - 0.05 * k * abs(side)), p.y * 1.14, p.z + 0.085 * k * k * side * side - 0.02 * k * (1 - side * side) - crease))
b.lathe('felt', [(0.001, 0.142), (0.035, 0.143), (0.062, 0.14), (0.08, 0.13), (0.089, 0.11), (0.094, 0.08), (0.099, 0.05), (0.103, 0.022), (0.108, 0.008), (0.122, 0.003), (0.15, 0.002), (0.18, 0.002), (0.21, 0.003), (0.222, 0.005), (0.223, 0.0), (0.21, -0.002), (0.18, -0.003), (0.15, -0.003), (0.12, -0.002), (0.1, 0.004)], 64, bend=brim, uv=(8, 5))
b.lathe('leather', [(0.104, 0.013), (0.1075, 0.015), (0.1055, 0.032), (0.1015, 0.034)], 56, bend=lambda p, u, v: Vector((p.x * 0.935, p.y * 1.145, p.z)))
for i in range(12): b.ball('steel', (math.cos(i / 12 * TAU) * 0.1, math.sin(i / 12 * TAU) * 0.1225, 0.0245), 0.0062, 10, (0.8, 0.8, 1))
OBJS.append(b.done())

b = hat('halo')
b.tube('halo', [(math.cos(i / 56 * TAU) * 0.108, math.sin(i / 56 * TAU) * 0.108, 0.16) for i in range(56)], 0.0085, 12, closed=True)
OBJS.append(b.done())

b = hat('flower')
for ring, (n, r0, s, curl, z, m) in enumerate(((15, 0.02, 0.105, 0.35, 0.012, 'marigold'), (14, 0.018, 0.09, 0.7, 0.02, 'marigold'), (12, 0.014, 0.074, 1.0, 0.028, 'ember'), (10, 0.01, 0.056, 1.3, 0.034, 'marigold'), (7, 0.006, 0.038, 1.6, 0.04, 'ember'))):
    for i in range(n): petal(b, m, R(i / n * TAU + ring * 0.4 + rnd.uniform(-0.05, 0.05), 'Z') @ T((r0, 0, z)), s * rnd.uniform(0.92, 1.06), curl, 0.34)
b.ball('seed', (0, 0, 0.05), 0.017, 16, (1, 1, 0.7), 0.3)
for a in (0.5, 2.6, 4.4): petal(b, 'leaf', R(a, 'Z') @ T((0.05, 0, 0.004)), 0.1, -0.15, 0.3)
OBJS.append(b.done())

b = hat('santa')
path = [Vector(p) for p in ((0, 0, 0.0), (0, 0, 0.06), (0.012, 0, 0.115), (0.05, 0, 0.152), (0.1, 0, 0.142), (0.135, 0, 0.1), (0.148, 0, 0.06))]
def sock(u, v):
    q = v * (len(path) - 1); i = min(int(q), len(path) - 2); f = q - i; p = path[i].lerp(path[i + 1], f)
    d = (path[min(i + 2, len(path) - 1)] - path[max(i - 1 + (f > 0.5), 0)]).normalized(); side = Vector((0, 1, 0)); up = d.cross(side).normalized()
    r = (0.1 * (1 - v) ** 0.72 + 0.011) * (1 + 0.1 * math.sin(v * 24 + 2 * math.sin(u * TAU)) * v + 0.07 * noise.noise(Vector((math.cos(u * TAU) * 1.5, math.sin(u * TAU) * 1.5, v * 6))))
    return p + (side * math.sin(u * TAU) + up * math.cos(u * TAU)) * r
b.surf('velvet', sock, 40, 40, uv=(5, 6))
b.lathe('fur', [(0.092, -0.014), (0.118, -0.014), (0.132, 0.004), (0.13, 0.024), (0.114, 0.038), (0.092, 0.034)], 48, bend=lambda p, u, v: p * (1 + 0.05 * noise.noise(p * 45)))
for i in range(520):
    a = rnd.random() * TAU; h = rnd.uniform(-0.8, 0.8); c = Vector((math.cos(a) * (0.11 + 0.02 * math.cos(h)), math.sin(a) * (0.11 + 0.02 * math.cos(h)), 0.012 + 0.024 * math.sin(h))); d = (Vector((math.cos(a), math.sin(a), h * 0.9)) + Vector((rnd.gauss(0, .3), rnd.gauss(0, .3), rnd.gauss(0, .3)))).normalized(); s = d.orthogonal().normalized() * 0.003
    f = b.bm.faces.new([b.bm.verts.new(q) for q in (c - s, c + s, c + d * 0.02)]); f.material_index = b.mi('fur')
b.ball('fur', (0.15, 0, 0.045), 0.03, 16, rough=0.2); b.tuft('fur', (0.15, 0, 0.045), 0.026, 260, 0.018)
OBJS.append(b.done())

b = hat('propeller')
dome = lambda u, v: Vector((math.cos(u * TAU) * 0.108 * math.cos(v * math.pi / 2) ** 0.8, math.sin(u * TAU) * 0.108 * math.cos(v * math.pi / 2) ** 0.8, 0.092 * math.sin(v * math.pi / 2))) * (1 - 0.018 * (abs(math.sin(u * TAU * 3)) < 0.12))
b.surf('red', dome, 60, 14, pick=lambda u, v: ('red', 'yellow', 'blue')[int(u * 6 + 0.001) % 3])
b.lathe('blue', [(0.1, -0.004), (0.111, -0.004), (0.113, 0.008), (0.107, 0.014)], 48)
b.surf('blue', lambda u, v: Vector((math.sin((u - 0.5) * 2.1) * (0.105 + v * 0.05), -math.cos((u - 0.5) * 2.1) * (0.105 + v * 0.055), 0.004 - v * v * 0.022)), 18, 5, loop=False)
b.lathe('steel', [(0.001, 0.09), (0.018, 0.091), (0.016, 0.098), (0.006, 0.1), (0.005, 0.125), (0.009, 0.128), (0.009, 0.137), (0.001, 0.141)], 18)
for s in (0, math.pi): b.surf('yellow' if s else 'red', lambda u, v, s=s: R(s, 'Z') @ Vector((0.006 + v * 0.11, (u - 0.5) * 0.036 * math.sin(math.pi * min(1, v * 0.85 + 0.15)) ** 0.5, 0.132 + (u - 0.5) * 0.024 * (1 - v * 0.5))), 6, 10, loop=False)
OBJS.append(b.done())

# ---- the birdcage: real size in the game, radius 1 ----
b = Build('cage')
Rr, H = 1.0, 1.25
b.lathe('brass', [(0.001, 0.05), (0.9, 0.05), (0.96, 0.075), (1.0, 0.085), (1.04, 0.075), (1.055, 0.05), (1.075, 0.035), (1.08, 0.0), (0.001, 0.0)], 72)
for z, r in ((0.12, 0.018), (0.55, 0.026), (0.6, 0.014), (H, 0.03), (H + 0.05, 0.016)): b.tube('brass', [(math.cos(i / 72 * TAU) * Rr, math.sin(i / 72 * TAU) * Rr, z) for i in range(72)], r, 10, closed=True)
for i in range(24):
    a = i / 24 * TAU; c, s = math.cos(a), math.sin(a)
    b.tube('gold', [(c * Rr, s * Rr, z) for z in (0.06, 0.55, H)], 0.0145, 8)
    b.tube('gold', [(c * r, s * r, z) for r, z in ((1, H), (0.985, H + 0.14), (0.93, H + 0.3), (0.82, H + 0.46), (0.65, H + 0.6), (0.44, H + 0.7), (0.22, H + 0.755), (0.06, H + 0.775))], 0.0125, 8)
    if i % 2 == 0:  # scrolls between the bars
        X = R(a + TAU / 48, 'Z') @ T((1.0, 0, H - 0.1))
        b.tube('brass', [X @ Vector((0, math.cos(k * 0.62) * 0.012 * (12 - k) * 0.62, math.sin(k * 0.62) * 0.012 * (12 - k) * 0.62)) for k in range(12)], lambda q: 0.009 * (1 - q * 0.4), 6)
b.lathe('brass', [(0.001, H + 0.74), (0.13, H + 0.745), (0.14, H + 0.77), (0.09, H + 0.8), (0.04, H + 0.83), (0.035, H + 0.88), (0.06, H + 0.91), (0.03, H + 0.94), (0.001, H + 0.95)], 28)
b.tube('brass', [(math.cos(k / 24 * TAU) * 0.13, 0, H + 1.06 + math.sin(k / 24 * TAU) * 0.13) for k in range(24)], 0.022, 10, closed=True)
# door, hinges and a padlock on the front (game +z is Blender -y)
D = R(-math.pi / 2, 'Z')
for q in (-0.27, 0.27): b.tube('brass', [D @ Vector((math.cos(q) * 1.03, math.sin(q) * 1.03, z)) for z in (0.12, 0.6, 1.08)], 0.021, 10)
for z in (0.12, 1.08): b.tube('brass', [D @ Vector((math.cos(q) * 1.03, math.sin(q) * 1.03, z)) for q in [-0.27 + 0.054 * k for k in range(11)]], 0.021, 10)
for z in (0.3, 0.9): b.lathe('brass', [(0.001, -0.06), (0.03, -0.06), (0.034, -0.02), (0.034, 0.02), (0.03, 0.06), (0.001, 0.06)], 14, D @ T((math.cos(0.29) * 1.03, math.sin(0.29) * 1.03, z)))
K = D @ T((1.085, -0.272, 0.46))
b.box('steel', K, 0.075, 0.2, 0.2, 0.024)
b.tube('steel', [K @ Vector((0, math.cos(k / 14 * math.pi) * 0.062, 0.2 + (0.05 if 0 < k < 14 else 0) + math.sin(k / 14 * math.pi) * 0.07)) for k in range(15)], 0.016, 10)
b.lathe('brass', [(0.001, 0.0), (0.03, 0.0), (0.03, 0.006), (0.001, 0.006)], 18, K @ T((0.038, 0, 0.1)) @ R(math.pi / 2, 'Y'))
b.box('dark', K @ T((0.044, 0, 0.082)), 0.004, 0.009, 0.034, 0.002)
OBJS.append(b.done())

# ---- the wedding ring ----
b = Build('ring')
b.surf('gold', lambda u, v: Vector((math.cos(u * TAU) * (0.27 + 0.03 * math.cos(v * TAU)), (0.05 + 0.012 * math.sin(u * TAU)) * math.sin(v * TAU), 0.3 + math.sin(u * TAU) * (0.27 + 0.03 * math.cos(v * TAU)))), 72, 16)
for i in range(6):
    a = i / 6 * TAU + 0.26
    b.tube('gold', [(0.03 * math.cos(a), 0.03 * math.sin(a), 0.585), (0.085 * math.cos(a), 0.085 * math.sin(a), 0.64), (0.118 * math.cos(a), 0.118 * math.sin(a), 0.71), (0.108 * math.cos(a), 0.108 * math.sin(a), 0.735)], 0.0105, 8)
def cut(r, rows, z0):  # brilliant cut: flat facets on purpose
    for (r0, h0, n0, o0), (r1, h1, n1, o1) in zip(rows, rows[1:]):
        A = [b.bm.verts.new((math.cos((i + o0) / n0 * TAU) * r0 * r, math.sin((i + o0) / n0 * TAU) * r0 * r, z0 + h0 * r)) for i in range(n0)]; B = [b.bm.verts.new((math.cos((i + o1) / n1 * TAU) * r1 * r, math.sin((i + o1) / n1 * TAU) * r1 * r, z0 + h1 * r)) for i in range(n1)]
        for i in range(n0):
            j = (i + 1) % n0
            for q in ((A[i], A[j], B[i if o1 >= o0 else j]), (A[j], B[j], B[i]) if o1 >= o0 else (A[i], B[j], B[i])):
                f = b.bm.faces.new(q); f.material_index = b.mi('diamond')
    f = b.bm.faces.new(B); f.material_index = b.mi('diamond')
cut(0.125, [(0.05, -0.86, 16, 0), (0.99, -0.04, 16, 0.5), (1.0, 0.03, 16, 0), (0.8, 0.2, 16, 0.5), (0.56, 0.32, 16, 0)], 0.71)
for s in (-1, 1):
    for k in range(4): b.ball('diamond', (math.sin(0.3 + k * 0.13) * 0.302 * s, 0, 0.3 + math.cos(0.3 + k * 0.13) * 0.302), 0.021 - k * 0.002, 8)
OBJS.append(b.done())

# ---- power-ups ----
b = Build('zoom')  # a double espresso
b.lathe('china', [(0.001, 0.02), (0.13, 0.02), (0.2, 0.035), (0.29, 0.065), (0.295, 0.072), (0.285, 0.074), (0.19, 0.046), (0.12, 0.034), (0.001, 0.034)], 56)
b.lathe('china', [(0.09, 0.035), (0.095, 0.05), (0.12, 0.075), (0.155, 0.13), (0.172, 0.2), (0.178, 0.262), (0.174, 0.268), (0.168, 0.262), (0.16, 0.2), (0.14, 0.13), (0.1, 0.09), (0.001, 0.085)], 56)
b.lathe('crema', [(0.001, 0.232), (0.13, 0.232), (0.166, 0.234)], 40); b.lathe('coffee', [(0.001, 0.234), (0.08, 0.2345), (0.1, 0.233)], 30, bend=lambda p, u, v: Vector((p.x * (1 + 0.25 * math.sin(u * TAU * 3)), p.y, p.z)))
b.tube('china', [(0.165 + 0.085 * math.sin(k / 14 * math.pi), 0, 0.1 + k / 14 * 0.13) for k in range(15)], 0.0165, 12)
for z in (0.25, 0.069): b.tube('gold', [(math.cos(i / 48 * TAU) * (0.1775 if z > 0.1 else 0.292), math.sin(i / 48 * TAU) * (0.1775 if z > 0.1 else 0.292), z + 0.012) for i in range(48)], 0.0028, 6, closed=True)
OBJS.append(b.done())

b = Build('butter')
b.lathe('china', [(0.001, 0.02), (0.2, 0.02), (0.31, 0.045), (0.34, 0.07), (0.335, 0.076), (0.3, 0.06), (0.19, 0.038), (0.001, 0.036)], 56, bend=lambda p, u, v: Vector((p.x * 1.05, p.y * 0.74, p.z)))
b.box('butter', T((-0.03, 0, 0.037)), 0.32, 0.17, 0.13, 0.014)
b.box('butter', T((0.175, 0.01, 0.045)) @ R(0.95, 'Y') @ R(0.12, 'Z'), 0.026, 0.165, 0.125, 0.008)
b.box('butter', T((0.215, -0.012, 0.043)) @ R(1.25, 'Y'), 0.022, 0.16, 0.12, 0.008)
OBJS.append(b.done())

b = Build('mighty')
def wedge(u, v):
    a = (u - 0.5) * 0.95; r = v * 0.56
    return a, r
top, low = 0.33, 0.06
for z, flip in ((top, 1), (low, 0)): b.surf('cheese', lambda u, v, z=z: Vector((math.cos(wedge(u, v)[0]) * wedge(u, v)[1] - 0.3, math.sin(wedge(u, v)[0]) * wedge(u, v)[1], z + 0.004 * noise.noise(Vector((u * 5, v * 5, z))))), 14, 12, loop=False)
for u in (0, 1): b.surf('cheese', lambda q, v, u=u: Vector((math.cos(wedge(u, q)[0]) * wedge(u, q)[1] - 0.3, math.sin(wedge(u, q)[0]) * wedge(u, q)[1], low + (top - low) * v)), 18, 8, loop=False)
b.surf('rind', lambda u, v: Vector((math.cos(wedge(u, 1)[0]) * (0.56 + 0.012 * math.sin(v * math.pi)) - 0.3, math.sin(wedge(u, 1)[0]) * (0.56 + 0.012 * math.sin(v * math.pi)), low + (top - low) * v)), 18, 6, loop=False)
ch = b.done()
bpy.context.view_layer.objects.active = ch; ch.select_set(True)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=0.002); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
holes = Build('holes')
for q, s, z, r in ((0.3, 0, 0.2, 0.05), (0.62, 0, 0.13, 0.036), (0.78, 0, 0.26, 0.042), (0.45, 0, 0.1, 0.025), (0.35, 1, 0.24, 0.045), (0.68, 1, 0.17, 0.052), (0.86, 1, 0.1, 0.03), (0.5, 0.5, 0.335, 0.05), (0.78, 0.32, 0.335, 0.04), (0.76, 0.72, 0.335, 0.045)):
    a, d = wedge(s, q); holes.ball('cheese', (math.cos(a) * d - 0.3, math.sin(a) * d, z), r, 18)
hb = holes.done(); mod = ch.modifiers.new('b', 'BOOLEAN'); mod.object, mod.operation, mod.solver = hb, 'DIFFERENCE', 'EXACT'
bpy.ops.object.modifier_apply(modifier='b'); bpy.data.objects.remove(hb); OBJS.append(ch)

b = Build('ghost')  # an open sack of flour
def sack(p, u, v):
    q = 1 + 0.1 * noise.noise(Vector((math.cos(u * TAU) * 1.7, math.sin(u * TAU) * 1.7, v * 4))) + 0.05 * math.sin(u * TAU * 11) * max(0, v - 0.55) * 2; c = abs(math.cos(2 * u * TAU)) ** 3 * 0.07
    return Vector((p.x * (q + c), p.y * (q + c) * 0.86, p.z + 0.02 * noise.noise(Vector((math.cos(u * TAU) * 2, math.sin(u * TAU) * 2, 3))) * v))
b.lathe('sack', [(0.001, 0.0), (0.17, 0.0), (0.215, 0.03), (0.23, 0.1), (0.225, 0.2), (0.2, 0.29), (0.17, 0.35), (0.185, 0.4), (0.215, 0.41), (0.222, 0.385), (0.212, 0.36), (0.19, 0.372), (0.165, 0.36), (0.15, 0.33)], 60, bend=sack, uv=(5, 4))
b.lathe('flour', [(0.172, 0.35), (0.15, 0.372), (0.1, 0.405), (0.05, 0.428), (0.001, 0.434)], 40, bend=lambda p, u, v: p + Vector((0, 0, 0.022 * noise.noise(p * 16))))
b.lathe('flour', [(0.12, 0.0), (0.08, 0.016), (0.03, 0.028), (0.001, 0.03)], 26, T((0.25, -0.08, 0)), bend=lambda p, u, v: p * (1 + 0.3 * noise.noise(p * 20)))
for k in range(10): b.ball('flour', (0.25 + rnd.gauss(0, 0.09), -0.1 + rnd.gauss(0, 0.07), 0.008), rnd.uniform(0.006, 0.015), 8)
OBJS.append(b.done())

# the wind-up rat: the scanned rat cast in brass, with a key in its back
before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=RAW + 'models/street_rat/street_rat.gltf')
rat = next(o for o in bpy.data.objects if o not in before and o.type == 'MESH'); rat.parent = None
bpy.ops.object.select_all(action='DESELECT'); rat.select_set(True); bpy.context.view_layer.objects.active = rat
d = rat.modifiers.new('d', 'DECIMATE'); d.ratio = 0.22; bpy.ops.object.modifier_apply(modifier='d')
rat.data.transform(S(4.6)); rat.data.materials.clear(); rat.data.materials.append(M['brass']); rat.data.shade_smooth()
b = Build('key')
b.tube('steel', [(0, 0.02, 0.14), (0, 0.02, 0.24)], 0.012, 12)
for s in (-1, 1): b.tube('gold', [(s * (0.042 + math.cos(k / 18 * TAU) * 0.04), 0.02, 0.262 + math.sin(k / 18 * TAU) * 0.034) for k in range(18)], 0.011, 10, closed=True)
for x, y in ((-0.045, 0.1), (0.045, 0.1), (-0.05, -0.08), (0.05, -0.08)): b.lathe('steel', [(0.001, -0.008), (0.03, -0.008), (0.034, 0), (0.03, 0.008), (0.001, 0.008)], 18, T((x, y, 0.034)) @ R(math.pi / 2, 'Y'))
key = b.done(); bpy.ops.object.select_all(action='DESELECT'); key.select_set(True); rat.select_set(True); bpy.context.view_layer.objects.active = rat; bpy.ops.object.join(); rat.name = 'decoy'; OBJS.append(rat)

# ---- soft contact shading, stored in the vertex colours ----
scene.render.engine = 'CYCLES'
p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices()
for q in p.devices: q.use = q.type == 'METAL'
scene.cycles.device, scene.cycles.samples = 'GPU', 128
scene.world = bpy.data.worlds.new('w'); scene.render.bake.target = 'VERTEX_COLORS'
for o in OBJS:
    for q in OBJS: q.hide_render = q is not o
    size = max(o.dimensions); scene.world.light_settings.distance = size * 0.35
    a = o.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); o.data.color_attributes.active_color = a
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.bake(type='AO')
    for c in a.data: v = 0.38 + 0.62 * min(1, c.color[0]) ** 0.9; c.color = (v, v * 0.985, v * 0.96, 1)
    print('MADE', o.name, sum(len(f.vertices) - 2 for f in o.data.polygons))
for o in OBJS: o.hide_render = False; o.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT + 'props.glb', export_format='GLB', use_selection=True, export_yup=True, export_animations=False, export_vertex_color='ACTIVE')
print('WROTE props.glb')
