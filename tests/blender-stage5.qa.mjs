import assert from 'node:assert/strict';
import * as R from '../src/rules.mjs';
import {ROBOT_BODY_EXTENSION} from '../src/ladder.mjs';
import {isBlocked,blockedEquipment} from '../src/collision.mjs';
import {ROBOT_ASSETS} from '../src/mm-robot-assets.mjs';
assert.equal(Object.values(ROBOT_ASSETS).flat().length,79);
const wheels=ROBOT_ASSETS.StockerBase.filter(p=>p[1]==='Industrial wheel');assert.equal(wheels.length,4);for(const w of wheels)assert(Math.abs(w[2][1]-w[3][0])<1e-6);
assert.equal(ROBOT_ASSETS.StockerMovingDetails.find(p=>p[1]==='Green status lamp')[4],'56E583');assert.equal(ROBOT_BODY_EXTENSION,1);
const s=R.newState();s.levels.robotReliability=4;s.levels.robotSpeed=4;
for(let a=0;a<30;a++){const r=R.hireRobot(s,250,false);assert(r);assert(R.moveRobotFromMike(s,r.id,0,a));}
const picked=new Set(),stocked=new Set();
const canMove=(x,z,platformId,ladderId)=>!isBlocked(x,z,0,.34)&&!blockedEquipment(s,x,z,.34,{ignoreRobots:true,boardPlatformId:platformId,boardLadderId:ladderId});
for(let tick=0;tick<16000&&stocked.size<30;tick++)for(const bot of s.robots){const id=R.botStep(s,bot,.1,canMove);assert((bot.bodyLift||0)<=ROBOT_BODY_EXTENSION);if(bot.carry>0)picked.add(bot.id);if(id>=0)stocked.add(bot.id);}
for(let a=0;a<30;a++){const r=s.robots[a];assert(picked.has(r.id)&&stocked.has(r.id),'robot pickup and stock '+a);
 const x=R.aisleX(a),bay=1+3*a,z=R.bayZ(bay),ids=[0,1,2,3].map(t=>R.cellId(0,a,0,bay,t));
 const fixture=R.newState(),bot=R.hireRobot(fixture,250,true);Object.assign(bot,{x,z,aisle:a,homeAisle:a,phase:'shelf',carry:8,target:ids[1],breakAt:Infinity});
 fixture.levels.robotLift=1;assert(R.robotCanReach(fixture,bot,ids[1]));assert(!R.robotCanReach(fixture,bot,ids[3]));
 for(let k=0;k<50&&fixture.fill[ids[1]]===0;k++){R.botStep(fixture,bot,.1);assert((bot.bodyLift||0)<=ROBOT_BODY_EXTENSION);}
 assert.equal(fixture.fill[ids[1]],1);assert.equal(fixture.fill[ids[3]],0);console.log('PASS Blender stocker robot '+(a+1)+'/30 route and bounded lift');}
const restored=R.loadState(R.serialize(s));assert.equal(restored.robots.length,30);assert.equal(restored.stocked,s.stocked);assert.equal(restored.fill.length*4,144000);
