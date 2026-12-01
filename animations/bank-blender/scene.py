"""Life as a GTA 6 NPC, Ep. 4: "The Bank". Blender/Cycles scene.

One enclosed set: a small bank lobby seen from the customers' side. The NPC is the cashier behind the counter; the vault
is on the back wall, to the right of him. The player (pink hoodie, only ever seen from behind) hooks a tow rope to the
vault door and the car outside (heard, never seen) rips it off and drags it out through the lobby.
Reuses Ep. 1's materials and character rig from animations/fantastic-blender/scene.py (imported as `base`).
Story coordinates: x right, y up, z towards the camera (the front doors are behind the camera); B() converts to Blender.
"""
import math
import os
import sys

import bpy  # noqa: F401  (must come before bmesh)
import bmesh
from mathutils import Euler, Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
import importlib.util  # noqa: E402
_spec = importlib.util.spec_from_file_location('ep1_scene', os.path.join(HERE, '..', 'fantastic-blender', 'scene.py'))
base = importlib.util.module_from_spec(_spec); sys.modules['ep1_scene'] = base; _spec.loader.exec_module(base)
from ep1_scene import (B, CONV, S, apply_person, box, box_mesh, clamp, cyl_mesh, ease, emissive, fk, hexc, hsh,  # noqa: E402
                       lerp, link, make_person, mat, new_obj, person_root, pose_of, prog, sphere_mesh, torso_mesh, tube_mesh)

FPS, DUR = 30, 17.3
base.FPS = FPS
# timeline (seconds). Hook first: frames 0..hookEnd show the vault door sliding through the lobby, slowed down.
# customer (2.6) -> the player walks in with a gun (enter) -> over the player's shoulder: the cashier hands over the cash (ots)
# -> the player runs to the vault (wide2) -> the door goes (action, rip) -> quiet -> title
T = dict(hookEnd=2.0, rewindEnd=2.6, enter=4.2, wide=4.2, ots=5.15, wide2=8.6, action=10.6, rip=11.2, quiet=13.5, title=16.4)
SH = 3.3                          # the vault part of the story moved this much later when the hold-up was added
LINES = dict(sake=(6.0, 'sake'))
TALK = [(6.11, 6.88), (7.08, 8.07)]              # spoken span (set from the voice file)
HOOK_S = (11.44, 11.66)           # story span the hook plays in slow motion (the door is already sliding on frame 0)
STAMPS = [2.95, 3.65, 9.55, 10.25, 10.95, 11.65, 12.35, 13.05, 14.45]   # story times the stamp hits the paper
WIN = (-.05, 1.15)                # where the player stands for the hold-up (x, z)
WIN_ROT = math.pi + .275          # ...turned to face the cashier
WIN2 = (-.05, .75)                # one step closer, to take the cash
WIN2_ROT = math.pi + .36
CUST = (-.62, .72)                # the customer at his window

CASH = (-.55, -.62)               # where the cashier stands (x, z), facing the lobby (+z)
COUNTER_TOP = 1.05
VAULT = Vector((1.2, 1.3, -4.2))  # centre of the vault opening on the back wall
DOOR_R = 1.18
EXIT = Vector((1.05, .35, 9.0))    # where the tow rope leaves through the front doors (behind the camera)
PAD = Vector((CASH[0] + .12, COUNTER_TOP + .012, -.2))    # the form he stamps
SIGN_X = (.3, -.5)                 # the NEXT WINDOW PLEASE sign slides from the end of the counter to his window
N_NOTES = 170
GIVE = Vector((-.22, COUNTER_TOP + .045, .1))     # where he puts the cash down for the player
INK = (PAD.x - .2, PAD.z + .12)       # ink pad (x, z), where the stamp is left at the end


def sb(name, size, loc, m, rot=(0, 0, 0)):
    """Box in story coords: size (w, h, d) and centre (x, y, z)."""
    return box(name, (size[0], size[2], size[1]), B(*loc), m, rot=rot)


def text(name, body, size, loc, m, extrude=.004, rot=(math.pi / 2, 0, 0)):
    cu = bpy.data.curves.new(name, 'FONT'); cu.body = body; cu.size = size; cu.extrude = extrude
    cu.align_x = 'CENTER'; cu.align_y = 'CENTER'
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


def disc(name, r, depth, m, parent, loc=(0, 0, 0), n=48):
    """Cylinder whose axis is the door's facing direction (Blender y)."""
    o = new_obj(name, cyl_mesh(name, r, r, depth, n), m, smooth=True); o.parent = parent
    o.location = loc; o.rotation_euler = (math.pi / 2, 0, 0)
    return o


# ---------- the set ----------
def build_room():
    cream = mat('wall_cream', hexc(0xc9b48c), rough=.8); green = mat('wall_green', hexc(0x1d4a3c), rough=.55)
    wood = mat('bank_wood', hexc(0x5a3420), rough=.4, coat=.4); brass = mat('brass', hexc(0xd0a040), rough=.25, metal=1.0)
    marble = mat('marble', hexc(0xece6da), rough=.12); dark = mat('tile_dark', hexc(0x2a2f33), rough=.15)
    steel = mat('steel', (.55, .57, .6), rough=.3, metal=1.0); S['steel'] = steel; S['brass'] = brass
    # floor: big checker tiles
    for i in range(-4, 5):
        for j in range(-8, 10):
            sb(f'tile{i}_{j}', (1.0, .04, 1.0), (i + .25, -.02, j + .5), marble if (i + j) % 2 else dark)
    sb('ceiling', (9, .1, 18), (0, 4.25, 1), cream)
    for z in (-3.5, -1.0, 1.5, 4.0):
        sb(f'beam{z}', (9, .22, .3), (0, 4.1, z), wood)
    sb('wall_left', (.2, 4.3, 18), (-3.6, 2.15, 1), cream); sb('wain_left', (.24, 1.2, 18), (-3.58, .6, 1), green)
    sb('wall_right', (.2, 4.3, 18), (4.3, 2.15, 1), cream); sb('wain_right', (.24, 1.2, 18), (4.28, .6, 1), green)
    sb('wall_front', (9, 4.3, .2), (0, 2.15, 9.6), cream)
    # tall arched windows on the right wall glow with the sunset
    sunset = emissive('window_glow', (1.0, .55, .28), 5.0)
    for k, z in enumerate((-2.6, 0.0, 2.6)):
        sb(f'win{k}', (.05, 2.3, 1.1), (4.17, 2.3, z), sunset)
        sb(f'win_fr{k}', (.1, 2.5, .08), (4.15, 2.3, z - .6), wood); sb(f'win_fr2{k}', (.1, 2.5, .08), (4.15, 2.3, z + .6), wood)
        sb(f'win_bar{k}', (.1, .06, 1.2), (4.15, 2.3, z), wood)
    # back wall with the vault opening (square hole hidden behind a round steel collar)
    vx, vy, vz = VAULT; h = .9
    sb('back_l', (vx - h + 3.6, 4.3, .3), ((vx - h - 3.6) / 2, 2.15, vz - .15), cream)
    sb('back_r', (4.3 - vx - h, 4.3, .3), ((vx + h + 4.3) / 2, 2.15, vz - .15), cream)
    sb('back_t', (2 * h, 4.3 - vy - h, .3), (vx, (4.3 + vy + h) / 2, vz - .15), cream)
    sb('back_b', (2 * h, vy - h, .3), (vx, (vy - h) / 2, vz - .15), cream)
    sb('wain_back', (vx - h + 3.6, 1.2, .06), ((vx - h - 3.6) / 2, .6, vz + .02), green)
    sb('wain_back2', (4.3 - vx - h, 1.2, .06), ((vx + h + 4.3) / 2, .6, vz + .02), green)
    collar = new_obj('vault_collar', ring_mesh('vault_collar', .86, 1.42, .34), steel); collar.location = B(vx, vy, vz + .05)
    for k in range(12):                                    # bolts round the collar
        a = k * math.pi / 6
        o = new_obj(f'collar_bolt{k}', cyl_mesh(f'collar_bolt{k}', .05, .05, .06, 10), brass); o.location = B(vx + 1.3 * math.cos(a), vy + 1.3 * math.sin(a), vz + .24)
        o.rotation_euler = (math.pi / 2, 0, 0)
    # inside the vault: shelves of note bundles and a few gold bars
    vin = mat('vault_in', (.32, .34, .36), rough=.4, metal=.6)
    sb('vault_back', (3.2, 3.2, .1), (vx, vy, vz - 3.0), vin); sb('vault_floor', (3.2, .1, 3), (vx, vy - h - .05, vz - 1.6), vin)
    sb('vault_top', (3.2, .1, 3), (vx, vy + 1.5, vz - 1.6), vin)
    sb('vault_sl', (.1, 3.2, 3), (vx - 1.55, vy, vz - 1.6), vin); sb('vault_sr', (.1, 3.2, 3), (vx + 1.55, vy, vz - 1.6), vin)
    note_g = mat('note_green', hexc(0x4fbf7a), rough=.6); band = mat('note_band', hexc(0xf4ead0), rough=.6); gold = mat('gold', hexc(0xffc21a), rough=.2, metal=1.0)
    S['note_g'] = note_g
    for row in range(3):
        sb(f'vshelf{row}', (2.6, .04, .5), (vx, vy - .7 + row * .6, vz - 2.6), steel)
        for k in range(9):
            if row == 2 and k in (3, 4, 5):
                sb(f'gold{k}', (.2, .09, .1), (vx - 1.1 + k * .275, vy - .7 + row * .6 + .07, vz - 2.55), gold); continue
            hh = .1 + .12 * hsh(k, row)
            sb(f'bundle{row}_{k}', (.2, hh, .1), (vx - 1.1 + k * .275, vy - .7 + row * .6 + .02 + hh / 2, vz - 2.55), note_g)
            sb(f'bband{row}_{k}', (.205, hh + .004, .03), (vx - 1.1 + k * .275, vy - .7 + row * .6 + .02 + hh / 2, vz - 2.55), band)
    vl = bpy.data.lights.new('vault_light', 'POINT'); vl.energy = 220; vl.color = (1.0, .9, .6); vl.shadow_soft_size = .3
    link(bpy.data.objects.new('vault_light', vl)).location = B(vx, vy + .9, vz - 1.4)
    # the bank's name over the vault and a wall clock
    text('bank_name', 'PALM COAST SAVINGS', .26, (-1.55, 3.2, vz + .03), brass, extrude=.02)
    clock = disc('clock', .32, .05, mat('clock_face', (.93, .92, .88), .4), None); clock.location = B(-1.9, 2.35, vz + .04)
    crim = new_obj('clock_rim', ring_mesh('clock_rim', .32, .37, .08), brass); crim.location = B(-1.9, 2.35, vz + .05)
    S['clock_hand'] = sb('clock_hand', (.02, .26, .012), (-1.9, 2.35, vz + .075), dark)
    sb('clock_hand2', (.16, .025, .012), (-1.83, 2.35, vz + .075), dark)
    # counter: wood front, marble top, brass-framed glass screen with the cashier's window
    x0, x1 = -3.5, .4
    sb('counter', (x1 - x0, COUNTER_TOP - .04, .6), ((x0 + x1) / 2, (COUNTER_TOP - .04) / 2, -.05), wood)
    sb('counter_top', (x1 - x0 + .1, .05, .72), ((x0 + x1) / 2 + .02, COUNTER_TOP - .025, -.05), marble)
    for k in range(6):
        sb(f'counter_panel{k}', (.5, .7, .02), (x0 + .4 + k * .66, .52, .26), green)
    sb('counter_kick', (x1 - x0, .1, .03), ((x0 + x1) / 2, .05, .27), brass)
    glass = mat('screen_glass', (.8, .9, .95), rough=.03, alpha=.04)
    for k, x in enumerate((x0, -2.6, -1.25, .15)):
        sb(f'screen_post{k}', (.05, 1.15, .05), (x, COUNTER_TOP + .575, .2), brass)
    sb('screen_rail', (x1 - x0 - .2, .05, .05), ((x0 + x1) / 2 - .12, COUNTER_TOP + 1.15, .2), brass)
    for k, (a, b_) in enumerate(((x0, -2.6), (-2.6, -1.25), (-1.25, .15))):
        low = .2 if k == 2 else 0                              # the open slot under his window
        if k < 2:
            sb(f'screen{k}', (b_ - a - .05, 1.12 - low, .012), ((a + b_) / 2, COUNTER_TOP + .56 + low / 2, .2), glass)
    for k, x in enumerate((-3.0, -1.9)):                       # the other windows are closed
        sb(f'closed{k}', (.5, .16, .02), (x, COUNTER_TOP + .09, .05), wood, rot=(-.2, 0, 0))
        text(f'closed_t{k}', 'CLOSED', .075, (x, COUNTER_TOP + .095, .068), brass, rot=(math.pi / 2 - .2, 0, 0))
    # lobby dressing: rope posts and a plant
    red = mat('velvet', hexc(0x9a1420), rough=.8)
    for k, (x, z) in enumerate(((-2.9, 2.2), (-1.5, 2.2), (-2.9, 4.4), (-1.5, 4.4))):
        p = new_obj(f'post{k}', cyl_mesh(f'post{k}', .03, .03, .95, 12), brass, smooth=True); p.location = B(x, .475, z)
        bs = new_obj(f'postb{k}', cyl_mesh(f'postb{k}', .16, .16, .03, 20), brass, smooth=True); bs.location = B(x, .015, z)
        tp = new_obj(f'postt{k}', sphere_mesh(f'postt{k}', .055, 12, 8), brass, smooth=True); tp.location = B(x, .96, z)
    for k, z in enumerate((2.2, 4.4)):
        r = new_obj(f'vrope{k}', tube_mesh(f'vrope{k}', .022, .022), red); place_seg(r, B(-2.9, .88, z), B(-1.5, .88, z))
    pot = new_obj('pot', cyl_mesh('pot', .22, .3, .5, 20), mat('pot', hexc(0xb5653a), .7), smooth=True); pot.location = B(-3.0, .25, VAULT.z + .7)
    leaf = mat('leaf', hexc(0x2f7a3a), rough=.5)
    for k in range(9):
        a = k * 2 * math.pi / 9
        lf = sb(f'leaf{k}', (.12, 1.1, .02), (-3.0 + .28 * math.cos(a), 1.0, VAULT.z + .7 + .28 * math.sin(a)), leaf, rot=(.5 * math.sin(a), .5 * math.cos(a) * -1, 0))
    # lights: warm pendants, a soft key on the cashier, sunset through the windows
    lampm = emissive('pendant', (1.0, .85, .6), 12.0)
    for k, (x, z, e) in enumerate(((-.6, .9, 200), (-2.6, .9, 120), (1.6, -1.6, 170), (1.4, 3.0, 150), (-1.8, 4.5, 110))):
        sh = new_obj(f'pend{k}', cyl_mesh(f'pend{k}', .1, .28, .22, 20), brass, smooth=True); sh.location = B(x, 3.3, z)
        sb(f'pend_cord{k}', (.015, .75, .015), (x, 3.78, z), dark)
        bl = new_obj(f'pend_bulb{k}', sphere_mesh(f'pend_bulb{k}', .07, 10, 8), lampm); bl.location = B(x, 3.22, z)
        lt = bpy.data.lights.new(f'pend_l{k}', 'AREA'); lt.energy = e; lt.size = .5; lt.color = (1.0, .86, .68)
        lo = link(bpy.data.objects.new(f'pend_l{k}', lt)); lo.location = B(x, 3.1, z)
    key = bpy.data.lights.new('key', 'AREA'); key.energy = 190; key.size = 1.4; key.color = (1.0, .9, .8)
    ko = link(bpy.data.objects.new('key', key)); ko.location = B(.9, 2.5, 2.4); ko.visible_camera = False
    ko.rotation_euler = (B(CASH[0], 1.4, CASH[1]) - ko.location).to_track_quat('-Z', 'Y').to_euler()
    for k, z in enumerate((-2.6, 0.0, 2.6)):
        wl = bpy.data.lights.new(f'win_l{k}', 'AREA'); wl.energy = 900; wl.size = 1.6; wl.color = (1.0, .5, .25)
        wo = link(bpy.data.objects.new(f'win_l{k}', wl)); wo.location = B(4.05, 2.4, z); wo.visible_camera = False
        wo.rotation_euler = (B(-1.5, .2, z + .8) - wo.location).to_track_quat('-Z', 'Y').to_euler()


def place_seg(o, a, b):
    """Stretches a unit tube (0..1 along local z) from Blender point a to b."""
    d = b - a
    m = d.to_track_quat('Z', 'Y').to_matrix().to_4x4(); m.translation = a
    o.matrix_world = m @ Matrix.Diagonal(Vector((1, 1, max(d.length, 1e-4), 1)))


def build_door():
    steel, brass = S['steel'], S['brass']
    dark = mat('door_dark', (.2, .21, .23), rough=.35, metal=1.0)
    door = bpy.data.objects.new('door', None); link(door); S['door'] = door
    disc('door_slab', DOOR_R, .3, steel, door, (0, .15, 0), 64)
    disc('door_face', DOOR_R - .16, .06, dark, door, (0, -.03, 0), 64)
    r = new_obj('door_rim', ring_mesh('door_rim', DOOR_R - .16, DOOR_R - .04, .1), brass); r.parent = door; r.location = (0, -.03, 0)
    for k in range(10):                                    # locking bolts
        a = k * math.pi / 5
        disc(f'door_bolt{k}', .07, .12, brass, door, (.86 * math.cos(a), -.06, .86 * math.sin(a)), 14)
    wheel = bpy.data.objects.new('wheel', None); link(wheel); wheel.parent = door; wheel.location = (0, -.22, 0); S['wheel'] = wheel
    w = new_obj('wheel_ring', ring_mesh('wheel_ring', .36, .42, .06), brass); w.parent = wheel
    for k in range(3):
        sp = box(f'wheel_spoke{k}', (.76, .05, .05), (0, 0, 0), brass, rot=(0, k * math.pi / 3, 0)); sp.parent = wheel
    disc('wheel_hub', .1, .22, steel, door, (0, -.14, 0), 20)
    for s in (-1, 1):                                      # hinge knuckles on the right-hand edge
        hk = box(f'hinge{s}', (.3, .16, .2), (DOOR_R - .02, .12, s * .55), dark); hk.parent = door
    S['rope'] = [new_obj(f'rope{k}', tube_mesh(f'rope{k}', .02, .02, 10, 2), mat('rope', hexc(0xd8b25a), .8)) for k in range(2)]
    hook = bpy.data.objects.new('hook', None); link(hook); S['hook'] = hook
    hr = new_obj('hook_ring', ring_mesh('hook_ring', .06, .09, .03, 20), steel); hr.parent = hook
    hs = box('hook_shank', (.035, .035, .16), (0, 0, .14), steel); hs.parent = hook
    S['sparks'] = [new_obj(f'spark{k}', sphere_mesh(f'spark{k}', .03, 6, 4), emissive('spark', (1.0, .7, .2), 40.0)) for k in range(14)]


def build_props():
    marble = bpy.data.materials['marble']
    paper = mat('paper', (.93, .93, .9), rough=.7); ink = mat('ink', hexc(0xc01820), rough=.5)
    sb('forms', (.24, .02, .32), (PAD.x, COUNTER_TOP + .01, PAD.z), paper)
    for k in range(3):
        sb(f'form_line{k}', (.16, .001, .012), (PAD.x, COUNTER_TOP + .0215, PAD.z - .08 + k * .05), mat('form_ink', (.2, .2, .25), .6))
    sb('tray', (.3, .05, .36), (PAD.x + .42, COUNTER_TOP + .025, PAD.z), mat('tray', (.12, .12, .13), .4))
    sb('tray_paper', (.24, .03, .3), (PAD.x + .42, COUNTER_TOP + .05, PAD.z), paper)
    sb('ink_pad', (.12, .025, .09), (INK[0], COUNTER_TOP + .0125, INK[1]), ink)
    stamp = bpy.data.objects.new('stamp', None); link(stamp); S['stamp'] = stamp
    o = new_obj('stamp_base', box_mesh('stamp_base', .07, .05, .03), mat('stamp_wood', hexc(0x3a2416), .4)); o.parent = stamp; o.location = (0, 0, .015)
    o = new_obj('stamp_handle', cyl_mesh('stamp_handle', .016, .022, .08, 12), mat('stamp_h', hexc(0x7a1a1a), .35), smooth=True); o.parent = stamp; o.location = (0, 0, .07)
    o = new_obj('stamp_knob', sphere_mesh('stamp_knob', .028, 12, 8), bpy.data.materials['stamp_h'], smooth=True); o.parent = stamp; o.location = (0, 0, .115)
    # the sign he slides across at the end
    sign = bpy.data.objects.new('sign', None); link(sign); S['sign'] = sign
    o = box('sign_plate', (.5, .012, .15), (0, 0, .1), mat('sign_plate', (.05, .05, .06), .4), rot=(.12, 0, 0)); o.parent = sign
    o = box('sign_base', (.5, .1, .02), (0, .01, .01), S['brass']); o.parent = sign
    cu = bpy.data.curves.new('sign_text', 'FONT'); cu.body = 'NEXT WINDOW\nPLEASE'; cu.size = .05; cu.extrude = .002; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.space_line = .9
    tx = new_obj('sign_text', cu, emissive('sign_text', (1.0, .86, .5), 1.6)); tx.parent = sign; tx.location = (0, -.012, .1); tx.rotation_euler = (math.pi / 2 + .12, 0, 0)
    # banknotes: own design, plain green with a pale band
    me = box_mesh('note', .17, .08, .003)
    S['notes'] = [new_obj(f'note{k}', me, S['note_g']) for k in range(N_NOTES)]
    hero = new_obj('hero_note', me, S['note_g']); S['hero_note'] = hero
    mark = new_obj('paid_mark', ring_mesh('paid_mark', .018, .028, .001, 20), ink); mark.parent = hero; mark.rotation_euler = (math.pi / 2, 0, 0); mark.location = (0, 0, .0025)
    S['mark'] = mark
    cup = bpy.data.objects.new('cup', None); link(cup)
    plastic = mat('cup_plastic', (.9, .95, 1.0), .05, transmission=1.0)
    for nm, me_, m, loc in (('cup_shell', cyl_mesh('cup_shell', .033, .045, .14, 20), plastic, (0, 0, 0)),
                            ('cup_coffee', cyl_mesh('cup_coffee', .03, .04, .1, 20), mat('coffee', hexc(0x6a3f22), .2), (0, 0, -.015)),
                            ('cup_lid', cyl_mesh('cup_lid', .05, .05, .02, 20), mat('lid', (.9, .9, .9), .3), (0, 0, .075)),
                            ('cup_straw', cyl_mesh('cup_straw', .005, .005, .14, 8), mat('straw', hexc(0x3fe6d2), .3), (.012, 0, .13))):
        o = new_obj(nm, me_, m); o.parent = cup; o.location = loc
    S['cup'] = cup


def build_people():
    npc = make_person('npc', dict(skin=0xc98b5e, pants=0x22242a, shirt=0x2fa8f0, dot=0xffe14d, kind='flowers', hair=0x2b1a12, shades=True, shoes=0x1a1a1a, badge=True))
    # cashier's waistcoat over the Hawaiian shirt, open at the front
    vm = torso_mesh('npc_vest', [(.0, .17, .113), (.18, .164, .108), (.3, .188, .118), (.42, .218, .123), (.5, .21, .112)])
    bm = bmesh.new(); bm.from_mesh(vm)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.y < 0 and abs(v.co.x) < .03], context='VERTS')
    bm.to_mesh(vm); bm.free()
    vest = new_obj('npc_vest', vm, mat('vest', hexc(0x1c2230), rough=.6)); vest.parent = npc['torso']; base.subsurf(vest, 1)
    S['npc'] = npc
    pl = make_person('player', dict(skin=0x8d5a3b, pants=0x18181c, shirt=0xff2f90, longSleeves=True, hair=0x111111, shoes=0xf2f2f2))
    hood_m = bpy.data.materials['player_shirt']
    hood = new_obj('player_hood', sphere_mesh('player_hood', .15, 24, 16), hood_m, smooth=True); hood.parent = pl['head']; hood.location = (0, .02, .02); hood.scale = (.95, 1.05, 1.12)
    face = new_obj('player_face', sphere_mesh('player_face', .11, 16, 12), mat('player_void', (.004, .004, .005), .9)); face.parent = pl['head']; face.location = (0, -.07, 0); face.scale = (.8, .7, 1)
    S['player'] = pl
    cu = make_person('cust', dict(skin=0xf0c8a0, pants=0x3a5a8c, shirt=0xf2c230, hair=0xd9d9d9, shoes=0x7a3b2a, longHair=True))
    S['cust'] = cu
    gun = bpy.data.objects.new('gun', None); link(gun); S['gun'] = gun
    gm = mat('gunmetal', (.03, .03, .035), rough=.35, metal=.8)
    for nm, size, loc in (('gun_slide', (.04, .24, .055), (0, .07, .03)), ('gun_grip', (.036, .06, .12), (0, -.02, -.045)), ('gun_guard', (.02, .07, .012), (0, .04, -.02))):
        o = box(nm, size, loc, gm); o.parent = gun
    bundle = bpy.data.objects.new('bundle', None); link(bundle); S['bundle'] = bundle
    for k in range(2):
        o = box(f'bundle{k}', (.19, .1, .045), (0, 0, k * .047 - .0235), S['note_g']); o.parent = bundle
        o = box(f'bundle_band{k}', (.05, .102, .047), (0, 0, k * .047 - .0235), mat('band', (.95, .93, .85), .6)); o.parent = bundle
    bag = new_obj('bag', cyl_mesh('bag', .16, .16, .6, 20), mat('bag', hexc(0x20242c), .7), smooth=True); S['bag'] = bag
    bv = bag.modifiers.new('bev', 'BEVEL'); bv.width = .06; bv.segments = 3
    st = box('bag_strap', (.05, .34, .62), (0, 0, 0), mat('bag_strap', (.05, .05, .05), .6)); st.parent = bag


def build_camera():
    cam = bpy.data.cameras.new('cam'); cam.sensor_fit = 'VERTICAL'; cam.clip_start = .05; cam.clip_end = 200
    co = link(bpy.data.objects.new('cam', cam)); bpy.context.scene.camera = co
    S['cam'] = co


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    base.setup_render()
    w = bpy.data.worlds.new('World'); bpy.context.scene.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = (.02, .015, .012, 1)
    build_room(); build_door(); build_props(); build_people(); build_camera()


# ---------- animation ----------
def story_time(t):
    if t < T['hookEnd']:                      # hook: the door slides through the lobby, slowed down
        return lerp(*HOOK_S, t / T['hookEnd'])
    if t < T['rewindEnd']:                    # rewind: the door goes back on, the notes fly home
        return lerp(HOOK_S[1], 3.3, ease(prog(t, T['hookEnd'], T['rewindEnd'])))
    return t


def talking(t, spans):
    return any(a <= t < b for a, b in spans)


def mouth_of(t, spans):
    return (5 if int(t * 12) % 2 else 2) if talking(t, spans) else 1


def blend(a, b, k):
    return {kk: lerp(a.get(kk, 0), b.get(kk, 0), k) for kk in set(a) | set(b)}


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


def door_state(s):
    """(position of the door's centre, tilt back, roll) in story coords at story time s."""
    d = s - T['rip']
    if d <= 0:
        shake = .012 * math.sin(s * 70) * prog(s, T['rip'] - .3, T['rip'])      # the rope goes tight and the door shudders
        return Vector((VAULT.x + shake, VAULT.y, VAULT.z + .42)), 0.0, 0.0
    tau = .35
    z = VAULT.z + .42 + 14.5 * (d - tau * (1 - math.exp(-d / tau)))
    k = prog(z, VAULT.z, 5.0)
    x = lerp(VAULT.x, 1.0, ease(k))
    drop = ease(prog(d, 0, .28))
    y = lerp(VAULT.y, DOOR_R - .02, drop) + .05 * abs(math.sin(d * 13)) * (1 - prog(d, .9, 1.4))
    tilt = -.22 * drop + .05 * math.sin(d * 9)                                   # leaning back as it is dragged
    roll = .1 * math.sin(d * 7) * drop
    return Vector((x, y, z)), tilt, roll


C = {}


def consts():
    if not C:
        b0 = dict(bend=.14)
        loc = lambda p: (p[0] - CASH[0], p[1], p[2] - CASH[1])        # world -> cashier-local (he faces +z, no rotation)
        hand_up = (PAD.x, COUNTER_TOP + .30, PAD.z); hand_dn = (PAD.x, COUNTER_TOP + .145, PAD.z)
        C['up'] = arm_ik(loc(hand_up), b0, 'R'); C['down'] = arm_ik(loc(hand_dn), b0, 'R')
        C['cup_rest'] = arm_ik(loc((CASH[0] - .34, COUNTER_TOP + .09, -.2)), b0, 'L')
        C['cup_sip'] = arm_ik((-.07, 1.47, .2), dict(bend=.05), 'L')
        b1 = dict(bend=.42)
        C['sign_a'] = arm_ik(loc((SIGN_X[0] - .02, COUNTER_TOP + .2, -.02)), b1, 'R')
        C['sign_b'] = arm_ik(loc((SIGN_X[1] + .2, COUNTER_TOP + .2, -.02)), b1, 'R')
        C['under'] = arm_ik(loc((CASH[0] + .22, COUNTER_TOP - .2, -.5)), b0, 'R')     # reaching for the cash behind the counter
        C['give'] = arm_ik(loc((GIVE.x, GIVE.y + .11, GIVE.z - .06)), dict(bend=.4), 'R')
        dx, dz = GIVE.x - WIN2[0], GIVE.z - WIN2[1]; cr, sr = math.cos(WIN2_ROT), math.sin(WIN2_ROT)
        C['grab'] = arm_ik((dx * cr - dz * sr, GIVE.y + .08, dx * sr + dz * cr), dict(bend=.3), 'R')   # player-local
        C['hold'] = dict(shR=.5, elR=1.5, shzR=.15)                    # player: hook carried at his side
        C['attach'] = dict(shR=2.0, elR=.5, shzR=.1)
    return C


def stamp_k(s):
    """0 = hand up, 1 = stamp on the paper, for the regular stamping rhythm."""
    k = 0.0
    for ts in STAMPS:
        k = max(k, ease(prog(s, ts - .16, ts)) * (1 - ease(prog(s, ts + .06, ts + .28))))
    return k


def note_state(k, s):
    """Position (story), rotation and visibility of flying banknote k at story time s."""
    rel = T['rip'] + .03 + hsh(k, 1) ** 2 * 1.3
    a = s - rel
    if a <= 0:
        return None
    p0 = Vector((VAULT.x + (hsh(k, 2) - .5) * 1.3, VAULT.y + (hsh(k, 3) - .5) * 1.3, VAULT.z - .3))
    tau = .55 + .3 * hsh(k, 4)
    g = tau * (1 - math.exp(-a / tau))
    vz = 6 + 13 * hsh(k, 5); vx = (hsh(k, 6) - .62) * 9; vy = 1.5 + 5.5 * hsh(k, 7)
    x = p0.x + vx * g; z = p0.z + vz * g
    fall = 1.0 + .9 * hsh(k, 8)
    y = p0.y + vy * g - fall * max(0, a - .25) ** 1.15
    x += .25 * math.sin(a * (2 + 2 * hsh(k, 9)) + k) * min(a, 1)
    x = clamp(x, -3.4, 4.1); z = min(z, 9.3)
    floor = .012 + .004 * hsh(k, 10)
    if x < .45 and -.42 < z < .32:
        floor = COUNTER_TOP + .01
    if y <= floor:
        return Vector((x, floor, z)), Euler((0, 0, k * 1.7), 'XYZ')
    sp = 5 + 6 * hsh(k, 11)
    return Vector((x, y, z)), Euler((a * sp, a * sp * .7 + k, k * 1.3), 'XYZ')


def update(frame):
    t = frame / FPS
    s = story_time(t)
    c = consts()
    npc, player, cup, door = S['npc'], S['player'], S['cup'], S['door']
    # ---------- the vault door, the rope and the sparks ----------
    dp, tilt, roll = door_state(s)
    dm = Matrix.Translation(B(dp.x, dp.y, dp.z)) @ Euler((tilt, roll, 0), 'XYZ').to_matrix().to_4x4()
    door.matrix_world = dm
    S['wheel'].rotation_euler = (0, 0, 0)
    d = s - T['rip']
    hub = to_story(dm @ Vector((0, -.26, 0)))
    for k, o in enumerate(S['sparks']):
        if .15 < d < 1.3:
            ph = (s * 9 + hsh(k, 1)) % 1
            o.location = B(dp.x + (hsh(k, 2) - .5) * 1.2 + (hsh(k, 4) - .5) * ph, .03 + .5 * ph * (1 - ph) * 2 * hsh(k, 3), dp.z - .1 - ph * (1.0 + hsh(k, 5)))
            o.scale = (1 - ph,) * 3
        else:
            o.location = B(0, -40, 0)
    # ---------- the player ----------
    walk_end, attach_end, side_end = 7.25 + SH, 7.6 + SH, 7.85 + SH
    arrive, leave, corner = 5.2, 9.1, 9.5
    hook_pos = None
    hidden = s < T['enter'] or (t < T['rewindEnd'] and s < T['action'])
    aimk = ease(prog(s, 5.2, 5.45)) * (1 - ease(prog(s, 8.95, 9.2)))          # the gun comes up
    if hidden:
        proot = person_root(0, -60, 0); ppose = {}
    elif s < walk_end:
        if s < arrive:                                       # walks in, straight to his window
            k = prog(s, T['enter'], arrive)
            proot = person_root(lerp(1.5, WIN[0], k), 0, lerp(3.8, WIN[1], k), math.pi + lerp(.46, .275, k))
            ppose = pose_of('walk', s * 13, 1.2 * (1 - prog(k, .85, 1)))
        elif s < leave:                                      # the hold-up
            k = ease(prog(s, 8.4, 8.65))                      # steps up to the counter for the cash
            proot = person_root(WIN[0], 0, lerp(WIN[1], WIN2[1], k), lerp(WIN_ROT, WIN2_ROT, k))
            ppose = pose_of('walk', s * 13, .7 * (1 - abs(2 * k - 1))) if 0 < k < 1 else {}
        elif s < corner:                                     # round the end of the counter...
            k = prog(s, leave, corner)
            proot = person_root(lerp(WIN2[0], .95, ease(k)), 0, lerp(WIN2[1], .55, k), lerp(WIN2_ROT, math.pi - .5, ease(prog(k, 0, .7))))
            ppose = pose_of('walk', s * 15, 1.2 * prog(k, 0, .4))
        else:                                                # ...and off to the vault
            k = prog(s, corner, walk_end)
            proot = person_root(lerp(.95, VAULT.x + .1, k), 0, lerp(.55, VAULT.z + 1.15, k), lerp(math.pi - .1, math.pi, prog(k, .6, 1)))
            ppose = pose_of('walk', s * 15, 1.3)
        grab = ease(prog(s, 8.6, 8.85)) * (1 - ease(prog(s, 8.92, 9.1)))
        stash = ease(prog(s, 8.92, 9.1)) * (1 - ease(prog(s, 9.15, 9.3)))
        hold = ease(prog(s, 9.25, 9.45))
        aim_pose = dict(shL=1.5 + .015 * math.sin(s * 5), elL=.05, shzL=.0)
        for kk, v in aim_pose.items():
            ppose[kk] = lerp(ppose.get(kk, 0), v, aimk)
        for kk in ('shR', 'elR', 'shzR'):
            v = ppose.get(kk, 0)
            v = lerp(v, c['grab'][kk], grab); v = lerp(v, dict(shR=-.7, elR=1.7, shzR=.1)[kk], stash); v = lerp(v, c['hold'][kk], hold)
            ppose[kk] = v
        ppose['bend'] = .3 * grab
    elif s < attach_end:
        k = ease(prog(s, walk_end, attach_end - .1))
        proot = person_root(VAULT.x + .1, 0, VAULT.z + 1.15, math.pi)
        ppose = blend(c['hold'], c['attach'], k)
    elif s < 8.5 + SH:
        k = ease(prog(s, attach_end, side_end))
        proot = person_root(lerp(VAULT.x + .1, VAULT.x + 1.75, k), 0, VAULT.z + 1.15, math.pi)
        ppose = pose_of('walk', s * 13, .8 * (1 - abs(2 * k - 1)) + .0) if 0 < k < 1 else {}
        ppose.update(shL=2.6 * ease(prog(s, 8.0 + SH, 8.25 + SH)), elL=.4, shR=2.6 * ease(prog(s, 8.0 + SH, 8.25 + SH)), elR=.4)   # arms up: it worked
    else:
        k = ease(prog(s, 8.5 + SH, 9.5 + SH))
        proot = person_root(lerp(VAULT.x + 1.75, VAULT.x + .2, ease(prog(k, 0, .6))), .0 + .32 * prog(k, .55, .8), lerp(VAULT.z + 1.15, VAULT.z - 1.5, k), math.pi)
        ppose = pose_of('walk', s * 13, 1.0 * (1 - prog(k, .9, 1)))
        ppose['bend'] = .5 * prog(k, .9, 1) * (.7 + .3 * math.sin(s * 8))
    PP, PM = apply_person(player, proot, ppose, (0, 0, 0), 1)
    S['bag'].matrix_world = PM @ Matrix.Translation(PP['chest'] + Vector((0, -.12, -.2))) @ Matrix.Rotation(.5, 4, 'Z') @ CONV.inverted()
    hand_w = to_story(PM @ PP['handR']); gun_w = to_story(PM @ PP['handL'])
    yaw_p = math.atan2(proot[0][2], proot[2][2])               # which way the player faces
    gun = S['gun']
    if hidden or s >= 9.2:
        gun.location = B(0, -40, 0)
    else:
        gun.matrix_world = (Matrix.Translation(B(gun_w.x, gun_w.y, gun_w.z)) @ Matrix.Rotation(yaw_p + math.pi, 4, 'Z')
                            @ Matrix.Rotation(-1.35 * (1 - aimk), 4, 'X') @ Matrix.Diagonal(Vector((1.25, 1.25, 1.25, 1))))
    # ---------- hook and rope ----------
    if hidden:
        hook_pos = Vector((0, -40, 0))
    elif s < attach_end - .1:
        hip_w = to_story(PM @ (PP['hipR'] + Vector((-.09, .02, 0))))        # clipped to his belt until he heads for the vault
        hook_pos = hip_w.lerp(hand_w, ease(prog(s, 9.25, 9.45)))
    else:
        hook_pos = hub
    S['hook'].matrix_world = Matrix.Translation(B(*hook_pos)) @ Matrix.Rotation(math.pi / 2, 4, 'X')
    r0, r1 = S['rope']
    if hidden:
        place_seg(r0, B(0, -40, 0), B(0, -40, 1)); place_seg(r1, B(0, -41, 0), B(0, -41, 1))
    else:
        taut = ease(prog(s, T['rip'] - .32, T['rip'] - .08))
        mid = Vector((lerp(hook_pos.x, EXIT.x, .12), .03, min(hook_pos.z + 1.0, 8.5)))          # slack: it trails on the floor behind him
        mid_t = hook_pos.lerp(EXIT, .12)
        mid = mid.lerp(mid_t, taut)
        place_seg(r0, B(*hook_pos), B(*mid)); place_seg(r1, B(*mid), B(EXIT.x, lerp(.03, EXIT.y, taut), EXIT.z))
    # ---------- the cashier ----------
    m_npc = mouth_of(t, TALK)
    sk = stamp_k(s)
    q = s - T['quiet']
    slide = ease(prog(q, 1.35, 2.0)); reach = ease(prog(q, 1.1, 1.35)); back = ease(prog(q, 2.05, 2.35))
    sip_end = ease(prog(q, 2.15, 2.5))
    hook_sip = ease(prog(t, .85, 1.25)) * (1 - ease(prog(t, 1.7, 1.98))) if t < T['hookEnd'] else 0
    sip = max(sip_end, hook_sip)
    a1 = ease(prog(s, 7.2, 7.4)); a2 = ease(prog(s, 7.4, 7.75)); a3 = ease(prog(s, 7.75, 8.3))     # stamp down, reach under, cash up
    a4 = ease(prog(s, 8.45, 8.85)); a5 = ease(prog(s, 8.95, 9.2))                                   # back to the stamp, pick it up
    arm_r = blend(c['up'], c['down'], max(sk, a1 * (1 - a5)))
    arm_r = blend(arm_r, c['under'], a2 * (1 - a3)); arm_r = blend(arm_r, c['give'], a3 * (1 - a4))
    bend = lerp(.14, .4, a3 * (1 - a4))
    if q > 1.0:
        tgt = blend(c['sign_a'], c['sign_b'], slide)
        arm_r = blend(arm_r, tgt, reach); bend = lerp(.14, .42, reach)
        rest = dict(shR=.35, elR=1.2, shzR=.1)
        arm_r = blend(arm_r, rest, back); bend = lerp(bend, .06, back)
    arm_l = blend(c['cup_rest'], c['cup_sip'], sip)
    bend = lerp(bend, .05, sip)
    pose = dict(arm_r); pose.update(arm_l); pose['bend'] = bend
    look = ease(prog(s, 5.4, 5.65)) * (1 - ease(prog(s, 8.9, 9.3)))               # looks up at the gun
    sigh = ease(prog(s, 7.0, 7.3)) * (1 - ease(prog(s, 7.7, 8.0)))
    yaw = .3 * look
    note_look = ease(prog(q, .35, .6)) * (1 - ease(prog(q, 1.0, 1.2)))
    cam_look = ease(prog(q, 2.45, 2.75))
    pitch = .42 * (1 - look) * (1 - sip) * (1 - cam_look) + .2 * sigh - .1 * sip + .1 * note_look
    root = person_root(CASH[0], 0, CASH[1], 0)
    P, M = apply_person(npc, root, pose, (pitch, yaw, 0), m_npc)
    hand_r = to_story(M @ P['handR']); hand_l = to_story(M @ P['handL'])
    # the stamp: in his right hand until he lets go of it to slide the sign
    stamp = S['stamp']
    if 7.4 <= s < 8.85:
        stamp.matrix_world = Matrix.Translation(B(PAD.x, COUNTER_TOP + .0, PAD.z))          # left on the form while he gets the cash
    elif q < 1.05:
        stamp.matrix_world = Matrix.Translation(B(hand_r.x, hand_r.y - .145 + .0, hand_r.z))
    else:
        stamp.matrix_world = Matrix.Translation(B(INK[0], COUNTER_TOP + .025, INK[1]))      # parked on the ink pad
    # the sign follows his hand across the counter
    sx = lerp(SIGN_X[0], SIGN_X[1], slide)
    S['sign'].matrix_world = Matrix.Translation(B(sx, COUNTER_TOP, .0))
    # coffee: in his left hand the whole time, upright
    cup.location = B(hand_l.x + .0, hand_l.y - .0, hand_l.z + .05)
    cup.rotation_euler = (0, 0, 0)
    # ---------- the cash he hands over ----------
    bundle = S['bundle']
    if s < 7.6 or s >= 9.1 or t < T['rewindEnd']:
        bundle.location = B(0, -40, 0); bundle.rotation_euler = (0, 0, 0)
    else:
        bp = (hand_r + Vector((0, -.11, .06))).lerp(GIVE, ease(prog(s, 8.2, 8.4)))
        bp = bp.lerp(hand_w + Vector((0, -.06, 0)), ease(prog(s, 8.72, 8.88)))
        bundle.matrix_world = Matrix.Translation(B(*bp)) @ Matrix.Rotation(.25, 4, 'Z')
    # ---------- the customer ----------
    cust = S['cust']
    if t < T['rewindEnd'] or s >= 7.0 or s < 2.0:
        apply_person(cust, person_root(0, -60, 0), {}, (0, 0, 0), 1)
    else:
        up = ease(prog(s, 5.4, 5.62)); rk = prog(s, 5.8, 6.9)
        cpose = dict(shR=.95 * (1 - up), elR=.9 * (1 - up) + .5 * up, elL=.15 + .35 * up, shzL=2.6 * up, shzR=2.6 * up)
        if rk > 0:
            cpose.update({kk: v for kk, v in pose_of('walk', s * 17, 1.4).items() if kk[:2] in ('hi', 'kn', 'bo')})
        crot = lerp(math.pi, 2 * math.pi - .19, ease(prog(s, 5.75, 6.05)))
        croot = person_root(lerp(CUST[0], -1.9, rk), 0, lerp(CUST[1], 7.5, rk ** 1.3), crot)
        apply_person(cust, croot, cpose, (.25 * (1 - up), 0, 0), 5 if up > .5 else 1)
    # ---------- banknotes ----------
    for k, o in enumerate(S['notes']):
        st = note_state(k, s)
        if st is None or (k == 156 and t >= T['quiet']):   # 156 would drift across his face in the close-up
            o.location = B(0, -40, 0); continue
        o.matrix_world = Matrix.Translation(B(*st[0])) @ st[1].to_matrix().to_4x4()
    hero = S['hero_note']
    if q < .1 or t < T['rewindEnd']:
        hero.location = B(0, -40, 0); hero.rotation_euler = (0, 0, 0)
    else:
        u = prog(q, .1, .75)
        rest_p = Vector((PAD.x, COUNTER_TOP + .024, PAD.z))
        pos = rest_p + Vector((.5 * (1 - u) + .12 * math.sin(u * 9) * (1 - u), 1.1 * (1 - u) ** 1.3, .25 * (1 - u)))
        hero.matrix_world = Matrix.Translation(B(*pos)) @ Euler((.9 * math.sin(u * 8) * (1 - u), .7 * math.sin(u * 6 + 1) * (1 - u), .3 + 2 * (1 - u)), 'XYZ').to_matrix().to_4x4()
    S['mark'].scale = (1, 1, 1) if s >= STAMPS[-1] else (0, 0, 0)
    set_camera(t, s)


def to_story(v):
    return (CONV.inverted() @ v.to_4d()).to_3d()


# ---------- cameras ----------
def aim(pos, look, fov):
    cam = S['cam']; p = B(*pos); l = B(*look)
    cam.location = p; cam.rotation_euler = (l - p).to_track_quat('-Z', 'Y').to_euler()
    cam.data.angle = math.radians(fov)


def hook_cam(t, s):
    d = s - T['rip']
    sh = (.03 * math.exp(-max(d, 0) * 2.2) * math.sin(s * 47)) if d > 0 else 0       # the room shakes as the door goes
    return aim((-.2, 1.5 + sh, 2.4), (.02, 1.42 + sh * .6, -1.5), 60)


def set_camera(t, s):
    t = min(t, T['title'] - 1e-6)
    if t < T['rewindEnd']:
        return hook_cam(t, s)
    if t < T['wide']:                                          # a quiet bank: he is serving a customer
        k = ease(prog(t, T['rewindEnd'], T['wide']))
        return aim((1.6, 1.5, 3.2 - .15 * k), (-.5, 1.22, .1), 42)
    if t < T['ots']:                                           # the player walks in and pulls a gun
        k = prog(t, T['wide'], T['ots'])
        return aim((.9, 1.55, 4.6 - .3 * k), (-.1, 1.25, -.6), 50)
    if t < T['wide2']:                                         # over the player's shoulder: the cashier and the gun
        k = ease(prog(t, T['ots'], T['wide2']))
        return aim((lerp(3.9, 3.6, k), 1.45, .95), (-.3, 1.22, .36), lerp(54, 52, k))
    if t < T['action']:                                        # the player takes the cash and runs to the vault
        k = prog(t, T['wide2'], T['action'])
        return aim((.5, 1.55, 5.0 - .3 * k), (.42, 1.3, -3.0), 50)
    if t < T['quiet']:
        return hook_cam(t, s)
    k = ease(prog(t, T['quiet'], T['title']))                  # close on him through the glass
    return aim((-.4, 1.5, 2.25 - .15 * k), (-.5, 1.32, -.5), 38)
