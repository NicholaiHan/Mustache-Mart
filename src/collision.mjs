// Pure, deterministic first-person collision model (world units are metres).
// Player radius is shared by player movement and automated collision regression tests.
import {AISLES,BAYS,DOCK,aisleX,bayZ,WAREHOUSE_CRATE_SOURCES,WAREHOUSE_STORAGE_LAYOUT} from './rules.mjs';
import {MEGA,REAR_SHIFT,LAST_BAY,rackBlocked,EXPRESS_STATIONS,BATHROOM_WALLS,bathroomDoorBox,stallDoorBox,normalizeStallDoors} from './mega-layout.mjs';
export const PLAYER_RADIUS=.34;
// One shared layout contract for the payroll window, its physical solid,
// the renderer, and the E interaction. Back faces deliberately intersect the
// front interior wall at z=-12.45: there is NO empty space behind the station.
export const PAYROLL_LAYOUT=Object.freeze({
 x:10,
 wallInnerZ:-12.45,
 fasciaZ:-12.30,
 fasciaDepth:.35,
 counterZ:-11.48,
 counterDepth:2.12,
 counterWidth:5.1,
 glassZ:-12.10,
 signZ:-11.93,
 customerZ:-8.38,
 interactionRadius:3.4
});
const boxes=[
 ...BATHROOM_WALLS,
 // Front-of-store physical customer service and payroll counters.
 {name:'Mike service counter',x:1.5,z:-8.65,hx:2.37,hz:1.07},
 {name:'Mike concierge chassis',x:1.5,z:-10.48,hx:.53,hz:.51},
 {name:'Payroll counter',x:PAYROLL_LAYOUT.x,z:PAYROLL_LAYOUT.counterZ,hx:2.75,hz:PAYROLL_LAYOUT.counterDepth/2},
 {name:'Payroll wall-mounted facade',x:PAYROLL_LAYOUT.x,z:PAYROLL_LAYOUT.fasciaZ,hx:2.85,hz:PAYROLL_LAYOUT.fasciaDepth/2},
 ...EXPRESS_STATIONS.flatMap(e=>{const sign=e.angle===0?1:-1;return [{name:'Fast travel back wall '+e.id,x:e.x,z:e.z-sign*.55,hx:6.75/3.2,hz:.12},...[-1,1].flatMap(side=>[{name:'Fast travel side wall '+e.id,x:e.x+side*2.05,z:e.z+sign*1.25,hx:.075,hz:1.75},{name:'Fast travel front pier '+e.id,x:e.x+side*2.90/1.6,z:e.z+sign*2.88,hx:.78/3.2,hz:.12}])];}),
 // Receiving desk, terminal, racking and pallets are solid.
 {name:'Receiving loading counter',x:DOCK.x,z:DOCK.z,hx:2.35,hz:1.47},
 {name:'Receiving terminal',x:DOCK.x+2.2,z:95.8+REAR_SHIFT,hx:.5,hz:.4}
];
// Real cashier lanes: grounded POS counter, belt housing and bagging areas.
for(const x of [32,57,70,83]){
 boxes.push({name:'Cashier checkout lane',x,z:1.7,hx:1.73,hz:3.7,floor:0});
}
// All inventory cartons and floor stock piles are intentionally non-solid.
for(let z=6;z<MEGA.back-2;z+=20)for(const x of [-9.44,MEGA.right-.52]){
 // The fire exit at z=85 must never be obstructed by a phantom upright.
 if(x<0&&z===86)continue;
 boxes.push({name:'Structural wall column',x,z,hx:.29,hz:.29});
}
export function getSolidObstacles(){return boxes.map(b=>({...b}));}
const overlaps=(x,z,b,r)=>Math.abs(x-b.x)<b.hx+r&&Math.abs(z-b.z)<b.hz+r;
export function isBlocked(x,z,floor=0,radius=PLAYER_RADIUS){
 if(!Number.isFinite(x)||!Number.isFinite(z)||radius<0)return true;
 // Building walls: no physical access outside the supermarket.
 if(x-radius< -9.73||x+radius>MEGA.right-.28||z-radius< -12.36||z+radius>MEGA.back-.28)return true;
 // High-bay shelving is continuous along every rack, not just at one bay center.
 if(rackBlocked(x,z,radius))return true;
 for(const b of boxes)if((b.floor===undefined||b.floor===floor)&&overlaps(x,z,b,radius))return true;
 // Sliding entrance glass is a physical boundary before or after opening.
 // Do not let the player walk outside before the game ends.
 if(z-radius < -12.12)return true;
 return false;
}
// Moving machines and built conveyor segments are collidable as well.
// The world state comes from the caller, so the module stays renderer-independent.
export function blockedEquipment(s,x,z,radius=PLAYER_RADIUS,options={}){
 if(!s)return false;
 const floor=s.floor;
 if(overlaps(x,z,bathroomDoorBox(!!s.bathroomOpen),radius))return true;
 if(normalizeStallDoors(s.stallDoors).some((open,i)=>overlaps(x,z,stallDoorBox(i,open),radius)))return true;
 for(let a=0;a<AISLES;a++){
   const built=s.belts?.[floor]?.[a]||0;
   for(let segment=0;segment<built;segment++){
     if(Math.abs(x-(aisleX(a)+1.4))<.54+radius&&Math.abs(z-bayZ(BAYS-1-segment))<1.29+radius)return true;
   }
 }
 // Freely oriented conveyors also occupy physical space in open floor areas.
 for(const belt of s.freeBelts||[]){
  if(belt.floor!==floor)continue;
  const alongX=belt.dir%2===1;
  if(Math.abs(x-belt.x)<(belt.junctionMode||alongX?1.33:.63)+radius&&Math.abs(z-belt.z)<(belt.junctionMode||!alongX?1.33:.63)+radius)return true;
 }
 // Claw supports are solid (the attached belt is already checked above).
 for(const c of s.claws||[]){if(c.floor===floor&&Math.abs(x-c.x)<.49+radius&&Math.abs(z-c.z-.31)<.27+radius)return true;}
 // Pallet jack is a moving solid for pedestrians, but drivers can exit freely.
 if(s.pallet&&s.pallet.floor===floor&&!s.pallet.driving&&Math.hypot(x-s.pallet.x,z-s.pallet.z)<.65+radius)return true;
 if(!options.ignoreRobots||options.collideGiants)for(const bot of s.robots||[]){
   if(options.ignoreRobots&&!bot.giant)continue;
   if(bot.placed&&bot.floor===floor&&Math.hypot(x-bot.x,z-bot.z)<(bot.giant?1.65:.61)+radius)return true;
 }
 // A robot can board the particular ladder assigned to its current shelf.
 if(options.ignoreRobots)for(const l of s.ladders||[]){if(l.id!==options.boardLadderId&&l.floor===floor&&Math.abs(x-l.x)<.39+radius&&Math.abs(z-l.z)<.37+radius)return true;}
 // Every purchased lift occupies physical space; active drivers are not
 // blocked by their own platform when calculating navigation.
 for(const c of (s.platforms?.length?s.platforms:(s.levels?.cart?[s.cart]:[]))){
   if(c.id!==options.boardPlatformId&&c.floor===floor&&!c.mounted&&Math.hypot(x-(c.x??aisleX(c.aisle)),z-c.z)<.84+radius)return true;
 }
 return false;
}
// Axis-separated movement permits sliding along obstacles without tunneling,
// even when a fast machine produces a long frame.
export function moveWithCollisions(x,z,dx,dz,floor=0,extraBlocked=null){
 const length=Math.hypot(dx,dz);
 const parts=Math.max(1,Math.ceil(length/.24));
 let px=x,pz=z;
 for(let i=0;i<parts;i++){
   const nx=px+dx/parts,nz=pz+dz/parts;
   // A roaming robot can move into the player. Let the player step OUT of
   // its footprint instead of trapping them inside an overlapping collider.
   const insideDynamic=!!(extraBlocked&&extraBlocked(px,pz));
   if(!isBlocked(nx,pz,floor)&&(!extraBlocked||insideDynamic||!extraBlocked(nx,pz)))px=nx;
   if(!isBlocked(px,nz,floor)&&(!extraBlocked||insideDynamic||!extraBlocked(px,nz)))pz=nz;
 }
 return {x:px,z:pz};
}
