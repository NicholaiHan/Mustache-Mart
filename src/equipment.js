import * as THREE from 'three';
import {moldedGeometry,softFinish} from './mm-r1-world.js';
import {REAR_SHIFT} from './mega-layout.mjs';
import {ladderTop,stackedLadderTop} from './ladder.mjs';
import {BAYS,aisleX,bayZ,isTransferBridge,bridgeTravelTicks,MAP_WIDTH_MULTIPLIER,BELT_MOVE_SECONDS,BELT_CAPACITY} from './rules.mjs';
import {addPackedCarton,addInventoryPallet,cartonMaterials} from './carton-model.js';
// Equipment design and conveyor/cart/ladder geometry.
export function equipmentMaterial(hex, metalness=.12, roughness=.48){
 return softFinish(hex,metalness,roughness);
}
export function cylinder(radius,depth,material,parent,x,y,z,rotation=0){
 const part=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,depth,20),material);
 part.rotation.z=rotation;part.position.set(x,y,z);parent.add(part);return part;
}
export function industrialWheel(parent,x,y,z,r=.26){
 const rubber=equipmentMaterial('#292d2f',.025,.85),rim=equipmentMaterial('#b0b8b8',.52,.32);
 const tireProfile=[[-.085,.68],[-.085,.84],[-.073,.96],[-.045,1],[.045,1],[.073,.96],[.085,.84],[.085,.68]]
  .map(([height,radius])=>new THREE.Vector2(r*radius,height));
 const tire=new THREE.Mesh(new THREE.LatheGeometry(tireProfile,24),rubber);
 tire.name='roundedIndustrialRubberTire';tire.rotation.z=Math.PI/2;tire.position.set(x,y,z);parent.add(tire);
 cylinder(r*.68,.17,rim,parent,x,y,z,Math.PI/2);
 cylinder(r*.43,.182,equipmentMaterial('#596568',.43,.39),parent,x,y,z,Math.PI/2);
 cylinder(r*.19,.195,equipmentMaterial('#bb8446',.24,.42),parent,x,y,z,Math.PI/2);
 const side=x<0?-1:1;
 const hubRing=new THREE.Mesh(new THREE.TorusGeometry(r*.54,r*.045,6,24),rim);
 hubRing.rotation.y=Math.PI/2;hubRing.position.set(x+side*.094,y,z);parent.add(hubRing);
}

export function createEquipment({s,round,getWorld,getLadder,getBeltCrates,getFeedCrates,setClawVisual}){
// Shared materials keep hundreds of seamless conveyor segments inexpensive.
const beltSteel=equipmentMaterial('#c1c5c3',.38,.36);
const beltRim=equipmentMaterial('#858e90',.43,.34);
const beltRubber=equipmentMaterial('#303436',.02,.76);
const beltGroove=equipmentMaterial('#373c3e',.03,.79);
const beltGold=equipmentMaterial('#c58b43',.23,.42);
const beltShadow=equipmentMaterial('#172125',.08,.74);
const beltStripe=equipmentMaterial('#aab4b2',.04,.62);
const beltCardboard=equipmentMaterial('#bca582',0,.9);
// Shared real-model geometry; every paid segment retains its three stock
// slots, 2.65m pitch, original belt surface height and routing orientation.
const beltGeometry=new Map();
const brushedFrame=equipmentMaterial('#b7c2c3',.40,.35);
const powderCoat=equipmentMaterial('#f0eee8',.03,.29);
const anodized=equipmentMaterial('#29363f',.36,.43);
const driveOrange=equipmentMaterial('#f49c32',.05,.33);
const safetyYellow=equipmentMaterial('#dfae35',.22,.38);
const greenStatus=new THREE.MeshBasicMaterial({color:'#7bd9a8'});
const fastenerMat=equipmentMaterial('#adb7b8',.67,.30);
const beltTop=equipmentMaterial('#333637',.025,.78);
const treadMap=(()=>{
 const size=128,data=new Uint8Array(size*size*4);let seed=0x83c4ab;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  const groove=y%21===0?12:0,v=222+(seed>>>28)-groove,k=(y*size+x)*4;
  data[k]=data[k+1]=data[k+2]=v;data[k+3]=255;
 }
 const tex=new THREE.DataTexture(data,size,size);tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.repeat.set(2,5);tex.magFilter=THREE.LinearFilter;tex.minFilter=THREE.LinearFilter;tex.needsUpdate=true;return tex;
})();
beltTop.bumpMap=treadMap;beltTop.bumpScale=.005;beltTop.map=treadMap;
function beltPart(w,h,d,mat,parent,x,y,z,name){
 const key=[w,h,d].join(':');let geometry=beltGeometry.get(key),mesh;
 if(!geometry){mesh=round(w,h,d,mat,parent);geometry=mesh.geometry;beltGeometry.set(key,geometry);}
 else{mesh=new THREE.Mesh(geometry,mat);parent.add(mesh);}
 mesh.position.set(x,y,z);if(name)mesh.name=name;mesh.castShadow=true;mesh.receiveShadow=true;return mesh;
}
const rollerGeo=new THREE.CylinderGeometry(.102,.102,1.04,24);
const screwGeo=new THREE.CylinderGeometry(.028,.028,.022,8);
function makeBelt(f,a,segment,freePiece=null){
 const group=new THREE.Group();getWorld().add(group);
 group.name='continuousConveyorSection';group.userData.keepProportion=true;
 if(freePiece)group.position.set(freePiece.x,0,freePiece.z);
 else group.position.set(aisleX(a)+1.4,0,bayZ(BAYS-1-segment));
 const direction=freePiece?freePiece.dir:(s.beltDirection?.[f]?.[a]?.[segment]||0);
 group.rotation.y=-direction*Math.PI/2;
 // Logical X spacing is intentionally widened. East/west belt length must
 // span the actual grid interval; parcel proportions remain independent.
 if(freePiece&&(direction%2===1||freePiece.junctionMode)){group.userData.proportionFixed=true;delete group.userData.keepProportion;}
 const pitch=2.65,skinLength=2.68;
 const P=(w,h,d,m,x,y,z,name)=>beltPart(w,h,d,m,group,x,y,z,name);
 // Aluminum extrusion frame with open lower return run and independent
 // drive components: this reads as manufactured equipment, not stacked boxes.
 P(1.10,.105,pitch-.025,brushedFrame,0,.49,0,'conveyorLoadBed');
 P(.96,.054,skinLength,beltTop,0,.607,0,'conveyorContinuousRubber');
 P(.91,.035,skinLength,beltRubber,0,.358,0,'conveyorReturnBelt');
 for(const side of [-1,1]){
  P(.115,.245,pitch,brushedFrame,side*.57,.465,0,'extrudedConveyorSideBeam');
  P(.021,.064,pitch-.06,anodized,side*.635,.453,0,'longitudinalExtrusionSlot');
  P(.024,.025,pitch-.06,fastenerMat,side*.647,.531,0,'machinedEdgeHighlight');
  if(!freePiece?.junctionMode){P(.065,.115,skinLength,safetyYellow,side*.548,.675,0,'conveyorSafetyGuide');
  P(.025,.035,skinLength,beltGroove,side*.50,.70,0,'replaceableGuideLiner');}
  for(const z of [-1.08,1.08]){
   const bolt=new THREE.Mesh(screwGeo,fastenerMat);bolt.rotation.z=Math.PI/2;bolt.position.set(side*.642,.505,z);group.add(bolt);
   P(.125,.185,.18,anodized,side*.57,.476,z,'rollerBearingBlock');
  }
  if(segment%2===0||freePiece){
   for(const z of [-.95,.95]){
    P(.125,.405,.135,powderCoat,side*.49,.235,z,'squareTubeConveyorLeg');
    P(.19,.075,.18,brushedFrame,side*.49,.10,z,'adjustableLegCollar');
    P(.21,.043,.24,anodized,side*.49,.045,z,'rubberLevelingFoot');
    P(.045,.13,.045,fastenerMat,side*.49,.11,z,'levelingScrew');
   }
  }
 }
 // Crossbars attach the side frames and form the real under-belt structure.
 for(const z of [-.92,.92]){
  P(1.10,.08,.12,brushedFrame,0,.29,z,'conveyorCrossBrace');
  P(1.04,.09,.095,anodized,0,.405,z,'beltReturnSupport');
 }
 if(segment%2===0||freePiece){
  P(1.01,.08,.13,brushedFrame,0,.15,0,'stabilizingUnderframe');
  const brace=P(.075,.075,1.88,brushedFrame,0,.18,0,'diagonalFrameBrace');brace.rotation.y=.36;
 }
 // Fine directional markings stay visually secondary to the working rubber.
 for(const z of [-.82,.12,.98]){
  const shaft=P(.024,.007,.19,beltStripe,0,.638,z,'subtleTravelArrow');
  for(const side of [-1,1]){const tip=P(.022,.007,.11,beltStripe,side*.039,.639,z-.12);tip.rotation.y=side*.63;}
 }
 const lastSection=freePiece||segment===(s.belts[f]?.[a]||1)-1;
 for(const end of (freePiece?[1,-1]:[...(segment===0?[1]:[]),...(lastSection?[-1]:[])])){
  const pulley=new THREE.Mesh(rollerGeo,brushedFrame);pulley.name='machinedEndRoller';pulley.rotation.z=Math.PI/2;pulley.position.set(0,.51,end*1.20);pulley.castShadow=true;group.add(pulley);
  for(const side of [-1,1])P(.13,.21,.27,anodized,side*.60,.515,end*1.20,'endRollerHousing');
  P(1.13,.065,.10,brushedFrame,0,.39,end*1.23,'returnBeltGuard');
 }
 if(segment===0||freePiece){
  // Side-mounted cylindrical drive motor with end cap, cooling ribs,
  // mounting plate and understated amber industrial finish.
  P(.17,.27,.39,anodized,.646,.40,1.03,'driveMountingPlate');
  const motor=new THREE.Mesh(new THREE.CylinderGeometry(.145,.145,.30,24),driveOrange);
  motor.name='cylindricalConveyorDriveMotor';motor.rotation.z=Math.PI/2;motor.position.set(.79,.43,1.02);motor.castShadow=true;group.add(motor);
  for(let i=0;i<5;i++){
   const fin=new THREE.Mesh(new THREE.TorusGeometry(.15,.012,6,24),anodized);fin.rotation.y=Math.PI/2;fin.position.set(.68+i*.05,.43,1.02);group.add(fin);
  }
  P(.07,.24,.24,brushedFrame,.95,.43,1.02,'motorEndCover');
  P(.095,.13,.16,anodized,.79,.61,1.02,'terminalJunctionBox');
  P(.085,.30,.28,safetyYellow,-.68,.43,1.02,'driveSafetyGuard');
  P(.10,.18,.24,anodized,-.66,.48,-.86,'conveyorControlBox');
  P(.012,.045,.045,greenStatus,-.717,.52,-.91,'conveyorRunningIndicator');
  P(.025,.025,1.83,beltRubber,-.645,.37,.10,'conveyorPowerConduit');
 }
 if(freePiece?.junctionMode){
  P(2.62,.18,2.62,anodized,0,.49,0,'sortingJunctionChassis');
  P(2.59,.05,2.59,beltRubber,0,.61,0,'sortingJunctionDeck');
  const disk=new THREE.Mesh(new THREE.CylinderGeometry(.52,.52,.028,32),fastenerMat);disk.name='sortingJunctionTurntable';disk.position.y=.65;group.add(disk);
  for(const side of [-1,1])for(const z of [-1.15,1.15])P(.20,.22,.20,safetyYellow,side*1.18,.68,z,'sortingJunctionGuard');
  for(const side of [-1,1])for(let k=0;k<3;k++){const roll=new THREE.Mesh(rollerGeo,fastenerMat);roll.rotation.x=Math.PI/2;roll.scale.y=.65;roll.position.set(side*(.68+k*.25),.56,0);group.add(roll);}
  P(.16,.09,.18,greenStatus,-1.19,.82,1.18,'sortingJunctionStatus');
 }else if(direction){
  const turnTable=new THREE.Mesh(new THREE.CylinderGeometry(.45,.45,.026,24),brushedFrame);turnTable.position.set(0,.622,-1.16);group.add(turnTable);
  const turnInset=new THREE.Mesh(new THREE.CylinderGeometry(.35,.35,.028,24),beltRubber);turnInset.position.set(0,.642,-1.16);group.add(turnInset);
 }
 // No decorative fake packages: the existing state owns these three slots.
 for(let slot=0;slot<3;slot++){
  const crate=P(.59,.37,.48,beltCardboard,0,.88,.78-slot*.78,'conveyorInventoryCarton');crate.visible=false;
  beltPart(.056,.382,.49,beltStripe,crate,0,0,.03,'cartonPackingTape');
  if(freePiece&&(direction%2===1||freePiece.junctionMode)){if(direction%2===1)crate.scale.z=1/MAP_WIDTH_MULTIPLIER;else crate.scale.x=1/MAP_WIDTH_MULTIPLIER;}
  getBeltCrates().push({crate,segment,aisle:a,slot,freeId:freePiece?.id||null});
 }
 return group;
}
// Physical, elevated transfer lifts for imported links whose old aisle-to-
// aisle connection crossed solid shelving. No new equipment charge.
let activeBridgeCargo=[];
function makeTransferBridges(){
 activeBridgeCargo=[];
 const byId=new Map(s.freeBelts.map(b=>[b.id,b])),group=new THREE.Group();group.name='migratedConveyorTransferSystem';group.userData.proportionFixed=true;getWorld().add(group);
 const steel=equipmentMaterial('#9ca9b4',.45,.36),panel=equipmentMaterial('#3d4b56',.30,.45),amber=new THREE.MeshBasicMaterial({color:'#efc781'});
 const beams=new Set(),lifts=new Set(),top=16.45;
 function piece(name,w,h,d,x,y,z,mat,rotation=0){const mesh=new THREE.Mesh(moldedGeometry(w,h,d,Math.min(.10,Math.min(w,h,d)*.22),'far'),mat);mesh.name=name;mesh.position.set(x,y,z);mesh.rotation.y=rotation;group.add(mesh);return mesh;}
 function lift(b){
  if(lifts.has(b.id))return;lifts.add(b.id);
  for(const dz of [-.60,.60])piece('transferLiftGuide',.12,top-.65,.12,b.x,(top+.65)/2,b.z+dz,steel);
  piece('transferLiftCasing',.48,top-.65,.08,b.x-.32,(top+.65)/2,b.z,panel);
  piece('transferLiftStatus',.42,.12,.06,b.x,1.6,b.z-.66,amber);
 }
 function span(x1,z1,x2,z2){
  const length=Math.hypot(x2-x1,z2-z1);if(length<.01)return;
  const k=[x1+':'+z1,x2+':'+z2].sort().join('|');if(beams.has(k))return;beams.add(k);
  const midX=(x1+x2)/2,midZ=(z1+z2)/2,rotation=Math.atan2(x2-x1,z2-z1);
  piece('overheadConveyorTransfer',.78,.34,length+.12,midX,top,midZ,panel,rotation);
  const sx=Math.cos(rotation)*.39,sz=-Math.sin(rotation)*.39;
  for(const side of [-1,1])piece('overheadConveyorGuard',.055,.34,length+.12,midX+side*sx,top+.27,midZ+side*sz,safetyYellow,rotation);
  piece('overheadConveyorDeck',.72,.06,length+.12,midX,top+.20,midZ,beltRubber,rotation);
 }
 for(const b of s.freeBelts){
  const dest=byId.get(b.routeTo);if(!dest||dest.floor!==b.floor||b.floor!==s.floor||!isTransferBridge(b,dest))continue;
  lift(b);lift(dest);span(b.x,b.z,dest.x,b.z);span(dest.x,b.z,dest.x,dest.z);
  const cargo=new THREE.Group();cargo.name='realElevatedTransferCargo';cargo.scale.x=1/MAP_WIDTH_MULTIPLIER;cargo.visible=false;group.add(cargo);
  const box=round(.59,.37,.48,beltCardboard,cargo);box.position.y=0;
  const tape=round(.056,.382,.49,beltStripe,cargo);tape.position.y=0;
  activeBridgeCargo.push({from:b,to:dest,cargo});
 }
 return group;
}
// Route progress is authoritative in rules.mjs. The displayed carton is the
// same source carton, not a second inventory item. It rises, traverses the
// elevated L-shaped path and descends before the actual transfer completes.
function syncTransferBridges(){
 for(const {from,to,cargo} of activeBridgeCargo){
  cargo.visible=from.items>0&&from.routeTo===to.id&&from.routeProgress>0;
  if(!cargo.visible)continue;
  const period=BELT_MOVE_SECONDS/(1+(s.levels.beltMotor||0)*.12);
  const progress=Math.max(0,Math.min(1,(from.routeProgress+(to.items<BELT_CAPACITY?s.beltFlowTimer/period:0))/bridgeTravelTicks(from,to)));
  const lift=16.85-.88,dx=Math.abs(to.x-from.x),dz=Math.abs(to.z-from.z),total=lift*2+dx+dz;
  let d=progress*total,x=from.x,z=from.z,y=.88;
  if(d<=lift)y+=d;
  else if((d-=lift)<=dx){y=16.85;x=from.x+Math.sign(to.x-from.x)*d;}
  else if((d-=dx)<=dz){y=16.85;x=to.x;z=from.z+Math.sign(to.z-from.z)*d;}
  else{d-=dz;y=16.85-Math.min(lift,d);x=to.x;z=to.z;}
  cargo.position.set(x,y,z);
 }
}
function makeReceivingSystem(){
 // Receiving equipment stays at the rear inventory bay only. No permanent
 // 98-metre overhead crossbar, dark floating bar, or ten unused empty chutes.
 // The K-installed item claws supply the actual B-built conveyors.
 const root=new THREE.Group();getWorld().add(root);
 root.name='proportionalReceivingIntake';root.position.x=5.6;root.position.z=REAR_SHIFT;root.userData.keepProportion=true;
 const steel=equipmentMaterial('#b4b9b8',.40,.36);
 const dark=equipmentMaterial('#3a4a4d',.3,.5);
 const yellow=equipmentMaterial('#d6ab66',.22,.45);
 const concrete=equipmentMaterial('#aab3ac',.02,.94);
 const floor=round(4.2,.085,2.8,concrete,root);floor.position.set(-.2,.04,96.2);
 const backStop=round(4.2,.12,.13,yellow,root);backStop.position.set(-.2,.17,97.55);
 const intake=round(2.7,.2,1.35,dark,root);intake.position.set(0,.63,95.2);
 for(const side of [-1,1]){
  const rail=round(.09,.25,1.5,steel,root);rail.position.set(side*1.37,.76,95.2);
  for(const z of [94.63,95.76]){
   const leg=round(.13,.55,.16,steel,root);leg.position.set(side*1.1,.32,z);
   const foot=round(.25,.04,.25,dark,root);foot.position.set(side*1.1,.045,z);
  }
 }
 for(let k=0;k<6;k++){
  const roller=new THREE.Mesh(new THREE.CylinderGeometry(.055,.055,2.47,12),steel);
  roller.rotation.z=Math.PI/2;roller.position.set(0,.76,94.62+k*.23);root.add(roller);
 }
 const bumper=round(2.7,.09,.12,yellow,root);bumper.position.set(0,.66,94.51);
 const sign=round(2.2,.34,.08,dark,root);sign.position.set(0,2.35,96.32);
 const digits=round(.5,.09,.03,new THREE.MeshBasicMaterial({color:'#8ce3bd'}),root);
 digits.position.set(0,2.35,96.27);
 const post=round(.12,2,.13,steel,root);post.position.set(0,1.35,96.43);
 // No cartons are placed on this intake until an actual item claw picks them
 // from receiving stock and sends them onto a paid, connected belt.
 return root;
}
function makeCart(){
 if(!s.levels.cart)return null;
 const root=new THREE.Group();getWorld().add(root);root.userData.keepProportion=true;
 const shell=equipmentMaterial('#f0eee8',.03,.29);
 const steel=equipmentMaterial('#9ca4a4',.40,.35);
 const dark=equipmentMaterial('#283536',.16,.69);
 const orange=equipmentMaterial('#f49c32',.05,.33);
 const frame=round(1.44,.46,2.06,shell,root);frame.position.y=.49;
 const bumper=round(1.5,.16,.15,dark,root);bumper.position.set(0,.35,-1);
 for(const side of [-1,1]){
  for(const z of [-.68,.68])industrialWheel(root,side*.72,.27,z,.26);
  const guide=round(.095,10.4,.11,steel,root);guide.position.set(side*.49,5.5,.58);
  const hydraulic=round(.12,4.7,.13,dark,root);hydraulic.position.set(side*.32,2.8,.6);
  const brake=round(.28,.09,.13,orange,root);brake.position.set(side*.68,.68,-.82);
 }
 const platform=new THREE.Group();platform.name='riderPlatform';root.add(platform);
 const deck=round(1.22,.17,1.3,steel,platform);deck.position.set(0,1.18,-.13);
 const mat=round(1.05,.033,1.06,dark,platform);mat.position.set(0,1.28,-.16);
 for(const side of [-1,1]){
  const post=round(.06,1.18,.08,orange,platform);post.position.set(side*.54,1.85,-.53);
  const post2=round(.06,1.18,.08,orange,platform);post2.position.set(side*.54,1.85,.42);
  const sideRail=round(.065,.075,1.08,steel,platform);sideRail.position.set(side*.54,2.38,-.04);
 }
 const backRail=round(1.14,.09,.08,steel,platform);backRail.position.set(0,2.38,.43);
 const frontGate=round(1.1,.08,.08,orange,platform);frontGate.position.set(0,2.14,-.56);
 const panel=round(.31,.24,.09,dark,platform);panel.position.set(.36,1.81,-.58);
 const indicator=round(.18,.11,.02,new THREE.MeshBasicMaterial({color:'#a0edc7'}),platform);indicator.position.set(.36,1.87,-.526);
 const caution=round(.75,.07,.065,orange,root);caution.position.set(0,.77,-1.016);
 return root;
}
function makePalletJack(){
 // Entire old pallet jack model removed. New hand-powered warehouse jack
 // constructed around two real fork profiles and a central hydraulic pump.
 const root=new THREE.Group();root.name='fullWidthPalletJack';
 root.userData.keepProportion=true;getWorld().add(root);
 const chassis=equipmentMaterial('#f49c32',.05,.33);
 const bright=equipmentMaterial('#ffc36a',.06,.34);
 const metal=equipmentMaterial('#9faeb0',.66,.32);
 const rubber=equipmentMaterial('#242b2e',.08,.88);
 const grease=equipmentMaterial('#404c4d',.24,.55);
 const materials=cartonMaterials();
 const part=(w,h,d,mat,x,y,z,name)=>{
  const m=round(w,h,d,mat,root);m.position.set(x,y,z);
  if(name)m.name=name;return m;
 };
 // Two extruded steel forks: a long flat load platform, upward neck, and
 // tapered tips. Each is thick enough to visibly carry a full wood pallet.
 // Y is vertical; the profile is drawn from the side and extruded to width.
 const profile=new THREE.Shape();
 profile.moveTo(-.79,.10);profile.lineTo(-.75,.19);
 profile.lineTo(.48,.19);profile.lineTo(.58,.31);profile.lineTo(.76,.36);
 profile.lineTo(.76,.12);profile.lineTo(-.72,.10);profile.closePath();
 const forkGeometry=new THREE.ExtrudeGeometry(profile,{
  depth:.35,steps:1,bevelEnabled:true,bevelThickness:.025,
  bevelSize:.025,bevelSegments:2,curveSegments:3
 });
 // The extrusion depth becomes the fork's physical X thickness.
 for(const side of [-1,1]){
  const fork=new THREE.Group();fork.name='widePalletJackFork';
  fork.position.x=side*.54;root.add(fork);
  const runner=new THREE.Mesh(forkGeometry,bright);
  runner.name='realPalletJackTaperedFork';
  runner.rotation.y=Math.PI/2;runner.position.set(-.18,0,-.11);
  fork.add(runner);
  const steelEdge=round(.34,.062,1.21,metal,fork);
  steelEdge.position.set(0,.21,-.03);
  const heel=round(.39,.24,.37,chassis,fork);
  heel.position.set(0,.28,.58);
  const wheelHousing=round(.36,.12,.35,rubber,fork);
  wheelHousing.position.set(0,.10,-.57);
  industrialWheel(fork,0,.16,-.59,.145);
 }
 // One sturdy rear yoke joins both forks, with reinforced side shoulders.
 part(1.60,.25,.35,chassis,0,.36,.63,'palletJackCrossYoke');
 part(1.63,.45,.55,bright,0,.48,.88,'proportionalPalletJackRearHousing');
 for(const side of [-1,1]){
  part(.24,.40,.45,chassis,side*.72,.44,.83,'palletJackFrameCheek');
  industrialWheel(root,side*.67,.265,.97,.245);
  part(.12,.12,.06,metal,side*.83,.51,.93,'palletJackAxleBolt');
 }
 // Visible hydraulic cylinder, piston and pump handle bearing.
 const pumpBase=new THREE.Mesh(new THREE.CylinderGeometry(.26,.30,.33,18),grease);
 pumpBase.name='hydraulicPumpCylinder';pumpBase.position.set(0,.82,.88);root.add(pumpBase);
 const pumpRam=new THREE.Mesh(new THREE.CylinderGeometry(.145,.17,.46,18),metal);
 pumpRam.position.set(0,1.15,.88);root.add(pumpRam);
 part(.50,.22,.36,chassis,0,.90,1.04,'palletJackPivotHousing');
 // Tilting mechanical steering tiller; dark ergonomic T-grip at adult waist.
 const tiller=new THREE.Group();tiller.name='palletJackArticulatedTiller';
 tiller.position.set(0,.94,1.05);tiller.rotation.x=.22;root.add(tiller);
 const stem=new THREE.Mesh(new THREE.CylinderGeometry(.095,.13,.99,12),metal);
 stem.position.y=.49;stem.name='palletJackTillerSteelStem';tiller.add(stem);
 const handGrip=round(1.02,.15,.19,rubber,tiller);
 handGrip.position.y=1.01;handGrip.name='widePalletJackHandle';
 for(const side of [-1,1]){
  const cushion=round(.24,.18,.23,grease,tiller);
  cushion.position.set(side*.42,1.01,0);
 }
 const handLever=round(.32,.045,.13,metal,tiller);
 handLever.position.set(.17,.91,-.14);
 part(.60,.15,.06,grease,0,.68,.585,'palletJackManufacturerPlate');
 part(.39,.07,.065,metal,0,.69,.555,'palletJackSpecificationBadge');
 // Cargo stays a single proportional box-and-wood-deck assembly, and the
 // original palletCargo identifier remains usable by animations and saves.
 const cargo=new THREE.Group();cargo.name='palletCargo';
 cargo.position.set(0,.43,-.13);root.add(cargo);
 const deck=addInventoryPallet({round,parent:cargo,materials,width:1.35,depth:1.09});
 deck.name='palletJackCargoDeck';
 const box=addPackedCarton({round,parent:deck,materials,x:0,y:.68,z:0,variant:2,scale:.91});
 box.name='palletJackSizedCargoCarton';
 return root;
}
function makeClaws(){
 const groups=[];
 for(const claw of s.claws.filter(c=>c.floor===s.floor)){
  const root=new THREE.Group();getWorld().add(root);
  root.userData.keepProportion=true;root.position.set(claw.x,0,claw.z);
  const steel=equipmentMaterial('#f0eee8',.03,.29),yellow=equipmentMaterial('#f49c32',.05,.33),dark=equipmentMaterial('#344449',.12,.43);
  for(const side of [-1,1]){
   const support=round(.11,2.9,.13,steel,root);support.position.set(side*.49,1.54,.31);
   const foot=round(.38,.1,.36,dark,root);foot.position.set(side*.49,.07,.31);
  }
  const beam=round(1.52,.19,.25,yellow,root);beam.position.set(0,3.02,.3);
  const gearbox=round(.54,.35,.43,dark,root);gearbox.position.set(0,2.8,0);
  const craneArm=round(.13,.95,.16,steel,root);craneArm.position.set(0,2.2,0);
  const gripping=new THREE.Group();root.add(gripping);gripping.name='gripper';
  for(const side of [-1,1]){
   const jaw=round(.13,.58,.16,steel,gripping);jaw.position.set(side*.26,1.53,0);
   const gripPad=round(.22,.15,.18,dark,gripping);gripPad.position.set(side*.26,1.24,0);
  }
  const box=round(.48,.33,.46,equipmentMaterial('#bfa681',0,.87),gripping);box.position.set(0,1.17,0);box.name='clawCargo';
  const label=round(.66,.11,.065,yellow,root);label.position.set(0,2.52,-.28);
  if(claw.warehouseFeed){const feed=round(.55,3.0,.55,steel,root);feed.name='legacyWarehouseFeedChute';feed.position.set(-.83,4.5,.31);const lamp=round(.24,.1,.08,new THREE.MeshBasicMaterial({color:'#a3e5b3'}),root);lamp.position.set(-.83,3.05,-.01);}
  groups.push({id:claw.id,root,gripping,box});
 }
 return groups;
}
function makeStockPiles(){
 const items=[];
 const materials=cartonMaterials();
 for(const p of s.stockPiles.filter(q=>q.floor===s.floor&&q.count>0)){
  const g=new THREE.Group();getWorld().add(g);g.position.set(p.x,0,p.z);g.userData.pile=p;g.userData.keepProportion=true;
  if(p.crabDebris){
   // Loose products, not a packed pallet: the player can pick up each spill
   // and re-stock the emptied shelves. Scattering is seeded by floor/aisle.
   const scrap=equipmentMaterial('#8b765d',.04,.9);
   for(let i=0;i<Math.min(12,p.count);i++){
    const angle=i*2.399+((p.aisle||0)*.41),radius=.23+Math.sqrt(i)*.34;
    const product=round(.37+(i%3)*.06,.29,.38,scrap,g);
    product.name='crabSpilledProduct';
    product.position.set(Math.cos(angle)*radius,.17+((i%4)===0?.08:0),Math.sin(angle)*radius);
    product.rotation.set(i*.07,i*.49,i*.18);
   }
   items.push(g);continue;
  }
  // Player-collectible piles use the SAME cardboard, tape, carton labels,
  // barcode print and wooden pallet as the receiving stockroom's decoration.
  const pallet=addInventoryPallet({round,parent:g,materials,x:0,z:0,width:1.9,depth:1.8});
  for(let tier=0;tier<Math.min(4,Math.ceil(p.count/70));tier++){
   for(const side of [-1,1]){
    addPackedCarton({round,parent:pallet,materials,x:side*.43,y:.68+tier*.69,z:0,variant:tier+(side+1),scale:.79});
   }
  }
  items.push(g);
 }
 return items;
}
function makeLadder(){
 const group=new THREE.Group();getWorld().add(group);
 for(const ladder of s.ladders.filter(l=>l.floor===s.floor)){
  const ladderMesh=new THREE.Group();group.add(ladderMesh);
  const h=stackedLadderTop(s.levels.ladderPlus,ladder.stack)+1.15;
  const metal=equipmentMaterial('#b7c2c3',.40,.35),warning=equipmentMaterial('#f49c32',.05,.33),rubber=equipmentMaterial('#323536',.02,.82);
  for(const x of [-.43,.43]){
   const post=round(.11,h,.13,metal,ladderMesh);post.position.set(x,h/2+.1,0);
   const foot=round(.2,.2,.27,rubber,ladderMesh);foot.position.set(x,.14,0);
  }
  for(let n=0;n<Math.floor((h-.38)/.55);n++){
   const rung=round(.81,.105,.19,n%3===0?warning:metal,ladderMesh);
   rung.position.set(0,.48+n*.55,-.04);
  }
  for(const x of [-.43,.43])for(let level=1;level<=(s.levels.ladderPlus||0);level++){const sleeve=round(.17,.24,.19,warning,ladderMesh);sleeve.position.set(x,4.75+(level-1)*1.8,0);}
  if(ladder.stack){const jointY=Math.min(ladderTop(s.levels.ladderPlus),h-1.25);for(const x of [-.43,.43]){const join=round(.22,.40,.24,warning,ladderMesh);join.name='stackedLadderConnector';join.position.set(x,jointY,0);}}
  const stabilizer=round(1.2,.15,.88,warning,ladderMesh);stabilizer.position.set(0,.17,.36);
  const cap=round(1,.13,.31,rubber,ladderMesh);cap.position.set(0,h+.08,0);
  ladderMesh.position.set(ladder.x,0,ladder.z);
  ladderMesh.name='ladder-'+ladder.id;ladderMesh.userData.keepProportion=true;
 }
 return group;
}
return {makeBelt,makeTransferBridges,syncTransferBridges,makeReceivingSystem,makeCart,makeLadder,makePalletJack,makeClaws,makeStockPiles};
}
