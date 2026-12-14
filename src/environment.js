import * as THREE from 'three';
import {fixtureGeometry} from './mm-fixtures.js';
import {FIXTURES} from './mm-fixture-assets.mjs';
import {mountArchitecture} from './mm-architecture.js';
import {polishedTileTexture,matteWallTexture,brushedMetalTexture,productTexture,cartonTexture} from './textures.js';
import {addPackedCarton,addInventoryPallet,cartonMaterials} from './carton-model.js';
import {AISLES,BAYS,TIERS,SLOTS,CELLS_PER_FLOOR,DOCK,WAREHOUSE_CRATE_SOURCES,WAREHOUSE_STORAGE_LAYOUT,MAP_WIDTH_MULTIPLIER,aisleX,bayZ,decode,floorLabel} from './rules.mjs';
import {MEGA,REAR_SHIFT,REAR_WALK,LAST_BAY,EXPRESS_STATIONS,ROWS_PER_MODULE,shelfModuleBay,shelfRow} from './mega-layout.mjs';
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
  const height=type===0?.33:.51;
  const rad=type===0?.185:.14;
  const can=new THREE.LatheGeometry([[0,0],[rad*.80,0],[rad*.94,.012],[rad,.025],[rad,height-.035],[rad*.93,height-.012],[rad*.86,height],[0,height]].map(([r,y])=>new THREE.Vector2(r,y)),24);can.userData={productShape:'can'};
  return can;
 }
 if(type===3){
  // A cereal product is a crisp rectangular carton, not a curved bottle.
  const carton=new THREE.BoxGeometry(.40,.59,.24);
  const uv=carton.attributes.uv;for(let i=0;i<uv.count;i++){const face=Math.floor(i/4),u=uv.getX(i),v=uv.getY(i);uv.setXY(i,face===4||face===5?u*.74:.75+u*.25,v);}uv.needsUpdate=true;
  carton.translate(0,.295,0);carton.userData={productShape:'cereal-box'};
  return carton;
 }
 const points=type===1?[
  [0,0],[.145,0],[.155,.018],[.158,.035],[.151,.053],[.158,.071],[.158,.112],[.152,.128],[.158,.145],[.158,.236],[.151,.250],[.158,.265],[.158,.315],[.138,.375],
  [.12,.40],[.09,.445],[.057,.49],[.057,.62],[.069,.64],[.069,.665],[0,.665]
 ]:[
  [0,0],[.16,0],[.17,.018],[.17,.06],[.17,.46],[.158,.50],[.119,.56],[.064,.62],[.052,.66],[.052,.82],[.065,.835],[.065,.86],[0,.86]
 ];
 const bottle=new THREE.LatheGeometry(points.map(([radius,y])=>new THREE.Vector2(radius,y)),22);
 bottle.userData={productShape:type===1?'water-bottle-with-neck':'wine-bottle-with-neck'};
 return bottle;
}
// Detailed packaging finishes share the main product's instance positions.
// Only 10 extra instanced draws for thousands of cans, bottles and cartons.
function productAccentGeometry(type,secondary=false){
 if(type===0||type===4){
  const radius=type===0?.185:.14,height=type===0?.33:.51;
  if(secondary){
   if(type===4){const tab=new THREE.TorusGeometry(.043,.011,6,16);tab.rotateX(Math.PI/2);tab.scale(1.1,1,1.65);tab.translate(0,height+.017,.025);return tab;}
   const ring=new THREE.TorusGeometry(radius-.015,.012,6,24);
   ring.rotateX(Math.PI/2);ring.translate(0,.019,0);
   return ring;
  }
  const lid=new THREE.LatheGeometry([[0,height-.003],[radius*.76,height-.003],[radius*.83,height+.014],[radius*.94,height+.014],[radius*.98,height+.004],[radius*.98,height-.005],[0,height-.005]].map(([r,y])=>new THREE.Vector2(r,y)),24);return lid;
 }
 if(type===3){
  const fold=new THREE.BoxGeometry(.398,.012,.239);
  fold.translate(0,secondary?.006:.59,0);return fold;
 }
 const water=type===1,top=water?.665:.86;
 if(secondary){
  const collar=new THREE.TorusGeometry(water?.062:.061,.008,7,22);
  collar.rotateX(Math.PI/2);collar.translate(0,top-.07,0);
  return collar;
 }
 const lid=new THREE.CylinderGeometry(water?.072:.068,water?.072:.068,water?.055:.075,22);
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
function mikePortraitCanvas(floor,showFloor=true){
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
 if(showFloor)ctx.fillText('FLOOR '+String(floor+1).padStart(2,'0'),690,752);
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
 // One continuous, climate-controlled warehouse supermarket. Every perimeter
 // span, repeated fixture, sign and opening derives from the same layout.
 scene.background.set('#dcdedb');scene.fog.color.set('#dcdedb');
 const left=MEGA.left,right=MEGA.right,front=MEGA.front,back=MEGA.back;
 const cx=(left+right)/2,cz=(front+back)/2,w=right-left,d=back-front,H=MEGA.ceilingHeight;
 const floorTex=polishedTileTexture();floorTex.repeat.set(w*MAP_WIDTH_MULTIPLIER/4,d/4);
 const floorMat=new THREE.MeshPhysicalMaterial({color:'#e0e0dd',map:floorTex,roughness:.46,metalness:0,clearcoat:.13,clearcoatRoughness:.52,bumpMap:floorTex,bumpScale:.0018});
 const ground=add(new THREE.Mesh(new THREE.PlaneGeometry(w,d),floorMat));ground.name='commercialPorcelainFloor';ground.rotation.x=-Math.PI/2;ground.position.set(cx,0,cz);ground.receiveShadow=true;
 const wallMap=matteWallTexture();wallMap.repeat.set(1,1);
 const paint=new THREE.MeshStandardMaterial({color:'#9c9a94',map:wallMap,roughness:.70,bumpMap:wallMap,bumpScale:.009});
 const ceilingPaint=new THREE.MeshStandardMaterial({color:'#e5e8eb',roughness:.8});
 const lower=new THREE.MeshStandardMaterial({color:'#89949a',roughness:.58,metalness:.12});
 const concrete=new THREE.MeshStandardMaterial({color:'#c2c3bc',roughness:.88});
 const steel=new THREE.MeshStandardMaterial({color:'#a3acac',metalness:.32,roughness:.39});
 const trim=new THREE.MeshStandardMaterial({color:'#59666a',metalness:.22,roughness:.47});
 const enamel=new THREE.MeshStandardMaterial({color:'#e7e6de',metalness:.12,roughness:.43});
 const glass=new THREE.MeshStandardMaterial({color:'#b9dce5',roughness:.19,metalness:.08,emissive:'#6699aa',emissiveIntensity:.22});
 const diffuser=new THREE.MeshStandardMaterial({color:'#f8fbff',emissive:'#eaf3ff',emissiveIntensity:1.5,roughness:.45});
 const shell=new THREE.Group();shell.name='continuousMegaShell';shell.userData.proportionFixed=true;add(shell);
 const part=(name,ww,hh,dd,x,y,z,mat)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(ww,hh,dd),mat);m.name=name;m.position.set(x,y,z);shell.add(m);return m;};
 part('singleCeiling',w,.30,d,cx,H,cz,ceilingPaint);
 // Actual masonry segments create door apertures, never paint a false door
 // on a solid wall. Side windows are true cut-outs with recessed glazing.
 function wallRun(axis,fixed,min,max,openings){
  let cursor=min;
  const panel=(a,b,y0,y1,mat=paint,name='structuralWall')=>{
   if(b-a<=.001||y1-y0<=.001)return;
   const m=part(name,axis==='x'?b-a:.50,y1-y0,axis==='x'?.50:b-a,
    axis==='x'?(a+b)/2:fixed,(y0+y1)/2,axis==='x'?fixed:(a+b)/2,mat);
   if(mat===paint||mat===lower){const pos=m.geometry.attributes.position,uv=m.geometry.attributes.uv;for(let i=0;i<pos.count;i++){const u=(axis==='x'?pos.getX(i)+m.position.x:pos.getZ(i)+m.position.z)/4;uv.setXY(i,u,(pos.getY(i)+m.position.y)/4);}uv.needsUpdate=true;}
   m.receiveShadow=true;
  };
  const solid=(a,b)=>{panel(a,b,0,1.12,lower,'wallWainscot');panel(a,b,1.12,H,paint);};
  for(const o of openings.slice().sort((a,b)=>a.a-b.a)){
   solid(cursor,o.a);panel(o.a,o.b,0,Math.min(1.12,o.y0),lower,'wallWainscot');panel(o.a,o.b,1.12,o.y0,paint);panel(o.a,o.b,o.y1,H,paint);
   if(o.window){
    const mid=(o.a+o.b)/2,len=o.b-o.a,h=o.y1-o.y0,yy=(o.y0+o.y1)/2;
    const facing=axis==='x'?0:fixed===left?Math.PI/2:-Math.PI/2;
    mountArchitecture(shell,'WindowModule',axis==='x'?mid:fixed,yy,axis==='x'?fixed:mid,facing,h/2.8);
   }
   cursor=o.b;
  }
  solid(cursor,max);
 }
 const sideWindows=[];for(let n=0;16+n*20<back-20;n++){const z=16+n*20;if(n%3===2||Math.abs(z-85)<10)continue;sideWindows.push({a:z-4,b:z+4,y0:H-4.9,y1:H-2.1,window:true});}
 wallRun('z',left,front,back,[...sideWindows,{a:83.3,b:86.7,y0:0,y1:4.65}]);
 wallRun('z',right,front,back,sideWindows);
 const frontOpen=[{a:42.5,b:50.5,y0:0,y1:5.45}];
 for(let x=70;x<right-10;x+=25)frontOpen.push({a:x-4,b:x+4,y0:9.4,y1:12.4,window:true});
 wallRun('x',front,left,right,frontOpen);
 wallRun('x',back,left,right,[]);
 // All repeating fixtures use shared meshes with instancing, and remain
 // aligned to the aisle centre lines rather than old 10-aisle dimensions.
 const matrix=new THREE.Object3D();
 function batch(name,geo,mat,points){
  if(!points.length)return null;const inst=new THREE.InstancedMesh(geo,mat,points.length);inst.name=name;
  points.forEach((p,i)=>{matrix.position.set(p[0],p[1],p[2]);matrix.rotation.set(0,0,p[3]||0);matrix.scale.set(1,1,1);matrix.updateMatrix();inst.setMatrixAt(i,matrix.matrix);});
  inst.instanceMatrix.needsUpdate=true;inst.computeBoundingSphere();shell.add(inst);return inst;
 }
 const lightPoints=[],mountPoints=[],ductPoints=[],beamPoints=[],sprinklerPoints=[],columnPoints=[],bottomChords=[],webs=[],lightHangers=[];
 for(let z=4;z<back-7;z+=16){
  beamPoints.push([cx,H-.38,z]);bottomChords.push([cx,H-1.22,z]);
  for(let x=left+2.5;x<right-2.5;x+=5)webs.push([x,H-.80,z,Math.PI/2+(Math.round((x-left-2.5)/5)%2?-.17:.17)]);
  for(let a=0;a<AISLES;a++){
   const x=aisleX(a);
   lightPoints.push([x,H-1.03,z+2]);mountPoints.push([x,H-.83,z+2]);
   lightHangers.push([x-1.9,H-.4,z+2],[x+1.9,H-.4,z+2]);
   if(a%3===0)sprinklerPoints.push([x-2.4,H-1.42,z+5]);
  }
 }
 for(let a=0;a<AISLES;a+=3)ductPoints.push([aisleX(a)+4.6,H-1.12,cz]);
 for(let z=6;z<back-2;z+=20)for(const x of [left+.56,right-.52]){
  if(x<0&&Math.abs(z-85)<3)continue;columnPoints.push([x,H/2,z]);
 }
 batch('ceilingCrossBeams',new THREE.BoxGeometry(w,.24,.58),steel,beamPoints);
 batch('roofTrussLowerChord',new THREE.BoxGeometry(w,.13,.26),steel,bottomChords);
 batch('roofTrussDiagonalWeb',new THREE.BoxGeometry(.105,5.05,.13),steel,webs);
 batch('luminaireSuspensionRod',new THREE.CylinderGeometry(.025,.025,.78,8),trim,lightHangers);
 batch('alignedLuminaireHousing',roundedGeo(4.65,.20,.78,.06),enamel,mountPoints);
 batch('alignedLuminaireDiffuser',roundedGeo(4.42,.09,.60,.035),diffuser,lightPoints);
 batch('longitudinalAirDucts',new THREE.BoxGeometry(1.1,.65,d-5),steel,ductPoints);
 batch('sprinklerHeads',new THREE.CylinderGeometry(.10,.16,.19,14),trim,sprinklerPoints);
 batch('perimeterSupportColumns',new THREE.CylinderGeometry(.29,.29,H-.35,20),concrete,columnPoints);
 const basePoints=columnPoints.map(p=>[p[0],.25,p[2]]);
 batch('columnBaseProtection',roundedGeo(.58,.50,.58,.045),trim,basePoints);
 // Repeated steel bump strips and an aisle-aligned pair of readable signs.
 for(let a=0;a<AISLES;a++){
  const x=aisleX(a),label='AISLE '+String(a+1).padStart(2,'0')+'  /  '+goods[a%goods.length];
  for(const z of [8.0,REAR_WALK+1.0]){
   const sign=textLabel(label,5.5,.78,'#344944','#fffdf3',42,z<20?'entrance':'interior');
   sign.name='alignedAisleSign';sign.position.set(x,5.1,z);shell.add(sign);
   const signFrame=part('aisleSignFrame',5.7,.91,.12,x,5.1,z+(z<20?.10:-.10),trim);
   for(const side of [-1,1])part('aisleSignSuspension',.04,H-5.6,.04,x+side*2.25,(H+5.6)/2,z,steel);
  }
 }
 const name=textLabel('MUSTACHE MART  /  SUPERSTORE',14,1.15,'#38524a','#ffffff',50,'interior');
 name.position.set(46.5,14.2,front+.31);add(name);
 const dir=textLabel('RECEIVING WAREHOUSE  /  BACK OF STORE',12,.70,'#e3e2d7','#34443f',33,'interior');dir.position.set(46.5,12.9,front+.32);add(dir);
 for(let z=24;z<LAST_BAY-3;z+=45){
  const marker=textLabel('RECEIVING  ↑',2.8,.56,'#dedcc9','#485b52',33,'interior');marker.rotation.x=-Math.PI/2;marker.rotation.y=0;marker.position.set(1.5,.042,z);add(marker);
 }
 // Removed freestanding rear shutter; exterior wall stays intact.
 const utility=new THREE.Group();utility.name='perimeterWallUtilities';utility.userData.proportionFixed=true;shell.add(utility);
 const utilitySteel=new THREE.MeshStandardMaterial({color:'#87939b',metalness:.35,roughness:.37});
 const utilityDark=new THREE.MeshStandardMaterial({color:'#414d54',metalness:.16,roughness:.56});
 const safetyRed=new THREE.MeshPhysicalMaterial({color:'#a23d36',roughness:.34,clearcoat:.22});
 function wallPart(name,w,h,d,x,y,z,mat){const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);mesh.name=name;mesh.position.set(x,y,z);utility.add(mesh);return mesh;}
 for(const side of [-1,1]){const wallX=side<0?left+.25:right-.25;const into=-side;
  for(let z=16;z<back-12;z+=19){if(side<0&&Math.abs(z-85)<8)continue;const mode=(Math.floor(z/19)+(side<0?0:2))%4;
   if(mode===0){wallPart('wallElectricalCabinet',.18,1.4,1.04,wallX+into*.08,2.15,z,utilitySteel);wallPart('wallCabinetDoor',.025,1.22,.90,wallX+into*.182,2.15,z,utilityDark);wallPart('wallConduit',.055,3.8,.07,wallX+into*.10,4.58,z,utilitySteel);wallPart('wallCabinetLatch',.06,.12,.06,wallX+into*.22,2.15,z+.33,utilitySteel);}
   else if(mode===1){wallPart('wallVentilationFrame',.16,.82,1.70,wallX+into*.07,6.6,z,utilityDark);for(let i=0;i<8;i++)wallPart('wallVentLouver',.12,.045,1.56,wallX+into*.12,6.30+i*.085,z,utilitySteel);}
   else if(mode===2){wallPart('wallFireEquipmentCabinet',.20,1.15,.72,wallX+into*.09,1.9,z,safetyRed);wallPart('wallFireEquipmentInset',.025,.80,.47,wallX+into*.20,1.9,z,utilityDark);const sign=textLabel('FIRE EQUIPMENT',.82,.27,'#a23d36','#ffffff',28,'interior');sign.rotation.y=into*Math.PI/2;sign.position.set(wallX+into*.218,2.65,z);utility.add(sign);}
   else{wallPart('wallUtilityAccess',.14,.65,.85,wallX+into*.06,3.6,z,utilitySteel);const sign=textLabel('SERVICE / AUTHORIZED',1.36,.35,'#e3b54e','#29353c',24,'interior');sign.rotation.y=into*Math.PI/2;sign.position.set(wallX+into*.148,4.12,z);utility.add(sign);}
   wallPart('wallProtectionRail',.12,.18,5.6,wallX+into*.055,.64,z,utilityDark);
  }
 }
 buildEmployeeOfMonthPortrait();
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
 const root=new THREE.Group();root.name='receivingSupplyPortal';root.position.z=REAR_SHIFT;add(root);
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
 // Six identical same-storey express stations. Door frames, inset brushed
 // metal leaves and call controls are grouped so they cannot stretch apart.
 const brushMap=brushedMetalTexture();
 const brushed=new THREE.MeshStandardMaterial({color:'#b5c2cb',map:brushMap,metalness:.76,roughness:.29,bumpMap:brushMap,bumpScale:.003});
 const dark=new THREE.MeshStandardMaterial({color:'#354144',metalness:.22,roughness:.48});
 const pale=new THREE.MeshStandardMaterial({color:'#c0cad1',map:brushMap,metalness:.68,roughness:.36});
 const brass=new THREE.MeshStandardMaterial({color:'#c2a36d',metalness:.48,roughness:.36});
 for(const station of EXPRESS_STATIONS){
  const root=new THREE.Group();root.name='expressStation';root.userData={station:station.id,keepProportion:true};
  root.position.set(station.x,0,station.z);root.rotation.y=station.angle;add(root);
  const R=(w,h,d,mat,x,y,z)=>{const m=round(w,h,d,mat,root);m.position.set(x,y,z);return m;};
  // Open four-wall alcove: back, two side walls and a front wall with a wide opening.
  const concreteWall=new THREE.MeshStandardMaterial({color:'#a8a6a0',roughness:.78});
  R(6.75,4.2,.24,concreteWall,0,2.1,-.55).name='fastTravelBackWall';
  for(const side of [-1,1]){R(.24,4.2,3.5,concreteWall,side*3.28,2.1,1.25).name='fastTravelSideWall';R(.78,4.2,.24,concreteWall,side*2.90,2.1,2.88).name='fastTravelFrontPier';}
  R(6.75,.50,.24,concreteWall,0,4.45,2.88).name='fastTravelFrontHeader';
  mountArchitecture(root,'TravelFrame',0,0,2.88);
  const title=textLabel('FAST TRAVEL  /  '+station.label,5.9,.45,'#394d4e','#f3f5ed',32,'interior');title.position.set(0,4.45,3.02);root.add(title);
  const marker=textLabel('E  ·  SELECT DESTINATION',3.8,.48,'#304542','#f3f5ed',32,'interior');marker.position.set(0,2.25,-.39);root.add(marker);
 }
 // Removed the interior warehouse divider. Rear storage remains open.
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
 const dockTerminal=round(.85,1.1,.52,'#7a8b8c');dockTerminal.position.set(DOCK.x+2.2,.59,95.8+REAR_SHIFT);
 const dockScreen=round(.64,.43,.08,new THREE.MeshBasicMaterial({color:'#accfbd'}));dockScreen.position.set(DOCK.x+2.2,.95,95.49+REAR_SHIFT);
 // Receiving workstation: hanging rack structure, scanners, pallet jack and boxes.
 const scanner=round(.15,.37,.26,'#32454b');scanner.position.set(DOCK.x+2.5,.99,95.1+REAR_SHIFT);
 const scannerLight=round(.1,.052,.15,new THREE.MeshBasicMaterial({color:'#7fe6bb'}));scannerLight.position.set(DOCK.x+2.5,1.2,95.02+REAR_SHIFT);

 const serviceHeader=new THREE.Group();serviceHeader.name='alignedCustomerServiceHeader';serviceHeader.position.set((1.5+PAY.x)/2,5.1,MEGA.front+.36);serviceHeader.userData.keepProportion=true;add(serviceHeader);
 mountArchitecture(serviceHeader,'ServiceHeader');
 const entranceSign=textLabel('CUSTOMER SERVICE | PAYROLL',17.15,.78,'#e5e5db','#475752',39,'interior');entranceSign.name='alignedCustomerServiceSign';entranceSign.position.z=.143;serviceHeader.add(entranceSign);
 // Follow-through markers guide the player toward distant stock.
 const rearArrow=textLabel('STOCKROOM / RECEIVING  ↑  405 m',8.0,.68,'#46594e','#ffffff',36);
 rearArrow.position.set(1.6,4.6,8.8);add(rearArrow);
}
// Chunked shelf rows avoid rendering 144,000 items and every rack in the
// giant store at once. Each chunk owns immutable bounds and its stock buffers.
const CHUNK_BAYS=15;
let stockChunks=new Map(),bulkStock=false,detailChunks=[];
function rackUprightTexture(){
 const canvas=document.createElement('canvas');canvas.width=64;canvas.height=512;
 const ctx=canvas.getContext('2d');ctx.fillStyle='#65727c';ctx.fillRect(0,0,64,512);
 const grad=ctx.createLinearGradient(0,0,64,0);grad.addColorStop(0,'#303a43');grad.addColorStop(.22,'#77848e');grad.addColorStop(.78,'#64727e');grad.addColorStop(1,'#303a43');ctx.fillStyle=grad;ctx.fillRect(0,0,64,512);
 for(let y=11;y<512;y+=24){ctx.fillStyle='#9ca8ae';ctx.fillRect(24,y-1,16,12);ctx.fillStyle='#252e34';ctx.fillRect(25,y,14,10);ctx.fillStyle='#111a20';ctx.fillRect(26,y+1,12,3);ctx.fillStyle='#708087';ctx.fillRect(25,y+9,14,1);}ctx.fillStyle='rgba(15,25,29,.28)';ctx.fillRect(7,0,2,512);ctx.fillRect(55,0,2,512);
 const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;return tex;
}
function buildShelves(){
 stockChunks=new Map();detailChunks=[];
 const lightPaint=new THREE.MeshPhysicalMaterial({color:'#'+FIXTURES.FixtureShelfDeck[0][3],metalness:FIXTURES.FixtureShelfDeck[0][5],roughness:FIXTURES.FixtureShelfDeck[0][4],clearcoat:.16,clearcoatRoughness:.42});
 const backingPaint=new THREE.MeshStandardMaterial({color:'#343e48',metalness:.20,roughness:.56});
 const darkPaint=new THREE.MeshStandardMaterial({color:'#303942',metalness:.30,roughness:.46});
 const uprightMap=rackUprightTexture();
 const uprightMat=new THREE.MeshStandardMaterial({map:uprightMap,metalness:.29,roughness:.42,bumpMap:uprightMap,bumpScale:.009});
 const aluminum=new THREE.MeshStandardMaterial({color:'#aeb9c1',metalness:.62,roughness:.33});
 const labelCanvas=document.createElement('canvas');labelCanvas.width=512;labelCanvas.height=64;const lc=labelCanvas.getContext('2d');lc.fillStyle='#e6e8e7';lc.fillRect(0,0,512,64);for(let i=0;i<4;i++){const x=i*128;lc.fillStyle='#242f38';lc.font='bold 12px sans-serif';lc.fillText(['NX4-72','R8Q-19','VX-03','ZK7-41'][i],x+8,17);lc.font='bold 24px sans-serif';lc.fillText(['QZ-5','L8X','N7V','T4R'][i],x+8,46);for(let k=0;k<12;k++){lc.fillRect(x+74+k*3,22,k%3===0?2:1,28);}}const labelMap=new THREE.CanvasTexture(labelCanvas);labelMap.colorSpace=THREE.SRGBColorSpace;
 const priceMat=new THREE.MeshStandardMaterial({color:'#d9dfe3',map:labelMap,metalness:.02,roughness:.66});
 const bracketMat=new THREE.MeshStandardMaterial({color:'#6c7879',metalness:.34,roughness:.43});
 const capMat=new THREE.MeshStandardMaterial({color:'#333e41',roughness:.68});
 const shadowMat=contactShadowMaterial(.34);
 // Beveled formed steel shelf deck, raised lip and slotted structural post.
 // Shared geometry is normalized once by the proportional rendering pass.
 const shadowGeo=new THREE.PlaneGeometry(2.68,7.92);shadowGeo.rotateX(-Math.PI/2);
 const geos={
  board:fixtureGeometry('FixtureShelfDeck'),back:new THREE.BoxGeometry(.10,RACK_HEIGHT,7.76),
  post:roundedGeo(.15,RACK_HEIGHT,.18,.025),rail:fixtureGeometry('FixtureShelfRail'),
  price:new THREE.BoxGeometry(.022,.078,7.45),kick:roundedGeo(.16,.34,7.72,.035),
  bracket:fixtureGeometry('FixtureShelfBracket'),cap:roundedGeo(.20,.10,.21,.025),shadow:shadowGeo
 };
 // Shared distant geometry has exactly the same silhouette envelope; small
 // bevels and hardware are not rasterized at distances where they are subpixel.
 const farBoard=new THREE.BoxGeometry(2.64,.11,7.76);farBoard.scale(1/MAP_WIDTH_MULTIPLIER,1,1);
 const farPost=new THREE.BoxGeometry(.15,RACK_HEIGHT,.18);farPost.scale(1/MAP_WIDTH_MULTIPLIER,1,1);
 const farRail=new THREE.BoxGeometry(.09,.18,7.74);farRail.scale(1/MAP_WIDTH_MULTIPLIER,1,1);
 const farKick=new THREE.BoxGeometry(.16,.34,7.72);farKick.scale(1/MAP_WIDTH_MULTIPLIER,1,1);
 const stockGeo=Array.from({length:5},(_,i)=>({
  body:itemGeometry(i),cap:productAccentGeometry(i,false),seal:productAccentGeometry(i,true),
  material:new THREE.MeshPhysicalMaterial({map:productTexture(i),metalness:i===0||i===4?.48:.015,roughness:i===3?.55:i===1||i===2?.19:.28,clearcoat:i===3?.04:.42,clearcoatRoughness:.28}),
  finish:new THREE.MeshStandardMaterial({color:i===1?'#dceef1':i===2?'#bc9c70':i===0||i===4?'#d9dcdc':'#d3b68d',metalness:i===0||i===4?.60:.10,roughness:i===0||i===4?.27:.51})
 }));
 const marker=new THREE.Object3D();
 function set(inst,index,x,y,z,rx=0,ry=0,rz=0,tint=null){
  marker.position.set(x,y,z);marker.rotation.set(rx,ry,rz);marker.scale.set(1,1,1);marker.updateMatrix();
  inst.setMatrixAt(index,marker.matrix);if(tint)inst.setColorAt(index,color.set(tint));
 }
 for(let a=0;a<AISLES;a++)for(let first=0;first<BAYS;first+=CHUNK_BAYS){
  const n=Math.min(CHUNK_BAYS,BAYS-first),per=n*2/ROWS_PER_MODULE,capacity=n*2*TIERS*SLOTS;
  const chunk=new THREE.Group();chunk.name='shelfChunk';chunk.userData={aisle:a,firstBay:first,lastBay:first+n-1};add(chunk);
  const center=new THREE.Vector3(aisleX(a),RACK_HEIGHT/2,(bayZ(first)+bayZ(first+n-1))/2);
  const radius=Math.hypot(5.2,RACK_HEIGHT/2+1,n*2.65/2+1);
  const batch=(name,g,mat,count,cast=true)=>{
   const m=new THREE.InstancedMesh(g,mat,count);m.name=name;m.castShadow=cast;m.receiveShadow=cast;
   m.boundingSphere=new THREE.Sphere(center.clone(),radius);m.userData.fixedChunkBounds=true;
   chunk.add(m);return m;
  };
  const boards=batch('shelfBoard',geos.board,lightPaint,per*TIERS);
  const backs=batch('shelfBackPanel',geos.back,backingPaint,per);
  const posts=batch('shelfSlottedUpright',geos.post,uprightMat,per*2);
  const rails=batch('shelfRolledEdge',geos.rail,aluminum,per*TIERS);
  const prices=batch('shelfPriceStrip',geos.price,priceMat,per*TIERS,false);
  const kicks=batch('shelfKickPlate',geos.kick,darkPaint,per);
  const brackets=batch('shelfDeckSupport',geos.bracket,bracketMat,per*TIERS*2);
  const caps=batch('shelfUprightCap',geos.cap,capMat,per*2,false);
  const shadows=batch('shelfContactShadows',geos.shadow,shadowMat,per,false);
  let ri=0,pi=0,ti=0,bi=0;
  for(const side of [0,1])for(let bay=first;bay<first+n;bay+=ROWS_PER_MODULE){
   const sg=side===0?-1:1,x=aisleX(a)+sg*3.4,z=bayZ(shelfModuleBay(bay));
   set(backs,ri,x+sg*1.31/MAP_WIDTH_MULTIPLIER,RACK_HEIGHT/2,z);
   set(kicks,ri,x-sg*1.19/MAP_WIDTH_MULTIPLIER,.22,z);
   set(shadows,ri,x,.018,z);ri++;
   for(const off of [-3.78,3.78]){
    set(posts,pi,x+sg*.10,RACK_HEIGHT/2,z+off);set(caps,pi,x+sg*.10,RACK_HEIGHT+.035,z+off);pi++;
   }
   for(let tier=0;tier<TIERS;tier++){
    const y=TIER_Y[tier];
    set(boards,ti,x,y-.07,z);
    set(rails,ti,x-sg*1.26/MAP_WIDTH_MULTIPLIER,y+.025,z,0,0,0,tier===3?'#a9b7c3':tier===2?'#b8c4cd':'#ffffff');
    set(prices,ti,x-sg*1.322/MAP_WIDTH_MULTIPLIER,y+.025,z);ti++;
    for(const off of [-3.65,3.65])set(brackets,bi++,x+sg*.85/MAP_WIDTH_MULTIPLIER,y-.18,z+off,0,0,sg*.12);
   }
  }
  for(const m of [boards,backs,posts,rails,prices,kicks,brackets,caps,shadows]){
   m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;
  }
  const type=a%5,assets=stockGeo[type];
  const body=batch('shelfStockedProductsType'+type,assets.body,assets.material,capacity);
  const cap=batch('shelfProductDetail'+type+'Cap',assets.cap,assets.finish,capacity,false);
  const seal=batch('shelfProductDetail'+type+'Seal',assets.seal,assets.finish,capacity,false);
  for(const m of [body,cap,seal]){m.count=0;m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);m.userData.proportionFixed=true;}
  stockChunks.set(a+':'+first,{body,cap,seal});
  detailChunks.push({chunk,center,radius,near:true,swaps:[[boards,geos.board,farBoard],[posts,geos.post,farPost],[rails,geos.rail,farRail],[kicks,geos.kick,farKick]],details:[brackets,caps,prices,cap,seal],shadow:[boards,backs,posts,rails,kicks,body]});
 }
 refreshStock();
}
function updateDetail(x,z){
 for(const entry of detailChunks){
  const distance=Math.hypot((entry.center.x-x)*MAP_WIDTH_MULTIPLIER,entry.center.z-z)-entry.radius;
  entry.chunk.visible=distance<245;
  const near=entry.near?distance<58:distance<46;
  if(near===entry.near)continue;entry.near=near;
  for(const [mesh,full,coarse] of entry.swaps)mesh.geometry=near?full:coarse;
  for(const mesh of entry.details)mesh.visible=near;
  for(const mesh of entry.shadow)mesh.castShadow=near;
 }
}
function refreshStock(){
 bulkStock=true;
 for(const entry of stockChunks.values())for(const m of [entry.body,entry.cap,entry.seal])m.count=0;
 for(let id=0;id<CELLS_PER_FLOOR;id++)for(let slot=0;slot<s.fill[id];slot++)drawProduct(id,slot);
 bulkStock=false;
 for(const entry of stockChunks.values())for(const m of [entry.body,entry.cap,entry.seal]){
  m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;
 }
}
function drawProduct(id,slot){
 const {floor,aisle,side,bay,tier}=decode(id);if(floor!==s.floor)return;
 const entry=stockChunks.get(aisle+':'+Math.floor(bay/CHUNK_BAYS)*CHUNK_BAYS);if(!entry)return;
 const m=entry.body,idx=m.count;if(idx>=m.instanceMatrix.count)return;
 const sg=side===0?-1:1;
 // Four front-facing items in each of three depth rows. Logical IDs stay intact.
 // Inverse world-X compensation must be applied AFTER rotation (not to the
 // local mesh). This preserves circles, bottle shoulders and flat carton faces.
 // Three staggered rows cover the visible shelf frontage without inventing stock.
 // Each product uses uniform scaling; no stretched cans or oval bottles.
 const row=shelfRow(bay),x=aisleX(aisle)+sg*(3.4+(row-1)*.82/MAP_WIDTH_MULTIPLIER),z=bayZ(shelfModuleBay(bay))+(slot-1.5)*1.75+(row-1)*.55;
 dummy.position.set(x,TIER_Y[tier]-.015,z);
 // Both shelf sides face their aisle; wrapped product art is centered on +Z.
 dummy.rotation.set(0,(side===0?Math.PI/2:-Math.PI/2),0);dummy.scale.setScalar([2.02,2.35,2.05,2.1,2.65][aisle%5]);dummy.updateMatrix();
 const e=dummy.matrix.elements;for(const i of [0,4,8])e[i]/=MAP_WIDTH_MULTIPLIER;
 m.setMatrixAt(idx,dummy.matrix);m.count++;
 m.setColorAt(idx,color.set(['#ffffff','#e9eeea','#e0e7e2'][slot%3]));
 for(const extra of [entry.cap,entry.seal]){extra.setMatrixAt(idx,dummy.matrix);extra.count=m.count;if(!bulkStock)extra.instanceMatrix.needsUpdate=true;}
 if(!bulkStock){m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true;}
}

return {buildShell,buildService,buildShelves,updateDetail,refreshStock,drawProduct,getMike:()=>mikeModel,menuPortrait:index=>mikePortraitCanvas(index,false)};
}
