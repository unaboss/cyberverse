# Builds the Cyberverse new hire in Blender: a smooth, Mii-style character
# made of rounded parts, arranged in a hierarchy of joints (empties) so each
# part can be animated. Run:
#   blender --background --factory-startup --python build_hire.py -- OUT.blend OUT.glb
import bpy, sys, math
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT_BLEND = argv[0] if len(argv) > 0 else '/tmp/new-hire.blend'
OUT_GLB = argv[1] if len(argv) > 1 else '/tmp/new-hire.glb'

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

def mat(name, rgb, rough=0.55, metal=0.0, emit=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1)
        b.inputs['Emission Strength'].default_value = 1.0
    return m

def srgb(hexstr):
    h = hexstr.lstrip('#')
    c = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c)

SKIN = mat('Skin', srgb('#8d5a3b'), 0.45)
SKIN_D = mat('SkinShade', srgb('#774a30'), 0.5)
HAIR = mat('Hair', srgb('#16181f'), 0.75)
SHIRT = mat('Shirt', srgb('#eef3f8'), 0.6)
TIE = mat('Tie', srgb('#e5484d'), 0.45)
PANTS = mat('Pants', srgb('#1f2a3d'), 0.7)
SHOE = mat('Shoes', srgb('#0d1118'), 0.35)
EYE = mat('Eye', srgb('#121010'), 0.15)
SHINE = mat('EyeShine', (1, 1, 1), 0.1, emit=(1, 1, 1))
BROW = mat('Brow', srgb('#1a1310'), 0.5)
MOUTH = mat('Mouth', srgb('#4a2214'), 0.5)
CHEEK = mat('Cheek', srgb('#e07a6e'), 0.6)
LANYARD = mat('Lanyard', srgb('#38bdf8'), 0.5)
BADGE = mat('Badge', srgb('#fde047'), 0.4)
BELT = mat('Belt', srgb('#141a24'), 0.5)

def joint(name, loc, parent=None):
    e = bpy.data.objects.new(name, None)
    e.empty_display_size = 0.05
    scene.collection.objects.link(e)
    if parent:
        e.parent = parent
    e.location = loc
    return e

def finish(o, m, parent, smooth=True, subdiv=2):
    o.data.materials.append(m)
    if smooth:
        for p in o.data.polygons:
            p.use_smooth = True
    if subdiv:
        mod = o.modifiers.new('Smooth', 'SUBSURF')
        mod.levels = min(subdiv, 1)
        mod.render_levels = subdiv
    if parent:
        mw = o.matrix_world.copy()
        o.parent = parent
        o.matrix_world = mw
    return o

def sphere(name, loc, scale, m, parent, subdiv=2, segs=24, rings=16):
    bpy.ops.object.select_all(action='DESELECT')
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=rings, radius=1, location=loc)
    o = bpy.context.object
    o.name = name
    o.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(o, m, parent, subdiv=subdiv)

def capsule(name, a, b, r, m, parent, scale_xy=(1, 1)):
    a, b = Vector(a), Vector(b)
    d = b - a
    L = d.length
    bpy.ops.object.select_all(action='DESELECT')
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=r, depth=L, location=(a + b) / 2)
    o = bpy.context.object
    o.name = name
    o.rotation_mode = 'QUATERNION'
    o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d.normalized())
    o.scale = (scale_xy[0], scale_xy[1], 1)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    # round caps
    finish(o, m, None, subdiv=0)
    for end in (a, b):
        sphere(name + ('_capA' if end is a else '_capB'), end, (r * scale_xy[0], r * scale_xy[1], r), m, None, subdiv=0, segs=16, rings=10)
    caps = [bpy.data.objects[name + '_capA'], bpy.data.objects[name + '_capB']]
    bpy.ops.object.select_all(action='DESELECT')
    for c in caps:
        c.select_set(True)
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.join()
    o.modifiers.clear()
    mod = o.modifiers.new('Weld', 'WELD')
    mod = o.modifiers.new('Smooth', 'SUBSURF'); mod.levels = 1; mod.render_levels = 2
    if parent:
        mw = o.matrix_world.copy(); o.parent = parent; o.matrix_world = mw
    return o

def curve_stroke(name, points, bevel, m, parent):
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = bevel
    cu.bevel_resolution = 4
    cu.use_fill_caps = True
    sp = cu.splines.new('BEZIER')
    sp.bezier_points.add(len(points) - 1)
    for bp, p in zip(sp.bezier_points, points):
        bp.co = p
        bp.handle_left_type = bp.handle_right_type = 'AUTO'
    o = bpy.data.objects.new(name, cu)
    scene.collection.objects.link(o)
    bpy.ops.object.select_all(action='DESELECT')
    o.data.materials.append(m)
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    bpy.ops.object.convert(target='MESH')
    o = bpy.context.object
    for p in o.data.polygons: p.use_smooth = True
    if parent:
        mw = o.matrix_world.copy(); o.parent = parent; o.matrix_world = mw
    return o

# ---------------------------------------------------------------- joints
root = joint('Root', (0, 0, 0))
hips = joint('Hips', (0, 0, 0.47), root)
spine = joint('Spine', (0, 0, 0.12), hips)        # world z 0.59
neck = joint('Neck', (0, 0, 0.19), spine)          # world z 0.78
head = joint('Head', (0, 0, 0.04), neck)           # world z 0.82
arm_l = joint('UpperArm_L', (0.2, 0, 0.19), spine)  # shoulder world (0.2,0,0.78)
arm_r = joint('UpperArm_R', (-0.2, 0, 0.19), spine)
fore_l = joint('ForeArm_L', (0.03, 0, -0.16), arm_l)
fore_r = joint('ForeArm_R', (-0.03, 0, -0.16), arm_r)
leg_l = joint('Thigh_L', (0.085, 0, -0.03), hips)
leg_r = joint('Thigh_R', (-0.085, 0, -0.03), hips)
shin_l = joint('Shin_L', (0, 0, -0.2), leg_l)
shin_r = joint('Shin_R', (0, 0, -0.2), leg_r)
look = joint('Look', (0, 0, 0), head)

def W(j, v):
    return tuple(Vector(v) + j.matrix_world.translation) if False else v

bpy.context.view_layer.update()
def wp(j):
    return j.matrix_world.translation.copy()

# ---------------------------------------------------------------- body
H = wp(head)          # head base
HC = H + Vector((0, 0, 0.23))  # head centre
sphere('Head', HC, (0.235, 0.215, 0.225), SKIN, look, subdiv=2, segs=32, rings=20)
for s in (1, -1):
    sphere('Ear' + ('L' if s > 0 else 'R'), HC + Vector((0.228 * s, 0.01, -0.01)), (0.035, 0.03, 0.05), SKIN, look, subdiv=1)
# hair: a smooth cap with a soft fringe
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=20, radius=1, location=HC + Vector((0, 0.012, 0.035)))
hair = bpy.context.object; hair.name = 'Hair'
hair.scale = (0.245, 0.228, 0.215)
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='DESELECT'); bpy.ops.object.mode_set(mode='OBJECT')
cz = HC.z + 0.035
for v in hair.data.vertices:
    p = v.co + hair.location
    # keep the top; the front edge sits higher than the back (a fringe line)
    f = -v.co.y / 0.228  # 1 at the front (-Y), -1 at the back
    cut = 0.03 + 0.05 * max(0.0, f) - 0.1 * max(0.0, -f)
    side = abs(v.co.x) / 0.245
    cut -= 0.03 * side * max(0.0, 1 - abs(f))
    v.select = v.co.z < cut
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.delete(type='VERT'); bpy.ops.object.mode_set(mode='OBJECT')
sol = hair.modifiers.new('Thick', 'SOLIDIFY'); sol.thickness = 0.014; sol.offset = 1
finish(hair, HAIR, look, subdiv=2)
hair.modifiers.move(1, 0) if False else None

# face, on the front (-Y), sitting on the head's surface
HA, HB, HCZ = 0.235, 0.215, 0.225
def surf(dx, dz, out=0.0):
    k = 1 - (dx / HA) ** 2 - (dz / HCZ) ** 2
    return Vector((HC.x + dx, HC.y - HB * math.sqrt(max(k, 0.0)) - out, HC.z + dz))
for s in (1, -1):
    t = 'L' if s > 0 else 'R'
    sphere('Eye' + t, surf(0.072 * s, 0.0, -0.004), (0.024, 0.012, 0.034), EYE, look, subdiv=1)
    sphere('Shine' + t, surf(0.072 * s + 0.008, 0.014, 0.006), (0.0075, 0.004, 0.0075), SHINE, look, subdiv=0, segs=12, rings=8)
    curve_stroke('Brow' + t, [surf(0.045 * s, 0.07, 0.004), surf(0.075 * s, 0.08, 0.004), surf(0.103 * s, 0.072, 0.004)], 0.008, BROW, look)
    sphere('Cheek' + t, surf(0.115 * s, -0.052, -0.006), (0.032, 0.012, 0.02), CHEEK, look, subdiv=1)
sphere('Nose', surf(0.0, -0.035, 0.002), (0.02, 0.016, 0.016), SKIN, look, subdiv=1)
curve_stroke('Mouth', [surf(-0.048, -0.082, 0.003), surf(0.0, -0.106, 0.004), surf(0.048, -0.082, 0.003)], 0.008, MOUTH, look)

sphere('MouthO', surf(0.0, -0.095, -0.004), (0.022, 0.012, 0.027), MOUTH, look, subdiv=1)
bpy.data.objects['MouthO'].hide_render = False

# neck and torso
capsule('NeckMesh', wp(neck) + Vector((0, 0, -0.02)), H + Vector((0, 0, 0.04)), 0.05, SKIN_D, neck)
sp = wp(spine)
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=20, radius=1, location=sp + Vector((0, 0, 0.06)))
torso = bpy.context.object; torso.name = 'Torso'
torso.scale = (0.19, 0.13, 0.19)
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
for v in torso.data.vertices:  # squarer shoulders, slightly narrower waist
    if v.co.z > 0.06: v.co.z = 0.06 + (v.co.z - 0.06) * 0.55
    if v.co.z < -0.05: v.co.x *= 0.93
finish(torso, SHIRT, spine, subdiv=2)
sphere('Belt', wp(hips) + Vector((0, 0, 0.03)), (0.168, 0.12, 0.028), BELT, hips, subdiv=1)
# tie and lanyard + badge on the chest (-Y front)
ty = sp.y - 0.138
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, ty, sp.z + 0.12))
tie = bpy.context.object; tie.name = 'Tie'; tie.scale = (0.035, 0.012, 0.16)
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
for v in tie.data.vertices:
    if v.co.z < 0: v.co.x *= 0.5
finish(tie, TIE, spine, subdiv=1)
curve_stroke('Lanyard', [Vector((-0.09, ty + 0.03, sp.z + 0.2)), Vector((-0.04, ty - 0.004, sp.z + 0.06)), Vector((0.0, ty - 0.01, sp.z + 0.0)), Vector((0.04, ty - 0.004, sp.z + 0.06)), Vector((0.09, ty + 0.03, sp.z + 0.2))], 0.006, LANYARD, spine)
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, ty - 0.016, sp.z - 0.035))
badge = bpy.context.object; badge.name = 'Badge'; badge.scale = (0.07, 0.01, 0.09)
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
bev = badge.modifiers.new('Bevel', 'BEVEL'); bev.width = 0.006; bev.segments = 3
finish(badge, BADGE, spine, subdiv=0)

# arms
for s, ua, fa in ((1, arm_l, fore_l), (-1, arm_r, fore_r)):
    a = wp(ua); b = wp(fa)
    capsule('UpperArmMesh' + ('L' if s > 0 else 'R'), a, b, 0.048, SHIRT, ua)
    c = b + Vector((0.01 * s, 0, -0.13))
    capsule('ForeArmMesh' + ('L' if s > 0 else 'R'), b, c, 0.044, SHIRT, fa)
    sphere('Hand' + ('L' if s > 0 else 'R'), c + Vector((0, 0, -0.04)), (0.05, 0.045, 0.055), SKIN, fa, subdiv=1)

# legs
for s, th, sh in ((1, leg_l, shin_l), (-1, leg_r, shin_r)):
    a = wp(th); b = wp(sh)
    capsule('ThighMesh' + ('L' if s > 0 else 'R'), a, b, 0.065, PANTS, th)
    c = b + Vector((0, 0, -0.18))
    capsule('ShinMesh' + ('L' if s > 0 else 'R'), b, c, 0.058, PANTS, sh)
    sphere('Shoe' + ('L' if s > 0 else 'R'), (c.x, c.y - 0.035, 0.035), (0.068, 0.1, 0.045), SHOE, sh, subdiv=1)

# the laptop box he carries (shown and hidden by the page)
CARD = mat('Cardboard', srgb('#c08b52'), 0.8)
TAPE = mat('Tape', srgb('#e9d3a9'), 0.5)
LABEL = mat('Label', srgb('#f8fafc'), 0.6)
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -0.26, 0.6))
box = bpy.context.object; box.name = 'Box'; box.scale = (0.36, 0.24, 0.26)
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
bv = box.modifiers.new('Bevel', 'BEVEL'); bv.width = 0.01; bv.segments = 2
finish(box, CARD, spine, subdiv=0)
for nm, loc, sc, m in (('BoxTape', (0, -0.26, 0.732), (0.06, 0.245, 0.004), TAPE), ('BoxTapeFront', (0, -0.381, 0.6), (0.06, 0.004, 0.265), TAPE), ('BoxLabel', (-0.07, -0.383, 0.6), (0.13, 0.004, 0.07), LABEL)):
    bpy.ops.object.select_all(action='DESELECT')
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.object; o.name = nm; o.scale = sc
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    finish(o, m, box, smooth=False, subdiv=0)

bpy.ops.object.select_all(action='DESELECT')

# ---------------------------------------------------------------- preview
bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
bpy.ops.export_scene.gltf(filepath=OUT_GLB, export_format='GLB', export_apply=True, export_yup=True, export_animations=True)
print('BUILT', OUT_BLEND, OUT_GLB)
