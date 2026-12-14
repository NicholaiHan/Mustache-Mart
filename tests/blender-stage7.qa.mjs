import assert from 'node:assert/strict';
import * as R from '../src/rules.mjs';
import {isBlocked,blockedEquipment} from '../src/collision.mjs';
import {CRAB_ASSETS} from '../src/mm-crab-assets.mjs';
const keys=Object.keys(CRAB_ASSETS),parts=Object.values(CRAB_ASSETS).flatMap(c=>c.parts);
assert.equal(keys.length,15);assert.equal(parts.length,109);
assert.equal(keys.filter(k=>k.startsWith('CrabLeg')).length,8);
assert.equal(keys.filter(k=>k.startsWith('CrabClaw')).length,2);
assert.equal(keys.filter(k=>k.startsWith('CrabFinger')).length,4);
assert.equal(parts.filter(p=>p[0]==='livingEye').length,2);
assert.equal(parts.filter(p=>p[0]==='pincerTooth').length,12);
for(const p of parts){assert(['ellipsoid','tube','carapace'].includes(p[1][0]));assert(/^[0-9A-F]{6}$/i.test(p[3]));assert(p[4]>=0&&p[4]<=1);}
const state=R.newState();state.levels.robotReliability=4;state.levels.robotSpeed=4;
for(let a=0;a<30;a++){const r=R.hireRobot(state,250,false);assert(r);assert(R.moveRobotFromMike(state,r.id,0,a));}
const picked=new Set(),stocked=new Set();
const canMove=(x,z,platformId,ladderId)=>!isBlocked(x,z,0,.34)&&!blockedEquipment(state,x,z,.34,{ignoreRobots:true,boardPlatformId:platformId,boardLadderId:ladderId});
for(let tick=0;tick<16000&&stocked.size<30;tick++)for(const bot of state.robots){const id=R.botStep(state,bot,.1,canMove);if(bot.carry>0)picked.add(bot.id);if(id>=0)stocked.add(bot.id);}
for(let a=0;a<30;a++){const r=state.robots[a];assert(picked.has(r.id)&&stocked.has(r.id),'stocking route '+a);
 const s=R.newState();s.crab.unlocked=true;s.crab.devOverride='on';const bay=20,x=R.aisleX(a),z=R.bayZ(bay);
 const victim=R.hireRobot(s,400,true);Object.assign(victim,{placed:true,floor:0,x,z,aisle:a});
 const cell=R.cellId(0,a,0,bay,0);s.fill[cell]=4;s.stocked=4;
 const event=R.performCrabSwing(s,0,a,bay,true);assert(event);assert.equal(event.fallen,4);assert(event.robots.includes(victim.id));assert(victim.wrecked&&victim.broken);assert.equal(s.stockPiles.filter(p=>p.crabDebris).reduce((n,p)=>n+p.count,0),4);
 const restored=R.loadState(R.serialize(s));assert.equal(restored.stocked,0);assert(restored.robots[0].wrecked);restored.levels.crabKing=1;assert.equal(R.performCrabSwing(restored,0,a,bay,true),null);const before=restored.crab.patrol[0].z;assert(R.moveTamedCrab(restored,0,-1,0,.1));assert(restored.crab.patrol[0].z>before);
 console.log('PASS organic crab robot '+(a+1)+'/30 stocking, raid, recovery save and tamed movement');}
assert.equal(R.loadState(R.serialize(state)).fill.length*4,144000);
