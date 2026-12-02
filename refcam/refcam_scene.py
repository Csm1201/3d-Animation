"""Referee POV ("ref cam") practice animation on a football pitch.

Run:  blender -b -P refcam_scene.py -- <out_dir> [engine] [res_scale] [frame_end]
Builds the whole scene procedurally, animates players/ball/camera and renders PNG frames.
"""
import bpy, bmesh, math, sys, random, time
T0 = time.time()

def tick(m): print(f'[{time.time()-T0:6.1f}s] {m}', flush=True)
from mathutils import Vector, Euler

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = argv[0] if argv else "/tmp/refcam_frames"
ENGINE = argv[1] if len(argv) > 1 else "CYCLES"
SCALE = int(argv[2]) if len(argv) > 2 else 50
FEND = int(argv[3]) if len(argv) > 3 else 720
FPS = 60
KF = lambda a: 1 - (1 - a) ** (30 / FPS)   # per-frame smoothing factor tuned at 30fps
random.seed(4)

# ---------------------------------------------------------------- reset
bpy.ops.wm.read_factory_settings(use_empty=True)
scn = bpy.context.scene
scn.render.fps = FPS
scn.frame_start, scn.frame_end = 1, FEND

def mat(name, color, rough=0.6, emit=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    if emit:
        b.inputs["Emission Color"].default_value = (*color, 1)
        b.inputs["Emission Strength"].default_value = emit
    return m

def link(o):
    bpy.context.collection.objects.link(o); return o

def mesh_obj(name, verts, faces, material):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    o = link(bpy.data.objects.new(name, me)); o.data.materials.append(material); return o

def box(name, center, size, material, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=center, rotation=rot)
    o = bpy.context.object; o.name = name; o.scale = size; o.data.materials.append(material); return o

# ---------------------------------------------------------------- pitch
L, W = 105.0, 68.0          # y along length, x across width
def grass_mat(name, color):
    m = mat(name, color, 0.85); nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    nz = nt.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 0.35; nz.inputs["Detail"].default_value = 6
    nt.links.new(geo.outputs["Position"], nz.inputs["Vector"])
    mix = nt.nodes.new("ShaderNodeMix"); mix.data_type = "RGBA"; mix.blend_type = "MULTIPLY"
    mix.inputs["Factor"].default_value = 0.55
    mix.inputs["A"].default_value = (*color, 1)
    nt.links.new(nz.outputs["Color"], mix.inputs["B"])
    nt.links.new(mix.outputs["Result"], b.inputs["Base Color"])
    fine = nt.nodes.new("ShaderNodeTexNoise"); fine.inputs["Scale"].default_value = 260; fine.inputs["Detail"].default_value = 2
    nt.links.new(geo.outputs["Position"], fine.inputs["Vector"])
    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.35
    nt.links.new(fine.outputs["Fac"], bump.inputs["Height"]); nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    return m
g1, g2 = grass_mat("grass1", (0.05, 0.24, 0.035)), grass_mat("grass2", (0.075, 0.32, 0.05))
gout = grass_mat("grass_out", (0.09, 0.3, 0.06))
mesh_obj("surround", [(-12, -14, -0.01), (W + 12, -14, -0.01), (W + 12, L + 14, -0.01), (-12, L + 14, -0.01)], [(0, 1, 2, 3)], gout)
n = 20
for i in range(n):
    y0, y1 = L * i / n, L * (i + 1) / n
    mesh_obj(f"stripe{i}", [(0, y0, 0), (W, y0, 0), (W, y1, 0), (0, y1, 0)], [(0, 1, 2, 3)], g1 if i % 2 else g2)

white = mat("line", (0.95, 0.95, 0.95), 0.5, 0.15)
LW, Z = 0.12, 0.004
def line(a, b):
    a, b = Vector((*a, Z)), Vector((*b, Z)); d = (b - a).normalized(); p = Vector((-d.y, d.x, 0)) * LW / 2
    mesh_obj("line", [a - p, a + p, b + p, b - p], [(0, 1, 2, 3)], white)
def ring(c, r, a0=0, a1=2 * math.pi, segs=72):
    vs, fs = [], []
    for k in range(segs + 1):
        a = a0 + (a1 - a0) * k / segs
        for rr in (r - LW / 2, r + LW / 2):
            vs.append((c[0] + rr * math.cos(a), c[1] + rr * math.sin(a), Z))
    for k in range(segs):
        fs.append((2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2))
    mesh_obj("ring", vs, fs, white)
for a, b in [((0, 0), (W, 0)), ((W, 0), (W, L)), ((W, L), (0, L)), ((0, L), (0, 0)), ((0, L / 2), (W, L / 2))]:
    line(a, b)
ring((W / 2, L / 2), 9.15)
for end, s in ((0, 1), (L, -1)):
    for hw, d in ((20.16, 16.5), (9.16, 5.5)):
        x0, x1, y1 = W / 2 - hw, W / 2 + hw, end + s * d
        line((x0, end), (x0, y1)); line((x1, end), (x1, y1)); line((x0, y1), (x1, y1))
    py = end + s * 11
    ring((W / 2, py), 9.15, *( (0.93, math.pi - 0.93) if s == 1 else (math.pi + 0.93, 2 * math.pi - 0.93)), segs=30)

# ---------------------------------------------------------------- goals
post = mat("post", (1, 1, 1), 0.3)
net = mat("net", (0.85, 0.85, 0.85), 0.8); net.blend_method = "BLEND" if hasattr(net, "blend_method") else None
def cyl(name, a, b, r, material):
    a, b = Vector(a), Vector(b); d = b - a
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=d.length, location=(a + b) / 2, vertices=12)
    o = bpy.context.object; o.name = name
    o.rotation_mode = "QUATERNION"; o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d)
    o.data.materials.append(material); return o
for end, s in ((0, -1), (L, 1)):
    xl, xr = W / 2 - 3.66, W / 2 + 3.66
    cyl("post", (xl, end, 0), (xl, end, 2.44), 0.06, post)
    cyl("post", (xr, end, 0), (xr, end, 2.44), 0.06, post)
    cyl("bar", (xl, end, 2.44), (xr, end, 2.44), 0.06, post)
    for k in range(9):
        x = xl + (xr - xl) * k / 8
        cyl("net", (x, end, 2.44), (x, end + s * 2, 0), 0.01, net)
    for k in range(5):
        h = 2.44 * k / 4
        cyl("net", (xl, end + s * 2 * (1 - k / 4), h), (xr, end + s * 2 * (1 - k / 4), h), 0.01, net)

# ---------------------------------------------------------------- stands + crowd
import os
HERE = os.path.dirname(os.path.abspath(__file__))
def img_mat(name, path, emit=1.5, repeat=False):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    tx = nt.nodes.new("ShaderNodeTexImage"); tx.image = bpy.data.images.load(path)
    tx.extension = "REPEAT" if repeat else "EXTEND"
    nt.links.new(tx.outputs["Color"], b.inputs["Base Color"]); nt.links.new(tx.outputs["Color"], b.inputs["Emission Color"])
    b.inputs["Emission Strength"].default_value = emit; b.inputs["Roughness"].default_value = 0.35
    return m
def quad_uv(name, pts, uvs, material):
    o = mesh_obj(name, pts, [(0, 1, 2, 3)], material)
    uv = o.data.uv_layers.new(name="UVMap")
    for li, l in enumerate(o.data.loops): uv.data[li].uv = uvs[l.vertex_index]
    return o
def skin_build(name, V, E, levels=1):
    me = bpy.data.meshes.new(name); me.from_pydata([v[0] for v in V], E, []); me.update()
    o = link(bpy.data.objects.new(name, me))
    for ob in bpy.context.selected_objects: ob.select_set(False)
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    sk = o.modifiers.new("skin", "SKIN"); sk.branch_smoothing = 0.5
    for k, v in enumerate(V):
        me.skin_vertices[0].data[k].radius = (v[1], v[2]); me.skin_vertices[0].data[k].use_root = (k == 0)
    sub = o.modifiers.new("sub", "SUBSURF"); sub.levels = levels
    bpy.ops.object.modifier_apply(modifier="skin"); bpy.ops.object.modifier_apply(modifier="sub")
    bpy.ops.object.shade_smooth(); return o

concrete = mat("concrete", (0.36, 0.36, 0.38), 0.9)
dark = mat("dark", (0.04, 0.045, 0.05), 0.6)
steel = mat("steel", (0.55, 0.57, 0.6), 0.4); steel.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = 0.8
roof = mat("roof", (0.16, 0.17, 0.19), 0.7)
lamp = mat("lamp", (1.0, 0.97, 0.9), 0.3, 8.0)
glass = mat("glass", (0.05, 0.08, 0.1), 0.08)
wallblue = mat("wallblue", (0.03, 0.08, 0.3), 0.6)

# ---- fan models (origin = row floor, facing +y towards the pitch). mask colours: R shirt, G skin, B trousers, black hair
def fan_mask(co, seated, cap=False):
    hz = 1.07 if seated else 1.5            # neck height
    if co.z > hz:
        top = 1.22 if seated else 1.66
        if cap and co.z > top - 0.03: return (1, 0, 0)
        if co.z > top or (co.y < -0.03 and co.z > top - 0.08): return (0, 0, 0)
        return (0, 1, 0)
    if abs(co.x) > 0.13 and ((seated and co.y > 0.16 and co.z < 0.85) or (not seated and co.z < (0.78 if seated else 1.2) and co.z > 1.3) ):
        return (0, 1, 0)
    if seated: return (1, 0, 0) if co.z > 0.55 else (0, 0, 1)
    return (1, 0, 0) if co.z > 0.92 else (0, 0, 1)
def fan_variant(name, kind):
    seated = kind == "seated"
    if seated:
        V = [((0, 0, 0.5), .15, .12), ((0, 0, 0.75), .14, .1), ((0, 0, 0.95), .17, .11), ((0, 0, 1.07), .055, .055),
             ((0, 0.01, 1.15), .1, .11), ((0, 0, 1.23), .08, .085)]
    else:
        V = [((0, 0, 0.92), .15, .11), ((0, 0, 1.15), .135, .1), ((0, 0, 1.38), .17, .11), ((0, 0, 1.5), .055, .055),
             ((0, 0.01, 1.59), .1, .11), ((0, 0, 1.67), .08, .085)]
    E = [(0, 1), (1, 2), (2, 3), (3, 4), (4, 5)]
    HANDS, HI = [], []
    for sx in (-1, 1):
        i = len(V)
        if seated: V += [((0.09 * sx, 0.05, 0.5), .075, .075), ((0.1 * sx, 0.42, 0.52), .055, .055), ((0.1 * sx, 0.45, 0.08), .045, .05)]
        else: V += [((0.09 * sx, 0, 0.88), .08, .08), ((0.1 * sx, 0.01, 0.5), .055, .055), ((0.1 * sx, 0.02, 0.08), .045, .05)]
        E += [(0, i), (i, i + 1), (i + 1, i + 2)]
        j = len(V); sz = 0.95 if seated else 1.4
        if seated: arm = [((0.18 * sx, 0, sz), .05, .05), ((0.22 * sx, 0.12, 0.76), .04, .04), ((0.15 * sx, 0.32, 0.68), .035, .03)]
        elif kind == "cheer": arm = [((0.18 * sx, 0, sz), .05, .05), ((0.3 * sx, 0.05, 1.68), .04, .04), ((0.3 * sx, 0.1, 1.95), .035, .03)]
        elif kind == "clap": arm = [((0.18 * sx, 0, sz), .05, .05), ((0.24 * sx, 0.16, 1.2), .04, .04), ((0.05 * sx, 0.32, 1.3), .035, .03)]
        elif kind == "scarf": arm = [((0.18 * sx, 0, sz), .05, .05), ((0.34 * sx, 0.04, 1.62), .04, .04), ((0.36 * sx, 0.06, 1.9), .035, .03)]
        elif kind == "headhands": arm = [((0.18 * sx, 0, sz), .05, .05), ((0.33 * sx, 0.04, 1.6), .04, .04), ((0.11 * sx, 0.0, 1.73), .035, .035)]
        elif kind == "folded": arm = [((0.18 * sx, 0, sz), .05, .05), ((0.22 * sx, 0.08, 1.15), .045, .045), ((-0.1 * sx, 0.14, 1.22 + 0.03 * sx), .04, .035)]
        else: arm = [((0.18 * sx, 0, sz), .05, .05), ((0.24 * sx, 0.02, 1.15), .04, .04), ((0.25 * sx, 0.06, 0.9), .035, .03)]
        V += arm; E += [(2, j), (j, j + 1), (j + 1, j + 2)]; HANDS.append(Vector(arm[2][0])); HI.append(j + 2)
    if kind == "scarf":                       # scarf stretched between the raised hands
        prev, k0 = HI; a, b = V[prev][0], V[k0][0]
        for t in (0.15, 0.32, 0.5, 0.68, 0.85, 0.96):    # open chain (the skin modifier wants a tree, not a loop)
            V.append(((a[0] + (b[0] - a[0]) * t, a[1] + 0.02, a[2] + (b[2] - a[2]) * t - 0.03), .055, .018)); E.append((prev, len(V) - 1)); prev = len(V) - 1
        SCARF = (min(a[2], b[2]) - 0.1)
    o = skin_build(name, V, E, 1)
    ca = o.data.color_attributes.new("mask", "FLOAT_COLOR", "POINT")
    for v in o.data.vertices:
        m = fan_mask(v.co, seated, kind == "cap")
        if kind == "cheer" and abs(v.co.x) > 0.15 and v.co.z > 1.45: m = (0, 1, 0)
        if not seated and kind not in ("cheer", "scarf", "headhands", "clap", "folded") and abs(v.co.x) > 0.2 and v.co.z < 1.2: m = (0, 1, 0)
        if kind in ("scarf", "headhands") and abs(v.co.x) > 0.2 and v.co.z > 1.2: m = (1, 0, 0)          # sleeves
        if kind == "scarf" and v.co.z > SCARF and abs(v.co.x) < 0.3: m = (1, 0, 0)                     # scarf (shirt colour)
        if kind in ("clap", "folded") and v.co.y > 0.06 and 1.0 < v.co.z < 1.4: m = (1, 0, 0)            # jacket sleeves
        for h in HANDS:
            if (v.co - h).length < 0.065: m = (0, 1, 0)
        ca.data[v.index].color = (*m, 1)
    return o
fan_coll = bpy.data.collections.new("fans")  # not linked to the scene: only used as an instance source
FAN_KINDS = ["seated", "stand", "cheer", "cap", "clap", "scarf", "headhands", "folded"]
for k, kind in enumerate(FAN_KINDS):
    o = fan_variant(f"fan{k}_{kind}", kind)
    for c in o.users_collection: c.objects.unlink(o)
    fan_coll.objects.link(o)

fanmat = bpy.data.materials.new("fanmat"); fanmat.use_nodes = True
nt = fanmat.node_tree; bsdf = nt.nodes["Principled BSDF"]; bsdf.inputs["Roughness"].default_value = 0.85
mk = nt.nodes.new("ShaderNodeVertexColor"); mk.layer_name = "mask"
sp = nt.nodes.new("ShaderNodeSeparateColor"); nt.links.new(mk.outputs["Color"], sp.inputs["Color"])
prev = None
for ch, attr in (("Red", "shirt"), ("Green", "skin"), ("Blue", "pants")):
    at = nt.nodes.new("ShaderNodeAttribute"); at.attribute_type = "INSTANCER"; at.attribute_name = attr
    mx = nt.nodes.new("ShaderNodeMix"); mx.data_type = "RGBA"
    nt.links.new(sp.outputs[ch], mx.inputs["Factor"])
    if prev: nt.links.new(prev, mx.inputs["A"])
    else:
        hr = nt.nodes.new("ShaderNodeAttribute"); hr.attribute_type = "INSTANCER"; hr.attribute_name = "hair"
        nt.links.new(hr.outputs["Color"], mx.inputs["A"])
    nt.links.new(at.outputs["Color"], mx.inputs["B"]); prev = mx.outputs["Result"]
nt.links.new(prev, bsdf.inputs["Base Color"])
for o in fan_coll.objects: o.data.materials.append(fanmat)

# seat model
seat_me = bpy.data.meshes.new("seat")
bm = bmesh.new()
for c, s in (((0, 0.02, 0.42), (0.44, 0.4, 0.05)), ((0, -0.18, 0.62), (0.44, 0.05, 0.38)), ((0, 0, 0.22), (0.06, 0.3, 0.4))):
    r = bmesh.ops.create_cube(bm, size=1)
    for v in r["verts"]: v.co = Vector((v.co.x * s[0] + c[0], v.co.y * s[1] + c[1], v.co.z * s[2] + c[2]))
bm.to_mesh(seat_me); bm.free()
seat_obj = bpy.data.objects.new("seat_proto", seat_me); fan_coll.objects.link(seat_obj)
seatmat = bpy.data.materials.new("seatmat"); seatmat.use_nodes = True
nt = seatmat.node_tree; at = nt.nodes.new("ShaderNodeAttribute"); at.attribute_type = "INSTANCER"; at.attribute_name = "seatcol"
nt.links.new(at.outputs["Color"], nt.nodes["Principled BSDF"].inputs["Base Color"]); nt.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.4
seat_me.materials.append(seatmat)
seat_coll = bpy.data.collections.new("seatc"); seat_coll.objects.link(seat_obj)

# geometry-nodes instancer, with a keyframable crowd "react" value
REACT_NODES, GOAL_NODES = [], []
def instancer(name, coll, animate):
    ng = bpy.data.node_groups.new(name, "GeometryNodeTree")
    ng.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    ng.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    N = ng.nodes; Lk = ng.links.new
    gi, go = N.new("NodeGroupInput"), N.new("NodeGroupOutput")
    def attr(nm, typ="FLOAT"):
        a = N.new("GeometryNodeInputNamedAttribute"); a.data_type = typ; a.inputs["Name"].default_value = nm; return a.outputs["Attribute"]
    def math(op, a, b):
        m = N.new("ShaderNodeMath"); m.operation = op
        for k, x in enumerate((a, b)):
            if isinstance(x, (int, float)): m.inputs[k].default_value = x
            else: Lk(x, m.inputs[k])
        return m.outputs[0]
    geo = gi.outputs["Geometry"]
    if animate:
        st = N.new("GeometryNodeInputSceneTime")
        rv = N.new("ShaderNodeValue"); rv.name = "react"; rv.outputs[0].default_value = 0.0; REACT_NODES.append((ng, rv))
        wave = math("SINE", math("ADD", math("MULTIPLY", st.outputs["Seconds"], attr("freq")), attr("phase")), 0)
        amp = math("MULTIPLY", attr("excite"), math("ADD", 0.01, math("MULTIPLY", rv.outputs[0], 0.1)))
        dz = math("MULTIPLY", math("MAXIMUM", wave, 0.0), amp)
        cx = N.new("ShaderNodeCombineXYZ"); Lk(dz, cx.inputs["Z"])
        spn = N.new("GeometryNodeSetPosition"); Lk(geo, spn.inputs["Geometry"]); Lk(cx.outputs[0], spn.inputs["Offset"]); geo = spn.outputs[0]
    ci = N.new("GeometryNodeCollectionInfo"); ci.inputs["Collection"].default_value = coll
    ci.inputs["Separate Children"].default_value = True; ci.inputs["Reset Children"].default_value = True
    ip = N.new("GeometryNodeInstanceOnPoints"); Lk(geo, ip.inputs["Points"]); Lk(ci.outputs[0], ip.inputs["Instance"])
    ip.inputs["Pick Instance"].default_value = True
    if animate:   # each fan swaps to its after-goal pose once the keyed "goal" value passes its own threshold
        gv = N.new("ShaderNodeValue"); gv.name = "goal"; gv.outputs[0].default_value = 0.0; GOAL_NODES.append((ng, gv))
        step = math("GREATER_THAN", gv.outputs[0], attr("thr"))
        idx = math("ADD", attr("var"), math("MULTIPLY", step, math("SUBTRACT", attr("gvar"), attr("var"))))
        Lk(idx, ip.inputs["Instance Index"])
    else: Lk(attr("var", "INT"), ip.inputs["Instance Index"])
    rc = N.new("ShaderNodeCombineXYZ"); Lk(attr("yaw"), rc.inputs["Z"])
    e2r = N.new("FunctionNodeEulerToRotation"); Lk(rc.outputs[0], e2r.inputs[0]); Lk(e2r.outputs[0], ip.inputs["Rotation"])
    Lk(attr("scale", "FLOAT_VECTOR"), ip.inputs["Scale"])
    Lk(ip.outputs[0], go.inputs[0])
    return ng
def point_cloud(name, pts, attrs, ng):
    me = bpy.data.meshes.new(name); me.from_pydata([p for p in pts], [], []); me.update()
    for an, (typ, vals) in attrs.items():
        a = me.attributes.new(an, typ, "POINT")
        flat = [c for v in vals for c in (v if isinstance(v, tuple) else (v,))]
        a.data.foreach_set({"FLOAT_COLOR": "color", "FLOAT_VECTOR": "vector"}.get(typ, "value"), flat)
    o = link(bpy.data.objects.new(name, me)); md = o.modifiers.new("inst", "NODES"); md.node_group = ng
    return o

SHIRT_HOME = [(0.04, 0.12, 0.6), (0.05, 0.15, 0.7), (0.9, 0.9, 0.92), (0.03, 0.08, 0.4)]
SHIRT_AWAY = [(0.7, 0.03, 0.03), (0.55, 0.02, 0.02), (0.05, 0.05, 0.05)]
SHIRT_MISC = [(0.03, 0.03, 0.035), (0.04, 0.05, 0.09), (0.12, 0.12, 0.13), (0.22, 0.22, 0.24), (0.05, 0.07, 0.16), (0.3, 0.26, 0.18),
              (0.1, 0.14, 0.08), (0.45, 0.06, 0.05), (0.5, 0.45, 0.36), (0.7, 0.7, 0.68), (0.18, 0.1, 0.06), (0.02, 0.12, 0.22)]
HAIRS = [(0.02, 0.015, 0.01)] * 4 + [(0.09, 0.05, 0.025)] * 3 + [(0.25, 0.15, 0.07), (0.45, 0.33, 0.15), (0.35, 0.33, 0.31), (0.6, 0.58, 0.55)]
SKINS = [(0.55, 0.36, 0.25), (0.33, 0.2, 0.13), (0.75, 0.55, 0.42), (0.2, 0.12, 0.08), (0.65, 0.45, 0.33), (0.8, 0.62, 0.5)]
FAN, SEAT = {k: [] for k in ("p", "shirt", "skin", "pants", "hair", "var", "gvar", "thr", "yaw", "phase", "freq", "excite", "scale")}, {k: [] for k in ("p", "seatcol", "var", "yaw", "scale")}

def add_seat_row(a0, a1, place, yaw, floor, away):
    a = a0 + 0.3
    while a < a1 - 0.3:
        if (a % 14.0) < 1.2: a += 0.5; continue            # stairway aisle
        x, y = place(a)
        SEAT["p"].append((x, y, floor)); SEAT["yaw"].append(yaw); SEAT["var"].append(0); SEAT["scale"].append(1.0)
        SEAT["seatcol"].append((0.6, 0.04, 0.04, 1) if away else (0.04, 0.1, 0.45, 1))
        if random.random() > 0.07:
            # before the goal: mostly standing/watching at a last-minute corner; a few clap, fold arms, hold scarves
            r = random.random(); var = 0 if r < 0.3 else 1 if r < 0.62 else 4 if r < 0.72 else 7 if r < 0.82 else 3 if r < 0.9 else 5 if r < 0.95 else 2
            pool = SHIRT_AWAY if away else SHIRT_HOME
            kit = random.random() < 0.42 or var == 5
            sh = random.choice(pool if kit else SHIRT_MISC)
            sh = tuple(min(1, c * random.uniform(0.8, 1.15)) for c in sh)
            j = random.uniform(-0.06, 0.06)
            sk = random.choice(SKINS)
            hair = sk if random.random() < 0.08 else random.choice(HAIRS)          # some bald heads
            # after the goal (a keyed "goal" value): the scoring side's end goes up, the other end holds its head or sits still
            if away: g = 2 if random.random() < 0.6 else 5 if random.random() < 0.4 else var
            else: g = 6 if random.random() < 0.45 else 7 if random.random() < 0.3 else var
            FAN["p"].append((x + j, y + j, floor)); FAN["var"].append(var); FAN["gvar"].append(g); FAN["thr"].append(random.uniform(0.02, 0.9))
            FAN["yaw"].append(yaw + random.uniform(-0.3, 0.3)); FAN["shirt"].append((*sh, 1)); FAN["hair"].append((*hair, 1))
            FAN["skin"].append((*sk, 1)); FAN["pants"].append((*random.choice([(0.03, 0.03, 0.04), (0.06, 0.08, 0.14), (0.12, 0.1, 0.08), (0.2, 0.2, 0.22), (0.04, 0.06, 0.12)]), 1))
            FAN["phase"].append(random.uniform(0, 6.28)); FAN["freq"].append(random.uniform(9, 14))
            FAN["excite"].append(1.0 if away else 0.15); hs = random.uniform(0.9, 1.08)
            FAN["scale"].append((hs * random.uniform(0.88, 1.22), hs * random.uniform(0.9, 1.15), hs))   # different builds
        a += 0.55

# stand layout (distance d behind the touch/goal line, floor height z)
LOWER = [(7.0 + r * 0.85, 0.9 + r * 0.42) for r in range(18)]
UPPER = [(20.5 + r * 0.85, 11.2 + r * 0.55) for r in range(15)]
ROOF_Z = 11.2 + 15 * 0.55 + 4.2
def stand(name, along_x, sign, line, a0, a1, away=False):
    # place(a, d) -> world xy. along_x: stand runs along x (an end stand); sign: outward direction
    if along_x: place = lambda a, d: (a, line + sign * d)
    else: place = lambda a, d: (line + sign * d, a)
    face = Vector((0, -sign)) if along_x else Vector((-sign, 0))
    yaw = math.atan2(-face.x, face.y)
    mid, ln = (a0 + a1) / 2, a1 - a0
    def blk(nm, d0, d1, z0, z1, m):
        (cx, cy) = place(mid, (d0 + d1) / 2); dd = abs(d1 - d0)
        box(nm, (cx, cy, (z0 + z1) / 2), (ln, dd, z1 - z0) if along_x else (dd, ln, z1 - z0), m)
    blk(f"{name}_wall", 6.3, 7.0, 0, 0.9, wallblue)
    for k, (d, z) in enumerate(LOWER):
        blk(f"{name}_l{k}", d, d + 0.85, 0 if k == 0 else z - 0.8, z, concrete)
        add_seat_row(a0, a1, lambda a, d=d: place(a, d + 0.45), yaw, z, away)
    blk(f"{name}_conc", LOWER[-1][0] + 0.85, UPPER[0][0] + 2, 0, LOWER[-1][1] + 0.1, concrete)       # concourse level
    blk(f"{name}_fascia", UPPER[0][0] - 0.25, UPPER[0][0], UPPER[0][1] - 1.6, UPPER[0][1] + 0.9, dark)  # upper tier front
    # ribbon LED board on the upper tier fascia
    d0 = UPPER[0][0] - 0.27; zb, zt = UPPER[0][1] - 1.4, UPPER[0][1] - 0.4
    p0, p1 = place(a0, d0), place(a1, d0); rep = ln / 24
    if (along_x and sign < 0) or (not along_x and sign > 0): p0, p1 = p1, p0   # keep text readable from the pitch
    quad_uv(f"{name}_ribbon", [(*p0, zb), (*p1, zb), (*p1, zt), (*p0, zt)], [(0, 0), (rep, 0), (rep, 1), (0, 1)], RIBBON)
    for k, (d, z) in enumerate(UPPER):
        blk(f"{name}_u{k}", d, d + 0.85, z - 1.4, z, concrete)
        add_seat_row(a0, a1, lambda a, d=d: place(a, d + 0.45), yaw, z, away)
    dl = UPPER[-1][0] + 0.85
    blk(f"{name}_back", dl, dl + 0.6, 0, ROOF_Z, concrete)
    # roof: slab, steel rafters, floodlight strip on the front edge
    blk(f"{name}_roof", 12.0, dl + 0.6, ROOF_Z, ROOF_Z + 0.35, roof)
    blk(f"{name}_edge", 11.6, 12.0, ROOF_Z - 0.9, ROOF_Z + 0.4, steel)
    blk(f"{name}_lights", 11.55, 11.62, ROOF_Z - 0.75, ROOF_Z - 0.55, lamp)
    a = a0 + 3
    while a < a1:
        x, y = place(a, (12 + dl) / 2); w = dl - 12
        box(f"{name}_rafter", (x, y, ROOF_Z - 0.45), (0.35, w, 0.9) if along_x else (w, 0.35, 0.9), steel)
        a += 8
SPAN = 6.5
RIBBON = img_mat("ribbon", os.path.join(HERE, "tex", "ribbon.png"), 1.2, True)
stand("west", False, -1, 0.0, -SPAN, L + SPAN); stand("east", False, 1, W, -SPAN, L + SPAN)
stand("south", True, -1, 0.0, -SPAN, W + SPAN); stand("north", True, 1, L, -SPAN, W + SPAN, away=True)
for cx in (-SPAN - 18, W + SPAN + 18):        # corner buildings with glass fronts
    for cy in (-SPAN - 18, L + SPAN + 18):
        box("corner", (cx, cy, ROOF_Z / 2), (36, 36, ROOF_Z), concrete)
        box("corner_glass", (cx, cy, ROOF_Z * 0.62), (36.3, 36.3, 4), glass)

fan_ng = instancer("fan_inst", fan_coll, True)
# only the 4 fan models go in the fan collection; the seat lives in its own collection
fan_coll.objects.unlink(seat_obj)
seat_ng = instancer("seat_inst", seat_coll, False)
point_cloud("crowd", FAN["p"], {"shirt": ("FLOAT_COLOR", FAN["shirt"]), "skin": ("FLOAT_COLOR", FAN["skin"]), "pants": ("FLOAT_COLOR", FAN["pants"]),
            "hair": ("FLOAT_COLOR", FAN["hair"]), "gvar": ("INT", FAN["gvar"]), "thr": ("FLOAT", FAN["thr"]),
            "var": ("INT", FAN["var"]), "yaw": ("FLOAT", FAN["yaw"]), "phase": ("FLOAT", FAN["phase"]), "freq": ("FLOAT", FAN["freq"]),
            "excite": ("FLOAT", FAN["excite"]), "scale": ("FLOAT_VECTOR", FAN["scale"])}, fan_ng)
point_cloud("seats", SEAT["p"], {"seatcol": ("FLOAT_COLOR", SEAT["seatcol"]), "var": ("INT", SEAT["var"]), "yaw": ("FLOAT", SEAT["yaw"]),
            "scale": ("FLOAT", SEAT["scale"])}, seat_ng)
print("fans", len(FAN["p"]), "seats", len(SEAT["p"]))

# LED advertising boards (fictional sponsors), angled slightly back, with a dark frame
ADS_M = img_mat("ads", os.path.join(HERE, "tex", "ads.png"), 1.6)
NADS = 6; k = 0
def board(p0, p1, back):
    global k
    row = k % NADS; v0, v1 = 1 - (row + 1) / NADS, 1 - row / NADS; k += 1
    bx, by = back
    quad_uv("ad", [(*p0, 0.05), (*p1, 0.05), (p1[0] + bx * 0.12, p1[1] + by * 0.12, 0.95), (p0[0] + bx * 0.12, p0[1] + by * 0.12, 0.95)],
            [(0, v0), (1, v0), (1, v1), (0, v1)], ADS_M)
for y in range(-2, int(L) + 2, 8):
    board((-2.6, y), (-2.6, y + 8), (-1, 0)); board((W + 2.6, y + 8), (W + 2.6, y), (1, 0))
for x in range(-2, int(W) + 2, 8):
    board((x + 8, -3.0), (x, -3.0), (0, -1)); board((x, L + 3.0), (x + 8, L + 3.0), (0, 1))
# big screen above the north stand
SCR = img_mat("screen", os.path.join(HERE, "tex", "screen.png"), 2.2)
sx, sy, sz, sw, sh = W / 2, L + 12.0, ROOF_Z - 2.2, 14.0, 5.6
box("screen_frame", (sx, sy + 0.25, sz), (sw + 0.6, 0.4, sh + 0.6), dark)
quad_uv("screen", [(sx + sw / 2, sy, sz - sh / 2), (sx - sw / 2, sy, sz - sh / 2), (sx - sw / 2, sy, sz + sh / 2), (sx + sw / 2, sy, sz + sh / 2)],
        [(0, 0), (1, 0), (1, 1), (0, 1)], SCR)

# ---------------------------------------------------------------- world + light
world = bpy.data.worlds.new("w"); scn.world = world; world.use_nodes = True
import os
wn = world.node_tree; bg = wn.nodes["Background"]; out_w = wn.nodes["World Output"]
HDR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "stadium_01_4k.hdr")
# lighting from a real stadium HDRI; what the camera sees above the roofs is a clean physical sky
env = wn.nodes.new("ShaderNodeTexEnvironment")
if os.path.exists(HDR): env.image = bpy.data.images.load(HDR)
sky = wn.nodes.new("ShaderNodeTexSky"); sky.sky_type = "NISHITA"
sky.sun_elevation = math.radians(38); sky.sun_rotation = math.radians(200); sky.sun_disc = False
bg2 = wn.nodes.new("ShaderNodeBackground"); bg2.inputs["Strength"].default_value = 0.4
wn.links.new(sky.outputs["Color"], bg2.inputs["Color"])
wn.links.new(env.outputs["Color"], bg.inputs["Color"]); bg.inputs["Strength"].default_value = 0.55
lp = wn.nodes.new("ShaderNodeLightPath"); mixw = wn.nodes.new("ShaderNodeMixShader")
wn.links.new(lp.outputs["Is Camera Ray"], mixw.inputs["Fac"])
wn.links.new(bg.outputs["Background"], mixw.inputs[1]); wn.links.new(bg2.outputs["Background"], mixw.inputs[2])
wn.links.new(mixw.outputs["Shader"], out_w.inputs["Surface"])
sun = bpy.data.lights.new("sun", "SUN"); sun.energy = 3.2; sun.angle = math.radians(2)
so = link(bpy.data.objects.new("sun", sun)); so.rotation_euler = Euler((math.radians(45), math.radians(15), math.radians(35)))

# ---------------------------------------------------------------- animation helpers
T = lambda f: (f - 1) / FPS
def interp(keys, t):
    """keys: list of (time, (x,y)) -> smoothstep-blended position"""
    if t <= keys[0][0]: return Vector(keys[0][1])
    for (t0, p0), (t1, p1) in zip(keys, keys[1:]):
        if t <= t1:
            u = (t - t0) / (t1 - t0)
            return Vector(p0).lerp(Vector(p1), u)
    return Vector(keys[-1][1])
def smooth_path(keys, frames, win=9):
    raw = [interp(keys, T(f)) for f in frames]
    out = []
    for i in range(len(raw)):
        a, b = max(0, i - win), min(len(raw), i + win + 1)
        s = Vector((0, 0));
        for v in raw[a:b]: s += v
        out.append(s / (b - a))
    return out
def curve(keys, t):  # scalar keys
    if t <= keys[0][0]: return keys[0][1]
    for (t0, v0), (t1, v1) in zip(keys, keys[1:]):
        if t <= t1:
            u = (t - t0) / (t1 - t0); u = u * u * (3 - 2 * u); return v0 + (v1 - v0) * u
    return keys[-1][1]

# ---------------------------------------------------------------- players
skin = [mat(f"skin{i}", c, 0.5) for i, c in enumerate([(0.55, 0.36, 0.25), (0.33, 0.2, 0.13), (0.75, 0.55, 0.42), (0.2, 0.12, 0.08)])]
hair = mat("hair", (0.03, 0.02, 0.02), 0.8)
kits = {
    "blue": (mat("blue_shirt", (0.05, 0.15, 0.7), 0.6), mat("blue_shorts", (0.95, 0.95, 0.95), 0.6), mat("blue_socks", (0.05, 0.15, 0.7), 0.6)),
    "red": (mat("red_shirt", (0.75, 0.04, 0.04), 0.6), mat("red_shorts", (0.08, 0.08, 0.08), 0.6), mat("red_socks", (0.75, 0.04, 0.04), 0.6)),
    "gk": (mat("gk_shirt", (0.9, 0.85, 0.05), 0.6), mat("gk_shorts", (0.1, 0.1, 0.1), 0.6), mat("gk_socks", (0.9, 0.85, 0.05), 0.6)),
}
boot = mat("boot", (0.02, 0.02, 0.02), 0.3)

def part(parent, name, loc, size, material, shape="box"):
    if shape == "sphere":
        bpy.ops.mesh.primitive_uv_sphere_add(radius=1, location=loc, segments=16, ring_count=10)
        o = bpy.context.object; o.scale = size
        bpy.ops.object.shade_smooth()
    elif shape == "cyl":
        bpy.ops.mesh.primitive_cylinder_add(radius=1, depth=1, location=loc, vertices=10)
        o = bpy.context.object; o.scale = size
        bpy.ops.object.shade_smooth()
    elif shape == "rbox":  # rounded box
        o = box(name, loc, size, material)
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        bv = o.modifiers.new("bev", "BEVEL"); bv.width = min(size) * 0.35; bv.segments = 4
        bpy.ops.object.shade_smooth(); o.parent = parent; return o
    else:
        o = box(name, loc, size, material); o.parent = parent; return o
    o.name = name; o.data.materials.append(material); o.parent = parent; return o

def limb(root, name, pivot, length, radius, material, foot=None, upper_mat=None):
    """two-segment limb: returns (upper pivot, lower pivot)"""
    piv = link(bpy.data.objects.new(name + "_pivot", None)); piv.parent = root; piv.location = pivot
    h = length / 2
    part(piv, name + "_up", (0, 0, -h / 2), (radius * 1.15, radius * 1.15, h), upper_mat or material, "cyl")
    part(piv, name + "_j", (0, 0, -h), (radius, radius, radius), upper_mat or material, "sphere")
    low = link(bpy.data.objects.new(name + "_low", None)); low.parent = piv; low.location = (0, 0, -h)
    part(low, name + "_lo", (0, 0, -h / 2), (radius * 0.95, radius * 0.95, h), material, "cyl")
    if foot: part(low, name + "_foot", (0, 0.05, -h - 0.02), (0.055, 0.12, 0.045), foot, "sphere")
    else: part(low, name + "_hand", (0, 0, -h - 0.03), (0.04, 0.035, 0.05), material, "sphere")
    return piv, low

# ---- one smooth, skinned body (skin modifier + subdivision) driven by an armature
BONES = [  # name, head, tail, parent
    ("hips", (0, 0, 0.9), (0, 0, 1.05), None), ("spine", (0, 0, 1.05), (0, 0, 1.32), "hips"),
    ("chest", (0, 0, 1.32), (0, 0, 1.5), "spine"), ("neck", (0, 0, 1.5), (0, 0, 1.6), "chest"),
    ("head", (0, 0, 1.6), (0, 0, 1.84), "neck")]
for sd, sx in (("L", -1), ("R", 1)):
    BONES += [(f"thigh.{sd}", (0.1 * sx, 0, 0.9), (0.1 * sx, 0.012, 0.5), "hips"),
              (f"shin.{sd}", (0.1 * sx, 0.012, 0.5), (0.1 * sx, 0, 0.09), f"thigh.{sd}"),
              (f"foot.{sd}", (0.1 * sx, 0, 0.09), (0.1 * sx, 0.16, 0.035), f"shin.{sd}"),
              (f"upperarm.{sd}", (0.19 * sx, 0, 1.45), (0.3 * sx, 0, 1.2), "chest"),
              (f"forearm.{sd}", (0.3 * sx, 0, 1.2), (0.4 * sx, 0.01, 0.97), f"upperarm.{sd}"),
              (f"hand.{sd}", (0.4 * sx, 0.01, 0.97), (0.43 * sx, 0.01, 0.86), f"forearm.{sd}")]

def build_body_template():
    # skeleton for the skin modifier: (pos, radius_x, radius_y)
    V = [((0, 0, 0.9), .15, .11), ((0, 0, 1.15), .135, .1), ((0, 0, 1.38), .175, .115), ((0, 0, 1.52), .062, .062),
         ((0, 0.005, 1.6), .058, .06), ((0, 0.012, 1.7), .104, .115), ((0, 0.005, 1.79), .092, .1)]
    E = [(0, 1), (1, 2), (2, 3), (3, 4), (4, 5), (5, 6)]
    for sx in (-1, 1):
        i = len(V)
        V += [((0.1 * sx, 0, 0.86), .088, .088), ((0.1 * sx, 0.012, 0.5), .056, .058), ((0.1 * sx, 0, 0.1), .038, .04),
              ((0.1 * sx, 0.17, 0.04), .042, .04)]
        E += [(0, i), (i, i + 1), (i + 1, i + 2), (i + 2, i + 3)]
        j = len(V)
        V += [((0.185 * sx, 0, 1.45), .058, .058), ((0.3 * sx, 0, 1.2), .042, .042), ((0.4 * sx, 0.01, 0.97), .032, .03),
              ((0.43 * sx, 0.01, 0.86), .036, .022)]
        E += [(2, j), (j, j + 1), (j + 1, j + 2), (j + 2, j + 3)]
    me = bpy.data.meshes.new("body"); me.from_pydata([v[0] for v in V], E, []); me.update()
    o = link(bpy.data.objects.new("body_tmpl", me))
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    sk = o.modifiers.new("skin", "SKIN"); sk.branch_smoothing = 0.6
    for k, v in enumerate(V):
        me.skin_vertices[0].data[k].radius = (v[1], v[2])
        me.skin_vertices[0].data[k].use_root = (k == 0)
    sub = o.modifiers.new("sub", "SUBSURF"); sub.levels = 3
    bpy.ops.object.modifier_apply(modifier="skin"); bpy.ops.object.modifier_apply(modifier="sub")
    bpy.ops.object.shade_smooth()
    me = o.data
    # material slots: 0 shirt 1 shorts 2 skin 3 socks 4 boot 5 hair
    for _ in range(6): me.materials.append(None)
    for poly in me.polygons:
        c = poly.center; ax = abs(c.x)
        if c.z > 1.6: m = 5 if (c.z > 1.76 or (c.y < -0.02 and c.z > 1.66)) else 2
        elif c.z > 1.52: m = 2
        elif ax > 0.205 and c.z < 1.47: m = 0 if c.z > 1.31 else 2          # sleeve / bare arm
        elif c.z > 0.97: m = 0
        elif c.z > 0.66: m = 1
        elif c.z > 0.42: m = 2
        elif c.z > 0.115: m = 3
        else: m = 4
        poly.material_index = m
    # weights: nearest bone segments, sharp falloff, never across the body's midline
    segs = [(n, Vector(h), Vector(t)) for n, h, t, _ in BONES]
    groups = {n: o.vertex_groups.new(name=n) for n, _, _, _ in BONES}
    for v in me.vertices:
        p = v.co; ds = []
        for n, h, t in segs:
            if (n.endswith(".L") and p.x > 0.03) or (n.endswith(".R") and p.x < -0.03): continue
            ab = t - h; u = max(0, min(1, (p - h).dot(ab) / ab.length_squared))
            ds.append(((p - (h + ab * u)).length + 1e-4, n))
        ds.sort(); top = ds[:2]
        ws = [(1 / d) ** 8 for d, _ in top]; tot = sum(ws)
        for (d, n), w in zip(top, ws): groups[n].add([v.index], w / tot, "REPLACE")
    o.hide_render = True; o.hide_viewport = True
    ad = bpy.data.armatures.new("rig")
    ao = link(bpy.data.objects.new("rig_tmpl", ad)); bpy.context.view_layer.objects.active = ao
    bpy.ops.object.mode_set(mode="EDIT")
    for n, h, t, par in BONES:
        eb = ad.edit_bones.new(n); eb.head, eb.tail = h, t
        eb.align_roll(Vector((0, 1, 0)))   # bone Z -> world forward, so local X is the swing axis
        if par: eb.parent = ad.edit_bones[par]; eb.use_connect = False
    bpy.ops.object.mode_set(mode="OBJECT")
    ao.hide_render = True; ao.hide_viewport = True
    return o, ad

tick('before body'); BODY_TMPL, RIG = build_body_template(); tick(f'body {len(BODY_TMPL.data.vertices)} verts')

def make_player(name, team, skin_i):
    shirt, shorts, socks = kits[team]
    root = link(bpy.data.objects.new(name, None))
    body = link(bpy.data.objects.new(name + "_body", None)); body.parent = root  # fall/lean pivot at feet
    rig = link(bpy.data.objects.new(name + "_rig", RIG)); rig.parent = body
    mesh = link(bpy.data.objects.new(name + "_mesh", BODY_TMPL.data)); mesh.parent = rig
    md = mesh.modifiers.new("arm", "ARMATURE"); md.object = rig
    for i, m in enumerate([shirt, shorts, skin[skin_i], socks, boot, hair]):
        mesh.material_slots[i].link = "OBJECT"; mesh.material_slots[i].material = m
    bpy.context.view_layer.update()
    for pb in rig.pose.bones: pb.rotation_mode = "XYZ"
    pb = rig.pose.bones
    legs = [(pb["thigh.L"], pb["shin.L"]), (pb["thigh.R"], pb["shin.R"])]
    arms = [(pb["upperarm.L"], pb["forearm.L"]), (pb["upperarm.R"], pb["forearm.R"])]
    return root, body, legs, arms, pb

ball_mat = bpy.data.materials.new("ball"); ball_mat.use_nodes = True
bn = ball_mat.node_tree; bv = bn.nodes.new("ShaderNodeTexVoronoi"); bv.inputs["Scale"].default_value = 4
br = bn.nodes.new("ShaderNodeValToRGB"); br.color_ramp.elements[0].position = 0.38; br.color_ramp.elements[0].color = (0.02, 0.02, 0.02, 1)
br.color_ramp.elements[1].position = 0.42; br.color_ramp.elements[1].color = (0.95, 0.95, 0.95, 1)
bn.links.new(bv.outputs["Distance"], br.inputs["Fac"]); bn.links.new(br.outputs["Color"], bn.nodes["Principled BSDF"].inputs["Base Color"])
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.11, segments=24, ring_count=16); ball = bpy.context.object; ball.name = "ball"
ball.data.materials.append(ball_mat); bpy.ops.object.shade_smooth()

# ---- choreography (seconds, pitch metres). Blue attacks +y.
P = {
    "B1": ("blue", 0, [(0, (34.3, 54.2)), (2, (36.2, 59.6)), (4, (37.5, 64)), (8, (39, 67)), (12, (40, 68))]),
    "B2": ("blue", 1, [(0, (48, 58)), (3, (46, 65.4)), (5, (44.2, 71.4)), (5.6, (44, 72.3)), (12, (44, 72.3))]),
    "B3": ("blue", 2, [(0, (24, 62)), (6, (28, 74)), (12, (32, 73))]),
    "B4": ("blue", 3, [(0, (53, 50)), (6, (56, 64)), (12, (52, 68))]),
    "R1": ("red", 2, [(0, (40, 84)), (4, (40.5, 77)), (5.1, (42.8, 74.2)), (5.6, (43.6, 73.4)), (7.5, (43.8, 73.6)), (12, (43.9, 73.8))]),
    "R2": ("red", 0, [(0, (30, 82)), (6, (33, 78)), (12, (38, 75))]),
    "R3": ("red", 3, [(0, (56, 80)), (6, (51, 77)), (12, (47, 76))]),
    "R4": ("red", 1, [(0, (22, 86)), (12, (26, 82))]),
    "GK": ("gk", 1, [(0, (34, 101)), (6, (35, 100)), (12, (34.5, 100.5))]),
}
ball_keys = [(0, (34.4, 54.9)), (2, (36.3, 60.3)), (3, (46.0, 66.1)), (5.0, (44.3, 72.1)), (5.3, (44.6, 72.6)), (6.4, (49.5, 76.3)), (8, (50.6, 77.2)), (12, (50.6, 77.2))]
# lean keys (deg): + falls forward, - leans back (slide)
lean = {"B2": [(0, 0), (5.45, 0), (6.1, 82), (12, 82)],
        "R1": [(0, 0), (4.9, 0), (5.2, -62), (6.4, -62), (7.4, 0), (12, 0)]}

frames = list(range(1, FEND + 1))
bpath = smooth_path(ball_keys, frames, 3 * FPS // 30)

def ease_fall(t, t0, t1, ang):
    """body pitch for a fall: stumble, gravity-accelerated drop, small bounce, settle"""
    if t < t0: return 0.0
    if t < t0 + 0.18: return 12 * (t - t0) / 0.18               # stumble forward
    u = (t - t0 - 0.18) / (t1 - t0 - 0.18)
    if u < 1: return 12 + (ang - 12) * u * u                     # accelerating drop
    d = t - t1
    return ang - 6 * math.exp(-d * 7) * abs(math.sin(d * 14))    # bounce + settle

def angdiff(a, b): return (a - b + math.pi) % (2 * math.pi) - math.pi

for name, (team, sk, keys) in P.items():
    tick('player ' + name)
    root, body, legs, arms, pbs = make_player(name, team, sk)
    root.scale = (random.uniform(0.95, 1.05),) * 3          # players aren't all the same height
    breath = random.uniform(0, 6.28)
    path = smooth_path(keys, frames, 6 * FPS // 30)
    ph, prev, heading, spd_s = random.uniform(0, 6.28), path[0], None, 0.0
    for i, f in enumerate(frames):
        t = T(f); p = path[i]; v = p - prev; step = v.length; prev = p
        spd_s += (step * FPS - spd_s) * KF(0.25); speed = spd_s
        # facing: direction of travel when moving, otherwise the ball; turn smoothly
        if speed > 0.8: want = math.atan2(-v.x, v.y)
        else:
            d = bpath[i] - p; want = math.atan2(-d.x, d.y)
        if name == "B2" and t > 5.45: want = heading
        heading = want if heading is None else heading + angdiff(want, heading) * KF(0.18 if speed > 0.8 else 0.07)
        # stride: one full cycle (two steps) covers more ground the faster they run
        cyc = 1.5 + 0.38 * speed
        ph += step / cyc * 2 * math.pi
        amp = min(1.0, speed / 6.0)
        bounce = 0.045 * amp * abs(math.cos(ph)) if speed > 0.8 else 0.006 * math.sin(t * 2.1 + i * 0)
        root.location = (p.x, p.y, bounce); root.rotation_euler = (0, 0, heading)
        root.keyframe_insert("location", frame=f); root.keyframe_insert("rotation_euler", frame=f)
        fwd = min(12, speed * 1.6)                                   # lean into the run
        if name == "B2": ln = max(fwd if t < 5.45 else 0, ease_fall(t, 5.45, 6.05, 84))
        else: ln = curve(lean.get(name, [(0, 0)]), t) + (fwd if name != "R1" or not 4.9 < t < 7.4 else 0)
        body.rotation_euler = (-math.radians(ln), math.radians(2.5 * amp * math.sin(ph)), 0)
        body.keyframe_insert("rotation_euler", frame=f)
        la = amp * 0.85; sw = math.sin(ph) * la
        legs[0][0].rotation_euler = (sw + 0.1 * amp, 0, 0); legs[1][0].rotation_euler = (-sw + 0.1 * amp, 0, 0)
        legs[0][1].rotation_euler = (-(0.12 + amp * 1.7 * max(0, math.sin(ph - 1.0)) ** 1.5), 0, 0)
        legs[1][1].rotation_euler = (-(0.12 + amp * 1.7 * max(0, math.sin(ph + math.pi - 1.0)) ** 1.5), 0, 0)
        arms[0][0].rotation_euler = (-sw * 0.8, 0, -0.12); arms[1][0].rotation_euler = (sw * 0.8, 0, 0.12)
        el = 0.25 + amp * 1.25
        arms[0][1].rotation_euler = (el, 0, 0); arms[1][1].rotation_euler = (el, 0, 0)
        if name == "R1":
            if 4.9 < t < 6.6:  # slide: lead leg straight, trailing leg tucked, arm back for balance
                legs[0][0].rotation_euler = (1.35, 0, 0); legs[0][1].rotation_euler = (0, 0, 0)
                legs[1][0].rotation_euler = (0.6, 0, 0); legs[1][1].rotation_euler = (-1.4, 0, 0)
                arms[0][0].rotation_euler = (-0.9, 0, -0.5); arms[1][0].rotation_euler = (0.3, 0, 0.9)
            elif 7.4 < t < 9.6:  # gets up, arms raised in protest
                u = min(1, (t - 7.4) / 0.35) * min(1, (9.6 - t) / 0.4)
                for k, side in ((0, -1), (1, 1)):
                    arms[k][0].rotation_euler = (2.6 * u, 0, side * 0.35 * u); arms[k][1].rotation_euler = (0.3, 0, 0)
        if name == "B2" and t > 5.45:
            u = min(1, (t - 5.45) / 0.5)
            arms[0][0].rotation_euler = (2.4 * u, 0, -0.3); arms[1][0].rotation_euler = (2.2 * u, 0, 0.3)   # arms out to break fall
            arms[0][1].rotation_euler = (0.3, 0, 0); arms[1][1].rotation_euler = (0.3, 0, 0)
            legs[0][0].rotation_euler = (0.2 * u, 0, 0); legs[1][0].rotation_euler = (-0.1 * u, 0, 0)
            legs[0][1].rotation_euler = (-0.2, 0, 0); legs[1][1].rotation_euler = (-0.3, 0, 0)
            if t > 6.6:  # lying: clutching the right leg, rolling about a little
                w = min(1, (t - 6.6) / 0.6)
                legs[1][0].rotation_euler = (1.2 * w, 0, 0); legs[1][1].rotation_euler = (-(0.3 + 1.6 * w + 0.15 * math.sin(t * 3)), 0, 0)
                arms[1][0].rotation_euler = (2.2 - 1.0 * w, 0, 0.3 + 0.3 * w)
                body.rotation_euler = (-math.radians(ln), math.radians(18 * w + 8 * w * math.sin(t * 2.2)), 0)
                body.keyframe_insert("rotation_euler", frame=f)
        # upper body: shoulders counter-rotate against the hips, breathing, head follows the ball
        down = name == "B2" and t > 5.45
        pbs["hips"].rotation_euler = (0, 0.12 * sw, 0)
        pbs["chest"].rotation_euler = (0.03 * math.sin(t * 1.6 + breath) * (1 - amp), -0.22 * sw, 0)
        bd = bpath[i] - p; look = angdiff(math.atan2(-bd.x, bd.y), heading)
        look = 0.0 if down else max(-1.0, min(1.0, look))
        hs = look if f == 1 else hs + (look - hs) * KF(0.15)
        pbs["neck"].rotation_euler = (0, 0.4 * hs, 0); pbs["head"].rotation_euler = (-0.08, 0.6 * hs, 0)
        for pr in legs + arms + [(pbs["hips"], pbs["chest"], pbs["neck"], pbs["head"])]:
            for o in pr: o.keyframe_insert("rotation_euler", frame=f)

ball.rotation_mode = "QUATERNION"
from mathutils import Quaternion
q = Quaternion()
for i, f in enumerate(frames):
    t = T(f); h = 0.11
    if 2.0 < t < 3.0: h += 0.9 * math.sin(math.pi * (t - 2.0))       # lofted pass
    if 5.3 < t < 6.4:                                                  # breaks loose: decaying bounces
        u = t - 5.3; h += 0.55 * math.exp(-u * 2.2) * abs(math.sin(math.pi * u / 0.38))
    if i:
        d = bpath[i] - bpath[i - 1]
        if d.length > 1e-5:
            axis = Vector((d.y, -d.x, 0)).normalized()
            q = Quaternion(axis, -d.length / 0.11) @ q
    ball.location = (bpath[i].x, bpath[i].y, h); ball.rotation_quaternion = q
    ball.keyframe_insert("location", frame=f); ball.keyframe_insert("rotation_quaternion", frame=f)

# ---------------------------------------------------------------- referee camera
cam_d = bpy.data.cameras.new("refcam"); cam_d.lens = 16; cam_d.sensor_width = 36
cam = link(bpy.data.objects.new("refcam", cam_d)); scn.camera = cam
ref_keys = [(0, (27, 46)), (5, (33.5, 61)), (6.2, (36, 64)), (7.0, (37.5, 65.5)), (9.0, (40.6, 68.6)), (10.0, (41.3, 69.6)), (12, (41.5, 70))]
rpath = smooth_path(ref_keys, frames, 10 * FPS // 30)
dist, prev = 0.0, rpath[0]
yaw_s = None
for i, f in enumerate(frames):
    t = T(f); p = rpath[i]; step = (p - prev).length; dist += step; prev = p
    speed = step * FPS
    tgt = ball.matrix_world.translation if False else None
    look = bpath[i] if t < 6.2 else Vector((43.8, 73.6))  # ball, then the foul
    d = Vector((look.x - p.x, look.y - p.y))
    yaw = math.atan2(-d.x, d.y)
    yaw_s = yaw if yaw_s is None else yaw_s + (yaw - yaw_s) * KF(0.07)
    bob = min(1, speed / 4) * 0.012 * math.sin(dist / 1.1 * 2 * math.pi)
    sway = min(1, speed / 4) * 0.004 * math.sin(dist / 2.2 * 2 * math.pi)
    shake = 0.0
    if 6.0 < t < 6.6: shake = 0.0025 * math.sin(t * 38) * math.sin(math.pi * (t - 6.0) / 0.6)
    cam.location = (p.x, p.y, 1.74 + bob)
    cam.rotation_euler = (math.radians(84) + bob * 0.25 + shake, sway + shake, yaw_s)
    cam.keyframe_insert("location", frame=f); cam.keyframe_insert("rotation_euler", frame=f)

# ---- ref arm: whistle (right) then yellow card (left), parented to camera
black = mat("ref_kit", (0.02, 0.02, 0.02), 0.6); rskin = skin[0]
yellow = mat("card", (1.0, 0.85, 0.0), 0.4, 0.3); whistle_m = mat("whistle", (0.6, 0.6, 0.62), 0.2)
def ref_arm(name, side):
    root = link(bpy.data.objects.new(name, None)); root.parent = cam
    sl = part(root, name + "_sleeve", (0, 0, -0.18), (0.045, 0.045, 0.36), black, "cyl")
    hand = part(root, name + "_hand", (0, 0, -0.405), (0.042, 0.034, 0.05), rskin, "sphere")
    for k in range(4):  # curled fingers / knuckles
        part(root, name + f"_k{k}", (-0.027 + k * 0.018, 0.006, -0.447), (0.0125, 0.017, 0.014), rskin, "sphere")
    part(root, name + "_thumb", (0.03 * side, 0.024, -0.43), (0.012, 0.012, 0.026), rskin, "sphere")
    part(root, name + "_cuff", (0, 0, -0.36), (0.047, 0.047, 0.02), black, "cyl")
    return root
arm_w = ref_arm("whistle_arm", 1)
part(arm_w, "whistle", (0, 0.03, -0.45), (0.02, 0.015, 0.035), whistle_m, "box")
arm_c = ref_arm("card_arm", -1)
card = part(arm_c, "card", (0, 0.0, -0.5), (0.07, 0.1, 0.005), yellow, "box"); card.rotation_euler = (math.radians(-50), 0, 0)
# camera space: -z forward, +y up, +x right. Arm root at shoulder below/aside view.
def arm_pose(o, t, keys_x, keys_y, keys_z, keys_rx):
    o.location = (curve(keys_x, t), curve(keys_y, t), curve(keys_z, t))
    o.rotation_euler = (curve(keys_rx, t), 0, 0)
for f in frames:
    t = T(f)
    arm_pose(arm_w, t, [(0, 0.24)], [(0, -0.75), (5.8, -0.75), (6.05, -0.42), (6.9, -0.42), (7.3, -0.75)], [(0, -0.12)], [(0, 0.0), (5.8, 0.0), (6.05, math.radians(45)), (6.9, math.radians(45)), (7.3, 0.0)])
    arm_pose(arm_c, t, [(0, -0.12)], [(0, -0.8), (9.2, -0.8), (10.0, -0.5), (12, -0.48)], [(0, -0.1)], [(0, 0.0), (9.2, 0.0), (10.0, math.radians(55)), (12, math.radians(58))])
    for o in (arm_w, arm_c):
        o.keyframe_insert("location", frame=f); o.keyframe_insert("rotation_euler", frame=f)

for f in frames:
    t = T(f)
    rv_val = curve([(0, 0.05), (5.5, 0.1), (6.0, 1.0), (7.5, 0.8), (9.0, 0.3), (9.6, 0.9), (11, 0.7), (12, 0.6)], t)
    for ng, rv in REACT_NODES:
        rv.outputs[0].default_value = rv_val; rv.outputs[0].keyframe_insert("default_value", frame=f)

# ---------------------------------------------------------------- render
r = scn.render
r.resolution_x, r.resolution_y, r.resolution_percentage = 1080, 1920, SCALE
r.image_settings.file_format = "PNG"; r.filepath = OUT.rstrip("/") + "/f_"
if ENGINE == "CYCLES":
    r.engine = "CYCLES"; scn.cycles.device = "CPU"; scn.cycles.samples = 14; scn.cycles.adaptive_threshold = 0.03
    scn.cycles.use_denoising = True; scn.cycles.denoiser = "OPENIMAGEDENOISE"
    r.use_motion_blur = True; r.motion_blur_shutter = 0.4; scn.cycles.max_bounces = 3
    scn.cycles.diffuse_bounces = 1; scn.cycles.glossy_bounces = 1
else:
    r.engine = "BLENDER_EEVEE"
scn.view_settings.view_transform = "AgX" if "AgX" in [v.identifier for v in bpy.types.ColorManagedViewSettings.bl_rna.properties["view_transform"].enum_items] else "Filmic"
scn.view_settings.look = "Medium High Contrast"
bpy.ops.wm.save_as_mainfile(filepath=OUT.rstrip("/") + "/refcam.blend")
if "--norender" not in sys.argv:
    bpy.ops.render.render(animation=True)
