""""Bollocks to the Chimney": a standalone Christmas short. Blender/Cycles scene.

Santa is 1,700 years into the job and does the round as badly as he can from the sleigh: a present drop-kicked through
a chimney, one lobbed onto a snowman, the whole sack tipped over a street. The sleigh leaves without him and he ends up
head first down the chimney he refused to use, upside down in a fireplace next to a mince pie.
Reuses the character rig and materials of animations/fantastic-blender/scene.py (imported as `base`).
Story coordinates: x right, y up, z towards the camera; B() converts to Blender.
"""
import math
import os
import sys

import bmesh
import bpy  # noqa: F401
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
import importlib.util  # noqa: E402
_spec = importlib.util.spec_from_file_location('ep1_scene', os.path.join(HERE, '..', 'fantastic-blender', 'scene.py'))
base = importlib.util.module_from_spec(_spec); sys.modules['ep1_scene'] = base; _spec.loader.exec_module(base)
from ep1_scene import (B, CONV, S, apply_person, box, clamp, cyl_mesh, ease, emissive, fk, hexc, hsh,  # noqa: E402
                       lerp, link, make_person, mat, new_obj, person_root, prog, set_emit, sphere_mesh, torso_mesh)

FPS, DUR = 30, 54.8
base.FPS = FPS
# the time each shot ends (seconds)
T = dict(hook=2.0, a=9.6, b=15.5, snow=17.0, clip=19.3, stamp=21.8, sack=25.7, bomb=28.1, leave=29.1, chim=30.7, title=37.1)
LINES = dict(stops=2.2, mince=4.5, next=9.7, bollocks=13.3, alfie=17.05, wankers=21.9, arrived=31.9, off=35.25)
TALK = [(4.5, 6.9), (7.17, 9.3), (14.1, 15.45), (17.18, 19.02), (19.5, 20.95), (22.5, 23.36), (23.72, 25.67), (35.38, 36.95)]
SAT_TALK = [(2.33, 4.38), (9.84, 13.06), (32.07, 34.82)]
# actions
PIE_PICK, PIE_FLICK = 7.55, 8.95
LOOK_SAT = 11.7
REACH, LOB = 13.4, 15.05
SNOW_HIT = 15.85
STAMP_T, CLIP_THROW = 20.95, 21.4
INS = (STAMP_T, STAMP_T + .43)                               # a second look at the list, the moment the stamp lands
STAND, CLIMB, GRAB, HEAVE = 22.5, 23.0, 23.9, 25.2
JUMP = 28.15
HANG = (28.4, 28.67)
CHIM_IN = 29.6
HEAD_IN, SAT_BONK, BLOW = 31.0, 31.5, 35.1

# the street: three houses in a row, number four on the right
HX = (-6.2, 0.0, 6.2)
HW, HD2, WALL, RISE = 5.0, 3.0, 3.2, 2.2
CH_DX, CH_Z, CH_TOP, CH_BOT = 1.2, -.4, 6.6, 4.7
SL_HOOK = Vector((-2.4, 7.6, -.2))          # where the sleigh hangs for the kick and the chat
SL_BOMB = Vector((2.0, 12.5, 0.0))           # and for the sack
YAW = -math.pi / 2                           # it heads left (story -x)
SEAT_ROOT = Vector((-.2, -.4, .25))          # Santa's feet-root when sitting, in sleigh coordinates
SCALE = (1.15, 1, 1.2)
# the cut: the old timeline with two reindeer scenes spliced in (frame numbers), and a wide shot of the team laid over 2.0-4.47 s
TEAM_F = (60, 134)                           # the whole team from the front, while the satnav gives the bad news
GAS_F = (288, 495)                           # the rear reindeer answers his moaning; he gets it in the face
ELF_F = (861, 1125)                          # a smoke after the list; an elf comes up from behind the seat to object
STREET_F = (1242, 1314)                      # the street shot, which now has the team and two elves in it
PLOT_F = (1314, 1374)                        # the lead pair agree to leave him behind
GAS_CUT = 2.4                                # seconds into the gas scene when it cuts to Santa
DEER_XZ = ((-.55, 4.3), (.55, 4.3), (-.55, 6.5), (.55, 6.5))
BAST_TALK = [(12.2, 12.55), (12.77, 13.36), (13.63, 14.47), (14.59, 16.28)]
E0 = ELF_F[0] / FPS                          # 28.7
ELF_TALK = [(E0 + 3.3, E0 + 3.92), (E0 + 4.18, E0 + 5.43)]
KEV_TALK = [(E0 + 6.32, E0 + 8.14)]
ELF_UP, BLOW_T, SHOVE, SPIT = 3.0, 5.7, 7.5, 8.4   # seconds into the elf scene


def timeline(frame):
    """New frame -> (mode, old-timeline seconds, seconds into the spliced scene)."""
    off = 0
    for name, (a, b), old in (('gas', GAS_F, 288), ('elf', ELF_F, 654), ('plot', PLOT_F, 843)):
        if frame < a:
            break
        if frame < b:
            return name, old / FPS - 1e-4, (frame - a) / FPS
        off += b - a
    f = frame - off
    return ('team' if TEAM_F[0] <= frame < TEAM_F[1] else None), f / FPS, (frame - TEAM_F[0]) / FPS


def source_frame(frame):
    """The frame of the first cut (38.6 s) that a new frame repeats, or None if it has to be rendered."""
    mode, t, _ = timeline(frame)
    if mode or STREET_F[0] <= frame < STREET_F[1]:
        return None
    return round(t * FPS)


INT_X = 100.0                                # the living room is a separate set, well away from the street
SNOWMAN = Vector((6.2, 0, 4.8))
CAR = Vector((-2.2, 0, 10.5))


def roof_y(x, z):
    for hx in HX:
        if abs(x - hx) < HW / 2 + .25 and abs(z) < HD2 + .3:
            return WALL + RISE * (1 - abs(z) / (HD2 + .3)) + .1
    return 0.0


def sb(name, size, loc, m, rot=(0, 0, 0)):
    """Box in story coords: size (w, h, d) and centre (x, y, z)."""
    return box(name, (size[0], size[2], size[1]), B(*loc), m, rot=rot)


def cyl(name, r0, r1, h, loc, m, n=20, rot=(0, 0, 0)):
    o = new_obj(name, cyl_mesh(name, r0, r1, h, n), m, smooth=True); o.location = B(*loc); o.rotation_euler = rot
    return o


def ball(name, r, loc, m, scale=(1, 1, 1), seg=20):
    o = new_obj(name, sphere_mesh(name, r, seg, max(8, seg * 2 // 3)), m, smooth=True); o.location = B(*loc); o.scale = scale
    return o


def text(name, body, size, loc, m, yaw=0.0, tilt=0.0, extrude=.004, spacing=1.0):
    """Text standing upright, facing story +z when yaw is 0; yaw turns it about the vertical, tilt leans it back."""
    cu = bpy.data.curves.new(name, 'FONT'); cu.body = body; cu.size = size; cu.extrude = extrude
    cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.space_line = spacing
    o = new_obj(name, cu, m); o.location = B(*loc); o.rotation_euler = (math.pi / 2 - tilt, 0, yaw)
    return o


def ftext(name, body, size, xy, parent, m, z=.004, spacing=1.0):
    """Text lying on a card: in the parent's XY plane, facing its +Z."""
    cu = bpy.data.curves.new(name, 'FONT'); cu.body = body; cu.size = size; cu.extrude = .001
    cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.space_line = spacing
    o = new_obj(name, cu, m); o.parent = parent; o.location = (xy[0], xy[1], z)
    return o


def group(name, objs):
    g = bpy.data.objects.new(name, None); link(g)
    for o in objs:
        o.parent = g
    return g


def area(name, energy, size, color, pos, target, parent=None):
    lt = bpy.data.lights.new(name, 'AREA'); lt.energy = energy; lt.size = size; lt.color = color
    o = link(bpy.data.objects.new(name, lt)); o.location = B(*pos); o.visible_camera = False
    o.rotation_euler = (B(*target) - o.location).to_track_quat('-Z', 'Y').to_euler()
    if parent:
        o.parent = parent
    return o


def point(name, energy, color, pos, soft=.2, parent=None):
    lt = bpy.data.lights.new(name, 'POINT'); lt.energy = energy; lt.color = color; lt.shadow_soft_size = soft
    o = link(bpy.data.objects.new(name, lt)); o.location = B(*pos)
    if parent:
        o.parent = parent
    return o


def poly(name, pts, thick, m, axis='x'):
    """A flat plate with its outline in the story (z, y) plane, `thick` deep in x."""
    bm = bmesh.new()
    vs = [bm.verts.new(B(-thick / 2, b, a)) for a, b in pts]
    f = bm.faces.new(vs)
    ext = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, vec=Vector(B(thick, 0, 0)), verts=[v for v in ext['geom'] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    return new_obj(name, me, m)


def card_matrix(pos, right, up):
    """Blender matrix for a card at story `pos` whose text runs along `right` and stands along `up` (story vectors)."""
    r = Vector(right).normalized(); u = Vector(up).normalized(); n = r.cross(u)
    m = Matrix((B(*r), B(*u), B(*n))).transposed().to_4x4(); m.translation = B(*pos)
    return m


def to_b(m):
    """Story-space matrix -> Blender-space matrix for an object built in story coordinates."""
    return CONV @ m @ CONV.inverted()


PRESENT_COLS = [(0xd8232a, 0xffd23f), (0x1f8a4c, 0xf2f2f2), (0x2a5bd7, 0xffd23f), (0xf2f2f2, 0xd8232a), (0x8b3fd9, 0x3fe6d2), (0xffa51f, 0x2a5bd7)]


def make_present(name, size, k):
    c, r = PRESENT_COLS[k % len(PRESENT_COLS)]
    pm = mat(f'pres_{k % 6}', hexc(c), rough=.45, coat=.3); rm = mat(f'rib_{k % 6}', hexc(r), rough=.4)
    w, h, d = size
    parts = [sb(f'{name}_b', (w, h, d), (0, 0, 0), pm), sb(f'{name}_r1', (w * .18, h * 1.02, d * 1.02), (0, 0, 0), rm),
             sb(f'{name}_r2', (w * 1.02, h * 1.02, d * .18), (0, 0, 0), rm)]
    if min(size) > .15:
        parts.append(ball(f'{name}_bow', min(w, d) * .16, (0, h / 2 + min(w, d) * .08, 0), rm, (1.6, 1, .7), 10))
    return group(name, parts)


# ---------- the sky and the street ----------
def build_world():
    w = bpy.data.worlds.new('World'); bpy.context.scene.world = w; w.use_nodes = True
    bg = w.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (.012, .022, .07, 1); bg.inputs['Strength'].default_value = 1.0
    star = emissive('star', (1, .97, .9), 14)
    for k in range(190):
        a = hsh(k, 1) * 2 * math.pi; el = .06 + 1.25 * hsh(k, 2); r = 170
        o = new_obj(f'star{k}', sphere_mesh('star', .22 + .3 * hsh(k, 3), 6, 4), star)
        o.location = B(r * math.cos(el) * math.cos(a), r * math.sin(el), r * math.cos(el) * math.sin(a))
    moon = emissive('moon', (1.0, .96, .82), 2.6)
    S['moon'] = cyl('moon', 1, 1, .2, (0, 0, 0), moon, 64, (math.pi / 2, 0, 0))
    crater = emissive('crater', (.85, .8, .66), 2.0)
    S['craters'] = [cyl(f'crater{k}', r, r, .22, (0, 0, 0), crater, 24, (math.pi / 2, 0, 0)) for k, r in enumerate((.2, .13, .09, .16, .07))]
    sun = bpy.data.lights.new('moonlight', 'SUN'); sun.energy = 1.6; sun.angle = .08; sun.color = (.62, .74, 1.0)
    so = link(bpy.data.objects.new('moonlight', sun)); so.rotation_euler = (math.radians(48), 0, math.radians(28))
    snow = emissive('snowflake', (1, 1, 1), 2.2)
    S['flakes'] = [new_obj(f'flake{k}', sphere_mesh('flake', 1, 6, 4), snow) for k in range(240)]


def build_street():
    snow = mat('snow', (.82, .88, .98), rough=.55, sss=.2); road = mat('road', (.07, .075, .09), rough=.7)
    glow = emissive('window', (1.0, .72, .32), 5.0); dark = mat('dark', (.03, .03, .035), rough=.5)
    brick = mat('chim_brick', hexc(0x8a3b2a), rough=.8); wood = mat('wood', hexc(0x5a3420), rough=.5)
    S.update(snow=snow, dark=dark, brick=brick, wood=wood)
    sb('ground', (500, .2, 500), (0, -.1, 0), snow)
    sb('road', (500, .02, 5.5), (0, .01, 10.5), road)
    for k in range(-6, 7):
        sb(f'dash{k}', (1.6, .012, .14), (k * 4.2, .022, 10.5), mat('dash', (.75, .75, .7), rough=.6))
    for k in range(9):                                           # low hills along the horizon
        h = 5 + 6 * hsh(k, 7)
        o = cyl(f'hill{k}', 26, 3, h, (-110 + k * 28, h / 2 - .5, -75 - 20 * hsh(k, 8)), mat('hill', (.3, .37, .52), rough=.9), 8)
    ang = math.atan2(RISE, HD2 + .3); slab = math.hypot(RISE, HD2 + .3) + .25
    walls = (0xc9b48c, 0x9c4a38, 0xd9d2c4)
    for i, hx in enumerate(HX):
        wm = mat(f'wall{i}', hexc(walls[i]), rough=.8)
        sb(f'h{i}_body', (HW, WALL, HD2 * 2), (hx, WALL / 2, 0), wm)
        for s_ in (-1, 1):
            g = poly(f'h{i}_gable{s_}', [(-HD2, 0), (HD2, 0), (0, RISE * HD2 / (HD2 + .3))], .2, wm); g.location = B(hx + s_ * (HW / 2 - .1), WALL, 0)
            if not (i == 1 and s_ == 1):                           # house 2's front slab is made of two pieces round a hole
                pass
            sb(f'h{i}_roof{s_}', (HW + .5, .2, slab), (hx, WALL + RISE / 2 + .02, s_ * (HD2 + .3) / 2), snow, rot=(s_ * ang, 0, 0))
        sb(f'h{i}_door', (.95, 2.0, .08), (hx - 1.2, 1.0, HD2 + .02), wood)
        for k, (wx, wy) in enumerate(((.9, 1.7), (-1.2, 1.7)) if i != 2 else ((.9, 1.7),)):
            if k == 1:
                continue
            sb(f'h{i}_win{k}', (1.3, 1.1, .06), (hx + wx, wy, HD2 + .02), glow)
            sb(f'h{i}_winf{k}', (1.45, .1, .12), (hx + wx, wy - .6, HD2 + .05), snow)
            sb(f'h{i}_winb{k}', (.06, 1.1, .08), (hx + wx, wy, HD2 + .04), wood)
        point(f'h{i}_wl', 60, (1.0, .7, .35), (hx + .9, 1.7, HD2 + .8), .4)
    # chimneys: house 1's is made of the pieces it breaks into, the other two are solid
    S['bricks'] = []
    cx = HX[0] + CH_DX
    for j in range(5):
        for a in range(3):
            for b in range(3):
                p0 = Vector((cx + (a - 1) * .3, CH_BOT + .19 + j * .38, CH_Z + (b - 1) * .3))
                o = sb(f'brick{j}{a}{b}', (.295, .375, .295), p0, brick)
                k = j * 9 + a * 3 + b
                v = Vector(((a - 1) * 5.5 + 2.4 * (hsh(k, 11) - .5), 1.5 + 4.5 * hsh(k, 12) + (j - 2) * .9, (b - 1) * 4.5 + 2.5 * hsh(k, 13) + .8))
                S['bricks'].append(dict(obj=o, p0=p0, v=v, row=j, spin=Vector((6 * hsh(k, 14), 7 * hsh(k, 15), 5 * hsh(k, 16)))))
    S['pot'] = cyl('pot0', .17, .2, .4, (cx, CH_TOP + .2, CH_Z), mat('pot', hexc(0xb5552f), rough=.7), 16)
    for i in (1, 2):
        sb(f'chim{i}', (1.0 if i == 2 else .9, CH_TOP - CH_BOT, 1.0 if i == 2 else .9), (HX[i] + CH_DX, (CH_TOP + CH_BOT) / 2, CH_Z), brick)
        sb(f'chim{i}_cap', (1.12 if i == 2 else 1.0, .1, 1.12 if i == 2 else 1.0), (HX[i] + CH_DX, CH_TOP - .05, CH_Z), snow)
        sb(f'chim{i}_hole', (.7, .02, .7), (HX[i] + CH_DX, CH_TOP + .005, CH_Z), dark)
    cyl('pot1', .17, .2, .4, (HX[1] + CH_DX, CH_TOP + .2, CH_Z), mat('pot', hexc(0xb5552f), rough=.7), 16)
    # house 2: the dish, and the hole a present leaves in its roof
    dish_m = mat('dish', (.8, .8, .82), rough=.35, metal=.6)
    d1 = ball('dish_b', .42, (0, 0, 0), dish_m, (1, 1, .22)); d2 = sb('dish_arm', (.05, .05, .4), (0, 0, .22), dark)
    S['dish'] = group('dish', [d1, d2])
    S['hole'] = sb('roof_hole', (.75, .03, .6), (HX[1] - .9, 0, 0), mat('void', (.003, .003, .004), rough=.9))
    S['hole_bow'] = ball('hole_bow', .14, (0, 0, 0), S['hole'].active_material, (1.6, 1, .7), 10)
    # number four: garden, fence, gate, snowman, a street lamp
    gx = HX[2]; white = mat('white', (.9, .9, .9), rough=.5)
    for k in range(13):
        x = gx - 3.0 + k * .5
        if abs(x - gx) < .6:
            continue
        sb(f'picket{k}', (.12, .8, .06), (x, .4, 6.6), white)
    sb('fence_l', (2.4, .08, .05), (gx - 1.8, .55, 6.62), white); sb('fence_r', (2.4, .08, .05), (gx + 1.8, .55, 6.62), white)
    sb('gate', (1.0, .85, .06), (gx, .45, 6.6), wood); sb('gate_plate', (.34, .34, .02), (gx, .6, 6.64), white)
    text('gate_4', '4', .28, (gx, .6, 6.655), dark, extrude=.006)
    text('door_4', '4', .26, (gx - 1.2, 2.3, HD2 + .08), mat('brass', hexc(0xd0a040), rough=.3, metal=1.0), extrude=.01)
    sb('lamp_post', (.1, 3.4, .1), (gx - 2.7, 1.7, 6.9), dark); sb('lamp_head', (.34, .3, .34), (gx - 2.7, 3.5, 6.9), emissive('lamp', (1.0, .8, .5), 9))
    point('lamp_l', 900, (1.0, .78, .5), (gx - 2.5, 3.3, 6.6), .25)
    sm = mat('snowman', (.93, .95, 1.0), rough=.5, sss=.3); carrot = mat('carrot', hexc(0xf07a1a), rough=.5)
    S['sn_body'] = [ball('sn_b0', .55, (0, 0, 0), sm), ball('sn_b1', .4, (0, 0, 0), sm)]
    hd = ball('sn_head', .28, (0, 0, 0), sm)
    nose = cyl('sn_nose', .045, .008, .28, (0, 0, 0), carrot, 10, (-math.pi / 2, 0, 0)); nose.parent = hd; nose.location = (0, -.36, 0)
    for s_ in (-1, 1):
        e = ball(f'sn_eye{s_}', .035, (0, 0, 0), dark, seg=8); e.parent = hd; e.location = (s_ * .1, -.25, .08)
    S['sn_head'] = hd
    S['sn_arms'] = [sb(f'sn_arm{s_}', (.6, .04, .04), (0, 0, 0), wood) for s_ in (-1, 1)]
    S['sn_flat'] = ball('sn_flat', 1, (0, 0, 0), sm, (1, 1, 1))
    S['p_snow'] = make_present('p_snow', (.7, .5, .6), 0)
    # the car
    paint = mat('car_paint', hexc(0x2a5bd7), rough=.3, coat=.6, metal=.3); glass = mat('car_glass2', (.03, .04, .06), rough=.05, metal=.8)
    parts = [sb('car_body', (4.2, .62, 1.75), (0, .62, 0), paint), sb('car_cab', (2.2, .58, 1.6), (-.15, 1.2, 0), glass),
             sb('car_roof', (2.1, .08, 1.62), (-.15, 1.5, 0), paint), sb('car_snow', (2.0, .1, 1.5), (-.15, 1.58, 0), snow)]
    for a in (-1, 1):
        for b in (-1, 1):
            parts.append(cyl(f'car_wh{a}{b}', .34, .34, .24, (a * 1.3, .34, b * .82), dark, 18, (0, 0, 0)))
    S['car_lamps'] = emissive('car_lamps', (1.0, .55, .1), 0)
    for a in (-1, 1):
        for b in (-1, 1):
            parts.append(sb(f'car_lamp{a}{b}', (.06, .16, .3), (a * 2.11, .7, b * .6), S['car_lamps']))
    S['car'] = group('car', parts); S['car'].location = B(*CAR)
    S['car_l'] = point('car_l', 0, (1.0, .55, .1), (CAR.x, 1.3, CAR.z + 1.6), .3)


# ---------- the sleigh (front towards +z in its own coordinates) ----------
def build_sleigh():
    red = mat('sleigh_red', hexc(0xb3151d), rough=.3, coat=.6); gold = mat('gold', hexc(0xd0a040), rough=.3, metal=1.0)
    dark = S['dark']; wood = S['wood']; white = mat('white', (.9, .9, .9), rough=.5); ink = mat('ink', (.04, .04, .045), rough=.5)
    P = [sb('sl_floor', (1.6, .1, 3.1), (0, -.05, -.22), red), sb('sl_l', (.1, .75, 3.1), (-.8, .32, -.22), red), sb('sl_r', (.1, .75, 3.1), (.8, .32, -.22), red),
         sb('sl_back', (1.7, 1.0, .1), (0, .45, -1.78), red), sb('sl_front', (1.7, 1.0, .12), (0, .45, 1.3), red),
         sb('sl_dash', (1.6, .07, .5), (0, .95, 1.06), wood), sb('sl_bench', (1.5, .12, .55), (0, .39, .22), wood), sb('sl_benchf', (1.5, .4, .08), (0, .2, .46), red),
         sb('sl_rest', (1.5, .7, .1), (0, .78, -.1), red), sb('sl_deck', (1.5, .08, 1.6), (0, .5, -.95), wood),
         sb('sl_trim_l', (.14, .08, 3.2), (-.8, .72, -.22), gold), sb('sl_trim_r', (.14, .08, 3.2), (.8, .72, -.22), gold), sb('sl_trim_f', (1.74, .08, .16), (0, .98, 1.3), gold)]
    for s_ in (-1, 1):
        P.append(sb(f'sl_run{s_}', (.1, .09, 3.7), (s_ * .68, -.5, -.1), gold))
        for k, z in enumerate((-1.3, 0, 1.0)):
            P.append(sb(f'sl_strut{s_}{k}', (.07, .45, .07), (s_ * .68, -.28, z), gold))
        for k in range(5):                                      # the curl at the front of each runner
            a = (k + 1) * .42; r = .42
            P.append(sb(f'sl_curl{s_}{k}', (.1, .09, .36), (s_ * .68, -.5 + r * (1 - math.cos(a)), 1.75 + r * math.sin(a)), gold, rot=(a, 0, 0)))
        P.append(sb(f'rein{s_}', (.035, .02, 5.0), (-.2 + s_ * .29, .82, 3.75), dark, rot=(-.085, 0, 0)))
        P.append(cyl(f'rein_ring{s_}', .03, .03, .02, (-.2 + s_ * .29, 1.03, 1.28), gold, 12, (math.pi / 2, 0, 0)))
    # the plaque on the nose, the sticker on the side the wide shots see, the lantern
    P += [sb('plaque', (.46, .2, .02), (-.2, .7, 1.37), white), text('plaque_t', 'DAYS WORKED\nTHIS YEAR: 1', .05, (-.2, .7, 1.385), ink),
          sb('sticker', (.02, .3, 1.5), (.855, .34, -.5), white), text('sticker_t', 'UNPAID SINCE 326 AD', .115, (.87, .34, -.5), ink, yaw=math.pi / 2),
          sb('lan_pole', (.05, .9, .05), (-.78, 1.1, 1.25), dark), sb('lan_box', (.2, .26, .2), (-.78, 1.62, 1.25), emissive('lantern', (1.0, .75, .4), 12))]
    # the thermos on the bench
    P += [cyl('thermos', .075, .075, .32, (.45, .61, .25), mat('thermos', hexc(0x1f8a4c), rough=.35, metal=.4), 16),
          cyl('thermos_cap', .06, .065, .08, (.45, .81, .25), mat('steel', (.6, .6, .62), rough=.3, metal=1.0), 16),
          sb('thermos_l', (.13, .09, .01), (.45, .62, .326), white), text('thermos_t', 'NOT TEA', .028, (.45, .62, .334), ink, extrude=.001)]
    # the mince pies: a heap on the dash
    pastry = mat('pastry', hexc(0xd9a55a), rough=.7); S['pastry'] = pastry
    for k, (x, y, z) in enumerate(((-.12, 0, .0), (.02, 0, .08), (.14, 0, -.02), (-.06, 0, -.1), (.08, 0, -.12), (-.18, 0, -.09), (-.04, .06, -.02), (.07, .06, -.04), (.01, .12, -.03))):
        P.append(cyl(f'pie{k}', .055, .048, .05, (.05 + x * .95, 1.012 + y * .85, .98 + z), pastry, 12))
    P.append(sb('pole', (.05, .05, 6.2), (0, -.05, 4.5), dark))             # the shaft the team is harnessed to
    S['sleigh'] = group('sleigh', P)
    point('lan_l', 70, (1.0, .72, .4), (-.6, 1.7, 1.1), .12, S['sleigh'])
    area('fill', 160, 2.5, (.85, .9, 1.0), (.6, 2.6, 3.6), (-.2, 1.0, .2), S['sleigh'])
    area('rim', 110, 2.0, (.6, .72, 1.0), (1.8, 2.8, -2.6), (0, 1.1, 0), S['sleigh'])
    # the satnav: a box on a stalk, its screen towards the driver
    sat_m = mat('satnav', (.05, .05, .06), rough=.35); S['screen'] = emissive('sat_screen', (.25, .9, 1.0), 6)
    body = sb('sat_body', (.24, .16, .04), (0, 0, 0), sat_m); scr = sb('sat_scr', (.21, .13, .01), (0, 0, .022), S['screen'])
    S['sat_txt'] = [text(f'sat_t{k}', s_, .03, (0, 0, .03), ink, extrude=.001, spacing=1.0) for k, s_ in enumerate(('STOPS LEFT:\n2,000,000,000', 'NEXT: No. 4\nUSE CHIMNEY', 'YOU HAVE\nARRIVED'))]
    S['sat'] = group('sat', [body, scr] + S['sat_txt'])
    S['sat_stalk'] = sb('sat_stalk', (.03, .22, .03), (.64, 1.09, 1.0), sat_m); S['sat_stalk'].parent = S['sleigh']
    S['sat_l'] = point('sat_l', 0, (.3, .9, 1.0), (0, 0, 0), .05)
    # antler tips at the bottom of the front-on shots
    ant = mat('antler', hexc(0x7a5a3a), rough=.6); S['antlers'] = []
    for s_ in (-1, 1):
        a = group(f'antler{s_}', [sb(f'ant{s_}a', (.05, .5, .05), (0, .25, 0), ant), sb(f'ant{s_}b', (.04, .26, .04), (s_ * .09, .42, 0), ant, rot=(0, s_ * .7, 0)),
                                  sb(f'ant{s_}c', (.04, .2, .04), (-s_ * .07, .28, 0), ant, rot=(0, -s_ * .8, 0))])
        S['antlers'].append(a)
    # the sack, and what he takes out of it
    sack_m = mat('sack', hexc(0x9a6a3a), rough=.9)
    lumps = [ball('sack_b', .85, (0, 0, 0), sack_m, (1, 1, 1.1))]
    for k in range(9):
        a = k * .7; lumps.append(ball(f'sack_l{k}', .3 + .12 * hsh(k, 21), (.62 * math.cos(a), -.15 + .45 * math.sin(a * 1.7), .55 * math.sin(a)), sack_m, seg=12))
    lumps.append(cyl('sack_neck', .22, .34, .35, (0, .92, 0), sack_m, 14)); lumps.append(cyl('sack_tie', .25, .25, .06, (0, .86, 0), mat('rope', hexc(0xd9c7a0), rough=.8), 14))
    tag = sb('sack_tag', (.62, .2, .02), (0, .25, .87), mat('tag', hexc(0xf2e6c8), rough=.7)); lumps.append(tag)
    lumps.append(text('sack_tag_t', 'PRESENTS\n(ALL OF THEM)', .062, (0, .25, .884), ink, extrude=.002, spacing=.95))
    S['sack'] = group('sack', lumps)


def make_elf(n):
    """A small helper in green, facing story +z, feet at y = 0, about 1.0 tall: big eyes, cross brows, pointed ears,
    a floppy hat with a bell, a zig-zag collar and hem, striped legs and curly shoes."""
    green = mat('elf_green', hexc(0x1f8a4c), rough=.7); red = mat('elf_red', hexc(0xd8232a), rough=.6); skin = mat('elf_skin', hexc(0xf0c3a0), rough=.6, sss=.2)
    white = mat('elf_white', hexc(0xf4f1ea), rough=.9); eyew = mat('elf_eyew', (.95, .95, .95), rough=.25); rosy = mat('elf_rosy', hexc(0xe88a8a), rough=.7)
    brow_m = mat('elf_brow', hexc(0x7a4a22), rough=.8); lip = mat('elf_mouth', hexc(0x5a1414), rough=.5); dkgreen = mat('elf_dkgreen', hexc(0x14603a), rough=.6)
    dark = S['dark']; gold = mat('gold', hexc(0xd0a040), rough=.3, metal=1.0)
    def sball(name, r, loc, m, sc=(1, 1, 1), seg=12):
        return ball(f'{n}_{name}', r, loc, m, (sc[0], sc[2], sc[1]), seg)
    def piv(name, parent, loc):
        e = bpy.data.objects.new(f'{n}_{name}', None); link(e); e.parent = parent; e.location = B(*loc)
        return e
    root = bpy.data.objects.new(n, None); link(root)
    parts = [sball('torso', .17, (0, .47, 0), green, (1, 1.25, .85), 16), sb(f'{n}_belt', (.32, .05, .27), (0, .4, 0), dark),
             sb(f'{n}_buckle', (.075, .06, .02), (0, .4, .145), gold), sb(f'{n}_buckle_in', (.04, .03, .022), (0, .4, .147), dark),
             cyl(f'{n}_collar', .13, .16, .06, (0, .65, 0), red, 12)]
    for k in range(9):                                       # pointed collar, red and white; pointed hem in green
        a = (k - 4) * .62
        parts.append(cyl(f'{n}_cpt{k}', .048, .003, .1, (.15 * math.sin(a), .6, .15 * math.cos(a)), (red, white)[k % 2], 8, (math.pi - .5 * math.cos(a), 0, 0)))
        parts.append(cyl(f'{n}_hem{k}', .06, .003, .1, (.14 * math.sin(a), .29, .12 * math.cos(a)), green, 8, (math.pi, 0, 0)))
    parts += [sball('btn1', .016, (0, .5, .15), gold, seg=8), sball('btn2', .016, (0, .56, .14), gold, seg=8)]
    for s_ in (-1, 1):
        parts += [sb(f'{n}_leg{s_}', (.09, .3, .09), (s_ * .07, .15, 0), red), sb(f'{n}_shoe{s_}', (.1, .07, .2), (s_ * .07, .035, .05), dkgreen),
                  sball(f'toe{s_}', .03, (s_ * .07, .085, .17), dkgreen, seg=8), sball(f'toebell{s_}', .018, (s_ * .07, .115, .18), gold, seg=8)]
        parts += [sb(f'{n}_stripe{s_}{k}', (.096, .035, .096), (s_ * .07, .09 + .07 * k, 0), white) for k in range(3)]
    for o in parts:
        o.parent = root
    arms = []
    for s_ in (-1, 1):
        a = piv(f'arm{s_}', root, (s_ * .17, .6, 0)); arms.append(a)
        for o in (sb(f'{n}_arm{s_}', (.065, .3, .065), (0, -.15, 0), green), cyl(f'{n}_cuff{s_}', .045, .045, .045, (0, -.28, 0), white, 10),
                  sball(f'hand{s_}', .045, (0, -.33, 0), skin, seg=8)):
            o.parent = a
    head = piv('head', root, (0, .68, 0))
    mouth = sball('mouth', .04, (0, .045, .14), lip, (1.2, 1, .4), 8)
    hp = [sball('head', .15, (0, .13, 0), skin, (1, .96, .95), 16), sball('nose', .034, (0, .11, .155), rosy, seg=10), mouth,
          cyl(f'{n}_hat', .15, .075, .2, (0, .33, -.01), green, 16, (-.15, 0, 0)), sball('hatknee', .075, (0, .43, -.025), green, seg=12),
          cyl(f'{n}_hattip', .075, .01, .22, (.076, .49, -.078), green, 14, (-.5, .9, 0)), sball('hatbell', .036, (.152, .55, -.13), gold, seg=10),
          cyl(f'{n}_band', .162, .162, .06, (0, .235, 0), white, 18)]
    for s_ in (-1, 1):
        hp += [cyl(f'{n}_ear{s_}', .05, .004, .16, (s_ * .2, .17, -.01), skin, 10, (0, s_ * 1.15, 0)),
               sball(f'cheek{s_}', .036, (s_ * .088, .075, .115), rosy, (1, .7, .5), 10),
               sball(f'eye{s_}', .04, (s_ * .058, .165, .118), eyew, (1, 1.15, .6), 12),
               sball(f'pupil{s_}', .021, (s_ * .052, .158, .148), dark, (1, 1.1, .5), 10),
               sball(f'glint{s_}', .007, (s_ * .052 - .008, .168, .16), eyew, seg=6),
               sb(f'{n}_brow{s_}', (.065, .016, .016), (s_ * .058, .222, .13), brow_m, rot=(0, -s_ * .35, 0))]
    for o in hp:
        o.parent = head
    for o in hp:
        if o.name.startswith(f'{n}_ear'):
            o.scale = (1, .45, 1)
    return dict(root=root, arms=arms, head=head, mouth=mouth)


def pose_elf(e, m_story, arms=(0, 0), talk=0.0, head=(0, 0)):
    place(e['root'], m_story)
    for a, (s_, v) in zip(e['arms'], ((-1, arms[0]), (1, arms[1]))):
        a.rotation_euler = (0, -s_ * v, 0)
    e['mouth'].scale = (1.2, .4, .25 + .9 * talk)
    e['head'].rotation_euler = (head[0], 0, head[1])


def build_reindeer():
    """Four of them in two pairs, facing story +z, feet at y = 0. Legs, neck, head and tail turn on pivots."""
    fur = mat('deer', hexc(0x8a5a34), rough=.85); cream = mat('deer_cream', hexc(0xe6d5b5), rough=.85); dark = S['dark']
    ant = mat('antler', hexc(0x7a5a3a), rough=.6); red = mat('harness', hexc(0xb3151d), rough=.5); gold = mat('gold', hexc(0xd0a040), rough=.3, metal=1.0)
    white = mat('eye_white', (.95, .95, .95), rough=.3)
    S['deer'] = []
    def sball(name, r, loc, m, sc=(1, 1, 1), seg=14):
        return ball(name, r, loc, m, (sc[0], sc[2], sc[1]), seg)
    for i in range(4):
        n = f'deer{i}'
        def piv(name, parent, loc):
            e = bpy.data.objects.new(f'{n}_{name}', None); link(e); e.parent = parent; e.location = B(*loc)
            return e
        def put(parent, *objs):
            for o in objs:
                o.parent = parent
        root = bpy.data.objects.new(n, None); link(root)
        put(root, sball(f'{n}_body', .34, (0, .92, 0), fur, (.85, .9, 1.9), 20), sball(f'{n}_chest', .2, (0, .8, .5), cream, (1, 1.1, 1)),
            sb(f'{n}_strap', (.6, .05, .1), (0, 1.2, .15), red), sb(f'{n}_strap2', (.05, .62, .1), (.29, .92, .15), red), sb(f'{n}_strap3', (.05, .62, .1), (-.29, .92, .15), red))
        legs = []
        for fz in (.5, -.5):
            for s_ in (-1, 1):
                hip = piv(f'hip{fz}{s_}', root, (s_ * .17, .78, fz)); knee = piv(f'knee{fz}{s_}', hip, (0, -.4, 0))
                put(hip, sb(f'{n}_up{fz}{s_}', (.1, .42, .13), (0, -.2, 0), fur))
                put(knee, sb(f'{n}_lo{fz}{s_}', (.075, .36, .09), (0, -.18, 0), fur), sb(f'{n}_hoof{fz}{s_}', (.1, .09, .13), (0, -.38, .01), dark))
                legs.append((hip, knee, fz > 0, s_))
        neck = piv('neck', root, (0, 1.05, .52)); head = piv('head', neck, (0, .46, .1)); tail = piv('tail', root, (0, 1.02, -.6))
        put(neck, sball(f'{n}_neck', .14, (0, .2, .06), fur, (1, 1.9, 1)), cyl(f'{n}_collar', .175, .175, .07, (0, .02, .03), red, 16), sball(f'{n}_bell', .05, (0, -.05, .2), gold, seg=10))
        put(tail, sball(f'{n}_tail', .08, (0, .03, -.05), cream, (1, 1.4, .9), 10))
        parts = [sball(f'{n}_head', .17, (0, .04, .05), fur, (1, 1, 1.2), 16), sball(f'{n}_snout', .115, (0, -.03, .26), cream, (1, .85, 1.25)), sball(f'{n}_nose', .05, (0, -.01, .4), dark, seg=10)]
        lids = []
        for s_ in (-1, 1):
            parts += [sball(f'{n}_eye{s_}', .042, (s_ * .105, .1, .17), white, seg=10), sball(f'{n}_pupil{s_}', .021, (s_ * .118, .1, .2), dark, seg=8),
                      sball(f'{n}_ear{s_}', .06, (s_ * .2, .13, -.02), fur, (1.7, .6, .7), 8),
                      sb(f'{n}_ant{s_}a', (.04, .36, .04), (s_ * .09, .34, -.03), ant, rot=(0, -s_ * .25, 0)), sb(f'{n}_ant{s_}b', (.035, .2, .035), (s_ * .2, .44, -.03), ant, rot=(0, -s_ * .9, 0)),
                      sb(f'{n}_ant{s_}c', (.035, .16, .035), (s_ * .06, .4, .04), ant, rot=(.6, 0, 0))]
            lid = sb(f'{n}_lid{s_}', (.1, .05, .1), (s_ * .108, .135, .185), fur, rot=(0, -s_ * .35, 0)); lids.append(lid); parts.append(lid)
        put(head, *parts)
        S['deer'].append(dict(root=root, legs=legs, neck=neck, head=head, tail=tail, lids=lids))
    S['elves'] = [make_elf(f'elf{k}') for k in range(3)]
    S['smoke'] = [ball(f'smoke{k}', 1, (0, 0, 0), mat('smoke', (.8, .8, .78), rough=.95, alpha=.4), seg=10) for k in range(14)]
    S['gas'] = [ball(f'gas{k}', 1, (0, 0, 0), mat('gas', (.5, .68, .16), rough=.95, alpha=.55), seg=10) for k in range(12)]


def pose_deer(tn, SM, mode, u, gone):
    """Trot on the spot in the air; the spliced scenes turn heads, lift a tail and drop eyelids."""
    for i, d in enumerate(S['deer']):
        if gone:
            hide(d['root']); continue
        x, z = DEER_XZ[i]; ph = tn * 2 * math.pi * 1.3 + i * 1.7; amp = 1.0; yaw = 0.0; pitch = .07 * math.sin(ph); tail = .15 * math.sin(tn * 5 + i); lid = False; paw = 0.0
        if mode == 'gas':
            amp = .45
            if i == 1:                                           # the one in front of his seat: a long look, then its answer
                yaw = 2.5 * ease(prog(u, .1, .5)) * (1 - ease(prog(u, 1.1, 1.4))); lid = .4 <= u < 1.3
                tail = 1.5 * ease(prog(u, 1.4, 1.65)) * (1 - ease(prog(u, 2.9, 3.3))); pitch = 0 if u < 1.4 else pitch
            if i == 0:
                yaw = -1.3 * ease(prog(u, .35, .7)) * (1 - ease(prog(u, 1.15, 1.45))); lid = .6 <= u < 1.3
            if i == 3 and u > GAS_CUT:
                yaw = 0
        if mode == 'plot':
            amp = .12
            back = ease(prog(u, .05 + .06 * i, .4 + .06 * i)) * (1 - ease(prog(u, .75, 1.0)))
            yaw = (2.3 if i % 2 else 2.0) * back
            if i >= 2:                                           # the lead pair look at each other, nod, and face front
                each = ease(prog(u, .75, 1.0)) * (1 - ease(prog(u, 1.5, 1.72)))
                yaw += (1.25 if i == 2 else -1.25) * each
                nod = math.sin(math.pi * prog(u, 1.08 + .14 * (i - 2), 1.36 + .14 * (i - 2))); pitch = .45 * nod
                lid = u >= 1.6
                if i == 3: paw = math.sin(math.pi * prog(u, 1.7, 2.0))
            else:
                lid = u >= 1.7
        bob = .05 * math.sin(ph + .5) * amp
        place(d['root'], SM @ Matrix.Translation((x, -.55 + bob, z)))
        for k, (hip, knee, front, s_) in enumerate(d['legs']):
            a = ph + (0 if front else math.pi) + s_ * .5
            hip.rotation_euler = (.5 * amp * math.sin(a), 0, 0)
            knee.rotation_euler = ((-.9 if front else .7) * amp * max(0, math.sin(a - 1.2)), 0, 0)
            if paw and front and s_ == 1:
                hip.rotation_euler = (.7 * paw, 0, 0); knee.rotation_euler = (-1.1 * paw, 0, 0)
        d['neck'].rotation_euler = (.25 + pitch * .5 - .15 * min(abs(yaw), 1), 0, yaw * .48)
        d['head'].rotation_euler = (-.1 + pitch, 0, yaw * .52)
        d['tail'].rotation_euler = (tail, 0, 0)
        for o in d['lids']:
            o.scale = (1, 1, 1) if lid else (0, 0, 0)
    for k, o in enumerate(S['gas']):
        if mode != 'gas' or u < 1.7:
            o.scale = (0, 0, 0); continue
        d = u - 1.7 - .03 * (k % 4); a = k * 2.4
        if u < GAS_CUT:                                          # out from under the tail, back towards the sleigh
            src = Vector((.55, .55, 3.6)); r = (.1 + .22 * prog(d, 0, .6)) * (.7 + .6 * hsh(k, 91)) if d > 0 else 0
            p = src + Vector((.25 * math.cos(a) * prog(d, 0, .6), .2 * math.sin(a) * prog(d, 0, .6) + .25 * max(d, 0), -1.5 * max(d, 0) - .2 * hsh(k, 92)))
        else:                                                    # and it finds his face
            v = u - GAS_CUT; k1 = ease(prog(v, 0, .45)); fade = 1 - ease(prog(v, 3.4, 4.4))
            rr = .24 + .14 * hsh(k, 93); a2 = k * math.pi / 6 + v * (.9 if k % 2 else -.7)
            face = Vector((-.2 + rr * math.cos(a2), 1.47 + rr * math.sin(a2), .38 + .25 * hsh(k, 94)))
            p = Vector((.4, 1.0, 2.6)).lerp(face, k1); r = (.065 + .05 * hsh(k, 91)) * (.6 + .4 * k1) * fade
        place(o, SM @ Matrix.Translation(p)); o.scale = (r, r, r)


def build_santa():
    p = make_person('santa', dict(skin=0xe9b99a, pants=0xb3151d, shirt=0xb3151d, longSleeves=True, hair=0xf2f2f2, shoes=0x111111))
    S['santa'] = p; head = p['head']
    fur = mat('fur', (.95, .95, .93), rough=.9); red = bpy.data.materials['santa_shirt']
    glove = mat('glove', hexc(0x1b3a2a), rough=.7)
    for s_ in 'LR':
        p['hand' + s_].active_material = glove
    def hp(o, loc, scale=(1, 1, 1), rot=(0, 0, 0), parent=head):
        o.parent = parent; o.location = loc; o.scale = scale; o.rotation_euler = rot
        return o
    # beard on a pivot at the chin, so it can flop over his face when he is upside down
    piv = bpy.data.objects.new('beard_piv', None); link(piv); hp(piv, (0, -.04, -.075)); S['beard'] = piv
    hp(ball('beard', .1, (0, 0, 0), fur, seg=20), (0, -.012, -.085), (1.0, .72, 1.15), parent=piv)
    hp(ball('beard_tip', .06, (0, 0, 0), fur, seg=14), (0, -.03, -.185), (1.0, .7, 1.1), parent=piv)
    for s_ in (-1, 1):
        hp(ball(f'tash{s_}', .024, (0, 0, 0), fur, seg=10), (s_ * .03, -.106, -.036), (1.5, .6, .55), (0, s_ * .25, 0))
        hp(ball(f'side{s_}', .05, (0, 0, 0), fur, seg=10), (s_ * .088, -.03, -.05), (.5, .9, 1.3))
    bpy.data.objects['santa_brow-1'].active_material = fur; bpy.data.objects['santa_brow1'].active_material = fur
    # hat (one on his head, one that comes off) and glasses (one pair on his nose, one swinging on its cord)
    def hat(name):
        cone = cyl(f'{name}_cone', .12, .03, .26, (0, 0, 0), red, 16); cone.location = (0, .03, .13); cone.rotation_euler = (-.35, 0, 0)
        band = cyl(f'{name}_band', .132, .132, .06, (0, 0, 0), fur, 18); band.location = (0, 0, 0)
        pom = ball(f'{name}_pom', .045, (0, 0, 0), fur, seg=10); pom.location = (0, .09, .26)
        return group(name, [cone, band, pom])
    S['hat_on'] = hp(hat('hat_on'), (0, .012, .085), rot=(-.12, 0, 0)); S['hat_off'] = hat('hat_off')
    rim = mat('rim', (.75, .6, .2), rough=.3, metal=1.0); lens = mat('lens', (.8, .92, 1.0), rough=.05, alpha=.25)
    def glasses(name):
        parts = []
        for s_ in (-1, 1):
            parts.append(new_obj(f'{name}_rim{s_}', ring(f'{name}_rim{s_}', .024, .03, .006), rim)); parts[-1].location = (s_ * .037, 0, 0)
            ln = cyl(f'{name}_lens{s_}', .024, .024, .003, (0, 0, 0), lens, 16, (math.pi / 2, 0, 0)); ln.location = (s_ * .037, 0, 0); parts.append(ln)
        br = sb(f'{name}_bridge', (.02, .006, .006), (0, 0, 0), rim); parts.append(br)
        return group(name, parts)
    S['specs_on'] = hp(glasses('specs_on'), (0, -.118, .012)); S['specs_off'] = glasses('specs_off')
    S['cord'] = sb('specs_cord', (.006, 1, .006), (0, 0, 0), mat('cordm', (.1, .1, .1), rough=.6))
    # the joint: one in the corner of his mouth, one that gets spat over the side; a lighter for his other hand
    # a proper cone: cardboard roach in his teeth, fat at the far end, a twisted tip until it is lit, then ash and a glow
    paper = mat('joint', (.95, .93, .86), rough=.85); roach = mat('roach', hexc(0xc9a46a), rough=.9); ash = mat('ash', (.35, .34, .33), rough=1.0)
    S['ember'] = emissive('ember', (1.0, .16, .02), 4)
    def joint(name):
        parts = [cyl(f'{name}_b', .0065, .0135, .14, (0, .02, 0), paper, 12), cyl(f'{name}_r', .0068, .0068, .024, (0, -.04, 0), roach, 12),
                 cyl(f'{name}_a', .0135, .0128, .008, (0, .094, 0), ash, 12), cyl(f'{name}_e', .0128, .009, .008, (0, .101, 0), S['ember'], 12)]
        tw = cyl(f'{name}_tw', .0135, .0015, .03, (0, .105, 0), paper, 8, (0, 0, .6)); parts.append(tw); S[name + '_twist'] = tw
        return group(name, parts)
    S['joint'] = hp(joint('joint'), (.03, -.16, -.058), rot=(math.pi / 2 + .15, 0, .35)); S['joint_fly'] = joint('joint_fly')
    # heavy lids for after the first drag: skin hemispheres round each eye, hidden until then
    skin_m = bpy.data.objects['santa_skull'].active_material; S['lids'] = []; S['eyes'] = []
    for s_ in (-1, 1):
        ey = bpy.data.objects[f'santa_eye{s_}']; pu = bpy.data.objects[f'santa_pup{s_}']
        me = sphere_mesh(f'santa_lid{s_}', .0225, 16, 10); lb = bmesh.new(); lb.from_mesh(me)
        bmesh.ops.delete(lb, geom=[v for v in lb.verts if v.co.z < -1e-5], context='VERTS'); lb.to_mesh(me); lb.free()
        lid = new_obj(f'santa_lid{s_}', me, skin_m); lid.parent = head; lid.location = ey.location.copy(); lid.scale = (0, 0, 0)
        S['lids'].append(lid); S['eyes'].append((s_, ey, pu, ey.location.copy(), pu.location.copy()))
    S['eyew'] = bpy.data.objects['santa_eye1'].active_material
    S['lighter'] = sb('lighter', (.03, .06, .02), (0, 0, 0), mat('lighter', hexc(0xd8232a), rough=.3))
    S['flame'] = point('flame', 0, (1.0, .6, .2), (0, 0, 0), .03)
    # belt and buckle follow his hips
    S['belt'] = new_obj('santa_belt', torso_mesh('santa_belt', [(-.03, .178, .116), (.035, .178, .116)]), mat('belt', (.02, .02, .02), rough=.35))
    S['buckle'] = sb('buckle', (.075, .075, .02), (0, 0, 0), mat('gold', hexc(0xd0a040), rough=.3, metal=1.0))
    S['trim'] = new_obj('santa_trim', torso_mesh('santa_trim', [(-.17, .182, .12), (-.1, .182, .12)]), fur)


def ring(name, r_in, r_out, depth, n=24):
    """Annulus facing Blender -y, centred on the origin."""
    bm = bmesh.new(); L = []
    for k in range(n):
        a = k * 2 * math.pi / n; c, s = math.cos(a), math.sin(a)
        L.append([bm.verts.new((r * c, y, r * s)) for r, y in ((r_in, -depth / 2), (r_out, -depth / 2), (r_out, depth / 2), (r_in, depth / 2))])
    for k in range(n):
        a, b = L[k], L[(k + 1) % n]
        for i in range(4):
            j = (i + 1) % 4
            bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    return me


def build_props():
    white = mat('paper', (.93, .92, .88), rough=.6); ink = mat('ink', (.04, .04, .045), rough=.5); wood = S['wood']
    # the list
    cb = bpy.data.objects.new('clip', None); link(cb); S['clip'] = cb
    for o, loc in ((box('clip_board', (.25, .34, .012), (0, 0, 0), wood), (0, 0, -.008)), (box('clip_paper', (.215, .29, .003), (0, 0, 0), white), (0, -.01, 0)),
                   (box('clip_clip', (.1, .035, .02), (0, 0, 0), mat('steel', (.6, .6, .62), rough=.3, metal=1.0)), (0, .15, .008))):
        o.parent = cb; o.location = loc
    ftext('clip_t1', 'ALFIE, AGE 6', .024, (0, .085), cb, ink); ftext('clip_t2', '1. A PONY', .03, (0, .02), cb, ink); ftext('clip_t3', '(REAL ONE)', .022, (0, -.025), cb, ink)
    S['socks'] = ftext('clip_socks', 'SOCKS', .058, (0, -.005), cb, mat('stamp_red', hexc(0xd8232a), rough=.5), z=.006); S['socks'].rotation_euler = (0, 0, .3)
    S['stamp'] = group('stamp', [cyl('stamp_h', .022, .022, .08, (0, .06, 0), wood, 12), sb('stamp_b', (.09, .03, .05), (0, .015, 0), mat('rubber', hexc(0x8a1c1c), rough=.6))])
    S['pie'] = cyl('pie_hand', .055, .048, .05, (0, 0, 0), S['pastry'], 12)
    S['pies_fall'] = [cyl(f'pie_f{k}', .055, .048, .05, (0, 0, 0), S['pastry'], 12) for k in range(5)]
    S['p_lob'] = make_present('p_lob', (.24, .18, .22), 2)
    S['p_kick'] = make_present('p_kick', (.6, .5, .55), 1)
    # the sack's contents
    S['rain'] = []
    sizes = [(.5, .4, .45), (.7, .5, .6), (.35, .3, .35), (.9, .6, .7), (.45, .7, .4)]
    for k in range(30):
        size = sizes[k % 5]
        if k == 0: size = (.75, .45, .6)          # through the roof
        if k == 1: size = (.4, .35, .4)           # takes the dish off
        if k == 2: size = (.22, 2.0, .22)         # the javelin
        if k == 3: size = (2.4, 1.5, 1.7)         # lands on the car
        if k == 4: size = (.3, .25, .3)           # bounces off it
        S['rain'].append(dict(obj=make_present(f'rain{k}', size, k), size=size))
    S['soot'] = [ball(f'soot{k}', 1, (0, 0, 0), mat('soot', (.03, .028, .026), rough=.95, alpha=.75), seg=10) for k in range(14)]
    S['roofbits'] = [sb(f'roofbit{k}', (.3, .05, .22), (0, -50, 0), S['snow']) for k in range(10)]


# ---------- the living room ----------
def build_room():
    X = INT_X; wall = mat('room_wall', hexc(0x6f8f84), rough=.8); brick = mat('fp_brick', hexc(0x7a3526), rough=.85); wood = S['wood']
    black = mat('fp_black', (.006, .005, .005), rough=.95); stone = mat('hearth', hexc(0x57534f), rough=.6)
    sb('rm_floor', (7, .1, 7), (X, -.05, 2), mat('rm_floor', hexc(0x6b4a2b), rough=.5)); sb('rm_ceil', (7, .1, 7), (X, 3.0, 2), wall)
    sb('rm_wl', (2.75, 3, .2), (X - 2.125, 1.5, -.1), wall); sb('rm_wr', (2.75, 3, .2), (X + 2.125, 1.5, -.1), wall); sb('rm_wt', (1.5, 1.6, .2), (X, 2.2, -.1), wall)
    sb('rm_l', (.2, 3, 7), (X - 3.4, 1.5, 2), wall); sb('rm_r', (.2, 3, 7), (X + 3.4, 1.5, 2), wall); sb('rm_f', (7, 3, .2), (X, 1.5, 5.4), wall)
    sb('fp_l', (.3, 1.2, .22), (X - .6, .6, .05), brick); sb('fp_r', (.3, 1.2, .22), (X + .6, .6, .05), brick); sb('fp_t', (.9, .35, .22), (X, 1.025, .05), brick)
    sb('fp_back', (1.6, 1.6, .1), (X, .8, -.75), black); sb('fp_il', (.1, 1.6, .8), (X - .5, .8, -.35), black); sb('fp_ir', (.1, 1.6, .8), (X + .5, .8, -.35), black)
    sb('fp_floor', (1.0, .04, .8), (X, .02, -.35), black)
    sb('mantel', (1.75, .09, .36), (X, 1.245, .1), wood); sb('hearth', (1.7, .06, .95), (X, .03, .62), stone); sb('rug', (2.6, .02, 1.6), (X, .01, 2.0), mat('rug', hexc(0x8a1c2c), rough=.95))
    red = mat('stocking', hexc(0xd8232a), rough=.8); fur = bpy.data.materials['fur']; ink = mat('ink', (.04, .04, .045), rough=.5)
    sb('stk_leg', (.17, .36, .06), (X - .38, .93, .3), red); sb('stk_foot', (.26, .14, .06), (X - .335, .76, .3), red); sb('stk_cuff', (.21, .12, .07), (X - .38, 1.12, .3), fur)
    text('stk_t', 'ALFIE', .046, (X - .38, 1.12, .34), red, extrude=.003)
    plate = mat('plate', (.9, .9, .92), rough=.2)
    cyl('plate', .13, .1, .02, (X + .27, .07, .62), plate, 24); cyl('rm_pie', .06, .052, .055, (X + .27, .107, .62), S['pastry'], 14)
    star_pts = ball('rm_pie_top', .028, (X + .27, .135, .62), mat('pastry_d', hexc(0xb07a3a), rough=.7), (1, 1, .3), 8)
    cyl('milk_glass', .04, .034, .13, (X + .37, .125, .45), mat('milk', (.95, .95, .93), rough=.3), 16)
    note = bpy.data.objects.new('note', None); link(note)
    nb = box('note_b', (.34, .2, .004), (0, 0, 0), mat('paper', (.93, .92, .88), rough=.6)); nb.parent = note
    ftext('note_t', 'FOR SANTA\nTHANK YOU x', .042, (0, 0), note, ink, spacing=1.0)
    note.matrix_world = card_matrix((X + .02, .13, .98), (1, 0, 0), (0, .62, -.78))
    area('rm_key', 90, 1.5, (1.0, .78, .55), (X - 1.6, 1.5, 2.6), (X, .5, 0)); area('rm_fill', 25, 2.0, (.6, .7, 1.0), (X + 1.6, 1.0, 2.8), (X, .5, 0))
    point('rm_glow', 6, (1.0, .5, .2), (X, .25, -.25), .1)


def build_camera():
    cam = bpy.data.cameras.new('cam'); cam.sensor_fit = 'VERTICAL'; cam.clip_start = .05; cam.clip_end = 900
    co = link(bpy.data.objects.new('cam', cam)); bpy.context.scene.camera = co
    S['cam'] = co


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    base.setup_render()
    bpy.context.scene.render.use_persistent_data = False       # stale data left black patches in a long run once
    bpy.context.scene.cycles.samples = 12
    build_world(); build_street(); build_sleigh(); build_reindeer(); build_santa(); build_props(); build_room(); build_camera()


# ---------- animation ----------
def backish(k):
    return 0 if k <= 0 else (1 if k >= 1 else 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2)


def blend(a, b, k):
    return {kk: lerp(a.get(kk, 0), b.get(kk, 0), k) for kk in set(a) | set(b)}


_IK = {}


def arm_ik(target, side='R', bend=0.0):
    key = (tuple(round(v, 2) for v in target), side, round(bend, 2))
    if key in _IK:
        return _IK[key]
    best = None; tv = Vector(target)
    for sh in [i * .1 for i in range(-8, 33)]:
        for el in [i * .1 for i in range(0, 27)]:
            for shz in [i * .15 for i in range(-5, 8)]:
                pose = {'sh' + side: sh, 'el' + side: el, 'shz' + side: shz, 'bend': bend}
                d = (fk(pose)['hand' + side] - tv).length + .02 * el
                if best is None or d < best[0]:
                    best = (d, {'sh' + side: sh, 'el' + side: el, 'shz' + side: shz})
    _IK[key] = best[1]
    return best[1]


C = {}
SIT = dict(hipL=1.45, hipR=1.45, kneeL=1.4, kneeR=1.4, hipzL=-.13, hipzR=.13)


def consts():
    if not C:
        C['reinsL'] = arm_ik((-.12, 1.2, .42), 'L')
        C['restR'] = arm_ik((.2, 1.05, .4), 'R')
        C['pieR'] = arm_ik((.25, 1.42, .66), 'R', .3)
        C['faceR'] = arm_ik((.14, 1.48, .34), 'R')
        C['flickR'] = dict(shR=2.9, elR=1.3, shzR=.1)
        C['backR'] = dict(shR=-1.1, elR=.25, shzR=.35)
        C['lobupR'] = dict(shR=1.4, elR=1.9, shzR=.1)
        C['lobbackR'] = dict(shR=3.0, elR=.35, shzR=.1)
        C['clipL'] = arm_ik((-.08, 1.3, .42), 'L')
        C['stampgrabR'] = arm_ik((.5, 1.42, .62), 'R', .3)
        C['stampupR'] = arm_ik((.12, 1.62, .3), 'R')
        C['stampdownR'] = arm_ik((-.05, 1.34, .34), 'R')
        C['throwL'] = dict(shL=.4, elL=.1, shzL=1.7)
        C['grab'] = dict(shL=.9, shR=.9, elL=.3, elR=.3, shzL=.15, shzR=.15)
        C['heave'] = dict(shL=2.7, shR=2.7, elL=.25, elR=.25, shzL=.25, shzR=.25)
        C['hatR'] = arm_ik((.1, 1.66, .22), 'R'); C['mouthR'] = arm_ik((.06, 1.44, .36), 'R'); C['mouthL'] = arm_ik((-.08, 1.42, .38), 'L')
        C['shoveR'] = arm_ik((.5, 1.72, -.08), 'R')
        C['kick'] = dict(hipR=1.75, kneeR=.12, hipL=-.12, kneeL=.1, shzL=1.35, shzR=1.0, shL=-.3, shR=.4, elL=.3, elR=.4)
    return C


def mouth_of(t, spans):
    return (5 if int(t * 12) % 2 else 2) if any(a <= t < b for a, b in spans) else 1


def hook_time(t):
    """Story seconds since the present met the chimney: slow motion until 1.6 s, then full speed."""
    return .10 + .2 * t if t < 1.6 else .42 + (t - 1.6)


def sleigh_matrix(t, bob=True):
    """Story-space matrix of the sleigh."""
    p = (SL_BOMB if t >= T['sack'] else SL_HOOK).copy(); pitch = roll = 0.0
    if bob and T['hook'] <= t:
        p.y += .07 * math.sin(t * 2.1); pitch = .018 * math.sin(t * 2.1 + .8); roll = .012 * math.sin(t * 1.3)
    if t >= JUMP:                                            # lighter by one sack: it leaves without him
        d = t - JUMP; p.x -= 34 * d * d; p.y += 7 * d * d + 1.2 * min(d, .1) / .1 * .0; pitch -= .25 * min(d / .25, 1)
    return Matrix.Translation(p) @ Matrix.Rotation(YAW, 4, 'Y') @ Matrix.Rotation(pitch, 4, 'X') @ Matrix.Rotation(roll, 4, 'Z')


def fall(p0, v, dt, g=15.0, floor=None):
    p = Vector((p0[0] + v[0] * dt, p0[1] + v[1] * dt - .5 * g * dt * dt, p0[2] + v[2] * dt))
    if floor is not None and p.y < floor:
        p.y = floor
    return p


def rain_plan():
    """Where each of the sack's presents is going, worked out once."""
    if 'plan' in C:
        return C['plan']
    plan = []; t0 = T['sack'] - .22
    src = SL_BOMB + Vector((1.45, 1.6, 0))
    for k, d in enumerate(S['rain']):
        w, h, dd = d['size']
        tgt = Vector((-9 + 18 * hsh(k, 31), 0, -2 + 14 * hsh(k, 32))); land_t = None; rest = None
        if k == 0: tgt = Vector((HX[1] - .9, 0, 1.5)); land_t = T['sack'] + .5
        if k == 1: tgt = Vector((HX[1] + 1.7, 0, 1.9)); land_t = T['sack'] + .8
        if k == 2: tgt = Vector((HX[0] - .6, 0, 1.4)); land_t = T['sack'] + 1.1
        if k == 3: tgt = Vector((CAR.x, 0, CAR.z)); land_t = T['sack'] + 1.5
        if k == 4: tgt = Vector((CAR.x + .7, 0, CAR.z)); land_t = T['sack'] + 2.1
        ly = roof_y(tgt.x, tgt.z)
        if k == 3: ly = .78
        if k == 4: ly = 1.9
        ly += h / 2 if k != 2 else h * .32
        start = t0 + .5 * hsh(k, 33) if land_t is None else None
        drop = src.y - ly
        if land_t is None:
            tf = math.sqrt(2 * drop / 15.0) * (.92 + .2 * hsh(k, 34)); start = t0 + .45 * hsh(k, 33); land_t = start + tf
        else:
            tf = math.sqrt(2 * drop / 15.0); start = land_t - tf
        g = 2 * drop / (tf * tf)
        plan.append(dict(start=start, land=land_t, tf=tf, g=g, src=src + Vector((.5 * (hsh(k, 35) - .5), .4 * hsh(k, 36), .5 * (hsh(k, 37) - .5))), tgt=Vector((tgt.x, ly, tgt.z)),
                         spin=Vector((5 * hsh(k, 38), 6 * hsh(k, 39), 4 * hsh(k, 40))), rest=Vector((0, 6.28 * hsh(k, 41), 0))))
    C['plan'] = plan
    return plan


def place(obj, m_story):
    obj.matrix_world = to_b(m_story)


def hide(obj):
    obj.matrix_world = Matrix.Translation((0, 0, -400))


def update(frame):
    mode, t, u = timeline(frame); tn = frame / FPS
    t = min(t, T['title'] - 1e-6)
    c = consts(); santa = S['santa']
    interior = t >= T['chim']
    SM = sleigh_matrix(t); SM0 = sleigh_matrix(t, bob=False)
    R3 = SM.to_3x3()
    place(S['sleigh'], SM)
    L = lambda x, y, z: SM @ Vector((x, y, z))           # sleigh coordinates -> story
    for i, a in enumerate(S['antlers']):
        s_ = (-1, 1)[i]; vis = (T['hook'] <= t < T['a'] or T['clip'] <= t < T['stamp']) and mode != 'team' and not (mode == 'gas' and u < GAS_CUT)
        if vis:
            place(a, SM0 @ Matrix.Translation((s_ * .42 + .2, .36 + .05 * math.sin(t * 6.2 + i * 1.9), 2.55)) @ Matrix.Rotation(.08 * math.sin(t * 3.1 + i), 4, 'Z'))
        else:
            hide(a)
    # --- the hook: the present through house 1's chimney
    hs = hook_time(t) if t < T['hook'] else t - T['hook'] + .82
    cx = HX[0] + CH_DX
    for d in S['bricks']:
        o = d['obj']; row = d['row']
        if row >= 2:
            dt = hs - (4 - row) * .012
            if dt <= 0:
                o.location = B(*d['p0']); o.rotation_euler = (0, 0, 0); continue
            p = fall(d['p0'], d['v'], dt, 15.0); fl = roof_y(p.x, p.z) + .12
            if p.y < fl and dt > .25:
                p.y = fl; o.rotation_euler = tuple(d['spin'] * 1.7)
            else:
                o.rotation_euler = tuple(d['spin'] * dt)
            o.location = B(*p)
        else:                                               # the bottom two rows go at 1.6 s and slide down the roof
            dt = hs - .42
            if dt <= 0:
                o.location = B(*d['p0']); o.rotation_euler = (0, 0, 0); continue
            k = min(dt / .9, 1); zz = d['p0'].z + (1.2 + 2.6 * (d['v'].z + 6) / 12) * ease(k); xx = d['p0'].x + d['v'].x * .12 * k
            o.location = B(xx, roof_y(xx, zz) + .14, zz); o.rotation_euler = tuple(d['spin'] * min(dt, .9) * .8)
    pot = S['pot']; pp = fall((cx, CH_TOP + .2, CH_Z), (1.6, 7.5, 2.2), hs, 15.0)
    pot.location = B(pp.x, max(pp.y, roof_y(pp.x, pp.z) + .15), pp.z); pot.rotation_euler = (hs * 7, hs * 4, 0)
    kick = S['p_kick']
    if t < T['hook'] and hs < .5:
        kp = Vector((cx + .06 - .3 * hs, CH_TOP + .75 - 5.0 * hs, CH_Z + .05)); kick.location = B(*kp); kick.rotation_euler = (.5 + hs * 2, .3, hs * 3)
    else:
        hide(kick)
    for k, o in enumerate(S['soot']):
        if t < T['hook']:
            a = k * 2.4; gk = prog(hs, 0, .25) * (1 - prog(hs, .5, 1.1)); r = (.25 + .3 * hsh(k, 51)) * gk
            o.location = B(cx + math.cos(a) * (.3 + 2.2 * hs) * hsh(k, 52), CH_TOP + .1 + (1.0 + 2.0 * hsh(k, 53)) * hs * 2, CH_Z + math.sin(a) * (.3 + 2.2 * hs) * hsh(k, 54)); o.scale = (r, r, r)
        elif T['leave'] <= t < T['chim']:                    # the puff when he goes into number four's
            d = t - CHIM_IN; a = k * 2.4; gk = prog(d, 0, .12) * (1 - prog(d, .35, .9)); r = (.2 + .22 * hsh(k, 51)) * gk
            o.location = B(HX[2] + CH_DX + math.cos(a) * (.4 + 1.4 * max(d, 0)), CH_TOP + .15 + 1.6 * max(d, 0) * hsh(k, 53), CH_Z + math.sin(a) * (.4 + 1.4 * max(d, 0))); o.scale = (r, r, r)
        elif interior:                                       # and what comes down into the grate
            d = t - (T['chim'] + .1) - .04 * (k % 5); y = 1.5 - 4.0 * max(d, 0) ** 1.5 * 2
            r = .022 + .02 * hsh(k, 51) if d > 0 else 0
            o.location = B(INT_X - .3 + .6 * hsh(k, 52), max(y, .05 + .02 * (k % 3)), -.45 + .4 * hsh(k, 54)); o.scale = (r, r, r)
        else:
            o.scale = (0, 0, 0)
    # --- the snowman at number four
    sq = prog(t, SNOW_HIT, SNOW_HIT + .06)
    b0, b1 = S['sn_body']; hd = S['sn_head']; flat = S['sn_flat']
    if sq <= 0:
        b0.location = B(SNOWMAN.x, .5, SNOWMAN.z); b1.location = B(SNOWMAN.x, 1.25, SNOWMAN.z); b0.scale = b1.scale = (1, 1, 1)
        hd.location = B(SNOWMAN.x, 1.78, SNOWMAN.z); hd.rotation_euler = (0, 0, 0); flat.scale = (0, 0, 0)
        for i, a in enumerate(S['sn_arms']):
            s_ = (-1, 1)[i]; a.location = B(SNOWMAN.x + s_ * .6, 1.35, SNOWMAN.z); a.rotation_euler = (0, s_ * .5, 0); a.scale = (1, 1, 1)
    else:
        b0.scale = b1.scale = (0, 0, 0); flat.location = B(SNOWMAN.x, .04, SNOWMAN.z); flat.scale = (1.05, 1.05, .07)
        d = t - SNOW_HIT; k = ease(prog(d, 0, .75)); roll = 1.45 * k
        hd.location = B(SNOWMAN.x + .25 * k, .28 + .5 * math.sin(math.pi * prog(d, 0, .3)) * (1 - prog(d, 0, .3)), SNOWMAN.z + .3 + roll); hd.rotation_euler = (-roll / .28, 0, 0)
        for i, a in enumerate(S['sn_arms']):
            s_ = (-1, 1)[i]; a.location = B(SNOWMAN.x + s_ * (.9 + .3 * i), .05, SNOWMAN.z + .2 * s_); a.rotation_euler = (0, 0, .6 * s_)
    ps = S['p_snow']
    if t >= T['b']:
        d = t - SNOW_HIT; y = .3 + 34 * max(-d, 0) + (.12 * math.sin(math.pi * prog(d, 0, .25)) if d > 0 else 0)
        ps.location = B(SNOWMAN.x, y, SNOWMAN.z); ps.rotation_euler = (0, 0, .25 + max(-d, 0) * 4)
    else:
        hide(ps)
    # --- the sack's worth, over the street
    dish = S['dish']; dish_p = Vector((HX[1] + 1.7, roof_y(HX[1] + 1.7, 1.9) + .35, 1.9))
    hole = S['hole']; ang = math.atan2(RISE, HD2 + .3)
    plan = rain_plan()
    for k, (d, pl) in enumerate(zip(S['rain'], plan)):
        o = d['obj']
        if t < pl['start'] or t >= T['chim']:
            hide(o); continue
        dt = min(t - pl['start'], pl['tf']); u = dt / pl['tf']
        p = pl['src'].lerp(pl['tgt'], u); p.y = pl['src'].y - .5 * pl['g'] * dt * dt
        landed = t >= pl['land']
        if k == 0 and landed:
            hide(o); continue
        if k == 4 and landed:                                # the last one bounces off the car and into the road
            b = t - pl['land']; p = Vector((pl['tgt'].x + 1.6 * min(b, .7), max(pl['tgt'].y - .9 + 3.2 * b - 7.5 * b * b, .13) if b < .7 else .13, pl['tgt'].z + 1.9 * min(b, .7)))
        o.location = B(*p)
        o.rotation_euler = tuple(pl['rest']) if landed else tuple(pl['spin'] * dt)
        if k == 2:
            o.rotation_euler = (.12, .3, .1) if landed else (0, .3, 0)
    hit0 = t >= plan[0]['land']
    hp_ = Vector((HX[1] - .9, roof_y(HX[1] - .9, 1.5) + .02, 1.5))
    if hit0:
        hole.location = B(*hp_); hole.rotation_euler = (ang, 0, .15); S['hole_bow'].location = B(hp_.x, hp_.y + .2, hp_.z - .28); S['hole_bow'].rotation_euler = (ang, 0, .15)
    else:
        hide(hole); hide(S['hole_bow'])
    for k, o in enumerate(S['roofbits']):
        d = t - plan[0]['land']
        if d < 0 or t >= T['chim']:
            hide(o); continue
        p = fall(hp_, ((hsh(k, 61) - .5) * 5, 3 + 3 * hsh(k, 62), 1 + 3 * hsh(k, 63)), d, 15.0)
        p.y = max(p.y, roof_y(p.x, p.z) + .05); o.location = B(*p); o.rotation_euler = (d * 6, d * 4, k)
    d = t - plan[1]['land']
    if d <= 0:
        dish.location = B(*dish_p); dish.rotation_euler = (ang - .9, 0, -.4)
    else:
        p = fall(dish_p, (2.6, 4.2, 3.4), d, 15.0); p.y = max(p.y, roof_y(p.x, p.z) + .12); dish.location = B(*p); dish.rotation_euler = (d * 9, d * 6, 0) if p.y > .2 else (1.57, 0, .5)
    car = S['car']; crush = prog(t, plan[3]['land'], plan[3]['land'] + .07)
    car.scale = (1 + .08 * crush, 1 + .12 * crush, 1 - .5 * crush)
    on = crush >= 1 and int(t * 4) % 2 == 0 and t < T['chim']
    set_emit(S['car_lamps'], 30 if on else 0); S['car_l'].data.energy = 700 if on else 0
    # --- Santa
    mouth = mouth_of(t, TALK); head = (0, 0, 0); pose = dict(SIT); root_l = SEAT_ROOT.copy(); rot_y = 0.0; root_w = None; bend = 0.0
    pose.update(c['reinsL']); pose.update(c['restR'])
    pie_at = None; lob_at = None; clip_m = None; stamp_at = None; sack_state = 0.0
    if t < T['hook']:                                       # the kick's follow-through
        k = prog(t, 0, T['hook']); pose = dict(c['kick']); pose['hipR'] = lerp(1.75, 1.45, k); pose['bend'] = -.22
        root_l = Vector((-.2, .99, 1.0)); head = (.25, 0, 0); mouth = 3
    elif t < T['a']:
        k = ease(prog(t, T['hook'], T['hook'] + .3)); sit = 1 - k
        root_l = Vector((-.2, lerp(.35, SEAT_ROOT.y, k) - .05 * math.sin(math.pi * prog(t, T['hook'] + .3, T['hook'] + .55)), lerp(.5, SEAT_ROOT.z, k)))
        pose = blend(dict(hipL=.2, hipR=.2, kneeL=.3, kneeR=.3, shzL=.6, shzR=.6), dict(pose), k)
        look = ease(prog(t, 4.2, 4.5)) * (1 - ease(prog(t, 5.3, 5.7)))
        head = (.12 * look, .55 * look, 0)
        pk = ease(prog(t, PIE_PICK - .45, PIE_PICK)); up = ease(prog(t, PIE_PICK + .1, PIE_PICK + .55)); fl = ease(prog(t, PIE_FLICK - .12, PIE_FLICK + .06)); back = ease(prog(t, PIE_FLICK + .15, PIE_FLICK + .5))
        arm = blend(c['restR'], c['pieR'], pk); arm = blend(arm, c['faceR'], up); arm = blend(arm, c['flickR'], fl); arm = blend(arm, c['restR'], back)
        pose.update(arm); bend = .3 * pk * (1 - up)
        if up > 0:
            head = (.22 * up * (1 - fl), -.12 * up * (1 - fl), 0)
        pie_at = 'hand' if PIE_PICK <= t < PIE_FLICK else ('fly' if t >= PIE_FLICK else None)
    elif t < T['b']:
        look = ease(prog(t, LOOK_SAT, LOOK_SAT + .7))
        head = (.1 * look, .6 * look, 0)
        rk = ease(prog(t, REACH, REACH + .5)); upk = ease(prog(t, REACH + .9, REACH + 1.35)); lb = ease(prog(t, LOB - .13, LOB + .05)); back = ease(prog(t, LOB + .15, LOB + .45))
        arm = blend(c['restR'], c['backR'], rk); arm = blend(arm, c['lobupR'], upk); arm = blend(arm, c['lobbackR'], lb); arm = blend(arm, c['restR'], back)
        pose.update(arm)
        lob_at = 'hand' if REACH + .6 <= t < LOB else ('fly' if t >= LOB else None)
    elif t < T['snow']:
        pass
    elif t < T['stamp']:                                    # the list
        pose.update(c['clipL']); head = (.32, 0, 0) if t < T['clip'] else (.3 * (1 - ease(prog(t, STAMP_T + .2, STAMP_T + .5))), 0, 0)
        gk = ease(prog(t, T['clip'] + .2, T['clip'] + .7)); upk = ease(prog(t, T['clip'] + .85, T['clip'] + 1.3)); dn = ease(prog(t, STAMP_T - .1, STAMP_T)); rest = ease(prog(t, STAMP_T + .3, STAMP_T + .6))
        arm = blend(c['restR'], c['stampgrabR'], gk); arm = blend(arm, c['stampupR'], upk); arm = blend(arm, c['stampdownR'], dn); arm = blend(arm, c['restR'], rest)
        pose.update(arm); bend = .3 * gk * (1 - upk)
        th = ease(prog(t, CLIP_THROW - .15, CLIP_THROW + .05)); thb = ease(prog(t, CLIP_THROW + .15, CLIP_THROW + .4))
        pose.update(blend(blend(c['clipL'], c['throwL'], th), c['reinsL'], thb))
        stamp_at = 'dash' if t < T['clip'] + .7 else 'hand'
        if INS[0] <= t < INS[1]:
            pose.update(c['clipL']); pose.update(c['restR']); head = (.32, 0, 0); bend = 0; stamp_at = None
    else:                                                   # the sack
        lookb = ease(prog(t, T['stamp'] + .1, T['stamp'] + .45)) * (1 - ease(prog(t, STAND, STAND + .3)))
        head = (0, 1.0 * lookb, 0)
        up = ease(prog(t, STAND, CLIMB)); on = ease(prog(t, CLIMB, CLIMB + .6)); turn = ease(prog(t, CLIMB + .1, CLIMB + .7))
        gr = ease(prog(t, GRAB - .3, GRAB)); hv = ease(prog(t, HEAVE, HEAVE + .4))
        root_l = Vector((-.1 * on - .2 * (1 - on), lerp(lerp(SEAT_ROOT.y, 0, up), .47, on), lerp(lerp(SEAT_ROOT.z, .6, up), .2, on)))
        rot_y = math.pi * turn
        stand = dict(hipL=.05, hipR=.05, kneeL=.08, kneeR=.08); step = math.sin(math.pi * on) * .9
        pose = blend(dict(SIT), stand, up); pose['hipR'] = pose.get('hipR', 0) + step; pose['kneeR'] = pose.get('kneeR', 0) + step
        arms = blend(blend(dict(shzL=.25, shzR=.25, elL=.3, elR=.3), c['grab'], gr), c['heave'], hv); pose.update(arms)
        bend = .45 * gr * (1 - hv) - .15 * hv
        sack_state = hv
        stamp_at = None
        if t >= T['sack']:
            root_l = Vector((-.1, .47, .2)); rot_y = math.pi; pose = dict(stand); pose.update(c['heave']); bend = -.15; sack_state = 1.0
            drop = ease(prog(t, T['bomb'] - .5, T['bomb'])); pose.update(blend(c['heave'], c['grab'], drop)); bend = lerp(-.15, .1, drop)
    if mode == 'gas':
        pie_at = None
        if u >= GAS_CUT:                                     # it reaches him: back in the seat, a hand flapping at it
            v = u - GAS_CUT; k = ease(prog(v, .25, .55)); k2 = 1 - ease(prog(v, 3.9, 4.4))
            arm = dict(c['faceR']); arm['shzR'] = arm.get('shzR', 0) + .4 * math.sin(tn * 15); pose.update(blend(c['restR'], arm, k * k2))
            head = (-.22 * k * k2, .28 * math.sin(tn * 6.5) * k * k2, 0); bend = -.12 * k * k2
            mouth = (5 if int(tn * 12) % 2 else 2) if any(a <= tn < b for a, b in BAST_TALK) else (3 if v > .3 else 1)
    joint_on = False; ember = 4.0; lighter_on = False; hi = 0.0
    if mode == 'elf':                                        # a smoke; the elf objects; the elf goes back down
        k1 = ease(prog(u, .1, .55)) * (1 - ease(prog(u, 1.2, 1.6))); k2 = ease(prog(u, .7, 1.0)) * (1 - ease(prog(u, 1.2, 1.6)))
        arm = blend(blend(c['restR'], c['hatR'], k1), c['mouthR'], k2 * (1 if k1 > 0 else 0)); pose.update(arm)
        lk = ease(prog(u, .9, 1.2)) * (1 - ease(prog(u, 1.75, 2.1))); pose.update(blend(c['reinsL'], c['mouthL'], lk))
        stamp_at = None
        joint_on = .95 <= u < SPIT; lighter_on = 1.25 <= u < 1.75
        drag = math.sin(math.pi * prog(u, 1.7, 2.5)) + math.sin(math.pi * prog(u, 4.9, BLOW_T)); ember = (1.2 if u >= 1.45 else .6) + 3.5 * drag + (2 if lighter_on else 0)
        turn = ease(prog(u, 5.45, 5.75)) * (1 - ease(prog(u, 8.05, 8.3)))
        hi = ease(prog(u, 2.3, 2.9))                         # and it hits him
        head = (-.1 * math.sin(math.pi * prog(u, 2.5, 3.4)) - .06 * hi, 1.05 * turn + .07 * hi * math.sin(tn * 1.1), .13 * hi * math.sin(tn * 1.6))
        sv = ease(prog(u, SHOVE - .3, SHOVE)) * (1 - ease(prog(u, SHOVE + .35, SHOVE + .7)))
        if sv > 0:
            pose.update(blend({k_: pose.get(k_, 0) for k_ in ('shR', 'elR', 'shzR')}, c['shoveR'], sv))
        mouth = (5 if int(tn * 12) % 2 else 2) if any(a <= tn < b for a, b in KEV_TALK) else (3 if BLOW_T <= u < BLOW_T + .5 or 2.5 <= u < 3.2 else 1)
    if mode == 'plot':                                       # shaking the last of it out, none the wiser
        pose.update(blend(c['grab'], c['heave'], .35 + .3 * math.sin(tn * 10)))
    pose['bend'] = pose.get('bend', 0) + bend
    hat_on = True; specs_on = True; flop = 0.0
    if t >= JUMP and not interior:                           # left behind in mid-air
        base_w = sleigh_matrix(JUMP) @ Vector((-.1, .47, .2))
        d = t - JUMP; rise = .25 * ease(prog(d, 0, .25))
        dropd = max(t - HANG[1], 0)
        root_w = Vector((base_w.x, base_w.y + rise - 22 * dropd * dropd, base_w.z))
        pose = dict(hipL=.25, hipR=-.1, kneeL=.5, kneeR=.2); pose.update(c['grab'])
        head = (.55 * ease(prog(t, HANG[0] + .05, HANG[1])), 0, 0); mouth = 3 if t > HANG[1] else 1
        if dropd > 0:
            pose.update(shzL=2.6, shzR=2.6, shL=0, shR=0)
    if T['leave'] <= t < T['chim']:                          # head first into number four's chimney
        d = t - T['leave']; k = prog(t, T['leave'], CHIM_IN); stop = CH_TOP + .98
        y = lerp(stop + 12, stop, k * k) if k < 1 else stop - .06 * math.sin(math.pi * prog(t, CHIM_IN, CHIM_IN + .2))
        root_w = Vector((HX[2] + CH_DX, y, CH_Z)); a = max(t - CHIM_IN, 0)
        kk = math.sin(a * 2 * math.pi / .4) * math.exp(-a * 1.2) * (1 if a > .15 else 0)
        pose = dict(hipL=.7 * kk, hipR=-.7 * kk, kneeL=.5 * max(kk, 0), kneeR=.5 * max(-kk, 0), shzL=.05, shzR=.05, elL=.05, elR=.05)
        hat_on = False
    if interior:
        d = t - HEAD_IN; y = 1.92 + 14 * max(-d, 0) - .07 * math.sin(math.pi * prog(d, 0, .18)) * (1 if d > 0 else 0)
        root_w = Vector((INT_X, y, -.3)); pose = dict(shzL=.05, shzR=.05, elL=.05, elR=.05)
        hat_on = False; specs_on = False; flop = 1 - ease(prog(t, BLOW, BLOW + .18))
        head = (.0, .05 * math.sin(t * 1.3), 0)
    if root_w is not None:
        upside = t >= T['leave']
        root = Matrix.Translation(root_w) @ (Matrix.Rotation(math.pi, 4, 'Z') if upside else Matrix.Rotation(YAW + math.pi, 4, 'Y')) @ Matrix.Diagonal((*SCALE, 1))
    else:
        root = SM @ person_root(root_l.x, root_l.y, root_l.z, rot_y, scale=SCALE)
    P, M = apply_person(santa, root, pose, head, mouth)
    hips = santa['hips'].matrix_world
    S['belt'].matrix_world = hips @ Matrix.Translation((0, 0, .04)); S['trim'].matrix_world = hips
    S['buckle'].matrix_world = hips @ Matrix.Translation((0, -.128, .045))
    S['hat_on'].scale = (1, 1, 1) if hat_on else (0, 0, 0)
    S['specs_on'].scale = (1, 1, 1) if specs_on else (0, 0, 0)
    S['beard'].rotation_euler = (-2.5 * flop, 0, 0)
    S['joint'].scale = (1.3, 1.3, 1.3) if joint_on else (0, 0, 0); set_emit(S['ember'], ember)
    lit = mode == 'elf' and u >= 1.45
    for nm in ('joint', 'joint_fly'):
        S[nm + '_twist'].scale = (0, 0, 0) if lit else (1, 1, 1)
    # stoned: the eyes roll right round once, then the lids come down, the whites go pink and the pupils drift and cross
    for (s_, ey, pu, e0, p0), lid in zip(S['eyes'], S['lids']):
        if hi <= 0:
            pu.location = p0; pu.scale = (1, 1, 1); lid.scale = (0, 0, 0); continue
        ph = 2 * math.pi * prog(u, 2.4, 2.85)
        roll = math.sin(math.pi * prog(u, 2.4, 2.85))       # how far into the big roll
        yaw = roll * .8 * math.sin(ph) + (1 - roll) * (-s_ * .38 + .22 * math.sin(tn * .9))
        pit = roll * .75 * (1 - math.cos(ph)) * .9 + (1 - roll) * (-.12 + .08 * math.sin(tn * 1.3))
        yaw *= hi; pit *= hi
        pu.location = e0 + .013 * Vector((math.sin(yaw) * math.cos(pit), -math.cos(yaw) * math.cos(pit), math.sin(pit)))
        pu.scale = (1 + .3 * hi,) * 3
        droop = ease(prog(u, 2.8, 2.98))                      # lids wide while they roll, then heavy, with a slow blink now and then
        th = lerp(-1.25, -.2 + .1 * math.sin(tn * 1.4), droop) + .9 * max(0, math.sin(tn * 2.1) - .93) / .07 * droop
        lid.scale = (1, 1, 1); lid.rotation_euler = (th, 0, 0)
    for s_ in (-1, 1):                                       # the glass goes while he is stoned, so the eyes read; the rims stay
        bpy.data.objects[f'specs_on_lens{s_}'].scale = (0, 0, 0) if hi > 0 else (1, 1, 1)
    w = .85 * hi
    S['eyew'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.85 - .05 * w, .85 - .5 * w, .85 - .5 * w, 1)
    if T['snow'] <= t < T['clip'] or INS[0] <= t < INS[1]:   # the list is seen from his eyes: keep his own beard out of the lens
        santa['head'].matrix_world = santa['head'].matrix_world @ Matrix.Diagonal((0, 0, 0, 1))
    hl = M @ P['handL']; hr = M @ P['handR']               # Blender-space hand positions
    hwl = CONV.inverted() @ hl; hwr = CONV.inverted() @ hr  # and in story space
    # hat and glasses once they have left his head
    ho = S['hat_off']
    if T['leave'] <= t < T['chim']:
        d = prog(t, CHIM_IN - .2, CHIM_IN + .9); foot = Vector((HX[2] + CH_DX + .13, CH_TOP + 1.05, CH_Z))
        ho.location = B(foot.x + .5 * math.sin(d * 9) * (1 - d), foot.y + 3.2 * (1 - d) ** 1.3, foot.z); ho.rotation_euler = (.2 * math.sin(d * 9) * (1 - d), 0, 0); ho.scale = (1.2, 1.2, 1.2)
    else:
        ho.scale = (0, 0, 0)
    so = S['specs_off']; cord = S['cord']
    if interior and t >= HEAD_IN:
        neck = Vector((INT_X, root_w.y - 1.5, -.2)); sw = .35 * math.sin((t - HEAD_IN) * 5.2) * math.exp(-(t - HEAD_IN) * .45); Lc = .36
        gp = neck + Vector((math.sin(sw) * Lc + .16, -math.cos(sw) * Lc, .14))
        so.matrix_world = Matrix.Translation(B(*gp)) @ Matrix.Rotation(-sw, 4, 'Y'); so.scale = (1.15, 1.15, 1.15)
        a = B(*(neck + Vector((.16, 0, .14)))); b = B(*gp); dv = b - a
        m = dv.to_track_quat('Z', 'Y').to_matrix().to_4x4(); m.translation = (a + b) / 2
        cord.matrix_world = m @ Matrix.Diagonal((1, 1, dv.length, 1))
    else:
        so.scale = (0, 0, 0); hide(cord)
    # --- things in his hands
    pie = S['pie']
    if pie_at == 'hand':
        pie.location = hl * 0 + hr + Vector((0, 0, .05)); pie.rotation_euler = (0, 0, 0)
    elif pie_at == 'fly':
        d = t - PIE_FLICK; p0 = L(-.05, 1.55, .15); v = R3 @ Vector((-.3, 3.5, -6.5)); pie.location = B(*fall(p0, v, d, 12)); pie.rotation_euler = (d * 14, d * 9, 0)
    else:
        hide(pie)
    lob = S['p_lob']
    if lob_at == 'hand':
        lob.location = hr + Vector((0, 0, .12)); lob.rotation_euler = (0, 0, .3)
    elif lob_at == 'fly':
        d = t - LOB; p0 = L(.05, 1.75, -.2); v = R3 @ Vector((.6, 4.5, -7.5)); lob.location = B(*fall(p0, v, d, 12)); lob.rotation_euler = (d * 9, d * 7, 0)
    else:
        hide(lob)
    # --- the smoke break: lighter, smoke, the spat-out end, and the elf behind the seat
    if lighter_on:
        S['lighter'].location = hl + Vector((0, 0, .04)); S['flame'].location = hl + Vector((0, -.03, .09)); S['flame'].data.energy = 14 + 8 * math.sin(tn * 40)
    else:
        hide(S['lighter']); S['flame'].data.energy = 0
    jf = S['joint_fly']
    if mode == 'elf' and u >= SPIT:
        d = u - SPIT; place(jf, Matrix.Translation(fall(L(-.17, 1.1, .5), R3 @ Vector((-2.6, 2.2, 1.2)), d, 12)) @ Matrix.Rotation(d * 20, 4, 'X'))
    else:
        hide(jf)
    for k, o in enumerate(S['smoke']):
        r = 0; p = Vector((0, 0, 0))
        if mode == 'elf':
            if k < 3 and .95 <= u < SPIT:                    # a thin thread off the end of it
                cyc = (u * .9 + k / 3) % 1; jw = santa['head'].matrix_world @ S['joint'].matrix_basis @ Vector((0, 0, .11))
                tip = Vector((jw.x, jw.z, -jw.y)); r = .012 + .03 * cyc * (1 - cyc) * 2
                place(o, Matrix.Translation(tip + Vector((.03 * math.sin(u * 3 + k), .02 + .45 * cyc, 0)))); o.scale = (r, r, r); continue
            elif 3 <= k < 9:                                 # the first long breath out, up at the sky
                d = u - 2.5 - .05 * (k - 3)
                if 0 < d < 2.2:
                    p = Vector((-.2 - .28 * d + .2 * (hsh(k, 95) - .5) * d, 1.1 + .22 * d, .6 + .3 * d ** .7)); r = (.03 + .05 * d) * (1 - prog(d, 1.4, 2.2))
            elif k >= 9:                                     # the second one, into the elf's face
                d = u - BLOW_T - .04 * (k - 9)
                if 0 < d < 1.6:
                    kk = ease(prog(d, 0, .4)); q = Vector((.42, 1.3, .22)) + Vector((.14 * math.cos(k * 1.3 + d), .12 * math.sin(k * 2.1 + d), .1))
                    p = Vector((-.14, 1.08, .5)).lerp(q, kk); r = (.03 + .06 * kk) * (1 - prog(d, 1.0, 1.6))
        if r > 0:
            place(o, SM @ Matrix.Translation(p)); o.scale = (r, r, r)
        else:
            o.scale = (0, 0, 0)
    elf = S['elves'][0]
    if mode == 'elf':
        up = backish(prog(u, ELF_UP, ELF_UP + .3)) * (1 - ease(prog(u, SHOVE - .05, SHOVE + .25)))
        talk = any(a <= tn < b for a, b in ELF_TALK); cough = BLOW_T + .35 <= u < SHOVE
        wag = .9 + .35 * math.sin(tn * 16) if talk else (.2 if not cough else .5 + .3 * math.sin(tn * 22))
        em = SM @ Matrix.Translation((.42, lerp(-.45, .44, up) + (.02 * math.sin(tn * 30) if cough else 0), .08)) @ Matrix.Rotation(-.45, 4, 'Y')
        pose_elf(elf, em, arms=(.15, wag), talk=(.5 + .5 * math.sin(tn * 38)) if talk else (.6 if cough else 0), head=(.1 if cough else 0, -.3))
    else:
        hide(elf['root'])
    # two more come out with the sack's worth
    for j, e in enumerate(S['elves'][1:]):
        t0 = T['sack'] - .05 + .25 * j; land = T['sack'] + (1.3, 1.85)[j]
        tgt = (Vector((HX[2] - .5, roof_y(HX[2] - .5, 1.6) + .12, 1.6)), Vector((2.9, .75, 6.3)))[j]
        if not (t0 <= t < T['bomb'] + .05) or mode == 'plot':
            hide(e['root']); continue
        src = SL_BOMB + Vector((1.45, 1.6, 0)); uu = min((t - t0) / (land - t0), 1); p = src.lerp(tgt, uu); p.y = src.y - (src.y - tgt.y) * uu * uu
        sc = Matrix.Diagonal((2.0, 2.0, 2.0, 1))
        if t < land:
            m = Matrix.Translation(p) @ Matrix.Rotation(t * (7 + 3 * j), 4, 'X') @ Matrix.Rotation(t * 3, 4, 'Z') @ sc; fl = 2.2 + .9 * math.sin(t * 30 + j)
            pose_elf(e, m, arms=(fl, 2.4 - fl * .3), talk=1.0)
        elif j == 0:                                         # face down on number four's roof
            pose_elf(e, Matrix.Translation(p) @ Matrix.Rotation(math.pi / 2 + math.atan2(RISE, HD2 + .3), 4, 'X') @ sc, arms=(1.5, 1.5))
        else:                                                # head first in the snow outside it, legs going
            pose_elf(e, Matrix.Translation(p + Vector((0, .55, 0))) @ Matrix.Rotation(math.pi + .25 * math.sin(t * 22), 4, 'Z') @ sc, arms=(.2, .2))
    clip = S['clip']
    if mode == 'elf':
        hide(clip)
    elif T['snow'] <= t < CLIP_THROW:
        pos = hwl + R3 @ Vector((.02, .1, .03))
        clip.matrix_world = card_matrix(pos, R3 @ Vector((-1, 0, 0)), R3 @ Vector((0, .82, .57)))
    elif CLIP_THROW <= t < T['stamp'] + .5:
        d = t - CLIP_THROW; p = fall(L(-.75, 1.15, .65), R3 @ Vector((-6, 3.0, .5)), d, 12)
        clip.matrix_world = card_matrix(p, R3 @ Vector((-1, 0, 0)), R3 @ Vector((0, .82, .57))) @ Matrix.Rotation(d * 14, 4, 'X') @ Matrix.Rotation(d * 9, 4, 'Z')
    else:
        hide(clip)
    S['socks'].scale = (1, 1, 1) if t >= STAMP_T else (0, 0, 0)
    st = S['stamp']
    if stamp_at == 'hand':
        st.matrix_world = Matrix.Translation(hr) @ to_b(Matrix.Rotation(YAW, 4, 'Y') @ Matrix.Rotation(-1.2 * (ease(prog(t, STAMP_T - .1, STAMP_T)) - ease(prog(t, STAMP_T + .3, STAMP_T + .6))), 4, 'X')) @ Matrix.Translation(B(0, -.05, 0))
    elif t < T['sack']:
        place(st, SM @ Matrix.Translation((.34, .985, .92)))
    else:
        hide(st)
    # --- the sack
    sack = S['sack']
    if t < T['leave']:
        hv = sack_state
        sm = Matrix.Translation((0, 1.32 + 1.75 * hv, -.95 - .75 * hv)) @ Matrix.Rotation(-2.75 * hv, 4, 'X')
        empt = prog(t, T['sack'] - .1, T['sack'] + .7)
        place(sack, SM @ sm @ Matrix.Diagonal((1 - .35 * empt, 1 - .2 * empt, 1 - .55 * empt, 1)))
        if t >= JUMP:
            mid = CONV.inverted() @ ((hl + hr) / 2)
            place(sack, Matrix.Translation(mid + Vector((0, -.5, 0))) @ Matrix.Diagonal((.5, .75, .2, 1)))
    else:
        hide(sack)
    # --- the satnav
    sat = S['sat']; scr_on = 6 + (5 if any(a <= t < b for a, b in SAT_TALK) and int(t * 9) % 2 else 0)
    set_emit(S['screen'], scr_on)
    which = 0 if t < T['a'] else (1 if t < T['chim'] else 2)
    for k, o in enumerate(S['sat_txt']):
        o.scale = (1, 1, 1) if k == which else (0, 0, 0)
    S['sat_stalk'].scale = (1, 1, 1)
    if interior:
        d = t - (SAT_BONK - .12); rest = Vector((INT_X - .25, .1, .66))
        if d < 0:
            hide(sat); S['sat_l'].data.energy = 0
        else:
            hitp = Vector((INT_X - .1, .62, -.12))
            if d < .12:
                p = Vector((hitp.x, hitp.y + 9 * (.12 - d), hitp.z)); m = Matrix.Translation(p) @ Matrix.Rotation(d * 30, 4, 'X')
            else:
                b = d - .12; k = min(b / .45, 1); p = hitp.lerp(rest, k); p.y += .45 * math.sin(math.pi * k) * (1 - .3 * k)
                tumble = (1 - k)
                m = Matrix.Translation(p) @ Matrix.Rotation(.25, 4, 'Y') @ Matrix.Rotation(-.95 + 7 * tumble, 4, 'X')
            place(sat, m); S['sat_l'].location = B(p.x, p.y + .15, p.z + .15); S['sat_l'].data.energy = 3
    elif t >= JUMP + .05:
        d = t - JUMP - .05; p0 = sleigh_matrix(JUMP) @ Vector((.64, 1.28, 1.0)); S['sat_stalk'].scale = (0, 0, 0)
        p = Vector((p0.x - 3.0 * min(d, .5) + 1.2, p0.y + 5.0 * 0 + 2.5 - 16 * max(d - .35, 0) ** 2, p0.z - .7))
        place(sat, Matrix.Translation(p) @ Matrix.Rotation(d * 11, 4, 'X') @ Matrix.Rotation(d * 7, 4, 'Z')); S['sat_l'].data.energy = 0
    else:
        place(sat, SM @ Matrix.Translation((.64, 1.28, 1.0)) @ Matrix.Rotation(math.pi + .45, 4, 'Y') @ Matrix.Rotation(.12, 4, 'X'))
        S['sat_l'].location = B(*L(.35, 1.3, .8)); S['sat_l'].data.energy = 5
    for k, o in enumerate(S['pies_fall']):
        d = t - JUMP - .03 * k
        if d < 0 or t >= T['leave']:
            hide(o); continue
        p0 = sleigh_matrix(JUMP) @ Vector((.05 + .08 * k - .2, 1.05, .95)); p = fall(p0, (-1.5 + .5 * k, 1.5 + .3 * k, .3 * (k - 2) + 1.2), d, 14)
        o.location = B(*p); o.rotation_euler = (d * 12, d * 8, k)
    pose_deer(tn, SM, mode, u, t >= T['leave'])
    set_camera(t, SM0)
    Lp = lambda x, y, z: tuple(SM0 @ Vector((x, y, z)))
    if mode == 'team':
        pos, look = aim(Lp(1.4, 1.5, 11.8), Lp(-.15, .45, 4.2), 46)
        moon_behind(pos, Lp(-.6, 2.6, -1.5), r=24); snow(Lp(.5, .8, 6), (3, 3, 4), (0, -.35), tn, .02)
    elif mode == 'gas' and u < GAS_CUT:
        pos, look = aim(Lp(2.5, 1.6, 1.0), Lp(.5, .7, 4.0), 40)
        moon_behind(pos, Lp(-1.5, 2.2, 9), r=22); snow(Lp(.6, .8, 4), (2, 2, 2.5), (0, -.35), tn, .012)
    elif mode == 'gas':
        snow(Lp(0, 1.2, .6), (2.2, 2.2, 2.6), (0, -.35), tn, .012)
    elif mode == 'elf':
        hw = santa['head'].matrix_world.translation; hs = Vector((hw.x, hw.z, -hw.y)) + Vector((0, .01, 0))   # his face, story coords
        o0 = Vector(Lp(0, 0, 0)); kz = ease(prog(u, 1.9, 2.6)) * (1 - ease(prog(u, 3.0, 3.1)))   # push in on the drag, snap out on the elf
        pos = Vector(Lp(.06, 1.4, 3.1)).lerp(hs + Vector(Lp(.07, .08, 1.25)) - o0, kz); look = Vector(Lp(.06, .86, 0)).lerp(hs, kz)
        aim(tuple(pos), tuple(look), lerp(38, 25, kz)); snow(Lp(0, 1.2, .6), (2.2, 2.2, 2.6), (0, -.35), tn, .012)
    elif mode == 'plot':
        pos, look = aim(Lp(1.0, .9, 11.4), Lp(0, .62, 6.4), 44)
        moon_behind(pos, Lp(-.8, 2.4, -2), r=24); snow(Lp(.5, .8, 7), (3, 3, 3), (0, -.35), tn, .02)


# ---------- cameras ----------
def aim(pos, look, fov):
    cam = S['cam']; p = B(*pos); l = B(*look)
    cam.location = p; cam.rotation_euler = (l - p).to_track_quat('-Z', 'Y').to_euler()
    cam.data.angle = math.radians(fov)
    return Vector(pos), Vector(look)


def moon_behind(pos, through, dist=150, r=20):
    """Puts the moon on the line from the camera through a point, so it sits behind the sleigh."""
    d = (Vector(through) - Vector(pos)).normalized(); c = Vector(pos) + d * dist
    S['moon'].location = B(*c); S['moon'].scale = (r, r, 1)
    S['moon'].rotation_euler = (B(*(-d))).to_track_quat('Z', 'Y').to_euler()
    right = d.cross(Vector((0, 1, 0))).normalized(); up = right.cross(d)
    for k, (o, (u, v)) in enumerate(zip(S['craters'], ((-.4, .3), (.35, .45), (.1, -.5), (.5, -.15), (-.3, -.35)))):
        o.location = B(*(c + (right * u + up * v) * r - d * .5)); o.scale = (r, r, 1); o.rotation_euler = S['moon'].rotation_euler


def snow(centre, half, drift, t, size=.02):
    for k, o in enumerate(S['flakes']):
        u = Vector(((hsh(k, 71) * 2 + drift[0] * t * (.7 + .6 * hsh(k, 74))) % 2 - 1, (hsh(k, 72) * 2 + drift[1] * t * (.7 + .6 * hsh(k, 75))) % 2 - 1, (hsh(k, 73) * 2) % 2 - 1))
        o.location = B(centre[0] + u.x * half[0], centre[1] + u.y * half[1], centre[2] + u.z * half[2])
        r = size * (.6 + .8 * hsh(k, 76)); o.scale = (r, r, r)


def set_camera(t, SM0):
    Lp = lambda x, y, z: tuple(SM0 @ Vector((x, y, z)))
    sl = SM0.to_translation()
    if t < T['hook']:                                        # low on the street, looking up past house 1's chimney at the sleigh and the moon
        k = t / T['hook']
        pos, look = aim((-3.7, 6.9, lerp(6.3, 5.9, k)), (-3.7, 8.1, -.3), 61)
        moon_behind(pos, (sl.x - .9, sl.y + 2.0, sl.z), r=38); snow(look, (5, 5, 4), (.02, -.05), t, .022)
    elif t < T['a'] or (T['clip'] <= t < T['stamp'] and not INS[0] <= t < INS[1]):   # front on, from over the reindeer
        up = .35 * (1 - ease(prog(t, T['hook'], T['hook'] + .3))) if t < T['a'] else 0   # follow him down as he drops into the seat
        pos, look = aim(Lp(-.12, 1.4 + up, 3.1), Lp(-.12, .86 + up, 0), 38)
        moon_behind(pos, Lp(.9, 2.6, -2.5), r=22); snow(Lp(0, 1.2, .6), (2.2, 2.2, 2.6), (0, -.35), t, .012)
    elif t < T['b']:                                         # three-quarter from the passenger side, the satnav in front
        pos, look = aim(Lp(1.0, 1.5, 3.7), Lp(.1, 1.2, .25), 38)
        moon_behind(pos, Lp(-2.2, 2.6, -1.6), r=22); snow(Lp(.3, 1.2, .8), (2.2, 2.2, 2.2), (0, -.35), t, .012)
    elif t < T['snow']:                                      # number four's garden
        sh = .06 * math.sin((t - SNOW_HIT) * 80) * (1 if 0 <= t - SNOW_HIT < .1 else 0)
        pos, look = aim((SNOWMAN.x + 2.4, 5.2 + sh, 11.8), (SNOWMAN.x, .9, SNOWMAN.z + .5), 40)
        snow(look, (5, 4, 5), (.03, -.3), t, .028)
    elif t < T['clip'] or INS[0] <= t < INS[1]:              # the list, over his nose
        sh = .03 * math.sin((t - STAMP_T) * 70) * math.exp(-(t - STAMP_T) * 14) if t >= STAMP_T else 0
        pos, look = aim(Lp(-.2, 1.52 + sh, .42), Lp(-.31, 1.0 + sh, .82), 50 if t < T['clip'] else 44)
        snow(Lp(-.2, 1.2, 1.2), (1.5, 1.5, 1.5), (0, -.35), t, .008)
    elif t < T['sack']:                                      # from the footwell, up past him to the sack
        k = prog(t, T['stamp'], T['sack'])
        pos, look = aim(Lp(1.25, lerp(2.2, 2.35, k), lerp(3.3, 3.1, k)), Lp(-.05, 1.75, -.4), 46)
        moon_behind(pos, Lp(-2.6, 3.0, -3.2), r=22); snow(Lp(0, 1.5, 0), (2.2, 2.4, 2.4), (0, -.35), t, .012)
    elif t < T['bomb']:                                      # the whole street
        hits = [p['land'] for p in rain_plan()[:5]]; sh = sum(.12 * math.sin((t - h) * 70) for h in hits if 0 <= t - h < .13)
        pos, look = aim((.6, 3.6 + sh, 27.0), (.6, 7.2, 0), 54)
        moon_behind(pos, (sl.x + .3, sl.y + 2.2, sl.z), r=30); snow(look, (10, 9, 8), (.02, -.2), t, .05)
    elif t < T['leave']:                                     # side on, on the sleigh
        b = sleigh_matrix(JUMP, bob=False)
        pos, look = aim(tuple(b @ Vector((6.2, 1.9, .1))), tuple(b @ Vector((0, 1.75, .1))), 44)
        moon_behind(pos, tuple(b @ Vector((-30, 6.0, -3.5))), r=26); snow(look, (3, 3, 3), (.05, -.3), t, .016)
    elif t < T['chim']:                                      # the roof of number four
        sh = .08 * math.sin((t - CHIM_IN) * 80) * (1 if 0 <= t - CHIM_IN < .13 else 0)
        pos, look = aim((HX[2] + 2.7, 7.9 + sh, 7.2), (HX[2] + CH_DX, 7.25, CH_Z), 29)
        moon_behind(pos, (HX[2] - .6, 9.6, -6), r=22); snow(look, (7, 6, 7), (.03, -.25), t, .036)
    else:                                                    # the living room
        pos, look = aim((INT_X - .03, .62, 3.15), (INT_X - .03, .58, 0), 37)
        snow((0, -90, 0), (1, 1, 1), (0, 0), t)
