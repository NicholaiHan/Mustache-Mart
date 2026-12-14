import assert from 'node:assert/strict';
import * as R from '../src/rules.mjs';
import {BATHROOM as B,nearBathroomDoor,nearBathroomMarker,canToggleBathroomDoor,appendGraffiti} from '../src/mega-layout.mjs';
import {isBlocked,blockedEquipment,moveWithCollisions} from '../src/collision.mjs';
import {BATHROOM_ASSETS} from '../src/mm-bathroom-assets.mjs';
assert.equal(Object.keys(BATHROOM_ASSETS).length,5);
const bowl=BATHROOM_ASSETS.BathroomToiletKit.find(p=>p[1]==='Hollow vitreous bowl'),seat=BATHROOM_ASSETS.BathroomToiletKit.find(p=>p[1]==='Open oval toilet seat');
assert(bowl[3].some((q,i)=>i>0&&q[1]<bowl[3][i-1][1]));assert(seat[3].every(q=>q[0]>0));assert(Math.max(...bowl[3].map(q=>q[0]))<=.35);
const counter=BATHROOM_ASSETS.BathroomSinkKit.find(p=>p[0]==='counter');assert(counter&&counter[3][2]<counter[3][0]&&counter[3][3]<counter[3][1]);
const s=R.newState();s.levels.robotReliability=4;s.levels.robotSpeed=4;
for(let a=0;a<30;a++){const r=R.hireRobot(s,250,false);assert(r);assert(R.moveRobotFromMike(s,r.id,0,a));}
const picked=new Set(),stocked=new Set();
const canMove=(x,z,platformId,ladderId)=>!isBlocked(x,z,0,.34)&&!blockedEquipment(s,x,z,.34,{ignoreRobots:true,boardPlatformId:platformId,boardLadderId:ladderId});
for(let tick=0;tick<12000&&stocked.size<30;tick++){s.bathroomOpen=(Math.floor(tick/200)%2===1);for(const bot of s.robots){const id=R.botStep(s,bot,.1,canMove);if(bot.carry>0)picked.add(bot.id);if(id>=0)stocked.add(bot.id);}}
for(let a=0;a<30;a++){const r=s.robots[a];assert(picked.has(r.id)&&stocked.has(r.id),'robot pickup and stock '+a);
 const x=B.doorX+(a%5-2)*.045,z=B.front-1.25;const blocked=(xx,zz)=>blockedEquipment(s,xx,zz,.34,{ignoreRobots:true});
 s.bathroomOpen=false;assert(nearBathroomDoor(x,z)&&blocked(x,B.front));assert(moveWithCollisions(x,z,0,3,0,blocked).z<B.front-.34);
 assert(canToggleBathroomDoor(false,x,z));s.bathroomOpen=true;assert(!blocked(x,B.front));assert(moveWithCollisions(x,z,0,3,0,blocked).z>B.front+1);
 assert(!canToggleBathroomDoor(true,x,B.front));assert(nearBathroomMarker(298.4,415.85));assert(appendGraffiti(s,[a/30,.2,.8,.7]));
 console.log('PASS Blender bathroom robot '+(a+1)+'/30 stocking and door collision');
}
const restored=R.loadState(R.serialize(s));assert.deepEqual(restored.graffiti,s.graffiti);assert(restored.bathroomOpen);assert.equal(restored.robots.length,30);assert.equal(restored.fill.length*4,144000);restored.graffiti=[];assert.equal(R.loadState(R.serialize(restored)).graffiti.length,0);
