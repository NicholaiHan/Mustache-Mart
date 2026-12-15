import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {inflateSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {R2_LIFT_PACKED,R2_LIFT_BYTES,R2_LIFT_SHA256,parseR2,decodeR2} from '../src/mm-r2-asset.mjs';
const bytes=inflateSync(Buffer.from(R2_LIFT_PACKED,'base64'));
assert.equal(bytes.length,R2_LIFT_BYTES);
assert.equal(createHash('sha256').update(bytes).digest('hex'),R2_LIFT_SHA256);
const kit=parseR2(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),R2_LIFT_BYTES);
assert.equal(Object.keys(kit.assets).length,12);
for(const [name,batches] of Object.entries(kit.assets)){
 let tris=0;
 for(const b of batches){assert(b.pos.every(Number.isFinite)&&b.norm.every(Number.isFinite));assert.equal(b.pos.length,b.norm.length);tris+=b.idx.length/3;}
 assert(tris>100);console.log('PASS actual evaluated Blender mesh '+name+' '+tris+' triangles');
}
const vendor=new URL('../vendor/three.module.js',import.meta.url).href;
registerHooks({resolve(specifier,context,nextResolve){return nextResolve(specifier==='three'?vendor:specifier,context);}});
const THREE=await import(vendor);
const {createEquipment}=await import('../src/equipment.js');
const R=await import('../src/rules.mjs');
const {stackedLadderTop}=await import('../src/ladder.mjs');
const s=R.newState(),world=new THREE.Group();
s.levels.cart=1;s.levels.ladderPlus=2;s.ladders=[{id:1,floor:s.floor,x:8,z:20,stack:false},{id:2,floor:s.floor,x:12,z:20,stack:true}];
const E=createEquipment({s,round(w,h,d,mat,parent){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);parent.add(m);return m;},getWorld:()=>world,getBeltCrates:()=>[],getFeedCrates:()=>[],getLadder:()=>null,setClawVisual:()=>{}});
const before=JSON.stringify(s);
const cart=E.makeCart();assert(cart.userData.keepProportion);
const chassis=cart.getObjectByName('LiftCartBase'),basket=cart.getObjectByName('riderPlatform');
assert(chassis&&basket&&basket.parent===cart&&basket.userData.r2Authored==='LiftCartBasket');
const baseBounds=new THREE.Box3().setFromObject(chassis),basketBounds=new THREE.Box3().setFromObject(basket);
assert(Math.abs(baseBounds.max.y-10.71)<.002);
assert(Math.abs(basketBounds.min.y-1.095)<.002);
basket.position.y=4.75;cart.updateMatrixWorld(true);
assert(Math.abs(new THREE.Box3().setFromObject(basket).min.y-basketBounds.min.y-4.75)<.002);
assert(Math.abs(new THREE.Box3().setFromObject(chassis).max.y-baseBounds.max.y)<.002);
const ladder=E.makeLadder();
for(const config of s.ladders){
 const group=ladder.getObjectByName('ladder-'+config.id),h=stackedLadderTop(s.levels.ladderPlus,config.stack)+1.15;
 const rungs=group.children.filter(o=>/^LadderRung/.test(o.name));assert.equal(rungs.length,Math.floor((h-.38)/.55));
 for(let i=0;i<rungs.length;i++)assert(Math.abs(rungs[i].position.y-.48-i*.55)<.001);
 assert.equal(group.children.filter(o=>o.name==='stackedLadderConnector').length,config.stack?2:0);
 assert.equal(group.children.filter(o=>o.name==='LadderSleeve').length,4);
 assert(group.userData.keepProportion);
}
const intake=E.makeReceivingSystem();
assert(intake.getObjectByName('ReceivingIntake')&&intake.getObjectByName('ReceivingStation'));
assert.equal(intake.getObjectByName('ReceivingIntake').position.z,95.2);
assert.equal(JSON.stringify(s),before);
assert.equal(Object.keys((await decodeR2()).assets).length,40);
console.log('PASS focused actual equipment mounting, independent lift translation, ladder extensions and stacking, receiving location; game state unchanged');
