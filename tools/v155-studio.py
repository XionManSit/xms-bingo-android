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
    c.fill_mode='BOTH'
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

red,pink,jade,blue,violet=jewels
cream=material('Porcelain',(.99,.82,.55),.08,.22)
orange=material('Solar',(1,.15,.02),.45,.24)
aqua=material('Cyan',(.025,.8,1),.38,.19)
def bar(x,y,w,h,m,z=.23):
    return plate([(x-w/2,y-h/2),(x+w/2,y-h/2),(x+w/2,y+h/2),(x-w/2,y+h/2)],m,z,.042,.025)
def arc(m,r,w,z,a,b,y=0):
    plate([(R*cos(t),y+R*sin(t)) for R,k in ((r+w,1),(r-w,-1)) for t in [a+(b-a)*i/32 for i in (range(33) if k==1 else reversed(range(33)))]],m,z,.06,.025)
def shape(coords,m,z):
    return plate(coords,m,z,.06,.029)
def icon(i,j):
    global gem,alt
    gem,alt=[(jade,red),(blue,aqua),(red,blue),(jade,pink),(violet,aqua)][i]
    if i==0:
        if j==0: dragon()
        if j==1:
            for k in range(-1,2):jewel(gold,k*.09,-.7,0,.041,4)
            jewel(red,0,.12,0,.77,.8)
            for k in range(-2,3):
                jewel(gold if k%2 else orange,k*.23,.12,.25 if abs(k)>1 else .43,.17,3.45 if abs(k)<2 else 2.7)
                jewel(red,k*.23,.12,.29 if abs(k)>1 else .47,.151,3.6 if abs(k)<2 else 2.9)
            for y in [-.49,.73]:bar(0,y,.76,.139,gold,.39)
            shape(star(4,.14,.36),gold,.73)
        if j==2:
            jewel(gold,0,.13,0,.62,.98)
            shape([(-.97,.39),(-.39,.08),(0,.01),(.39,.08),(.97,.39),(.54,-.56),(0,-.7),(-.54,-.56)],gold,.49)
            jewel(bronze,0,-.34,.57,.28,.68)
            jewel(gold,0,-.34,.62,.214,.63)
        if j==3:
            ring(jade,.51,.1,.23);ring(gold,.75,.1,.051);ring(gold,.303,.18,.045)
            ring(gold,.16,.2,.075,.788)
            for k in range(3):jewel(gold,0,-.55,.33,.069,1.2).location.x=(k-1)*.2
            bar(0,.55,.18,.45,red,.34)
        if j==4:
            ring(gold,.75,.04,.044)
            jewel(pale,0,0,.05,.6)
            for k in range(6):
                a=k*pi/3
                shape([(.56*cos(a),.56*sin(a)),(.95*cos(a+.48),.95*sin(a+.48)),(.71*cos(a-.27),.71*sin(a-.27))],orange if k%2 else gold,.09)
            jewel(gold,0,0,.47,.224)
            shape(star(5,.075,.16),red,.65)
    if i==1:
        if j==0:
            medallion([(-.85,-.65),(-.58,.11),(-.68,.46),(-.4,.82),(0,.95),(.4,.82),(.68,.46),(.58,.11),(.85,-.65),(0,-.51)],blue)
            for k in range(5):bar(0,.32-.207*k,1.04+k*.094,.07,gold,.208)
            jewel(gold,0,.1,.29,.468,1.44)
            bar(0,.49,1,.098,blue,.64);jewel(red,0,.56,.72,.11,1.7)
            for k in [-1,1]:jewel(obsidian,k*.2,.09,.697,.123,.46)
            jewel(gold,0,-.064,.67,.08,1.68);bar(0,-.28,.25,.042,bronze,.61)
            bar(0,-.655,.202,.46,gold,.52)
            for k in range(3):bar(0,-.544-k*.13,.19,.027,blue,.598)
        if j==1:ankh()
        if j==2:
            for k in [-1,1]:
                for n in range(4):
                    shape([(0,-.5),(.36*k,.19-n*.127),((.97-.06*n)*k,.65-n*.29),((.8-.06*n)*k,.31-n*.29)],gold if n%2 else aqua,.14-.065*n)
            jewel(gold,0,.51,.14,.264)
            jewel(gold,0,-.064,.26,.42,1.54)
            for k in [-1,1]:jewel(blue,.152*k,-.077,.43,.178,2.82)
            jewel(jade,0,.17,.56,.275,.73)
        if j==3:
            shape([(-.98,-.6),(0,.84),(.93,-.49),(.17,-.81)],gold,.12)
            shape([(0,.78),(.89,-.48),(.18,-.764)],bronze,.221)
            for k in range(5):bar(-.063-k*.07,.21-.20*k,.40+k*.158,.02,bronze,.243)
            shape([(-.212,.52),(0,.9),(.212,.52)],aqua,.272)
        if j==4:
            shape([(-.96,.05),(-.41,.47),(.18,.49),(.94,.084),(.24,-.21),(-.25,-.23)],gold,0)
            shape([(-.79,.06),(-.27,.364),(.25,.31),(.76,.08),(.06,-.162)],cream,.115)
            jewel(blue,0,.13,.22,.288);jewel(obsidian,0,.13,.4,.17)
            shape([(-.87,.52),(-.53,.78),(.1,.78),(.89,.39),(.1,.596),(-.45,.62)],gold,.14)
            shape([(-.38,-.16),(-.16,-.22),(-.32,-.85)],gold,.14)
            arc(gold,.226,.054,.14,-pi*.96,pi*1.08,-.57)
    if i==2:
        if j==0:crown()
        if j==1:
            medallion([(-.92,.27),(-.5,.71),(.5,.71),(.92,.27),(0,-.9)],red)
            for k in [-1,1]:
                shape([(0,-.72),(k*.72,.22),(k*.34,.22)],pink if k<0 else bronze,.228)
                shape([(k*.39,.57),(k*.71,.27),(0,.27)],orange,.226)
        if j==2:
            for k in [-1,1]: ring(gold,.30,.01,.079,.323).location.x=k*.534
            jewel(gold,0,.42,.18,.591,.94)
            bar(0,.82,1.164,.146,gold,.56);bar(0,-.38,.177,.565,gold,.18)
            jewel(gold,0,-.72,.22,.47,.324)
            jewel(red,0,.352,.615,.198,1.24)
        if j==3:
            bar(0,-.29,.144,1.23,gold);jewel(blue,0,-.75,.32,.138)
            ring(gold,.443,.21,.096,.392);jewel(violet,0,.42,.21,.347)
            shape([(x,y+.42) for x,y in star(4,.11,.26)],pale,.46)
            for k in [-1,1]:shape([(k*.12,-.158),(k*.26,-.236),(k*.71,.416)],gold,.24)
        if j==4:
            bar(0,-.05,1.65,1.235,bronze,0)
            for y in [-.63,.04,.563]:bar(0,y,1.72,.102,gold,.20)
            for x in [-.695,.695]:bar(x,-.053,.126,1.26,gold,.185)
            for k in range(5):jewel(gold,(k-2)*.285,.56,.06,.172,1.24)
            bar(0,-.053,.42,.53,gold,.29);jewel(red,0,-.055,.38,.158)

    if i==3:
        if j==0:
            bar(.06,-.51,.112,.87,gold,.01).rotation_euler.z=.31
            for k in range(4):
                for off in [-.31,.31]:
                    a=k*pi/2+off
                    jewel(jade,.52*sin(a),.52*cos(a),.14,.273,1.34).rotation_euler.z=-a
                a=k*pi/2
                shape([(0,0),(.37*sin(a-.61),.37*cos(a-.61)),(.675*sin(a),.675*cos(a)),(.37*sin(a+.61),.37*cos(a+.61))],jade,.128)
            jewel(gold,0,0,.38,.166)
        if j==1:
            arc(gold,.691,.173,.12,.65+pi*.5,2.5*pi-.65)
            for k in range(9):
                a=pi/2+.84+k*(2*pi-1.68)/8
                jewel(red if k%2 else jade,.691*cos(a),.691*sin(a),.358,.087)
            for k in [-1,1]:bar(.45*k,.57,.478,.175,gold,.23)
        if j==2:
            for k in [-1,1]:
                shape([(k*.61,.262),(k*.541,.902),(k*.075,.567)],cream,.1)
                shape([(k*.511,.427),(k*.478,.776),(k*.26,.52)],pink,.19)
            jewel(cream,0,-.36,.036,.609,.867)
            jewel(cream,0,.216,.219,.666,.777)
            for k in [-1,1]:
                jewel(obsidian,.267*k,.227,.712,.062,1.63)
                jewel(pink,.401*k,.056,.649,.082,.64)
            jewel(red,0,.073,.709,.094,.66)
            bar(0,-.268,.85,.124,red,.56);jewel(gold,0,-.54,.643,.247)
            jewel(cream,.69,-.12,.49,.201,1.59)
        if j==3:
            shape([(-.785,.61),(.6,.802),(.8,-.572),(-.59,-.78)],cream,.169)
            for k in [-1,0,1]:
                for h in [-1,1]:
                    if k or h==1:jewel(red,.41*k+.054*k*h,.412*k*h-.055*k,.31,.122)
        if j==4:
            ring(gold,.18,.148,.062,.754);jewel(orange,0,-.589,.16,.263)
            jewel(gold,0,.144,0,.62)
            shape([(-.82,-.522),(-.59,-.172),(-.547,.31),(.547,.31),(.59,-.172),(.82,-.522)],gold,.174)
            bar(0,-.503,1.61,.144,gold,.341)
            jewel(pink,0,-.14,.474,.183)
            for k in [-1,1]:jewel(red,.219*k,.578,.49,.27,.59)
    if i==4:
        if j==0:
            for k in [-1,1,0]:
                x=.495*k;y=.181-abs(k)*.32
                shape([(x-.317,y+.21),(x+.107*k,y+.74),(x+.331,y+.21),(x,y-.741)],aqua if k else violet,.184-abs(k)*.21)
                shape([(x,y+.19),(x+.098*k,y+.66),(x+.217,y+.193),(x,y-.55)],blue if k else pink,.291-abs(k)*.21)
            ring(pale,.676,-.33,.039)
        if j==1:
            jewel(blue,0,0,.02,.716)
            for k in range(3):
                o=ring([pale,gold,pink][k],.817+k*.072,.04,.036)
                o.rotation_euler=(1.22,-.01,-.48)
        if j==2:
            for k in [-1,1,0]:
                shape([(-.54+.381*k,-.45),(.852+.201*k,.88-.231*k),(-.29,-.721+.38*k)],red if k else gold,.046)
            jewel(orange,-.28,-.267,.195,.605)
            for x,y,r in [(-.4,.033,.155),(-.1,-.402,.194),(-.58,-.52,.076)]:
                jewel(bronze,x,y,.61,r,.81)
        if j==3:nova()
        if j==4:
            for k in range(6):
                arc([aqua,violet,pink][k%3],.866-.112*k,.05,.025*k,k*1.81,k*1.81+5.446)
            jewel(pale,0,0,.14,.161)
            for k in range(8):jewel(gold,.878*cos(k*pi/4),.878*sin(k*pi/4),.18,.063)
for i,name in enumerate(['dragon','pharaoh','golden','double','mega']):
    for j in range(5):
        icon(i,j)
        for o in list(s.objects):
            if o.type in ['CURVE','MESH']:
                tilt=math.radians(6)
                o.location.rotate(__import__('mathutils').Euler((tilt,0,0)))
                o.rotation_euler.rotate_axis('X',tilt)
        s.render.filepath=str(out/(name+str(j)+'.png'))
        bpy.ops.render.render(write_still=True)
        for o in list(s.objects):
            if o.type in ['CURVE','MESH']: bpy.data.objects.remove(o,do_unlink=True)
