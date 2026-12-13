import assert from 'node:assert/strict';
import * as R from '../src/rules.mjs';
import {MEGA,MEGA_ITEMS,ROWS_PER_MODULE,PHYSICAL_MODULES,shelfModule,shelfRow,shelfModuleBay,REAR_SHIFT,crabEligible} from '../src/mega-layout.mjs';
import {isBlocked,getSolidObstacles} from '../src/collision.mjs';
import {queueWaitingPoint,ACTIVE_QUEUE_SLOTS} from '../src/robot-pickup-queue.mjs';
assert.equal(MEGA.floors,1);assert.equal(PHYSICAL_MODULES,50);assert.equal(MEGA_ITEMS,144000);
assert.equal(PHYSICAL_MODULES*ROWS_PER_MODULE*MEGA.aisles*2*MEGA.tiers*MEGA.slots,144000);
assert(!getSolidObstacles().some(b=>/divider|shutter/i.test(b.name)&&!/^(stall divider)/i.test(b.name)));
assert(!isBlocked(11.95,96.35+REAR_SHIFT,0));
for(const c of R.WAREHOUSE_CRATE_SOURCES){
 assert(c.z>R.DOCK.z);assert(!isBlocked(c.x,c.z,0),'stock cartons now pass through');
 const source={type:'crate',crateId:c.id,x:c.x,z:c.z-2.1};
 for(let rank=0;rank<ACTIVE_QUEUE_SLOTS;rank++){
  const p=queueWaitingPoint({source},rank);
  assert(!isBlocked(p.x,p.z,0),'crate queue clear '+c.id+' '+rank);
 }
}
for(let a=0;a<30;a++){
 const s=R.newState();s.money=100000;
 const first=(a%PHYSICAL_MODULES)*ROWS_PER_MODULE;
 for(let side=0;side<2;side++)for(let tier=0;tier<4;tier++){
  const ids=[];
  for(let row=0;row<3;row++){
   const b=first+row,id=R.cellId(0,a,side,b,tier);
   ids.push(id);assert.equal(shelfModule(b),first/3);assert.equal(shelfRow(b),row);assert.equal(shelfModuleBay(b),first+1);
   for(let slot=0;slot<4;slot++)assert(R.place(s,id));
   assert.equal(s.fill[id],4);
  }
  assert.equal(new Set(ids).size,3);
 }
 assert.equal(s.stocked,96);
 const belt=R.placeFreeBelt(s,0,5.3,413.4,0);assert(belt);belt.items=2;
 // A V2 save without a receiving revision retains an existing crate-fed claw.
 const old=JSON.parse(R.serialize(s));delete old.warehouseLayoutRevision;
 old.claws=[{id:1,floor:0,aisle:0,bay:149,x:9.4,z:95.95+REAR_SHIFT,paid:450,freeBeltId:belt.id}];
 const restored=R.loadState(JSON.stringify(old));
 assert.equal(restored.stocked,96);assert.equal(restored.freeBelts[0].items,2);assert(restored.claws[0].warehouseFeed);
 const reloaded=R.loadState(R.serialize(restored));assert.equal(reloaded.stocked,96);assert.deepEqual(Array.from(reloaded.fill),Array.from(s.fill));
 assert.equal(reloaded.claws[0].warehouseFeed,true);assert.equal(reloaded.claws[0].paid,450);
 const modern=JSON.parse(R.serialize(s));modern.claws=old.claws;
 assert.equal(R.loadState(JSON.stringify(modern)).claws[0].warehouseFeed,false);
 console.log('PASS V3 density and receiving scenario '+(a+1)+'/30');
}
const full=R.newState();full.fill.fill(4);full.stocked=144000;
assert.equal(R.loadState(R.serialize(full)).stocked,144000);
assert.equal(crabEligible(67199),false);assert.equal(crabEligible(67200),true);
console.log('PASS complete 144000-product capacity');
