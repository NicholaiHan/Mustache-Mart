const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('../.qa/node_modules/playwright');
const {createServer}=require('../server.cjs');
(async()=>{
 const server=createServer();await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;
 try{
  fs.mkdirSync('r2-ui-previews',{recursive:true});
  browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  const {fixture}=await import('./mega-routing.qa.mjs');const legacy=JSON.stringify(fixture(0));
  await page.addInitScript(raw=>{if(!localStorage.getItem('mustacheMartV4'))localStorage.setItem('mustacheMartV4',raw)},legacy);
  const errors=[];page.on('pageerror',e=>{errors.push(String(e));console.error('PAGE ERROR',String(e));});
  page.on('response',r=>{if(r.status()>=400&&r.url().startsWith('http://127.0.0.1:'))errors.push(r.status()+' '+r.url());});
  async function poll(predicate){const deadline=Date.now()+180000;while(Date.now()<deadline){if(await page.evaluate(predicate))return;await new Promise(resolve=>setTimeout(resolve,250));}throw Error('Browser condition timed out: '+predicate);}
  const click=id=>page.evaluate(id=>document.getElementById(id).click(),id);
  const key=code=>page.evaluate(code=>{for(const type of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(type,{code,bubbles:true,cancelable:true}));},code);
  const shot=name=>page.screenshot({path:'r2-ui-previews/'+name+'.png',timeout:120000});
  const modal=()=>page.evaluate(()=>window.__martTest.menuV5Stats().modal);
  await page.goto('http://127.0.0.1:'+server.address().port+'/#dev');
  await poll(()=>!!window.__martTest&&document.getElementById('loading').hidden);
  const title=await page.evaluate(()=>({logo:!!document.querySelector('.r2LogoEmblem svg'),portrait:!!document.querySelector('#titleArt canvas'),radius:getComputedStyle(document.getElementById('play')).borderRadius,theme:getComputedStyle(document.documentElement).getPropertyValue('--r2-purple').trim(),original:localStorage.getItem('mustacheMartV4')}));
  assert(title.logo&&title.portrait);assert.equal(title.radius,'14px');assert.equal(title.theme,'#533083');assert.equal(title.original,legacy);
  await shot('01-title-desktop');
  await click('settings');assert(await page.evaluate(()=>!document.getElementById('settingsPanel').hidden&&document.querySelector('#audioSettings input[type=range]')));
  await page.evaluate(()=>document.querySelector('#bindingList button').click());await key('KeyI');assert.equal(await page.evaluate(()=>window.__martTest.menuV5Stats().bindings.KeyW),'KeyI');await click('bindingsReset');
  await shot('02-settings');await click('settingsBack');
  await page.setViewportSize({width:640,height:420});await shot('03-title-compact');await page.setViewportSize({width:1280,height:720});
  await click('resumeShift');
  await poll(()=>document.getElementById('coinflip').classList.contains('open'));await click('coinTails');await poll(()=>!document.getElementById('coinflip').classList.contains('open'));
  const hud=await page.evaluate(()=>({money:document.getElementById('money').textContent,icon:getComputedStyle(document.querySelector('.hudStat:nth-child(2) .hudIcon')).display,progress:getComputedStyle(document.getElementById('progress')).borderRadius}));
  assert(hud.money.startsWith('$'));assert.equal(hud.icon,'block');assert.equal(hud.progress,'16px');
  await shot('04-hud');await page.evaluate(()=>window.__martTest.teleport(1.5,-7));await key('KeyE');assert.equal(await modal(),'shop');
  assert(await page.evaluate(()=>!!document.querySelector('.r2MikeAvatar')&&document.getElementById('tab-tools').getAttribute('aria-pressed')==='true'));
  await shot('05-shop');await click('tab-skills');assert(await page.evaluate(()=>!!document.querySelector('.skillBoard')&&document.getElementById('tab-skills').getAttribute('aria-pressed')==='true'));
  await shot('06-skill-tree');await click('tab-economy');assert(await page.evaluate(()=>document.getElementById('tab-economy').getAttribute('aria-pressed')==='true'));await click('tab-tools');
  await page.evaluate(()=>document.querySelector('[data-upgrade="fastTravel"] button').click());assert(await page.evaluate(()=>window.__martTest.bathroomV7Stats().travel));await key('KeyE');
  await page.evaluate(()=>window.__martTest.teleport(23,-6.6));await key('KeyR');assert.equal(await modal(),'elevator');await shot('07-fast-travel');
  await page.evaluate(()=>document.querySelector('#elevatorlist button:not(:disabled)').click());assert.equal(await modal(),null);
  assert.deepEqual(errors,[]);console.log('PASS actual R2 UI loading, branding, settings/bindings, live HUD, shop tabs and fast-travel interaction; seven screenshots captured');
 }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1;});
