import * as THREE from 'three';
import {moldedGeometry,softFinish} from './mm-r1-world.js';
import {mountR2} from './mm-r2-models.js';
import {ARCHITECTURE} from './mm-architecture-assets.mjs';
// Blender-authoritative part recipe. Rebuild the same bounding dimensions and
// bevels in Three.js; merge each module by material to reduce draw calls.
const templates=new Map();
function bevelBox(w,h,d,r){
 return moldedGeometry(w,h,d,Math.max(r,Math.min(w,h,d)*.19),'far');
}
function template(name){
 if(templates.has(name))return templates.get(name);
 const groups=new Map();
 for(const [label,p,d,color,roughness,metalness,emission,bevel] of ARCHITECTURE[name]){
  const key=JSON.stringify([color,roughness,metalness,emission]);let batch=groups.get(key);
  if(!batch){batch={pos:[],normal:[],material:softFinish('#'+color,metalness,roughness,{emissive:'#'+color,emissiveIntensity:emission})};groups.set(key,batch);}
  let g=bevelBox(...d,bevel);if(g.index){const n=g.toNonIndexed();g.dispose();g=n;}
  const a=g.getAttribute('position'),b=g.getAttribute('normal');
  for(let i=0;i<a.count;i++){batch.pos.push(a.getX(i)+p[0],a.getY(i)+p[1],a.getZ(i)+p[2]);batch.normal.push(b.getX(i),b.getY(i),b.getZ(i));}g.dispose();
 }
 const out=[...groups.values()].map(b=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(b.pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(b.normal,3));g.computeBoundingBox();g.computeBoundingSphere();return {geometry:g,material:b.material};});
 for(const b of out){b.geometry.userData.mmSessionShared=true;b.material.userData.mmSessionShared=true;}templates.set(name,out);return out;
}
export function mountArchitecture(parent,name,x=0,y=0,z=0,angle=0,scaleY=1){
 if(['WindowModule','EntranceFrame','TravelFrame','ServiceHeader'].includes(name)){
  const model=mountR2(parent,name,{x,y,z,angle,sy:scaleY,displayName:'blenderArchitecture:'+name});
  model.userData.proportionFixed=true;
  model.traverse(o=>{if(o.isMesh)o.castShadow=false;});return model;
 }
 const root=new THREE.Group();root.name='blenderArchitecture:'+name;root.userData.proportionFixed=true;root.position.set(x,y,z);root.rotation.y=angle;root.scale.y=scaleY;parent.add(root);
 for(const b of template(name)){const m=new THREE.Mesh(b.geometry,b.material);m.receiveShadow=true;root.add(m);}
 return root;
}
