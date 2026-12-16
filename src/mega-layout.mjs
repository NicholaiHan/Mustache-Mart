// Shared physical layout for the proposed single-storey supermarket.
// 210 equal aisles x 50 physical modules x 2 sides x 4 tiers x 3 rows x 4 items = 1,008,000. Existing first 30 aisles retain cell IDs.
// The 150 logical bay IDs and old floor footprint remain unchanged for V5 saves and equipment.
export const LEGACY = Object.freeze({floors:15,aisles:10,bays:30,tiers:4,slots:4});
export const MEGA = Object.freeze({
 floors:1,aisles:210,bays:150,tiers:4,slots:4,
 aisleStart:8,aislePitch:10,bayStart:13,bayPitch:2.65,
 left:-10,right:2103,front:-12.7,back:418.7,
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
export const EXPRESS_STATIONS=Object.freeze(Array.from({length:21},(_,i)=>i).flatMap(i=>[
 Object.freeze({id:'front-'+i,label:['WEST FRONT','CENTRAL FRONT','EAST FRONT'][i]||'FRONT ZONE '+(i+1),x:23+100*i,z:MEGA.front+1.3,arrivalZ:MEGA.front+6.1,angle:0}),
 Object.freeze({id:'rear-'+i,label:['WEST RECEIVING','CENTRAL REAR','EAST REAR'][i]||'REAR ZONE '+(i+1),x:33+100*i,z:MEGA.back-1.3,arrivalZ:MEGA.back-6.0,angle:Math.PI})
]));
export const aisleCenter=a=>MEGA.aisleStart+a*MEGA.aislePitch;
// Keep the existing physical travel alcoves as access hubs. Each destination is a safe, open aisle-end pad.
export const FAST_TRAVEL_DESTINATIONS=Object.freeze([
 Object.freeze({id:'mike',label:'Mike',x:1.5,z:-6.7,arrivalZ:-6.7,angle:0}),
 Object.freeze({id:'inventory',label:'Inventory',x:-1.8,z:REAR_WALK-.8,arrivalZ:REAR_WALK-.8,angle:Math.PI}),
 ...Array.from({length:MEGA.aisles},(_,a)=>{const north=a%2===0,z=north?9.1:LAST_BAY+2.1;return Object.freeze({id:'aisle-'+(a+1),label:'Aisle '+(a+1)+(north?'N':' S'),x:aisleCenter(a),z,arrivalZ:z,angle:north?0:Math.PI,aisle:a});})
]);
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

// V7 room shares render/collision coordinates; entirely in the existing rear crosswalk.
export const BATHROOM=Object.freeze({left:294,right:301.6,front:410.55,back:418.35,height:3.65,doorX:298,doorHalf:.73,markerX:298.68,markerZ:415.85});
const Q=BATHROOM;
const box=(name,x,z,hx,hz)=>Object.freeze({name,x,z,hx,hz});
export const BATHROOM_WALLS=Object.freeze([
 box('bathroom left wall',Q.left,(Q.front+Q.back)/2,.10,(Q.back-Q.front)/2),
 box('bathroom right wall',Q.right,(Q.front+Q.back)/2,.10,(Q.back-Q.front)/2),
 box('bathroom rear wall',(Q.left+Q.right)/2,Q.back,(Q.right-Q.left)/2,.10),
 box('bathroom front west',(Q.left+Q.doorX-Q.doorHalf)/2,Q.front,(Q.doorX-Q.doorHalf-Q.left)/2,.10),
 box('bathroom front east',(Q.right+Q.doorX+Q.doorHalf)/2,Q.front,(Q.right-Q.doorX-Q.doorHalf)/2,.10),
 box('stall divider one',296.55,416.4,.075,1.85),
 box('stall divider two',299.05,416.4,.075,1.85),
 ...[295.3,297.8,300.3].flatMap((x,i)=>[
  box('stall front left '+i,x-.87,414.55,.38,.075),
  box('stall front right '+i,x+.87,414.55,.38,.075),
  box('toilet '+i,x,417.49,.39,.48)
 ]),
 box('sink counter',294.65,412.25,.37,.80)
]);
export function bathroomDoorBox(open){return open?box('bathroom door open',Q.doorX-Q.doorHalf,Q.front+Q.doorHalf,.075,Q.doorHalf):box('bathroom door closed',Q.doorX,Q.front,Q.doorHalf,.075);}
export const nearBathroomDoor=(x,z)=>Math.hypot((x-Q.doorX)*1.6,z-Q.front)<2.15;
export const STALL_CENTERS=Object.freeze([295.3,297.8,300.3]);
export const normalizeStallDoors=value=>STALL_CENTERS.map((_,i)=>value?.[i]!==false);
export function stallDoorBox(i,open){const x=STALL_CENTERS[i];return open?box('open stall door '+i,x-.47,415.02,.055,.43):box('closed stall door '+i,x,414.55,.47,.055);}
export function nearStallDoor(x,z){let best=-1,d=1.1;STALL_CENTERS.forEach((c,i)=>{const n=Math.hypot((x-c)*1.6,z-414.55);if(n<d){best=i;d=n;}});return best;}
export function nearToilet(x,z){let best=-1,d=.90;STALL_CENTERS.forEach((c,i)=>{const n=Math.hypot((x-c)*1.6,z-416.70);if(n<d&&z>415.95&&z<417.1){best=i;d=n;}});return best;}
export function canToggleStallDoor(i,open,x,z,r=.34){const b=stallDoorBox(i,!open);return !(Math.abs(x-b.x)<b.hx+r&&Math.abs(z-b.z)<b.hz+r)&&!(x>STALL_CENTERS[i]-.47-r&&x<STALL_CENTERS[i]+.47+r&&z>414.55-r&&z<415.49+r);}
export const nearBathroomMarker=(x,z)=>Math.hypot((x-Q.markerX)*1.6,z-Q.markerZ)<1.35&&x<299.05&&z>414.62;
export function canToggleBathroomDoor(open,x,z,r=.34){const b=bathroomDoorBox(!open);return !(Math.abs(x-b.x)<b.hx+r&&Math.abs(z-b.z)<b.hz+r);}
export const MAX_GRAFFITI_SEGMENTS=3500;
export function cleanGraffiti(value){return Array.isArray(value)?value.slice(0,MAX_GRAFFITI_SEGMENTS).filter(p=>Array.isArray(p)&&p.length===4&&p.every(n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1)).map(p=>p.map(n=>Math.round(n*10000)/10000)):[];}
export function appendGraffiti(s,segment){if(!Array.isArray(s.graffiti)||s.graffiti.length>=MAX_GRAFFITI_SEGMENTS)return false;const p=cleanGraffiti([segment]);if(!p.length)return false;s.graffiti.push(p[0]);return true;}
export const fastTravelUnlocked=s=>!!s?.levels?.fastTravel;
