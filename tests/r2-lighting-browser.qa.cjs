const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('../.qa/node_modules/playwright');
const {createServer}=require('../server.cjs');
(async()=>{
 const server=createServer();await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;
 try{
  fs.mkdirSync('r2-lighting-previews',{recursive:true});
  browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
  const page=await browser.newPage({viewport:{width:800,height:520}});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));page.on('response',r=>{if(r.status()>=400&&r.url().startsWith('http://127.0.0.1:'))errors.push(r.status()+' '+r.url());});
  await page.goto('http://127.0.0.1:'+server.address().port+'/#dev');
  const deadline=Date.now()+240000;while(!(await page.evaluate(()=>!!window.__martTest&&document.getElementById('loading').hidden))){if(Date.now()>deadline)throw Error('Game did not finish loading');await new Promise(r=>setTimeout(r,500));}
  const captures=[
   ['sales-floor',{x:6,z:16,yaw:Math.PI/2,pitch:-.15},'retail'],
   ['customer-service',{x:8,z:-4,yaw:0,pitch:.30},'retail'],
   ['receiving',{x:8,z:417,yaw:0,pitch:0},'receiving'],
   ['bathroom',{x:297.8,z:413.1,yaw:Math.PI,pitch:-.1},'bathroom']
  ];
  const results={};
  for(const [name,view,zone] of captures){
   const {image,stats}=await page.evaluate(view=>{const image=window.__martTest.capturePreview(view);return {image,stats:window.__martTest.r2LightingStats()};},view);
   assert(image.startsWith('data:image/png;base64,'));
   const png=Buffer.from(image.split(',')[1],'base64');assert(png.length>5000,'nonempty '+name+' scene image');
   fs.writeFileSync('r2-lighting-previews/'+name+'.png',png);
   assert(stats.weights[zone]>.9,name+' zone '+JSON.stringify(stats.weights));assert(stats.reflection,'reflection probe active');
   assert.equal(stats.shadowSize,1024);assert.equal(stats.shadowAutoUpdate,false);assert.equal(stats.fillShadow,false);assert(stats.drawCalls>0&&stats.triangles>0);
   results[name]=stats;
  }
  fs.writeFileSync('r2-lighting-previews/metrics.json',JSON.stringify(results,null,2));
  assert.deepEqual(errors,[]);console.log('PASS live WebGL zone lighting, reflection probe, shadow budget and four rendered views');
 }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1;});
