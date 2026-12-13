// Shared physical layout for the proposed single-storey supermarket.
// 30 aisles x 50 physical modules x 2 sides x 4 tiers x 3 rows x 4 items = 144,000.
// The 150 logical bay IDs and old floor footprint remain unchanged for V5 saves and equipment.
export const LEGACY = Object.freeze({floors:15,aisles:10,bays:30,tiers:4,slots:4});
export const MEGA = Object.freeze({
 floors:1,aisles:30,bays:150,tiers:4,slots:4,
 aisleStart:8,aislePitch:10,bayStart:13,bayPitch:2.65,
 left:-10,right:303,front:-12.7,back:418.7,
 rackHeight:15.5,ceilingHeight:18.5,
 tierY:Object.freeze([.65,2.65,7.5,12.6]),
 crabUnlockItems:67200,coinUnlockItems:28800
});
export const ROWS_PER_MODULE=3;
export const PHYSICAL_MODULES=MEGA.bays/ROWS_PER_MODULE;
export const shelfModule=b=>Math.floor(b/ROWS_PER_MODULE);
export const shelfRow=b=>b%ROWS_PER_MODULE;
export const shelfModuleBay=b=>shelfModule(b)*ROWS_PER_MODULE+1;
export const MEGA_CELLS=MEGA.aisles*2*MEGA.bays*MEGA.tiers;
export const MEGA_ITEMS=MEGA_CELLS*MEGA.slots;
export const LAST_BAY=MEGA.bayStart+(MEGA.bays-1)*MEGA.bayPitch;
export const REAR_SHIFT=(MEGA.bays-LEGACY.bays)*MEGA.bayPitch;
export const REAR_WALK=92.35+REAR_SHIFT;
// Six same-level express stations, at real locations along both crosswalks.
export const EXPRESS_STATIONS=Object.freeze([0,1,2].flatMap(i=>[
 Object.freeze({id:'front-'+i,label:['WEST FRONT','CENTRAL FRONT','EAST FRONT'][i],x:23+100*i,z:MEGA.front+1.3,arrivalZ:MEGA.front+6.1,angle:0}),
 Object.freeze({id:'rear-'+i,label:['WEST RECEIVING','CENTRAL REAR','EAST REAR'][i],x:33+100*i,z:MEGA.back-1.3,arrivalZ:MEGA.back-6.0,angle:Math.PI})
]));
export const aisleCenter=a=>MEGA.aisleStart+a*MEGA.aislePitch;
export const bayCenter=b=>MEGA.bayStart+b*MEGA.bayPitch;
export function megaCell(a,side,b,tier){
 if(![a,side,b,tier].every(Number.isInteger)||a<0||a>=MEGA.aisles||side<0||side>1||b<0||b>=MEGA.bays||tier<0||tier>=MEGA.tiers)throw new RangeError('Invalid mega-floor cell');
 return (((a*2+side)*MEGA.bays+b)*MEGA.tiers+tier);
}
export function decodeMega(id){
 if(!Number.isInteger(id)||id<0||id>=MEGA_CELLS)throw new RangeError('Invalid mega-floor cell ID');
 const tier=id%MEGA.tiers;id=Math.floor(id/MEGA.tiers);
 const bay=id%MEGA.bays;id=Math.floor(id/MEGA.bays);
 const side=id%2;return {floor:0,aisle:Math.floor(id/2),side,bay,tier};
}
export function legacyZone(f){
 if(!Number.isInteger(f)||f<0||f>=LEGACY.floors)throw new RangeError('Invalid legacy floor');
 return {aisleOffset:(f%3)*LEGACY.aisles,bayOffset:Math.floor(f/3)*LEGACY.bays};
}
export function legacyCellToMega(id,tiers=4){
 if(![3,4].includes(tiers)||!Number.isInteger(id)||id<0||id>=LEGACY.floors*LEGACY.aisles*2*LEGACY.bays*tiers)throw new RangeError('Invalid legacy cell ID');
 const tier=id%tiers;id=Math.floor(id/tiers);
 const bay=id%LEGACY.bays;id=Math.floor(id/LEGACY.bays);
 const side=id%2;id=Math.floor(id/2);
 const aisle=id%LEGACY.aisles,floor=Math.floor(id/LEGACY.aisles),z=legacyZone(floor);
 return megaCell(aisle+z.aisleOffset,side,bay+z.bayOffset,tier);
}
export function migrateShelfFill(fill,version=4){
 const tiers=version===3?3:4,expected=LEGACY.floors*LEGACY.aisles*2*LEGACY.bays*tiers;
 if(!Array.isArray(fill)||fill.length!==expected)throw new Error('Incomplete legacy shelf data; keep original save intact');
 const result=new Uint8Array(MEGA_CELLS);
 fill.forEach((value,id)=>{if(!Number.isInteger(value)||value<0||value>MEGA.slots)throw new Error('Invalid shelf inventory');result[legacyCellToMega(id,tiers)]=value;});
 return result;
}
export function crabEligible(stocked,alreadyUnlocked=false){return alreadyUnlocked||stocked>=MEGA.crabUnlockItems;}
export function legacyWorldPoint(f,x,z){
 const zone=legacyZone(f);return {floor:0,x:x+zone.aisleOffset*MEGA.aislePitch,z:z+zone.bayOffset*MEGA.bayPitch};
}
export const withinMega=(x,z,r=0)=>Number.isFinite(x)&&Number.isFinite(z)&&x-r>MEGA.left+.27&&x+r<MEGA.right-.28&&z-r>MEGA.front+.34&&z+r<MEGA.back-.28;
export function rackBlocked(x,z,r=.34){
 if(z+r<=MEGA.bayStart-1.25||z-r>=LAST_BAY+1.40)return false;
 const a=Math.round((x-MEGA.aisleStart)/MEGA.aislePitch);
 for(let n=Math.max(0,a-1);n<=Math.min(MEGA.aisles-1,a+1);n++){
  const dx=Math.abs(x-aisleCenter(n));if(dx+r>2.56&&dx-r<4.25)return true;
 }
 return false;
}
