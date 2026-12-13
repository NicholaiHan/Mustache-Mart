import {MEGA,LEGACY,LAST_BAY,REAR_WALK,legacyZone,legacyCellToMega,aisleCenter,bayCenter} from './mega-layout.mjs';
import {planMegaMigration} from './mega-save.mjs';
import {newState,loadState,serialize,UPGRADES,FREE_BELT_PITCH,FREE_BELT_LIMIT,DOCK} from './rules.mjs';
import {isBlocked} from './collision.mjs';
// Convert the old floor-local belts to physical free conveyors. The old
// storage keys are never written. Reject a conversion that would drop assets.
export function convertLegacySave(raw){
 const data=typeof raw==='string'?JSON.parse(raw):raw;
 const plan=planMegaMigration(data),fresh=newState(),pitch=FREE_BELT_PITCH;
 const assert=(ok,message)=>{if(!ok)throw Error('Legacy save conversion: '+message);};
 const snap=v=>Math.round(v/pitch)*pitch;
 const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
 const isSafe=(x,z,r=.72)=>!isBlocked(x,z,0,r);
 const occupied=new Set(),key=(x,z)=>Math.round(x/pitch)+':'+Math.round(z/pitch);
 const legacyId=new Map(),freeBelts=[];
 const oldFreeOriginal=new Map(),oldFreeSites=new Map();
 let next=Math.max(1,...plan.freeBelts.map(b=>Number(b.id)+1||1));
 function placeBelt(b,x,z,preferredX=null){
  const sx=snap(x),sz=snap(z);
  const points=[];
  if(preferredX!==null)points.push([preferredX,sz]);
  for(let ring=0;ring<=4;ring++)for(let dx=-ring;dx<=ring;dx++)for(let dz=-ring;dz<=ring;dz++){
   if(Math.max(Math.abs(dx),Math.abs(dz))===ring)points.push([sx+dx*pitch,sz+dz*pitch]);
  }
  const aisle=clamp(Math.round((x-8)/10),0,MEGA.aisles-1);
  const target=points.find(([xx,zz])=>xx>=-6&&xx<=MEGA.right-4&&zz>=-9&&zz<=MEGA.back-4&&
    Math.abs(xx-aisleCenter(aisle))<=2.0&&isSafe(xx,zz)&&!occupied.has(key(xx,zz)))||
    points.find(([xx,zz])=>xx>=-6&&xx<=MEGA.right-4&&zz>=-9&&zz<=MEGA.back-4&&isSafe(xx,zz)&&!occupied.has(key(xx,zz)));
  assert(target,'no unobstructed site for conveyor '+b.id);
  occupied.add(key(...target));const result={...b,floor:0,x:target[0],z:target[1]};freeBelts.push(result);return result;
 }
 // A single x-grid coordinate per old aisle preserves straight runs end to end.
 const track=a=>{
  const center=aisleCenter(a),p=snap(center+1.0);
  return Math.abs(p-center)<=1.8?p:snap(center);
 };
 for(const b of plan.beltSections){
  const id=next++,converted=placeBelt({id,dir:b.dir,items:b.items,paid:b.paid},b.x,b.z,track(b.aisle));
  legacyId.set(b.legacyFloor+':'+b.legacyAisle+':'+b.legacySegment,converted);
 }
 for(const b of plan.freeBelts){
  assert(Number.isInteger(b.id)&&b.id>0,'invalid free conveyor ID');
  const original=(data.freeBelts||[]).find(o=>o.id===b.id);
  assert(original,'missing original free conveyor');
  oldFreeOriginal.set(b.id,original);oldFreeSites.set(original.floor+':'+key(original.x,original.z),b.id);
  placeBelt(b,b.x,b.z);
 }
 assert(freeBelts.length<=FREE_BELT_LIMIT,'too many conveyors for supported save');
 const idSet=new Set(freeBelts.map(b=>b.id));assert(idSet.size===freeBelts.length,'duplicate conveyor ID');
 const oldFree=new Map(freeBelts.map(b=>[b.id,b]));
 const vectors=[[0,-1],[1,0],[0,1],[-1,0]];
 // Store original directed adjacency explicitly. Adjacent links remain ordinary
 // belts; links separated by racks or changed grid alignment use transfer lifts.
 for(const section of plan.beltSections){
  const [dx,dz]=vectors[section.dir];const from=legacyId.get(section.legacyFloor+':'+section.legacyAisle+':'+section.legacySegment);
  const dest=legacyId.get(section.legacyFloor+':'+(section.legacyAisle+dx)+':'+(section.legacySegment-dz));
  from.routeTo=dest?.id||0;from.routeProgress=0;
 }
 for(const [id,old] of oldFreeOriginal){
  const [dx,dz]=vectors[old.dir||0];const dest=oldFreeSites.get(old.floor+':'+key(old.x+dx*pitch,old.z+dz*pitch));
  const from=oldFree.get(id);from.routeTo=dest||0;from.routeProgress=0;
 }
 for(const from of freeBelts){const dest=oldFree.get(from.routeTo);if(!dest)continue;
  const dx=dest.x-from.x,dz=dest.z-from.z;
  const direction=vectors.findIndex(([x,z])=>Math.abs(dx-x*pitch)<.05&&Math.abs(dz-z*pitch)<.05);
  if(direction>=0)from.dir=direction;
 }
 const safePoint=(o,r=.6)=>{
  let a=Number.isInteger(o.aisle)?o.aisle:Math.round((o.x-8)/10);a=clamp(a||0,0,MEGA.aisles-1);
  const x=Number.isFinite(o.x)?o.x:aisleCenter(a),z=Number.isFinite(o.z)?o.z:bayCenter(o.bay||0);
  if(isSafe(x,z,r))return {...o,floor:0,x,z};
  const base=clamp(Math.round((z-13)/pitch),0,MEGA.bays-1);
  for(let d=0;d<MEGA.bays;d++)for(const b of [base+d,base-d])if(b>=0&&b<MEGA.bays){
   for(const dx of [0,-1.2,1.2]){const xx=aisleCenter(a)+dx,zz=bayCenter(b);
    if(isSafe(xx,zz,r))return {...o,floor:0,aisle:a,x:xx,z:zz};}
  }
  throw Error('Legacy equipment has no safe location');
 };
 const claws=[],clawInventory=plan.clawInventory.slice();
 for(const c of plan.claws){
  let belt=c.freeBeltId?oldFree.get(c.freeBeltId):null;
  if(!belt){
   let best=2.61;
   for(const section of plan.beltSections){
    if(section.legacyFloor!==c.legacyFloor||section.legacyAisle!==c.legacyAisle)continue;
    const distance=Math.hypot(section.x-c.x,section.z-c.z);
    if(distance<best){best=distance;belt=legacyId.get(section.legacyFloor+':'+section.legacyAisle+':'+section.legacySegment);}
   }
  }
  if(!belt||claws.some(other=>other.freeBeltId===belt.id)){clawInventory.push({paid:c.paid});continue;}
  const original=(data.claws||[]).find(o=>o.id===c.id)||{};
  const ox=Number.isFinite(original.x)?original.x:8+10*(original.aisle||0)+2.1,oz=Number.isFinite(original.z)?original.z:13+2.65*(original.bay||0);
  const warehouseFeed=Math.hypot(ox+1.8,oz-96)<=14||[[5.1,95.95],[9.4,95.95]].some(([x,z])=>Math.hypot(ox-x,oz-z)<=4.6);
  const pt=safePoint({...c,x:belt.x-1.1,z:belt.z+1.1},.45);
  claws.push({...pt,freeBeltId:belt.id,timer:0,warehouseFeed});
 }
 const robots=plan.robots.map(r=>({...safePoint(r,.45),source:null,phase:r.carry>0?'shelf':'supply',target:r.carry>0?r.target:-1}));
 const platforms=plan.platforms.map(p=>({...safePoint(p,.87),mounted:false}));
 const pallet=plan.pallet?{...safePoint(plan.pallet,.65),driving:false}:fresh.pallet;
 const patrolFloor=clamp(Number(data.floor)||0,0,LEGACY.floors-1);
 const patrol=data.crab?.patrol?.[patrolFloor],zone=legacyZone(patrolFloor);
 const mappedPatrol=patrol?{...patrol,aisle:clamp((patrol.aisle||0)+zone.aisleOffset,0,29),
  x:clamp((Number(patrol.x)||8)+zone.aisleOffset*10,8,298),
  z:clamp((Number(patrol.z)||15)+zone.bayOffset*pitch,9.5,LAST_BAY),
  targetAisle:clamp((patrol.targetAisle||0)+zone.aisleOffset,0,29),
  targetZ:clamp((Number(patrol.targetZ)||46)+zone.bayOffset*pitch,14,LAST_BAY)}:fresh.crab.patrol[0];
 const saved={...fresh,...plan.nextIds,version:5,floor:0,fill:plan.fill,money:plan.money??0,pending:plan.pending??0,levels:{...plan.levels,ladderPlus:plan.levels.ladderPlus===1?3:plan.levels.ladderPlus||0},
  freeBelts,freeBeltNextId:Math.max(next,Number(plan.nextIds.freeBeltNextId)||1),claws,clawInventory,
  ladders:plan.ladders,ladderInventory:plan.ladderInventory,stockPiles:plan.stockPiles.map(p=>safePoint(p,.3)),
  robots,platforms,cart:plan.cart?safePoint(plan.cart,.87):fresh.cart,pallet,activePlatformId:plan.activePlatformId,
  crab:{...fresh.crab,...plan.crab,patrol:[mappedPatrol],recent:[]},coinOffers:plan.coinOffers??fresh.coinOffers};
 if(!Array.isArray(data.ladderInventory)&&!Array.isArray(data.ladders))delete saved.ladderInventory,delete saved.ladders;
 const state=loadState(JSON.stringify(saved));
 const sum=(list,field)=>list.reduce((n,o)=>n+(Number(o[field])||0),0);
 assert(state.stocked===plan.stocked,'shelf stock mismatch');
 assert(state.money===Number(plan.money??0)&&state.pending===Number(plan.pending??0),'cash mismatch');
 assert(state.freeBelts.length===freeBelts.length&&sum(state.freeBelts,'items')===sum(freeBelts,'items')&&sum(state.freeBelts,'paid')===sum(freeBelts,'paid'),'conveyor mismatch');
 assert(state.claws.length+state.clawInventory.length===plan.claws.length+plan.clawInventory.length,'claw mismatch');
 assert(sum(state.claws,'paid')+sum(state.clawInventory,'paid')===sum(plan.claws,'paid')+sum(plan.clawInventory,'paid'),'claw purchase mismatch');
 assert(state.robots.length===Math.max(plan.robots.length,Number(plan.levels.robot)||0),'robot mismatch');
 assert(sum(state.robots,'carry')===sum(plan.robots,'carry'),'robot cargo mismatch');
 assert(state.stockPiles.length===plan.stockPiles.length&&sum(state.stockPiles,'count')===sum(plan.stockPiles,'count'),'loose stock mismatch');
 assert(state.pallet.load===(Number(plan.pallet?.load)||0),'pallet stock mismatch');
 for(const u of UPGRADES)if(plan.levels[u.id]!==undefined)assert(state.levels[u.id]===(u.id==='ladderPlus'&&plan.levels[u.id]===1?3:plan.levels[u.id]),'upgrade mismatch: '+u.id);
 assert(state.platforms.length===Math.max(plan.platforms.length,Number(plan.levels.cart)||0),'platform mismatch');
 assert(state.ladders.length===plan.ladders.length,'ladder mismatch');
 // Re-read the exact saved representation before exposing it to browser writes.
 const canonical=serialize(state),roundtrip=loadState(canonical);
 assert(roundtrip.stocked===state.stocked&&roundtrip.freeBelts.length===state.freeBelts.length,'reload mismatch');
 const loadedById=new Map(roundtrip.freeBelts.map(b=>[b.id,b]));
 for(const b of freeBelts)assert(loadedById.get(b.id)?.routeTo===b.routeTo,'routing link mismatch: '+b.id);
 for(const c of claws)assert(roundtrip.claws.find(o=>o.id===c.id)?.warehouseFeed===c.warehouseFeed,'receiving link mismatch');
 return canonical;
}
