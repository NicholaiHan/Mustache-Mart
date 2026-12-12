import * as THREE from 'three';
import {equipmentMaterial,industrialWheel} from './equipment.js';
import {createNaturalCrab} from './natural-crab.js';
// Customer-service robot (Mike) and autonomous worker machines.
export function createCharacters({s,add,round,toon,textLabel,getWorld}){
function makeMike(x,z){
 // MUSTACHE MIKE: a stationary, premium concierge robot, intentionally unlike
 // wheeled stocker bots. Ceramic chassis, expressively lit face and articulated arms.
 const guy=new THREE.Group();add(guy);
 const pearl=equipmentMaterial('#e5e9e5',.24,.27);
 const enamel=equipmentMaterial('#f3efe4',.11,.34);
 const trim=equipmentMaterial('#687779',.58,.29);
 const graphite=equipmentMaterial('#17282d',.24,.26);
 const white=equipmentMaterial('#f8faf7',.04,.32);
 const brass=equipmentMaterial('#bd925e',.55,.3);
 const mint=new THREE.MeshStandardMaterial({color:'#a7e7de',emissive:'#69d4c3',emissiveIntensity:1.6,roughness:.25});
 const eyeWhite=new THREE.MeshBasicMaterial({color:'#ffffff'});
 const base=round(1.18,.27,1.0,graphite,guy);base.position.set(0,.15,0);
 const foot=round(1.04,.31,.84,trim,guy);foot.position.set(0,.43,0);
 const center=round(.55,.83,.54,graphite,guy);center.position.set(0,.91,0);
 for(const zoff of [-.24,.24]){
   const piston=new THREE.Mesh(new THREE.CylinderGeometry(.095,.11,.82,14),trim);
   piston.position.set(0,1.02,zoff);guy.add(piston);
 }
 const torso=round(1.16,1.37,.78,pearl,guy);torso.position.set(0,1.77,0);
 const waist=round(.95,.15,.71,brass,guy);waist.position.set(0,1.15,0);
 const chest=round(.93,.7,.09,enamel,guy);chest.position.set(0,1.83,.4);
 const inset=round(.67,.25,.055,graphite,guy);inset.position.set(0,1.95,.474);
 const signal=round(.32,.08,.059,mint,guy);signal.position.set(0,1.99,.514);
 for(const sign of [-1,1]){
   const shoulder=new THREE.Mesh(new THREE.SphereGeometry(.24,20,16),trim);
   shoulder.position.set(sign*.67,2.1,0);guy.add(shoulder);
   const arm=round(.27,.84,.35,pearl,guy);arm.position.set(sign*.78,1.65,.02);
   const cuff=round(.3,.12,.38,brass,guy);cuff.position.set(sign*.78,1.28,.02);
   const hand=round(.29,.28,.37,graphite,guy);hand.position.set(sign*.78,1.1,.02);
 }
 const neck=round(.4,.36,.42,graphite,guy);neck.position.set(0,2.57,0);
 const ring=round(.57,.12,.5,brass,guy);ring.position.set(0,2.68,0);
 const head=new THREE.Group();head.name='mikeServoHead';guy.add(head);head.position.set(0,2.93,0);
 const skull=round(1.06,.91,.83,pearl,head);skull.position.set(0,0,0);
 const brow=round(.91,.14,.89,enamel,head);brow.position.set(0,.39,.01);
 const face=round(.88,.57,.064,graphite,head);face.position.set(0,-.035,.437);
 // Two flat, high-contrast digital pixel matrices embedded in the faceplate.
 // No raised eyeballs or spherical sockets: the LEDs are a single flush layer.
 const eyeOn=new THREE.MeshBasicMaterial({color:'#ebffff'});
 const eyeOff=new THREE.MeshBasicMaterial({color:'#365458'});
 const ledFrame=round(.76,.30,.015,trim,head);ledFrame.position.set(0,.065,.483);
 const ledScreen=round(.72,.25,.01,graphite,head);ledScreen.position.set(0,.065,.495);
 for(const sign of [-1,1]){
  const bx=sign*.185;
  for(let row=0;row<3;row++)for(let col=0;col<4;col++){
   const lit=(row===1)||(row===0&&(col===1||col===2));
   const cell=round(.037,.039,.002,lit?eyeOn:eyeOff,head);
   cell.position.set(bx+(col-1.5)*.049,.066+(row-1)*.054,.508);
  }
  // Flat white twin-tip mustache on the front glass, not an extruded bulb.
  const wing=round(.24,.043,.012,white,head);
  wing.position.set(sign*.147,-.195,.515);
  wing.rotation.z=-sign*.27;
  const point=round(.09,.035,.012,white,head);point.position.set(sign*.32,-.172,.515);
  point.rotation.z=sign*.22;
 }
 const mouthLED=round(.18,.018,.01,mint,head);mouthLED.position.set(0,-.285,.505);
 const sideLens=round(.1,.18,.32,brass,head);sideLens.position.set(.54,-.12,0);
 const hairline=round(.77,.085,.08,brass,head);hairline.position.set(0,.4,.32);
 const badge=round(.63,.2,.055,brass,guy);badge.position.set(0,1.5,.474);
 const name=textLabel('M I K E',.55,.17,'#e8d1ac','#354146',37,'interior');
 name.position.set(0,1.51,.515);guy.add(name);
 const pedestalLight=round(.61,.07,.09,mint,guy);pedestalLight.position.set(0,.43,.45);
 guy.userData.serviceRobot=true;guy.userData.keepProportion=true;guy.position.set(x,0,z);
 return guy;
}


// Boss hazard: a giant industrial robot crab, about 10m across with active
// jointed legs and oversized hydraulic pincers. Only one model on the
// currently viewed floor is rendered; the rules track all floors independently.
// Natural animal model lives in its own module, away from robot geometry.
function makeMegaCrab(){return createNaturalCrab({getWorld,tamed:!!s.levels.crabKing});}
// Comedic, irreparable wreck: detached, cracked head on the floor, a tall
// exposed coiled spring instead of a neck, and scattered screws and bolts.
function wreckedBotAppearance(robot){
 const root=new THREE.Group();getWorld().add(root);
 root.userData.keepProportion=true;
 root.name='crabDestroyedStocker';root.userData.wrecked=true;
 const shell=equipmentMaterial('#b9c5c2',.28,.44);
 const steel=equipmentMaterial('#d6d5d0',.84,.25);
 const dark=equipmentMaterial('#28353b',.27,.55);
 const rust=equipmentMaterial('#b05f3c',.38,.51);
 const body=round(.93,.83,.91,shell,root);body.position.set(0,.78,0);body.rotation.z=-.12;
 const trim=round(1.0,.19,.96,dark,root);trim.position.set(0,.44,0);
 for(const side of [-1,1]){
  const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.24,.24,.17,12),dark);
  wheel.rotation.z=Math.PI/2;wheel.position.set(side*.48,.24,.3);root.add(wheel);
 }
 // Smaller, finer exposed recoil spring: 11 visible brushed-steel turns,
 // slight organic lean, precise caps and retaining bolts instead of a huge tube.
 const springWire=equipmentMaterial('#c8d4d6',.88,.19);
 const springCollar=equipmentMaterial('#737f84',.82,.25);
 const springPoints=[];
 for(let i=0;i<=176;i++){
  const t=i/176,angle=t*11*Math.PI*2,radius=.17+.013*Math.sin(t*Math.PI);
  springPoints.push(new THREE.Vector3(
   Math.cos(angle)*radius+t*.07,1.21+t*1.34,Math.sin(angle)*radius-t*.045
  ));
 }
 const spring=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(springPoints),330,.049,10,false),springWire);
 spring.name='comedicBodySpring';spring.userData={turns:11,wireRadius:.049,coilRadius:.17,height:1.34};
 root.add(spring);
 for(const [y,x,z] of [[1.19,0,0],[2.58,.07,-.045]]){
  const socket=new THREE.Mesh(new THREE.CylinderGeometry(.245,.245,.11,18),springCollar);
  socket.name='damagedSpringMountingCollar';socket.position.set(x,y,z);root.add(socket);
  const rim=new THREE.Mesh(new THREE.TorusGeometry(.218,.019,7,22),steel);
  rim.name='springCollarRim';rim.rotation.x=Math.PI/2;rim.position.set(x,y+.065,z);root.add(rim);
  for(const dx of [-.14,.14]){
   const pin=new THREE.Mesh(new THREE.CylinderGeometry(.023,.023,.075,8),rust);
   pin.name='springMountRetainingPin';pin.position.set(x+dx,y+.073,z);root.add(pin);
  }
 }
 // Thin internal guide spindle makes the scrapped coil look engineered rather
 // than a thick unanchored cartoon spring.
 const guide=round(.062,1.38,.062,springCollar,root);
 guide.name='damagedRobotSpringGuide';guide.position.set(.035,1.89,-.022);
 const head=new THREE.Group();head.name='detachedRobotHead';head.position.set(.82,.40,-.83);head.rotation.set(.15,.33,-.62);root.add(head);
 const casing=round(.76,.55,.68,shell,head);
 const visor=round(.65,.29,.08,dark,head);visor.position.set(0,.07,-.37);
 for(const side of [-1,1]){
  const eye=new THREE.Mesh(new THREE.SphereGeometry(.07,10,8),new THREE.MeshBasicMaterial({color:'#a8eee6'}));
  eye.position.set(side*.16,.11,-.42);head.add(eye);
  const stache=round(.24,.06,.035,dark,head);stache.position.set(side*.13,-.13,-.414);stache.rotation.z=side*.3;
 }
 // Wide cracks show that the head cannot be repaired.
 for(const side of [-1,1]){
  const crack=round(.025,.22,.031,rust,head);
  crack.position.set(side*.25,-.05,-.417);crack.rotation.z=side*.33;
 }
 for(let i=0;i<11;i++){
  const a=i*Math.PI*2/11,dist=.84+(i%4)*.21;
  const bolt=i%2===0?new THREE.Mesh(new THREE.CylinderGeometry(.055,.055,.17,8),steel):
   new THREE.Mesh(new THREE.BoxGeometry(.17,.08,.11),rust);
  bolt.name=i%2===0?'looseBolt':'looseScrew';
  bolt.rotation.set(.8*i,.3*i,.18*i);
  bolt.position.set(Math.cos(a)*dist,.10,Math.sin(a)*dist);root.add(bolt);
 }
 const warning=new THREE.Mesh(new THREE.SphereGeometry(.14,10,9),new THREE.MeshBasicMaterial({color:'#ff4636'}));
 warning.position.set(0,1.19,0);root.add(warning);
 root.position.set(robot.x,0,robot.z);return root;
}

function botAppearance(r){
 if(r.wrecked)return wreckedBotAppearance(r);
 const b=new THREE.Group();getWorld().add(b);
 const shell=new THREE.MeshPhysicalMaterial({color:'#e6e5df',metalness:.07,roughness:.34,clearcoat:.28,clearcoatRoughness:.38});
 const trim=equipmentMaterial('#828c8e',.28,.36);
 const black=equipmentMaterial('#292e31',.04,.38);
 const orange=equipmentMaterial('#cf8b46',.15,.43);
 const frame=round(.95,.36,.98,black,b);frame.position.y=.43;
 const frameLip=round(.91,.08,.94,trim,b);frameLip.position.y=.58;
 const body=round(.86,.75,.88,shell,b);body.position.y=.88;
 // Contoured casing side inserts within the same stocker body envelope.
 for(const side of [-1,1]){const panel=round(.026,.42,.57,shell,b);panel.position.set(side*.428,.91,.06);const sill=round(.027,.045,.47,trim,b);sill.position.set(side*.443,.76,.06);}
 // Shallow inset casing seam, following the existing body silhouette.
 const seam=round(.864,.025,.884,trim,b);seam.position.y=.66;
 const shoulder=round(.79,.15,.78,trim,b);shoulder.position.y=1.27;
 const head=round(.69,.51,.65,shell,b);head.position.y=1.57;
 const backPlate=round(.60,.38,.035,trim,b);backPlate.position.set(0,1.57,.331);
 for(let i=0;i<5;i++){const vent=round(.43,.022,.025,black,b);vent.position.set(0,1.45+i*.05,.352);}
 const neck=new THREE.Mesh(new THREE.CylinderGeometry(.23,.29,.10,24),black);neck.position.y=1.32;b.add(neck);
 const visorGasket=round(.625,.325,.052,trim,b);visorGasket.position.set(0,1.59,-.329);
 const visorGlass=new THREE.MeshPhysicalMaterial({color:'#171e22',metalness:.08,roughness:.19,clearcoat:.8,clearcoatRoughness:.13});
 const visor=round(.59,.29,.07,visorGlass,b);visor.position.set(0,1.59,-.34);
 for(const side of [-1,1]){
  const eye=new THREE.Mesh(new THREE.SphereGeometry(.073,16,12),new THREE.MeshBasicMaterial({color:'#f7fcff'}));
  eye.position.set(side*.16,1.64,-.388);b.add(eye);
  const stache=new THREE.Mesh(new THREE.SphereGeometry(.155,20,12),new THREE.MeshBasicMaterial({color:'#f7fcff'}));
  stache.scale.set(1,.33,.5);stache.position.set(side*.13,1.46,-.39);
  stache.rotation.z=side*.22;b.add(stache);
  industrialWheel(b,side*.48,.27,-.3,.22);
  industrialWheel(b,side*.48,.27,.32,.22);
  const armRig=new THREE.Group();armRig.name='stockerArm'+side;armRig.position.set(side*.49,1.20,-.06);b.add(armRig);
  const arm=round(.16,.30,.17,trim,armRig);arm.position.set(side*.045,-.13,0);
  const armCover=round(.17,.22,.19,shell,armRig);armCover.position.set(side*.045,-.12,0);
  const joint=new THREE.Mesh(new THREE.CylinderGeometry(.092,.092,.065,24),black);joint.rotation.z=Math.PI/2;joint.position.x=side*.045;armRig.add(joint);
  const hub=new THREE.Mesh(new THREE.CylinderGeometry(.052,.052,.075,18),trim);hub.rotation.z=Math.PI/2;hub.position.x=side*.07;armRig.add(hub);
  const elbow=new THREE.Mesh(new THREE.CylinderGeometry(.071,.071,.12,20),black);elbow.rotation.z=Math.PI/2;elbow.position.set(side*.045,-.27,0);armRig.add(elbow);
  const forearm=round(.135,.135,.25,shell,armRig);forearm.position.set(side*.045,-.29,-.13);
  const grip=round(.13,.11,.12,trim,armRig);grip.position.set(side*.045,-.29,-.29);
  for(const offset of [-.05,.05]){const finger=round(.035,.11,.10,black,armRig);finger.position.set(side*.045+offset,-.29,-.36);}
  const ventPanel=round(.016,.24,.33,black,b);ventPanel.position.set(side*.45,.89,.12);
  for(let i=0;i<4;i++){const grille=round(.024,.025,.28,trim,b);grille.position.set(side*.46,.805+i*.055,.12);}
 }
 const light=round(.26,.08,.12,orange,b);light.position.set(0,1.84,-.07);
 // A prominent fault lamp stays on the chassis even when the lifting mast rises.
 const repairBeacon=new THREE.Mesh(
  new THREE.SphereGeometry(.16,14,10),
  new THREE.MeshBasicMaterial({color:'#f15b42'})
 );
 repairBeacon.name='repairBeacon';repairBeacon.position.set(0,2.07,0);repairBeacon.visible=false;b.add(repairBeacon);
 const alarmBase=round(.32,.09,.32,trim,b);alarmBase.position.set(0,1.94,0);
 const hatch=round(.55,.07,.44,trim,b);hatch.position.set(0,1.31,.13);
 if(s.levels.robotLift){
  // Compact motorized scissor lift; only the robots have this mechanism.
  for(const side of [-1,1]){
   const mast=round(.085,1.26,.1,trim,b);mast.position.set(side*.29,1.5,.34);
   const actuator=round(.1,.66,.1,orange,b);actuator.position.set(side*.29,1.7,.4);
  }
  const platform=round(.77,.09,.7,shell,b);platform.position.set(0,2.13,.06);
  const caution=round(.66,.065,.12,orange,b);caution.position.set(0,2.21,-.26);
 }
 const crate=round(.45,.33,.39,equipmentMaterial('#b89e79',0,.75),b);
 crate.position.set(0,1.55,-.16);crate.name='crate';
 const tape=round(.055,.337,.395,equipmentMaterial('#e1cc9d',0,.67),crate);tape.position.set(0,0,0);
 if(s.levels.robotLift){
  // Motorized lift: wheels stay planted while the upper robot rises.
  const liftBody=new THREE.Group();liftBody.name='liftBody';
  for(const part of [...b.children])if(part.position.y>.58&&part.name!=='repairBeacon'){
   b.remove(part);liftBody.add(part);
  }
  b.add(liftBody);
  const liftingJack=round(.16,1,.16,trim,b);liftingJack.name='liftingJack';
  liftingJack.position.set(0,.98,.12);
 }
 // Without the motorized lift, the entire robot moves up a PLAYER-PLACED ladder.
 b.userData.keepProportion=true;b.position.set(r.x,0,r.z);return b;
}

return {makeMike,botAppearance,makeMegaCrab};
}
