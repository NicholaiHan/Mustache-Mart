import assert from 'node:assert/strict';
import * as R from '../src/rules.mjs';
import {ladderTop,ladderHeight,ROBOT_BODY_EXTENSION} from '../src/ladder.mjs';
import {robotPathClear,walkRobotAround,ROBOT_CLEARANCE} from '../src/robot-traffic.mjs';
import {reservePickup,queueRank,queueWaitingPoint} from '../src/robot-pickup-queue.mjs';
import {isBlocked,blockedEquipment} from '../src/collision.mjs';
const near=(a,b)=>Math.abs(a-b)<.001;
assert.deepEqual([0,1,2,3].map(ladderTop),[4.75,6.55,8.4,10.25]);
for(let a=0;a<30;a++){
 const s=R.newState(),bay=1+3*a,x=R.aisleX(a),z=R.bayZ(bay);
 const ids=[0,1,2,3].map(t=>R.cellId(0,a,0,bay,t));
 const r=R.hireRobot(s,250,true);assert(r);Object.assign(r,{x,z,aisle:a,homeAisle:a,phase:'shelf',carry:8,target:ids[1],breakAt:Infinity});
 assert(R.robotCanReach(s,r,ids[0])&&R.robotCanReach(s,r,ids[1]));
 s.levels.robotLift=1;
 assert(!R.robotCanReach(s,r,ids[2])&&!R.robotCanReach(s,r,ids[3]),'upgrade alone never reaches upper shelves');
 for(let i=0;i<40&&s.fill[ids[1]]===0;i++){R.botStep(s,r,.1);assert((r.liftY||0)===0);assert((r.bodyLift||0)<=ROBOT_BODY_EXTENSION);}
 assert.equal(s.fill[ids[1]],1,'body extension reaches second shelf');
 s.money=100000;assert(R.purchase(s,'ladder'));const ladder=R.deployLadder(s,0,a,bay);assert(ladder);
 assert(R.robotCanReach(s,r,ids[2]));assert(!R.robotCanReach(s,r,ids[3]));
 for(let level=1;level<=3;level++){assert(R.purchase(s,'ladderPlus'));assert.equal(s.levels.ladderPlus,level);assert.equal(ladderHeight(ladderTop(level),1,.3,level),ladderTop(level));assert.equal(R.robotCanReach(s,r,ids[3]),level===3);}
 assert(!R.purchase(s,'ladderPlus'));
 Object.assign(r,{x,z,phase:'shelf',carry:8,target:ids[3],liftY:0,bodyLift:0,acc:0});
 for(let i=0;i<100&&s.fill[ids[3]]===0;i++){R.botStep(s,r,.1);assert(r.bodyLift<=ROBOT_BODY_EXTENSION);assert(r.liftY<=10.25);}
 assert.equal(s.fill[ids[3]],1,'extended stepstool can stock top shelf');assert(near(r.liftY,10.25));
 s.ladders=[];assert(!R.robotCanReach(s,r,ids[3]));
 s.platforms=[{id:9,floor:0,aisle:a,x,z,liftHeight:3.5,mounted:false}];
 assert(R.robotCanReach(s,r,ids[2]));assert(!R.robotCanReach(s,r,ids[3]));s.platforms[0].liftHeight=9.5;
 assert(R.robotCanReach(s,r,ids[3]));
 Object.assign(r,{x,z,phase:'shelf',carry:8,target:ids[3],liftY:0,bodyLift:0,acc:0});
 for(let i=0;i<100&&s.fill[ids[3]]<2;i++){R.botStep(s,r,.1);assert(r.bodyLift<=ROBOT_BODY_EXTENSION);}
 assert.equal(s.fill[ids[3]],2,'raised platform can stock top shelf');
 s.platforms[0].mounted=true;assert(!R.robotCanReach(s,r,ids[3]));
 const old=JSON.parse(R.serialize(s));delete old.robotAccessRevision;old.levels.ladderPlus=1;
 assert.equal(R.loadState(JSON.stringify(old)).levels.ladderPlus,3);
 const modern=JSON.parse(R.serialize(s));modern.levels.ladderPlus=1;assert.equal(R.loadState(JSON.stringify(modern)).levels.ladderPlus,1);
 const traffic=R.newState(),p=R.hireRobot(traffic,250,true),q=R.hireRobot(traffic,250,true);
 Object.assign(p,{x,z,aisle:a});Object.assign(q,{x,z:z+.8,aisle:a});
 assert(robotPathClear(traffic,p,x,z+2.2),'other robot is nonblocking');
 assert(!robotPathClear(traffic,p,x+3.5,z),'shelves remain solid');
 assert(!robotPathClear(traffic,p,x,z+2.2,(xx,zz)=>zz<z+.5),'solid equipment still blocks');
 assert(walkRobotAround(traffic,p,x,z+2.2,.7,4));assert(p.z>q.z);
 assert(blockedEquipment(traffic,q.x,q.z,.34));assert(!blockedEquipment(traffic,q.x,q.z,.34,{ignoreRobots:true}));
 const queued=R.newState(),source={type:'dock',x:R.DOCK.x,z:R.REAR_CROSSWALK,aisle:-1};const robots=[];
 for(let n=0;n<6;n++){const bot=R.hireRobot(queued,250,true);Object.assign(bot,{x:source.x,z:source.z,phase:'supply',carry:0,breakAt:Infinity});reservePickup(queued,bot,source);robots.push(bot);}
 const arrivals=[];
 const canMove=(xx,zz)=>!isBlocked(xx,zz,0,.34)&&!blockedEquipment(queued,xx,zz,.34,{ignoreRobots:true});
 for(let i=0;i<400&&arrivals.length<6;i++)for(const bot of robots.slice().reverse())if(bot.phase==='supply'){
  R.botStep(queued,bot,.1,canMove);
  if(bot.phase==='shelf'){assert.equal(bot.carry,8);arrivals.push(bot.id);}
 }
 assert.deepEqual(arrivals,robots.map(b=>b.id),'all six workers receive supply in ticket order');
 console.log('PASS V4 robot access and FIFO scenario '+(a+1)+'/30');
}

// Actual spawn-to-pickup-to-stock travel with the same solid collision callback as the game.
for(const aisles of [[0,0,0,0,0,0,0,0],[0,1,2,3,4,5,6,7],[27,28,29]]){
 const s=R.newState();s.levels.robotReliability=4;s.levels.robotSpeed=4;
 for(const a of aisles){const bot=R.hireRobot(s,250,false);assert(R.moveRobotFromMike(s,bot.id,0,a));}
 const ids=new Set(),picked=new Set();const canMove=(x,z,platformId,ladderId)=>!isBlocked(x,z,0,.34)&&!blockedEquipment(s,x,z,.34,{ignoreRobots:true,boardPlatformId:platformId,boardLadderId:ladderId});
 for(let i=0;i<5000&&ids.size<s.robots.length;i++)for(const bot of s.robots){const id=R.botStep(s,bot,.1,canMove);if(bot.carry>0)picked.add(bot.id);if(id>=0)ids.add(bot.id);}
 assert.equal(picked.size,aisles.length);assert.equal(ids.size,aisles.length);
 console.log('PASS spawned robot route group '+aisles.join(','));
}
