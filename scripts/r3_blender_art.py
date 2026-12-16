"""Reproduce the approved purple/gold visual direction in Blender.
Actual R1 GLB meshes are imported, not replaced with a stock illustration.
Outputs the rendered title, loading art, logo, resource icons and evaluated
coin relief geometry. Run with blender -b -t 4 --python-exit-code 1 --python scripts/r3_blender_art.py.
"""
import bpy, math, json, re, base64, zlib, pathlib, hashlib, tempfile
from mathutils import Vector, Matrix
ROOT=pathlib.Path.cwd()
OUT=ROOT/'src'/'r3-art'; OUT.mkdir(parents=True,exist_ok=True)
raw=''.join(re.search(r"export default '([^']+)'", (ROOT/'src'/f'mm-r1-data-{i}.mjs').read_text()).group(1) for i in range(4))
robot_data=zlib.decompress(base64.b64decode(raw))
assert hashlib.sha256(robot_data).hexdigest()=='9b3073ba4cbc7fd2d3efffcbd91ec2997d0d41505977baae78e1332d2e0fece3'
robot_file=pathlib.Path(tempfile.gettempdir())/'mm-r1-original.glb'; robot_file.write_bytes(robot_data)
def clean():
    bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
    for material in list(bpy.data.materials):
        if not material.users: bpy.data.materials.remove(material)
def mat(name,color,metal=0,rough=.35,em=0):
    m=bpy.data.materials.new(name); m.diffuse_color=(*color,1);m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*color,1);p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough
    if em:
        for key in ['Emission Color','Emission']:
            if key in p.inputs:p.inputs[key].default_value=(*color,1);break
        if 'Emission Strength' in p.inputs:p.inputs['Emission Strength'].default_value=em
    return m
def palette():
    global purple,gold,cream,black,blue,card,cyan,stone,white
    purple=mat('Deep purple enamel',(.16,.055,.28),.15,.29)
    gold=mat('Gold plated brass',(.85,.43,.055),.78,.23)
    cream=mat('Ivory molded ceramic',(.88,.83,.72),.08,.31)
    black=mat('Graphite',(.024,.028,.045),.15,.31)
    blue=mat('Manager cobalt',(.035,.18,.60),.18,.3)
    card=mat('Kraft carton',(.62,.32,.12),0,.72)
    cyan=mat('Cyan accent',(.025,.65,.9),.05,.25,2)
    stone=mat('Porcelain floor',(.52,.50,.56),.15,.29)
    white=mat('Letter enamel',(.98,.94,.83),.1,.28)
def bevel(o,amount=.06,segments=4):
    b=o.modifiers.new('Machined rounded edges','BEVEL');b.width=amount;b.segments=segments
    try:
        if hasattr(o.data,'use_auto_smooth'):o.data.use_auto_smooth=True
        n=o.modifiers.new('Weighted corner normals','WEIGHTED_NORMAL')
    except:pass
def cube(name,loc,size,material,rad=.05):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc);o=bpy.context.object;o.name=name;o.dimensions=size;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(material)
    if rad:bevel(o,rad)
    return o
def sphere(name,loc,scale,material):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=16,location=loc);o=bpy.context.object;o.name=name;o.scale=scale;o.data.materials.append(material)
    for p in o.data.polygons:p.use_smooth=True
    return o
def textobj(name,body,loc,size,material,rotation=(0,0,0),extrude=.025):
    c=bpy.data.curves.new(name,'FONT');c.body=body;c.align_x='CENTER';c.align_y='CENTER';c.size=size;c.extrude=extrude;c.bevel_depth=.009;c.resolution_u=8
    o=bpy.data.objects.new(name,c);bpy.context.collection.objects.link(o);o.location=loc;o.rotation_euler=rotation;o.data.materials.append(material);return o
def mustache(name,loc,scale,material,rotation=(0,0,0)):
    # Closed sculpted silhouette with curled tips; dimensional bevel, not a glyph.
    coords=[(0,.035),(-.22,.19),(-.48,.11),(-.70,.02),(-.87,.19),(-.94,.34),(-.95,-.05),(-.68,-.25),(-.35,-.22),(0,-.08),(.35,-.22),(.68,-.25),(.95,-.05),(.94,.34),(.87,.19),(.70,.02),(.48,.11),(.22,.19)]
    c=bpy.data.curves.new(name,'CURVE');c.dimensions='2D';c.fill_mode='BOTH';c.extrude=.028;c.bevel_depth=.017;c.resolution_u=12
    s=c.splines.new('BEZIER');s.bezier_points.add(len(coords)-1)
    for p,(x,y) in zip(s.bezier_points,coords):p.co=(x,y,0);p.handle_left_type=p.handle_right_type='AUTO'
    s.use_cyclic_u=True;o=bpy.data.objects.new(name,c);bpy.context.collection.objects.link(o);o.location=loc;o.scale=(scale,)*3;o.rotation_euler=rotation;o.data.materials.append(material);return o
def point_at(o,target):o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
def area(name,loc,target,power,color,size):
    d=bpy.data.lights.new(name,'AREA');d.energy=power;d.color=color;d.shape='DISK';d.size=size;o=bpy.data.objects.new(name,d);bpy.context.collection.objects.link(o);o.location=loc;point_at(o,target)
def camera(loc,target,lens=48,ortho=None):
    d=bpy.data.cameras.new('Studio lens');o=bpy.data.objects.new('Studio camera',d);bpy.context.collection.objects.link(o);o.location=loc;point_at(o,target);d.lens=lens
    if ortho:d.type='ORTHO';d.ortho_scale=ortho
    bpy.context.scene.camera=o
def studio(bg=(.10,.045,.16),transparent=False):
    sc=bpy.context.scene;sc.world=bpy.data.worlds.new('Studio world');sc.world.use_nodes=True;sc.world.node_tree.nodes['Background'].inputs[0].default_value=(*bg,1);sc.world.node_tree.nodes['Background'].inputs[1].default_value=.45
    sc.render.engine='CYCLES';sc.cycles.samples=32;sc.cycles.use_denoising=False;sc.render.film_transparent=transparent
    sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_mode='RGBA' if transparent else 'RGB'
    try:sc.view_settings.view_transform='AgX'
    except:sc.view_settings.view_transform='Filmic'
def render(name,w,h):
    sc=bpy.context.scene;sc.render.resolution_x=w;sc.render.resolution_y=h;sc.render.resolution_percentage=100;sc.render.filepath=str(OUT/name);bpy.ops.render.render(write_still=True)
    assert (OUT/name).stat().st_size>1000
def import_robot(name,loc,height,manager=False,angle=0):
    before=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=str(robot_file));objs=[o for o in bpy.data.objects if o not in before]
    # Use the original approved hierarchy, excluding cargo and its descendants for Mike.
    for o in objs:
        if any('crate' in n.lower() for n in [o.name,*[a.name for a in ancestors(o)]]):
            if manager:o.hide_render=True
        if manager and o.type=='MESH':
            for slot in o.material_slots:
                if slot.material and 'Tangerine trim' in slot.material.name:slot.material=blue
    roots=[o for o in objs if o.parent not in objs];bpy.context.view_layer.update()
    pts=[o.matrix_world@Vector(v) for o in objs if o.type=='MESH' and not o.hide_render for v in o.bound_box]
    minz=min(p.z for p in pts);maxz=max(p.z for p in pts);cx=(min(p.x for p in pts)+max(p.x for p in pts))/2;cy=(min(p.y for p in pts)+max(p.y for p in pts))/2
    root=bpy.data.objects.new(name,None);bpy.context.collection.objects.link(root)
    for o in roots:o.parent=root
    scale=height/max(.001,maxz-minz);root.scale=(scale,)*3;root.rotation_euler.z=angle
    root.location=Vector(loc)-root.rotation_euler.to_matrix()@Vector((cx*scale,cy*scale,minz*scale))
    return root
def ancestors(o):
    result=[];p=o.parent
    while p:result.append(p);p=p.parent
    return result
def sign(loc,scale=1):
    x,y,z=loc;cube('Purple branded sign',(x,y,z),(4.9*scale,.24*scale,1.8*scale),purple,.17*scale)
    mustache('Gold logo mustache',(x,y-.19*scale,z+.55*scale),.54*scale,gold,(math.pi/2,0,0))
    textobj('Mustache Mart','Mustache Mart',(x,y-.19*scale,z-.05*scale),.56*scale,white,(math.pi/2,0,0),.045*scale)
def grocery():
    cube('Porcelain showroom',(0,1,-.12),(24,24,.20),stone,.01)
    for x in range(-10,11,2):cube('Fine floor grout',(x,0,-.012),(.018,20,.008),black,0)
    for y in range(-8,11,2):cube('Fine floor grout',(0,y,-.012),(22,.018,.008),black,0)
    cube('Back wall',(0,8,3),(15,.45,6),cream,.15)
    cube('Purple storefront header',(0,7.65,4.6),(8,.5,2.35),purple,.28)
    sign((0,7.31,4.7),1.25)
    for side in [-1,1]:
        for i,y in enumerate([-1.0,2.1,5.2]):
            x=side*(4.0+i*.28);cube('Shelf casing',(x,y,1.45),(1.45,2.9,2.9),cream,.13)
            for h in [.42,1.08,1.74,2.40]:
                cube('Shelf deck',(x,y,h),(1.55,3.05,.14),gold,.04)
                for j in range(6):
                    color=[purple,blue,card,cyan][(i+j)%4]
                    cube('Packed product',(x-side*.38,y-1.15+j*.45,h+.25),(.35,.32,.40),color,.035)
    for x in [-3,0,3]:cube('Light strip',(x,2,5.9),(1.9,5.5,.12),cyan,.04)
def light_scene():
    area('Warm key',(-4,-5,7),(0,0,1.5),1500,(1,.76,.42),5)
    area('Cool fill',(5,-2,4),(0,0,1.3),950,(.44,.76,1),5)
    area('Gold rim',(0,5,6),(0,0,1.5),1800,(1,.55,.16),4)
def coin_body():
    bpy.ops.mesh.primitive_cylinder_add(vertices=96,radius=1,depth=.16);o=bpy.context.object;o.name='Gold mint coin';o.data.materials.append(gold);bevel(o,.025,4)
    for side in [-1,1]:
        bpy.ops.mesh.primitive_torus_add(major_segments=96,minor_segments=12,major_radius=.88,minor_radius=.024,location=(0,0,side*.084));bpy.context.object.data.materials.append(gold);bpy.context.object.name='Raised gold rim'
    for i in range(80):
        a=i*math.tau/80;o=cube('Reeded edge',(math.cos(a)*.993,math.sin(a)*.993,0),(.022,.038,.118),gold,.004);o.rotation_euler.z=a
    mustache('Heads relief',(0,0,.102),.52,cream)
    textobj('Heads mint lettering','HEADS',(0,-.60,.102),.18,cream,extrude=.012)
    textobj('Mint brand','MUSTACHE MART',(0,.60,.102),.125,cream,extrude=.009)
    # Tails face uses the carton emblem and is physically modeled on the reverse.
    rot=(math.pi,0,0)
    cube('Tails carton relief',(0,0,-.115),(.69,.58,.07),gold,.035)
    mustache('Tails carton mark',(0,0,-.16),.26,cream,rot)
    textobj('Tails mint lettering','TAILS',(0,.60,-.102),.18,cream,rot,.012)
def export_coin():
    # Evaluated, triangulated meshes transformed from Blender Z-up to Three Y-up.
    bpy.context.view_layer.update();deps=bpy.context.evaluated_depsgraph_get()
    batches={}
    for o in bpy.context.scene.objects:
        if o.type not in {'MESH','CURVE','FONT'}:continue
        eo=o.evaluated_get(deps);mesh=eo.to_mesh();mesh.calc_loop_triangles()
        for tri in mesh.loop_triangles:
            ma=mesh.materials[tri.material_index] if len(mesh.materials)>tri.material_index else gold
            key=ma.name;b=batches.setdefault(key,{'name':key,'color':list(ma.diffuse_color[:3]),'metalness':.75 if ma==gold else .15,'roughness':.26,'positions':[],'normals':[]})
            for li in tri.loops:
                v=mesh.vertices[mesh.loops[li].vertex_index];p=o.matrix_world@v.co;n=(o.matrix_world.to_3x3().inverted().transposed()@v.normal).normalized()
                b['positions'].extend(round(x,5) for x in (p.x,p.z,-p.y));b['normals'].extend(round(x,5) for x in (n.x,n.z,-n.y))
        eo.to_mesh_clear()
    return list(batches.values())
def icon_scene(name,setup):
    clean();palette();setup();studio(transparent=True);camera((3,-5,3.4),(0,0,.25),ortho=2.8);light_scene();render(name,160,160)
clean();palette();grocery();import_robot('Hero manager',(0,-1.5,0),2.55,True,-.10);import_robot('Stocker left',(-2.4,1.9,0),1.9,False,.15);import_robot('Stocker right',(2.7,2.5,0),1.8,False,-.26);studio();camera((4.1,-8.2,3.2),(0,1,2.0),44);light_scene();render('title.png',720,790)
clean();palette();import_robot('Loading stocker',(0,0,0),2.4,False,-.1);studio(transparent=True);camera((3,-6,2.8),(0,0,1.15),ortho=3.3);light_scene();render('loading.png',420,420)
clean();palette();cube('Logo plaque',(0,0,0),(4.7,2.2,.22),purple,.20);mustache('Logo mustache',(0,.72,.19),.85,gold);textobj('Mustache','Mustache',(0,.05,.19),.73,white);textobj('Mart','Mart',(0,-.62,.19),.73,gold);studio(transparent=True);camera((0,0,8),(0,0,0),ortho=5.2);area('Logo key',(-3,4,6),(0,0,0),500,(1,.8,.48),4);area('Logo fill',(3,-2,4),(0,0,0),250,(.8,.8,1),3);render('logo.png',640,350)
clean();palette();coin_body();coin=export_coin();assert sum(len(b['positions']) for b in coin)>1000
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'cinematic-coin.blend'))
bpy.ops.export_scene.gltf(filepath=str(OUT/'cinematic-coin.glb'),export_format='GLB')
studio(transparent=True);camera((2.6,-3.5,4.6),(0,0,0),ortho=2.7);light_scene();render('balance.png',160,160)
icon_scene('wages.png',lambda:(cube('Purple clipboard',(0,0,.04),(1.2,1.55,.17),purple,.10),cube('Paper',(0,0,.16),(.98,1.24,.06),white,.03),cube('Gold clip',(0,.63,.24),(.48,.20,.13),gold,.06),mustache('Payroll emblem',(0,-.1,.22),.38,gold)))
icon_scene('carrying.png',lambda:(cube('Kraft carton',(0,0,.18),(1.35,1.16,1.2),card,.045),cube('Flush tape',(0,0,.785),(.22,1.16,.012),cream,.004),mustache('Printed mustache',(0,-.587,.24),.42,purple,(math.pi/2,0,0))))
clean();palette();import_robot('HUD head robot',(0,0,0),2.1,False);studio(transparent=True);camera((0,-5,1.9),(0,0,1.38),ortho=1.9);light_scene();render('robots.png',160,160)
manifest={'title':'src/r3-art/title.png','loading':'src/r3-art/loading.png','logo':'src/r3-art/logo.png','balance':'src/r3-art/balance.png','wages':'src/r3-art/wages.png','carrying':'src/r3-art/carrying.png','robots':'src/r3-art/robots.png','coin':coin,'source':'Blender '+bpy.app.version_string}
(ROOT/'src'/'mm-r3-blender-art.mjs').write_text('// Generated from evaluated Blender scene; do not hand-edit.\nexport const R3_ART='+json.dumps(manifest,separators=(',',':'))+';\n')
print('BLENDER R3 COMPLETE',len(coin),'material batches')
