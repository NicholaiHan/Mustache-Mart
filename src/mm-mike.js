import * as THREE from 'three';
import {MIKE_ASSETS} from './mm-mike-assets.mjs';
// Source model components reconstructed from Blender; independent head pivot.
function geometry(p){
 const [kind,name,pos,d,color,rough,metal,emit,extra]=p;
 if(kind==='cylinder'){const g=new THREE.CylinderGeometry(d[0],d[0],d[1],24);if(extra==='X')g.rotateZ(-Math.PI/2);else if(extra==='Z')g.rotateX(Math.PI/2);return g;}
 if(kind==='polygon'){const s=new THREE.Shape();for(let i=0;i<d.length;i++)i?s.lineTo(...d[i]):s.moveTo(...d[i]);s.closePath();const g=new THREE.ExtrudeGeometry(s,{depth:extra,bevelEnabled:false,steps:1});g.translate(0,0,-extra/2);return g;}
 const [w,h,z]=d,b=Math.min(extra,w*.24,h*.24,z*.24);if(b<.0001)return new THREE.BoxGeometry(w,h,z);
 const x=w/2-b,y=h/2-b,s=new THREE.Shape();s.moveTo(-x,-y);s.lineTo(x,-y);s.lineTo(x,y);s.lineTo(-x,y);s.closePath();const g=new THREE.ExtrudeGeometry(s,{depth:z-2*b,bevelEnabled:true,bevelSize:b,bevelThickness:b,bevelSegments:3,steps:1,curveSegments:1});g.translate(0,0,-z/2+b);return g;
}
const materials=new Map();
function material(p){const key=JSON.stringify(p.slice(4,8));if(!materials.has(key)){const color='#'+p[4];materials.set(key,p[1].includes('eye dot')||p[0]==='polygon'?new THREE.MeshBasicMaterial({color}):new THREE.MeshStandardMaterial({color,roughness:p[5],metalness:p[6],emissive:color,emissiveIntensity:p[7]}));}return materials.get(key);}
function mount(parent,parts){for(const p of parts){const o=new THREE.Mesh(geometry(p),material(p));o.name=p[1];o.position.set(...p[2]);o.receiveShadow=true;parent.add(o);}}
export function makeBlenderMike({add,textLabel,x,z}){
 const root=new THREE.Group();root.name='blenderMustacheMike';root.userData.serviceRobot=true;root.userData.keepProportion=true;root.userData.blenderMike=true;add(root);root.position.set(x,0,z);
 mount(root,MIKE_ASSETS.MikeBody);
 const head=new THREE.Group();head.name='mikeServoHead';head.position.y=2.93;root.add(head);mount(head,MIKE_ASSETS.MikeHead);
 const label=textLabel('M I K E',.51,.14,'#e8d1ac','#354146',37,'interior');label.name='mikeNameplate';label.position.set(0,1.51,.502);root.add(label);return root;
}
