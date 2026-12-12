import {MEGA,MEGA_CELLS,LEGACY,legacyCellToMega,legacyZone,legacyWorldPoint,migrateShelfFill,crabEligible,aisleCenter,bayCenter,REAR_SHIFT,REAR_WALK} from './mega-layout.mjs';
// Pure migration: never writes browser storage. Equipment from all floors
// is mapped explicitly; legacy paid belts are retained as separate sections
// for the later routing adapter rather than silently merged or discarded.
export function planMegaMigration(data){
 if(!data||![3,4].includes(data.version))throw new Error('Expected original V3/V4 save');
 const fill=migrateShelfFill(data.fill,data.version);
 const stocked=fill.reduce((a,b)=>a+b,0);
 const mapArray=(name,fn)=>(Array.isArray(data[name])?data[name]:[]).map(fn);
 const floorOf=obj=>Number.isInteger(obj.floor)?obj.floor:0;
 const mapEquipment=obj=>{
  const f=floorOf(obj),zone=legacyZone(f);
  const out={...obj,floor:0};
  if(Number.isInteger(obj.aisle))out.aisle=obj.aisle+zone.aisleOffset;
  if(Number.isInteger(obj.homeAisle))out.homeAisle=obj.homeAisle+zone.aisleOffset;
  if(Number.isInteger(obj.bay))out.bay=obj.bay+zone.bayOffset;
  if(Number.isFinite(obj.x)&&Number.isFinite(obj.z))Object.assign(out,legacyWorldPoint(f,obj.x,obj.z));
  return out;
 };
 const beltSections=[];
 for(let f=0;f<LEGACY.floors;f++)for(let a=0;a<LEGACY.aisles;a++){
  const n=data.belts?.[f]?.[a]||0,zone=legacyZone(f);
  if(!Number.isInteger(n)||n<0||n>LEGACY.bays)throw new Error('Invalid legacy conveyor count');
  let remaining=Number(data.beltStock?.[f]?.[a])||0;
  for(let seg=0;seg<n;seg++){
   const bay=zone.bayOffset+LEGACY.bays-1-seg,aisle=zone.aisleOffset+a;
   const supplied=data.beltItems?.[f]?.[a]?.[seg];
   const items=Number.isInteger(supplied)?supplied:Math.min(3,Math.max(0,remaining));
   remaining-=items;
   if(items<0||items>3)throw new Error('Invalid conveyor inventory');
   beltSections.push({legacyFloor:f,legacyAisle:a,legacySegment:seg,floor:0,aisle,bay,x:aisleCenter(aisle)+1.4,z:bayCenter(bay),dir:data.beltDirection?.[f]?.[a]?.[seg]||0,paid:data.beltReceipts?.[f]?.[a]?.[seg]??(12+Math.floor(seg*1.3)),items});
  }
  if(!data.beltItems&&remaining>0)throw new Error('Unallocated belt inventory; preserve original save for recovery');
 }
 const robots=mapArray('robots',r=>{
  const out=mapEquipment(r);
  if(Number.isInteger(r.target)&&r.target>=0)out.target=legacyCellToMega(r.target,data.version===3?3:4);
  out.source=null;out.pickupWait=0;out.repairProgress=0;
  return out;
 });
 return {
  layout:'mega-floor-v1',version:5,floor:0,fill:Array.from(fill),stocked,
  money:data.money,pending:data.pending,levels:{...data.levels},
  beltSections,freeBelts:mapArray('freeBelts',mapEquipment),
  claws:mapArray('claws',c=>({...mapEquipment(c),legacyFloor:floorOf(c),legacyAisle:c.aisle})),
  ladders:mapArray('ladders',mapEquipment),stockPiles:mapArray('stockPiles',mapEquipment),
  robots,platforms:mapArray('platforms',mapEquipment),
  cart:data.cart?mapEquipment(data.cart):null,pallet:data.pallet?mapEquipment(data.pallet):null,
  ladderInventory:mapArray('ladderInventory',i=>({...i})),clawInventory:mapArray('clawInventory',i=>({...i})),
  activePlatformId:data.activePlatformId,
  nextIds:Object.fromEntries(['freeBeltNextId','clawNextId','ladderNextId','robotNextId','platformNextId','robotQueueNextTicket'].map(k=>[k,data[k]])),
  crab:{...data.crab,unlocked:crabEligible(stocked,!!data.crab?.unlocked),elapsed:[Math.max(0,...(data.crab?.elapsed||[]).map(v=>Number(v)||0))],attacks:[(data.crab?.attacks||[]).reduce((sum,v)=>sum+(Number(v)||0),0)]},
  coinOffers:data.coinOffers?JSON.parse(JSON.stringify(data.coinOffers)):null,
  // Original save remains untouched until the runtime routing adapter and
  // collision-safe placement validation have been completed and verified.
  migrationStatus:'planned-not-applied'
 };
}
