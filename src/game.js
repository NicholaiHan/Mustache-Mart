import * as THREE from 'three';
import {createRendering} from './rendering.js';
import {createStudioLighting} from './studio-lighting.js';
import {POLISH_PROFILE} from './mm-polish-profile.mjs';
import {softFinish} from './mm-r1-world.js';
import {convertLegacySave} from './mega-import.mjs';
import {createEnvironment} from './environment.js';
import {createCharacters} from './characters.js';
import {createEquipment} from './equipment.js';
import {createDoors} from './doors.js';
import {createBathroom,paintGraffiti} from './bathroom.js';
import {createCheckout} from './checkout.js';
import {restoreObjectProportions} from './visual-proportions.js';
import {normalizeRobotSpawns} from './robot-traffic.mjs';
import {renderElevatorDirectory} from './elevator-ui.js';
import {createStoreMusic} from './store-music.js';
import {DEFAULT_BINDINGS,BINDING_LABELS,BINDINGS_KEY,readBindings,bindKey,canonicalKey,listSlots,writeSlot,readAudio,storeAudio,slotStatus,commitSelectedSlot,nextPortrait,deleteShift,isDeletedShift} from './session-menu.mjs';
import {MEGA,REAR_SHIFT,REAR_WALK,LAST_BAY,crabEligible,EXPRESS_STATIONS,FAST_TRAVEL_DESTINATIONS,BATHROOM,nearBathroomDoor,nearBathroomMarker,canToggleBathroomDoor,appendGraffiti,fastTravelUnlocked,nearStallDoor,nearToilet,canToggleStallDoor,STALL_CENTERS,normalizeStallDoors} from './mega-layout.mjs';
import {ladderHeight,ladderTop,stackedLadderTop,ROBOT_BODY_EXTENSION,canStockFromHeight} from './ladder.mjs';
import {moveWithCollisions,isBlocked,blockedEquipment,PAYROLL_LAYOUT as PAY} from './collision.mjs?v=r3-giant-batches';
import {cartonTexture} from './textures.js';
import {createCoinCinema} from './coin-cinema.js';
import {makeBlenderMike} from './mm-mike.js';
import {R3_ART} from './mm-r3-blender-art.mjs';
import {R4_ART} from './mm-r4-cartoon-art.mjs';
const MENU_ART=R4_ART||R3_ART;
import {addPackedCarton,cartonMaterials,cartonCacheStats} from './carton-model.js';
import {MIRROR_SAVE_KEY,bestStartupSave,stampSave,guardedSave} from './save-rescue.mjs';
import {
 FLOORS,AISLES,BAYS,TIERS,SLOTS,CENTS,DOCK,WAREHOUSE_CRATE_SOURCES,nearestWarehouseCrate,CELLS_PER_FLOOR,TOTAL_ITEMS,SAVE_KEY,MAP_WIDTH_MULTIPLIER,MAP_WIDTH_CENTER,toWideX,fromWideX,
 aisleX,bayZ,floorLabel,centsText,UPGRADES,cellId,decode,newState,loadState,serialize,
 capacity,walkSpeed,playerMoveMultiplier,tryPlayerJump,price,skillAvailable,purchase,autoPlaceRobot,moveRobotFromMike,chooseRobotSpawnAisle,refreshCoinOffers,coinFlipStake,markCoinOfferSeen,declineCoinFlip,acceptCoinFlip,COIN_FLIP_FIRST_STAKE,payOut,place,earnings,buildBelt,beltCost,incomplete,
 floorStocked,itemsPerFloor,remaining,canOpenStore,hireRobot,FREE_BELT_PITCH,FREE_BELT_VECTORS,snapFreeCoordinate,freeBeltAt,placeFreeBelt,turnFreeBelt,takeFreeBelt,sellFreeBelt,deployFreeClaw,freeBeltConnected,nextFreeBelt,isTransferBridge,toggleFreeBeltJunction,completedFloors,crabEnabled,crabTamed,moveTamedCrab,setDeveloperCrab,advanceCrab,performCrabSwing,CRAB_UNLOCK_FLOORS,CRAB_ATTACK_SECONDS,botStep,giantStep,giantCapacity,giantPlacement,giantStatus,nearestGiant,nearestGiantForPallet,loadGiantFromPallet,palletAtSupply,cartStep,drivePlatform,liftPlatform,platformsOnFloor,closestPlatform,selectPlatform,loadPallet,unloadPallet,drivePallet,palletCapacity,palletSpeed,assignRobot,setRobotAisle,repairRobot,resetRobotRepair,repairRange,ROBOT_REPAIR_SECONDS,robotPlatformFor,robotAccessFor,sellRobot,deployLadder,stackLadder,sellLadder,sellBelt,sellClaw,advanceBelts,takeBelt,beltInput,clawReceivingSegment,beltPickupSegment,BELT_CAPACITY,BELT_MOVE_SECONDS,deployClaw,rotateBelt,nearestClawSource,takePile
} from './rules.mjs?v=r3-giant-batches';

const $=id=>document.getElementById(id);
// Protect original browser-local progress BEFORE any new version can write.
// Historical localStorage keys and non-destructive rolling snapshots are
// visible to the player in the Save Recovery section on the title screen.
const SAVE_ARCHIVE_KEY='mustacheMartMegaExpandedSnapshotsV1';
const SAVE_COPY_KEYS=[SAVE_KEY,MIRROR_SAVE_KEY,'mustacheMartMegaV5','mustacheMartMegaV5LatestConfirmed','mustacheMartV4','mustacheMartV4LatestConfirmed','mustacheMartV3'];
const undeleted=raw=>isDeletedShift(localStorage,raw)?null:raw;
const validSave=raw=>{
 if(!raw)return false;
 try{const d=JSON.parse(raw);return d.version===5&&Array.isArray(d.fill)&&[36000,CELLS_PER_FLOOR].includes(d.fill.length);}catch{return false;}
};
const progressSummary=raw=>{
 if(!validSave(raw))return null;
 const d=JSON.parse(raw);
 return {stocked:Array.isArray(d.fill)?d.fill.reduce((sum,n)=>sum+(Number(n)||0),0):0,
  upgrades:Object.values(d.levels||{}).reduce((sum,n)=>sum+(Number(n)||0),0),
  robots:Array.isArray(d.robots)?d.robots.length:0,
  money:Number(d.money)||0, version:d.version};
};
const progressScore=o=>o?o.stocked*1000+o.upgrades*100+o.robots*20:0;
function readRecoveryArchives(){
 try{const data=JSON.parse(localStorage.getItem(SAVE_ARCHIVE_KEY)||'[]');
  return Array.isArray(data)?data.filter(entry=>validSave(entry?.data)&&!isDeletedShift(localStorage,entry.data)).slice(0,3):[];
 }catch{return [];}
}
function archiveSave(raw,reason='AUTOMATIC'){
 if(!validSave(raw)||isDeletedShift(localStorage,raw))return false;
 const backups=readRecoveryArchives(),info=progressSummary(raw);
 if(backups.some(x=>x.data===raw))return true;
 backups.unshift({at:new Date().toISOString(),reason,summary:info,data:raw});
 try{localStorage.setItem(SAVE_ARCHIVE_KEY,JSON.stringify(backups.slice(0,3)));return true;}
 catch{return false;} // Quota errors must never prevent writing the actual save.
}
const startup=bestStartupSave(undeleted(localStorage.getItem(SAVE_KEY)),undeleted(localStorage.getItem(MIRROR_SAVE_KEY)),readRecoveryArchives(),null);
if(!startup.raw){const previous=bestStartupSave(undeleted(localStorage.getItem('mustacheMartMegaV5')),undeleted(localStorage.getItem('mustacheMartMegaV5LatestConfirmed')),[],null);if(previous.raw){startup.raw=previous.raw;startup.origin='original 144,000-item save (preserved)';}}
let ORIGINAL_SAVE_DATA=startup.raw;
let legacyOriginRaw=startup.raw;
let ORIGINAL_SAVE_SOURCE=startup.origin;
let lastConfirmedRaw=localStorage.getItem(SAVE_KEY);
let saveWarning='';
let lastSavedAt=0;
// Loading a game never creates a duplicate archive or consumes storage quota.
let legacyBlockedRaw=null;
if(!ORIGINAL_SAVE_DATA){
 const old=bestStartupSave(undeleted(localStorage.getItem('mustacheMartV4')),undeleted(localStorage.getItem('mustacheMartV4LatestConfirmed')),[],undeleted(localStorage.getItem('mustacheMartV3')));
 if(old.raw){
  try{ORIGINAL_SAVE_DATA=convertLegacySave(old.raw);ORIGINAL_SAVE_SOURCE='converted original 15-floor save (original retained)';}
  catch(error){legacyBlockedRaw=old.raw;saveWarning=String(error.message)+' — original save retained; download its backup or import a corrected save.';}
 }
}
let s=loadState(ORIGINAL_SAVE_DATA);
// Explicit opt-in dev mode: restore at least $1,000,000 in test cash while preserving larger balances.
const DEV_MODE=location.hash==='#rich'||location.hash==='#dev';
const DEV_CASH_CENTS=100_000_000; // $1,000,000 in cents, never reduce larger saves
if(DEV_MODE)s.money=Math.max(s.money,DEV_CASH_CENTS);
if(DEV_MODE){const banner=document.getElementById('devBanner');if(banner)banner.style.display='block';}
fetch('./build.json',{cache:'no-store'}).then(r=>r.ok?r.json():Promise.reject(new Error('build manifest missing')))
.then(build=>{
 const label='UPDATED BUILD · '+build.version;
 const chip=document.getElementById('buildChip');if(chip)chip.textContent=label;
 const intro=document.getElementById('buildIntro');
 if(intro)intro.firstChild.textContent='UPDATED EDITION · BUILD '+build.version+' ';
}).catch(()=>{const chip=document.getElementById('buildChip');if(chip)chip.textContent='BUILD MANIFEST NOT FOUND';});
const TEST_ENDING=location.hash==='#ending-test', PREVIEW_ENDING=location.hash==='#ending'||TEST_ENDING;
const V={x:33,z:-3,y:0,vy:0,yaw:Math.PI,pitch:0,carry:0,walked:0,jumpCount:0};
let seatedStall=-1;
function standFromToilet(){if(seatedStall<0)return;V.x=STALL_CENTERS[seatedStall];V.z=416.55;V.y=0;V.vy=0;seatedStall=-1;held={};}
let audioLevels=readAudio(localStorage);const music=createStoreMusic(audioLevels);let sessionStarted=false,bindings=readBindings(localStorage),captureBinding=null,devCursorFree=false,savedIconTimer=0;
let tutorialSeen=validSave(ORIGINAL_SAVE_DATA)&&JSON.parse(ORIGINAL_SAVE_DATA).tutorialSeen!==false,tipTimer=0,portraitIndex=-1,pendingOverwrite=null,pendingDelete=null;
const freshShiftId=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10);
const safeShiftId=raw=>{try{const id=JSON.parse(raw||'{}').shiftId;return typeof id==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(id)?id:null;}catch{return null;}};
let shiftId=safeShiftId(ORIGINAL_SAVE_DATA)||freshShiftId(),startupWorldMatches=true;
function restorePlayer(raw){Object.assign(V,{x:33,z:-3,y:0,vy:0,yaw:Math.PI,pitch:0,carry:0,walked:0,jumpCount:0});try{const p=JSON.parse(raw||'{}').player;if(!p)return;if(Number.isFinite(p.x)&&Number.isFinite(p.z)&&!isBlocked(p.x,p.z,s.floor)){V.x=p.x;V.z=p.z;}if(Number.isFinite(p.yaw))V.yaw=p.yaw;if(Number.isFinite(p.pitch))V.pitch=Math.max(-1.25,Math.min(1.25,p.pitch));V.carry=Math.max(0,Math.min(capacity(s),Math.floor(Number(p.carry)||0)));}catch{}}
restorePlayer(ORIGINAL_SAVE_DATA);
let running=false,modal='intro',mouseDown=false,held={},last=performance.now(),actionClock=0,shopCategory='tools';
let shopQuery='',shopFilter='all',skillZoom=1,shopPreviousCategory=null,shopViewState={x:0,y:0},shopLastReceipt='';
let deliberateUnlock=false,doorInteractionHeld=false,ignoreMouseUntil=0,placementRobotId=null,placementSpot=null,robotGhost=null,climbingLadderId=null;
let repairingRobotId=null,repairKeyConsumed=false;
let currentFloor=-1,world=null,robotModels=new Map(),crabModel=null,crabSwingEnds=0,beltCrates=[],feederCrates=[],clawVisual=null,cartMesh=null,cartMeshes=[],ladderMesh=null,palletMesh=null,placedClawMeshes=[],pileMeshes=[];
let selectedBeltAisle=0,freeBeltDirection=0,crabRiding=false;
let flyingCartons=[],incomingCartonCounts=new Map();
let ending=false,endStarted=false,endingTimer=0,endComplete=false,toastTimer=0,savingAt=0;
let activeCoinOffer=null;
let giantClocks=new WeakMap(); // foreground placement time, never serialized
let receiptTimeout=0,payrollTransactions=0;
const NOTE='Easy shelves: 1¢ · ladder: 2¢ · upgraded ladder: 3¢ · deliveries at the BACK';
function notify(msg){$('toast').textContent=msg;$('toast').style.opacity='1';clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').style.opacity='0',2700);}
function showPayReceipt(amount){
 const receipt=$('payReceipt');
 $('receiptAmount').textContent=centsText(amount);
 $('receiptNumber').textContent='#'+String(++payrollTransactions).padStart(4,'0');
 receipt.setAttribute('aria-hidden','false');
 receipt.classList.add('active');
 clearTimeout(receiptTimeout);
 receiptTimeout=setTimeout(()=>{receipt.classList.remove('active');receipt.setAttribute('aria-hidden','true');},4100);
}
let lastSaveArchiveAt=0;
function save(){
 if(isDeletedShift(localStorage,null,shiftId)){sessionStarted=false;running=false;show('intro');return false;}
 if(legacyBlockedRaw){const label=$('liveSaveStatus');if(label)label.textContent='LEGACY CONVERSION BLOCKED · original save is protected';return false;}
 try{
  const fresh=stampSave(JSON.stringify({...JSON.parse(serialize(s)),shiftId,tutorialSeen,player:{x:seatedStall>=0?STALL_CENTERS[seatedStall]:V.x,z:seatedStall>=0?416.55:V.z,yaw:V.yaw,pitch:V.pitch,carry:V.carry}}));
  const result=guardedSave(localStorage,SAVE_KEY,MIRROR_SAVE_KEY,fresh,lastConfirmedRaw);
  if(!result.ok){
   if(saveWarning!==result.message)notify('SAVE WARNING · '+result.message);
   saveWarning=result.message;
   const label=$('liveSaveStatus');if(label)label.textContent='SAVE NOT UPDATED · '+result.message;
   return false;
  }
  const old=lastConfirmedRaw;
  lastConfirmedRaw=fresh;lastSavedAt=result.stamp;
  saveWarning=result.mirrorOk?'':'Backup mirror unavailable; main save verified';
  if(!lastSaveArchiveAt||Date.now()-lastSaveArchiveAt>180000){
   if(validSave(old))archiveSave(old,'PREVIOUS GAME STATE');
   lastSaveArchiveAt=Date.now();
  }
  const label=$('liveSaveStatus');
  if(label)label.textContent='SAVED IN THIS BROWSER · '+new Date(result.stamp).toLocaleTimeString()+(result.mirrorOk?' · TWO VERIFIED COPIES':' · MAIN COPY ONLY');
  return true;
 }catch(err){saveWarning='Browser storage unavailable';notify('Could not save: browser storage might be full or unavailable.');return false;}
}
setInterval(()=>{if(sessionStarted)save();},5000);
addEventListener('beforeunload',()=>{if(sessionStarted)save();});
document.addEventListener('visibilitychange',()=>{giantClocks=new WeakMap();if(document.hidden){if(sessionStarted)save();music.pause();}else if(sessionStarted)music.start();});
function uiUpdate(){
 const key=a=>bindings[a].replace(/^Key/,'').replace(/^Digit/,'');$('help').textContent=key('KeyW')+'/'+key('KeyA')+'/'+key('KeyS')+'/'+key('KeyD')+' move · Mouse look · '+key('KeyE')+' interact · '+key('KeyR')+' Fast Travel · '+key('KeyL')+' ladder · '+key('KeyC')+' climb · '+key('KeyB')+' conveyor · '+key('KeyK')+' claw · '+key('KeyX')+' sell · Command+S save · Esc menu';
 $('floorStat').textContent=floorLabel(s.floor)+' / 1 FLOOR';
 $('money').textContent=centsText(s.money);
 $('pending').textContent=centsText(s.pending);
 $('carry').textContent=V.carry+' / '+capacity(s);
 $('robots').textContent=s.robots.length;
 $('progressText').textContent=s.stocked.toLocaleString()+' / '+TOTAL_ITEMS.toLocaleString()+' items · '+floorLabel(s.floor)+': '+Math.round(floorStocked(s,s.floor)/itemsPerFloor*100)+'%';
 $('progress-bar').style.width=(s.stocked/TOTAL_ITEMS*100)+'%';
 $('objective').hidden=true;
}
const renderer=(()=>{try{return new THREE.WebGLRenderer({antialias:true,powerPreference:'default',logarithmicDepthBuffer:true});}catch(e){
 $('loading').innerHTML='<div>3D graphics unavailable. Update your browser or try Chrome with hardware acceleration enabled. The game has not loaded.</div>';throw e;
}})();
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.4));
renderer.setSize(innerWidth,innerHeight);
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=POLISH_PROFILE.exposure;
document.body.prepend(renderer.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color('#d9dfe0');scene.fog=new THREE.Fog('#d9dfe0',60,225);
const camera=new THREE.PerspectiveCamera(76,innerWidth/innerHeight,.20,255);camera.rotation.order='YXZ';
scene.add(camera);
const skyLight=new THREE.HemisphereLight('#f5f9ff','#b9c1c5',1.35);scene.add(skyLight);
const sunlight=new THREE.DirectionalLight('#f9fbff',1.02);scene.add(sunlight);
const studioLighting=createStudioLighting(renderer,scene,sunlight,skyLight);
const toon=(c,extra={})=>softFinish(c,.035,.54,extra);
const baseMat=new THREE.MeshStandardMaterial({color:'#d9dedf',roughness:.52,metalness:.12});
const pastel=['#849b92','#83949c','#b5a28b','#9aaba9','#a5a19a'];
const goods=['SOUP','WATER','WINE','CEREAL','SODA'];
const FLOOR_W=MEGA.right-MEGA.left,FLOOR_D=MEGA.back-MEGA.front,FRONT=MEGA.front,BACK=MEGA.back;
// Roughly four times taller than the prototype: 13.5m industrial racks.
const RACK_HEIGHT=MEGA.rackHeight,CEILING_Y=MEGA.ceilingHeight;
const TIER_Y=MEGA.tierY,CHEST_REACH=1.8;
const dummy=new THREE.Object3D(),color=new THREE.Color();
const placeRay=new THREE.Raycaster(),groundForPlacement=new THREE.Plane(new THREE.Vector3(0,1,0),0),placeHit=new THREE.Vector3();

const {add,cube,roundedGeo,round,textLabel,clearWorld}=createRendering({getWorld:()=>world,scene,toon});
const {makeMike,botAppearance,makeMegaCrab}=createCharacters({s,add,round,toon,textLabel,getWorld:()=>world});
const {buildShell,buildService,buildShelves,updateDetail,refreshStock,drawProduct,getMike,menuPortrait}=createEnvironment({
 s,scene,add,cube,round,roundedGeo,textLabel,toon,dummy,color,goods,pastel,
 FLOOR_W,FLOOR_D,CEILING_Y,RACK_HEIGHT,TIER_Y,makeMike
});
const {makeBelt,makeTransferBridges,syncTransferBridges,makeReceivingSystem,makeCart,makeLadder,makePalletJack,makeClaws,makeStockPiles}=createEquipment({
 s,round,getWorld:()=>world,getBeltCrates:()=>beltCrates,getFeedCrates:()=>feederCrates,setClawVisual:claw=>clawVisual=claw
});
const doors=createDoors({getWorld:()=>world,getFloor:()=>s.floor,round,cube,textLabel});
const bathroom=createBathroom({state:s});
const checkout=createCheckout({getWorld:()=>world,getFloor:()=>s.floor,round,textLabel});
let staticWorld=null;
function buildWorld(){
 if(seatedStall>=0)standFromToilet();
 // Saved overlapping robot placements are repaired before meshes spawn.
 // Do not relocate passing or queued robots during equipment rebuilds.
 if(world&&staticWorld)world.remove(staticWorld);
 clearWorld(world);
 world=new THREE.Group();world.scale.x=MAP_WIDTH_MULTIPLIER;world.position.x=MAP_WIDTH_CENTER*(1-MAP_WIDTH_MULTIPLIER);scene.add(world);
 currentFloor=s.floor;flyingCartons=[];incomingCartonCounts=new Map();beltCrates=[];feederCrates=[];clawVisual=null;cartMesh=null;cartMeshes=[];ladderMesh=null;palletMesh=null;placedClawMeshes=[];pileMeshes=[];robotModels=new Map();crabModel=null;robotGhost=null;
 // Persistent architectural mesh: purchases and raids rebuild only dynamic equipment.
 if(!staticWorld){
  const main=world;staticWorld=new THREE.Group();staticWorld.name='staticSuperstore';world=staticWorld;
  buildShell();buildService();buildShelves();doors.build();checkout.build();makeReceivingSystem();bathroom.build(staticWorld);
  restoreObjectProportions(staticWorld,MAP_WIDTH_MULTIPLIER);staticWorld.userData.proportionFixed=true;world=main;
 }else refreshStock();
 world.add(staticWorld);bathroom.sync();
 for(let a=0;a<AISLES;a++)for(let segment=0;segment<s.belts[s.floor][a];segment++)makeBelt(s.floor,a,segment);
 for(const b of s.freeBelts)if(b.floor===s.floor)makeBelt(s.floor,Math.max(0,Math.min(AISLES-1,Math.round((b.x-8)/10))),0,b);
 makeTransferBridges();
 for(const robot of s.robots)if(robot.placed&&robot.floor===s.floor)robotModels.set(robot.id,botAppearance(robot));
 if(crabEnabled(s,DEV_MODE)&&(crabTamed(s)||s.crab.devOverride==='on'&&DEV_MODE||floorStocked(s,s.floor)<itemsPerFloor)){
  crabModel=makeMegaCrab();
  // Make the complete crab about one-third smaller (body, legs and pincers),
  // while keeping the widened aisle clearance and normal patrol animation.
  // Only the model is scaled: raid timing, stock damage and saves are unchanged.
  // Keep the crab's previous compact physical silhouette even as the
  // aisles expand to 16m visually. Only cosmetic geometry changes.
  // A broader intimidating animal, with the rest of the store still proportional.
  crabModel.scale.set(.77/MAP_WIDTH_MULTIPLIER,.77,.77);
 }
 for(const platform of platformsOnFloor(s)){
  const model=makeCart();if(model){cartMeshes.push({platform,model});if(platform===s.cart)cartMesh=model;}
 }
 palletMesh=makePalletJack();placedClawMeshes=makeClaws();pileMeshes=makeStockPiles();
 ladderMesh=makeLadder();
 // Normalize actual mesh widths, preserving intentionally wider aisle coordinates.
 world.userData.proportionStats=restoreObjectProportions(world,MAP_WIDTH_MULTIPLIER);
 for(const child of world.children)if(child!==staticWorld)child.traverse(o=>{if(o.isMesh&&o.material&&!o.material.transparent&&!(o.material instanceof THREE.MeshBasicMaterial)){o.castShadow=true;o.receiveShadow=true;}});
 studioLighting.invalidate();uiUpdate();
}
// A transfer is recorded at the exact point the logical carton moves. A
// rendered carton now travels visibly from the old segment to the next one,
// and its destination slot remains hidden until the moving carton arrives.
// No duplicated inventory is produced; graphics are transient only.
function beltRenderKey(type,id,a,segment){
 return type==='free'?'free:'+id:'legacy:'+a+':'+segment;
}
function enqueueBeltVisualTransfer(event){
 // Elevated links use a delayed enclosed transfer system, not a carton
 // visibly flying through shelving at ground level.
 if(event.bridge||event.floor!==s.floor||flyingCartons.length>=110)return;
 const fromKey=event.type==='free'?beltRenderKey('free',event.fromId):
  beltRenderKey('legacy',0,event.fromAisle,event.fromSegment);
 const toKey=event.type==='free'?beltRenderKey('free',event.toId):
  beltRenderKey('legacy',0,event.toAisle,event.toSegment);
 const entries=key=>beltCrates.filter(b=>b.freeId?
  key==='free:'+b.freeId:key==='legacy:'+b.aisle+':'+b.segment);
 const from=entries(fromKey),to=entries(toKey);
 if(!from.length||!to.length)return;
 // Source slot is the old lead carton removed by the transfer; destination
 // slot is the newly occupied slot in the receiving belt section.
 const fromCount=event.type==='free'?(s.freeBelts.find(b=>b.id===event.fromId)?.items||0):
  (s.beltItems[event.floor][event.fromAisle][event.fromSegment]||0);
 const toCount=event.type==='free'?(s.freeBelts.find(b=>b.id===event.toId)?.items||0):
  (s.beltItems[event.floor][event.toAisle][event.toSegment]||0);
 const src=from.find(b=>b.slot===Math.min(2,fromCount))||from[0];
 const dst=to.find(b=>b.slot===Math.min(2,Math.max(0,toCount-1)))||to[0];
 if(!src?.crate||!dst?.crate)return;
 world.updateMatrixWorld(true);
 const start=world.worldToLocal(src.crate.getWorldPosition(new THREE.Vector3()));
 const finish=world.worldToLocal(dst.crate.getWorldPosition(new THREE.Vector3()));
 if(start.distanceTo(finish)>14)return;
 const graphic=src.crate.clone(true);
 graphic.name='movingRealConveyorCarton';graphic.visible=true;
 graphic.position.copy(start);
 graphic.quaternion.copy(src.crate.getWorldQuaternion(new THREE.Quaternion()));
 world.add(graphic);
 const corner=src.crate.parent.rotation.y!==dst.crate.parent.rotation.y?new THREE.Vector3(finish.x,start.y,start.z):null;
 flyingCartons.push({graphic,start,finish,corner,fromRotation:graphic.quaternion.clone(),
  toRotation:dst.crate.getWorldQuaternion(new THREE.Quaternion()),toKey,
  started:performance.now(),duration:650});
}
function updateFlyingCartons(now){
 incomingCartonCounts=new Map();
 for(let i=flyingCartons.length-1;i>=0;i--){
  const flight=flyingCartons[i],t=Math.max(0,Math.min(1,(now-flight.started)/flight.duration));
  if(t>=1){world.remove(flight.graphic);flyingCartons.splice(i,1);continue;}
  const smooth=t*t*(3-2*t);
  if(flight.corner){const one=1-smooth;flight.graphic.position.copy(flight.start).multiplyScalar(one*one).addScaledVector(flight.corner,2*one*smooth).addScaledVector(flight.finish,smooth*smooth);}else flight.graphic.position.lerpVectors(flight.start,flight.finish,smooth);
  flight.graphic.position.y+=Math.sin(Math.PI*t)*.055;
  flight.graphic.quaternion.copy(flight.fromRotation).slerp(flight.toRotation,smooth);
  incomingCartonCounts.set(flight.toKey,(incomingCartonCounts.get(flight.toKey)||0)+1);
 }
}
function nearestAisle(){let a=Math.round((V.x-8)/10);return Math.max(0,Math.min(AISLES-1,a));}
function nearestBay(){return Math.max(0,Math.min(BAYS-1,Math.round((V.z-13)/2.65)));}
function nearby(x,z,d){return Math.hypot(V.x-x,V.z-z)<d;}
function nearbyExpress(){return EXPRESS_STATIONS.find(station=>nearby(station.x,station.arrivalZ,4.5))||null;}
function nearbyTravel(){return FAST_TRAVEL_DESTINATIONS.find(station=>nearby(station.x,station.arrivalZ,2.5))||nearbyExpress();}
function cellToStock(){
 const a=nearestAisle(),bay=nearestBay();
 if(Math.abs(V.x-aisleX(a))>2.7||Math.abs(V.z-bayZ(bay))>1.75)return -1;
 const faceX=-Math.sin(V.yaw),side=faceX>=0?1:0;
 const tier=V.pitch>.78?3:V.pitch>.38?2:V.pitch<-.3?0:1;
 // Fill the deepest available row first on the same physical shelf module.
 const first=Math.floor(bay/3)*3;
 for(let row=2;row>=0;row--){const id=cellId(s.floor,a,side,first+row,tier);if(s.fill[id]<SLOTS)return id;}
 return cellId(s.floor,a,side,bay,tier);
}
function nearestLadder(distance=1.8){
 let best=null,dist=distance;
 for(const l of s.ladders)if(l.floor===s.floor){
  const d=Math.hypot(V.x-l.x,V.z-l.z);if(d<dist){dist=d;best=l;}
 }
 return best;
}
function isLadderNear(){return !!nearestLadder(3.2);}
function isCartNear(){return s.levels.cart&&s.cart.mounted&&s.cart.floor===s.floor&&nearby(aisleX(s.cart.aisle),s.cart.z,2.5);}
function canReach(tier){return canStockFromHeight(tier,V.y,false);}
function toggleClimb(){
 if(climbingLadderId!==null){climbingLadderId=null;notify('Released ladder.');return;}
 const l=nearestLadder(1.9);
 if(!l){notify('Approach a placed ladder and press C to climb.');return;}
 climbingLadderId=l.id;V.vy=0;V.x=l.x;V.z=l.z;
 notify('Climbing: W up · S down · C release.');
}
function manualStock(){
 if(!V.carry)return false;
 const id=cellToStock();
 if(id<0)return false;
 const t=id%TIERS;
 if(!canReach(t)){notify(t===3?'TOP RACK: buy the telescopic ladder extension or mobile cart for 3¢ items!':t===2?'HIGH RACK: a nearby step ladder earns you 2¢ per item!':'That rack needs a jump or a nearby ladder.');return false;}
 const old=s.fill[id],c=place(s,id,false);
 if(!c){notify('That shelf is full. Look for another empty spot.');return false;}
 V.carry--;drawProduct(id,old);music.stock();
 // Shelves becoming full unlocks the entrance; the player decides when to open it.
 return true;
}
function nearestBrokenRobot(){
 let nearest=null,dist=repairRange(s);
 for(const robot of s.robots){
  if(!robot.broken||robot.wrecked||!robot.placed||robot.floor!==s.floor)continue;
  const d=Math.hypot(V.x-robot.x,V.z-robot.z);
  if(d<dist){nearest=robot;dist=d;}
 }
 return nearest;
}
function cancelRepairHold(){
 if(repairingRobotId!==null)resetRobotRepair(s,repairingRobotId);
 repairingRobotId=null;repairKeyConsumed=false;
}
function tickRobotRepair(dt){
 if(!held.KeyE||modal||ending||placementRobotId!==null||s.cart.mounted||s.pallet.driving){
  if(repairingRobotId!==null)cancelRepairHold();
  return false;
 }
 if(repairKeyConsumed)return true;
 const robot=nearestBrokenRobot();
 if(!robot){
  if(repairingRobotId!==null){
   resetRobotRepair(s,repairingRobotId);repairingRobotId=null;
   repairKeyConsumed=true;return true;
  }
  return false;
 }
 if(repairingRobotId!==null&&repairingRobotId!==robot.id)
  resetRobotRepair(s,repairingRobotId);
 repairingRobotId=robot.id;
 repairRobot(s,robot.id,dt);
 if(!robot.broken){
  repairingRobotId=null;repairKeyConsumed=true;
  notify('STOCKER #'+robot.id+' repaired after 6 seconds · Back in service!');
  save();
 }
 return true;
}
function act(source='keyboard'){
 if(modal||ending||placementRobotId!==null)return;
 if(source==='keyboard'&&!s.pallet.driving&&!s.cart.mounted&&!crabRiding&&climbingLadderId===null){
  if(seatedStall>=0){if(doorInteractionHeld)return;doorInteractionHeld=true;if(seatedStall===1)openGraffiti();else standFromToilet();return;}
  const toilet=nearToilet(V.x,V.z);if(toilet>=0&&V.y<=.05){if(doorInteractionHeld)return;doorInteractionHeld=true;seatedStall=toilet;V.x=STALL_CENTERS[toilet];V.z=417.25;V.y=-.65;V.vy=0;V.yaw=Math.PI;return;}
  const stall=nearStallDoor(V.x,V.z);if(stall>=0){if(doorInteractionHeld)return;doorInteractionHeld=true;s.stallDoors=normalizeStallDoors(s.stallDoors);if(!canToggleStallDoor(stall,s.stallDoors[stall],V.x,V.z)){notify('Stand clear of the swinging stall door.');return;}s.stallDoors[stall]=!s.stallDoors[stall];bathroom.sync();save();return;}
  if(nearBathroomDoor(V.x,V.z)){if(doorInteractionHeld)return;doorInteractionHeld=true;if(!canToggleBathroomDoor(s.bathroomOpen,V.x,V.z)){notify('Move away from the door before closing or opening it.');return;}s.bathroomOpen=!s.bathroomOpen;bathroom.sync();save();notify(s.bathroomOpen?'Bathroom door opened.':'Bathroom door closed.');return;}
 }
 if(doors.nearFire(V.x,V.z)){
  if(doorInteractionHeld)return;
  doorInteractionHeld=true;
  notify(doors.toggleFire()?'The FIRE EXIT opens... but a brick wall blocks the way.':'The fire exit is closed.');
  return;
 }
 if(doors.nearEntrance(V.x,V.z)){
  if(doorInteractionHeld)return;
  doorInteractionHeld=true;
  if(!canOpenStore(s)){notify('You have to stock the entire building before opening.');return;}
  if(doors.openEntrance()){
    notify('The building is fully stocked. Opening for the grand opening!');
    setTimeout(()=>beginEnding(),1350);
  }
  return;
 }
 const register=checkout.nearest(V.x,V.z);
 if(register>=0){
   notify('CHECKOUT '+String(register+1).padStart(2,'0')+' · Card terminal powered; customer payments begin at the grand opening.');
   return;
 }
 if(nearestBrokenRobot())return; // E must be continuously held; clicks never repair.
 if(nearby(1.5,-7,4.0)){
  // Clicking is used for robot placement / picking up inventory. Mike's
  // dialogue should only respond to the universal E interaction key.
  if(source==='keyboard')openShop();
  return;
 }
 if(nearby(PAY.x,PAY.customerZ,PAY.interactionRadius)){const paid=payOut(s);if(paid)showPayReceipt(paid);else notify('Your payroll balance is currently $0.00. Stock more products to earn wages.');save();return;}
 if(nearbyExpress()){openElevator();return;}
 if(V.carry<capacity(s)&&nearestWarehouseCrate(V.x,V.z,2.75)){
  V.carry++;notify('Picked up boxed inventory from the warehouse supply crates.');return;
 }
 if(nearby(DOCK.x,DOCK.z,4.4)&&V.carry<capacity(s)){V.carry++;return;}
 if(collectNearbyPile()){notify('Collected product from your pallet drop-off.');return;}
 if(V.carry<capacity(s)){
  const source=nearestBeltStock();
  if(source&&((source.freeId&&takeFreeBelt(s,source.freeId))||(!source.freeId&&takeBelt(s,s.floor,source.aisle,source.segment)))){V.carry++;notify('Picked up one delivered conveyor product.');return;}
 }
 if(manualStock())return;
 // With empty hands, E is an accessible alternative to C for gripping a ladder.
 if(!V.carry&&(climbingLadderId!==null||nearestLadder(1.9))){
   if(doorInteractionHeld)return;
   doorInteractionHeld=true;toggleClimb();return;
 }
}
function nearbyPallet(d=3){return s.pallet.floor===s.floor&&nearby(s.pallet.x,s.pallet.z,d);}
function nearbyPlatform(d=3){return !!closestPlatform(s,V.x,V.z,s.floor,d);}
// G mounts or dismounts the conquered crab. WASD steers without belt collisions.
function toggleCrabRide(){
 if(crabRiding){
  crabRiding=false;
  const p=s.crab.patrol[s.floor];
  V.x=p.x;V.z=Math.max(9.5,Math.min(LAST_BAY,p.z+5));V.y=0;V.vy=0;
  save();notify('Dismounted your crab · Press G near it to ride again.');return true;
 }
 if(!crabTamed(s)){notify('Buy King of the Crab from Mustache Mike after stocking 67,200 products.');return false;}
 if(!crabModel||s.pallet.driving||s.cart.mounted||climbingLadderId!==null){
  notify('Stand on foot near your tamed crab to ride it.');return false;
 }
 const p=s.crab.patrol[s.floor];
 if(Math.hypot(V.x-p.x,V.z-p.z)>6.5){
  notify('Approach the crab before pressing G.');return false;
 }
 crabRiding=true;V.x=p.x;V.z=p.z;V.y=2.35;V.vy=0;
 notify('KING OF THE CRAB · WASD steer · Mouse look · G dismount · Zero raids.');
 return true;
}
function toggleVehicle(){
 if(s.pallet.driving){s.pallet.driving=false;notify('Parked pallet jack. Drive it with F before loading a giant robot.');save();return;}
 if(s.cart.mounted){s.cart.mounted=false;V.y=0;notify('Exited motorized platform.');save();return;}
 if(nearbyPallet(3.8)){s.pallet.driving=true;climbingLadderId=null;V.x=s.pallet.x;V.z=s.pallet.z;notify('PALLET JACK · WASD drive · U collect at warehouse or load giant robot · F park');return;}
 const platform=closestPlatform(s,V.x,V.z,s.floor,3.6);
 if(platform){selectPlatform(s,platform.id);climbingLadderId=null;save();notify('PLATFORM #'+platform.id+' · WASD drive · Space raise · Ctrl lower · F exit');return;}
 notify('Approach the pallet jack or the motorized ladder platform, then press F.');
}
function handlePalletCargo(){
 if(s.pallet.floor!==s.floor||!nearbyPallet(5)){notify('Approach the pallet jack first.');return;}
 const giant=nearestGiantForPallet(s);
 // An empty jack at receiving must collect stock, even if an empty giant is nearby.
 if(!s.pallet.load&&palletAtSupply(s)){const n=loadPallet(s);if(n){save();notify('Warehouse loaded '+n+' products. Drive to your giant robot and press U.');return;}}
 if(giant){if(!s.pallet.driving){notify('Mount the pallet jack with F before manually loading a giant robot.');return;}if(!s.pallet.load){notify('Jack empty. Return to the warehouse and press U to collect stock.');return;}const wasEmpty=!giant.giantCargo;const transferred=loadGiantFromPallet(s,giant.id);if(transferred){if(wasEmpty)giantClocks.set(giant,performance.now());music.stock();save();notify('GIANT #'+giant.id+' · MANUALLY LOADED '+transferred+' · '+giant.giantCargo+'/'+giantCapacity(s)+' stored · '+s.pallet.load+' left on jack');}else notify(giant.giantTransit?'Wait until the giant robot stops traveling.':'Giant robot storage is full.');return;}
 // When carrying a load, prefer unloading at a valid aisle—even if that
 // location happens to fall within the rear dock's loading radius.
 if(s.pallet.load){
  const dropped=unloadPallet(s);if(dropped)music.stock();
  if(dropped){buildWorld();save();notify('Delivered '+dropped+' products to aisle '+(Math.round((s.pallet.x-8)/10)+1)+'. Place a claw with K to feed a conveyor.');return;}
 }
 const count=loadPallet(s);
 if(count){notify('Loaded '+count+' products · '+s.pallet.load+'/'+palletCapacity(s)+' capacity. Drive to an aisle with WASD.');save();return;}
 notify(s.pallet.load?'Drive to the front of an aisle, then press U to unload.':'Park near rear inventory to load the pallet jack.');
}
function nearestFreeBelt(distance=3.1){
 let closest=null,best=distance;
 for(const b of s.freeBelts){
  if(b.floor!==s.floor)continue;
  const d=Math.hypot(V.x-b.x,V.z-b.z);
  if(d<best){closest=b;best=d;}
 }
 return closest;
}
function freeBeltPlacement(){
 const heading=FREE_BELT_VECTORS[freeBeltDirection];
 // Place in the chosen direction, not an aisle-specific path or warehouse
 // checkpoint. World-grid snapping allows clean joins with other segments.
 return {x:snapFreeCoordinate(V.x+heading[0]*2.65),z:snapFreeCoordinate(V.z+heading[1]*2.65)};
}
function installClaw(){
 if(!s.clawInventory.length){notify('Buy an Automated Item Claw from Mike first.');return;}
 const free=s.freeBelts.filter(b=>b.floor===s.floor&&!s.claws.some(c=>c.freeBeltId===b.id)&&Math.hypot(V.x-b.x,V.z-b.z)<4.4).sort((a,b)=>Math.hypot(V.x-a.x,V.z-a.z)-Math.hypot(V.x-b.x,V.z-b.z))[0]||nearestFreeBelt(4.4);
 if(free){const claw=deployFreeClaw(s,free.id);if(!claw){notify('A claw is already supplying this segment.');return;}
  buildWorld();save();notify('Claw linked to free conveyor #'+free.id+' · Supply from nearby dock or stock piles.');return;}
 const a=nearestAisle(),n=s.belts[s.floor][a],bay=n?BAYS-n:nearestBay();
 if(!n||Math.abs(V.x-(aisleX(a)+1.4))>4.4||Math.abs(V.z-bayZ(bay))>5.0){
  notify('Install a belt first, then stand near the belt endpoint and press K.');return;
 }
 const claw=deployClaw(s,s.floor,a,bay);
 if(!claw){notify('A claw is already placed at this belt endpoint.');return;}
 buildWorld();save();notify('Item claw installed. It draws ONLY from nearby inventory or pallet piles, then supplies the belt.');
}
function toggleJunction(){
 const b=nearestFreeBelt(3.1);if(!b){notify('Stand near a custom conveyor and press J.');return;}
 if(!b.junctionMode&&isBlocked(b.x,b.z,b.floor,1.30)){notify('A routing junction needs clear space for its transfer deck.');return;}
 const enabled=toggleFreeBeltJunction(s,b.id);if(enabled===null){notify('Connect at least two outbound conveyor sections first. Imported elevated links keep their fixed routes.');return;}
 buildWorld();save();notify(enabled?'SORTING JUNCTION ACTIVE · Round-robin routing, full exits skipped. J returns to fixed routing.':'FIXED CONVEYOR ROUTING RESTORED');
}
function turnBelt(){
 const free=nearestFreeBelt(2.7);
 if(free){const dir=turnFreeBelt(s,free.id);buildWorld();save();notify('Custom conveyor #'+free.id+' now faces '+['NORTH','EAST','SOUTH','WEST'][dir]+'.');return;}
 const a=nearestAisle(),n=s.belts[s.floor][a];
 if(!n||Math.abs(V.x-(aisleX(a)+1.4))>4.4||Math.abs(V.z-bayZ(BAYS-n))>5){
   freeBeltDirection=(freeBeltDirection+1)%4;notify('Free-placement direction: '+['NORTH (-Z)','EAST (+X)','SOUTH (+Z)','WEST (-X)'][freeBeltDirection]+'. B places a new belt ahead.');return;
 }
 const angle=rotateBelt(s,s.floor,a,n-1);buildWorld();save();
 notify('Belt outlet turned '+['FORWARD','RIGHT','REVERSE','LEFT'][angle]+'. Right/left transfers only to a connected adjacent belt.');
}
function collectNearbyPile(){
 if(V.carry>=capacity(s))return false;
 const index=s.stockPiles.findIndex(p=>p.floor===s.floor&&p.count>0&&nearby(p.x,p.z,3));
 if(index<0)return false;
 if(!takePile(s,index,1))return false;
 V.carry++;return true;
}
function nearestBeltStock(){
 let best=null,dist=2.7;
 for(let a=0;a<AISLES;a++){
  const n=s.belts[s.floor][a];
  if(!n||!s.beltStock[s.floor][a])continue;
  for(let seg=0;seg<n;seg++){
   if(!s.beltItems[s.floor][a][seg])continue;
   const x=aisleX(a)+1.4,z=bayZ(BAYS-1-seg),d=Math.hypot(V.x-x,V.z-z);
   if(d<dist){dist=d;best={aisle:a,segment:seg,x,z};}
  }
 }
 for(const b of s.freeBelts){if(b.floor!==s.floor||!b.items)continue;const d=Math.hypot(V.x-b.x,V.z-b.z);if(d<dist){dist=d;best={freeId:b.id,x:b.x,z:b.z};}}
 return best;
}
function startRobotPlacement(id){
 if(s.robots.some(r=>r.id===id&&r.wrecked)){notify('CRAB DESTROYED THIS ROBOT · Sell for 25% before buying and deploying a replacement.');return;}
 placementRobotId=id;placementSpot=null;show(null);running=true;document.exitPointerLock?.();
 robotGhost=botAppearance({x:V.x,z:V.z,carry:0,id:-1});
 robotGhost.scale.setScalar(.9);
 robotGhost.traverse(o=>{
  if(o.isMesh){o.material=o.material.clone();delete o.material.userData.mmSessionShared;o.material.transparent=true;o.material.opacity=.55;o.material.depthWrite=false;}
 });
 notify('ROBOT PLACEMENT · Walk to an aisle and LEFT CLICK to install · Escape cancels');
}
function completeRobotPlacement(){
 if(placementRobotId===null)return false;
 const a=placementSpot?.aisle??nearestAisle(),bay=placementSpot?.bay??nearestBay();
 const x=aisleX(a),z=bayZ(bay);
 if(!placementSpot&&(V.z<11||V.z>LAST_BAY+1.8||Math.abs(V.x-x)>2.4)){
  notify('Walk to an aisle or aim your pointer at a visible aisle floor.');return false;
 }
 if(isBlocked(x,z,s.floor)||blockedEquipment(s,x,z)){notify('That location is occupied. Choose an open spot.');return false;}
 if(!assignRobot(s,placementRobotId,s.floor,a,bay))return false;
 const id=placementRobotId;placementRobotId=null;placementSpot=null;
 if(robotGhost){world.remove(robotGhost);robotGhost=null;}
 buildWorld();save();
 notify('Robot #'+id+' installed in aisle '+(a+1)+'. It will use the closest stock source.');
 return true;
}
function cancelPlacement(){
 if(placementRobotId===null)return false;
 placementRobotId=null;placementSpot=null;
 if(robotGhost){world.remove(robotGhost);robotGhost=null;}
 notify('Placement canceled. Your purchased robot remains in Mike’s shop.');return true;
}
function sellNearby(){
 let best=null,dist=2.7;
 for(const l of s.ladders.filter(l=>l.floor===s.floor)){
  const d=Math.hypot(V.x-l.x,V.z-l.z);
  if(d<dist){dist=d;best={type:'ladder',id:l.id};}
 }
 if(!best||best.type!=='ladder')for(const claw of s.claws.filter(c=>c.floor===s.floor)){
  const d=Math.hypot(V.x-claw.x,V.z-claw.z);
  if(d<dist){dist=d;best={type:'claw',id:claw.id};}
 }
 if(!best||!['ladder','claw'].includes(best.type))for(const r of s.robots.filter(r=>r.placed&&r.floor===s.floor)){
  const d=Math.hypot(V.x-r.x,V.z-r.z);
  if(d<dist){dist=d;best={type:'robot',id:r.id};}
 }
 if(!best||!['ladder','claw'].includes(best.type))for(const b of s.freeBelts.filter(b=>b.floor===s.floor)){
  const d=Math.hypot(V.x-b.x,V.z-b.z);if(d<dist){dist=d;best={type:'freeBelt',id:b.id};}
 }
 if(!best||!['ladder','claw'].includes(best.type))for(let a=0;a<AISLES;a++){
  const n=s.belts[s.floor][a];if(!n)continue;
  const z=bayZ(BAYS-n),d=Math.hypot(V.x-(aisleX(a)+1.4),V.z-z);
  if(d<dist){dist=d;best={type:'belt',a,seg:n-1};}
 }
 if(!best){notify('Walk close to a robot, item claw, ladder, or END conveyor segment and press X.');return;}
 const wasWrecked=best.type==='robot'&&!!s.robots.find(r=>r.id===best.id)?.wrecked;
 const refund=best.type==='ladder'?sellLadder(s,best.id):best.type==='robot'?sellRobot(s,best.id):best.type==='claw'?sellClaw(s,best.id):best.type==='freeBelt'?sellFreeBelt(s,best.id):sellBelt(s,s.floor,best.a,best.seg);
 if(!refund){notify('Cannot sell that equipment.');return;}
 if(best.type==='ladder'&&climbingLadderId===best.id){climbingLadderId=null;V.y=0;V.vy=0;}
 buildWorld();save();
 notify('Sold '+best.type+' for '+centsText(refund)+(wasWrecked?' (25% crab-damage scrap value; replacement slot now free).':' (50% of original cost).'));
}
function pointerRequest(){
 if(modal||ending||devCursorFree||document.pointerLockElement===renderer.domElement||!renderer.domElement.requestPointerLock)return;
 try{const result=renderer.domElement.requestPointerLock();if(result?.catch)result.catch(()=>{});}catch{}
 // Browser may refuse pointer lock without a trusted gesture. Free mouse look
 // remains enabled, and the next gameplay key retries capture automatically.
 $('lookPrompt').hidden=true;
}

function upcomingCoinOffer(){
 for(const key of ['cash','floor3']){
  const entry=s.coinOffers[key];
  if(entry.unlocked&&!entry.played&&!entry.declined&&coinFlipStake(s,key)>0&&!entry.seen)return key;
 }
 return null;
}
const coinCash=cents=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(cents/100);
function renderCoinFlip(){
 const key=activeCoinOffer;if(!key)return;
 const stake=coinFlipStake(s,key),second=key==='floor3';
 $('coinTitle').textContent=second?'28,800 STOCKED · ALL-IN COIN FLIP':'THE $3,000 SECRET FLIP';
 $('coinStake').textContent=coinCash(stake|| (second?s.money:COIN_FLIP_FIRST_STAKE))+' AT STAKE';
 $('coinDescription').textContent=second?
  'You stocked 28,800 products. YES flips a fair coin for your ENTIRE CURRENT CASH BALANCE. Heads doubles your money; tails takes ALL of it. NO permanently rejects this offer. This is your only decision.':
  'You have reached $3,000 cash. YES flips a fair coin: HEADS wins another $3,000, TAILS loses $3,000. NO permanently rejects the offer. There is no waiting or retrying.';
 $('coinOutcome').textContent=stake?'Choose YES to risk this amount or NO to refuse forever. No postponing.':
  'You need the full wager in your account before deciding.';
 $('coinEmblem').classList.remove('flip-result');$('coinEmblem').innerHTML='<span>MM</span>';
 $('coinHeads').hidden=$('coinTails').hidden=false;
 $('coinHeads').disabled=!stake;$('coinTails').disabled=false;
 $('coinHeads').textContent='YES · FLIP THE COIN';
 $('coinTails').textContent='NO · DECLINE FOREVER';
 $('coinClose').hidden=true;
}
function openCoinFlip(key){
 if(!['cash','floor3'].includes(key)||!s.coinOffers[key].unlocked||s.coinOffers[key].played||s.coinOffers[key].declined)return false;
 activeCoinOffer=key;markCoinOfferSeen(s,key);renderCoinFlip();save();show('coinflip');return true;
}
function closeCoinFlip(){
 activeCoinOffer=null;save();resume();
}
function updateSecretCoinOffer(){
 if(!sessionStarted)return;
 const newly=refreshCoinOffers(s);
 if(newly.length)save();
 if(!modal&&running&&!coinCinema.isActive()){
  const unseen=upcomingCoinOffer();
  if(unseen)openCoinFlip(unseen);
 }
}
function acceptSecretCoin(){
 const key=activeCoinOffer;if(!key||modal!=='coinflip')return;
 const unit=typeof crypto!=='undefined'&&crypto.getRandomValues?
  crypto.getRandomValues(new Uint32Array(1))[0]/4294967296:Math.random();
 const result=acceptCoinFlip(s,key,unit);
 if(!result){renderCoinFlip();return;}
 save();uiUpdate();showSaveOrigin();
 // Result was resolved and saved exactly once before the cutscene begins.
 activeCoinOffer=null;show('coinCinema');held={};mouseDown=false;
 const angles=[V.yaw,V.yaw+.7,V.yaw-.7,V.yaw+Math.PI/2,V.yaw-Math.PI/2,V.yaw+Math.PI];let spot={x:V.x,z:V.z};
 for(const yaw of angles){const candidate={x:V.x-Math.sin(yaw)*2.1/MAP_WIDTH_MULTIPLIER,z:V.z-Math.cos(yaw)*2.1};if(!isBlocked(candidate.x,candidate.z,s.floor,.45)&&!blockedEquipment(s,candidate.x,candidate.z,.45,{ignoreRobots:true})){spot=candidate;break;}}
 coinCinema.start(result,{x:toWideX(spot.x),z:spot.z});
}
function rejectSecretCoin(){
 const key=activeCoinOffer;if(!key||modal!=='coinflip')return;
 if(!declineCoinFlip(s,key))return;
 save();closeCoinFlip();
 notify('SECRET OFFER DECLINED · This coin flip will never return.');
}

function show(id){
 giantClocks=new WeakMap();
 for(const key of ['intro','shop','elevator','coinflip','graffiti','end'])$(key).classList.toggle('open',key===id);
 modal=id;running=!id&&!ending;
 $('lookPrompt').hidden=true;
 if(id==='intro'){$('resumeShift').hidden=!(sessionStarted||validSave(ORIGINAL_SAVE_DATA)||listSlots(localStorage).length);$('pauseSave').hidden=!sessionStarted;$('savedPanel').hidden=true;$('settingsPanel').hidden=true;$('savePicker').hidden=true;$('overwritePanel').hidden=true;$('deletePanel').hidden=true;pendingDelete=null;pendingOverwrite=null;captureBinding=null;refreshTitlePortrait();}
 if(id)$('firstShiftTip').hidden=true;
 if(id&&document.pointerLockElement===renderer.domElement){deliberateUnlock=true;document.exitPointerLock?.();}
}
function resume(){
 if(modal==='coinCinema'&&coinCinema.isActive())return;
 // Close dialogue, clear the old held interaction keys and restore focus.
 // The shop Close button invokes this in the same trusted click activation,
 // so browsers can immediately grant pointer lock.
 sessionStarted=true;show(null);held={};mouseDown=false;actionClock=0;doorInteractionHeld=false;devCursorFree=false;
 ignoreMouseUntil=performance.now()+80;music.start();if(!tutorialSeen){clearTimeout(tipTimer);$('firstShiftTip').classList.remove('fading');$('tipConfirm').textContent='Press '+bindings.KeyF.replace(/^Key/,'').replace(/^Digit/,'')+' to confirm';$('firstShiftTip').hidden=false;}else $('firstShiftTip').hidden=true;
 renderer.domElement.tabIndex=0;
 renderer.domElement.focus({preventScroll:true});
 pointerRequest();
}
$('coinHeads').addEventListener('click',acceptSecretCoin);
$('coinTails').addEventListener('click',rejectSecretCoin);
$('coinClose').addEventListener('click',closeCoinFlip);
function openShop(){
 if(!nearby(1.5,-7,4.6)){notify('Find Mustache Mike at the front customer service counter.');return;}
 // No mouse click interaction: E only, consistent with payroll / checkout.
 held.KeyE=false;mouseDown=false;actionClock=0;
 shopLastReceipt='';shopQuery='';shopFilter='all';show('shop');renderShop();
}
// The skill-tree graph is presentation only. All prerequisites and prices come
// from UPGRADES and the production purchase() function; save data is unchanged.
const SKILL_LAYOUT={
 carryHarness:[0,205],courierStride:[0,424],warehouseLogistics:[0,643],
 doubleJump:[0,915],airControl:[0,1100],
 warehouseFocus:[1,205],robotEfficiency:[1,350],clawCycle:[1,630],beltMotor:[1,790],
 repairTraining:[2,205],robotReliability:[2,350],crabKing:[2,550],
 retailMargin:[3,205],robotCommission:[3,350],cashback:[3,500]
};
const FOUNDATION_LAYOUT={
 capacity:[0,105],speed:[0,324],palletCapacity:[0,543],jump:[0,805],
 robotSpeed:[1,105],itemClaw:[1,525],
 robot:[2,105],shelfBonus:[3,105]
};
const SKILL_BRANCHES=['Handling','Automation','Maintenance','Retail'];
const SKILL_X=[28,328,628,928];
const techGlyphs={robot:'M4 7h16v12H4z M9 7V4h6v3 M8 12h2 M14 12h2 M9 16h6 M2 10v6 M22 10v6',handling:'M3 10l9-5 9 5-9 5-9-5z M3 10v8l9 5 9-5v-8 M12 15v8 M7 7l9 5',automation:'M3 14h18v5H3z M6 19v2 M18 19v2 M7 14V8h10v6 M10 8V4h4v4 M7 16.5h2 M15 16.5h2',maintenance:'M14 5l5-3 3 3-3 5-4 1-8 10-4-4 10-8z',retail:'M3 20h18 M6 17v-5h3v5 M11 17V8h3v9 M16 17V4h3v13 M4 8l6-5 4 2 6-3',access:'M6 22V3 M18 22V3 M6 7h12 M6 12h12 M6 17h12',travel:'M3 12h18 M15 6l6 6-6 6 M9 6l-6 6 6 6'};
function techGroup(u){const id=u.id;if(u.category==='skills')return ({Handling:'handling',Automation:'automation',Maintenance:'maintenance',Retail:'retail','Crab Mastery':'maintenance'})[u.branch]||'automation';if(u.category==='economy'||id==='autoPay')return 'retail';if(/robot|giant/i.test(id))return 'robot';if(/ladder|cart|jump/i.test(id))return 'access';if(id==='fastTravel')return 'travel';if(/claw|belt/i.test(id))return 'automation';return 'handling';}
function techIcon(group){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('class','techGlyph');svg.setAttribute('aria-hidden','true');const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',techGlyphs[group]||techGlyphs.automation);path.setAttribute('fill','none');path.setAttribute('stroke','currentColor');path.setAttribute('stroke-width','1.6');path.setAttribute('stroke-linecap','round');path.setAttribute('stroke-linejoin','round');svg.append(path);return svg;}
function rankMeter(lv,max){const meter=document.createElement('div');meter.className='techRankMeter';meter.setAttribute('aria-label','Rank '+lv+' of '+max);const count=Math.min(12,max);for(let i=0;i<count;i++){const bar=document.createElement('i');if(lv/max>i/count)bar.className='filled';meter.append(bar);}return meter;}
function shopMatches(u){const q=shopQuery.trim().toLowerCase();return (!q||(u.name+' '+u.detail+' '+u.id).toLowerCase().includes(q))&&(shopFilter==='all'||(shopFilter==='ready'?s.levels[u.id]<u.max&&skillAvailable(s,u)&&s.money>=price(u,s.levels[u.id]):techGroup(u)===shopFilter));}
function markReceipt(u,cost){shopLastReceipt=u.name+' · '+centsText(cost)+' · LV '+s.levels[u.id]+'/'+u.max;}
function makeUpgradeCard(u,view='economy'){
 const lv=s.levels[u.id],cost=price(u,lv),max=lv>=u.max;
 const scrapRequired=(u.id==='robot'||u.id==='giantRobot')&&s.robots.some(r=>r.wrecked&&!!r.giant===(u.id==='giantRobot'));
 const unlocked=skillAvailable(s,u)&&(u.id!=='crabKing'||crabEligible(s.stocked,s.crab.unlocked));
 const state=max?'maxed':scrapRequired?'locked':!unlocked?'locked':s.money<cost?'unaffordable':'ready';
 const row=document.createElement('div');
 row.className='upgrade '+(view==='skills'?'skillNode ':view==='tools'?'toolUpgrade ':'')+'state-'+state;
 row.dataset.upgrade=u.id;row.dataset.techGroup=techGroup(u);row.dataset.techState=state;
 const info=document.createElement('div');info.className='upgradeInfo';
 const name=document.createElement('strong'),desc=document.createElement('small');
 name.textContent=(view==='economy'&&u.branch?'['+u.branch+'] ':'')+u.name+(view==='economy'?' · Lv '+lv+'/'+u.max:'');
 desc.textContent=u.detail+(u.id==='giantStorage'?' · Current: '+giantCapacity(s).toLocaleString()+' products per robot.':u.id==='giantPlacement'?' · Current: '+giantPlacement(s).amount+' in '+giantPlacement(s).seconds+' seconds.':'')+(view==='economy'&&u.requires?' · Requires: '+Object.entries(u.requires).map(([id,n])=>(UPGRADES.find(x=>x.id===id)?.name||id)+' Lv '+n).join(', '):'');
 {
  const meta=document.createElement('div');meta.className='upgradeMeta';
  const family=document.createElement('span');family.className='upgradeFamily';
  family.textContent=view==='skills'?u.branch.toUpperCase():techGroup(u).toUpperCase()+' / '+String(UPGRADES.indexOf(u)+1).padStart(2,'0');
  const rank=document.createElement('span');rank.className='upgradeRank';rank.textContent='LV '+lv+' / '+u.max;
  meta.append(family,rank);info.append(meta);
 }
 const identity=document.createElement('div');identity.className='techIdentity';const emblem=document.createElement('span');emblem.className='techEmblem';emblem.append(techIcon(techGroup(u)));identity.append(emblem,name);info.append(identity,rankMeter(lv,u.max),desc);
 if(view==='skills'){
  const requirements=document.createElement('div');requirements.className='skillNeeds';
  for(const [id,n] of Object.entries(u.requires||{})){
   const req=document.createElement('span');const source=UPGRADES.find(x=>x.id===id);
   const met=(s.levels[id]||0)>=n;req.className='skillRequirement '+(met?'met':'unmet');
   req.textContent=(met?'✓ ':'◇ ')+(source?.name||id)+' '+n;
   requirements.append(req);
  }
  info.append(requirements);
 }
 const bottom=document.createElement('div');bottom.className='upgradeFooter';
 {
  const badge=document.createElement('span');badge.className='upgradeStatus';
  badge.textContent=max?'MAX RANK':scrapRequired?'SCRAP REQUIRED':!unlocked?'LOCKED':s.money<cost?'LOW FUNDS':'AVAILABLE';
  bottom.append(badge);
 }
 const btn=document.createElement('button');btn.type='button';
 btn.textContent=max?'MAXED':scrapRequired?'SCRAP FIRST':!unlocked?'LOCKED':(view==='skills'?'UNLOCK · ':'BUY · ')+centsText(cost);
 btn.setAttribute('aria-label',max?u.name+' maxed':!unlocked?u.name+' locked': 'Purchase '+u.name+' for '+centsText(cost));
 btn.disabled=max||scrapRequired||s.money<cost||!unlocked||(['cart','ladderPlus'].includes(u.id)&&!s.levels.ladder&&!s.levels.ladderUnit);
 btn.addEventListener('click',()=>{
  if(!purchase(s,u.id))return;
  markReceipt(u,cost);
  if(u.id==='robot'||u.id==='giantRobot'){
   const bot=s.robots[s.robots.length-1];
   buildWorld();save();renderShop();uiUpdate();
   notify(bot.variant==='gold'?'LEGENDARY GOLD STOCKER #'+bot.id+' · 1 in 4,000 · DOUBLE STOCKING PROFIT!':'STOCKER #'+bot.id+' · '+(bot.variant||'orange').toUpperCase()+' · '+floorLabel(bot.floor)+' / AISLE '+(bot.aisle+1));
   return;
  }
  if(['cart','ladderPlus','robotLift','crabKing'].includes(u.id))buildWorld();
  if(u.id==='crabKing'){crabSwingEnds=0;notify('KING OF THE CRAB UNLOCKED · All crab attacks stopped! Approach its shell and press G to ride.');}
  else if(u.id==='itemClaw')notify('Item claw purchased. Stand by a conveyor outlet and press K to install it.');
  else notify('UPGRADE INSTALLED · '+u.name+' · Level '+s.levels[u.id]);
  save();renderShop();uiUpdate();
  const updated=$('shopitems').querySelector('[data-upgrade="'+u.id+'"]');
  if(updated){updated.classList.add('justPurchased');if(view!=='skills')updated.scrollIntoView({block:'nearest',inline:'nearest'});}
 });
 bottom.append(btn);row.append(info,bottom);
 return row;
}
function renderSkillGraph(list){
 list.className='skillTree';
 const skills=UPGRADES.filter(u=>u.category==='skills'),totalRanks=skills.reduce((n,u)=>n+u.max,0),ranks=skills.reduce((n,u)=>n+s.levels[u.id],0);
 const summary=document.createElement('div');summary.className='skillTreeSummary';const copy=document.createElement('div'),heading=document.createElement('strong'),description=document.createElement('small');
 heading.textContent='R&D // SKILL NETWORK';description.textContent='Trace illuminated connections to unlock new abilities. Select a foundation to acquire its prerequisite.';
 copy.append(heading,description);const tally=document.createElement('div');tally.className='skillTreeCount';tally.textContent=ranks+' / '+totalRanks+' RANKS';tally.append(rankMeter(ranks,totalRanks));summary.append(copy,tally);list.append(summary);
 const controls=document.createElement('div');controls.className='techGraphControls';const legend=document.createElement('div');legend.className='skillLegend';
 for(const [kind,label] of [['ready','Available'],['maxed','Complete'],['locked','Locked'],['unaffordable','Low funds']]){const n=document.createElement('span');n.className='legend-'+kind;n.textContent=label;legend.append(n);}
 controls.append(legend);const nav=document.createElement('div');nav.className='techGraphNav';controls.append(nav);list.append(controls);
 const viewport=document.createElement('div');viewport.className='skillViewport';viewport.tabIndex=0;viewport.setAttribute('role','region');viewport.setAttribute('aria-label','Connected upgrade skill tree. Scroll or zoom to navigate.');
 const stage=document.createElement('div');stage.className='skillZoomStage';const board=document.createElement('div');board.className='skillBoard';stage.append(board);viewport.append(stage);list.append(viewport);
 const positions={},heights=[0,0,0,0];const foundationIds=Object.keys(FOUNDATION_LAYOUT),laneGroups=['handling','automation','maintenance','retail'];
 for(let col=0;col<4;col++){let y=74;const ids=[...Object.entries(FOUNDATION_LAYOUT).filter(([,v])=>v[0]===col).map(([id,v])=>({id,order:v[1],foundation:true})),...Object.entries(SKILL_LAYOUT).filter(([,v])=>v[0]===col).map(([id,v])=>({id,order:v[1],foundation:false}))].sort((a,b)=>a.order-b.order);
 for(const node of ids){const h=node.foundation?86:210;positions[node.id]={x:SKILL_X[col],y,h,col};y+=h+36;}heights[col]=y;}
 const H=Math.max(...heights)+12;board.style.height=H+'px';
 for(let col=0;col<4;col++){const lane=document.createElement('div');lane.className='skillLane skillLane-'+col;lane.style.left=SKILL_X[col]+'px';lane.style.height=(H-32)+'px';lane.dataset.techGroup=laneGroups[col];const title=document.createElement('h3');title.append(techIcon(laneGroups[col]),document.createTextNode(SKILL_BRANCHES[col].toUpperCase()));const sub=document.createElement('small');sub.textContent=['01 / MOVEMENT & CARGO','02 / MACHINE SYSTEMS','03 / SERVICE & REPAIR','04 / PROFIT SYSTEMS'][col];lane.append(title,sub);board.append(lane);}
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('class','skillWires');svg.setAttribute('width','1200');svg.setAttribute('height',String(H));svg.setAttribute('viewBox','0 0 1200 '+H);svg.setAttribute('aria-hidden','true');board.append(svg);
 for(const id of foundationIds){const pos=positions[id],u=UPGRADES.find(x=>x.id===id),levelsNeeded=Math.max(...skills.map(x=>x.requires?.[id]||0),1),available=(s.levels[id]||0)>=levelsNeeded;
 const base=document.createElement('div');base.className='skillFoundation '+(available?'foundationActive':'foundationLocked');base.style.left=pos.x+'px';base.style.top=pos.y+'px';base.dataset.foundation=id;base.dataset.techGroup=laneGroups[pos.col];const top=document.createElement('span');top.textContent='FOUNDATION / '+(u.category==='economy'?'ECONOMY':'EQUIPMENT');const title=document.createElement('strong');title.append(techIcon(techGroup(u)),document.createTextNode(u.name));const progress=document.createElement('small');progress.textContent='LV '+s.levels[id]+' / '+levelsNeeded+(available?' · ONLINE':' · REQUIRED');base.append(top,title,progress);base.tabIndex=0;base.setAttribute('role','button');base.setAttribute('aria-label','Find prerequisite '+u.name);
 const follow=()=>{shopCategory=u.category||'tools';shopQuery='';shopFilter='all';renderShop();const card=list.querySelector('[data-upgrade="'+id+'"]');card?.scrollIntoView({block:'center'});card?.querySelector('button')?.focus({preventScroll:true});};base.addEventListener('click',follow);base.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();follow();}});board.append(base);}
 for(const u of skills){const pos=positions[u.id];if(!pos)continue;const node=makeUpgradeCard(u,'skills');node.style.left=pos.x+'px';node.style.top=pos.y+'px';node.dataset.techGroup=laneGroups[pos.col];board.append(node);}
 for(const u of skills){const dest=positions[u.id];if(!dest)continue;for(const [id,n] of Object.entries(u.requires||{})){const src=positions[id];if(!src)continue;const met=s.levels[id]>=n;const x=src.x+250,sy=src.y+src.h*.65,ey=dest.y+24,rail=x+17;const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d','M '+x+' '+sy+' H '+rail+' V '+ey+' H '+(dest.x+250));path.setAttribute('class','skillWire '+(met?'wireActive':'wireLocked'));path.dataset.from=id;path.dataset.to=u.id;svg.append(path);for(const y of [sy,ey]){const dot=document.createElementNS(svg.namespaceURI,'circle');dot.setAttribute('cx',String(x));dot.setAttribute('cy',String(y));dot.setAttribute('r','4');dot.setAttribute('class',met?'wirePort active':'wirePort');svg.append(dot);}}}
 const label=document.createElement('output');label.className='techZoomLabel';const zoom=()=>{board.style.transform='scale('+skillZoom+')';stage.style.width=(1200*skillZoom)+'px';stage.style.height=(H*skillZoom)+'px';label.textContent=Math.round(skillZoom*100)+'%';};
 for(const [text,delta] of [['−',-.15],['+',.15]]){const btn=document.createElement('button');btn.type='button';btn.textContent=text;btn.setAttribute('aria-label',delta>0?'Zoom in':'Zoom out');btn.addEventListener('click',()=>{skillZoom=Math.min(1.3,Math.max(.55,Math.round((skillZoom+delta)*100)/100));zoom();});nav.append(btn);if(delta<0)nav.append(label);}
 const fit=document.createElement('button');fit.type='button';fit.textContent='FIT';fit.addEventListener('click',()=>{skillZoom=Math.max(.55,Math.min(1,viewport.clientWidth/1200));zoom();viewport.scrollLeft=0;viewport.scrollTop=0;});nav.append(fit);
 const branches=document.createElement('div');branches.className='techBranchNav';for(let col=0;col<4;col++){const btn=document.createElement('button');btn.type='button';btn.dataset.branch=String(col);btn.append(techIcon(laneGroups[col]),document.createTextNode(SKILL_BRANCHES[col]));btn.addEventListener('click',()=>viewport.scrollTo({left:Math.max(0,(SKILL_X[col]-12)*skillZoom),top:0,behavior:'smooth'}));branches.append(btn);}controls.after(branches);zoom();viewport.scrollLeft=shopViewState.x;viewport.scrollTop=shopViewState.y;
 const foot=document.createElement('p');foot.className='skillGraphFoot';foot.textContent='SYSTEM LINK // Cyan connections meet prerequisites. Locked connections become active as you upgrade.';list.append(foot);
}
function buildShopFilters(list){
 const bar=document.createElement('div');bar.className='techShopFilters';const input=document.createElement('input');input.type='search';input.placeholder='Search upgrade catalog…';input.setAttribute('aria-label','Search upgrades');input.value=shopQuery;
 const select=document.createElement('select');select.setAttribute('aria-label','Filter upgrades');for(const [value,label] of [['all','All systems'],['ready','Available now'],['robot','Robotics'],['handling','Cargo & movement'],['access','Vertical access'],['automation','Automation'],['retail','Economy'],['travel','Fast travel']]){const o=document.createElement('option');o.value=value;o.textContent=label;select.append(o);}select.value=shopFilter;
 const count=document.createElement('span');count.className='techCatalogCount';const apply=()=>{shopQuery=input.value;shopFilter=select.value;let visible=0;for(const card of list.querySelectorAll('[data-upgrade]')){const u=UPGRADES.find(x=>x.id===card.dataset.upgrade);card.hidden=!shopMatches(u);if(!card.hidden)visible++;}count.textContent=visible+' MODULES';};input.addEventListener('input',apply);select.addEventListener('change',apply);bar.append(input,select,count);list.append(bar);return apply;
}
function renderShop(){
 const previous=$('shopitems').querySelector('.skillViewport');if(previous&&shopPreviousCategory==='skills'&&shopCategory==='skills')shopViewState={x:previous.scrollLeft,y:previous.scrollTop};else if(shopPreviousCategory!==shopCategory){shopViewState={x:0,y:0};shopQuery='';shopFilter='all';}shopPreviousCategory=shopCategory;
 $('shopMoney').textContent=centsText(s.money);$('techInstalled').textContent=String(UPGRADES.reduce((n,u)=>n+(s.levels[u.id]>0?1:0),0)).padStart(2,'0')+' / '+UPGRADES.length;$('techFleet').textContent=String(s.robots.length).padStart(2,'0');$('techReceipt').textContent=shopLastReceipt||'READY // awaiting authorization';
 $('shop').classList.toggle('skillTreeMode',shopCategory==='skills');
 $('shop').classList.toggle('toolShopMode',shopCategory==='tools');
 for(const name of ['tools','skills','economy']){
  const tab=$('tab-'+name);tab.setAttribute('aria-pressed',String(shopCategory===name));
  tab.classList.toggle('selected',shopCategory===name);
 }
 const list=$('shopitems');list.replaceChildren();list.className='';
 if(shopCategory==='skills'){
  renderSkillGraph(list);
  return;
 }
 list.classList.add('techCatalog');
 if(shopCategory==='tools'){
  list.classList.add('shopTools');
  const heading=document.createElement('div');heading.className='toolsHeading';
  const eyebrow=document.createElement('span');eyebrow.textContent='MM // HARDWARE DIVISION';
  const title=document.createElement('h3');title.textContent='Equipment command center';
  const caption=document.createElement('small');caption.textContent='Select a module. Deploy hardware. Automate the superstore.';
  heading.append(eyebrow,title,caption);list.append(heading);
 }else{const heading=document.createElement('div');heading.className='toolsHeading';const title=document.createElement('h3');title.textContent='Profit systems // contracts';const caption=document.createElement('small');caption.textContent='Purchase revenue multipliers and financial upgrades.';heading.append(title,caption);list.append(heading);}
 const applyFilters=buildShopFilters(list);
 if(shopCategory==='tools'){
  const group=document.createElement('h3');group.className='toolsGroupTitle giantGroupTitle';group.textContent='GIANT ROBOTS · MANUAL INVENTORY';list.append(group);
  for(const id of ['giantRobot','giantStorage','giantPlacement'])list.append(makeUpgradeCard(UPGRADES.find(u=>u.id===id),shopCategory));
 }
 for(const u of UPGRADES.filter(u=>(u.category||'tools')===shopCategory&&!(shopCategory==='tools'&&['giantRobot','giantStorage','giantPlacement'].includes(u.id)))){
  list.append(makeUpgradeCard(u,shopCategory));
 }
 applyFilters();
 if(shopCategory==='tools'){
  if(s.robots.length){
   const heading=document.createElement('h3');heading.className='toolsGroupTitle';heading.textContent='Your robots · Placement and resale';list.append(heading);
   for(const r of s.robots){
    const item=document.createElement('div');item.className='upgrade toolManagement';
    const name=document.createElement('strong');
    name.textContent=(r.giant?'Giant stocker #':'Stocker #')+r.id+' · '+(r.variant==='gold'?'GOLD · 2× PROFIT':(r.variant||'orange').toUpperCase())+' · '+(r.wrecked?'CRAB DESTROYED · SELL REQUIRED · ':r.broken?'REPAIR NEEDED · ':'')+(r.placed?floorLabel(r.floor)+' / Aisle '+(r.aisle+1):'Pending placement')+' · '+(r.stockedSinceService||0)+' stocked since service'+(r.giant?' · STORAGE '+(r.giantCargo||0)+'/'+giantCapacity(s)+' · '+giantPlacement(s).amount+' in '+giantPlacement(s).seconds+'s':'');
    item.append(name);const buttons=document.createElement('div');buttons.className='robotActions';
    const relocate=document.createElement('button');relocate.textContent='Move to chosen floor / aisle';
    relocate.disabled=!!r.wrecked;
    relocate.title=r.wrecked?'Irreparable crab damage: sell and purchase a new robot.':'Instantly move the robot using Mike’s control panel.';
    const sell=document.createElement('button');sell.textContent=(r.wrecked?'Scrap 25% · ':'Sell 50% · ')+centsText(Math.floor(r.paid*(r.wrecked?.25:.5)));
    sell.addEventListener('click',()=>{sellRobot(s,r.id);buildWorld();save();renderShop();uiUpdate();});
    const chooser=document.createElement('select');chooser.setAttribute('aria-label','Choose aisle for stocker '+r.id);
    for(let aisle=0;aisle<AISLES;aisle++){
     const option=document.createElement('option');option.value=String(aisle);
     option.textContent='Aisle '+(aisle+1);option.selected=aisle===(r.homeAisle??r.aisle);
     chooser.append(option);
    }
    chooser.disabled=!!r.wrecked;
    const floorChooser=document.createElement('select');floorChooser.setAttribute('aria-label','Choose floor for stocker '+r.id);
    for(let f=0;f<FLOORS;f++){
      const option=document.createElement('option');option.value=String(f);
      option.textContent='Floor '+String(f+1).padStart(2,'0');option.selected=f===r.floor;
      floorChooser.append(option);
    }
    floorChooser.disabled=!!r.wrecked;
    relocate.addEventListener('click',()=>{
      const f=Number(floorChooser.value),a=Number(chooser.value);
      if(moveRobotFromMike(s,r.id,f,a)){
        buildWorld();save();renderShop();uiUpdate();
        notify('Mike dispatched stocker #'+r.id+' to '+floorLabel(f)+' / AISLE '+(a+1)+'.');
      }
    });
    item.append(floorChooser,chooser);
    buttons.append(relocate,sell);item.append(buttons);list.append(item);
   }
  }
  if(s.claws.length){
   const heading=document.createElement('h3');heading.className='toolsGroupTitle';heading.textContent='Deployed claws · Resale';list.append(heading);
   for(const claw of s.claws){
    const row=document.createElement('div');row.className='upgrade toolManagement';
    const label=document.createElement('strong');label.textContent='Claw #'+claw.id+' · '+floorLabel(claw.floor)+' / Aisle '+(claw.aisle+1);
    const button=document.createElement('button');button.textContent='Sell '+centsText(Math.floor(claw.paid/2));
    button.addEventListener('click',()=>{sellClaw(s,claw.id);buildWorld();save();renderShop();uiUpdate();});
    row.append(label,button);list.append(row);
   }
  }
  if(s.ladderInventory.length){
   const info=document.createElement('p');info.className='hint';
   info.textContent=s.ladderInventory.length+' undeployed ladders · L to place · C to climb · X to sell placed ladder';
   list.append(info);
  }
 }
}
function openElevator(){
 const station=nearbyTravel();if(!station){notify('Use a marked Fast Travel hub, Mike, Inventory or a numbered aisle-end pad.');return;}
 if(!fastTravelUnlocked(s)){notify('Fast Travel is locked. Buy a Fast Travel Pass from Mustache Mike for $15.00.');return;}
 if(s.cart.mounted||crabRiding||climbingLadderId!==null||seatedStall>=0){notify('Dismount before using Fast Travel.');return;}
 show('elevator');
 renderElevatorDirectory({panel:$('elevator'),state:s,currentStation:station,totalItems:TOTAL_ITEMS,onChoose:destination=>{
    if(!fastTravelUnlocked(s)){notify('Fast Travel Pass required.');resume();return;}
   const driving=s.pallet.driving,radius=driving?.45:.34;const free=(x,z)=>!isBlocked(x,z,s.floor,radius)&&!blockedEquipment(s,x,z,radius,{ignoreRobots:driving?false:false});
   const spot=[[0,0],[0,-.8],[0,.8],[-.65,0],[.65,0],[0,-1.5],[0,1.5]].map(([dx,dz])=>({x:destination.x+dx,z:destination.arrivalZ+dz})).find(p=>free(p.x,p.z));
   if(!spot){notify('Arrival point is obstructed. Choose another station.');return;}
   V.x=spot.x;V.z=spot.z;V.y=V.vy=0;V.yaw=destination.angle===0?Math.PI:0;
   if(driving){s.pallet.x=spot.x;s.pallet.z=spot.z;s.pallet.yaw=V.yaw;}
   // Same-level travel preserves all carried inventory.
   save();notify('Fast Travel · '+destination.label);resume();
 }});
}
function placeLadder(){
 const existing=s.ladders.find(l=>l.id===climbingLadderId)||nearestLadder(1.1);
 if(existing&&V.y>=ladderTop(s.levels.ladderPlus)-.45){
  if(existing.stack){notify('Maximum stack: two ladders.');return;}
  if(!stackLadder(s,existing.id)){notify('Buy another ladder from Mike first.');return;}
  climbingLadderId=existing.id;buildWorld();save();notify('Two ladders connected · Climb higher with W. X sells both.');return;
 }
 if(!s.ladderInventory.length){notify('Buy a portable ladder from Mike first.');return;}
 if(V.z<11||V.z>REAR_WALK||Math.abs(V.x-aisleX(nearestAisle()))>2.5){notify('Stand in a supermarket aisle to install a ladder.');return;}
 const l=deployLadder(s,s.floor,nearestAisle(),nearestBay());
 if(!l){notify('A ladder already occupies this area.');return;}
 buildWorld();save();notify('Ladder placed · C to climb, W/S to go up/down, X to sell.');
}
function buildNextBelt(){
 const atDock=nearby(DOCK.x,DOCK.z,5),a=atDock?selectedBeltAisle:nearestAisle(),n=s.belts[s.floor][a];
 // Existing old-style rear-to-front aisle networks remain available so
 // previously purchased conveyors and stock-routing workflows keep working.
 const legacyTip=Math.abs(V.x-aisleX(a))<2.7&&Math.abs(V.z-bayZ(BAYS-1-n))<4.2;
 if((atDock||legacyTip)&&freeBeltDirection===0){
  if(atDock&&n>0){notify('Aisle conveyor already connected. Approach its tip to extend, or turn with Z to start a free route.');return;}
  if(n>=BAYS){notify('This legacy aisle conveyor is full. Use Z and B to start a free route.');return;}
  if(!buildBelt(s,s.floor,a,n)){notify('Need '+centsText(beltCost(s,s.floor,a))+' to build.');return;}
  buildWorld();save();notify('Extended connected aisle conveyor · B adds sections at its tip.');return;
 }
 // Otherwise B works anywhere physically unobstructed on the current floor.
 const pos=freeBeltPlacement();
 const cost=12+Math.floor(s.freeBelts.filter(b=>b.floor===s.floor).length*.65);
 const piece=placeFreeBelt(s,s.floor,pos.x,pos.z,freeBeltDirection,(x,z)=>
  !isBlocked(x,z,s.floor,.72)&&!blockedEquipment(s,x,z,.72));
 if(!piece){
  notify('Cannot place conveyor there. Need '+centsText(cost)+' and open space ahead · Z rotate direction · B place.');return;
 }
 buildWorld();save();
 notify('FREE CONVEYOR #'+piece.id+' · '+['NORTH','EAST','SOUTH','WEST'][piece.dir]+
  ' · B adds ahead · Z rotate near belt · K attach claw · X sell · Every tile transports 3 actual packages max.');
}
function updatePrompt(){
 let msg='';
 const wreckNearby=s.robots.find(r=>r.wrecked&&r.placed&&r.floor===s.floor&&nearby(r.x,r.z,3.3));
 const brokenNearby=nearestBrokenRobot();
 if(seatedStall>=0)msg=seatedStall===1?'E · Draw on stall wall · F · Stand up':'E or F · Stand up';
 else if(!crabRiding&&!s.pallet.driving&&!s.cart.mounted&&nearToilet(V.x,V.z)>=0)msg='E · Sit on toilet';
 else if(!crabRiding&&!s.pallet.driving&&!s.cart.mounted&&nearStallDoor(V.x,V.z)>=0)msg='E · Open / close stall door';
 else if(!crabRiding&&!s.pallet.driving&&!s.cart.mounted&&nearBathroomDoor(V.x,V.z))msg=s.bathroomOpen?'E · Close bathroom door':'E · Open bathroom door';
 else if(crabRiding)msg='KING OF THE CRAB · WASD RIDE · MOUSE LOOK · G DISMOUNT · NO MORE SWIPES';
 else if(crabTamed(s)&&crabModel&&Math.hypot(V.x-s.crab.patrol[s.floor].x,V.z-s.crab.patrol[s.floor].z)<6.5)msg='G · MOUNT YOUR TAMED CRAB · NO DAMAGE TO STOCK OR ROBOTS';
 else if(wreckNearby)msg='CRAB DESTROYED STOCKER #'+wreckNearby.id+' · X SCRAP FOR 25% · THEN PURCHASE A NEW ROBOT';
 else if(brokenNearby){
  const progress=Math.floor((brokenNearby.repairProgress||0)/ROBOT_REPAIR_SECONDS*100);
  msg='REPAIR STOCKER #'+brokenNearby.id+' · HOLD E FOR 6 SEC · '+progress+'%';
 }
 else if(s.pallet.driving){const giant=nearestGiantForPallet(s);msg=!s.pallet.load&&palletAtSupply(s)?'U · COLLECT WAREHOUSE INVENTORY · F park':giant?'U · MANUALLY LOAD GIANT #'+giant.id+' · '+(giant.giantCargo||0)+'/'+giantCapacity(s)+' stored · JACK '+s.pallet.load+'/'+palletCapacity(s):'PALLET JACK '+s.pallet.load+'/'+palletCapacity(s)+' · U collect/unload · F park'+(nearbyTravel()?' · R fast travel':'');}
 else if(s.cart.mounted)msg='LADDER PLATFORM · WASD move · Space elevate · Ctrl descend · F exit · E stock shelves';
 else if(nearbyPallet(4))msg='F drive pallet jack · U collect '+palletCapacity(s)+' products at receiving / unload by aisles';
 else if(nearestGiant(s,V.x,V.z))msg='GIANT ROBOT · Bring loaded pallet jack, mount with F, then press U to deliver inventory';
 else if(nearbyPlatform(3.6))msg='F ride motorized ladder platform · WASD move · Space raise · Ctrl lower';
 else if(s.claws.some(c=>c.floor===s.floor&&nearby(c.x,c.z,3.5))){
  const claw=s.claws.find(c=>c.floor===s.floor&&nearby(c.x,c.z,3.5));
  const free=claw.freeBeltId?s.freeBelts.find(b=>b.id===claw.freeBeltId):null;
  const seg=free?-1:clawReceivingSegment(s,claw);
  const filled=free?free.items:seg>=0?s.beltItems[s.floor][claw.aisle][seg]:0;
  msg=seg<0&&!free?'CLAW DISCONNECTED · Build a conveyor beside it':
      filled>=BELT_CAPACITY?'CLAW PAUSED · Receiving belt '+filled+'/'+BELT_CAPACITY+' FULL · Clear downstream or collect a carton':
      !nearestClawSource(s,claw)?'CLAW IDLE · Place inventory beside it with pallet jack':
      'CLAW LOADING · '+filled+'/'+BELT_CAPACITY+' cartons in segment · Moves only if next belt has space';
 }
 else if(s.clawInventory.length&&V.z>10)msg='K place bought item claw near conveyor outlet · Z rotate outlet · F use machines';
 else if(placementRobotId!==null)msg='ROBOT #'+placementRobotId+' · WALK to the aisle · LEFT CLICK to deploy · ESC cancel';
 else if(climbingLadderId!==null)msg='CLIMBING · W up · S down · C release · Hold E to stock';

 else if(nearestLadder(1.8))msg='E or C · Grab ladder · Hold W to climb / S to descend · X sell';
 else if(nearestBeltStock())msg='E · Take conveyor stock · X sell a nearby conveyor';
 else if(doors.nearFire(V.x,V.z))msg='E · '+(doors.isFireOpen()?'Close':'Open')+' FIRE EXIT (brick wall behind)';
 else if(doors.nearEntrance(V.x,V.z))
   msg=canOpenStore(s)?'E · Unlock the grand opening and slide open the doors':'E · You have to stock the building before opening';
 else if(checkout.nearest(V.x,V.z)>=0)msg='E · Check cashier terminal · Checkout belts active · Customer payments begin on opening';
 else if(nearestWarehouseCrate(V.x,V.z,3))msg='BOXED WAREHOUSE STOCK · E collect inventory · U load nearby pallet jack';
 else if(nearby(DOCK.x,DOCK.z,5.0))msg='RECEIVING · E COLLECT · B BUILD · Z ROTATE FREE BELT DIRECTION · K CONNECT CLAW';
 else if(nearby(1.5,-7,4.0))msg='E · Speak with Mustache Mike · E or Close returns to mouse look';
 else if(nearby(PAY.x,PAY.customerZ,PAY.interactionRadius))msg='E · Collect '+centsText(s.pending)+' at the WALL-MOUNTED payroll window';
 else if(nearbyTravel())msg=fastTravelUnlocked(s)?'R · Fast Travel':'FAST TRAVEL LOCKED · Buy pass from Mike · $15.00';
 else if(V.z>=11){
   const id=cellToStock();
   if(id>=0)msg='Hold E · Stock '+['LOW (1¢)','SECOND (1¢)','LADDER (2¢)','EXTENDED LADDER (3¢)'][id%TIERS]+(canReach(id%TIERS)?'':' · NEEDS A HIGHER ACCESS UPGRADE')+' · B builds conveyor';
   else msg='B place belt in any clear area · Z change its facing · K connect claw · L ladder';
 }
 if(msg){$('prompt').hidden=false;$('prompt').textContent=msg;}else $('prompt').hidden=true;
 const giant=nearestGiant(s,V.x,V.z,s.floor,14),panelG=$('giantCargoStatus');panelG.hidden=!!modal||!giant;
 if(!panelG.hidden){const st=giantStatus(s,giant);$('giantCargoTitle').textContent='GIANT #'+giant.id+' · AISLE '+(giant.aisle+1);$('giantCargoCount').textContent=st.cargo.toLocaleString()+' / '+st.capacity.toLocaleString()+' products';$('giantCargoBar').style.width=(100*st.cargo/st.capacity)+'%';$('giantCargoCycle').textContent=st.state==='Stocking batch'?'Placing '+Math.min(st.amount,st.cargo)+' in '+st.remaining.toFixed(1)+'s':st.state;$('giantCargoHelp').textContent=s.pallet.driving?'Pallet jack: '+s.pallet.load+' / '+palletCapacity(s)+' · U to deliver when close':'Drive a loaded pallet jack here · F mount · U deliver';}
 const pickup=$('pickupStatus');
 pickup.hidden=!!modal||!nearby(DOCK.x,DOCK.z,4.4);
 if(!pickup.hidden)pickup.textContent='RECEIVING CLAW  •  AISLE '+(selectedBeltAisle+1)+'  •  [ / ] SELECT   •  B BUILD   •  E PICK UP';
 const panel=$('routingStatus');
 if(panel){
  const count=s.belts[s.floor].filter(v=>v>0).length+s.freeBelts.filter(b=>b.floor===s.floor).length;
  panel.hidden=!!modal||!nearby(DOCK.x,DOCK.z,8.0);
  if(!panel.hidden)panel.textContent='INVENTORY → CLAW → AISLE '+String(selectedBeltAisle+1).padStart(2,'0')+
   '  |  Built paths: '+count+'  |  Items on legacy line: '+s.beltStock[s.floor][selectedBeltAisle]+'/'+(s.belts[s.floor][selectedBeltAisle]*BELT_CAPACITY)+'  |  Max 3/segment · [ / ] choose';
 }
}
function createEndingBodies(){
 const sun=new THREE.Mesh(new THREE.SphereGeometry(12,24,18),new THREE.MeshBasicMaterial({color:'#ffe178',fog:false}));
 const moon=new THREE.Mesh(new THREE.SphereGeometry(9,24,18),new THREE.MeshBasicMaterial({color:'#e5f1ff',fog:false}));
 sun.visible=moon.visible=false;scene.add(sun,moon);return {sun,moon};
}
const skyBodies=createEndingBodies();
function beginEnding(){
 if(ending)return;ending=true;save();show('end');endStarted=true;V.x=45;V.z=-8;V.y=0;V.pitch=.1;V.yaw=0;
 $('end').style.background='rgba(21,28,51,.25)';$('end').querySelector('.panel').style.background='transparent';
}
function endingTick(dt){
 if(!ending||endComplete)return;
 const first=TEST_ENDING?.35:10,fade=.85;
 endingTimer+=dt;let t=endingTimer,day=0;
 while(day<20&&t>=first*fade**day){t-=first*fade**day;day++;}
 if(day>=20){
   endComplete=true;$('endingDay').textContent='Day 20 · Customers: 0';
   $('bank').style.display='block';$('thanks').style.display='block';skyBodies.sun.visible=skyBodies.moon.visible=false;
   scene.background.set('#260b22');return;
 }
 $('endingDay').textContent='Day '+(day+1)+' · Customers: 0';
 const span=first*fade**day,p=t/span;
 const sunPhase=p<.7,theta=(sunPhase?p/.7:(p-.7)/.3)*Math.PI;
 const active=sunPhase?skyBodies.sun:skyBodies.moon;
 skyBodies.sun.visible=sunPhase;skyBodies.moon.visible=!sunPhase;
 active.position.set(45-95*Math.cos(theta),15+88*Math.sin(theta),-120);
 const dawn=Math.max(0,Math.sin((p-.05)*Math.PI*2));
 scene.background.set('#1b2447').lerp(new THREE.Color('#a6dcf4'),dawn);
 sunlight.intensity=.3+1.7*dawn;
}
function tickCart(){/* The moving ladder platform belongs to the player, never auto-stocks. */}
function syncRobots(){
 for(const r of s.robots){
  if(r.placed&&r.floor===s.floor){
   if(!robotModels.has(r.id))robotModels.set(r.id,botAppearance(r));
   const obj=robotModels.get(r.id);obj.visible=true;
   if(r.wrecked){obj.position.set(r.x,0,r.z);continue;}
   obj.position.set(r.x,Math.max(0,r.liftY||0),r.z);
   const height=Math.max(0,Math.min(ROBOT_BODY_EXTENSION,r.bodyLift||0));
   const body=obj.getObjectByName('liftBody');if(body)body.position.y=height;
   const jack=obj.getObjectByName('liftingJack');if(jack){jack.scale.y=1+height;jack.position.y=.98+height*.5;}
   const crate=obj.getObjectByName('crate');if(crate)crate.visible=r.carry>0||r.giant&&r.giantCargo>0&&!r.giantTransit&&!r.broken;
   for(const side of [-1,1]){const arm=obj.getObjectByName('stockerArm'+side);if(arm){const reach=obj.userData.referenceStocker?(r.giant&&r.giantCargo>0&&!r.giantTransit?-.2+Math.sin(performance.now()*.009+side)*.12:r.carry>0?0:r.phase==='shelf'?-.14:.24):(r.carry>0?-.65:r.phase==='shelf'?-.4:-.08);arm.rotation.x+=(reach-arm.rotation.x)*.13;arm.rotation.z=obj.userData.referenceStocker?0:side*.10;}}
   const beacon=obj.getObjectByName('repairBeacon');
   if(beacon){beacon.visible=true;beacon.material.color.set(r.broken?'#f04a3d':'#56e583');if(beacon.material.emissive)beacon.material.emissive.copy(beacon.material.color);beacon.position.y=(obj.userData.referenceStocker?2.04:2.07)+height;}
   if(r.broken)obj.rotation.y=Math.sin(performance.now()/600)*.06;
  }else if(robotModels.has(r.id)){const obj=robotModels.get(r.id);obj.visible=false;robotModels.delete(r.id);}
 }
}
function syncCrab(now){
 if(!crabModel)return;
 const p=s.crab.patrol[s.floor],wave=now*.001;
 crabModel.position.set((p.x??aisleX(p.aisle))+.16*Math.sin(wave*.8), .055*Math.sin(wave*3.6),p.z);
 crabModel.rotation.y+=((Math.abs((p.x??0)-aisleX(p.targetAisle??p.aisle))>.25?
   ((p.x??0)<aisleX(p.targetAisle??p.aisle)?-Math.PI/2:Math.PI/2):0)-crabModel.rotation.y)*.06;
 for(const leg of crabModel.userData.legs||[]){
  leg.joint.rotation.z=Math.sin(wave*2.1+leg.index*Math.PI+(leg.side>0?Math.PI:0))*.12;
  leg.joint.rotation.y=Math.sin(wave*2.1+leg.index*Math.PI+(leg.side>0?Math.PI:0))*.11;
 }
 const striking=!crabTamed(s)&&now<crabSwingEnds;
 for(const [i,lens] of (crabModel.userData.warningLights||[]).entries()){
  // Warm idle indicator and an obvious red-orange flicker during a swing.
  lens.visible=striking?Math.sin(wave*19+i*1.8)>-.5:Math.sin(wave*2+i*.7)>.36;
 }
 for(const claw of crabModel.userData.jaws||[]){
  claw.rotation.y=Math.sin(wave*2)*.2+(striking?Math.sin(wave*23)*.95:0);
  claw.rotation.z=striking?Math.sin(wave*19)*.28:Math.sin(wave*2.5)*.09;
  for(const finger of claw.children)if(finger.userData.pincerSign){finger.rotation.x=finger.userData.pincerSign*(striking?.26+.20*Math.sin(wave*15):.09+.065*Math.sin(wave*2.5));}
 }
}
function tickCrabRaids(elapsed,now){
 if(!running||modal||ending)return;
 const justUnlocked=!s.crab.unlocked;
 const events=advanceCrab(s,Math.min(elapsed,.25),DEV_MODE,crabRiding?s.floor:-1);
 if(justUnlocked&&s.crab.unlocked){
  buildWorld();notify('Something enormous is moving through the store...');
  save();
 }
 for(const event of events){
  if(event.floor===s.floor){
   crabSwingEnds=now+2400;
   buildWorld();
   notify('CRAB SWING · AISLE '+(event.aisle+1)+' · '+event.fallen+' GOODS ON FLOOR · '+event.robots.length+' ROBOTS DESTROYED!');
  }
  // Raids on other floors are simulated and saved even when not rendered.
  save();
 }
 syncCrab(now);
}

// The player visibly carries a labeled warehouse package, not a skin-colored cube.
const coinCinema=createCoinCinema({renderer,worldScene:scene,playerCamera:camera,onLand:()=>{music.stock();},onResume:()=>{show(null);held={};mouseDown=false;resume();},onFinish:()=>{}});
const hand=new THREE.Group();camera.add(hand);hand.position.set(.51,-.47,-1.01);
const carried=round(.42,.39,.34,new THREE.MeshStandardMaterial({map:cartonTexture(),roughness:.88}),hand);
carried.rotation.set(-.12,-.28,.14);
carried.name='heldMustacheMartCarton'; // Single sealed carton; printed tape is part of its texture, not a floating rectangle.
hand.visible=false;
function animate(now){
 requestAnimationFrame(animate);const elapsed=Math.max(0,(now-last)/1000),dt=Math.min(.06,elapsed);last=now;
 // Black-stage rendering must not traverse the million-slot supermarket each frame.
 if(modal==='coinCinema'){updateDetail(V.x,V.z,75);if(coinCinema.render(now))return;}
 if(running&&!ending){
  const turn=(held.ArrowLeft?1:0)-(held.ArrowRight?1:0);
  V.yaw+=turn*dt*1.7;V.pitch=Math.max(-1.25,Math.min(1.25,V.pitch+((held.ArrowUp?1:0)-(held.ArrowDown?1:0))*dt));
  const forward=(held.KeyW?1:0)-(held.KeyS?1:0),side=(held.KeyD?1:0)-(held.KeyA?1:0);
  if(seatedStall>=0){V.y=-.65;V.vy=0;}
  else if(crabRiding){
   moveTamedCrab(s,s.floor,forward,side,dt,V.yaw);
   const p=s.crab.patrol[s.floor];V.x=p.x;V.z=p.z;V.y=2.35;V.vy=0;
  }else if(s.pallet.driving){
   const moved=drivePallet(s,forward,side,dt,(x,z)=>!isBlocked(x,z,s.floor,.45)&&!blockedEquipment(s,x,z,.45,{ignoreRobots:true,collideGiants:true}),V.yaw);
   V.x=s.pallet.x;V.z=s.pallet.z;V.y=0;V.vy=0;
  }else if(s.cart.mounted){
   drivePlatform(s,forward,side,dt,(x,z)=>!isBlocked(x,z,s.floor,.87)&&!blockedEquipment(s,x,z,.87));
   liftPlatform(s,(held.Space?1:0)-(held.ControlLeft||held.ControlRight?1:0),dt);
   V.x=s.cart.x??aisleX(s.cart.aisle);V.z=s.cart.z;V.y=s.cart.liftHeight+1.15;V.vy=0;
  }else if(climbingLadderId!==null){
   const l=s.ladders.find(l=>l.id===climbingLadderId&&l.floor===s.floor);
   if(!l){climbingLadderId=null;V.y=0;}
   else{
    V.x=l.x;V.z=l.z;V.vy=0;V.y=ladderHeight(V.y,forward,elapsed,s.levels.ladderPlus,!!l.stack);
   }
  }else if(forward||side){
   const speed=walkSpeed(s)*playerMoveMultiplier(s,!!held.ShiftLeft,V.y>0)*dt/Math.hypot(forward,side);
   const dx=(-Math.sin(V.yaw)*forward+Math.cos(V.yaw)*side)*speed/MAP_WIDTH_MULTIPLIER;
   const dz=(-Math.cos(V.yaw)*forward-Math.sin(V.yaw)*side)*speed;
   const next=moveWithCollisions(V.x,V.z,dx,dz,s.floor,(x,z)=>blockedEquipment(s,x,z));
   V.x=next.x;V.z=next.z;
  }
  if(seatedStall<0&&!crabRiding&&climbingLadderId===null&&!s.pallet.driving&&!s.cart.mounted){V.vy-=13*dt;V.y=Math.max(0,V.y+V.vy*dt);if(V.y===0&&V.vy<0){V.vy=0;V.jumpCount=0;}}
  // Repair time tracks elapsed real seconds, not the capped movement timestep.
  const repairing=tickRobotRepair(Math.min(elapsed,.25));
  if(!repairing&&!crabRiding&&!s.pallet.driving&&(held.KeyE||mouseDown)){actionClock+=dt;while(actionClock>=.32){actionClock-=.32;act(held.KeyE?'hold':'mouse');if(modal)break;}}else actionClock=0;
 }
 if(!ending&&running){
  // Render the current floor; background robot simulation advances on every floor.
  camera.position.set(toWideX(V.x),1.65+V.y,V.z);camera.rotation.set(V.pitch,V.yaw,0);
  hand.visible=V.carry>0;hand.scale.setScalar(.45+Math.min(1,V.carry/capacity(s))*.55);
 }
 if(!ending&&sessionStarted&&running){
  const beforeBroken=new Set(s.robots.filter(r=>r.broken||r.wrecked).map(r=>r.id));let nearbyMotion=0,nearbyBreak=0,nearbyStock=0;
  tickCrabRaids(elapsed,now);
  advanceBelts(s,Math.min(elapsed,2),enqueueBeltVisualTransfer);
  for(const r of s.robots){
   const oldX=r.x,oldZ=r.z;
   if(r.giant){const since=giantClocks.get(r)??now;giantClocks.set(r,now);const activeSeconds=document.hidden?0:Math.max(0,(now-since)/1000);const count=giantStep(s,r,activeSeconds,id=>{if(decode(id).floor===s.floor)drawProduct(id,s.fill[id]-1);});if(count)nearbyStock=Math.max(nearbyStock,.35);continue;}
   const id=botStep(s,r,dt,(x,z,platformId,ladderId)=>!isBlocked(x,z,r.floor,.34)&&!blockedEquipment(s,x,z,.34,{ignoreRobots:true,boardPlatformId:platformId,boardLadderId:ladderId}),Math.min(elapsed,.25));
   if(id>=0&&decode(id).floor===s.floor)drawProduct(id,s.fill[id]-1);
   if(r.placed&&r.floor===s.floor){const dist=Math.hypot(toWideX(r.x)-toWideX(V.x),r.z-V.z),gain=Math.max(0,1-dist/24)**2;
    if(!r.broken&&!r.wrecked&&Math.hypot(toWideX(r.x)-toWideX(oldX),r.z-oldZ)>.001)nearbyMotion=Math.max(nearbyMotion,gain);
    if((r.broken||r.wrecked)&&!beforeBroken.has(r.id))nearbyBreak=Math.max(nearbyBreak,gain);
    if(id>=0)nearbyStock=Math.max(nearbyStock,gain*.65);
   }
  }
  if(nearbyMotion>0)music.robotMove(nearbyMotion);if(nearbyBreak>0)music.robotBreak(nearbyBreak);if(nearbyStock>0)music.stock(nearbyStock);
  tickCart(dt);
  for(const {platform,model} of cartMeshes){
   model.visible=platform.floor===s.floor;
   if(model.visible){
    model.position.set(platform.x??aisleX(platform.aisle),0,platform.z);
    const lift=model.getObjectByName('riderPlatform');
    if(lift)lift.position.y=platform.liftHeight;
   }
  }
  if(palletMesh){
   palletMesh.visible=s.pallet.floor===s.floor;
   palletMesh.position.set(s.pallet.x,0,s.pallet.z);
   palletMesh.rotation.y=s.pallet.yaw;
   const cargo=palletMesh.getObjectByName('palletCargo');
   if(cargo){cargo.visible=s.pallet.load>0;cargo.scale.y=.45+Math.min(1,s.pallet.load/palletCapacity(s))*.55;}
  }
  for(const p of pileMeshes){p.visible=p.userData.pile?.count>0;if(p.visible)p.scale.y=Math.max(.45,Math.min(1,p.userData.pile.count/140));}
  for(const entry of placedClawMeshes){
   const claw=s.claws.find(c=>c.id===entry.id);
   if(!claw)continue;
   const free=claw.freeBeltId?s.freeBelts.find(b=>b.id===claw.freeBeltId):null;
   const ready=(free?free.items<BELT_CAPACITY:beltInput(s,claw))&&!!nearestClawSource(s,claw);
   entry.gripping.position.y=ready?Math.sin(now*.004+entry.id)*.25:0;
   entry.box.visible=ready;
  }
  syncRobots();
  syncCrab(now);
  if(clawVisual){
   const cycle=(now*.00066)%1;
   // Lift while crossing the dock, close the jaws to grasp, and release at chute.
   clawVisual.position.y=Math.sin(cycle*Math.PI*2)*.17;
   if(clawVisual.userData.jaws)clawVisual.userData.jaws.forEach((jaw,i)=>{
    jaw.position.x=(i===0?1.65:2.05)+(i===0?1:-1)*(.08+.13*Math.cos(cycle*Math.PI*2));
   });
  }
  for(const f of feederCrates){
   f.crate.visible=s.beltStock[s.floor][f.aisle]>0;
   if(f.crate.visible){
     f.crate.position.z=91.76+REAR_SHIFT-(now*.00037+f.aisle*.19)%1.55;
     f.crate.rotation.y=Math.sin(now*.0004+f.aisle)*.04;
   }
  }
  updateFlyingCartons(now);
  syncTransferBridges();
  const freeById=new Map(s.freeBelts.map(b=>[b.id,b]));
  for(const b of beltCrates){
   const free=b.freeId?freeById.get(b.freeId):null;
   const actual=free?free.items:(s.beltItems[s.floor][b.aisle][b.segment]||0);
   const key=b.freeId?'free:'+b.freeId:'legacy:'+b.aisle+':'+b.segment;
   const arrivals=incomingCartonCounts.get(key)||0;
   b.crate.visible=b.slot<Math.max(0,actual-arrivals);
   // Animate only a REAL parcel with a connected, non-full destination.
   // Blocked and terminal belts are completely still.
   const direction=free?free.dir:(s.beltDirection[s.floor][b.aisle][b.segment]||0);
   const destA=b.aisle+(direction===1?1:direction===3?-1:0);
   const destSeg=b.segment+(direction===0?1:direction===2?-1:0);
   const dx=FREE_BELT_VECTORS[direction][0]*FREE_BELT_PITCH,dz=FREE_BELT_VECTORS[direction][1]*FREE_BELT_PITCH;
   const nextFree=free?nextFreeBelt(s,free):null;
   const elevated=!!(free&&isTransferBridge(free,nextFree));
   if(elevated&&free.routeProgress>0&&b.slot===actual-1)b.crate.visible=false;
   const hasNext=free?!!nextFree:destA>=0&&destA<AISLES&&destSeg>=0&&destSeg<(s.belts[s.floor][destA]||0);
   const space=free?!!nextFree&&nextFree.items<BELT_CAPACITY:hasNext&&s.beltItems[s.floor][destA][destSeg]<BELT_CAPACITY;
   const pct=!elevated&&space&&b.slot===actual-1&&actual>0?
      (s.beltFlowTimer/BELT_MOVE_SECONDS):0;
   b.crate.position.set(0,.87,.78-b.slot*.78-pct*.6);
  }
  // Completion alone does NOT trigger the ending. Open the front doors with E.
 }
 doors.update(dt);
 checkout.update(now/1000);
 if(ending)endingTick(elapsed);
 if(robotGhost&&placementRobotId!==null){
  const a=placementSpot?.aisle??nearestAisle(),b=placementSpot?.bay??nearestBay();
  const x=aisleX(a),z=bayZ(b);
  robotGhost.position.set(x,0,z);
  robotGhost.visible=(!!placementSpot||(V.z>=11&&V.z<=REAR_WALK))&&!isBlocked(x,z,s.floor);
 }
 if(!modal){updatePrompt();}
 if(now-savingAt>260){uiUpdate();updateSecretCoinOffer();savingAt=now;}
 updateDetail(V.x,V.z);
 studioLighting.update(toWideX(V.x),V.z,now,{logicalX:V.x,ending});
 if(!coinCinema.render(now))renderer.render(scene,camera);
}
window.addEventListener('keydown',e=>{
 if((e.metaKey||e.ctrlKey)&&e.code==='KeyS'){e.preventDefault();if(sessionStarted&&!e.repeat)manualSave();return;}
 if(modal==='coinCinema'){e.preventDefault();return;}
 if(captureBinding&&!$('settingsPanel').hidden){e.preventDefault();if(e.code==='Escape'){captureBinding=null;renderBindings();return;}const next=bindKey(bindings,captureBinding,e.code);if(next){bindings=next;try{localStorage.setItem(BINDINGS_KEY,JSON.stringify(bindings));}catch{}captureBinding=null;renderBindings();}return;}
 if(modal&&e.code!=='Escape'&&(e.target?.matches?.('input,select,textarea')||e.target?.matches?.('button')&&['Space','Enter'].includes(e.code)))return;
 const code=canonicalKey(bindings,e.code);
 if(!modal&&running&&code!=='Escape'&&code!=='Tab'&&!devCursorFree&&document.pointerLockElement!==renderer.domElement&&!e.repeat)pointerRequest();
 if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(code))e.preventDefault();
 held[code]=true;
 if(e.repeat)return;
 if(code==='Escape'){
  e.preventDefault();held={};mouseDown=false;actionClock=0;cancelRepairHold();
  if(cancelPlacement())return;
  if(modal==='coinflip'){notify('SECRET COIN OFFER · Choose YES or NO. You cannot postpone this decision.');}
  else if(modal==='graffiti')closeGraffiti();
 else if(modal==='shop'||modal==='elevator')resume();
  else if(modal==='intro'){if(!$('deletePanel').hidden){cancelDeleteShift();}else if(!$('overwritePanel').hidden){cancelOverwrite();}else if(!$('savePicker').hidden){$('savePicker').hidden=true;}else if(!$('savedPanel').hidden||!$('settingsPanel').hidden){$('savedPanel').hidden=true;$('settingsPanel').hidden=true;captureBinding=null;}else if(sessionStarted)resume();}
  else if(!ending){show('intro');}
  return;
 }
 if(modal==='graffiti'){if(code==='KeyE'){e.preventDefault();closeGraffiti();}else if(e.code==='Delete'){e.preventDefault();clearGraffiti();}return;}
 if((modal==='shop'||modal==='elevator')&&code==='KeyE'){
  // E also closes Mike's menu, requesting mouse lock directly from this key.
  e.preventDefault();resume();return;
 }
 if(modal||ending)return;
 if(seatedStall>=0){if(code==='KeyF'&&!e.repeat){e.preventDefault();standFromToilet();return;}if(code!=='KeyE')return;}
 if(code==='KeyF'&&!tutorialSeen){tutorialSeen=true;$('firstShiftTip').classList.add('fading');clearTimeout(tipTimer);tipTimer=setTimeout(()=>$('firstShiftTip').hidden=true,600);save();return;}
 // Developer cursor toggle: release mouse look with Tab to click debug HUD
 // buttons, then click on the canvas to resume normal first-person look.
 if(DEV_MODE&&code==='Tab'){
  e.preventDefault();
  if(document.pointerLockElement===renderer.domElement){devCursorFree=true;document.exitPointerLock?.();}
  else{devCursorFree=false;pointerRequest();}
  return;
 }
 // Dev-only shortcuts work even with pointer lock: Shift+J / Shift+K / Shift+N.
 if(DEV_MODE&&e.shiftKey&&['KeyJ','KeyK','KeyN'].includes(code)){
  e.preventDefault();changeDevCrab(code==='KeyJ'?'on':code==='KeyK'?'off':'auto');return;
 }
 if(code==='KeyG'){e.preventDefault();if(!e.repeat)toggleCrabRide();return;}
 if(crabRiding)return; // Equipment and stocking keys disabled on crab.
 // Space keydown is edge-triggered; a second press activates Double Jump.
 if(code==='Space'){
  if(!s.pallet.driving&&!s.cart.mounted&&climbingLadderId===null&&tryPlayerJump(s,V)&&V.jumpCount===2)
   notify('DOUBLE JUMP · Airborne jump activated!');
  return;
 }
 // Mustache Mike is interacted with using E, not a click or Q shortcut.
 if(code==='KeyR'&&!s.cart.mounted)openElevator();
 if(code==='KeyL')placeLadder();
 if(code==='KeyC')toggleClimb();
 if(climbingLadderId!==null&&(code==='KeyW'||code==='KeyS')){
  V.y=ladderHeight(V.y,code==='KeyW'?1:-1,.56/3.1,s.levels.ladderPlus,!!s.ladders.find(l=>l.id===climbingLadderId)?.stack);
 }
 if(code==='KeyX')sellNearby();
 if(code==='BracketLeft'&&nearby(DOCK.x,DOCK.z,5.0)){selectedBeltAisle=(selectedBeltAisle+AISLES-1)%AISLES;notify('Receiving claw: target AISLE '+(selectedBeltAisle+1));}
 if(code==='BracketRight'&&nearby(DOCK.x,DOCK.z,5.0)){selectedBeltAisle=(selectedBeltAisle+1)%AISLES;notify('Receiving claw: target AISLE '+(selectedBeltAisle+1));}
 if(code==='KeyB')buildNextBelt();
 if(code==='KeyF')toggleVehicle();
 if(code==='KeyU')handlePalletCargo();
 if(code==='KeyK')installClaw();
 if(code==='KeyZ')turnBelt();
 if(code==='KeyJ'&&!e.shiftKey)toggleJunction();
 if(code==='KeyE'&&!s.pallet.driving&&!s.cart.mounted){
  e.preventDefault();actionClock=0;
  if(nearestBrokenRobot())return; // Hold to repair; keydown is not an instant repair.
  act('keyboard');
 }
});
window.addEventListener('keyup',e=>{const code=canonicalKey(bindings,e.code);held[code]=false;if(code==='KeyE'){doorInteractionHeld=false;cancelRepairHold();}});
window.addEventListener('blur',()=>{held={};mouseDown=false;doorInteractionHeld=false;actionClock=0;cancelRepairHold();});
window.addEventListener('mousemove',e=>{
 if(!running||modal)return;
 if(placementRobotId!==null){
  // Mouse cursor selects a visible floor point; the preview snaps to the aisle.
  const screen=new THREE.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2);
  placeRay.setFromCamera(screen,camera);
  const point=placeRay.ray.intersectPlane(groundForPlacement,placeHit);
  placementSpot=null;
  if(point&&Math.hypot(fromWideX(point.x)-V.x,point.z-V.z)<20&&point.z>=11&&point.z<=LAST_BAY+1.5){
   const a=Math.max(0,Math.min(AISLES-1,Math.round((fromWideX(point.x)-8)/10)));
   const bay=Math.max(0,Math.min(BAYS-1,Math.round((point.z-13)/2.65)));
   if(!isBlocked(aisleX(a),bayZ(bay),s.floor))placementSpot={aisle:a,bay};
  }
  return;
 }
 if(!devCursorFree){
  // Ignore a browser's synthetic pointer recenter jump and bound subsequent deltas.
  if(performance.now()<ignoreMouseUntil)return;
  const dx=Math.max(-90,Math.min(90,e.movementX));
  const dy=Math.max(-90,Math.min(90,e.movementY));
  V.yaw-=dx*.0024;
  V.pitch=Math.max(-1.25,Math.min(1.25,V.pitch-dy*.0024));
 }
});
renderer.domElement.addEventListener('mousedown',()=>{
 if(modal)return;
 if(placementRobotId!==null){completeRobotPlacement();return;}
 // Clicking Mike must NOT open the dialogue or consume a stocking action.
 if(nearby(1.5,-7,4.0)){if(document.pointerLockElement!==renderer.domElement)pointerRequest();return;}
 if(document.pointerLockElement!==renderer.domElement)pointerRequest();
 mouseDown=true;actionClock=0;act('mouse');
});
window.addEventListener('mouseup',()=>{mouseDown=false;doorInteractionHeld=false;});
document.addEventListener('pointerlockchange',()=>{
 if(document.pointerLockElement===renderer.domElement){
  deliberateUnlock=false;ignoreMouseUntil=performance.now()+24;
  $('lookPrompt').hidden=true;
  return;
 }
 $('lookPrompt').hidden=true;
 // Asynchronous unlock from the previous menu must not immediately reopen it.
 if(deliberateUnlock){deliberateUnlock=false;return;}
 if(running&&!modal&&!devCursorFree&&placementRobotId===null&&!ending){held={};mouseDown=false;/* retain unlocked mouse-look fallback; Esc explicitly pauses */}
});
renderer.domElement.addEventListener('click',()=>{if(running){devCursorFree=false;pointerRequest();}});
window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
// A #dev URL is easy to forget; offer a visible, one-click way to enable
// testing funds without changing the user's purchased skills or shelf progress.
function showSaveOrigin(){
 const status=$('saveOriginStatus');
 const totalRanks=Object.values(s.levels).reduce((sum,n)=>sum+n,0);
 const locationLabel=location.protocol+'//'+location.host;
 status.textContent='THIS BROWSER SAVE · '+locationLabel+' · '+s.stocked.toLocaleString()+' products stocked · '+totalRanks+' total upgrade ranks · '+centsText(s.money)+' cash. '+(!ORIGINAL_SAVE_DATA?'No previous saved game found at THIS address. Check the original browser or port.':'Loaded '+ORIGINAL_SAVE_SOURCE+' on this browser address.')+(saveWarning?' WARNING: '+saveWarning:'');
 const btn=$('devEnable');
 btn.textContent=DEV_MODE?'Refill developer cash to $1,000,000':'Enable $1,000,000 Developer Mode';
 $('devStatus').textContent=DEV_MODE?'Developer Mode ON · Refill this account to at least $1,000,000 whenever needed.':'Developer Mode OFF · Enable without losing existing shelf or skill progress.';
}
// Only user-selected archived backups may replace an existing valid save.
// This panel cannot access another browser or host+port, so it explicitly
// explains those separate recovery locations instead of inventing progress.
function showRecoveryCandidates(){
 const list=$('saveRecoveryList');list.replaceChildren();
 const candidates=[
  {origin:'Current saved game',data:localStorage.getItem(SAVE_KEY),time:''},
  ...readRecoveryArchives().map((e,i)=>({origin:'Automatic backup '+(i+1)+' · '+e.reason,
    data:e.data,time:e.at})),
  {origin:'Legacy backups are kept in the original game',data:null,time:''}
 ].filter(e=>validSave(e.data));
 if(!candidates.length){
  list.textContent='No valid saved game exists at this specific address. Check the other host/port links above or import a previously downloaded backup.';
  return;
 }
 const seen=new Set();
 for(const entry of candidates){
  if(seen.has(entry.data))continue;
  seen.add(entry.data);
  const info=progressSummary(entry.data),line=document.createElement('div');
  line.className='saveRecoveryEntry';
  const infoPanel=document.createElement('div'),title=document.createElement('strong'),desc=document.createElement('small');
  title.textContent=entry.origin;
  desc.textContent=info.stocked.toLocaleString()+' items stocked · '+info.upgrades+' upgrades · '+
    info.robots+' robots · '+centsText(info.money)+' saved cash'+(entry.time?' · '+new Date(entry.time).toLocaleString():'');
  infoPanel.append(title,desc);
  const btn=document.createElement('button');
  btn.type='button';btn.textContent='Restore this save';
  btn.addEventListener('click',()=>{
   const current=localStorage.getItem(SAVE_KEY);
   if(!confirm('Restore '+entry.origin+'? Your current progress will first be copied to the recovery archive. Do not continue if the chosen save is not the one you want.'))return;
   if(validSave(current))archiveSave(current,'BEFORE MANUAL RESTORE');
   startShift(entry.data);
  });
  line.append(infoPanel,btn);list.append(line);
 }
}
$('scanSaveBackups').addEventListener('click',showRecoveryCandidates);
showRecoveryCandidates();

$('devEnable').addEventListener('click',()=>{
 if(!DEV_MODE){
  // Changing the fragment keeps the same browser origin/local save.
  location.hash='#dev';
  location.reload();
  return;
 }
 const previous=s.money;
 s.money=Math.max(s.money,DEV_CASH_CENTS);
 save();uiUpdate();showSaveOrigin();
 notify(s.money===previous?'Developer funds ready · '+centsText(s.money):'Developer account refilled to '+centsText(s.money));
});
// Menu and save management. The renderer factories retain the original state
// object, so switching shifts mutates that object instead of replacing it.
function manualSave(){
 if(!sessionStarted||!save())return false;
 if(!writeSlot(localStorage,shiftId,lastConfirmedRaw)){notify('Current game saved, but the saved-shift slot could not be verified. Browser storage may be full.');return false;}
 showSavedIcon();return true;
}
function showSavedIcon(){const icon=$('gameSavedIcon');icon.hidden=false;clearTimeout(savedIconTimer);savedIconTimer=setTimeout(()=>icon.hidden=true,2500);}
function preserveCurrentShift(){
 if(sessionStarted&&!save())return false;
 const raw=sessionStarted?lastConfirmedRaw:ORIGINAL_SAVE_DATA||lastConfirmedRaw;
 if(!validSave(raw))return !legacyBlockedRaw;
 const id=safeShiftId(raw)||shiftId;
 if(!writeSlot(localStorage,id,raw)){notify('Cannot archive current shift: browser storage is unavailable or full. Existing progress was not replaced.');return false;}
 archiveSave(raw,'BEFORE SHIFT CHANGE');return true;
}
function startShift(raw=null){
 coinCinema.clear();
 if(raw&&!validSave(raw))return false;
 const resumingStartup=!sessionStarted&&raw&&raw===ORIGINAL_SAVE_DATA;
 if(resumingStartup&&startupWorldMatches){sessionStarted=true;startupWorldMatches=false;const ok=save();if(ok)ORIGINAL_SAVE_DATA=lastConfirmedRaw;showSaveOrigin();resume();if(!ok)notify('Game continued. Saving unavailable; export a backup before closing.');return true;}
 if(!resumingStartup&&!preserveCurrentShift()&&!(raw&&legacyBlockedRaw)){ $('menuStatus').textContent='Unable to archive the existing shift. Free browser storage or export a backup before switching games.';return false;}
 const previous={...s},previousPlayer={...V},previousId=shiftId,previousStarted=sessionStarted,previousTip=tutorialSeen;
 const next=raw?loadState(raw):newState();
 Object.assign(s,next);shiftId=raw?(safeShiftId(raw)||freshShiftId()):freshShiftId();tutorialSeen=raw?JSON.parse(raw).tutorialSeen!==false:false;
 if(DEV_MODE)s.money=Math.max(s.money,DEV_CASH_CENTS);
 restorePlayer(raw);
 sessionStarted=true;legacyBlockedRaw=null;
 const saved=save();
 if(!saved&&!resumingStartup){
  Object.assign(s,previous);Object.assign(V,previousPlayer);shiftId=previousId;sessionStarted=previousStarted;tutorialSeen=previousTip;
  $('menuStatus').textContent='Could not save the selected shift. Your previous progress was retained.';return false;
 }
 ORIGINAL_SAVE_DATA=saved?lastConfirmedRaw:raw;ORIGINAL_SAVE_SOURCE=raw?'selected saved shift':'new shift';legacyOriginRaw=raw;
 crabRiding=false;climbingLadderId=null;repairingRobotId=null;repairKeyConsumed=false;placementRobotId=null;placementSpot=null;ending=false;endStarted=false;endComplete=false;endingTimer=0;
 // Static building stays fixed; stock buffers and all dynamic meshes refresh.
 if(!resumingStartup||!startupWorldMatches)buildWorld();startupWorldMatches=false;showSaveOrigin();resume();if(!saved)notify('Game continued. Saving is unavailable; export a backup before closing.');return true;
}
function renderShiftSlots(){
 const list=$('shiftSlots');list.replaceChildren();
 const current=sessionStarted?stampSave(JSON.stringify({...JSON.parse(serialize(s)),shiftId,tutorialSeen,player:{x:V.x,z:V.z,yaw:V.yaw,pitch:V.pitch,carry:V.carry}})):ORIGINAL_SAVE_DATA;
 const entries=[...(validSave(current)?[{id:safeShiftId(current)||shiftId,raw:current,current:true}]:[]),...listSlots(localStorage).filter(e=>!validSave(current)||e.id!==(safeShiftId(current)||shiftId))];
 if(!entries.length){list.textContent='No saved shifts yet. Start a new play and press Command + S to keep your progress.';return;}
 for(const [i,entry] of entries.entries()){
  const summary=progressSummary(entry.raw),d=JSON.parse(entry.raw),row=document.createElement('div');row.className='slotRow';
  const label=document.createElement('div'),title=document.createElement('strong'),desc=document.createElement('small');title.textContent=entry.current?'Current shift':'Saved shift '+(i+1);
  desc.textContent=summary.stocked.toLocaleString()+' stocked · '+centsText(summary.money)+' · '+summary.robots+' robots'+(d.savedAt?' · '+new Date(d.savedAt).toLocaleString():'');label.append(title,desc);
  const button=document.createElement('button');button.type='button';button.textContent='Play';button.addEventListener('click',()=>{if(entry.current&&sessionStarted){resume();return;}startShift(entry.raw);});const del=document.createElement('button');del.type='button';del.className='deleteSave';del.textContent='Delete';del.dataset.deleteSlot=entry.id;del.addEventListener('click',()=>requestDeleteShift(entry,title.textContent));const actions=document.createElement('div');actions.className='slotActions';actions.append(button,del);row.append(label,actions);list.append(row);
 }
}
function requestDeleteShift(entry,title){const status=slotStatus(localStorage,entry.id);if(!status.ok){$('savedStatus').textContent='Save file unavailable.';return;}pendingDelete={...entry,title,expectedSlot:status.raw};$('deleteDetail').textContent=title;$('deletePanel').hidden=false;$('deleteNo').focus();}
function cancelDeleteShift(){pendingDelete=null;$('deletePanel').hidden=true;}
function confirmDeleteShift(){const d=pendingDelete;if(!d)return;const result=deleteShift(localStorage,{id:d.id,raw:d.raw,expectedSlot:d.expectedSlot,keys:SAVE_COPY_KEYS,archiveKey:SAVE_ARCHIVE_KEY,extraRaw:d.current?legacyOriginRaw:null});cancelDeleteShift();if(result!=='deleted'){$('savedStatus').textContent=result==='changed'?'The file changed in another tab. Select it again.':'Could not verify deletion.';renderShiftSlots();return;}if(d.current){startupWorldMatches=false;sessionStarted=false;running=false;coinCinema.clear();ORIGINAL_SAVE_DATA=null;ORIGINAL_SAVE_SOURCE='deleted current shift';lastConfirmedRaw=localStorage.getItem(SAVE_KEY);legacyOriginRaw=null;shiftId=freshShiftId();Object.assign(s,newState());restorePlayer(null);$('pauseSave').hidden=true;const next=listSlots(localStorage)[0];if(next){ORIGINAL_SAVE_DATA=next.raw;ORIGINAL_SAVE_SOURCE='next saved shift';}}$('resumeShift').hidden=!(sessionStarted||validSave(ORIGINAL_SAVE_DATA)||listSlots(localStorage).length);$('savedStatus').textContent='Save file permanently removed from this browser.';renderShiftSlots();showRecoveryCandidates();}
$('deleteNo').addEventListener('click',cancelDeleteShift);$('deleteYes').addEventListener('click',confirmDeleteShift);
function renderBindings(){
 const list=$('bindingList');list.replaceChildren();
 const human=code=>code.replace(/^Key/,'').replace(/^Digit/,'').replace('Arrow','Arrow ').replace('Left',' Left').replace('Right',' Right');
 for(const action of Object.keys(DEFAULT_BINDINGS)){
  const row=document.createElement('div');row.className='bindRow';const label=document.createElement('span');label.textContent=BINDING_LABELS[action];
  const button=document.createElement('button');button.type='button';button.textContent=captureBinding===action?'Press a key…':human(bindings[action]);button.addEventListener('click',()=>{captureBinding=action;renderBindings();});row.append(label,button);list.append(row);
 }
}
let lastInk=null;
function syncGraffiti(){paintGraffiti($('graffitiCanvas'),s.graffiti);bathroom.sync();}
function openGraffiti(){if(seatedStall!==1)return;held={};mouseDown=false;lastInk=null;show('graffiti');syncGraffiti();$('graffitiCanvas').focus();}
function closeGraffiti(){lastInk=null;save();resume();}
function clearGraffiti(){if(seatedStall!==1)return;s.graffiti=[];lastInk=null;syncGraffiti();save();}
const graffitiCanvas=$('graffitiCanvas');
function inkPoint(e){const b=graffitiCanvas.getBoundingClientRect();return [Math.max(0,Math.min(1,(e.clientX-b.left)/Math.max(1,b.width))),Math.max(0,Math.min(1,(e.clientY-b.top)/Math.max(1,b.height)))];}
function inkTo(p){if(seatedStall!==1)return;if(lastInk&&appendGraffiti(s,[...lastInk,...p]))syncGraffiti();lastInk=p;}
graffitiCanvas.addEventListener('pointerdown',e=>{if(modal!=='graffiti'||e.button!==0)return;e.preventDefault();if(e.isTrusted)graffitiCanvas.setPointerCapture?.(e.pointerId);lastInk=inkPoint(e);inkTo([Math.min(1,lastInk[0]+.001),lastInk[1]]);});
graffitiCanvas.addEventListener('pointermove',e=>{if(modal==='graffiti'&&lastInk&&(e.buttons&1))inkTo(inkPoint(e));});
function finishInk(){if(lastInk){lastInk=null;save();}}
graffitiCanvas.addEventListener('pointerup',finishInk);graffitiCanvas.addEventListener('pointercancel',finishInk);graffitiCanvas.addEventListener('lostpointercapture',finishInk);
$('graffitiDelete').addEventListener('click',clearGraffiti);$('graffitiClose').addEventListener('click',closeGraffiti);
function refreshTitlePortrait(){
 if($('titleArt').querySelector('canvas,img'))return;
 if(R3_ART){const art=new Image();art.src='./'+R3_ART.title;art.alt='Blender-rendered Mustache Mart supermarket and R1 robots';art.dataset.portrait='blender-r3';$('titleArt').prepend(art);return;}
 // Render the already-approved, Blender-authored Mike asset with gold/purple studio lighting.
 const stage=new THREE.Scene();stage.background=new THREE.Color('#322144');stage.environment=scene.environment;
 const model=makeBlenderMike({add:o=>stage.add(o),textLabel,x:0,z:0});model.rotation.y=-.18;
 const floor=new THREE.Mesh(new THREE.PlaneGeometry(100,100),new THREE.MeshStandardMaterial({color:'#382a4b',roughness:.46,metalness:.12}));floor.rotation.x=-Math.PI/2;floor.position.y=-.02;stage.add(floor);
 stage.add(new THREE.HemisphereLight('#fff4df','#49346d',1.9));for(const [x,y,z,power,c] of [[-4,6,5,3.0,'#ffe5b0'],[5,4,-3,3.6,'#ffba55'],[3,2,5,1.4,'#a8ddff']]){const l=new THREE.DirectionalLight(c,power);l.position.set(x,y,z);stage.add(l);}
 const lens=new THREE.PerspectiveCamera(36,innerWidth/innerHeight,.1,60);lens.position.set(5.6,3.0,8.8);lens.lookAt(0,1.9,0);renderer.render(stage,lens);
 const art=document.createElement('canvas');art.width=renderer.domElement.width;art.height=renderer.domElement.height;art.getContext('2d').drawImage(renderer.domElement,0,0);art.dataset.portrait='blender-mike';$('titleArt').prepend(art);floor.geometry.dispose();floor.material.dispose();
}
function renderAudioSettings(){
 const root=$('audioSettings');root.replaceChildren();const labels={music:'Music',stock:'Stock placement',robotMove:'Robot movement',robotBreak:'Robot breakdown'};
 for(const [key,label] of Object.entries(labels)){
  const row=document.createElement('div');row.className='audioRow';
  const name=document.createElement('label'),slider=document.createElement('input'),value=document.createElement('output');
  slider.type='range';slider.min='0';slider.max='100';slider.step='1';slider.id='volume-'+key;slider.value=String(audioLevels[key]);name.htmlFor=slider.id;name.textContent=label;value.textContent=slider.value+'%';value.htmlFor=slider.id;
  slider.addEventListener('input',()=>{audioLevels=storeAudio(localStorage,{...audioLevels,[key]:Number(slider.value)});value.textContent=audioLevels[key]+'%';music.setVolumes(audioLevels);});
  row.append(name,slider,value);root.append(row);
 }
}
function renderSavePicker(){
 const list=$('saveTargets');list.replaceChildren();const entries=listSlots(localStorage);
 function row(id,title,summary){const item=document.createElement('div');item.className='slotRow';const info=document.createElement('div'),heading=document.createElement('strong'),desc=document.createElement('small'),button=document.createElement('button');heading.textContent=title;desc.textContent=summary;info.append(heading,desc);button.type='button';button.textContent=id?'Save here':'Create file';button.dataset.slot=id||'';button.addEventListener('click',()=>chooseSaveTarget(id||freshShiftId(),title));item.append(info,button);list.append(item);}
 row(null,'New save file','Empty · no existing progress will be replaced');
 for(const [i,entry] of entries.entries()){const info=progressSummary(entry.raw);row(entry.id,entry.id===shiftId?'Current save file':'Saved shift '+(i+1),info.stocked.toLocaleString()+' stocked · '+centsText(info.money)+(entry.at?' · '+new Date(entry.at).toLocaleString():''));}
 if(!entries.some(e=>e.id===shiftId)){const slot=slotStatus(localStorage,shiftId);if(slot.ok)row(shiftId,'Current shift file',slot.occupied?'Occupied · confirmation required':'Empty · save current shift');}
}
function chooseSaveTarget(id,title){
 const status=slotStatus(localStorage,id);if(!status.ok){notify('Cannot access save file.');return;}
 if(status.occupied){pendingOverwrite={id,title,raw:status.raw};$('overwriteDetail').textContent=title;$('savePicker').hidden=true;$('overwritePanel').hidden=false;$('overwriteNo').focus();return;}
 finishSaveTarget(id,status.raw,false);
}
function cancelOverwrite(){pendingOverwrite=null;$('overwritePanel').hidden=true;renderSavePicker();$('savePicker').hidden=false;}
function finishSaveTarget(id,expected,confirmed){
 if(!sessionStarted||!save())return;
 const result=commitSelectedSlot(localStorage,id,lastConfirmedRaw,expected,confirmed);
 if(result!=='saved'){notify(result==='changed'?'Save file changed in another tab. Please select it again.':'Save file was not updated. Check storage and try again.');cancelOverwrite();return;}
 shiftId=id;const liveOk=save();pendingOverwrite=null;$('overwritePanel').hidden=true;$('savePicker').hidden=true;showSavedIcon();if(!liveOk)notify('Selected save file was saved. Live recovery copy could not be updated.');showSaveOrigin();
}
$('pauseSave').addEventListener('click',()=>{$('savedPanel').hidden=true;$('settingsPanel').hidden=true;renderSavePicker();$('savePicker').hidden=false;});
$('savePickerBack').addEventListener('click',()=>$('savePicker').hidden=true);
$('overwriteNo').addEventListener('click',cancelOverwrite);
$('overwriteYes').addEventListener('click',()=>{const p=pendingOverwrite;if(p)finishSaveTarget(p.id,p.raw,true);});
refreshTitlePortrait();
if(R3_ART){const logo=new Image();logo.src='./'+R3_ART.logo;logo.alt='Mustache Mart';logo.className='renderedBrand';document.querySelector('.titleMark').replaceChildren(logo);}
if(MENU_ART){const loader=document.querySelector('.loadingRobot'),loading=new Image();loading.src='./'+MENU_ART.loading;loading.alt='';loader.replaceChildren(loading);const keys=['floor','balance','wages','carrying','robots'];document.querySelectorAll('#stats .hudStat').forEach((el,i)=>{if(!MENU_ART[keys[i]])return;const icon=new Image();icon.src='./'+MENU_ART[keys[i]];icon.alt='';icon.className='hudIcon gameResourceIcon';el.querySelector('svg')?.replaceWith(icon);});}

$('devControls').hidden=true;$('devBanner').hidden=!DEV_MODE;
$('play').addEventListener('click',()=>startShift());
$('resumeShift').hidden=!(validSave(ORIGINAL_SAVE_DATA)||listSlots(localStorage).length);
$('resumeShift').addEventListener('click',()=>{ $('menuStatus').textContent='';if(sessionStarted){resume();return;}const raw=validSave(ORIGINAL_SAVE_DATA)?ORIGINAL_SAVE_DATA:listSlots(localStorage)[0]?.raw;if(raw)startShift(raw);else $('menuStatus').textContent='No saved shift found.';});
$('savedGames').addEventListener('click',()=>{captureBinding=null;$('settingsPanel').hidden=true;$('savePicker').hidden=true;$('overwritePanel').hidden=true;pendingOverwrite=null;renderShiftSlots();showRecoveryCandidates();$('savedPanel').hidden=false;});
$('savedBack').addEventListener('click',()=>$('savedPanel').hidden=true);
$('settings').addEventListener('click',()=>{$('savedPanel').hidden=true;$('savePicker').hidden=true;$('overwritePanel').hidden=true;pendingOverwrite=null;$('settingsPanel').hidden=false;renderBindings();renderAudioSettings();});
$('settingsBack').addEventListener('click',()=>{captureBinding=null;$('settingsPanel').hidden=true;});
$('bindingsReset').addEventListener('click',()=>{bindings={...DEFAULT_BINDINGS};captureBinding=null;try{localStorage.setItem(BINDINGS_KEY,JSON.stringify(bindings));}catch{}renderBindings();});
$('leaveGame').addEventListener('click',()=>{if(sessionStarted&&!manualSave())return;sessionStarted=false;music.stop();location.replace('about:blank');});

$('saveNow').addEventListener('click',()=>{if(sessionStarted?manualSave():validSave(ORIGINAL_SAVE_DATA)&&writeSlot(localStorage,shiftId,ORIGINAL_SAVE_DATA)){showSaveOrigin();showRecoveryCandidates();renderShiftSlots();notify('Current progress saved and verified.');}});
$('reset').addEventListener('click',e=>{e.stopPropagation();if(confirm('Start a new shift? Your old shift will be kept in Saved Games.'))startShift();});
// Browser localStorage is isolated by host+port. Portable save files provide
// deliberate, lossless transfer without clearing either browser origin.
$('saveExport').addEventListener('click',()=>{
 try{
  if(!legacyBlockedRaw&&sessionStarted&&!save())throw new Error('Save verification failed');
  const data=legacyBlockedRaw||localStorage.getItem(SAVE_KEY)||ORIGINAL_SAVE_DATA;
  const url=URL.createObjectURL(new Blob([data],{type:'application/json'}));
  const a=document.createElement('a');
  const stamp=new Date(lastSavedAt).toISOString().replace(/[:.]/g,'-');
  a.href=url;a.download='mustache-mart-'+s.stocked+'-stocked-'+stamp+'.json';
  document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1500);
  $('saveTransferStatus').textContent='Backup downloaded. Keep this file somewhere safe.';
 }catch(err){$('saveTransferStatus').textContent='Export failed. Check whether browser downloads are allowed.';}
});
$('saveImportFile').addEventListener('change',async e=>{
 const file=e.target.files?.[0];if(!file)return;
 const status=$('saveTransferStatus');
 try{
  if(file.size>5000000)throw new Error('File is too large for a Mustache Mart save.');
  const raw=await file.text();const data=JSON.parse(raw);
  if(![3,4,5].includes(data?.version)||!Array.isArray(data.fill)||!Number.isFinite(data.money))throw Error('Invalid Mustache Mart backup.');
  const converted=data.version===5?raw:convertLegacySave(raw);
  const parsed=JSON.parse(converted);if(![36000,CELLS_PER_FLOOR].includes(parsed.fill.length)||parsed.fill.some(v=>!Number.isInteger(v)||v<0||v>4))throw Error('Invalid shelf inventory.');
  const restored=loadState(converted);
  if(!confirm('Import this save? It will replace progress on this browser address only. Your backup file and any save on another port will not be deleted.')){status.textContent='Import canceled; progress unchanged.';return;}
  // Keep a recoverable copy of the current working save before importing.
  const active=localStorage.getItem(SAVE_KEY);if(validSave(active))archiveSave(active,'BEFORE FILE IMPORT');
  // Update the live state before reloading, because beforeunload calls save().
  // Otherwise that handler could overwrite the imported backup with old data.
  if(!startShift(converted))throw new Error('Imported game could not be verified in browser storage');
  status.textContent='Save imported and verified.';
 }catch(err){status.textContent='Import not completed: '+err.message;}
 finally{e.target.value='';}
});
$('shopClose').addEventListener('click',resume);
for(const category of ['tools','skills','economy'])$('tab-'+category).addEventListener('click',()=>{shopCategory=category;renderShop();});
$('elevatorClose').addEventListener('click',resume);
// Three non-destructive crab controls are exposed only in developer mode.
// Removing the crab pauses its timers; it never resets stocked items,
// already damaged stockers, or the genuine seven-floor completion milestone.
function updateDevCrabControls(){
 if(!DEV_MODE)return;
 const current=s.crab.devOverride||'auto';
 $('devCrabState').textContent=current==='on'?'CRAB FORCED ON':current==='off'?'CRAB FORCED OFF':'NORMAL 7-FLOOR RULE';
 for(const [mode,id] of [['on','devCrabAdd'],['off','devCrabRemove'],['auto','devCrabAuto']]){
  $(''+id).setAttribute('aria-pressed',String(current===mode));
 }
}
function changeDevCrab(mode){
 if(!DEV_MODE||!setDeveloperCrab(s,mode))return false;
 buildWorld();save();updateDevCrabControls();
 notify(mode==='on'?'DEV: GIANT CRAB SUMMONED':mode==='off'?'DEV: GIANT CRAB REMOVED · ATTACK CLOCKS PAUSED':'DEV: CRAB RETURNED TO NORMAL UNLOCK');
 return true;
}
// Trigger one authentic raid on the CURRENT floor, never all 15 floors.
function previewDevCrabSmack(){
 if(!DEV_MODE||ending)return null;
 if(crabTamed(s)){notify('King of the Crab permanently prevents attacks.');return null;}
 if(floorStocked(s,s.floor)===itemsPerFloor){notify('The store is fully stocked. Raids stop after completion.');return null;}
 setDeveloperCrab(s,'on');updateDevCrabControls();
 let a=Math.max(0,Math.min(AISLES-1,Math.round((V.x-8)/10)));
 let b=Math.max(2,Math.min(BAYS-3,Math.round((V.z-13)/2.65)));
 // Aim at existing stocked shelves, never invent cargo for the demo.
 let best=Infinity;
 for(let aisle=0;aisle<AISLES;aisle++)for(let bay=2;bay<BAYS-2;bay++){
  let occupied=false;
  for(let side=0;side<2;side++)for(let tier=0;tier<TIERS;tier++)
   if(s.fill[cellId(s.floor,aisle,side,bay,tier)]>0)occupied=true;
  if(!occupied)continue;
  const d=Math.hypot((aisle-a)*10,(bay-b)*2.65);
  if(d<best){best=d;a=aisle;b=bay;}
 }
 const event=performCrabSwing(s,s.floor,a,b,true);
 if(!event){notify('The crab cannot strike this floor right now.');return null;}
 const patrol=s.crab.patrol[s.floor];
 patrol.x=aisleX(a);patrol.z=bayZ(b);patrol.aisle=a;
 patrol.targetAisle=a;patrol.targetZ=bayZ(b);patrol.roamTimer=4;
 crabRiding=false;V.x=aisleX(a);V.z=Math.max(12,bayZ(b)-8);
 V.y=0;V.vy=0;V.yaw=Math.PI;V.pitch=.06;
 crabSwingEnds=performance.now()+3200;
 buildWorld();save();uiUpdate();
 notify('DEV CRAB SMACK · Aisle '+(a+1)+' · '+event.fallen+' items knocked down · '+event.robots.length+' robots wrecked'+(event.fallen===0?' · Stock shelves first to see falling inventory.':''));
 return event;
}
if(DEV_MODE){
 $('devCrabPanel').hidden=false;
 $('devCrabAdd').addEventListener('click',()=>changeDevCrab('on'));
 $('devCrabRemove').addEventListener('click',()=>changeDevCrab('off'));
 $('devCrabAuto').addEventListener('click',()=>changeDevCrab('auto'));
 $('devCrabSmack').addEventListener('click',previewDevCrabSmack);
 updateDevCrabControls();
}

// Local-only QA controls are enabled solely with the explicit #rich developer URL.
if(DEV_MODE){
 window.__martTest={
  teleport(x,z){seatedStall=-1;V.x=x;V.z=z;V.y=0;V.vy=0;},
  wallDepthStats(){const room=world.getObjectByName('robotBathroom'),shell=world.getObjectByName('continuousMegaShell');let tiled=0,wallCassettes=0,wallShadows=0;room?.traverse(o=>{if(o.name==='blenderBathroomWallTiles')tiled++;if(o.userData.stableWallSurface&&o.receiveShadow)wallShadows++;});shell?.traverse(o=>{if(o.name.startsWith('r2WallCassettes'))wallCassettes++;});return {logDepth:renderer.capabilities.logarithmicDepthBuffer,near:camera.near,tiled,wallCassettes,wallShadows,contextLost:renderer.getContext().isContextLost()};},
  expandedStoreStats(){const room=world.getObjectByName('robotBathroom');return {capacity:TOTAL_ITEMS,aisles:AISLES,doors:normalizeStallDoors(s.stallDoors),doorAngles:STALL_CENTERS.map((_,i)=>room?.getObjectByName('bathroomStallDoorPivot'+i)?.rotation.y),seated:seatedStall,graffiti:s.graffiti.length,modal,playerY:V.y,cover:!!world.getObjectByName('fireExitExteriorCover'),giants:s.robots.filter(r=>r.giant).map(r=>({id:r.id,aisle:r.aisle,stocked:r.stockedSinceService,cargo:r.giantCargo||0,cycle:r.giantCycle||0,status:giantStatus(s,r),x:r.x,z:r.z,scale:robotModels.get(r.id)?.scale.y,variant:r.variant})),saved:validSave(localStorage.getItem(SAVE_KEY)),stocked:s.stocked};},
  setLook(yaw,pitch){V.yaw=yaw;V.pitch=pitch;},
  mountCrab(){return toggleCrabRide();},
  steerCrab(forward,side,seconds=0.1){return moveTamedCrab(s,s.floor,forward,side,seconds,V.yaw);},
  crabRideStatus(){return {riding:crabRiding,owned:crabTamed(s),player:{x:V.x,z:V.z,y:V.y},patrol:{...s.crab.patrol[s.floor]}};},
  setFloor(floor){
   if(!Number.isInteger(floor)||floor<0||floor>=FLOORS)return false;
   crabRiding=false;s.floor=floor;buildWorld();V.x=31;V.z=-7;V.y=0;V.vy=0;return true;
  },
  crabDetailStats(){
   if(!crabModel)return null;
   const components={},names=['naturalCrabShell','naturalCrabUnderside','naturalCrabWalkingLeg','livingCrabClaw','crabKingRidingSaddle',
    'crabOrganicPincerFinger','carapaceRidgeBump','livingEye','crabEyeStalk','pincerTooth','legDactylus','legPropodus','crabAngularCarapaceScute','crabCarapaceSegmentationSeam','crabLegElbowJointCollar','naturalCrabRoundedShellRidge','naturalCrabEdgeSpine','naturalCrabPincerSpike','naturalCrabMandibleTusk','naturalShellFreckle','naturalCrabDorsalSpine','naturalCrabShellScar'];
   crabModel.traverse(node=>{if(names.includes(node.name))components[node.name]=(components[node.name]||0)+1;});
   const shell=crabModel.getObjectByName('naturalCrabShell');
   const shellTriangles=(shell?.geometry?.index?.count??shell?.geometry?.getAttribute('position')?.count??0)/3;
   let metalMeshes=0,meshCount=0,allFinite=true;crabModel.traverse(o=>{if(o.isMesh){meshCount++;if(o.material?.metalness>0)metalMeshes++;if(!o.geometry?.attributes.position||!Array.from(o.position.toArray()).every(Number.isFinite))allFinite=false;}});
   return {shellTriangles,components,metalMeshes,meshCount,allFinite,warningLights:crabModel.userData.warningLights?.length||0,...crabModel.userData.detailStats,walkingLegs:crabModel.userData.legs?.length||0,
    animatedClaws:crabModel.userData.jaws?.length||0,
    clawScales:(crabModel.userData.jaws||[]).map(j=>({x:j.scale.x,y:j.scale.y,z:j.scale.z,crusher:!!j.userData.crusherClaw}))};
  },
  capturePreview(view=null){if(view&&[view.x,view.z,view.yaw,view.pitch].every(Number.isFinite)){V.x=view.x;V.z=view.z;V.y=0;V.vy=0;V.yaw=view.yaw;V.pitch=view.pitch;camera.position.set(toWideX(V.x),1.65,V.z);camera.rotation.set(V.pitch,V.yaw,0);}updateDetail(V.x,V.z);studioLighting.invalidate();studioLighting.update(toWideX(V.x),V.z,performance.now(),{logicalX:V.x,ending,immediate:true});renderer.render(scene,camera);return renderer.domElement.toDataURL('image/png');},
  r2LightingStats(){return {...studioLighting.stats(),exposure:renderer.toneMappingExposure,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles};},
  visualV2Stats(){const wall=world.getObjectByName('structuralWall'),deck=world.getObjectByName('shelfBoard'),back=world.getObjectByName('shelfBackPanel');const lum=m=>.2126*m.color.r+.7152*m.color.g+.0722*m.color.b;return {wall:wall?.material.color.getHexString(),deck:deck?.material.color.getHexString(),back:back?.material.color.getHexString(),contrast:wall&&back?lum(wall.material)/lum(back.material):0,roofTrusses:world.getObjectByName('roofTrussDiagonalWeb')?.count||0,fixtureCount:world.getObjectByName('alignedLuminaireDiffuser')?.count||0};},
  menuV5Stats(){let stations=0,wallPieces=0;world.traverse(o=>{if(o.name==='expressStation')stations++;if(/^fastTravel(BackWall|SideWall|FrontPier|FrontHeader)$/.test(o.name))wallPieces++;});return {stations,wallPieces,sessionStarted,modal,shiftId,lookPromptHidden:$('lookPrompt').hidden,locked:document.pointerLockElement===renderer.domElement,yaw:V.yaw,pitch:V.pitch,saveCount:listSlots(localStorage).length,bindings:{...bindings}};},
  bathroomV7Stats(){const room=world.getObjectByName('robotBathroom'),door=world.getObjectByName('bathroomDoorPivot');let toilets=0;room?.traverse(o=>{if(/^bathroomToilet[123]$/.test(o.name))toilets++;});return {room:!!room,toilets,doorOpen:s.bathroomOpen,doorRotation:door?.rotation.y,sign:!!room?.getObjectByName('bathroom robot sign'),sink:!!room?.getObjectByName('sink basin'),marker:!!room?.getObjectByName('interactableGraffitiMarker'),strokes:s.graffiti.length,travel:fastTravelUnlocked(s),doorBlocked:blockedEquipment(s,BATHROOM.doorX,BATHROOM.front,.34,{ignoreRobots:true})};},
  buyTravelV7(){return purchase(s,'fastTravel');},
  polishResourceProbe(){
   const materials=cartonMaterials(),variant=2;let first=null,sharedDisposals=0,ordinaryDisposals=0,reuses=0,robotReuses=0;
   const watched=new Set(),watch=o=>{if(!watched.has(o)){watched.add(o);o.addEventListener('dispose',onShared);}},onShared=()=>sharedDisposals++;
   let stockerGeo=null;
   try{
    for(let i=0;i<30;i++){
     const group=new THREE.Group();scene.add(group);
     const a=addPackedCarton({round,parent:group,x:0,y:0,z:0,materials,variant});
     const body=a.children[0],label=a.getObjectByName('blenderShippingLabel');
     if(!first){first={body:body.geometry,label:label.material,texture:label.material.map};for(const o of Object.values(first))watch(o);}
     else if(body.geometry===first.body&&label.material===first.label&&label.material.map===first.texture)reuses++;
     const robot=botAppearance({x:0,z:0,carry:0,id:-9100});world.remove(robot);group.add(robot);
     let part=null;robot.getObjectByName('blenderStocker:StockerBase').traverse(o=>{if(!part&&o.isMesh)part=o.geometry;});
     if(!stockerGeo){stockerGeo=part;watch(part);}else if(part===stockerGeo)robotReuses++;
     const temporary=new THREE.BoxGeometry(1,1,1);temporary.addEventListener('dispose',()=>ordinaryDisposals++);group.add(new THREE.Mesh(temporary,new THREE.MeshBasicMaterial()));
     clearWorld(group);
    }
    return {reuses,robotReuses,sharedDisposals,ordinaryDisposals,cache:cartonCacheStats(),exposure:renderer.toneMappingExposure};
   }finally{for(const o of watched)o.removeEventListener('dispose',onShared);}
  },
  blenderMikeStats(){const m=world.getObjectByName('blenderMustacheMike'),head=m?.getObjectByName('mikeServoHead');let meshes=0; m?.traverse(o=>{if(o.isMesh)meshes++;});return {model:!!m?.userData.blenderMike,service:!!m?.userData.serviceRobot,r1Style:!!m?.userData.r1Style,head:!!head,headHeight:head?.position.y,cyanEyes:!!head?.getObjectByName('R1 | Cyan display'),visor:!!head?.getObjectByName('R1 | Deep smoked glass'),meshes,mustache:!!head?.getObjectByName('Signature R1 curled moustache'),badge:!!m?.getObjectByName('mikeNameplate')};},
  blenderStockerProbe(){
   // A temporary QA-only robot exercises the real sync routine without saving.
   const r={id:-9001,placed:true,floor:s.floor,x:aisleX(0),z:bayZ(0),carry:0,phase:'supply',liftY:0,bodyLift:0,broken:false,wrecked:false};
   s.robots.push(r);
   const snap=()=>{const o=robotModels.get(r.id),lamp=o?.getObjectByName('repairBeacon');let meshes=0;o?.traverse(p=>{if(p.isMesh)meshes++;});return {newModel:!!o?.userData.blenderStocker,referenceModel:!!o?.userData.referenceStocker,mustache:!!o?.getObjectByName('Signature R1 curled moustache'),assetSHA256:o?.userData.assetSHA256,meshes,upper:o?.getObjectByName('liftBody')?.position.y,jack:o?.getObjectByName('liftingJack')?.scale.y,left:!!o?.getObjectByName('stockerArm-1'),right:!!o?.getObjectByName('stockerArm1'),armAngle:o?.getObjectByName('stockerArm-1')?.rotation.x,beacon:lamp?.material.color.getHexString(),beaconY:lamp?.position.y,carry:o?.getObjectByName('crate')?.visible,platformHeight:o?.position.y};};
   try{syncRobots();const idle=snap();Object.assign(r,{carry:8,phase:'shelf',bodyLift:2,liftY:4.75});syncRobots();const raised=snap();r.broken=true;syncRobots();const broken=snap();return {idle,raised,broken};}
   finally{const o=robotModels.get(r.id);if(o)world.remove(o);robotModels.delete(r.id);s.robots.splice(s.robots.indexOf(r),1);}
  },
  blenderBathroomStats(){const room=world.getObjectByName('robotBathroom');let bowls=0,seats=0,water=0,tiles=0,lights=0,stallHardware=0;room?.traverse(o=>{if(o.name==='Hollow vitreous bowl'&&o.geometry?.type==='LatheGeometry')bowls++;if(o.name==='Open oval toilet seat')seats++;if(o.name==='Visible water surface')water++;if(o.name==='blenderBathroomWallTiles')tiles++;if(o.name==='blenderBathroom:BathroomLightKit')lights++;if(o.name==='blenderBathroom:BathroomStallHardware')stallHardware++;});return {bowls,seats,water,tiles,lights,stallHardware,vanity:!!room?.getObjectByName('Continuous vanity countertop'),drain:!!room?.getObjectByName('Basin drain'),soap:!!room?.getObjectByName('Soap dispenser'),paper:!!room?.getObjectByName('Paper dispenser housing')};},
  blenderProductStats(){const products=[];for(let i=0;i<5;i++){const o=world.getObjectByName('shelfStockedProductsType'+i);products.push({brand:o?.geometry?.userData?.brand,profile:o?.geometry?.userData?.blenderProfile,points:o?.geometry?.userData?.profilePoints??0,printed:o?.material?.map?.userData?.blenderPackaging,r2Authored:o?.geometry?.userData?.r2Authored,originalPrint:o?.material?.map?.userData?.r2OriginalPrint,textureBrand:o?.material?.map?.userData?.brand});}let shippingLabels=0;world.traverse(o=>{if(o.name==='blenderShippingLabel')shippingLabels++;});return {products,shippingLabels};},
  blenderFixtureStats(){let deck=null,rail=null,bracket=null,palletMeshes=0;world.traverse(o=>{if(o.name==='shelfBoard'&&!deck)deck=o.geometry;if(o.name==='shelfRolledEdge'&&!rail)rail=o.geometry;if(o.name==='shelfDeckSupport'&&!bracket)bracket=o.geometry;if(o.name.startsWith('blenderPallet:'))palletMeshes++;});return {deck:deck?.attributes.position.count||0,rail:rail?.attributes.position.count||0,bracket:bracket?.attributes.position.count||0,palletMeshes};},
  blenderArchitectureStats(){const modules={};world.traverse(o=>{if(o.name.startsWith('blenderArchitecture:')){const k=o.name.split(':')[1];modules[k]=(modules[k]||0)+1;}});return modules;},
  visualV4Stats(){
   const header=world.getObjectByName('alignedCustomerServiceHeader'),aisle=world.getObjectByName('alignedAisleSign');
   const p=new THREE.Vector3(),q=new THREE.Vector3();header?.getWorldPosition(p);aisle?.getWorldPosition(q);
   return {headerAligned:!!header&&!!aisle&&Math.abs(p.x-toWideX((1.5+PAY.x)/2))<.001&&Math.abs(p.y-q.y)<.001&&Math.abs(p.z-(MEGA.front+.36))<.001,font:getComputedStyle(document.body).fontFamily,ladderHeights:[0,1,2,3].map(ladderTop),bodyExtension:ROBOT_BODY_EXTENSION};
  },
  visualV3Stats(aisle=0){
   world.updateMatrixWorld(true);
   let boards=0,utility=0,divider=0;const products=[];
   world.traverse(o=>{
    if(o.name==='shelfBoard')boards+=o.count||0;
    if(o.name==='wallElectricalCabinet'||o.name==='wallVentilationFrame'||o.name==='wallFireEquipmentCabinet'||o.name==='wallUtilityAccess')utility++;
    if(o.name==='rightSideInventoryDivider')divider++;
    if(o.isInstancedMesh&&o.name==='shelfStockedProductsType'+(aisle%5)&&o.parent?.userData.aisle===aisle&&o.count){
     const m=new THREE.Matrix4(),v=new THREE.Vector3(),g=o.geometry;g.computeBoundingBox();
     for(let i=0;i<Math.min(o.count,48);i++){
      o.getMatrixAt(i,m);m.premultiply(o.matrixWorld);
      const p=new THREE.Vector3().setFromMatrixPosition(m);
      g.boundingBox.clone().applyMatrix4(m).getSize(v);
      products.push({x:p.x,y:p.y,z:p.z,w:v.x,h:v.y,d:v.z,kind:g.userData.productShape,geometry:g.type,r1Molded:!!g.userData.r1Molded});
     }
    }
   });
   return {boards,utility,divider,products,floors:FLOORS,total:TOTAL_ITEMS,crateAccess:WAREHOUSE_CRATE_SOURCES.map(c=>({x:c.x,z:c.z,behind:c.z>DOCK.z,blocked:isBlocked(c.x,c.z-2.1,0)})),oldDividerBlocked:isBlocked(11.95,96.35+REAR_SHIFT,0)};
  },
  conveyorRoutingStats(){let bridges=0,lifts=0;world.traverse(o=>{if(o.name==='overheadConveyorTransfer')bridges++;if(o.name==='transferLiftCasing')lifts++;});return {bridges,lifts,linked:s.freeBelts.filter(b=>b.routeTo>0).length,warehouseFeeds:s.claws.filter(c=>c.warehouseFeed).length};},
  megaFloorStats(){let renderedStock=0;world.traverse(o=>{if(o.isInstancedMesh&&o.name.startsWith('shelfStockedProductsType'))renderedStock+=o.count;});return {stocked:s.stocked,renderedStock,staticId:staticWorld?.uuid,frame:renderer.info.render.frame,contextLost:renderer.getContext().isContextLost(),crabUnlocked:s.crab.unlocked};},
  worldLayoutStats(){return {scaleX:world.scale.x,originX:world.position.x,proportions:world.userData.proportionStats,
   width:FLOOR_W*world.scale.x,aisleSeparation:(toWideX(aisleX(1))-toWideX(aisleX(0))),
   totalStocked:s.stocked,savedAisleX:aisleX(AISLES-1),
   crabWidthScale:crabModel?.scale.x??null,crabHeightScale:crabModel?.scale.y??null,crabDepthScale:crabModel?.scale.z??null,crabVisible:!!crabModel};},
  visualChecklist(){
   // Inspect the final rendered WORLD-space geometry after the store widener
   // adjusted all standalone props. Dimension-only tests missed giant gaps.
   const count=name=>{let n=0;world.traverse(o=>{if(o.name===name)n++;});return n;};
   const frame=world.getObjectByName('fireExitSidePortalGantry'),posts=[];
   frame?.traverse(node=>{if(node.name==='portalStructuralUpright')posts.push(node);});
   posts.sort((a,b)=>a.getWorldPosition(new THREE.Vector3()).x-b.getWorldPosition(new THREE.Vector3()).x);
   const bound=node=>node?new THREE.Box3().setFromObject(node):null;
   const top=bound(frame?.getObjectByName('portalStructuralTopBeam'));
   const lower=bound(frame?.getObjectByName('supplyPortalLowerCrossbeam'));
   const sign=bound(frame?.getObjectByName('attachedSupplyPortalSign'));
   const led=bound(frame?.getObjectByName('supplyPortalLedBackingAttached'));
   const p0=bound(posts[0]),p1=bound(posts[1]);
   const joined=(a,b)=>!!a&&!!b&&a.intersectsBox(b);
   const portalConnections={
    topLeft:joined(top,p0),topRight:joined(top,p1),
    lowerLeft:joined(lower,p0),lowerRight:joined(lower,p1),
    signLower:joined(sign,lower),signTop:joined(sign,top),
    ledSign:joined(led,sign),dockX:DOCK.x,
    topSpan:top?Number((top.max.x-top.min.x).toFixed(3)):0,
    postSpan:p0&&p1?Number((p1.getCenter(new THREE.Vector3()).x-p0.getCenter(new THREE.Vector3()).x).toFixed(3)):0
   };
   const item=world.getObjectByName('shelfStockedProductsType0');
   let firstProduct=null;
   if(item?.count>0){
    const m=new THREE.Matrix4();item.getMatrixAt(0,m);
    const p=new THREE.Vector3().setFromMatrixPosition(m);
    firstProduct={x:p.x,y:p.y,z:p.z};
   }
   // These bounds are measured AFTER wide-world correction. Valid crate and
   // machine silhouettes must have believable physical X/Z proportions.
   const measure=(obj)=>{
    if(!obj)return null;
    const v=new THREE.Vector3();new THREE.Box3().setFromObject(obj).getSize(v);
    return {width:+v.x.toFixed(3),height:+v.y.toFixed(3),depth:+v.z.toFixed(3)};
   };
   const workingCrate=world.getObjectByName('collectibleWarehouseCratePallet');
   const inventoryGeometry={
    workingPallet:measure(workingCrate),
    packedCarton:measure(workingCrate?.getObjectByName('collectibleWarehouseCarton')),
    receivingIntake:measure(world.getObjectByName('proportionalReceivingIntake')),
    palletJack:measure(world.getObjectByName('fullWidthPalletJack')),
    jackFork:measure(world.getObjectByName('widePalletJackFork'))
   };
   // Measure the final rendered sign in world coordinates after widening.
   // The border, text and LEDs must remain a single proportional unit.
   const signAssembly=frame?.getObjectByName('proportionalPortalSignAssembly');
   const signFace=signAssembly?.getObjectByName('attachedSupplyPortalSign');
   const signLettering=signAssembly?.getObjectByName('proportionalPortalMarqueeText');
   const signTrim=signAssembly?.getObjectByName('proportionalPortalMarqueeFrame');
   const signLed=signAssembly?.getObjectByName('supplyPortalLedBackingAttached');
   const nested=(outer,inner)=>{
    const a=bound(outer),b=bound(inner);
    if(!a||!b)return false;
    // Depth differs intentionally because text is mounted in front.
    return b.min.x>=a.min.x-.02&&b.max.x<=a.max.x+.02&&
     b.min.y>=a.min.y-.02&&b.max.y<=a.max.y+.02;
   };
   const centered=(outer,inner)=>{
    if(!outer||!inner)return false;
    const a=outer.getWorldPosition(new THREE.Vector3()),b=inner.getWorldPosition(new THREE.Vector3());
    return Math.abs(a.x-b.x)<.02&&Math.abs(a.y-b.y)<.02;
   };
   const portalSignGeometry={
    panel:measure(signFace),lettering:measure(signLettering),
    frame:measure(signTrim),lights:measure(signLed),
    scaleX:signAssembly?.scale.x??null,
    textCentered:centered(signFace,signLettering),
    textFits:nested(signFace,signLettering),
    frameFits:nested(signFace,signTrim)
   };
   // Check REAL post-widening world coordinates, not source-only guesses.
   const portrait=world.getObjectByName('employeeOfMonthPortrait');
   const goldVerticals=portrait?.children.filter(o=>o.name==='connectedPortraitGoldVertical')||[];
   const goldHorizontals=portrait?.children.filter(o=>o.name==='connectedPortraitGoldHorizontal')||[];
   const connected=(left,right)=>!!left&&!!right&&bound(left).intersectsBox(bound(right));
   const portraitGoldFrame={
    bars:goldVerticals.length+goldHorizontals.length,
    allCornersTouch:goldVerticals.length===2&&goldHorizontals.length===2&&
     goldVerticals.every(v=>goldHorizontals.every(h=>connected(v,h))),
    proportions:measure(portrait)
   };
   const queue=world.getObjectByName('connectedCustomerServiceQueue');
   const poles=queue?.children.filter(o=>o.name==='customerServiceLinePole')||[];
   const line=queue?.getObjectByName('customerServiceConnectedLine');
   const kiosk=world.getObjectByName('proportionalCustomerServiceKiosk');
   const housing=kiosk?.getObjectByName('customerServiceCenteredSignHousing');
   const label=kiosk?.getObjectByName('customerServiceCenteredSign');
   const aligned=!!housing&&!!label&&
    Math.abs(housing.getWorldPosition(new THREE.Vector3()).x-
    label.getWorldPosition(new THREE.Vector3()).x)<.025;
   const customerServiceGeometry={
    lineAttached:poles.length===2&&poles.every(p=>connected(line,p)),
    poles:poles.length,rope:measure(line),signAligned:aligned,
    housing:measure(housing),label:measure(label)
   };
   const productShapes=Array.from({length:5},(_,i)=>{
    const geometry=world.getObjectByName('shelfStockedProductsType'+i)?.geometry;
    const cap=world.getObjectByName('shelfProductDetail'+i+'Cap');
    const seal=world.getObjectByName('shelfProductDetail'+i+'Seal');
    return {kind:geometry?.userData?.productShape??null,
     geometryType:geometry?.type??null,
     capGeometry:cap?.geometry?.type??null,
     sealGeometry:seal?.geometry?.type??null};
   });
   return {portraitGoldFrame,customerServiceGeometry,productShapes,inventoryGeometry,portalSignGeometry,portalConnections,portalGantryX:world.getObjectByName('fireExitSidePortalGantry')?.position.x,
    portalLedBacking:count('supplyPortalLedBackingAttached'),emblemMount:count('attachedSupplyPortalEmblemMount'),
    portalBeam:count('supplyPortalLowerCrossbeam'),portalJoints:count('supplyPortalCrossbeamJoint'),
    inventoryPallets:count('collectibleWarehouseCratePallet'),decorPallets:count('decorativeWarehousePallet'),
    palletJack:count('fullWidthPalletJack'),wideForks:count('widePalletJackFork'),
    jackHousing:count('proportionalPalletJackRearHousing'),firstProduct};
  },
  architectureStats(){
   let windows=0,cutWallSections=0,screws=0,vents=0,pipeBrackets=0,freeWindowOverlays=0;
   world.traverse(object=>{
    if(object.name==='recessedBlueWindow'&&object.userData?.structuralOpening)windows++;
    if(object.name==='integratedDaylightWall')cutWallSections++;
    if(object.name==='pipeAndVentScrews')screws+=object.count;
    if(object.name==='boltedVentHousing')vents++;
    if(object.name==='sprinklerPipeBracket')pipeBrackets++;
    if(object.name==='lightBlueWindow')freeWindowOverlays++;
   });
   return {windows,cutWallSections,screws,vents,pipeBrackets,freeWindowOverlays};
  },
  portraitInfo(){
   const portraits=[];world.traverse(child=>{if(child.name==='employeeOfMonthPortrait')portraits.push(child);});
   return portraits.map(p=>{
    const image=p.getObjectByName('uniqueWorkingPortrait');
    const canvas=image?.material?.map?.image;
    // Distinct content fingerprints are computed from the actual rendered art.
    const pixels=canvas?.getContext('2d').getImageData(40,140,1,1).data;
    return {floor:p.userData.floor,subject:p.userData.subject,job:p.userData.job,
     frame:p.children.length,imageWidth:canvas?.width,imageHeight:canvas?.height,
     contentSample:pixels?Array.from(pixels):null};
   });
  },
  crabTest:{
   completeFloors(n=7){for(let i=0;i<Math.min(CELLS_PER_FLOOR,Math.max(0,n|0)*2400);i++)s.fill[i]=SLOTS;s.stocked=s.fill.reduce((sum,n)=>sum+n,0);crabEnabled(s);buildWorld();return s.crab.unlocked;},
   advance(seconds){const events=advanceCrab(s,seconds,DEV_MODE);if(events.some(e=>e.floor===s.floor))buildWorld();return events;},
   demoSmack(){return previewDevCrabSmack();},
   swing(f,a,b){const event=performCrabSwing(s,f,a,b,DEV_MODE);if(event?.floor===s.floor)buildWorld();return event;},
   spawn(){return changeDevCrab('on');},
   remove(){return changeDevCrab('off');},
   auto(){return changeDevCrab('auto');},
   status(){return {unlocked:s.crab.unlocked,devOverride:s.crab.devOverride,elapsed:s.crab.elapsed.slice(),attacks:s.crab.attacks.slice(),recent:s.crab.recent.slice(),wrecked:s.robots.filter(r=>r.wrecked).map(r=>r.id),piles:s.stockPiles.filter(p=>p.crabDebris).map(p=>({...p})),visible:!!crabModel,wreckModels:world.children.filter(x=>x.name==='crabDestroyedStocker').length};},
   stockTarget(f,a,b,count=2){let inserted=0;for(let bb=b-1;bb<=b+1;bb++)for(let side=0;side<2;side++)for(let tier=0;tier<TIERS;tier++){const id=cellId(f,a,side,bb,tier);const n=Math.max(0,Math.min(SLOTS,count));inserted+=n-s.fill[id];s.fill[id]=n;}s.stocked+=inserted;buildWorld();return inserted;},
   spawnBot(f,a,bay,paid=400){const bot={id:s.robotNextId++,floor:f,aisle:a,homeAisle:a,x:aisleX(a),z:bayZ(bay),placed:true,paid,phase:'supply',target:-1,carry:0,acc:0,liftY:0,source:null,broken:false,wrecked:false,stockedSinceService:0,breakdowns:0,breakAt:0,repairProgress:0};s.robots.push(bot);s.levels.robot=s.robots.filter(r=>!r.giant).length;buildWorld();return bot.id;},
   crowdPreview(n=16,ticks=420){
    // QA-only: put workers at the same exact coordinate and step real
    // movement/stocking to verify they disperse and make useful progress.
    const count=Math.min(40,Math.max(2,n|0)),steps=Math.min(1000,Math.max(1,ticks|0));
    s.levels.robotReliability=4;
    const ids=[];
    for(let i=0;i<count;i++){
     const bot=hireRobot(s,250,true);if(!bot)break;
     assignRobot(s,bot.id,s.floor,0,17);
     bot.x=aisleX(0);bot.z=bayZ(17);
     ids.push(bot.id);
    }
    const initial=s.stocked;let arrivals=0;
    for(let t=0;t<steps;t++)for(const id of ids){
     const bot=s.robots.find(b=>b.id===id);if(bot&&botStep(s,bot,.1)>=0)arrivals++;
    }
    buildWorld();
    const bots=s.robots.filter(bot=>ids.includes(bot.id));
    return {count:bots.length,distinct:new Set(bots.map(b=>b.x.toFixed(2)+','+b.z.toFixed(2))).size,
     stocked:s.stocked-initial,arrivals,
     positions:bots.map(b=>({id:b.id,x:b.x,z:b.z,phase:b.phase,carry:b.carry})),
     allFinite:bots.every(b=>Number.isFinite(b.x)&&Number.isFinite(b.z))};
   },
   robot(id){const r=s.robots.find(r=>r.id===id);return r?{...r}:null;},
   scrap(id){const money=sellRobot(s,id);buildWorld();return money;}
  },
  setCarry(count){V.carry=Math.min(capacity(s),Math.max(0,count));},
  coinCinemaStats(){return coinCinema.stats();},
  deliveryProbe(){return {carry:V.carry,x:V.x,z:V.z,pallet:{...s.pallet},heldCarton:hand.children.map(o=>o.name),giantCapacity:giantCapacity(s),placement:giantPlacement(s)};},
  driveLoadedPalletForQA(forward,side,seconds,yaw=0){let time=Math.max(0,Math.min(30,seconds));while(time>1e-7){const dt=Math.min(.05,time);drivePallet(s,forward,side,dt,(x,z)=>!isBlocked(x,z,s.floor,.45)&&!blockedEquipment(s,x,z,.45,{ignoreRobots:true,collideGiants:true}),yaw);time-=dt;}V.x=s.pallet.x;V.z=s.pallet.z;return {...s.pallet};},
  positionPalletForQA(x,z,load,driving){Object.assign(s.pallet,{x,z,load:Math.min(palletCapacity(s),load),driving:!!driving});V.x=x;V.z=z;},
  setUpgrade(id,level){if(id in s.levels){s.levels[id]=level;if(['ladderPlus','robotLift','crabKing'].includes(id))buildWorld();}},
  giveClaw(){s.clawInventory.push({paid:450});return s.clawInventory.length;},
  logistics(){return {claws:s.claws.length,clawInventory:s.clawInventory.length,palletLoad:s.pallet.load,palletCapacity:palletCapacity(s),palletDriving:s.pallet.driving,cartMounted:s.cart.mounted,cartHeight:s.cart.liftHeight,platforms:s.platforms.map(p=>({id:p.id,floor:p.floor,aisle:p.aisle,x:p.x??aisleX(p.aisle),z:p.z,liftHeight:p.liftHeight,mounted:p.mounted})),stockPiles:s.stockPiles.map(x=>({...x})),beltDirections:s.beltDirection[s.floor].map(x=>x.slice())};},

  setCompletion(value){s.fill.fill(value?SLOTS:0);s.stocked=value?TOTAL_ITEMS:0;},
  doorStatus(){return {fire:doors.isFireOpen(),entrance:doors.isEntranceOpen()};},
  checkBlocked(x,z){return isBlocked(x,z,s.floor)||blockedEquipment(s,x,z);},
  advanceConveyors(seconds){advanceBelts(s,Math.max(0,Math.min(120,Number(seconds)||0)));return s.beltStock[s.floor].slice();},
   placeFreeBelt(x,z,dir=0){const b=placeFreeBelt(s,s.floor,x,z,dir,(px,pz)=>!isBlocked(px,pz,s.floor,.72)&&!blockedEquipment(s,px,pz,.72));if(b)buildWorld();return b?.id||null;},
   freeBelts(){return s.freeBelts.map(b=>({...b}));},
   conveyorVisuals(){return {moving:flyingCartons.length,renderedCrates:beltCrates.length,keys:[...incomingCartonCounts.keys()]};},
   robots(){return s.robots.map(r=>({id:r.id,floor:r.floor,aisle:r.aisle,homeAisle:r.homeAisle,placed:r.placed,carry:r.carry,wrecked:r.wrecked}));},
   coinOffers(){return JSON.parse(JSON.stringify(s.coinOffers));},
   coinTest:{
    setCash(cents){s.money=Math.max(0,Math.floor(cents));updateSecretCoinOffer();uiUpdate();return s.money;},
    finishThirdFloor(){for(let id=0;id<MEGA.coinUnlockItems/SLOTS;id++){s.stocked+=SLOTS-s.fill[id];s.fill[id]=SLOTS;}updateSecretCoinOffer();return s.coinOffers.floor3.unlocked;},
    refresh(){updateSecretCoinOffer();return JSON.parse(JSON.stringify(s.coinOffers));},
    accept(event,unit){const result=acceptCoinFlip(s,event,unit);if(result){save();uiUpdate();}return result;},
    decline(event){const ok=declineCoinFlip(s,event);if(ok)save();return ok;}
   },
   deployFreeClaw(id){s.clawInventory.push({paid:450});const c=deployFreeClaw(s,id);if(c)buildWorld();return c?.id||null;},
   turnFreeBelt(id){const angle=turnFreeBelt(s,id);if(angle>=0)buildWorld();return angle;},
   move(dx,dz){const next=moveWithCollisions(V.x,V.z,dx,dz,s.floor,(x,z)=>blockedEquipment(s,x,z));V.x=next.x;V.z=next.z;return next;},
   snapshot(){return {jumpCount:V.jumpCount,mapWidthMultiplier:MAP_WIDTH_MULTIPLIER,visualX:toWideX(V.x),beltItems:s.beltItems[s.floor].map(row=>row.slice()),selectedBeltAisle,feedCrates:feederCrates.length,devMode:DEV_MODE,checkoutCount:s.floor===0?4:0,x:V.x,y:V.y,z:V.z,climbing:climbingLadderId,placementRobotId,beltStock:s.beltStock[s.floor].slice(),ladders:s.ladders.filter(l=>l.floor===s.floor).length,floor:s.floor,money:s.money,pending:s.pending,stocked:s.stocked,carry:V.carry,belts:s.belts[s.floor].slice(),robotCount:s.robots.length,platformCount:s.platforms.length,activePlatformId:s.cart.id,cartMounted:s.cart.mounted,levels:{...s.levels}};}
 };
}
buildWorld();$('loading').hidden=true;$('hud').hidden=false;uiUpdate();showSaveOrigin();
if(PREVIEW_ENDING)beginEnding();
requestAnimationFrame(animate);
