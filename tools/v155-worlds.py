"""Original miniature sets. Blender 4.3, Cycles CPU. No external textures."""
import bpy, bmesh, random, sys
from math import pi, sin, cos
from pathlib import Path
from mathutils import Vector, Euler, Matrix
args=sys.argv[sys.argv.index('--')+1:]
out=Path(args[0]).resolve()
out.mkdir(exist_ok=True,parents=True)
worlds=['dragon','pharaoh','golden','double','mega']
def mat(name,c,metal=.23,rough=.29,glow=0):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    p=m.node_tree.nodes['Principled BSDF'].inputs
    for k,v in [('Base Color',(*c,1)),('Metallic',metal),('Roughness',rough),('Emission Color',(*c,1)),('Emission Strength',glow)]:
        p[k].default_value=v
    return m

def geo(kind,m,loc,scale,rot=(0,0,0)):
    key=kind,m
    if key not in meshes:
        data=bpy.data.meshes.new(kind)
        bm=bmesh.new()
        if kind=='orb':bmesh.ops.create_uvsphere(bm,u_segments=24,v_segments=16,radius=1)
        elif kind=='cut':bmesh.ops.create_icosphere(bm,subdivisions=1,radius=1)
        elif kind=='cube':
            bmesh.ops.create_cube(bm,size=2)
            bmesh.ops.bevel(bm,geom=list(bm.edges),offset=.048,segments=2,affect='EDGES')
        else:bmesh.ops.create_cone(bm,cap_ends=True,segments=24 if kind=='post' else 8,radius1=1,radius2=1 if kind=='post' else 0,depth=2)
        bm.to_mesh(data);bm.free()
        for p in data.polygons:p.use_smooth=kind=='orb'
        data.materials.append(m)
        meshes[key]=data
    o=bpy.data.objects.new(kind,meshes[key])
    s.collection.objects.link(o)
    o.location=loc;o.scale=scale;o.rotation_euler=rot
    return o
def box(m,x,y,z,w,d,h,rot=(0,0,0)):return geo('cube',m,(x,y,z),(w,d,h),rot)
def orb(m,x,y,z,w,d=None,h=None):return geo('orb',m,(x,y,z),(w,d or w,h or w))
def cyl(m,x,y,z,r,h):return geo('post',m,(x,y,z),(r,r,h))
def gem(m,x,y,z,r,h=1):return geo('cut',m,(x,y,z),(r,r,r*h))
def tube(m,points,r):
    c=bpy.data.curves.new('carving','CURVE');c.dimensions='3D'
    c.bevel_depth=r;c.bevel_resolution=2
    l=c.splines.new('POLY');l.points.add(len(points)-1)
    for p,a in zip(l.points,points):p.co=(*a,1)
    c.materials.append(m)
    s.collection.objects.link(bpy.data.objects.new('carving',c))
def ring(m,x,y,z,r,t,tilt=0):
    tube(m,[(x+r*sin(a),y+r*cos(a)*sin(tilt),z+r*cos(a)*cos(tilt)) for a in (pi*i/36 for i in range(73))],t)
def light(p,color,power,sz,target=None):
    data=bpy.data.lights.new('Lantern','AREA' if target else 'POINT')
    o=bpy.data.objects.new('Lantern',data);s.collection.objects.link(o);o.location=p
    data.color=color;data.energy=power
    if target:data.size=sz;o.rotation_euler=(Vector(target)-Vector(p)).to_track_quat('-Z','Y').to_euler()
    else:data.shadow_soft_size=sz
def lantern(x,y,z,r):
    cyl(gold,x,y,z+2,.022,2)
    orb(ruby,x,y,z,r,r,.99*r)
    for a in range(8):
        tube(gold,[(x+r*cos(a*pi/4)*sin(i*pi/16),y+r*sin(a*pi/4)*sin(i*pi/16),z+r*cos(i*pi/16)) for i in range(17)],r*.021)
    for h in [-.94,.94]:cyl(gold,x,y,z+h*r,.47*r,.09*r)
    cyl(fire,x,y,z-r*1.48,r*.093,.45*r)
def steps(x,y,z,w,n):
    for i in range(n):
        box(gold if i%3==2 else night,x,y+i*.23,z+i*.16,w-i*.11,1.6,.12)
def column(x,y,r,c):
    cyl(c,x,y,4,r,5)
    for j in range(12):
        a=pi*j/6
        cyl(gold,x+r*cos(a),y+r*sin(a),4,.021,4.3)
    for h in [-.2,.25,.43,1,6.6,6.81,7.32,7.75,8.12]:
        cyl(gold,x,y,h,r*(1.43 if h in [.25,7.75] else 1.13),.09 if h!=7.75 else .31)
    for j in range(12):
        a=pi*j/6
        gem(accent,x+r*cos(a),y+r*sin(a),7.1,r*.155,2.6)
def treasure(x,y,n):
    for i in range(n):
        a,b=random.uniform(-1.8,1.8),random.uniform(-1,1)
        z=max(.01,1-abs(a)*.38-abs(b)*.32)+random.uniform(-.3,.3)
        if i%11:geo('post',gold,(x+a,y+b,z),(.24,.24,.09),(random.uniform(-.6,.6),random.uniform(-.6,.6),a))
        else:gem(random.choice([ice,accent,jade]),x+a,y+b,z+.1,.29,1.31)
def pagoda(x,y,z,w):
    for i in range(4):
        r=w*(1-.15*i);h=z+i*r*.15+i*w*.42
        box(red,x,y,h,.5*r,.4*r,.31*r)
        for j in range(-3,4):box(fire,x+j*.12*r,y-.41*r,h,.024*r,.03,.17*r)
        for k in range(2):
            tube(gold if k else jade,[(x+r*a/10,y-.55*r,h+r*(.28+.24*(a/10)**4+.24*(1-abs(a/10))+.11*k)) for a in range(-11,12)],.047*r)
def dragon(x,y,sign):
    for j in range(48):
        a=j*.128
        xx=x+sign*1.24*sin(a);zz=-.7+j*.12
        orb(jade if j%4 else gold,xx,y,zz,.59,.59,.46)
        gem(gold,xx,y-.56,zz,.22)
        geo('tip',gold,(xx+sign*.5,y,zz+.26),(.22,.22,.47),(0,sign*.73,0))
    orb(jade,x,y,5.42,1.18,.92,1.18)
    for k in [-1,1]:
        for j in range(4):
            geo('tip',gold,(x+k*(.65+j*.14),y+.13,6.56-j*.39),(.26,.33,1),(0,k*(.41+j*.18),0))
        tube(gold,[(x+k*.45,y,5.8),(x+k*.81,y,6.76),(x+k*.5,y,7.23),(x+k*.91,y,7.9)],.12)
        orb(night,x+k*.5,y-.87,5.6,.4,.16,.3)
        orb(fire,x+k*.5,y-1,5.58,.22,.1,.17)
        orb(night,x+k*.5,y-1.1,5.58,.048,.04,.15)
        box(gold,x+k*.55,y-1.06,5.91,.57,.11,.095,(0,-k*.43,0))
        tube(gold,[(x+k*(.32+i*.066),y-1.3,5.12+.42*sin(.3*i)-.019*i) for i in range(26)],.037)
    orb(gold,x,y-1.04,4.87,.79,.53,.45)
    for k in [-1,1]:
        orb(night,x+k*.34,y-1.51,4.9,.16,.1,.1)
        geo('tip',ice,(x+k*.48,y-1.31,4.43),(.12,.12,.28),(pi,0,0))
    orb(fire,x,y-1.17,3.86,.38)
def pharaoh(x,y):
    box(night,x,y,0,1.68,1.04,.63)
    orb(gold,x,y,1.63,1.55,.9,1.69)
    for j in range(7):
        ring(lapis if j%2 else gold,x,y-.74,3.46,1.37-j*.105,.095)
    for k in [-1,1]:
        for j in range(13):
            box(lapis if j%2 else gold,x+k*(1.38-.046*j),y,2.78+j*.27,.54,.74,.152)
    orb(gold,x,y,4.49,1.09,1,1.61)
    geo('tip',gold,(x,y-1.13,4.21),(.21,.29,.53))
    for k in [-1,1]:
        orb(night,x+k*.4,y-.92,4.68,.38,.11,.105)
        box(lapis,x+k*.55,y-1,4.97,.45,.08,.052,(0,k*.11,0))
    orb(bronze,x,y-.87,3.79,.36,.09,.063)
    cyl(lapis,x,y-.72,2.88,.22,.64)
    for j in range(8):cyl(gold,x,y-.72,2.34+j*.14,.23,.032)
    for j in range(5):cyl(lapis if j%2 else gold,x,y,5.52+j*.21,1.36-j*.085,.118)
    gem(fire,x,y-1.29,5.77,.23,2)
    orb(gold,x,y,6.38,.94,.94,.36)
    ring(fire,x,y+.9,5.5,2.24,.06)
def palace(x,y,z,size):
    for i in range(-4,5):
        h=size*(1.18-.15*abs(i)+.14*(i%2))
        a=x+size*.31*i
        box(night,a,y,z+h*.5,size*.16,.54,h*.5)
        geo('tip',gold if name!='mega' else accent,(a,y,z+h*1.22),(.2*size,.62,h*.23))
        for j in [-1,0,1]:box(fire,a+size*j*.074,y-.6,z+h*.51,.018*size,.03,h*.28)
        orb(fire,a,y,z+h*1.45,.055*size)
def tree(x,y,z,r,n):
    tube(gold,[(x,y,z),(x+.07*r,y,z+r*.61),(x,y,z+r)],.081*r)
    for i in range(n):
        a=2*pi*i/n
        X=x+r*.79*sin(a);Z=z+r*(.83+.6*cos(a))
        tube(gold,[(x,y,z+.46*r),(x+r*.29*sin(a),y,z+.84*r),(X,y,Z)],.023*r)
        for j in range(14):
            gem(random.choice([gold,fire,gold,bronze]),X+random.uniform(-.19,.19)*r,y+random.uniform(-.6,.6),Z+random.uniform(-.18,.18)*r,random.uniform(.09,.24),.7)
        if i%4==0:lantern(X,y-.68,Z-.63,.29)

def build(name,bonus):
    global s,meshes,gold,ruby,red,night,fire,bronze,accent,jade,ice,lapis
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene;meshes={}
    random.seed(155+worlds.index(name)+10*bonus)
    s.render.engine='CYCLES';s.cycles.samples=12;s.cycles.max_bounces=3
    s.cycles.use_denoising=False;s.cycles.sample_clamp_indirect=4
    s.render.resolution_x=1440;s.render.resolution_y=810;s.render.resolution_percentage=100
    s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGB'
    s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast'
    s.world=bpy.data.worlds.new('Indigo');s.world.color=(.027,.036,.094)
    bpy.ops.object.camera_add(location=(0,-14,4.1))
    s.camera=bpy.context.object;s.camera.rotation_euler=(pi/2,0,0);s.camera.data.lens=27
    gold=mat('Gold',(1,.49,.073),.76,.22,.092)
    bronze=mat('Copper',(.44,.076,.018),.65)
    jade=mat('Verdigris',(.009,.31,.22),.38,.18)
    lapis=mat('Lapis',(.006,.05,.39),.49,.23)
    ice=mat('Pearl',(.35,.83,1),.51,.17,.41)
    fire=mat('Flame',(1,.39,.055),.3,.24,3.3)
    ruby=mat('Silk',(1,.024,.022),.09,.42,1.25)
    red=mat('Lacquer',(.39,.008,.028),.46)
    night=mat('Marble',(.019,.018,.056),.5,.24)
    color=[(.07,.99,.61),(.12,.44,1),(1,.096,.29),(1,.072,.15),(.39,.068,1)][worlds.index(name)]
    accent=mat('Aura',color,.52,.21,1.2)
    light((0,-5,10),(1,.69,.33),1450,7,(0,2,0))
    light((0,8,6),color,2900,5,(0,-2,3))
    for k in [-1,1]:
        light((k*5,-5,6),(1,.74,.54) if bonus else (.5,.69,1),680,3,(k*6,2,3))
        light((k*8,4,3),color,720,1.48)
    if name!='mega' or bonus:
        box(night,0,6,-.76,25,14,.17)
        for i in range(-13,14):
            box(gold,1.6*i,4,-.575,.014,11,.01)
            box(gold,0,1.6*i,-.575,21,.014,.01)
        steps(0,4,-.4,5,8)
    for i in range(190):
        gem(fire if i%3 else ice,random.uniform(-18,18),random.uniform(4,14),random.uniform(.4,14),random.uniform(.014,.049))
    if name=='mega':
        # Layered emissive noise in a real star field.
        m=mat('Nebula',(.004,.001,.021),0,.8,1.7)
        t=m.node_tree;noise=t.nodes.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=3.4;noise.inputs['Detail'].default_value=6
        ramp=t.nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements[0].position=.29;ramp.color_ramp.elements[0].color=(.002,.001,.017,1)
        ramp.color_ramp.elements[1].position=.78;ramp.color_ramp.elements[1].color=(.28,.28,1,1)
        for f,c in [(.49,(.011,.003,.097,1)),(.63,(.32,.013,.38,1))]:ramp.color_ramp.elements.new(f).color=c
        t.links.new(noise.outputs['Fac'],ramp.inputs[0]);t.links.new(ramp.outputs[0],t.nodes['Principled BSDF'].inputs['Emission Color'])
        box(m,0,22,3,25,.18,16)
        for k in [-1,1]:
            orb(lapis if k==1 else red,k*9,6,6+k,2.57 if k==1 else 1.6)
            for j in range(3):ring(ice if j!=1 else gold,k*9,6,6+k,3.32+j*.21,.055 if j==0 else .024,1.29)
            if bonus:
                palace(k*7,2,.3,2.84)
                for j in range(3):ring(accent,0,8,4,6.6+j*.43,.06)
            else:
                for j in range(13):gem(random.choice([night,ice,lapis]),k*random.uniform(5.4,9),random.uniform(-1,3),random.uniform(-1,2.9),random.uniform(.13,.51))
        if bonus:palace(0,7,.8,5)
    elif name=='double':
        if bonus:
            for k in [-1,1]:tree(6.88*k,1,.18,4.48,24)
            tree(0,8,.9,6.1,32)
        else:
            for x in range(-11,12,2):
                box(red,x,4.4,.44,.9,.74,1.4)
                geo('tip',gold,(x,4.4,2.32),(1.47,1.67,.86))
            orb(fire,-9,7,8,2)
        for k in [-1,1]:
            for i in range(6):
                lantern(k*(4.8+.88*i),-.2,7.54+.82*cos(i*.88),.29)
                cyl(red,k*(4.72+.84*i),-.45,.19,.083,.83)
                gem(gold,k*(4.72+.84*i),-.45,1.08,.15)
            box(red,k*6.83,-.45,.74,2.15,.11,.11)
            for i in range(86):gem(random.choice([ruby,ice,jade,accent]),random.uniform(4.5,9)*k,random.uniform(-1.25,.31),random.uniform(-.1,.32),random.uniform(.086,.21))
    elif not bonus:
        orb(fire,0,11,6,4.8)
        for k in [-1,1]:
            for j in range(3):
                x=k*(5.75+3*j);y=1.9+j*1.47
                if name=='dragon':
                    pagoda(x,y,.22,2.8+j*.55)
                    lantern(k*(5.74+j*1.26),-.83,6.85+.84*cos(j*2),.45)
                elif name=='golden':palace(x,y,-.59,3.3+j*1.68)
                else:
                    geo('tip',gold if j==0 else bronze,(x,y,1.87+j*.68),(3.3,3,2.5+j*.73),(0,0,.38))
                    if j==0:
                        box(lapis,k*7.2,-.4,2.6,.42,.49,3.25)
                        geo('tip',fire,(k*7.2,-.4,6.5),(.6,.6,.65))
                        for i in range(11):gem(gold,k*7.2,-.91,.4+i*.46,.14)
            for j in range(12):gem(night,random.uniform(5,11)*k,random.uniform(-1,1),-.41,random.uniform(.48,1.12))
    else:
        box(night,0,12,4,22,.3,10)
        for k in [-1,1]:
            for j in range(3):
                column(k*(8.3+j*.33),j*4.33,.47,[red,lapis,gold][worlds.index(name)])
            column(k*5.14,1.5,.29,gold)
            if name=='dragon':
                dragon(k*6.94,1.34,k)
                for j in range(3):lantern(k*(4.38+1.45*j),-.49,7.35+.68*sin(j*1.8),.42)
                pagoda(0,9,1.7,3.4)
            elif name=='pharaoh':
                pharaoh(k*6.84,.83)
                for j in range(13):
                    x,z=k*8.28,.88+j*.424
                    if j%3:box(fire,x,-.51,z,.062,.051,.16,(0,j*.92,0))
                    else:ring(fire,x,-.51,z,.13,.027)
                treasure(6.61*k,-.59,68)
            else:
                for j in range(7):
                    x=k*(4.92+j*.59)
                    cyl(gold,x,0,8,.021,1.02+.6*cos(j))
                    gem(ice if j%2 else accent,x,0,6.88-.6*cos(j),.29,1.82)
                treasure(6.66*k,.55,166)
                for j in range(3):
                    gem([ice,red,jade][j],(5.2+j*1.26)*k,.3,1.42+.51*sin(j*3.1),.77,1.37)
                box(red,k*6.72,4,5,2.08,.25,4.76)
                ring(gold,k*6.72,2.7,4.82,1.43,.113)
                gem(ice,k*6.72,2.6,4.82,1.1,1.25)
        for r in [2.8,3.4,4.33]:ring(gold,0,9.7,5.88,r,.09)
        box(red,0,6.7,2.6,1.37,.36,2.38);box(gold,0,6.2,1.34,1.92,1,.34)
        for k in [-1,1]:column(1.76*k,6,.18,gold)
    s.use_nodes=True
    tree_fx=s.node_tree;tree_fx.nodes.clear()
    src=tree_fx.nodes.new('CompositorNodeRLayers')
    gl=tree_fx.nodes.new('CompositorNodeGlare');gl.glare_type='FOG_GLOW';gl.quality='MEDIUM';gl.threshold=1.6;gl.size=7
    final=tree_fx.nodes.new('CompositorNodeComposite')
    tree_fx.links.new(src.outputs['Image'],gl.inputs[0]);tree_fx.links.new(gl.outputs[0],final.inputs[0])
    s.render.filepath=str(out/(name+('-bonus' if bonus else '-sky')+'.png'))
    bpy.ops.render.render(write_still=True)
for bonus in [True,False]:
    for name in worlds:
        if len(args)==1 or name in args:build(name,bonus)
