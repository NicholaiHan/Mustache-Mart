const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('../.qa/node_modules/playwright');
const {createServer}=require('../server.cjs');
(async()=>{
 const server=createServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
  fs.mkdirSync('r2-release-previews',{recursive:true});
  browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
  const page=await browser.newPage({viewport:{width:640,height:420}});
  const errors=[];page.on('pageerror',e=>{errors.push(String(e));console.error(e)});page.on('response',r=>{if(r.status()>=400&&r.url().startsWith('http://127.0.0.1:'))errors.push(r.status()+' '+r.url())});
  async function poll(fn,arg){const until=Date.now()+240000;while(!(await page.evaluate(fn,arg))){if(Date.now()>until)throw Error('Browser condition timed out: '+fn);await new Promise(r=>setTimeout(r,250));}}
  await page.goto('http://127.0.0.1:'+server.address().port+'/#dev');
  await poll(()=>!!window.__martTest&&document.getElementById('loading').hidden);
  const initial=await page.evaluate(()=>window.__martTest.megaFloorStats());
  const {fixture}=await import('./mega-routing.qa.mjs');
  const results=[];
  for(let a=0;a<30;a++){
   const result=await page.evaluate(a=>{
    const t=window.__martTest,b=1+a*3,x=8+10*a,z=13+2.65*b;
    const before=t.megaFloorStats();t.teleport(x,z);t.setLook(Math.PI,.12);
    const collision=[t.checkBlocked(x,z),t.checkBlocked(x+3.4,z)];
    const inserted=t.crabTest.stockTarget(0,a,b,4);
    return {before,after:t.megaFloorStats(),collision,inserted,shape:t.visualV3Stats(a)};
   },a);
   assert.deepEqual(result.collision,[false,true]);assert.equal(result.inserted,96);
   assert.equal(result.after.stocked,result.before.stocked+96);assert.equal(result.after.renderedStock,result.after.stocked);
   assert.equal(result.after.staticId,initial.staticId);
   const p=result.shape.products[0];assert(p&&p.w>0&&p.h>0&&p.d>0);
   const row=result.shape.products.filter(q=>Math.abs(q.y-p.y)<.001&&Math.abs(q.x-p.x)<2);
   assert.equal(row.length,12);assert.equal(new Set(row.map(q=>q.x.toFixed(3))).size,3);
   for(let i=0;i<row.length;i++)for(let j=i+1;j<row.length;j++){const p=row[i],q=row[j];assert(Math.abs(p.x-q.x)>=(p.w+q.w)/2-.002||Math.abs(p.z-q.z)>=(p.d+q.d)/2-.002,'overlapping products at aisle '+a);}
   await poll(f=>window.__martTest.megaFloorStats().frame>f,result.after.frame);
   assert.equal(await page.evaluate(()=>window.__martTest.megaFloorStats().contextLost),false);assert.deepEqual(errors,[]);
   results.push({aisle:a+1,inserted:result.inserted,total:result.after.stocked});
   console.log('PASS real browser aisle '+(a+1)+'/30');
  }
  for(let a=0;a<5;a++){
   const view={x:8+10*a-2,z:13+2.65*(1+3*a)-2.475,yaw:Math.PI/2,pitch:-.32};
   const image=await page.evaluate(v=>window.__martTest.capturePreview(v),view);
   assert(image.startsWith('data:image/png;base64,'));
   fs.writeFileSync('r2-release-previews/'+['soup','water','wine','cereal','soda'][a]+'.png',Buffer.from(image.split(',')[1],'base64'));
  }
  fs.writeFileSync('r2-release-previews/results.json',JSON.stringify(results,null,2));
  assert.equal(results.length,30);assert.deepEqual(errors,[]);console.log('PASS 30 real WebGL aisle scenarios and five stocked-shelf previews');
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});
