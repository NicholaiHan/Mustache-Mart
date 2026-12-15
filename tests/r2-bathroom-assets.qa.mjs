import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {inflateSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {R2_BATH_PACKED,R2_BATH_BYTES,R2_BATH_SHA256,parseR2,decodeR2} from '../src/mm-r2-asset.mjs';
import {BATHROOM as B,BATHROOM_WALLS,bathroomDoorBox,canToggleBathroomDoor,nearBathroomMarker,appendGraffiti,cleanGraffiti} from '../src/mega-layout.mjs';
const bytes=inflateSync(Buffer.from(R2_BATH_PACKED,'base64'));
assert.equal(bytes.length,R2_BATH_BYTES);
assert.equal(createHash('sha256').update(bytes).digest('hex'),R2_BATH_SHA256);
const kit=parseR2(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),R2_BATH_BYTES);
assert.equal(Object.keys(kit.assets).length,9);
for(const [name,batches] of Object.entries(kit.assets)){
 let tris=0;
 for(const b of batches){
  assert(b.pos.every(Number.isFinite)&&b.norm.every(Number.isFinite));assert.equal(b.pos.length,b.norm.length);tris+=b.idx.length/3;
  for(let i=0;i<b.norm.length;i+=3)assert(Math.abs(Math.hypot(b.norm[i],b.norm[i+1],b.norm[i+2])-1)<.00001);
 }
 assert(tris>100);console.log('PASS evaluated Blender '+name+' '+tris+' triangles');
}
const vendor=new URL('../vendor/three.module.js',import.meta.url).href;
registerHooks({resolve(specifier,context,nextResolve){return nextResolve(specifier==='three'?vendor:specifier,context);}});
const THREE=await import(vendor);
const {mountR2}=await import('../src/mm-r2-models.js');
const {mountBathroomAsset}=await import('../src/mm-bathroom-fixtures.js');
const group=new THREE.Group(),bounds=o=>{o.updateWorldMatrix(true,true);return new THREE.Box3().setFromObject(o);};
const frame=mountR2(group,'BathR2EntryFrame');
frame.updateMatrixWorld(true);
for(const x of [-.6,0,.6])for(const y of [.2,1.3,2.3]){
 const ray=new THREE.Raycaster(new THREE.Vector3(x,y,1),new THREE.Vector3(0,0,-1),0,2);
 assert.equal(ray.intersectObject(frame,true).length,0,'entry frame obstructs opening');
}
const pivot=new THREE.Group();pivot.position.set(B.doorX-B.doorHalf,0,B.front);group.add(pivot);
const leaf=mountR2(pivot,'BathR2EntryLeaf');
let b=bounds(leaf);assert(Math.abs(b.min.x-(B.doorX-B.doorHalf))<.002);assert(Math.abs(b.max.x-(B.doorX+B.doorHalf))<.002);
pivot.rotation.y=-Math.PI/2;b=bounds(leaf);assert(Math.abs(b.max.z-(B.front+B.doorHalf*2))<.002);
assert.equal(bathroomDoorBox(true).x,B.doorX-B.doorHalf);
assert.equal(canToggleBathroomDoor(false,B.doorX-B.doorHalf,B.front+.5),false);
const wall=mountR2(new THREE.Group(),'BathR2StallFront');const size=bounds(wall).getSize(new THREE.Vector3());
assert(Math.abs(size.x-.76)<.002&&Math.abs(size.z-.15)<.002);
for(const x of [295.3,297.8,300.3]){
 const stall=mountBathroomAsset(group,'BathroomStallHardware',x,0,415.44);
 const door=stall.children[0];assert.equal(door.userData.r2Authored,'BathR2StallDoor');
 assert(Math.abs(door.position.x+.47)<.001&&Math.abs(stall.position.z+door.position.z-415.03)<.001);
 assert(BATHROOM_WALLS.some(w=>w.name.startsWith('open stall door')&&Math.abs(w.x-(x-.47))<.001));
}
const light=mountBathroomAsset(group,'BathroomLightKit',0,3.55,0);assert.equal(light.children[0].userData.r2Authored,'BathR2CeilingLight');
const toilet=mountBathroomAsset(group,'BathroomToiletKit',295.3,0,417.49);assert(toilet.children.some(o=>o.userData.r2Authored==='ToiletBowl'));
const vanity=mountBathroomAsset(group,'BathroomSinkKit',294.65,0,412.25);assert.equal(vanity.children[0].userData.r2Authored,'BathroomVanity');
assert(nearBathroomMarker(298.4,415.85));const s={graffiti:[]};assert(appendGraffiti(s,[.2,.3,.4,.5]));assert.deepEqual(cleanGraffiti(s.graffiti),[[.2,.3,.4,.5]]);
assert.equal(Object.keys((await decodeR2()).assets).length,75);
console.log('PASS bathroom mesh checks, unobstructed frame, hinged entry, stall positions, retained fixtures and graffiti');
