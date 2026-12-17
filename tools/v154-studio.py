"""Original enamel chips and bingo ball. Blender 4.3 in a fresh background process.
blender --background --factory-startup --python tools/v154-studio.py -- /tmp/xms-models
"""
import bpy
import sys
import math
from pathlib import Path
from mathutils import Vector

out = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
out.mkdir(exist_ok=True, parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
s = bpy.context.scene
s.render.engine = "CYCLES"
s.cycles.samples = 48
s.cycles.max_bounces = 5
s.cycles.use_denoising = False
s.render.resolution_x = s.render.resolution_y = 256
s.render.resolution_percentage = 100
s.render.film_transparent = True
s.render.image_settings.file_format = "PNG"
s.render.image_settings.color_mode = "RGBA"
s.view_settings.view_transform = "AgX"
s.view_settings.look = "AgX - Medium High Contrast"
s.world = bpy.data.worlds.new("Dusk")
s.world.color = (0.28, 0.31, 0.4)
bpy.ops.object.camera_add(location=(0, 0, 6))
camera = bpy.context.object
camera.data.type = "ORTHO"
camera.data.ortho_scale = 2.07
s.camera = camera

def lamp(loc, power, width, height, color):
    bpy.ops.object.light_add(type="AREA", location=loc)
    obj = bpy.context.object
    obj.rotation_euler = (-Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    obj.data.energy = power
    obj.data.color = color
    obj.data.shape = "RECTANGLE"
    obj.data.size = width
    obj.data.size_y = height

lamp((-3, 3, 4), 360, 3, 1.35, (1, .93, .82))
lamp((3, .9, 3), 160, .54, 3.6, (.74, .85, 1))
lamp((0, -4, 1), 125, 3.2, .36, (1, .7, .43))
lamp((0, 2, -1), 245, 3, 1.6, (.85, .92, 1))

def material(name, color, metallic=.18, rough=.2):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    inputs = m.node_tree.nodes.get("Principled BSDF").inputs
    inputs["Base Color"].default_value = (*color, 1)
    inputs["Metallic"].default_value = metallic
    inputs["Roughness"].default_value = rough
    inputs["Coat Weight"].default_value = .32
    inputs["Coat Roughness"].default_value = .105
    return m

gold = material("Champagne", (.95, .47, .09), .84, .21)
ivory = material("Ivory", (.99, .9, .72), .06, .27)
enamel = {k: material(k.title(), v) for k, v in dict(
    red=(.68, .011, .026), green=(.008, .36, .097), blue=(.007, .087, .65),
    yellow=(.95, .48, .008), black=(.009, .013, .024), white=(.86, .87, .88)
).items()}

def set_part(name, mat):
    part = bpy.context.object
    part.name = name
    part.data.materials.append(mat)
    bpy.ops.object.shade_smooth()
    return part

def sphere(name, mat, radius=1, z=0, depth=1):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=48, radius=radius, location=(0, 0, z))
    obj = set_part(name, mat)
    obj.scale.z = depth
    return obj

def ring(radius, width, z):
    bpy.ops.mesh.primitive_torus_add(major_radius=radius, minor_radius=width, major_segments=96,
                                   minor_segments=12, location=(0, 0, z))
    return set_part("Gold inlay", gold)

def render(key):
    s.render.filepath = str(out / (key + ".png"))
    bpy.ops.render.render(write_still=True)

ball = [sphere("Blue enamel", enamel["blue"]), sphere("Number plate", ivory, .658, .755, .488),
        ring(.661, .039, .753), ring(.735, .012, .681), ring(.59, .012, .901)]
for i in range(12):
    a = math.tau * i / 12
    stud = sphere("Hour marker", gold, .032, .555)
    stud.location.xy = (.837 * math.cos(a), .837 * math.sin(a))
    ball.append(stud)
for key in ("red", "orange", "yellow", "green", "blue"):
    ball[0].data.materials[0] = material("Amber", (.94,.17,.003)) if key == "orange" else enamel[key]
    render("obj-bingo-ball" if key == "blue" else "ball-" + key)
for part in ball:
    part.hide_render = True
    part.location.x += 2.5

bpy.ops.mesh.primitive_cylinder_add(vertices=128, radius=.975, depth=.36)
chip = set_part("Inlaid disc", enamel["red"])
edge = chip.modifiers.new("Bevel", "BEVEL")
edge.width = .115
edge.segments = 7
chip.modifiers.new("Normals", "WEIGHTED_NORMAL")
inset = sphere("Inset", enamel["red"], .756, .16, .15)
parts = [chip, inset, ring(.764, .033, .184), ring(.878, .014, .18),
         ring(.976, .017, -.004)]
bpy.ops.object.empty_add()
parent = bpy.context.object
parent.name = "Chip"
for part in parts:
    part.parent = parent
parent.rotation_euler.x = math.radians(-32)
for key, mat in enamel.items():
    chip.data.materials[0] = inset.data.materials[0] = mat
    render("piece-" + key)
for part in ball:
    part.hide_render = False
s.render.filepath = "//chip.png"
bpy.ops.wm.save_as_mainfile(filepath=str(out / "XMS-Studio-V154.blend"), compress=True)
