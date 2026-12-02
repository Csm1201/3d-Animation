"""Life as a GTA 6 NPC, Ep. 5: "The Follower". Blender/Cycles scene.

A player follows the NPC for a whole day. Five small sets (bathroom, bus stop, office, gym, bedroom) are built on the same
spot; only the one in use is in front of the camera, the others are parked far away. In every set he faces the camera and
the player (pink hoodie, never a face) is right behind or beside him.
Reuses Ep. 1's materials and character rig from animations/fantastic-blender/scene.py (imported as `base`).
Story coordinates: x right, y up, z towards the camera; B() converts to Blender.
"""
import math
import os
import sys

import bpy  # noqa: F401
from mathutils import Euler, Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
import importlib.util  # noqa: E402
_spec = importlib.util.spec_from_file_location('ep1_scene', os.path.join(HERE, '..', 'fantastic-blender', 'scene.py'))
base = importlib.util.module_from_spec(_spec); sys.modules['ep1_scene'] = base; _spec.loader.exec_module(base)
from ep1_scene import (B, CONV, S, apply_person, box, box_mesh, clamp, cyl_mesh, ease, emissive, fk, hexc, hsh,  # noqa: E402
                       lerp, link, make_person, mat, new_obj, person_root, pose_of, prog, sphere_mesh)

FPS, DUR = 30, 14.8
base.FPS = FPS
# timeline (seconds): one gag per set. The hook is the first set: on frame 0 the player is already behind him at the mirror.
T = dict(bath=0.0, bus=2.2, office=4.4, gym=7.4, bed=9.7, bed2=12.5, lamp=13.3, title=13.9)
ORDER = ['bath', 'bus', 'office', 'gym', 'bed']
LINES = dict(again=(4.45, 'again'))
TALK = [(5.45, 7.32)]             # spoken span (set from the voice file; a sigh comes first, from 4.55)
SEAT = -.46                       # root height of a seated person (seat at .47)
BED_Y = .62                       # root height of someone lying on the mattress
LIE = (-math.pi / 2, 0, 0)        # lying on the back, head away from the camera


def sb(name, size, loc, m, rot=(0, 0, 0)):
    """Box in story coords: size (w, h, d) and centre (x, y, z)."""
    return box(name, (size[0], size[2], size[1]), B(*loc), m, rot=rot)


def cyl(name, r0, r1, h, loc, m, n=20):
    o = new_obj(name, cyl_mesh(name, r0, r1, h, n), m, smooth=True); o.location = B(*loc)
    return o


def text(name, body, size, loc, m, extrude=.004):
    cu = bpy.data.curves.new(name, 'FONT'); cu.body = body; cu.size = size; cu.extrude = extrude
    cu.align_x = 'CENTER'; cu.align_y = 'CENTER'
    o = new_obj(name, cu, m); o.location = B(*loc); o.rotation_euler = (math.pi / 2, 0, 0)
    return o


def area(name, energy, size, color, pos, target, cam_visible=False):
    lt = bpy.data.lights.new(name, 'AREA'); lt.energy = energy; lt.size = size; lt.color = color
    o = link(bpy.data.objects.new(name, lt)); o.location = B(*pos); o.visible_camera = cam_visible
    o.rotation_euler = (B(*target) - o.location).to_track_quat('-Z', 'Y').to_euler()
    return o


def room(tag, wall, floor, back=-2.2, half=3.2, height=3.6, depth=7.0):
    sb(f'{tag}_floor', (2 * half, .1, depth), (0, -.05, back + depth / 2), floor)
    sb(f'{tag}_back', (2 * half, height, .2), (0, height / 2, back - .1), wall)
    sb(f'{tag}_left', (.2, height, depth), (-half - .1, height / 2, back + depth / 2), wall)
    sb(f'{tag}_right', (.2, height, depth), (half + .1, height / 2, back + depth / 2), wall)
    sb(f'{tag}_ceil', (2 * half, .1, depth), (0, height + .05, back + depth / 2), wall)
    sb(f'{tag}_front', (2 * half, height, .2), (0, height / 2, back + depth + .1), wall)


# ---------- the sets ----------
def set_bath():
    tile = mat('bath_tile', hexc(0x8fd6c8), rough=.15); grout = mat('bath_grout', hexc(0xe9f4f0), rough=.5)
    white = mat('bath_white', (.93, .93, .92), rough=.15); chrome = mat('chrome', (.8, .82, .85), rough=.12, metal=1.0)
    room('bath', grout, mat('bath_floor', hexc(0x3a4a52), rough=.2), back=-1.5, half=1.9, height=3.0, depth=4.0)
    for i in range(10):
        for j in range(7):
            sb(f'bath_t{i}_{j}', (.36, .36, .02), (-1.71 + i * .38, .2 + j * .38, -1.49), tile)
    sb('sink_unit', (1.5, .86, .5), (0, .43, .6), mat('bath_wood', hexc(0x7a5236), rough=.5))
    sb('sink_top', (1.56, .05, .56), (0, .885, .6), white)
    sb('basin', (.5, .02, .3), (0, .912, .62), mat('basin', (.6, .65, .68), rough=.1))
    cyl('tap', .018, .018, .16, (0, .99, .42), chrome); sb('tap_spout', (.03, .03, .14), (0, 1.06, .48), chrome)
    sb('soap', (.09, .04, .06), (.5, .93, .55), mat('soap', hexc(0xff9ac0), rough=.3))
    sb('curtain', (1.0, 2.0, .04), (-1.3, 1.15, -1.2), mat('curtain', hexc(0xf4f0e2), rough=.7))
    sb('curtain_rail', (1.2, .03, .03), (-1.3, 2.17, -1.2), chrome)
    sb('towel', (.42, .7, .04), (1.2, 1.25, -1.46), mat('towel', hexc(0xff8a5c), rough=.9)); sb('towel_rail', (.55, .025, .05), (1.2, 1.62, -1.45), chrome)
    cyl('bath_window', .34, .34, .04, (.25, 2.25, -1.48), emissive('bath_glow', (1.0, .75, .5), 4.0)).rotation_euler = (math.pi / 2, 0, 0)
    area('bath_key', 260, 1.2, (1.0, .94, .86), (.5, 2.3, 2.2), (0, 1.45, 0))
    area('bath_fill', 70, 2.0, (.75, .9, 1.0), (-1.5, 1.6, 1.8), (0, 1.3, -.3))
    area('bath_top', 120, 1.0, (1.0, .85, .7), (0, 2.9, -.4), (0, 0, -.4))


def set_bus():
    pave = mat('pave', hexc(0xb9b2a6), rough=.8); teal = mat('shelter', hexc(0x16a79a), rough=.35)
    sb('bus_floor', (30, .1, 14), (0, -.05, 1), pave); sb('bus_road', (30, .02, 5), (0, .0, 4.6), mat('road', hexc(0x34363c), rough=.7))
    sb('bus_kerb', (30, .1, .15), (0, .05, 2.05), mat('kerb', hexc(0xe2ddd2), rough=.7))
    sb('sky', (40, 16, .1), (0, 6, -9), emissive('sky', (1.0, .62, .42), 2.2))
    for k, (x, w, h, c) in enumerate(((-5.5, 3.2, 5.0, 0xf2a0b8), (-2.2, 2.6, 3.4, 0x7fd0e0), (.6, 3.0, 6.0, 0xf6d27a), (4.0, 3.4, 4.2, 0xa6e0b0), (7.4, 3.0, 5.4, 0xf2a0b8))):
        sb(f'bldg{k}', (w, h, 2), (x, h / 2, -6), mat(f'bldg{k}', hexc(c), rough=.8))
        for i in range(int(w / .8)):
            for j in range(int(h / 1.1)):
                sb(f'bwin{k}_{i}_{j}', (.4, .55, .05), (x - w / 2 + .5 + i * .8, .9 + j * 1.1, -4.98), mat('bwin', hexc(0x35506a), rough=.1))
    for k in range(3):                                       # palms
        x = (-3.6, 2.9, 5.6)[k]
        cyl(f'palm{k}', .09, .13, 3.4, (x, 1.7, -2.6), mat('trunk', hexc(0x6a4a30), rough=.8), 10)
        for a in range(7):
            an = a * 2 * math.pi / 7
            sb(f'frond{k}_{a}', (1.3, .03, .26), (x + .55 * math.cos(an), 3.3, -2.6 + .55 * math.sin(an)), mat('frond', hexc(0x2f8a45), rough=.6), rot=(0, .45, -an))
    for x in (-1.45, 1.45):
        sb(f'sh_post{x}', (.06, 2.2, .06), (x, 1.1, -.55), teal)
    sb('sh_roof', (3.2, .07, 1.3), (0, 2.25, -.05), teal)
    sb('sh_glass', (2.84, 1.5, .02), (0, 1.35, -.55), mat('sh_glass', (.7, .9, .95), rough=.05, alpha=.18))
    sb('bench', (2.7, .06, .42), (0, .47, -.12), mat('bench', hexc(0xd9a45a), rough=.5))
    for x in (-1.2, 1.2):
        sb(f'bench_leg{x}', (.06, .44, .36), (x, .22, -.12), teal)
    cyl('bus_pole', .03, .03, 2.6, (1.95, 1.3, .3), mat('pole', (.75, .76, .78), rough=.3, metal=1.0), 10)
    cyl('bus_disc', .3, .3, .04, (1.95, 2.45, .32), mat('bus_disc', hexc(0xff2f90), rough=.4)).rotation_euler = (math.pi / 2, 0, 0)
    text('bus_txt', 'BUS', .2, (1.95, 2.45, .35), mat('bus_txt', (.97, .97, .97), rough=.5))
    area('bus_sun', 3200, 3.0, (1.0, .78, .55), (-5, 5, 5), (0, 1, 0))
    area('bus_fill', 500, 5.0, (.7, .82, 1.0), (4, 3, 5), (0, 1, 0))


def set_office():
    room('off', mat('off_wall', hexc(0xb9c4cf), rough=.8), mat('off_floor', hexc(0x4a5a6a), rough=.9), back=-2.6, half=3.0, height=3.2, depth=6.5)
    fabric = mat('cubicle', hexc(0x5f7fa6), rough=.95); grey = mat('off_grey', (.78, .78, .8), rough=.5)
    dark = mat('off_dark', (.06, .06, .07), rough=.35)
    sb('partition', (2.9, 1.25, .07), (0, .625, -.72), fabric); sb('partition_cap', (2.94, .04, .1), (0, 1.27, -.72), grey)
    sb('desk', (1.9, .05, .75), (0, .745, .45), mat('desk', hexc(0xe8dcc6), rough=.4))
    for x in (-.9, .9):
        sb(f'desk_leg{x}', (.05, .72, .7), (x, .36, .45), grey)
    sb('chair_seat', (.5, .08, .48), (0, .43, -.02), dark); sb('chair_back', (.46, .6, .07), (0, .8, -.3), dark); cyl('chair_post', .04, .04, .4, (0, .2, -.02), grey, 10)
    mon = sb('monitor', (.6, .38, .04), (.58, 1.08, .5), dark, rot=(0, 0, -.5)); sb('mon_stand', (.06, .2, .06), (.58, .87, .5), dark); sb('mon_foot', (.24, .02, .18), (.58, .78, .5), dark)
    sb('keyboard', (.46, .025, .16), (.02, .782, .4), dark)
    sb('papers', (.3, .03, .22), (-.62, .785, .5), mat('paper', (.93, .93, .9), rough=.7))
    sb('off_window', (1.6, 1.1, .05), (-1.4, 2.1, -2.58), emissive('off_glow', (.7, .88, 1.0), 3.0))
    sb('poster', (.7, .9, .03), (1.5, 2.1, -2.58), mat('poster', hexc(0xffd24a), rough=.6))
    text('poster_t', 'HANG IN\nTHERE', .13, (1.5, 2.1, -2.55), dark)
    cyl('off_pot', .12, .16, .26, (-1.25, .9, -.72 + .0), mat('pot', hexc(0xb5653a), rough=.7))
    for a in range(6):
        an = a * math.pi / 3
        sb(f'off_leaf{a}', (.06, .5, .015), (-1.25 + .12 * math.cos(an), 1.3, -.72 + .12 * math.sin(an)), mat('leaf', hexc(0x2f7a3a), rough=.5), rot=(.4 * math.sin(an), -.4 * math.cos(an), 0))
    area('off_key', 300, 1.6, (.92, .97, 1.0), (.8, 2.9, 2.2), (0, 1.2, 0))
    area('off_top', 260, 2.0, (.9, .96, 1.0), (0, 3.1, -.6), (0, 0, -.6))
    area('off_warm', 80, 1.5, (1.0, .8, .6), (-2.2, 1.4, 1.6), (0, 1.2, 0))


def set_gym():
    room('gym', mat('gym_wall', hexc(0x20262e), rough=.7), mat('gym_floor', hexc(0x16181c), rough=.6), back=-3.0, half=3.2, height=3.4, depth=7.5)
    dark = mat('gym_dark', (.05, .05, .06), rough=.4); steel = mat('gym_steel', (.6, .62, .65), rough=.3, metal=1.0)
    sb('neon', (4.2, .07, .05), (0, 2.55, -2.97), emissive('neon', (1.0, .18, .6), 14.0))
    sb('neon2', (.07, 1.5, .05), (-2.4, 1.8, -2.97), emissive('neon_b', (.2, .9, 1.0), 12.0))
    text('gym_txt', 'NO PAIN', .42, (0, 2.0, -2.96), emissive('gym_txt', (1.0, .9, .3), 5.0), extrude=.02)
    for k, x in enumerate((-.55, .55)):
        sb(f'tm_base{k}', (.78, .18, 1.7), (x, .09, 0), dark); sb(f'tm_belt{k}', (.56, .02, 1.5), (x, .19, 0), mat('belt', (.2, .2, .22), rough=.8))
        sb(f'tm_console{k}', (.6, .12, .1), (x, .3, .82), steel)
    sb('rack', (2.0, .06, .4), (-1.9, .6, -2.6), steel); sb('rack2', (2.0, .06, .4), (-1.9, 1.0, -2.6), steel)
    for k in range(5):
        for j in range(2):
            c = cyl(f'db{k}_{j}', .1, .1, .3, (-2.7 + k * .4, .73 + j * .4, -2.6), dark, 12); c.rotation_euler = (0, math.pi / 2, 0)
    cyl('ball', .34, .34, .0, (2.3, .34, -2.3), dark)
    o = new_obj('gym_ball', sphere_mesh('gym_ball', .36, 24, 16), mat('gym_ball', hexc(0x16a79a), rough=.4), smooth=True); o.location = B(2.3, .36, -2.2)
    area('gym_key', 420, 1.6, (1.0, .96, .92), (-.6, 3.0, 3.0), (0, 1.2, 0))
    area('gym_rim', 500, 1.5, (1.0, .25, .65), (2.8, 2.4, -2.2), (0, 1.3, 0))
    area('gym_rim2', 350, 1.5, (.25, .85, 1.0), (-2.8, 2.4, -2.0), (0, 1.3, 0))


def duvet_mesh(name, bodies):
    """A duvet draped over the mattress in story coords, with a bump for each sleeper (x positions) and sides that hang down."""
    def sm(v, lo, hi):
        k = clamp((v - lo) / (hi - lo), 0, 1); return k * k * (3 - 2 * k)
    nx, nz = 56, 44; x0, x1, z0, z1 = -1.0, 1.0, -.72, .9
    verts, faces, white = [], [], []
    for j in range(nz + 1):
        z = lerp(z0, z1, j / nz)
        for i in range(nx + 1):
            x = lerp(x0, x1, i / nx)
            y = .585 + .007 * math.sin(9 * x + 2) * math.sin(7 * z + 1)
            bump = 0
            for bx in bodies:
                dx = x - bx
                torso = .27 * math.exp(-(dx / .3) ** 2)
                legs = .21 * max(math.exp(-((dx - .1) / .12) ** 2), math.exp(-((dx + .1) / .12) ** 2))
                body = lerp(torso, legs, sm(z, -.25, .1)) * (1 - sm(z, .56, .72))
                toes = .31 * math.exp(-((z - .5) / .1) ** 2) * math.exp(-(dx / .2) ** 2)
                bump = max(bump, body + toes)
            y += bump
            d = max(abs(x) - .85, z - .76, 0)
            y = lerp(y, .26 + .02 * math.sin(14 * x + 9 * z), sm(d, 0, .13))
            verts.append(tuple(B(x, y, z)))
    for j in range(nz):
        for i in range(nx):
            a_ = j * (nx + 1) + i
            faces.append((a_, a_ + 1, a_ + nx + 2, a_ + nx + 1)); white.append(j < 4)
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    return me, white


def set_bed():
    room('bed', mat('bed_wall', hexc(0x39446a), rough=.85), mat('bed_floor', hexc(0x8a5f3c), rough=.5), back=-1.7, half=2.6, height=3.6, depth=5.4)
    S['bed_ceil'] = bpy.data.objects['bed_ceil']
    wood = mat('bed_wood', hexc(0x5a3a24), rough=.5)
    sb('rug', (3.4, .02, 2.6), (.5, .01, .2), mat('rug', hexc(0xd9c7a4), rough=.95))
    sb('bed_frame', (1.78, .14, 2.28), (0, .31, -.32), wood)                      # on legs, so there is room underneath
    for x in (-.82, .82):
        for z in (-1.38, .74):
            sb(f'bed_leg{x}_{z}', (.09, .26, .09), (x, .13, z), wood)
    sb('under_dark', (1.6, .22, 2.1), (-.1, .12, -.36), mat('under_dark', (.01, .01, .012), rough=.9))
    m = sb('mattress', (1.7, .2, 2.16), (0, .42, -.32), mat('sheet', (.92, .92, .9), rough=.8)); base.subsurf(m, 1); m.modifiers[-1].levels = 1
    sb('headboard', (1.86, 1.15, .1), (0, .575, -1.5), wood)
    sb('headboard_pad', (1.6, .5, .05), (0, .88, -1.43), mat('bed_pad', hexc(0x7a8ec8), rough=.9))
    for x in (-.42, .42):
        p = sb(f'pillow{x}', (.7, .16, .44), (x, .6, -1.16), mat('pillow', (.97, .97, .96), rough=.9)); base.subsurf(p, 2)
    blue = mat('duvet', hexc(0x2f6fb5), rough=.9); white = mat('duvet_in', hexc(0xe8eef8), rough=.9)
    for key, bodies in (('duvet1', (-.42,)), ('duvet2', (-.42, .42))):
        me, wh = duvet_mesh(key, bodies)
        o = new_obj(key, me, blue, smooth=True); me.materials.append(white)
        for poly, w_ in zip(me.polygons, wh):
            poly.material_index = 1 if w_ else 0
        sol = o.modifiers.new('solid', 'SOLIDIFY'); sol.thickness = .035; sol.offset = 1
        S[key] = o
    sb('stand', (.5, .5, .45), (-1.25, .25, -1.25), wood)
    cyl('lamp_base', .05, .08, .22, (-1.32, .61, -1.32), mat('lamp_base', hexc(0xd0a040), rough=.25, metal=1.0))
    S['lamp_on'] = cyl('lamp_on', .11, .17, .2, (-1.32, .82, -1.32), emissive('lamp_glow', (1.0, .8, .5), 9.0))
    S['lamp_off'] = cyl('lamp_off', .11, .17, .2, (-1.32, .82, -1.32), mat('lamp_shade', hexc(0x8a7a5a), rough=.8))
    lt = bpy.data.lights.new('lamp_l', 'POINT'); lt.energy = 260; lt.color = (1.0, .78, .5); lt.shadow_soft_size = .25
    S['lamp_l'] = link(bpy.data.objects.new('lamp_l', lt)); S['lamp_l'].location = B(-1.32, 1.25, -1.2)
    S['bed_warm'] = area('bed_warm', 420, 2.5, (1.0, .82, .6), (-.5, 4.2, 2.2), (0, .5, -.3))
    area('bed_moon', 320, 2.0, (.45, .6, 1.0), (2.4, 3.4, 1.5), (0, .5, -.3))
    sb('bed_window', (1.2, 1.3, .05), (1.3, 2.2, -1.68), emissive('moon_glow', (.5, .65, 1.0), 2.5))
    sb('bed_window_bar', (.05, 1.3, .07), (1.3, 2.2, -1.67), wood)
    sb('slipper1', (.11, .05, .26), (-1.15, .03, .1), mat('slipper', hexc(0xff8a5c), rough=.9)); sb('slipper2', (.11, .05, .26), (-1.0, .03, .14), bpy.data.materials['slipper'])


def build_people():
    npc = make_person('npc', dict(skin=0xc98b5e, pants=0x22242a, shirt=0x2fa8f0, dot=0xffe14d, kind='flowers', hair=0x2b1a12, shades=True, shoes=0x1a1a1a))
    S['npc'] = npc
    pl = make_person('player', dict(skin=0x8d5a3b, pants=0x18181c, shirt=0xff2f90, longSleeves=True, hair=0x111111, shoes=0xf2f2f2))
    hood_m = bpy.data.materials['player_shirt']
    hood = new_obj('player_hood', sphere_mesh('player_hood', .15, 24, 16), hood_m, smooth=True); hood.parent = pl['head']; hood.location = (0, .02, .02); hood.scale = (.95, 1.05, 1.12)
    face = new_obj('player_face', sphere_mesh('player_face', .11, 16, 12), mat('player_void', (.004, .004, .005), .9)); face.parent = pl['head']; face.location = (0, -.07, 0); face.scale = (.8, .7, 1)
    S['player'] = pl
    S['foam'] = []
    for k, (fx, fz, r) in enumerate(((0, -.064, .016), (.02, -.07, .011), (-.018, -.072, .012))):
        f = new_obj(f'foam{k}', sphere_mesh(f'foam{k}', r, 10, 8), mat('foam', (.97, .98, 1.0), rough=.6), smooth=True); f.parent = npc['head']; f.location = (fx, -.106, fz); f.scale = (1.3, .6, 1)
        S['foam'].append(f)
    cup = bpy.data.objects.new('cup', None); link(cup)
    plastic = mat('cup_plastic', (.9, .95, 1.0), .05, transmission=1.0)
    for nm, me_, m, loc in (('cup_shell', cyl_mesh('cup_shell', .033, .045, .14, 20), plastic, (0, 0, 0)),
                            ('cup_coffee', cyl_mesh('cup_coffee', .03, .04, .1, 20), mat('coffee', hexc(0x6a3f22), .2), (0, 0, -.015)),
                            ('cup_lid', cyl_mesh('cup_lid', .05, .05, .02, 20), mat('lid', (.9, .9, .9), .3), (0, 0, .075)),
                            ('cup_straw', cyl_mesh('cup_straw', .005, .005, .14, 8), mat('straw', hexc(0x3fe6d2), .3), (.012, 0, .13))):
        o = new_obj(nm, me_, m); o.parent = cup; o.location = loc
    S['cup'] = cup
    br = bpy.data.objects.new('brush', None); link(br); S['brush'] = br
    o = box('brush_handle', (.16, .014, .014), (0, 0, 0), mat('brush', hexc(0x3fe6d2), rough=.3)); o.parent = br
    o = box('brush_head', (.03, .02, .03), (-.085, 0, .008), mat('bristle', (.97, .97, .97), rough=.8)); o.parent = br


def build_camera():
    cam = bpy.data.cameras.new('cam'); cam.sensor_fit = 'VERTICAL'; cam.clip_start = .05; cam.clip_end = 200
    co = link(bpy.data.objects.new('cam', cam)); bpy.context.scene.camera = co
    S['cam'] = co


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    base.setup_render()
    w = bpy.data.worlds.new('World'); bpy.context.scene.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = (.02, .02, .025, 1)
    S['sets'] = {}
    for name, fn in (('bath', set_bath), ('bus', set_bus), ('office', set_office), ('gym', set_gym), ('bed', set_bed)):
        before = set(bpy.data.objects)
        fn()
        root = link(bpy.data.objects.new(f'set_{name}', None))
        for o in bpy.data.objects:
            if o not in before and o is not root and o.parent is None:
                o.parent = root
        S['sets'][name] = root
    build_people(); build_camera()


# ---------- animation ----------
def blend(a, b, k):
    return {kk: lerp(a.get(kk, 0), b.get(kk, 0), k) for kk in set(a) | set(b)}


_IK = {}


def arm_ik(target, base_pose=None, side='R'):
    key = (round(target[0], 2), round(target[1], 2), round(target[2], 2), side, tuple(sorted((base_pose or {}).items())))
    if key in _IK:
        return _IK[key]
    best = None; tv = Vector(target)
    for sh in [i * .1 for i in range(-5, 33)]:
        for el in [i * .1 for i in range(0, 27)]:
            for shz in [i * .1 for i in range(-8, 9)]:
                pose = dict(base_pose or {}); pose.update({'sh' + side: sh, 'el' + side: el, 'shz' + side: shz})
                d = (fk(pose)['hand' + side] - tv).length + .02 * el
                if best is None or d < best[0]:
                    best = (d, {'sh' + side: sh, 'el' + side: el, 'shz' + side: shz})
    _IK[key] = best[1]
    return best[1]


C = {}
SIT = dict(hipL=1.5, hipR=1.5, kneeL=1.5, kneeR=1.5)


def consts():
    if not C:
        C['brush'] = arm_ik((.145, 1.69, .21), {}, 'R')
        C['sip'] = arm_ik((-.012, 1.525, .15), {}, 'L')
        C['lap_cup'] = arm_ik((-.14, 1.0, .3), {}, 'L')
        C['keyL'] = arm_ik((-.12, .8 - SEAT, .4), dict(bend=.12), 'L'); C['keyR'] = arm_ik((.14, .8 - SEAT, .4), dict(bend=.12), 'R')
        C['jog_cup'] = arm_ik((-.22, 1.22, .24), {}, 'L')
    return C


def to_story(v):
    return (CONV.inverted() @ v.to_4d()).to_3d()


def scene_of(t):
    cur = 'bath'
    for n in ORDER:
        if t >= T[n]:
            cur = n
    return cur


def hide(parts):
    apply_person(parts, person_root(0, -80, 0), {}, (0, 0, 0), 1)


def update(frame):
    t = min(frame / FPS, T['title'] - 1e-6)                # the title card holds the last frame
    c = consts()
    cur = scene_of(t)
    for n, root in S['sets'].items():
        root.location = (0, 0, 0) if n == cur else (0, 0, -300)
    npc, player, cup, brush = S['npc'], S['player'], S['cup'], S['brush']
    brush.location = B(0, -80, 0); brush.rotation_euler = (0, 0, 0)
    for f in S['foam']:
        f.hide_render = cur != 'bath'
    talk = any(a <= t < b for a, b in TALK)
    mouth = (5 if int(t * 12) % 2 else 2) if talk else 1
    u = t - T[cur]
    cup_pos = None; cup_tilt = 0
    if cur == 'bath':
        # hook: he is brushing his teeth; the player is right behind his shoulder, leaning in. He notices, and carries on.
        stop = ease(prog(u, .9, 1.05)) * (1 - ease(prog(u, 1.65, 1.8)))
        rate = 1 - stop
        scrub = math.sin(u * 34) * rate
        pose = dict(c['brush']); pose['elR'] = pose.get('elR', 0) + .05 * scrub
        pose.update(shL=.25, elL=.5)
        P, M = apply_person(npc, person_root(0, 0, 0), pose, (.0, .12 * stop, 0), 3.2)
        # the brush goes in his mouth: head at the teeth, handle out to his right hand, scrubbing along its own length
        ang = .62; d = Vector((math.cos(ang), 0, math.sin(ang)))
        tip = Vector((.0, 1.703, .1)) + d * (.012 + .022 * scrub)
        ctr = tip + d * .085
        brush.matrix_world = Matrix.Translation(B(ctr.x, ctr.y, ctr.z)) @ Matrix.Rotation(-ang, 4, 'Z')
        k = ease(prog(u, 0, 1.5))
        apply_person(player, person_root(lerp(.36, .27, k), 0, lerp(-.5, -.26, k)), dict(bend=.2 * k, shL=.1, shR=.1), (0, -.25, 0), 1)
        cup_pos = Vector((-.5, .98, .55))
        aim((lerp(.12, .1, u / 2.2), 1.62, lerp(1.95, 1.7, ease(u / 2.2))), (.12, 1.78, -.2), 40)
    elif cur == 'bus':
        # he waits for the bus with his coffee; the player sits down far too close, twice
        nx = lerp(-.2, -.78, ease(prog(u, 1.3, 1.55)))
        px = lerp(1.0, .26, ease(prog(u, .55, .8))); px = lerp(px, -.32, ease(prog(u, 1.75, 1.98)))
        sip = ease(prog(u, .0, .22)) * (1 - ease(prog(u, .78, .98)))
        look = ease(prog(u, .85, 1.1)) * (1 - ease(prog(u, 1.3, 1.5)))
        pose = dict(SIT); pose.update(shR=.55, elR=1.0); pose.update(blend(c['lap_cup'], c['sip'], sip))
        P, M = apply_person(npc, person_root(nx, SEAT, -.12), pose, (.25 * ease(prog(u, 1.95, 2.15)), .95 * look, 0), .6 if sip > .5 else 1)
        hl = to_story(M @ P['handL']); cup_pos = Vector((hl.x, hl.y, hl.z + .05)); cup_tilt = -.5 * sip
        ppose = dict(SIT); ppose.update(shL=.55, elL=1.0, shR=.55, elR=1.0, bend=.08)
        apply_person(player, person_root(px, SEAT, -.12), ppose, (0, -.75, 0), 1)
        pan = ease(prog(u, 1.2, 2.0))
        aim((lerp(-.1, -.4, pan), 1.3, lerp(3.1, 2.9, u / 2.2)), (lerp(-.12, -.5, pan), 1.02, 0), 42)
    elif cur == 'office':
        # he is typing; the player's hood rises over the partition behind him. He doesn't turn round.
        rise = ease(prog(u, .3, 1.0)) * (1 - ease(prog(u, 2.65, 2.95)))
        typing = 1 - ease(prog(u, .85, 1.0))
        pose = dict(SIT); pose.update(c['keyL']); pose.update(c['keyR']); pose['bend'] = .12
        pose['elL'] = pose['elL'] + .1 * math.sin(u * 31) * typing; pose['elR'] = pose['elR'] + .1 * math.sin(u * 31 + 2) * typing
        up = ease(prog(u, .9, 1.2))
        apply_person(npc, person_root(0, SEAT, -.02), pose, (lerp(.28, .02, up), 0, 0), mouth)
        apply_person(player, person_root(.42, lerp(-1.05, -.08, rise), -1.05), {}, (.12, -.25, 0), 1)
        cup_pos = Vector((-.32, .84, .52))
        aim((.1, 1.36, lerp(2.7, 2.4, ease(u / 3.0))), (.12, 1.2, -.2), 40)
    elif cur == 'gym':
        # he jogs with his coffee; the player sprints on the next treadmill, staring at him, and flies off the back
        fall = prog(u, 1.35, 1.75)
        glance = ease(prog(u, .7, .95)) * (1 - ease(prog(u, 1.25, 1.4))) + ease(prog(u, 1.8, 1.95)) * (1 - ease(prog(u, 2.15, 2.28))) * 1.0
        pose = pose_of('walk', t * 12, 1.0); pose.update(c['jog_cup'])
        P, M = apply_person(npc, person_root(-.55, .2, 0), pose, (0, .8 * glance, 0), 1)
        hl = to_story(M @ P['handL']); cup_pos = Vector((hl.x, hl.y, hl.z + .05))
        if fall <= 0:
            ppose = pose_of('walk', t * 21, 1.5); ppose['bend'] = .12
            apply_person(player, person_root(.55, .2, .05), ppose, (0, -.85, 0), 1)
        else:
            k = fall
            z = lerp(.05, -2.1, k ** .8); y = lerp(.2, .0, k) + .5 * math.sin(math.pi * min(k, 1)) * (1 - k * .3)
            rot = (lerp(0, -math.pi / 2, ease(prog(k, 0, .8))), 0, 0)
            legs_up = pose_of('lying'); tw = .18 * math.sin(t * 30) * max(0, 1 - (u - 1.75) / .4)
            legs_up.update(hipL=1.45 + tw, hipR=1.5 - tw, kneeL=.1, kneeR=.1)
            apply_person(player, person_root(.55, y + .12 * (k >= 1), z, rot=rot), pose_of('flail', t * 18) if k < 1 else legs_up, (0, -1.0, 0), 1)
        aim((0, 1.5, lerp(4.3, 4.1, u / 2.3)), (0, 1.22, 0), 44)
    else:
        # bed: he thinks he is alone. The player slides out from under the bed. He pats the empty side. Lights out.
        b2 = t >= T['bed2']
        out = ease(prog(u, .8, 1.5))
        look = ease(prog(u, 1.6, 1.85)) * (1 - ease(prog(u, 2.0, 2.2)))
        pat = prog(u, 2.2, 2.75)
        rest = dict(shzL=.1, shzR=.1, hipzL=-.06, hipzR=.06)          # arms by his sides, under the duvet
        pose = dict(rest)
        if 0 < pat and not b2:
            lift = math.sin(math.pi * min(pat * 1.0, 1)) ** .5
            pose.update(shR=(.5 + .2 * math.sin(pat * 4 * math.pi)) * lift, shzR=lerp(.1, 1.2, lift), elR=.3)
        if b2:
            reach = ease(prog(t, T['lamp'] - .45, T['lamp'] - .05)) * (1 - ease(prog(t, T['lamp'] + .05, T['lamp'] + .4)))
            pose.update(shL=.35 * reach, shzL=lerp(.1, 1.75, reach), elL=.2)
        apply_person(npc, person_root(-.42, BED_Y, .5, rot=LIE), pose, (0, .5 * look, 0), 1)
        if b2:
            apply_person(player, person_root(.42, BED_Y, .5, rot=LIE), rest, (0, -.35, 0), 1)
        else:
            apply_person(player, person_root(lerp(.3, 1.22, out), .13, .55, rot=LIE), dict(shzL=.12, shzR=.12), (0, -.7 * out, 0), 1)
        S['duvet1'].hide_render = b2; S['duvet2'].hide_render = not b2
        cup_pos = Vector((-1.13, .57, -1.12))
        on = t < T['lamp']
        S['lamp_on'].hide_render = not on; S['lamp_off'].hide_render = on
        S['lamp_l'].data.energy = 260 if on else 0; S['bed_warm'].data.energy = 420 if on else 0
        S['bed_ceil'].hide_render = True
        k = prog(t, T['bed'], T['title'])
        aim((lerp(.64, .56, k), lerp(3.2, 3.1, k), lerp(3.5, 3.38, k)), (.2, .75, -.5), 56)
    cup.location = B(*cup_pos); cup.rotation_euler = (cup_tilt, 0, 0)


# ---------- cameras ----------
def aim(pos, look, fov):
    cam = S['cam']; p = B(*pos); l = B(*look)
    cam.location = p; cam.rotation_euler = (l - p).to_track_quat('-Z', 'Y').to_euler()
    cam.data.angle = math.radians(fov)
