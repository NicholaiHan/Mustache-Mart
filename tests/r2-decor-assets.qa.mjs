import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {inflateSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {R2_DECOR_PACKED,R2_DECOR_BYTES,R2_DECOR_SHA256,parseR2,decodeR2} from '../src/mm-r2-asset.mjs';
import {BATHROOM as B,nearBathroomMarker} from '../src/mega-layout.mjs';
const bytes=inflateSync(Buffer.from(R2_DECOR_PACKED,'base64'));
assert.equal(bytes.length,R2_DECOR_BYTES);
assert.equal(createHash('sha256').update(bytes).digest('hex'),R2_DECOR_SHA256);
const kit=parseR2(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),R2_DECOR_BYTES);
assert.equal(Object.keys(kit.assets).length,7);
for(const [name,batches] of Object.entries(kit.assets)){
 let tris=0;for(const b of batches){assert(b.pos.every(Number.isFinite)&&b.norm.every(Number.isFinite));assert.equal(b.pos.length,b.norm.length);tris+=b.idx.length/3;}
 assert(tris>100);console.log('PASS evaluated Blender '+name+' '+tris+' triangles');
}
const vendor=new URL('../vendor/three.module.js',import.meta.url).href;
registerHooks({resolve(specifier,context,nextResolve){return nextResolve(specifier==='three'?vendor:specifier,context);}});
const THREE=await import(vendor);
const {mountR2,mountR2Instances}=await import('../src/mm-r2-models.js');
const root=new THREE.Group(),bounds=o=>{o.updateWorldMatrix(true,true);return new THREE.Box3().setFromObject(o);};
const bin=mountR2(root,'DecorTrashBin',{x:301.26,z:411.05,angle:-Math.PI/2});
const plunger=mountR2(root,'DecorPlunger',{x:294.36,z:418.05});
const brush=mountR2(root,'DecorBrushHolder',{x:294.62,z:418.05});
for(const prop of [bin,plunger,brush]){const b=bounds(prop);assert(b.min.x>B.left&&b.max.x<B.right&&b.min.z>B.front&&b.max.z<B.back);assert(b.min.y>=0);assert(!nearBathroomMarker(prop.position.x,prop.position.z));}
const desk=mountR2(root,'InteriorServiceDesk',{z:-8.65});
const plant=mountR2(root,'DecorPlanter',{x:-1.67,y:1.32,z:-8.65});
const db=bounds(desk),pb=bounds(plant);assert(Math.abs(pb.min.y-db.max.y)<.02);assert(pb.min.x>=db.min.x&&pb.max.x<=db.max.x&&pb.min.z>=db.min.z&&pb.max.z<=db.max.z);
const signs=mountR2Instances(root,'DecorAisleSignFrame',[[0,5.1,8.1,0],[12,5.1,8.1,0]],{displayName:'aisleSignFrame'});
assert(signs.every(o=>o.count===2&&o.userData.r2SHA256===R2_DECOR_SHA256));
const sign=mountR2(root,'DecorAisleSignFrame');const sd=bounds(sign).getSize(new THREE.Vector3());assert(Math.abs(sd.x-5.7)<.002&&Math.abs(sd.y-.91)<.002&&sd.z<.15);
const rail=mountR2(root,'DecorProtectionRail');const rd=bounds(rail).getSize(new THREE.Vector3());assert(Math.abs(rd.x-5.6)<.002&&rd.y<=.181&&rd.z<.13);
assert.equal(Object.keys((await decodeR2()).assets).length,82);
console.log('PASS bathroom placements, countertop planter fit, original sign and rail envelopes, shared instances and decoded total');
