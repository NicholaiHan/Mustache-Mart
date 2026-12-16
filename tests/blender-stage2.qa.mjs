import assert from 'node:assert/strict';
import * as R from '../src/rules.mjs';
import {MEGA,BATHROOM as B} from '../src/mega-layout.mjs';
import {isBlocked,blockedEquipment} from '../src/collision.mjs';
import {FIXTURES} from '../src/mm-fixture-assets.mjs';
const bounds=parts=>[0,1,2].map(axis=>[Math.min(...parts.map(p=>p[1][axis]-p[2][axis]/2)),Math.max(...parts.map(p=>p[1][axis]+p[2][axis]/2))]);
const close=(a,b)=>assert(Math.abs(a-b)<.006,`${a} vs ${b}`);
const deck=bounds(FIXTURES.FixtureShelfDeck);for(const [i,v] of [2.64,.11,7.76].entries())close(deck[i][1]-deck[i][0],v);
const rail=bounds(FIXTURES.FixtureShelfRail);for(const [i,v] of [.09,.18,7.74].entries())close(rail[i][1]-rail[i][0],v);
const p=bounds(FIXTURES.FixturePallet);assert(p[0][0]>=-.501&&p[0][1]<=.501&&p[2][0]>=-.501&&p[2][1]<=.501);close(p[1][0],0);close(p[1][1],.282);
assert.equal(FIXTURES.FixturePallet.filter(x=>x[0].startsWith('Top deck slat')).length,7);
assert.equal(FIXTURES.FixtureShelfBracket.filter(x=>x[7]).length,1);
const s=R.newState();s.levels.robotReliability=4;s.levels.robotSpeed=4;
for(let a=0;a<30;a++){const bot=R.hireRobot(s,250,false);assert(bot);assert(R.moveRobotFromMike(s,bot.id,0,a));}
const picked=new Set(),stocked=new Map();
const canMove=(x,z,platformId,ladderId)=>!isBlocked(x,z,0,.34)&&!blockedEquipment(s,x,z,.34,{ignoreRobots:true,boardPlatformId:platformId,boardLadderId:ladderId});
for(let tick=0;tick<14000&&(stocked.size<30||[...stocked.values()].some(n=>n<2));tick++)for(const bot of s.robots){const id=R.botStep(s,bot,.1,canMove);if(bot.carry>0)picked.add(bot.id);if(id>=0)stocked.set(bot.id,(stocked.get(bot.id)||0)+1);}
for(let a=0;a<30;a++){const bot=s.robots[a];assert(picked.has(bot.id),'pickup '+a);assert((stocked.get(bot.id)||0)>=2,'two stockings '+a);const x=R.aisleX(a);assert(!isBlocked(x,MEGA.bayStart));assert(isBlocked(x+3.4,MEGA.bayStart));console.log('PASS Blender fixtures robot '+(a+1)+'/30 pickup and repeated stocking');}
const restored=R.loadState(R.serialize(s));assert.equal(restored.stocked,s.stocked);assert.equal(restored.fill.length,36000);assert.equal(restored.robots.length,30);
for(const c of R.WAREHOUSE_CRATE_SOURCES)assert(!isBlocked(c.x,c.z),'unchanged pickup positions');
