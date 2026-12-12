import * as THREE from 'three';
import {polishedTileTexture,matteWallTexture,productTexture,cartonTexture} from './textures.js';
import {addPackedCarton,addInventoryPallet,cartonMaterials} from './carton-model.js';
import {AISLES,BAYS,TIERS,SLOTS,CELLS_PER_FLOOR,DOCK,WAREHOUSE_CRATE_SOURCES,WAREHOUSE_STORAGE_LAYOUT,MAP_WIDTH_MULTIPLIER,aisleX,bayZ,decode,floorLabel} from './rules.mjs';
import {PAYROLL_LAYOUT as PAY} from './collision.mjs';
// Architecture, walls, supermarket service counters, shelves, products.
// The factory owns shelf rendering buffers so other systems never modify them directly.
export function createEnvironment({s,scene,add,cube,round,roundedGeo,textLabel,toon,dummy,color,goods,pastel,FLOOR_W,FLOOR_D,CEILING_Y,RACK_HEIGHT,TIER_Y,makeMike}){
let meshes=[],productAccents=[],mikeModel=null;
function itemGeometry(type){
 // Product silhouettes match the product, not a repeated oval Lathe blob.
 // Each geometry rests on Y=0 so the existing shelf placement is unchanged.
 if(type===0||type===4){
  // Soup and soda cans have straight sides, flat metal ends and a real rim.
  const height=type===0?.40:.44;
  const can=new THREE.CylinderGeometry(type===0?.18:.16,type===0?.18:.16,height,20,1,false);
  can.translate(0,height/2,0);can.userData={productShape:'can'};
  return can;
 }
 if(type===3){
  // A cereal product is a crisp rectangular carton, not a curved bottle.
  const carton=new THREE.BoxGeometry(.37,.55,.23);
  carton.translate(0,.275,0);carton.userData={productShape:'cereal-box'};
  return carton;
 }
 const points=type===1?[
  [0,0],[.155,0],[.158,.035],[.158,.315],[.138,.375],
  [.076,.415],[.076,.50],[.084,.52],[.084,.545],[0,.545]
 ]:[
  [0,0],[.165,0],[.165,.045],[.16,.34],[.13,.405],
  [.062,.46],[.062,.61],[.075,.625],[.075,.65],[0,.65]
 ];
 const bottle=new THREE.LatheGeometry(points.map(([radius,y])=>new THREE.Vector2(radius,y)),22);
 bottle.userData={productShape:type===1?'water-bottle-with-neck':'wine-bottle-with-neck'};
 return bottle;
}
// Detailed packaging finishes share the main product's instance positions.
// Only 10 extra instanced draws for thousands of cans, bottles and cartons.
function productAccentGeometry(type,secondary=false){
 if(type===0||type===4){
  const radius=type===0?.18:.16,height=type===0?.40:.44;
  if(secondary){
   const ring=new THREE.TorusGeometry(radius-.015,.012,6,24);
   ring.rotateX(Math.PI/2);ring.translate(0,.019,0);
   return ring;
  }
  const lid=new THREE.CylinderGeometry(radius-.018,radius-.018,.017,24);
  lid.translate(0,height+.002,0);return lid;
 }
 if(type===3){
  const fold=new THREE.BoxGeometry(.36,.025,.23);
  fold.translate(0,secondary?.018:.55,0);return fold;
 }
 const water=type===1,top=water?.545:.65;
 if(secondary){
  const collar=new THREE.TorusGeometry(water?.08:.07,.012,7,22);
  collar.rotateX(Math.PI/2);collar.translate(0,top-.07,0);
  return collar;
 }
 const lid=new THREE.CylinderGeometry(water?.087:.075,water?.087:.075,water?.055:.075,22);
 lid.translate(0,top+.018,0);return lid;
}
function contactShadowMaterial(opacity=.18){
 const c=document.createElement('canvas');c.width=c.height=128;
 const ctx=c.getContext('2d'),grad=ctx.createRadialGradient(64,64,10,64,64,61);
 grad.addColorStop(0,'rgba(23,23,20,.70)');
 grad.addColorStop(.55,'rgba(23,23,20,.45)');
 grad.addColorStop(1,'rgba(23,23,20,0)');
 ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);
 const tex=new THREE.CanvasTexture(c);
 return new THREE.MeshBasicMaterial({map:tex,transparent:true,opacity,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
}
function contactShadow(x,z,w,d,opacity=.18){
 const shadow=add(new THREE.Mesh(new THREE.PlaneGeometry(w,d),contactShadowMaterial(opacity)));
 shadow.rotation.x=-Math.PI/2;shadow.position.set(x,.018,z);
}
// One offline-rendered "photographic" employee portrait per floor. Mike's
// ceramic robot head, white pixel eyes, and white mustache match his 3D model.
// Each of the 15 jobs uses a unique pose, work prop, and color-graded backdrop.
const MIKE_PORTRAIT_JOBS=[
 ['CLOSING SHIFT','Checking the sales ledger','#537978','ledger'],
 ['STOCKING STAR','Unpacking the first delivery','#846d59','box'],
 ['QUALITY CONTROL','Inspecting the shelves','#667d8c','scanner'],
 ['SAFETY LEAD','Checking emergency equipment','#7f695e','clipboard'],
 ['ORDER EXPERT','Filling customer orders','#65765c','parcel'],
 ['NIGHT OPERATIONS','Running the night inventory','#5c667f','tablet'],
 ['MAINTENANCE PRO','Fixing a stocking robot','#8a7859','wrench'],
 ['FLOOR MANAGER','Leading a team meeting','#6b8180','clipboard'],
 ['DELIVERY CHAMP','Scanning incoming pallets','#8a7366','scanner'],
 ['CLEAN AISLES','Polishing the checkout lane','#708678','cloth'],
 ['INVENTORY HERO','Counting warehouse stock','#66707d','ledger'],
 ['AUTOMATION ACE','Calibrating the conveyor','#8b7a60','wrench'],
 ['CUSTOMER SERVICE','Helping a shopper','#806c7a','parcel'],
 ['PRECISION PICKER','Verifying product labels','#668684','tablet'],
 ['GRAND OPENING','Preparing the final inspection','#ac8558','clipboard']
];
function mikePortraitCanvas(floor){
 const [award,activity,accent,prop]=MIKE_PORTRAIT_JOBS[floor];
 const canvas=document.createElement('canvas');canvas.width=720;canvas.height=860;
 const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height,seed=floor+1;
 const rect=(x,y,width,height,fill)=>{ctx.fillStyle=fill;ctx.fillRect(x,y,width,height);};
 const ellipse=(x,y,rx,ry,fill)=>{ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();};
 const line=(a,b,c,d,width,color)=>{ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(c,d);ctx.lineWidth=width;ctx.strokeStyle=color;ctx.lineCap='round';ctx.stroke();};
 const rounded=(x,y,width,height,r,fill)=>{
  ctx.fillStyle=fill;ctx.beginPath();ctx.roundRect(x,y,width,height,r);ctx.fill();
 };
 const gradient=ctx.createLinearGradient(0,0,w,h);
 gradient.addColorStop(0,'#1c3137');gradient.addColorStop(.48,accent);gradient.addColorStop(1,'#192c33');
 rect(0,0,w,h,gradient);
 // Soft-focus store background: every floor gets a different rack arrangement.
 for(let i=0;i<8;i++){
  const x=((i*151+seed*43)%890)-80,y=95+((i*93+seed*37)%380);
  ctx.globalAlpha=.11+(i%3)*.02;
  rounded(x,y,72+(i%3)*25,290+(i%2)*90,9,i%2?'#fff4d7':'#101f26');
  for(let j=0;j<5;j++)rect(x+7,y+28+j*49,62,.008*400,'#f0eed7');
 }
 ctx.globalAlpha=1;
 // Overhead industrial lights create studio-photo highlights.
 for(let i=0;i<3;i++){
  const x=100+i*255+((seed*17)%50);
  const glow=ctx.createRadialGradient(x,75,5,x,75,190);
  glow.addColorStop(0,'rgba(255,247,218,.31)');glow.addColorStop(1,'rgba(255,247,218,0)');
  rect(x-190,-115,380,380,glow);
 }
 const spotlight=ctx.createRadialGradient(345,425,50,345,455,500);
 spotlight.addColorStop(0,'rgba(247,239,219,.22)');spotlight.addColorStop(1,'rgba(4,16,20,.42)');
 rect(0,0,w,h,spotlight);
 // Environmental prop: loading racks, checkout scanners, ledgers, etc.
 const tilt=(seed%5-2)*.065,look=(seed%3-1)*16;
 const body=ctx.createLinearGradient(200,430,525,775);
 body.addColorStop(0,'#faf6e8');body.addColorStop(.46,'#d8e4df');body.addColorStop(1,'#8fada9');
 ctx.save();ctx.translate(360,0);ctx.rotate(tilt);ctx.translate(-360,0);
 // Back arm: active working pose differs per floor, not a repeated portrait.
 const raised=seed%3===0,handY=raised?350:560,handX=seed%2===0?575:143;
 line(266,588,handX,handY,77,'#829a9c');
 line(266,588,handX,handY,53,'#e2e5db');
 ellipse(handX,handY,44,37,'#384b50');
 // Mike's angular, ceramic body.
 rounded(197,515,321,330,93,body);
 rounded(230,562,255,145,38,'#e5e7dd');
 rounded(274,581,173,38,12,'#30494d');
 rounded(313,595,96,10,5,'#a6e3d3');
 rounded(325,706,77,38,8,'#b99b68');
 ctx.fillStyle='#354548';ctx.font='bold 23px system-ui';ctx.textAlign='center';ctx.fillText('M I K E',363,732);
 // Polished articulated neck, bronzed collar, and robot head casing.
 rounded(300,466,115,96,18,'#4a6265');rounded(289,499,136,28,11,'#b3945d');
 const skull=ctx.createLinearGradient(242,190,520,390);
 skull.addColorStop(0,'#ffffff');skull.addColorStop(.52,'#e8ede7');skull.addColorStop(1,'#93aaa7');
 rounded(221+look,186,278,302,58,skull);
 rounded(232+look,198,256,27,13,'#fefbf2');
 rounded(246+look,256,228,157,35,'#1b3036');
 rounded(254+look,261,210,112,19,'#15252b');
 // Digital pixel-matrix eyes, using the same white bars as Mike's 3D face.
 for(const ex of [304+look,416+look]){
  for(let row=0;row<3;row++)for(let col=0;col<4;col++){
   if(row===1||(row===0&&(col===1||col===2)))
    rounded(ex+(col-1.5)*10,298+(row-1)*11,9,9,2,'#eaffff');
  }
 }
 // His trademark flat white twin-tip mustache on black glass.
 ctx.strokeStyle='#fdfdf5';ctx.lineWidth=14;ctx.lineCap='round';
 ctx.beginPath();ctx.moveTo(350+look,365);ctx.quadraticCurveTo(321+look,387,282+look,364);
 ctx.moveTo(350+look,365);ctx.quadraticCurveTo(386+look,387,427+look,355);ctx.stroke();
 ctx.strokeStyle='#9aefde';ctx.lineWidth=4;line(326+look,396,373+look,396,4,'#a6eee0');
 rounded(272+look,227,170,9,4,'#bd9e6b');
 // Foreground hand and the specific work object make every scene unique.
 const workHandY=590-((seed*31)%125);
 line(482,588,555,workHandY,64,'#849b9d');
 line(482,588,555,workHandY,43,'#f4f2e8');
 ellipse(559,workHandY,31,34,'#2d4145');
 ctx.save();ctx.translate(564,workHandY-42);ctx.rotate((seed%4-2)*.15);
 if(prop==='box'||prop==='parcel'){
  rounded(-52,-66,110,92,9,'#b79b72');
  rect(-4,-66,13,92,'#ece2c8');
  line(-42,-22,41,-22,3,'#876e50');
 }else if(prop==='wrench'){
  line(-10,-68,17,25,14,'#abb8b7');
  ellipse(-15,-78,21,19,'#ccd5d0');
  ellipse(-15,-78,10,8,'#32484d');
 }else if(prop==='scanner'){
  rounded(-20,-67,44,82,12,'#243b41');
  rounded(-11,-59,26,18,4,'#a7ded1');
  line(4,15,16,38,13,'#c4a36a');
 }else if(prop==='cloth'){
  ctx.beginPath();ctx.moveTo(-54,-54);ctx.lineTo(48,-43);ctx.lineTo(35,35);ctx.lineTo(-47,17);ctx.closePath();ctx.fillStyle='#ddebc8';ctx.fill();
 }else if(prop==='tablet'){
  rounded(-48,-91,98,139,12,'#21333b');
  rounded(-39,-82,80,110,6,'#8dbeb9');
  for(let j=0;j<4;j++)rect(-29,-61+j*24,59,7,j%2?'#4c7775':'#e1efe3');
 }else{
  rounded(-52,-88,104,143,9,'#c6b08a');
  rounded(-40,-72,80,116,4,'#f3eddc');
  for(let j=0;j<5;j++)line(-28,-53+j*21,28,-53+j*21,3,'#6a8580');
  rounded(-16,-96,32,15,4,'#555b52');
 }
 ctx.restore();
 ctx.restore();
 // Film-like treatment, top workplace stamp, and a small unique floor caption.
 const vignette=ctx.createRadialGradient(350,390,230,350,390,620);
 vignette.addColorStop(0,'rgba(0,0,0,0)');vignette.addColorStop(1,'rgba(3,13,17,.55)');
 rect(0,0,w,h,vignette);
 rect(0,0,w,75,'rgba(12,30,34,.82)');
 rect(0,790,w,70,'rgba(12,30,34,.83)');
 ctx.textBaseline='middle';ctx.textAlign='center';ctx.fillStyle='#f4e6b9';
 ctx.font='bold 25px system-ui';ctx.fillText(award,360,38);
 ctx.font='bold 23px system-ui';ctx.fillStyle='#eef5ed';
 ctx.fillText(activity,360,824);
 ctx.font='bold 17px system-ui';ctx.textAlign='right';ctx.fillStyle='#d3c7ab';
 ctx.fillText('FLOOR '+String(floor+1).padStart(2,'0'),690,752);
 return canvas;
}
function buildEmployeeOfMonthPortrait(){
 const floor=s.floor;
 if(floor<0||floor>=MIKE_PORTRAIT_JOBS.length)return;
 const group=new THREE.Group();
 group.name='employeeOfMonthPortrait';
 // Keep EVERY rail, corner, photo and plaque in one proportional frame.
 // Independent mesh scaling created visible corner gaps in wide aisles.
 group.userData={floor,subject:'Mustache Mike',job:MIKE_PORTRAIT_JOBS[floor][0],keepProportion:true};
 // Occupies the front wall just to the right of the elevator frame.
 group.position.set(31,0,-12.19);add(group);
 // Gilded 24K-yellow frame, not dark bronze. Metallic-only materials
 // read as brown in unlit WebGL scenes, so warm emissive highlights ensure
 // the bright gold remains identifiable on every floor.
 const gold=new THREE.MeshStandardMaterial({color:'#ffd029',metalness:.37,roughness:.22,emissive:'#8e5200',emissiveIntensity:.18});
 const highlight=new THREE.MeshBasicMaterial({color:'#ffe77c'});
 const shadowGold=new THREE.MeshStandardMaterial({color:'#b66e0a',metalness:.35,roughness:.29,emissive:'#5e3200',emissiveIntensity:.18});
 const velvet=new THREE.MeshStandardMaterial({color:'#172c29',roughness:.92,metalness:.02});
 const backing=round(3.54,4.94,.18,shadowGold,group);backing.position.set(0,3.61,0);
 const outer=round(3.47,4.86,.17,gold,group);outer.position.set(0,3.61,.14);
 const inner=round(3.18,4.57,.11,highlight,group);inner.position.set(0,3.61,.265);
 const insetGold=round(3.34,4.74,.055,shadowGold,group);insetGold.position.set(0,3.61,.315);
 const fineGold=round(3.11,4.49,.04,highlight,group);fineGold.position.set(0,3.61,.36);
  const matte=round(2.98,4.35,.105,velvet,group);matte.position.set(0,3.61,.37);
 // Four ornate gilded corner ornaments catch the light like a trophy.
 for(const xx of [-1.46,1.46])for(const yy of [1.48,5.73]){
  const corner=new THREE.Mesh(new THREE.SphereGeometry(.16,12,8),highlight);
  corner.scale.set(1.65,.62,.39);corner.position.set(xx,yy,.42);group.add(corner);
  const crest=round(.16,.26,.07,gold,group);crest.position.set(xx,yy,.43);
 }
 for(const x of [-1.50,1.50]){
  const filigree=round(.055,4.76,.075,gold,group);filigree.position.set(x,3.61,.46);
 }
 const photoTexture=new THREE.CanvasTexture(mikePortraitCanvas(floor));
 photoTexture.colorSpace=THREE.SRGBColorSpace;photoTexture.anisotropy=4;
 const image=new THREE.Mesh(new THREE.PlaneGeometry(2.73,3.15),
  new THREE.MeshBasicMaterial({map:photoTexture,side:THREE.FrontSide}));
 image.name='uniqueWorkingPortrait';
 image.position.set(0,3.55,.454);group.add(image);
 // Etched title and nameplates in separate gold ribbons remain legible.
 const title=textLabel('EMPLOYEE OF THE MONTH',2.77,.32,'#ffdd47','#293127',28,'interior');
 title.position.set(0,5.51,.463);group.add(title);
 const name=textLabel('Mustache Mike',2.75,.43,'#ffe159','#24332b',44,'interior');
 name.position.set(0,1.54,.466);group.add(name);
 const floorBadge=textLabel('AWARD • '+floorLabel(floor),1.35,.18,'#284340','#f4e0a4',26,'interior');
 floorBadge.position.set(0,1.21,.464);group.add(floorBadge);
 // All four brilliant-gold border strips touch and overlap at the corners.
 const halfWidth=1.67,bottom=1.23,top=5.99,rail=.17;
 for(const x of [-halfWidth,halfWidth]){
  const raised=round(rail,top-bottom+rail*1.6,.12,highlight,group);
  raised.name='connectedPortraitGoldVertical';raised.position.set(x,(bottom+top)/2,.41);
 }
 for(const y of [bottom,top]){
  const lip=round(halfWidth*2+rail*1.6,rail,.12,highlight,group);
  lip.name='connectedPortraitGoldHorizontal';lip.position.set(0,y,.41);
 }
 return group;
}

function buildShell(){
 const theme=pastel[s.floor%pastel.length];
 scene.background.set('#dcdedb');scene.fog.color.set('#dcdedb');
 // Fine pale ceramic tiles with subtle grout and material variation.
 const tiles=polishedTileTexture();
 const floorMaterial=new THREE.MeshStandardMaterial({map:tiles,roughness:.65,metalness:.015,bumpMap:tiles,bumpScale:.004});
 const ground=add(new THREE.Mesh(new THREE.PlaneGeometry(FLOOR_W,FLOOR_D),floorMaterial));
 ground.rotation.x=-Math.PI/2;ground.position.set(46.5,0,44);ground.receiveShadow=true;
 const ceiling=cube(FLOOR_W,.28,FLOOR_D,'#e9e7e1');ceiling.position.set(46.5,CEILING_Y,44);
 // Lightly textured industrial wall coating and physical door apertures.
 // A single solid panel is never placed behind either interactive door.
 const wallTex=matteWallTexture();
 const wallMat=new THREE.MeshStandardMaterial({map:wallTex,roughness:.88,metalness:0,bumpMap:wallTex,bumpScale:.004});
 // Wall-integrated blue glazing, built as actual voids in the plaster, not
 // separate surface-mounted billboards. Every window is cut from the shell.
 const glassBlue=new THREE.MeshStandardMaterial({color:'#ade9ff',emissive:'#74caff',emissiveIntensity:.48,metalness:.04,roughness:.14,transparent:true,opacity:.88,depthWrite:false,side:THREE.DoubleSide});
 const skyFill=new THREE.MeshBasicMaterial({color:'#ade9ff',side:THREE.DoubleSide});
 const windowAlloy=new THREE.MeshStandardMaterial({color:'#d1dde0',metalness:.56,roughness:.33});
 const windowGasket=new THREE.MeshStandardMaterial({color:'#566c72',metalness:.18,roughness:.59});
 const windowSpecs={
  side:[19,38,57,76].map(center=>({center,y:12.78,width:7.6,height:2.65})),
  front:[13,63,81,94].map(center=>({center,y:9.75,width:5.6,height:2.35}))
 };
 const panel=(parent,w,h,d,x,y,z)=>{
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),wallMat);
  mesh.position.set(x,y,z);parent.add(mesh);return mesh;
 };
 const wallSegment=(x,z,w,d,h=CEILING_Y,y=CEILING_Y/2)=>{
   const sideWall=d>w&&Math.abs(Math.abs(x-46.5)-56.5)<.6;
   const frontWall=w>d&&Math.abs(z+12.7)<.1;
   const alongX=frontWall;
   const openingKind=sideWall?'side':frontWall?'front':null;
   const min=(alongX?x-w/2:z-d/2),max=(alongX?x+w/2:z+d/2);
   const specs=h===CEILING_Y&&openingKind?
    windowSpecs[openingKind].filter(o=>o.center-o.width/2>min+.03&&o.center+o.width/2<max-.03):[];
   const assembly=new THREE.Group();
   assembly.name=specs.length?'integratedDaylightWall':'solidStructuralWall';
   add(assembly);
   if(!specs.length){
    panel(assembly,w,h,d,x,y,z);
   }else{
    // Cut actual holes: lower and upper uninterrupted plaster bands, then
    // only the strips BETWEEN openings. No wall mesh occludes the glass.
    const sill=specs[0].y-specs[0].height/2;
    const lintel=specs[0].y+specs[0].height/2;
    panel(assembly,w,sill,d,x,sill/2,z);
    panel(assembly,w,CEILING_Y-lintel,d,x,(CEILING_Y+lintel)/2,z);
    let previous=min;
    for(const spec of specs){
     const left=spec.center-spec.width/2,right=spec.center+spec.width/2;
     if(left>previous+.01){
      const center=(previous+left)/2,length=left-previous;
      panel(assembly,alongX?length:w,spec.height,alongX?d:length,
        alongX?center:x,spec.y,alongX?z:center);
     }
     previous=right;
    }
    if(max>previous+.01){
     const length=max-previous,center=(previous+max)/2;
     panel(assembly,alongX?length:w,specs[0].height,alongX?d:length,
       alongX?center:x,specs[0].y,alongX?z:center);
    }
    const windows=new THREE.Group();windows.name='daylightWindows';assembly.add(windows);
    for(const spec of specs){
     const pane=new THREE.Group();pane.name='recessedBlueWindow';
     pane.userData={structuralOpening:true,width:spec.width,height:spec.height,wall:'integrated'};
     pane.position.set(alongX?spec.center:x,spec.y,alongX?z:spec.center);
     // For side walls the pane's local X follows world Z, with an inward
     // normal; all parts stay INSIDE the original 0.5m-thick shell.
     if(!alongX)pane.rotation.y=Math.PI/2;
     windows.add(pane);
     const glazing=round(spec.width-.13,spec.height-.13,.055,glassBlue,pane);
     glazing.name='recessedGlass';glazing.position.z=.015;
     const interiorGlow=round(spec.width-.20,spec.height-.20,.022,skyFill,pane);
     interiorGlow.position.z=-.055;
     for(const edge of [-1,1]){
      const jamb=round(.10,spec.height,.19,windowAlloy,pane);
      jamb.position.set(edge*(spec.width/2-.045),0,.055);
      const verticalSeal=round(.018,spec.height-.14,.09,windowGasket,pane);
      verticalSeal.position.set(edge*(spec.width/2-.11),0,.095);
     }
     for(const edge of [-1,1]){
      const sillFrame=round(spec.width,.11,.19,windowAlloy,pane);
      sillFrame.position.set(0,edge*(spec.height/2-.05),.055);
     }
     const divider=round(.085,spec.height-.10,.18,windowAlloy,pane);
     divider.position.z=.085;
     const middle=round(spec.width-.10,.075,.18,windowAlloy,pane);
     middle.position.set(0,0,.085);
     // Flush-mounted fasteners: frame highlights read as hardware recessed
     // within the wall thickness, not a separate structure on its face.
     for(const dx of [-spec.width/2+.13,spec.width/2-.13]){
      for(const dy of [-spec.height/2+.13,spec.height/2-.13]){
       const screw=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,.02,8),windowGasket);
       screw.rotation.x=Math.PI/2;screw.position.set(dx,dy,.115);pane.add(screw);
      }
     }
    }
   }
   if(h===CEILING_Y){
    const horizontal=w>d;
    const trim=cube(horizontal?w-.08:.16,.22,horizontal?.12:d-.08,'#8a9691');
    trim.position.set(horizontal?x:x+(x>50?-.4:.4),.2,horizontal?z+(z<0?.36:-.36):z);
    const crown=cube(horizontal?w-.08:.18,.23,horizontal?.12:d-.08,'#adb7b1');
    crown.position.set(horizontal?x:x+(x>50?-.4:.4),CEILING_Y-.21,horizontal?z+(z<0?.36:-.36):z);
   }
 };
 wallSegment(46.5,100.7,113,.5);
 if(s.floor===0){
   wallSegment(-10,35.15,.5,96.3);
   wallSegment(-10,93.85,.5,14.3);
   wallSegment(-10,85,.5,3.4,CEILING_Y-4.65,(CEILING_Y+4.65)/2);
   wallSegment(103,44,.5,114);
   wallSegment(16.25,-12.7,52.5,.5);
   wallSegment(76.75,-12.7,52.5,.5);
   wallSegment(46.5,-12.7,8,.5,CEILING_Y-5.45,(CEILING_Y+5.45)/2);
 }else{
   wallSegment(-10,44,.5,114);
   wallSegment(103,44,.5,114);
   wallSegment(46.5,-12.7,113,.5);
 }
 buildEmployeeOfMonthPortrait();
 // Uprights, panel joints, painted trims and wayfinding details are actual geometry.
 for(const x of [-5,5,16,28,40,53,65,78,91]){
  if(s.floor===0&&x>42&&x<52)continue;
  const nearWindow=[13,63,81,94].some(wx=>Math.abs(wx-x)<3.4);
  const ribHeight=nearWindow?7.7:CEILING_Y-1;
  const rib=cube(.15,ribHeight,.18,'#b5c0ba');rib.position.set(x,ribHeight/2,-12.32);
 }
 for(const z of [0,18,56,76,95]){
  if(s.floor===0&&Math.abs(z-40.5)<3)continue;
  const nearWindow=[19,38,57,76].some(wz=>Math.abs(wz-z)<4.1);
  const ribHeight=nearWindow?9.25:CEILING_Y-1;
  const rib=cube(.18,ribHeight,.15,'#bdc6c0');rib.position.set(102.57,ribHeight/2,z);
 }
 // Remove the unwanted SAFETY FIRST sign, keeping only useful aisle and receiving directions.
 for(const z of [44,77]){
  const notice=textLabel(z===44?'AISLE EQUIPMENT':'RECEIVING AHEAD',3.3,.55,'#e7e8df','#44554f',34,'interior');
  // Flush-mount safety notices to the right wall rather than floating in the aisle.
  notice.position.set(102.46,3.8,z);notice.rotation.y=-Math.PI/2;add(notice);
 }
 // Repeated perimeter-wall detailing echoes the overhead ducts and lighting.
 // Thin, high-mounted pieces remain inside the wall boundary, so they never
 // block shelves, checkout aisles, the left FIRE EXIT, or grand-opening doors.
 const wallSteel=new THREE.MeshStandardMaterial({color:'#718584',metalness:.61,roughness:.40});
 const wallInset=new THREE.MeshStandardMaterial({color:'#b0bcb5',metalness:.21,roughness:.68});
 const conduitDark=new THREE.MeshStandardMaterial({color:'#445756',metalness:.51,roughness:.43});
 const ventShadow=new THREE.MeshStandardMaterial({color:'#354a4a',metalness:.23,roughness:.68});
 const lampLight=new THREE.MeshBasicMaterial({color:'#e8f1dc'});
 for(const [side,x,sgn] of [['LEFT',-9.64,1],['RIGHT',102.64,-1]]){
  // Steel service rails and horizontal wall-lighting spine, interrupted at the
  // emergency egress on Floor 1. All rails are mounted above head height.
  for(let z=4;z<=93;z+=7.8){
   if(side==='LEFT'&&s.floor===0&&Math.abs(z-85)<4.4)continue;
   // Rail above y=11.45 would cross the recessed blue clerestory panes.
   for(const y of [5.65,8.35]){
    const rail=round(.08,.085,7.85,wallSteel);
    rail.position.set(x,y,z);
   }
   if(Math.floor(z/7.8)%2===0){
    const diffuse=round(.055,.10,3.35,lampLight);
    diffuse.position.set(x+sgn*.061,10.55,z+.25);
    const lightFrame=round(.10,.18,3.52,conduitDark);
    lightFrame.position.set(x-sgn*.01,10.55,z+.25);
    // Prevent the mounting frame from hiding the luminous inner strip.
    diffuse.position.x=x+sgn*.072;
   }
  }
  // Recessed electrical/service panels, vents and exposed ceiling-to-wall
  // conduit drops. Their dimensions are decorative, not collision obstacles.
  for(const z of [19,39,59,92]){
   if(side==='LEFT'&&s.floor===0&&Math.abs(z-85)<4.4)continue;
   const spine=round(.07,3.30,.085,conduitDark);
   spine.position.set(x,7.60,z);
   for(const y of [6.6,7.8,8.85]){
    const clamp=round(.11,.12,.23,wallSteel);
    clamp.position.set(x+sgn*.035,y,z);
   }
   const box=round(.15,1.24,1.42,wallSteel);box.position.set(x,5.03,z);
   const cover=round(.04,1.02,1.19,wallInset);
   cover.position.set(x+sgn*.10,5.03,z);
   const label=round(.023,.12,.57,conduitDark);
   label.position.set(x+sgn*.134,5.35,z);
   for(const offset of [-.45,.45]){
    const fastener=round(.04,.055,.055,ventShadow);
    fastener.position.set(x+sgn*.133,4.67,z+offset);
   }
  }
  // High wall intake/exhaust grilles face the aisles and remain clear of
  // the existing safety signs on the right-side wall.
  for(const z of [28,69]){
   const vent=round(.105,1.36,2.9,conduitDark);
   vent.position.set(x,8.85,z);
   const inset=round(.035,1.16,2.66,ventShadow);
   inset.position.set(x+sgn*.09,8.85,z);
   for(let n=0;n<7;n++){
    const slat=round(.057,.052,2.48,wallSteel);
    slat.position.set(x+sgn*.12,8.42+n*.143,z);
   }
  }
 }
 // Removed gray faux window-panel rectangles. Every glazing opening is the same recessed sky-blue system on all 15 floors.
 // Dedicated separated roof lanes: every overhead duct, sprinkler pipe
 // and light strip has a different X corridor, with >=4m horizontal
 // clearance. Fixtures remain lower than supports but never under vents.
 const ROOF_LIGHT_X=[8,20,32,44,56,68,80,92];
 const ROOF_DUCT_X=[2,50,98];
 const ROOF_SPRINKLER_X=[14,62,86];
 // Ceiling infrastructure: sprinkler mains, segmented cable trays and diffuse luminaires.
 for(const x of ROOF_SPRINKLER_X){
   const pipe=new THREE.Mesh(new THREE.CylinderGeometry(.087,.087,107,10),
     new THREE.MeshStandardMaterial({color:'#74878a',metalness:.58,roughness:.41}));
   pipe.rotation.x=Math.PI/2;pipe.position.set(x,CEILING_Y-1.45,44);add(pipe);
   for(let z=7;z<98;z+=11){
      const valve=new THREE.Mesh(new THREE.CylinderGeometry(.17,.17,.1,12),new THREE.MeshStandardMaterial({color:'#b88e54',metalness:.58,roughness:.37}));
      valve.position.set(x,CEILING_Y-1.54,z);add(valve);
   }
 }
 for(let z=-4;z<100;z+=18){
  const beam=cube(110,.35,.55,'#9aa4a3');beam.position.set(46.5,CEILING_Y-.58,z);
  for(const x of ROOF_LIGHT_X){
   const fixture=round(4.1,.12,.52,new THREE.MeshBasicMaterial({color:'#fff8ea'}));
   fixture.position.set(x,CEILING_Y-.85,z+1.7);
   const mount=round(4.35,.1,.64,'#aab1ac');mount.position.set(x,CEILING_Y-.68,z+1.7);
   // A pair of slim diffuser surrounds stays inside the fixture envelope.
   for(const side of [-1,1]){const trim=round(4.08,.06,.035,'#d2d5d0');trim.position.set(x,CEILING_Y-.86,z+1.7+side*.25);}
  }
 }
 // Wall-mounted, slim supports replace pillars that intersect the outermost racks.
 const PERIMETER_COLUMN_X=[-9.44,102.48];
 for(let z=6;z<98;z+=20){
  for(const x of PERIMETER_COLUMN_X){
   if(x<0&&z===86)continue; // The red FIRE EXIT needs a clear opening.
   const column=new THREE.Mesh(new THREE.CylinderGeometry(.26,.29,CEILING_Y-.4,16),toon('#a5aeab'));
   column.name='wallIntegratedShelfColumn';
   column.position.set(x,(CEILING_Y-.4)/2,z);add(column);
   const base=round(.58,.50,.58,'#687872');base.position.set(x,.25,z);
   if(x>100)for(const shelfY of TIER_Y){
    const tie=round(.62,.11,.44,'#8b9c99');tie.name='perimeterShelfTie';
    tie.position.set(102.12,shelfY-.07,z);
   }
  }
 }
 // Visible ceiling ducts and sprinkler runs reinforce the industrial scale.
 for(const x of ROOF_DUCT_X){
  const vent=cube(1.3,.66,109,'#b4c0c0');vent.position.set(x,CEILING_Y-1.15,44);
  for(let z=0;z<95;z+=12){
   const collar=cube(1.5,.75,.12,'#889695');collar.position.set(x,CEILING_Y-1.15,z);
  }
 }
 // Industrial realism pass. Small hardware is instanced (hundreds of
 // components in two draw calls) to keep the huge 15-floor store performant.
 // Fasteners belong to pipe hangers, ventilation service doors, and steel
 // columns rather than floating as decorative clutter.
 const hardwareGroup=new THREE.Group();hardwareGroup.name='infrastructureHardware';add(hardwareGroup);
 const screwMaterial=new THREE.MeshStandardMaterial({color:'#6d777a',metalness:.79,roughness:.29});
 const slotMaterial=new THREE.MeshStandardMaterial({color:'#29393d',metalness:.24,roughness:.61});
 const chrome=new THREE.MeshStandardMaterial({color:'#9aa9ab',metalness:.68,roughness:.36});
 const copper=new THREE.MeshStandardMaterial({color:'#b89a68',metalness:.62,roughness:.39});
 const boltGeometry=new THREE.CylinderGeometry(.044,.044,.025,8);
 const screwInstances=new THREE.InstancedMesh(boltGeometry,screwMaterial,360);
 const screwdriverSlots=new THREE.InstancedMesh(new THREE.BoxGeometry(.054,.009,.012),slotMaterial,360);
 screwInstances.name='pipeAndVentScrews';screwdriverSlots.name='machinedScrewSlots';
 hardwareGroup.add(screwInstances,screwdriverSlots);
 const marker=new THREE.Object3D();
 let boltNumber=0;
 const installScrew=(x,y,z,side='front')=>{
  if(boltNumber>=360)return;
  marker.position.set(x,y,z);marker.scale.set(1,1,1);
  marker.rotation.set(side==='front'?Math.PI/2:0,0,side==='side'?Math.PI/2:0);
  marker.updateMatrix();screwInstances.setMatrixAt(boltNumber,marker.matrix);
  marker.position.set(x,y+(side==='ceiling'?.014:0),z+(side==='front'?.014:0));
  marker.scale.set(1,1,1);marker.updateMatrix();
  screwdriverSlots.setMatrixAt(boltNumber,marker.matrix);
  boltNumber++;
 };
 // Bolted pipe saddles and threaded hangers hold the longitudinal sprinkler
 // runs to the ceiling beams instead of leaving pipes suspended in thin air.
 for(const x of ROOF_SPRINKLER_X){
  for(let z=5;z<=94;z+=10){
   const saddle=round(.4,.075,.20,chrome,hardwareGroup);
   saddle.name='sprinklerPipeBracket';saddle.position.set(x,CEILING_Y-1.33,z);
   const loop=new THREE.Mesh(new THREE.TorusGeometry(.135,.027,6,10),copper);
   loop.rotation.x=Math.PI/2;loop.position.set(x,CEILING_Y-1.45,z);hardwareGroup.add(loop);
   const hanger=round(.056,.68,.058,chrome,hardwareGroup);
   hanger.position.set(x,CEILING_Y-1.10,z);
   installScrew(x-.155,CEILING_Y-1.276,z,'ceiling');
   installScrew(x+.155,CEILING_Y-1.276,z,'ceiling');
  }
 }
 // Service hatches are flush against the main ductwork. Four individually
 // located bolts and a narrow access seam give each unit a functional look.
 for(const x of ROOF_DUCT_X)for(let z=4;z<=91;z+=12){
  const door=round(1.1,.031,2.35,chrome,hardwareGroup);
  door.name='ductInspectionHatch';door.position.set(x,CEILING_Y-1.49,z);
  const hinge=round(.08,.051,1.9,slotMaterial,hardwareGroup);
  hinge.position.set(x-.48,CEILING_Y-1.47,z);
  for(const xx of [-.41,.41])for(const zz of [-.97,.97]){
   installScrew(x+xx,CEILING_Y-1.461,z+zz,'ceiling');
  }
 }
 // Perimeter louvers now include service grilles, a dark fan rotor,
 // corner bolt plates, and two low-profile reinforcing ribs.
 for(const [x,inward] of [[-9.64,1],[102.64,-1]])for(const z of [28,69]){
  const ventHousing=round(.12,1.56,3.06,chrome,hardwareGroup);
  ventHousing.name='boltedVentHousing';ventHousing.position.set(x,8.85,z);
  const fan=new THREE.Mesh(new THREE.CylinderGeometry(.38,.38,.04,18),slotMaterial);
  fan.name='ventFanRotor';fan.rotation.z=Math.PI/2;fan.position.set(x+inward*.09,8.87,z);
  hardwareGroup.add(fan);
  const hub=new THREE.Mesh(new THREE.CylinderGeometry(.11,.11,.06,12),copper);
  hub.rotation.z=Math.PI/2;hub.position.set(x+inward*.126,8.87,z);hardwareGroup.add(hub);
  for(const zz of [-1.34,1.34])for(const yy of [-.62,.62]){
   const tab=round(.08,.15,.15,copper,hardwareGroup);tab.position.set(x+inward*.10,8.85+yy,z+zz);
   installScrew(x+inward*.15,8.85+yy,z+zz,'side');
  }
 }
 // Steel columns carry base plate rivets and elbowed utility junctions;
 // all are high/flush so the collision box remains exactly the same.
 for(let z=6;z<98;z+=20)for(const x of PERIMETER_COLUMN_X){
  if(x<0&&z===86)continue;
  for(const sx of [-.29,.29])for(const sz of [-.29,.29])
   installScrew(x+sx,.67,z+sz,'ceiling');
  const junction=round(.50,.37,.36,chrome,hardwareGroup);
  junction.name='steelColumnJunction';junction.position.set(x,CEILING_Y-2.15,z);
  const band=round(.61,.08,.43,copper,hardwareGroup);
  band.position.set(x,CEILING_Y-2.33,z);
 }
 screwInstances.count=boltNumber;screwdriverSlots.count=boltNumber;
 screwInstances.instanceMatrix.needsUpdate=true;screwdriverSlots.instanceMatrix.needsUpdate=true;
 screwInstances.frustumCulled=false;screwdriverSlots.frustumCulled=false;

 // Wall-size wayfinding signs, mounted facing into the store, never mirrored.
 const name=textLabel('MUSTACHE MART  /  '+floorLabel(s.floor),10.8,1.05,'#38524a','#ffffff',53,'interior');
 name.position.set(47,14.2,-12.36);add(name);
 const direction=textLabel('RECEIVING WAREHOUSE  →  BACK OF STORE',10.8,.7,'#d8e1d8','#32453e',35,'interior');
 direction.position.set(47,12.9,-12.32);add(direction);
 // Back room visual staging: pallets, cartons, rolling shutter and safety striping.
 const shutter=round(11,8,.18,'#98a4a5');shutter.position.set(WAREHOUSE_STORAGE_LAYOUT.shutter.x,5,WAREHOUSE_STORAGE_LAYOUT.shutter.z);
 for(let y=1.2;y<8.2;y+=.7){
  const seam=cube(10.5,.055,.1,'#657577');seam.position.set(WAREHOUSE_STORAGE_LAYOUT.shutter.x,y,WAREHOUSE_STORAGE_LAYOUT.shutter.z-.17);
 }
 // Backroom cartons are now all staged BEHIND the inventory receiving divider in buildService().
 for(let z=91;z<98;z+=2.2){
  const stripe=cube(4,.02,.22,'#d9be6d');stripe.position.set(1.5,.035,z);
 }
 // Ground decals are raised slightly off the tile surface to avoid z-fighting.
 for(let z=5;z<88;z+=16){
   const marker=textLabel('RECEIVING  ↑',2.8,.56,'#d7d4b3','#485b52',33,'interior');
   marker.rotation.x=-Math.PI/2;marker.rotation.y=0;marker.position.set(1.5,.042,z);
   add(marker);
 }
 // Supermarket finish pass: color-coded aisle wayfinding, perimeter
 // wainscoting, checkout queue guides, ceiling smoke detectors, vents and
 // small grounded retail fittings. Batches are intentionally sparse to avoid
 // increasing draw calls with 15 huge floors.
 const ivory='#e4e6df',gunmetal='#697c78',warm='#d2b075';
 for(const x of [3,17,31,45,59,73,87]){
  const baseboard=round(6.5,.21,.11,gunmetal);baseboard.position.set(x,.18,-12.13);
  const scuff=round(6.5,.035,.12,'#ced4c9');scuff.position.set(x,.33,-12.11);
 }
 for(let i=0;i<AISLES;i++){
  const x=aisleX(i),z=7.6;
  const category=['PANTRY','DRINKS','HOUSEHOLD','SNACKS'][i%4];
  const hangerL=round(.042,1.07,.05,gunmetal);hangerL.position.set(x-1.58,CEILING_Y-2.3,z);
  const hangerR=round(.042,1.07,.05,gunmetal);hangerR.position.set(x+1.58,CEILING_Y-2.3,z);
  // Only one neutral, entrance-facing sign. The old raised colored edges
  // and opaque backing plates obscured aisle names from some camera angles.
  // The sign itself is readable when approaching from the front (-Z).
  const front=textLabel('AISLE '+String(i+1).padStart(2,'0')+'  /  '+category,3.24,.58,'#2a4540','#ffffff',37,'entrance');
  front.position.set(x,CEILING_Y-3.05,z-.12);add(front);
  // No colored flags, plate, or extra overlay between the player and the text.
  for(const sz of [20,51,81]){
   const outlet=round(.12,.12,.16,gunmetal);outlet.position.set(x,CEILING_Y-.27,sz);
   const vent=round(1.55,.04,.42,'#cdd3ce');vent.position.set(x,CEILING_Y-.32,sz+1.5);
   for(let n=0;n<4;n++){
    const grille=round(.038,.048,.37,'#798b85');grille.position.set(x+(n-1.5)*.31,CEILING_Y-.354,sz+1.5);
   }
  }
 }
 // Removed the two boxy basket props that blocked the Employee of the Month portrait sightline.
 // Removed floor-level cashier queue bollards: they looked like random nubs
 // and cluttered the approach to the payment registers.
 const staffing=textLabel('EMPLOYEE ACCESS  •  CHECK-IN',5.7,.63,'#e9ebe3','#42594d',29,'interior');
 staffing.position.set(13.6,5.35,-12.14);add(staffing);

}
function addKiosk(x,z,name,accent,facing='interior'){
 const platform=round(4,1.1,2.3,'#ffffff');platform.position.set(x,.55,z);
 const top=round(4.5,.18,2.6,accent);top.position.set(x,1.18,z);
 const stripe=round(4.1,.22,.2,'#322947');stripe.position.set(x,.85,z-1.18);
 const sign=textLabel(name,4.6,.82,accent,'#303b3c',44,facing);sign.position.set(x,2.8,z-1);add(sign);
}
function buildCreativeReceiving(){
 // "The Supply Portal": a deliberately showpiece receiving bay, with
 // architectural arch, marquee, retro parcel chutes, giant dispatch display,
 // illuminated gold piping and an oversized mustache emblem. All new pieces
 // are high-mounted or lie directly within pre-existing counter footprint.
 const root=new THREE.Group();root.name='receivingSupplyPortal';add(root);
 // The entire receiving bay has now moved to the left FIRE EXIT wall.
 // This single gantry shares its true center with the real DOCK pickup counter,
 // and each horizontal connection is protected from aisle-width normalization.
 const gantry=new THREE.Group();gantry.name='fireExitSidePortalGantry';
 gantry.position.x=-3.20;root.add(gantry);
 let portalParent=gantry;
 const steel=new THREE.MeshStandardMaterial({color:'#5b7776',metalness:.57,roughness:.34});
 const dark=new THREE.MeshStandardMaterial({color:'#193b3b',metalness:.26,roughness:.49});
 const brass=new THREE.MeshStandardMaterial({color:'#e5b947',metalness:.35,roughness:.28,emissive:'#69470b',emissiveIntensity:.16});
 const glow=new THREE.MeshBasicMaterial({color:'#f8eb9c'});
 const mint=new THREE.MeshBasicMaterial({color:'#a8ffdd'});
 const R=(w,h,d,material,x,y,z)=>{
  const mesh=round(w,h,d,material,portalParent);mesh.position.set(x,y,z);
  // CRITICAL: normalizing horizontal widths for small props used to shrink
  // the 10-metre portal BEAMS to ~6m while pillars stayed 9.9m apart.
  // This made the sign, bottom beam and LEDs visibly float between posts.
  // Structural spans need their full native X width after world widening.
  if(w>=2.6){mesh.userData.proportionFixed=true;mesh.userData.portalStructuralSpan=true;}
  return mesh;
 };
 // Arch is lifted above the walkable pickup point (existing stock counter).
 for(const xx of [-3.55,6.35]){
  // Load-bearing columns extend down to the actual tiled floor.
  const upright=R(.36,8.03,.43,steel,xx,4.015,94.65);
  upright.name='portalStructuralUpright';
  R(.72,.16,.78,dark,xx,.085,94.65);
  R(.50,.13,.54,brass,xx,.21,94.65);
  R(.42,.16,.5,brass,xx,7.95,94.65);
 }
 const topBeam=R(10.35,.62,.63,steel,1.40,7.99,94.65);
 topBeam.name='portalStructuralTopBeam';
 const topLight=R(10.12,.11,.69,glow,1.40,8.37,94.65);
 topLight.name='portalStructuralTopLight';
 R(10.12,.12,.68,brass,1.40,7.64,94.65);
 // One structural crossbeam joins BOTH upright pillars beneath the sign.
 // Beam top 6.24 overlaps the sign's 6.20 lower edge and the two collars,
 // so the portal reads as one anchored frame instead of floating components.
 const portalCrossbeam=R(10.22,.52,.52,steel,1.40,5.98,94.65);
 portalCrossbeam.name='supplyPortalLowerCrossbeam';
 for(const xx of [-3.55,6.35]){
  const collar=R(.65,.72,.68,dark,xx,5.97,94.65);
  collar.name='supplyPortalCrossbeamJoint';
  const fastener=R(.37,.15,.08,brass,xx,5.99,94.27);
  fastener.name='supplyPortalBeamRivetPlate';
 }
 const lowerBeamTrim=R(9.75,.085,.10,brass,1.40,5.75,94.32);
 lowerBeamTrim.name='supplyPortalBeamGoldInlay';
 // Only structural spans remain wide to join the pillars. The *sign face*
 // must not inherit the widened aisle X scale or it becomes a flattened
 // 16m-wide, 1.5m-tall banner with a comically stretched inscription.
 // Backing, gold frame, lettering, marquee bolts, bulbs and emblem live in
 // ONE unit with inverse parent scale: the full scene then restores its
 // natural dimensions without changing any beams or pickup coordinates.
 const portalSignAssembly=new THREE.Group();
 portalSignAssembly.name='proportionalPortalSignAssembly';
 portalSignAssembly.position.x=1.40;
 portalSignAssembly.scale.x=1/MAP_WIDTH_MULTIPLIER;
 portalSignAssembly.userData.proportionFixed=true;
 gantry.add(portalSignAssembly);
 portalParent=portalSignAssembly;
 const portalSignBack=R(10.08,1.48,.34,dark,0,6.94,94.55);
 portalSignBack.name='attachedSupplyPortalSign';
 const goldSignFrame=R(9.72,1.25,.10,brass,0,6.94,94.31);
 goldSignFrame.name='proportionalPortalMarqueeFrame';
 // Realistic, centered text proportions: 8.3m x 0.98m on the 10m x 1.48m
 // sign. Previously the 7.12m x 0.56m label was visibly too thin.
 const marquee=textLabel('THE SUPPLY PORTAL',8.34,.98,'#163939','#ffe394',44,'entrance');
 marquee.name='proportionalPortalMarqueeText';
 marquee.position.set(0,6.94,94.18);
 portalSignAssembly.add(marquee);
 for(const x of [-4.47,4.47])for(const y of [6.53,7.35]){
  const stud=R(.16,.16,.11,steel,x,y,94.18);
  stud.name='proportionalSignFrameStud';
 }

 // Keep the portal clean: no redundant DOCK 01 / SUPPLY ACTIVE sign.
 // The emblem uses a mounting plate anchored into the load-bearing beam,
 // so the decoration is never a pair of floating mustache wings.
 const emblemMount=R(3.15,.34,.28,dark,0,6.025,94.405);
 emblemMount.name='attachedSupplyPortalEmblemMount';
 for(const sign of [-1,1]){
  const wing=R(1.04,.19,.13,brass,sign*.60,6.01,94.29);
  wing.rotation.z=sign*.22;
  const tip=R(.26,.16,.13,glow,sign*1.15,6.16,94.29);
  tip.rotation.z=-sign*.36;
 }
 portalParent=root;
 // Counter-mounted electronics use the SAME left-wall dock center as the gantry.
 // Conveyor chute rails and sensor housings mounted on the pre-existing dock
 // counter. Color palette deliberately integrates with the industrial ceiling.
 for(const side of [-1,1]){
  R(.085,.42,1.84,brass,DOCK.x+side*1.32,1.42,95.70);
  R(.13,.20,.24,steel,DOCK.x+side*1.32,1.71,95.01);
  R(.08,.07,.17,mint,DOCK.x+side*1.32,1.84,95.01);
 }
 for(let i=0;i<5;i++){
  const bar=R(2.64,.042,.074,i%2?steel:brass,DOCK.x,.88,94.92+i*.28);
  bar.rotation.z=0;
 }
 portalParent=portalSignAssembly;
 // One shallow backing lip intersects the sign cassette AND the LED bulbs.
 // No air gap between lettering, illuminated rail, fasteners or crossbeam.
 const lightMount=R(8.30,.27,.34,dark,0,6.30,94.33);
 lightMount.name='supplyPortalLedBackingAttached';
 // LED trim and dots are physically attached to the forward sign, not the rear wall.
 const portalLedRail=R(8.0,.12,.10,steel,0,6.30,94.30);
 portalLedRail.name='attachedPortalLedRail';
 R(7.7,.045,.08,brass,0,6.23,94.23);
 for(let i=0;i<9;i++){
  const dot=R(.28,.12,.07,i%2===0?mint:glow,-3.76+i*.94,6.30,94.20);
  dot.name='portalSignLightDot';
 }

 // A floor-level receiving destination marker painted on the tiles.
 // It carries no solid collision and doesn't prevent the actual inventory E.
 const marker=textLabel('↓  PICKUP ZONE  ↓',5.4,.56,'#f4d472','#334f46',35,'interior');
 marker.rotation.x=-Math.PI/2;marker.position.set(DOCK.x,.035,92.5);root.add(marker);
 return root;
}

function buildService(){
 addKiosk(DOCK.x,DOCK.z,'WAREHOUSE PICKUP','#c9b080','entrance');
 buildCreativeReceiving();
 contactShadow(PAY.x,PAY.counterZ+.48,6.6,2.7,.22);
 contactShadow(1.5,-9,5.6,3.8,.2);
 contactShadow(DOCK.x,DOCK.z,5.5,4.2,.25);
 // WALL-MOUNTED PAYROLL: the actual building front wall is at z=-12.7
 // (inner surface -12.45). Both the fascia and the countertop physically
 // overlap that wall. No separate booth, freestanding backdrop or rear gap.
 const payBack=round(5.6,3.65,PAY.fasciaDepth,'#536363');
 payBack.position.set(PAY.x,2.94,PAY.fasciaZ);
 const payFloor=round(5.68,.16,PAY.counterDepth+.12,'#647675');
 payFloor.position.set(PAY.x,.085,PAY.counterZ);
 const counter=round(PAY.counterWidth,1.18,PAY.counterDepth,'#dddcd5');
 counter.position.set(PAY.x,.59,PAY.counterZ);
 const workTop=round(5.32,.13,PAY.counterDepth+.06,'#7e8988');
 workTop.position.set(PAY.x,1.24,PAY.counterZ);
 // Finished fascia, glass and metal jambs mounted directly on plaster.
 const glassMat=new THREE.MeshStandardMaterial({
  color:'#b8ebff',emissive:'#85caff',emissiveIntensity:.28,transparent:true,opacity:.48,metalness:.05,
  roughness:.10,depthWrite:false
 });
 const glass=cube(4.92,1.79,.05,glassMat);
 glass.position.set(PAY.x,2.62,PAY.glassZ);
 for(const x of [7.5,12.5]){
  const jamb=round(.12,2.27,.13,'#657477');
  jamb.position.set(x,2.57,PAY.glassZ+.04);
  const fastener=new THREE.Mesh(new THREE.CylinderGeometry(.043,.043,.035,8),
   new THREE.MeshStandardMaterial({color:'#404f51',metalness:.72,roughness:.27}));
  fastener.rotation.x=Math.PI/2;
  fastener.position.set(x,3.59,PAY.glassZ+.11);add(fastener);
 }
 for(const y of [1.57,3.63]){
  const rail=round(5.12,.11,.15,'#697878');
  rail.position.set(PAY.x,y,PAY.glassZ+.035);
 }
 const payHeader=round(5.45,.71,.24,'#344e4a');
 payHeader.position.set(PAY.x,4.02,PAY.glassZ);
 const windowSign=textLabel('PAY WINDOW   /   PAYROLL',4.95,.54,
  '#344e4a','#f1f3ea',36,'interior');
 windowSign.position.set(PAY.x,4.05,PAY.signZ);add(windowSign);
 // Actual transaction equipment sits ON the countertop, attached to the wall.
 const terminal=round(.74,.47,.12,'#303b40');
 terminal.position.set(9.2,1.56,PAY.counterZ+.51);
 const screen=round(.5,.27,.03,new THREE.MeshBasicMaterial({color:'#92c4b6'}));
 screen.position.set(9.2,1.6,PAY.counterZ+.61);
 const documents=round(.78,.035,.43,'#f4f2e8');
 documents.position.set(10.9,1.35,PAY.counterZ+.33);
 const printer=round(.64,.35,.58,'#e2e5e1');
 printer.position.set(11.45,1.49,PAY.counterZ+.35);
 const printed=round(.41,.02,.28,'#f9f8ee');
 printed.position.set(11.45,1.7,PAY.counterZ+.54);
 // Customer queue: a single scale-locked railing unit. The horizontal line
 // and both posts use one coordinate system, even when aisles are widened.
 const serviceQueue=new THREE.Group();serviceQueue.name='connectedCustomerServiceQueue';
 serviceQueue.position.x=PAY.x;serviceQueue.userData.keepProportion=true;add(serviceQueue);
 for(const x of [-3.25,3.25]){
  const post=new THREE.Mesh(new THREE.CylinderGeometry(.075,.085,.94,14),
   new THREE.MeshStandardMaterial({color:'#9ba5a1',metalness:.62,roughness:.3}));
  post.name='customerServiceLinePole';post.position.set(x,.47,-8.35);serviceQueue.add(post);
  const foot=new THREE.Mesh(new THREE.CylinderGeometry(.21,.21,.09,16),
   new THREE.MeshStandardMaterial({color:'#465655',metalness:.46,roughness:.45}));
  foot.position.set(x,.045,-8.35);serviceQueue.add(foot);
 }
 const rope=round(6.65,.075,.07,'#6f847b',serviceQueue);
 rope.name='customerServiceConnectedLine';rope.position.set(0,.81,-8.35);
 const payLogo=textLabel('STAFF SERVICES   •   VERIFIED PAYROLL',4.55,.4,
  '#536963','#f3f4ee',28,'interior');
 payLogo.position.set(PAY.x,4.57,PAY.signZ);add(payLogo);
 const clipboard=round(.44,.67,.045,'#c4b394');
 clipboard.position.set(13.1,1.7,PAY.glassZ+.08);
 const notebook=textLabel('MM  /  001',.38,.14,
  '#eae2c8','#343f37',27,'interior');
 notebook.position.set(13.1,1.74,PAY.glassZ+.11);add(notebook);
 // Mike's desk and overhead customer-service signage MUST be one rigid
 // proportional kiosk. The 60%-wider map previously spread the support
 // poles apart while shrinking the text, leaving the sign off-center.
 const customerService=new THREE.Group();customerService.name='proportionalCustomerServiceKiosk';
 customerService.position.x=1.5;customerService.userData.keepProportion=true;add(customerService);
 const serviceRound=(w,h,d,mat,x,y,z)=>{
  const mesh=round(w,h,d,mat,customerService);mesh.position.set(x,y,z);return mesh;
 };
 const mikeDesk=serviceRound(4.5,1.16,1.82,'#e3e5df',0,.58,-8.65);
 const mikeTop=serviceRound(4.75,.15,2.08,'#7b8985',0,1.235,-8.65);
 const mikeFront=serviceRound(4.1,.64,.055,'#3e5b56',0,.76,-7.715);
 const mikeBadge=textLabel('MUSTACHE MIKE   /   CONCIERGE',3.85,.48,'#3e5b56','#f2f1e8',31,'interior');
 mikeBadge.position.set(0,.79,-7.673);customerService.add(mikeBadge);
 for(const x of [-2.1,2.1]){
  const post=serviceRound(.14,2.56,.19,'#6b7b76',x,2.58,-8.84);
  post.name='customerServiceKioskPost';
 }
 const nameHousing=serviceRound(4.9,.78,.36,'#364a47',0,3.96,-8.78);
 nameHousing.name='customerServiceCenteredSignHousing';
 const nameSign=textLabel('MUSTACHE MIKE  •  CUSTOMER SERVICE',4.58,.53,'#364a47','#f2f3e8',32,'interior');
 nameSign.name='customerServiceCenteredSign';
 nameSign.position.set(0,3.96,-8.566);customerService.add(nameSign);
 const deskTerminal=serviceRound(.72,.41,.22,'#28373b',1.16,1.49,-8.82);
 const deskGlow=serviceRound(.54,.23,.03,new THREE.MeshBasicMaterial({color:'#aad9ce'}),1.16,1.51,-8.683);
 mikeModel=makeMike(1.5,-10.48);
 // Refined flush stainless passenger lift with inset double-door leaves,
 // floor indicator, recessed frame, side control station and detailed seams.
 const brushed=new THREE.MeshStandardMaterial({color:'#b5c0c1',metalness:.79,roughness:.29});
 const bronze=new THREE.MeshStandardMaterial({color:'#c8ad78',metalness:.62,roughness:.35});
 const frame=round(5.52,6.7,.24,brushed);frame.position.set(23,3.35,-11.45);
 const well=round(4.95,6.18,.19,'#263539');well.position.set(23,3.25,-11.25);
 for(const sign of [-1,1]){
  const leaf=round(2.37,5.84,.14,brushed);leaf.position.set(23+sign*1.18,3.16,-11.085);
  for(const x of [23+sign*.2,23+sign*2.15]){
   const bevel=round(.043,5.79,.035,'#707e80');bevel.position.set(x,3.16,-10.99);
  }
  const inset=round(1.77,4.91,.045,'#d3d7d4');inset.position.set(23+sign*1.19,3.24,-10.974);
  const engraving=round(1.53,.037,.04,bronze);engraving.position.set(23+sign*1.19,.72,-10.942);
  for(const y of [1.12,5.38]){
   const accent=round(2.29,.035,.04,'#76878b');accent.position.set(23+sign*1.18,y,-10.96);
  }
 }
 const centerGap=round(.055,5.9,.06,'#273b41');centerGap.position.set(23,3.17,-10.923);
 const header=round(5.83,.45,.39,'#35494a');header.position.set(23,6.82,-11.4);
 const floorDisplay=round(1.02,.34,.055,'#152629');floorDisplay.position.set(23,6.8,-11.166);
 const displayText=textLabel(floorLabel(s.floor)+'   ↑',.87,.21,'#183a36','#95e5c0',29,'interior');
 displayText.position.set(23,6.8,-11.126);add(displayText);
 const title=textLabel('PASSENGER ELEVATOR  /  F01–F15',5.2,.53,'#394d4e','#f3f5ed',34,'interior');
 title.position.set(23,7.37,-11.035);add(title);
 const threshold=round(5.28,.09,.62,'#899899');threshold.position.set(23,.06,-10.82);
 for(const sign of [-1,1]){
   const jamb=round(.17,6.43,.31,brushed);jamb.position.set(23+sign*2.55,3.27,-11.11);
   const seal=round(.035,6.12,.06,'#323f40');seal.position.set(23+sign*2.44,3.18,-10.926);
 }
 const callPanel=round(.44,1.05,.13,'#4c6063');callPanel.position.set(26.1,2.08,-11.04);
 const callScreen=round(.32,.26,.04,new THREE.MeshBasicMaterial({color:'#a1e6c1'}));
 callScreen.position.set(26.1,2.33,-10.965);
 for(const y of [1.85,2.01]){
  const button=new THREE.Mesh(new THREE.CylinderGeometry(.066,.066,.039,14),brushed);
  button.rotation.x=Math.PI/2;button.position.set(26.1,y,-10.942);add(button);
 }
 const receivingRack=round(.65,4.25,5.0,'#86918e');
 receivingRack.name='rightSideInventoryDivider';
 receivingRack.position.set(WAREHOUSE_STORAGE_LAYOUT.divider.x,2.125,WAREHOUSE_STORAGE_LAYOUT.divider.z);
 // Pallets are staged just beside the left-wall Supply Portal, with enough
 // aisle clearance for the player, motorized carts and stocking robots.
 const storage=new THREE.Group();storage.name='receivingBackroomCartons';add(storage);
 const materials=cartonMaterials();
 // Collectible stock crates BESIDE the receiving desk use the original packed
 // carton visual style; all supply systems share these exact physical locations.
 for(const crate of WAREHOUSE_CRATE_SOURCES){
  const pallet=addInventoryPallet({round,parent:storage,materials,
   x:crate.x,z:crate.z,width:2.2,depth:2.07});
  pallet.name='collectibleWarehouseCratePallet';pallet.userData.sourceId=crate.id;
  for(let level=0;level<4;level++)for(let side=0;side<2;side++){
   const box=addPackedCarton({round,parent:pallet,materials,
    x:side?.54:-.54,y:.64+level*.67,z:level%2?-.12:.12,
    variant:crate.id*4+level+side,scale:.98});
   box.name='collectibleWarehouseCarton';box.rotation.y=level%2?-.025:.025;
  }
 }
 // Decorative boxes form a tidy, evenly spaced back-wall row on the right,
 // visually behind the two working pickup crates; these remain non-collectible.
 const decor=new THREE.Group();decor.name='decorativeCartonsBehindWarehouseDesk';storage.add(decor);
 for(const [column,spot] of WAREHOUSE_STORAGE_LAYOUT.decoration.entries()){
  const {x,z}=spot;
  const pallet=addInventoryPallet({round,parent:decor,materials,x,z,width:1.55,depth:1.48});
  pallet.name='decorativeWarehousePallet';
  for(let level=0;level<2;level++)for(let side=0;side<2;side++)
   addPackedCarton({round,parent:pallet,materials,x:side?.36:-.36,
    y:.61+level*.65,z:0,variant:column+side+level,scale:.69});
 }
 const dockTerminal=round(.85,1.1,.52,'#7a8b8c');dockTerminal.position.set(DOCK.x+2.2,.59,95.8);
 const dockScreen=round(.64,.43,.08,new THREE.MeshBasicMaterial({color:'#accfbd'}));dockScreen.position.set(DOCK.x+2.2,.95,95.49);
 // Receiving workstation: hanging rack structure, scanners, pallet jack and boxes.
 const scanner=round(.15,.37,.26,'#32454b');scanner.position.set(DOCK.x+2.5,.99,95.1);
 const scannerLight=round(.1,.052,.15,new THREE.MeshBasicMaterial({color:'#7fe6bb'}));scannerLight.position.set(DOCK.x+2.5,1.2,95.02);

 const entranceSign=textLabel('CUSTOMER SERVICE   |   PAYROLL',8.2,.76,'#e5e5db','#475752',39,'interior');
 entranceSign.position.set(9,6.2,-12.24);add(entranceSign);
 // Follow-through markers guide the player toward distant stock.
 const rearArrow=textLabel('STOCKROOM / RECEIVING  ↑  100 m',8.0,.68,'#46594e','#ffffff',36);
 rearArrow.position.set(1.6,4.6,8.8);add(rearArrow);
}
function buildShelves(){
 const per=AISLES*2*BAYS;
 // Reusable instancing gives the taller racks a convincing metal framework
 // without building tens of thousands of individual draw calls.
 const boardGeo=roundedGeo(1.55,.11,2.46,.035);
 const backGeo=roundedGeo(.11,RACK_HEIGHT,2.48,.024);
 const postGeo=roundedGeo(.13,RACK_HEIGHT,.16,.029);
 const lipGeo=roundedGeo(.09,.18,2.46,.026);
 const kickGeo=roundedGeo(.13,.31,2.46,.03);
 const metal=new THREE.MeshStandardMaterial({color:'#ffffff',metalness:.16,roughness:.48});
 const darkMetal=new THREE.MeshStandardMaterial({color:'#ffffff',metalness:.28,roughness:.46});
 const boards=add(new THREE.InstancedMesh(boardGeo,metal,per*TIERS));
 const backs=add(new THREE.InstancedMesh(backGeo,darkMetal,per));
 const posts=add(new THREE.InstancedMesh(postGeo,darkMetal,per*2));
 const lips=add(new THREE.InstancedMesh(lipGeo,metal,per*TIERS));
 const kicks=add(new THREE.InstancedMesh(kickGeo,darkMetal,per));
 // Physical shelf bolts and two angled rear brace struts per bay. One draw call
 // per detail category instead of thousands of separate meshes (MacBook-safe).
 const boltGeo=new THREE.CylinderGeometry(.046,.046,.028,6);
 const bolts=add(new THREE.InstancedMesh(boltGeo,new THREE.MeshStandardMaterial({
  color:'#515d60',metalness:.79,roughness:.27
 }),per*TIERS*4));
 const braceGeo=roundedGeo(.055,RACK_HEIGHT*.84,.058,.009);
 const braces=add(new THREE.InstancedMesh(braceGeo,darkMetal,per*2));
 // One shared texture and one instanced draw call for all grounded racks.
 const shadowGeo=new THREE.PlaneGeometry(1.98,2.62);shadowGeo.rotateX(-Math.PI/2);
 const rackShadows=add(new THREE.InstancedMesh(shadowGeo,contactShadowMaterial(.36),per));
 rackShadows.name='shelfContactShadows';rackShadows.frustumCulled=false;
 bolts.frustumCulled=false;braces.frustumCulled=false;
 for(const inst of [boards,backs,posts,lips,kicks])inst.frustumCulled=false;
 let bi=0,ri=0,pi=0,ki=0,boltIndex=0,braceIndex=0;
 for(let a=0;a<AISLES;a++){
  const aisleLabel=textLabel('AISLE '+String(a+1).padStart(2,'0')+'  |  '+goods[a%goods.length],5.6,.7,'#465f55','#ffffff',39);
  aisleLabel.position.set(aisleX(a),4.35,9.1);add(aisleLabel);
  // No elevated aisle-top flags: the single entrance-facing aisle sign remains.
  for(let side=0;side<2;side++)for(let bay=0;bay<BAYS;bay++){
   const sg=side===0?-1:1,x=aisleX(a)+sg*3.4,z=bayZ(bay);
   dummy.rotation.set(0,0,0);dummy.scale.set(1,1,1);
   dummy.position.set(x,.018,z);dummy.updateMatrix();rackShadows.setMatrixAt(ri,dummy.matrix);
   dummy.position.set(x+sg*.46,RACK_HEIGHT/2,z);dummy.updateMatrix();
   backs.setMatrixAt(ri,dummy.matrix);
   backs.setColorAt(ri,color.set('#c1c4bf'));ri++;
   for(const offs of [-1.15,1.15]){
    dummy.position.set(x+sg*.1,RACK_HEIGHT/2,z+offs);dummy.updateMatrix();
    posts.setMatrixAt(pi,dummy.matrix);posts.setColorAt(pi++,color.set('#909a99'));
   }
   dummy.position.set(x-sg*.55,.22,z);dummy.updateMatrix();
   kicks.setMatrixAt(ki,dummy.matrix);kicks.setColorAt(ki++,color.set('#606968'));
   for(let tier=0;tier<TIERS;tier++){
    dummy.position.set(x,TIER_Y[tier]-.07,z);dummy.updateMatrix();boards.setMatrixAt(bi,dummy.matrix);
    boards.setColorAt(bi,color.set('#e4e2db'));
    dummy.position.set(x-sg*.72,TIER_Y[tier]+.025,z);dummy.updateMatrix();lips.setMatrixAt(bi,dummy.matrix);
    lips.setColorAt(bi,color.set(tier===3?'#b8a17a':tier===2?'#a3b0a4':'#dadbd4'));bi++;
    // Four small hex fasteners fix every shelf lip to its supports.
    for(const zOffset of [-1.0,1.0])for(const yOffset of [-.042,.042]){
      dummy.position.set(x-sg*.77,TIER_Y[tier]+.024+yOffset,z+zOffset);
      dummy.rotation.set(0,0,Math.PI/2);
      dummy.updateMatrix();bolts.setMatrixAt(boltIndex++,dummy.matrix);
    }
    dummy.rotation.set(0,0,0);
   }
   // Rear crossed rack braces: diagonals align with real upright positions.
   for(const direction of [-1,1]){
     dummy.position.set(x+sg*.54,RACK_HEIGHT/2,z);
     dummy.rotation.set(direction*.18,0,0);
     dummy.updateMatrix();braces.setMatrixAt(braceIndex,dummy.matrix);braces.setColorAt(braceIndex++,color.set('#8c9695'));
   }
   dummy.rotation.set(0,0,0);
  }
 }
 for(const m of [boards,backs,posts,lips,kicks,bolts,braces,rackShadows]){
  m.instanceMatrix.needsUpdate=true;
  if(m.instanceColor)m.instanceColor.needsUpdate=true;
 }
 // Price-band notices: 1¢ low, 2¢ step ladder, 3¢ telescopic extension.
 for(let a=0;a<AISLES;a++)for(let side of [0,1]){
  const label=textLabel('1c  /  1c  /  2c  /  3c',2.65,.34,'#f4f2e8','#445651',34);
  label.position.set(aisleX(a)+(side===0?-2.3:2.3),3.38,12.15);
  label.rotation.y=0;add(label);
  const endPlate=round(.18,.85,.68,'#72837c');
  endPlate.position.set(aisleX(a)+(side===0?-3.1:3.1),2.45,11.56);
  const yellowGuard=round(.21,.14,.8,'#d4aa65');
  yellowGuard.position.set(aisleX(a)+(side===0?-3.1:3.1),2.04,11.56);
 }
 const maxForType=Math.ceil(AISLES/5)*2*BAYS*TIERS*SLOTS;
 meshes=Array.from({length:5},(_,i)=>{
   const metallic=i===0||i===4;
   const mat=new THREE.MeshStandardMaterial({
    map:productTexture(i),metalness:metallic?.22:.045,
    roughness:metallic?.41:.66
   });
   const m=add(new THREE.InstancedMesh(itemGeometry(i),mat,maxForType));
   m.name='shelfStockedProductsType'+i;
   m.count=0;m.frustumCulled=false;return m;
 });
 productAccents=Array.from({length:5},(_,i)=>
  [false,true].map(secondary=>{
   const metallic=i===0||i===4;
   const finish=new THREE.MeshStandardMaterial({
    color:i===1?'#dceef1':i===2?'#bc9c70':metallic?'#d9dcdc':'#d3b68d',
    metalness:metallic?.65:.14,roughness:metallic?.26:.51
   });
   const cap=add(new THREE.InstancedMesh(productAccentGeometry(i,secondary),finish,maxForType));
   cap.name='shelfProductDetail'+i+(secondary?'Seal':'Cap');
   cap.count=0;cap.frustumCulled=false;return cap;
  })
 );
 for(let i=s.floor*CELLS_PER_FLOOR;i<(s.floor+1)*CELLS_PER_FLOOR;i++){
   for(let k=0;k<s.fill[i];k++)drawProduct(i,k);
 }
}
function drawProduct(id,slot){
 const {floor,aisle,side,bay,tier}=decode(id);if(floor!==s.floor||!meshes.length)return;
 const m=meshes[aisle%5],idx=m.count++;if(idx>=m.instanceMatrix.count)return;
 const sg=side===0?-1:1;
 // Each product's center now matches the shelf board center (x +/- 3.4).
 // Lower the base to just above the shelf top instead of hovering at its edge.
 dummy.position.set(aisleX(aisle)+sg*3.4,TIER_Y[tier]+.015,bayZ(bay)+(slot-1.5)*.53);
 dummy.rotation.set(0,(slot+id)*1.14%6.28,0);dummy.scale.set(1,1,1);dummy.updateMatrix();
 m.setMatrixAt(idx,dummy.matrix);
 for(const extra of productAccents[aisle%5]||[]){
  extra.setMatrixAt(idx,dummy.matrix);extra.count=m.count;
  extra.instanceMatrix.needsUpdate=true;
 }
 const palettes=[['#9f5948','#b56b51','#b47d54'],['#72909c','#91a5aa','#b6c8c8'],['#805654','#5e745d','#68617a'],['#bd9f6d','#b59e75','#9d866b'],['#8b9c86','#a26d60','#79919b']];
 m.setColorAt(idx,color.set(['#ffffff','#e5eeeb','#d7e4e0'][slot%3]));
 m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;
}


return {buildShell,buildService,buildShelves,drawProduct,getMike:()=>mikeModel};
}
