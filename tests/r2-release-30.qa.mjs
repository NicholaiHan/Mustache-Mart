import assert from 'node:assert/strict';
import * as R from '../src/rules.mjs';
import {isBlocked,blockedEquipment,moveWithCollisions} from '../src/collision.mjs';
import {EXPRESS_STATIONS,BATHROOM as B,canToggleBathroomDoor,appendGraffiti,fastTravelUnlocked} from '../src/mega-layout.mjs';
import {runRoutingQA} from './mega-routing.qa.mjs';
assert.equal(R.FLOORS,1);assert.equal(R.TOTAL_ITEMS,144000);
let completed=0,placements=0;
for(let run=0;run<30;run++){
 const s=R.newState();s.money=100000000;
 assert.equal(s.stocked,0);assert.equal(R.canOpenStore(s),false);
 const id=R.cellId(0,run,0,run%R.BAYS,0),before=s.money;
 const manual=R.place(s,id,false);assert(manual>0);assert.equal(s.pending,manual);
 assert.equal(R.payOut(s),manual);assert.equal(s.money,before+manual);
 for(const upgrade of ['capacity','speed','ladder','ladderPlus','fastTravel','autoPay'])assert(R.purchase(s,upgrade),'purchase '+upgrade);
 assert(fastTravelUnlocked(s));
 for(const station of EXPRESS_STATIONS)assert(!isBlocked(station.x,station.arrivalZ,0),'travel arrival '+station.id);
 s.levels.robotReliability=4;s.levels.robotSpeed=4;
 const variant=run%10===0?'gold':'orange';
 const bot=R.hireRobot(s,250,false,()=>variant==='gold'?0:.5);bot.variant=variant;assert(R.moveRobotFromMike(s,bot.id,0,run));
 const canMove=(x,z,platformId,ladderId)=>!isBlocked(x,z,0,.34)&&!blockedEquipment(s,x,z,.34,{ignoreRobots:true,boardPlatformId:platformId,boardLadderId:ladderId});
 let stocked=0,picked=false;
 for(let tick=0;tick<20000&&stocked<4;tick++){
  const prior=s.money,cell=R.botStep(s,bot,.1,canMove);if(bot.carry>0)picked=true;
  if(cell>=0){stocked++;assert.equal(s.money-prior,R.earnings(s,cell,true)*(variant==='gold'?2:1));}
 }
 assert(picked&&stocked>=4,'real robot route '+run);
 s.bathroomOpen=false;assert(blockedEquipment(s,B.doorX,B.front));s.bathroomOpen=true;assert(!blockedEquipment(s,B.doorX,B.front));
 assert(appendGraffiti(s,[.2,.3,.4,.5]));
 const moved=moveWithCollisions(R.aisleX(run),20,8,0);assert(!isBlocked(moved.x,moved.z));
 const checkpoint=R.loadState(R.serialize(s));assert.equal(checkpoint.robots[0].variant,variant);assert.deepEqual(checkpoint.graffiti,s.graffiti);assert.equal(checkpoint.stocked,s.stocked);assert.equal(checkpoint.money,s.money);assert(fastTravelUnlocked(checkpoint));
 const shift=(run*479)%R.TOTAL_CELLS;
 for(let i=0;i<R.TOTAL_CELLS;i++){const cell=(i+shift)%R.TOTAL_CELLS;while(s.fill[cell]<R.SLOTS)assert(R.place(s,cell,true)>0);}
 assert.equal(s.stocked,144000);assert.equal(R.remaining(s),0);assert(R.canOpenStore(s));
 const restored=R.loadState(R.serialize(s));assert.equal(restored.stocked,144000);assert.deepEqual(restored.fill,s.fill);assert.equal(restored.money,s.money);assert(R.canOpenStore(restored));assert.equal(restored.robots[0].variant,variant);
 completed++;placements+=s.stocked;console.log('PASS R2 full-store simulation '+completed+'/30: 144000 items, actual robot route, earnings, upgrades, travel, bathroom, save and ending gate');
}
assert.equal(completed,30);assert.equal(placements,4320000);runRoutingQA();
console.log('PASS 30 independent accelerated full-store runs / 4,320,000 stocked positions, plus 30 conveyor migration and routing cases');
