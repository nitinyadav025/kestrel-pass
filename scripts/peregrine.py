"""Build an editable S6 in metres. Export just the evaluated aero meshes."""
import bpy, bmesh, json, sys, os, base64, struct
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
materials = {}
def material(rgb, finish):
    key = (*rgb, finish)
    if key in materials: return materials[key]
    name = {1:'Racing green', 18:'Carbon twill', 29:'Alloy', 12:'Side glass', 31:'Rubber', 6:'Brake', 33:'Windshield'}.get(finish,'Trim')
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*rgb,1)
    bs = mat.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value = mat.diffuse_color
    bs.inputs['Metallic'].default_value = .78 if finish in (1,3,29,34) else .1
    bs.inputs['Roughness'].default_value = .18 if finish in (1,12,33,34) else .39
    if finish in (12,22,33): bs.inputs['Transmission Weight'].default_value = .72
    if finish in (1,34): bs.inputs['Coat Weight'].default_value = .9
    materials[key] = mat
    return mat

def mesh(name, verts, faces):
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    obj = bpy.data.objects.new(name,data)
    scene.collection.objects.link(obj)
    return obj
with open(sys.argv[-1]) as source:
    for part in json.load(source):
        ob = mesh(part['label'],part['vertices'],part['faces'])
        slots = {}
        for poly, tone in zip(ob.data.polygons,part['colors']):
            mat = material(tone[:3],tone[3])
            if mat not in slots:
                slots[mat] = len(slots)
                ob.data.materials.append(mat)
            poly.material_index = slots[mat]
            poly.use_smooth = tone[3] in (1,12,14,22,30,31,33,34)
        ob.data.validate()
        if part['label']=='Coachwork': body=ob
bpy.context.view_layer.update()
# Sweep a closed cross section through stations. Game x,y,z becomes Blender x,-z,y.
kit=[]
def loft(name, rings, finish=18, bevel=0):
    n=len(rings[0])
    faces=[list(reversed(range(n))),list(range((len(rings)-1)*n,len(rings)*n))]
    for j in range(len(rings)-1):
        for i in range(n):
            a=j*n+i
            b=j*n+(i+1)%n
            faces.append([a,b,b+n,a+n])
    ob=mesh(name,[(x,-z,y) for ring in rings for x,y,z in ring],faces)
    bm=bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.materials.append(material({18:[.012,.016,.021],2:[.053,.061,.071],29:[.49,.42,.26]}[finish],finish))
    if bevel:
        edge=ob.modifiers.new('Milled edges','BEVEL')
        edge.width=bevel
        edge.segments=2
        edge.angle_limit=.57
    ob['finish']=finish
    kit.append(ob)

section=[(0,0),(.045,.009),(.22,.013),(.45,.01),(.75,.018),(1,.035),(.99,.028),(.56,-.009),(.22,-.02),(.04,-.01)]
for name,h,z,c in [('Main airfoil',1.153,1.901,.256),('Slotted flap',1.194,2.137,.118)]:
    rings=[]
    for i in range(-12,13):
        u=i/12
        rings.append([(.922*u,h+.032*u**4+y*c/.256,z+c*t-.046*u*u) for t,y in section])
    loft(name,rings)
def ground(x,z):
    hit,p,_,_=body.ray_cast(Vector((x,-z,2)),Vector((0,0,-1)))
    assert hit
    return p.z
for s in [-1,1]:
    def panel(name,x,path,width,finish=18):
        loft(name,[[(s*(x+dx),y,z) for z,y in path] for dx in (-width,width)],finish,.003)
    panel('Swan neck',.49,[(1.79,.86),(1.905,.86),(1.855,1.101),(1.89,1.17),(2.023,1.166),(2.028,1.194),(1.864,1.201),(1.803,1.133)],.014,2)
    panel('End fence',.922,[(1.84,1.16),(1.9,1.231),(2.184,1.296),(2.222,1.266),(2.183,1.117),(2.036,1.098),(1.862,1.127)],.007)
    panel('Champagne inlay',.93,[(1.9,1.198),(2.186,1.265),(2.185,1.251),(1.924,1.195)],.001,29)
    for name,z0,x0,length,width in [('Hood extractor',-1.951,.215,.503,.125),('Fender gills',-1.666,.758,.328,.076)]:
        def section_at(t,lift):
            z=z0+length*t
            x=x0+.068*t
            w=width*(.69+.31*t)*(.77 if t in (0,1) else 1)
            return [(s*(x+w*k),ground(s*(x+w*k),z)+lift+dy,z) for k,dy in [(-1,-.011),(-1,0),(-.5,.002),(0,.003),(.5,.002),(1,0),(1,-.011)]]
        loft(name,[section_at(i/10,.006) for i in range(11)])
        for j in range(5):
            t=.11+j*.173
            loft('Extractor vane',[section_at(t,.008),section_at(t+.071,.023),section_at(t+.08,.022)],2)
bpy.context.view_layer.update()
payload=bytearray()
for obj in kit:
    # The right-hand fittings are mirrored by the game at load time.
    if all(v.co.x>0 for v in obj.data.vertices): continue
    geo=obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    geo.calc_loop_triangles()
    xyz=[round(a*10000) for v in geo.vertices for a in (v.co.x,v.co.z,-v.co.y)]
    indices=[i for tri in geo.loop_triangles for i in tri.vertices]
    payload.extend(struct.pack('<HHH',obj['finish']+(256 if all(v.co.x<0 for v in obj.data.vertices) else 0),len(xyz),len(indices)))
    payload.extend(struct.pack('<%dh'%len(xyz),*xyz))
    payload.extend(struct.pack('<%dH'%len(indices),*indices))
with open('src/vehicles/aero.json','w') as dest:
    json.dump(base64.b64encode(payload).decode(),dest,separators=(',',':'))
    dest.write('\n')
scene.world=bpy.data.worlds.new('Studio')
scene.world.color=(.28,.31,.36)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('art/Peregrine-S6.blend'),compress=True)
