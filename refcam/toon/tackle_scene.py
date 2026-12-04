"""Episode 3 (toon, referee POV): "Last Man". Teal #9 is clean through on goal; purple #4, the last defender, slides in
from behind and to the side two metres outside the box. His lead boot touches the ball first, then his trailing leg
scissors #9's standing ankle. From the ref's view the contact is hidden behind #4's body. Ball... or man?

Run:  blender -b -P tackle_scene.py -- <out_dir> CYCLES <res_scale> [--norender] [--frames a,b,c]
Reuses the stadium and the toy-character builder from toon_scene.py, and the episode 2 look (freekick_scene.py).
Teams: TEAL attacks (towards the north goal, y = 105), PURPLE defends, purple keeper in lime green.
Internal names: P* = purple, T* = teal.
"""
import bpy, bmesh, math, os, sys, random
from mathutils import Vector, Euler, Quaternion

HERE = os.path.dirname(os.path.abspath(__file__)); TS = os.path.join(HERE, "toon_scene.py")
SRC = open(TS).read()
partA = SRC[:SRC.index("# ---------------------------------------------------------------- cast (all original)")]
partC = SRC[SRC.index("# ---------------------------------------------------------------- render settings"):SRC.index('if "--norender" in ARGV')]
partC = partC.replace('"/toon.blend"', '"/tackle.blend"')
G = globals(); G["__file__"] = TS
TEALC, PURPC = (0.0, 0.52, 0.5), (0.33, 0.09, 0.62)
STADIUM_SUBS = [   # crowd + seats in the two teams' colours; the teal (home) end goes up at the tackle
    ("SHIRT_HOME = [(0.04, 0.12, 0.6), (0.05, 0.15, 0.7), (0.9, 0.9, 0.92), (0.03, 0.08, 0.4)]",
     "SHIRT_HOME = [(0.0, 0.52, 0.5), (0.0, 0.4, 0.38), (0.9, 0.9, 0.92), (0.05, 0.6, 0.55)]"),
    ("SHIRT_AWAY = [(0.7, 0.03, 0.03), (0.55, 0.02, 0.02), (0.05, 0.05, 0.05)]",
     "SHIRT_AWAY = [(0.33, 0.09, 0.62), (0.26, 0.06, 0.5), (0.9, 0.9, 0.92)]"),
    ("(0.6, 0.04, 0.04, 1) if away else (0.04, 0.1, 0.45, 1)", "(0.18, 0.05, 0.33, 1) if away else (0.0, 0.3, 0.29, 1)"),
    ("            if away: g = 2 if", "            if not away: g = 2 if"),
    ('FAN["excite"].append(1.0 if away else 0.15)', 'FAN["excite"].append(0.15 if away else 1.0)'),
]
exec(compile(partA, TS, "exec"), G)
random.seed(33)
bpy.data.objects["screen"].hide_render = True       # big screen off: no score anywhere
bpy.data.objects["screen_frame"].hide_render = True

def recol(m, c):
    m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (*c, 1)
recol(KITS["blu"]["shirt"], TEALC); recol(KITS["blu"]["socks"], TEALC); recol(KITS["blu"]["shorts"], (0.95, 0.95, 0.97))
recol(KITS["blu"]["num"], (1, 1, 1)); recol(KITS["blu"]["trim"], (1, 1, 1))
recol(KITS["red"]["shirt"], PURPC); recol(KITS["red"]["socks"], PURPC); recol(KITS["red"]["shorts"], (0.95, 0.95, 0.97))
recol(KITS["red"]["num"], (1, 1, 1)); recol(KITS["red"]["trim"], (0.95, 0.8, 0.2))
recol(KITS["gk"]["shirt"], (0.55, 0.9, 0.15)); recol(KITS["gk"]["socks"], (0.55, 0.9, 0.15)); recol(KITS["gk"]["num"], (0.05, 0.05, 0.06))

# ---------------------------------------------------------------- cast
CAST = {
    "T9":  ("blu", 2, "short", 0, 9, 1.0, 1.0),      # the striker, clean through
    "T8":  ("blu", 1, "quiff", 3, 8, 0.98, 0.97),    # plays the through ball, then protests
    "T10": ("blu", 0, "curly", 0, 10, 0.99, 1.0),
    "T7":  ("blu", 3, "buzz", 1, 7, 1.0, 0.98),
    "P4":  ("red", 0, "buzz", 1, 4, 1.05, 1.1),      # the last man: the slide
    "P5":  ("red", 1, "short", 2, 5, 1.03, 1.05),
    "P6":  ("red", 2, "bald", 0, 6, 1.0, 1.04),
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
def ease_keys(keys, t, ease=False):
    """piecewise path; with ease=True each segment decelerates (a rolling ball)"""
    if t <= keys[0][0]: return Vector(keys[0][1])
    for (t0, p0), (t1, p1) in zip(keys, keys[1:]):
        if t <= t1:
            u = (t - t0) / (t1 - t0)
            if ease: u = 1 - (1 - u) ** 1.6
            return Vector(p0).lerp(Vector(p1), u)
    return Vector(keys[-1][1])

# ---------------------------------------------------------------- the story beats
TP = 0.15            # #8's through ball
TR = 1.05            # #9 takes it in his stride
TBIG = 2.0           # the big touch towards goal
TS0 = 1.98           # #4 goes to ground
TC = 2.28            # #4's lead boot touches the ball (clearly first)
TA = 2.33            # ...then his trailing leg scissors #9's standing ankle
TLAND = 2.68         # #9 hits the turf
TKEEP = 2.98         # the keeper smothers the loose ball
CONTACT_P = Vector((35.32, 86.55))   # 1.95 m outside the penalty area (its line is y = 88.5)
SLIDE_DIR = Vector((0.42, 0.91)).normalized()

# ---------------------------------------------------------------- movement (x, y keys)
PATHS = {
    "T9":  [(0, (37.6, 68.9)), (TR, (35.75, 77.0)), (1.5, (35.55, 80.9)), (TBIG, (35.4, 84.6)), (TA, (35.3, 86.15)),
            (TLAND, (35.4, 86.75)), (SEND, (35.42, 86.8))],
    "P4":  [(0, (31.6, 67.4)), (TR, (33.0, 75.8)), (1.85, (33.85, 82.3)), (TS0, (34.05, 83.4)),
            (TC, tuple(CONTACT_P - SLIDE_DIR * 0.16)), (2.55, tuple(CONTACT_P + SLIDE_DIR * 0.55)), (2.9, tuple(CONTACT_P + SLIDE_DIR * 0.6)),
            (3.3, (36.1, 87.3)), (4.6, (35.6, 84.6)), (6.0, (36.1, 82.95)), (SEND, (36.1, 82.9))],
    "T8":  [(0, (28.0, 60.2)), (0.4, (28.5, 61.5)), (2.3, (31.2, 70.5)), (4.0, (32.6, 78.6)), (5.0, (33.3, 81.6)), (5.9, (33.9, 82.85)), (SEND, (33.9, 82.85))],
    "T10": [(0, (24.5, 64.0)), (2.3, (30.0, 75.8)), (4.2, (33.7, 85.9)), (5.0, (34.2, 86.9)), (SEND, (34.1, 87.1))],
    "T7":  [(0, (44.0, 66.0)), (2.3, (41.2, 77.2)), (4.5, (37.5, 85.6)), (5.4, (36.9, 86.7)), (SEND, (36.9, 86.8))],
    "P5":  [(0, (31.0, 73.5)), (2.3, (32.4, 82.0)), (4.0, (32.6, 87.6)), (6.0, (32.2, 88.6)), (SEND, (32.1, 88.7))],
    "P6":  [(0, (40.5, 74.5)), (2.3, (39.2, 82.3)), (4.5, (38.6, 88.4)), (6.5, (38.4, 89.0)), (SEND, (38.4, 89.0))],
    "GK":  [(0, (34.0, 103.0)), (1.5, (34.3, 100.5)), (2.3, (35.3, 97.1)), (2.85, (36.35, 94.5)), (3.1, (36.95, 93.75)),
            (3.9, (36.95, 93.75)), (5.2, (36.6, 93.0)), (SEND, (36.55, 92.9))],
    "REF": [(0, (34.3, 58.5)), (TR, (34.6, 65.0)), (2.3, (34.8, 72.5)), (3.6, (35.0, 76.6)), (5.0, (35.2, 78.9)),
            (6.0, (35.3, 79.6)), (8.5, (35.3, 79.2)), (SEND, (35.3, 79.0))],
}
PP = {n: smooth([interp(k, T(f)) for f in frames], 4) for n, k in PATHS.items()}
STILL = {"T9": (1.9, SEND), "P4": (1.9, 3.4), "GK": (2.8, 4.2)}     # the tackle and the smother are choreographed exactly
def pinned(n, t): return n in STILL and STILL[n][0] <= t <= STILL[n][1]
for n in ("T9", "P4"):                                               # keep the choreographed beats exact through the smoothing
    raw = [interp(PATHS[n], T(f)) for f in frames]
    for i, f in enumerate(frames):
        if T(f) >= 1.9: PP[n][i] = raw[i]
NAMES = list(PP)
for _ in range(2):
    for i, f in enumerate(frames):
        t = T(f)
        for _it in range(3):
            for a in range(len(NAMES)):
                for b in range(a + 1, len(NAMES)):
                    na, nb = NAMES[a], NAMES[b]
                    if {na, nb} == {"T9", "P4"} and 1.9 < t < 3.4: continue   # the tackle itself: bodies tangle
                    d = PP[nb][i] - PP[na][i]; L_ = d.length
                    if L_ < 0.62:
                        push = (d.normalized() if L_ > 1e-4 else Vector((1, 0))) * (0.62 - L_)
                        wa, wb = (0 if pinned(na, t) else 1), (0 if pinned(nb, t) else 1)
                        if wa + wb == 0: continue
                        PP[na][i] = PP[na][i] - push * wa / (wa + wb); PP[nb][i] = PP[nb][i] + push * wb / (wa + wb)
    for n in NAMES:
        if n not in STILL: PP[n] = smooth(PP[n], 2)
md = min((PP[a][i] - PP[b][i]).length for i in range(len(frames)) for a in NAMES for b in NAMES if a < b and {a, b} != {"T9", "P4"})
print("closest approach between players: %.2f m" % md)

# ---------------------------------------------------------------- the ball
BKEYS = [(0, (28.35, 60.75)), (TP, (28.4, 60.8)), (TR, (35.6, 77.55)), (1.5, (35.5, 81.35)), (TBIG, (35.42, 85.0)),
         (TC, tuple(CONTACT_P)), (2.95, (36.85, 93.15))]
def ball_at(t, i=None):
    if t < TP: p = Vector(BKEYS[0][1])
    elif t < TR: p = ease_keys([BKEYS[1], BKEYS[2]], t, True)
    elif t < TC: p = ease_keys(BKEYS[2:6], t)
    elif t < TKEEP - 0.03: p = ease_keys(BKEYS[5:7], t, True)
    else:                                                            # in the keeper's grasp
        g = PP["GK"][i] if i is not None else Vector(PATHS["GK"][-1][1])
        held = ss((t - 3.6) / 0.5)
        fw = Vector((0, -1))
        p2 = g + fw * (0.35 - 0.1 * held)
        return Vector((p2.x, p2.y, 0.18 + 0.9 * held))
    return Vector((p.x, p.y, 0.12))
BP = [ball_at(T(f), i) for i, f in enumerate(frames)]

# ---------------------------------------------------------------- performances
PURP = ("P4", "P5", "P6", "GK"); TEAL = ("T9", "T8", "T10", "T7")
EXPR = {n: [(0, 0.4), (TA, 1.0)] for n in TEAL}
EXPR.update({n: [(0, 0.5), (TA, -0.2), (3.5, 0.6)] for n in PURP})
EXPR["T9"] = [(0, 0.7), (TA, 1.0)]; EXPR["REF"] = [(0, 0)]
TALK = {"P4": [(3.3, 4.2), (5.3, 7.0)], "T8": [(7.2, 8.8)], "T10": [(3.6, 4.6)], "T7": [(4.4, 5.4)], "T9": [(2.9, 3.8), (6.0, 6.6)]}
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
HIPS = [((0.2, 0.7, 0), (1.7, 0, 0)), ((0.2, -0.7, 0), (1.7, 0, 0))]
HANDS_HEAD = [((2.4, 0.9, 0), (2.1, 0, 0)), ((2.4, -0.9, 0), (2.1, 0, 0))]
PALMS = lambda u, pump=0.0: [((0.7 * u + pump, 0.9 * u, 0), (0.9 * u, 0, 0)), ((0.7 * u - pump, -0.9 * u, 0), (0.9 * u, 0, 0))]
# the slide: lying back on his left hip, lead (right) leg long at the ball, trailing (left) leg cocked, then scything through
SLIDE = dict(lean=-66, roll=-24, hipz=0.84, torx=0.25, torz=-0.2, legs=[(0.55, -1.5), (0.18, -0.05)], ankles=[0.3, -0.35],
             arms=[((-0.4, 0.95, 0), (0.5, 0, 0)), ((0.4, -0.5, 0), (0.4, 0, 0))])
SCYTHE = dict(legs=[(0.75, -0.08), (0.12, -0.05)], ankles=[-0.3, -0.35])           # trailing leg comes through straight
LIE_BACK = dict(lean=-86, roll=0, hipz=0.88, torx=0.0, torz=0, legs=[(0.9, -1.6), (0.2, -0.15)], ankles=[0.3, 0.1],
                arms=[((1.9, 0.5, 0), (0.9, 0, 0)), ((1.9, -0.5, 0), (0.9, 0, 0))])   # holding the knee/ankle

for n, R in TOON.items():
    path = PP[n]; prev = path[0]; ph = random.uniform(0, 6.28); heading = None; spd = 0.0; hs = 0.0
    blink_t = random.uniform(0.5, 3)
    for i, f in enumerate(frames):
        t = T(f); p = path[i]; v = p - prev; step = v.length; prev = p
        spd += (step * FPS - spd) * 0.3
        ref2 = PP["REF"][i]; ball2 = BP[i].to_2d()
        tgt = ball2
        if n in ("P4", "T8") and t > 4.4: tgt = ref2
        if n in ("T10", "T7") and t > 3.4: tgt = ref2 if t < 5.4 else PP["T9"][i]
        if n in ("P5", "P6") and t > 3.4: tgt = PP["T9"][i]
        if n == "GK" and t > 3.9: tgt = ref2
        face_ball = (n in ("GK", "REF") and t < 3.0) or (n == "REF")
        want = math.atan2(-v.x, v.y) if (spd > 0.9 and not face_ball) else heading_to(p, tgt)
        if n == "P4" and 1.9 < t < 3.0: want = hd(SLIDE_DIR)                         # slides straight along his line
        if n == "T9" and 1.9 < t < TLAND: want = hd(Vector((0.05, 1)))               # running at goal, tumbling forwards
        if n == "T9" and t >= TLAND: want = hd(Vector((1, 0.15)))                    # lying on his back across the ref's view
        heading = want if heading is None else heading + angdiff(want, heading) * (0.3 if spd > 0.9 else 0.18)
        if (n == "T9" and abs(t - TLAND) < 0.5 / FPS) or (n == "P4" and 1.9 < t < 3.0) or (n == "T9" and 1.9 < t < TLAND):
            heading = want                                                          # choreographed: no lag
        fwdv = Vector((-math.sin(heading), math.cos(heading)))
        back = step > 1e-6 and v.dot(fwdv) < -0.3 * step
        cyc = 1.4 + 0.3 * spd; ph += step / cyc * 2 * math.pi
        amp = min(1.0, spd / 6.5)
        pose = run_pose(ph, amp, back) if spd > 0.4 else blend(REST_POSE(), run_pose(ph, amp), spd / 0.4)
        jz = 0.0
        if n == "T9":
            if TR - 0.12 < t < TR + 0.1: pose["legs"][0] = (pose["legs"][0][0] + 0.3, pose["legs"][0][1])
            if TA - 0.02 < t < TLAND:                                                # clipped: launched forwards, cartwheeling
                u = (t - TA) / (TLAND - TA)
                pose = blend(pose, dict(lean=20 + 95 * ss(u * 1.3), roll=35 * math.sin(math.pi * u), hipz=0.9,
                                        legs=[(-0.6, -1.4), (0.6, -0.3)], ankles=[0.4, 0.2],
                                        arms=[((2.2, 0.9, 0), (0.4, 0, 0)), ((1.6, -1.1, 0), (0.4, 0, 0))]), ss((t - TA + 0.02) / 0.06))
                jz = 0.55 * bump(t, TA, TLAND + 0.04)
            if t >= TLAND:                                                           # down, rolling, holding his ankle
                u = ss((t - TLAND) / 0.18)
                rock = 14 * math.sin((t - TLAND) * 4.2) * ss((t - TLAND - 0.3) / 0.4) * (1 - 0.6 * ss((t - 7.0) / 1.0))
                lie = dict(LIE_BACK); lie["roll"] = rock
                pose = blend(pose, lie, 1.0 if u > 0.5 else u * 2)
                jz = 0.1 * u
        if n == "P4":
            if TS0 - 0.06 < t < 3.25:
                w = ss((t - TS0 + 0.06) / 0.1) * (1 - ss((t - 2.95) / 0.3))
                sl = blend(SLIDE, SCYTHE, window(t, TC - 0.01, TA + 0.25, 0.05))
                pose = blend(pose, sl, w); jz = 0.0
            if 2.95 < t < 3.4:                                                       # scrambles up
                pose = blend(pose, dict(lean=25, hipz=0.75, legs=[(0.9, -1.6), (0.5, -1.2)], arms=[((0.2, 0.6, 0), (0.6, 0, 0)), ((0.2, -0.6, 0), (0.6, 0, 0))]),
                             window(t, 2.95, 3.4, 0.15))
            if t > 3.3:                                                              # "Ball! I got the ball!": palms open, then the swipe mime
                u = ss((t - 3.3) / 0.25); pump = 0.25 * math.sin(t * 6) * (1 if (3.3 < t < 4.2 or 5.3 < t < 7.0) else 0)
                pose["arms"] = PALMS(u, pump)
                sw = window(t, 6.0, 6.7, 0.12)
                if sw: pose["arms"][1] = ((1.0, -0.2 - 1.2 * math.sin((t - 6.0) / 0.7 * math.pi), 0), (0.3, 0, 0))
        if n == "GK":
            if spd < 1.5 and 1.6 < t < 2.6:                                          # set, coming out
                pose = blend(pose, dict(legs=[(0.35, -0.6), (0.1, -0.55)], ankles=[0.25, 0.3], lean=12, hipz=0.82,
                                        arms=[((0.7, 0.55, 0), (0.6, 0, 0)), ((0.7, -0.55, 0), (0.6, 0, 0))]), 1 - spd / 1.5)
            if 2.8 < t < 3.95:                                                       # down on the loose ball, wrapped around it
                u = ss((t - 2.8) / 0.18); up_ = ss((t - 3.6) / 0.35)
                pose = blend(pose, dict(roll=78 * (1 - up_), lean=8, legs=[(0.7, -1.2), (0.4, -0.9)], ankles=[0.3, 0.3],
                                        arms=[((1.4, 0.25, 0), (1.3, 0, 0)), ((1.4, -0.25, 0), (1.3, 0, 0))]), u * (1 - ss((t - 3.85) / 0.1)))
            if t > 3.9:
                u = ss((t - 3.9) / 0.3); pose["arms"] = [((1.2 * u, 0.15, 0), (1.5 * u, 0, 0)), ((1.2 * u, -0.15, 0), (1.5 * u, 0, 0))]
        if n == "T8" and t > 3.4:                                                    # "He's the last man!": points at goal, then at #9
            u = ss((t - 3.4) / 0.3); pt = 1.0 if (t < 7.6 or t > 8.4) else 0.0
            pose["arms"][1] = ((1.5 * u, -0.45 * pt - 0.1, 0), (0.1, 0, 0))
            if 7.2 < t < 8.8: pose["arms"][0] = ((0.8 + 0.25 * math.sin(t * 6), 0.7, 0), (0.9, 0, 0))
        if n in ("T10", "T7") and t > 2.6:                                           # "OFF!": one arm up, waving a card that isn't there
            u = ss((t - 2.6) / 0.3); wav = 0.15 * math.sin(t * 7) if t < 5.6 else 0
            pose["arms"][1] = ((2.8 * u, -0.1 + wav, 0), (0.1, 0, 0))
            if t > 5.6: pose = blend(pose, dict(arms=HIPS, lean=10), ss((t - 5.6) / 0.4))
        if n in ("P5", "P6") and t > 3.6: pose = blend(pose, dict(arms=HANDS_HEAD if n == "P5" else HIPS), ss((t - 3.6) / 0.4))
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
        if n == "T9" and t >= TLAND: look = 0; hs = 0; up = -0.5                       # lying back: chin up, wincing
        R["neck"].rotation_euler = (0, 0, 0.4 * hs); R["head"].rotation_euler = (up - 0.05, 0, 0.6 * hs)
        R["root"].keyframe_insert("location", frame=f); R["root"].keyframe_insert("rotation_euler", frame=f)
        for o in (R["body"], R["torso"], R["neck"], R["head"]) + tuple(x for pr in R["legs"] + R["arms"] for x in pr) + tuple(R["feet"]):
            o.keyframe_insert("rotation_euler", frame=f)
        R["hips"].keyframe_insert("location", frame=f); R["hips"].keyframe_insert("rotation_euler", frame=f)
        e = curve(EXPR[n], t); F = R["face"]
        F["browL"].rotation_euler = (0, math.radians(90) + 0.45 * e, 0); F["browR"].rotation_euler = (0, math.radians(90) - 0.45 * e, 0)
        F["browL"].keyframe_insert("rotation_euler", frame=f); F["browR"].keyframe_insert("rotation_euler", frame=f)
        bl = 1.0
        if n == "T9" and t > TLAND: bl = 0.25                                         # eyes screwed shut
        elif t > blink_t:
            if t < blink_t + 0.12: bl = 0.12
            else: blink_t = t + random.uniform(2.0, 4.0)
        for k_ in ("eyeL", "eyeR"): F[k_].scale = (1, 0.5, 1.3 * bl); F[k_].keyframe_insert("scale", frame=f)
        mo = 1.0
        if any(a <= t <= b for a, b in TALK.get(n, [])): mo = 1.0 + 2.6 * abs(math.sin(t * 13)) * (0.6 + 0.4 * abs(math.sin(t * 5.3)))
        if n == "T9" and t > TLAND: mo = max(mo, 2.2)
        F["mouth"].scale = (mo, 1, 1); F["mouth"].keyframe_insert("scale", frame=f)
tick("animated")

q = Quaternion()
for i, f in enumerate(frames):
    if i:
        d = BP[i] - BP[i - 1]
        if d.length > 1e-5 and T(f) < TKEEP: q = Quaternion(Vector((0.3, 0.2, 1.0)).normalized(), -d.length / 0.12) @ q
    ball.location = BP[i]; ball.rotation_quaternion = q
    ball.keyframe_insert("location", frame=f); ball.keyframe_insert("rotation_quaternion", frame=f)
# a spray of turf where the slide bites
TURF = clay("turf", (0.16, 0.42, 0.12), 0.8); rngt = random.Random(5); bits = []
for j in range(16):
    b = rbox(f"turf{j}", (0.05, 0.035, 0.02), TURF); b.rotation_mode = "XYZ"
    v0 = Vector((rngt.uniform(-1.2, 1.6), rngt.uniform(1.0, 3.2), rngt.uniform(1.4, 3.2))); spin = Vector([rngt.uniform(-12, 12) for _ in range(3)])
    o0 = CONTACT_P.to_3d() + Vector((rngt.uniform(-0.25, 0.1), rngt.uniform(-0.3, 0.1), 0.03)); t0 = TC - 0.04 + rngt.uniform(0, 0.08)
    for f in frames:
        t = T(f); dt = t - t0
        if dt < 0: pos = o0; vis = False
        else:
            pos = o0 + v0 * dt + Vector((0, 0, -4.9 * dt * dt)); vis = pos.z > 0.0
            if not vis: pos.z = 0.0
        b.location = pos; b.rotation_euler = tuple(s * max(dt, 0) for s in spin); b.hide_render = not vis
        b.keyframe_insert("location", frame=f); b.keyframe_insert("rotation_euler", frame=f); b.keyframe_insert("hide_render", frame=f)
for f in frames:
    t = T(f); rv = curve([(0, 0.45), (TR, 0.7), (TBIG, 0.95), (TA, 1.0), (7, 1.0), (SEND, 0.8)], t)
    for ng, node in REACT_NODES:
        node.outputs[0].default_value = rv; node.outputs[0].keyframe_insert("default_value", frame=f)
    gl = curve([(0, 0.0), (TA + 0.1, 0.0), (TA + 1.0, 1.0)], t)     # the teal end on its feet: "OFF! OFF!"
    for ng, node in GOAL_NODES:
        node.outputs[0].default_value = gl; node.outputs[0].keyframe_insert("default_value", frame=f)

# ---------------------------------------------------------------- referee POV camera + toy hands
cam_d = bpy.data.cameras.new("refcam"); cam_d.sensor_width = 36; cam_d.sensor_fit = "VERTICAL"; cam_d.lens = 17; cam_d.clip_start = 0.05
cam = link(bpy.data.objects.new("refcam", cam_d)); scn.camera = cam; cam.rotation_mode = "XYZ"
for o in bpy.data.objects:
    if o.name.startswith("REF") and o.type in ("MESH", "FONT"): o.hide_render = True
def headw(n): return TOON[n]["head"].matrix_world @ Vector((0, 0, HEAD_R))
def bp3(): return ball.matrix_world.translation.copy()
def t9_down(): return (TOON["T9"]["root"].matrix_world.translation + headw("T9")) / 2 + Vector((0, 0, 0.1))
LOOKS = [(0.0, lambda: (bp3() + TOON["T9"]["root"].matrix_world.translation) / 2 + Vector((0, 2.0, 1.1)), 0),             # the through ball, running onto it
         (TR, lambda: bp3() + Vector((0, 1.0, 1.1)), 0),               # #9 through, #4 closing
         (2.55, lambda: Vector((35.6, 87.6, 0.9)), 0),                  # #9 down, #4 already up
         (4.3, lambda: headw("P4") - Vector((0, 0, 0.25)), 0),          # "Ball! I got the ball!"
         (5.2, lambda: headw("P4") - Vector((0, 0, 0.3)), 1),           # CUT (after the replay): #4 in his face
         (7.0, lambda: headw("T8") - Vector((0, 0, 0.3)), 0),
         (8.9, t9_down, 1),                                             # CUT: #9 still down
         (10.5, lambda: (headw("P4") + headw("T8")) / 2 - Vector((0, 0, FREEZE_DROP)), 1)]
FREEZE_DROP = 0.75
def lens_at(t):
    if 8.9 <= t < 10.5: return 40.0
    if t < 4.3: return 17 + 21 * ss((t - 1.0) / 0.7) * (1 - ss((t - 3.6) / 0.6))
    return 17.0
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
    kf = 0.35 if t < 4.3 else 0.22
    if lens_at(t) > 20: kf = 0.5
    yaw_s += angdiff(yaw, yaw_s) * kf; pit_s += (pit - pit_s) * kf
    p2 = Vector(PP["REF"][i]); step = 0 if prevp is None else (p2 - prevp).length; prevp = p2; dist += step
    sprint = min(1, step * FPS / 4)
    bob = sprint * 0.018 * (17 / lens_at(t)) ** 0.5 * math.sin(dist / 1.25 * 2 * math.pi)
    breath = 0.004 * math.sin(t * 1.9) + (0.006 * math.sin(t * 7.5) if t > 4.0 else 0)
    fw = Vector((-math.sin(yaw_s), math.cos(yaw_s), 0))
    cam.location = hp + fw * 0.12 + Vector((0, 0, -0.04 + bob))
    cam.rotation_euler = (math.pi / 2 + pit_s + bob * 0.3 + breath, sprint * 0.01 * math.sin(dist / 2.5 * 2 * math.pi), yaw_s)
    cam.keyframe_insert("location", frame=f); cam.keyframe_insert("rotation_euler", frame=f)
    if snap:                                           # hard cut: hold the new aim from just before the frame, no smear
        cam.keyframe_insert("location", frame=f - 0.3); cam.keyframe_insert("rotation_euler", frame=f - 0.3)
# replay camera: low, side-on, at ground level, from the side #4 slides in from
rep_d = bpy.data.cameras.new("repcam"); rep_d.sensor_width = 36; rep_d.sensor_fit = "VERTICAL"; rep_d.lens = 30; rep_d.clip_start = 0.05
cam_rep = link(bpy.data.objects.new("repcam", rep_d)); cam_rep.rotation_mode = "XYZ"
REP_FROM, REP_AT = Vector((28.0, 89.4, 0.5)), Vector((35.0, 85.75, 0.7))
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
REST_R, REST_L = ((0.32, -0.75, -0.1), (0, 0, 0)), ((-0.32, -0.75, -0.1), (0, 0, 0))
UP_R, UP_L = ((0.24, -0.6, -0.62), (1.0, 0, -0.12)), ((-0.24, -0.6, -0.62), (1.0, 0, 0.12))
DOWN_R, DOWN_L = ((0.32, -1.6, -0.1), (0, 0, 0)), ((-0.32, -1.6, -0.1), (0, 0, 0))   # out of shot for the zoomed cut to #9
GEST_R = [(0, *REST_R), (5.9, *REST_R), (6.2, *UP_R), (8.4, *UP_R), (8.7, *REST_R), (8.88, *REST_R), (8.89, *DOWN_R),
          (10.49, *DOWN_R), (10.5, *REST_R), (SEND, *REST_R)]
GEST_L = [(0, *REST_L), (5.9, *REST_L), (6.2, *UP_L), (8.4, *UP_L), (8.7, *REST_L), (8.88, *REST_L), (8.89, *DOWN_L),
          (10.49, *DOWN_L), (10.5, *REST_L), (SEND, *REST_L)]
def gest(keys, t):
    for (t0, l0, r0), (t1, l1, r1) in zip(keys, keys[1:]):
        if t <= t1:
            u = ss((t - t0) / (t1 - t0)) if t1 > t0 else 1
            return Vector(l0).lerp(Vector(l1), u), Vector(r0).lerp(Vector(r1), u)
    return Vector(keys[-1][1]), Vector(keys[-1][2])
dist = 0.0; prevp = None
for i, f in enumerate(frames):
    t = T(f); p2 = Vector(PP["REF"][i]); step = 0 if prevp is None else (p2 - prevp).length; prevp = p2; dist += step
    sprint = min(1, step * FPS / 5.5) * (1 - ss((t - 4.3) / 0.3))
    for arm, keys, ph in ((armR, GEST_R, 0), (armL, GEST_L, math.pi)):
        l, r_ = gest(keys, t)
        sw = math.sin(dist / 2.5 * 2 * math.pi + ph)                                   # arms pumping in time with the stride
        l = l + Vector((0, 0.16 + 0.1 * sw, -0.05 * sw)) * sprint
        r_ = r_ + Vector((0.5 + 0.35 * sw, 0, 0)) * sprint
        arm.location = l + Vector((0, 0.004 * math.sin(t * 3 + ph), 0)); arm.rotation_euler = r_
        arm.keyframe_insert("location", frame=f); arm.keyframe_insert("rotation_euler", frame=f)
for o in bpy.data.objects:
    if o.animation_data and o.animation_data.action:
        for fc in o.animation_data.action.fcurves:
            const = fc.data_path == "hide_render"
            for kp in fc.keyframe_points: kp.interpolation = "CONSTANT" if const else "LINEAR"

# output timeline: the break and the tackle live, a low side-on slow replay of the contact, the protests, freeze on the decision
SHOTS = [("live", 5.2, 0.0, 1.0), ("replay", 3.0, 2.05, 0.25), ("live2", 5.8, 5.2, 1.0), ("freeze", 7.6, 11.0, 0.0)]
def out_frames():
    k = 1
    for name, dur, s0, rate in SHOTS:
        for j in range(int(round(dur * FPS))):
            yield k, name, s0 + j / FPS * rate, rate; k += 1
print("output frames", sum(int(round(s[1] * FPS)) for s in SHOTS))

exec(compile(partC, TS, "exec"), G)
# ---------------------------------------------------------------- lighting: same bright, clean floodlit look as episodes 1 and 2
for k_, e in enumerate((3.2, 2.6, 1.8)): bpy.data.lights[f"flood{k_}"].energy = e
bg.inputs["Strength"].default_value = 3.0
ramp.color_ramp.elements[0].color = (0.1, 0.16, 0.34, 1); ramp.color_ramp.elements[1].color = (0.02, 0.03, 0.08, 1)
scn.view_settings.exposure = 0.55
mm.inputs[1].default_value = 0.18
haze.inputs[2].default_value = (0.12, 0.15, 0.25, 1)
gl.mix = -0.75
world.mist_settings.start = 40; world.mist_settings.depth = 200
bpy.ops.wm.save_as_mainfile(filepath=OUT.rstrip("/") + "/tackle.blend")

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
        scn.camera = cam_rep; rep_d.lens = 35 + 7 * ss((ts - 2.05) / 0.4)
    else:
        scn.camera = cam; cam_d.lens = lens_at(ts)
    r.motion_blur_shutter = 0.22 * max(rate, 0.1)
    r.filepath = path
    bpy.ops.render.render(write_still=True)
    print(f"Saved frame {k} {name}", flush=True)
