import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {inflateSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {R2_ARCH_PACKED,R2_ARCH_BYTES,R2_ARCH_SHA256,parseR2,decodeR2} from '../src/mm-r2-asset.mjs';
const bytes=inflateSync(Buffer.from(R2_ARCH_PACKED,'base64'));
assert.equal(bytes.length,R2_ARCH_BYTES);
assert.equal(createHash('sha256').update(bytes).digest('hex'),R2_ARCH_SHA256);
const kit=parseR2(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),R2_ARCH_BYTES);
const names=['WindowModule','EntranceFrame','TravelFrame','ServiceHeader'];
assert.deepEqual(Object.keys(kit.assets).sort(),names.slice().sort());
for(const [name,batches] of Object.entries(kit.assets)){
 let triangles=0;
 for(const b of batches){assert(b.pos.every(Number.isFinite)&&b.norm.every(Number.isFinite));assert.equal(b.pos.length,b.norm.length);triangles+=b.idx.length/3;}
 assert(triangles>1000);console.log('PASS Blender authored '+name+' '+triangles+' triangles');
}
const vendor=new URL('../vendor/three.module.js',import.meta.url).href;
registerHooks({resolve(specifier,context,nextResolve){return nextResolve(specifier==='three'?vendor:specifier,context);}});
const THREE=await import(vendor);
const {mountArchitecture}=await import('../src/mm-architecture.js');
const world=new THREE.Group();
const sizes={WindowModule:[8,2.8],EntranceFrame:[8,5.45],TravelFrame:[6.65,4.68],ServiceHeader:[17.6,1.02]};
for(const name of names){
 const group=mountArchitecture(world,name);assert.equal(group.name,'blenderArchitecture:'+name);
 assert.equal(group.userData.r2SHA256,R2_ARCH_SHA256);assert(group.userData.proportionFixed);
 const dims=new THREE.Box3().setFromObject(group).getSize(new THREE.Vector3());
 assert(Math.abs(dims.x-sizes[name][0])<.025,name+' width '+dims.x);
 assert(Math.abs(dims.y-sizes[name][1])<.025,name+' height '+dims.y);
 group.traverse(o=>{if(o.isMesh){assert(o.geometry.userData.mmSessionShared);assert(o.material.userData.mmSessionShared);assert(!o.castShadow);}});
 const reused=mountArchitecture(world,name,10,0,0);
 assert.strictEqual(reused.children[0].geometry,group.children[0].geometry);
 world.updateMatrixWorld(true);
 if(name==='TravelFrame'||name==='EntranceFrame'){
  for(const x of [-1.7,0,1.7])for(const y of [.25,1.5,3]){
   const ray=new THREE.Raycaster(new THREE.Vector3(x,y,1),new THREE.Vector3(0,0,-1),0,2);
   assert.equal(ray.intersectObject(group,true).length,0,name+' blocked aperture at '+x+','+y);
  }
 }
 world.remove(group,reused);
}
const rot=mountArchitecture(world,'WindowModule',3,7,9,Math.PI/2,1.2);
assert.equal(rot.position.x,3);assert.equal(rot.position.y,7);assert.equal(rot.position.z,9);assert.equal(rot.rotation.y,Math.PI/2);assert.equal(rot.scale.y,1.2);
for(const name of ['BathroomFrame','BathroomLeaf','FireDoorHardware'])assert(!mountArchitecture(world,name).userData.r2Authored);
assert.equal(Object.keys((await decodeR2()).assets).length,82);
console.log('PASS installed architecture placement, door clearances, shared geometry, legacy modules and decoded total');
