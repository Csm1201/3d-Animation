"""Episode 2 (toon, referee POV): a last-minute corner pinballs round the box, clips a hand, and is volleyed in.

Run:  blender -b -P corner_scene.py -- <out_dir> CYCLES <res_scale> [--norender] [--frames a,b,c]
Reuses the stadium, night lighting, toy-character builder and render settings from toon_scene.py.
"""
import bpy, bmesh, math, os, sys, random
from mathutils import Vector, Euler, Quaternion

HERE = os.path.dirname(os.path.abspath(__file__)); TS = os.path.join(HERE, "toon_scene.py")
SRC = open(TS).read()
partA = SRC[:SRC.index("# ---------------------------------------------------------------- cast (all original)")]
partC = SRC[SRC.index("# ---------------------------------------------------------------- render settings"):SRC.index('if "--norender" in ARGV')]
partC = partC.replace('"/toon.blend"', '"/corner.blend"')
G = globals(); G["__file__"] = TS
exec(compile(partA, TS, "exec"), G)
random.seed(21)

# ---------------------------------------------------------------- cast
CAST = {
    "B9":  ("blu", 1, "short", 0, 9, 1.0, 1.0),
    "B11": ("blu", 2, "curly", 0, 11, 1.02, 1.0),
    "B7":  ("blu", 0, "quiff", 3, 7, 0.97, 0.95),
    "B8":  ("blu", 3, "buzz", 1, 8, 1.0, 1.0),
    "R4":  ("red", 2, "bald", 0, 4, 1.05, 1.12),
    "R5":  ("red", 1, "curly", 0, 5, 1.03, 1.0),
    "R2":  ("red", 3, "short", 0, 2, 1.0, 1.0),
    "R3":  ("red", 0, "quiff", 3, 3, 0.98, 1.0),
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
flag = g["cyl"]("flagpole", (68, 105, 0), (68, 105, 1.5), 0.02, KITS["ref"]["trim"])

# ---------------------------------------------------------------- story (seconds)
T = lambda f: (f - 1) / FPS
SEND = 15.0; NF = int(SEND * FPS) + 2; frames = list(range(1, NF + 1))
def interp(keys, t):
    if t <= keys[0][0]: return Vector(keys[0][1])
    for (t0, p0), (t1, p1) in zip(keys, keys[1:]):
        if t <= t1: return Vector(p0).lerp(Vector(p1), (t - t0) / (t1 - t0))
    return Vector(keys[-1][1])
def smooth_path(keys, win=5):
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
def bump(t, t0, t1): return math.sin(math.pi * (t - t0) / (t1 - t0)) if t0 < t < t1 else 0.0

# ball: contact points joined by true projectile arcs (gravity between contacts)
BK = [(0, (67.55, 104.55, 0.12)), (1.0, (67.55, 104.55, 0.12)), (2.1, (37.4, 99.4, 2.0)), (2.8, (30.55, 104.9, 1.3)),
      (3.3, (32.7, 101.9, 1.75)), (3.9, (35.5, 98.3, 0.12)), (4.25, (36.2, 97.75, 0.5)), (4.7, (37.6, 98.9, 1.82)),
      (5.15, (38.4, 99.4, 0.12)), (5.6, (39.2, 99.85, 0.45)), (6.0, (35.4, 105.1, 1.2)), (6.15, (35.3, 105.9, 0.95)),
      (6.6, (35.25, 106.0, 0.12)), (SEND, (35.25, 106.0, 0.12))]
def ball_at(t):
    for (t0, p0), (t1, p1) in zip(BK, BK[1:]):
        if t <= t1:
            u = (t - t0) / (t1 - t0) if t1 > t0 else 0; p = Vector(p0).lerp(Vector(p1), u)
            if p0 != p1 and t0 >= 1.0 and not (t0 >= 6.15): p.z += 0.5 * 9.81 * (t - t0) * (t1 - t)
            if 1.0 <= t0 < 2.1: p.x += 1.6 * math.sin(math.pi * u)          # in-swinging curl on the corner
            return p
    return Vector(BK[-1][1])
BP = [ball_at(T(f)) for f in frames]

PATHS = {
    "B7":  [(0, (66.4, 103.2)), (0.6, (66.6, 103.5)), (1.0, (67.3, 104.3)), (1.6, (66.0, 103.0)), (6.2, (60, 100)), (8, (50, 101)), (15, (47, 101))],
    "B9":  [(0, (40.9, 97.2)), (3.5, (40.0, 98.4)), (5.45, (39.6, 99.55)), (6.2, (41.5, 100.5)), (8, (50, 102)), (15, (48, 101.5))],
    "B11": [(0, (36.6, 96.9)), (3.8, (37.0, 98.4)), (4.45, (37.15, 98.9)), (5.4, (37.2, 99.0)), (7.0, (38.0, 97.6)), (10.0, (39.2, 95.7)), (15, (39.2, 95.7))],
    "B8":  [(0, (33.5, 98.5)), (4, (33.9, 99.6)), (6.6, (37, 100)), (9, (44, 101)), (15, (45, 101))],
    "R4":  [(0, (39.4, 98.6)), (5.5, (39.8, 99.3)), (6.6, (39.3, 98.2)), (8.2, (38.6, 96.5)), (15, (38.6, 96.5))],
    "R5":  [(0, (37.0, 98.6)), (2.1, (37.35, 99.1)), (4, (36.4, 99.4)), (7.0, (36.5, 98.0)), (8.8, (36.7, 96.4)), (15, (36.7, 96.4))],
    "R2":  [(0, (35.4, 96.8)), (4.25, (36.25, 97.45)), (6.6, (36.0, 98.0)), (9, (37.3, 97.4)), (15, (37.3, 97.4))],
    "R3":  [(0, (32.0, 100.4)), (4, (32.6, 100.8)), (8, (31.8, 98.6)), (15, (31.6, 98.2))],
    "GK":  [(0, (34.0, 104.2)), (2.3, (33.4, 104.1)), (3.0, (33.0, 103.0)), (3.4, (32.9, 102.2)), (5.0, (33.2, 102.8)), (7, (33.6, 104.0)), (15, (33.6, 104.0))],
    "REF": [(0, (38.2, 94.4)), (3, (38.8, 95.2)), (5, (39.0, 95.5)), (7, (38.4, 95.3)), (9, (37.8, 95.0)), (15, (37.8, 95.0))],
}
PP = {n: smooth_path(k, 4) for n, k in PATHS.items()}
EXPR = {"B9": [(0, 0.5), (6.1, -0.2)], "B11": [(0, 0.4), (7.0, -0.9)], "R4": [(0, 0.5), (6.2, 1.0)], "R5": [(0, 0.5), (6.2, 1.0)],
        "R2": [(0, 0.3), (6.2, 0.9)], "R3": [(0, 0.3), (6.2, 0.8)], "GK": [(0, 0.2), (6.1, 1.0)], "B7": [(0, 0.3), (6.1, -0.1)],
        "B8": [(0, 0.2)], "REF": [(0, 0)]}
TALK = {"R4": [(8.6, 10.3)], "B11": [(10.6, 12.3)], "R5": [(8.9, 10.0)], "B9": [(6.3, 7.4)], "GK": [(6.4, 7.6)]}
JUMP = {"R5": (1.85, 2.4, 0.32), "B11": (4.4, 5.0, 0.36), "GK": (3.0, 3.55, 0.55)}

for n, R in TOON.items():
    path = PP[n]; prev = path[0]; ph = random.uniform(0, 6.28); heading = None; spd = 0.0; hs = 0.0
    blink_t = random.uniform(0.5, 3)
    for i, f in enumerate(frames):
        t = T(f); p = path[i]; v = p - prev; step = v.length; prev = p
        spd += (step * FPS - spd) * 0.3
        ref2 = PP["REF"][i]; ball2 = BP[i].to_2d()
        tgt = ball2
        if t > 6.3 and n in ("R4", "R5", "R2", "B11"): tgt = ref2
        if spd > 0.9: want = math.atan2(-v.x, v.y)
        else: want = heading_to(p, tgt)
        if n == "B11" and 4.2 < t < 5.4: want = 0.0                 # facing the goal as he jumps
        heading = want if heading is None else heading + angdiff(want, heading) * (0.3 if spd > 0.9 else 0.15)
        cyc = 1.5 + 0.38 * spd; ph += step / cyc * 2 * math.pi
        amp = min(1.0, spd / 6.0); sw = math.sin(ph) * amp * 0.85
        jz = 0.0
        if n in JUMP:
            a, b, hgt = JUMP[n]; jz = hgt * bump(t, a, b)
        R["root"].location = (p.x, p.y, 0.05 * amp * abs(math.cos(ph)) + jz); R["root"].rotation_euler = (0, 0, heading)
        pose = dict(lean=min(12, spd * 1.8), roll=2.5 * amp * math.sin(ph), hipz=0.9, torx=0.025 * math.sin(t * 1.7) * (1 - amp), torz=0.12 * sw,
                    legs=[(sw + 0.1 * amp, -(0.12 + amp * 1.7 * max(0, math.sin(ph - 1.0)) ** 1.5)),
                          (-sw + 0.1 * amp, -(0.12 + amp * 1.7 * max(0, math.sin(ph + math.pi - 1.0)) ** 1.5))],
                    arms=[((-sw * 0.8, 0.12, 0), (0.25 + amp * 1.2, 0, 0)), ((sw * 0.8, -0.12, 0), (0.25 + amp * 1.2, 0, 0))])
        if spd < 0.9 and t < 6.0 and n not in ("GK", "REF", "B7"):   # jostling stance in the box
            pose.update(legs=[(0.2, -0.35), (-0.1, -0.35)], hipz=0.86, lean=8,
                        arms=[((0.3 + 0.1 * math.sin(t * 3 + ph), 0.45, 0), (0.7, 0, 0)), ((0.3, -0.45, 0), (0.7, 0, 0))])
        if jz > 0:                                                    # tuck the legs on a jump
            pose["legs"] = [(0.35, -0.7), (0.15, -0.5)]
        if n == "B7" and 0.6 < t < 1.25:                              # the corner kick
            u = (t - 0.6) / 0.65; kick = math.sin(math.pi * u)
            pose["legs"][1] = (-0.8 + 2.0 * u, -1.2 * (1 - u)); pose["arms"] = [((0, 0.9 * kick, 0), (0.3, 0, 0)), ((0.3, -0.6 * kick, 0), (0.3, 0, 0))]
        if n == "R5" and 1.85 < t < 2.4:                              # header: arms up for leverage, head snaps forward
            u = bump(t, 1.85, 2.4); pose["arms"] = [((1.4 * u, 0.5, 0), (0.6, 0, 0)), ((1.4 * u, -0.5, 0), (0.6, 0, 0))]
            pose["torx"] = 0.25 * u - 0.45 * max(0, (t - 2.05) / 0.2) * u
        if n == "GK" and 3.0 < t < 3.6:                               # punch: right fist up and forward
            u = bump(t, 3.0, 3.6); pose["arms"] = [((1.0 * u, 0.4, 0), (0.5, 0, 0)), ((2.6 * u, -0.2, 0), (0.2, 0, 0))]
        if n == "GK" and t >= 6.1:                                    # hands on head
            u = min(1, (t - 6.1) / 0.4); pose["arms"] = [((2.4 * u, 0.9 * u, 0), (2.1 * u, 0, 0)), ((2.4 * u, -0.9 * u, 0), (2.1 * u, 0, 0))]
        if n == "R2" and 4.1 < t < 4.6:                               # ball cannons off his shin
            pose["legs"][0] = (0.5 * bump(t, 4.1, 4.6), -0.3)
        if n == "B11":
            if 4.4 < t < 5.0:                                         # right arm flung up as he jumps
                u = bump(t, 4.35, 5.05) ** 0.6; pose["arms"][1] = ((0.25 * u, -1.95 * u, 0), (0.35 * u, 0, 0))
            if t > 10.2:                                              # taps his shoulder: "it hit me here!"
                u = min(1, (t - 10.2) / 0.35); tap = 0.12 * math.sin(t * 9) if t < 12.3 else 0
                pose["arms"][0] = ((1.25 * u + tap, -0.55 * u, 0), (2.0 * u, 0, 0))
                pose["arms"][1] = ((0.3 * u, -0.9 * u, 0), (0.6 * u, 0, 0))
        if n == "B9":
            if 5.35 < t < 5.85:                                       # the volley
                u = (t - 5.35) / 0.5; pose["legs"][1] = (-0.7 + 2.1 * math.sin(math.pi / 2 * u), -1.0 * (1 - u))
                pose["lean"] = -8; pose["arms"] = [((0.2, 1.1, 0), (0.3, 0, 0)), ((-0.3, -0.9, 0), (0.3, 0, 0))]
            if t > 6.1:                                               # aeroplane celebration
                u = min(1, (t - 6.1) / 0.3); pose["arms"] = [((0, 1.45 * u, 0), (0.1, 0, 0)), ((0, -1.45 * u, 0), (0.1, 0, 0))]
                pose["roll"] += 12 * u * math.sin(t * 2.5)
        if n in ("B7", "B8") and t > 6.6:
            u = min(1, (t - 6.6) / 0.4); pose["arms"] = [((2.6 * u, 0.3, 0), (0.3, 0, 0)), ((2.6 * u, -0.3, 0), (0.3, 0, 0))]
        if n in ("R4", "R5") and t > 8.2:                             # "HANDBALL!": one arm slapping the other, then arms wide
            u = min(1, (t - 8.2) / 0.3); pump = 0.25 * math.sin(t * 7)
            if n == "R4":
                pose["arms"] = [((0.6 * u + pump, 2.0 * u, 0), (0.6 * u, 0, 0)), ((0.6 * u - pump, -2.0 * u, 0), (0.6 * u, 0, 0))]
            else:
                pose["arms"] = [((1.3 * u, -0.6 * u, 0), (1.6 * u, 0, 0)), ((2.2 * u, -0.7 * u, 0), (0.2, 0, 0))]
            pose["lean"] = 6 * u
        if n in ("R2", "R3") and t > 6.2:
            u = min(1, (t - 6.2) / 0.3); pose["arms"] = [((2.3 * u, 0.5, 0), (0.4, 0, 0)), ((2.3 * u, -0.5, 0), (0.4, 0, 0))]
        R["body"].rotation_euler = (-math.radians(pose["lean"]), math.radians(pose["roll"]), 0)
        R["hips"].location = (0, 0, pose["hipz"]); R["hips"].rotation_euler = (0, 0, -0.5 * pose["torz"])
        R["torso"].rotation_euler = (pose["torx"], 0, pose["torz"])
        for (hp, kn), (a, b) in zip(R["legs"], pose["legs"]): hp.rotation_euler = (a, 0, 0); kn.rotation_euler = (b, 0, 0)
        for (sh, el), (a, b) in zip(R["arms"], pose["arms"]): sh.rotation_euler = a; el.rotation_euler = b
        look = max(-1.1, min(1.1, angdiff(heading_to(p, tgt), heading))); hs += (look - hs) * 0.25
        up = 0.0
        if n != "REF" and t < 6.1:                                    # everyone's eyes follow a high ball
            dz = BP[i].z - 1.6; up = -max(-0.2, min(0.6, dz / max(1.0, (BP[i].to_2d() - p).length)))
        R["neck"].rotation_euler = (0, 0, 0.4 * hs); R["head"].rotation_euler = (up - 0.05, 0, 0.6 * hs)
        R["root"].keyframe_insert("location", frame=f); R["root"].keyframe_insert("rotation_euler", frame=f)
        for o in (R["body"], R["torso"], R["neck"], R["head"]) + tuple(x for pr in R["legs"] + R["arms"] for x in pr):
            o.keyframe_insert("rotation_euler", frame=f)
        R["hips"].keyframe_insert("location", frame=f); R["hips"].keyframe_insert("rotation_euler", frame=f)
        e = curve(EXPR[n], t); F = R["face"]
        F["browL"].rotation_euler = (0, math.radians(90) + 0.45 * e, 0); F["browR"].rotation_euler = (0, math.radians(90) - 0.45 * e, 0)
        F["browL"].keyframe_insert("rotation_euler", frame=f); F["browR"].keyframe_insert("rotation_euler", frame=f)
        bl = 1.0
        if t > blink_t:
            if t < blink_t + 0.12: bl = 0.12
            else: blink_t = t + random.uniform(2.0, 4.0)
        for k in ("eyeL", "eyeR"): F[k].scale = (1, 0.5, 1.3 * bl); F[k].keyframe_insert("scale", frame=f)
        mo = 1.0
        if any(a <= t <= b for a, b in TALK.get(n, [])): mo = 1.0 + 2.6 * abs(math.sin(t * 13)) * (0.6 + 0.4 * abs(math.sin(t * 5.3)))
        if n == "B9" and t > 6.1: mo = max(mo, 2.6)                    # mouth wide open, screaming
        F["mouth"].scale = (mo, 1, 1); F["mouth"].keyframe_insert("scale", frame=f)
tick("animated")

q = Quaternion()
for i, f in enumerate(frames):
    if i:
        d = BP[i] - BP[i - 1]; d2 = d.to_2d()
        if d2.length > 1e-5: q = Quaternion(Vector((d2.y, -d2.x, 0)).normalized(), -d2.length / 0.12) @ q
    ball.location = BP[i]; ball.rotation_quaternion = q
    ball.keyframe_insert("location", frame=f); ball.keyframe_insert("rotation_quaternion", frame=f)
for f in frames:
    t = T(f); rv = curve([(0, 0.3), (1.0, 0.5), (2.8, 0.8), (5.9, 0.6), (6.05, 1.0), (9, 1.0), (15, 0.8)], t)
    for ng, node in REACT_NODES:
        node.outputs[0].default_value = rv; node.outputs[0].keyframe_insert("default_value", frame=f)
# ---------------------------------------------------------------- referee POV camera + toy hands
cam_d = bpy.data.cameras.new("refcam"); cam_d.sensor_width = 36; cam_d.sensor_fit = "VERTICAL"; cam_d.lens = 17; cam_d.clip_start = 0.05
cam = link(bpy.data.objects.new("refcam", cam_d)); scn.camera = cam; cam.rotation_mode = "XYZ"
for o in bpy.data.objects:
    if o.name.startswith("REF") and o.type in ("MESH", "FONT"): o.hide_render = True
def headw(n): return TOON[n]["head"].matrix_world @ Vector((0, 0, HEAD_R))
LOOKS = [(0.0, lambda: Vector((64, 104, 0.6))),
         (0.9, lambda: ball.matrix_world.translation.copy()),
         (6.5, lambda: headw("B9") - Vector((0, 0, 0.3))),
         (7.9, lambda: headw("R4") - Vector((0, 0, 0.1))),
         (10.4, lambda: headw("B11") - Vector((0, 0, 0.15))),
         (12.6, lambda: (headw("B11") + headw("R4")) / 2 - Vector((0, 0, 0.1)))]
yaw_s = pit_s = None; dist = 0.0; prevp = None
for i, f in enumerate(frames):
    t = T(f); scn.frame_set(f)
    hp = headw("REF"); k = max(j for j, (ts, _) in enumerate(LOOKS) if ts <= t)
    tg = LOOKS[k][1]()
    if k > 0:
        u = min(1, (t - LOOKS[k][0]) / 0.45); u = u * u * (3 - 2 * u); tg = LOOKS[k - 1][1]().lerp(tg, u)
    d = tg - hp; yaw = math.atan2(-d.x, d.y); pit = math.atan2(d.z, Vector((d.x, d.y)).length)
    if yaw_s is None: yaw_s, pit_s = yaw, pit
    kf = 0.3 if 1.0 < t < 6.4 else 0.2                              # snappier head turns while the ball pinballs
    yaw_s += angdiff(yaw, yaw_s) * kf; pit_s += (pit - pit_s) * kf
    p2 = Vector(PP["REF"][i]); step = 0 if prevp is None else (p2 - prevp).length; prevp = p2; dist += step
    bob = min(1, step * FPS / 4) * 0.014 * math.sin(dist / 1.1 * 2 * math.pi)
    breath = 0.004 * math.sin(t * 1.9) + (0.006 * math.sin(t * 7.5) if t > 12.0 else 0)
    fw = Vector((-math.sin(yaw_s), math.cos(yaw_s), 0))
    cam.location = hp + fw * 0.12 + Vector((0, 0, -0.04 + bob))
    cam.rotation_euler = (math.pi / 2 + pit_s + bob * 0.3 + breath, 0, yaw_s)
    cam.keyframe_insert("location", frame=f); cam.keyframe_insert("rotation_euler", frame=f)

RSK = SKINS[0]; SLV = KITS["ref"]["shirt"]; TRIM = KITS["ref"]["trim"]
def pov_arm(nm, side):
    root = empty(nm, cam); root.rotation_mode = "XYZ"
    capsule(nm + "_slv", 0.072, 0.22, SLV, root, (0, 0, 0.06))
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=False, segments=20, radius1=0.078, radius2=0.078, depth=0.03)
    cf = obj_from_bm(nm + "_cuff", bm, TRIM, root); cf.location = (0, 0, -0.145)
    capsule(nm + "_fa", 0.055, 0.3, RSK, root, (0, 0, -0.02))
    sphere(nm + "_hand", 0.07, RSK, root, (0, 0, -0.33), (1.0, 0.62, 1.05), seg=20)
    th = capsule(nm + "_thumb", 0.024, 0.08, RSK, root, (-0.055 * side, 0.0, -0.3)); th.rotation_euler = (0, -0.7 * side, 0)
    return root
armR, armL = pov_arm("povR", 1), pov_arm("povL", -1)
WH = clay("whistle", (0.75, 0.76, 0.8), 0.25); WH.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = 0.9
wh = rbox("whistle", (0.05, 0.035, 0.08), WH, armR, (0.0, 0.035, -0.4))
REST_R, REST_L = ((0.32, -0.75, -0.1), (0, 0, 0)), ((-0.32, -0.75, -0.1), (0, 0, 0))
GEST_R = [(0, *REST_R), (8.5, *REST_R), (8.8, (0.14, -0.4, -0.5), (1.15, 0, -0.1)), (10.1, (0.15, -0.39, -0.5), (1.1, 0, -0.12)),
          (10.4, *REST_R), (12.6, *REST_R), (13.4, (0.13, -0.4, -0.34), (0.75, 0, 0.3)), (SEND, (0.13, -0.4, -0.34), (0.75, 0, 0.3))]
GEST_L = [(0, *REST_L), (8.5, *REST_L), (8.8, (-0.14, -0.4, -0.5), (1.15, 0, 0.1)), (10.1, (-0.15, -0.39, -0.5), (1.1, 0, 0.12)),
          (10.4, *REST_L), (SEND, *REST_L)]
def gest(keys, t):
    for (t0, l0, r0), (t1, l1, r1) in zip(keys, keys[1:]):
        if t <= t1:
            u = (t - t0) / (t1 - t0) if t1 > t0 else 1; u = u * u * (3 - 2 * u)
            return Vector(l0).lerp(Vector(l1), u), Vector(r0).lerp(Vector(r1), u)
    return Vector(keys[-1][1]), Vector(keys[-1][2])
for f in frames:
    t = T(f)
    for arm, keys, ph in ((armR, GEST_R, 0), (armL, GEST_L, 1)):
        l, r_ = gest(keys, t); arm.location = l + Vector((0, 0.004 * math.sin(t * 3 + ph), 0)); arm.rotation_euler = r_
        arm.keyframe_insert("location", frame=f); arm.keyframe_insert("rotation_euler", frame=f)
    wh.hide_render = t < 12.4; wh.keyframe_insert("hide_render", frame=f)
for o in bpy.data.objects:
    if o.animation_data and o.animation_data.action:
        for fc in o.animation_data.action.fcurves:
            for kp in fc.keyframe_points: kp.interpolation = "CONSTANT" if fc.data_path == "hide_render" else "LINEAR"

# output timeline: live chaos, slow-mo of the hand, the protests, freeze on the decision
SHOTS = [("live", 7.6, 0.0, 1.0), ("replay", 3.0, 4.15, 0.25), ("live2", 6.0, 7.6, 1.0), ("freeze", 5.0, 13.6, 0.0)]
def out_frames():
    k = 1
    for name, dur, s0, rate in SHOTS:
        for j in range(int(round(dur * FPS))):
            yield k, name, s0 + j / FPS * rate, rate; k += 1
print("output frames", sum(int(round(s[1] * FPS)) for s in SHOTS))

exec(compile(partC, TS, "exec"), G)
if "--norender" in ARGV: sys.exit(0)
prev_name = None
only = None
if "--frames" in ARGV: only = {int(x) for x in ARGV[ARGV.index("--frames") + 1].split(",")}
for k, name, ts, rate in out_frames():
    path = OUT.rstrip("/") + f"/t_{k:04d}.png"
    if only is not None and k not in only: continue
    if only is None and os.path.exists(path): continue
    if rate == 0 and only is None and os.path.exists(OUT.rstrip("/") + f"/t_{k - 1:04d}.png") and prev_name == name:
        import shutil; shutil.copy(OUT.rstrip("/") + f"/t_{k - 1:04d}.png", path); continue   # frozen frame: reuse
    prev_name = name
    fs = ts * FPS + 1; scn.frame_set(int(fs), subframe=fs - int(fs))
    if name == "replay":       # broadcast-style push-in on the arm
        u = min(1, (ts - 4.15) / 0.3); cam_d.lens = 17 + 15 * u * u * (3 - 2 * u)
    else: cam_d.lens = 17
    r.motion_blur_shutter = 0.4 * max(rate, 0.05)
    r.filepath = path
    bpy.ops.render.render(write_still=True)
    print(f"Saved frame {k} {name}", flush=True)
