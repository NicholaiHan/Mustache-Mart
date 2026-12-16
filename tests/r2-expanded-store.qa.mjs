import assert from 'node:assert/strict';
import {MEGA,MEGA_ITEMS,STALL_CENTERS,stallDoorBox,normalizeStallDoors,nearToilet,canToggleStallDoor} from '../src/mega-layout.mjs';
import {newState,loadState,serialize,cellId,decode,place,hireRobot,giantStep,giantCapacity,giantPlacement,loadGiantFromPallet,palletCapacity,purchase,sellRobot,UPGRADES,AISLES,BAYS,SLOTS,TIERS,TOTAL_ITEMS} from '../src/rules.mjs';
import {blockedEquipment,isBlocked} from '../src/collision.mjs';
assert.equal(MEGA_ITEMS,1008000);assert.equal(TOTAL_ITEMS,1008000);assert.equal(AISLES,210);
assert.equal(UPGRADES.find(u=>u.id==='robot').max,AISLES);
assert.equal(UPGRADES.find(u=>u.id==='giantRobot').max,5);
for(let trial=0;trial<30;trial++){
 const s=newState(),a=trial*7;
 const oldId=cellId(0,trial,1,149,3);assert.equal(oldId,((trial*2+1)*150+149)*4+3);
 const id=cellId(0,a,0,149,0);assert.equal(decode(id).aisle,a);
 const g=hireRobot(s,10000000,true,()=>.7,true);g.aisle=a;g.homeAisle=a;g.x=8+a*10;g.z=13+149*2.65;
 const got=[];assert.equal(giantStep(s,g,5),0);s.levels.giantPlacement=trial%3;s.levels.giantStorage=trial%4;s.levels.palletCapacity=trial%6;const rate=giantPlacement(s);s.pallet.x=g.x;s.pallet.z=g.z+2;s.pallet.load=palletCapacity(s);assert.equal(loadGiantFromPallet(s,g.id),0);s.pallet.driving=true;const delivered=loadGiantFromPallet(s,g.id);assert.equal(delivered,palletCapacity(s));assert.equal(s.pallet.load,0);assert.equal(g.giantCargo,delivered);assert.equal(giantStep(s,g,0),0);for(let j=0;j<rate.seconds*20;j++)giantStep(s,g,.05,id=>got.push(id));
 assert.equal(got.length,rate.amount);assert.equal(s.stocked,rate.amount);assert.equal(g.giantCargo,delivered-rate.amount);assert.equal(s.fill.reduce((a,b)=>a+b,0),rate.amount);assert(got.every(id=>decode(id).aisle===a));assert(s.fill.every(v=>v<=SLOTS));
 s.stallDoors=[trial%2===0,false,true];
 const restored=loadState(serialize(s));assert.equal(restored.stocked,rate.amount);assert.equal(restored.robots[0].giantCargo,g.giantCargo);assert.equal(restored.robots[0].giant,true);assert.equal(restored.robots[0].paid,10000000);assert.deepEqual(restored.stallDoors,s.stallDoors);
 for(let i=0;i<3;i++){const x=STALL_CENTERS[i];assert.equal(nearToilet(x,416.7),i);const closed=stallDoorBox(i,false);assert.equal(closed.z,414.55);assert.equal(canToggleStallDoor(i,true,x,414.55),false);assert.equal(canToggleStallDoor(i,true,x,413.55),true);}
 assert(blockedEquipment(restored,STALL_CENTERS[1],414.55,.1,{ignoreRobots:true}));
 console.log('PASS expansion/giant/save/stall scenario '+(trial+1));
}
const legacy=newState();legacy.fill[35999]=3;const raw=JSON.parse(serialize(legacy));raw.fill=raw.fill.slice(0,36000);delete raw.stallDoors;const migrated=loadState(JSON.stringify(raw));assert.equal(migrated.fill[35999],3);assert.equal(migrated.stocked,3);assert.deepEqual(migrated.stallDoors,[true,true,true]);
const s=newState();s.money=1e9;for(let i=0;i<5;i++)assert(purchase(s,'giantRobot'));assert(!purchase(s,'giantRobot'));assert.equal(s.levels.robot,0);assert.equal(s.levels.giantRobot,5);assert(sellRobot(s,s.robots[0].id)>0);assert.equal(s.levels.giantRobot,4);
console.log('PASS 30 scenarios and legacy preservation, five-unit purchase cap and resale');

const {writeSlot,listSlots}=await import('../src/session-menu.mjs');const records=new Map();const storage={get length(){return records.size;},key:i=>[...records.keys()][i],setItem:(k,v)=>records.set(k,v),getItem:k=>records.get(k)??null};assert(writeSlot(storage,'old',JSON.stringify(raw)));assert(writeSlot(storage,'new',serialize(s)));assert.equal(listSlots(storage).length,2);console.log('PASS expanded and legacy named save slot validation');

const {FAST_TRAVEL_DESTINATIONS}=await import('../src/mega-layout.mjs');assert.equal(FAST_TRAVEL_DESTINATIONS.length,212);assert.deepEqual(FAST_TRAVEL_DESTINATIONS.slice(0,2).map(x=>x.label),['Mike','Inventory']);for(let a=0;a<AISLES;a++){const d=FAST_TRAVEL_DESTINATIONS[a+2];assert.equal(d.label,'Aisle '+(a+1)+(a%2===0?'N':' S'));assert(!isBlocked(d.x,d.arrivalZ,0,.45),'blocked '+d.label);}console.log('PASS 212 unique travel destinations and static pallet clearance');

const {deleteShift,isDeletedShift,SLOT_PREFIX,writeSlot:saveSlot}=await import('../src/session-menu.mjs');
for(let trial=0;trial<30;trial++){const rec=new Map(),store={get length(){return rec.size;},key:i=>[...rec.keys()][i],getItem:k=>rec.get(k)??null,setItem:(k,v)=>rec.set(k,v),removeItem:k=>rec.delete(k)};const first=JSON.stringify({...JSON.parse(serialize(newState())),shiftId:'a'+trial}),second=JSON.stringify({...JSON.parse(serialize(newState())),shiftId:'b'+trial});assert(saveSlot(store,'a'+trial,first));assert(saveSlot(store,'b'+trial,second));store.setItem('main',first);store.setItem('mirror',first);store.setItem('archives',JSON.stringify([{data:first},{data:second}]));assert.equal(deleteShift(store,{id:'a'+trial,raw:first,expectedSlot:second,keys:['main','mirror'],archiveKey:'archives'}),'changed');assert.equal(store.getItem('main'),first);assert.equal(deleteShift(store,{id:'a'+trial,raw:first,expectedSlot:first,keys:['main','mirror'],archiveKey:'archives'}),'deleted');assert.equal(store.getItem('main'),null);assert.equal(store.getItem('mirror'),null);assert.equal(store.getItem(SLOT_PREFIX+'b'+trial),second);assert.equal(JSON.parse(store.getItem('archives')).length,1);assert(isDeletedShift(store,first));assert(!saveSlot(store,'a'+trial,first));}console.log('PASS 30 save deletion scenarios, stale-selection guard, unrelated file preservation, tombstone guard');
