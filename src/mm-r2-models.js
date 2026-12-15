import * as THREE from 'three';
import {decodeR2,R2_SHA256,R2_JACK_SHA256,R2_CONVEYOR_SHA256,R2_LIFT_SHA256,R2_PRODUCT_SHA256,R2_ARCH_SHA256} from './mm-r2-asset.mjs';
const {materials,assets}=await decodeR2();
const shared=o=>{o.userData.mmSessionShared=true;return o;};
const palette=new Map(),templates=new Map();
function material(key){
 if(!palette.has(key)){const [color,roughness,metalness,clearcoat,em]=materials[key];palette.set(key,shared(new THREE.MeshPhysicalMaterial({color:'#'+color,roughness,metalness,clearcoat,clearcoatRoughness:.24,emissive:'#'+color,emissiveIntensity:em||0})));}return palette.get(key);
}
function template(name){
 if(!templates.has(name)){
  if(!assets[name])throw Error('Missing authored R2 asset '+name);
  templates.set(name,assets[name].map(b=>{const g=shared(new THREE.BufferGeometry());g.setAttribute('position',new THREE.BufferAttribute(b.pos,3));g.setAttribute('normal',new THREE.BufferAttribute(b.norm,3));if(b.uv)g.setAttribute('uv',new THREE.BufferAttribute(b.uv,2));g.setIndex(new THREE.BufferAttribute(b.idx,1));g.computeBoundingBox();g.computeBoundingSphere();g.userData.r2Authored=name;return {g,m:material(b.mat)};}));
 }return templates.get(name);
}
export function mountR2(parent,name,{x=0,y=0,z=0,sx=1,sy=1,sz=1,angle=0,displayName=name}={}){
 const root=new THREE.Group();root.name=displayName;root.userData.r2Authored=name;root.userData.r2SHA256=/^(WindowModule|EntranceFrame|TravelFrame|ServiceHeader)$/.test(name)?R2_ARCH_SHA256:name==='PalletJack'?R2_JACK_SHA256:/^(Conveyor|Transfer)/.test(name)?R2_CONVEYOR_SHA256:/^(LiftCart|Ladder|Receiving)/.test(name)?R2_LIFT_SHA256:/^Product/.test(name)?R2_PRODUCT_SHA256:R2_SHA256;root.position.set(x,y,z);root.scale.set(sx,sy,sz);root.rotation.y=angle;parent.add(root);
 for(const {g,m} of template(name)){const o=new THREE.Mesh(g,m);o.name='R2 '+name;o.castShadow=true;o.receiveShadow=true;root.add(o);}
 return root;
}
export function r2Geometry(name,sx=1,sy=1,sz=1){
 const t=template(name);if(t.length!==1)throw Error('R2 single material geometry required '+name);
 const g=t[0].g.clone();g.scale(sx,sy,sz);g.userData.r2Authored=name;delete g.userData.mmSessionShared;return g;
}
export function r2AssetStats(){return {sha:R2_SHA256,assets:Object.fromEntries(Object.entries(assets).map(([name,v])=>[name,{triangles:v.reduce((n,b)=>n+b.idx.length/3,0),batches:v.length}]))};}
