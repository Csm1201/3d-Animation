"""Stylised "toy" version of the ref cam story: night stadium, cartoon characters, cinematic shots.

Run:  blender -b -P toon_scene.py -- <out_dir> CYCLES <res_scale> [--norender] [--frames a,b,c]
Reuses the pitch / stands / crowd builder from ../refcam_scene.py, then adds its own
night lighting, original cartoon characters, a story timeline and a shot list.
"""
import bpy, bmesh, math, os, sys, random
from mathutils import Vector, Euler, Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.join(HERE, "..", "refcam_scene.py")
ARGV = list(sys.argv)
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = argv[0] if argv else "/tmp/toon_frames"
SCALE = int(argv[2]) if len(argv) > 2 else 50

# ---------------------------------------------------------------- stadium (shared with the realistic version)
src = open(BASE).read()
src = src[:src.index("# ---------------------------------------------------------------- world + light")]
src = src.replace("FPS = 60", "FPS = 30")
for a, b in globals().get("STADIUM_SUBS", []): src = src.replace(a, b)     # per-episode tweaks (crowd colours...)
# night-time palette for the stand fabric / seats
src = src.replace("concrete = mat(\"concrete\", (0.36, 0.36, 0.38), 0.9)", "concrete = mat(\"concrete\", (0.2, 0.22, 0.28), 0.9)")
g = dict(globals()); g["__file__"] = os.path.abspath(BASE); g["__name__"] = "stadium"
sys.argv = [sys.argv[0], "--", OUT, "CYCLES", str(SCALE), "600"]
exec(compile(src, os.path.abspath(BASE), "exec"), g)
for k in ("scn", "mat", "link", "box", "L", "W", "ROOF_Z", "REACT_NODES", "GOAL_NODES", "tick", "lamp", "dark", "steel", "SPAN"):
    globals()[k] = g[k]
FPS = 30
random.seed(11)

# ---------------------------------------------------------------- night sky, floodlights, haze
world = bpy.data.worlds.new("night"); scn.world = world; world.use_nodes = True
wn = world.node_tree; bg = wn.nodes["Background"]
tc = wn.nodes.new("ShaderNodeTexCoord"); sep = wn.nodes.new("ShaderNodeSeparateXYZ")
wn.links.new(tc.outputs["Generated"], sep.inputs[0])
ramp = wn.nodes.new("ShaderNodeValToRGB")
ramp.color_ramp.elements[0].position = 0.0; ramp.color_ramp.elements[0].color = (0.05, 0.08, 0.2, 1)
ramp.color_ramp.elements[1].position = 0.45; ramp.color_ramp.elements[1].color = (0.006, 0.01, 0.03, 1)
wn.links.new(sep.outputs["Z"], ramp.inputs["Fac"]); wn.links.new(ramp.outputs["Color"], bg.inputs["Color"])
bg.inputs["Strength"].default_value = 1.6
world.mist_settings.start = 25; world.mist_settings.depth = 140; world.mist_settings.falloff = "QUADRATIC"

for k, (rx, rz, col) in enumerate([(32, 40, (1.0, 0.97, 0.92)), (30, 220, (0.92, 0.96, 1.0)), (55, 130, (1.0, 1.0, 1.0))]):
    s = bpy.data.lights.new(f"flood{k}", "SUN"); s.energy = (1.7, 1.5, 0.9)[k]; s.angle = math.radians(6); s.color = col
    o = link(bpy.data.objects.new(f"flood{k}", s)); o.rotation_euler = Euler((math.radians(rx), 0, math.radians(rz)))
lampx = mat("floodpanel", (1.0, 0.98, 0.92), 0.3, 25.0)
for cx in (-SPAN - 10, W + SPAN + 10):          # floodlight banks on the corners
    for cy in (-SPAN - 10, L + SPAN + 10):
        d = Vector((W / 2 - cx, L / 2 - cy, 0)).normalized(); yaw = math.atan2(d.y, d.x) + math.pi / 2
        z = ROOF_Z + 9
        box("tower", (cx, cy, z / 2), (0.8, 0.8, z), steel)
        fr = box("bank", (cx, cy, z + 2.5), (11, 0.6, 5.5), dark, (math.radians(-25), 0, yaw))
        for i in range(5):
            for j in range(3):
                lp = box("bulb", (0, 0, 0), (1.6, 0.2, 1.3), lampx); lp.parent = fr
                lp.location = (-0.36 + i * 0.18, -0.6, -0.3 + j * 0.3); lp.scale = (0.14, 0.3, 0.22)

# ---------------------------------------------------------------- toon building blocks
def obj_from_bm(name, bm, material, parent=None, smooth=True):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    if smooth:
        for p in me.polygons: p.use_smooth = True
    o = link(bpy.data.objects.new(name, me)); me.materials.append(material)
    if parent: o.parent = parent
    return o
def sphere(name, r, material, parent=None, loc=(0, 0, 0), scale=(1, 1, 1), seg=24):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2 + 2, radius=r)
    o = obj_from_bm(name, bm, material, parent); o.location = loc; o.scale = scale; return o
def capsule(name, r, length, material, parent=None, loc=(0, 0, 0), seg=20):
    """capsule hanging down from its origin: top at 0, bottom at -length"""
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2 + 2, radius=r)
    for v in bm.verts:
        if v.co.z < 0: v.co.z -= max(0, length - 2 * r)
        v.co.z -= r
    o = obj_from_bm(name, bm, material, parent); o.location = loc; return o
def rbox(name, size, material, parent=None, loc=(0, 0, 0), crease=0.75, taper=1.0):
    """soft rounded box (creased subdivision cube); taper widens the top"""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        k = taper if v.co.z > 0 else 1 / taper
        v.co = Vector((v.co.x * size[0] * k, v.co.y * size[1], v.co.z * size[2]))
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    cr = me.attributes.new("crease_edge", "FLOAT", "EDGE"); cr.data.foreach_set("value", [crease] * len(me.edges))
    for p in me.polygons: p.use_smooth = True
    o = link(bpy.data.objects.new(name, me)); me.materials.append(material)
    sd = o.modifiers.new("sub", "SUBSURF"); sd.levels = 2; sd.render_levels = 3
    if parent: o.parent = parent
    o.location = loc; return o
def empty(name, parent=None, loc=(0, 0, 0)):
    o = link(bpy.data.objects.new(name, None)); o.parent = parent; o.location = loc; o.rotation_mode = "XYZ"; return o
def clay(name, color, rough=0.55):
    m = mat(name, color, rough); b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Specular IOR Level"].default_value = 0.3; b.inputs["Coat Weight"].default_value = 0.08
    return m
FONT = bpy.data.fonts.load("/usr/share/fonts/opentype/inter/Inter-Black.otf")
def number(name, txt, size, material, parent, loc, rot):
    cu = bpy.data.curves.new(name, "FONT"); cu.body = txt; cu.font = FONT; cu.size = size; cu.extrude = 0.004
    cu.align_x = "CENTER"; cu.align_y = "CENTER"
    o = link(bpy.data.objects.new(name, cu)); o.data.materials.append(material); o.parent = parent
    o.location = loc; o.rotation_euler = rot; return o

BLACKM = clay("eye", (0.01, 0.01, 0.012), 0.25); WHITEM = clay("glint", (1, 1, 1), 0.2)
CHEEK = clay("cheek", (0.95, 0.38, 0.38), 0.7); MOUTHM = clay("mouth", (0.25, 0.04, 0.05), 0.5)
SKINS = [clay(f"tskin{i}", c) for i, c in enumerate([(0.93, 0.7, 0.55), (0.62, 0.4, 0.27), (0.36, 0.2, 0.12), (0.8, 0.56, 0.4)])]
HAIRS = [clay(f"thair{i}", c, 0.8) for i, c in enumerate([(0.05, 0.03, 0.02), (0.25, 0.13, 0.05), (0.5, 0.5, 0.52), (0.7, 0.45, 0.15)])]
KITS = {
    "blu": dict(shirt=clay("k_blu", (0.04, 0.2, 0.85)), shorts=clay("k_blu_s", (0.95, 0.95, 0.97)), socks=clay("k_blu_k", (0.04, 0.2, 0.85)),
                num=clay("k_blu_n", (1, 1, 1)), trim=clay("k_blu_t", (1, 1, 1))),
    "red": dict(shirt=clay("k_red", (0.85, 0.05, 0.04)), shorts=clay("k_red_s", (0.04, 0.04, 0.05)), socks=clay("k_red_k", (0.85, 0.05, 0.04)),
                num=clay("k_red_n", (1, 1, 1)), trim=clay("k_red_t", (0.05, 0.05, 0.05))),
    "gk": dict(shirt=clay("k_gk", (0.3, 0.85, 0.2)), shorts=clay("k_gk_s", (0.05, 0.05, 0.05)), socks=clay("k_gk_k", (0.3, 0.85, 0.2)),
               num=clay("k_gk_n", (0.05, 0.05, 0.05)), trim=clay("k_gk_t", (0.05, 0.05, 0.05))),
    "ref": dict(shirt=clay("k_ref", (0.03, 0.03, 0.035)), shorts=clay("k_ref_s", (0.03, 0.03, 0.035)), socks=clay("k_ref_k", (0.03, 0.03, 0.035)),
                num=clay("k_ref_n", (0.9, 0.95, 0.2)), trim=clay("k_ref_t", (0.85, 0.95, 0.15))),
}
BOOT = clay("tboot", (0.04, 0.04, 0.05), 0.35)
HEAD_R = 0.175

def hair_cap(name, style, material, head):
    R = HEAD_R * 1.05
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=28, v_segments=16, radius=R)
    if style == "beard":   # lower-front shell: jaw and chin
        kill = [v for v in bm.verts if not (v.co.z < -0.12 * R and v.co.y > -0.25 * R)]
    else:
        front = 0.3 if style == "buzz" else 0.22
        kill = [v for v in bm.verts if v.co.z < -0.12 * R + (front + 0.45) * max(v.co.y, 0) - 0.6 * max(-v.co.y, 0)
                or (abs(v.co.x) > 0.72 * R and v.co.z < 0.18 * R and v.co.y > -0.45 * R)]
    bmesh.ops.delete(bm, geom=kill, context="VERTS")
    o = obj_from_bm(name, bm, material, head)
    sd = o.modifiers.new("solid", "SOLIDIFY"); sd.thickness = 0.012
    if style == "quiff": sphere(name + "_q", HEAD_R * 0.55, material, head, (0, 0.06, HEAD_R * 0.78), (1.15, 1.2, 0.55))
    if style == "curly":
        for a in range(9):
            t = a / 9 * 2 * math.pi
            sphere(name + f"_c{a}", HEAD_R * 0.32, material, head, (math.cos(t) * HEAD_R * 0.62, math.sin(t) * HEAD_R * 0.55 - 0.02, HEAD_R * 0.72), seg=12)
    return o

def on_head(d, k=1.0):
    d = Vector(d).normalized(); return tuple(d * HEAD_R * k)

def make_toon(name, kit, skin_i, hair_style, hair_i, num, height=1.0, build=1.0):
    K = KITS[kit]; SK = SKINS[skin_i]
    root = empty(name); root.scale = (height,) * 3
    body = empty(name + "_body", root)                      # lean / fall pivot at the feet
    hips = empty(name + "_hips", body, (0, 0, 0.9))
    rbox(name + "_shorts", (0.4 * build, 0.26, 0.26), K["shorts"], hips, (0, 0, -0.02))
    torso = empty(name + "_torso", hips, (0, 0, 0.06))
    rbox(name + "_shirt", (0.44 * build, 0.27, 0.52), K["shirt"], torso, (0, 0, 0.24), crease=0.6, taper=1.12)
    col = bpy.data.meshes.new("collar")
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=False, segments=20, radius1=0.085, radius2=0.075, depth=0.05)
    o = obj_from_bm(name + "_collar", bm, K["trim"], torso); o.location = (0, 0, 0.485)
    number(name + "_nb", str(num), 0.24, K["num"], torso, (0, -0.135, 0.28), (math.radians(90), 0, 0))
    number(name + "_nf", str(num), 0.09, K["num"], torso, (0.1 * build, 0.134, 0.37), (math.radians(90), 0, math.radians(180)))
    neck = empty(name + "_neck", torso, (0, 0, 0.5))
    capsule(name + "_neckm", 0.065, 0.1, SK, neck, (0, 0, 0.06))
    head = empty(name + "_head", neck, (0, 0, -0.01))
    hs = sphere(name + "_skull", HEAD_R, SK, head, (0, 0, HEAD_R), (0.97, 0.95, 1.0), seg=32)
    hc = empty(name + "_hc", head, (0, 0, HEAD_R))         # face parts relative to the head centre
    face = {}
    for sd, sx in (("L", -1), ("R", 1)):
        e = sphere(name + "_eye" + sd, 0.026, BLACKM, hc, on_head((0.34 * sx, 0.92, 0.12), 0.97), (1, 0.5, 1.3), seg=16)
        sphere(name + "_gl" + sd, 0.008, WHITEM, e, (0.008, 0.02, 0.012), seg=8)
        face["eye" + sd] = e
        b = capsule(name + "_brow" + sd, 0.011, 0.075, HAIRS[hair_i] if hair_style != "bald" else BLACKM, hc, on_head((0.34 * sx, 0.9, 0.42), 1.0))
        b.rotation_mode = "XYZ"; b.rotation_euler = (0, math.radians(90), 0)
        b.location = Vector(b.location) + Vector((0.0375, 0, 0)); face["brow" + sd] = b
        b.location = Vector(on_head((0.34 * sx, 0.9, 0.42), 1.0)) + Vector((0.0375, 0, 0))
        sphere(name + "_cheek" + sd, 0.034, CHEEK, hc, on_head((0.58 * sx, 0.78, -0.18), 0.97), (1, 0.35, 0.7), seg=12)
        sphere(name + "_ear" + sd, 0.042, SK, hc, (HEAD_R * 0.93 * sx, -0.01, 0), (0.5, 0.8, 1.1), seg=12)
    sphere(name + "_nose", 0.032, SK, hc, on_head((0, 1, -0.06), 0.98), (1, 1, 0.9), seg=12)
    m = capsule(name + "_mouth", 0.014, 0.06, MOUTHM, hc, on_head((0, 0.93, -0.4), 1.0)); m.rotation_mode = "XYZ"
    m.rotation_euler = (0, math.radians(90), 0); m.location = Vector(m.location) + Vector((0.03, 0, 0)); face["mouth"] = m
    if hair_style != "bald": hair_cap(name + "_hair", hair_style, HAIRS[hair_i], hc)
    if hair_style in ("bald", "buzz") and name in ("R4",): hair_cap(name + "_beard", "beard", HAIRS[hair_i], hc)
    arms, legs, feet = [], [], []
    for sd, sx in (("L", -1), ("R", 1)):
        sh = empty(name + "_sh" + sd, torso, (0.25 * sx * build, 0, 0.44))
        capsule(name + "_slv" + sd, 0.068, 0.17, K["shirt"], sh, (0, 0, 0.04))
        capsule(name + "_ua" + sd, 0.052, 0.32, SK, sh, (0, 0, 0.0))
        el = empty(name + "_el" + sd, sh, (0, 0, -0.3))
        capsule(name + "_fa" + sd, 0.048, 0.25, SK, el, (0, 0, 0.0))
        sphere(name + "_hand" + sd, 0.062, SK, el, (0, 0.0, -0.27), (0.75, 0.62, 1.05), seg=16)
        arms.append((sh, el))
        hp = empty(name + "_hp" + sd, hips, (0.1 * sx * build, 0, -0.04))
        capsule(name + "_sl" + sd, 0.09, 0.2, K["shorts"], hp, (0, 0, 0.05))
        capsule(name + "_th" + sd, 0.068, 0.44, SK, hp, (0, 0, 0.0))
        kn = empty(name + "_kn" + sd, hp, (0, 0, -0.42))
        capsule(name + "_sock" + sd, 0.064, 0.38, K["socks"], kn, (0, 0, -0.02))
        ft = empty(name + "_ft" + sd, kn, (0, 0, -0.4))
        rbox(name + "_boot" + sd, (0.12, 0.26, 0.1), BOOT, ft, (0, 0.06, -0.035))
        legs.append((hp, kn)); feet.append(ft)
    for o in (body, hips, torso, neck, head): o.rotation_mode = "XYZ"
    return dict(root=root, body=body, hips=hips, torso=torso, neck=neck, head=head, arms=arms, legs=legs, feet=feet, face=face)

# ---------------------------------------------------------------- cast (all original)
CAST = {
    "B9":  ("blu", 1, "short", 0, 9, 1.0, 1.0),
    "B7":  ("blu", 0, "quiff", 3, 7, 0.97, 0.95),
    "B11": ("blu", 2, "curly", 0, 11, 1.02, 1.0),
    "R4":  ("red", 2, "bald", 0, 4, 1.05, 1.12),
    "R6":  ("red", 0, "quiff", 1, 6, 0.98, 1.0),
    "R2":  ("red", 3, "short", 0, 2, 1.0, 1.0),
    "R5":  ("red", 1, "curly", 0, 5, 0.99, 1.0),
    "GK":  ("gk", 0, "short", 1, 1, 1.06, 1.05),
    "REF": ("ref", 0, "buzz", 2, "", 1.0, 1.02),
}
TOON = {n: make_toon(n, *c) for n, c in CAST.items()}
tick("toons built")

ball_m = bpy.data.materials.new("tball"); ball_m.use_nodes = True
bn = ball_m.node_tree; bv = bn.nodes.new("ShaderNodeTexVoronoi"); bv.inputs["Scale"].default_value = 4
br = bn.nodes.new("ShaderNodeValToRGB"); br.color_ramp.elements[0].position = 0.38; br.color_ramp.elements[0].color = (0.02, 0.02, 0.02, 1)
br.color_ramp.elements[1].position = 0.42; br.color_ramp.elements[1].color = (0.95, 0.95, 0.95, 1)
bn.links.new(bv.outputs["Distance"], br.inputs["Fac"]); bn.links.new(br.outputs["Color"], bn.nodes["Principled BSDF"].inputs["Base Color"])
ball = sphere("ball", 0.12, ball_m, seg=32); ball.rotation_mode = "QUATERNION"

# ---------------------------------------------------------------- story timeline (story seconds)
T = lambda f: (f - 1) / FPS
SEND = 17.0; NF = int(SEND * FPS) + 2; frames = list(range(1, NF + 1))
def interp(keys, t):
    if t <= keys[0][0]: return Vector(keys[0][1])
    for (t0, p0), (t1, p1) in zip(keys, keys[1:]):
        if t <= t1: return Vector(p0).lerp(Vector(p1), (t - t0) / (t1 - t0))
    return Vector(keys[-1][1])
def smooth_path(keys, win=6):
    raw = [interp(keys, T(f)) for f in frames]; out = []
    for i in range(len(raw)):
        a, b = max(0, i - win), min(len(raw), i + win + 1); s = Vector((0, 0))
        for v in raw[a:b]: s += v
        out.append(s / (b - a))
    return out
def curve(keys, t):
    if t <= keys[0][0]: return keys[0][1]
    for (t0, v0), (t1, v1) in zip(keys, keys[1:]):
        if t <= t1:
            u = (t - t0) / (t1 - t0); u = u * u * (3 - 2 * u); return v0 + (v1 - v0) * u
    return keys[-1][1]
def angdiff(a, b): return (a - b + math.pi) % (2 * math.pi) - math.pi
def heading_to(a, b): d = b - a; return math.atan2(-d.x, d.y)
KF = lambda a: 1 - (1 - a)

FOUL = Vector((40.3, 93.6)); SIT = Vector((40.5, 95.0))
PATHS = {
    "B9":  [(0, (36.5, 73)), (2, (37.5, 80.5)), (4, (39, 88)), (5.55, (40.3, 93.6)), (6.2, (40.4, 94.3)), (17, (40.4, 94.3))],
    "R4":  [(0, (47, 84)), (3, (44.5, 88.5)), (5.0, (42.0, 92.6)), (5.45, (41.4, 93.3)), (5.9, (41.0, 94.1)), (7.0, (41.0, 94.1)),
            (8.2, (40.8, 92.75)), (17, (40.8, 92.75))],
    "R6":  [(0, (44, 80)), (4.2, (38.5, 85.8)), (5.0, (36.15, 86.9)), (5.8, (33.6, 88.2)), (9, (32.5, 90)), (17, (33, 91))],
    "REF": [(0, (31, 70)), (3, (33.5, 79)), (5.5, (35.4, 86.2)), (6.4, (36.6, 88.6)), (8.0, (39.2, 93.1)), (17, (39.4, 93.3))],
    "B7":  [(0, (40, 78)), (6, (35, 90)), (17, (36, 91.5))],
    "B11": [(0, (50, 82)), (6, (47, 92)), (9, (45, 93)), (17, (44, 93.5))],
    "R2":  [(0, (30, 92)), (6, (34, 96)), (17, (35.5, 95.5))],
    "R5":  [(0, (49, 97)), (6, (45, 97)), (17, (43.5, 96.5))],
    "GK":  [(0, (34, 104)), (5, (38, 103)), (17, (38.5, 102.8))],
}
BALL = [(0, (36.6, 73.8)), (2, (37.6, 81.3)), (4, (39.1, 88.8)), (5.45, (40.4, 94.1)), (6.2, (43.6, 97.6)), (8, (44.6, 98.6)), (17, (44.6, 98.6))]
bpath = smooth_path(BALL, 3)
PP = {n: smooth_path(k, 5) for n, k in PATHS.items()}

def ease_fall(t, t0, t1, ang):
    if t < t0: return 0.0
    if t < t0 + 0.15: return 12 * (t - t0) / 0.15
    u = (t - t0 - 0.15) / (t1 - t0 - 0.15)
    if u < 1: return 12 + (ang - 12) * u * u
    d = t - t1; return ang - 6 * math.exp(-d * 7) * abs(math.sin(d * 14))

EXPR = {  # brow expression keys: +1 angry, -1 worried
    "B9": [(0, 0.2), (5.5, 0.5), (6.2, -1.0)], "R4": [(0, 0.4), (7.0, 1.0)], "REF": [(0, 0.0), (3.0, -0.4), (9.5, -0.9), (13, -1.0)],
    "R6": [(0, 0.5)], "B7": [(0, 0.1)], "B11": [(0, 0.0)], "R2": [(0, 0.3)], "R5": [(0, 0.2)], "GK": [(0, 0.0)]}
TALK = {"B9": [(6.4, 8.0)], "R4": [(8.5, 10.2), (10.6, 11.6)], "REF": [(2.6, 2.9)]}
def talking(n, t): return any(a <= t <= b for a, b in TALK.get(n, []))

ref_xy = lambda i: PP["REF"][i]
for n, R in TOON.items():
    path = PP[n]; prev = path[0]; ph = random.uniform(0, 6.28); heading = None; spd = 0.0; hs = 0.0
    blink_t = random.uniform(0.5, 3)
    for i, f in enumerate(frames):
        t = T(f); p = path[i]; v = p - prev; step = v.length; prev = p
        spd += (step * FPS - spd) * 0.25
        # what they look at
        if n == "REF": tgt = bpath[i] if t < 6.0 else (FOUL if t < 8.0 else PP["R4"][i])
        elif n == "R4" and t > 7.6: tgt = ref_xy(i)
        elif n == "B9" and t > 6.25: tgt = ref_xy(i)
        else: tgt = bpath[i]
        if spd > 0.8: want = math.atan2(-v.x, v.y)
        else: want = heading_to(p, tgt)
        if n == "B9" and 5.55 < t < 6.25: want = heading
        if n == "B9" and t >= 6.25: want = heading_to(p, ref_xy(i)) - 0.5
        heading = want if heading is None else heading + angdiff(want, heading) * (0.25 if spd > 0.8 else 0.12)
        cyc = 1.5 + 0.38 * spd; ph += step / cyc * 2 * math.pi
        amp = min(1.0, spd / 6.0)
        bounce = 0.05 * amp * abs(math.cos(ph))
        R["root"].location = (p.x, p.y, bounce); R["root"].rotation_euler = (0, 0, heading)
        sw = math.sin(ph) * amp * 0.85
        fwd = min(12, spd * 1.8)
        pose = dict(lean=fwd, roll=2.5 * amp * math.sin(ph), hipz=0.9, torx=0.0, torz=0.12 * sw,
                    legs=[(sw + 0.1 * amp, -(0.12 + amp * 1.7 * max(0, math.sin(ph - 1.0)) ** 1.5)),
                          (-sw + 0.1 * amp, -(0.12 + amp * 1.7 * max(0, math.sin(ph + math.pi - 1.0)) ** 1.5))],
                    arms=[((-sw * 0.8, 0.12, 0), (0.25 + amp * 1.2, 0, 0)), ((sw * 0.8, -0.12, 0), (0.25 + amp * 1.2, 0, 0))])
        breath = 0.025 * math.sin(t * 1.7 + ph * 0) * (1 - amp)
        pose["torx"] += breath
        # ---- story poses
        if n == "B9":
            if 5.55 <= t < 6.25:
                ln = max(0, ease_fall(t, 5.55, 6.05, 80)); u = min(1, (t - 5.55) / 0.4)
                pose.update(lean=ln, legs=[(0.25 * u, -0.3), (-0.2 * u, -0.5)],
                            arms=[((2.3 * u, 0.3, 0), (0.3, 0, 0)), ((2.1 * u, -0.3, 0), (0.3, 0, 0))])
            elif t >= 6.25:   # sitting, clutching the right shin, rocking
                rock = 0.08 * math.sin(t * 2.6)
                pose.update(lean=-8 + 6 * rock, hipz=0.16, torx=0.18 + rock, torz=0.15,
                            legs=[(1.95, -1.9), (1.45, -0.25 - 0.1 * math.sin(t * 3))],
                            arms=[((-0.7, 0.5, 0), (0.4, 0, 0)), ((1.05 + rock, 0.15, 0), (0.55, 0, 0))])
                R["root"].location = (SIT.x, SIT.y, 0)
        if n == "R4":
            if 5.2 <= t < 7.0:     # slide tackle, then on the floor
                u = min(1, (t - 5.2) / 0.25)
                pose.update(lean=-62 * u, hipz=0.9 - 0.55 * u, legs=[(1.35 * u, 0), (0.6 * u, -1.4 * u)],
                            arms=[((-0.9 * u, 0.5, 0), (0.3, 0, 0)), ((0.3, -0.9 * u, 0), (0.3, 0, 0))])
            elif 7.0 <= t < 7.6:
                u = 1 - (t - 7.0) / 0.6; u = u * u * (3 - 2 * u)
                pose.update(lean=-62 * u + 25 * math.sin(math.pi * (1 - u)), hipz=0.9 - 0.55 * u)
            elif t >= 8.2:         # protesting: arms wide, palms up, pumping
                u = min(1, (t - 8.2) / 0.3); pump = 0.25 * math.sin(t * 7)
                pose.update(arms=[((0.5 * u + pump, (2.0 + pump) * u, 0), (0.6 * u, 0, 0)),
                                  ((0.5 * u - pump, -(2.0 - pump) * u, 0), (0.6 * u, 0, 0))], lean=6 * u, torx=-0.08 * u)
        if n == "REF":
            if 2.3 <= t < 3.3:     # hand to the earpiece
                u = math.sin(math.pi * (t - 2.3) / 1.0) ** 0.5
                a0 = pose["arms"][1]
                pose["arms"][1] = ((a0[0][0] * (1 - u) + 0.35 * u, a0[0][1] * (1 - u) - 2.09 * u, 0), (a0[1][0] * (1 - u), -2.34 * u, 0))
            if t >= 9.5:           # thinking: hand on hip / chin
                u = min(1, (t - 9.5) / 0.6)
                pose["arms"][0] = ((0.2 * u, 0.6 * u, 0), (1.6 * u, 0, 0))
                pose["arms"][1] = ((0.9 * u, -0.25 * u, 0), (2.2 * u, 0, -0.3 * u))
        if n == "GK" and spd < 0.8:
            pose.update(legs=[(0.25, -0.5), (-0.05, -0.5)], lean=10, arms=[((0.6, 0.5, 0), (0.6, 0, 0)), ((0.6, -0.5, 0), (0.6, 0, 0))], hipz=0.84)
        # ---- apply
        R["body"].rotation_euler = (-math.radians(pose["lean"]), math.radians(pose["roll"]), 0)
        R["hips"].location = (0, 0, pose["hipz"]); R["hips"].rotation_euler = (0, 0, -0.5 * pose["torz"])
        R["torso"].rotation_euler = (pose["torx"], 0, pose["torz"])
        for (hp, kn), (a, b) in zip(R["legs"], pose["legs"]):
            hp.rotation_euler = (a, 0, 0); kn.rotation_euler = (b, 0, 0)
        for (sh, el), (a, b) in zip(R["arms"], pose["arms"]):
            sh.rotation_euler = a; el.rotation_euler = b
        # head looks at its target (limited), smoothed
        look = angdiff(heading_to(p, tgt), heading)
        look = max(-1.1, min(1.1, look)); hs += (look - hs) * 0.18
        R["neck"].rotation_euler = (0, 0, 0.4 * hs); R["head"].rotation_euler = (-0.05, 0, 0.6 * hs)
        if n == "B9" and t >= 6.25: R["head"].rotation_euler = (-0.25, 0, 0.6 * hs)
        for o in (R["root"],): o.keyframe_insert("location", frame=f); o.keyframe_insert("rotation_euler", frame=f)
        for o in (R["body"], R["torso"], R["neck"], R["head"]) + tuple(x for pr in R["legs"] + R["arms"] for x in pr):
            o.keyframe_insert("rotation_euler", frame=f)
        R["hips"].keyframe_insert("location", frame=f); R["hips"].keyframe_insert("rotation_euler", frame=f)
        # face: brows, blinking, talking
        e = curve(EXPR[n], t)
        F = R["face"]
        F["browL"].rotation_euler = (0, math.radians(90) + 0.45 * e, 0); F["browR"].rotation_euler = (0, math.radians(90) - 0.45 * e, 0)
        F["browL"].keyframe_insert("rotation_euler", frame=f); F["browR"].keyframe_insert("rotation_euler", frame=f)
        bl = 1.0
        if t > blink_t:
            if t < blink_t + 0.12: bl = 0.12
            else: blink_t = t + random.uniform(2.0, 4.0)
        for k in ("eyeL", "eyeR"):
            F[k].scale = (1, 0.5, 1.3 * bl); F[k].keyframe_insert("scale", frame=f)
        mo = 1.0
        if talking(n, t): mo = 1.0 + 2.6 * abs(math.sin(t * 13)) * (0.6 + 0.4 * abs(math.sin(t * 5.3)))
        F["mouth"].scale = (1, 1, 1); F["mouth"].scale = (mo, 1, 1); F["mouth"].keyframe_insert("scale", frame=f)
tick("animated")

from mathutils import Quaternion
q = Quaternion()
for i, f in enumerate(frames):
    t = T(f); h = 0.12
    if 5.45 < t < 6.6: u = t - 5.45; h += 0.4 * math.exp(-u * 2.5) * abs(math.sin(math.pi * u / 0.35))
    if i:
        d = bpath[i] - bpath[i - 1]
        if d.length > 1e-5: q = Quaternion(Vector((d.y, -d.x, 0)).normalized(), -d.length / 0.12) @ q
    ball.location = (bpath[i].x, bpath[i].y, h); ball.rotation_quaternion = q
    ball.keyframe_insert("location", frame=f); ball.keyframe_insert("rotation_quaternion", frame=f)
for f in frames:
    t = T(f); rv = curve([(0, 0.1), (5.4, 0.3), (5.8, 1.0), (8, 0.8), (12, 0.5), (17, 0.4)], t)
    for ng, node in REACT_NODES:
        node.outputs[0].default_value = rv; node.outputs[0].keyframe_insert("default_value", frame=f)
for o in bpy.data.objects:     # constant-interpolation-free: keep linear so sub-frames (slow-mo) blend smoothly
    if o.animation_data and o.animation_data.action:
        for fc in o.animation_data.action.fcurves:
            for kp in fc.keyframe_points: kp.interpolation = "LINEAR"

# ---------------------------------------------------------------- referee POV camera + toy hands
cam_d = bpy.data.cameras.new("refcam"); cam_d.sensor_width = 36; cam_d.sensor_fit = "VERTICAL"; cam_d.lens = 17
cam_d.clip_start = 0.05
cam = link(bpy.data.objects.new("refcam", cam_d)); scn.camera = cam; cam.rotation_mode = "XYZ"
for o in bpy.data.objects:                       # we ARE the ref: hide his body from the camera
    if o.name.startswith("REF") and o.type in ("MESH", "FONT"): o.hide_render = True
def headw(n): return TOON[n]["head"].matrix_world @ Vector((0, 0, HEAD_R))
LOOKS = [(0.0, lambda: headw("B9") - Vector((0, 0, 0.75))),
         (5.5, lambda: Vector((40.6, 94.2, 0.35))),
         (6.45, lambda: headw("B9") - Vector((0, 0, 0.1))),
         (8.05, lambda: headw("R4") - Vector((0, 0, 0.12))),
         (10.7, lambda: headw("R4") - Vector((0, 0, 0.5))),
         (12.7, lambda: headw("B9") - Vector((0, 0, 0.15))),
         (13.9, lambda: headw("R4") - Vector((0, 0, 0.15))),
         (15.0, lambda: (headw("R4") + headw("B9")) / 2)]
yaw_s = pit_s = None; dist = 0.0; prevp = None
for i, f in enumerate(frames):
    t = T(f); scn.frame_set(f)
    hp = headw("REF"); k = max(j for j, (ts, _) in enumerate(LOOKS) if ts <= t)
    tg = LOOKS[k][1]()
    if k > 0:
        u = min(1, (t - LOOKS[k][0]) / 0.45); u = u * u * (3 - 2 * u); tg = LOOKS[k - 1][1]().lerp(tg, u)
    d = tg - hp; yaw = math.atan2(-d.x, d.y); pit = math.atan2(d.z, Vector((d.x, d.y)).length)
    if yaw_s is None: yaw_s, pit_s = yaw, pit
    yaw_s += angdiff(yaw, yaw_s) * 0.22; pit_s += (pit - pit_s) * 0.22
    p2 = Vector(PP["REF"][i]); step = 0 if prevp is None else (p2 - prevp).length; prevp = p2; dist += step
    spd = step * FPS; bob = min(1, spd / 4) * 0.014 * math.sin(dist / 1.1 * 2 * math.pi)
    breath = 0.004 * math.sin(t * 1.9) + (0.006 * math.sin(t * 7.5) if t > 12.6 else 0)   # tense breathing at the end
    fw = Vector((-math.sin(yaw_s), math.cos(yaw_s), 0))
    cam.location = hp + fw * 0.12 + Vector((0, 0, -0.04 + bob))
    cam.rotation_euler = (math.pi / 2 + pit_s + bob * 0.3 + breath, 0.004 * math.sin(dist / 2.2 * 2 * math.pi), yaw_s)
    cam.keyframe_insert("location", frame=f); cam.keyframe_insert("rotation_euler", frame=f)

# toy POV arms (camera space: -z forward, +y up, +x right)
RSK = SKINS[0]; SLV = KITS["ref"]["shirt"]; TRIM = KITS["ref"]["trim"]
def pov_arm(nm, side):
    root = empty(nm, cam); root.rotation_mode = "XYZ"
    capsule(nm + "_slv", 0.072, 0.22, SLV, root, (0, 0, 0.06))
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=False, segments=20, radius1=0.078, radius2=0.078, depth=0.03)
    cf = obj_from_bm(nm + "_cuff", bm, TRIM, root); cf.location = (0, 0, -0.145)
    capsule(nm + "_fa", 0.055, 0.3, RSK, root, (0, 0, -0.02))
    hand = sphere(nm + "_hand", 0.07, RSK, root, (0, 0, -0.33), (1.0, 0.62, 1.05), seg=20)
    th = capsule(nm + "_thumb", 0.024, 0.08, RSK, root, (-0.055 * side, 0.0, -0.3)); th.rotation_euler = (0, -0.7 * side, 0)
    return root, hand
armR, handR = pov_arm("povR", 1); armL, handL = pov_arm("povL", -1)
# right hand pointing finger
fin = capsule("povR_finger", 0.02, 0.1, RSK, armR, (0.0, 0.0, -0.37))
# whistle in the right hand
WH = clay("whistle", (0.75, 0.76, 0.8), 0.25); WH.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = 0.9
wh = rbox("whistle", (0.05, 0.035, 0.08), WH, armR, (0.0, 0.035, -0.4))
# notebook in the left hand: #4 already booked
NB = clay("nb_cover", (0.05, 0.05, 0.06), 0.5); PG = clay("nb_page", (0.95, 0.95, 0.9), 0.8)
INK = clay("ink", (0.05, 0.05, 0.08), 0.6); YC = clay("ycard", (1.0, 0.82, 0.05), 0.4)
book = empty("notebook", armL, (0.02, 0.06, -0.38)); book.rotation_mode = "XYZ"
rbox("nb_cov", (0.17, 0.24, 0.012), NB, book, (0, 0, 0), crease=0.9)
rbox("nb_pg", (0.155, 0.225, 0.006), PG, book, (0, 0, 0.008), crease=0.9)
def ink(txt, size, loc, m=INK):
    cu = bpy.data.curves.new("nbt", "FONT"); cu.body = txt; cu.font = FONT; cu.size = size; cu.extrude = 0.0005
    cu.align_x = "CENTER"; cu.align_y = "CENTER"; o = link(bpy.data.objects.new("nbt", cu)); o.data.materials.append(m)
    o.parent = book; o.location = loc; o.rotation_mode = "XYZ"; return o
ink("RED #4", 0.034, (0, 0.07, 0.013))
yc = rbox("nb_y", (0.035, 0.05, 0.003), YC, book, (-0.035, 0.0, 0.013), crease=0.9); ink("61'", 0.032, (0.03, 0.0, 0.013))
ink("BLU #9  —", 0.024, (0, -0.07, 0.013))
for o in (fin, wh, book): o.hide_render = False
def arm_key(o, f, loc, rot): o.location = loc; o.rotation_euler = rot; o.keyframe_insert("location", frame=f); o.keyframe_insert("rotation_euler", frame=f)
def vis_key(o, f, on):
    for c in [o] + list(o.children_recursive):
        if c.type in ("MESH", "FONT"): c.hide_render = not on; c.keyframe_insert("hide_render", frame=f)
REST_R, REST_L = ((0.32, -0.75, -0.1), (0, 0, 0)), ((-0.32, -0.75, -0.1), (0, 0, 0))
GEST_R = [  # (t, loc, rot) right hand: point at the spot of the foul, calm-down palm, whistle up
    (0, *REST_R), (6.35, *REST_R), (6.65, (0.13, -0.3, -0.24), (0.4, 0, 0.1)), (7.6, (0.14, -0.29, -0.24), (0.43, 0, 0.08)),
    (7.95, *REST_R), (8.9, *REST_R), (9.2, (0.14, -0.4, -0.5), (1.15, 0, -0.1)), (10.3, (0.15, -0.39, -0.5), (1.1, 0, -0.12)),
    (10.6, *REST_R), (14.5, *REST_R), (15.3, (0.13, -0.4, -0.34), (0.75, 0, 0.3)), (17, (0.13, -0.4, -0.34), (0.75, 0, 0.3))]
GEST_L = [(0, *REST_L), (8.9, *REST_L), (9.2, (-0.14, -0.4, -0.5), (1.15, 0, 0.1)), (10.3, (-0.15, -0.39, -0.5), (1.1, 0, 0.12)),
          (10.55, *REST_L), (10.9, (-0.06, -0.42, -0.34), (0.75, 0, 0.08)), (12.4, (-0.06, -0.41, -0.34), (0.75, 0, 0.08)),
          (12.8, *REST_L), (17, *REST_L)]
def gest(keys, t):
    for (t0, l0, r0), (t1, l1, r1) in zip(keys, keys[1:]):
        if t <= t1:
            u = (t - t0) / (t1 - t0) if t1 > t0 else 1; u = u * u * (3 - 2 * u)
            return Vector(l0).lerp(Vector(l1), u), Vector(r0).lerp(Vector(r1), u)
    return Vector(keys[-1][1]), Vector(keys[-1][2])
for f in frames:
    t = T(f)
    l, r_ = gest(GEST_R, t); arm_key(armR, f, l + Vector((0, 0.004 * math.sin(t * 3), 0)), r_)
    l, r_ = gest(GEST_L, t); arm_key(armL, f, l + Vector((0, 0.004 * math.sin(t * 3 + 1), 0)), r_)
    book.rotation_euler = (-0.75 + 0.3, 0, 0); book.keyframe_insert("rotation_euler", frame=f)
    vis_key(fin, f, 6.4 < t < 7.9); vis_key(wh, f, t > 14.3); vis_key(book, f, 10.6 < t < 12.7)
for o in bpy.data.objects:
    if o.animation_data and o.animation_data.action:
        for fc in o.animation_data.action.fcurves:
            for kp in fc.keyframe_points:
                kp.interpolation = "CONSTANT" if fc.data_path == "hide_render" else "LINEAR"

# output timeline: (name, out_seconds, story_t0, rate)
SHOTS = [("live", 5.3, 0.0, 1.0), ("slowmo", 3.0, 5.3, 0.3), ("live2", 9.4, 6.2, 1.0), ("freeze", 5.0, 15.6, 0.0)]
def out_frames():
    k = 1
    for name, dur, s0, rate in SHOTS:
        for j in range(int(round(dur * FPS))):
            u = j / FPS; yield k, name, s0 + u * rate, rate; k += 1
TOTAL = sum(int(round(s[1] * FPS)) for s in SHOTS)
print("output frames", TOTAL)

# ---------------------------------------------------------------- render settings
r = scn.render
r.resolution_x, r.resolution_y, r.resolution_percentage = 1080, 1920, SCALE
r.image_settings.file_format = "PNG"; r.fps = FPS
r.engine = "CYCLES"; scn.cycles.device = "CPU"; scn.cycles.samples = 16; scn.cycles.adaptive_threshold = 0.03
scn.cycles.use_denoising = True; scn.cycles.denoiser = "OPENIMAGEDENOISE"
r.use_motion_blur = True; scn.cycles.max_bounces = 3; scn.cycles.diffuse_bounces = 1; scn.cycles.glossy_bounces = 1
scn.view_settings.view_transform = "AgX"; scn.view_settings.look = "AgX - Punchy"
scn.view_settings.exposure = 0.25
vl = scn.view_layers[0]; vl.use_pass_mist = True
scn.use_nodes = True; nt = scn.node_tree
for nd in list(nt.nodes): nt.nodes.remove(nd)
rl = nt.nodes.new("CompositorNodeRLayers"); comp = nt.nodes.new("CompositorNodeComposite")
haze = nt.nodes.new("CompositorNodeMixRGB"); haze.inputs[2].default_value = (0.05, 0.09, 0.22, 1)
mm = nt.nodes.new("CompositorNodeMath"); mm.operation = "MULTIPLY"; mm.inputs[1].default_value = 0.55
nt.links.new(rl.outputs["Mist"], mm.inputs[0]); nt.links.new(mm.outputs[0], haze.inputs[0]); nt.links.new(rl.outputs["Image"], haze.inputs[1])
gl = nt.nodes.new("CompositorNodeGlare"); gl.glare_type = "FOG_GLOW"; gl.threshold = 1.2; gl.size = 7; gl.mix = -0.6
nt.links.new(haze.outputs[0], gl.inputs[0]); nt.links.new(gl.outputs[0], comp.inputs[0])
bpy.ops.wm.save_as_mainfile(filepath=OUT.rstrip("/") + "/toon.blend")

if "--norender" in ARGV: sys.exit(0)
only = None
if "--frames" in ARGV: only = {int(x) for x in ARGV[ARGV.index("--frames") + 1].split(",")}
for k, name, ts, rate in out_frames():
    path = OUT.rstrip("/") + f"/t_{k:04d}.png"
    if only is not None and k not in only: continue
    if only is None and os.path.exists(path): continue
    fs = ts * FPS + 1; scn.frame_set(int(fs), subframe=fs - int(fs))
    r.motion_blur_shutter = 0.4 * max(rate, 0.05)
    r.filepath = path
    bpy.ops.render.render(write_still=True)
    print(f"Saved frame {k} {name}", flush=True)
