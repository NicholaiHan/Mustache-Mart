import * as THREE from 'three';
import {equipmentMaterial,industrialWheel} from './equipment.js';
import {createNaturalCrab} from './natural-crab.js';
import {makeBlenderStocker} from './mm-stocker.js';
import {makeBlenderMike} from './mm-mike.js';
// Customer-service robot (Mike) and autonomous worker machines.
export function createCharacters({s,add,round,toon,textLabel,getWorld}){
function makeMike(x,z){return makeBlenderMike({add,textLabel,x,z});}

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
 return makeBlenderStocker(getWorld(),r);
}

return {makeMike,botAppearance,makeMegaCrab};
}
