"""Episode 1 (toon, referee POV): a last-minute corner pinballs round the box, clips an arm, and is volleyed in.

Run:  blender -b -P corner_scene.py -- <out_dir> CYCLES <res_scale> [--norender] [--frames a,b,c]
Reuses the stadium and the toy-character builder from toon_scene.py; own team colours, lighting and staging.
Teams: TEAL (attacking, #9 scores) vs PURPLE (defending). Internal names: B* = teal, R* = purple.
"""
import bpy, bmesh, math, os, sys, random
from mathutils import Vector, Euler, Quaternion

HERE = os.path.dirname(os.path.abspath(__file__)); TS = os.path.join(HERE, "toon_scene.py")
SRC = open(TS).read()
partA = SRC[:SRC.index("# ---------------------------------------------------------------- cast (all original)")]
partC = SRC[SRC.index("# ---------------------------------------------------------------- render settings"):SRC.index('if "--norender" in ARGV')]
partC = partC.replace('"/toon.blend"', '"/corner.blend"')
G = globals(); G["__file__"] = TS
TEALC, PURPC = (0.0, 0.52, 0.5), (0.33, 0.09, 0.62)
STADIUM_SUBS = [   # crowd + seats in the two teams' colours
    ("SHIRT_HOME = [(0.04, 0.12, 0.6), (0.05, 0.15, 0.7), (0.9, 0.9, 0.92), (0.03, 0.08, 0.4)]",
     "SHIRT_HOME = [(0.33, 0.09, 0.62), (0.26, 0.06, 0.5), (0.9, 0.9, 0.92), (0.4, 0.15, 0.7)]"),
    ("SHIRT_AWAY = [(0.7, 0.03, 0.03), (0.55, 0.02, 0.02), (0.05, 0.05, 0.05)]",
     "SHIRT_AWAY = [(0.0, 0.52, 0.5), (0.0, 0.4, 0.38), (0.9, 0.9, 0.92)]"),
    ("(0.6, 0.04, 0.04, 1) if away else (0.04, 0.1, 0.45, 1)", "(0.0, 0.3, 0.29, 1) if away else (0.18, 0.05, 0.33, 1)"),
]
exec(compile(partA, TS, "exec"), G)
random.seed(21)

def recol(m, c):
    m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (*c, 1)
recol(KITS["blu"]["shirt"], TEALC); recol(KITS["blu"]["socks"], TEALC); recol(KITS["blu"]["shorts"], (0.95, 0.95, 0.97))
recol(KITS["blu"]["num"], (1, 1, 1)); recol(KITS["blu"]["trim"], (1, 1, 1))
recol(KITS["red"]["shirt"], PURPC); recol(KITS["red"]["socks"], PURPC); recol(KITS["red"]["shorts"], (0.95, 0.95, 0.97))
recol(KITS["red"]["num"], (1, 1, 1)); recol(KITS["red"]["trim"], (0.95, 0.8, 0.2))
recol(KITS["gk"]["shirt"], (0.95, 0.35, 0.6)); recol(KITS["gk"]["socks"], (0.95, 0.35, 0.6)); recol(KITS["gk"]["num"], (1, 1, 1))

# ---------------------------------------------------------------- cast
CAST = {
    "B7":  ("blu", 0, "quiff", 3, 7, 0.97, 0.95),    # corner taker
    "B9":  ("blu", 1, "short", 0, 9, 1.0, 1.0),      # scorer
    "B11": ("blu", 2, "curly", 0, 11, 1.02, 1.0),    # ball hits his arm/shoulder
    "B8":  ("blu", 3, "buzz", 1, 8, 1.0, 1.0),       # stands on the keeper
    "B5":  ("blu", 1, "buzz", 0, 5, 1.06, 1.1),      # big centre-back up for the corner
    "B6":  ("blu", 0, "short", 1, 6, 0.98, 1.0),     # edge of the box
    "R4":  ("red", 2, "bald", 0, 4, 1.05, 1.12),     # marks #9
    "R5":  ("red", 1, "curly", 0, 5, 1.03, 1.0),     # zonal, heads the corner on
    "R2":  ("red", 3, "short", 0, 2, 1.0, 1.0),      # marks #11, ball off his shin
    "R3":  ("red", 0, "quiff", 3, 3, 0.98, 1.0),     # far-post zone
    "R6":  ("red", 0, "short", 2, 6, 0.99, 1.0),     # near post
    "R8":  ("red", 2, "buzz", 0, 8, 1.01, 1.0),      # marks #5
    "R10": ("red", 3, "quiff", 0, 10, 0.97, 0.95),   # edge of the box, marks #6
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

# ---------------------------------------------------------------- helpers
T = lambda f: (f - 1) / FPS
SEND = 15.0; NF = int(SEND * FPS) + 2; frames = list(range(1, NF + 1))
FI = lambda t: int(round(t * FPS))                     # story time -> frame index
def interp(keys, t):
    if t <= keys[0][0]: return Vector(keys[0][1])
    for (t0, p0), (t1, p1) in zip(keys, keys[1:]):
        if t <= t1: return Vector(p0).lerp(Vector(p1), (t - t0) / (t1 - t0))
    return Vector(keys[-1][1])
def smooth(raw, win=4):
    out = []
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
def hd(f): return math.atan2(-f.x, f.y)
def right_of(f): return Vector((f.y, -f.x))
def bump(t, t0, t1): return math.sin(math.pi * (t - t0) / (t1 - t0)) if t0 < t < t1 else 0.0
def ss(x): x = max(0.0, min(1.0, x)); return x * x * (3 - 2 * x)

# ---------------------------------------------------------------- the ball: contacts joined by projectile arcs
GOAL = Vector((34.0, 105.0))
BK = [(0, (67.55, 104.55, 0.12)), (1.0, (67.55, 104.55, 0.12)),
      (2.1, (37.7, 99.6, 2.0)),     # flicked on by #5 (purple)
      (2.8, (30.5, 104.95, 1.3)),   # far post
      (3.3, (32.9, 102.3, 2.35)),   # keeper punches
      (3.9, (35.6, 98.2, 0.12)),    # bounce
      (4.25, (36.3, 97.7, 0.45)),   # off #2's shin
      (4.7, (37.5, 98.85, 1.82)),   # #11's arm / shoulder
      (5.15, (38.5, 99.35, 0.12)),  # bounce
      (5.6, (39.25, 99.8, 0.5)),    # #9 volleys
      (6.0, (36.3, 105.05, 1.75)),  # crosses the line
      (6.15, (36.2, 105.9, 1.4)), (6.6, (36.15, 106.0, 0.12)), (SEND, (36.15, 106.0, 0.12))]
def ball_at(t):
    for (t0, p0), (t1, p1) in zip(BK, BK[1:]):
        if t <= t1:
            u = (t - t0) / (t1 - t0) if t1 > t0 else 0; p = Vector(p0).lerp(Vector(p1), u)
            if p0 != p1 and t0 >= 1.0 and not (t0 >= 6.15): p.z += 0.5 * 9.81 * (t - t0) * (t1 - t)
            if 1.0 <= t0 < 2.1: p.x += 1.6 * math.sin(math.pi * u)          # curl on the delivery
            return p
    return Vector(BK[-1][1])
BP = [ball_at(T(f)) for f in frames]
def b2(t): return ball_at(t).to_2d()
def din(t): return (b2(t - 0.03) - b2(t)).normalized()        # towards where the ball came from
def dout(t): return (b2(t + 0.03) - b2(t)).normalized()       # where the ball is going

# where each player must be (root xy) and which way they face at their touch on the ball
def contact(t, f, fwd, side=0.0): return (t, b2(t) - f * fwd - right_of(f) * side, hd(f))
CONTACT = {
    "B7":  contact(1.0, dout(1.0), 0.33, 0.06),
    "R5":  contact(2.1, din(2.1), 0.28),
    "GK":  contact(3.3, dout(3.3), 0.33, 0.24),
    "R2":  contact(4.25, din(4.25), 0.33, 0.1),
    "B11": contact(4.7, din(4.7), 0.06, 0.32),
    "B9":  contact(5.6, dout(5.6), 0.72, -0.04),
}
def ck(n): return tuple(CONTACT[n][1])

# ---------------------------------------------------------------- movement (x, y keys); markers are generated
REF0, REF1 = (43.4, 94.6), (42.6, 95.6)
PATHS = {
    "B7":  [(0, (64.4, 102.6)), (0.5, (64.5, 102.7)), (1.0, ck("B7")), (1.35, (66.4, 104.2)), (2.0, (66.0, 103.8)),
            (6.3, (64.5, 103.0)), (8.5, (55.5, 103.4)), (15, (54.6, 103.0))],
    "B9":  [(0, (41.2, 96.4)), (0.6, (41.0, 96.8)), (1.9, (39.4, 99.6)), (3.0, (40.3, 98.6)), (4.5, (40.4, 98.7)),
            (5.25, (39.9, 98.95)), (5.6, ck("B9")), (5.9, (39.6, 99.6)), (7.0, (43.5, 100.6)), (8.5, (50.5, 102.8)),
            (10.5, (53.6, 103.4)), (15, (53.9, 103.6))],
    "B11": [(0, (36.4, 95.3)), (0.8, (36.6, 95.6)), (2.1, (36.0, 99.1)), (3.0, (36.6, 98.6)), (4.1, (37.2, 98.4)), (4.7, ck("B11")),
            (5.3, (38.0, 98.5)), (6.5, (38.4, 98.0)), (10.0, (40.9, 96.5)), (15, (40.9, 96.5))],
    "B8":  [(0, (33.0, 103.3)), (1.0, (33.3, 103.2)), (2.4, (33.9, 102.0)), (3.0, (34.4, 101.3)), (4.5, (34.8, 101.0)),
            (6.5, (37.5, 101.5)), (9.0, (47.0, 102.5)), (15, (51.0, 103.0))],
    "B5":  [(0, (43.2, 97.6)), (0.8, (43.0, 97.9)), (2.0, (38.9, 101.6)), (3.0, (39.3, 101.6)), (4.5, (40.6, 101.6)),
            (6.5, (43.0, 101.5)), (9.0, (50.0, 102.5)), (15, (52.5, 103.2))],
    "B6":  [(0, (46.5, 91.0)), (3.0, (46.0, 91.6)), (5.0, (45.5, 92.4)), (6.5, (47.5, 95.5)), (9.0, (51.5, 101.0)), (15, (52.8, 102.0))],
    "R6":  [(0, (37.9, 104.6)), (3.4, (37.9, 104.6)), (4.6, (39.6, 102.8)), (6.3, (39.0, 103.4)), (15, (38.8, 103.6))],
    "R3":  [(0, (31.6, 102.2)), (2.2, (31.4, 102.6)), (3.0, (32.0, 101.4)), (4.5, (33.3, 100.4)), (7.0, (33.8, 100.0)), (15, (34.0, 99.8))],
    "R5":  [(0, (38.6, 99.9)), (1.4, (38.4, 99.9)), (2.1, ck("R5")), (2.8, (37.2, 99.9)), (4.0, (36.2, 100.2)), (6.2, (36.5, 99.6)),
            (8.8, (41.0, 97.9)), (15, (41.0, 97.9))],
    "GK":  [(0, (33.7, 104.4)), (1.0, (34.3, 104.3)), (2.1, (33.6, 104.2)), (2.75, (32.4, 103.5)), (3.3, ck("GK")), (3.6, (33.1, 102.5)),
            (4.6, (33.5, 103.8)), (5.6, (33.8, 104.0)), (6.05, (34.7, 104.1)), (15, (34.7, 104.1))],
    "REF": [(0, REF0), (4.0, REF1), (15, REF1)],
}
MARK = {  # marker: (attacker, goal-side distance, sideways, release time, keys after release)
    "R4":  ("B9", 0.62, 0.25, 4.6, [(5.6, (39.0, 100.4)), (6.3, (38.6, 100.6)), (8.2, (41.9, 97.2)), (15, (41.9, 97.2))]),
    "R2":  ("B11", 0.6, -0.2, 3.7, [(4.25, ck("R2")), (5.0, (36.8, 97.6)), (6.5, (36.9, 97.9)), (9.0, (43.1, 97.4)), (15, (43.1, 97.4))]),
    "R8":  ("B5", 0.6, 0.2, 3.5, [(5.0, (40.4, 102.5)), (6.5, (40.0, 102.6)), (15, (39.6, 102.4))]),
    "R10": ("B6", 1.4, -0.4, 15, []),
}
LAG = 6
PP = {n: smooth([interp(k, T(f)) for f in frames], 4) for n, k in PATHS.items()}
for n, (att, off, side, rel, keys) in MARK.items():
    raw = []
    for i, f in enumerate(frames):
        a = PP[att][max(0, i - LAG)]; gdir = (GOAL - a).normalized(); pos = a + gdir * off + right_of(gdir) * side
        raw.append(pos)
    ir = FI(rel); pr = raw[min(ir, len(raw) - 1)]
    if keys:
        ks = [(rel, tuple(pr))] + keys
        for i in range(ir, len(raw)): raw[i] = interp(ks, T(frames[i]))
    PP[n] = smooth(raw, 4)
def fix_contacts(n):        # pin the exact touch position, blending the correction over +-0.35 s
    if n not in CONTACT: return
    tc, pos, _ = CONTACT[n]; ic = FI(tc); corr = pos - PP[n][ic]
    for i in range(len(frames)):
        w = 1 - abs(T(frames[i]) - tc) / 0.35
        if w > 0: PP[n][i] = PP[n][i] + corr * ss(w)
# keep everybody apart (no players walking through each other); touch moments are pinned
def pinned(n, t): return n in CONTACT and abs(t - CONTACT[n][0]) < 0.3
NAMES = list(PP)
for _ in range(2):
    for n in NAMES: fix_contacts(n)
    for i, f in enumerate(frames):
        t = T(f)
        for _it in range(3):
            for a in range(len(NAMES)):
                for b in range(a + 1, len(NAMES)):
                    na, nb = NAMES[a], NAMES[b]; d = PP[nb][i] - PP[na][i]; L_ = d.length
                    if L_ < 0.62:
                        push = (d.normalized() if L_ > 1e-4 else Vector((1, 0))) * (0.62 - L_)
                        wa, wb = (0 if pinned(na, t) else 1), (0 if pinned(nb, t) else 1)
                        if wa + wb == 0: continue
                        PP[na][i] = PP[na][i] - push * wa / (wa + wb); PP[nb][i] = PP[nb][i] + push * wb / (wa + wb)
    for n in NAMES: PP[n] = smooth(PP[n], 2)
for n in NAMES: fix_contacts(n)
md = min((PP[a][i] - PP[b][i]).length for i in range(len(frames)) for a in NAMES for b in NAMES if a < b)
print("closest approach between players: %.2f m" % md)

# ---------------------------------------------------------------- performances
EXPR = {"B9": [(0, 0.5), (6.1, -0.2)], "B11": [(0, 0.4), (7.0, -0.9)], "R4": [(0, 0.5), (6.2, 1.0)], "R5": [(0, 0.5), (6.2, 1.0)],
        "R2": [(0, 0.3), (6.2, 0.9)], "R3": [(0, 0.3), (6.2, 0.8)], "GK": [(0, 0.2), (6.1, 1.0)], "B7": [(0, 0.3), (6.1, -0.1)],
        "B8": [(0, 0.2)], "B5": [(0, 0.4), (6.1, -0.2)], "B6": [(0, 0.2)], "R6": [(0, 0.4), (6.2, 0.9)], "R8": [(0, 0.4), (6.2, 0.8)],
        "R10": [(0, 0.3)], "REF": [(0, 0)]}
TALK = {"R4": [(8.6, 10.3)], "B11": [(10.6, 12.3)], "R5": [(8.9, 10.0)], "B9": [(6.3, 7.4)], "GK": [(6.8, 7.8)], "R2": [(9.3, 10.4)]}
JUMP = {"R5": (1.85, 2.35, 0.32), "B11": (4.4, 5.0, 0.36), "GK": (3.0, 3.6, 0.55), "B5": (1.75, 2.25, 0.25)}
DEF = {"R4", "R5", "R2", "R3", "R6", "R8", "R10", "GK"}
REST_POSE = lambda: dict(lean=4, roll=0, hipz=0.9, torx=0, torz=0, legs=[(0.05, -0.12), (-0.03, -0.12)], ankles=[0.07, 0.05],
                         arms=[((0.05, 0.12, 0), (0.3, 0, 0)), ((0.05, -0.12, 0), (0.3, 0, 0))])

def run_pose(ph, amp, back=False):
    """Running gait: big knee lift on the swing, straight-ish stance leg, toe-off, opposite arm drive."""
    legs, ankles = [], []
    for k in (0, 1):
        q = ph + k * math.pi
        hip = amp * (0.25 + 0.8 * math.sin(q))
        knee = -(0.12 + amp * (0.25 + 1.45 * max(0.0, math.cos(q - 0.35)) ** 1.4))
        ank = -0.6 * (hip + knee) * (1 - 0.5 * amp) - amp * 0.45 * max(0.0, -math.sin(q + 0.4))
        if back: hip, knee = -hip * 0.6, knee * 0.6
        legs.append((hip, knee)); ankles.append(ank)
    arms = []
    for k, sx in ((0, 1), (1, -1)):
        q = ph + k * math.pi
        arms.append(((-0.85 * amp * math.sin(q) + 0.1 * amp, 0.12 * sx, 0), (0.35 + 1.15 * amp, 0, 0)))
    return dict(lean=3 + 11 * amp * (0.4 if back else 1), roll=2.0 * amp * math.sin(ph), hipz=0.9 - 0.04 * amp,
                torx=0, torz=0.16 * amp * math.sin(ph), legs=legs, ankles=ankles, arms=arms)

def keyed_pose(keys, t):
    """keys: (t, hipL, kneeL, hipR, kneeR, lean, roll) -> smooth interpolation"""
    if t <= keys[0][0]: k = keys[0]
    elif t >= keys[-1][0]: k = keys[-1]
    else:
        for a, b in zip(keys, keys[1:]):
            if t <= b[0]:
                u = ss((t - a[0]) / (b[0] - a[0])); k = [x + (y - x) * u for x, y in zip(a, b)]; break
    return k
def blend(p, q, w):
    """mix pose dicts p -> q by weight w"""
    if w <= 0: return p
    mix = lambda x, y: x + (y - x) * w
    out = dict(p)
    for key in ("lean", "roll", "hipz", "torx", "torz"): out[key] = mix(p[key], q.get(key, p[key]))
    out["legs"] = [(mix(a[0], b[0]), mix(a[1], b[1])) for a, b in zip(p["legs"], q.get("legs", p["legs"]))]
    out["ankles"] = [mix(a, b) for a, b in zip(p["ankles"], q.get("ankles", p["ankles"]))]
    out["arms"] = [(tuple(mix(x, y) for x, y in zip(a[0], b[0])), tuple(mix(x, y) for x, y in zip(a[1], b[1])))
                   for a, b in zip(p["arms"], q.get("arms", p["arms"]))]
    return out
def window(t, t0, t1, ramp=0.1): return ss(min((t - t0) / ramp, (t1 - t) / ramp)) if t0 < t < t1 else 0.0

# corner kick (right foot): approach, plant, backswing, strike, follow-through
KICK_C = [(0.78, 0.3, -0.4, -0.2, -0.6, 8, 0), (0.9, 0.25, -0.3, -0.75, -1.75, 2, -8), (1.0, 0.2, -0.3, 0.35, -0.3, -2, -12),
          (1.12, 0.15, -0.3, 1.25, -0.35, -6, -10), (1.3, 0.1, -0.2, 0.6, -0.9, 0, -4), (1.45, 0.05, -0.15, 0.05, -0.2, 4, 0)]
# side-on volley (right foot) with the body leaning away
KICK_V = [(5.3, 0.3, -0.5, -0.3, -0.8, 6, 0), (5.45, 0.2, -0.35, -0.7, -1.7, -2, -8), (5.6, 0.15, -0.3, 0.95, -0.15, -12, -15),
          (5.75, 0.1, -0.3, 1.45, -0.3, -10, -13), (5.95, 0.15, -0.4, 0.5, -0.7, 0, -5), (6.1, 0.3, -0.5, 0.2, -0.5, 6, 0)]

for n, R in TOON.items():
    path = PP[n]; prev = path[0]; ph = random.uniform(0, 6.28); heading = None; spd = 0.0; hs = 0.0
    blink_t = random.uniform(0.5, 3)
    for i, f in enumerate(frames):
        t = T(f); p = path[i]; v = p - prev; step = v.length; prev = p
        spd += (step * FPS - spd) * 0.3
        ref2 = PP["REF"][i]; ball2 = BP[i].to_2d()
        tgt = ball2
        if t > 6.3 and n in ("R4", "R5", "R2", "B11"): tgt = ref2
        if t > 6.1 and n in ("B7", "B8", "B5", "B6"): tgt = PP["B9"][i]
        face_ball = (n in DEF and t < 6.0 and spd < 4.0) or n == "REF"
        want = math.atan2(-v.x, v.y) if (spd > 0.9 and not face_ball) else heading_to(p, tgt)
        if n in CONTACT:                                   # square up to the ball for the touch
            tc, _, hc = CONTACT[n]; w = ss(1 - abs(t - tc) / 0.3)
            if w > 0: want = want + angdiff(hc, want) * w
        heading = want if heading is None else heading + angdiff(want, heading) * (0.3 if spd > 0.9 else 0.18)
        fwdv = Vector((-math.sin(heading), math.cos(heading)))
        back = step > 1e-6 and v.dot(fwdv) < -0.3 * step   # backpedalling / jockeying
        cyc = 1.4 + 0.3 * spd; ph += step / cyc * 2 * math.pi
        amp = min(1.0, spd / 6.5)
        pose = run_pose(ph, amp, back) if spd > 0.4 else blend(REST_POSE(), run_pose(ph, amp), spd / 0.4)
        jz = 0.0
        if n in JUMP:
            a, b, hgt = JUMP[n]; jz = hgt * bump(t, a, b)
        if spd < 1.2 and t < 6.0 and n not in ("GK", "REF", "B7"):   # set, ready stance in the box: knees bent, arms out
            w = 1 - spd / 1.2
            pose = blend(pose, dict(legs=[(0.25, -0.45), (0.05, -0.4)], ankles=[0.2, 0.25], hipz=0.86, lean=9,
                                    arms=[((0.35 + 0.08 * math.sin(t * 3 + ph), 0.42, 0), (0.7, 0, 0)), ((0.35, -0.42, 0), (0.7, 0, 0))]), w)
        if n == "GK" and spd < 1.5 and t < 5.6:
            pose = blend(pose, dict(legs=[(0.35, -0.6), (0.1, -0.55)], ankles=[0.25, 0.3], lean=12, hipz=0.82,
                                    arms=[((0.7, 0.55, 0), (0.6, 0, 0)), ((0.7, -0.55, 0), (0.6, 0, 0))]), 1 - spd / 1.5)
        if jz > 0:                                                    # take-off and tuck
            u = jz / JUMP[n][2]; pose = blend(pose, dict(legs=[(0.45, -0.9), (0.2, -0.6)], ankles=[-0.4, -0.4], lean=4), u)
        if n == "B7":
            w = window(t, 0.78, 1.45, 0.08)
            if w:
                k = keyed_pose(KICK_C, t)
                pose = blend(pose, dict(legs=[(k[1], k[2]), (k[3], k[4])], ankles=[0.2, -0.5], lean=k[5], roll=k[6],
                                        arms=[((0.2, 1.2, 0), (0.3, 0, 0)), ((0.6, -0.5, 0), (0.6, 0, 0))]), w)
            if t > 6.4:                                               # fist pump on the goal
                u = ss((t - 6.4) / 0.3); pose["arms"][1] = ((2.4 * u, -0.3, 0), (1.4 * u, 0, 0))
        if n == "R5" and 1.8 < t < 2.45:                              # header: arms up for leverage, head snaps through
            u = bump(t, 1.8, 2.45)
            pose = blend(pose, dict(arms=[((1.3, 0.55, 0), (0.7, 0, 0)), ((1.3, -0.55, 0), (0.7, 0, 0))],
                                    torx=0.25 - 0.55 * ss((t - 2.0) / 0.15)), u)
        if n == "B5" and 1.7 < t < 2.3:                               # beaten to it, still goes up
            pose = blend(pose, dict(arms=[((1.1, 0.4, 0), (0.7, 0, 0)), ((1.0, -0.4, 0), (0.7, 0, 0))]), bump(t, 1.7, 2.3))
        if n == "GK":
            if 3.0 < t < 3.6:                                         # one-handed punch
                u = bump(t, 3.0, 3.6); pose = blend(pose, dict(arms=[((1.0, 0.4, 0), (0.6, 0, 0)), ((2.6, -0.15, 0), (0.15, 0, 0))]), u)
            if 5.62 < t < 7.2:                                        # full-stretch dive, too late
                u = ss((t - 5.62) / 0.3); land = ss((t - 6.05) / 0.25)
                side = 1 if right_of(fwdv).x > 0 else -1             # dive towards +x (the ball's side)
                up_ = ss((t - 6.8) / 0.4)
                pose = blend(pose, dict(roll=78 * side * u * (1 - up_), lean=0, legs=[(0.1, -0.2), (0.35, -0.5)],
                                        arms=[((2.9, 0.25, 0), (0.1, 0, 0)), ((2.9, -0.25, 0), (0.1, 0, 0))]), 1)
                jz = 0.35 * bump(t, 5.62, 6.05)
            if t >= 7.2:                                              # on his knees, hands on head
                u = ss((t - 7.2) / 0.4)
                pose = blend(pose, dict(hipz=0.45, legs=[(1.5, -2.6), (1.5, -2.6)], ankles=[0.8, 0.8], lean=-5,
                                        arms=[((2.4, 0.9, 0), (2.1, 0, 0)), ((2.4, -0.9, 0), (2.1, 0, 0))]), u)
        if n == "R2" and 4.05 < t < 4.5:                              # sticks a leg out to block
            u = bump(t, 4.05, 4.5); pose = blend(pose, dict(legs=[(0.1, -0.35), (0.6, -0.2)], lean=0, roll=-6), u)
        if n == "B11":
            if 4.35 < t < 5.05:                                       # right arm flung up as he jumps
                u = bump(t, 4.35, 5.05) ** 0.6; pose["arms"][1] = ((0.25 * u, -1.95 * u, 0), (0.35 * u, 0, 0))
            if t > 10.2:                                              # taps his shoulder: "it hit me here!"
                u = ss((t - 10.2) / 0.35); tap = 0.12 * math.sin(t * 9) if t < 12.3 else 0
                pose["arms"][0] = ((1.25 * u + tap, -0.55 * u, 0), (2.0 * u, 0, 0))
                pose["arms"][1] = ((0.3 * u, -0.9 * u, 0), (0.6 * u, 0, 0))
        if n == "B9":
            w = window(t, 5.3, 6.1, 0.08)
            if w:
                k = keyed_pose(KICK_V, t)
                pose = blend(pose, dict(legs=[(k[1], k[2]), (k[3], k[4])], ankles=[0.2, -0.3], lean=k[5], roll=k[6],
                                        arms=[((0.3, 1.25, 0), (0.4, 0, 0)), ((-0.2, -1.0, 0), (0.4, 0, 0))], torz=-0.2), w)
            if t > 6.2:                                               # arms-out celebration run
                u = ss((t - 6.2) / 0.3)
                pose["arms"] = [((0.1, 1.45 * u, 0), (0.1, 0, 0)), ((0.1, -1.45 * u, 0), (0.1, 0, 0))]
                pose["roll"] += 10 * u * math.sin(t * 2.5)
        if n in ("B8", "B5", "B6") and t > 6.4:
            u = ss((t - 6.4) / 0.4); pose["arms"] = [((2.6 * u, 0.3, 0), (0.3, 0, 0)), ((2.6 * u, -0.3, 0), (0.3, 0, 0))]
        if n in ("R4", "R5") and t > 8.2:                             # "HANDBALL!"
            u = ss((t - 8.2) / 0.3); pump = 0.25 * math.sin(t * 7)
            if n == "R4":
                pose["arms"] = [((0.6 * u + pump, 2.0 * u, 0), (0.6 * u, 0, 0)), ((0.6 * u - pump, -2.0 * u, 0), (0.6 * u, 0, 0))]
            else:
                pose["arms"] = [((1.3 * u, -0.6 * u, 0), (1.6 * u, 0, 0)), ((2.2 * u, -0.7 * u, 0), (0.2, 0, 0))]
            pose["lean"] = pose["lean"] * (1 - u) + 6 * u
        if n in ("R3", "R6", "R8", "R2") and 6.2 < t < 9.0:           # arms up appealing
            u = ss((t - 6.2) / 0.3) * ss((9.0 - t) / 0.4)
            pose["arms"] = [((2.3 * u, 0.5, 0), (0.4, 0, 0)), ((2.3 * u, -0.5, 0), (0.4, 0, 0))]
        if n == "R10" and t > 6.2:                                    # hands on hips
            u = ss((t - 6.2) / 0.4); pose["arms"] = [((0.2 * u, 0.7 * u, 0), (1.7 * u, 0, 0)), ((0.2 * u, -0.7 * u, 0), (1.7 * u, 0, 0))]
        # ---- apply
        bob = 0.05 * amp * abs(math.cos(ph)) if spd > 0.4 else 0
        R["root"].location = (p.x, p.y, bob + jz); R["root"].rotation_euler = (0, 0, heading)
        R["body"].rotation_euler = (-math.radians(pose["lean"]), math.radians(pose["roll"]), 0)
        R["hips"].location = (0, 0, pose["hipz"]); R["hips"].rotation_euler = (0, 0, -0.5 * pose["torz"])
        R["torso"].rotation_euler = (pose["torx"] + 0.02 * math.sin(t * 1.7) * (1 - amp), 0, pose["torz"])
        for (hp, kn), (a, b) in zip(R["legs"], pose["legs"]): hp.rotation_euler = (a, 0, 0); kn.rotation_euler = (b, 0, 0)
        for ft, a in zip(R["feet"], pose["ankles"]): ft.rotation_mode = "XYZ"; ft.rotation_euler = (a, 0, 0)
        for (sh, el), (a, b) in zip(R["arms"], pose["arms"]): sh.rotation_euler = a; el.rotation_euler = b
        look = max(-1.1, min(1.1, angdiff(heading_to(p, tgt), heading))); hs += (look - hs) * 0.25
        up = 0.0
        if n != "REF" and t < 6.1:                                    # eyes follow a high ball
            dz = BP[i].z - 1.6; up = -max(-0.2, min(0.6, dz / max(1.0, (BP[i].to_2d() - p).length)))
        R["neck"].rotation_euler = (0, 0, 0.4 * hs); R["head"].rotation_euler = (up - 0.05, 0, 0.6 * hs)
        R["root"].keyframe_insert("location", frame=f); R["root"].keyframe_insert("rotation_euler", frame=f)
        for o in (R["body"], R["torso"], R["neck"], R["head"]) + tuple(x for pr in R["legs"] + R["arms"] for x in pr) + tuple(R["feet"]):
            o.keyframe_insert("rotation_euler", frame=f)
        R["hips"].keyframe_insert("location", frame=f); R["hips"].keyframe_insert("rotation_euler", frame=f)
        e = curve(EXPR[n], t); F = R["face"]
        F["browL"].rotation_euler = (0, math.radians(90) + 0.45 * e, 0); F["browR"].rotation_euler = (0, math.radians(90) - 0.45 * e, 0)
        F["browL"].keyframe_insert("rotation_euler", frame=f); F["browR"].keyframe_insert("rotation_euler", frame=f)
        bl = 1.0
        if t > blink_t:
            if t < blink_t + 0.12: bl = 0.12
            else: blink_t = t + random.uniform(2.0, 4.0)
        for k_ in ("eyeL", "eyeR"): F[k_].scale = (1, 0.5, 1.3 * bl); F[k_].keyframe_insert("scale", frame=f)
        mo = 1.0
        if any(a <= t <= b for a, b in TALK.get(n, [])): mo = 1.0 + 2.6 * abs(math.sin(t * 13)) * (0.6 + 0.4 * abs(math.sin(t * 5.3)))
        if n == "B9" and t > 6.1: mo = max(mo, 2.6)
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
    gl = curve([(0, 0.0), (6.0, 0.0), (6.9, 1.0)], t)      # fans react to the goal over ~1s, not all at once
    for ng, node in GOAL_NODES:
        node.outputs[0].default_value = gl; node.outputs[0].keyframe_insert("default_value", frame=f)

# ---------------------------------------------------------------- referee POV camera + toy hands
cam_d = bpy.data.cameras.new("refcam"); cam_d.sensor_width = 36; cam_d.sensor_fit = "VERTICAL"; cam_d.lens = 17; cam_d.clip_start = 0.05
cam = link(bpy.data.objects.new("refcam", cam_d)); scn.camera = cam; cam.rotation_mode = "XYZ"
for o in bpy.data.objects:
    if o.name.startswith("REF") and o.type in ("MESH", "FONT"): o.hide_render = True
def headw(n): return TOON[n]["head"].matrix_world @ Vector((0, 0, HEAD_R))
BOX = Vector((37.6, 100.6, 1.1))
LOOKS = [(0.0, lambda: BOX),                                       # a ref watches the box at a corner...
         (0.35, lambda: Vector((63.5, 103.8, 0.7))),               # ...glances at the taker...
         (0.85, lambda: BOX),                                      # ...and is back on the box as it's struck
         (1.75, lambda: ball.matrix_world.translation.copy()),
         (6.4, lambda: headw("B9") - Vector((0, 0, 0.3))),
         (7.9, lambda: headw("R4") - Vector((0, 0, 0.05))),
         (10.4, lambda: headw("B11") - Vector((0, 0, 0.3))),
         (12.6, lambda: (headw("B11") + headw("R4")) / 2 - Vector((0, 0, 0.3)))]
yaw_s = pit_s = None; dist = 0.0; prevp = None
for i, f in enumerate(frames):
    t = T(f); scn.frame_set(f)
    hp = headw("REF"); k = max(j for j, (ts, _) in enumerate(LOOKS) if ts <= t)
    tg = LOOKS[k][1]()
    if k > 0:
        u = ss((t - LOOKS[k][0]) / 0.45); tg = LOOKS[k - 1][1]().lerp(tg, u)
    d = tg - hp; yaw = math.atan2(-d.x, d.y); pit = math.atan2(d.z, Vector((d.x, d.y)).length)
    if yaw_s is None: yaw_s, pit_s = yaw, pit
    kf = 0.3 if 0.3 < t < 6.4 else 0.2
    yaw_s += angdiff(yaw, yaw_s) * kf; pit_s += (pit - pit_s) * kf
    p2 = Vector(PP["REF"][i]); step = 0 if prevp is None else (p2 - prevp).length; prevp = p2; dist += step
    bob = min(1, step * FPS / 4) * 0.012 * math.sin(dist / 1.1 * 2 * math.pi)
    breath = 0.004 * math.sin(t * 1.9) + (0.005 * math.sin(t * 7.5) if t > 12.0 else 0)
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
            u = ss((t - t0) / (t1 - t0)) if t1 > t0 else 1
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

# output timeline: live chaos, slow replay of the arm, the protests, freeze on the decision
SHOTS = [("live", 7.6, 0.0, 1.0), ("replay", 3.0, 4.15, 0.25), ("live2", 6.0, 7.6, 1.0), ("freeze", 5.0, 13.6, 0.0)]
def out_frames():
    k = 1
    for name, dur, s0, rate in SHOTS:
        for j in range(int(round(dur * FPS))):
            yield k, name, s0 + j / FPS * rate, rate; k += 1
print("output frames", sum(int(round(s[1] * FPS)) for s in SHOTS))

exec(compile(partC, TS, "exec"), G)
# ---------------------------------------------------------------- lighting: bright, clean floodlit match (not murky)
for k_, e in enumerate((3.2, 2.6, 1.8)): bpy.data.lights[f"flood{k_}"].energy = e
bg.inputs["Strength"].default_value = 3.0
ramp.color_ramp.elements[0].color = (0.1, 0.16, 0.34, 1); ramp.color_ramp.elements[1].color = (0.02, 0.03, 0.08, 1)
scn.view_settings.exposure = 0.55
mm.inputs[1].default_value = 0.18                       # much less haze
haze.inputs[2].default_value = (0.12, 0.15, 0.25, 1)
gl.mix = -0.75
world.mist_settings.start = 40; world.mist_settings.depth = 200
bpy.ops.wm.save_as_mainfile(filepath=OUT.rstrip("/") + "/corner.blend")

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
    if name == "replay":       # push-in on the arm
        u = ss((ts - 4.15) / 0.3); cam_d.lens = 17 + 15 * u
    else: cam_d.lens = 17
    r.motion_blur_shutter = 0.22 * max(rate, 0.1)
    r.filepath = path
    bpy.ops.render.render(write_still=True)
    print(f"Saved frame {k} {name}", flush=True)
