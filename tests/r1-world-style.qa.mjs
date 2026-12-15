import assert from 'node:assert/strict';
import {inflateSync} from 'node:zlib';
import packed from '../src/mm-r1-world-data.mjs';
import {R1_BASE64,R1_GLTF_SHA256} from '../src/mm-r1-asset.mjs';
import {createHash} from 'node:crypto';
import * as R from '../src/rules.mjs';
import {isBlocked,blockedEquipment} from '../src/collision.mjs';
import {BATHROOM,EXPRESS_STATIONS} from '../src/mega-layout.mjs';
const kit=JSON.parse(inflateSync(Buffer.from(packed,'base64')).toString());
assert.equal(createHash('sha256').update(inflateSync(Buffer.from(R1_BASE64,'base64'))).digest('hex'),R1_GLTF_SHA256);
for(const source of [kit.near,kit.far]){
 assert(source.v.length===source.n.length&&source.v.length===source.uv.length);
 assert(source.v.every(p=>p.every(Number.isFinite)));assert(source.n.every(p=>Math.abs(Math.hypot(...p)-1)<.00001));
 assert(source.f.every(f=>f.length===3&&f.every(i=>i>=0&&i<source.v.length)));
}
assert(kit.mustache.v.length>100&&kit.mustache.f.length>100);
assert(kit.mustache.v.every(p=>p.every(Number.isFinite)&&p[1]>1.46&&p[1]<1.57&&p[2]<-.34));
assert.equal(kit.mike.length,4);
const s=R.newState();s.levels.robotReliability=4;s.levels.robotSpeed=4;
for(let a=0;a<30;a++){const bot=R.hireRobot(s,250,false);assert(bot);assert(R.moveRobotFromMike(s,bot.id,0,a));}
const picked=new Set(),stocked=new Map();
const canMove=(x,z,platformId,ladderId)=>!isBlocked(x,z,0,.34)&&!blockedEquipment(s,x,z,.34,{ignoreRobots:true,boardPlatformId:platformId,boardLadderId:ladderId});
for(let tick=0;tick<20000&&(stocked.size<30||[...stocked.values()].some(n=>n<4));tick++)for(const bot of s.robots){const id=R.botStep(s,bot,.1,canMove);if(bot.carry>0)picked.add(bot.id);if(id>=0)stocked.set(bot.id,(stocked.get(bot.id)||0)+1);}
for(let a=0;a<30;a++){const bot=s.robots[a];assert(picked.has(bot.id));assert((stocked.get(bot.id)||0)>=4);assert(!isBlocked(R.aisleX(a),13));const station=EXPRESS_STATIONS[a%6];assert(!isBlocked(station.x,station.arrivalZ));assert((bot.bodyLift||0)<=1);console.log('PASS combined R1 world robot '+(a+1)+'/30 repeated stocking and travel clearance');}
const restored=R.loadState(R.serialize(s));assert.equal(restored.robots.length,30);assert.deepEqual(restored.fill,s.fill);assert.equal(restored.fill.length*4,144000);assert.equal(restored.stocked,s.stocked);
s.bathroomOpen=false;assert(blockedEquipment(s,BATHROOM.doorX,BATHROOM.front));s.bathroomOpen=true;assert(!blockedEquipment(s,BATHROOM.doorX,BATHROOM.front));
console.log('PASS combined R1 kit geometry, exact approved stocker export, 30 active routes, original inventory and door collision');
