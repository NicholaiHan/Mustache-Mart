import * as THREE from 'three';
import {ARCHITECTURE} from './mm-architecture-assets.mjs';
// Blender-authoritative part recipe. Rebuild the same bounding dimensions and
// bevels in Three.js; merge each module by material to reduce draw calls.
const templates=new Map();
function bevelBox(w,h,d,r){
 const b=Math.min(r,w*.2,h*.2,d*.2);
 if(b<.0001)return new THREE.BoxGeometry(w,h,d);
 const x=w/2-b,y=h/2-b,s=new THREE.Shape();
 s.moveTo(-x,-y);s.lineTo(x,-y);s.lineTo(x,y);s.lineTo(-x,y);s.closePath();
 const g=new THREE.ExtrudeGeometry(s,{depth:d-2*b,bevelEnabled:true,bevelSize:b,bevelThickness:b,bevelSegments:2,steps:1,curveSegments:1});
 g.translate(0,0,-d/2+b);return g;
}
function template(name){
 if(templates.has(name))return templates.get(name);
 const groups=new Map();
 for(const [label,p,d,color,roughness,metalness,emission,bevel] of ARCHITECTURE[name]){
  const key=JSON.stringify([color,roughness,metalness,emission]);let batch=groups.get(key);
  if(!batch){batch={pos:[],normal:[],material:new THREE.MeshStandardMaterial({color:'#'+color,roughness,metalness,emissive:'#'+color,emissiveIntensity:emission})};groups.set(key,batch);}
  let g=bevelBox(...d,bevel);if(g.index){const n=g.toNonIndexed();g.dispose();g=n;}
  const a=g.getAttribute('position'),b=g.getAttribute('normal');
  for(let i=0;i<a.count;i++){batch.pos.push(a.getX(i)+p[0],a.getY(i)+p[1],a.getZ(i)+p[2]);batch.normal.push(b.getX(i),b.getY(i),b.getZ(i));}g.dispose();
 }
 const out=[...groups.values()].map(b=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(b.pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(b.normal,3));g.computeBoundingBox();g.computeBoundingSphere();return {geometry:g,material:b.material};});
 templates.set(name,out);return out;
}
export function mountArchitecture(parent,name,x=0,y=0,z=0,angle=0,scaleY=1){
 const root=new THREE.Group();root.name='blenderArchitecture:'+name;root.userData.proportionFixed=true;root.position.set(x,y,z);root.rotation.y=angle;root.scale.y=scaleY;parent.add(root);
 for(const b of template(name)){const m=new THREE.Mesh(b.geometry,b.material);m.receiveShadow=true;root.add(m);}
 return root;
}
