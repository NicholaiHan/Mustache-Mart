import * as THREE from 'three';
import {ROBOT_ASSETS} from './mm-robot-assets.mjs';
// Reconstruct the Blender source parts, batching static subassemblies by
// material while keeping all game animation pivots independent.
const templates=new Map();
function roundedBox(w,h,d,r){
 const b=Math.min(r,w*.2,h*.2,d*.2);if(b<.0001)return new THREE.BoxGeometry(w,h,d);
 const x=w/2-b,y=h/2-b,s=new THREE.Shape();s.moveTo(-x,-y);s.lineTo(x,-y);s.lineTo(x,y);s.lineTo(-x,y);s.closePath();
 const g=new THREE.ExtrudeGeometry(s,{depth:d-2*b,bevelEnabled:true,bevelSize:b,bevelThickness:b,bevelSegments:2,steps:1,curveSegments:1});g.translate(0,0,-d/2+b);return g;
}
function geometry(part){
 const [kind,name,p,d,color,rough,metal,emit,extra]=part;
 let g;
 if(kind==='lathe')g=new THREE.LatheGeometry(d.map(([r,y])=>new THREE.Vector2(r,y)),24);
 else if(kind==='cylinder'){g=new THREE.CylinderGeometry(d[0],d[0],d[1],24);if(extra==='X')g.rotateZ(-Math.PI/2);else if(extra==='Z')g.rotateX(Math.PI/2);}
 else g=roundedBox(...d,extra);
 return g;
}
function material(p){
 const color='#'+p[4];return new THREE.MeshStandardMaterial({color,roughness:p[5],metalness:p[6],emissive:color,emissiveIntensity:p[7]});
}
function subassembly(name){
 if(templates.has(name))return templates.get(name);
 const batches=new Map();
 for(const p of ROBOT_ASSETS[name]){
  const key=JSON.stringify(p.slice(4,8));let b=batches.get(key);
  if(!b){b={pos:[],norm:[],material:material(p)};batches.set(key,b);}
  let g=geometry(p);g.translate(...p[2]);if(g.index){const n=g.toNonIndexed();g.dispose();g=n;}
  const v=g.attributes.position,n=g.attributes.normal;
  for(let i=0;i<v.count;i++){b.pos.push(v.getX(i),v.getY(i),v.getZ(i));b.norm.push(n.getX(i),n.getY(i),n.getZ(i));}
  g.dispose();
 }
 const out=[...batches.values()].map(b=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(b.pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(b.norm,3));g.computeBoundingBox();g.computeBoundingSphere();return {geometry:g,material:b.material};});
 for(const q of out){q.geometry.userData.mmSessionShared=true;q.material.userData.mmSessionShared=true;}
 templates.set(name,out);return out;
}
function mount(parent,name){
 const root=new THREE.Group();root.name='blenderStocker:'+name;parent.add(root);
 for(const b of subassembly(name)){const m=new THREE.Mesh(b.geometry,b.material);root.add(m);}
 return root;
}
export function makeBlenderStocker(world,robot){
 const root=new THREE.Group();root.name='blenderStocker';root.userData.keepProportion=true;root.userData.blenderStocker=true;world.add(root);
 mount(root,'StockerBase');
 const upper=new THREE.Group();upper.name='liftBody';root.add(upper);mount(upper,'StockerLiftBody');
 for(const side of [-1,1]){
  const pivot=new THREE.Group();pivot.name='stockerArm'+side;pivot.position.set(side*.49,1.20,-.06);upper.add(pivot);
  mount(pivot,side<0?'StockerArmLeft':'StockerArmRight');
 }
 const p=ROBOT_ASSETS.StockerMovingDetails;
 const lamp=p.find(x=>x[1]==='Green status lamp');
 // The existing game updates color, visibility and height on this exact mesh.
 const beacon=new THREE.Mesh(geometry(lamp),new THREE.MeshBasicMaterial({color:robot.broken?'#f04a3d':'#56e583'}));beacon.name='repairBeacon';beacon.position.set(...lamp[2]);root.add(beacon);
 const jack=p.find(x=>x[1]==='Telescoping jack');const j=new THREE.Mesh(geometry(jack),material(jack));j.name='liftingJack';j.position.set(...jack[2]);root.add(j);
 const crateData=p.find(x=>x[1]==='Carried carton'),tapeData=p.find(x=>x[1]==='Carried carton tape');
 const crate=new THREE.Group();crate.name='crate';crate.position.set(...crateData[2]);upper.add(crate);
 for(const q of [crateData,tapeData]){const m=new THREE.Mesh(geometry(q),material(q));m.position.set(...q[2].map((n,i)=>n-crateData[2][i]));crate.add(m);}
 crate.visible=robot.carry>0;root.position.set(robot.x,Math.max(0,robot.liftY||0),robot.z);return root;
}
