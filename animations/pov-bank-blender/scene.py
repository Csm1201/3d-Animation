"""Life as a GTA 6 NPC, Ep. 8: "The Inside Job". Blender/Cycles scene, first person throughout.

We look through the eyes of someone in a pink hoodie holding up a bank. The cashier calls him Gary and tells him he is late;
an iced coffee comes up into frame: it is the NPC, robbing the bank he works at as his way of quitting. Then the real player
drives through the doors, sends him backwards through the glass of his own window into his own chair, and robs him there.
The camera is the character: two pink sleeves, a toy pistol and the coffee are placed in camera space every frame.
Reuses Ep. 1's materials and character rig from animations/fantastic-blender/scene.py (imported as `base`).
Story coordinates: x right, y up, z towards the front doors (the counter is at z = 0); B() converts to Blender.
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
from ep1_scene import (B, CONV, S, apply_person, box, box_mesh, clamp, cyl_mesh, ease, emissive, fk, hexc, hsh,  # noqa: E402
                       lerp, link, make_car, make_person, mat, new_obj, person_root, pose_of, prog, set_emit, sphere_mesh, tube_mesh)

FPS, DUR = 30, 18.15
base.FPS = FPS
# timeline (seconds). The hook is the car coming through the doors at us, slowed down; then a rewind; then the story in order.
T = dict(hookEnd=2.0, rewindEnd=2.5, title=17.25)
LINES = dict(late=2.75, quit=6.05, bollocks=8.35, notquit=13.7, shutup=15.4)
TALK_L = [(2.89, 4.48), (4.68, 5.5), (13.8, 15.28)]          # Linda's spoken spans (from the voice files)
CUP_UP = 5.35                     # the coffee comes up into frame: it is him
FLIP = 6.5                        # ROBBERIES TODAY: 3 -> 4
CASH_OUT = 6.9                    # two bundles come through the slot
SWEEP = (7.3, 7.85)               # the gun hand sweeps them into the bag
TURN = (8.1, 8.4)                 # he turns to leave
HIT = 9.9                         # the car gets to him
V_CAR, A_CAR = 11.0, 40.0         # its speed (m/s) and how hard it brakes afterwards
LAND = 11.55                      # he lands in his own chair
SIP2 = (11.95, 12.5)
GETOUT = 12.0                     # the player gets out of the car...
ATWIN = 13.5                      # ...and is at window 2 with the bag
LOOK = (13.75, 15.3)              # he looks round at Linda
SHOT = 17.2
FOV = 64

W1X, W2X = -1.4, .4               # the two windows (Linda's, his)
TOP = 1.05                        # counter top
GLASS_Z = .2
PZ = -1.7                         # the wall behind the staff
GX, GZ0, HITZ = -1.3, 1.05, 3.0   # where he stands at window 1; how far he has walked when the car arrives
DOORX, DOORZ = -1.3, 7.0
EYE = 1.6
CHAIR = Vector((W2X, 1.38, -.85))  # his eyes once he is sitting in his chair
NOSE0 = HITZ + .35                # the car's nose at the moment of impact
SMASH = HIT - (DOORZ - NOSE0) / V_CAR      # its nose goes through the doors
HOOK_S = (SMASH + .12, HIT - .012)         # the stretch of story time the hook shows in slow motion
THRU_K = (HITZ - GLASS_Z) / (HITZ - CHAIR.z)
THRU = HIT + THRU_K * (LAND - HIT)         # he goes through the glass of window 2
BAG_REST = Vector((.25, .16, 2.3))         # where the bag ends up on the floor
PL_WIN = Vector((W2X - .02, 0, 1.0))       # where the player stands to rob him
PAD1 = Vector((W1X + .16, TOP, -.16))      # Linda's forms
PAD2 = Vector((-.42, TOP, -.3))            # the pile she stamps while she leans over to look at him
L1 = Vector((W1X, 0, -.62)); L2 = Vector((-.72, 0, -.66)); L2_ROT = 1.25


def sb(name, size, loc, m, rot=(0, 0, 0)):
    """Box in story coords: size (w, h, d) and centre (x, y, z)."""
    return box(name, (size[0], size[2], size[1]), B(*loc), m, rot=rot)


def text(name, body, size, loc, m, extrude=.004, rot=(math.pi / 2, 0, 0), spacing=1.0):
    """Text facing story +z (the lobby); rot=(pi/2, 0, pi) faces the staff side."""
    cu = bpy.data.curves.new(name, 'FONT'); cu.body = body; cu.size = size; cu.extrude = extrude
    cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.space_line = spacing
    o = new_obj(name, cu, m); o.location = B(*loc); o.rotation_euler = rot
    return o


def ring_mesh(name, r_in, r_out, depth, n=56):
    """Annulus facing story +z (Blender -y), centred on the origin."""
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
    for p in me.polygons:
        p.use_smooth = True
    return me


def disc(name, r, depth, m, loc, n=48):
    o = new_obj(name, cyl_mesh(name, r, r, depth, n), m, smooth=True); o.location = B(*loc); o.rotation_euler = (math.pi / 2, 0, 0)
    return o


def area(name, energy, size, color, loc, look, cam_visible=False):
    lt = bpy.data.lights.new(name, 'AREA'); lt.energy = energy; lt.size = size; lt.color = color
    o = link(bpy.data.objects.new(name, lt)); o.location = B(*loc); o.visible_camera = cam_visible
    o.rotation_euler = (B(*look) - o.location).to_track_quat('-Z', 'Y').to_euler()
    return o


# ---------- the set ----------
def build_room():
    cream = mat('wall_cream', hexc(0xc9b48c), rough=.8); green = mat('wall_green', hexc(0x1d4a3c), rough=.55)
    wood = mat('bank_wood', hexc(0x5a3420), rough=.4, coat=.4); brass = mat('brass', hexc(0xd0a040), rough=.25, metal=1.0)
    marble = mat('marble', hexc(0xece6da), rough=.12); dark = mat('tile_dark', hexc(0x2a2f33), rough=.15)
    steel = mat('steel', (.55, .57, .6), rough=.3, metal=1.0)
    S.update(steel=steel, brass=brass, wood=wood, marble=marble, dark=dark)
    for i in range(-4, 5):
        for j in range(-2, 7):
            sb(f'tile{i}_{j}', (1.0, .04, 1.0), (i + .25, -.02, j + .5), marble if (i + j) % 2 else dark)
    sb('ceiling', (9, .1, 10), (0, 4.25, 2.6), cream)
    for z in (-.6, 1.6, 3.8, 6.0):
        sb(f'beam{z}', (9, .22, .3), (0, 4.1, z), wood)
    for nm, x in (('left', -3.6), ('right', 4.3)):
        sb(f'wall_{nm}', (.2, 4.3, 10), (x, 2.15, 2.6), cream); sb(f'wain_{nm}', (.24, 1.2, 10), (x + (.02 if x < 0 else -.02), .6, 2.6), green)
    # the wall behind the staff, with a recess for the employee of the month
    rx0, rx1, ry0, ry1 = -1.0, -.2, 1.72, 2.74
    sb('back_l', (rx0 + 3.6, 4.3, .2), ((rx0 - 3.6) / 2, 2.15, PZ - .1), cream)
    sb('back_r', (4.3 - rx1, 4.3, .2), ((rx1 + 4.3) / 2, 2.15, PZ - .1), cream)
    sb('back_t', (rx1 - rx0, 4.3 - ry1, .2), ((rx0 + rx1) / 2, (4.3 + ry1) / 2, PZ - .1), cream)
    sb('back_b', (rx1 - rx0, ry0, .2), ((rx0 + rx1) / 2, ry0 / 2, PZ - .1), cream)
    sb('wain_back', (7.9, 1.2, .04), (.35, .6, PZ + .02), green)
    sb('niche_back', (1.0, 1.3, .05), ((rx0 + rx1) / 2, (ry0 + ry1) / 2, PZ - .62), mat('niche_back', hexc(0xffc93a), rough=.6))
    for k in range(8):                                     # a sunburst behind his head
        a = k * math.pi / 8
        sb(f'niche_ray{k}', (1.5, .07, .01), ((rx0 + rx1) / 2, 2.36, PZ - .59), mat('niche_ray', hexc(0xff8a1f), rough=.6), rot=(0, a, 0))
    for nm, size, loc in (('t', (rx1 - rx0 + .16, .08, .1), ((rx0 + rx1) / 2, ry1 + .04, PZ + .03)), ('b', (rx1 - rx0 + .16, .08, .1), ((rx0 + rx1) / 2, ry0 - .04, PZ + .03)),
                          ('l', (.08, ry1 - ry0, .1), (rx0 - .04, (ry0 + ry1) / 2, PZ + .03)), ('r', (.08, ry1 - ry0, .1), (rx1 + .04, (ry0 + ry1) / 2, PZ + .03))):
        sb(f'niche_fr{nm}', size, loc, brass)
    nl = bpy.data.lights.new('niche_l', 'POINT'); nl.energy = 26; nl.color = (1.0, .95, .85); nl.shadow_soft_size = .2
    link(bpy.data.objects.new('niche_l', nl)).location = B((rx0 + rx1) / 2, 2.62, PZ - .12)
    ink = mat('sign_ink', (.05, .04, .04), rough=.5)
    text('eotm', 'EMPLOYEE OF THE MONTH', .074, ((rx0 + rx1) / 2, ry1 + .19, PZ + .012), ink, extrude=.004)
    text('eotm_name', 'GARY', .15, ((rx0 + rx1) / 2, ry0 - .2, PZ + .012), mat('sign_red', hexc(0xc01820), rough=.5), extrude=.006)
    text('eotm_years', '(19 YEARS RUNNING)', .06, ((rx0 + rx1) / 2, ry0 - .345, PZ + .012), ink)
    # the tally board on the other side of Linda
    bx = -2.15
    sb('tally_board', (.8, .78, .04), (bx, 2.28, PZ + .02), mat('tally_board', (.06, .06, .07), rough=.5))
    sb('tally_edge', (.86, .84, .02), (bx, 2.28, PZ + .005), brass)
    white = emissive('tally_white', (1.0, .95, .85), 1.4)
    text('tally_t', 'ROBBERIES\nTODAY', .095, (bx, 2.5, PZ + .045), white, spacing=.95)
    sb('tally_card', (.34, .34, .012), (bx, 2.1, PZ + .045), mat('tally_card', (.93, .92, .86), rough=.6))
    flap = bpy.data.objects.new('flap', None); link(flap); flap.location = B(bx, 2.1, PZ + .055); S['flap'] = flap
    S['num'] = []
    for n in ('3', '4'):
        cu = bpy.data.curves.new(f'num{n}', 'FONT'); cu.body = n; cu.size = .3; cu.extrude = .003; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'
        o = new_obj(f'num{n}', cu, mat('tally_num', hexc(0xc01820), rough=.5)); o.parent = flap; o.rotation_euler = (math.pi / 2, 0, 0); S['num'].append(o)
    text('bank_name', 'BRICKFIELD MUTUAL', .2, (.9, 3.35, PZ + .02), brass, extrude=.02)
    text('bank_small', 'Your money is probably fine', .07, (.9, 3.13, PZ + .012), ink)
    # the vault, shut, and the alarm over it
    vx, vy = 2.9, 1.35
    new_obj('vault_collar', ring_mesh('vault_collar', .95, 1.2, .2), steel).location = B(vx, vy, PZ + .05)
    disc('vault_door', .97, .16, steel, (vx, vy, PZ + .08), 64)
    disc('vault_face', .8, .06, mat('door_dark', (.2, .21, .23), rough=.35, metal=1.0), (vx, vy, PZ + .17), 64)
    new_obj('vault_wheel', ring_mesh('vault_wheel', .28, .33, .05), brass).location = B(vx, vy, PZ + .26)
    for k in range(3):
        sb(f'vault_spoke{k}', (.6, .04, .04), (vx, vy, PZ + .26), brass, rot=(0, k * math.pi / 3, 0))
    S['beacon'] = emissive('beacon', (1.0, .1, .05), 0.0)
    new_obj('beacon', sphere_mesh('beacon', .11, 16, 10), S['beacon'], smooth=True).location = B(vx, 2.85, PZ + .14)
    sb('beacon_base', (.2, .08, .2), (vx, 2.74, PZ + .1), dark)
    bl = bpy.data.lights.new('beacon_l', 'POINT'); bl.energy = 0; bl.color = (1.0, .12, .06); bl.shadow_soft_size = .3
    S['beacon_l'] = bl; link(bpy.data.objects.new('beacon_l', bl)).location = B(vx - .3, 2.7, PZ + 1.0)
    # the counter: wood front, marble top, brass-framed glass. Window 1 is Linda's, window 2 is his.
    x0, x1 = -3.5, 1.5
    sb('counter', (x1 - x0, TOP - .04, .9), ((x0 + x1) / 2, (TOP - .04) / 2, .05), wood)
    sb('counter_top', (x1 - x0 + .1, .05, 1.02), ((x0 + x1) / 2 + .02, TOP - .025, .05), marble)
    sb('counter_end', (.12, 2.4, 1.0), (x1 + .06, 1.2, .05), wood)
    for k in range(7):
        sb(f'counter_panel{k}', (.5, .7, .02), (x0 + .45 + k * .7, .52, .51), green)
    sb('counter_kick', (x1 - x0, .1, .03), ((x0 + x1) / 2, .05, .52), brass)
    posts = (x0, -2.35, -.5, 1.3)
    for k, x in enumerate(posts):
        sb(f'screen_post{k}', (.05, 1.4, .05), (x, TOP + .7, GLASS_Z), brass)
    sb('screen_rail', (x1 - x0 - .15, .05, .05), ((x0 + posts[-1]) / 2, TOP + 1.4, GLASS_Z), brass)
    glass = mat('screen_glass', (.8, .9, .95), rough=.03, alpha=.03)
    sb('screen0', (posts[1] - posts[0] - .05, 1.37, .012), ((posts[0] + posts[1]) / 2, TOP + .69, GLASS_Z), glass)
    sb('screen1', (posts[2] - posts[1] - .05, 1.17, .012), ((posts[1] + posts[2]) / 2, TOP + .79, GLASS_Z), glass)     # a slot under Linda's
    sb('closed', (.5, .16, .02), (-2.9, TOP + .09, .3), wood, rot=(-.2, 0, 0))
    text('closed_t', 'CLOSED', .075, (-2.9, TOP + .095, .318), brass, rot=(math.pi / 2 - .2, 0, 0))
    # window 2's glass is made of the pieces it breaks into
    cg = mat('chunk_glass', (.7, .9, .97), rough=.04, alpha=.13); S['chunk_glass'] = cg
    S['wchunks'] = []
    nx, ny = 9, 7; cw = (posts[3] - posts[2] - .05) / nx; ch = 1.37 / ny
    for i in range(nx):
        for j in range(ny):
            x = posts[2] + .025 + (i + .5) * cw; y = TOP + (j + .5) * ch
            r = math.hypot((x - W2X) / .56, (y - 1.92) / .5) + .35 * (hsh(i, j + 40) - .5)
            o = sb(f'wchunk{i}_{j}', (cw, ch, .012), (x, y, GLASS_Z), cg)
            S['wchunks'].append(dict(obj=o, p0=Vector((x, y, GLASS_Z)), fly=r < 1.0, k=i * 7 + j))
    # his side of window 2: nameplate, stamp, forms; Linda's side: forms, tea
    paper = mat('paper', (.93, .93, .9), rough=.7); ink_r = mat('ink', hexc(0xc01820), rough=.5)
    np_ = bpy.data.objects.new('nameplate', None); link(np_); np_.location = B(W2X - .17, TOP, .0); np_.rotation_euler = (0, 0, .1); np_.scale = (.72, .72, .72)
    o = box('np_plate', (.5, .014, .25), (0, 0, .135), mat('np_plate', (.05, .05, .06), .4), rot=(-.22, 0, 0)); o.parent = np_
    o = box('np_base', (.52, .1, .02), (0, 0, .01), brass); o.parent = np_
    cu = bpy.data.curves.new('np_text', 'FONT'); cu.body = 'WINDOW 2\nGARY'; cu.size = .06; cu.extrude = .002; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.space_line = .95
    tx = new_obj('np_text', cu, emissive('np_text', (1.0, .86, .5), 1.8)); tx.parent = np_; tx.location = (0, .02, .135); tx.rotation_euler = (math.pi / 2 + .22, 0, math.pi)
    for nm, p in (('forms1', PAD1), ('forms2', PAD2), ('forms3', Vector((W2X + .3, TOP, -.12)))):
        sb(nm, (.24, .03, .32), (p.x, TOP + .015, p.z), paper)
        for k in range(3):
            sb(f'{nm}_line{k}', (.16, .001, .012), (p.x, TOP + .031, p.z - .08 + k * .05), mat('form_ink', (.2, .2, .25), .6))
    sb('ink_pad', (.12, .025, .09), (W2X + .56, TOP + .0125, -.1), ink_r)
    S['stamps'] = []
    for nm in ('stamp', 'stamp2'):
        st = bpy.data.objects.new(nm, None); link(st)
        o = new_obj(f'{nm}_base', box_mesh(f'{nm}_base', .07, .05, .03), mat('stamp_wood', hexc(0x3a2416), .4)); o.parent = st; o.location = (0, 0, .015)
        o = new_obj(f'{nm}_handle', cyl_mesh(f'{nm}_handle', .016, .022, .08, 12), mat('stamp_h', hexc(0x7a1a1a), .35), smooth=True); o.parent = st; o.location = (0, 0, .07)
        o = new_obj(f'{nm}_knob', sphere_mesh(f'{nm}_knob', .028, 12, 8), bpy.data.materials['stamp_h'], smooth=True); o.parent = st; o.location = (0, 0, .115)
        S['stamps'].append(st)
    S['stamps'][1].location = B(W2X + .56, TOP + .025, -.1)                      # his own stamp, on its ink pad
    mug = new_obj('mug', cyl_mesh('mug', .045, .04, .1, 20), mat('mug', hexc(0xe9e4d8), .3), smooth=True); mug.location = B(W1X - .42, TOP + .05, -.2)
    new_obj('mug_tea', cyl_mesh('mug_tea', .04, .04, .005, 20), mat('tea', hexc(0x8a5a2b), .2)).location = B(W1X - .42, TOP + .098, -.2)
    for nm, x in (('chair1', W2X),):
        sb(f'{nm}_seat', (.46, .08, .46), (x, .74, CHAIR.z), mat('chair', (.07, .08, .1), .6)); sb(f'{nm}_back', (.46, .7, .07), (x, 1.12, CHAIR.z - .27), bpy.data.materials['chair'])
        sb(f'{nm}_leg', (.07, .7, .07), (x, .35, CHAIR.z), steel)
    # lobby dressing: rope posts along the queue to window 1, a plant
    red = mat('velvet', hexc(0x9a1420), rough=.8)
    S['posts'] = []
    for k, (x, z) in enumerate(((-2.12, 3.7), (-.48, 3.7), (-2.12, 5.3), (-.48, 5.3))):
        root = bpy.data.objects.new(f'post{k}', None); link(root)
        for nm, me, loc in (('p', cyl_mesh(f'post_p{k}', .03, .03, .95, 12), (0, 0, .475)), ('b', cyl_mesh(f'post_b{k}', .16, .16, .03, 20), (0, 0, .015)), ('t', sphere_mesh(f'post_t{k}', .055, 12, 8), (0, 0, .96))):
            o = new_obj(f'post_{nm}{k}', me, brass, smooth=True); o.parent = root; o.location = loc
        S['posts'].append(dict(obj=root, p0=Vector((x, 0, z)), k=k))
    S['ropes'] = []
    for k, x in enumerate((-2.12, -.48)):
        r = new_obj(f'vrope{k}', tube_mesh(f'vrope{k}', .022, .022), red); S['ropes'].append(r)
        d = B(x, .88, 5.3) - B(x, .88, 3.7)
        m = d.to_track_quat('Z', 'Y').to_matrix().to_4x4(); m.translation = B(x, .88, 3.7)
        r.matrix_world = m @ Matrix.Diagonal(Vector((1, 1, d.length, 1)))
    pot = new_obj('pot', cyl_mesh('pot', .22, .3, .5, 20), mat('pot', hexc(0xb5653a), .7), smooth=True); pot.location = B(2.6, .25, .9)
    leaf = mat('leaf', hexc(0x2f7a3a), rough=.5)
    for k in range(9):
        a = k * 2 * math.pi / 9
        sb(f'leaf{k}', (.12, 1.1, .02), (2.6 + .28 * math.cos(a), 1.0, .9 + .28 * math.sin(a)), leaf, rot=(.5 * math.sin(a), -.5 * math.cos(a), 0))
    # the front wall and its glass doors (each leaf is the pieces it breaks into); the street outside
    h = 2.7; hw = 1.3
    sb('front_l', (DOORX - hw + 3.6, 4.3, .2), ((DOORX - hw - 3.6) / 2, 2.15, DOORZ + .1), cream)
    sb('front_r', (4.3 - DOORX - hw, 4.3, .2), ((DOORX + hw + 4.3) / 2, 2.15, DOORZ + .1), cream)
    sb('front_t', (2 * hw, 4.3 - h, .2), (DOORX, (4.3 + h) / 2, DOORZ + .1), cream)
    for s_ in (-1, 1):
        sb(f'door_jamb{s_}', (.1, h, .26), (DOORX + s_ * (hw + .05), h / 2, DOORZ + .1), wood)
    sb('door_head', (2 * hw + .2, .1, .26), (DOORX, h + .05, DOORZ + .1), wood)
    text('exit_t', 'EXIT', .16, (DOORX, 3.0, DOORZ - .02), emissive('exit', (.2, 1.0, .4), 3.0), rot=(math.pi / 2, 0, math.pi))
    S['dchunks'] = []; S['leaves'] = []
    nx, ny = 5, 9; cw = hw / nx; ch = (h - .1) / ny
    for s_ in (-1, 1):
        leaf_o = bpy.data.objects.new(f'leaf_fr{s_}', None); link(leaf_o); cx = DOORX + s_ * hw / 2
        for nm, size, loc in (('t', (hw, .07, .06), (0, 0, h / 2 - .035)), ('b', (hw, .12, .06), (0, 0, -h / 2 + .06)),
                              ('o', (.07, h, .06), (s_ * (hw / 2 - .035), 0, 0)), ('i', (.07, h, .06), (-s_ * (hw / 2 - .035), 0, 0)), ('h', (.04, .5, .1), (-s_ * (hw / 2 - .16), 0, -.1))):
            o = box(f'leaf_{nm}{s_}', (size[0], size[2], size[1]), loc, brass); o.parent = leaf_o
        S['leaves'].append(dict(obj=leaf_o, p0=Vector((cx, h / 2, DOORZ)), s=s_))
        for i in range(nx):
            for j in range(ny):
                x = cx - hw / 2 + (i + .5) * cw; y = .05 + (j + .5) * ch
                o = sb(f'dchunk{s_}_{i}_{j}', (cw, ch, .012), (x, y, DOORZ), cg)
                S['dchunks'].append(dict(obj=o, p0=Vector((x, y, DOORZ)), k=(s_ + 1) * 50 + i * 9 + j))
    nh = bpy.data.objects.new('nohood', None); link(nh); S['nohood'] = nh
    o = box('nohood_plate', (.62, .02, .34), (0, 0, 0), mat('nohood_plate', (.95, .93, .86), .5)); o.parent = nh
    o = box('nohood_edge', (.68, .012, .4), (0, -.008, 0), mat('nohood_edge', hexc(0xc01820), .5)); o.parent = nh
    cu = bpy.data.curves.new('nohood_t', 'FONT'); cu.body = 'NO\nHOODIES'; cu.size = .12; cu.extrude = .003; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.space_line = .9
    tx = new_obj('nohood_t', cu, mat('nohood_ink', hexc(0xc01820), .5)); tx.parent = nh; tx.location = (0, .013, 0); tx.rotation_euler = (math.pi / 2, 0, math.pi)
    sb('street', (60, .1, 50), (0, -.07, 32), mat('asphalt', (.05, .05, .055), rough=.8))
    sb('pavement', (60, .12, 3), (0, -.04, 8.6), mat('pavement', (.42, .4, .38), rough=.8))
    sb('sky', (90, 50, .1), (0, 18, 55), emissive('sky', (1.0, .52, .3), 2.4))
    for k, (x, w, hh) in enumerate(((-13, 7, 4), (-5, 6, 6), (3, 8, 3), (12, 6, 7), (20, 7, 4))):
        sb(f'bldg{k}', (w, hh, 6), (x, hh / 2, 38), mat('bldg', (.05, .04, .07), rough=.8))
    # lights: warm pendants, a key on Linda, the sunset through the doors
    lampm = emissive('pendant', (1.0, .85, .6), 12.0)
    for k, (x, z, e) in enumerate(((-1.3, 1.2, 230), (1.6, 1.4, 170), (-1.3, 4.2, 200), (1.8, 4.4, 150), (.4, -.8, 90), (-1.6, -.9, 90))):
        sh = new_obj(f'pend{k}', cyl_mesh(f'pend{k}', .1, .28, .22, 20), brass, smooth=True); sh.location = B(x, 3.3, z)
        sb(f'pend_cord{k}', (.015, .75, .015), (x, 3.78, z), dark)
        new_obj(f'pend_bulb{k}', sphere_mesh(f'pend_bulb{k}', .07, 10, 8), lampm).location = B(x, 3.22, z)
        lt = bpy.data.lights.new(f'pend_l{k}', 'AREA'); lt.energy = e; lt.size = .5; lt.color = (1.0, .86, .68)
        link(bpy.data.objects.new(f'pend_l{k}', lt)).location = B(x, 3.1, z)
    area('key', 150, 1.2, (1.0, .92, .82), (-.6, 2.4, 1.6), (W1X, 1.5, -.6))
    area('poster_key', 60, .8, (1.0, .92, .82), (-.6, 2.6, .9), (-.6, 2.2, PZ))
    area('door_sun', 500, 2.4, (1.0, .55, .3), (DOORX, 2.2, DOORZ + 1.6), (DOORX, .3, 2.5))
    area('lobby_fill', 120, 3.0, (.75, .8, 1.0), (1.5, 3.6, 3.5), (0, .5, 3.0))


def build_car():
    car = make_car('pcar', 'sport', base.paint_mat('pcar_paint', hexc(0xffc21a)), plate='N0 FACE')
    S['car'] = car
    for o in list(car.children):                             # open top: the driver has to be seen
        if o.name.startswith(('pcar_glass', 'pcar_roof', 'pcar_pil')):
            bpy.data.objects.remove(o, do_unlink=True)
    it = bpy.data.objects['pcar_int']; it.scale = (.86, .82, .24); it.location.z = .74
    ws = box('pcar_screen', (1.36, .02, .34), (0, 1.02, 1.0), mat('pcar_screen', (.7, .9, .97), rough=.03, alpha=.12), rot=(-.5, 0, 0)); ws.parent = car
    for s_ in (-1, 1):
        o = box(f'pcar_wsp{s_}', (.04, .04, .36), (s_ * .7, 1.02, 1.0), S['steel'], rot=(-.5, 0, 0)); o.parent = car
        o = box(f'pcar_seat{s_}', (.5, .12, .5), (s_ * .38, -.72, 1.0), mat('pcar_seat', (.08, .06, .06), .6), rot=(.15, 0, 0)); o.parent = car
        sp = bpy.data.lights.new(f'pcar_beam{s_}', 'SPOT'); sp.energy = 2600; sp.spot_size = 1.0; sp.spot_blend = .5; sp.color = (1.0, .95, .85); sp.shadow_soft_size = .1
        so = link(bpy.data.objects.new(f'pcar_beam{s_}', sp)); so.parent = car; so.location = (s_ * .55, 2.36, .6); so.rotation_euler = (math.pi / 2 - .06, 0, 0)
        gl = new_obj(f'pcar_glow{s_}', sphere_mesh(f'pcar_glow{s_}', .12, 12, 8), emissive('pcar_glow', (1.0, .95, .8), 22.0)); gl.parent = car; gl.location = (s_ * .55, 2.3, .58); gl.scale = (1.5, .3, .6)
    wheel = new_obj('pcar_wheel', ring_mesh('pcar_wheel', .13, .16, .03, 24), mat('pcar_wheel', (.03, .03, .03), .5)); wheel.parent = car; wheel.location = (.38, .4, .98); wheel.rotation_euler = (-.5, 0, 0)


def make_gun(name):
    """Own chunky toy pistol, pointing along local -Z with local +Y up (camera space)."""
    g = bpy.data.objects.new(name, None); link(g)
    gm = mat('gunmetal', (.035, .035, .04), rough=.35, metal=.8); orange = mat('gun_tip', hexc(0xff7a1a), rough=.4)
    for nm, size, loc, m, rot in (('slide', (.05, .062, .2), (0, .035, -.07), gm, (0, 0, 0)), ('grip', (.042, .12, .055), (0, -.045, .012), gm, (-.2, 0, 0)),
                                  ('guard', (.016, .012, .08), (0, -.03, -.05), gm, (0, 0, 0)), ('guard2', (.016, .05, .012), (0, -.008, -.088), gm, (0, 0, 0)),
                                  ('tip', (.052, .064, .03), (0, .035, -.18), orange, (0, 0, 0)), ('sight', (.012, .014, .02), (0, .072, .01), gm, (0, 0, 0))):
        o = box(f'{name}_{nm}', size, loc, m, rot=rot); o.parent = g
    return g


def make_cup(name):
    cup = bpy.data.objects.new(name, None); link(cup)
    plastic = mat('cup_plastic', (.9, .95, 1.0), .05, transmission=1.0)
    for nm, me_, m, loc in (('shell', cyl_mesh(f'{name}_shell', .033, .045, .14, 20), plastic, (0, 0, 0)),
                            ('coffee', cyl_mesh(f'{name}_coffee', .03, .04, .1, 20), mat('coffee', hexc(0x6a3f22), .2), (0, 0, -.015)),
                            ('lid', cyl_mesh(f'{name}_lid', .05, .05, .02, 20), mat('lid', (.9, .9, .9), .3), (0, 0, .075)),
                            ('straw', cyl_mesh(f'{name}_straw', .006, .006, .15, 8), mat('straw', hexc(0x3fe6d2), .3), (.012, 0, .135))):
        o = new_obj(f'{name}_{nm}', me_, m); o.parent = cup; o.location = loc
    return cup


def build_arms():
    pink = mat('sleeve_pink', hexc(0xff2f90), rough=.75); skin = mat('gary_skin', hexc(0xc98b5e), rough=.5, sss=.15)
    S['arms'] = {}
    for s_ in 'LR':
        S['arms'][s_] = dict(sleeve=new_obj(f'arm_sleeve{s_}', tube_mesh(f'arm_sleeve{s_}', .07, .056), pink),
                             cuff=new_obj(f'arm_cuff{s_}', tube_mesh(f'arm_cuff{s_}', .062, .062, 16, 2), pink),
                             hand=new_obj(f'arm_hand{s_}', sphere_mesh(f'arm_hand{s_}', .05, 14, 10), skin, smooth=True))
    S['gun'] = make_gun('gun'); S['pgun'] = make_gun('pgun'); S['cup'] = make_cup('cup'); S['cup2'] = make_cup('cup2')
    fm = emissive('flash', (1.0, .8, .3), 80.0)
    fl = bpy.data.objects.new('flash', None); link(fl); S['flash'] = fl
    o = new_obj('flash_core', sphere_mesh('flash_core', .09, 12, 8), fm); o.parent = fl
    for k in range(6):
        o = box(f'flash_ray{k}', (.5, .02, .05), (0, 0, 0), fm, rot=(0, k * math.pi / 6, 0)); o.parent = fl
    lt = bpy.data.lights.new('flash_l', 'POINT'); lt.energy = 0; lt.color = (1.0, .8, .4); S['flash_l'] = lt
    o = link(bpy.data.objects.new('flash_l', lt)); o.parent = fl


def build_people():
    # Linda: grey cardigan, grey hair, glasses, a stamp
    li = make_person('linda', dict(skin=0xf0c8a0, pants=0x2a2d38, shirt=0x8e8a9a, longSleeves=True, hair=0xd4d2cf, shoes=0x3a2a2a, longHair=True))
    gm = mat('specs', (.03, .03, .03), rough=.3)
    for s_ in (-1, 1):
        o = new_obj(f'linda_spec{s_}', ring_mesh(f'linda_spec{s_}', .024, .031, .008, 20), gm); o.parent = li['head']; o.location = (s_ * .038, -.116, .014)
    o = new_obj('linda_specb', box_mesh('linda_specb', .02, .006, .006), gm); o.parent = li['head']; o.location = (0, -.116, .02)
    S['linda'] = li
    # the employee of the month, standing in his recess: the NPC as the series knows him
    npc = make_person('npc', dict(skin=0xc98b5e, pants=0x22242a, shirt=0x2fa8f0, dot=0xffe14d, kind='flowers', hair=0x2b1a12, shades=True, shoes=0x1a1a1a))
    pose = dict(shL=.75, elL=1.7, shzL=-.1, shR=0, elR=.15, shzR=.08)
    P, M = apply_person(npc, person_root(-.6, .72, PZ - .34, 0), pose, (0, 0, 0), 1)
    hl = (CONV.inverted() @ (M @ (P['handL'] + Vector((0, 0, .05)))).to_4d()).to_3d()
    S['cup2'].location = B(hl.x, hl.y + .03, hl.z + .02)
    # the player: pink hoodie, hood up, no face
    pl = make_person('player', dict(skin=0x8d5a3b, pants=0x18181c, shirt=0xff2f90, longSleeves=True, hair=0x111111, shoes=0xf2f2f2))
    hood_m = bpy.data.materials['player_shirt']
    hood = new_obj('player_hood', sphere_mesh('player_hood', .15, 24, 16), hood_m, smooth=True); hood.parent = pl['head']; hood.location = (0, .02, .02); hood.scale = (.95, 1.05, 1.12)
    face = new_obj('player_face', sphere_mesh('player_face', .11, 16, 12), mat('player_void', (.004, .004, .005), .9)); face.parent = pl['head']; face.location = (0, -.07, 0); face.scale = (.8, .7, 1)
    S['player'] = pl
    # the bag, the cash, the mess
    bag = new_obj('bag', cyl_mesh('bag', .15, .15, .5, 20), mat('bag', hexc(0x20242c), .7), smooth=True); S['bag'] = bag
    bv = bag.modifiers.new('bev', 'BEVEL'); bv.width = .06; bv.segments = 3
    st = box('bag_strap', (.05, .32, .52), (0, 0, 0), mat('bag_strap', (.05, .05, .05), .6)); st.parent = bag
    zp = box('bag_zip', (.02, .02, .4), (0, -.15, 0), S['brass']); zp.parent = bag
    note_g = mat('note_green', hexc(0x4fbf7a), rough=.6)
    S['bundles'] = []
    for k in range(2):
        b_ = bpy.data.objects.new(f'bundle{k}', None); link(b_)
        o = box(f'bundle_n{k}', (.19, .1, .05), (0, 0, 0), note_g); o.parent = b_
        o = box(f'bundle_b{k}', (.05, .102, .052), (0, 0, 0), mat('band', (.95, .93, .85), .6)); o.parent = b_
        S['bundles'].append(b_)
    me = box_mesh('note', .17, .08, .003)
    S['notes'] = [new_obj(f'note{k}', me, note_g) for k in range(70)]
    blood = mat('blood', (.32, .0, .0), rough=.12, coat=.6)
    S['blood'] = [new_obj(f'blood{k}', sphere_mesh(f'blood{k}', .02 + .025 * hsh(k, 71), 8, 6), blood, smooth=True) for k in range(30)]


def build_camera():
    cam = bpy.data.cameras.new('cam'); cam.sensor_fit = 'VERTICAL'; cam.clip_start = .02; cam.clip_end = 200
    co = link(bpy.data.objects.new('cam', cam)); bpy.context.scene.camera = co
    S['cam'] = co


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    base.setup_render()
    w = bpy.data.worlds.new('World'); bpy.context.scene.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = (.03, .02, .02, 1)
    build_room(); build_car(); build_arms(); build_people(); build_camera()


# ---------- animation ----------
def story_time(t):
    if t < T['hookEnd']:
        return lerp(*HOOK_S, t / T['hookEnd'])
    if t < T['rewindEnd']:
        return lerp(HOOK_S[1], T['rewindEnd'], ease(prog(t, T['hookEnd'], T['rewindEnd'])))
    return t


def blend(a, b, k):
    return {kk: lerp(a.get(kk, 0), b.get(kk, 0), k) for kk in set(a) | set(b)}


def vl(a, b, k):
    return Vector(a).lerp(Vector(b), k)


def mouth_of(t, spans):
    return (5 if int(t * 12) % 2 else 2) if any(a <= t < b for a, b in spans) else 1


def to_story(v):
    return (CONV.inverted() @ v.to_4d()).to_3d()


_IK = {}


def arm_ik(target, base_pose=None, side='R'):
    key = (round(target[0], 2), round(target[1], 2), round(target[2], 2), side, tuple(sorted((base_pose or {}).items())))
    if key in _IK:
        return _IK[key]
    best = None; tv = Vector(target)
    for sh in [i * .1 for i in range(-5, 33)]:
        for el in [i * .1 for i in range(0, 26)]:
            for shz in [i * .1 for i in range(-8, 9)]:
                pose = dict(base_pose or {}); pose.update({'sh' + side: sh, 'el' + side: el, 'shz' + side: shz})
                d = (fk(pose)['hand' + side] - tv).length + .02 * el
                if best is None or d < best[0]:
                    best = (d, {'sh' + side: sh, 'el' + side: el, 'shz' + side: shz})
    _IK[key] = best[1]
    return best[1]


def local_of(world, pos, rot_y):
    return Matrix.Rotation(-rot_y, 3, 'Y') @ (Vector(world) - Vector(pos))


C = {}


def consts():
    if not C:
        b0 = dict(bend=.14)
        C['up1'] = arm_ik(local_of((PAD1.x, TOP + .31, PAD1.z), L1, 0), b0, 'R'); C['dn1'] = arm_ik(local_of((PAD1.x, TOP + .16, PAD1.z), L1, 0), b0, 'R')
        b1 = dict(bend=.3)
        C['up2'] = arm_ik(local_of((PAD2.x, TOP + .31, PAD2.z), L2, L2_ROT), b1, 'R'); C['dn2'] = arm_ik(local_of((PAD2.x, TOP + .16, PAD2.z), L2, L2_ROT), b1, 'R')
        C['restL'] = arm_ik(local_of((W1X - .25, TOP + .1, -.2), L1, 0), b0, 'L')
        C['push'] = arm_ik(local_of((W1X + .02, TOP + .12, .12), L1, 0), dict(bend=.4), 'L')
        C['aim'] = arm_ik((.02, 1.4, .66), {}, 'R')                   # the player's gun arm, straight out in front
        C['carry'] = dict(shL=.25, elL=.5, shzL=.25)
    return C


def ballistic(p0, v, dt, floor=.02, g=9.8):
    """Position after dt, and whether it has landed (it stays where it lands)."""
    if dt <= 0:
        return Vector(p0), False, 0.0
    tl = (v.y + math.sqrt(max(v.y * v.y + 2 * g * (p0.y - floor), 0))) / g
    d = min(dt, tl)
    return Vector((p0.x + v.x * d, max(p0.y + v.y * d - .5 * g * d * d, floor), p0.z + v.z * d)), dt >= tl, d


def car_nose(s):
    if s <= HIT:
        return NOSE0 + V_CAR * (HIT - s)
    d = min(s - HIT, V_CAR / A_CAR)
    return NOSE0 - (V_CAR * d - .5 * A_CAR * d * d)


def stamp_k(s, period=.8, phase=0.0):
    """0 = hand up, 1 = stamp on the paper; a quick hit once a period."""
    u = ((s - phase) % period) / period
    return math.sin(math.pi * prog(u, .0, .3)) ** 2


def pov(t, s):
    """Where his eyes are: position (story), yaw (0 = facing the counter, pi = facing the doors), pitch, roll."""
    if s < TURN[0]:
        settle = 1 - prog(s, T['rewindEnd'], T['rewindEnd'] + .25)
        sip = ease(prog(s, CUP_UP + .25, CUP_UP + .5)) * (1 - ease(prog(s, CUP_UP + .75, CUP_UP + 1.0)))
        down = ease(prog(s, CASH_OUT - .15, CASH_OUT + .2)) * (1 - ease(prog(s, SWEEP[1], TURN[0])))
        look_tally = ease(prog(s, FLIP - .25, FLIP)) * (1 - ease(prog(s, FLIP + .3, FLIP + .5)))
        p = Vector((GX, EYE - .03 * settle * math.sin(s * 30), GZ0 + .08 * settle))
        return p, .08 - .2 * look_tally - .06 * down, .1 - .1 * sip - .62 * down + .03 * look_tally, .01 * math.sin(s * 1.3)
    if s < HIT:
        k = ease(prog(s, *TURN)); w = prog(s, TURN[1], HIT)
        bob = .035 * abs(math.sin(w * math.pi * 3)) * min(1, w * 6)
        flinch = prog(s, HIT - .25, HIT)
        return Vector((GX, EYE + bob, lerp(GZ0, HITZ, w))), lerp(.02, math.pi, k), lerp(-.52, -.02, k) - .3 * ease(flinch), .03 * math.sin(w * math.pi * 3) + .06 * math.sin(k * math.pi)
    if s < LAND:
        k = prog(s, HIT, LAND)
        p0 = Vector((GX, EYE, HITZ))
        p = p0.lerp(CHAIR, k); p.y += 1.25 * math.sin(math.pi * k ** .5)
        return p, math.pi + .25 * math.sin(k * math.pi), 4 * math.pi * k ** .85, .5 * math.sin(k * math.pi * 3) * (1 - k)
    d = s - LAND
    wob = math.exp(-d * 3.2)
    sip = ease(prog(s, SIP2[0], SIP2[0] + .2)) * (1 - ease(prog(s, SIP2[1] - .2, SIP2[1])))
    look = ease(prog(s, LOOK[0], LOOK[0] + .3)) * (1 - ease(prog(s, LOOK[1], LOOK[1] + .3)))
    recoil = prog(s, SHOT, SHOT + .04)
    p = CHAIR + Vector((0, -.07 * wob * math.cos(d * 11), 0))
    return p, math.pi + .1 * (1 - look) * prog(s, LAND + .3, LAND + .9) * (1 - prog(s, ATWIN - .5, ATWIN)) + 1.22 * look + .05 * wob * math.sin(d * 9), \
        -.1 - .08 * sip + .16 * wob * math.cos(d * 10) + .22 * look + .1 * recoil, .12 * wob * math.sin(d * 8)


def cam_matrix(p, yaw, pitch, roll):
    return Matrix.Translation(B(*p)) @ Matrix.Rotation(-yaw, 4, 'Z') @ Matrix.Rotation(math.pi / 2 + pitch, 4, 'X') @ Matrix.Rotation(roll, 4, 'Z')


def seg_m(a, b):
    d = b - a
    m = d.to_track_quat('Z', 'Y').to_matrix().to_4x4(); m.translation = a
    return m @ Matrix.Diagonal(Vector((1, 1, max(d.length, 1e-4), 1)))


def place_arm(CM, side, elbow, wrist, hide=False):
    a = S['arms'][side]; e = Vector(elbow); w = Vector(wrist); d = (w - e).normalized()
    for o in a.values():
        o.hide_render = hide
    a['sleeve'].matrix_world = CM @ seg_m(e, w)
    a['cuff'].matrix_world = CM @ seg_m(w - d * .035, w + d * .005)
    a['hand'].matrix_world = CM @ Matrix.Translation(w + d * .05) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4() @ Matrix.Diagonal(Vector((.95, .7, 1.25, 1)))
    return w + d * .05


def update(frame):
    t = min(frame / FPS, T['title'] - 1e-6)                # the title card holds the last frame
    s = story_time(t)
    c = consts()
    hook = t < T['rewindEnd']
    # --- his eyes
    p, yaw, pitch, roll = pov(t, s)
    if hook and t < T['hookEnd']:
        p = p + Vector((0, 0, -.12 * t / T['hookEnd']))     # a slight push back
    CM = cam_matrix(p, yaw, pitch, roll)
    cam = S['cam']; cam.matrix_world = CM; cam.data.angle = math.radians(FOV)
    # --- his arms, in camera space (x right, y up, -z forward)
    aimE, aimW = Vector((.27, -.46, -.1)), Vector((.125, -.265, -.5))
    flE, flW = Vector((.22, -.36, -.1)), Vector((.07, -.11, -.4))
    gun_rot = Matrix.Rotation(.1, 4, 'Y') @ Matrix.Rotation(.05, 4, 'X')
    gun_hide = False
    if s < TURN[0]:
        sw = math.sin(math.pi * prog(s, *SWEEP))
        sway = Vector((.004 * math.sin(s * 2.1), .004 * math.sin(s * 3.3), 0))
        rE, rW = aimE, aimW + sway + Vector((-.1, .0, -.16)) * sw
        gun_rot = Matrix.Rotation(.1 + .9 * sw, 4, 'Y') @ Matrix.Rotation(.05 - .3 * sw, 4, 'X')
    elif s < HIT:
        k = prog(s, HIT - .25, HIT - .03)
        low = ease(prog(s, TURN[0], TURN[1])) * (1 - k)
        rE, rW = aimE.lerp(flE, k), aimW.lerp(flW, k) + Vector((.03, -.06, .04)) * low
        gun_rot = Matrix.Rotation(.1, 4, 'Y') @ Matrix.Rotation(.05 + .6 * k, 4, 'X')
    elif s < LAND:
        ph = (s - HIT) * 17
        rE, rW = Vector((.28, -.3, -.1)), Vector((.2 + .09 * math.sin(ph), -.02 + .16 * math.cos(ph * .8), -.42))
        gun_hide = s > HIT + .06
    else:
        rE, rW = Vector((.3, -.7, -.1)), Vector((.22, -.62, -.4)); gun_hide = True
    hand_r = place_arm(CM, 'R', rE, rW)
    gun = S['gun']; gun.hide_render = gun_hide
    for o in gun.children:
        o.hide_render = gun_hide
    gun.matrix_world = CM @ Matrix.Translation(hand_r + Vector((0, .05, -.02))) @ gun_rot
    # left arm: out of frame until the coffee comes up
    lE = Vector((-.26, -.46, -.08)); hidW = Vector((-.2, -.85, -.3)); upW = Vector((-.115, -.27, -.46)); sipW = Vector((-.035, -.285, -.25))
    cup_tilt = 0.0; cup_on = not hook
    if s < TURN[0]:
        up = ease(prog(s, CUP_UP, CUP_UP + .3)); sip = ease(prog(s, CUP_UP + .25, CUP_UP + .5)) * (1 - ease(prog(s, CUP_UP + .75, CUP_UP + 1.0)))
        down = ease(prog(s, CASH_OUT - .15, CASH_OUT + .2)) * (1 - ease(prog(s, SWEEP[1], TURN[0])))
        lW = hidW.lerp(upW, up).lerp(sipW, sip) + Vector((-.02, -.02, 0)) * down; cup_tilt = .55 * sip
    elif s < HIT:
        k = prog(s, HIT - .25, HIT - .03)
        lW = (upW + Vector((-.01, -.05, 0))).lerp(Vector((-.09, -.15, -.4)), k); cup_tilt = -.3 * k
    elif s < LAND:
        ph = (s - HIT) * 15
        lW = Vector((-.2 + .08 * math.cos(ph), -.05 + .15 * math.sin(ph * .9), -.42)); lE = Vector((-.28, -.3, -.1)); cup_tilt = .5 * math.sin(ph)
    else:
        sip = ease(prog(s, SIP2[0], SIP2[0] + .2)) * (1 - ease(prog(s, SIP2[1] - .2, SIP2[1])))
        up = ease(prog(s, LAND + .15, LAND + .45))
        shake = Vector((.006 * math.sin(s * 41), .005 * math.sin(s * 53), 0)) * (1 - prog(s, SIP2[1], SIP2[1] + 1.2))
        lW = hidW.lerp(upW + Vector((-.01, -.04, 0)), up).lerp(sipW, sip) + shake; cup_tilt = .55 * sip
    if hook:                                                # in the hook only a bare cuff comes up: the coffee would give him away
        k = prog(s, HIT - .25, HIT - .03)
        lW = hidW.lerp(Vector((-.1, -.17, -.4)), k) if t < T['hookEnd'] else hidW
    hand_l = place_arm(CM, 'L', lE, lW)
    cup = S['cup']
    for o in cup.children:
        o.hide_render = not cup_on
    cup.matrix_world = CM @ Matrix.Translation(hand_l + Vector((.012, .045, -.02))) @ Matrix.Rotation(-math.pi / 2 + cup_tilt, 4, 'X') @ Matrix.Diagonal(Vector((1.25, 1.25, 1.25, 1)))
    # --- the car and the player
    nz = car_nose(s); cz = nz + 2.28
    car = S['car']; dive = .05 * math.sin(math.pi * prog(s, HIT, HIT + .5))
    car.location = B(DOORX, 0, cz); car.rotation_euler = (-dive, 0, 0)
    pl = S['player']; pgun = S['pgun']
    seat = Vector((DOORX + .38, -.38, cz + .55))
    out_k = ease(prog(s, GETOUT, GETOUT + .35))
    w1 = prog(s, GETOUT + .3, 12.75); bend = math.sin(math.pi * prog(s, 12.7, 13.05)); w2 = prog(s, 13.0, ATWIN)
    raise_k = ease(prog(s, ATWIN, ATWIN + .25))
    stand = Vector((DOORX + 1.35, 0, cz + .35))
    if s < GETOUT + .35:
        root_p = seat.lerp(stand, out_k); rot = math.pi
        pose = blend(dict(hipL=1.5, hipR=1.5, kneeL=.3, kneeR=.3, shL=1.1, shR=1.1, elL=.5, elR=.5), dict(shL=0, shR=0, elL=.2, elR=.2), out_k)
        head = (.05, 0, 0)
    else:
        bag_floor = Vector((BAG_REST.x - .25, 0, BAG_REST.z + .35))
        root_p = stand.lerp(bag_floor, ease(w1)).lerp(PL_WIN, ease(w2))
        moving = (0 < w1 < 1) or (0 < w2 < 1)
        d = (bag_floor - stand) if w2 <= 0 else (PL_WIN - bag_floor)
        rot = math.atan2(d.x, d.z) if moving or s < ATWIN else math.pi
        rot = lerp(rot, math.pi, ease(prog(s, ATWIN - .15, ATWIN + .1)))
        pose = pose_of('walk', s * 11) if moving else {}
        pose = dict(pose); pose['bend'] = .9 * bend
        if bend > 0:
            pose.update(shL=1.3 * bend, elL=.2)
        if s >= 13.0:
            pose.update(c['carry'])
        pose.update(blend(dict(shR=pose.get('shR', 0), elR=pose.get('elR', .2)), c['aim'], raise_k))
        head = (.1 * bend, 0, 0)
    P, M = apply_person(pl, person_root(root_p.x, root_p.y, root_p.z, rot), pose, head, 1)
    hr = to_story(M @ (P['handR'] + Vector((0, 0, .03)))); hl = to_story(M @ (P['handL'] + Vector((0, -.12, 0))))
    show_pg = s >= GETOUT + .35
    for o in pgun.children:
        o.hide_render = not show_pg
    aim_dir = (B(*(CHAIR + Vector((0, .02, 0)))) - B(*hr)).normalized()
    hang = Matrix.Translation(B(*hr)) @ Matrix.Rotation(-rot + math.pi, 4, 'Z') @ Matrix.Rotation(math.pi / 2 - 1.2, 4, 'X')
    aimed = Matrix.Translation(B(hr.x, hr.y + .03, hr.z)) @ aim_dir.to_track_quat('-Z', 'Y').to_matrix().to_4x4()
    recoil = math.sin(math.pi * prog(s, SHOT, SHOT + .12))
    pgun.matrix_world = (aimed @ Matrix.Rotation(.5 * recoil, 4, 'X')) if raise_k > .5 else hang
    fl = S['flash']; fire = s >= SHOT
    for o in fl.children:
        o.hide_render = not fire
    fl.matrix_world = aimed @ Matrix.Translation(Vector((0, .035, -.3))) @ Matrix.Rotation(s * 40, 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'X')
    S['flash_l'].energy = 900 if fire else 0
    # --- the doors
    for d_ in S['dchunks']:
        k = d_['k']; p0 = d_['p0']; dt = s - SMASH - .03 * abs(p0.x - DOORX) - .012 * max(p0.y - 1.0, 0)
        v = Vector(((p0.x - DOORX) * 2.2 + 3.5 * (hsh(k, 11) - .5), 1.2 + 3.6 * hsh(k, 12), -(5.5 + 7 * hsh(k, 13))))
        pos, landed, d = ballistic(p0, v, dt)
        o = d_['obj']; o.location = B(*pos)
        sp = 6 + 12 * hsh(k, 14)
        o.rotation_euler = (math.pi / 2, 0, 6.3 * hsh(k, 15)) if landed else (d * sp, d * sp * .7, d * 4)
    for lf in S['leaves']:
        dt = s - SMASH; s_ = lf['s']
        v = Vector((s_ * 4.2, 2.0, -6.5))
        pos, landed, d = ballistic(lf['p0'], v, dt, floor=.04)
        o = lf['obj']; o.location = B(*pos)
        o.rotation_euler = (math.pi / 2 * s_, 0, s_ * 1.2) if landed else (d * 3.2, d * s_ * 2.0, d * s_ * 2.6)
    nh = S['nohood']; dt = s - SMASH
    pos, landed, d = ballistic(Vector((DOORX + .65, 1.55, DOORZ - .03)), Vector((2.4, 4.4, -6.8)), dt, floor=.03)
    nh.location = B(*pos); nh.rotation_euler = (math.pi / 2, 0, 2.2) if landed else (d * 7, d * 2.5, d * 9)
    for po in S['posts']:
        p0 = po['p0']; dt = s - (HIT - (car_nose(HIT - 1) - p0.z - V_CAR) / V_CAR) if p0.z < DOORZ else -1
        dt = s - (HIT - (p0.z - NOSE0) / V_CAR)
        side = -1 if p0.x < DOORX else 1
        pos, landed, d = ballistic(p0 + Vector((0, .05, 0)), Vector((side * 2.6, 2.6, -4.5 - po['k'] * .4)), dt, floor=.05)
        o = po['obj']; o.location = B(pos.x, pos.y - .05 if dt <= 0 else pos.y, pos.z)
        o.rotation_euler = (0, 0, 0) if dt <= 0 else ((math.pi / 2, 0, side * .9 + po['k']) if landed else (d * 5, d * side * 3, 0))
    for r in S['ropes']:
        r.hide_render = s >= HIT - (5.3 - NOSE0) / V_CAR
    # --- window 2
    for w_ in S['wchunks']:
        if not w_['fly']:
            continue
        k = w_['k']; p0 = w_['p0']; dt = s - THRU - .02 * hsh(k, 26)
        v = Vector((2.4 * (hsh(k, 21) - .5) + (p0.x - W2X) * 1.5, .5 + 2.2 * hsh(k, 22), -(1.2 + 2.6 * hsh(k, 23))))
        t_desk = (v.y + math.sqrt(v.y * v.y + 19.6 * (p0.y - TOP - .03))) / 9.8
        floor = TOP + .012 if (p0.z + v.z * t_desk > -.42 and -3.4 < p0.x + v.x * t_desk < 1.45) else .02
        pos, landed, d = ballistic(p0, v, dt, floor=floor)
        o = w_['obj']; o.location = B(*pos); sp = 5 + 9 * hsh(k, 24)
        o.rotation_euler = (math.pi / 2, 0, 6.3 * hsh(k, 25)) if landed else (d * sp, d * sp * .6, d * 3)
    # --- the bag, the bundles, the notes, the blood
    bag = S['bag']; ledge = Vector((W1X + .5, TOP + .15, .42))
    hit_p = Vector((GX + .25, 1.2, HITZ))
    if s < TURN[0]:
        bag.location = B(*ledge); bag.rotation_euler = (0, math.pi / 2, .15); bag.hide_render = False
    elif s < HIT:
        bag.hide_render = True
    else:
        v = Vector(((BAG_REST.x - hit_p.x) / .95, 3.6, (BAG_REST.z - hit_p.z) / .95))
        pos, landed, d = ballistic(hit_p, v, s - HIT, floor=BAG_REST.y, g=2 * (3.6 * .95 + hit_p.y - BAG_REST.y) / .95 ** 2)
        bag.hide_render = False; bag.rotation_euler = (0, math.pi / 2, .7) if landed else (d * 9, math.pi / 2, d * 5)
        if s >= 12.88:                                       # picked up: it hangs from the player's left hand
            bag.location = B(hl.x, hl.y - .12, hl.z); bag.rotation_euler = (0, math.pi / 2, .3)
        else:
            bag.location = B(*pos)
    for k, b_ in enumerate(S['bundles']):
        out = ease(prog(s, CASH_OUT + k * .12, CASH_OUT + .3 + k * .12)); sw = ease(prog(s, SWEEP[0] + .1 + k * .1, SWEEP[1] + k * .05))
        a = Vector((W1X + .02 + k * .05, TOP + .03 + k * .052, -.12)); b = Vector((W1X + .02 + k * .1, TOP + .03 + k * .052, .38 - k * .03))
        pos = a.lerp(b, out).lerp(ledge + Vector((-.05, .02, 0)), sw); pos.y += .1 * math.sin(math.pi * sw)
        b_.location = B(*pos); b_.rotation_euler = (0, 0, .2 - .5 * k + 2 * sw)
        hide = s < CASH_OUT or sw >= 1 or s >= TURN[0]
        for o in b_.children:
            o.hide_render = hide
    for k, o in enumerate(S['notes']):
        dt = s - HIT - .25 * hsh(k, 36) * (k % 3 == 0)
        if dt <= 0:
            o.location = B(0, -30, 0); continue
        v = Vector((-1.2 + 4.6 * hsh(k, 31), 1.5 + 3.6 * hsh(k, 32), -(.2 + 4.4 * hsh(k, 33))))
        pos, landed, d = ballistic(hit_p, v, dt, floor=.012 + .0005 * k, g=5.5)
        pos.x = clamp(pos.x, -.2, 4.0) if landed else pos.x; pos.z = max(pos.z, .7) if landed else pos.z
        o.location = B(*pos); sp = 5 + 8 * hsh(k, 34)
        o.rotation_euler = (0, 0, 6.3 * hsh(k, 35)) if landed else (d * sp, d * sp * .8, d * 3)
    for k, o in enumerate(S['blood']):
        dt = s - HIT
        if dt <= 0:
            o.location = B(0, -30, 0); continue
        v = Vector((-1.5 + 4.0 * hsh(k, 41), .8 + 3.4 * hsh(k, 42), -(.5 + 5.5 * hsh(k, 43))))
        pos, landed, d = ballistic(Vector((GX, 1.5, HITZ)), v, dt, floor=.012)
        o.location = B(*pos); o.scale = (2.6, 2.6, .12) if landed else (1, 1, 1)
    # --- Linda
    li = S['linda']
    lean = ease(prog(s, LOOK[0] - .5, LOOK[0] - .05)) if s > LAND else 0
    pause = (2.95 < s < 5.7) or (FLIP - .4 < s < CASH_OUT + .6) or (HIT - .2 < s < LOOK[0] - .5)
    sk = 0 if pause else stamp_k(s, .8, .1)
    pose = dict(blend(blend(c['up1'], c['dn1'], sk), blend(c['up2'], c['dn2'], sk), lean)); pose['bend'] = lerp(.14, .3, lean)
    push = math.sin(math.pi * prog(s, CASH_OUT - .25, CASH_OUT + .45))
    pose.update(blend(c['restL'], c['push'], push))
    lookup = ease(prog(s, 2.95, 3.2)) * (1 - ease(prog(s, 5.6, 5.9)))
    head = (lerp(.32, -.02, max(lookup, lean)), lerp(0, .45, lean), 0)
    lp = L1.lerp(L2, lean)
    P, M = apply_person(li, person_root(lp.x, 0, lp.z, L2_ROT * lean), pose, head, mouth_of(t, TALK_L))
    hs = to_story(M @ (P['handR'] + Vector((0, 0, .02))))
    S['stamps'][0].location = B(hs.x, hs.y - .13, hs.z); S['stamps'][0].rotation_euler = (0, 0, L2_ROT * lean)
    # --- the tally flips, the alarm
    fk_ = prog(s, FLIP, FLIP + .22)
    S['flap'].rotation_euler = (2 * math.pi * fk_, 0, 0)
    S['num'][0].hide_render = fk_ >= .5; S['num'][1].hide_render = fk_ < .5
    alarm = s >= LAND - .1 and int(s * 4) % 2 == 0
    set_emit(S['beacon'], 30 if alarm else 0); S['beacon_l'].energy = 500 if alarm else 0
