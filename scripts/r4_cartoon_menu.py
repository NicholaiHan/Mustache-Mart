"""Original Blender menu artwork matching approved chibi retail reference.
No human figures, no pre-rendered AI buttons. All artwork built from meshes,
curves, materials, and studio lighting. Game controls are live HTML."""
import bpy, math, pathlib, json
from mathutils import Vector
# Reuse the established headless render utilities, without executing old scenes.
exec((pathlib.Path.cwd()/'scripts/r3_blender_art.py').read_text().split("clean();palette();grocery();import_robot")[0])
OUT=ROOT/'src'/'r4-art';OUT.mkdir(parents=True,exist_ok=True)
def colors():
    global purple,deep,gold,orange,cream,white,black,cyan,teal,green,card,stone,blue,pink
    purple=mat('Candy purple',(.43,.07,.64),.05,.26)
    deep=mat('Dark plum outline',(.07,.012,.15),.05,.29)
    gold=mat('Golden yellow',(.99,.52,.025),.22,.24)
    orange=mat('Tangerine molded plastic',(.96,.22,.022),.08,.27)
    cream=mat('Vanilla molded plastic',(.96,.84,.65),.05,.29)
    white=mat('White ceramic',(.96,.94,.89),.06,.24)
    black=mat('Midnight visor',(.012,.019,.042),.24,.2)
    cyan=mat('Glowing cyan',(.02,.62,.83),.04,.24,2.1)
    teal=mat('Candy turquoise',(.015,.52,.52),.08,.24)
    green=mat('Leaf green',(.13,.48,.045),0,.38)
    card=mat('Honey carton',(.77,.40,.13),0,.46)
    stone=mat('Warm ivory floor',(.70,.59,.50),.12,.31)
    blue=mat('Blue glass',(.05,.32,.72),.12,.23)
    pink=mat('Warm rose',(.70,.22,.33),.04,.34)
def rounded(name,loc,w,h,r,material,depth=.08):
    # Extruded silhouette: genuine rounded corners despite thin depth.
    c=bpy.data.curves.new(name,'CURVE');c.dimensions='2D';c.fill_mode='BOTH';c.extrude=depth;c.bevel_depth=.025;c.resolution_u=6
    s=c.splines.new('POLY');pts=[]
    for cx,cy,a in [(w/2-r,h/2-r,0),(-w/2+r,h/2-r,90),(-w/2+r,-h/2+r,180),(w/2-r,-h/2+r,270)]:
        for i in range(13):
            t=math.radians(a+i*90/12);pts.append((cx+r*math.cos(t),cy+r*math.sin(t)))
    s.points.add(len(pts)-1)
    for p,(x,y) in zip(s.points,pts):p.co=(x,y,0,1)
    s.use_cyclic_u=True;o=bpy.data.objects.new(name,c);bpy.context.collection.objects.link(o);o.location=loc;o.data.materials.append(material);return o
def tube(name,pts,r,material):
    c=bpy.data.curves.new(name,'CURVE');c.dimensions='3D';c.bevel_depth=r;c.bevel_resolution=4;c.resolution_u=12
    s=c.splines.new('BEZIER');s.bezier_points.add(len(pts)-1)
    for p,co in zip(s.bezier_points,pts):p.co=co;p.handle_left_type=p.handle_right_type='AUTO'
    o=bpy.data.objects.new(name,c);bpy.context.collection.objects.link(o);o.data.materials.append(material);return o
def cyl(name,loc,r,d,m,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=64,radius=r,depth=d,location=loc,rotation=rot);o=bpy.context.object;o.name=name;o.data.materials.append(m);bevel(o,min(.045,d*.22),3)
    for f in o.data.polygons:f.use_smooth=True
    return o
def font_text(name,body,loc,size,m,maxw=None):
    o=textobj(name,body,loc,size,m,extrude=.055)
    f=pathlib.Path('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf')
    if f.exists():o.data.font=bpy.data.fonts.load(str(f),check_existing=True)
    o.data.bevel_depth=.018;bpy.context.view_layer.update()
    if maxw and o.dimensions.x>maxw:o.scale.x*=maxw/o.dimensions.x
    return o
def render_setup(transparent=False):
    studio((.25,.16,.32),transparent)
    sc=bpy.context.scene;sc.cycles.samples=40;sc.cycles.use_denoising=False;sc.world.node_tree.nodes['Background'].inputs[1].default_value=.65
    sc.view_settings.view_transform='Standard';sc.view_settings.exposure=-.35
def lamps():
    area('Cream softbox',(-5,-7,7),(0,0,2),1800,(1,.83,.65),6)
    area('Blue softbox',(6,-4,5),(0,0,2),1250,(.65,.87,1),5)
    area('Golden rim',(1,5,7),(0,0,2),1600,(1,.65,.34),5)
def hero(loc=(0,0,0),scale=1,head_only=False):
    # Deliberately chibi, same cream/orange/black/cyan identity as the game robot.
    before=set(bpy.data.objects)
    sphere('Oversized white helmet',(0,0,2.36),(1.03,.77,.94),white)
    sphere('Black glass visor',(0,-.59,2.31),(.84,.28,.64),black)
    for side in [-1,1]:
        cyl('Orange ear cup',(side*.94,0,2.28),.31,.18,orange,(0,math.pi/2,0))
        cyl('Gold ear inset',(side*1.05,0,2.28),.23,.08,gold,(0,math.pi/2,0))
        x=side*.34
        tube('Happy cyan eye',[(x-.19,-.83,2.35),(x-.13,-.86,2.48),(x,-.88,2.54),(x+.13,-.86,2.48),(x+.19,-.83,2.35)],.065,cyan)
    mustache('Ivory curled mustache',(0,-.88,2.08),.56,white,(math.pi/2,0,0))
    sphere('Orange cap crown',(0,-.05,3.04),(.76,.62,.45),orange)
    sphere('White cap rear',(0,.16,3.02),(.76,.52,.41),white)
    sphere('Orange cap brim',(0,-.59,2.89),(.82,.54,.095),gold)
    mustache('Cap mark',(0,-.63,3.13),.28,white,(math.pi/2,0,0))
    if not head_only:
        sphere('Round torso',(0,0,1.10),(.65,.49,.73),white)
        apron=rounded('Orange apron',(0,-.46,1.10),1.08,.78,.19,orange,.045);apron.rotation_euler.x=math.pi/2
        mustache('Apron insignia',(0,-.54,1.13),.32,white,(math.pi/2,0,0))
        for x in [-.34,.34]:cube('Orange shoulder strap',(x,-.41,1.61),(.16,.13,.38),orange,.06)
        for x in [-.36,.36]:
            sphere('Ivory boot leg',(x,0,.40),(.29,.32,.40),white)
            sphere('Graphite boot',(x,-.14,.15),(.34,.46,.19),black)
        sphere('Left shoulder',(-.64,0,1.48),(.23,.24,.25),black)
        o=sphere('Left sleeve',(-.78,-.03,1.21),(.24,.25,.38),white);o.rotation_euler.y=-.42
        sphere('Left glove',(-.90,-.04,.91),(.24,.23,.23),black)
        sphere('Right shoulder',(.65,0,1.47),(.24,.24,.25),black)
        o=sphere('Waving arm',(.88,-.03,1.73),(.25,.25,.42),white);o.rotation_euler.y=.76
        sphere('Waving glove',(1.13,-.05,2.02),(.25,.24,.25),black)
        for i in range(3):sphere('Waving fingers',(1.19+i*.09,-.09,2.17-i*.045),(.08,.10,.16),black)
    objs=[o for o in bpy.data.objects if o not in before];root=bpy.data.objects.new('Cartoon stocker mascot',None);bpy.context.collection.objects.link(root)
    for o in objs:o.parent=root
    root.location=loc;root.scale=(scale,)*3;root.rotation_euler.z=.10;return root
def carton(loc,scale=1):
    x,y,z=loc;cube('Rounded kraft carton',(x,y,z),(1.5*scale,1.12*scale,1.22*scale),card,.085*scale)
    cube('Flush cream top tape',(x,y,z+.617*scale),(.24*scale,1.11*scale,.016*scale),cream,.006)
    cube('Tape over front seam',(x,y-.565*scale,z+.46*scale),(.24*scale,.016*scale,.30*scale),cream,.006)
    mustache('Purple carton mustache',(x,y-.575*scale,z-.06*scale),.40*scale,deep,(math.pi/2,0,0))
def plant(x,y,z=0):
    cyl('Cream plant pot',(x,y,z+.33),.42,.66,cream)
    for i in range(8):
        a=i*2.4;sphere('Round leaf',(x+.29*math.cos(a),y+.29*math.sin(a),z+.76+(i%3)*.15),(.27,.28,.36),green)
def market():
    cube('Polished tiled floor',(0,3,-.16),(22,26,.30),stone,.02)
    grout=mat('Warm grout',(.35,.23,.26),0,.65)
    for x in range(-10,11):cube('Floor seam',(x,3,-.004),(.014,26,.008),grout,0)
    for y in range(-10,17):cube('Floor seam',(0,y,-.004),(22,.014,.008),grout,0)
    cube('Cream far wall',(0,10,3),(22,.5,6),cream,.12)
    cube('Purple upper fascia',(0,9.68,5.0),(22,.25,1.3),purple,.1)
    cube('Cream ceiling',(0,3,6.3),(22,24,.40),cream,.12)
    for y in [-4,1,6]:cube('Lavender ceiling beam',(0,y,5.92),(22,.37,.42),purple,.11)
    for x in [-6.8,6.8]:
        for j in range(3):
            y=.5+j*3.1
            cube('Rounded cream shelf',(x,y,1.64),(1.55,2.95,3.28),cream,.13)
            cube('Purple shelf base',(x,y,.23),(1.66,3.02,.46),purple,.09)
            for row,h in enumerate([.50,1.22,1.94,2.66]):
                cube('Gold shelf lip',(x,y,h),(1.68,3.03,.12),gold,.04)
                for n in range(6):
                    m=[purple,teal,orange,blue,pink,green][(row+n+j)%6];xx=x-math.copysign(.46,x);yy=y-1.12+n*.45
                    cyl('Colorful grocery can',(xx,yy,h+.29),.18,.43,m)
                    cyl('Cream can cap',(xx,yy,h+.51),.185,.05,cream)
    for x in [-4.9,0,5.0]:
        for y in [-1,5]:
            cyl('Pendant rod',(x,y,5.55),.045,.78,deep)
            sphere('Orange pendant shade',(x,y,5.05),(.66,.66,.36),orange)
            cyl('Glowing pendant diffuser',(x,y,4.86),.50,.065,white)
            area('Pendant warm pool',(x,y,4.77),(x,y,0),180,(1,.77,.42),1.1)
    cube('Checkout purple plinth',(5.8,-2.5,.45),(3.1,1.8,.9),purple,.20)
    cube('Checkout cream counter',(5.8,-2.5,1.12),(3.3,1.95,.48),cream,.20)
    cube('Checkout orange accent',(5.8,-3.47,1.12),(2.9,.035,.13),orange,.015)
    mustache('Checkout logo',(5.8,-3.48,.82),.55,deep,(math.pi/2,0,0))
    cube('Register stand',(5.9,-2.4,1.55),(.24,.25,.55),deep,.08)
    o=cube('Register touchscreen',(5.9,-2.55,1.96),(.92,.22,.65),black,.12);o.rotation_euler.x=-.18
    cube('Register cyan display',(5.9,-2.68,1.96),(.70,.045,.44),cyan,.04)
    for x in [-4.8,4.8]:plant(x,3.8)
    plant(-6.7,-4.4);plant(7.5,-4.2)
    cube('Rear entrance portal',(3.8,9.4,2.05),(3.7,.35,4.1),orange,.18)
    cube('Rear glass doors',(3.8,9.12,1.72),(3.15,.15,3.2),blue,.13)
    cube('Door center jamb',(3.8,8.99,1.73),(.12,.13,3.15),deep,.03)
    mustache('Entrance emblem',(3.8,9.09,3.70),.65,white,(math.pi/2,0,0))
def icon(name,setup,target=(0,0,.8),loc=(3,-6,3.6),ortho=2.8):
    clean();colors();setup();render_setup(True);camera(loc,target,ortho=ortho);lamps();render(name,256,256)
def storefront():
    cube('Store body',(0,0,.68),(1.72,1.02,1.35),cream,.09)
    cube('Store purple base',(0,0,.08),(1.9,1.14,.16),deep,.07)
    cube('Orange fascia',(0,-.04,1.47),(1.83,1.10,.37),orange,.11)
    mustache('Store gold mark',(0,-.61,1.48),.42,white,(math.pi/2,0,0))
    for i in range(7):cube('Striped awning',(-.78+i*.26,-.61,1.20),(.26,.48,.22),orange if i%2==0 else cream,.065)
    for x in [-.59,.59]:cube('Blue window',(x,-.526,.61),(.44,.075,.60),blue,.05)
    cube('Blue door',(0,-.54,.46),(.48,.08,.85),blue,.05)
def money():
    for x,y,n in [(-.46,0,5),(.35,.27,7),(.48,-.40,3)]:
        for i in range(n):cyl('Stacked gold coin',(x,y,.095+i*.135),.40,.12,gold)
    o=cyl('Front embossed dollar coin',(.32,-.74,.56),.43,.12,gold,(math.pi/2,0,0))
    t=textobj('Dollar emboss','$',(.32,-.816,.56),.56,cream,(math.pi/2,0,0),.018)
def clipboard():
    o=rounded('Purple clipboard',(0,0,.06),1.35,1.8,.18,purple,.09)
    rounded('Cream checklist',(0,-.02,.19),1.10,1.47,.10,cream,.025)
    rounded('Gold clip',(0,.72,.26),.56,.28,.10,gold,.05)
    for y in [.34,-.06,-.46]:
        tube('Green check',[(-.38,y,.27),(-.27,y-.11,.27),(-.10,y+.14,.27)],.045,green)
        rounded('Plum checklist line',(.22,y,.255),.49,.085,.04,deep,.009)
def logo():
    rounded('Gold outer plaque',(0,0,0),5.8,2.83,.88,gold,.105)
    rounded('Purple inner plaque',(0,0,.16),5.56,2.59,.78,purple,.10)
    mustache('Oversized gold crown mustache',(0,1.24,.32),1.15,gold)
    for body,y,size,col,w in [('Mustache',.44,.94,white,4.98),('Mart',-.51,1.05,gold,3.6)]:
        a=font_text('Deep letter extrusion '+body,body,(0,y-.035,.29),size,deep,w);a.data.extrude=.09;a.data.bevel_depth=.032
        font_text('Glossy title '+body,body,(0,y,.41),size,col,w)
    mustache('Bottom white mustache',(0,-1.11,.38),.68,white)
def button(name,maker,shape):
    clean();colors();m=maker()
    rounded('Dark outline',(0,0,0),5.45,1.16,.56,deep,.07)
    rounded('Cream gold rim',(0,0,.105),5.32,1.04,.51,cream,.065)
    rounded('Candy face',(0,0,.20),5.15,.88,.43,m,.065)
    # Raised sculptural button glyphs; text supplied by functional HTML.
    x=-2.00
    if shape=='play':
        tube('Play triangle',[(x-.12,-.23,.32),(x+.24,0,.32),(x-.12,.23,.32),(x-.12,-.23,.32)],.078,white)
    elif shape=='plus':
        rounded('Horizontal plus',(x,0,.33),.52,.14,.065,white,.03);rounded('Vertical plus',(x,0,.35),.14,.52,.065,white,.03)
    elif shape=='folder':
        rounded('Folder tab',(x-.12,.18,.33),.29,.20,.055,cream,.035);rounded('Folder body',(x,0,.36),.55,.38,.065,cream,.04)
    else:
        for i in range(8):
            a=i*math.tau/8;o=cube('Gear tooth',(x+.21*math.cos(a),.21*math.sin(a),.35),(.15,.15,.10),deep,.025);o.rotation_euler.z=a
        cyl('Gear wheel',(x,0,.36),.225,.10,deep);cyl('Gear center',(x,0,.43),.095,.045,cream)
    render_setup(True);camera((0,0,9),(0,0,0),ortho=5.65)
    area('Gloss key',(-2,4,5),(0,0,0),650,(1,.92,.77),4);area('Gloss fill',(3,-2,4),(0,0,0),350,(.80,.88,1),3)
    render(name,640,148)
clean();colors();market();hero((-4.65,-4.1,0),1.22);render_setup();camera((0,-13,3.4),(0,2,2.55),lens=32);lamps()
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'cartoon-menu.blend'));render('title.png',1280,720)
clean();colors();logo();render_setup(True);camera((0,0,10),(0,0,.1),ortho=6.20);area('Logo highlight',(-3,4,6),(0,0,0),1100,(1,.83,.52),5);area('Logo fill',(3,-2,4),(0,0,0),550,(.82,.85,1),4)
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'cartoon-logo.blend'));render('logo.png',900,500)
icon('floor.png',storefront,target=(0,0,.88),ortho=2.55)
icon('balance.png',money,target=(0,0,.55),ortho=2.50)
icon('wages.png',clipboard,target=(0,0,0),loc=(1.6,-.8,6),ortho=2.25)
icon('carrying.png',lambda:carton((0,0,.63)),target=(0,0,.63),ortho=2.32)
icon('robots.png',lambda:hero(head_only=True),target=(0,0,2.56),loc=(.3,-6,2.9),ortho=2.42)
icon('loading.png',lambda:hero(),target=(0,0,1.65),loc=(.3,-6,2.35),ortho=3.8)
button('continue.png',lambda:gold,'play')
button('new.png',lambda:purple,'plus')
button('saved.png',lambda:teal,'folder')
button('settings.png',lambda:cream,'gear')
keys=['title','logo','floor','balance','wages','carrying','robots','loading','continue','new','saved','settings']
manifest={k:'src/r4-art/'+k+'.png' for k in keys};manifest['source']='Blender '+bpy.app.version_string
(ROOT/'src/mm-r4-cartoon-art.mjs').write_text('// Generated Blender cartoon interface artwork.\nexport const R4_ART='+json.dumps(manifest,separators=(',',':'))+';\n')
print('R4 CARTOON BLENDER COMPLETE',len(keys),'PNG artwork assets')
