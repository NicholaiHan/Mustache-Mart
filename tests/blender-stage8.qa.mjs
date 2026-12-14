import assert from 'node:assert/strict';
import * as R from '../src/rules.mjs';
import {isBlocked,blockedEquipment} from '../src/collision.mjs';
import {POLISH_PROFILE as P} from '../src/mm-polish-profile.mjs';
assert.equal(P.palette.length,8);assert.equal(P.shadowMapSize,1024);assert.equal(P.exposure,1.04);
assert(P.shadowMinIntervalMs>0&&P.shadowIdleIntervalMs>P.shadowMinIntervalMs);
for(const [name,hex,rough,metal] of P.palette){assert(name&&/^[0-9A-F]{6}$/i.test(hex));assert(rough>=0&&rough<=1&&metal>=0&&metal<=1);}
const s=R.newState();s.levels.robotReliability=4;s.levels.robotSpeed=4;
for(let a=0;a<30;a++){const r=R.hireRobot(s,250,false);assert(r);assert(R.moveRobotFromMike(s,r.id,0,a));}
const picked=new Set(),stocked=new Map();
const canMove=(x,z,platformId,ladderId)=>!isBlocked(x,z,0,.34)&&!blockedEquipment(s,x,z,.34,{ignoreRobots:true,boardPlatformId:platformId,boardLadderId:ladderId});
for(let tick=0;tick<20000&&(stocked.size<30||[...stocked.values()].some(n=>n<4));tick++)for(const bot of s.robots){const id=R.botStep(s,bot,.1,canMove);if(bot.carry>0)picked.add(bot.id);if(id>=0)stocked.set(bot.id,(stocked.get(bot.id)||0)+1);}
const restored=R.loadState(R.serialize(s));
for(let a=0;a<30;a++){const r=s.robots[a];assert(picked.has(r.id),'pickup '+a);assert((stocked.get(r.id)||0)>=4,'four stocking placements '+a);const copy=restored.robots.find(b=>b.id===r.id);assert(copy&&copy.placed&&copy.homeAisle===r.homeAisle);console.log('PASS final polish robot '+(a+1)+'/30 repeated stocking and save restoration');}
assert.equal(restored.robots.length,30);assert.equal(restored.stocked,s.stocked);assert.equal(s.fill.reduce((a,b)=>a+b,0),s.stocked);assert.deepEqual(restored.fill,s.fill);assert.equal(restored.fill.length*4,144000);
