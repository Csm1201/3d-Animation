"""Life as a GTA 6 NPC, Ep. 6: "The Respray". Blender/Cycles scene.

The NPC runs a spray shop. A red car with five stars rolls in, he paints it green, the stars go. Two officers run in,
ignore the car, see the spray gun in his hand and open fire: he is blown back into his own paint shelf and ends up
sitting on the floor in every colour he stocks. Nobody bleeds; it is all paint.
Reuses Ep. 1's materials, character rig and car builder from animations/fantastic-blender/scene.py (imported as `base`).
Story coordinates: x right, y up, z towards the camera (and the garage door); B() converts to Blender.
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
                       lerp, link, make_car, make_person, mat, new_obj, node_mat, pbsdf, person_root, pose_of, prog, set_emit,
                       setin, sphere_mesh)

FPS, DUR = 30, 16.7
base.FPS = FPS
# timeline (seconds). The hook is the shooting, slowed down; then a rewind; then the story in order.
T = dict(hookEnd=2.0, rewindEnd=2.5, arrive=2.5, spray=4.8, cops=6.8, npc=8.6, fire=10.6, after=12.2, title=15.8)
HOOK_S = (11.1, 11.6)             # the stretch of story time the hook shows in slow motion
LINES = dict(wanker=2.45, gun=7.4, spraygun=8.6, radio=12.5, there=13.6)
TALK_NPC = [(3.25, 4.7), (8.73, 10.53), (13.83, 15.75)]
TALK_COP = [(7.56, 8.55)]
HIT = 10.9                        # the first shot lands
LAND = 11.6                       # he hits the shelf
NPC_X, NPC_Z = -1.15, .2
CAR_X, CAR_Z = .6, -.6
SEAT_Y = -.84                     # root height of someone sitting on the floor
PAINTS = [0xff2f90, 0xffe03a, 0x16c7d9, 0x7be043, 0xff8a2a, 0x8a4fff]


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


def paint(k):
    return mat(f'paint{k % len(PAINTS)}', hexc(PAINTS[k % len(PAINTS)]), rough=.22, coat=.6)


# ---------- the garage ----------
def build_garage():
    wall = mat('g_wall', hexc(0x3f5560), rough=.8); floor = mat('g_floor', hexc(0x8a8f96), rough=.55)
    trim = mat('g_trim', hexc(0xe9b23a), rough=.5); dark = mat('g_dark', (.04, .04, .05), rough=.4)
    steel = mat('g_steel', (.6, .62, .65), rough=.3, metal=1.0)
    sb('g_floor', (8.4, .1, 9.0), (0, -.05, .7), floor)
    sb('g_back', (8.4, 3.8, .2), (0, 1.9, -3.7), wall)
    sb('g_left', (.2, 3.8, 9.0), (-4.2, 1.9, .7), wall); sb('g_right', (.2, 3.8, 9.0), (4.2, 1.9, .7), wall)
    sb('g_ceil', (8.4, .1, 9.0), (0, 3.85, .7), mat('g_ceil', hexc(0x2a3238), rough=.9))
    for x in (-3.5, 3.5):                                     # the door opening is 5.6 m wide
        sb(f'g_front{x}', (1.4, 3.8, .2), (x, 1.9, 5.2), wall)
    sb('g_lintel', (5.6, .7, .2), (0, 3.45, 5.2), wall); sb('g_shutter', (5.6, .5, .12), (0, 3.0, 5.15), steel)
    sb('g_stripe', (8.4, .12, .03), (0, 1.1, -3.59), trim)
    for k, x in enumerate((-2.4, 0, 2.4)):                    # strip lights
        sb(f'g_tube{k}', (.12, .05, 3.0), (x, 3.72, -.5), emissive(f'g_tube{k}', (1.0, .97, .9), 9.0))
    # paint shelves on the back wall, left
    board = mat('g_board', hexc(0x6a4a30), rough=.6)
    S['cans'] = []
    for j in range(4):
        y = .5 + j * .52
        sb(f'shelf{j}', (3.5, .04, .36), (-2.05, y, -3.4), board)
        for i in range(13):
            k = i + j * 5
            c = cyl(f'can{j}_{i}', .1, .1, .24, (-3.6 + i * .26, y + .14, -3.38), paint(k + (i * 7) % 3), 14)
            cyl(f'canlid{j}_{i}', .102, .102, .02, (-3.6 + i * .26, y + .27, -3.38), steel, 14)
            S['cans'].append(c)
    for x in (-3.78, -.32):
        sb(f'shelf_side{x}', (.05, 2.4, .36), (x, 1.2, -3.4), board)
    # neon sign, tool chest, tyres, compressor
    text('neon1', 'RESPRAY', .5, (1.9, 2.75, -3.56), emissive('neon1', (1.0, .15, .55), 14.0), extrude=.02)
    text('neon2', 'NO QUESTIONS ASKED', .15, (1.9, 2.3, -3.56), emissive('neon2', (.2, .95, 1.0), 9.0), extrude=.01)
    sb('chest', (1.1, .95, .5), (3.3, .475, -3.2), mat('chest', hexc(0xc0262e), rough=.3, coat=.5))
    for j in range(4):
        sb(f'drawer{j}', (1.0, .03, .02), (3.3, .2 + j * .2, -2.94), steel)
    for j in range(4):
        t = new_obj(f'tyre_s{j}', cyl_mesh(f'tyre_s{j}', .36, .36, .24, 28), dark, smooth=True); t.location = B(3.55, .12 + j * .245, .2)
        bv = t.modifiers.new('bev', 'BEVEL'); bv.width = .07; bv.segments = 3
    cyl('compressor', .28, .28, .9, (-3.6, .45, 1.6), mat('compressor', hexc(0x2f6fb5), rough=.35))
    sb('comp_top', (.4, .25, .3), (-3.6, 1.0, 1.6), dark)
    for k, (x, z, r) in enumerate(((-1.9, 1.4, .3), (2.2, 1.9, .22), (-.6, -2.4, .26), (2.6, -1.2, .2), (-2.8, -.6, .24))):   # old paint on the floor
        cyl(f'stain{k}', r, r, .006, (x, .004, z), paint(k + 2), 24)
    area('g_key', 900, 3.0, (1.0, .96, .9), (-.5, 3.6, 2.5), (-.5, .8, -.5))
    area('g_fill', 500, 4.0, (.8, .9, 1.0), (2.5, 3.2, -1.0), (0, 1.0, -1.0))
    area('g_back', 260, 2.0, (1.0, .7, .85), (-2.0, 3.4, -2.2), (-2.0, 1.2, -3.4))
    # outside: daylight, the street, a police car with its lights going
    sb('street', (60, .1, 40), (0, -.06, 25.2), mat('street', hexc(0x4a4c52), rough=.8))
    sb('sky', (80, 30, .1), (0, 12, 44), emissive('sky', (.55, .78, 1.0), 3.0))
    for k, (x, w, h, c) in enumerate(((-11, 6, 7, 0xf2a0b8), (-4, 5, 5, 0x7fd0e0), (2.5, 6, 8, 0xf6d27a), (9.5, 6, 6, 0xa6e0b0))):
        sb(f'obldg{k}', (w, h, 3), (x, h / 2, 20), mat(f'obldg{k}', hexc(c), rough=.8))
    area('sun', 9000, 6.0, (1.0, .93, .8), (5, 9, 14), (0, 0, 3))
    pc = make_car('pc', 'sedan', base.paint_mat('police_paint', None, 'police'), plate='PD 0911')
    pc.location = B(.4, 0, 9.3); pc.rotation_euler = (0, 0, math.pi / 2)
    red = emissive('pc_red', (1, .03, .05), 0); blue = emissive('pc_blue', (.08, .25, 1), 0)
    box('pc_barbase', (1.3, .32, .06), (0, 0, 1.5), S['trim']).parent = pc
    box('pc_r', (.6, .28, .13), (-.32, 0, 1.58), red).parent = pc; box('pc_b', (.6, .28, .13), (.32, 0, 1.58), blue).parent = pc
    rl = bpy.data.lights.new('pc_rl', 'POINT'); rl.color = (1, .05, .08); rl.shadow_soft_size = .3
    bl = bpy.data.lights.new('pc_bl', 'POINT'); bl.color = (.15, .3, 1); bl.shadow_soft_size = .3
    link(bpy.data.objects.new('pc_rl', rl)).location = B(.0, 2.1, 8.6); link(bpy.data.objects.new('pc_bl', bl)).location = B(.8, 2.1, 8.6)
    S['pc'] = dict(obj=pc, red=red, blue=blue, rl=rl, bl=bl)


# ---------- the car: red until he sprays it, then green from the back bumper forwards ----------
def wipe_paint():
    m, nodes, links = node_mat('wipe_paint')
    p = pbsdf(m); setin(p, 'Metallic', .5); setin(p, 'Roughness', .3); setin(p, 'Coat Weight', 1.0); setin(p, 'Coat Roughness', .03)
    tc = nodes.new('ShaderNodeTexCoord'); sep = nodes.new('ShaderNodeSeparateXYZ'); links.new(tc.outputs['Object'], sep.inputs[0])
    thr = nodes.new('ShaderNodeValue'); thr.outputs[0].default_value = -9
    sub = nodes.new('ShaderNodeMath'); sub.operation = 'SUBTRACT'; links.new(thr.outputs[0], sub.inputs[0]); links.new(sep.outputs['Y'], sub.inputs[1])
    mul = nodes.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'; mul.inputs[1].default_value = 7.0; mul.use_clamp = True; links.new(sub.outputs[0], mul.inputs[0])
    mix = nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'
    mix.inputs['A'].default_value = (*hexc(0xe01b24), 1); mix.inputs['B'].default_value = (*hexc(0x2fd15a), 1)
    links.new(mul.outputs[0], mix.inputs['Factor']); links.new(mix.outputs['Result'], p.inputs['Base Color'])
    S['wipe'] = thr
    return m


def build_car():
    car = make_car('getaway', 'sport', wipe_paint(), plate='5 STAR')
    S['car'] = car
    it = bpy.data.objects['getaway_int']; it.scale = (.82, .9, .5); it.location.z -= .12       # keep the dark cabin inside the glass
    star_m = mat('star', hexc(0xffd23f), .25, .6, emit=hexc(0xffb020), emit_strength=4.0)
    S['stars'] = []
    for k in range(5):
        bm = bmesh.new(); pts = []
        for i in range(10):
            a = math.pi / 2 + i * math.pi / 5; r = .08 if i % 2 else .18
            pts.append(bm.verts.new((math.cos(a) * r, 0, math.sin(a) * r)))
        f = bm.faces.new(pts); bmesh.ops.solidify(bm, geom=[f], thickness=.06)
        me = bpy.data.meshes.new('star'); bm.to_mesh(me); bm.free()
        so = new_obj(f'star{k}', me, star_m); so.parent = car; so.location = ((k - 2) * .4, -.6, 1.8)
        S['stars'].append(so)


# ---------- people and props ----------
def make_gun(name, spray=False):
    """Barrel along local +Y, grip down -Z. The spray gun has a paint cup on top, and is still shaped like a gun."""
    g = bpy.data.objects.new(name, None); link(g)
    if spray:
        body = mat('sg_body', hexc(0xd0d4da), rough=.25, metal=1.0); grip = mat('sg_grip', (.05, .05, .06), rough=.5)
        for nm, size, loc, m in (('b', (.035, .17, .05), (0, .05, .03), body), ('g', (.03, .05, .12), (0, -.02, -.05), grip), ('t', (.012, .06, .012), (0, .04, -.02), grip)):
            o = box(f'{name}_{nm}', size, loc, m); o.parent = g
        o = new_obj(f'{name}_noz', cyl_mesh(f'{name}_noz', .022, .016, .05, 12), mat('sg_noz', hexc(0xe9b23a), rough=.3, metal=1.0)); o.parent = g; o.location = (0, .155, .03); o.rotation_euler = (math.pi / 2, 0, 0)
        o = new_obj(f'{name}_cup', cyl_mesh(f'{name}_cup', .045, .038, .1, 16), mat('sg_cup', hexc(0x2fd15a), rough=.3, coat=.5)); o.parent = g; o.location = (0, .06, .11)
    else:
        gm = mat('gunmetal', (.03, .03, .035), rough=.35, metal=.8)
        for nm, size, loc in (('s', (.04, .24, .055), (0, .07, .03)), ('g', (.036, .06, .12), (0, -.02, -.045)), ('t', (.02, .07, .012), (0, .04, -.02))):
            o = box(f'{name}_{nm}', size, loc, gm); o.parent = g
    return g


def build_people():
    npc = make_person('npc', dict(skin=0xc98b5e, pants=0x22242a, shirt=0x2fa8f0, dot=0xffe14d, kind='flowers', hair=0x2b1a12, shades=True, shoes=0x1a1a1a))
    S['npc'] = npc
    S['cops'] = []
    for k, skin in enumerate((0x8d5a3b, 0xf1c9a5)):
        c = make_person(f'cop{k}', dict(skin=skin, pants=0x151b33, shirt=0x2a3b70, hair=0x1a1a1a, cap=0x151b33, badge=True, longSleeves=True, shoes=0x0a0a0a))
        gun = make_gun(f'cgun{k}')
        fl = new_obj(f'flash{k}', sphere_mesh(f'flash{k}', .09, 10, 6), emissive(f'flash{k}', (1.0, .75, .25), 60.0)); fl.scale = (.6, 1.6, .6)
        lt = bpy.data.lights.new(f'flashl{k}', 'POINT'); lt.color = (1.0, .75, .4); lt.shadow_soft_size = .1; lo = link(bpy.data.objects.new(f'flashl{k}', lt))
        S['cops'].append(dict(parts=c, gun=gun, flash=fl, light=lt, lobj=lo))
    S['spraygun'] = make_gun('spraygun', spray=True)
    S['mist'] = new_obj('mist', cyl_mesh('mist', .02, .34, 1.0, 20, cap=False), glow_mat('mist', hexc(0x7dffa0), 1.2, .22))
    cup = bpy.data.objects.new('cup', None); link(cup)
    plastic = mat('cup_plastic', (.9, .95, 1.0), .05, transmission=1.0)
    for nm, me_, m, loc in (('cup_shell', cyl_mesh('cup_shell', .033, .045, .14, 20), plastic, (0, 0, 0)),
                            ('cup_coffee', cyl_mesh('cup_coffee', .03, .04, .1, 20), mat('coffee', hexc(0x6a3f22), .2), (0, 0, -.015)),
                            ('cup_lid', cyl_mesh('cup_lid', .05, .05, .02, 20), mat('lid', (.9, .9, .9), .3), (0, 0, .075)),
                            ('cup_straw', cyl_mesh('cup_straw', .005, .005, .14, 8), mat('straw', hexc(0x3fe6d2), .3), (.012, 0, .13))):
        o = new_obj(nm, me_, m); o.parent = cup; o.location = loc
    S['cup'] = cup
    # bullet holes in him, each with a blood stain that runs down his shirt (hidden until he is hit)
    blood = mat('blood', hexc(0xb00612), rough=.16, coat=.8)
    hole = mat('hole', (.012, .004, .004), rough=.9)
    S['splats'] = []
    spots = [('torso', (.05, -.115, .36), .05), ('torso', (-.09, -.11, .22), .045), ('torso', (.1, -.105, .12), .04), ('torso', (-.03, -.12, .46), .04),
             ('torso', (-.14, -.09, .4), .035), ('torso', (.15, -.06, .28), .04), ('torso', (.0, -.118, .3), .035),
             ('hips', (.06, -.11, -.02), .04), ('hips', (-.08, -.1, -.08), .035)]
    for k, (part, loc, r) in enumerate(spots):
        o = new_obj(f'splat{k}', sphere_mesh(f'splat{k}', r, 14, 10), blood); o.parent = npc[part]; o.location = (loc[0], loc[1], loc[2] - r * .5)
        S['splats'].append((o, (1, .1, 1.7 + .6 * hsh(k, 3))))
        h = new_obj(f'hole{k}', sphere_mesh(f'hole{k}', .017, 12, 8), hole); h.parent = npc[part]; h.location = (loc[0], loc[1] - .004, loc[2])
        S['splats'].append((h, (1, .35, 1)))
    for k, (loc, r) in enumerate([((-.06, -.105, .09), .022), ((.06, -.1, -.06), .018), ((.0, -.02, .125), .03)]):   # spatter on his face and hair
        o = new_obj(f'fsplat{k}', sphere_mesh(f'fsplat{k}', r, 12, 8), blood); o.parent = npc['head']; o.location = loc
        S['splats'].append((o, (1, .12, 1.3)))
    # blood spraying out of him as the shots land
    S['blobs'] = []
    for k in range(80):
        r = .012 + .026 * hsh(k, 11)
        o = new_obj(f'blob{k}', sphere_mesh(f'blob{k}', r, 10, 6), blood)
        t0 = HIT + .02 + .6 * hsh(k, 17); kk = min((t0 - HIT) / (LAND - HIT), 1)
        S['blobs'].append(dict(obj=o, r=r, p0=Vector((lerp(NPC_X, -1.5, kk) - .15 + .3 * hsh(k, 12), .85 + .6 * hsh(k, 13) + .45 * math.sin(math.pi * kk), lerp(NPC_Z, -2.7, kk ** .85))),
                               v=Vector((-1.6 + 3.2 * hsh(k, 14), .6 + 3.0 * hsh(k, 15), -2.6 + 3.4 * hsh(k, 16))), t0=t0))
    # the wall behind him: blood spatter and the shots that missed
    S['wallsplats'] = []
    for k in range(9):
        r = .1 + .16 * hsh(k, 21)
        o = new_obj(f'wsplat{k}', sphere_mesh(f'wsplat{k}', r, 16, 10), blood); o.location = B(-2.5 + 2.0 * hsh(k, 22), .5 + 1.9 * hsh(k, 23), -3.6)
        S['wallsplats'].append((o, HIT + .1 + .5 * hsh(k, 24)))
    for k in range(14):
        o = new_obj(f'whole{k}', sphere_mesh(f'whole{k}', .035 + .015 * hsh(k, 31), 12, 8), hole); o.location = B(-3.3 + 3.4 * hsh(k, 32), .4 + 2.7 * hsh(k, 33), -3.6)
        S['wallsplats'].append((o, HIT + .05 + .7 * hsh(k, 34)))
    S['pool'] = new_obj('pool', cyl_mesh('pool', .5, .5, .006, 28), blood)


def build_camera():
    cam = bpy.data.cameras.new('cam'); cam.sensor_fit = 'VERTICAL'; cam.clip_start = .05; cam.clip_end = 300
    co = link(bpy.data.objects.new('cam', cam)); bpy.context.scene.camera = co
    S['cam'] = co


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    base.setup_render()
    w = bpy.data.worlds.new('World'); bpy.context.scene.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = (.05, .06, .08, 1)
    build_garage(); build_car(); build_people(); build_camera()


# ---------- animation ----------
def story_time(t):
    if t < T['hookEnd']:
        return lerp(*HOOK_S, t / T['hookEnd'])
    if t < T['rewindEnd']:
        return lerp(HOOK_S[1], 10.6, ease(prog(t, T['hookEnd'], T['rewindEnd'])))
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
        C['sprayR'] = arm_ik((.14, 1.3, .52), {}, 'R')
        C['showR'] = arm_ik((.26, 1.42, .3), {}, 'R')
        C['restR'] = dict(shR=0, elR=.15, shzR=.08)
        C['aimR'] = arm_ik((.06, 1.44, .6), {}, 'R'); C['aimL'] = arm_ik((.0, 1.42, .56), {}, 'L')
    return C


def to_story(v):
    return (CONV.inverted() @ v.to_4d()).to_3d()


def facing(r):
    return Vector((math.sin(r), 0, math.cos(r)))


def place_gun(g, pos, direction, up=Vector((0, 1, 0))):
    """pos and direction in story coords; the barrel (local +Y) points along direction."""
    d = Vector(B(*direction)).normalized()
    q = d.to_track_quat('Y', 'Z')
    g.matrix_world = Matrix.Translation(B(*pos)) @ q.to_matrix().to_4x4()


def talking(t, spans):
    return any(a <= t < b for a, b in spans)


def mouth_of(t, spans):
    return (5 if int(t * 12) % 2 else 2) if talking(t, spans) else 1


def update(frame):
    t = min(frame / FPS, T['title'] - 1e-6)                # the title card holds the last frame
    s = story_time(t)
    c = consts()
    npc, cup = S['npc'], S['cup']
    # --- the car: rolls in, gets painted, loses its stars; it has gone by the time he is on the floor
    k = prog(s, T['arrive'], T['arrive'] + 1.3); kk = 1 - (1 - k) ** 3
    cz = lerp(11.5, CAR_Z, kk)
    dive = .035 * math.sin(math.pi * prog(s, T['arrive'] + .9, T['arrive'] + 1.6))
    if s >= T['after']:
        cz = 60
    S['car'].location = B(CAR_X, 0, cz); S['car'].rotation_euler = (-dive, 0, 0)
    S['wipe'].outputs[0].default_value = lerp(-2.6, 2.7, prog(s, 5.15, 6.55))
    for i, st in enumerate(S['stars']):
        gone = prog(s, 5.45 + i * .24, 5.6 + i * .24)
        sc = 1 + .5 * math.sin(math.pi * gone) if gone < 1 else 0
        st.scale = (sc, sc, sc); st.rotation_euler = (0, s * 1.5 + gone * 4, 0)
    # --- the police car outside: lights on once they arrive
    on = s >= 6.3
    ph = int(s * 6) % 2
    set_emit(S['pc']['red'], 30 if on and ph else 0); set_emit(S['pc']['blue'], 30 if on and not ph else 0)
    S['pc']['rl'].energy = 2500 if on and ph else 0; S['pc']['bl'].energy = 2500 if on and not ph else 0
    # --- the NPC
    hit = prog(s, HIT, LAND)
    mouth = mouth_of(t, TALK_NPC)
    sip = 0; tilt = 0
    if s < T['spray']:                                      # coffee, the car arrives, he turns to it
        turn = ease(prog(s, 4.35, 4.8))
        r = lerp(.3, 1.0, turn)
        sip = ease(prog(s, 2.5, 2.7)) * (1 - ease(prog(s, 3.0, 3.25)))
        look = ease(prog(s, 2.9, 3.3))
        pose = dict(c['restR']); pose.update(blend(c['cup'], c['sip'], sip))
        pose.update(blend(c['restR'], c['sprayR'], turn))
        root = person_root(NPC_X, 0, NPC_Z, r); head = (.0, .75 * look * (1 - turn), 0)
        gun_dir = facing(r) * turn + Vector((0, -1, .2)) * (1 - turn)
    elif s < T['cops']:                                     # he sprays it from the back bumper to the bonnet
        r = lerp(1.0, 2.0, ease(prog(s, 5.15, 6.55)))
        pose = dict(c['cup']); pose.update(c['sprayR']); pose['shR'] = pose['shR'] + .05 * math.sin(s * 9)
        root = person_root(NPC_X, 0, NPC_Z, r); head = (.05, 0, 0); gun_dir = facing(r)
    elif s < HIT:                                           # he turns to the door with the spray gun still in his hand
        turn = ease(prog(s, T['cops'], T['cops'] + .5))
        r = lerp(2.0, .12, turn)
        show = ease(prog(s, 8.75, 9.1))
        down = ease(prog(s, 8.7, 9.0)) * (1 - ease(prog(s, 9.35, 9.6)))
        pose = dict(c['cup']); pose.update(blend(c['sprayR'], c['showR'], max(turn * .6, show)))
        root = person_root(NPC_X, 0, NPC_Z, r); head = (.38 * down, -.3 * down, 0)
        gun_dir = facing(r) * (1 - show) + Vector((.25, .75, .6)) * show
    elif s < LAND:                                          # blown back into the shelf
        k = hit
        z = lerp(NPC_Z, -2.7, k ** .85); x = lerp(NPC_X, -1.5, k); y = .55 * math.sin(math.pi * k) * (1 - .3 * k)
        pose = pose_of('flail', s * 20); pose.update(c['cup']); pose.update(shR=2.4, shzR=.6, elR=.5)
        root = person_root(x, y, z, rot=(lerp(0, -.75, ease(k)), lerp(.12, .3, k), 0)); head = (-.3, 0, 0); mouth = 4
        gun_dir = Vector((.3, 1, .2))
    else:                                                   # sitting against the shelf, full of holes
        a = s - T['after']
        sip = ease(prog(a, .3, .6)) * (1 - ease(prog(a, 1.15, 1.4)))
        droop = 1 - ease(prog(s, LAND + .5, T['after'] + .3))
        look = ease(prog(a, 1.5, 1.8))
        pose = dict(hipL=1.52, hipR=1.5, kneeL=.12, kneeR=.3, hipzL=-.12, hipzR=.14, shR=.25, elR=.2, shzR=.35)
        pose.update(blend(c['cup'], c['sip'], sip))
        point = ease(prog(a, 2.2, 2.45))                    # "It's right fucking there": he points out of the door after it
        pose.update(shR=lerp(.25, 1.25, point), elR=lerp(.2, .04, point), shzR=lerp(.35, 1.25, point))
        root = person_root(-1.5, SEAT_Y, -2.72, .3); head = (.45 * droop, -.2 * look, 0)
        gun_dir = Vector((.6, -.2, .7))
    P, M = apply_person(npc, root, pose, head, .6 if sip > .5 else mouth)
    hl = to_story(M @ P['handL']); hr = to_story(M @ P['handR'])
    fwd = to_story(M @ (P['handL'] + Vector((0, 0, .05))))
    cup.matrix_world = Matrix.Translation(B(fwd.x, fwd.y, fwd.z)) @ Matrix.Rotation(root.to_euler().y, 4, 'Z') @ Matrix.Rotation(-.5 * sip, 4, 'X')
    sg = S['spraygun']
    if s >= LAND:                                           # the spray gun ends up on the floor beside him
        sg.matrix_world = Matrix.Translation(B(-.75, .03, -2.2)) @ Matrix.Rotation(1.1, 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'Y')
    else:
        place_gun(sg, (hr.x, hr.y + .03, hr.z) , gun_dir)
    # the spray: a soft green cone from the nozzle to the car
    spraying = 5.1 <= s < 6.6
    mist = S['mist']; mist.hide_render = not spraying
    if spraying:
        a_ = Vector((hr.x, hr.y + .06, hr.z)) + gun_dir.normalized() * .2
        b_ = Vector((CAR_X - .9, .75, lerp(1.5, -2.6, prog(s, 5.15, 6.55))))
        d = Vector(B(*(b_ - a_))); L = d.length
        mist.matrix_world = Matrix.Translation(Vector(B(*a_)) + d / 2) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4() @ Matrix.Diagonal(Vector((1, 1, L, 1)))
    # --- blood and bullet holes: on him, in the air, up the wall
    for i, (o, sc) in enumerate(S['splats']):
        k = prog(s, HIT + .04 * i, HIT + .04 * i + .08)
        o.scale = tuple(v * k for v in sc)
    g = 9.8
    for bl in S['blobs']:
        o = bl['obj']; dt = s - bl['t0']
        if dt < 0:
            o.location = B(0, -50, 0); continue
        p = bl['p0'] + bl['v'] * dt + Vector((0, -.5 * g * dt * dt, 0))
        if p.y <= bl['r'] * .2:                              # it has landed: a puddle where it came down
            tl = (bl['v'].y + math.sqrt(bl['v'].y ** 2 + 2 * g * bl['p0'].y)) / g
            p = bl['p0'] + bl['v'] * tl; p.y = .012
            o.scale = (3.4, 3.4, .12); o.rotation_euler = (0, 0, 0)
        else:
            vel = bl['v'] + Vector((0, -g * dt, 0))
            o.rotation_euler = Vector(B(*vel)).to_track_quat('Z', 'Y').to_euler(); o.scale = (.8, .8, 1 + .35 * vel.length)
        o.location = B(p.x, p.y, max(min(p.z, 4.6), -3.15))
    for o, t0 in S['wallsplats']:
        k = prog(s, t0, t0 + .12)
        o.scale = (k, .12 * k, k * 1.15)
    pk = ease(prog(s, LAND + .1, LAND + 3.0))                 # the pool spreading under him
    S['pool'].location = B(-1.45, .008, -2.45); S['pool'].scale = (1.5 * pk, 1.05 * pk, 1)
    # --- the officers
    fire_shot = s >= T['fire'] or t < T['rewindEnd']
    for i, cop in enumerate(S['cops']):
        parts = cop['parts']
        if s < T['cops'] - .05 or s >= T['after']:
            apply_person(parts, person_root(0, -60, 0), {}, (0, 0, 0), 1)
            cop['gun'].location = B(0, -60, 0); cop['flash'].location = B(0, -60, 0); cop['light'].energy = 0
            continue
        cx = ((-1.1, .08) if fire_shot else (-.78, .12))[i]; czp = 3.9 if fire_shot else 3.6
        run = prog(s, T['cops'] + .08 * i, T['cops'] + .5 + .08 * i)
        z = lerp(7.2, czp, 1 - (1 - run) ** 2)
        r = math.atan2(NPC_X - cx, NPC_Z - z) if run >= 1 else math.pi
        up = ease(prog(s, T['cops'] + .35 + .08 * i, T['cops'] + .75 + .08 * i))
        shots = 10.75 + .05 * i
        firing = shots <= s < 11.85
        cyc = ((s - shots) / .13) % 1 if firing else 1
        kick = .16 * max(0, 1 - cyc * 3) if firing else 0
        pose = pose_of('walk', s * 16, 1.2 * (1 - run)) if run < 1 else dict(hipzL=-.1, hipzR=.1, kneeL=.12, kneeR=.12, bend=.06)
        aimp = dict(c['aimR']); aimp.update(c['aimL']); aimp['shR'] += kick; aimp['shL'] += kick
        rest = dict(shR=.3, elR=.9, shL=.3, elL=.9)
        pose.update(blend(rest, aimp, up))
        # the first officer looks at the car, then at him; the second never takes his eyes off the "gun"
        glance = ease(prog(s, 7.05, 7.25)) * (1 - ease(prog(s, 7.4, 7.55))) if i == 0 else 0
        Pc, Mc = apply_person(parts, person_root(cx, 0, z, r), pose, (0, -.9 * glance, 0), mouth_of(t, TALK_COP) if i == 1 else 1)
        hand = to_story(Mc @ Pc['handR']); d = facing(r); d.y = .12 * kick
        place_gun(cop['gun'], (hand.x, hand.y + .03, hand.z), d)
        muzzle = hand + d * .24 + Vector((0, .06, 0))
        flash_on = firing and cyc < .35
        cop['flash'].hide_render = not flash_on
        if flash_on:
            cop['flash'].matrix_world = Matrix.Translation(B(*muzzle)) @ Vector(B(*d)).to_track_quat('Y', 'Z').to_matrix().to_4x4() @ Matrix.Diagonal(Vector((.6, 1.6 + hsh(frame, i), .6, 1)))
        cop['lobj'].location = B(*muzzle); cop['light'].energy = 900 if flash_on else 0
    set_camera(t, s)


# ---------- cameras ----------
def aim(pos, look, fov):
    cam = S['cam']; p = B(*pos); l = B(*look)
    cam.location = p; cam.rotation_euler = (l - p).to_track_quat('-Z', 'Y').to_euler()
    cam.data.angle = math.radians(fov)


def set_camera(t, s):
    if t < T['rewindEnd']:                                   # hook: over the officers' guns, pushing in, slow motion
        k = t / T['hookEnd']
        return aim((-.3, 1.75, lerp(6.4, 6.1, min(k, 1))), (-1.05, 1.15, -.6), 38)
    if t < T['spray']:                                       # from the door: he waits with his coffee, the car rolls in past us
        k = prog(t, T['arrive'], T['spray'])
        return aim((-.85, 1.6, lerp(6.3, 6.0, k)), (-.05, 1.0, 0), 50)
    if t < T['cops']:                                        # beside him: the paint goes on
        k = prog(t, T['spray'], T['cops'])
        return aim((lerp(-2.3, -2.1, k), 1.65, 3.5), (.1, .95, -.5), 50)
    if t < T['npc']:                                         # the officers in the doorway
        k = prog(t, T['cops'], T['npc'])
        return aim((lerp(-2.5, -2.35, ease(k)), 1.5, 1.9), (-.3, 1.36, 3.55), 44)
    if t < T['fire']:                                        # him, the spray gun, the shelf behind him
        k = prog(t, T['npc'], T['fire'])
        return aim((-.75, 1.5, lerp(2.5, 2.3, k)), (-1.1, 1.4, .2), 38)
    if t < T['after']:                                       # the shooting, at full speed
        return aim((-.3, 1.75, 6.4), (-1.05, 1.15, -.6), 38)
    k = prog(t, T['after'], T['title'])                      # on the floor in every colour he stocks
    aim((lerp(-.5, -.62, k), 1.2, lerp(.1, -.15, k)), (-1.5, .6, -2.72), 40)
