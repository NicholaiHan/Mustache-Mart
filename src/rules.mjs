import {walkRobotAround,rescueStackedRobot,normalizeRobotSpawns,robotBlocker,robotWalkable,recoverRobotProgress} from './robot-traffic.mjs';
import {ladderTop,ROBOT_BODY_EXTENSION,stackedLadderTop} from './ladder.mjs';
import {ROBOT_SPAWN_PITCH,ACTIVE_QUEUE_SLOTS,queueRank,queueWaitingPoint,pickupAvailable,reservePickup,releasePickup,canCollectPickup} from './robot-pickup-queue.mjs';
import {MEGA,REAR_SHIFT,REAR_WALK,LAST_BAY,crabEligible,shelfModule ,cleanGraffiti,normalizeStallDoors} from './mega-layout.mjs';
// Pure rules for Mustache Mart. No rendering, network, or OS dependencies.
export const FLOORS=MEGA.floors, AISLES=MEGA.aisles, BAYS=MEGA.bays, TIERS=MEGA.tiers, SLOTS=MEGA.slots;
export const CELLS_PER_FLOOR=AISLES*2*BAYS*TIERS, TOTAL_CELLS=FLOORS*CELLS_PER_FLOOR, TOTAL_ITEMS=TOTAL_CELLS*SLOTS;
export const CENTS=[1,1,2,3], SAVE_KEY='mustacheMartMegaV5Expanded';
export const BELT_CAPACITY=3, BELT_MOVE_SECONDS=.85, CLAW_PICK_SECONDS=1.45;
export const CRAB_UNLOCK_ITEMS=MEGA.crabUnlockItems, CRAB_UNLOCK_FLOORS=7, CRAB_ATTACK_SECONDS=20*60;
export const COIN_FLIP_FIRST_STAKE=300000; // $3,000 in stored cents
// Render-only widening. Logical aisle coordinates and all saved items remain
// unchanged. Drawing the entire showroom on a centered, wider X-axis avoids
// invalidating legacy robots, conveyors, tools, or historical saves.
export const MAP_WIDTH_MULTIPLIER=1.60, MAP_WIDTH_CENTER=(MEGA.left+MEGA.right)/2;
export const toWideX=x=>MAP_WIDTH_CENTER+(x-MAP_WIDTH_CENTER)*MAP_WIDTH_MULTIPLIER;
export const fromWideX=x=>MAP_WIDTH_CENTER+(x-MAP_WIDTH_CENTER)/MAP_WIDTH_MULTIPLIER;
export const aisleX=a=>8+a*10, bayZ=b=>13+b*2.65;
// The entire Supply Portal and its real pickup counter share one location.
// Align it with the left-wall gantry so the roof, counter and floor sign never drift apart.
export const DOCK={x:-1.8,z:96+REAR_SHIFT};
// Visible, inexhaustible boxed-pallet inventory shared by every floor and supply mechanism.
// Shared compact receiving layout just to the RIGHT of the left-wall portal.
// The player pickup counter remains separate and accessible. All stock sources,
// collision boxes, robot routes and pallet loads read these same positions.
export const WAREHOUSE_STORAGE_LAYOUT=Object.freeze({
 decoration:Object.freeze([-3.6,-1.8,0].map(x=>Object.freeze({x,z:99.1+REAR_SHIFT})))
});
export const WAREHOUSE_CRATE_SOURCES=Object.freeze([{x:-5.2,z:98.3+REAR_SHIFT},{x:1.6,z:98.3+REAR_SHIFT}].map((c,i)=>Object.freeze({...c,id:i+1})));
// Box pallets sit directly beside, not BEHIND, the portal's right-hand upright.
// Front faces are near the portal, with a clear aisle-sized passage between stacks.
// Source points are shared by 3D geometry, collisions, robots, claws and pallet jack.
export function nearestWarehouseCrate(x,z,range=2.75){
 let closest=null,best=range;
 for(const crate of WAREHOUSE_CRATE_SOURCES){const d=Math.hypot(x-crate.x,z-crate.z);if(d<best){closest=crate;best=d;}}
 return closest;
}
export const floorLabel=f=>'SUPERSTORE';
export const centsText=c=>'$'+(Math.max(0,Math.floor(c))/100).toFixed(2);
export const UPGRADES=[
 {id:'fastTravel',name:'Fast Travel Pass',detail:'Unlock Mike, Inventory and 210 numbered aisle destinations. Carry products or a loaded pallet jack with you. Press E or R at a station to choose a destination.',base:1500,factor:1,max:1},
{id:'capacity',name:'Double Grip',detail:'Carry one more product per trip (starts at one).',base:8,factor:1.22,max:18},
{id:'speed',name:'Comfy Sneakers',detail:'Walk faster through the giant store.',base:12,factor:1.36,max:16},
{id:'jump',name:'Spring-Loaded Shoes',detail:'Unlock Space to reach the second, 1-cent rack.',base:32,factor:1,max:1},
{id:'ladder',name:'Portable Step Ladder',detail:'Deploy with L to reach 2-cent high racks.',base:45,factor:1,max:1},
{id:'ladderPlus',name:'Stepstool Extension',detail:'Three extensions raise every placed stepstool: 6.55m, 8.40m, then 10.25m. Level 3 lets robots reach the top shelf.',base:175,factor:1.55,max:3},
{id:'ladderUnit',name:'Additional Portable Ladder',detail:'One more climbable ladder to install on any aisle; sell back for half its cost.',base:65,factor:1.2,max:24},
{id:'cart',name:'Motorized Platform Ladder',detail:'Buy up to 10 separate player-operated lifting platforms. Ride the nearest one with F; none stock shelves automatically.',base:140,factor:1.55,max:10},
{id:'cartSpeed',name:'Platform Drive Motor',detail:'Improve your motorized ladder platform driving speed.',base:110,factor:1.65,max:10},
{id:'palletLicense',name:'Pellet License',detail:'Use mouse-look and normal WASD strafing to drive the pallet jack instead of steering with A/D.',base:125,factor:1,max:1},
{id:'palletSpeed',name:'Pallet Jack Speed',detail:'Four speed levels: +25%, +50%, +100%, +200% above original jack speed.',base:180,factor:2.1,max:4},
{id:'palletCapacity',name:'Pallet Jack Capacity',detail:'Increase carrying from 1/20 aisle through 1/16, 1/8, 1/4, 1/2, up to ONE whole aisle. Expensive logistics investment.',base:10000,factor:5,max:5},
{id:'itemClaw',name:'Automated Item Claw',detail:'One placeable claw picks from the nearest stocked inventory source and feeds a connected conveyor. Use K to deploy.',base:450,factor:1.35,max:40},
{id:'robot',name:'Mustache Stocker Bot',detail:'Spawns immediately into the first unoccupied aisle on your working floor; if all aisles have bots, joins the nearest least-crowded aisle. Move robots from Mike’s management pad. Intact bots sell for 50%; crab wrecks for 25%.',base:250,factor:1.38,max:AISLES},
{id:'giantRobot',name:'Giant R1 Stocker',detail:'Five giant stockers maximum. Drive a loaded pallet jack up to the robot and press U yourself. Empty robots wait for delivery. Base: place a batch of 50 after each 5-second cycle.',base:10000000,factor:2,max:5},
{id:'giantStorage',name:'Giant Robot Storage',detail:'Base: one current pallet-jack load. Upgrades: 2, 4, then 8 loads. Deliver each load manually; no automatic refill.',base:2500000,factor:3,max:3,requires:{giantRobot:1}},
{id:'giantPlacement',name:'Giant Robot Placement Speed',detail:'Timed batches: 50 after 5 seconds; rank 1: 100 after 7 seconds; rank 2: 200 after 10 seconds. Applies to all giant robots.',base:5000000,factor:3,max:2,requires:{giantRobot:1}},
{id:'robotLift',name:'Motorized Robot Ladder',detail:'Allows robots to use a deployed raised motorized platform for shelves 3 and 4. Without a physical ladder or platform, robots can stock only shelves 1 and 2.',base:850,factor:1,max:1},
{id:'crabKing',name:'King of the Crab',detail:'Stock 67,200 products, then tame the giant crab permanently. Press G near its shell to ride; steer with WASD. It stops swiping inventory and destroying robots throughout the store.',base:2500000,factor:1,max:1,category:'skills',branch:'Crab Mastery'},
{id:'robotSpeed',name:'Robot Espresso',detail:'Faster robot movement and stocking.',base:160,factor:1.52,max:12},
{id:'autoPay',name:'Automatic Payroll Terminal',detail:'Deposit wages instantly without visiting the desk.',base:420,factor:1,max:1},
{id:'soupTriple',name:'Canned Goods Supercontract',detail:'ALL canned goods pay 3× their normal cents. A $50 investment.',base:5000,factor:1,max:1,category:'economy'},
{id:'waterDouble',name:'Bottled Water Partnership',detail:'Water products pay twice their normal cents.',base:2500,factor:1,max:1,category:'economy'},
{id:'shelfBonus',name:'High-Shelf Premium',detail:'Add 1¢ per level to 2¢ and 3¢ height-band products.',base:900,factor:1.9,max:5,category:'economy'},
{id:'robotBonus',name:'Automation Profit Share',detail:'Robots and the cart earn 25% more cents per level.',base:3500,factor:2.0,max:5,category:'economy'},
{id:'carryHarness',name:'Cargo Harness',detail:'Carry +2 goods per rank. Requires Double Grip Lv 2.',base:130,factor:1.75,max:6,category:'skills',branch:'Handling',requires:{capacity:2}},
{id:'courierStride',name:'Warehouse Footwork',detail:'Improve sprinting speed. Requires Sneakers Lv 2.',base:220,factor:1.7,max:8,category:'skills',branch:'Handling',requires:{speed:2}},
{id:'warehouseFocus',name:'Shelf Locator',detail:'Faster robot acquisition of target shelves. Requires Robot Espresso Lv 1.',base:350,factor:1.75,max:5,category:'skills',branch:'Automation',requires:{robotSpeed:1}},
{id:'clawCycle',name:'Claw Servo Tuning',detail:'Claw cycle rate +12% per rank. Requires owning an Item Claw.',base:550,factor:2.0,max:6,category:'skills',branch:'Automation',requires:{itemClaw:1}},
{id:'beltMotor',name:'Conveyor Drive Control',detail:'Move products 12% faster per rank. Requires Claw Servo Lv 1.',base:950,factor:2,max:6,category:'skills',branch:'Automation',requires:{clawCycle:1}},
{id:'robotEfficiency',name:'Precision Stocking',detail:'Stocking rate +10% per rank. Requires Shelf Locator Lv 1.',base:750,factor:1.9,max:6,category:'skills',branch:'Automation',requires:{warehouseFocus:1}},
{id:'repairTraining',name:'Technician Training',detail:'Increase your manual robot repair reach by 0.35 m per rank. Hold E continuously for 6 seconds to fix a broken robot.',base:400,factor:1.7,max:3,category:'skills',branch:'Maintenance',requires:{robot:1}},
{id:'robotReliability',name:'Robot Reliability Tree',detail:'4 ranks: 50–100, 200–300, 500–1000, then NEVER breaks. Requires Technician Training.',base:900,factor:7,max:4,category:'skills',branch:'Maintenance',requires:{repairTraining:1}},
{id:'retailMargin',name:'Merchandise Markup',detail:'Earn +1¢ per 2 levels on every stocked item. Requires shelf premium.',base:1400,factor:2.25,max:8,category:'skills',branch:'Retail',requires:{shelfBonus:1}},
{id:'robotCommission',name:'Robot Commission',detail:'Earn +1¢ for every robotic package stocked per rank. Requires Retail Markup Lv 1.',base:1800,factor:2.4,max:5,category:'skills',branch:'Retail',requires:{retailMargin:1}},
{id:'cashback',name:'Supplier Rebates',detail:'Receive 2% of the purchase price back on equipment purchases per rank. Requires Retail Markup Lv 2.',base:2600,factor:2.0,max:5,category:'skills',branch:'Retail',requires:{retailMargin:2}},
{id:'warehouseLogistics',name:'Supply Chain Planning',detail:'Raise pallet capacity by 4 pieces per rank. Requires pallet capacity upgrade.',base:3200,factor:2.1,max:6,category:'skills',branch:'Handling',requires:{palletCapacity:1}},
{id:'doubleJump',name:'Double Jump',detail:'Press Space again while airborne for a second jump. Requires Spring-Loaded Shoes.',base:30000,factor:1,max:1,category:'skills',branch:'Handling',requires:{jump:1}},
{id:'airControl',name:'Midair Control',detail:'Steer 12% faster in the air per rank; combine it with Double Jump for precision landings.',base:350,factor:1.65,max:4,category:'skills',branch:'Handling',requires:{doubleJump:1}}
];
export function cellId(f,a,side,bay,tier){return ((((f*AISLES+a)*2+side)*BAYS+bay)*TIERS+tier);}
export function decode(id){const tier=id%TIERS;id=Math.floor(id/TIERS);const bay=id%BAYS;id=Math.floor(id/BAYS);const side=id%2;id=Math.floor(id/2);return {floor:Math.floor(id/AISLES),aisle:id%AISLES,side,bay,tier};}
const limit=(v,max)=>Number.isFinite(Number(v))?Math.max(0,Math.min(max,Math.floor(Number(v)))):0;
export function newState(){return {version:5,warehouseLayoutRevision:3,robotAccessRevision:4,bathroomOpen:false,stallDoors:[true,true,true],graffiti:[],money:0,pending:0,floor:0,stocked:0,fill:new Uint8Array(TOTAL_CELLS),levels:Object.fromEntries(UPGRADES.map(u=>[u.id,0])),belts:Array.from({length:FLOORS},()=>Array(AISLES).fill(0)),beltReceipts:Array.from({length:FLOORS},()=>Array.from({length:AISLES},()=>[])),beltStock:Array.from({length:FLOORS},()=>Array(AISLES).fill(0)),beltItems:Array.from({length:FLOORS},()=>Array.from({length:AISLES},()=>Array(BAYS).fill(0))),beltFlowTimer:0,beltTimers:Array.from({length:FLOORS},()=>Array(AISLES).fill(0)),beltDirection:Array.from({length:FLOORS},()=>Array.from({length:AISLES},()=>Array(BAYS).fill(0))),freeBelts:[],freeBeltNextId:1,claws:[],clawInventory:[],clawNextId:1,stockPiles:[],pallet:{floor:0,x:DOCK.x+4,z:DOCK.z-3,load:0,yaw:0,driving:false},ladderInventory:[],ladders:[],ladderNextId:1,robots:[],robotNextId:1,robotQueueNextTicket:1,cart:{id:0,floor:0,aisle:0,z:13,acc:0,liftHeight:0,mounted:false},platforms:[],platformNextId:1,cursor:Array(FLOORS).fill(0),crab:{unlocked:false,devOverride:'auto',elapsed:Array(FLOORS).fill(0),attacks:Array(FLOORS).fill(0),seed:0x8d129bb5,patrol:Array.from({length:FLOORS},(_,i)=>({aisle:i%AISLES,x:aisleX(i%AISLES),z:15,targetAisle:(i+2)%AISLES,targetZ:46,roamTimer:45})),recent:[]},coinOffers:{cash:{unlocked:false,seen:false,played:false,declined:false,result:null},floor3:{unlocked:false,seen:false,played:false,declined:false,result:null}}};}
export function loadState(text){
 const s=newState();if(!text)return s;
 try{
 const d=JSON.parse(text);if(d.version!==5)return s;s.bathroomOpen=!!d.bathroomOpen;s.stallDoors=normalizeStallDoors(d.stallDoors);s.graffiti=cleanGraffiti(d.graffiti);
 const old=false;
 if(Array.isArray(d.fill))d.fill.slice(0,old?FLOORS*AISLES*2*BAYS*3:TOTAL_CELLS).forEach((v,i)=>{
  // Existing 15-floor save files keep their products when the 4th shelf band is added.
  const index=old?Math.floor(i/3)*TIERS+i%3:i;
  s.fill[index]=limit(v,SLOTS);
 });
 s.stocked=s.fill.reduce((a,b)=>a+b,0);s.money=limit(d.money,1000000000);s.pending=limit(d.pending,1000000000);s.floor=limit(d.floor,FLOORS-1);
 for(const u of UPGRADES)s.levels[u.id]=limit(d.levels?.[u.id],u.max);
 // The old one-time extension was already full height. Preserve it as level 3.
 if(!d.robotAccessRevision&&s.levels.ladderPlus===1)s.levels.ladderPlus=3;
 if(Array.isArray(d.belts))for(let f=0;f<FLOORS;f++)for(let a=0;a<AISLES;a++)s.belts[f][a]=limit(d.belts[f]?.[a],BAYS);
 if(Array.isArray(d.cursor))d.cursor.slice(0,FLOORS).forEach((v,i)=>s.cursor[i]=limit(v,CELLS_PER_FLOOR-1));
 for(let f=0;f<FLOORS;f++)for(let a=0;a<AISLES;a++){
  for(let i=0;i<s.belts[f][a];i++)s.beltReceipts[f][a].push(limit(d.beltReceipts?.[f]?.[a]?.[i]??(12+Math.floor(i*1.3)),100000));
  // Version-4 belts generated stock without input. Reset legacy phantom stock:
  // all new deliveries must originate at a placed claw.
  s.beltStock[f][a]=Array.isArray(d.claws)&&d.claws.length?limit(d.beltStock?.[f]?.[a],BAYS*BELT_CAPACITY):0;
  for(let i=0;i<s.belts[f][a];i++)s.beltDirection[f][a][i]=limit(d.beltDirection?.[f]?.[a]?.[i],3);
  const t=Number(d.beltTimers?.[f]?.[a]);s.beltTimers[f][a]=Number.isFinite(t)?Math.max(0,Math.min(30,t)):0;
 }
 if(Array.isArray(d.ladders))s.ladders=d.ladders.slice(0,50).map((l,i)=>({id:limit(l.id,1000000)||i+1,floor:limit(l.floor,FLOORS-1),aisle:limit(l.aisle,AISLES-1),bay:limit(l.bay,BAYS-1),x:aisleX(limit(l.aisle,AISLES-1)),z:bayZ(limit(l.bay,BAYS-1)),paid:limit(l.paid,100000),kind:l.kind==='ladderUnit'?'ladderUnit':'ladder',stack:l.stack&&['ladder','ladderUnit'].includes(l.stack.kind)?{kind:l.stack.kind,paid:limit(l.stack.paid,100000)}:null}));
 s.ladderNextId=Math.max(limit(d.ladderNextId,1000000)||1,...s.ladders.map(l=>l.id+1));
 s.claws=Array.isArray(d.claws)?d.claws.slice(0,40).map((c,i)=>({id:limit(c.id,1000000)||i+1,floor:limit(c.floor,FLOORS-1),aisle:limit(c.aisle,AISLES-1),bay:limit(c.bay,BAYS-1),x:Number.isFinite(c.x)?Number(c.x):aisleX(limit(c.aisle,AISLES-1))+2.1,z:Number.isFinite(c.z)?Number(c.z):bayZ(limit(c.bay,BAYS-1)),paid:limit(c.paid,100000),timer:0,freeBeltId:limit(c.freeBeltId,1000000),warehouseFeed:c.warehouseFeed===true||!d.warehouseLayoutRevision&&!!c.freeBeltId&&[5.1,9.4].some(x=>Math.hypot(Number(c.x)-x,Number(c.z)-(95.95+REAR_SHIFT))<=4.6)})):[];
 s.clawNextId=Math.max(limit(d.clawNextId,1000000)||1,...s.claws.map(c=>c.id+1));
 s.clawInventory=Array.isArray(d.clawInventory)?d.clawInventory.slice(0,40).map(x=>({paid:limit(x.paid,100000)})):[];
 s.stockPiles=Array.isArray(d.stockPiles)?d.stockPiles.slice(0,2000).map(p=>({floor:limit(p.floor,FLOORS-1),aisle:limit(p.aisle,AISLES-1),x:Number(p.x)||aisleX(limit(p.aisle,AISLES-1)),z:Number(p.z)||bayZ(0),count:limit(p.count,100000),crabDebris:!!p.crabDebris})).filter(p=>p.count>0):[];
 // Preserve existing valid belt inventory when migrating old aisle totals:
 // fill frontmost physical segments with at most three each. If an old
 // single-segment line held more than three, store overflow as a pickup pile
 // beside that line rather than losing any earned packages.
 for(let floor=0;floor<FLOORS;floor++)for(let aisle=0;aisle<AISLES;aisle++){
  const n=s.belts[floor][aisle];
  if(!n){s.beltStock[floor][aisle]=0;continue;}
  if(Array.isArray(d.beltItems)){
   for(let seg=0;seg<n;seg++)
    s.beltItems[floor][aisle][seg]=limit(d.beltItems?.[floor]?.[aisle]?.[seg],BELT_CAPACITY);
  }else{
   let oldStock=s.beltStock[floor][aisle];
   for(let seg=n-1;seg>=0&&oldStock>0;seg--){
    const count=Math.min(BELT_CAPACITY,oldStock);
    s.beltItems[floor][aisle][seg]=count;oldStock-=count;
   }
   if(oldStock)s.stockPiles.push({
    floor,aisle,x:aisleX(aisle)+2.1,z:bayZ(BAYS-n),count:oldStock
   });
  }
  s.beltStock[floor][aisle]=s.beltItems[floor][aisle].reduce((sum,v)=>sum+v,0);
 }
 // New flexible floor conveyors are additive: old aisle conveyors remain intact.
 if(Array.isArray(d.freeBelts))s.freeBelts=d.freeBelts.slice(0,FREE_BELT_LIMIT).filter(b=>Number.isFinite(b?.x)&&Number.isFinite(b?.z)).map((b,i)=>({id:limit(b.id,1000000)||i+1,floor:limit(b.floor,FLOORS-1),x:Math.round(b.x/2.65)*2.65,z:Math.round(b.z/2.65)*2.65,dir:limit(b.dir,3),items:limit(b.items,BELT_CAPACITY),paid:limit(b.paid,100000),...(b.junctionMode===true?{junctionMode:true,junctionCursor:limit(b.junctionCursor,2)}:{}),...(Number.isInteger(b.routeTo)?{routeTo:limit(b.routeTo,1000000),routeProgress:Math.max(0,Math.min(10000,Number(b.routeProgress)||0))}:{})}));
 s.freeBeltNextId=Math.max(limit(d.freeBeltNextId,1000000)||1,...s.freeBelts.map(b=>b.id+1));
 s.beltFlowTimer=Number.isFinite(d.beltFlowTimer)?
    Math.max(0,Math.min(BELT_MOVE_SECONDS,Number(d.beltFlowTimer))):0;
 const p=d.pallet||{};
 s.pallet={floor:limit(p.floor,FLOORS-1),x:Number.isFinite(p.x)?p.x:DOCK.x+4,z:Number.isFinite(p.z)?p.z:DOCK.z-3,load:limit(p.load,itemsPerAisle),yaw:Number.isFinite(p.yaw)?p.yaw:0,driving:false};
 s.ladderInventory=Array.isArray(d.ladderInventory)?d.ladderInventory.filter(i=>['ladder','ladderUnit'].includes(i.kind)).slice(0,40).map(i=>({kind:i.kind,paid:limit(i.paid,100000)})):[];
 if(!Array.isArray(d.ladderInventory)&&!Array.isArray(d.ladders)){
  if(s.levels.ladder)s.ladderInventory.push({kind:'ladder',paid:45});
  for(let i=0;i<s.levels.ladderUnit;i++)s.ladderInventory.push({kind:'ladderUnit',paid:price(UPGRADES.find(u=>u.id==='ladderUnit'),i)});
 }
 if(Array.isArray(d.robots))s.robots=d.robots.slice(0,AISLES+5).map((r,i)=>({
 id:limit(r.id,1000000)||i+1,giant:r.giant===true,giantCargo:r.giant===true?limit(r.giantCargo,giantCapacity(s)):0,giantCycle:r.giant===true?Math.max(0,Math.min(giantPlacement(s).seconds,Number(r.giantCycle)||0)):0,giantCursor:limit(r.giantCursor,itemsPerAisle/SLOTS),giantTransit:r.giantTransit&&Number.isInteger(r.giantTransit.aisle)&&r.giantTransit.aisle>=0&&r.giantTransit.aisle<AISLES?{aisle:r.giantTransit.aisle,stage:limit(r.giantTransit.stage,2)}:null,variant:normalizeRobotVariant(r.variant),floor:limit(r.floor,FLOORS-1),
 aisle:limit(r.aisle??Math.round(((Number(r.x)||8)-8)/10),AISLES-1),
 x:old?DOCK.x:(Number.isFinite(r.x)?r.x:DOCK.x),
 z:old||(r.phase==='supply'&&Math.abs(Number(r.x)-DOCK.x)<3&&Number(r.z)>93+REAR_SHIFT&&Number(r.z)<98+REAR_SHIFT)?REAR_CROSSWALK:(Number.isFinite(r.z)?r.z:REAR_CROSSWALK),
 placed:r.placed!==false,paid:limit(r.paid??price(UPGRADES.find(u=>u.id==='robot'),i),1000000000),
 phase:!old&&['supply','shelf'].includes(r.phase)?r.phase:'supply',
 target:!old&&Number.isInteger(r.target)&&r.target>=0&&r.target<TOTAL_CELLS?r.target:-1,
 carry:limit(r.carry,8),homeAisle:limit(r.homeAisle??r.aisle,AISLES-1),
 stockedSinceService:limit(r.stockedSinceService,1000000),
 breakdowns:limit(r.breakdowns,100000),broken:!!r.broken||!!r.wrecked,wrecked:!!r.wrecked,
 breakAt:Math.max(0,Number(r.breakAt)||0),repairProgress:0,
 acc:0,liftY:0,source:!old&&r.phase==='supply'&&r.source&&Number.isFinite(r.source.queueTicket)&&r.source.queueKey?{
   ...r.source,queueTicket:Math.max(1,Math.floor(r.source.queueTicket)),queueKey:String(r.source.queueKey)}:null,
  pickupWait:Math.max(0,Math.min(.65,Number(r.pickupWait)||0))
 }));
 for(const r of s.robots)if(r.source?.type==='crate'){const crate=WAREHOUSE_CRATE_SOURCES.find(c=>c.id===r.source.crateId);if(crate){r.source.x=crate.x;r.source.z=crate.z-2.1;}}
 s.robotNextId=Math.max(limit(d.robotNextId,1000000)||1,...s.robots.map(r=>r.id+1));
 s.robotQueueNextTicket=Math.max(limit(d.robotQueueNextTicket,1000000000)||1,...s.robots.map(r=>(r.source?.queueTicket||0)+1));
 while(s.robots.filter(r=>!r.giant).length<s.levels.robot){const bot=hireRobot(s,250,true,()=>.5);if(!bot)break;bot.variant='orange';}
 s.levels.robot=s.robots.filter(r=>!r.giant).length;s.levels.giantRobot=s.robots.filter(r=>r.giant).length;
 const normalizePlatform=(c,id)=>({id:limit(c?.id,1000000)||id,
  floor:limit(c?.floor,FLOORS-1),aisle:limit(c?.aisle,AISLES-1),
  x:Number.isFinite(Number(c?.x))?Math.max(-7,Math.min(MEGA.right-3,Number(c.x))):aisleX(limit(c?.aisle,AISLES-1)),
  z:Math.max(-9,Math.min(MEGA.back-3,Number(c?.z)||13)),acc:0,
  liftHeight:Math.max(0,Math.min(11,Number(c?.liftHeight)||0)),
  mounted:false,paid:limit(c?.paid,10000000)});
 if(Array.isArray(d.platforms)&&d.platforms.length){
  s.platforms=d.platforms.slice(0,10).map((c,i)=>normalizePlatform(c,i+1));
 }else if(s.levels.cart){
  // Upgrade a previous one-platform saved game without losing its position.
  s.platforms=[normalizePlatform(d.cart||{},1)];
 }
 // For a valid older save with more units but no portable array, preserve count.
 while(s.platforms.length<s.levels.cart){
  const index=s.platforms.length;
  s.platforms.push(normalizePlatform({floor:s.floor,aisle:index%AISLES,z:16},index+1));
 }
 if(s.platforms.length>s.levels.cart)s.levels.cart=s.platforms.length;
 s.platformNextId=Math.max(limit(d.platformNextId,1000000)||1,...s.platforms.map(c=>c.id+1));
 s.cart=s.platforms.find(c=>c.id===d.activePlatformId)||s.platforms[0]||s.cart;
 const crab=d.crab||{};
 s.crab.unlocked=!!crab.unlocked;
 s.crab.devOverride=['on','off'].includes(crab.devOverride)?crab.devOverride:'auto';
 if(Array.isArray(crab.elapsed))for(let f=0;f<FLOORS;f++)s.crab.elapsed[f]=Math.max(0,Math.min(CRAB_ATTACK_SECONDS,Number(crab.elapsed[f])||0));
 if(Array.isArray(crab.attacks))for(let f=0;f<FLOORS;f++)s.crab.attacks[f]=limit(crab.attacks[f],1000000);
 s.crab.seed=(Number(crab.seed)>>>0)||0x8d129bb5;
 if(Array.isArray(crab.patrol))for(let f=0;f<FLOORS;f++){
  const p=crab.patrol[f]||{};const aisle=limit(p.aisle,AISLES-1);s.crab.patrol[f]={aisle,x:Number.isFinite(Number(p.x))?Math.max(aisleX(0),Math.min(aisleX(AISLES-1),Number(p.x))):aisleX(aisle),z:Math.max(9,Math.min(LAST_BAY,Number(p.z)||15)),targetAisle:limit(p.targetAisle??((aisle+2)%AISLES),AISLES-1),targetZ:Math.max(14,Math.min(LAST_BAY,Number(p.targetZ)||46)),roamTimer:Math.max(0,Math.min(1800,Number(p.roamTimer)||45))};
 }
 if(Array.isArray(crab.recent))s.crab.recent=crab.recent.slice(-8).filter(e=>Number.isInteger(e?.floor)&&e.floor>=0&&e.floor<FLOORS);
 // Newly introduced one-time wagers also load correctly from legacy V4 saves.
 for(const key of ['cash','floor3']){
  const incoming=d.coinOffers?.[key]||{},entry=s.coinOffers[key];
  entry.unlocked=!!incoming.unlocked||!!incoming.played;
  entry.declined=!!incoming.declined;
  entry.seen=!!incoming.played||entry.declined; // Old 'Not now' does not permanently consume an offer.
  entry.played=!!incoming.played;
  if(incoming.result&&incoming.played){
   const result=incoming.result;
   entry.result={stake:limit(result.stake,1000000000),choice:result.choice==='tails'?'tails':'heads',landed:result.landed==='tails'?'tails':'heads',
    won:!!result.won,balanceAfter:limit(result.balanceAfter,1000000000)};
  }
 }
 }catch(_){return newState();}
 // Fix older saves that already contain robot pileups BEFORE the game renders.
 // Preserve every worker's assignment, carry, cash, progress and upgrades.
 normalizeRobotSpawns(s);
 return s;
}
export function serialize(s){return JSON.stringify({version:5,warehouseLayoutRevision:3,robotAccessRevision:4,bathroomOpen:!!s.bathroomOpen,stallDoors:normalizeStallDoors(s.stallDoors),graffiti:cleanGraffiti(s.graffiti),money:s.money,pending:s.pending,floor:s.floor,fill:Array.from(s.fill),levels:s.levels,belts:s.belts,beltReceipts:s.beltReceipts,beltStock:s.beltStock,beltItems:s.beltItems,beltFlowTimer:s.beltFlowTimer,beltTimers:s.beltTimers,beltDirection:s.beltDirection,freeBelts:s.freeBelts,freeBeltNextId:s.freeBeltNextId,claws:s.claws,clawInventory:s.clawInventory,clawNextId:s.clawNextId,stockPiles:s.stockPiles,pallet:{...s.pallet,driving:false},ladderInventory:s.ladderInventory,ladders:s.ladders,ladderNextId:s.ladderNextId,robots:s.robots,robotNextId:s.robotNextId,robotQueueNextTicket:s.robotQueueNextTicket,cart:s.cart,platforms:s.platforms,platformNextId:s.platformNextId,activePlatformId:s.cart?.id,cursor:s.cursor,crab:s.crab,coinOffers:s.coinOffers});}
// Two fair-coin, once-per-save events. All money values are cents.
// The $3,000 milestone is remembered after the first time it is reached,
// even if equipment spending temporarily reduces the current balance.
// The second event unlocks only when Floor 3 (zero-based floor 2) is 100% done.
export function refreshCoinOffers(s){
 const cash=s.coinOffers.cash,floor3=s.coinOffers.floor3;
 const unlocked=[];
 if(!cash.unlocked&&s.money>=COIN_FLIP_FIRST_STAKE){
  cash.unlocked=true;unlocked.push('cash');
 }
 if(!floor3.unlocked&&s.stocked>=MEGA.coinUnlockItems){
  floor3.unlocked=true;unlocked.push('floor3');
 }
 return unlocked;
}
export function coinFlipStake(s,event){
 const entry=s.coinOffers?.[event];
 if(!entry||!entry.unlocked||entry.played||entry.declined)return 0;
 if(event==='cash')return s.money>=COIN_FLIP_FIRST_STAKE?COIN_FLIP_FIRST_STAKE:0;
 if(event==='floor3')return s.money>0?s.money:0;
 return 0;
}
export function markCoinOfferSeen(s,event){
 const entry=s.coinOffers?.[event];
 if(!entry||!entry.unlocked||entry.played||entry.declined)return false;
 entry.seen=true;return true;
}
export function declineCoinFlip(s,event){
 const offer=s.coinOffers?.[event];
 if(!offer||!offer.unlocked||offer.played||offer.declined)return false;
 offer.declined=true;offer.seen=true;return true;
}
export function acceptCoinFlip(s,event,randomValue=Math.random()){
 // The player chooses YES or NO only: acceptance flips a fair unbiased coin.
 // Heads wins and tails loses, no side-choice or deferral.
 if(!Number.isFinite(randomValue)||randomValue<0||randomValue>=1)return null;
 const stake=coinFlipStake(s,event);if(!stake)return null;
 const won=randomValue<.5,landed=won?'heads':'tails';
 s.money+=won?stake:-stake;
 const entry=s.coinOffers[event];
 entry.played=true;entry.seen=true;
 entry.result={stake,choice:'yes',landed,won,balanceAfter:s.money};
 return {...entry.result,event};
}
export const capacity=s=>1+s.levels.capacity+2*(s.levels.carryHarness||0),walkSpeed=s=>5.775+s.levels.speed*.45+(s.levels.courierStride||0)*.22;
// Pure player locomotion helpers keep input edge detection and platform rules in the game.
export const playerMoveMultiplier=(s,sprinting=false,airborne=false)=>(sprinting?1.4:1)*(airborne?1+.12*(s.levels.airControl||0):1);
export function tryPlayerJump(s,player){
 if(!s.levels.jump)return false;
 const grounded=player.y<=.001&&player.vy<=0;
 if(grounded)player.jumpCount=0;
 if(!grounded&&(!s.levels.doubleJump||(player.jumpCount||0)>=2))return false;
 player.vy=5.4;player.jumpCount=(player.jumpCount||0)+1;
 return true;
}
export const price=(u,l)=>Math.ceil(u.id==='robot'?Math.min(500000,u.base*u.factor**l):u.base*u.factor**l);
export const skillAvailable=(s,u)=>!u.requires||Object.entries(u.requires).every(([id,level])=>(s.levels[id]||0)>=level);
export function purchase(s,id){
 const u=UPGRADES.find(x=>x.id===id);if(!u)return false;
 const level=s.levels[id],cost=price(u,level);if(level>=u.max||s.money<cost||!skillAvailable(s,u))return false;
 // Salvage the permanently destroyed crab victim first. This frees the slot.
 if((id==='robot'||id==='giantRobot')&&s.robots.some(r=>r.wrecked&&!!r.giant===(id==='giantRobot')))return false;
 if(id==='crabKing'&&!(crabEligible(s.stocked,s.crab.unlocked)))return false;
 if(id==='cart'&&!s.levels.ladder&&!s.levels.ladderUnit)return false;
 if(id==='ladderPlus'&&!s.levels.ladder&&!s.levels.ladderUnit)return false;
 s.money-=cost;s.money+=Math.floor(cost*Math.min(.1,(s.levels.cashback||0)*.02));s.levels[id]++;if(id==='robotReliability'&&s.levels.robotReliability===4){
  for(const bot of s.robots){if(bot.wrecked)continue;bot.broken=false;bot.stockedSinceService=0;bot.repairProgress=0;bot.breakAt=Infinity;}
 }if(id==='robot'||id==='giantRobot'){const bot=hireRobot(s,cost,false,Math.random,id==='giantRobot');if(bot)autoPlaceRobot(s,bot.id,s.floor);else{s.levels[id]--;s.money+=cost-Math.floor(cost*Math.min(.1,(s.levels.cashback||0)*.02));return false;}}if(id==='ladder'||id==='ladderUnit')s.ladderInventory.push({kind:id,paid:cost});if(id==='itemClaw')s.clawInventory.push({paid:cost});
 if(id==='cart'){
  const index=s.platforms.length;
  const p={id:s.platformNextId++,floor:s.floor,aisle:index%AISLES,x:aisleX(index%AISLES),z:16.2,
   acc:0,liftHeight:0,mounted:false,paid:cost};
  s.platforms.push(p);
  if(s.platforms.length===1)s.cart=p;
 }
 return true;
}
export function payOut(s){const p=s.pending;s.pending=0;s.money+=p;return p;}
export function earnings(s,id,automatic=false){
 const {aisle,tier}=decode(id);
 let amount=CENTS[tier]+(tier>=2?s.levels.shelfBonus:0);
 if(aisle%5===0&&s.levels.soupTriple)amount*=3;
 if(aisle%5===1&&s.levels.waterDouble)amount*=2;
 if(automatic&&s.levels.robotBonus)amount=Math.ceil(amount*(1+.25*s.levels.robotBonus));
 return amount+Math.floor((s.levels.retailMargin||0)/2)+(automatic?(s.levels.robotCommission||0):0);
}
export function place(s,id,automatic=false,robot=null){
 if(!Number.isInteger(id)||id<0||id>=TOTAL_CELLS||s.fill[id]>=SLOTS)return 0;
 s.fill[id]++;s.stocked++;const c=earnings(s,id,automatic)*(automatic?robotProfitMultiplier(robot):1);if(automatic||s.levels.autoPay)s.money+=c;else s.pending+=c;return c;
}
export function beltCost(s,f,a){return s.belts[f][a]>=BAYS?Infinity:12+Math.floor(s.belts[f][a]*1.3);}
export function buildBelt(s,f,a,segment){
 if(f<0||f>=FLOORS||a<0||a>=AISLES||segment!==s.belts[f][a]||segment>=BAYS)return false;
 const cost=beltCost(s,f,a);if(s.money<cost)return false;
 s.money-=cost;s.belts[f][a]++;s.beltReceipts[f][a].push(cost);return true;
}

// Flexible belts use a world-space, 2.65m square grid instead of fixed aisle
// indices. A piece may begin anywhere in open floor space, facing any of the
// four cardinal directions. Adjacent pieces are connected by their positions,
// including corners and branches. Existing legacy aisle belts stay unchanged.
export const FREE_BELT_PITCH=2.65, FREE_BELT_LIMIT=6100;
export const snapFreeCoordinate=v=>Math.round(v/FREE_BELT_PITCH)*FREE_BELT_PITCH;
export const FREE_BELT_VECTORS=[[0,-1],[1,0],[0,1],[-1,0]];
export const freeBeltAt=(s,f,x,z)=>(s.freeBelts||[]).find(b=>b.floor===f&&Math.abs(b.x-x)<.05&&Math.abs(b.z-z)<.05)||null;
export function placeFreeBelt(s,f,x,z,dir=0,canPlace=null){
 if(!Number.isInteger(f)||f<0||f>=FLOORS||!Number.isFinite(x)||!Number.isFinite(z)||!Number.isInteger(dir)||dir<0||dir>3)return null;
 x=snapFreeCoordinate(x);z=snapFreeCoordinate(z);
 if(x< -6||x>MEGA.right-4||z< -9||z>MEGA.back-4||s.freeBelts.length>=FREE_BELT_LIMIT||freeBeltAt(s,f,x,z))return null;
 if(canPlace&&!canPlace(x,z))return null;
 const cost=12+Math.floor(s.freeBelts.filter(b=>b.floor===f).length*.65);
 if(s.money<cost)return null;
 s.money-=cost;
 const piece={id:s.freeBeltNextId++,floor:f,x,z,dir,items:0,paid:cost};
 s.freeBelts.push(piece);
 // An imported endpoint accepts a genuinely new adjacent extension, not an
 // unrelated pre-existing conveyor that happened to occupy the next tile.
 for(const b of s.freeBelts)if(b!==piece&&b.routeTo===0&&b.floor===f){const [dx,dz]=FREE_BELT_VECTORS[b.dir];if(Math.hypot(b.x+dx*FREE_BELT_PITCH-x,b.z+dz*FREE_BELT_PITCH-z)<.05){b.routeTo=piece.id;b.routeProgress=0;}}
 return piece;
}
export function turnFreeBelt(s,id){
 const b=s.freeBelts.find(p=>p.id===id);if(!b)return -1;
 b.dir=(b.dir+1)%4;delete b.routeTo;delete b.routeProgress;if(b.junctionMode)b.junctionCursor=0;return b.dir;
}
export function takeFreeBelt(s,id){
 const b=s.freeBelts.find(p=>p.id===id);
 if(!b||!b.items)return false;b.items--;return true;
}
export function sellFreeBelt(s,id){
 const i=s.freeBelts.findIndex(p=>p.id===id);if(i<0)return 0;
 const [b]=s.freeBelts.splice(i,1);
 // Existing products stay recoverable instead of disappearing when sold.
 if(b.items)s.stockPiles.push({floor:b.floor,aisle:Math.max(0,Math.min(AISLES-1,Math.round((b.x-8)/10))),x:b.x,z:b.z,count:b.items});
 for(const claw of s.claws)if(claw.freeBeltId===id){claw.freeBeltId=0;claw.warehouseFeed=false;}
 for(const other of s.freeBelts)if(other.routeTo===id){other.routeTo=0;other.routeProgress=0;}
 const refund=Math.floor(b.paid/2);s.money+=refund;return refund;
}
export function deployFreeClaw(s,id){
 const belt=s.freeBelts.find(b=>b.id===id);
 if(!belt||!s.clawInventory.length||s.claws.some(c=>c.freeBeltId===id))return null;
 const paid=s.clawInventory.shift().paid;
 const claw={id:s.clawNextId++,floor:belt.floor,aisle:Math.max(0,Math.min(AISLES-1,Math.round((belt.x-8)/10))),bay:0,x:belt.x+1.1,z:belt.z+1.1,freeBeltId:id,paid,timer:0};
 s.claws.push(claw);return claw;
}
function junctionOutlets(s,b,lookup=(f,x,z)=>freeBeltAt(s,f,x,z)){
 const outlets=[];
 for(const d of [b.dir,(b.dir+3)%4,(b.dir+1)%4]){const [dx,dz]=FREE_BELT_VECTORS[d],dest=lookup(b.floor,b.x+dx*FREE_BELT_PITCH,b.z+dz*FREE_BELT_PITCH);if(dest&&dest.id!==b.id&&dest.dir!==(d+2)%4)outlets.push(dest);}
 return outlets;
}
export function toggleFreeBeltJunction(s,id){
 const b=s.freeBelts.find(p=>p.id===id);if(!b)return null;
 if(b.junctionMode){delete b.junctionMode;delete b.junctionCursor;return false;}
 const explicit=Number.isInteger(b.routeTo)&&b.routeTo>0?s.freeBelts.find(o=>o.id===b.routeTo):null;
 if(isTransferBridge(b,explicit)||junctionOutlets(s,b).length<2)return null;
 b.junctionMode=true;b.junctionCursor=0;return true;
}
function chooseJunction(s,b,lookup,reserved=new Map()){
 const outlets=junctionOutlets(s,b,lookup);if(!outlets.length)return null;
 const start=(b.junctionCursor||0)%outlets.length;
 for(let i=0;i<outlets.length;i++){const index=(start+i)%outlets.length,to=outlets[index];if(to.items+(reserved.get(to.id)||0)<BELT_CAPACITY)return {to,cursor:(index+1)%outlets.length};}
 return {to:outlets[start],cursor:start};
}
export function nextFreeBelt(s,b){
 if(b.junctionMode)return chooseJunction(s,b)?.to||null;
 if(Number.isInteger(b.routeTo))return b.routeTo>0?s.freeBelts.find(o=>o.id===b.routeTo&&o.floor===b.floor&&o!==b)||null:null;
 const [dx,dz]=FREE_BELT_VECTORS[b.dir];
 return freeBeltAt(s,b.floor,b.x+dx*FREE_BELT_PITCH,b.z+dz*FREE_BELT_PITCH);
}
export function isTransferBridge(from,to){return !!to&&Math.abs(Math.abs(from.x-to.x)+Math.abs(from.z-to.z)-FREE_BELT_PITCH)>.05;}
export function bridgeTravelTicks(from,to){return isTransferBridge(from,to)?Math.max(2,Math.ceil((32+Math.abs(from.x-to.x)+Math.abs(from.z-to.z))/5)):1;}
export function freeBeltConnected(s,id){
 const b=s.freeBelts.find(p=>p.id===id);return !!(b&&nextFreeBelt(s,b));
}
function moveFreeBeltsOneStep(s,onTransfer=null){
 const moves=[],reserved=new Map(),byId=new Map(),byTile=new Map();
 const tile=(f,x,z)=>f+':'+Math.round(x/FREE_BELT_PITCH)+':'+Math.round(z/FREE_BELT_PITCH);
 for(const b of s.freeBelts){byId.set(b.id,b);byTile.set(tile(b.floor,b.x,b.z),b);}
 for(const b of s.freeBelts){
  if(b.items<=0){if(b.routeProgress)b.routeProgress=0;continue;}
  const [dx,dz]=FREE_BELT_VECTORS[b.dir];
  const junction=b.junctionMode?chooseJunction(s,b,(f,x,z)=>byTile.get(tile(f,x,z)),reserved):null;
  const next=b.junctionMode?junction?.to:Number.isInteger(b.routeTo)?byId.get(b.routeTo):byTile.get(tile(b.floor,b.x+dx*FREE_BELT_PITCH,b.z+dz*FREE_BELT_PITCH));
  if(!next||next.id===b.id||next.floor!==b.floor){if(b.routeProgress)b.routeProgress=0;continue;}
  const qty=reserved.get(next.id)||0;
  if(next.items+qty>=BELT_CAPACITY)continue;
  const ticks=bridgeTravelTicks(b,next);
  if(ticks>1){b.routeProgress=(b.routeProgress||0)+1;if(b.routeProgress<ticks)continue;}
  reserved.set(next.id,qty+1);moves.push([b,next,junction?.cursor]);
 }
 for(const [from,to,cursor] of moves){from.items--;to.items++;if(from.routeProgress)from.routeProgress=0;if(Number.isInteger(cursor))from.junctionCursor=cursor;
  if(onTransfer)onTransfer({type:'free',floor:from.floor,fromId:from.id,toId:to.id,bridge:isTransferBridge(from,to)});
 }
 return moves.length;
}

export function incomplete(s,f,start=0){
 if(f<0||f>=FLOORS)return -1;
 for(let d=0;d<CELLS_PER_FLOOR;d++){const local=(start+d)%CELLS_PER_FLOOR,id=f*CELLS_PER_FLOOR+local;if(s.fill[id]<SLOTS)return id;}
 return -1;
}
export function nextRobotFloor(s){for(let f=0;f<FLOORS;f++)if(incomplete(s,f,s.cursor[f])>=0)return f;return -1;}
export const NORMAL_ROBOT_VARIANTS=Object.freeze(['orange','blue','green','red','purple','yellow','pink','teal','black']);
export const GOLD_ROBOT_CHANCE=1/4000;
export function normalizeRobotVariant(value){return value==='gold'||NORMAL_ROBOT_VARIANTS.includes(value)?value:'orange';}
export function rollRobotVariant(random=Math.random){
 if(random()<GOLD_ROBOT_CHANCE)return 'gold';
 return NORMAL_ROBOT_VARIANTS[Math.min(NORMAL_ROBOT_VARIANTS.length-1,Math.max(0,Math.floor(random()*NORMAL_ROBOT_VARIANTS.length)))];
}
export function robotProfitMultiplier(robot){return robot?.variant==='gold'?2:1;}
export function hireRobot(s,paid=250,placed=false,random=Math.random,giant=false){
 if(s.robots.filter(r=>!!r.giant===giant).length>=(giant?5:AISLES))return null;
 const f=nextRobotFloor(s);if(f<0)return null;
 const r={id:s.robotNextId++,giant,giantCargo:0,giantCycle:0,giantCursor:0,variant:rollRobotVariant(random),floor:f,aisle:0,homeAisle:0,stockedSinceService:0,breakdowns:0,breakAt:0,broken:false,wrecked:false,repairProgress:0,x:DOCK.x,z:REAR_CROSSWALK,placed,paid,phase:'supply',target:-1,carry:0,acc:0,liftY:0,source:null,pickupWait:0};
 s.robots.push(r);return r;
}
// Automatic stocking robot dispatch on purchase, analogous to an installed
// motorized platform. Prefer the player's current unfinished floor; if already
// completed, pick the next floor with empty shelves.
export function chooseRobotSpawnAisle(s,floor=s.floor){
 if(!Number.isInteger(floor)||floor<0||floor>=FLOORS)return -1;
 const counts=Array(AISLES).fill(0);
 for(const bot of s.robots){
  if(bot.placed&&!bot.wrecked&&bot.floor===floor)counts[bot.homeAisle??bot.aisle]++;
 }
 const empty=counts.findIndex(n=>n===0);
 if(empty>=0)return empty;
 // Full occupancy: nearest aisle to Mike's dock-side origin wins ties;
 // otherwise fill the least-occupied aisle before stacking more robots.
 return counts.reduce((best,count,i)=>count<counts[best]?i:best,0);
}
export function moveRobotFromMike(s,id,floor,aisle){
 const bot=s.robots.find(r=>r.id===id);
 if(!bot||bot.wrecked||!Number.isInteger(floor)||floor<0||floor>=FLOORS||
 !Number.isInteger(aisle)||aisle<0||aisle>=AISLES)return false;
 // Separate workers inside a heavily occupied aisle so they don't materialize
 // in exactly the same spot and block each other.
 const residents=s.robots.filter(r=>r.id!==id&&r.placed&&!r.wrecked&&r.floor===floor&&(r.homeAisle??r.aisle)===aisle);
 // A three-lane stagger continues along successive bays, instead of
 // placing the ninth and every later stocker at the same location.
 const berth=residents.length;
 const bay=Math.max(2,Math.min(BAYS-1,BAYS-1-Math.floor(berth/3)));
 const offset=[0,-ROBOT_SPAWN_PITCH,ROBOT_SPAWN_PITCH][berth%3]; // 10 inches clear between collision bodies
 bot.floor=floor;bot.homeAisle=aisle;bot.aisle=aisle;
 bot.x=aisleX(aisle)+offset;bot.z=bayZ(bay);bot.placed=true;
 // Reserve a distinct spawn berth, without re-spacing robots already working.
 if(robotBlocker(s,bot,bot.x,bot.z))rescueStackedRobot(s,bot);
 bot.target=-1;bot.acc=0;bot.giantCycle=0;bot.giantCursor=0;bot.giantTransit=null;bot.liftY=0;bot.bodyLift=0;releasePickup(bot);
 bot.phase=bot.carry>0?'shelf':'supply';
 return true;
}
export function autoPlaceRobot(s,id,preferredFloor=s.floor){
 const bot=s.robots.find(r=>r.id===id);
 if(!bot||bot.wrecked)return false;
 const target=preferredFloor>=0&&preferredFloor<FLOORS&&floorStocked(s,preferredFloor)<itemsPerFloor?preferredFloor:nextRobotFloor(s);
 const floor=target<0||target===null?Math.max(0,Math.min(FLOORS-1,preferredFloor)):target;
 const aisle=chooseRobotSpawnAisle(s,floor);
 return moveRobotFromMike(s,id,floor,aisle);
}

export function assignRobot(s,id,f,a,bay){
 const r=s.robots.find(x=>x.id===id);
 if(!r||r.wrecked||!Number.isInteger(a)||a<0||a>=AISLES||!Number.isInteger(bay)||bay<0||bay>=BAYS||f<0||f>=FLOORS)return false;
 r.floor=f;r.aisle=a;r.homeAisle=a;r.x=aisleX(a);r.z=bayZ(bay);r.placed=true;r.phase=r.carry>0?'shelf':'supply';r.target=-1;r.acc=0;r.liftY=0;r.bodyLift=0;r.source=null;
 if(robotBlocker(s,r,r.x,r.z))rescueStackedRobot(s,r);
 return true;
}
export function setRobotAisle(s,id,aisle){
 const r=s.robots.find(x=>x.id===id);
 if(!r||r.wrecked||!Number.isInteger(aisle)||aisle<0||aisle>=AISLES)return false;
 r.homeAisle=aisle;r.aisle=aisle;r.target=-1;r.acc=0;
 // Existing cargo is not destroyed by a reassignment.
 if(!r.carry)r.phase='supply';
 return true;
}
export function aisleComplete(s,f,a){
 for(let side=0;side<2;side++)for(let bay=0;bay<BAYS;bay++)for(let tier=0;tier<TIERS;tier++){
  if(s.fill[cellId(f,a,side,bay,tier)]<SLOTS)return false;
 }
 return true;
}
export function sellRobot(s,id){
 const index=s.robots.findIndex(r=>r.id===id);if(index<0)return 0;
 const [r]=s.robots.splice(index,1);if(r.giant)dropGiantCargo(s,r);const refund=Math.floor(r.paid*(r.wrecked?.25:.5));
 s.money+=refund;s.levels.robot=s.robots.filter(b=>!b.giant).length;s.levels.giantRobot=s.robots.filter(b=>b.giant).length;return refund;
}
export function deployLadder(s,f,a,bay){
 if(!s.ladderInventory.length||f<0||f>=FLOORS||a<0||a>=AISLES||bay<0||bay>=BAYS)return null;
 if(s.ladders.some(l=>l.floor===f&&l.aisle===a&&Math.abs(l.bay-bay)<=1))return null;
 const owned=s.ladderInventory.shift();
 const l={id:s.ladderNextId++,floor:f,aisle:a,bay,x:aisleX(a),z:bayZ(bay),kind:owned.kind,paid:owned.paid};
 s.ladders.push(l);return l;
}
export function stackLadder(s,id){
 const l=s.ladders.find(l=>l.id===id&&l.floor===s.floor);if(!l||l.stack||!s.ladderInventory.length)return null;
 l.stack=s.ladderInventory.shift();return l;
}
export function sellLadder(s,id){
 const i=s.ladders.findIndex(l=>l.id===id);if(i<0)return 0;
 const [l]=s.ladders.splice(i,1);const refund=Math.floor(l.paid/2)+(l.stack?Math.floor(l.stack.paid/2):0);
 s.money+=refund;for(const part of [l,l.stack].filter(Boolean))s.levels[part.kind]=Math.max(0,s.levels[part.kind]-1);return refund;
}
export function sellBelt(s,f,a,segment){
 if(!Number.isInteger(segment)||segment!==s.belts[f]?.[a]-1)return 0;
 const carried=s.beltItems[f][a][segment]||0;
 if(carried)s.stockPiles.push({
  floor:f,aisle:a,x:aisleX(a)+2.1,z:bayZ(BAYS-1-segment),count:carried
 });
 s.beltItems[f][a][segment]=0;
 s.beltStock[f][a]-=carried;
 s.belts[f][a]--;const cost=s.beltReceipts[f][a].pop()||12;
 if(s.belts[f][a]===0)s.beltTimers[f][a]=0;
 const refund=Math.floor(cost/2);s.money+=refund;return refund;
}
// One aisle = 2 sides × 30 bays × 4 heights × 4 packages.
export const itemsPerAisle=2*BAYS*TIERS*SLOTS;
export const PALLET_FRACTIONS=[1/20,1/16,1/8,1/4,1/2,1];
export const palletCapacity=s=>Math.min(itemsPerAisle,Math.ceil(itemsPerAisle*PALLET_FRACTIONS[Math.max(0,Math.min(5,s.levels.palletCapacity||0))])+4*(s.levels.warehouseLogistics||0));
export function palletAtSupply(s){const p=s.pallet;return p.floor===s.floor&&(Math.hypot(p.x-DOCK.x,p.z-DOCK.z)<=9||!!nearestWarehouseCrate(p.x,p.z,4.8));}
export function loadPallet(s){
 const p=s.pallet;
 // Warehouse cargo is collected explicitly, never generated by a giant robot.
 if(!palletAtSupply(s))return 0;
 const amount=palletCapacity(s)-p.load;if(amount<=0)return 0;
 p.load+=amount;return amount; // warehouse has an unlimited supply, not belts
}
export const palletSpeed=s=>4.2*[1,1.25,1.5,2,3][Math.max(0,Math.min(4,s.levels.palletSpeed||0))];
export function drivePallet(s,forward,turn,dt,canTravel=null,viewYaw=0){
 const p=s.pallet;if(!p.driving||dt<=0)return false;
 const licensed=!!s.levels.palletLicense, f=Math.max(-1,Math.min(1,forward)),side=Math.max(-1,Math.min(1,turn));
 const speed=palletSpeed(s), length=licensed?Math.max(1,Math.hypot(f,side)):1;
 if(licensed)p.yaw=viewYaw;else p.yaw+=side*dt*1.3;
 const dx=(licensed?(-Math.sin(viewYaw)*f+Math.cos(viewYaw)*side)/MAP_WIDTH_MULTIPLIER:Math.sin(p.yaw)*f)*dt*speed/length;
 const dz=(licensed?-Math.cos(viewYaw)*f-Math.sin(viewYaw)*side:-Math.cos(p.yaw)*f)*dt*speed/length;
 const valid=(x,z)=>x>=MEGA.left+1&&x<=MEGA.right-1&&z>=MEGA.front+1&&z<=MEGA.back-1&&(!canTravel||canTravel(x,z));
 const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.18)),ox=p.x,oz=p.z;
 for(let i=0;i<n;i++){if(valid(p.x+dx/n,p.z))p.x+=dx/n;if(valid(p.x,p.z+dz/n))p.z+=dz/n;}
 return p.x!==ox||p.z!==oz;
}
export function unloadPallet(s){
 const p=s.pallet;if(!p.load)return 0;
 const aisle=Math.round((p.x-8)/10);
 if(p.floor!==s.floor||aisle<0||aisle>=AISLES||Math.abs(p.x-aisleX(aisle))>3.5||p.z<10||p.z>REAR_WALK+1.65)return 0;
 const pile=s.stockPiles.find(q=>q.floor===p.floor&&q.aisle===aisle&&Math.hypot(p.x-q.x,p.z-q.z)<5);
 if(pile)pile.count+=p.load;
 else s.stockPiles.push({floor:p.floor,aisle,x:aisleX(aisle)+2.5,z:p.z,count:p.load});
 const amount=p.load;p.load=0;return amount;
}
export function takePile(s,index,count=1){
 const p=s.stockPiles[index];if(!p||p.count<=0||count<=0)return 0;
 const n=Math.min(p.count,count);p.count-=n;
 if(p.count===0)s.stockPiles.splice(index,1);
 return n;
}
export function deployClaw(s,f,a,bay){
 if(!s.clawInventory.length||f<0||f>=FLOORS||a<0||a>=AISLES||bay<0||bay>=BAYS)return null;
 if(s.claws.some(c=>!c.freeBeltId&&c.floor===f&&c.aisle===a&&c.bay===bay&&Math.hypot(c.x-(aisleX(a)+2.1),c.z-bayZ(bay))<.8))return null;
 const paid=s.clawInventory.shift().paid;
 const claw={id:s.clawNextId++,floor:f,aisle:a,bay,x:aisleX(a)+2.1,z:bayZ(bay),paid,timer:0};
 s.claws.push(claw);return claw;
}
export function sellClaw(s,id){
 const i=s.claws.findIndex(c=>c.id===id);
 if(i<0)return 0;
 const [claw]=s.claws.splice(i,1);
 const refund=Math.floor(claw.paid/2);
 s.money+=refund;
 s.levels.itemClaw=Math.max(0,(s.levels.itemClaw||0)-1);
 return refund;
}
export function rotateBelt(s,f,a,segment){
 if(!Number.isInteger(segment)||segment<0||segment>=s.belts[f]?.[a])return -1;
 return s.beltDirection[f][a][segment]=(s.beltDirection[f][a][segment]+1)%4;
}
// Every physical conveyor segment holds at most THREE items. Segments are
// ordered 0 (rear loading end) → n-1 (front unload end).
export const beltSegmentCount=(s,f,a,seg)=>s.beltItems[f]?.[a]?.[seg]||0;
export function clawReceivingSegment(s,claw){
 const n=s.belts[claw.floor]?.[claw.aisle]||0;
 if(!n)return -1;
 let best=-1,dist=2.6;
 for(let seg=0;seg<n;seg++){
  const d=Math.hypot(claw.x-(aisleX(claw.aisle)+1.4),
       claw.z-bayZ(BAYS-1-seg));
  if(d<=dist){best=seg;dist=d;}
 }
 return best;
}
export function beltInput(s,claw){
 const seg=clawReceivingSegment(s,claw);
 return seg>=0 && s.beltItems[claw.floor][claw.aisle][seg]<BELT_CAPACITY;
}
export function nearestClawSource(s,claw){
 // Adjacent stock only; distant aisles cannot magically supply a claw.
 const choices=[];
 // Existing warehouse-fed claws retain their receiving service after relocation.
 // No new player-placed claw receives this entitlement.
 if(claw.warehouseFeed===true&&claw.freeBeltId&&s.freeBelts.some(b=>b.id===claw.freeBeltId&&b.floor===claw.floor))choices.push({type:'dock',distance:0});
 const dockDistance=Math.hypot(claw.x-DOCK.x,claw.z-DOCK.z);
 // The dock shifted left by 3.3m with the portal; preserve the original
 // first-aisle receiving claw's usable feed reach instead of silently
 // breaking purchased conveyors in old games.
 if(claw.floor===s.floor&&dockDistance<=14)
  choices.push({type:'dock',distance:dockDistance});
 for(const crate of WAREHOUSE_CRATE_SOURCES){
  const distance=Math.hypot(claw.x-crate.x,claw.z-crate.z);
  if(distance<=4.6)choices.push({type:'crate',crateId:crate.id,distance});
 }
 for(let i=0;i<s.stockPiles.length;i++){
  const p=s.stockPiles[i];
  const d=Math.hypot(p.x-claw.x,p.z-claw.z);
  if(p.floor===claw.floor&&p.count>0&&d<=4.6)
   choices.push({type:'pile',index:i,distance:d});
 }
 choices.sort((a,b)=>a.distance-b.distance);
 return choices[0]||null;
}
function moveBeltItemsOneStep(s,onTransfer=null){
 // Snapshot and reserve incoming spaces. No packages can jump multiple
 // sections in a single tick, and even a simultaneously departing package
 // cannot falsely create space on a full destination.
 const moves=[],reserved=new Map();
 for(let f=0;f<FLOORS;f++)for(let a=0;a<AISLES;a++){
  const n=s.belts[f][a];if(!n)continue;
  for(let seg=n-1;seg>=0;seg--){
   if(!s.beltItems[f][a][seg])continue;
   const direction=s.beltDirection[f][a][seg]||0;
   let destA=a,destSeg=seg;
   if(direction===0)destSeg++;
   else if(direction===1)destA++;
   else if(direction===2)destSeg--;
   else if(direction===3)destA--;
   if(destA<0||destA>=AISLES||destSeg<0||
      destSeg>=(s.belts[f][destA]||0))continue;
   const key=f+':'+destA+':'+destSeg;
   const used=reserved.get(key)||0;
   if(s.beltItems[f][destA][destSeg]+used>=BELT_CAPACITY)continue;
   reserved.set(key,used+1);moves.push([f,a,seg,destA,destSeg]);
  }
 }
 for(const [f,a,seg,toA,toSeg] of moves){
  s.beltItems[f][a][seg]--;
  s.beltItems[f][toA][toSeg]++;
  s.beltStock[f][a]--;s.beltStock[f][toA]++;
  if(onTransfer)onTransfer({type:'legacy',floor:f,fromAisle:a,fromSegment:seg,toAisle:toA,toSegment:toSeg});
 }
 return moves.length;
}
export function advanceBelts(s,dt,onTransfer=null){
 if(!Number.isFinite(dt)||dt<=0)return 0;
 let delivered=0;
 // Small deterministic substeps interleave pickup and movement even in the
 // accelerated 30-run simulations. Blocked cranes never accrue a burst queue.
 while(dt>0){
  const delta=Math.min(dt,.4);dt-=delta;
  s.beltFlowTimer+=delta;
  while(s.beltFlowTimer>=BELT_MOVE_SECONDS/(1+(s.levels.beltMotor||0)*.12)){
   s.beltFlowTimer-=BELT_MOVE_SECONDS/(1+(s.levels.beltMotor||0)*.12);
   moveBeltItemsOneStep(s,onTransfer);
   moveFreeBeltsOneStep(s,onTransfer);
  }
  for(const claw of s.claws){
   const free=claw.freeBeltId?s.freeBelts.find(b=>b.id===claw.freeBeltId):null;
   const seg=free?-1:clawReceivingSegment(s,claw);
   const canReceive=free?free.items<BELT_CAPACITY:seg>=0&&beltInput(s,claw);
   const source=canReceive?nearestClawSource(s,claw):null;
   if(!source){claw.timer=0;continue;}
   claw.timer+=delta;
   if(claw.timer<CLAW_PICK_SECONDS/(1+(s.levels.clawCycle||0)*.12))continue;
   const current=nearestClawSource(s,claw);
   if(!current||!(free?free.items<BELT_CAPACITY:beltInput(s,claw))){claw.timer=0;continue;}
   if(current.type==='pile'&&!takePile(s,current.index,1)){
    claw.timer=0;continue;
   }
   claw.timer-=CLAW_PICK_SECONDS/(1+(s.levels.clawCycle||0)*.12);
   if(free)free.items++;
   else {s.beltItems[claw.floor][claw.aisle][seg]++;s.beltStock[claw.floor][claw.aisle]++;}
   delivered++;
  }
 }
 return delivered;
}
export function beltPickupSegment(s,f,a){
 const n=s.belts[f]?.[a]||0;
 for(let i=n-1;i>=0;i--)if(s.beltItems[f][a][i]>0)return i;
 return -1;
}
export function takeBelt(s,f,a,segment=null){
 if(!s.belts[f]?.[a]||!s.beltStock[f][a])return false;
 // Player/robot collects from the farthest occupied reachable section.
 const seg=segment===null?beltPickupSegment(s,f,a):segment;
 if(seg<0||seg>=s.belts[f][a]||!s.beltItems[f][a][seg])return false;
 s.beltItems[f][a][seg]--;s.beltStock[f][a]--;return true;
}

// Independent per-floor crab clocks run during active gameplay, even when the
// player is on another floor. All randomness is seeded and persists in saves.
export const completedFloors=s=>Array.from({length:FLOORS},(_,f)=>floorStocked(s,f)===itemsPerFloor).filter(Boolean).length;
// Developer-only appearance/raid override; auto keeps the genuine 7-floor
// unlock intact. Regular mode ignores stored developer overrides entirely.
export function setDeveloperCrab(s,mode){
 if(!['on','off','auto'].includes(mode))return false;
 s.crab.devOverride=mode;return true;
}
export function crabEnabled(s,developer=false){
 if(s.levels.crabKing===1)return true; // A tamed crab remains available even on completed floors.
 if(developer&&s.crab.devOverride==='off')return false;
 if(developer&&s.crab.devOverride==='on')return true;
 if(!s.crab.unlocked&&crabEligible(s.stocked))s.crab.unlocked=true;
 return s.crab.unlocked;
}
function crabRandom(s){
 let x=s.crab.seed>>>0;x^=x<<13;x^=x>>>17;x^=x<<5;
 s.crab.seed=(x>>>0)||0x8d129bb5;return s.crab.seed;
}
export function performCrabSwing(s,f,aisle=null,bay=null,developer=false){
 if(s.levels.crabKing||!crabEnabled(s,developer)||f<0||f>=FLOORS||floorStocked(s,f)>=itemsPerFloor)return null;
 const a=aisle===null?crabRandom(s)%AISLES:Math.max(0,Math.min(AISLES-1,Math.floor(aisle)));
 const b=bay===null?4+crabRandom(s)%(BAYS-9):Math.max(1,Math.min(BAYS-2,Math.floor(bay)));
 let fallen=0;const destroyed=[];
 for(let bb=b-1;bb<=b+1;bb++)for(let side=0;side<2;side++)for(let tier=0;tier<TIERS;tier++){
  const id=cellId(f,a,side,bb,tier);
  fallen+=s.fill[id];s.fill[id]=0;
 }
 s.stocked-=fallen;
 for(const robot of s.robots){
  if(!robot.placed||robot.floor!==f||robot.wrecked)continue;
  if(Math.abs(robot.x-aisleX(a))>3.1||Math.abs(robot.z-bayZ(b))>4.5)continue;
  if(robot.giant)dropGiantCargo(s,robot);robot.wrecked=true;robot.broken=true;robot.repairProgress=0;robot.carry=0;
  robot.target=-1;robot.source=null;robot.liftY=0;
  destroyed.push(robot.id);
 }
 if(fallen){
  for(const side of [-1,1]){
   const count=Math.floor(fallen/2)+(side===1?fallen%2:0);
   if(!count)continue;
   const x=aisleX(a)+side*1.5,z=bayZ(b)+side*.75;
   let pile=s.stockPiles.find(p=>p.crabDebris&&p.floor===f&&p.aisle===a&&Math.abs(p.z-z)<2&&Math.sign(p.x-aisleX(a))===side);
   if(!pile&&s.stockPiles.length>=145)pile=s.stockPiles.find(p=>p.crabDebris&&p.floor===f);
   if(pile)pile.count+=count;
   else s.stockPiles.push({floor:f,aisle:a,x,z,count,crabDebris:true});
  }
 }
 const event={floor:f,aisle:a,bay:b,fallen,robots:destroyed,number:++s.crab.attacks[f]};
 const patrol=s.crab.patrol[f];patrol.targetAisle=a;patrol.targetZ=bayZ(b);patrol.roamTimer=0;
 s.crab.recent.push(event);s.crab.recent=s.crab.recent.slice(-8);
 return event;
}
// All crab mounting/movement is pure gameplay state; the 3D model only follows.
export const crabTamed=s=>s.levels.crabKing===1;
export function moveTamedCrab(s,f,forward,side,dt,yaw=0){
 if(!crabTamed(s)||!Number.isInteger(f)||f<0||f>=FLOORS||!Number.isFinite(dt)||dt<=0)return false;
 const p=s.crab.patrol[f],length=Math.hypot(forward,side);
 if(length<=0)return false;
 const distance=Math.min(dt,.1)*6.3/length;
 const dx=(-Math.sin(yaw)*forward+Math.cos(yaw)*side)*distance;
 const dz=(-Math.cos(yaw)*forward-Math.sin(yaw)*side)*distance;
 const x=Math.max(aisleX(0),Math.min(aisleX(AISLES-1),p.x+dx));
 const z=Math.max(9.5,Math.min(LAST_BAY,p.z+dz));
 if(x===p.x&&z===p.z)return false;
 p.x=x;p.z=z;p.aisle=Math.max(0,Math.min(AISLES-1,Math.round((x-8)/10)));
 p.targetAisle=p.aisle;p.targetZ=p.z;p.roamTimer=90;
 return true;
}
export function advanceCrab(s,seconds,developer=false,riddenFloor=-1){
 if(!Number.isFinite(seconds)||seconds<=0)return [];
 if(!crabEnabled(s,developer))return [];
 // Ownership stops raids globally, including every unloaded floor.
 const tamed=!!s.levels.crabKing;
 const delta=Math.min(seconds,7200),events=[];
 for(let f=0;f<FLOORS;f++){
  if(tamed&&f===riddenFloor)continue; // Player steering has priority over AI.
  if(floorStocked(s,f)>=itemsPerFloor&&!tamed)continue;
  if(!tamed)s.crab.elapsed[f]+=delta;
  while(!tamed&&s.crab.elapsed[f]>=CRAB_ATTACK_SECONDS){
   s.crab.elapsed[f]-=CRAB_ATTACK_SECONDS;
   const event=performCrabSwing(s,f,null,null,developer);if(event)events.push(event);
  }
  // The animal walks freely across the front crosswalk and down each
  // aisle, even when a belt occupies its path. Shelves/conveyors never
  // constrain this creature; raid timing and product rules remain independent.
  const p=s.crab.patrol[f],step=delta*1.20;
  p.roamTimer=Math.max(0,(p.roamTimer??45)-delta);
  const arrived=Math.abs(p.x-aisleX(p.targetAisle))<.18&&Math.abs(p.z-p.targetZ)<.18;
  // Never wait motionless for the old 35-100s random timer once a patrol
  // destination is reached. Immediately choose another waypoint instead.
  if(arrived||p.roamTimer<=0){
   const oldAisle=p.targetAisle;
   let next=crabRandom(s)%AISLES;
   if(next===oldAisle)next=(next+1+crabRandom(s)%(AISLES-1))%AISLES;
   p.targetAisle=next;
   p.targetZ=14+crabRandom(s)%Math.floor(LAST_BAY-14);
   p.roamTimer=Math.max(65,(Math.abs(p.x-aisleX(next))+Math.abs(p.z-9.5)+Math.abs(p.targetZ-9.5))/1.2+20)+crabRandom(s)%30;
  }
  const targetX=aisleX(p.targetAisle);
  const approachingDifferentAisle=Math.abs(p.x-targetX)>.18;
  if(approachingDifferentAisle&&p.z>9.65){
   p.z=Math.max(9.5,p.z-step);
  }else if(approachingDifferentAisle){
   p.x+=Math.max(-step,Math.min(step,targetX-p.x));
   p.z=9.5;
  }else{
   p.x=targetX;p.aisle=p.targetAisle;
   p.z+=Math.max(-step,Math.min(step,p.targetZ-p.z));
  }
 }
 return events;
}

export const remaining=s=>TOTAL_ITEMS-s.stocked;
export const canOpenStore=s=>s.stocked===TOTAL_ITEMS&&remaining(s)===0;
export function floorStocked(s,f){return f===0?s.stocked:0;}
export const itemsPerFloor=CELLS_PER_FLOOR*SLOTS;
// Robot lane routing. Transitions between aisles happen only in the open
// rear crosswalk, away from high-bay shelves and rear warehouse pallets.
export const REAR_CROSSWALK=REAR_WALK;
// Compatibility entrypoint for previous crowd regressions. Unlike the
// old soft repulsion this NEVER shoves a moving robot through another one:
// it only repairs an already-fused position from a legacy save.
export function separateStocker(s,r,dt){
 return rescueStackedRobot(s,r)?1:0;
}
function robotServicePoint(r,target,canMove,range=1.55){
 const valid=(x,z)=>robotWalkable(x,z)&&(!canMove||canMove(x,z));
 if(valid(target.x,target.z))return target;
 const candidates=[];for(const radius of [.75,1.05,1.3,1.55,2,2.6]){if(radius>range)break;for(let i=0;i<16;i++){const a=i*Math.PI/8,x=target.x+Math.cos(a)*radius,z=target.z+Math.sin(a)*radius;if(valid(x,z))candidates.push({x,z,d:Math.hypot(x-r.x,z-r.z)+radius*.3});}}
 candidates.sort((a,b)=>a.d-b.d);return candidates[0]||null;
}
function approach(s,r,x,z,dt,speed,canMove=null){
 let gx=x,gz=z;
 const crossing=Math.abs(r.x-x)>2.2&&Math.round((r.x-8)/10)!==Math.round((x-8)/10);
 if(crossing&&r.z<REAR_CROSSWALK-.35){
  gx=r.x;gz=REAR_CROSSWALK;
 }else if(crossing){
  gx=x;gz=REAR_CROSSWALK;
 }
 r.navGoal={x:gx,z:gz};walkRobotAround(s,r,gx,gz,dt,speed,canMove);
 // Stock sources can be collected from just beyond one body diameter,
 // keeping multiple workers from insisting on one identical center point.
 // Shelf targets still require precise positioning and the usual lift rules.
 const range=r.phase==='supply'?1.35:.31;
 const reached=Math.hypot(x-r.x,z-r.z)<range;if(reached)r.navGoal=null;return reached;
}
export function robotPlatformFor(s,id){
 const {floor,aisle,bay,tier}=decode(id);
 if(tier<2||!s.levels.robotLift)return null;
 const minimum=tier===2?3.45:8.95;
 return (s.platforms||[]).find(p=>p.floor===floor&&!p.mounted&&p.liftHeight>=minimum&&
  Math.abs((p.x??aisleX(p.aisle))-aisleX(aisle))<=1.85&&
  Math.abs(p.z-bayZ(bay))<=2.75)||null;
}
export function robotLadderFor(s,id){
 const {floor,aisle,bay,tier}=decode(id);
 if(tier<2)return null;
 return s.ladders.find(l=>l.floor===floor&&l.aisle===aisle&&shelfModule(l.bay)===shelfModule(bay)&&(tier===2||stackedLadderTop(s.levels.ladderPlus,l.stack)>=10.25))||null;
}
export function robotAccessFor(s,id){
 const {aisle,bay,tier}=decode(id);
 if(tier<2)return {x:aisleX(aisle),z:bayZ(bay),base:0,body:tier===1?ROBOT_BODY_EXTENSION:0};
 const ladder=robotLadderFor(s,id);
 if(ladder)return {x:ladder.x,z:ladder.z,base:tier===2?4.75:stackedLadderTop(s.levels.ladderPlus,ladder.stack),body:ROBOT_BODY_EXTENSION,ladder};
 const platform=robotPlatformFor(s,id);
 if(platform)return {x:platform.x??aisleX(platform.aisle),z:platform.z,base:platform.liftHeight+1.3,body:ROBOT_BODY_EXTENSION,platform};
 return null;
}
export function robotCanReach(s,r,id){return !!robotAccessFor(s,id);}
export function robotTarget(s,r){
 // Work on the player-selected aisle until that WHOLE aisle is finished.
 // Then advance to the next unfinished aisle in ascending cyclic order.
 const preferred=r.aisle??0;
 let a=preferred;
 if(aisleComplete(s,r.floor,a)){
  let candidate=-1;
  for(let offset=1;offset<AISLES;offset++){
   const next=(a+offset)%AISLES;
   if(!aisleComplete(s,r.floor,next)){candidate=next;break;}
  }
  if(candidate<0)return -1;
  a=candidate;r.aisle=a;r.homeAisle=a;
 }
 // Reserve a different destination for each active stocker where possible.
 // Otherwise a crowd of robots all selects the exact same nearest rack cell,
 // converges onto identical coordinates and visibly vibrates without moving.
 const claims=s.robots.filter(other=>other!==r&&other.placed&&!other.wrecked&&
  other.floor===r.floor&&other.phase==='shelf'&&other.carry>0&&other.target>=0)
  .map(other=>({id:other.target,...decode(other.target)}));
 let choice=-1,best=Infinity;
 for(let bay=0;bay<BAYS;bay++)for(let side=0;side<2;side++)for(let tier=0;tier<TIERS;tier++){
  const id=cellId(r.floor,a,side,bay,tier);
  if(s.fill[id]>=SLOTS||!robotCanReach(s,r,id))continue;
  const crowdPenalty=claims.reduce((sum,c)=>{
   if(c.floor!==r.floor||c.aisle!==a)return sum;
   if(c.id===id)return sum+600; // don't stack on the same exact cell
   if(c.bay===bay)return sum+12; // spread over several rack bays first
   if(Math.abs(c.bay-bay)===1)return sum+2;
   return sum;
  },0);
  const distance=Math.abs(r.x-aisleX(a))*1.8+Math.abs(r.z-bayZ(bay))+tier*.12+crowdPenalty;
  if(distance<best){best=distance;choice=id;}
 }
 // If inaccessible tall racks remain, wait for a ladder/lift upgrade instead
 // of silently leaving an incomplete aisle.
 return choice;
}
export function robotSource(s,r){
 const candidates=[{type:'dock',x:DOCK.x,z:REAR_CROSSWALK,aisle:-1},
  ...WAREHOUSE_CRATE_SOURCES.map(c=>({type:'crate',crateId:c.id,x:c.x,z:c.z-2.1,aisle:-1}))];
 for(let i=0;i<s.stockPiles.length;i++){const p=s.stockPiles[i];if(p.floor===r.floor&&p.count>0)candidates.push({type:'pile',x:p.x,z:p.z,index:i,aisle:p.aisle});}
 for(const belt of s.freeBelts){
  if(belt.floor===r.floor&&belt.items>0)candidates.push({type:'freeBelt',id:belt.id,x:belt.x,z:belt.z,aisle:Math.max(0,Math.min(AISLES-1,Math.round((belt.x-8)/10)))});
 }
 for(let a=0;a<AISLES;a++){
  const n=s.belts[r.floor][a];
  if(n&&s.beltStock[r.floor][a]>0){
   const seg=beltPickupSegment(s,r.floor,a);
   if(seg>=0)candidates.push({
    type:'belt',x:aisleX(a)+1.4,z:bayZ(BAYS-1-seg),aisle:a,segment:seg
   });
  }
 }
 candidates.sort((u,v)=>{
  // Prefer a nearby free station over the one every other worker is trying
  // to enter. This prevents the old spawn-time traffic jam at a single crate.
  const metric=p=>{
   const pressure=s.robots.reduce((sum,other)=>{
    if(other===r||other.floor!==r.floor||!other.placed||other.wrecked||other.broken||other.phase!=='supply')return sum;
    if(other.source?.type===p.type&&other.source?.crateId===p.crateId)return sum+4;
    if(Math.hypot(other.x-p.x,other.z-p.z)<1.7)return sum+1.5;
    return sum;
   },0);
   return Math.abs(p.x-r.x)*1.3+Math.abs(p.z-r.z)+pressure;
  };
  return metric(u)-metric(v);
 });
 // Physical queue positions replace the old jittering ID-offset sources.
 const available=candidates.filter(p=>!r.navSkip||p.type!==r.navSkip.type||(p.type==='freeBelt'?p.id!==r.navSkip.id:p.aisle!==r.navSkip.aisle||p.segment!==r.navSkip.segment));
 return available[0]||candidates[0];
}
export const ROBOT_BREAKDOWN_RANGES=[[30,50],[50,100],[200,300],[500,1000],null];
export function nextRobotBreakpoint(s,r){
 const level=Math.max(0,Math.min(4,s.levels.robotReliability||0));
 const range=ROBOT_BREAKDOWN_RANGES[level];
 if(!range)return Infinity;
 // Deterministic, reproducible cycle with a different interval for each bot.
 const [low,high]=range,seed=((r.id*2654435761)^(r.breakdowns*2246822519))>>>0;
 return low+(seed%(high-low+1));
}
export const ROBOT_REPAIR_SECONDS=6;
export const repairRange=s=>3.2+.35*(s.levels.repairTraining||0);
export function resetRobotRepair(s,id){
 const bot=s.robots.find(r=>r.id===id);
 if(!bot||!bot.broken||bot.wrecked)return false;
 bot.repairProgress=0;return true;
}
// Continuous seconds of actual held-E work, not discrete key presses. The game
// cancels partial progress on release, lost focus, moving away or switching bots.
export function repairRobot(s,id,elapsed=0){
 const bot=s.robots.find(r=>r.id===id);
 if(!bot||!bot.broken||bot.wrecked)return false;
 const dt=Math.max(0,Math.min(ROBOT_REPAIR_SECONDS,Number(elapsed)||0));
 if(dt===0)return false;
 bot.repairProgress=Math.min(ROBOT_REPAIR_SECONDS,(bot.repairProgress||0)+dt);
 if(bot.repairProgress+1e-6<ROBOT_REPAIR_SECONDS)return true;
 bot.broken=false;bot.repairProgress=0;bot.stockedSinceService=0;bot.breakAt=nextRobotBreakpoint(s,bot);
 return true;
}
export function botStep(s,r,dt,canMove=null,watchDt=dt){
 if(r.giant)return -1;
 r.navGoal=null;if(r.navSkip){r.navSkip.seconds-=watchDt;if(r.navSkip.seconds<=0)r.navSkip=null;}const result=botStepCore(s,r,dt,canMove);
 // Ignore legitimate FIFO waiting, breakdowns, shelf servicing and climbing.
 if(result>=0||r.broken||r.wrecked||!r.placed||r.phase==='supply'&&queueRank(s,r)>0||r.phase==='shelf'&&r.target<0){r.navWatch=null;return result;}
 const access=r.phase==='shelf'&&r.target>=0?robotAccessFor(s,r.target):null;
 const goal=r.navGoal;
 if(!goal||r.liftY>.05){r.navWatch=null;return result;}
 recoverRobotProgress(r,goal,watchDt,canMove?(x,z)=>canMove(x,z,access?.platform?.id,access?.ladder?.id):null,()=>{r.target=-1;r.navDetour=null;if(r.phase==='supply'){if(r.source?.type==='freeBelt'||r.source?.type==='belt')r.navSkip={type:r.source.type,id:r.source.id,aisle:r.source.aisle,segment:r.source.segment,seconds:30};releasePickup(r);}});
 return result;
}
function botStepCore(s,r,dt,canMove=null){
 if(!r.placed||dt<=0||r.broken||r.wrecked)return -1;
 // Other robots never obstruct movement; queue tickets alone serialize pickup.
 const descend=()=>{r.liftY=Math.max(0,(r.liftY||0)-dt*5);r.bodyLift=Math.max(0,(r.bodyLift||0)-dt*4);};
 if(!r.breakAt)r.breakAt=nextRobotBreakpoint(s,r);
 if(r.phase==='supply'){descend();if(r.liftY>.05)return -1;}
 if(s.stocked===TOTAL_ITEMS){
  const f=nextRobotFloor(s);if(f<0)return -1;
  r.floor=f;r.x=aisleX(r.aisle??0);r.z=REAR_CROSSWALK;
  r.phase='supply';r.target=-1;r.carry=0;r.source=null;
 }
 const speed=3.4+s.levels.robotSpeed*.38+(s.levels.warehouseFocus||0)*.15;
 if(r.phase==='supply'){
  // A committed FIFO ticket survives every movement frame and save/reload.
  // Robots cannot repeatedly reselect the same dock and fuse into a pile.
  if(!r.source?.queueKey||!pickupAvailable(s,r.source,r.floor)){
   releasePickup(r);
   reservePickup(s,r,robotSource(s,r));
  }
  const source=r.source;
  if(!source)return -1;
  const rank=queueRank(s,r);
  if(rank<0)return -1;
  if(rank>=ACTIVE_QUEUE_SLOTS){
   // Full station: overflow stays on the worker's aisle until a position
   // opens up; there is never a swarm approaching a single inventory pile.
   return -1;
  }
  const target=queueWaitingPoint(r,rank);
  const permitted=canMove?(x,z)=>canMove(x,z,null):null;
  // Belt centers are solid. Choose a reachable service point at the edge.
  const standing=robotServicePoint(r,target,permitted,rank===0?1.55:2.8);
  if(!standing){r.navGoal={x:target.x,z:target.z};return -1;}
  const reached=approach(s,r,standing.x,standing.z,dt,speed,permitted);
  if(rank!==0||!reached||!canCollectPickup(s,r,dt))return -1;
  if(source.type==='belt'&&!takeBelt(s,r.floor,source.aisle,source.segment)){
   releasePickup(r);return -1;
  }
  if(source.type==='freeBelt'&&!takeFreeBelt(s,source.id)){
   releasePickup(r);return -1;
  }
  if(source.type==='pile'&&!takePile(s,source.index,1)){
   releasePickup(r);return -1;
  }
  r.carry=source.type==='dock'||source.type==='crate'?8:1;
  r.phase='shelf';r.target=-1;releasePickup(r);
  return -1;
 }
 if(r.target<0||s.fill[r.target]>=SLOTS||!robotCanReach(s,r,r.target)){
   r.target=robotTarget(s,r);
   if(r.target<0){descend();return -1;}
 }
 const access=robotAccessFor(s,r.target);if(!access){descend();r.target=-1;return -1;}
 // A placed ladder or conveyor may occupy the exact lower shelf target.
 // Approach from a clear part of the same aisle rather than getting stuck.
 if(!access.ladder&&!access.platform&&canMove&&!canMove(access.x,access.z,null,null)){
  const {side}=decode(r.target),sg=side===0?-1:1;
  const candidates=[[sg*1.15,0],[-sg*1.15,0],[sg*1.15,.95],[-sg*1.15,-.95],[0,.95],[0,-.95]];
  const free=candidates.find(([dx,dz])=>canMove(access.x+dx,access.z+dz,null,null));
  if(free){access.x+=free[0];access.z+=free[1];}
 }
 const goalX=access.x,goalZ=access.z;
 const atAccess=Math.hypot(goalX-r.x,goalZ-r.z)<.31;
 if(!atAccess&&(r.liftY||0)>.05){descend();return -1;}
 if(atAccess||approach(s,r,goalX,goalZ,dt,speed,canMove?(x,z)=>canMove(x,z,access.platform?.id??null,access.ladder?.id??null):null)){
  const rise=(value,target,rate)=>value<target?Math.min(target,value+dt*rate):Math.max(target,value-dt*rate);
  r.liftY=rise(r.liftY||0,access.base,4.5);
  r.bodyLift=rise(r.bodyLift||0,access.body,3);
  if(Math.abs(r.liftY-access.base)>.05||Math.abs(r.bodyLift-access.body)>.05)return -1;
  r.acc+=dt*(.7+s.levels.robotSpeed*.16)*(1+(s.levels.robotEfficiency||0)*.1);
  if(r.acc>=1){
   r.acc-=1;
   // Last-moment rule guard: the physical access equipment must still exist.
   if(!robotCanReach(s,r,r.target)){r.target=-1;descend();return -1;}
   if(place(s,r.target,true,r)){
     const done=r.target;r.carry--;
     s.cursor[r.floor]=(done-r.floor*CELLS_PER_FLOOR+1)%CELLS_PER_FLOOR;
     r.target=-1;if(r.carry<=0)r.phase='supply';
     r.stockedSinceService=(r.stockedSinceService||0)+1;
     if(r.stockedSinceService>=r.breakAt&&Number.isFinite(r.breakAt)){
       r.broken=true;r.breakdowns=(r.breakdowns||0)+1;r.repairProgress=0;
     }
     return done;
   }
  }
 }else descend();
 return -1;
}

// Giant stockers consume only physically delivered pallet cargo, one product per placement.
export const GIANT_PLACEMENT=Object.freeze([Object.freeze({amount:50,seconds:5}),Object.freeze({amount:100,seconds:7}),Object.freeze({amount:200,seconds:10})]);
export const giantPlacement=s=>GIANT_PLACEMENT[Math.max(0,Math.min(2,s.levels.giantPlacement||0))];
export const giantCapacity=s=>palletCapacity(s)*2**Math.max(0,Math.min(3,s.levels.giantStorage||0));
export const GIANT_LOAD_RANGE=6;
export const giantDistance=(r,x,z)=>Math.hypot((x-r.x)*MAP_WIDTH_MULTIPLIER,z-r.z);
export function nearestGiant(s,x,z,floor=s.floor,range=GIANT_LOAD_RANGE){return s.robots.filter(r=>r.giant&&r.placed&&!r.wrecked&&r.floor===floor&&giantDistance(r,x,z)<=range).sort((a,b)=>giantDistance(a,x,z)-giantDistance(b,x,z))[0]||null;}
export function nearestGiantForPallet(s){const p=s.pallet;return nearestGiant(s,p.x,p.z,p.floor);}
export function giantStatus(s,r){const rate=giantPlacement(s),cargo=r.giantCargo||0;return {cargo,capacity:giantCapacity(s),amount:rate.amount,seconds:rate.seconds,remaining:Math.max(0,rate.seconds-(r.giantCycle||0)),state:r.wrecked?'Destroyed':r.broken?'Needs repair':!cargo?'Waiting for manual delivery':r.giantTransit?'Moving to next aisle':'Stocking batch'};}
export function loadGiantFromPallet(s,id){const p=s.pallet,r=nearestGiantForPallet(s);if(!p.driving||p.floor!==s.floor||!r||r.id!==id||r.giantTransit||p.load<=0)return 0;const n=Math.min(p.load,palletCapacity(s),Math.max(0,giantCapacity(s)-(r.giantCargo||0)));if(n<=0)return 0;if(!(r.giantCargo>0))r.giantCycle=0;p.load-=n;r.giantCargo=(r.giantCargo||0)+n;return n;}
function dropGiantCargo(s,r){const n=r.giantCargo||0;if(n>0){const pile=s.stockPiles.find(p=>p.floor===r.floor&&p.aisle===r.aisle&&Math.hypot(p.x-r.x,p.z-r.z)<5);if(pile)pile.count+=n;else s.stockPiles.push({floor:r.floor,aisle:r.aisle,x:r.x,z:r.z,count:n});}r.giantCargo=0;r.giantCycle=0;}
export function giantStep(s,r,dt,emit=()=>{}){
 if(!r.giant||!r.placed||!(dt>0)||s.stocked>=TOTAL_ITEMS)return 0;
 if(r.broken||r.wrecked||!(r.giantCargo>0)){r.giantCycle=0;return 0;}
 const cells=2*BAYS*TIERS;let n=0;
 if(r.giantTransit){const t=r.giantTransit;const move=(v,to)=>v+Math.sign(to-v)*Math.min(Math.abs(to-v),dt*12);
  if(t.stage===0){r.z=move(r.z,REAR_CROSSWALK);if(Math.abs(r.z-REAR_CROSSWALK)<.001)t.stage=1;}
  else if(t.stage===1){r.x=move(r.x,aisleX(t.aisle));if(Math.abs(r.x-aisleX(t.aisle))<.001)t.stage=2;}
  else {r.z=move(r.z,bayZ(BAYS-1));if(Math.abs(r.z-bayZ(BAYS-1))<.001){r.aisle=t.aisle;r.homeAisle=t.aisle;r.giantCursor=0;r.giantTransit=null;}}
  return 0;
 }
 const rate=giantPlacement(s);r.giantCycle=(r.giantCycle||0)+dt;
 // Products and earnings change only when a full placement cycle has elapsed.
 // A short final load still takes one full cycle; never invent missing products.
 while(r.giantCargo>0&&r.giantCycle+1e-8>=rate.seconds&&!r.giantTransit){
  r.giantCycle=Math.max(0,r.giantCycle-rate.seconds);const budget=Math.min(r.giantCargo,rate.amount);
  for(let i=0;i<budget;i++){
  let cursor=r.giantCursor||0,id=-1;
  while(cursor<cells){const bay=BAYS-1-Math.floor(cursor/(TIERS*2)),side=Math.floor(cursor/TIERS)%2,tier=cursor%TIERS;id=cellId(r.floor,r.aisle,side,bay,tier);if(s.fill[id]<SLOTS)break;cursor++;}
  r.giantCursor=cursor;
  if(cursor>=cells){if(!aisleComplete(s,r.floor,r.aisle)){r.giantCursor=0;r.giantCycle=0;break;}const next=Array.from({length:AISLES-1},(_,k)=>(r.aisle+k+1)%AISLES).find(a=>!aisleComplete(s,r.floor,a));if(next!==undefined)r.giantTransit={aisle:next,stage:0};r.giantCycle=0;break;}
  if(place(s,id,true,r)){r.giantCargo--;r.x=aisleX(r.aisle);r.z=bayZ(decode(id).bay);r.stockedSinceService=(r.stockedSinceService||0)+1;emit(id);n++;if(s.fill[id]>=SLOTS)r.giantCursor++;}
  }
 }
 if(!r.giantCargo)r.giantCycle=0;
 return n;
}

// Motorized platform ladder: a player-controlled vehicle, never an auto-stocker.
// The upright platform can be raised while occupied and driven with WASD while
// elevated; movement is clamped to a clear aisle and checks static obstacles in game.
export const platformsOnFloor=(s,floor=s.floor)=>(s.platforms||[]).filter(p=>p.floor===floor);
export function closestPlatform(s,x,z,floor=s.floor,maxDistance=3.6){
 let best=null,dist=maxDistance;
 for(const p of platformsOnFloor(s,floor)){
  const d=Math.hypot(x-(p.x??aisleX(p.aisle)),z-p.z);
  if(d<dist){best=p;dist=d;}
 }
 return best;
}
export function selectPlatform(s,id){
 const p=(s.platforms||[]).find(p=>p.id===id);
 if(!p)return false;
 for(const other of s.platforms)other.mounted=false;
 s.cart=p;p.mounted=true;
 return true;
}
export function drivePlatform(s,forward,side,dt,canTravel=null){
 if(!s.levels.cart||!s.cart.mounted||dt<=0)return false;
 const c=s.cart,speed=1.4+s.levels.cartSpeed*.31;
 const originX=c.x??aisleX(c.aisle);
 const dx=Math.max(-1,Math.min(1,side))*dt*speed;
 const dz=-Math.max(-1,Math.min(1,forward))*dt*speed;
 // Full WASD platform travel across aisles AND free store areas. Real obstacle
 // checks prevent cutting through shelves, other lifts or service counters.
 const permitted=(x,z)=>{
  if(x< -7||x>MEGA.right-3||z< -9||z>MEGA.back-3)return false;
  if((s.platforms||[]).some(p=>p.id!==c.id&&p.floor===c.floor&&Math.hypot((p.x??aisleX(p.aisle))-x,p.z-z)<1.95))return false;
  return !canTravel||!!canTravel(x,z);
 };
 let nx=originX,nz=c.z;
 if(permitted(originX+dx,c.z+dz)){nx+=dx;nz+=dz;}
 else{
  if(dx&&permitted(originX+dx,c.z))nx+=dx;
  if(dz&&permitted(nx,c.z+dz))nz+=dz;
 }
 if(nx===originX&&nz===c.z)return false;
 c.x=nx;c.z=nz;c.aisle=Math.max(0,Math.min(AISLES-1,Math.round((c.x-8)/10)));
 return true;
}
export function liftPlatform(s,up,dt){
 if(!s.levels.cart||!s.cart.mounted)return 0;
 s.cart.liftHeight=Math.max(0,Math.min(10.4,s.cart.liftHeight+Math.max(-1,Math.min(1,up))*dt*3.5));
 return s.cart.liftHeight;
}
export function cartStep(){return -1;} // Legacy API: no autonomous shelf stocking.
