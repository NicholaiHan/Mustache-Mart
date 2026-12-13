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
  assert.equal(visuals.wall,'b5b3ad');assert.equal(visuals.deck,'697781');assert.equal(visuals.back,'343e48');assert(visuals.contrast>2.5&&visuals.roofTrusses>1000&&visuals.fixtureCount===780,'visual palette and roof fixtures');
  const v4=await page.evaluate(()=>window.__martTest.visualV4Stats());assert(v4.headerAligned,'customer service header aligned');assert(v4.font.includes('Helvetica Neue'));assert.deepEqual(v4.ladderHeights,[4.75,6.55,8.4,10.25]);assert.equal(v4.bodyExtension,1);
  const structural=await page.evaluate(()=>window.__martTest.visualV3Stats());
  assert.equal(structural.floors,1);assert.equal(structural.total,144000);assert.equal(structural.boards,12000);assert(structural.utility>30);assert.equal(structural.divider,0);assert(!structural.oldDividerBlocked);assert(structural.crateAccess.every(p=>p.behind&&!p.blocked));
  const routing=await page.evaluate(()=>window.__martTest.conveyorRoutingStats());
  assert(routing.bridges>0&&routing.lifts>0&&routing.linked>0&&routing.warehouseFeeds===1,'migrated route geometry and feed');
  assert.equal(await page.evaluate(()=>localStorage.getItem('mustacheMartV4')),legacy,'original legacy save unchanged');
  // This is a state/render regression, not a trusted-input latency test.
  // Software WebGL can stall the browser locator actionability pipeline.
  await page.evaluate(()=>document.getElementById('play').click());
  // Development funds trigger the original one-time cash offer; decline it
  // so camera movement is not frozen behind the modal during the test.
  await poll(()=>document.getElementById('coinflip').classList.contains('open'));
  await page.evaluate(()=>document.getElementById('coinTails').click());
  await poll(()=>!document.getElementById('coinflip').classList.contains('open'));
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
   if(type===3){assert.equal(p.geometry,'BoxGeometry');assert(Math.abs(p.w-.504)<.006&&Math.abs(p.d-.84)<.006&&Math.abs(p.h-1.239)<.006,'larger rectangular cereal carton');}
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
  assert(crab.details,'crab model present');
  await capture('realistic-crab',{x:crab.patrol.x,z:Math.max(-7,crab.patrol.z-10),yaw:Math.PI,pitch:.10});
  await page.evaluate(()=>window.__martTest.crabTest.auto());
  assert.deepEqual(errors,[]);
  console.log('PASS V3 component captures');
 }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1;});
