"""V155. Blender Cycles. Reuse V154 camera rig. Output transparent sprites to the directory after --."""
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
s.cycles.samples = 14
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
camera.data.ortho_scale = 2.25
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
from math import pi, sin, cos
colors = [(.93,.018,.06), (.9,.02,.4), (.006,.55,.28), (.015,.22,.92), (.37,.015,.9)]
jewels = [material('Jewel'+str(i),c,.32,.19) for i,c in enumerate(colors)]
pale = material("Opal",(.69,.96,1),.47,.16)
bronze = material("Bronze",(.24,.045,.012),.74,.24)
obsidian = material("Midnight",(.018,.023,.08),.12,.22)

def plate(points,m,z,thick=.105,bevel=.03):
    c=bpy.data.curves.new('Cameo','CURVE')
    c.dimensions='2D'
    c.extrude=thick
    c.bevel_depth=bevel
    c.bevel_resolution=4
    spline=c.splines.new('POLY')
    spline.points.add(len(points)-1)
    for t,(x,y) in zip(spline.points,points): t.co=(x,y,0,1)
    spline.use_cyclic_u=True
    obj=bpy.data.objects.new('Relief',c)
    bpy.context.collection.objects.link(obj)
    obj.location.z=z
    obj.data.materials.append(m)
    return obj

def jewel(m,x,y,z,r,aspect=1):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=18,location=(x,y,z),radius=r)
    obj=bpy.context.object
    obj.scale=(1,aspect,.75)
    obj.data.materials.append(m)
    bpy.ops.object.shade_smooth()
    return obj

def ring(m,r,z,width=.043,y=0):
    bpy.ops.mesh.primitive_torus_add(major_radius=r,minor_radius=width,location=(0,y,z),major_segments=64)
    obj=bpy.context.object
    obj.data.materials.append(m)
    bpy.ops.object.shade_smooth()
    return obj

def star(n,inner,r=1):
    return [(sin(pi*i/n)*a,cos(pi*i/n)*a) for i in range(n*2) for a in [(inner if i%2 else r)]]

def medallion(points,c):
    for f,m,z,w in [(1,bronze,-.08,.042),(.98,gold,.015,.045),(.81,c,.1,.035)]:
        plate([(x*f,y*f) for x,y in points],m,z,bevel=w)

def crown():
    medallion([(-.69,-.64),(-.91,.4),(-.43,.06),(0,.81),(.43,.06),(.91,.4),(.69,-.64)],gem)
    plate([(-.72,-.65),(-.75,-.42),(.75,-.42),(.72,-.65)],gold,.23,.04)
    for i in (-1,0,1):
        jewel(gold,i*.9,.43 if i else .84,.14,.119)
        jewel(gold,i*.5,-.12,.26,.148 if i else .24,1.32)
        jewel(pale if i else alt,i*.5,-.12,.32,.11 if i else .18,1.32)
    for j in range(-3,4): jewel(alt if j%2 else gem,j*.202,-.529,.304,.073)

def lotus():
    for i in [-2,2,-1,1,0]:
        f=.75 if abs(i)==2 else 1
        a=i*.565
        for scale,m in [(1,gold),(.8,gem if i%2==0 else alt)]:
            pts=[]
            for x,y in [(0,0),(-.27,.48),(-.31,.87),(0,1.43),(.31,.87),(.27,.48)]:
                x*=scale*f
                y=(.77+(y-.77)*scale)*f
                pts.append((x*cos(a)+y*sin(a),x*-sin(a)+y*cos(a)-.48))
            plate(pts,m,.19-abs(i)*.15+(.065 if scale<1 else 0),.068)
    jewel(gold,0,-.41,.34,.54,.37)
    jewel(pale,0,-.28,.39,.24)
    jewel(gem,0,-.61,.34,.13)

def dragon():
    medallion([(-.88,.62),(-.32,.45),(0,.8),(.32,.45),(.88,.62),(.75,-.15),(0,-.96),(-.75,-.15)],gem)
    for i in [-1,1]:
        plate([(i*x,y) for x,y in [(.19,.26),(.68,.92),(.53,.16),(.24,.08)]],gold,.22,.042)
        plate([(i*x,y) for x,y in [(.14,-.11),(.72,.21),(.48,-.2),(.2,-.27)]],obsidian,.27,.03)
        jewel(gold,i*.37,-.064,.33,.118)
        jewel(obsidian,i*.37,-.059,.404,.04,1.8)
        jewel(gold,i*.14,-.55,.3,.19,.79)
        jewel(obsidian,i*.14,-.52,.411,.052)
    jewel(alt,0,.35,.31,.151,1.45)

def ankh():
    ring(gold,.362,.12,.13,.454).scale.y=1.13
    ring(gem,.362,.235,.05,.454).scale.y=1.13
    for m,w,z in [(gold,1,.16),(gem,.59,.239)]:
        plate([(-.17*w,-.92*w),(-.11*w,.03),(.11*w,.03),(.17*w,-.92*w)],m,z,.07)
        plate([(-.75*w,-.18*w),(-.75*w,.11*w),(.75*w,.11*w),(.75*w,-.18*w)],m,z,.079)
    jewel(gold,0,0,.34,.234)
    jewel(alt,0,0,.431,.16)

def nova():
    medallion(star(5,.46,.962),gem)
    plate(star(5,.235,.587),gold,.21,.041)
    jewel(alt,0,0,.32,.24)
    ring(pale,.233,.38,.026)

for i,name in enumerate(['golden','double','dragon','pharaoh','mega']):
    for j in range(5):
        gem,alt=jewels[(i+j)%5],jewels[(i+j+2)%5]
        if j==0: [crown,lotus,dragon,ankh,nova][i]()
        elif j==1:
            medallion([(0,.91),(.71,.07),(0,-.92),(-.71,.07)],gem)
            for a in [1,-1]:
                plate([(0,.67),(a*.44,.04),(0,-.51)],alt if a>0 else pale,.23,.018)
        elif j==2:
            ring(gold,.639,0,.092)
            for a in range(8):
                jewel(gem,.64*sin(a*pi/4),.64*cos(a*pi/4),.09,.167)
            jewel(alt,0,0,0,.451)
            ring(gold,.443,.16)
        elif j==3:
            medallion(star(4,.41,.925),alt)
            ring(gold,.312,.24)
            jewel(gem,0,0,.234,.288)
        else:
            for a in range(6):
                ang=a*pi/3
                jewel(gem,.54*sin(ang),.54*cos(ang),.03,.25,1.52).rotation_euler.z=-ang
            ring(gold,.285,.209,.067)
            jewel(pale,0,0,.2,.24)
        for o in list(s.objects):
            if o.type in ['CURVE','MESH']:
                tilt=math.radians(11)
                o.location.rotate(__import__('mathutils').Euler((tilt,0,0)))
                o.rotation_euler.rotate_axis('X',tilt)
        s.render.filepath=str(out/(name+str(j)+'.png'))
        bpy.ops.render.render(write_still=True)
        for o in list(s.objects):
            if o.type in ['CURVE','MESH']: bpy.data.objects.remove(o,do_unlink=True)
