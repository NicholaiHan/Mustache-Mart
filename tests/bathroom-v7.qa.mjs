import assert from 'node:assert/strict';
import {BATHROOM as B,BATHROOM_WALLS,nearBathroomDoor,nearBathroomMarker,canToggleBathroomDoor,appendGraffiti,cleanGraffiti,MAX_GRAFFITI_SEGMENTS,fastTravelUnlocked} from '../src/mega-layout.mjs';
import {newState,loadState,serialize,purchase,UPGRADES,TOTAL_ITEMS} from '../src/rules.mjs';
import {isBlocked,blockedEquipment,moveWithCollisions} from '../src/collision.mjs';
for(let i=0;i<30;i++){
 const s=newState();s.money=1499;assert(!fastTravelUnlocked(s));assert(!purchase(s,'fastTravel'));s.money=1500+i;assert(purchase(s,'fastTravel'));assert.equal(s.money,i);assert(fastTravelUnlocked(s));assert(!purchase(s,'fastTravel'));
 const blocked=(x,z)=>blockedEquipment(s,x,z,.34,{ignoreRobots:true});
 const x=B.doorX+(i%5-2)*.045,z=B.front-1.25;assert(nearBathroomDoor(x,z));assert(!nearBathroomMarker(x,z));assert(!isBlocked(x,z));assert(blocked(x,B.front));
 const closed=moveWithCollisions(x,z,0,3,0,blocked);assert(closed.z<B.front-.34,'closed bathroom door blocks movement');
 assert(canToggleBathroomDoor(false,x,z));s.bathroomOpen=true;assert(!blocked(x,B.front));const opened=moveWithCollisions(x,z,0,3,0,blocked);assert(opened.z>B.front+1,'open doorway permits entry');
 assert(!canToggleBathroomDoor(true,x,B.front));assert(canToggleBathroomDoor(true,x,B.front-1.25));
 const wall=moveWithCollisions(B.right-1,412.8,3,0,0,blocked);assert(wall.x<B.right-.34);
 assert(isBlocked(296.55,416.2));assert(isBlocked(299.05,416.2));assert(isBlocked(297.8,417.49));assert(!isBlocked(298.4,415.85));assert(nearBathroomMarker(298.4,415.85));assert(!nearBathroomMarker(300.1,415.85));
 const a=i/30;assert(appendGraffiti(s,[a,.2,.8,.7]));assert(!appendGraffiti(s,[-1,0,0,0]));assert(!appendGraffiti(s,[0,0,NaN,0]));const restored=loadState(serialize(s));assert(fastTravelUnlocked(restored));assert(restored.bathroomOpen);assert.deepEqual(restored.graffiti,s.graffiti);assert.equal(restored.fill.length*4,TOTAL_ITEMS);assert.equal(TOTAL_ITEMS,144000);
 restored.graffiti=[];assert.equal(loadState(serialize(restored)).graffiti.length,0);const prior=JSON.parse(serialize(s));delete prior.bathroomOpen;delete prior.graffiti;delete prior.levels.fastTravel;const legacy=loadState(JSON.stringify(prior));assert(!fastTravelUnlocked(legacy));assert(!legacy.bathroomOpen);assert.deepEqual(legacy.graffiti,[]);
 console.log('PASS V7 bathroom collision, travel and graffiti scenario '+(i+1)+'/30');
}
assert.equal(cleanGraffiti(Array.from({length:MAX_GRAFFITI_SEGMENTS+10},()=>[0,0,1,1])).length,MAX_GRAFFITI_SEGMENTS);
