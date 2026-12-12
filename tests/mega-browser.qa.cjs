const assert=require('node:assert/strict');
const {chromium}=require('../.qa/node_modules/playwright');
const {createServer}=require('../server.cjs');
(async()=>{
 const server=createServer();
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 let browser;
 try{
  browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
  const page=await browser.newPage({viewport:{width:960,height:640}});
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('response',r=>{if(r.status()>=400&&r.url().startsWith('http://127.0.0.1:'))errors.push(r.status()+' '+r.url());});
  await page.goto('http://127.0.0.1:'+server.address().port+'/#dev');
  await page.waitForFunction(()=>window.__martTest&&document.getElementById('loading').hidden,{},{timeout:120000});
  await page.waitForFunction(()=>window.__martTest.megaFloorStats().frame>1,{},{timeout:120000});
  for(let a=0;a<30;a++){
   const result=await page.evaluate(({a})=>{
    const t=window.__martTest,b=1+a*5,x=8+10*a,z=13+2.65*b;
    const before=t.megaFloorStats();
    t.teleport(x,z);
    const collision=[t.checkBlocked(x,z),t.checkBlocked(x+3.4,z)];
    const inserted=t.crabTest.stockTarget(0,a,b,2);
    const after=t.megaFloorStats();
    return {before,after,collision,inserted};
   },{a});
   assert.deepEqual(result.collision,[false,true],'aisle '+a);
   assert.equal(result.inserted,48);
   assert.equal(result.after.stocked,result.before.stocked+48);
   assert.equal(result.after.renderedStock,result.after.stocked);
   assert.equal(result.after.staticId,result.before.staticId);
   await page.waitForFunction(frame=>window.__martTest.megaFloorStats().frame>frame,result.after.frame,{timeout:120000});
   assert.equal(await page.evaluate(()=>window.__martTest.megaFloorStats().contextLost),false);
   assert.deepEqual(errors,[]);
   console.log('PASS browser scenario '+(a+1)+'/30');
  }
  await page.screenshot({path:'mega-floor-preview.png'});
 }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1;});
