"""Life as a GTA 6 NPC, Ep. 7: "The Jet". Blender/Cycles scene.

The NPC guards the gate of a military base. The player parachutes in, lands in the cockpit of the only jet, picks up four
stars and takes off: the wing smacks the back of his head and sends him cartwheeling up the road, and the blast flattens his hut,
takes his beret and covers him in soot.
Reuses Ep. 1's materials and character rig from animations/fantastic-blender/scene.py (imported as `base`).
Story coordinates: x right, y up, z towards the camera; B() converts to Blender.
"""
import math
import os
import sys

import bmesh
import bpy  # noqa: F401
from mathutils import Euler, Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
import importlib.util  # noqa: E402
_spec = importlib.util.spec_from_file_location('ep1_scene', os.path.join(HERE, '..', 'fantastic-blender', 'scene.py'))
base = importlib.util.module_from_spec(_spec); sys.modules['ep1_scene'] = base; _spec.loader.exec_module(base)
from ep1_scene import (B, CONV, S, apply_person, box, box_mesh, clamp, cyl_mesh, ease, emissive, fk, glow_mat, hexc, hsh,  # noqa: E402
                       lerp, link, make_person, mat, new_obj, person_root, pose_of, prog, set_emit, sphere_mesh)

FPS, DUR = 30, 17.1
base.FPS = FPS
# timeline (seconds). The hook is the take-off over his head, slowed down; then a rewind; then the story in order.
T = dict(hookEnd=2.0, rewindEnd=2.5, arrive=2.5, land=5.4, npc=7.6, takeoff=10.6, after=12.3, title=16.2)
HOOK_S = (11.39, 11.53)                     # the stretch of story time the hook shows in slow motion
LINES = dict(brk=2.5, again=7.5, radio=12.4, think=14.35)
TALK_NPC = [(3.1, 5.4), (7.6, 8.7), (9.1, 9.5), (9.8, 10.5), (14.45, 16.15)]
TOUCH = 6.0                       # the player drops into the cockpit
ROLL = 10.45                      # the jet starts its take-off run
SMASH = 11.1                      # its nose goes through the barrier
PASS = ROLL + .955                # its wing catches the back of his head
LANDT = PASS + 1.05                # he comes down again, a long way up the road
AFTER_X, AFTER_Z = -1.0, 8.5
SEAT_Y = -.84                     # root height of someone sitting on the ground
NPC_X, NPC_Z = -1.25, 1.5
JET_X, JET_Z = 1.0, -10.0
SEAT = Vector((0, .62, 1.55))     # the pilot's feet-root, relative to the jet


def sb(name, size, loc, m, rot=(0, 0, 0)):
    """Box in story coords: size (w, h, d) and centre (x, y, z)."""
    return box(name, (size[0], size[2], size[1]), B(*loc), m, rot=rot)


def cyl(name, r0, r1, h, loc, m, n=20, rot=(0, 0, 0)):
    o = new_obj(name, cyl_mesh(name, r0, r1, h, n), m, smooth=True); o.location = B(*loc); o.rotation_euler = rot
    return o


def poly(name, pts, thick, m, axis='y'):
    """A flat plate: outline pts in the story (x, z) plane ('y') or (z, y) plane ('x'), `thick` deep about zero."""
    bm = bmesh.new()
    vs = [bm.verts.new(B(a, -thick / 2, b) if axis == 'y' else B(-thick / 2, b, a)) for a, b in pts]
    f = bm.faces.new(vs)
    ext = bmesh.ops.extrude_face_region(bm, geom=[f])
    d = Vector(B(0, thick, 0)) if axis == 'y' else Vector(B(thick, 0, 0))
    bmesh.ops.translate(bm, vec=d, verts=[v for v in ext['geom'] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    return new_obj(name, me, m)


def text(name, body, size, loc, m, extrude=.004):
    cu = bpy.data.curves.new(name, 'FONT'); cu.body = body; cu.size = size; cu.extrude = extrude
    cu.align_x = 'CENTER'; cu.align_y = 'CENTER'
    o = new_obj(name, cu, m); o.location = B(*loc); o.rotation_euler = (math.pi / 2, 0, 0)
    return o


def area(name, energy, size, color, pos, target):
    lt = bpy.data.lights.new(name, 'AREA'); lt.energy = energy; lt.size = size; lt.color = color
    o = link(bpy.data.objects.new(name, lt)); o.location = B(*pos); o.visible_camera = False
    o.rotation_euler = (B(*target) - o.location).to_track_quat('-Z', 'Y').to_euler()
    return o


def group(name, objs):
    g = bpy.data.objects.new(name, None); link(g)
    for o in objs:
        o.parent = g
    return g


# ---------- the base ----------
def build_base():
    tarmac = mat('tarmac', hexc(0x5b5f66), rough=.85); line = mat('line', hexc(0xffd23f), rough=.6); white = mat('white', hexc(0xf2f2f2), rough=.5)
    olive = mat('olive', hexc(0x5e6b3a), rough=.7); dark = mat('dark', (.03, .03, .035), rough=.5); red = mat('red', hexc(0xd8232a), rough=.4)
    sb('ground', (400, .1, 400), (0, -.05, -60), tarmac)
    sb('centre', (.25, .01, 60), (.25, .006, -14), line)
    for k in range(9):
        sb(f'dash{k}', (.5, .01, 2.2), (6.5, .006, -40 + k * 6), white); sb(f'dashb{k}', (.5, .01, 2.2), (-6.5, .006, -40 + k * 6), white)
    # hangar, tower, fence, hills
    sb('hangar', (20, 9, 12), (13, 4.5, -34), mat('hangar', hexc(0x8e9b8a), rough=.7))
    sb('hangar_door', (15, 7, .2), (13, 3.5, -27.95), mat('hangar_door', hexc(0x39424a), rough=.5))
    sb('hangar_roof', (21, .5, 13), (13, 9.2, -34), olive)
    text('hangar_no', '07', 3.0, (13, 7.9, -27.8), white, extrude=.05)
    sb('tower', (3.2, 13, 3.2), (-11, 6.5, -36), mat('tower', hexc(0xb9b4a4), rough=.7))
    sb('tower_cab', (4.6, 2.2, 4.6), (-11, 14, -36), mat('tower_glass', hexc(0x2f6f80), rough=.1, metal=.6)); sb('tower_cap', (5.2, .4, 5.2), (-11, 15.3, -36), olive)
    for k in range(30):
        sb(f'post{k}', (.12, 2.4, .12), (-44 + k * 3, 1.2, -46), dark)
    sb('fence', (90, .06, .06), (0, 2.35, -46), dark); sb('fence2', (90, 1.8, .03), (0, 1.3, -46), mat('mesh', (.25, .27, .3), rough=.6, alpha=.45))
    for k, (x, h, w, c) in enumerate(((-60, 26, 70, 0x7c93b8), (-5, 34, 80, 0x8aa0c2), (55, 22, 70, 0x7890b5), (110, 30, 80, 0x8aa0c2), (-115, 30, 80, 0x8aa0c2))):
        o = new_obj(f'hill{k}', cyl_mesh(f'hill{k}', w / 2, 2, h, 7), mat(f'hill{k}', hexc(c), rough=.9)); o.location = B(x, h / 2 - 1, -150)
    # the gate: his hut, a striped barrier, a sign
    hut = [sb('hut_body', (1.5, 2.3, 1.5), (0, 1.15, 0), olive), sb('hut_roof', (1.9, .14, 1.9), (0, 2.37, 0), dark),
           sb('hut_win', (1.0, .7, .04), (0, 1.55, .76), mat('hut_win', hexc(0x8fd3e8), rough=.1, metal=.3)),
           sb('hut_stripe', (1.52, .22, 1.52), (0, .6, 0), line)]
    S['beacon'] = emissive('beacon', (1, .05, .05), 0)
    hut.append(cyl('hut_beacon', .12, .12, .2, (0, 2.54, 0), S['beacon'], 14))
    S['hut'] = group('hut', hut)
    arm = [sb('arm_post', (.22, 1.1, .22), (0, .55, 0), dark)]
    for k in range(8):
        arm.append(sb(f'arm{k}', (.6, .12, .1), (.4 + k * .6, 1.05, 0), red if k % 2 == 0 else white))
    S['arm'] = group('arm', arm)
    sign = [sb('sign_post', (.08, 1.5, .08), (0, .75, 0), dark), sb('sign_board', (1.3, .8, .05), (0, 1.75, 0), red)]
    t1 = text('sign_t1', 'RESTRICTED', .19, (0, 1.9, .03), white); t2 = text('sign_t2', 'NO JET STEALING', .115, (0, 1.6, .03), white)
    S['sign'] = group('sign', sign + [t1, t2]); S['sign'].location = B(1.05, 0, -1.6); S['sign'].scale = (.8, .8, .8)
    S['bl'] = bpy.data.lights.new('beacon_l', 'POINT'); S['bl'].color = (1, .05, .05); S['bl'].shadow_soft_size = .3
    S['blo'] = link(bpy.data.objects.new('beacon_l', S['bl']))
    sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 4.2; sun.angle = .05; sun.color = (1.0, .95, .86)
    so = link(bpy.data.objects.new('sun', sun)); so.rotation_euler = (math.radians(52), 0, math.radians(-38))
    area('fill', 420, 4.0, (.85, .92, 1.0), (1.5, 2.2, 6.5), (-1.2, 1.3, 1.0))


# ---------- the jet (nose towards +z) ----------
def build_jet():
    grey = mat('jet_grey', hexc(0x8f9aa6), rough=.38, metal=.5, coat=.4); darkg = mat('jet_dark', hexc(0x4a535d), rough=.4, metal=.5)
    black = mat('jet_black', (.02, .02, .025), rough=.4); steel = mat('jet_steel', (.5, .5, .52), rough=.3, metal=1.0)
    pink = mat('jet_stripe', hexc(0xffd23f), rough=.4)
    R = (math.pi / 2, 0, 0)                                     # lay a cylinder along z, its top towards the nose
    parts = [cyl('j_fus', .58, .58, 5.0, (0, 1.3, 0), grey, 24, R), cyl('j_nose', .58, .06, 2.4, (0, 1.3, 3.7), mat('jet_nose', hexc(0x6b7682), rough=.4, metal=.4), 24, R),
             cyl('j_tail', .46, .58, 1.3, (0, 1.3, -3.15), grey, 24, R)]
    for s_ in (-1, 1):
        parts.append(cyl(f'j_noz{s_}', .3, .26, .7, (s_ * .3, 1.3, -4.0), steel, 18, R))
        parts.append(cyl(f'j_nozin{s_}', .22, .22, .05, (s_ * .3, 1.3, -4.33), black, 18, R))
        parts.append(sb(f'j_intake{s_}', (.42, .6, 1.8), (s_ * .72, 1.2, .9), darkg))
        parts.append(sb(f'j_inmouth{s_}', (.34, .5, .05), (s_ * .72, 1.2, 1.81), black))
        w = poly(f'j_wing{s_}', [(s_ * .5, 1.2), (s_ * .5, -2.7), (s_ * 3.5, -2.7), (s_ * 3.3, -1.9)], .1, grey); w.location = B(0, 1.25, 0); parts.append(w)
        tp = poly(f'j_tailp{s_}', [(s_ * .4, -2.9), (s_ * .4, -4.0), (s_ * 1.8, -4.0), (s_ * 1.7, -3.5)], .08, grey); tp.location = B(0, 1.3, 0); parts.append(tp)
        fin = poly(f'j_fin{s_}', [(-2.3, 0), (-3.9, 0), (-4.1, 1.5), (-3.5, 1.5)], .08, grey, 'x'); fin.location = B(s_ * .45, 1.75, 0); fin.rotation_euler = (0, -s_ * .22, 0); parts.append(fin)
        parts.append(sb(f'j_tip{s_}', (.12, .12, 1.3), (s_ * 3.42, 1.25, -2.3), pink))
        parts.append(sb(f'j_leg{s_}', (.08, .75, .08), (s_ * 1.1, .52, -1.2), steel))
        parts.append(cyl(f'j_wheel{s_}', .2, .2, .14, (s_ * 1.1, .2, -1.2), black, 18, (0, math.pi / 2, 0)))
    parts += [sb('j_legn', (.08, .75, .08), (0, .52, 2.4), steel), cyl('j_wheeln', .18, .18, .12, (0, .18, 2.4), black, 18, (0, math.pi / 2, 0)),
              sb('j_tub', (.62, .3, 1.5), (0, 1.76, 1.5), black), sb('j_stripe', (1.18, .1, .5), (0, 1.3, -1.6), pink)]
    ws = new_obj('j_screen', sphere_mesh('j_screen', .36, 20, 12), mat('j_glass', hexc(0x7fd6ff), rough=.03, transmission=1.0)); ws.location = B(0, 1.9, 2.45); ws.scale = (.9, 1.1, .75); parts.append(ws)
    jet = group('jet', parts); S['jet'] = jet
    # afterburners
    S['burn'] = []
    for s_ in (-1, 1):
        fl = new_obj(f'burn{s_}', cyl_mesh(f'burn{s_}', .03, .24, 1.0, 16, cap=False), glow_mat(f'burn{s_}', (1.0, .55, .15), 14.0, .8))
        fl.parent = jet; S['burn'].append((fl, s_))
    lt = bpy.data.lights.new('burn_l', 'POINT'); lt.color = (1.0, .5, .15); lt.shadow_soft_size = .4
    S['burnl'] = lt; lo = link(bpy.data.objects.new('burn_l', lt)); lo.parent = jet; lo.location = B(0, 1.3, -5.0)
    # wanted stars over the cockpit
    star_m = mat('star', hexc(0xffd23f), .25, .6, emit=hexc(0xffb020), emit_strength=5.0)
    S['stars'] = []
    for k in range(4):
        bm = bmesh.new(); pts = []
        for i in range(10):
            a = math.pi / 2 + i * math.pi / 5; r = .1 if i % 2 else .23
            pts.append(bm.verts.new((math.cos(a) * r, 0, math.sin(a) * r)))
        f = bm.faces.new(pts); bmesh.ops.solidify(bm, geom=[f], thickness=.08)
        me = bpy.data.meshes.new('star'); bm.to_mesh(me); bm.free()
        so = new_obj(f'star{k}', me, star_m); so.parent = jet; so.location = B((k - 1.5) * .56, 3.35, 1.5)
        S['stars'].append(so)


# ---------- the parachute: canopy above, harness point at the origin ----------
def build_chute():
    pink = mat('chute_a', hexc(0xff2f90), rough=.6); white = mat('chute_b', hexc(0xffffff), rough=.6); cord = mat('cord', (.9, .9, .9), rough=.6)
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=12, v_segments=10, radius=1.9)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -.05], context='VERTS')
    me = bpy.data.meshes.new('canopy'); bm.to_mesh(me); bm.free()
    me.materials.append(pink); me.materials.append(white)
    for p in me.polygons:
        c = p.center; p.material_index = int((math.atan2(c.y, c.x) + math.pi) / (math.pi / 6) + .001) % 2; p.use_smooth = True
    can = bpy.data.objects.new('canopy', me); link(can); can.location = (0, 0, 3.0); can.scale = (1, 1, .62)
    sol = can.modifiers.new('sol', 'SOLIDIFY'); sol.thickness = .03
    S['canopy'] = can; lines = []
    for k in range(8):
        a = k * math.pi / 4; top = Vector((math.cos(a) * 1.85, math.sin(a) * 1.85, 3.0)); mid = top / 2
        o = new_obj(f'cord{k}', cyl_mesh(f'cord{k}', .012, .012, top.length, 6), cord); o.location = mid
        o.rotation_euler = top.to_track_quat('Z', 'Y').to_euler(); lines.append(o)
    S['chute'] = group('chute', [can] + lines); S['cords'] = lines


# ---------- people and props ----------
def build_people():
    npc = make_person('npc', dict(skin=0xc98b5e, pants=0x4d5a2c, shirt=0x6f7f3c, dot=0x33451c, kind='flowers', hair=0x2b1a12, shades=True, shoes=0x14140f, longSleeves=True))
    S['npc'] = npc
    beret_m = mat('beret', hexc(0x8c1c2b), rough=.7)
    S['beret'] = []
    for nm in ('on', 'off'):
        b = new_obj(f'beret_{nm}', sphere_mesh(f'beret_{nm}', .135, 20, 12), beret_m, smooth=True)
        S['beret'].append(b)
    S['beret'][0].parent = npc['head']; S['beret'][0].location = (.025, .005, .12); S['beret'][0].rotation_euler = (0, .25, 0)
    soot = mat('soot', (.13, .115, .1), rough=.95)
    S['soot'] = []
    for k, (part, loc, r) in enumerate([('head', (-.055, -.106, .075), .02), ('head', (.06, -.098, -.03), .022), ('head', (-.045, -.1, -.065), .018), ('head', (.02, -.112, .09), .016),
                                         ('head', (.0, -.118, -.02), .012), ('torso', (.07, -.116, .38), .035), ('torso', (-.08, -.112, .24), .03), ('torso', (.03, -.116, .14), .028),
                                         ('torso', (-.12, -.1, .42), .025), ('torso', (.13, -.08, .22), .025), ('torso', (-.02, -.12, .32), .02)]):
        o = new_obj(f'soot{k}', sphere_mesh(f'soot{k}', r, 12, 8), soot); o.parent = npc[part]; o.location = loc
        S['soot'].append((o, (1.2 + .6 * hsh(k, 2), .07, 1 + .6 * hsh(k, 3))))
    bump = new_obj('bump', sphere_mesh('bump', .05, 14, 10), mat('bump', hexc(0xe2574c), rough=.5), smooth=True); bump.parent = npc['head']; bump.location = (.02, .03, .13)
    S['bump'] = bump
    S['dizzy'] = []
    for k in range(3):
        bm = bmesh.new(); pts = []
        for i in range(10):
            a = math.pi / 2 + i * math.pi / 5; rr = .016 if i % 2 else .04
            pts.append(bm.verts.new((math.cos(a) * rr, 0, math.sin(a) * rr)))
        f = bm.faces.new(pts); bmesh.ops.solidify(bm, geom=[f], thickness=.012)
        me = bpy.data.meshes.new('dizzy'); bm.to_mesh(me); bm.free()
        S['dizzy'].append(new_obj(f'dizzy{k}', me, mat('dizzy', hexc(0xffe14d), .3, emit=hexc(0xffd23f), emit_strength=3.0)))
    pl = make_person('player', dict(skin=0x8d5a3b, pants=0x18181c, shirt=0xff2f90, longSleeves=True, hair=0x111111, shoes=0xf2f2f2))
    hood_m = bpy.data.materials['player_shirt']
    hood = new_obj('player_hood', sphere_mesh('player_hood', .15, 24, 16), hood_m, smooth=True); hood.parent = pl['head']; hood.location = (0, .02, .02); hood.scale = (.95, 1.05, 1.12)
    face = new_obj('player_face', sphere_mesh('player_face', .11, 16, 12), mat('player_void', (.004, .004, .005), .9)); face.parent = pl['head']; face.location = (0, -.07, 0); face.scale = (.8, .7, 1)
    S['player'] = pl
    cup = bpy.data.objects.new('cup', None); link(cup)
    plastic = mat('cup_plastic', (.9, .95, 1.0), .05, transmission=1.0)
    for nm, me_, m, loc in (('cup_shell', cyl_mesh('cup_shell', .033, .045, .14, 20), plastic, (0, 0, 0)),
                            ('cup_coffee', cyl_mesh('cup_coffee', .03, .04, .1, 20), mat('coffee', hexc(0x6a3f22), .2), (0, 0, -.015)),
                            ('cup_lid', cyl_mesh('cup_lid', .05, .05, .02, 20), mat('lid', (.9, .9, .9), .3), (0, 0, .075)),
                            ('cup_straw', cyl_mesh('cup_straw', .005, .005, .14, 8), mat('straw', hexc(0x3fe6d2), .3), (.012, 0, .13))):
        o = new_obj(nm, me_, m); o.parent = cup; o.location = loc
        S[nm] = o
    S['cup'] = cup
    rm = mat('radio', (.03, .03, .035), rough=.45)
    radio = group('radio', [box('radio_b', (.06, .035, .13), (0, 0, 0), rm), box('radio_a', (.01, .01, .1), (.018, 0, .11), rm),
                            box('radio_s', (.04, .005, .04), (0, -.02, .03), mat('radio_s', (.25, .25, .27), rough=.6))])
    S['radio'] = radio
    # things the blast throws past him
    S['debris'] = []
    for k in range(26):
        r = .03 + .05 * hsh(k, 41)
        o = box(f'debris{k}', (r * 2.4, r * 1.6, r * .3), (0, 0, -80), mat(f'debris{k % 3}', hexc((0xf2f2f2, 0xd9c7a0, 0x8a8f96)[k % 3]), rough=.7))
        S['debris'].append(dict(obj=o, t0=PASS + .05 + .7 * hsh(k, 42), p0=Vector((-4 + 6.5 * hsh(k, 43), .15 + 2.6 * hsh(k, 44), 9.0)),
                                v=Vector((-1 + 2 * hsh(k, 45), -.3 + 1.2 * hsh(k, 46), -(11 + 9 * hsh(k, 47)))), spin=6 + 14 * hsh(k, 48)))


def build_camera():
    cam = bpy.data.cameras.new('cam'); cam.sensor_fit = 'VERTICAL'; cam.clip_start = .05; cam.clip_end = 600
    co = link(bpy.data.objects.new('cam', cam)); bpy.context.scene.camera = co
    S['cam'] = co


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    base.setup_render()
    w = bpy.data.worlds.new('World'); bpy.context.scene.world = w; w.use_nodes = True
    bg = w.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (.33, .58, 1.0, 1); bg.inputs['Strength'].default_value = 1.15
    build_base(); build_jet(); build_chute(); build_people(); build_camera()


# ---------- animation ----------
def story_time(t):
    if t < T['hookEnd']:
        return lerp(*HOOK_S, t / T['hookEnd'])
    if t < T['rewindEnd']:
        return lerp(HOOK_S[1], T['takeoff'], ease(prog(t, T['hookEnd'], T['rewindEnd'])))
    return t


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


def consts():
    if not C:
        C['cup'] = arm_ik((-.22, 1.22, .24), {}, 'L')
        C['sip'] = arm_ik((-.012, 1.525, .15), {}, 'L')
        C['radioR'] = arm_ik((.2, 1.2, .22), {}, 'R')
        C['talkR'] = arm_ik((.07, 1.5, .17), {}, 'R')
        C['restR'] = dict(shR=0, elR=.15, shzR=.08)
    return C


def to_story(v):
    return (CONV.inverted() @ v.to_4d()).to_3d()


def mouth_of(t, spans):
    return (5 if int(t * 12) % 2 else 2) if any(a <= t < b for a, b in spans) else 1


def jet_state(s):
    """Position (story) and pitch of the jet."""
    dt = s - ROLL
    if dt <= 0:
        return Vector((JET_X, 0, JET_Z)), 0.0
    z = JET_Z + .5 * 26 * dt * dt
    x = lerp(JET_X, NPC_X + 1.9, clamp((z - JET_Z) / (NPC_Z - JET_Z), 0, 1))    # his head is under the left wing
    y = 2.4 * max(0, (dt - .794) / .48) ** 1.6
    return Vector((x, y, z)), .2 * ease(prog(dt, .75, 1.25))


def update(frame):
    t = min(frame / FPS, T['title'] - 1e-6)                # the title card holds the last frame
    s = story_time(t)
    c = consts()
    npc, cup, pl = S['npc'], S['cup'], S['player']
    # --- the jet
    jp, pitch = jet_state(s)
    jet = S['jet']; jet.location = B(*jp); jet.rotation_euler = (-pitch, 0, 0)
    JM = Matrix.Translation(jp) @ Matrix.Rotation(-pitch, 4, 'X')          # story-space matrix of the jet
    power = ease(prog(s, 6.9, 7.6)) * .45 + .55 * ease(prog(s, ROLL - .5, ROLL + .1))
    for fl, s_ in S['burn']:
        L = (.3 + 3.2 * power) * (1 + .12 * math.sin(s * 70 + s_))
        fl.location = B(s_ * .3, 1.3, -4.35 - L / 2); fl.rotation_euler = (math.pi / 2, 0, 0); fl.scale = (1, 1, L)
        fl.hide_render = power < .02
    S['burnl'].energy = 9000 * power
    for i, st in enumerate(S['stars']):
        k = prog(s, TOUCH + .25 + i * .16, TOUCH + .4 + i * .16)
        sc = k * (1 + .5 * math.sin(math.pi * k)) if s < ROLL + .2 else 0
        st.scale = (sc, sc, sc); st.rotation_euler = (0, math.sin(s * 3 + i) * .25, 0)
    alarm = s >= TOUCH + .3
    ph = int(s * 5) % 2
    set_emit(S['beacon'], 40 if alarm and ph else 0); S['bl'].energy = 1500 if alarm and ph else 0
    # --- the blast: from the moment the jet has gone over him
    blast = prog(s, PASS, PASS + .18) * (1 - .55 * prog(s, PASS + .5, T['after']))
    gone = prog(s, PASS + .02, PASS + .75)
    hut = S['hut']; fall = ease(prog(s, PASS + .05, PASS + .6))
    hut.location = B(-3.3, .75 * math.sin(fall * math.pi / 2) * .0, -.2 - 1.2 * fall); hut.rotation_euler = (fall * 1.45, 0, .12 * fall)
    arm = S['arm']; swing = ease(prog(s, PASS + .02, PASS + .4))
    arm.location = B(-2.35, 0, .5); arm.rotation_euler = (0, 0, 0)
    for k in range(8):                                      # the jet goes straight through the barrier: it ends up in pieces up the road
        o = bpy.data.objects[f'arm{k}']; dt = s - SMASH - .012 * abs(k - 5)
        if dt <= 0:
            o.location = B(.4 + k * .6, 1.05, 0); o.rotation_euler = (0, 0, 0); continue
        if k == 0:                                          # the stub left on the post, hanging
            d = ease(min(dt / .3, 1)); o.location = B(.4, 1.05 - .22 * d, .1 * d); o.rotation_euler = (0, .9 * d, -.5 * d); continue
        vx = (k - 4.7) * 1.1 + 1.5 * (hsh(k, 61) - .5); vy = 3.2 + 2.6 * hsh(k, 62); vz = 5.5 + 3.5 * hsh(k, 63)
        tl = (vy + math.sqrt(vy * vy + 2 * 9.8 * 1.0)) / 9.8; d = min(dt, tl)
        sp = 7 + 9 * hsh(k, 64); land = dt >= tl
        o.location = B(.4 + k * .6 + vx * d, max(1.05 + vy * d - 4.9 * d * d, .06), vz * d)
        o.rotation_euler = (0, 0, 6.3 * hsh(k, 65)) if land else (d * sp, d * sp * .6, d * 3)
    S['blo'].location = B(-3.3, 2.8, -.2)
    S['sign'].rotation_euler = (.5 * swing, 0, 0)
    # --- the player and the parachute
    desc = prog(s, 2.0, TOUCH)
    seat_w = JM @ SEAT
    chute = S['chute']
    if s < TOUCH:                                           # coming down under the canopy
        sway = math.sin(s * 2.2) * .5 * (1 - desc)
        hp = Vector((lerp(3.4, JET_X, ease(desc)) + sway, lerp(17.5, SEAT.y + 1.45, desc), JET_Z + SEAT.z + .25 * (1 - desc)))
        chute.location = B(*hp); chute.rotation_euler = (0, -.12 * math.cos(s * 2.2) * (1 - desc), 0); chute.scale = (1, 1, 1)
        S['canopy'].scale = (1, 1, .62 + .03 * math.sin(s * 6)); S['canopy'].location = (0, 0, 3.0)
        legs = .3 * math.sin(s * 5)
        apply_person(pl, person_root(hp.x, hp.y - 1.45, hp.z, rot=(0, 0, -.12 * math.cos(s * 2.2) * (1 - desc))),
                     dict(shzL=2.75, shzR=2.75, elL=.25, elR=.25, hipL=.25 + legs, hipR=.25 - legs, kneeL=.5, kneeR=.35), (.25, 0, 0), 1)
    else:
        st_ = prog(s, TOUCH, TOUCH + .7); fly = prog(s, ROLL, ROLL + .5)
        hp = JM @ Vector((0, 2.05, 1.45))
        # the canopy collapses over the tail; once the jet moves it fills again and streams out behind
        chute.location = B(*hp); chute.rotation_euler = (lerp(-1.2 * ease(st_), -math.pi / 2 + pitch, ease(fly)), 0, 0)
        chute.scale = (1, 1, lerp(lerp(1, 1.05, st_), 1.9, fly))
        S['canopy'].scale = (lerp(1, 1.15, st_) * lerp(1, .8, fly), lerp(1, 1.15, st_) * lerp(1, .8, fly), lerp(lerp(.62, .12, ease(st_)), .5, ease(fly)))
        S['canopy'].location = (0, 0, lerp(3.0, 3.6, st_))
        grip = dict(shL=1.15, shR=1.15, elL=.5, elR=.5) if st_ >= 1 else dict(shzL=2.75 * (1 - st_), shzR=2.75 * (1 - st_), shL=1.15 * st_, shR=1.15 * st_, elL=.4, elR=.4)
        pose = dict(hipL=1.5, hipR=1.5, kneeL=.3, kneeR=.3); pose.update(grip)
        drop = (1 - ease(st_)) * .5
        apply_person(pl, person_root(seat_w.x, seat_w.y + drop, seat_w.z, rot=(-pitch, 0, 0)), pose, (.1, 0, 0), 1)
    # --- the NPC
    mouth = mouth_of(t, TALK_NPC)
    sip = 0; fall = 0; talk = 0; r = .12; head = (0, 0, 0); sit = False
    if s < T['land']:                                       # coffee; he looks round at the sky, then back at us
        sip = ease(prog(s, 5.5, 5.7))
        lookb = ease(prog(s, 2.5, 2.75)) * (1 - ease(prog(s, 2.9, 3.15)))
        r = lerp(.12, 2.3, lookb); head = (-.45 * lookb, .5 * lookb, 0)
    elif s < T['npc']:
        sip = 1 - ease(prog(s, 6.2, 6.5)); r = .12
    elif s < T['takeoff']:                                  # the radio comes up; he doesn't turn round
        talk = ease(prog(s, 7.45, 7.7)) * (1 - ease(prog(s, 10.5, 10.75)))
        head = (.05, -.1 * talk, 0)
    elif s < T['after']:
        head = (.7 * prog(s, PASS, PASS + .06), 0, 0)
    else:
        a = s - T['after']
        sip = ease(prog(a, .55, .8)) * (1 - ease(prog(a, 1.2, 1.4)))
        talk = ease(prog(a, 1.85, 2.15))
        look = ease(prog(a, 1.3, 1.6)) * (1 - ease(prog(a, 1.9, 2.1)))
        head = (.3 * look, .35 * look, 0); sit = True; r = -.12                         # he looks down at the cup: no lid, no coffee
    pose = dict(blend(c['cup'], c['sip'], sip)); pose.update(blend(c['radioR'], c['talkR'], talk))
    fall = prog(s, PASS, LANDT)                             # the wing catches the back of his head and sends him flying
    if 0 < fall < 1:
        fp = pose_of('flail', s * 22); fp.update(blend(c['cup'], c['sip'], 0)); pose = fp; mouth = 4; head = (-.2, 0, 0)
        y = 4.6 * 4 * fall * (1 - fall) + lerp(.3, SEAT_Y, fall)
        root = person_root(lerp(NPC_X, AFTER_X, fall), y, lerp(NPC_Z, AFTER_Z, fall), rot=(4 * math.pi * fall ** .9, .12, .5 * math.sin(fall * 7)))
    elif sit:
        sq = math.sin(math.pi * prog(s, LANDT, LANDT + .25)) * .06
        pose.update(hipL=1.52, hipR=1.5, kneeL=.12, kneeR=.3, hipzL=-.14, hipzR=.16)
        root = person_root(AFTER_X, SEAT_Y - sq, AFTER_Z, r)
    else:
        root = person_root(NPC_X, 0, NPC_Z, r)
    P, M = apply_person(npc, root, pose, head, .6 if sip > .5 else mouth)
    hl = to_story(M @ (P['handL'] + Vector((0, 0, .05)))); hr = to_story(M @ (P['handR'] + Vector((0, 0, .04))))
    cup.matrix_world = Matrix.Translation(B(*hl)) @ Matrix.Rotation(r, 4, 'Z') @ Matrix.Rotation(-.5 * sip, 4, 'X')
    lidoff = s >= PASS + .05
    S['cup_lid'].hide_render = lidoff; S['cup_straw'].hide_render = lidoff; S['cup_coffee'].hide_render = lidoff
    S['radio'].matrix_world = Matrix.Translation(B(hr.x, hr.y + .05, hr.z)) @ Matrix.Rotation(r + .3, 4, 'Z') @ Matrix.Rotation(-.35 * talk, 4, 'X')
    # beret: on his head until the blast, then gone down the runway
    on, off = S['beret']
    on.scale = (0, 0, 0) if s >= PASS + .04 else (1.12, 1.12, .42)
    if PASS + .04 <= s < T['after']:
        d = s - PASS - .04
        off.location = B(NPC_X - .9 * d, 1.85 + 4.5 * d - 6 * d * d, NPC_Z + 2.2 * d); off.scale = (1.12, 1.12, .42); off.rotation_euler = (d * 9, d * 5, 0)
    else:
        off.scale = (0, 0, 0)
    for i, (o, sc) in enumerate(S['soot']):
        k = prog(s, PASS + .1 + .05 * i, PASS + .3 + .05 * i)
        o.scale = tuple(v * k for v in sc)
    bk = prog(s, PASS + .05, PASS + .3); S['bump'].scale = (bk, bk, bk * 1.25)
    for k, o in enumerate(S['dizzy']):
        if s < T['after']:
            o.scale = (0, 0, 0); continue
        a_ = s * 5 + k * 2.094; hw = to_story(M @ P['headb'])
        o.location = B(hw.x + .2 * math.cos(a_), hw.y + .27 + .02 * math.sin(a_ * 2), hw.z + .2 * math.sin(a_)); o.scale = (1, 1, 1); o.rotation_euler = (0, 0, a_ * .5)
    for d_ in S['debris']:
        o = d_['obj']; dt = s - d_['t0']
        if dt < 0 or s >= T['after']:
            o.location = B(0, -80, 0); continue
        p = d_['p0'] + d_['v'] * dt
        o.location = B(p.x, max(p.y, .05), p.z); o.rotation_euler = (dt * d_['spin'], dt * d_['spin'] * .7, 0)
    set_camera(t, s)


# ---------- cameras ----------
def aim(pos, look, fov):
    cam = S['cam']; p = B(*pos); l = B(*look)
    cam.location = p; cam.rotation_euler = (l - p).to_track_quat('-Z', 'Y').to_euler()
    cam.data.angle = math.radians(fov)


def set_camera(t, s):
    if t < T['rewindEnd']:                                   # hook: low in front of him, the jet coming over his head, slow motion
        k = min(t / T['hookEnd'], 1)
        return aim((-2.1, .8, lerp(5.6, 5.4, k)), (-.75, 2.55, 0), 60)
    if t < T['land']:                                        # the gate: him and his coffee, the jet behind, something pink in the sky
        k = prog(t, T['arrive'], T['land'])
        return aim((-.75, 1.45, lerp(6.6, 6.3, k)), (-.4, 3.2, -3), 54)
    if t < T['npc']:                                         # the cockpit: the landing, four stars
        k = prog(t, T['land'], T['npc'])
        return aim((lerp(4.6, 4.2, k), 2.3, -4.4), (JET_X - .1, 2.6, JET_Z + 1.2), 46)
    if t < T['takeoff']:                                     # him and the radio; the jet lights up behind him
        k = prog(t, T['npc'], T['takeoff'])
        return aim((-1.5, 1.5, lerp(4.2, 4.0, k)), (-1.12, 1.42, NPC_Z), 38)
    if t < T['after']:                                       # the take-off, at full speed
        return aim((-2.1, .8, 5.6), (-.75, 2.55, 0), 60)
    k = prog(t, T['after'], T['title'])                      # what is left of the gate
    aim((AFTER_X + lerp(.55, .45, k), .85, AFTER_Z + lerp(3.45, 3.2, k)), (AFTER_X + .05, .58, AFTER_Z), 40)
