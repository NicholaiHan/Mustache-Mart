const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('../.qa/node_modules/playwright');
const {createServer}=require('../server.cjs');
(async()=>{
 const server=createServer();
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 let browser;
 try{
  browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
  const page=await browser.newPage({viewport:{width:640,height:420}});
  const {fixture}=await import('./mega-routing.qa.mjs');const legacy=JSON.stringify(fixture(0));
  await page.addInitScript(raw=>{if(!localStorage.getItem('mustacheMartV4'))localStorage.setItem('mustacheMartV4',raw);},legacy);
  const errors=[];
  page.on('pageerror',e=>{errors.push(String(e));console.error('PAGE ERROR',String(e));});
  async function poll(predicate,arg){const deadline=Date.now()+120000;while(Date.now()<deadline){if(await page.evaluate(predicate,arg))return;await new Promise(resolve=>setTimeout(resolve,250));}throw Error('Browser condition timed out: '+predicate);}
  page.on('response',r=>{if(r.status()>=400&&r.url().startsWith('http://127.0.0.1:'))errors.push(r.status()+' '+r.url());});
  await page.goto('http://127.0.0.1:'+server.address().port+'/#dev');
  await poll(()=>!!window.__martTest&&document.getElementById('loading').hidden);
  await poll(()=>window.__martTest.megaFloorStats().frame>1);
  const visuals=await page.evaluate(()=>window.__martTest.visualV2Stats());
  assert.equal(visuals.wall,'e1e4de');assert.equal(visuals.deck,'f0eee8');assert.equal(visuals.back,'344449');assert(visuals.contrast>1.6&&visuals.roofTrusses>1000&&visuals.fixtureCount===780,'visual palette and roof fixtures');
  const v4=await page.evaluate(()=>window.__martTest.visualV4Stats());assert(v4.headerAligned,'customer service header aligned');assert(v4.font.includes('Helvetica Neue'));assert.deepEqual(v4.ladderHeights,[4.75,6.55,8.4,10.25]);assert.equal(v4.bodyExtension,1);
  const architecture=await page.evaluate(()=>window.__martTest.blenderArchitectureStats());assert(architecture.WindowModule>=25);assert.equal(architecture.TravelFrame,6);for(const name of ['EntranceFrame','ServiceHeader','BathroomFrame','BathroomLeaf','FireDoorHardware'])assert.equal(architecture[name],1);console.log('PASS Blender architecture modules mounted in real browser');
  const fixtures=await page.evaluate(()=>window.__martTest.blenderFixtureStats());assert(fixtures.deck>100&&fixtures.rail>100&&fixtures.bracket>50&&fixtures.palletMeshes>=12,'Blender fixtures mounted');console.log('PASS Stage 2 rendered shelf profiles and slatted pallets');
  const inventory=await page.evaluate(()=>window.__martTest.blenderProductStats());assert.deepEqual(inventory.products.map(p=>p.brand),['HEARTH & ROW','RIDGELINE','ORCHARD CELLAR','GOLDEN MEADOW','SUNBURST']);assert(inventory.products.every(p=>p.profile&&p.printed&&p.originalPrint&&p.r2Authored?.startsWith('Product')&&p.brand===p.textureBrand));assert(inventory.shippingLabels>=16);console.log('PASS Stage 3 Blender product profiles, fictional brands and printed cartons');
  const stocker=await page.evaluate(()=>window.__martTest.blenderStockerProbe());assert(stocker.idle.newModel&&stocker.idle.referenceModel&&stocker.idle.mustache&&stocker.idle.meshes>8&&stocker.idle.left&&stocker.idle.right);assert.equal(stocker.idle.assetSHA256,'9b3073ba4cbc7fd2d3efffcbd91ec2997d0d41505977baae78e1332d2e0fece3');assert.equal(stocker.idle.beacon,'56e583');assert.equal(stocker.idle.carry,false);assert.equal(stocker.raised.upper,1);assert.equal(stocker.raised.jack,2);assert.equal(stocker.raised.platformHeight,4.75);assert(Math.abs(stocker.raised.beaconY-3.04)<.001);assert(stocker.raised.carry&&stocker.raised.armAngle<stocker.idle.armAngle);assert.equal(stocker.broken.beacon,'f04a3d');console.log('PASS Stage 5 real stocker mesh, lift clamp, arm movement, crate and repair lamp');
  const mike=await page.evaluate(()=>window.__martTest.blenderMikeStats());assert(mike.model&&mike.service&&mike.r1Style&&mike.head&&mike.mustache&&mike.badge&&mike.cyanEyes&&mike.visor);assert.equal(mike.headHeight,2.93);assert(mike.meshes>=10);console.log('PASS Stage 6 Blender Mike digital face, signature mustache and service station');
  const polish=await page.evaluate(()=>window.__martTest.polishResourceProbe());assert.equal(polish.reuses,29);assert.equal(polish.robotReuses,29);assert.equal(polish.sharedDisposals,0);assert.equal(polish.ordinaryDisposals,30);assert(polish.cache.labels<=polish.cache.maxLabels&&polish.cache.geometry<=32);assert.equal(polish.exposure,1.04);console.log('PASS Stage 8: 30 resource rebuilds, shared buffers retained and ordinary buffers disposed');
  const structural=await page.evaluate(()=>window.__martTest.visualV3Stats());
  assert.equal(structural.floors,1);assert.equal(structural.total,144000);assert.equal(structural.boards,12000);assert(structural.utility>30);assert.equal(structural.divider,0);assert(!structural.oldDividerBlocked);assert(structural.crateAccess.every(p=>p.behind&&!p.blocked));
  const routing=await page.evaluate(()=>window.__martTest.conveyorRoutingStats());
  assert(routing.bridges>0&&routing.lifts>0&&routing.linked>0&&routing.warehouseFeeds===1,'migrated route geometry and feed');
  assert.equal(await page.evaluate(()=>localStorage.getItem('mustacheMartV4')),legacy,'original legacy save unchanged');
  // This is a state/render regression, not a trusted-input latency test.
  // Software WebGL can stall the browser locator actionability pipeline.
  const menu=await page.evaluate(()=>({stats:window.__martTest.menuV5Stats(),portrait:!!document.querySelector('#titleArt canvas'),options:[...document.querySelectorAll('.titleNav button:not([hidden])')].map(b=>b.textContent.trim())}));
  assert(menu.portrait&&menu.options.length===5);assert.deepEqual(menu.options,['Continue game','New play','Saved Games','Settings','Leave Game']);assert.equal(menu.stats.stations,6);assert.equal(menu.stats.wallPieces,36);assert(!menu.stats.sessionStarted);
  await page.evaluate(()=>document.getElementById('resumeShift').click());
  // Development funds trigger the original one-time cash offer; decline it
  // so camera movement is not frozen behind the modal during the test.
  await poll(()=>document.getElementById('coinflip').classList.contains('open'));
  await page.evaluate(()=>document.getElementById('coinTails').click());
  await poll(()=>!document.getElementById('coinflip').classList.contains('open'));
  const keyboard=async(code,options={})=>page.evaluate(({code,options})=>{window.dispatchEvent(new KeyboardEvent('keydown',{code,bubbles:true,cancelable:true,...options}));window.dispatchEvent(new KeyboardEvent('keyup',{code,bubbles:true,cancelable:true,...options}));},{code,options});
  await keyboard('Escape');await page.evaluate(()=>document.getElementById('settings').click());await page.evaluate(()=>document.querySelector('#bindingList button').click());await keyboard('KeyI');assert.equal(await page.evaluate(()=>window.__martTest.menuV5Stats().bindings.KeyW),'KeyI');await page.evaluate(()=>{document.getElementById('bindingsReset').click();document.getElementById('settingsBack').click();document.getElementById('resumeShift').click();});
  assert.equal(await page.evaluate(()=>window.__martTest.menuV5Stats().bindings.KeyW),'KeyW');
  // Mike and fast travel close without needing a separate mouse click.
  await page.evaluate(()=>window.__martTest.teleport(1.5,-7));await keyboard('KeyE');assert.equal(await page.evaluate(()=>window.__martTest.menuV5Stats().modal),'shop');await keyboard('KeyE');assert(await page.evaluate(()=>!window.__martTest.menuV5Stats().modal&&window.__martTest.menuV5Stats().lookPromptHidden));
  await page.evaluate(()=>window.__martTest.teleport(23,-6.6));await keyboard('KeyR');assert.equal(await page.evaluate(()=>window.__martTest.menuV5Stats().modal),null);assert(!await page.evaluate(()=>window.__martTest.bathroomV7Stats().travel));
  await page.evaluate(()=>window.__martTest.teleport(1.5,-7));await keyboard('KeyE');await page.evaluate(()=>document.querySelector('[data-upgrade="fastTravel"] button').click());assert(await page.evaluate(()=>window.__martTest.bathroomV7Stats().travel));await keyboard('KeyE');
  await page.evaluate(()=>window.__martTest.teleport(23,-6.6));await keyboard('KeyR');assert.equal(await page.evaluate(()=>window.__martTest.menuV5Stats().modal),'elevator');await page.evaluate(()=>document.querySelector('#elevatorlist button:not(:disabled)').click());assert(await page.evaluate(()=>!window.__martTest.menuV5Stats().modal&&window.__martTest.menuV5Stats().lookPromptHidden));
  console.log('PASS menu, key bindings, Mike and Fast Travel return');
  for(let a=0;a<30;a++){
   const result=await page.evaluate(({a})=>{
    const t=window.__martTest,b=1+a*3,x=8+10*a,z=13+2.65*b;
    const before=t.megaFloorStats();
    t.teleport(x,z);t.setLook(Math.PI,0.12);
    const collision=[t.checkBlocked(x,z),t.checkBlocked(x+3.4,z)];
    const inserted=t.crabTest.stockTarget(0,a,b,4);
    const after=t.megaFloorStats();
    return {before,after,collision,inserted,shape:t.visualV3Stats(a)};
   },{a});
   assert.deepEqual(result.collision,[false,true],'aisle '+a);
   assert.equal(result.inserted,96);
   assert.equal(result.after.stocked,result.before.stocked+96);
   assert.equal(result.after.renderedStock,result.after.stocked);
   assert.equal(result.after.staticId,result.before.staticId);
   const p=result.shape.products[0];assert(p,'product mesh rendered');
   const type=a%5;
   if(type===3){assert(p.r1Molded&&p.geometry==='BufferGeometry');assert(Math.abs(p.w-.504)<.006&&Math.abs(p.d-.84)<.006&&Math.abs(p.h-1.239)<.006,'larger rectangular cereal carton');}
   else{assert(Math.abs(p.w-p.d)<.014,'circular cross-section, not oval');if(type===0)assert(p.h<p.w,'short soup can');if(type===4)assert(p.h>p.w*1.7,'tall soda can');if(type===1)assert(p.h>p.w*2,'water bottle');if(type===2)assert(p.h>p.w*2.4,'wine bottle');}
   assert(p.w>.49&&p.h>.65&&p.w<.79&&p.h<1.9,'larger inventory fits shelf depth and height');
   const row=result.shape.products.filter(q=>Math.abs(q.y-p.y)<.001&&Math.abs(q.x-p.x)<2);
   const depths=[...new Set(row.map(q=>q.x.toFixed(3)))];assert.equal(depths.length,3,'three depth rows');assert.equal(row.length,12,'twelve products per tier');
   for(const d of depths){const facings=row.filter(q=>q.x.toFixed(3)===d);assert.equal(facings.length,4);assert.equal(new Set(facings.map(q=>q.z.toFixed(3))).size,4,'four facings per depth row');}
   for(let i=0;i<row.length;i++)for(let j=i+1;j<row.length;j++){const a=row[i],b=row[j];assert(Math.abs(a.x-b.x)>=(a.w+b.w)/2-.002||Math.abs(a.z-b.z)>=(a.d+b.d)/2-.002,'no overlapping products');}
   await poll(frame=>window.__martTest.megaFloorStats().frame>frame,result.after.frame);
   assert.equal(await page.evaluate(()=>window.__martTest.megaFloorStats().contextLost),false);
   assert.deepEqual(errors,[]);
   console.log('PASS browser scenario '+(a+1)+'/30');
  }
  const finalFrame=await page.evaluate(()=>{window.__martTest.teleport(8,13);window.__martTest.setLook(Math.PI,0.12);return window.__martTest.megaFloorStats().frame;});
  await poll(frame=>window.__martTest.megaFloorStats().frame>frame,finalFrame);
  const uri=await page.evaluate(()=>window.__martTest.capturePreview());
  assert(uri.startsWith('data:image/png;base64,'),'valid canvas capture');
  fs.writeFileSync('mega-floor-preview.png',Buffer.from(uri.split(',')[1],'base64'));
  console.log('PASS canvas preview capture');
  fs.mkdirSync('visual-v3-previews',{recursive:true});
  const capture=async(name,view)=>{const image=await page.evaluate(v=>window.__martTest.capturePreview(v),view);assert(image.startsWith('data:image/png;base64,'),'valid '+name+' preview');fs.writeFileSync('visual-v3-previews/'+name+'.png',Buffer.from(image.split(',')[1],'base64'));};
  for(let a=0;a<5;a++)await capture(['soup','water','wine','cereal','soda'][a],{x:8+10*a-2,z:13+2.65*(1+3*a)-2.475,yaw:Math.PI/2,pitch:-.32});
  await capture('organized-receiving',{x:-1.8,z:408.2,yaw:Math.PI,pitch:.12});
  await capture('side-wall-details',{x:0,z:35,yaw:Math.PI/2,pitch:.15});
  await capture('customer-service-header',{x:8,z:-4,yaw:0,pitch:.38});
  const crab=await page.evaluate(()=>{const t=window.__martTest;t.crabTest.spawn();return {details:t.crabDetailStats(),patrol:t.crabRideStatus().patrol};});
  assert(crab.details?.blenderCrab&&crab.details.organic,'Blender organic crab model present');assert.equal(crab.details.walkingLegs,8);assert.equal(crab.details.animatedClaws,2);assert.equal(crab.details.components.crabOrganicPincerFinger,4);assert.equal(crab.details.components.livingEye,2);assert.equal(crab.details.components.pincerTooth,12);assert.equal(crab.details.metalMeshes,0);assert.equal(crab.details.warningLights,0);assert.equal(crab.details.meshCount,109);assert(crab.details.allFinite&&crab.details.shellTriangles>=3000);assert.equal(crab.details.clawScales.filter(c=>c.crusher).length,1);console.log('PASS Stage 7 Blender organic crab anatomy, nonmetallic materials and animation pivots');
  await capture('realistic-crab',{x:crab.patrol.x,z:Math.max(-7,crab.patrol.z-10),yaw:Math.PI,pitch:.10});
  await page.evaluate(()=>window.__martTest.crabTest.auto());
  assert.deepEqual(errors,[]);
  console.log('PASS V5 component captures');
  const saved=await page.evaluate(()=>{const t=window.__martTest;const stocked=t.megaFloorStats().stocked;const shift=t.menuV5Stats().shiftId;window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyS',metaKey:true,cancelable:true,bubbles:true}));return {stocked,shift,icon:!document.getElementById('gameSavedIcon').hidden,slots:t.menuV5Stats().saveCount};});assert(saved.icon&&saved.slots>0);
  await keyboard('Escape');await page.evaluate(()=>document.getElementById('play').click());assert.equal(await page.evaluate(()=>window.__martTest.megaFloorStats().stocked),0);assert.notEqual(await page.evaluate(()=>window.__martTest.menuV5Stats().shiftId),saved.shift);
  await poll(()=>document.getElementById('coinflip').classList.contains('open'));await page.evaluate(()=>document.getElementById('coinTails').click());await poll(()=>!document.getElementById('coinflip').classList.contains('open'));
  assert(await page.evaluate(()=>!document.getElementById('firstShiftTip').hidden));await keyboard('KeyF');await poll(()=>document.getElementById('firstShiftTip').hidden);assert(await page.evaluate(()=>document.getElementById('objective').hidden));
  await keyboard('Escape');await page.evaluate(()=>document.getElementById('savedGames').click());assert(await page.evaluate(()=>document.querySelectorAll('#shiftSlots .slotRow').length>=2));await page.evaluate(()=>{const rows=[...document.querySelectorAll('#shiftSlots .slotRow')];rows[1].querySelector('button').click();});assert.equal(await page.evaluate(()=>window.__martTest.megaFloorStats().stocked),saved.stocked);assert.equal(await page.evaluate(()=>window.__martTest.menuV5Stats().shiftId),saved.shift);
  console.log('PASS Command+S indicator, new play and saved-game restore');
  const oldPortrait=await page.evaluate(()=>document.querySelector('#titleArt canvas').dataset.portrait);
  await keyboard('Escape');assert(await page.evaluate(()=>!document.getElementById('pauseSave').hidden));const newPortrait=await page.evaluate(()=>document.querySelector('#titleArt canvas').dataset.portrait);assert.notEqual(oldPortrait,newPortrait);assert(Number(newPortrait)>=0&&Number(newPortrait)<15);
  const targetId=await page.evaluate(()=>{document.getElementById('pauseSave').click();const b=[...document.querySelectorAll('#saveTargets button')].find(b=>b.dataset.slot&&b.dataset.slot!==window.__martTest.menuV5Stats().shiftId);if(!b)throw Error('second saved shift absent');const id=b.dataset.slot;b.click();return id;});
  const prior=await page.evaluate(id=>localStorage.getItem('mustacheMartShiftV1:'+id),targetId);assert(prior);
  assert(await page.evaluate(()=>!document.getElementById('overwritePanel').hidden));await page.evaluate(()=>document.getElementById('overwriteNo').click());
  assert.equal(await page.evaluate(id=>localStorage.getItem('mustacheMartShiftV1:'+id),targetId),prior);
  await page.evaluate(id=>[...document.querySelectorAll('#saveTargets button')].find(b=>b.dataset.slot===id).click(),targetId);
  await page.evaluate(()=>document.getElementById('overwriteYes').click());
  const overwritten=await page.evaluate(id=>({raw:JSON.parse(localStorage.getItem('mustacheMartShiftV1:'+id)),icon:!document.getElementById('gameSavedIcon').hidden}),targetId);
  assert(overwritten.icon);assert.equal(overwritten.raw.shiftId,targetId);assert.equal(overwritten.raw.fill.reduce((a,b)=>a+b,0),saved.stocked);
  await page.evaluate(()=>document.getElementById('pauseSave').click());const count=await page.evaluate(()=>window.__martTest.menuV5Stats().saveCount);await page.evaluate(()=>document.querySelector('#saveTargets button[data-slot=""]').click());assert.equal(await page.evaluate(()=>window.__martTest.menuV5Stats().saveCount),count+1);
  await page.evaluate(()=>{document.getElementById('settings').click();for(const [key,v] of Object.entries({music:0,stock:22,robotMove:61,robotBreak:100})){const slider=document.getElementById('volume-'+key);slider.value=v;slider.dispatchEvent(new Event('input',{bubbles:true}));}});
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('mustacheMartAudioV1'))),{music:0,stock:22,robotMove:61,robotBreak:100});
  await page.evaluate(()=>{document.getElementById('settingsBack').click();document.getElementById('settings').click();});
  assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('#audioSettings input')].map(e=>Number(e.value))),[0,22,61,100]);
  console.log('PASS V6 overwrite No/Yes, empty file, portrait rotation, tutorial and four audio sliders');
  await page.evaluate(()=>{document.getElementById('settingsBack').click();document.getElementById('resumeShift').click();});
  const bathroomFixtures=await page.evaluate(()=>window.__martTest.blenderBathroomStats());assert.equal(bathroomFixtures.bowls,3);assert.equal(bathroomFixtures.seats,3);assert.equal(bathroomFixtures.water,3);assert.equal(bathroomFixtures.stallHardware,3);assert.equal(bathroomFixtures.tiles,5);assert.equal(bathroomFixtures.lights,2);assert(bathroomFixtures.vanity&&bathroomFixtures.drain&&bathroomFixtures.soap&&bathroomFixtures.paper);console.log('PASS Stage 4 Blender ceramic fixtures and tile cladding');
  const room=await page.evaluate(()=>window.__martTest.bathroomV7Stats());assert(room.room&&room.toilets===3&&room.sign&&room.sink&&room.marker&&room.doorBlocked&&!room.doorOpen);
  await page.evaluate(()=>window.__martTest.teleport(298,409.3));await keyboard('KeyE');const opened=await page.evaluate(()=>window.__martTest.bathroomV7Stats());assert(opened.doorOpen&&!opened.doorBlocked&&Math.abs(opened.doorRotation+Math.PI/2)<.001);
  await capture('bathroom-entrance',{x:298,z:409.3,yaw:Math.PI,pitch:0});
  await page.evaluate(()=>window.__martTest.teleport(298.4,415.85));await keyboard('KeyE');assert.equal(await page.evaluate(()=>window.__martTest.menuV5Stats().modal),'graffiti');
  await page.evaluate(()=>{const c=document.getElementById('graffitiCanvas'),r=c.getBoundingClientRect();for(const [type,x,y,buttons] of [['pointerdown',.2,.3,1],['pointermove',.4,.6,1],['pointermove',.7,.3,1],['pointerup',.7,.3,0]])c.dispatchEvent(new PointerEvent(type,{clientX:r.left+r.width*x,clientY:r.top+r.height*y,button:0,buttons,pointerId:1,bubbles:true,cancelable:true}));});
  assert(await page.evaluate(()=>window.__martTest.bathroomV7Stats().strokes>=2));await keyboard('KeyE');assert.equal(await page.evaluate(()=>window.__martTest.menuV5Stats().modal),null);
  await capture('bathroom-stalls',{x:297.8,z:413.1,yaw:Math.PI,pitch:-.10});
  await keyboard('KeyE');if(await page.evaluate(()=>window.__martTest.menuV5Stats().modal)!=='graffiti'){await page.evaluate(()=>window.__martTest.teleport(298.4,415.85));await keyboard('KeyE');}
  await keyboard('Delete');assert.equal(await page.evaluate(()=>window.__martTest.bathroomV7Stats().strokes),0);await keyboard('KeyE');
  await page.evaluate(()=>window.__martTest.teleport(298,409.3));await keyboard('KeyE');assert(await page.evaluate(()=>{const b=window.__martTest.bathroomV7Stats();return !b.doorOpen&&b.doorBlocked;}));
  console.log('PASS V7 paid travel, continue, three stalls, entrance door, drawing and deletion');assert.deepEqual(errors,[]);
 }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1;});
