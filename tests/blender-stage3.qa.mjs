import assert from 'node:assert/strict';
import * as R from '../src/rules.mjs';
import {isBlocked,blockedEquipment} from '../src/collision.mjs';
import {PRODUCT_ASSETS} from '../src/mm-product-assets.mjs';
assert.equal(PRODUCT_ASSETS.length,5);assert.equal(new Set(PRODUCT_ASSETS.map(p=>p.brand)).size,5);
const expected=[[.185,.33],[.158,.665],[.17,.86],null,[.14,.51]];
for(let i=0;i<5;i++){const p=PRODUCT_ASSETS[i];assert(p.brand&&p.name&&p.amount);for(const k of ['hex','side','accent'])assert(/^[0-9A-F]{6}$/i.test(p[k]));if(i===3){assert.deepEqual(p.dimensions,[.4,.59,.24]);continue;}assert.equal(p.profile[0][1],0);assert.equal(Math.max(...p.profile.map(q=>q[0])),expected[i][0]);assert.equal(p.profile.at(-1)[1],expected[i][1]);assert(p.profile.every((q,j)=>q[0]>=0&&q[1]>=0&&(j===0||q[1]>=p.profile[j-1][1])));}
const s=R.newState();s.levels.robotReliability=4;s.levels.robotSpeed=4;
for(let a=0;a<30;a++){const r=R.hireRobot(s,250,false);assert(r);assert(R.moveRobotFromMike(s,r.id,0,a));}
const picked=new Set(),stocked=new Map();
const canMove=(x,z,platformId,ladderId)=>!isBlocked(x,z,0,.34)&&!blockedEquipment(s,x,z,.34,{ignoreRobots:true,boardPlatformId:platformId,boardLadderId:ladderId});
for(let tick=0;tick<16000&&(stocked.size<30||[...stocked.values()].some(n=>n<3));tick++)for(const bot of s.robots){const id=R.botStep(s,bot,.1,canMove);if(bot.carry>0)picked.add(bot.id);if(id>=0)stocked.set(bot.id,(stocked.get(bot.id)||0)+1);}
for(let a=0;a<30;a++){const r=s.robots[a];assert(picked.has(r.id),'robot collected stock '+a);assert((stocked.get(r.id)||0)>=3,'three stock placements '+a);assert(PRODUCT_ASSETS[a%5].brand);console.log('PASS Blender product robot '+(a+1)+'/30 repeated stock placements');}
assert.equal(s.fill.reduce((a,b)=>a+b,0),s.stocked);assert(s.fill.every(n=>Number.isInteger(n)&&n>=0&&n<=4));const restored=R.loadState(R.serialize(s));assert.equal(restored.stocked,s.stocked);assert.deepEqual(restored.fill,s.fill);assert.equal(restored.robots.length,30);assert.equal(R.TOTAL_ITEMS,144000);
