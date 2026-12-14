import assert from 'node:assert/strict';
import * as R from '../src/rules.mjs';
import {MEGA,EXPRESS_STATIONS,BATHROOM as B} from '../src/mega-layout.mjs';
import {isBlocked,blockedEquipment,moveWithCollisions} from '../src/collision.mjs';
import {ARCHITECTURE} from '../src/mm-architecture-assets.mjs';
assert.equal(Object.keys(ARCHITECTURE).length,7);
for(const [name,parts] of Object.entries(ARCHITECTURE))for(const [label,p,d,c,r,m,e,b] of parts){assert(p.every(Number.isFinite));assert(d.every(n=>Number.isFinite(n)&&n>0));assert(b>=0&&b<Math.min(...d)/2);assert(/^[0-9A-F]{6}$/i.test(c));}
const s=R.newState();s.levels.robotReliability=4;s.levels.robotSpeed=4;
for(let a=0;a<30;a++){const bot=R.hireRobot(s,250,false);assert(bot);assert(R.moveRobotFromMike(s,bot.id,0,a));}
const picked=new Set(),stocked=new Set();
const canMove=(x,z,platformId,ladderId)=>!isBlocked(x,z,0,.34)&&!blockedEquipment(s,x,z,.34,{ignoreRobots:true,boardPlatformId:platformId,boardLadderId:ladderId});
for(let tick=0;tick<10000&&stocked.size<30;tick++)for(const bot of s.robots){const id=R.botStep(s,bot,.1,canMove);if(bot.carry>0)picked.add(bot.id);if(id>=0)stocked.add(bot.id);}
for(let a=0;a<30;a++){const bot=s.robots[a];assert(picked.has(bot.id),'robot '+a+' picked up stock');assert(stocked.has(bot.id),'robot '+a+' reached shelf and stocked');const x=R.aisleX(a);assert(!isBlocked(x,13));assert(!isBlocked(x,MEGA.back-8));const station=EXPRESS_STATIONS[a%6];assert(!isBlocked(station.x,station.arrivalZ));console.log('PASS Blender environment robot '+(a+1)+'/30 pickup-to-stock route');}
const state=R.loadState(R.serialize(s));assert.equal(state.fill.length,36000);assert.equal(state.robots.length,30);assert.equal(state.stocked,s.stocked);assert(!R.purchase(state,'fastTravel'));state.money=1500;assert(R.purchase(state,'fastTravel'));assert(blockedEquipment(state,B.doorX,B.front));state.bathroomOpen=true;assert(!blockedEquipment(state,B.doorX,B.front));console.log('PASS 30 simultaneous active robots and save/collision/travel gates');
