// Robot traffic uses nonblocking robot bodies; solid store obstacles remain.
// No renderer or storage dependency: existing saves retain the same schema.
import {MEGA,LAST_BAY} from './mega-layout.mjs';
export const ROBOT_RADIUS=.44;
export const ROBOT_CLEARANCE=ROBOT_RADIUS*2+.045;
// 10 inches of AIR between the .925m-wide robots, not centers 10 inches apart.
export const ROBOT_ENTRY_CLEARANCE=ROBOT_CLEARANCE+.254;
const MIN_X=-8.8,MAX_X=MEGA.right-1.1,MIN_Z=9.15,MAX_Z=MEGA.back-1.5;
const AISLE_START=8,AISLE_STEP=10;
const aisleBand=x=>Math.round((x-AISLE_START)/AISLE_STEP);

// Rear of the racks is a free crosswalk. In the rack area, keep bots inside
// their own aisle, not in the solid shelves that run along either side.
export function robotWalkable(x,z){
 if(!Number.isFinite(x)||!Number.isFinite(z)||x<MIN_X||x>MAX_X||z<MIN_Z||z>MAX_Z)return false;
 if(z>LAST_BAY+1.85||z<11.0)return true;
 const near=aisleBand(x),center=AISLE_START+near*AISLE_STEP;
 return near>=0&&near<MEGA.aisles&&Math.abs(x-center)<2.05;
}
export function robotBlocker(s,bot,x,z,radius=ROBOT_CLEARANCE){
 for(const other of s.robots){
  if(other===bot||!other.placed||other.floor!==bot.floor)continue;
  if(Math.hypot(x-other.x,z-other.z)<radius-1e-5)return other;
 }
 return null;
}
export function robotPathClear(s,bot,x,z,canMove=null){
 if(!robotWalkable(x,z))return false;
 const dx=x-bot.x,dz=z-bot.z,n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.18));
 let leaving=!!(canMove&&!canMove(bot.x,bot.z));
 for(let i=1;i<=n;i++){const px=bot.x+dx*i/n,pz=bot.z+dz*i/n;if(!robotWalkable(px,pz))return false;if(canMove){const free=canMove(px,pz);if(!free&&!leaving)return false;if(free)leaving=false;}}
 return true;
}
// Recover a pre-existing overlap when spawning or loading, never during travel.
export function rescueStackedRobot(s,bot){
 if(!robotBlocker(s,bot,bot.x,bot.z))return false;
 const bx=bot.x,bz=bot.z;
 for(let ring=1;ring<=17;ring++){
  const radius=ring*.55;
  for(let n=0;n<24;n++){
   const phase=(n+(bot.id%7)*3)%24,angle=phase*Math.PI/12;
   const x=bx+Math.cos(angle)*radius,z=bz+Math.sin(angle)*radius;
   if(robotWalkable(x,z)&&!robotBlocker(s,bot,x,z)){
    bot.x=x;bot.z=z;return true;
   }
  }
 }
 return false;
}

// Repair frozen robot clusters before their very first rendered game frame.
// Legacy browser saves can contain dozens of identical robot coordinates;
// a normal physics step cannot disperse the entire pile without a visibly
// frozen initial state. Reserve collision-free three-lane bays per aisle.
export function normalizeRobotSpawns(s,floor=null){
 let fixed=0;
 const floors=floor===null?[...new Set(s.robots.map(b=>b.floor))]:[floor];
 for(const f of floors){
  const bots=s.robots.filter(b=>b.placed&&b.floor===f)
   .sort((a,b)=>a.id-b.id);
  const occupied=[];
  for(const bot of bots){
   const currentFree=robotWalkable(bot.x,bot.z)&&occupied.every(p=>
    Math.hypot(p.x-bot.x,p.z-bot.z)>=ROBOT_ENTRY_CLEARANCE-1e-6);
   if(currentFree){occupied.push({x:bot.x,z:bot.z});continue;}
   const center=AISLE_START+Math.max(0,Math.min(MEGA.aisles-1,bot.aisle??0))*AISLE_STEP;
   const originZ=Math.min(LAST_BAY,Math.max(13,Number.isFinite(bot.z)?bot.z:76));
   const sites=[];
   // Prefer a nearby position rather than relocating the robot far away.
   for(let bay=0;bay<Math.ceil((LAST_BAY-13)/1.28)+1;bay++){
    const z=13+bay*1.28;
    for(const offset of [0,-1.28,1.28]){
     const x=center+offset;
     if(robotWalkable(x,z))sites.push({x,z,distance:Math.hypot(x-bot.x,z-originZ)});
    }
   }
   sites.sort((a,b)=>a.distance-b.distance);
   const spot=sites.find(p=>occupied.every(other=>Math.hypot(other.x-p.x,other.z-p.z)>=ROBOT_ENTRY_CLEARANCE-1e-6));
   if(spot){bot.x=spot.x;bot.z=spot.z;fixed++;}
   // If a floor is fully saturated, keep it valid and let the next tick
   // resolve it; no item counts, money or robot jobs are reset.
   occupied.push({x:bot.x,z:bot.z});
  }
 }
 return fixed;
}
function moveAngle(s,bot,step,angle,canMove){
 const x=bot.x+Math.cos(angle)*step,z=bot.z+Math.sin(angle)*step;
 if(!robotPathClear(s,bot,x,z,canMove))return false;
 bot.x=x;bot.z=z;return true;
}
// Robots ignore other robot bodies, but steer around solid equipment and racks.
export function walkRobotAround(s,bot,gx,gz,dt,speed,canMove=null){
 const dx=gx-bot.x,dz=gz-bot.z,dist=Math.hypot(dx,dz);
 if(dist<1e-5)return false;
 const step=Math.min(dist,Math.max(0,dt)*speed);
 if(step<=0)return false;
 const heading=Math.atan2(dz,dx);
 if(moveAngle(s,bot,step,heading,canMove))return true;
 const turn=bot.id%2===0?1:-1;
 for(const a of [.44,.90,1.42,1.9,2.25]){
  if(moveAngle(s,bot,step,heading+turn*a,canMove))return true;
  if(moveAngle(s,bot,step,heading-turn*a,canMove))return true;
 }
 // A blocked physical route waits; other robots never count as obstacles.
 return false;
}

// Track meaningful progress toward the same goal, not tiny corner oscillations.
// Recovery is a last-resort local relocation into a verified free position.
export function recoverRobotProgress(bot,goal,dt,canMove,onRecover=()=>{}){
 const distance=Math.hypot(bot.x-goal.x,bot.z-goal.z),w=bot.navWatch;
 if(!w||Math.hypot(w.x-goal.x,w.z-goal.z)>1.8){bot.navWatch={x:goal.x,z:goal.z,best:distance,seconds:0};return false;}
 if(distance<w.best-.30){w.best=distance;w.seconds=0;return false;}
 w.seconds+=Math.max(0,dt);if(w.seconds<10)return false;
 const valid=(x,z)=>robotWalkable(x,z)&&(!canMove||canMove(x,z));
 const candidates=[];for(let ring=1;ring<=18;ring++){const radius=ring*.45;for(let i=0;i<24;i++){const a=i*Math.PI/12,x=bot.x+Math.cos(a)*radius,z=bot.z+Math.sin(a)*radius;if(valid(x,z))candidates.push({x,z,score:Math.hypot(x-goal.x,z-goal.z)+radius*.13});}}
 candidates.sort((a,b)=>a.score-b.score);const point=candidates[0];
 if(point){bot.x=point.x;bot.z=point.z;bot.navRecoveries=(bot.navRecoveries||0)+1;}
 bot.navWatch=null;onRecover();return !!point;
}
