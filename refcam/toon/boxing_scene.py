"""Boxing short (toon), series "SMALL vs BIG": a 60 kg rookie beats a 100 kg brute with four moves.
SLIP the overhand, ROLL under the hook, PIVOT off the charge, CHECK HOOK as he turns. KO, hero shot, end card.

Run:  blender -b -P boxing_scene.py -- <out_dir> CYCLES <res_scale> [--norender] [--frames a,b,c]
Reuses the toy-character builder from toon_scene.py (no stadium). Output seconds == story seconds;
the slow motion (8.6-10.5 s) is authored directly into the animation. 20 s, 600 frames at 30 fps.
Fighters: KID (red corner, faces +y at the start) and TANK (blue corner). REF in white.
"""
import bpy, bmesh, math, os, sys, random, time
from mathutils import Vector, Euler, Matrix, Quaternion

T0 = time.time()
def tick(m): print(f'[{time.time()-T0:6.1f}s] {m}', flush=True)
HERE = os.path.dirname(os.path.abspath(__file__)); TS = os.path.join(HERE, "toon_scene.py")
ARGV = list(sys.argv)
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = argv[0] if argv else "/tmp/box_frames"
SCALE = int(argv[2]) if len(argv) > 2 else 50
os.makedirs(OUT, exist_ok=True)
random.seed(5)

for o in list(bpy.data.objects): bpy.data.objects.remove(o)
scn = bpy.context.scene
FPS = 30; DUR = 20.0; NF = int(DUR * FPS)
scn.render.fps = FPS; scn.frame_start, scn.frame_end = 1, NF

def mat(name, color, rough=0.6, emit=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1); b.inputs["Roughness"].default_value = rough
    if emit:
        b.inputs["Emission Color"].default_value = (*color, 1); b.inputs["Emission Strength"].default_value = emit
    return m
def link(o):
    bpy.context.collection.objects.link(o); return o
def box(name, center, size, material, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=center, rotation=rot)
    o = bpy.context.object; o.name = name; o.scale = size; o.data.materials.append(material); return o

SRC = open(TS).read()
blocks = SRC[SRC.index("# ---------------------------------------------------------------- toon building blocks"):
             SRC.index("# ---------------------------------------------------------------- cast (all original)")]
exec(compile(blocks, TS, "exec"), globals())
OB = bpy.data.objects

# ---------------------------------------------------------------- world
world = bpy.data.worlds.new("arena"); scn.world = world; world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.006, 0.008, 0.016, 1)
world.node_tree.nodes["Background"].inputs["Strength"].default_value = 1.0
world.mist_settings.start = 6; world.mist_settings.depth = 22; world.mist_settings.falloff = "QUADRATIC"

# ---------------------------------------------------------------- the ring (canvas top at z = 0)
RH = 1.1; HALF = 3.0
NAVY = clay("apron", (0.03, 0.04, 0.09), 0.6)
box("platform", (0, 0, -RH / 2 - 0.02), (2 * HALF + 0.6, 2 * HALF + 0.6, RH), NAVY)
CANVAS = clay("canvas", (0.6, 0.64, 0.72), 0.85)
box("canvas", (0, 0, -0.02), (2 * HALF + 0.6, 2 * HALF + 0.6, 0.04), CANVAS)
PAINT = clay("paint", (0.3, 0.36, 0.55), 0.8)
for txt, y, sz in (("SMALL", 0.55, 0.75), ("vs BIG", -0.35, 0.75)):
    cu = bpy.data.curves.new("logo", "FONT"); cu.body = txt; cu.font = FONT; cu.size = sz; cu.align_x = "CENTER"; cu.align_y = "CENTER"
    lo = link(bpy.data.objects.new("logo" + txt, cu)); lo.data.materials.append(PAINT); lo.location = (0, y, 0.002)
WHITEP = clay("apron_txt", (0.9, 0.9, 0.95), 0.5)
for k in range(4):                                  # apron text on all four sides
    a = k * math.pi / 2; d = HALF + 0.305
    cu = bpy.data.curves.new("ap", "FONT"); cu.body = "SMALL vs BIG"; cu.font = FONT; cu.size = 0.34; cu.align_x = "CENTER"; cu.align_y = "CENTER"
    ap = link(bpy.data.objects.new(f"apron{k}", cu)); ap.data.materials.append(WHITEP)
    ap.location = (-math.sin(a) * d, -math.cos(a) * d, -0.5); ap.rotation_euler = (math.radians(90), 0, -a)
POST = mat("post", (0.75, 0.76, 0.8), 0.25); POST.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = 0.9
PADC = {(-1, -1): (0.8, 0.05, 0.04), (1, 1): (0.05, 0.2, 0.82), (-1, 1): (0.92, 0.92, 0.95), (1, -1): (0.92, 0.92, 0.95)}
for sx in (-1, 1):
    for sy in (-1, 1):
        x, y = sx * HALF, sy * HALF
        bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=16, radius1=0.06, radius2=0.06, depth=1.5)
        p = obj_from_bm(f"post{sx}{sy}", bm, POST); p.location = (x, y, 0.75)
        rbox(f"pad{sx}{sy}", (0.2, 0.2, 1.2), clay(f"padm{sx}{sy}", PADC[(sx, sy)], 0.45), None, (x - sx * 0.02, y - sy * 0.02, 0.78))
ROPEC = [clay("rope_b", (0.05, 0.2, 0.82), 0.4), clay("rope_w", (0.92, 0.92, 0.95), 0.4), clay("rope_r", (0.8, 0.05, 0.04), 0.4)]
for i, z in enumerate((0.45, 0.85, 1.25)):
    for k in range(4):
        a = k * math.pi / 2
        bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=12, radius1=0.024, radius2=0.024, depth=2 * HALF)
        r = obj_from_bm(f"rope{i}{k}", bm, ROPEC[i])
        r.rotation_mode = "XYZ"; r.rotation_euler = (math.radians(90), 0, a)
        r.location = (math.cos(a) * HALF, math.sin(a) * HALF, z)
box("floor", (0, 0, -RH - 0.01), (80, 80, 0.02), clay("floorm", (0.02, 0.02, 0.025), 0.7))
tick("ring built")

# ---------------------------------------------------------------- lights, truss, big screen
TRUSS = clay("truss", (0.04, 0.04, 0.045), 0.5); LAMPM = mat("lamp", (1.0, 0.97, 0.9), 0.3, 18.0)
for k in range(4):
    a = k * math.pi / 2
    box(f"truss{k}", (math.cos(a) * 3.2, math.sin(a) * 3.2, 5.6), (0.25 if k % 2 == 0 else 6.6, 6.6 if k % 2 == 0 else 0.25, 0.25), TRUSS)
    for j in range(4):
        u = -2.4 + j * 1.6
        x, y = (math.cos(a) * 3.2 - math.sin(a) * u, math.sin(a) * 3.2 + math.cos(a) * u)
        box(f"lampbox{k}{j}", (x, y, 5.38), (0.34, 0.34, 0.22), TRUSS)
        box(f"lampface{k}{j}", (x, y, 5.265), (0.28, 0.28, 0.01), LAMPM)
SCRM = clay("screen_body", (0.03, 0.03, 0.04), 0.4)
box("screen", (0, 0, 8.0), (3.2, 3.2, 1.6), SCRM)
SCRT = mat("screen_txt", (1.0, 0.25, 0.15), 0.4, 6.0)
for k in range(4):
    a = k * math.pi / 2
    cu = bpy.data.curves.new("sc", "FONT"); cu.body = "SMALL vs BIG"; cu.font = FONT; cu.size = 0.42; cu.align_x = "CENTER"; cu.align_y = "CENTER"
    so = link(bpy.data.objects.new(f"screentxt{k}", cu)); so.data.materials.append(SCRT)
    so.location = (-math.sin(a) * 1.61, -math.cos(a) * 1.61, 8.0); so.rotation_euler = (math.radians(90), 0, -a)
def light(name, kind, loc, energy, color=(1, 1, 1), size=1.0, aim=None, spot=None):
    L = bpy.data.lights.new(name, kind); L.energy = energy; L.color = color
    if kind == "AREA": L.size = size
    if kind == "SPOT": L.spot_size = math.radians(spot or 40); L.spot_blend = 0.6; L.shadow_soft_size = 0.4
    o = link(bpy.data.objects.new(name, L)); o.location = loc
    if aim is not None:
        o.rotation_mode = "QUATERNION"; o.rotation_quaternion = (Vector(aim) - Vector(loc)).to_track_quat("-Z", "Y")
    return o
light("key", "AREA", (0, 0, 5.2), 900, (1.0, 0.96, 0.9), 4.0)
for k, (x, y, col) in enumerate(((-5, -5, (1.0, 0.75, 0.55)), (5, 5, (0.55, 0.7, 1.0)), (5, -5, (1.0, 0.9, 0.85)), (-5, 5, (0.7, 0.8, 1.0)))):
    light(f"spot{k}", "SPOT", (x, y, 6.5), 2600, col, aim=(0, 0, 1.0), spot=34)
sun = bpy.data.lights.new("fill", "SUN"); sun.energy = 0.06; sun.color = (0.6, 0.7, 1.0)
so = link(bpy.data.objects.new("fill", sun)); so.rotation_euler = (math.radians(35), 0, math.radians(30))

# ---------------------------------------------------------------- crowd (seated toy fans in tiers, shared meshes)
FANC = [(0.6, 0.06, 0.05), (0.05, 0.16, 0.55), (0.85, 0.85, 0.88), (0.08, 0.08, 0.1), (0.55, 0.45, 0.1), (0.15, 0.4, 0.2), (0.4, 0.1, 0.4)]
fan_body = {}; fan_head = {}
for i, c in enumerate(FANC):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=7, radius=0.2)
    for v in bm.verts: v.co.z = v.co.z * 1.4 + (0.12 if v.co.z > 0 else 0)
    me = bpy.data.meshes.new(f"fanb{i}"); bm.to_mesh(me); bm.free(); me.materials.append(clay(f"fanm{i}", c, 0.7)); fan_body[i] = me
for i, sk in enumerate(SKINS):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=7, radius=0.13)
    me = bpy.data.meshes.new(f"fanh{i}"); bm.to_mesh(me); bm.free(); me.materials.append(sk); fan_head[i] = me
PHONE = mat("phone", (0.85, 0.9, 1.0), 0.3, 25.0)
bm = bmesh.new(); bmesh.ops.create_cube(bm, size=0.05); phone_me = bpy.data.meshes.new("phone"); bm.to_mesh(phone_me); bm.free()
phone_me.materials.append(PHONE)
GROUPS = [empty(f"fangroup{g}") for g in range(8)]
nfans = 0
for r in range(11):
    d = 5.0 + r * 0.82; z = -RH + 0.55 + r * 0.4
    per = int(8 * d / 0.62)
    for k in range(per):
        u = k / per * 8; side = int(u // 2); s = (u % 2) - 1          # walk the square perimeter
        a = side * math.pi / 2; px, py = math.cos(a) * d - math.sin(a) * s * d, math.sin(a) * d + math.cos(a) * s * d
        if abs(s * d) < 0.7 and r < 6: continue                       # aisles behind the corners... and walkways
        if random.random() < 0.08: continue
        g = GROUPS[random.randrange(8)]
        b = link(bpy.data.objects.new("fan", fan_body[random.randrange(len(FANC))])); b.parent = g
        b.location = (px + random.uniform(-0.08, 0.08), py + random.uniform(-0.08, 0.08), z + random.uniform(0, 0.08))
        h = link(bpy.data.objects.new("fanh", fan_head[random.randrange(4)])); h.parent = b; h.location = (0, 0, 0.5)
        if random.random() < 0.07:
            ph = link(bpy.data.objects.new("phone", phone_me)); ph.parent = b
            ph.location = (random.uniform(-0.1, 0.1), -math.copysign(0.2, 1), 0.55); ph.scale = (1.4, 0.3, 2.0)
            ph.location = Vector((-math.cos(a), -math.sin(a), 0)) * 0.22 + Vector((0, 0, 0.6))
        nfans += 1
tick(f"crowd: {nfans} fans")

# ---------------------------------------------------------------- cast
KITS["kid"] = dict(shirt=SKINS[1], shorts=clay("trunks_r", (0.8, 0.05, 0.04), 0.4), socks=clay("sock_w", (0.95, 0.95, 0.97)),
                   num=SKINS[1], trim=SKINS[1])
KITS["tank"] = dict(shirt=SKINS[0], shorts=clay("trunks_b", (0.04, 0.16, 0.7), 0.4), socks=clay("sock_k", (0.05, 0.05, 0.06)),
                    num=SKINS[0], trim=SKINS[0])
KITS["bref"] = dict(shirt=clay("ref_shirt", (0.93, 0.93, 0.95)), shorts=clay("ref_trs", (0.03, 0.03, 0.035)),
                    socks=clay("ref_trs2", (0.03, 0.03, 0.035)), num=clay("ref_n", (0.93, 0.93, 0.95)), trim=clay("ref_t", (0.93, 0.93, 0.95)))
CAST = {"KID": ("kid", 1, "short", 0, "", 0.93, 0.95), "TANK": ("tank", 0, "bald", 1, "", 1.18, 1.5),
        "REF": ("bref", 3, "buzz", 2, "", 1.0, 1.0)}
TOON = {n: make_toon(n, *c) for n, c in CAST.items()}
for o in OB:
    if o.name.endswith(("_nb", "_nf")): o.hide_render = True
for sd in "LR":                                       # ref: trousers; tank: thick limbs; gloves + cuffs; boots
    OB["REF_th" + sd].data.materials[0] = KITS["bref"]["shorts"]
    for p in ("_ua", "_fa", "_slv"): OB["TANK" + p + sd].scale = (1.45, 1.45, 1.0)
    for p in ("_th", "_sock"): OB["TANK" + p + sd].scale = (1.35, 1.35, 1.0)
    OB["KID_boot" + sd].data.materials[0] = clay("boot_r", (0.75, 0.05, 0.04), 0.35)
GLOVE = {"KID": mat("glove_r", (0.8, 0.04, 0.03), 0.28), "TANK": mat("glove_b", (0.04, 0.16, 0.75), 0.28)}
CUFF = clay("cuff", (0.95, 0.95, 0.97), 0.5)
for n in ("KID", "TANK"):
    for sd in "LR":
        h = OB[f"{n}_hand{sd}"]; h.data.materials[0] = GLOVE[n]; h.scale = (1.75, 1.85, 1.6)
        capsule(f"{n}_cuff{sd}", 0.062, 0.11, CUFF, OB[f"{n}_el{sd}"], (0, 0, -0.13))
    rbox(n + "_band", (0.42 * CAST[n][6], 0.28, 0.07), KITS[n.lower()]["socks"] if n == "TANK" else CUFF, OB[n + "_hips"], (0, 0, 0.11))
sphere("TANK_belly", 0.2, SKINS[0], OB["TANK_torso"], (0, 0.075, 0.16), (1.25, 0.75, 0.95))
hair_cap("TANK_beard", "beard", HAIRS[1], OB["TANK_hc"])
rbox("REF_bow", (0.09, 0.02, 0.035), clay("bow", (0.02, 0.02, 0.02)), OB["REF_torso"], (0, 0.14, 0.47))
# knocked-out X eyes for TANK (hidden until the hook lands)
XM = clay("xeye", (0.01, 0.01, 0.012), 0.3); XEYES = []
for sd in "LR":
    e = OB["TANK_eye" + sd]
    for k, ang in enumerate((45, -45)):
        x = rbox(f"TANK_x{sd}{k}", (0.012, 0.01, 0.07), XM, OB["TANK_hc"], tuple(e.location)); x.rotation_mode = "XYZ"
        x.rotation_euler = (0, math.radians(ang), 0); XEYES.append(x)
for n, R in TOON.items():
    for k in ("arms", "legs"):
        for a, b in R[k]: a.rotation_mode = b.rotation_mode = "QUATERNION"
    for f in R["feet"]: f.rotation_mode = "QUATERNION"
tick("cast built")

# ---------------------------------------------------------------- choreography helpers
def ss(x): x = max(0.0, min(1.0, x)); return x * x * (3 - 2 * x)
EASE = {"s": ss, "o": lambda u: 1 - (1 - max(0, min(1, u))) ** 3, "i": lambda u: max(0, min(1, u)) ** 2.2, "l": lambda u: max(0, min(1, u))}
def lerp(a, b, u):
    if isinstance(a, (int, float)): return a + (b - a) * u
    return tuple(x + (y - x) * u for x, y in zip(a, b))
def track(keys, t, conv=None):
    """keys: [(t, value[, ease])]; ease applies to the segment ending at that key. conv maps a value before blending."""
    c = conv or (lambda v: v)
    if t <= keys[0][0]: return c(keys[0][1])
    for k0, k1 in zip(keys, keys[1:]):
        if t < k1[0]:
            e = EASE[k1[2] if len(k1) > 2 else "s"]
            return lerp(c(k0[1]), c(k1[1]), e((t - k0[0]) / (k1[0] - k0[0])))
    return c(keys[-1][1])
def bump(t, a, b): return math.sin(math.pi * (t - a) / (b - a)) if a < t < b else 0.0

# poses in torso-local space (gloves) -- guard, and arms hanging
GUARD = {"KID": ((-0.09, 0.25, 0.57), (0.1, 0.2, 0.53)), "TANK": ((-0.15, 0.3, 0.55), (0.13, 0.26, 0.52)),
         "REF": ((-0.3, 0.05, -0.1), (0.3, 0.05, -0.1))}
P_GUARD = lambda sx: (0.5 * sx, -0.25, -1.0)
P_HOOK = lambda sx: (1.0 * sx, -0.15, 0.35)
P_DOWN = lambda sx: (0.3 * sx, -1.0, 0.0)
def G(n, side): return GUARD[n][0 if side == "L" else 1]

KH = -math.pi / 2                    # helper constants (headings in degrees below; 0 = facing +y)
A = {}                               # A[name][channel] = keys
# KID ----------------------------------------------------------------------------------------------
A["KID"] = dict(
    pos=[(0, (0, -0.38)), (2.6, (0, -0.38)), (3.3, (0, -0.78)), (3.6, (0, -0.78)), (4.3, (0.04, -0.66)),
         (6.72, (0.04, -0.66)), (7.05, (-0.78, -0.72), "o"), (8.7, (-0.78, -0.72)), (9.25, (-0.66, -0.8)),
         (10.6, (-0.66, -0.8)), (11.6, (-0.72, -0.66)), (12.6, (-0.72, -0.66))],
    head=[(0, 0), (6.72, 0), (7.05, -90, "o"), (7.6, -90), (8.0, -112), (10.6, -112), (12.4, -112), (13.1, -217)],
    crouch=[(0, 0.04), (2.6, 0.04), (3.3, 0.09), (4.6, 0.09), (4.72, 0.15, "o"), (5.1, 0.15), (5.45, 0.09), (5.8, 0.09),
            (6.0, 0.32, "o"), (6.22, 0.3), (6.5, 0.1), (8.7, 0.1), (9.3, 0.14), (10.4, 0.14), (11.6, 0.06), (13.0, 0.03)],
    lean=[(0, (2, 0, 0)), (2.6, (2, 0, 0)), (3.3, (10, 0, 0)), (4.6, (10, 0, 0)), (4.72, (14, -22, 6), "o"), (5.1, (14, -22, 6)),
          (5.45, (10, 0, 0)), (5.8, (10, 0, 0)), (5.92, (24, 16, 0), "o"), (6.08, (26, 0, 0)), (6.24, (22, -16, 0)), (6.55, (10, 0, 0)),
          (6.72, (10, 0, 0)), (7.05, (14, 6, 0)), (8.7, (12, 0, 0)), (9.05, (10, 4, 28)), (9.4, (16, -6, -32), "o"), (9.9, (14, -6, -38)),
          (10.6, (8, 0, -10)), (11.6, (4, 0, 0)), (13.0, (-4, 0, 0)), (14.0, (-6, 0, 0))],
    hip=[(0, (0, 0)), (4.6, (0, 0)), (4.72, (-0.06, 0), "o"), (5.1, (-0.06, 0)), (5.45, (0, 0))],
    neck=[(0, (16, 0, 0)), (2.6, (14, 0, 0)), (3.3, (2, 0, 0)), (8.7, (6, 0, 0)), (9.4, (8, 0, 0)), (11.6, (0, 0, 0)), (13.0, (4, 0, 0)),
          (13.5, (7, 0, 0))],
    gl=[(0, G("KID", "L")), (8.7, G("KID", "L")), (9.05, (-0.42, 0.14, 0.55), "o"), (9.4, ("TANKCHIN",), "o"), (9.9, (0.25, 0.42, 0.55)),
        (10.6, (-0.1, 0.28, 0.45)), (11.6, (-0.18, 0.2, 0.3)), (13.0, (-0.2, 0.18, 0.3)), (13.5, (-0.2, 0.22, 0.35))],
    gr=[(0, G("KID", "R")), (11.6, G("KID", "R")), (12.4, (0.18, 0.18, 0.3)), (13.1, (0.2, 0.16, 0.32)), (13.5, (0.3, 0.02, 1.05), "o"),
        (14.2, (0.28, 0.02, 1.08)), (14.5, (0.32, 0.06, 1.0)), (14.8, (0.28, 0.02, 1.08))],
    pl=[(0, P_GUARD(-1)), (8.7, P_GUARD(-1)), (9.05, P_HOOK(-1)), (9.9, P_HOOK(-1)), (10.6, P_GUARD(-1))],
    pr=[(0, P_GUARD(1)), (13.1, P_GUARD(1)), (13.5, (1, 0.2, 0))],
    brow=[(0, 10), (12.6, 10), (13.2, -6)], mouth=[(0, 0), (12.9, 0), (13.3, 0.9), (15.5, 0.9), (16.0, 0.3)],
)
# TANK ---------------------------------------------------------------------------------------------
TC = (0.1, -1.05)
A["TANK"] = dict(
    pos=[(0, (0, 0.42)), (2.6, (0, 0.42)), (3.3, (0, 0.62)), (3.5, (0, 0.62)), (4.3, (0, 0.40)), (6.75, (0, 0.40)),
         (7.05, (0.05, -0.3), "i"), (7.4, (0.08, -0.95), "l"), (7.65, TC, "o")],
    head=[(0, 180), (7.65, 180), (8.2, 140), (9.4, 75), (9.75, 60, "o")],
    crouch=[(0, 0.04), (2.6, 0.04), (3.3, 0.1), (7.0, 0.1), (7.4, 0.18), (7.8, 0.14), (9.4, 0.12), (9.8, 0.2), (10.3, 0.3), (10.6, 0.26)],
    lean=[(0, (16, 0, 0)), (1.5, (18, 0, 0)), (2.6, (16, 0, 0)), (3.3, (8, 0, 0)), (4.4, (8, 0, 0)), (4.68, (2, 0, -22), "o"),
          (4.92, (24, -4, 34), "o"), (5.2, (22, -4, 30)), (5.55, (10, 0, 0)), (5.78, (8, 4, 18), "o"), (6.02, (12, -4, -34), "o"),
          (6.2, (14, -4, -40)), (6.6, (10, 0, 0)), (6.75, (12, 0, 0)), (7.0, (32, 0, 18)), (7.4, (38, 0, 22)), (7.8, (22, 0, 6)),
          (8.6, (14, 0, 0)), (9.4, (12, 0, 0)), (9.75, (14, -14, -8), "o"), (10.2, (6, 10, -4)), (10.6, (4, -6, 0))],
    hip=[(0, (0, 0))],
    neck=[(0, (-18, 0, 0)), (1.5, (-20, 0, 0)), (2.6, (-16, 0, 0)), (3.3, (-6, 0, 0)), (9.4, (-6, 0, 0)), (9.7, (8, -10, 42), "o"),
          (10.3, (12, -6, 34)), (10.6, (14, 0, 25))],
    gl=[(0, G("TANK", "L")), (1.5, G("TANK", "L")), (1.62, (-0.03, 0.34, 0.45), "o"), (1.75, (-0.16, 0.3, 0.48)), (1.88, (-0.03, 0.34, 0.45), "o"),
        (2.2, G("TANK", "L")), (5.55, G("TANK", "L")), (5.8, (-0.58, 0.28, 0.58), "o"), (6.02, ("KIDHEAD",), "o"), (6.2, (0.35, 0.42, 0.5)),
        (6.6, G("TANK", "L")), (6.9, (-0.45, 0.35, 0.4)), (7.4, (-0.5, 0.2, 0.25)), (7.8, G("TANK", "L")), (8.6, (-0.32, 0.26, 0.28)), (9.4, (-0.34, 0.24, 0.26)),
        (9.8, (-0.35, 0.1, 0.1)), (10.6, (-0.4, 0.12, -0.05))],
    gr=[(0, G("TANK", "R")), (1.5, G("TANK", "R")), (1.62, (0.03, 0.34, 0.45), "o"), (1.75, (0.16, 0.3, 0.48)), (1.88, (0.03, 0.34, 0.45), "o"),
        (2.2, G("TANK", "R")), (4.4, G("TANK", "R")), (4.68, (0.42, -0.08, 0.72), "o"), (4.92, ("KIDHEAD",), "o"), (5.2, (0.0, 0.62, 0.5)),
        (5.55, G("TANK", "R")), (6.75, G("TANK", "R")), (7.05, (0.05, 0.7, 0.55), "o"), (7.4, (0.0, 0.7, 0.45)), (7.8, G("TANK", "R")),
        (8.6, (0.32, 0.26, 0.28)), (9.4, (0.34, 0.24, 0.26)), (9.8, (0.38, 0.12, 0.1)), (10.6, (0.42, 0.1, -0.05))],
    pl=[(0, P_GUARD(-1)), (5.55, P_GUARD(-1)), (5.8, P_HOOK(-1)), (6.2, P_HOOK(-1)), (6.6, P_GUARD(-1)), (9.4, P_GUARD(-1)), (10.0, P_DOWN(-1))],
    pr=[(0, P_GUARD(1)), (4.4, P_GUARD(1)), (4.68, (1, -0.4, 0.6)), (4.92, (1, 0, 0.5)), (5.55, P_GUARD(1)), (9.4, P_GUARD(1)), (10.0, P_DOWN(1))],
    brow=[(0, 16)], mouth=[(0, 0), (4.8, 0), (5.0, 0.5), (5.4, 0.1), (6.9, 0.1), (7.1, 0.9), (7.7, 0.6), (8.2, 0.2), (9.4, 0.2), (9.6, 0.8)],
    fall=[(0, 0), (10.6, 0), (11.7, 1.0, "i")],
)
# REF ----------------------------------------------------------------------------------------------
A["REF"] = dict(
    pos=[(0, (1.75, 0.0)), (3.0, (1.75, 0.0)), (4.0, (1.6, -0.3)), (7.0, (1.6, -0.3)), (8.0, (1.45, -0.55)), (11.0, (1.45, -0.55)),
         (11.8, (0.95, -0.25))],
    head=[(0, 90), (11.0, 90), (11.8, 120)],
    crouch=[(0, 0.05), (11.0, 0.05), (11.8, 0.12)], lean=[(0, (4, 0, 0)), (11.8, (10, 0, 0))], hip=[(0, (0, 0))],
    neck=[(0, (-4, 0, 0)), (11.8, (-14, 0, 0))],
    gl=[(0, G("REF", "L")), (11.8, G("REF", "L")), (12.1, (-0.45, 0.3, 0.75))] + [(12.1 + 0.26 * (k + 1), (0.2, 0.32, 0.72) if k % 2 == 0 else (-0.45, 0.3, 0.75)) for k in range(7)],
    gr=[(0, G("REF", "R")), (11.8, G("REF", "R")), (12.1, (0.45, 0.3, 0.75))] + [(12.1 + 0.26 * (k + 1), (-0.2, 0.32, 0.7) if k % 2 == 0 else (0.45, 0.3, 0.75)) for k in range(7)],
    pl=[(0, P_DOWN(-1)), (11.8, P_DOWN(-1)), (12.1, (-1, 0, 0.3))], pr=[(0, P_DOWN(1)), (11.8, P_DOWN(1)), (12.1, (1, 0, 0.3))],
    brow=[(0, 0)], mouth=[(0, 0), (11.9, 0), (12.1, 0.7), (13.6, 0.7), (13.9, 0)],
)
for n in A: A[n].setdefault("fall", [(0, 0)])

def pos(n, t): return Vector(track(A[n]["pos"], t))
def heading(n, t): return math.radians(track(A[n]["head"], t))
def rootmat(n, t):
    p = pos(n, t); h = heading(n, t); s = CAST[n][5]
    return Matrix.Translation((p.x, p.y, 0)) @ Matrix.Rotation(h, 4, "Z") @ Matrix.Scale(s, 4)
STANCE = {"L": (-0.13, 0.13, 0.0), "R": (0.15, -0.15, -12.0)}
def stance_foot(n, side, t):
    ox, oy, rot = STANCE[side]; M = rootmat(n, t)
    return M @ Vector((ox, oy, 0)), heading(n, t) + math.radians(rot)
def foot(n, side, t):
    """Feet stay planted; whenever the root moves (between two pos/head keys) the left foot steps first, then the right."""
    times = sorted({k[0] for k in A[n]["pos"]} | {k[0] for k in A[n]["head"]})
    for t0, t1 in zip(times, times[1:]):
        if t0 <= t < t1:
            p0, h0 = stance_foot(n, side, t0); p1, h1 = stance_foot(n, side, t1)
            if (p1 - p0).length < 0.02 and abs(h1 - h0) < 0.05: return p0, h0, 0.0
            d = t1 - t0; a, b = (t0, t0 + 0.65 * d) if side == "L" else (t0 + 0.35 * d, t1)
            u = ss((t - a) / (b - a)) if b > a else 1.0
            lift = 0.07 * bump(t, a, b) * min(1.0, (p1 - p0).length / 0.15 + 0.3)
            return p0.lerp(p1, u), h0 + (h1 - h0) * u, lift
    return stance_foot(n, side, t) + (0.0,)

def ik2(S, Gt, a, b, pole):
    d = Gt - S; L = max(abs(a - b) + 1e-3, min(d.length, a + b - 1e-4)); dn = d.normalized()
    ca = (a * a + L * L - b * b) / (2 * a * L); sa = math.sqrt(max(0.0, 1 - ca * ca))
    p = Vector(pole) - dn * Vector(pole).dot(dn)
    if p.length < 1e-6: p = Vector((0, 0, -1)) - dn * (-dn.z)
    p.normalize(); E = S + dn * (a * ca) + p * (a * sa)
    return E, S + dn * L
DOWN = Vector((0, 0, -1))
def aim_chain(upper, lower, S, E, Gt):
    q1 = DOWN.rotation_difference((E - S).normalized()); upper.rotation_quaternion = q1
    lower.rotation_quaternion = DOWN.rotation_difference(q1.inverted() @ (Gt - E).normalized())
    return q1

KIDHEAD_AT = {}                                   # where TANK aims: KID's head when the punch was thrown
def world_target(spec, t):
    if spec[0] == "KIDHEAD": return Vector((0.03, -0.6, 1.42))
    if spec[0] == "TANKCHIN": return TANKCHIN
    return None
TANKCHIN = Vector((0.0, -0.98, 1.62))              # set after a first posing pass (see below)

def pose(n, t, key_frame=None):
    R = TOON[n]; ch = A[n]; s = CAST[n][5]
    root = R["root"]; p = pos(n, t); root.location = (p.x, p.y, 0); root.rotation_euler = (0, 0, heading(n, t))
    R["body"].rotation_euler = (0, 0, 0); R["body"].location = (0, 0, 0)
    cr = track(ch["crouch"], t); hx, hy = track(ch["hip"], t)
    if n == "KID" or n == "TANK":                    # a little bounce on the toes while they square up
        cr += 0.012 * math.sin(2 * math.pi * 1.6 * t + (0 if n == "KID" else 1.3)) * (1 if 2.8 < t < 8.5 else 0)
    R["hips"].location = (hx, hy, 0.9 - cr)
    lf, ls, tw = track(ch["lean"], t)
    R["torso"].rotation_euler = (-math.radians(lf), math.radians(ls), math.radians(tw))
    npch, nrl, nyw = track(ch["neck"], t)
    R["neck"].rotation_euler = (math.radians(npch), math.radians(nrl), math.radians(nyw))
    bpy.context.view_layer.update()
    # legs: two-bone IK in hips space (pre-fall)
    Mh = R["hips"].matrix_world.copy(); Mhi = Mh.inverted(); qh = Mh.to_quaternion()
    for (hp, kn), ft, sd, sx in zip(R["legs"], R["feet"], "LR", (-1, 1)):
        fp, fh, lift = foot(n, sd, t)
        ank = Mhi @ (fp + Vector((0, 0, (0.085 + lift) * s)))
        S = Vector(hp.location); E, Gt = ik2(S, ank, 0.42, 0.4, Mhi.to_3x3() @ Vector((-math.sin(fh), math.cos(fh), 0)) + Vector((0.15 * sx, 0, 0)))
        q1 = aim_chain(hp, kn, S, E, Gt)
        q2 = kn.rotation_quaternion
        ft.rotation_quaternion = (qh @ q1 @ q2).inverted() @ Euler((0, 0, fh)).to_quaternion()
    # arms: two-bone IK in torso space
    Mt = R["torso"].matrix_world.copy(); Mti = Mt.inverted()
    def conv(v):
        if isinstance(v, tuple) and len(v) == 1: return tuple(Mti @ world_target(v, t))
        return v
    for (sh, el), sd, key in zip(R["arms"], "LR", ("gl", "gr")):
        Gt = Vector(track(ch[key], t, conv)); pole = Vector(track(ch["pl" if sd == "L" else "pr"], t))
        S = Vector(sh.location); E, G2 = ik2(S, Gt, 0.3, 0.27, pole); aim_chain(sh, el, S, E, G2)
    # face
    bv = track(ch["brow"], t)
    for sd, sx in (("L", -1), ("R", 1)):
        R["face"]["brow" + sd].rotation_euler = (0, math.radians(90 + (bv if sd == "L" else -bv)), 0)
    R["face"]["mouth"].scale = (1 + 2.6 * track(ch["mouth"], t), 1, 1 + 0.25 * track(ch["mouth"], t))
    # fall (TANK): timber backwards, a small bounce when he lands
    fa = track(ch["fall"], t)
    if fa > 0:
        bnc = 0.06 * bump(t, 11.7, 11.95)
        R["body"].rotation_euler = (math.radians(88 * fa - 8 * bnc / 0.06), math.radians(-10 * fa), 0)
        R["body"].location = (0, 0, 0.17 * fa + bnc)
    if key_frame is not None:
        f = key_frame
        root.keyframe_insert("location", frame=f); root.keyframe_insert("rotation_euler", frame=f)
        for o in (R["body"],): o.keyframe_insert("location", frame=f); o.keyframe_insert("rotation_euler", frame=f)
        R["hips"].keyframe_insert("location", frame=f)
        for o in (R["torso"], R["neck"]): o.keyframe_insert("rotation_euler", frame=f)
        for a_, b_ in R["arms"] + R["legs"]:
            a_.keyframe_insert("rotation_quaternion", frame=f); b_.keyframe_insert("rotation_quaternion", frame=f)
        for o in R["feet"]: o.keyframe_insert("rotation_quaternion", frame=f)
        for sd in "LR": R["face"]["brow" + sd].keyframe_insert("rotation_euler", frame=f)
        R["face"]["mouth"].keyframe_insert("scale", frame=f)

def headw(n): return TOON[n]["head"].matrix_world @ Vector((0, 0, HEAD_R))

# where TANK's chin is when the hook lands: pose him at 9.4 s first
pose("TANK", 9.4); bpy.context.view_layer.update()
TANKCHIN = TOON["TANK"]["head"].matrix_world @ Vector((0, 0.1, HEAD_R * 0.55))
tick(f"tank chin at impact {tuple(round(c, 2) for c in TANKCHIN)}")

# ---------------------------------------------------------------- camera
cam_d = bpy.data.cameras.new("cam"); cam_d.sensor_fit = "VERTICAL"; cam_d.sensor_height = 24; cam_d.clip_start = 0.05; cam_d.clip_end = 200
cam = link(bpy.data.objects.new("cam", cam_d)); scn.camera = cam; cam.rotation_mode = "QUATERNION"
def mid(t): return (pos("KID", t) + pos("TANK", t)) * 0.5
def shot(t):
    """returns (name, cam position, look-at, focal length)"""
    if t < 2.6:
        u = t / 2.6
        return "faceoff", Vector((-1.75 + 0.2 * u, -1.05 + 0.1 * u, 1.3)), Vector((0.0, 0.05, 1.62)), 26 + 3 * u
    if t < 8.6:
        m = mid(t); u = (t - 2.6) / 6.0
        return "wide", Vector((m.x - 3.0, m.y - 1.35 - 0.2 * u, 1.6)), Vector((m.x, m.y, 1.1)), 21
    if t < 10.5:
        u = (t - 8.6) / 1.9; c = TANKCHIN; kh = pos("KID", 9.4).to_3d() + Vector((0, 0, 1.38))
        m = (kh + c) * 0.5; d = c - kh; d.z = 0; d.normalize(); pp = Vector((-d.y, d.x, 0))
        if pp.y > 0: pp = -pp
        m = kh * 0.35 + c * 0.65
        return "hook", m + pp * (2.0 - 0.25 * u) - d * 0.35 + Vector((0, 0, -0.15)), m, 26
    if t < 13.0:
        return "fall", Vector((-1.6, -2.75, 0.55)), Vector((0.8, -0.9, 0.7)), 18
    u = min(1.0, (t - 13.0) / 7.0); k = pos("KID", 13.2).to_3d(); h = heading("KID", 13.2); f = Vector((-math.sin(h), math.cos(h), 0))
    d = 1.9 - 0.45 * ss(u)
    return "hero", k + f * d + Vector((0.25, 0, 0.85)), k + Vector((0, 0, 1.3 + 0.08 * u)), 26

# ---------------------------------------------------------------- impact FX: flash + sweat spray
FLM = mat("flashm", (1.0, 0.95, 0.8), 0.3, 30.0)
flash = sphere("flash_s", 0.1, FLM); flash.scale = (0, 0, 0)
SWEAT = mat("sweat", (0.75, 0.88, 1.0), 0.05, 2.0)
DROPS = []
for k in range(16):
    d_ = sphere(f"drop{k}", random.uniform(0.01, 0.019), SWEAT, seg=10)
    ang = random.uniform(-0.9, 0.9); el_ = random.uniform(-0.2, 0.8); sp = random.uniform(0.5, 1.3)
    DROPS.append((d_, ang, el_, sp))
TI = 9.4

# ---------------------------------------------------------------- bake every frame
CAMKEYS = []
for f in range(1, NF + 1):
    t = (f - 1) / FPS
    for n in ("KID", "TANK", "REF"): pose(n, t, f)
    for o in XEYES: o.hide_render = t < 9.6; o.keyframe_insert("hide_render", frame=f)
    for sd in "LR":
        e = OB["TANK_eye" + sd]; e.hide_render = t >= 9.6; e.keyframe_insert("hide_render", frame=f)
    # FX
    bpy.context.view_layer.update()
    dirh = (TANKCHIN - (pos("KID", TI).to_3d() + Vector((0, 0, 1.3)))); dirh.z = 0; dirh.normalize()
    side = Vector((-dirh.y, dirh.x, 0))
    if TI <= t < TI + 0.3:
        u = (t - TI) / 0.3; flash.location = TANKCHIN; sc = 2.6 * math.sin(math.pi * min(1, u * 1.4)) if u < 0.7 else 0
        flash.scale = (sc,) * 3
    else: flash.scale = (0, 0, 0)
    flash.keyframe_insert("location", frame=f); flash.keyframe_insert("scale", frame=f)
    for d_, ang, el_, sp in DROPS:
        if TI <= t < TI + 1.1:
            dt = t - TI; v = (dirh * math.cos(ang) + side * math.sin(ang)) * sp * 0.6 + Vector((0, 0, el_ * 0.5))
            d_.location = TANKCHIN + v * dt + Vector((0, 0, -0.6 * dt * dt)); d_.scale = (1, 1, 1)
        else: d_.location = TANKCHIN; d_.scale = (0, 0, 0)
        d_.keyframe_insert("location", frame=f); d_.keyframe_insert("scale", frame=f)
    # crowd: they come out of their seats for the knockout
    for gi, g in enumerate(GROUPS):
        ex = ss((t - 9.5) / 0.6) * (1 - ss((t - 17.5) / 1.5)) * 0.6 + ss((t - 11.7) / 0.4) * (1 - ss((t - 17.5) / 1.5)) * 0.6
        g.location = (0, 0, 0.18 * ex * abs(math.sin(2 * math.pi * (1.9 + 0.2 * gi) * t + gi)) + 0.02 * math.sin(0.7 * t + gi))
        g.keyframe_insert("location", frame=f)
    # camera
    name, cp, ct, lens = shot(t)
    sh = 0.045 * math.exp(-(t - 11.7) / 0.18) * math.sin(80 * t) if t >= 11.7 and name == "fall" else 0.0
    sh += 0.03 * math.exp(-(t - TI) / 0.12) * math.sin(95 * t) if t >= TI and name == "hook" else 0.0
    hand = Vector((math.sin(1.3 * t), math.sin(1.7 * t + 1), math.sin(1.1 * t + 2))) * 0.008
    cam.location = cp + hand + Vector((0, 0, sh)); cam.rotation_quaternion = (ct - cam.location).to_track_quat("-Z", "Y")
    cam_d.lens = lens
    cam.keyframe_insert("location", frame=f); cam.keyframe_insert("rotation_quaternion", frame=f); cam_d.keyframe_insert("lens", frame=f)
    if f % 60 == 0: tick(f"baked {f}/{NF}")
for ad in (cam.animation_data, cam_d.animation_data):        # hard cuts: no camera blur across a cut
    for fc in ad.action.fcurves:
        for kp in fc.keyframe_points: kp.interpolation = "CONSTANT"
tick("baked")

# ---------------------------------------------------------------- render settings
r = scn.render
r.resolution_x, r.resolution_y, r.resolution_percentage = 1080, 1920, SCALE
r.image_settings.file_format = "PNG"; r.fps = FPS
r.engine = "CYCLES"; scn.cycles.device = "CPU"; scn.cycles.samples = 16; scn.cycles.adaptive_threshold = 0.03
scn.cycles.use_denoising = True; scn.cycles.denoiser = "OPENIMAGEDENOISE"
r.use_motion_blur = True; r.motion_blur_shutter = 0.4; scn.cycles.max_bounces = 3; scn.cycles.diffuse_bounces = 1; scn.cycles.glossy_bounces = 1
scn.view_settings.view_transform = "AgX"; scn.view_settings.look = "AgX - Punchy"; scn.view_settings.exposure = 0.0
vl = scn.view_layers[0]; vl.use_pass_mist = True
scn.use_nodes = True; nt = scn.node_tree
for nd in list(nt.nodes): nt.nodes.remove(nd)
rl = nt.nodes.new("CompositorNodeRLayers"); comp = nt.nodes.new("CompositorNodeComposite")
haze = nt.nodes.new("CompositorNodeMixRGB"); haze.inputs[2].default_value = (0.05, 0.06, 0.12, 1)
mm = nt.nodes.new("CompositorNodeMath"); mm.operation = "MULTIPLY"; mm.inputs[1].default_value = 0.5
nt.links.new(rl.outputs["Mist"], mm.inputs[0]); nt.links.new(mm.outputs[0], haze.inputs[0]); nt.links.new(rl.outputs["Image"], haze.inputs[1])
gl = nt.nodes.new("CompositorNodeGlare"); gl.glare_type = "FOG_GLOW"; gl.threshold = 1.0; gl.size = 7; gl.mix = -0.5
nt.links.new(haze.outputs[0], gl.inputs[0]); nt.links.new(gl.outputs[0], comp.inputs[0])
bpy.ops.wm.save_as_mainfile(filepath=OUT.rstrip("/") + "/boxing.blend")

if "--norender" in ARGV: sys.exit(0)
only = None
if "--frames" in ARGV: only = {int(x) for x in ARGV[ARGV.index("--frames") + 1].split(",")}
for f in range(1, NF + 1):
    path = OUT.rstrip("/") + f"/t_{f:04d}.png"
    if only is not None and f not in only: continue
    if only is None and os.path.exists(path): continue
    scn.frame_set(f); r.filepath = path
    bpy.ops.render.render(write_still=True)
    print(f"Saved frame {f}", flush=True)
