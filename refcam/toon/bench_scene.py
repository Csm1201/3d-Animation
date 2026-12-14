"""Episode 4 (toon, first-person POV of an 18-year-old sub): "Off The Bench". Champions League final, 1-1.
Riverton (RED) star #10 is wiped out by St Alden (BLUE) #5 and stretchered off; #5 only gets a yellow. Sub #23 comes on,
miscontrols his first touch, is bodied twice (fairly) by #5, then is played through on goal with #5 chasing him down.
Freeze: what does he do?

Run:  blender -b -P bench_scene.py -- <out_dir> CYCLES <res_scale> [--norender] [--frames a,b,c]
Reuses the stadium and toy-character builder from toon_scene.py. Story seconds == output seconds from 3.0 on
(the 3.0 s hook is the touchline step, story 15.15-16.0 in slow motion; the last 8 s are a freeze on story 28.8).
Internal names: R* = red (Riverton, us), B* = blue (St Alden). The camera is #23's eyes.
"""
import bpy, bmesh, math, os, sys, random
from mathutils import Vector, Euler, Quaternion

HERE = os.path.dirname(os.path.abspath(__file__)); TS = os.path.join(HERE, "toon_scene.py")
SRC = open(TS).read()
partA = SRC[:SRC.index("# ---------------------------------------------------------------- cast (all original)")]
partC = SRC[SRC.index("# ---------------------------------------------------------------- render settings"):SRC.index('if "--norender" in ARGV')]
partC = partC.replace('"/toon.blend"', '"/bench.blend"')
G = globals(); G["__file__"] = TS
REDC, BLUEC = (0.8, 0.05, 0.04), (0.05, 0.2, 0.82)
STADIUM_SUBS = [   # crowd + seats in the two clubs' colours; the red (home) end is the one that gets up
    ("SHIRT_HOME = [(0.04, 0.12, 0.6), (0.05, 0.15, 0.7), (0.9, 0.9, 0.92), (0.03, 0.08, 0.4)]",
     "SHIRT_HOME = [(0.8, 0.05, 0.04), (0.65, 0.03, 0.03), (0.9, 0.9, 0.92), (0.9, 0.1, 0.07)]"),
    ("SHIRT_AWAY = [(0.7, 0.03, 0.03), (0.55, 0.02, 0.02), (0.05, 0.05, 0.05)]",
     "SHIRT_AWAY = [(0.05, 0.18, 0.8), (0.04, 0.12, 0.6), (0.9, 0.9, 0.92)]"),
    ("(0.6, 0.04, 0.04, 1) if away else (0.04, 0.1, 0.45, 1)", "(0.04, 0.1, 0.45, 1) if away else (0.6, 0.04, 0.04, 1)"),
    ("            if away: g = 2 if", "            if not away: g = 2 if"),
    ('FAN["excite"].append(1.0 if away else 0.15)', 'FAN["excite"].append(0.15 if away else 1.0)'),
]
exec(compile(partA, TS, "exec"), G)
random.seed(44)
bpy.data.objects["screen"].hide_render = True
bpy.data.objects["screen_frame"].hide_render = True

def recol(m, c): m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (*c, 1)
WHITEC = (0.95, 0.95, 0.97)
recol(KITS["red"]["shirt"], REDC); recol(KITS["red"]["socks"], REDC); recol(KITS["red"]["shorts"], WHITEC)
recol(KITS["red"]["num"], (1, 1, 1)); recol(KITS["red"]["trim"], (1, 1, 1))
recol(KITS["blu"]["shirt"], BLUEC); recol(KITS["blu"]["socks"], WHITEC); recol(KITS["blu"]["shorts"], BLUEC)
recol(KITS["blu"]["num"], (1, 1, 1)); recol(KITS["blu"]["trim"], (1, 1, 1))
recol(KITS["gk"]["shirt"], (0.55, 0.9, 0.15)); recol(KITS["gk"]["socks"], (0.55, 0.9, 0.15)); recol(KITS["gk"]["num"], (0.05, 0.05, 0.06))
KITS["bib"] = dict(shirt=clay("k_bib", (1.0, 0.42, 0.02)), shorts=clay("k_bib_s", WHITEC), socks=KITS["red"]["socks"],
                   num=clay("k_bib_n", (0.12, 0.05, 0.02)), trim=clay("k_bib_t", (1.0, 0.42, 0.02)))
SUITC = (0.035, 0.045, 0.085)                                 # the manager's dark navy suit, white shirt collar
KITS["mgr"] = dict(shirt=clay("k_mgr", SUITC, 0.55), shorts=clay("k_mgr_s", SUITC, 0.55), socks=clay("k_mgr_k", SUITC, 0.55),
                   num=clay("k_mgr_n", SUITC), trim=clay("k_mgr_t", (0.95, 0.95, 0.97)))
KITS["staff"] = dict(shirt=clay("k_st", (0.2, 0.22, 0.26)), shorts=clay("k_st_s", (0.16, 0.17, 0.2)), socks=clay("k_st_k", (0.16, 0.17, 0.2)),
                     num=clay("k_st_n", (1, 1, 1)), trim=clay("k_st_t", (0.85, 0.85, 0.85)))

# ---------------------------------------------------------------- cast
CAST = {
    "R23": ("red", 0, "short", 1, 23, 0.97, 0.92),   # us (only the legs and shirt ever render)
    "R10": ("red", 2, "curly", 0, 10, 1.0, 1.0),     # the star
    "R4":  ("red", 1, "buzz", 0, 4, 1.03, 1.05),     # captain (beard)
    "R7":  ("red", 3, "quiff", 3, 7, 1.0, 0.97),
    "R6":  ("red", 0, "short", 0, 6, 0.99, 1.0),
    "B5":  ("blu", 0, "bald", 2, 5, 1.22, 1.38),     # the villain: about 30, a head taller, twice as wide
    "B3":  ("blu", 1, "short", 1, 3, 1.02, 1.03),
    "B8":  ("blu", 2, "quiff", 0, 8, 0.99, 0.98),
    "GK":  ("gk", 3, "short", 1, 1, 1.08, 1.05),
    "REF": ("ref", 0, "buzz", 2, "", 1.0, 1.02),
    "FO":  ("ref", 3, "short", 1, "", 1.0, 1.0),     # fourth official with the board
    "MGR": ("mgr", 0, "short", 2, "", 1.02, 1.12),
    "S1":  ("bib", 1, "short", 0, 14, 1.0, 0.98),
    "S2":  ("bib", 3, "curly", 1, 17, 1.0, 1.0),
    "S3":  ("bib", 2, "buzz", 0, 21, 1.0, 1.0),
    "PH1": ("staff", 0, "short", 1, "", 1.0, 1.0),
    "PH2": ("staff", 2, "short", 0, "", 0.98, 1.0),
    "ST1": ("staff", 1, "buzz", 0, "", 1.0, 1.0),
    "ST2": ("staff", 3, "short", 3, "", 1.0, 1.0),
}
TOON = {n: make_toon(n, *c) for n, c in CAST.items()}
OB = bpy.data.objects
for n in ("MGR", "PH1", "PH2", "ST1", "ST2"):                 # long sleeves and trousers (suit / tracksuits)
    K = KITS[CAST[n][0]]
    for sd in "LR":
        for part, m in (("_ua", K["shirt"]), ("_fa", K["shirt"]), ("_th", K["shorts"])):
            OB[n + part + sd].data.materials[0] = m
def descendants(o):
    out = []
    for c in o.children: out.append(c); out += descendants(c)
    return out
PARTS = {n: [o for o in descendants(R["root"]) if o.type in ("MESH", "FONT")] for n, R in TOON.items()}
tick("toons built")

# the villain: own skin (he goes red in the face), grey stubble, black headband
B5SKIN = clay("b5skin", (0.93, 0.7, 0.55))
for o in PARTS["B5"]:
    if o.type == "MESH" and o.data.materials and o.data.materials[0] == SKINS[0]: o.data.materials[0] = B5SKIN
hc5 = OB["B5_hc"]; hair_cap("B5_beard", "beard", HAIRS[2], hc5)
bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=False, segments=28, radius1=0.168, radius2=0.162, depth=0.05)
band = obj_from_bm("B5_band", bm, clay("band", (0.02, 0.02, 0.025), 0.5), hc5); band.location = (0, 0, 0.055)
band.modifiers.new("solid", "SOLIDIFY").thickness = 0.012
# the manager's suit front: white shirt in the V of the jacket, lapels, a club-red tie
tm = OB["MGR_torso"]; SHIRTW = clay("mgr_shirt", (0.95, 0.95, 0.97)); TIE = clay("mgr_tie", (0.62, 0.04, 0.05), 0.5)
LAPEL = clay("mgr_lapel", (0.05, 0.062, 0.11), 0.45)
rbox("MGR_vee", (0.13, 0.012, 0.17), SHIRTW, tm, (0, 0.136, 0.405))
for sd, sx in (("L", -1), ("R", 1)):
    lp_ = rbox("MGR_lapel" + sd, (0.045, 0.012, 0.21), LAPEL, tm, (0.062 * sx, 0.142, 0.39))
    lp_.rotation_mode = "XYZ"; lp_.rotation_euler = (0, math.radians(-18 * sx), 0)
rbox("MGR_tie", (0.042, 0.012, 0.19), TIE, tm, (0, 0.146, 0.37))
rbox("MGR_knot", (0.05, 0.016, 0.035), TIE, tm, (0, 0.148, 0.47))
for b_ in (0.22, 0.14): rbox("MGR_btn%d" % int(b_ * 100), (0.022, 0.01, 0.022), clay("mgr_btn", (0.02, 0.02, 0.025)), tm, (0, 0.14, b_))
# #10's neck brace and leg splint (on from the stretcher scene)
WHITE_M = clay("white_med", (0.92, 0.93, 0.95), 0.6)
bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=20, radius1=0.1, radius2=0.095, depth=0.13)
brace = obj_from_bm("R10_brace", bm, WHITE_M, OB["R10_neck"]); brace.location = (0, 0, 0.06)
splint = rbox("R10_splint", (0.16, 0.16, 0.44), clay("splint", (0.2, 0.45, 0.85), 0.6), OB["R10_knR"], (0, 0, -0.2))
for nm in ("B5_band", "B5_beard", "MGR_vee", "MGR_lapelL", "MGR_lapelR", "MGR_tie", "MGR_knot", "MGR_btn22", "MGR_btn14"):
    PARTS[nm[:nm.index("_")]].append(OB[nm])
# physio bags, the ref's yellow card, the fourth official's board
BAGM = clay("bag", (0.05, 0.3, 0.12), 0.6)
for n in ("PH1", "PH2"):
    b = rbox(n + "_bag", (0.3, 0.16, 0.2), BAGM, OB[n + "_elL"], (0, 0, -0.38))
CARD = rbox("card", (0.08, 0.012, 0.11), mat("cardm", (1.0, 0.85, 0.05), 0.4, 0.6), OB["REF_elR"], (0, 0.03, -0.36))
board = empty("board", OB["FO_torso"], (0, 0.18, 0.98))
rbox("board_panel", (0.66, 0.06, 0.4), clay("boardm", (0.05, 0.05, 0.06), 0.4), board)
LEDR = mat("led_r", (1.0, 0.08, 0.04), 0.4, 7.0); LEDG = mat("led_g", (0.1, 1.0, 0.2), 0.4, 7.0)
for side, (y, rz) in (("f", (0.036, math.radians(180))), ("b", (-0.036, 0.0))):
    sx = -1 if side == "f" else 1
    number("board10" + side, "10", 0.24, LEDR, board, (0.15 * sx, y, 0), (math.radians(90), 0, rz))
    number("board23" + side, "23", 0.24, LEDG, board, (-0.15 * sx, y, 0), (math.radians(90), 0, rz))
PARTS["FO"] += [o for o in descendants(board)]
# the stretcher
stretch = empty("stretcher")
STRM = clay("stretch", (0.95, 0.45, 0.08), 0.7)
rbox("stretch_bed", (0.56, 1.95, 0.05), STRM, stretch)
for sx in (-1, 1): rbox(f"stretch_pole{sx}", (0.04, 2.35, 0.045), clay("pole", (0.75, 0.76, 0.8), 0.3), stretch, (0.3 * sx, 0, -0.01))
STRETCH_PARTS = descendants(stretch)

# ---------------------------------------------------------------- the dugout (ad boards removed in front of it)
for o in list(bpy.data.objects):
    if o.name.startswith("ad") and o.type == "MESH" and len(o.data.vertices) == 4:
        vs = [o.matrix_world @ v.co for v in o.data.vertices]; cx = sum(v.x for v in vs) / 4; cy = sum(v.y for v in vs) / 4
        if cx < -1 and 42 < cy < 60: bpy.data.objects.remove(o)
DUGM = clay("dug", (0.1, 0.11, 0.14), 0.6); ROOFM = clay("dugroof", (0.16, 0.2, 0.26), 0.2); SEATM = clay("seat", (0.62, 0.05, 0.05), 0.5)
box("dug_floor", (-3.5, 51, 0.03), (2.5, 11.2, 0.06), DUGM)
box("dug_back", (-4.7, 51, 1.25), (0.14, 11.2, 2.5), DUGM)
box("dug_roof", (-3.6, 51, 2.5), (2.4, 11.2, 0.1), ROOFM, (0, math.radians(-6), 0))
for y in (45.4, 56.6): box("dug_side", (-3.6, y, 1.25), (2.3, 0.1, 2.5), ROOFM)
for k in range(9):
    y = 46.4 + k * 1.15
    rbox(f"dug_seat{k}", (0.44, 0.48, 0.08), SEATM, None, (-3.68, y, 0.46))
    rbox(f"dug_sback{k}", (0.08, 0.48, 0.6), SEATM, None, (-3.92, y, 0.8))
    box(f"dug_leg{k}", (-3.68, y, 0.22), (0.08, 0.08, 0.44), DUGM)

# ---------------------------------------------------------------- ball
ball_m = bpy.data.materials.new("tball"); ball_m.use_nodes = True
bn = ball_m.node_tree; bv = bn.nodes.new("ShaderNodeTexVoronoi"); bv.inputs["Scale"].default_value = 4
br = bn.nodes.new("ShaderNodeValToRGB"); br.color_ramp.elements[0].position = 0.38; br.color_ramp.elements[0].color = (0.02, 0.02, 0.02, 1)
br.color_ramp.elements[1].position = 0.42; br.color_ramp.elements[1].color = (0.95, 0.95, 0.95, 1)
bn.links.new(bv.outputs["Distance"], br.inputs["Fac"]); bn.links.new(br.outputs["Color"], bn.nodes["Principled BSDF"].inputs["Base Color"])
ball = sphere("ball", 0.12, ball_m, seg=32); ball.rotation_mode = "QUATERNION"

# ---------------------------------------------------------------- helpers
T = lambda f: (f - 1) / FPS
SEND = 29.0; NF = int(SEND * FPS) + 2; frames = list(range(1, NF + 1))
def interp(keys, t):
    if t <= keys[0][0]: return Vector(keys[0][1])
    for (t0, p0), (t1, p1) in zip(keys, keys[1:]):
        if t <= t1: return Vector(p0).lerp(Vector(p1), (t - t0) / (t1 - t0)) if t1 > t0 else Vector(p1)
    return Vector(keys[-1][1])
def curve(keys, t):
    if t <= keys[0][0]: return keys[0][1]
    for (t0, v0), (t1, v1) in zip(keys, keys[1:]):
        if t <= t1:
            u = (t - t0) / (t1 - t0) if t1 > t0 else 1; u = u * u * (3 - 2 * u); return v0 + (v1 - v0) * u
    return keys[-1][1]
def angdiff(a, b): return (a - b + math.pi) % (2 * math.pi) - math.pi
def heading_to(a, b): d = b - a; return math.atan2(-d.x, d.y)
def hd(f): return math.atan2(-f.x, f.y)
def bump(t, t0, t1): return math.sin(math.pi * (t - t0) / (t1 - t0)) if t0 < t < t1 else 0.0
def ss(x): x = max(0.0, min(1.0, x)); return x * x * (3 - 2 * x)
def window(t, t0, t1, ramp=0.1): return ss(min((t - t0) / ramp, (t1 - t) / ramp)) if t0 < t < t1 else 0.0
def inn(t, a, b): return a <= t < b
EPS = 0.001
def cut(keys_by_scene):
    """join per-scene key lists with instant jumps at the scene starts"""
    out = []
    for ks in keys_by_scene:
        if out and ks[0][0] > out[-1][0]: out.append((ks[0][0] - EPS, out[-1][1]))
        out += ks
    return out

# scenes (story seconds)
BENCH, HAND, FIRST, BODY1, BODY2, RUN = (3.0, 12.0), (12.0, 16.0), (16.0, 19.0), (19.0, 20.9), (20.9, 24.2), (24.2, 29.1)
CUTS = (12.0, 16.0, 19.0, 20.9, 24.2)
TA, TLAND = 4.0, 4.35            # #5's studs through #10's leg, #10 hits the turf
SEAT_X, STAND_X = -3.6, -3.3

# ---------------------------------------------------------------- the stretcher's path (centre) in the handover
SPATH_HAND = [(12.0, (0.6, 54.6)), (12.55, (0.6, 50.6)), (14.75, (0.6, 50.6)), (15.6, (0.6, 46.5)), (16.0, (0.6, 44.8))]

# ---------------------------------------------------------------- movement (x, y keys)
PATHS = {
    "R23": cut([[(0, (SEAT_X, 51.0)), (5.25, (SEAT_X, 51.0)), (5.55, (STAND_X, 51.0))],
                [(12.0, (-0.55, 51.0)), (15.15, (-0.55, 51.0)), (16.0, (1.3, 51.1))],
                [(16.0, (3.2, 62.0)), (16.5, (3.2, 62.0)), (16.75, (3.35, 62.15))],
                [(19.0, (22.0, 74.0))],
                [(20.9, (26.0, 80.0)), (23.3, (26.0, 80.0)), (23.85, (26.0, 80.6))],
                [(24.2, (36.4, 67.0)), (24.55, (36.4, 67.1)), (25.0, (36.35, 70.2)), (25.75, (36.1, 76.6)), (26.4, (35.95, 79.75)),
                 (27.2, (35.8, 83.5)), (28.0, (35.7, 87.3)), (28.8, (35.6, 91.1)), (29.1, (35.58, 92.5))]]),
    "R10": cut([[(0, (4.9, 49.6)), (3.0, (4.9, 49.6)), (3.45, (6.3, 52.4)), (3.75, (6.75, 54.6)), (TA, (7.05, 56.0)), (TLAND, (7.2, 57.1)), (12.0, (7.2, 57.1))]]),
    "B5":  cut([[(0, (7.9, 50.4)), (3.0, (7.9, 50.4)), (3.7, (7.05, 54.2)), (3.75, (7.03, 54.5)), (TA, (7.05, 55.55)), (4.2, (7.1, 56.1)), (4.7, (7.3, 56.4)),
                 (5.2, (8.3, 56.5)), (5.8, (10.4, 55.9)), (6.8, (10.4, 55.9)), (8.0, (12.0, 54.8)), (12.0, (13.8, 53.6))],
                [(16.0, (7.8, 66.5)), (17.0, (6.0, 64.2)), (18.0, (3.95, 63.15)), (19.0, (1.2, 64.6))],
                [(19.0, (19.9, 74.9)), (19.35, (21.45, 74.25)), (19.5, (21.2, 74.5)), (20.0, (19.7, 75.8)), (20.9, (18.0, 77.3))],
                [(20.9, (26.05, 79.35)), (21.3, (26.05, 79.5)), (22.0, (26.05, 80.1)), (23.0, (26.05, 80.1)), (24.2, (24.2, 78.8))],
                [(24.2, (35.3, 66.3)), (25.0, (35.6, 69.0)), (25.75, (35.85, 73.8)), (26.4, (35.75, 77.3)), (27.2, (35.55, 81.6)),
                 (28.0, (35.3, 86.0)), (28.8, (35.05, 90.3)), (29.1, (35.0, 91.8))]]),
    "R7":  cut([[(0, (10.6, 58.2)), (3.0, (10.6, 58.2)), (4.6, (9.3, 60.4)), (6.5, (9.7, 62.4)), (12.0, (9.7, 62.4))],
                [(16.0, (9.6, 68.4))],
                [(19.0, (19.3, 70.8))],
                [(24.2, (44.0, 66.0)), (28.8, (44.6, 85.0)), (29.1, (44.6, 86.0))]]),
    "R4":  cut([[(0, (4.2, 58.4)), (3.0, (4.2, 58.4)), (4.4, (5.9, 57.9)), (6.2, (5.9, 57.9)), (7.0, (6.4, 57.6)), (12.0, (6.4, 57.6))],
                [(20.9, (29.5, 83.0)), (22.6, (27.6, 81.9)), (23.1, (26.45, 81.35)), (23.85, (26.45, 81.55))],
                [(24.2, (31.6, 63.6)), (24.6, (31.6, 63.7)), (28.8, (32.6, 70.5)), (29.1, (32.6, 71.0))]]),
    "R6":  cut([[(0, (14.5, 61.0)), (3.0, (14.5, 61.0)), (6.0, (16.2, 61.2)), (12.0, (16.2, 61.2))],
                [(16.0, (10.0, 58.5)), (19.0, (9.0, 61.0))],
                [(24.2, (27.0, 70.0)), (28.8, (30.5, 84.0)), (29.1, (30.6, 85.0))]]),
    "B3":  cut([[(0, (6.3, 55.4)), (3.75, (6.3, 55.4)), (4.8, (8.9, 60.0)), (6.5, (12.8, 64.6)), (12.0, (12.8, 64.6))],
                [(16.0, (13.0, 70.0)), (19.0, (11.5, 69.0))],
                [(24.2, (40.0, 70.5)), (28.8, (39.0, 84.5)), (29.1, (39.0, 85.4))]]),
    "B8":  cut([[(0, (7.4, 52.9)), (3.4, (7.2, 52.7)), (5.0, (9.9, 56.3)), (6.8, (15.6, 57.0)), (12.0, (15.6, 57.0))],
                [(19.0, (27.0, 79.0)), (20.9, (26.0, 78.0))]]),
    "GK":  cut([[(0, (34.0, 104.0)), (24.2, (34.0, 104.0)), (26.5, (34.2, 102.6)), (28.0, (34.8, 100.0)), (28.8, (34.85, 99.55)), (29.1, (34.85, 99.5))]]),
    "REF": cut([[(0, (11.5, 51.6)), (3.0, (11.5, 51.6)), (4.7, (9.6, 53.4)), (5.6, (9.9, 54.1)), (7.2, (9.9, 54.1)), (8.4, (10.6, 53.8)), (12.0, (10.6, 53.8))],
                [(19.0, (23.6, 69.6)), (19.8, (23.7, 72.4)), (20.6, (23.5, 75.6)), (20.9, (23.4, 76.8))]]),
    "FO":  cut([[(0, (1.7, 52.3)), (16.0, (1.7, 52.3))]]),
    "MGR": cut([[(0, (-1.1, 49.3)), (12.0, (-1.1, 49.3))]]),
    "S1":  cut([[(0, (SEAT_X, 49.85)), (5.1, (SEAT_X, 49.85)), (5.4, (STAND_X, 49.85)), (12.0, (STAND_X, 49.85))]]),
    "S2":  cut([[(0, (SEAT_X, 52.15)), (5.0, (SEAT_X, 52.15)), (5.3, (STAND_X, 52.15)), (6.2, (STAND_X, 52.2)), (6.8, (-1.7, 53.2)), (12.0, (-1.7, 53.2))]]),
    "S3":  cut([[(0, (SEAT_X, 53.3)), (5.05, (SEAT_X, 53.3)), (5.35, (STAND_X, 53.3)), (6.3, (STAND_X, 53.35)), (6.9, (-1.5, 54.0)), (12.0, (-1.5, 54.0))]]),
    "PH1": cut([[(0, (-2.2, 48.4)), (5.0, (-2.2, 48.4)), (6.3, (6.3, 56.7)), (12.0, (6.3, 56.7))]]),
    "PH2": cut([[(0, (-2.5, 47.6)), (5.1, (-2.5, 47.6)), (6.5, (7.75, 57.7)), (12.0, (7.75, 57.7))]]),
    "ST1": cut([[(0, (-2.3, 47.2)), (5.5, (-2.3, 47.2)), (7.6, (5.6, 56.2)), (12.0, (5.6, 56.2))],
                [(12.0, (SPATH_HAND[0][1][0], SPATH_HAND[0][1][1] - 1.2))] + [(t, (x, y - 1.2)) for t, (x, y) in SPATH_HAND[1:]]]),
    "ST2": cut([[(0, (-2.3, 45.4)), (5.5, (-2.3, 45.4)), (7.6, (4.4, 54.85)), (12.0, (4.4, 54.85))],
                [(12.0, (SPATH_HAND[0][1][0], SPATH_HAND[0][1][1] + 1.2))] + [(t, (x, y + 1.2)) for t, (x, y) in SPATH_HAND[1:]]]),
}
ACTIVE = {   # when each toon is on screen (story seconds); hidden otherwise
    "R23": [(0, 19.38), (20.9, 21.32), (23.85, 29.1)], "R10": [(0, 16.0)], "R4": [(0, 12.0), (20.9, 29.1)],
    "R7": [(0, 12.0), (16.0, 20.9), (24.2, 29.1)], "R6": [(0, 12.0), (16.0, 19.0), (24.2, 29.1)],
    "B5": [(0, 12.0), (16.0, 29.1)], "B3": [(0, 12.0), (16.0, 19.0), (24.2, 29.1)], "B8": [(0, 12.0), (19.0, 20.9)],
    "GK": [(24.2, 29.1)], "REF": [(0, 12.0), (19.0, 20.9)], "FO": [(12.0, 16.0)], "MGR": [(0, 12.0)],
    "S1": [(0, 12.0)], "S2": [(0, 12.0)], "S3": [(0, 12.0)], "PH1": [(0, 12.0)], "PH2": [(0, 12.0)],
    "ST1": [(0, 16.0)], "ST2": [(0, 16.0)],
}
def active(n, t): return any(a <= t < b for a, b in ACTIVE[n])
PP = {n: [interp(k, T(f)).to_2d() for f in frames] for n, k in PATHS.items()}
# the stretcher follows its two bearers; #10 lies on it in the handover
SC = [(PP["ST1"][i] + PP["ST2"][i]) / 2 for i in range(len(frames))]
SDIR = [(PP["ST1"][i] - PP["ST2"][i]).normalized() if (PP["ST1"][i] - PP["ST2"][i]).length > 0.1 else Vector((0, -1)) for i in range(len(frames))]
for i, f in enumerate(frames):
    if T(f) >= HAND[0]: PP["R10"][i] = SC[i] + SDIR[i] * 0.85          # his feet at the front end (head nearest us)

# ---------------------------------------------------------------- the ball
def ball_at(t, i):
    p = None; z = 0.12
    if t < TA - 0.02:                                                       # #10 dribbling
        r = PP["R10"][i]; r0 = PP["R10"][max(0, i - 3)]; d = (r - r0); d = d.normalized() if d.length > 1e-4 else Vector((0.3, 1)).normalized()
        p = r + d * 0.65
    elif t < HAND[0]:
        p = interp([(TA - 0.02, (7.4, 56.6)), (5.0, (8.9, 60.2)), (12.0, (8.9, 60.2))], t)
    elif t < FIRST[0]: p = Vector((-30, 0)); z = -5                         # not in the handover
    elif t < BODY1[0]:                                                      # the pass in, off the shin, out for a throw
        if t < 16.15: p = Vector((9.35, 68.1))
        elif t < 16.75: p = Vector((9.35, 68.1)).lerp(Vector((3.62, 62.42)), (t - 16.15) / 0.6)
        else:
            u = min(1, (t - 16.75) / 0.95); u = 1 - (1 - u) ** 1.7
            p = Vector((3.62, 62.42)).lerp(Vector((-1.8, 66.4)), u); z = 0.12 + 0.28 * bump(t, 16.75, 17.12)
    elif t < BODY2[0]:
        p = interp([(19.0, (19.62, 71.18)), (19.2, (21.68, 73.62)), (19.4, (21.4, 74.0)), (20.0, (19.24, 76.19)), (20.9, (17.54, 77.69))], t)
    elif t < RUN[0]:
        p = interp([(20.9, (26.0, 80.55)), (21.3, (26.0, 80.55)), (22.0, (24.7, 81.6)), (24.2, (24.7, 81.6))], t)
    else:
        if t < 24.48: p = Vector((31.85, 63.95))
        elif t < 25.3:                                                      # #4 clips it over the top
            u = (t - 24.48) / (25.3 - 24.48); p = Vector((31.85, 63.95)).lerp(Vector((36.25, 76.6)), u); z = 0.12 + 4.6 * 4 * u * (1 - u)
        elif t < 25.75:
            u = (t - 25.3) / 0.45; p = Vector((36.25, 76.6)).lerp(Vector((36.1, 77.9)), u); z = 0.12 + 0.45 * math.sin(math.pi * u)
        else:                                                               # running with it, a touch every 0.6 s
            ph = ((t - 25.75) / 0.6 + 0.35) % 1.0
            p = PP["R23"][i] + Vector((-0.05, 1.3 - 0.7 * math.cos(math.pi * ph) ** 2))
    return Vector((p.x, p.y, z))
BP = [ball_at(T(f), i) for i, f in enumerate(frames)]

# ---------------------------------------------------------------- poses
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
FOLDED = [((0.55, 0.35, 0), (1.95, 0, 0)), ((0.55, -0.35, 0), (1.95, 0, 0))]
PALMS = lambda u: [((0.7 * u, 0.9 * u, 0), (0.9 * u, 0, 0)), ((0.7 * u, -0.9 * u, 0), (0.9 * u, 0, 0))]
SIT = dict(lean=6, roll=0, hipz=0.5, torx=0.05, torz=0, legs=[(1.5, -1.45), (1.5, -1.5)], ankles=[0.0, 0.0],
           arms=[((0.6, 0.15, 0), (0.7, 0, 0)), ((0.6, -0.15, 0), (0.7, 0, 0))])
CROUCH = dict(lean=22, roll=0, hipz=0.5, torx=0.15, torz=0, legs=[(1.3, -2.3), (0.2, -1.7)], ankles=[0.5, 0.6],
              arms=[((0.9, 0.2, 0), (0.6, 0, 0)), ((0.9, -0.2, 0), (0.6, 0, 0))])
SLIDE = dict(lean=-66, roll=-24, hipz=0.84, torx=0.25, torz=-0.2, legs=[(0.55, -1.5), (0.18, -0.05)], ankles=[0.3, -0.35],
             arms=[((-0.4, 0.95, 0), (0.5, 0, 0)), ((0.4, -0.5, 0), (0.4, 0, 0))])
SCYTHE = dict(legs=[(0.75, -0.08), (0.12, -0.05)], ankles=[-0.3, -0.35])
LIE_BACK = dict(lean=-88, roll=0, hipz=0.88, torx=0.0, torz=0, legs=[(0.05, -0.1), (0.1, -0.2)], ankles=[0.3, 0.3],
                arms=[((0.25, 0.25, 0), (0.3, 0, 0)), ((0.25, -0.25, 0), (0.3, 0, 0))])
GK_SET = dict(legs=[(0.45, -0.75), (0.45, -0.75)], ankles=[0.3, 0.3], lean=14, hipz=0.78,
              arms=[((0.6, 0.6, 0), (0.5, 0, 0)), ((0.6, -0.6, 0), (0.5, 0, 0))])

TALK = {"S2": [(6.2, 7.0)], "MGR": [(8.6, 9.8), (11.0, 12.0)], "R10": [(12.3, 13.8), (13.9, 15.3)], "B5": [(17.2, 19.0), (22.3, 23.1)],
        "REF": [(20.1, 20.9)], "R4": [(4.6, 6.0), (23.3, 24.2)], "S3": [(6.4, 7.4)]}
EXPR = {n: [(0, 0.3)] for n in TOON}
EXPR["B5"] = [(0, 0.3), (16.0, 0.55), (22.0, 0.75), (24.2, 1.0)]
EXPR["R10"] = [(0, 0.4), (TA, -1.0)]
EXPR["MGR"] = [(0, -0.5), (8.5, 0.1)]
EXPR["S2"] = [(0, -0.4), (6.0, 0.8)]
EXPR["R4"] = [(0, 0.6), (20.9, 0.35)]
EXPR["GK"] = [(0, -0.3)]

def face_target(n, t, i):
    """2D point the character looks at (None = the ball)"""
    us = PP["R23"][i]
    if n == "MGR": return PP["R10"][i] if t < 8.45 else us
    if n in ("S1", "S2", "S3"): return PP["REF"][i] if 6.0 < t < 8.4 else PP["R10"][i]
    if n == "R4" and t < 12: return us if 4.4 < t < 6.4 else PP["R10"][i]
    if n == "R4" and t >= 20.9 and t < 24.2: return us
    if n == "B5" and inn(t, 5.6, 6.9): return PP["REF"][i]
    if n == "B5" and inn(t, 17.0, 19.0): return us
    if n == "B5" and inn(t, 21.9, 23.1): return Vector((26.0, 81.0))
    if n == "REF" and t < 12: return PP["B5"][i]
    if n in ("PH1", "PH2", "B3", "B8") and t < 12: return PP["R10"][i]
    if n == "FO": return Vector((20, 51))
    if n == "GK": return us
    if n == "R7" and inn(t, 16.0, 16.2): return us
    if n == "R7" and inn(t, 19.0, 19.2): return us
    if n == "R4" and t >= 24.2: return us if t < 24.48 else Vector((36, 80))
    return None

tick("plans")
for n, R in TOON.items():
    path = PP[n]; prev = path[0]; ph = random.uniform(0, 6.28); heading = None; spd = 0.0; hs = 0.0
    blink_t = random.uniform(0.5, 3)
    for i, f in enumerate(frames):
        t = T(f); p = path[i]; v = p - prev; step = v.length; prev = p
        if step > 1.5: v = Vector((0, 0)); step = 0.0; spd = 0.0; heading = None   # cut: teleported
        spd += (step * FPS - spd) * 0.3
        ft = face_target(n, t, i); tgt = ft if ft is not None else BP[i].to_2d()
        want = math.atan2(-v.x, v.y) if spd > 0.9 else heading_to(p, tgt)
        if n == "B5" and inn(t, 3.7, 4.25): want = hd(Vector((0.03, 1)))            # the slide, straight through
        if n == "R10" and t < HAND[0] and inn(t, TA - 0.02, 12.0): want = hd(Vector((0.1, 1)))
        if n == "R10" and t >= HAND[0]: want = hd(SDIR[i])
        if n in ("ST1", "ST2") and t >= HAND[0]: want = hd(SDIR[i]) if spd > 0.3 or t < 12.6 else hd(SDIR[i])
        if n in ("S1", "S2", "S3", "R23") and t < 5.5: want = -math.pi / 2           # sat on the bench, facing the pitch
        if n == "R23" and inn(t, 8.4, 12.0): want = heading_to(p, PP["MGR"][i]) * 0.5 + (-math.pi / 2) * 0.5
        if n == "R23" and inn(t, 12.0, 15.15): want = -math.pi / 2 + 0.25
        if n == "R23" and inn(t, 15.15, 16.0): want = -math.pi / 2
        if n == "R23" and inn(t, 16.0, 19.0): want = heading_to(Vector((3.2, 62.0)), Vector((9.6, 68.4)))
        if n == "R23" and inn(t, 19.0, 19.4): want = heading_to(p, PP["R7"][i])
        if n == "R23" and inn(t, 20.9, 21.4): want = 0.0
        if n == "R23" and inn(t, 23.85, 24.2): want = heading_to(p, PP["R4"][i])
        if n == "R23" and inn(t, 24.2, 24.5): want = heading_to(p, PP["R4"][i])
        if n == "B5" and inn(t, 20.9, 23.1): want = 0.0
        if n == "MGR" and t < 8.4: want = -math.pi / 2
        heading = want if heading is None else heading + angdiff(want, heading) * (0.3 if spd > 0.9 else 0.18)
        if n == "R10" and t >= HAND[0]: heading = want
        if (n == "B5" and inn(t, 3.7, 4.25)) or (n == "R10" and inn(t, TA - 0.02, 5.0)): heading = want
        fwdv = Vector((-math.sin(heading), math.cos(heading)))
        back = step > 1e-6 and v.dot(fwdv) < -0.3 * step
        cyc = 1.4 + 0.3 * spd; ph += step / cyc * 2 * math.pi
        amp = min(1.0, spd / 6.5)
        pose = run_pose(ph, amp, back) if spd > 0.4 else blend(REST_POSE(), run_pose(ph, amp), spd / 0.4)
        jz = 0.0; up = 0.0; bl_force = None; mo_force = None
        # ---------------- per-character performances
        if n in ("S1", "S2", "S3", "R23") and t < 6.0:
            st = {"S1": 5.1, "S2": 5.0, "S3": 5.05, "R23": 5.25}[n]
            pose = blend(pose, SIT, 1 - ss((t - st) / 0.3))
        if n in ("S2", "S3") and inn(t, 6.3, 8.6):                                    # going mad at the ref
            u = window(t, 6.3, 8.6, 0.25); w = 0.35 * math.sin(t * 8 + (0 if n == "S2" else 1.3))
            pose["arms"] = [((2.3 + w, 0.75, 0), (0.5, 0, 0)), ((2.3 - w, -0.75, 0), (0.5, 0, 0))] if u > 0.5 else pose["arms"]
        if n == "S1" and inn(t, 6.0, 12.0): pose = blend(pose, dict(arms=HANDS_HEAD), ss((t - 6.0) / 0.4))
        if n == "MGR":
            pose["arms"] = FOLDED
            if inn(t, 8.7, 9.9): pose["arms"] = [FOLDED[0], ((1.45, -0.1, 0), (0.05, 0, 0))]       # "Twenty-three."
        if n == "R10" and t < HAND[0]:
            if TA - 0.02 < t < TLAND:                                                  # wiped out: flips over
                u = (t - TA) / (TLAND - TA)
                pose = blend(pose, dict(lean=20 + 95 * ss(u * 1.3), roll=35 * math.sin(math.pi * u), hipz=0.9,
                                        legs=[(-0.6, -1.4), (0.6, -0.3)], ankles=[0.4, 0.2],
                                        arms=[((2.2, 0.9, 0), (0.4, 0, 0)), ((1.6, -1.1, 0), (0.4, 0, 0))]), ss((t - TA + 0.02) / 0.06))
                jz = 0.5 * bump(t, TA, TLAND + 0.04)
            if t >= TLAND:                                                             # and doesn't move
                pose = blend(pose, dict(LIE_BACK, legs=[(0.4, -0.9), (0.1, -0.2)], arms=[((1.6, 0.9, 0), (0.3, 0, 0)), ((0.3, -0.5, 0), (0.2, 0, 0))]),
                             ss((t - TLAND) / 0.12)); jz = 0.14; bl_force = 0.25; up = -0.4
        if n == "R10" and t >= HAND[0]:                                                # on the stretcher
            pose = dict(LIE_BACK, arms=[((0.2, 0.3, 0), (0.3, 0, 0)), ((0.2, -0.3, 0), (0.3, 0, 0))])
            if inn(t, 12.35, 14.75):                                                   # reaches back for our hand
                u = window(t, 12.35, 14.75, 0.2); pose["arms"][1] = ((0.2 + 2.1 * u, -0.3, 0), (0.3, 0, 0))
            jz = 0.0
        if n == "B5" and t < HAND[0]:
            if 3.68 < t < 4.5:                                                         # late, from behind, studs through the leg
                w = ss((t - 3.68) / 0.08) * (1 - ss((t - 4.2) / 0.3))
                pose = blend(pose, blend(SLIDE, SCYTHE, window(t, TA - 0.05, TA + 0.25, 0.05)), w)
            if 4.4 < t < 4.9:
                pose = blend(pose, dict(lean=25, hipz=0.75, legs=[(0.9, -1.6), (0.5, -1.2)]), window(t, 4.4, 4.9, 0.15))
            if inn(t, 6.1, 6.9): pose["arms"] = PALMS(window(t, 6.1, 6.9, 0.15))     # shrug
        if n == "B5" and inn(t, 19.25, 19.5):                                          # the shoulder (1)
            w = window(t, 19.25, 19.5, 0.08); pose = blend(pose, dict(lean=18, roll=-16, torz=0.4), w)
        if n == "B5" and inn(t, 20.95, 21.45):                                         # leaning in (2)
            w = window(t, 20.95, 21.45, 0.1); pose = blend(pose, dict(lean=22, torx=0.2, arms=[((1.2, 0.3, 0), (0.5, 0, 0)), ((1.2, -0.3, 0), (0.5, 0, 0))]), w)
        if n == "B5" and inn(t, 22.0, 23.1): up = -0.55; pose["arms"] = HIPS            # stood over us
        if n == "B5" and inn(t, 17.6, 18.8): up = -0.3
        if n == "B5" and t > 28.2:                                                     # reaching for our shirt
            u = ss((t - 28.2) / 0.4); pose["arms"][1] = ((1.5 * u + pose["arms"][1][0][0] * (1 - u), -0.25, 0), (0.15, 0, 0))
        if n == "B5" and t >= 24.2: mo_force = 2.3                                     # teeth bared
        if n == "B8" and inn(t, 3.25, 3.6): pose = blend(pose, dict(lean=20, legs=[(0.9, -0.6), (-0.2, -0.2)]), window(t, 3.25, 3.6, 0.1))
        if n == "R4" and t < 12:
            if inn(t, 4.5, 6.3):                                                       # waving at the bench for the medics
                w = 0.45 * math.sin(t * 9)
                pose["arms"] = [((2.7 + w, 0.5, 0), (0.3, 0, 0)), ((2.7 - w, -0.5, 0), (0.3, 0, 0))]
            if t > 7.0: pose = blend(pose, CROUCH, ss((t - 7.0) / 0.4))
        if n == "R4" and inn(t, 20.9, 23.25) and t > 22.95:                            # reaches down for our wrist
            u = ss((t - 22.95) / 0.2); pose = blend(pose, dict(lean=28, arms=[pose["arms"][0], ((1.3, -0.15, 0), (0.2, 0, 0))]), u)
        if n == "R4" and inn(t, 23.25, 23.85):                                         # hauls us up
            u = (t - 23.25) / 0.6; pose = blend(pose, dict(lean=28 - 24 * u, arms=[pose["arms"][0], ((1.3 + 0.5 * u, -0.15, 0), (0.2, 0, 0))]), 1)
        if n == "R4" and inn(t, 24.3, 24.62):                                          # clips it over the top
            u = (t - 24.3) / 0.32; pose["legs"][1] = (-0.6 + 2.0 * ss(u), -0.9 * (1 - ss(u)))
        if n == "R7" and inn(t, 4.6, 12.0): pose = blend(pose, dict(arms=HANDS_HEAD), ss((t - 4.6) / 0.4)); up = -0.2
        if n == "R7" and inn(t, 16.0, 16.3): u = (t - 16.0) / 0.3; pose["legs"][1] = (-0.4 + 1.2 * ss(u), -0.6 * (1 - ss(u)))
        if n == "R7" and inn(t, 18.9, 19.1): u = (t - 18.9) / 0.2; pose["legs"][1] = (-0.4 + 1.2 * ss(u), -0.6 * (1 - ss(u)))
        if n == "REF" and t < 12 and inn(t, 5.9, 6.95):                                # yellow
            pose["arms"][1] = ((3.0 * window(t, 5.9, 6.95, 0.15), -0.12, 0), (0.1, 0, 0))
        if n == "REF" and inn(t, 19.85, 20.9):                                         # play on
            w = 0.5 * math.sin((t - 19.85) * 7)
            pose["arms"] = [((1.4 + w, 0.25, 0), (0.1, 0, 0)), ((1.4 + w, -0.25, 0), (0.1, 0, 0))]
        if n == "FO": pose["arms"] = [((2.95, 0.22, 0), (0.35, 0, 0)), ((2.95, -0.22, 0), (0.35, 0, 0))]
        if n in ("PH1", "PH2") and t > 6.35: pose = blend(pose, CROUCH, ss((t - 6.35) / 0.3))
        if n in ("ST1", "ST2"):
            carry = [((0.45, 0.28, 0), (0.25, 0, 0)), ((0.45, -0.28, 0), (0.25, 0, 0))]
            if t < 7.6 or t >= HAND[0]: pose["arms"] = carry
            elif t < 12: pose = blend(pose, CROUCH, ss((t - 7.6) / 0.3))
        if n == "GK":
            if t > 27.6: pose = blend(pose, dict(GK_SET, roll=10, torz=-0.15), ss((t - 27.6) / 0.4))   # set, weight on his right
        # ---------------- apply
        bob = 0.05 * amp * abs(math.cos(ph)) if spd > 0.4 else 0
        R["root"].location = (p.x, p.y, bob + jz); R["root"].rotation_euler = (0, 0, heading)
        if n == "R10" and t >= HAND[0]:
            R["root"].location = (p.x, p.y, 0.99 + (0.0 if inn(t, 12.55, 14.95) else 0.02 * math.sin(t * 9)))
        R["body"].rotation_euler = (-math.radians(pose["lean"]), math.radians(pose["roll"]), 0)
        R["hips"].location = (0, 0, pose["hipz"]); R["hips"].rotation_euler = (0, 0, -0.5 * pose["torz"])
        R["torso"].rotation_euler = (pose["torx"] + 0.02 * math.sin(t * 1.7) * (1 - amp), 0, pose["torz"])
        for (hp, kn), (a, b) in zip(R["legs"], pose["legs"]): hp.rotation_euler = (a, 0, 0); kn.rotation_euler = (b, 0, 0)
        for ft_, a in zip(R["feet"], pose["ankles"]): ft_.rotation_mode = "XYZ"; ft_.rotation_euler = (a, 0, 0)
        for (sh, el), (a, b) in zip(R["arms"], pose["arms"]): sh.rotation_euler = a; el.rotation_euler = b
        look = max(-1.1, min(1.1, angdiff(heading_to(p, tgt), heading))); hs += (look - hs) * 0.25
        if n == "R10" and t >= HAND[0]: hs = -0.9 if inn(t, 12.3, 14.8) else 0.0; look = hs
        R["neck"].rotation_euler = (0, 0, 0.4 * hs); R["head"].rotation_euler = (up - 0.05, 0, 0.6 * hs)
        R["root"].keyframe_insert("location", frame=f); R["root"].keyframe_insert("rotation_euler", frame=f)
        for o in (R["body"], R["torso"], R["neck"], R["head"]) + tuple(x for pr in R["legs"] + R["arms"] for x in pr) + tuple(R["feet"]):
            o.keyframe_insert("rotation_euler", frame=f)
        R["hips"].keyframe_insert("location", frame=f); R["hips"].keyframe_insert("rotation_euler", frame=f)
        e = curve(EXPR[n], t); F = R["face"]
        F["browL"].rotation_euler = (0, math.radians(90) + 0.45 * e, 0); F["browR"].rotation_euler = (0, math.radians(90) - 0.45 * e, 0)
        F["browL"].keyframe_insert("rotation_euler", frame=f); F["browR"].keyframe_insert("rotation_euler", frame=f)
        bl = 1.0
        if bl_force is not None: bl = bl_force
        elif t > blink_t:
            if t < blink_t + 0.12: bl = 0.12
            else: blink_t = t + random.uniform(2.0, 4.0)
        for k_ in ("eyeL", "eyeR"): F[k_].scale = (1, 0.5, 1.3 * bl); F[k_].keyframe_insert("scale", frame=f)
        mo = 1.0
        if any(a <= t <= b for a, b in TALK.get(n, [])): mo = 1.0 + 2.6 * abs(math.sin(t * 13)) * (0.6 + 0.4 * abs(math.sin(t * 5.3)))
        if mo_force: mo = max(mo, mo_force)
        F["mouth"].scale = (mo, 1, 1); F["mouth"].keyframe_insert("scale", frame=f)
        if n == "B5":                                                                  # smirk: the mouth tilts
            sm = 0.35 if (inn(t, 5.8, 12.0) or inn(t, 16.0, 19.0) or inn(t, 21.9, 23.2)) else 0.0
            F["mouth"].rotation_euler = (sm, math.radians(90), 0); F["mouth"].keyframe_insert("rotation_euler", frame=f)
tick("animated")

# visibility (only key the changes)
def key_vis(objs, n_or_fn):
    state = None
    for f in frames:
        on = n_or_fn(T(f))
        if on != state:
            for o in objs:
                if f > 1: o.hide_render = not (state if state is not None else on); o.keyframe_insert("hide_render", frame=f - 1)
                o.hide_render = not on; o.keyframe_insert("hide_render", frame=f)
            state = on
for n in TOON:
    key_vis(PARTS[n], (lambda nn: lambda t: active(nn, t))(n))
key_vis([OB["R10_brace"], OB["R10_splint"]], lambda t: inn(t, HAND[0], 16.0))
key_vis([CARD], lambda t: inn(t, 5.85, 7.0))
key_vis([OB["PH1_bag"], OB["PH2_bag"]], lambda t: t < 7.0)
key_vis(STRETCH_PARTS, lambda t: inn(t, 5.5, 16.0))
key_vis([ball], lambda t: not inn(t, HAND[0], FIRST[0]))
# #23's own head and arms never render (the camera is in there; the POV arms are separate)
for o in PARTS["R23"]:
    nm = o.name[4:]
    if any(nm.startswith(k) for k in ("skull", "hair", "eye", "gl", "brow", "cheek", "ear", "nose", "mouth", "neckm", "collar", "slv", "ua", "fa", "hand", "nb", "nf")):
        o.hide_render = True
        if o.animation_data: o.animation_data_clear()
        o.hide_render = True

# in the hook (looking down at our own boots) the shirt would fill the frame
key_vis([OB["R23_shirt"], OB["R23_collar"], OB["R23_nf"]], lambda t: not inn(t, 15.0, 16.0) and any(x <= t < y for x, y in ACTIVE["R23"]))
# stretcher keys
for i, f in enumerate(frames):
    t = T(f); c = SC[i]; d = SDIR[i]
    z = 0.86
    if inn(t, 7.6, 12.0): z = 0.86 - 0.66 * ss((t - 7.6) / 0.4)
    stretch.location = (c.x, c.y, z); stretch.rotation_euler = (0, 0, hd(d))
    stretch.keyframe_insert("location", frame=f); stretch.keyframe_insert("rotation_euler", frame=f)
# ball keys
q = Quaternion()
for i, f in enumerate(frames):
    if i:
        d = BP[i] - BP[i - 1]
        if 1e-5 < d.length < 1.5: q = Quaternion(Vector((0.3, 0.2, 1.0)).normalized(), -d.length / 0.12) @ q
    ball.location = BP[i]; ball.rotation_quaternion = q
    ball.keyframe_insert("location", frame=f); ball.keyframe_insert("rotation_quaternion", frame=f)
# the villain goes red in the face in the chase
for f in frames:
    t = T(f); u = ss((t - 25.5) / 1.2) if t >= 24.2 else 0.0
    c = Vector((0.93, 0.7, 0.55)).lerp(Vector((0.95, 0.42, 0.33)), u)
    B5SKIN.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (*c, 1)
    B5SKIN.node_tree.nodes["Principled BSDF"].inputs["Base Color"].keyframe_insert("default_value", frame=f)
# crowd
for f in frames:
    t = T(f)
    rv = curve([(0, 0.6), (3.2, 0.7), (3.9, 0.95), (4.1, 0.2), (5.9, 0.2), (6.1, 0.9), (8.0, 0.6), (12.0, 0.6), (12.1, 1.0), (16.0, 1.0),
                (16.1, 0.6), (17.0, 0.85), (19.0, 0.7), (24.2, 0.6), (25.5, 0.95), (29, 1.0)], t)
    for ng, node in REACT_NODES:
        node.outputs[0].default_value = rv; node.outputs[0].keyframe_insert("default_value", frame=f)
    gl_ = curve([(0, 0.0), (12.0, 0.0), (12.05, 1.0), (16.0, 1.0), (16.05, 0.0), (24.2, 0.0), (25.4, 0.0), (26.5, 1.0)], t)
    for ng, node in GOAL_NODES:
        node.outputs[0].default_value = gl_; node.outputs[0].keyframe_insert("default_value", frame=f)

# ---------------------------------------------------------------- #23's eyes: the camera
cam_d = bpy.data.cameras.new("povcam"); cam_d.sensor_width = 36; cam_d.sensor_fit = "VERTICAL"; cam_d.lens = 20; cam_d.clip_start = 0.04
cam = link(bpy.data.objects.new("povcam", cam_d)); scn.camera = cam; cam.rotation_mode = "XYZ"
def headw(n): return TOON[n]["head"].matrix_world @ Vector((0, 0, HEAD_R))
def rootw(n): return TOON[n]["root"].matrix_world.translation.copy()
def bp3(): return ball.matrix_world.translation.copy()
BOARDW = lambda: OB["board"].matrix_world.translation.copy()
# (start, target, cut, lens, snappiness)
LOOKS = [(0.0, lambda: (headw("R10") + bp3()) / 2 + Vector((0, 0.6, -0.2)), 1, 38, 0.3),   # we zero in on #10
         (4.5, lambda: Vector((7.4, 57.5, 0.5)), 0, 34, 0.25),
         (5.05, lambda: headw("PH1") - Vector((0, 0, 0.3)), 0, 20, 0.35),
         (5.7, lambda: headw("REF") + Vector((0, 0, 0.2)), 0, 32, 0.3),
         (7.0, lambda: Vector((6.6, 57.0, 0.6)), 0, 20, 0.2),
         (8.05, lambda: headw("MGR") - Vector((0, 0, 0.12)), 0, 24, 0.25),
         (12.0, lambda: Vector((SC_now().x, SC_now().y, 1.0)), 1, 20, 0.35),
         (12.5, lambda: headw("R10") + Vector((-0.1, -0.15, -0.35)), 0, 20, 0.3),
         (14.8, lambda: rootw("R23") + Vector((0.65, 0.05, 0.0)), 0, 20, 0.3),
         (15.28, lambda: BOARDW() + Vector((0, 0, -0.15)), 0, 22, 0.35),
         (15.68, lambda: Vector((75.0, 50.0, 21.0)), 0, 18, 0.3),
         (16.0, lambda: headw("R7") - Vector((0, 0, 0.6)), 1, 20, 0.3),
         (16.42, lambda: bp3(), 0, 20, 0.35),
         (17.5, lambda: headw("B5") - Vector((0, 0, 0.1)), 0, 20, 0.3),
         (19.0, lambda: bp3().lerp(headw("R7"), 0.35), 1, 18, 0.35),
         (20.9, lambda: bp3() + Vector((0, 0.5, 0)), 1, 18, 0.35),
         (23.8, lambda: headw("R4"), 0, 18, 0.3),
         (24.2, lambda: (headw("R4") + bp3()) / 2, 1, 17, 0.4),
         (24.5, lambda: bp3() + Vector((0, 4.0, 0.3)), 0, 17, 0.35),
         (25.4, lambda: bp3() + Vector((0, 5.0, 1.0)), 0, 17, 0.3),
         (26.35, lambda: headw("B5") - Vector((0, 0, 0.1)), 0, 17, 0.6),
         (26.95, lambda: (bp3() + headw("GK")) / 2 + Vector((0, 0, 0.3)), 0, 18, 0.6),
         (27.3, lambda: (bp3() + headw("GK")) / 2 + Vector((0, 0, 0.3)), 0, 20, 0.3),
         (28.25, lambda: bp3() * Vector((1, 1, 0)) + Vector((0.15, 2.9, 0)), 0, 17, 0.25)]
SCI = {"i": 0}
def SC_now(): return SC[SCI["i"]]
def lens_at(t):
    k = max(j for j, L_ in enumerate(LOOKS) if L_[0] <= t)
    l1 = LOOKS[k][3]; l0 = LOOKS[k - 1][3] if k > 0 and not LOOKS[k][2] else l1
    return l0 + (l1 - l0) * ss((t - LOOKS[k][0]) / 0.5)
def falling(t):
    """explicit camera for the two knock-downs: returns (pos, yaw, pitch, roll) or None"""
    if inn(t, 19.38, 20.9):                         # (1) shouldered off it from the right: tips over to the left, ends up looking at the lights
        f0 = (Vector((19.3, 70.8)) - Vector((22.0, 74.0))).normalized(); left = Vector((-f0.y, f0.x)); y0 = hd(f0)
        u = ss((t - 19.38) / 0.45)
        p0 = Vector((22.0, 74.0, 1.5)) + f0.to_3d() * 0.1; p1 = Vector((22.0, 74.0, 0.3)) + left.to_3d() * 1.0
        pos = p0.lerp(p1, u) + Vector((0, 0, 0.12 * bump(t, 19.38, 19.7)))
        yaw = y0 + 0.6 * u; pitch = -0.3 + 1.1 * u; roll = 1.1 * u
        if t > 19.85:                                # the ref runs past, waving play on
            d = headw("REF") - pos; yaw2 = math.atan2(-d.x, d.y); pit2 = math.atan2(d.z, d.to_2d().length)
            w = ss((t - 19.85) / 0.35); yaw = yaw + angdiff(yaw2, yaw) * w; pitch = pitch + (pit2 - pitch) * w; roll = 1.1 - 0.5 * w
        return pos, yaw, pitch, roll
    if inn(t, 21.32, 23.85):                        # (2) leaned on: face-first into the turf, rolls over, #5 above, #4 hauls us up
        pos_g = Vector((26.0, 80.95, 0.34))
        if t < 21.62:
            u = ss((t - 21.32) / 0.3); pos = Vector((26.0, 80.15, 1.56)).lerp(pos_g + Vector((0, 0, 0.05)), u)
            return pos, 0.0, -0.75 - 0.6 * u, 0.15 * u
        if t < 21.95: return pos_g + Vector((0, 0, 0.05)), 0.0, -1.35, 0.15
        if t < 23.25:
            d = headw("B5") - pos_g; yaw_b = math.atan2(-d.x, d.y); pit_b = math.atan2(d.z, d.to_2d().length)
            if t > 22.95:
                d2 = headw("R4") - pos_g; w = ss((t - 22.95) / 0.3)
                yaw_b = yaw_b + angdiff(math.atan2(-d2.x, d2.y), yaw_b) * w; pit_b = pit_b + (math.atan2(d2.z, d2.to_2d().length) - pit_b) * w
            u = ss((t - 21.95) / 0.35)
            return pos_g, 0.0 + angdiff(yaw_b, 0.0) * u, -1.35 + (pit_b + 1.35) * u, 0.15 * (1 - u)
        u = ss((t - 23.25) / 0.6)
        pos = pos_g.lerp(Vector((26.0, 80.75, 1.56)), u)
        d = headw("R4") - pos; return pos, math.atan2(-d.x, d.y), math.atan2(d.z, d.to_2d().length), 0.0
    return None

yaw_s = pit_s = None; dist = 0.0; prevp = None; prev_k = -1; CUTF = set()
for i, f in enumerate(frames):
    t = T(f); scn.frame_set(f); SCI["i"] = i
    k = max(j for j, L_ in enumerate(LOOKS) if L_[0] <= t)
    tg = LOOKS[k][1](); is_cut = LOOKS[k][2]; kf = LOOKS[k][4]
    if k > 0 and not is_cut:
        u = ss((t - LOOKS[k][0]) / (0.4 if 15.0 < t < 16.0 else 0.8))   # unhurried head turns; tg = LOOKS[k - 1][1]().lerp(tg, u)
    hp = headw("R23"); fw0 = Vector((-math.sin(yaw_s or 0), math.cos(yaw_s or 0), 0))
    d = tg - hp; yaw = math.atan2(-d.x, d.y); pit = math.atan2(d.z, d.to_2d().length)
    snap = (is_cut and k != prev_k and prev_k >= 0) or any(abs(t - c) < 0.5 / FPS for c in CUTS)
    if yaw_s is None or snap: yaw_s, pit_s = yaw, pit; CUTF.add(f)
    prev_k = k
    kf *= 0.55                                                              # smoother follow, no whip pans
    yaw_s += angdiff(yaw, yaw_s) * kf; pit_s += (pit - pit_s) * kf
    p2 = PP["R23"][i]; step = 0 if prevp is None else (p2 - prevp).length; prevp = p2
    if step > 1.5: step = 0
    dist += step
    sprint = min(1, step * FPS / 4)
    bob = sprint * 0.02 * math.sin(dist / 1.25 * 2 * math.pi)
    nerves = 0.006 * math.sin(t * 23) * window(t, 8.5, 12.0, 0.3)                   # shaking
    breath = 0.004 * math.sin(t * 1.9) + nerves
    roll = sprint * 0.012 * math.sin(dist / 2.5 * 2 * math.pi)
    fw = Vector((-math.sin(yaw_s), math.cos(yaw_s), 0))
    pos = hp + fw * 0.1 + Vector((0, 0, -0.04 + bob))
    fl = falling(t)
    if fl:
        pos, y_, p_, roll = fl; yaw_s, pit_s = y_, p_
    cam.location = pos
    cam.rotation_euler = (math.pi / 2 + pit_s + bob * 0.3 + breath, roll, yaw_s)
    cam_d.lens = lens_at(t)
    cam.keyframe_insert("location", frame=f); cam.keyframe_insert("rotation_euler", frame=f); cam_d.keyframe_insert("lens", frame=f)
    if snap and f > 1:
        cam.keyframe_insert("location", frame=f - 0.3); cam.keyframe_insert("rotation_euler", frame=f - 0.3)
tick("camera")

# ---------------------------------------------------------------- toy POV arms (red sleeves) and the bib
RSK = SKINS[0]; SLV = KITS["red"]["shirt"]; TRIM = KITS["red"]["trim"]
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
bib = rbox("povbib", (0.34, 0.02, 0.28), KITS["bib"]["shirt"], cam, (0, -2, -0.5)); bib.rotation_mode = "XYZ"
REST_R, REST_L = ((0.32, -0.75, -0.1), (0, 0, 0)), ((-0.32, -0.75, -0.1), (0, 0, 0))
HOLD_R, HOLD_L = ((0.16, -0.34, -0.55), (1.15, 0, -0.5)), ((-0.16, -0.34, -0.55), (1.15, 0, 0.5))      # holding the bib at the chest
LIFT_R, LIFT_L = ((0.18, 0.3, -0.45), (1.9, 0, -0.4)), ((-0.18, 0.3, -0.45), (1.9, 0, 0.4))            # pulling it over the head
REACH_R = ((0.12, -0.42, -0.5), (1.25, 0, 0.1))                                                        # out to #10's hand
SLAP_R, SLAP_L = ((0.22, -0.32, -0.55), (1.45, 0, -0.1)), ((-0.22, -0.32, -0.55), (1.45, 0, 0.1))     # hands on the turf
UPR = ((0.14, -0.3, -0.5), (1.5, 0, 0.0))                                                              # up to #4's hand
GEST_R = [(0, *REST_R), (9.6, *REST_R), (9.85, *HOLD_R), (10.55, *HOLD_R), (11.0, *LIFT_R), (11.15, *REST_R),
          (12.2, *REST_R), (12.45, *REACH_R), (14.6, *REACH_R), (14.8, *REST_R), (21.45, *REST_R), (21.6, *SLAP_R), (21.95, *SLAP_R),
          (22.1, *REST_R), (22.95, *REST_R), (23.15, *UPR), (23.7, *UPR), (23.9, *REST_R), (29.1, *REST_R)]
GEST_L = [(0, *REST_L), (9.6, *REST_L), (9.85, *HOLD_L), (10.55, *HOLD_L), (11.0, *LIFT_L), (11.15, *REST_L),
          (21.45, *REST_L), (21.6, *SLAP_L), (21.95, *SLAP_L), (22.1, *REST_L), (29.1, *REST_L)]
def gest(keys, t):
    for (t0, l0, r0), (t1, l1, r1) in zip(keys, keys[1:]):
        if t <= t1:
            u = ss((t - t0) / (t1 - t0)) if t1 > t0 else 1
            return Vector(l0).lerp(Vector(l1), u), Vector(r0).lerp(Vector(r1), u)
    return Vector(keys[-1][1]), Vector(keys[-1][2])
dist = 0.0; prevp = None
for i, f in enumerate(frames):
    t = T(f); p2 = PP["R23"][i]; step = 0 if prevp is None else (p2 - prevp).length; prevp = p2
    if step > 1.5: step = 0
    dist += step
    sprint = min(1, step * FPS / 5.0) * (1 if t > 24.4 else 0)
    shake = 0.006 * math.sin(t * 31) * window(t, 9.6, 11.1, 0.15)
    for arm, keys, ph in ((armR, GEST_R, 0), (armL, GEST_L, math.pi)):
        l, r_ = gest(keys, t)
        sw = math.sin(dist / 2.5 * 2 * math.pi + ph)
        l = l + Vector((0, 0.16 + 0.1 * sw, -0.05 * sw)) * sprint
        r_ = r_ + Vector((0.5 + 0.35 * sw, 0, 0)) * sprint
        arm.location = l + Vector((shake, 0.004 * math.sin(t * 3 + ph), 0)); arm.rotation_euler = r_
        arm.keyframe_insert("location", frame=f); arm.keyframe_insert("rotation_euler", frame=f)
    u = 0.0                                          # (the bib read as a seat: hands only)
    lift = ss((t - 10.55) / 0.45)
    bib.location = (shake, -0.2 + 0.6 * lift, -0.7 + 0.45 * lift) if u > 0 else (0, -2, -0.5)
    bib.rotation_euler = (1.2 + 0.4 * lift, 0, 0)
    bib.keyframe_insert("location", frame=f); bib.keyframe_insert("rotation_euler", frame=f)
for o in bpy.data.objects:
    if o.animation_data and o.animation_data.action:
        for fc in o.animation_data.action.fcurves:
            const = fc.data_path == "hide_render"
            for kp in fc.keyframe_points: kp.interpolation = "CONSTANT" if const else "LINEAR"

# output timeline: hook (the touchline step in slow motion), the story live, then the freeze on the decision
sys.path.insert(0, HERE); import bench_timing
SHOTS = bench_timing.shots()   # paced: talking beats slower, action near real time
def out_frames():
    k = 1
    for name, dur, s0, rate in SHOTS:
        for j in range(int(round(dur * FPS))):
            yield k, name, s0 + j / FPS * rate, rate; k += 1
print("output frames", sum(int(round(s[1] * FPS)) for s in SHOTS))

exec(compile(partC, TS, "exec"), G)
for k_, e in enumerate((3.2, 2.6, 1.8)): bpy.data.lights[f"flood{k_}"].energy = e
bg.inputs["Strength"].default_value = 3.0
ramp.color_ramp.elements[0].color = (0.1, 0.16, 0.34, 1); ramp.color_ramp.elements[1].color = (0.02, 0.03, 0.08, 1)
scn.view_settings.exposure = 0.55
mm.inputs[1].default_value = 0.18
haze.inputs[2].default_value = (0.12, 0.15, 0.25, 1)
gl.mix = -0.75
world.mist_settings.start = 40; world.mist_settings.depth = 200
bpy.ops.wm.save_as_mainfile(filepath=OUT.rstrip("/") + "/bench.blend")

if "--norender" in ARGV: sys.exit(0)
SHOT_OF = {k: nm for k, nm, _, _ in out_frames()}
only = None
if "--frames" in ARGV: only = {int(x) for x in ARGV[ARGV.index("--frames") + 1].split(",")}
for k, name, ts, rate in out_frames():
    path = OUT.rstrip("/") + f"/t_{k:04d}.png"
    if only is not None and k not in only: continue
    if only is None and os.path.exists(path): continue
    if rate == 0 and only is None and SHOT_OF.get(k - 1) == name and os.path.exists(OUT.rstrip("/") + f"/t_{k - 1:04d}.png"):
        import shutil; shutil.copy(OUT.rstrip("/") + f"/t_{k - 1:04d}.png", path); continue   # frozen frame: reuse
    fs = ts * FPS + 1; scn.frame_set(int(fs), subframe=fs - int(fs))
    r.use_motion_blur = int(round(fs)) not in CUTF
    r.motion_blur_shutter = 0.22 * max(rate, 0.1)
    r.filepath = path
    bpy.ops.render.render(write_still=True)
    print(f"Saved frame {k} {name}", flush=True)
