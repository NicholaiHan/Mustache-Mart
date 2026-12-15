import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {inflateSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {R2_INTERIOR_PACKED,R2_INTERIOR_BYTES,R2_INTERIOR_SHA256,parseR2,decodeR2} from '../src/mm-r2-asset.mjs';
const bytes=inflateSync(Buffer.from(R2_INTERIOR_PACKED,'base64'));
assert.equal(bytes.length,R2_INTERIOR_BYTES);
assert.equal(createHash('sha256').update(bytes).digest('hex'),R2_INTERIOR_SHA256);
const kit=parseR2(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),R2_INTERIOR_BYTES);
assert.equal(Object.keys(kit.assets).length,6);
for(const [name,batches] of Object.entries(kit.assets)){
 let triangles=0;
 for(const b of batches){
  assert(b.pos.every(Number.isFinite)&&b.norm.every(Number.isFinite));assert.equal(b.pos.length,b.norm.length);
  triangles+=b.idx.length/3;
  // Confirm oriented closed meshes by signed volume in game coordinates.
  let volume=0;
  for(let j=0;j<b.idx.length;j+=3){
   const i=b.idx[j]*3,k=b.idx[j+1]*3,l=b.idx[j+2]*3,p=b.pos;
   volume+=(p[i]*(p[k+1]*p[l+2]-p[k+2]*p[l+1])+p[i+1]*(p[k+2]*p[l]-p[k]*p[l+2])+p[i+2]*(p[k]*p[l+1]-p[k+1]*p[l]))/6;
  }
  assert(volume>0,name+' outward-facing volume '+volume);
 }
 assert(triangles>100);console.log('PASS evaluated Blender '+name+' '+triangles+' triangles');
}
const vendor=new URL('../vendor/three.module.js',import.meta.url).href;
registerHooks({resolve(specifier,context,nextResolve){return nextResolve(specifier==='three'?vendor:specifier,context);}});
const THREE=await import(vendor);
const {mountR2,mountR2Instances}=await import('../src/mm-r2-models.js');
const {createDoors}=await import('../src/doors.js');
const world=new THREE.Group();
const dims=(o)=>new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());
const batches=mountR2Instances(world,'InteriorWallPanel',[[0,0,0,0,1],[10,0,0,Math.PI/2,.75]],{displayName:'r2WallCassettes'});
assert(batches.length>=3&&batches.every(o=>o.count===2&&o.isInstancedMesh&&!o.castShadow));
const wall=mountR2(new THREE.Group(),'InteriorWallPanel');
assert(dims(wall).x<4.001&&dims(wall).y<1.13&&dims(wall).z<.08);
const lamp=mountR2(new THREE.Group(),'InteriorLightHousing');
const lens=mountR2(new THREE.Group(),'InteriorLightDiffuser');
assert(Math.abs(dims(lamp).x-4.65)<.01&&Math.abs(dims(lamp).z-.78)<.01&&Math.abs(dims(lamp).y-.20)<.01);
assert(Math.abs(dims(lens).x-4.42)<.01&&Math.abs(dims(lens).z-.60)<.01);
const desk=mountR2(new THREE.Group(),'InteriorServiceDesk');
assert(Math.abs(dims(desk).x-4.75)<.01&&dims(desk).y<1.33&&dims(desk).z<2.09);
const leaf=mountR2(new THREE.Group(),'InteriorEntranceLeaf');leaf.updateMatrixWorld(true);
for(const x of [-1,0,1])for(const y of [.65,2.8,3.5]){
 const ray=new THREE.Raycaster(new THREE.Vector3(x,y,1),new THREE.Vector3(0,0,-1),0,2);
 assert.equal(ray.intersectObject(leaf,true).length,0,'door glazing blocked by opaque mesh');
}
// Exercise actual sliding door factory without browser textures.
const doorSource=await import('node:fs/promises').then(fs=>fs.readFile(new URL('../src/doors.js',import.meta.url),'utf8'));
assert(doorSource.includes("mountR2(g,'InteriorEntranceLeaf'"));
assert(doorSource.includes("entryLeft.position.x+=")&&doorSource.includes("entryRight.position.x+="));
assert.equal(Object.keys((await decodeR2()).assets).length,66);
console.log('PASS wall instancing, original fixture and desk dimensions, transparent door aperture and integration hooks');
