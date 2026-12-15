import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {inflateSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {R2_CONVEYOR_PACKED,R2_CONVEYOR_BYTES,R2_CONVEYOR_SHA256,parseR2,decodeR2} from '../src/mm-r2-asset.mjs';
const bytes=inflateSync(Buffer.from(R2_CONVEYOR_PACKED,'base64'));
assert.equal(bytes.length,R2_CONVEYOR_BYTES);
assert.equal(createHash('sha256').update(bytes).digest('hex'),R2_CONVEYOR_SHA256);
const kit=parseR2(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),R2_CONVEYOR_BYTES);
assert.equal(Object.keys(kit.assets).length,12);
for(const [name,batches] of Object.entries(kit.assets)){
 let triangles=0;
 for(const b of batches){assert(b.pos.every(Number.isFinite)&&b.norm.every(Number.isFinite));assert.equal(b.pos.length,b.norm.length);triangles+=b.idx.length/3;}
 assert(triangles>100);console.log('PASS authored conveyor component '+name+' '+triangles+' triangles');
}
function bounds(name){const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(const b of kit.assets[name])for(let i=0;i<b.pos.length;i++){const j=i%3;lo[j]=Math.min(lo[j],b.pos[i]);hi[j]=Math.max(hi[j],b.pos[i]);}return {lo,hi};}
const body=bounds('ConveyorBody');assert(Math.abs(body.hi[1]-.635)<.001);assert(Math.abs(body.hi[2]-body.lo[2]-2.68)<.001);
const sorter=bounds('ConveyorJunction');assert(Math.abs(sorter.hi[0]-sorter.lo[0]-2.62)<.001);assert(Math.abs(sorter.hi[2]-sorter.lo[2]-2.62)<.001);
const rail=bounds('TransferLiftRail');assert.equal(rail.lo[1],-.5);assert.equal(rail.hi[1],.5);
const span=bounds('TransferSpan');assert.equal(span.lo[2],-.5);assert.equal(span.hi[2],.5);
const decoded=await decodeR2();assert.equal(Object.keys(decoded.assets).length,66);
const vendor=new URL('../vendor/three.module.js',import.meta.url).href;
registerHooks({resolve(specifier,context,nextResolve){return nextResolve(specifier==='three'?vendor:specifier,context);}});
const THREE=await import(vendor);
const {createEquipment}=await import('../src/equipment.js');
const R=await import('../src/rules.mjs');
const s=R.newState();
s.freeBelts=[
 {id:1,floor:0,x:26.5,z:26.5,dir:0,items:1,paid:12,routeTo:2},
 {id:2,floor:0,x:26.5,z:23.85,dir:0,items:1,paid:12,routeTo:4,routeProgress:1},
 {id:3,floor:0,x:31.8,z:26.5,dir:0,items:0,paid:12,junctionMode:'split'},
 {id:4,floor:0,x:53,z:23.85,dir:1,items:0,paid:12}
];
const world=new THREE.Group(),crates=[];
function round(w,h,d,mat,parent){const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);parent.add(o);return o;}
const E=createEquipment({s,round,getWorld:()=>world,getBeltCrates:()=>crates,getFeedCrates:()=>[],getLadder:()=>null,setClawVisual:()=>{}});
const initial=JSON.stringify(s.freeBelts);
const a=s.freeBelts.map((b,i)=>E.makeBelt(0,0,i,b));
assert(a[0].getObjectByName('continuousBeltJoin'));assert(!a[1].getObjectByName('continuousBeltJoin'));
assert(a[2].getObjectByName('sortingJunctionChassis'));assert(!a[2].getObjectByName('conveyorLoadBed'));
assert(a[3].getObjectByName('conveyorTurntable'));assert(a[3].userData.proportionFixed);
assert.equal(crates.length,12);assert(crates.every(c=>!c.crate.visible));
const g1=a[0].getObjectByName('conveyorLoadBed').children[0].geometry,g2=a[1].getObjectByName('conveyorLoadBed').children[0].geometry;
assert.equal(g1,g2);assert(g1.userData.mmSessionShared);assert.equal(g1.userData.r2Authored,'ConveyorBody');
const bridge=E.makeTransferBridges();let spans=0,lifts=0;bridge.traverse(o=>{if(o.name==='overheadConveyorTransfer')spans++;if(o.name==='transferLiftCasing')lifts++;});
assert.equal(spans,1);assert.equal(lifts,2);E.syncTransferBridges();
const cargo=bridge.getObjectByName('realElevatedTransferCargo');assert(cargo.visible);assert(cargo.position.y>.88);assert.equal(JSON.stringify(s.freeBelts),initial);
console.log('PASS actual conveyor scene mounting, aligned joins, sorting tile, shared buffers, three parcel slots per tile and elevated cargo animation (focused smoke check only)');
