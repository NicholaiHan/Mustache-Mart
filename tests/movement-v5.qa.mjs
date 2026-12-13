import assert from 'node:assert/strict';
import * as R from '../src/rules.mjs';
import {MEGA,EXPRESS_STATIONS} from '../src/mega-layout.mjs';
import {isBlocked,blockedEquipment,moveWithCollisions} from '../src/collision.mjs';
import {robotPathClear,walkRobotAround,recoverRobotProgress} from '../src/robot-traffic.mjs';
import {reservePickup,queueRank} from '../src/robot-pickup-queue.mjs';
import {ladderTop,stackedLadderTop,ladderHeight,canStockFromHeight} from '../src/ladder.mjs';
import {DEFAULT_BINDINGS,bindKey,canonicalKey,writeSlot,listSlots,readBindings,BINDINGS_KEY} from '../src/session-menu.mjs';
const near=(x,y,e=.001)=>Math.abs(x-y)<e;
const storage=()=>{const m=new Map();return {get length(){return m.size;},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v))};};
for(let a=0;a<30;a++){
 const x=R.aisleX(a),z=R.bayZ(5+a*3),s=R.newState();s.money=10000000;s.levels.robotReliability=4;
 const canMove=(px,pz,platformId,ladderId)=>!isBlocked(px,pz,0,.34)&&!blockedEquipment(s,px,pz,.34,{ignoreRobots:true,boardPlatformId:platformId,boardLadderId:ladderId});
 assert(near(R.walkSpeed(s),5.775),'preserve base speed');
 const wall=moveWithCollisions(x,z,6,0);assert(wall.x<x+2.56,'shelves block player at speed');
 assert(!robotPathClear(s,{x,z,floor:0,id:1},x+4,z,canMove),'robot cannot cross rack');
 // Place a full conveyor and an attached claw on the right side of the aisle.
 const b=R.placeFreeBelt(s,0,x+(a===29?-1.15:1.15),z,0);assert(b,'valid snapped fixture inside last aisle');b.items=3;
 s.clawInventory.push({paid:450});const claw=R.deployFreeClaw(s,b.id);assert(claw);
 assert(blockedEquipment(s,b.x,b.z,.34,{ignoreRobots:true}));
 const robot=R.hireRobot(s,250,true);assert(robot);Object.assign(robot,{x,z:z+4.5,aisle:a,homeAisle:a,phase:'supply',carry:0,breakAt:Infinity});
 reservePickup(s,robot,{type:'freeBelt',id:b.id,x:b.x,z:b.z,aisle:a});
 for(let tick=0;tick<300&&robot.phase==='supply';tick++)R.botStep(s,robot,.1,canMove);
 assert.equal(robot.phase,'shelf','worker collects at edge of belt rather than stalling inside it');assert.equal(robot.carry,1);assert.equal(b.items,2);
 // The same belt remains usable after the claw is sold.
 assert.equal(R.sellClaw(s,claw.id),225);assert(s.freeBelts.some(q=>q.id===b.id));s.clawInventory.push({paid:450});const replaced=R.deployFreeClaw(s,b.id);assert(replaced);assert.equal(replaced.x,claw.x);assert.equal(replaced.z,claw.z);
 // A worker must navigate around a narrow blocking object, not just teleport.
 const detour={id:98,x,z:z-4,aisle:a,floor:0};const clear=(px,pz)=>!isBlocked(px,pz,0,.34)&&!(Math.abs(px-x)<.72&&Math.abs(pz-(z-1))<.82);
 for(let tick=0;tick<180&&detour.z<z+1.8;tick++){walkRobotAround(s,detour,x,z+2,.1,3.4,clear);assert(clear(detour.x,detour.z),'detour stays outside obstacle');}
 assert(detour.z>=z+1.8,'local path around obstruction succeeds');
 // A standing worker trapped at a conveyor has a recovery after ten seconds.
 const trapped={id:99,x,z:z-4,aisle:a};const goal={x,z:z+4};
 for(let n=0;n<99;n++)assert(!recoverRobotProgress(trapped,goal,.1,canMove),'no early recovery');
 let recovered=false;for(let n=0;n<4;n++)if(recoverRobotProgress(trapped,goal,.1,canMove))recovered=true;
 assert(recovered&&canMove(trapped.x,trapped.z),'recovery chooses valid clear position');
 // A second worker in a pickup queue is allowed to wait indefinitely.
 const q=R.hireRobot(s,250,true);Object.assign(q,{x,z,aisle:a,phase:'supply',carry:0,breakAt:Infinity});
 const source={type:'dock',x:R.DOCK.x,z:R.REAR_CROSSWALK,aisle:-1};Object.assign(robot,{phase:'supply',source:null});reservePickup(s,robot,source);reservePickup(s,q,source);
 for(let n=0;n<120;n++)R.botStep(s,q,.1,()=>false);
 assert.equal(queueRank(s,q),1);assert.equal(q.navRecoveries||0,0,'queued robots are not teleported');
 // All floor boxes remain pass-through, including the receiving pallets.
 for(const c of R.WAREHOUSE_CRATE_SOURCES)assert(!isBlocked(c.x,c.z,0));
 s.stockPiles.push({floor:0,aisle:a,x,z:z-8,count:12});assert(!isBlocked(x,z-8,0)&&!blockedEquipment(s,x,z-8,.34,{ignoreRobots:true}));
 const passage=moveWithCollisions(x,z-9,0,2,0,(px,pz)=>blockedEquipment(s,px,pz,.34,{ignoreRobots:true}));assert(near(passage.z,z-7),'player walks through floor boxes');
 // Normal licensed driving is camera-relative, normalized, and collision swept.
 s.pallet={floor:0,x,z:z-14,load:0,driving:true,yaw:0};assert(R.purchase(s,'palletLicense'));const speeds=[4.2,5.25,6.3,8.4,12.6];
 for(let level=0;level<5;level++){if(level)assert(R.purchase(s,'palletSpeed'));assert(near(R.palletSpeed(s),speeds[level]));s.pallet.x=x;s.pallet.z=z-14;const before=s.pallet.z;R.drivePallet(s,1,0,.1,canMove,Math.PI);assert(near(s.pallet.z-before,speeds[level]*.1));s.pallet.x=x;s.pallet.z=z-14;R.drivePallet(s,0,1,.1,canMove,0);assert(near((s.pallet.x-x)*R.MAP_WIDTH_MULTIPLIER,speeds[level]*.1));}
 // Pair two real purchases, persist them, reject a third, and sell both.
 assert(R.purchase(s,'ladder'));assert(R.purchase(s,'ladderUnit'));assert(R.purchase(s,'ladderUnit'));const l=R.deployLadder(s,0,a,5+a*3);assert(l);
 assert(R.stackLadder(s,l.id));assert(!R.stackLadder(s,l.id));assert.equal(s.ladderInventory.length,1);
 assert.equal(stackedLadderTop(0,l.stack),10.25);assert(canStockFromHeight(2,ladderHeight(4.75,1,.3,0,true)));
 const restored=R.loadState(R.serialize(s));const rl=restored.ladders.find(o=>o.id===l.id);assert(rl?.stack);
 assert.equal(R.sellLadder(restored,l.id),Math.floor(l.paid/2)+Math.floor(l.stack.paid/2));assert(!restored.ladders.some(o=>o.id===l.id));assert.equal(restored.levels.ladder,0);assert.equal(restored.levels.ladderUnit,1);
 // Saved-shift files do not overwrite one another and remapped keys swap.
 const local=storage();assert(writeSlot(local,'first',R.serialize(s)));assert(writeSlot(local,'second',R.serialize(restored)));assert.equal(listSlots(local).length,2);
 const remap=bindKey(DEFAULT_BINDINGS,'KeyW','KeyE');assert.equal(canonicalKey(remap,'KeyE'),'KeyW');assert.equal(canonicalKey(remap,'KeyW'),'KeyE');local.setItem(BINDINGS_KEY,JSON.stringify(remap));assert.deepEqual(readBindings(local),remap);
 for(const e of EXPRESS_STATIONS){assert(!isBlocked(e.x,e.arrivalZ,0),'travel entry clear');const sign=e.angle===0?1:-1;assert(isBlocked(e.x+2.05,e.z+sign*1.25,0),'alcove side solid');assert(!isBlocked(e.x,e.z+sign*2.88,0),'alcove opening clear');}
 console.log('PASS V5 collision and movement scenario '+(a+1)+'/30');
}
