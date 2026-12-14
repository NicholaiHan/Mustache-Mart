import assert from 'node:assert/strict';
import * as R from '../src/rules.mjs';
import {isBlocked,blockedEquipment} from '../src/collision.mjs';
import {MIKE_ASSETS} from '../src/mm-mike-assets.mjs';
assert.equal(Object.values(MIKE_ASSETS).flat().length,74);
assert.equal(MIKE_ASSETS.MikeHead.filter(p=>p[1]==='Lit eye dot').length,12);
assert.equal(MIKE_ASSETS.MikeHead.filter(p=>p[1]==='Inactive eye dot').length,12);
assert(MIKE_ASSETS.MikeHead.some(p=>p[0]==='polygon'&&p[1].includes('moustache')));
const s=R.newState();s.levels.robotReliability=4;s.levels.robotSpeed=4;
for(let a=0;a<30;a++){const r=R.hireRobot(s,250,false);assert(r);assert(R.moveRobotFromMike(s,r.id,0,a));}
const picked=new Set(),stocked=new Set();
const canMove=(x,z,platformId,ladderId)=>!isBlocked(x,z,0,.34)&&!blockedEquipment(s,x,z,.34,{ignoreRobots:true,boardPlatformId:platformId,boardLadderId:ladderId});
for(let tick=0;tick<16000&&stocked.size<30;tick++)for(const bot of s.robots){const id=R.botStep(s,bot,.1,canMove);if(bot.carry>0)picked.add(bot.id);if(id>=0)stocked.add(bot.id);}
for(let a=0;a<30;a++){const r=s.robots[a];assert(picked.has(r.id)&&stocked.has(r.id),'Mike dispatch route '+a);console.log('PASS Blender Mike robot '+(a+1)+'/30 hired, dispatched and stocked');}
const restored=R.loadState(R.serialize(s));assert.equal(restored.robots.length,30);assert.equal(restored.stocked,s.stocked);assert.equal(restored.fill.length*4,144000);
