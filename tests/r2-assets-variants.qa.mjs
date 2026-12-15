import assert from 'node:assert/strict';
import {inflateSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {R2_PACKED,R2_BYTES,R2_SHA256,R2_JACK_PACKED,R2_JACK_BYTES,R2_JACK_SHA256,parseR2} from '../src/mm-r2-asset.mjs';
import * as R from '../src/rules.mjs';
import {isBlocked,blockedEquipment} from '../src/collision.mjs';
function decode(packed,bytes,hash){
 const b=inflateSync(Buffer.from(packed,'base64'));assert.equal(b.length,bytes);assert.equal(createHash('sha256').update(b).digest('hex'),hash);
 return parseR2(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),bytes);
}
const kit=decode(R2_PACKED,R2_BYTES,R2_SHA256),patch=decode(R2_JACK_PACKED,R2_JACK_BYTES,R2_JACK_SHA256);
kit.assets.PalletJack=patch.assets.PalletJack;
assert.equal(Object.keys(kit.assets).length,16);
for(const [name,batches] of Object.entries(kit.assets)){
 assert(batches.length>0);let tris=0;
 for(const b of batches){
  assert(b.pos.every(Number.isFinite)&&b.norm.every(Number.isFinite));assert.equal(b.pos.length,b.norm.length);
  for(let i=0;i<b.norm.length;i+=3)assert(Math.abs(Math.hypot(b.norm[i],b.norm[i+1],b.norm[i+2])-1)<.00001);
  tris+=b.idx.length/3;
 }
 assert(tris>100);console.log('PASS evaluated Blender asset '+name+' '+tris+' triangles');
}
function bounds(name){const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(const b of kit.assets[name])for(let i=0;i<b.pos.length;i++){let j=i%3;lo[j]=Math.min(lo[j],b.pos[i]);hi[j]=Math.max(hi[j],b.pos[i]);}return hi.map((v,i)=>v-lo[i]);}
for(const [name,expected] of [['ShelfDeck',[2.64,.11,7.76]],['ShelfRail',[.09,.18,7.74]],['ShelfPost',[.15,1,.18]]])assert(bounds(name).every((n,i)=>Math.abs(n-expected[i])<.001));
assert.equal(R.GOLD_ROBOT_CHANCE,1/4000);
let gold=0;for(let i=0;i<4000;i++)if(R.rollRobotVariant(()=>i/4000)==='gold')gold++;
assert.equal(gold,1);assert.equal(R.rollRobotVariant(()=>1/4000),'orange');
for(let i=0;i<R.NORMAL_ROBOT_VARIANTS.length;i++){let calls=0;assert.equal(R.rollRobotVariant(()=>calls++===0?.5:(i+.5)/9),R.NORMAL_ROBOT_VARIANTS[i]);}
const state=R.newState(),r=R.hireRobot(state,250,false,()=>0);assert.equal(r.variant,'gold');state.levels.robot=1;
const restored=R.loadState(R.serialize(state));assert.equal(restored.robots[0].variant,'gold');assert.equal(R.robotProfitMultiplier(restored.robots[0]),2);
const old=JSON.parse(R.serialize(state));delete old.robots[0].variant;assert.equal(R.loadState(JSON.stringify(old)).robots[0].variant,'orange');
const id=R.cellId(0,0,0,0,0);state.levels.robotBonus=3;state.levels.robotCommission=2;
const before=state.money,expected=R.earnings(state,id,true);assert.equal(R.place(state,id,true,r),2*expected);assert.equal(state.money-before,2*expected);
assert.equal(R.place(state,id,true,{variant:'blue'}),expected);
assert.equal(R.place(state,id,false,r),R.earnings(state,id,false));
function realBotIncome(variant){
 const s=R.newState();s.levels.robotReliability=4;s.levels.robotSpeed=4;s.levels.robotBonus=2;
 const bot=R.hireRobot(s,250,false,()=>.5);bot.variant=variant;assert(R.moveRobotFromMike(s,bot.id,0,0));
 const move=(x,z,platformId,ladderId)=>!isBlocked(x,z,0,.34)&&!blockedEquipment(s,x,z,.34,{ignoreRobots:true,boardPlatformId:platformId,boardLadderId:ladderId});
 for(let i=0;i<20000;i++){const before=s.money,id=R.botStep(s,bot,.1,move);if(id>=0){assert.equal(s.money-before,R.earnings(s,id,true)*(variant==='gold'?2:1));return s.money-before;}}
 throw Error('Robot did not complete a real route');
}
assert.equal(realBotIncome('gold'),2*realBotIncome('orange'));
console.log('PASS exact 1/4000 odds, all nine normal variants, persisted gold, legacy save migration, player income unchanged and actual gold robot double stocking payout');
