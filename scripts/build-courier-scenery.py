"""Regenerate original island props and surface maps in Blender background mode."""
import bpy, math, random
from pathlib import Path
import numpy as np
from mathutils import Vector, Quaternion

if not bpy.app.background:
    raise RuntimeError('Run Blender in background mode to keep the current scene intact.')
ROOT=Path(__file__).resolve().parents[1]
(ROOT/'output').mkdir(exist_ok=True)
OUT=ROOT/'src'/'game'/'postal-art'
OUT.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
rng=random.Random(129)
sin,cos,pi,tau=math.sin,math.cos,math.pi,math.tau

# Four periodic material channels packed into one non-color data texture.
# A = stone plaster / turf, B = fired tile, G = chiseled stone, R = sawn wood.
def make_surfaces():
    size=512
    rand=np.random.default_rng(54)
    y,x=np.mgrid[0:size,0:size]/size
    def noise(n,m=None):
        m=m or n
        values=rand.standard_normal((m,n))
        def cell(p,n):
            i=np.floor(p*n).astype(int)
            w=p*n-i
            return i,(i+1)%n,w*w*(3-2*w)
        i,j,u=cell(x,n)
        k,l,v=cell(y,m)
        return (values[k,i]*(1-u)+values[k,j]*u)*(1-v)+(values[l,i]*(1-u)+values[l,j]*u)*v
    coarse,medium,fine,dust=noise(6),noise(24),noise(84),noise(230)
    grain=noise(38,4)
    bend=x+.007*noise(3,4)+.0025*grain
    for a,b in [(.31,.34),(.72,.67),(.94,.82)]:
        r=np.sqrt((x-a)**2+((y-b)*.48)**2)
        bend+=.022*np.exp(-r*27)*np.sin(r*65)
        grain-=np.exp(-r*98)*8
    stripe=np.sin(tau*(bend*32+noise(3,6)*.07))
    wood=.56+.115*grain+.061*stripe-.16*np.maximum(0,stripe)**8+.045*noise(104,5)+dust*.019
    cut=noise(10)+medium*.39+fine*.15
    stone=.55+.056*coarse+.066*cut+.052*fine+.032*dust-.105*np.exp(-np.abs(cut)*9)
    tile=.56+.082*noise(15,5)+.054*medium+.024*fine+.046*dust-.08*(dust>1.5)
    base=.58+.094*coarse+.052*medium+.061*fine+.041*dust
    img=bpy.data.images.new('Timber • stone • slate • lime',width=size,height=size,alpha=True)
    img.colorspace_settings.name='Non-Color'
    img.alpha_mode='CHANNEL_PACKED'
    img.pixels.foreach_set(np.clip(np.stack([wood,stone,tile,base],axis=-1),.08,.96).astype(np.float32).ravel())
    img.filepath_raw=str(OUT/'surfaces.png')
    img.file_format='PNG'
    img.save()
make_surfaces()

def mat(name,hexcode,metal=0):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    b=m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value=tuple((v/255.)**2.2 for v in bytes.fromhex(hexcode))+(1.,)
    b.inputs['Metallic'].default_value=metal
    b.inputs['Roughness'].default_value=.39 if metal else .79
    return m
oak=mat('OrchardOak','AC6035')
walnut=mat('Walnut','63342A')
honey=mat('Honey','E89A4C')
canvas=mat('Stripe','D7494C')
cream=mat('Linen','FFF0C6')
brass=mat('Polished','F5BD5B',.56)
green=mat('Sage','34705C')
leaf=mat('Leaf','75AC5F')
peach=mat('Peach','FF8974')
spruce=mat('Spruce','235E62')
jade=mat('SpruceTip','378578')
ice=mat('Rime','ECF7FF')
parts=[]
def shape(o,ma,bevel=0):
    o.data.materials.append(ma)
    if bevel:
        b=o.modifiers.new('Hand rounded edges','BEVEL')
        b.width=bevel
        b.segments=2
        b.harden_normals=True
        w=o.modifiers.new('Weighted highlights','WEIGHTED_NORMAL')
        w.keep_sharp=True
    parts.append(o)
    return o
def box(pos,scale,ma,bevel=.014):
    bpy.ops.mesh.primitive_cube_add(size=1,location=pos)
    o=bpy.context.object
    for v in o.data.vertices:
        v.co.x*=scale[0];v.co.y*=scale[1];v.co.z*=scale[2]
    return shape(o,ma,bevel)
def line(a,b,r,ma,sides=12,tip=None):
    a,b=Vector(a),Vector(b)
    bpy.ops.mesh.primitive_cone_add(vertices=sides,radius1=r,radius2=r if tip is None else tip,depth=(b-a).length,location=(a+b)/2)
    o=bpy.context.object
    o.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler()
    return shape(o,ma)
def ball(pos,size,ma):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=10,ring_count=6,location=pos)
    o=bpy.context.object
    o.scale=size
    for p in o.data.polygons:p.use_smooth=True
    return shape(o,ma)
def ring(pos,major,minor,ma):
    bpy.ops.mesh.primitive_torus_add(major_radius=major,minor_radius=minor,major_segments=32,minor_segments=7,location=pos,rotation=(pi/2,0,0))
    return shape(bpy.context.object,ma)
def mesh(verts,faces,ma):
    data=bpy.data.meshes.new('Form')
    data.from_pydata(verts,[],faces)
    obj=bpy.data.objects.new('Form',data)
    bpy.context.collection.objects.link(obj)
    shape(obj,ma)
    return obj
def finish(name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts:o.select_set(True)
    bpy.context.view_layer.objects.active=parts[0]
    bpy.ops.object.convert(target='MESH')
    bpy.ops.object.join()
    obj=bpy.context.object
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    obj.name=name
    parts.clear()
    print(name,len(obj.data.polygons),'faces')
    return obj

# Hand cart. The double-curved canvas overhang ends in a pleated valance.
box((0,0,.53),(1.88,.91,.16),walnut,.035)
for i in range(4):
    box((0,0,.665+i*.102),(1.78,.88,.097),oak if i%2 else honey)
for s in (-1,1):
    for j in (-1,1):
        box((s*.827,j*.392,1.39),(.083,.095,1.76),walnut)
        ball((s*.827,j*.392,2.3),(.073,)*3,brass)
        for h in (.66,.94,1.92):
            box((s*.827,j*.392,h),(.114,.126,.064),brass)
    x=s*.668
    line((x,-.62,.407),(x,.62,.407),.056,walnut)
    for j in (-1,1):
        y=j*.514
        ring((x,y,.409),.362,.045,walnut)
        ring((x,y+j*.028,.409),.338,.018,honey)
        for i in range(10):
            a=tau*i/10
            line((x,y,.409),(x+.348*cos(a),y,.409+.348*sin(a)),.021,oak,7)
        line((x,y,.409),(x,y+j*.104,.409),.082,brass)
        ball((x,y+j*.105,.409),(.05,.034,.05),walnut)
box((0,0,1.06),(1.994,1.14,.086),honey,.023)
for s in (-1,1):
    box((0,s*.574,1.057),(1.91,.03,.032),cream,.007)
    box((s*1.268,0,.946),(.58,.136,.115),oak,.025)
    ball((s*1.56,0,.946),(.091,.093,.088),brass)
for i in range(11):
    x=(i-5)*.207
    cloth=cream if i%2 else canvas
    vs=[]
    for k in range(17):
        a=pi*(k/16-.5)
        for s in (-1,1):
            vs.append((x+s*.104,.694*sin(a),2.038+.482*cos(a)+.043*(x+s*.104)**2))
    mesh(vs,[(2*k,2*k+1,2*k+3,2*k+2) for k in range(16)],cloth)
    for s in (-1,1):
        vs=[]
        for k in range(9):
            dx=-.104*cos(pi*k/8)
            top=2.044+.043*(x+dx)**2
            vs.extend([(x+dx,s*.692,top),(x+dx,s*.706,top-.077-.097*sin(pi*k/8))])
        mesh(vs,[(2*k,2*k+1,2*k+3,2*k+2) for k in range(8)],cloth)
for s in (-1,1):
    line((-1.15,s*.69,2.057),(1.15,s*.69,2.057),.026,brass)
    ball((s*1.15,0,2.57),(.075,)*3,brass)
    for i in range(14):
        a,b=pi*i/14,pi*(i+1)/14
        line((s*1.14,.69*cos(a),2.093+.482*sin(a)),(s*1.14,.69*cos(b),2.093+.482*sin(b)),.027,brass,7)
# hanging enamel sign and sealed letters
for x in (-.312,.312):line((x,.697,2.02),(x,.697,1.77),.013,brass)
box((0,.701,1.735),(.85,.064,.309),brass,.029)
box((0,.743,1.735),(.789,.031,.262),green,.015)
box((0,.767,1.732),(.32,.021,.179),cream,.009)
for s in (-1,1):
    line((s*.159,.788,1.817),(0,.788,1.728),.01,oak)
    ball((s*.292,.779,1.742),(.03,.02,.03),brass)
ball((0,.8,1.723),(.038,.018,.038),canvas)
for i,(x,y,z,w,d,h,m) in enumerate([(-.52,-.15,1.27,.52,.4,.34,green),(-.435,-.143,1.548,.36,.289,.21,canvas),(.04,.077,1.258,.494,.36,.313,cream)]):
    box((x,y,z),(w,d,h),m,.023)
    box((x,y,z),(.065,d+.01,h+.011),brass,.003)
    box((x,y,z),(w+.01,d+.012,.05),honey,.003)
    ball((x,y+d*.5+.013,z),(.049,.025,.049),canvas)
line((.596,0,1.11),(.596,0,1.333),.135,oak,16,.185)
for i in range(10):
    a=tau*i/10
    dx=.596+.185*cos(a);dy=.185*sin(a);z=1.476+rng.random()*.23
    line((.596,0,1.299),(dx,dy,z),.009,green,6)
    ball((dx,dy,z-.14),(.093,.048,.081),leaf)
    for j in range(5):
        b=j*tau/5
        ball((dx+.069*cos(b),dy+.069*sin(b),z),(.061,.059,.045),peach if i%2 else cream)
    ball((dx,dy,z+.026),(.053,.053,.044),brass)
cart=finish('ParcelCart')

# Swept fir boughs with separate irregular snow caps and lifted tips.
line((0,0,0),(0,0,4.4),.205,walnut,12,.043)
for j in range(6):
    radius=1.274-j*.157
    z=.58+j*.582
    n=64
    a0=rng.random()*tau
    detail=[(.915+.128*cos(i*8*tau/n)+rng.random()*.078,.117*sin(i*8*tau/n+.7)+rng.random()*.066) for i in range(n)]
    for snow in [False,True]:
        verts=[];faces=[]
        for k,(r,h) in enumerate([(.018,.04),(.73,.035),(1,.174),(.63,.471),(.38,.786),(.01,1.36)]):
            for i in range(n):
                a=a0+tau*i/n
                f,off=detail[i]
                r1=radius*r*f*(.969 if snow else 1)
                verts.append((r1*cos(a),r1*sin(a),z+h+r*off+(.103+.056*cos(4*a) if snow else 0)))
                if k:
                    v=k*n+i;w=k*n+(i+1)%n
                    faces.append((v-n,w-n,w,v))
        o=mesh(verts,faces,ice if snow else (spruce if j%2 else jade))
        for face in o.data.polygons:face.use_smooth=True
fir=finish('MountainFir')
for obj in [cart,fir]:obj.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(OUT/'postal-props.glb'),export_format='GLB',export_yup=True,export_materials='EXPORT',export_texcoords=False,export_cameras=False,export_lights=False)
# Both game objects need a centered pivot. Space them apart in the editable scene.
fir.location.x=4.15
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'output'/'courier-scenery.blend'),compress=True)
