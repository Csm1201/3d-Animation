"""Episode 2 (toon, referee POV): a last-minute free kick curls over the wall and past #9, who is standing offside
right in front of the keeper and ducks. He never touches it. Did he block the keeper's view?

Run:  blender -b -P freekick_scene.py -- <out_dir> CYCLES <res_scale> [--norender] [--frames a,b,c]
Reuses the stadium and the toy-character builder from toon_scene.py, and the episode 1 look (corner_scene.py).
Teams: PURPLE attacks this time (#10 takes it, #9 offside), TEAL defends, teal keeper in yellow.
Internal names: P* = purple, T* = teal.
"""
import bpy, bmesh, math, os, sys, random
from mathutils import Vector, Euler, Quaternion

HERE = os.path.dirname(os.path.abspath(__file__)); TS = os.path.join(HERE, "toon_scene.py")
SRC = open(TS).read()
partA = SRC[:SRC.index("# ---------------------------------------------------------------- cast (all original)")]
partC = SRC[SRC.index("# ---------------------------------------------------------------- render settings"):SRC.index('if "--norender" in ARGV')]
partC = partC.replace('"/toon.blend"', '"/freekick.blend"')
G = globals(); G["__file__"] = TS
TEALC, PURPC, YELC = (0.0, 0.52, 0.5), (0.33, 0.09, 0.62), (0.95, 0.82, 0.12)
STADIUM_SUBS = [   # crowd + seats in the two teams' colours; this time the purple (home) fans celebrate the goal
    ("SHIRT_HOME = [(0.04, 0.12, 0.6), (0.05, 0.15, 0.7), (0.9, 0.9, 0.92), (0.03, 0.08, 0.4)]",
     "SHIRT_HOME = [(0.33, 0.09, 0.62), (0.26, 0.06, 0.5), (0.9, 0.9, 0.92), (0.4, 0.15, 0.7)]"),
    ("SHIRT_AWAY = [(0.7, 0.03, 0.03), (0.55, 0.02, 0.02), (0.05, 0.05, 0.05)]",
     "SHIRT_AWAY = [(0.0, 0.52, 0.5), (0.0, 0.4, 0.38), (0.9, 0.9, 0.92)]"),
    ("(0.6, 0.04, 0.04, 1) if away else (0.04, 0.1, 0.45, 1)", "(0.0, 0.3, 0.29, 1) if away else (0.18, 0.05, 0.33, 1)"),
    ("            if away: g = 2 if", "            if not away: g = 2 if"),
    ('FAN["excite"].append(1.0 if away else 0.15)', 'FAN["excite"].append(0.15 if away else 1.0)'),
]
exec(compile(partA, TS, "exec"), G)
random.seed(22)
bpy.data.objects["screen"].hide_render = True       # big screen off: no score anywhere
bpy.data.objects["screen_frame"].hide_render = True # ...and no empty black box hanging under the roof

def recol(m, c):
    m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (*c, 1)
recol(KITS["blu"]["shirt"], TEALC); recol(KITS["blu"]["socks"], TEALC); recol(KITS["blu"]["shorts"], (0.95, 0.95, 0.97))
recol(KITS["blu"]["num"], (1, 1, 1)); recol(KITS["blu"]["trim"], (1, 1, 1))
recol(KITS["red"]["shirt"], PURPC); recol(KITS["red"]["socks"], PURPC); recol(KITS["red"]["shorts"], (0.95, 0.95, 0.97))
recol(KITS["red"]["num"], (1, 1, 1)); recol(KITS["red"]["trim"], (0.95, 0.8, 0.2))
recol(KITS["gk"]["shirt"], YELC); recol(KITS["gk"]["socks"], YELC); recol(KITS["gk"]["num"], (0.05, 0.05, 0.06))

# ---------------------------------------------------------------- cast
CAST = {
    "P10": ("red", 1, "curly", 0, 10, 0.98, 0.97),   # takes the free kick
    "P7":  ("red", 0, "quiff", 3, 7, 0.97, 0.95),    # dummy run over the ball
    "P9":  ("red", 2, "short", 0, 9, 1.0, 1.02),     # offside, in front of the keeper, ducks
    "P8":  ("red", 3, "buzz", 1, 8, 1.0, 1.0),
    "P11": ("red", 0, "short", 1, 11, 1.01, 1.0),
    "T4":  ("blu", 2, "bald", 0, 4, 1.05, 1.1),      # wall
    "T5":  ("blu", 1, "buzz", 0, 5, 1.06, 1.08),     # wall
    "T6":  ("blu", 0, "short", 2, 6, 1.0, 1.0),      # wall
    "T8":  ("blu", 3, "quiff", 1, 8, 1.0, 1.0),      # wall
    "T2":  ("blu", 0, "curly", 1, 2, 0.99, 1.0),     # holds the line
    "T3":  ("blu", 1, "short", 0, 3, 1.03, 1.05),    # holds the line
    "GK":  ("gk", 0, "short", 1, 1, 1.06, 1.05),
    "REF": ("ref", 0, "buzz", 2, "", 1.0, 1.02),
    "AR":  ("ref", 1, "short", 0, "", 0.98, 1.0),    # assistant referee, east touchline
}
TOON = {n: make_toon(n, *c) for n, c in CAST.items()}
tick("toons built")
ball_m = bpy.data.materials.new("tball"); ball_m.use_nodes = True
bn = ball_m.node_tree; bv = bn.nodes.new("ShaderNodeTexVoronoi"); bv.inputs["Scale"].default_value = 4
br = bn.nodes.new("ShaderNodeValToRGB"); br.color_ramp.elements[0].position = 0.38; br.color_ramp.elements[0].color = (0.02, 0.02, 0.02, 1)
br.color_ramp.elements[1].position = 0.42; br.color_ramp.elements[1].color = (0.95, 0.95, 0.95, 1)
bn.links.new(bv.outputs["Distance"], br.inputs["Fac"]); bn.links.new(br.outputs["Color"], bn.nodes["Principled BSDF"].inputs["Base Color"])
ball = sphere("ball", 0.12, ball_m, seg=32); ball.rotation_mode = "QUATERNION"
# the assistant's flag, held in his right hand
ar_el = TOON["AR"]["arms"][1][1]
capsule("ar_pole", 0.018, 0.95, clay("arpole", (0.15, 0.15, 0.16), 0.4), ar_el, (0, 0, -0.62))
rbox("ar_flagA", (0.02, 0.3, 0.44), clay("arflagY", (0.98, 0.85, 0.1), 0.6), ar_el, (0, 0.15, -1.33))
rbox("ar_flagB", (0.02, 0.3, 0.44), clay("arflagR", (0.9, 0.12, 0.08), 0.6), ar_el, (0, 0.45, -1.33))

# ---------------------------------------------------------------- helpers
T = lambda f: (f - 1) / FPS
SEND = 11.5; NF = int(SEND * FPS) + 2; frames = list(range(1, NF + 1))
FI = lambda t: int(round(t * FPS))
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
def window(t, t0, t1, ramp=0.1): return ss(min((t - t0) / ramp, (t1 - t) / ramp)) if t0 < t < t1 else 0.0

# ---------------------------------------------------------------- the ball: a curling, dipping free kick
SPOT = Vector((30.0, 81.0, 0.12)); TK, TG = 2.0, 3.2           # strike, crosses the line
ZP = [(0, 0.12), (0.375, 2.5), (0.879, 1.85), (1.0, 1.72)]     # over the wall (2.5 m), past #9's head (1.85), under the bar
def zf(u):
    s = 0.0
    for i, (xi, yi) in enumerate(ZP):
        L_ = 1.0
        for j, (xj, _) in enumerate(ZP):
            if j != i: L_ *= (u - xj) / (xi - xj)
        s += yi * L_
    return s
def ball_at(t):
    if t <= TK: return SPOT.copy()
    if t <= TG:
        u = (t - TK) / (TG - TK)
        return Vector((30.0 + 1.2 * u + 2.55 * math.sin(math.pi * u), 81.0 + 24.05 * u, zf(u)))
    keys = [(TG, (31.2, 105.05, 1.72)), (3.32, (31.05, 105.85, 1.5)), (3.75, (31.0, 106.0, 0.12)), (SEND, (31.0, 106.0, 0.12))]
    for (t0, p0), (t1, p1) in zip(keys, keys[1:]):
        if t <= t1:
            u = (t - t0) / (t1 - t0); p = Vector(p0).lerp(Vector(p1), u)
            if t0 >= 3.32: p.z += 0.5 * 9.81 * (t - t0) * (t1 - t) * 0.4
            return p
    return Vector(keys[-1][1])
BP = [ball_at(T(f)) for f in frames]
def b2(t): return ball_at(t).to_2d()
def dout(t): return (b2(t + 0.03) - b2(t)).normalized()
def contact(t, f, fwd, side=0.0): return (t, b2(t) - f * fwd - right_of(f) * side, hd(f))
CONTACT = {"P10": contact(TK, dout(TK + 0.001), 0.33, 0.06)}
def ck(n): return tuple(CONTACT[n][1])

# ---------------------------------------------------------------- movement (x, y keys)
WX = [31.81, 32.47, 33.13, 33.79]; WY0, WY1 = 89.35, 90.0        # the wall, shuffled back to 9.15 m
def wall(x, t_break, end1, end2):
    return [(0, (x, WY0)), (0.35, (x, WY0)), (1.0, (x, WY1)), (t_break, (x, WY1)), end1, end2]
PATHS = {
    "P10": [(0, (28.7, 78.2)), (1.5, (28.75, 78.25)), (TK, ck("P10")), (2.35, (30.5, 82.1)), (3.25, (29.9, 84.3)),
            (5.0, (20.5, 93.8)), (7.5, (13.4, 99.2)), (SEND, (12.9, 99.6))],
    "P7":  [(0, (31.3, 78.9)), (1.3, (31.25, 78.95)), (1.72, (30.45, 81.3)), (2.1, (31.3, 84.0)), (3.3, (31.6, 85.5)),
            (5.2, (22.3, 94.8)), (7.5, (14.6, 100.2)), (SEND, (14.1, 100.6))],
    "P9":  [(0, (32.15, 102.1)), (3.1, (32.15, 102.1)), (3.5, (31.2, 101.7)), (4.6, (27.9, 100.5)), (5.3, (29.0, 99.6)),
            (7.0, (36.75, 95.35)), (SEND, (36.75, 95.3))],
    "P8":  [(0, (35.9, 96.2)), (2.0, (35.8, 96.1)), (2.5, (35.2, 98.4)), (3.3, (34.8, 99.5)), (5.0, (27.4, 101.5)),
            (7.5, (15.6, 100.6)), (SEND, (14.6, 100.9))],
    "P11": [(0, (28.0, 95.9)), (2.0, (28.1, 96.0)), (2.5, (28.7, 98.5)), (3.3, (28.9, 99.4)), (4.8, (25.8, 99.6)),
            (7.5, (14.4, 99.4)), (SEND, (13.6, 99.9))],
    "T4":  wall(WX[0], 3.3, (5.0, (31.4, 91.6)), (SEND, (31.6, 92.2))),
    "T5":  wall(WX[1], 3.4, (5.2, (34.6, 91.3)), (SEND, (34.7, 91.5))),
    "T6":  wall(WX[2], 3.5, (5.5, (33.9, 93.6)), (SEND, (34.0, 93.8))),
    "T8":  wall(WX[3], 3.4, (5.0, (35.1, 92.9)), (SEND, (35.0, 93.0))),
    "T2":  [(0, (28.3, 96.6)), (2.0, (28.4, 96.7)), (2.6, (28.6, 97.6)), (3.6, (28.9, 98.0)), (6.0, (30.5, 97.5)), (SEND, (30.6, 97.4))],
    "T3":  [(0, (35.3, 96.9)), (2.0, (35.2, 96.8)), (2.6, (34.9, 97.9)), (3.6, (34.6, 98.4)), (6.5, (33.6, 97.8)), (SEND, (33.5, 97.6))],
    "GK":  [(0, (32.6, 104.4)), (0.25, (32.62, 103.0)), (1.3, (32.62, 102.85)), (1.8, (32.6, 104.3)), (2.95, (32.6, 104.35)),
            (3.1, (32.2, 104.4)), (3.45, (31.4, 104.5)), (4.6, (31.45, 104.45)), (6.2, (35.6, 95.5)), (SEND, (35.6, 95.45))],
    "REF": [(0, (38.0, 72.5)), (2.2, (38.0, 72.6)), (4.0, (37.9, 73.0)), (6.6, (36.4, 91.7)), (8.5, (36.2, 91.3)), (SEND, (36.2, 91.2))],
    "AR":  [(0, (68.6, 96.8)), (2.0, (68.6, 96.9)), (2.6, (68.6, 97.9)), (SEND, (68.6, 98.1))],
}
PP = {n: smooth([interp(k, T(f)) for f in frames], 4) for n, k in PATHS.items()}
def fix_contacts(n):
    if n not in CONTACT: return
    tc, pos, _ = CONTACT[n]; ic = FI(tc); corr = pos - PP[n][ic]
    for i in range(len(frames)):
        w = 1 - abs(T(frames[i]) - tc) / 0.35
        if w > 0: PP[n][i] = PP[n][i] + corr * ss(w)
STILL = {"P9": (0.0, 3.1)}       # #9 must not be nudged off the ball's line before it passes him
def pinned(n, t): return (n in CONTACT and abs(t - CONTACT[n][0]) < 0.3) or (n in STILL and STILL[n][0] <= t <= STILL[n][1])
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
    for n in NAMES:
        if n not in STILL: PP[n] = smooth(PP[n], 2)
for n in NAMES: fix_contacts(n)
md = min((PP[a][i] - PP[b][i]).length for i in range(len(frames)) for a in NAMES for b in NAMES if a < b)
print("closest approach between players: %.2f m" % md)
# ---------------------------------------------------------------- performances
WALL = ("T4", "T5", "T6", "T8"); PURP = ("P10", "P7", "P9", "P8", "P11"); TEAL = WALL + ("T2", "T3", "GK")
EXPR = {n: [(0, 0.4), (3.3, -0.3)] for n in PURP}
EXPR.update({n: [(0, 0.45), (3.3, 1.0)] for n in TEAL})
EXPR["P9"] = [(0, 0.6), (3.3, -0.3), (5.2, 0.8)]; EXPR["REF"] = EXPR["AR"] = [(0, 0)]
TALK = {"GK": [(5.3, 7.0)], "P9": [(7.2, 8.8)], "P10": [(3.5, 4.4)], "T5": [(4.1, 5.3)], "T8": [(4.5, 5.6)], "GK0": []}
JUMP = {"T4": (2.2, 2.66, 0.3), "T5": (2.18, 2.66, 0.32), "T6": (2.22, 2.68, 0.29), "T8": (2.2, 2.64, 0.28)}
REST_POSE = lambda: dict(lean=4, roll=0, hipz=0.9, torx=0, torz=0, legs=[(0.05, -0.12), (-0.03, -0.12)], ankles=[0.07, 0.05],
                         arms=[((0.05, 0.12, 0), (0.3, 0, 0)), ((0.05, -0.12, 0), (0.3, 0, 0))])
def run_pose(ph, amp, back=False):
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
    if t <= keys[0][0]: k = keys[0]
    elif t >= keys[-1][0]: k = keys[-1]
    else:
        for a, b in zip(keys, keys[1:]):
            if t <= b[0]:
                u = ss((t - a[0]) / (b[0] - a[0])); k = [x + (y - x) * u for x, y in zip(a, b)]; break
    return k
def blend(p, q, w):
    if w <= 0: return p
    mix = lambda x, y: x + (y - x) * w
    out = dict(p)
    for key in ("lean", "roll", "hipz", "torx", "torz"): out[key] = mix(p[key], q.get(key, p[key]))
    out["legs"] = [(mix(a[0], b[0]), mix(a[1], b[1])) for a, b in zip(p["legs"], q.get("legs", p["legs"]))]
    out["ankles"] = [mix(a, b) for a, b in zip(p["ankles"], q.get("ankles", p["ankles"]))]
    out["arms"] = [(tuple(mix(x, y) for x, y in zip(a[0], b[0])), tuple(mix(x, y) for x, y in zip(a[1], b[1])))
                   for a, b in zip(p["arms"], q.get("arms", p["arms"]))]
    return out
def shift(keys, dt): return [(k[0] + dt, *k[1:]) for k in keys]
# instep strike with a big wrap-around follow-through (shifted from episode 1's corner kick, contact at TK)
KICK = shift([(0.78, 0.3, -0.4, -0.2, -0.6, 8, 0), (0.9, 0.25, -0.3, -0.75, -1.75, 2, -8), (1.0, 0.2, -0.3, 0.35, -0.3, -2, -12),
              (1.12, 0.15, -0.3, 1.25, -0.35, -6, -10), (1.3, 0.1, -0.2, 0.6, -0.9, 0, -4), (1.45, 0.05, -0.15, 0.05, -0.2, 4, 0)], TK - 1.0)
DUMMY = shift(KICK, 1.72 - TK)
HANDS_HEAD = [((2.4, 0.9, 0), (2.1, 0, 0)), ((2.4, -0.9, 0), (2.1, 0, 0))]
ARMS_UP = [((2.6, 0.3, 0), (0.3, 0, 0)), ((2.6, -0.3, 0), (0.3, 0, 0))]
HIPS = [((0.2, 0.7, 0), (1.7, 0, 0)), ((0.2, -0.7, 0), (1.7, 0, 0))]

for n, R in TOON.items():
    path = PP[n]; prev = path[0]; ph = random.uniform(0, 6.28); heading = None; spd = 0.0; hs = 0.0
    blink_t = random.uniform(0.5, 3)
    for i, f in enumerate(frames):
        t = T(f); p = path[i]; v = p - prev; step = v.length; prev = p
        spd += (step * FPS - spd) * 0.3
        ref2 = PP["REF"][i]; ball2 = BP[i].to_2d()
        tgt = ball2
        if t > 4.6 and n in ("GK", "P9", "T5", "T8", "T6"): tgt = ref2
        if t > 7.0 and n in ("P10", "P7", "P8", "P11"): tgt = PP["P10"][i] if n != "P10" else PP["P7"][i]
        if n == "AR": tgt = Vector((38, 97))
        face_ball = (n in TEAL and t < 3.25 and spd < 4.0) or n in ("REF", "AR") or (n == "P9" and t < 3.2) or (n == "GK" and 2.9 < t < 3.8)
        if n == "GK" and 2.9 < t < 3.8: tgt = p + Vector((0, -1))
        want = math.atan2(-v.x, v.y) if (spd > 0.9 and not face_ball) else heading_to(p, tgt)
        if n in CONTACT:
            tc, _, hc = CONTACT[n]; w = ss(1 - abs(t - tc) / 0.3)
            if w > 0: want = want + angdiff(hc, want) * w
        heading = want if heading is None else heading + angdiff(want, heading) * (0.3 if spd > 0.9 else 0.18)
        fwdv = Vector((-math.sin(heading), math.cos(heading)))
        back = step > 1e-6 and v.dot(fwdv) < -0.3 * step
        cyc = 1.4 + 0.3 * spd; ph += step / cyc * 2 * math.pi
        amp = min(1.0, spd / 6.5)
        pose = run_pose(ph, amp, back) if spd > 0.4 else blend(REST_POSE(), run_pose(ph, amp), spd / 0.4)
        jz = 0.0
        if n in JUMP:
            a, b, hgt = JUMP[n]; jz = hgt * bump(t, a, b)
        if n in ("T2", "T3", "P8", "P11") and spd < 1.2 and t < 2.6:       # set in the box, on their toes
            w = 1 - spd / 1.2
            pose = blend(pose, dict(legs=[(0.25, -0.45), (0.05, -0.4)], ankles=[0.2, 0.25], hipz=0.86, lean=9,
                                    arms=[((0.35 + 0.08 * math.sin(t * 3 + ph), 0.42, 0), (0.7, 0, 0)), ((0.35, -0.42, 0), (0.7, 0, 0))]), w)
        if n in WALL and t < 3.3:                                         # the wall: shoulder to shoulder, hands protecting
            pose = blend(pose, dict(legs=[(0.08, -0.15), (0.08, -0.15)], lean=3, hipz=0.89,
                                    arms=[((0.45, -0.3, 0), (1.15, 0, 0)), ((0.45, 0.3, 0), (1.15, 0, 0))]), 1 - min(1, spd / 1.5))
        if jz > 0:
            u = jz / JUMP[n][2]; pose = blend(pose, dict(legs=[(0.45, -0.9), (0.2, -0.6)], ankles=[-0.4, -0.4], lean=4), u)
        if n == "P10":
            if t < 1.45: pose = blend(pose, dict(arms=HIPS, lean=2), 1 - ss((t - 1.2) / 0.25))
            w = window(t, TK - 0.22, TK + 0.45, 0.08)
            if w:
                k = keyed_pose(KICK, t)
                pose = blend(pose, dict(legs=[(k[1], k[2]), (k[3], k[4])], ankles=[0.2, -0.5], lean=k[5], roll=k[6],
                                        arms=[((0.2, 1.2, 0), (0.3, 0, 0)), ((0.6, -0.5, 0), (0.6, 0, 0))]), w)
            if t > 3.3:                                                   # arms-out celebration
                u = ss((t - 3.3) / 0.3)
                pose["arms"] = [((0.1, 1.45 * u, 0), (0.1, 0, 0)), ((0.1, -1.45 * u, 0), (0.1, 0, 0))]
                pose["roll"] += 10 * u * math.sin(t * 2.5)
        if n == "P7":
            w = window(t, 1.5, 2.15, 0.08) * 0.55                         # swings a leg over it: the dummy
            if w:
                k = keyed_pose(DUMMY, t)
                pose = blend(pose, dict(legs=[(k[1], k[2]), (k[3], k[4])], lean=k[5], roll=k[6]), w)
            if t > 3.4: u = ss((t - 3.4) / 0.3); pose["arms"] = [((2.6 * u, 0.3, 0), (0.3, 0, 0)), ((2.6 * u, -0.3, 0), (0.3, 0, 0))]
        if n == "P9":
            if 0.2 < t < 1.4:                                             # leaning back into the keeper
                pose = blend(pose, dict(lean=-4, arms=[((-0.3, 0.5, 0), (0.4, 0, 0)), ((-0.3, -0.5, 0), (0.4, 0, 0))]), window(t, 0.2, 1.4, 0.2))
            w = window(t, 2.55, 3.3, 0.18)                                # the duck
            if w:
                pose = blend(pose, dict(hipz=0.78, legs=[(0.55, -1.0), (0.5, -0.95)], ankles=[0.45, 0.4], lean=14, torx=0.6,
                                        arms=[((2.5, 0.35, 0), (1.9, 0, 0)), ((2.5, -0.35, 0), (1.9, 0, 0))]), w)
            if 3.35 < t < 5.2:
                u = ss((t - 3.35) / 0.3) * ss((5.2 - t) / 0.3)
                pose["arms"] = [((0.1, 1.45 * u, 0), (0.1, 0, 0)), ((0.1, -1.45 * u, 0), (0.1, 0, 0))]
            if t > 6.9:                                                   # "I never touched it!": palms open
                u = ss((t - 6.9) / 0.3); pump = 0.2 * math.sin(t * 6) if t < 8.8 else 0
                pose["arms"] = [((0.7 * u + pump, 0.9 * u, 0), (0.9 * u, 0, 0)), ((0.7 * u - pump, -0.9 * u, 0), (0.9 * u, 0, 0))]
        if n in ("P8", "P11") and t > 3.4:
            u = ss((t - 3.4) / 0.3); pose["arms"] = [((2.6 * u, 0.3, 0), (0.3, 0, 0)), ((2.6 * u, -0.3, 0), (0.3, 0, 0))]
        if n == "GK":
            if spd < 1.5 and 1.6 < t < 2.95:                              # set position
                pose = blend(pose, dict(legs=[(0.35, -0.6), (0.1, -0.55)], ankles=[0.25, 0.3], lean=12, hipz=0.82,
                                        arms=[((0.7, 0.55, 0), (0.6, 0, 0)), ((0.7, -0.55, 0), (0.6, 0, 0))]), 1 - spd / 1.5)
            if 0.25 < t < 1.4:                                            # shoving #9: "get out of my way"
                sh_ = 0.25 * math.sin(t * 9)
                pose = blend(pose, dict(lean=8, arms=[((1.45 + sh_, 0.2, 0), (0.3, 0, 0)), ((1.45 - sh_, -0.2, 0), (0.3, 0, 0))]), window(t, 0.25, 1.4, 0.15))
            if 2.95 < t < 3.75:                                           # sees it far too late: a short dive to his right
                u = ss((t - 2.95) / 0.25); up_ = ss((t - 3.45) / 0.3)
                side = -1 if right_of(fwdv).x > 0 else 1
                pose = blend(pose, dict(roll=70 * side * u * (1 - up_), lean=0, legs=[(0.1, -0.2), (0.35, -0.5)],
                                        arms=[((2.9, 0.25, 0), (0.1, 0, 0)), ((2.9, -0.25, 0), (0.1, 0, 0))]), 1)
                jz = 0.25 * bump(t, 2.95, 3.35)
            if 3.6 <= t < 4.5:                                            # on his knees, pointing at #9
                u = ss((t - 3.6) / 0.3) * ss((4.5 - t) / 0.2)
                pose = blend(pose, dict(hipz=0.45, legs=[(1.5, -2.6), (1.5, -2.6)], ankles=[0.8, 0.8], lean=-5,
                                        arms=[((0.3, 0.3, 0), (0.4, 0, 0)), ((1.6, -0.35, 0), (0.1, 0, 0))]), u)
            if t > 6.0:                                                   # "I couldn't see it!": points at his eyes, then at #9
                u = ss((t - 6.0) / 0.3); eyes = window(t, 6.0, 7.1, 0.2)
                pose["arms"][1] = ((1.3 * u, -0.7 * u * eyes - 0.3 * (1 - eyes) * u, 0), (2.2 * u * eyes + 0.2 * (1 - eyes) * u, 0, 0))
                pose["arms"][0] = ((0.6 * u, 0.8 * u, 0), (0.8 * u, 0, 0))
        if n == "T4" and t > 3.5: pose["arms"] = [tuple(tuple(c * ss((t - 3.5) / 0.4) for c in part) for part in arm) for arm in HANDS_HEAD]
        if n in ("T5", "T8") and t > 3.4:                                 # one arm straight up: "OFFSIDE!"
            u = ss((t - 3.4) / 0.3); pose["arms"][1] = ((2.95 * u, -0.1, 0), (0.05, 0, 0))
        if n == "T6" and t > 3.5: u = ss((t - 3.5) / 0.4); pose["arms"] = [((0.6 * u, 1.0 * u, 0), (0.8 * u, 0, 0)), ((0.6 * u, -1.0 * u, 0), (0.8 * u, 0, 0))]
        if n in ("T2", "T3") and t > 3.7: pose = blend(pose, dict(arms=HIPS), ss((t - 3.7) / 0.4))
        if n == "AR":                                                     # flag up... then lowered: he isn't sure
            up = ss((t - 3.35) / 0.2) * (1 - ss((t - 9.8) / 0.45)); wav = (0.1 + 0.15 * window(t, 9.0, 9.8, 0.2)) * math.sin(t * 6) * window(t, 3.6, 9.8, 0.3)
            pose["arms"][1] = ((0.2 + 2.75 * up, -0.12 + wav, 0), (0.15 * (1 - up), 0, 0))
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
        if n not in ("REF", "AR") and TK < t < TG + 0.1:                  # eyes follow the ball in the air
            dz = BP[i].z - 1.6; up = -max(-0.2, min(0.6, dz / max(1.0, (BP[i].to_2d() - p).length)))
        if n == "P9": up += 0.5 * window(t, 2.55, 3.3, 0.15)              # head down as he ducks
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
        if n in ("P10", "P8", "P11", "P7") and t > 3.3: mo = max(mo, 2.4)
        F["mouth"].scale = (mo, 1, 1); F["mouth"].keyframe_insert("scale", frame=f)
tick("animated")

q = Quaternion()
for i, f in enumerate(frames):
    if i:
        d = BP[i] - BP[i - 1]
        if d.length > 1e-5: q = Quaternion(Vector((0.3, 0.2, 1.0)).normalized(), -d.length / 0.12) @ q   # topspin + side spin
    ball.location = BP[i]; ball.rotation_quaternion = q
    ball.keyframe_insert("location", frame=f); ball.keyframe_insert("rotation_quaternion", frame=f)
for f in frames:
    t = T(f); rv = curve([(0, 0.3), (1.9, 0.55), (TK, 0.75), (3.1, 0.9), (TG + 0.05, 1.0), (7, 1.0), (SEND, 0.8)], t)
    for ng, node in REACT_NODES:
        node.outputs[0].default_value = rv; node.outputs[0].keyframe_insert("default_value", frame=f)
    gl = curve([(0, 0.0), (TG, 0.0), (TG + 0.9, 1.0)], t)
    for ng, node in GOAL_NODES:
        node.outputs[0].default_value = gl; node.outputs[0].keyframe_insert("default_value", frame=f)

# ---------------------------------------------------------------- referee POV camera + toy hands
cam_d = bpy.data.cameras.new("refcam"); cam_d.sensor_width = 36; cam_d.sensor_fit = "VERTICAL"; cam_d.lens = 17; cam_d.clip_start = 0.05
cam = link(bpy.data.objects.new("refcam", cam_d)); scn.camera = cam; cam.rotation_mode = "XYZ"
for o in bpy.data.objects:
    if o.name.startswith("REF") and o.type in ("MESH", "FONT"): o.hide_render = True
def headw(n): return TOON[n]["head"].matrix_world @ Vector((0, 0, HEAD_R))
ARW = lambda: TOON["AR"]["root"].matrix_world.translation + Vector((0, 0, 1.55))
LOOKS = [(0.0, lambda: Vector((31.4, 84.5, 0.5)), 0),               # taker, ball, wall and goal all in view
         (2.05, lambda: ball.matrix_world.translation.copy(), 0),
         (2.4, lambda: Vector((32.0, 103.6, 1.4)), 0),              # zoom onto the goal: the duck, the net, the keeper
         (4.4, ARW, 1),                                             # CUT: the flag's up
         (5.2, lambda: headw("GK") - Vector((0, 0, 0.3)), 1),        # CUT (after the replay): the keeper in his face
         (7.0, lambda: headw("P9") - Vector((0, 0, 0.3)), 0),
         (9.1, ARW, 1),                                             # CUT: ...he isn't sure, flag comes down
         (10.5, lambda: (headw("GK") + headw("P9")) / 2 - Vector((0, 0, 0.25)), 1)]
def lens_at(t):
    if 4.4 <= t < 5.2 or 9.1 <= t < 10.5: return 150.0
    if t < 2.35: return 20.0                               # opening: a touch tighter on taker, wall and goal
    return 20 + 30 * ss((t - 2.35) / 0.55) * (1 - ss((t - 4.0) / 0.4)) if t < 4.4 else 17.0
yaw_s = pit_s = None; dist = 0.0; prevp = None; prev_k = -1
for i, f in enumerate(frames):
    t = T(f); scn.frame_set(f)
    hp = headw("REF"); k = max(j for j, (ts, _, _) in enumerate(LOOKS) if ts <= t)
    tg = LOOKS[k][1](); cut = LOOKS[k][2]
    if k > 0 and not cut:
        u = ss((t - LOOKS[k][0]) / 0.45); tg = LOOKS[k - 1][1]().lerp(tg, u)
    d = tg - hp; yaw = math.atan2(-d.x, d.y); pit = math.atan2(d.z, Vector((d.x, d.y)).length)
    snap = cut and k != prev_k and prev_k >= 0
    if yaw_s is None or snap: yaw_s, pit_s = yaw, pit
    prev_k = k
    kf = 0.3 if 0.3 < t < 3.4 else 0.22
    if lens_at(t) > 20: kf = 0.6                       # zoomed in: hold the aim steady on target
    yaw_s += angdiff(yaw, yaw_s) * kf; pit_s += (pit - pit_s) * kf
    p2 = Vector(PP["REF"][i]); step = 0 if prevp is None else (p2 - prevp).length; prevp = p2; dist += step
    zoomed = lens_at(t) > 60
    bob = 0 if zoomed else min(1, step * FPS / 4) * 0.012 * math.sin(dist / 1.1 * 2 * math.pi)
    breath = (0.0015 * math.sin(t * 1.9)) if zoomed else 0.004 * math.sin(t * 1.9) + (0.005 * math.sin(t * 7.5) if t > 9.5 else 0)
    fw = Vector((-math.sin(yaw_s), math.cos(yaw_s), 0))
    cam.location = hp + fw * 0.12 + Vector((0, 0, -0.04 + bob))
    cam.rotation_euler = (math.pi / 2 + pit_s + bob * 0.3 + breath, 0, yaw_s)
    cam.keyframe_insert("location", frame=f); cam.keyframe_insert("rotation_euler", frame=f)
    if snap:                                           # hard cut: hold the new aim from just before the frame, no smear
        cam.keyframe_insert("location", frame=f - 0.3); cam.keyframe_insert("rotation_euler", frame=f - 0.3)
# replay camera: side-on, level with #9 and the keeper, so you can see whether #9 is in the keeper's line of sight
rep_d = bpy.data.cameras.new("repcam"); rep_d.sensor_width = 36; rep_d.sensor_fit = "VERTICAL"; rep_d.lens = 28; rep_d.clip_start = 0.05
cam_rep = link(bpy.data.objects.new("repcam", rep_d)); cam_rep.rotation_mode = "XYZ"
REP_FROM, REP_AT = Vector((24.8, 102.6, 1.45)), Vector((32.4, 102.95, 1.3))
dd = REP_AT - REP_FROM
cam_rep.location = REP_FROM
cam_rep.rotation_euler = (math.pi / 2 + math.atan2(dd.z, dd.to_2d().length), 0, math.atan2(-dd.x, dd.y))

RSK = SKINS[0]; SLV = KITS["ref"]["shirt"]; TRIM = KITS["ref"]["trim"]
def pov_arm(nm, side):
    root = empty(nm, cam); root.rotation_mode = "XYZ"
    capsule(nm + "_slv", 0.072, 0.22, SLV, root, (0, 0, 0.06))
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=False, segments=20, radius1=0.078, radius2=0.078, depth=0.03)
    cf = obj_from_bm(nm + "_cuff", bm, TRIM, root); cf.location = (0, 0, -0.145)
    capsule(nm + "_fa", 0.055, 0.3, RSK, root, (0, 0, -0.02))
    rbox(nm + "_palm", (0.085, 0.032, 0.09), RSK, root, (0, 0, -0.33))
    for j in range(4):
        capsule(nm + f"_f{j}", 0.0115, 0.075 - 0.01 * abs(j - 1.5), RSK, root, (side * (-0.03 + 0.02 * j), 0, -0.365))
    th = capsule(nm + "_thumb", 0.014, 0.06, RSK, root, (-0.05 * side, 0.0, -0.33)); th.rotation_euler = (0, -0.8 * side, 0)
    return root
armR, armL = pov_arm("povR", 1), pov_arm("povL", -1)
WH = clay("whistle", (0.75, 0.76, 0.8), 0.25); WH.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = 0.9
wh = rbox("whistle", (0.05, 0.035, 0.08), WH, armR, (0.0, 0.035, -0.4))
REST_R, REST_L = ((0.32, -0.75, -0.1), (0, 0, 0)), ((-0.32, -0.75, -0.1), (0, 0, 0))
POINT_R = ((0.13, -0.4, -0.34), (0.75, 0, 0.3))
UP_R, UP_L = ((0.24, -0.6, -0.62), (1.0, 0, -0.12)), ((-0.24, -0.6, -0.62), (1.0, 0, 0.12))
GEST_R = [(0, *REST_R),
          (5.9, *REST_R), (6.2, *UP_R), (8.4, *UP_R), (8.7, *REST_R), (SEND, *REST_R)]
GEST_L = [(0, *REST_L),
          (5.9, *REST_L), (6.2, *UP_L), (8.4, *UP_L), (8.7, *REST_L), (SEND, *REST_L)]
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
    wh.hide_render = not (1.0 < t < 1.7); wh.keyframe_insert("hide_render", frame=f)
for o in bpy.data.objects:
    if o.animation_data and o.animation_data.action:
        for fc in o.animation_data.action.fcurves:
            const = fc.data_path == "hide_render"
            for kp in fc.keyframe_points: kp.interpolation = "CONSTANT" if const else "LINEAR"

# output timeline: the free kick live, a side-on slow replay of the duck, the protests, freeze on the decision
SHOTS = [("live", 5.2, 0.0, 1.0), ("replay", 3.0, 2.55, 0.25), ("live2", 5.8, 5.2, 1.0), ("freeze", 7.6, 11.0, 0.0)]
def out_frames():
    k = 1
    for name, dur, s0, rate in SHOTS:
        for j in range(int(round(dur * FPS))):
            yield k, name, s0 + j / FPS * rate, rate; k += 1
print("output frames", sum(int(round(s[1] * FPS)) for s in SHOTS))

exec(compile(partC, TS, "exec"), G)
# ---------------------------------------------------------------- lighting: same bright, clean floodlit look as episode 1
for k_, e in enumerate((3.2, 2.6, 1.8)): bpy.data.lights[f"flood{k_}"].energy = e
bg.inputs["Strength"].default_value = 3.0
ramp.color_ramp.elements[0].color = (0.1, 0.16, 0.34, 1); ramp.color_ramp.elements[1].color = (0.02, 0.03, 0.08, 1)
scn.view_settings.exposure = 0.55
mm.inputs[1].default_value = 0.18
haze.inputs[2].default_value = (0.12, 0.15, 0.25, 1)
gl.mix = -0.75
world.mist_settings.start = 40; world.mist_settings.depth = 200
bpy.ops.wm.save_as_mainfile(filepath=OUT.rstrip("/") + "/freekick.blend")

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
    if name == "replay":
        scn.camera = cam_rep; rep_d.lens = 22 + 8 * ss((ts - 2.55) / 0.6)
    else:
        scn.camera = cam; cam_d.lens = lens_at(ts)
    r.motion_blur_shutter = 0.22 * max(rate, 0.1)
    r.filepath = path
    bpy.ops.render.render(write_still=True)
    print(f"Saved frame {k} {name}", flush=True)
