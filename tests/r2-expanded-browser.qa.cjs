const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('../.qa/node_modules/playwright');
const {createServer}=require('../server.cjs');
(async()=>{
 const server=createServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
 browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 const page=await browser.newPage({viewport:{width:640,height:420}});
 const {newState,serialize}=await import('../src/rules.mjs');const old=JSON.parse(serialize(newState()));old.fill=old.fill.slice(0,36000);old.fill[10]=2;old.money=100000000;old.tutorialSeen=true;const raw=JSON.stringify(old);
 await page.addInitScript(raw=>{if(!localStorage.getItem('mustacheMartMegaV5'))localStorage.setItem('mustacheMartMegaV5',raw);},raw);
 const errors=[];page.on('pageerror',e=>{errors.push(String(e));console.error('PAGE ERROR',String(e));});page.on('response',r=>{if(r.status()>=400&&r.url().startsWith('http://127.0.0.1:'))errors.push(r.status()+' '+r.url());});
 await page.goto('http://127.0.0.1:'+server.address().port+'/#dev',{timeout:180000,waitUntil:'domcontentloaded'});
 async function poll(fn,arg){const end=Date.now()+180000;while(Date.now()<end){if(await page.evaluate(fn,arg))return;await new Promise(r=>setTimeout(r,300));}throw Error('browser timeout '+fn);}
 await poll(()=>!!window.__martTest&&document.getElementById('loading').hidden);
 const ui=await page.evaluate(()=>({font:getComputedStyle(document.body).fontFamily,icons:document.querySelectorAll('.gameResourceIcon').length,loader:!!document.querySelector('.loadingRobot svg,.loadingRobot img'),portrait:!!document.querySelector('#titleArt canvas,#titleArt img'),devHidden:getComputedStyle(document.getElementById('devControls')).display==='none'}));assert(ui.font.includes('Helvetica Neue'));assert.equal(ui.icons,5);assert(ui.loader&&ui.portrait&&ui.devHidden);await page.screenshot({path:'clean-title-screen.png',timeout:120000});console.log('PASS professional interface icon and font contracts');
 const get=()=>page.evaluate(()=>window.__martTest.expandedStoreStats());
 let st=await get();assert.equal(st.capacity,1008000);assert.equal(st.aisles,210);assert.equal(st.stocked,2);assert(st.cover);assert.deepEqual(st.doors,[true,true,true]);console.log('PASS actual browser load and original stock');
 await page.evaluate(()=>document.getElementById('resumeShift').click());await poll(()=>window.__martTest.menuV5Stats().sessionStarted);
 await poll(()=>document.getElementById('coinflip').classList.contains('open'));await page.evaluate(()=>document.getElementById('coinHeads').click());
 const cinema=()=>page.evaluate(()=>window.__martTest.coinCinemaStats());
 await poll(()=>window.__martTest.coinCinemaStats().blackFrames>0);
 await poll(()=>window.__martTest.coinCinemaStats().landingRendered);
 const landed=await cinema();assert(landed.blackFrames>0);assert(landed.floorFrames>0);assert.equal(landed.landedFace,landed.landed.toUpperCase());console.log('PASS actual rendered black stage and supermarket floor landing',JSON.stringify(landed));
 await poll(()=>window.__martTest.coinCinemaStats().removed);const finished=await cinema();assert(!finished.coinVisible);assert(finished.holdSeconds>=10);assert.equal(finished.landedFace,finished.landed.toUpperCase());
 const persisted=await page.evaluate(()=>JSON.parse(localStorage.getItem('mustacheMartMegaV5Expanded')).coinOffers.cash);assert(persisted.played);assert.equal(persisted.result.landed,finished.landed);console.log('PASS cinematic coin toss, saved outcome, floor coin and timed cleanup',JSON.stringify(finished));
 const key=code=>page.evaluate(code=>{window.dispatchEvent(new KeyboardEvent('keydown',{code,bubbles:true,cancelable:true}));window.dispatchEvent(new KeyboardEvent('keyup',{code,bubbles:true,cancelable:true}));},code);
 const tp=(x,z)=>page.evaluate(({x,z})=>window.__martTest.teleport(x,z),{x,z});
 for(let i=0;i<3;i++){const x=295.3+i*2.5;await tp(x,413.55);await key('KeyE');st=await get();assert.equal(st.doors[i],false,'close stall '+i+' '+JSON.stringify(st));assert.equal(st.doorAngles[i],0);await key('KeyE');st=await get();assert.equal(st.doors[i],true,'open stall '+i+' '+JSON.stringify(st));assert.equal(st.doorAngles[i],-Math.PI/2);}
 await tp(298.68,415.85);await key('KeyE');assert.notEqual((await get()).modal,'graffiti');
 await tp(297.8,416.55);await key('KeyE');st=await get();assert.equal(st.seated,1);assert(st.playerY<0);await key('KeyE');assert.equal((await get()).modal,'graffiti');await key('KeyE');await key('KeyF');assert.equal((await get()).seated,-1);
 console.log('PASS independent doors and seated-only graffiti with actual game controls');
 const depth=await page.evaluate(()=>window.__martTest.wallDepthStats());assert(depth.logDepth);assert.equal(depth.near,.2);assert.equal(depth.tiled,5);assert(depth.wallCassettes>0);assert.equal(depth.wallShadows,0);
 const views=[{x:297.8,z:413.6,yaw:Math.PI,pitch:0},{x:297.8,z:416.2,yaw:-Math.PI/2,pitch:0},{x:296.1,z:412.2,yaw:Math.PI/2,pitch:0},{x:-5,z:45,yaw:Math.PI/2,pitch:0},{x:2098,z:43,yaw:-Math.PI/2,pitch:0},{x:46.5,z:-5,yaw:0,pitch:.15}];
 for(let i=0;i<views.length;i++){const png=await page.evaluate(v=>window.__martTest.capturePreview(v),views[i]);assert(png.startsWith('data:image/png;base64,'));fs.writeFileSync('wall-depth-'+i+'.png',Buffer.from(png.split(',')[1],'base64'));}
 assert.equal((await page.evaluate(()=>window.__martTest.wallDepthStats())).contextLost,false);console.log('PASS wall geometry contract and six real browser viewpoint captures');
 await tp(1.5,-7);await key('KeyE');await page.evaluate(()=>document.querySelector('[data-upgrade="giantRobot"] button').click());await key('KeyE');st=await get();assert.equal(st.giants.length,1);assert.equal(st.giants[0].scale,4.4);
 assert.equal(st.giants[0].stocked,0);assert.equal(st.giants[0].cargo,0);
 const g=st.giants[0];await page.evaluate(g=>window.__martTest.positionPalletForQA(g.x,g.z+2,240,false),g);await key('KeyU');assert.equal((await get()).giants[0].cargo,0);await page.evaluate(g=>window.__martTest.positionPalletForQA(g.x,g.z+2,240,true),g);await key('KeyU');assert.equal((await page.evaluate(()=>window.__martTest.deliveryProbe())).pallet.load,0);await poll(()=>window.__martTest.expandedStoreStats().giants[0]?.stocked>=50);await key('KeyF');
 await page.evaluate(()=>{window.__martTest.setUpgrade('fastTravel',1);window.__martTest.setCarry(1);window.__martTest.teleport(1.5,-6.7);});await key('KeyR');const labels=await page.evaluate(()=>[...document.querySelectorAll('#elevatorlist .floorNumber')].map(o=>o.textContent));assert.equal(labels.length,212);assert.deepEqual(labels.slice(0,4),['Mike','Inventory','Aisle 1N','Aisle 2 S']);await page.evaluate(()=>document.querySelector('[data-station="aisle-41"]').click());let travel=await page.evaluate(()=>window.__martTest.deliveryProbe());assert.equal(travel.carry,1);assert.equal(travel.x,408);assert.deepEqual(travel.heldCarton,['heldMustacheMartCarton']);
 await page.evaluate(()=>window.__martTest.positionPalletForQA(408,9.1,240,true));await key('KeyR');await page.evaluate(()=>document.querySelector('[data-station="inventory"]').click());travel=await page.evaluate(()=>window.__martTest.deliveryProbe());assert.equal(travel.pallet.load,240);assert(travel.pallet.driving);assert.equal(travel.carry,1);await key('KeyF');console.log('PASS manual pallet transfer, cargo conservation, 212 menu entries, carried inventory and single held carton');
 assert.equal(await page.evaluate(()=>localStorage.getItem('mustacheMartMegaV5')),raw);
 assert((await get()).saved);console.log('PASS giant purchase, visual scale, real stock and protected old save');
 const last=await page.evaluate(()=>window.__martTest.megaFloorStats().frame);await tp(2098,13);await poll(n=>window.__martTest.megaFloorStats().frame>n,last);assert.equal(await page.evaluate(()=>window.__martTest.megaFloorStats().contextLost),false);
 const uri=await page.evaluate(()=>window.__martTest.capturePreview({x:2098,z:13,yaw:Math.PI,pitch:0}));fs.writeFileSync('expanded-store-preview.png',Buffer.from(uri.split(',')[1],'base64'));assert.deepEqual(errors,[]);console.log('PASS far east aisle rendering with no reported browser errors');
 await key('Escape');await page.evaluate(()=>document.getElementById('savedGames').click());const before=await page.evaluate(()=>document.querySelectorAll('[data-delete-slot]').length);assert(before>0);await page.evaluate(()=>document.querySelector('[data-delete-slot]').click());assert.equal(await page.evaluate(()=>document.getElementById('deletePanel').hidden),false);await page.evaluate(()=>document.getElementById('deleteNo').click());assert.equal(await page.evaluate(()=>document.querySelectorAll('[data-delete-slot]').length),before);await page.evaluate(()=>document.querySelector('[data-delete-slot]').click());await page.evaluate(()=>document.getElementById('deleteYes').click());assert.equal(await page.evaluate(()=>document.querySelectorAll('[data-delete-slot]').length),before-1);console.log('PASS actual save delete No/Yes controls');
 }finally{await browser?.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
