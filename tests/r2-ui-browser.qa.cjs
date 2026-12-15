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
  // WCAG contrast against the actual computed foreground and conservative
  // backing colors (both ends of a gradient are checked independently).
  const contrast=async(pairs)=>{const results=await page.evaluate(pairs=>{
   const rgb=s=>s.startsWith('#')?(s.length===4?[1,2,3].map(i=>parseInt(s[i]+s[i],16)):[1,3,5].map(i=>parseInt(s.slice(i,i+2),16))):s.match(/[\d.]+/g).slice(0,3).map(Number);
   const lum=s=>rgb(s).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
   return pairs.flatMap(([sel,bgs])=>[...document.querySelectorAll(sel)].filter(el=>el.getClientRects().length).map(el=>{const fg=getComputedStyle(el).color;return {sel,fg,min:Math.min(...bgs.map(bg=>{const a=lum(fg),b=lum(bg);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)}))}}));
  },pairs);assert(results.length>0);for(const x of results)assert(x.min>=4.5,'Low text contrast '+JSON.stringify(x));console.log('PASS '+results.length+' text contrast samples');};
  const within=async(sel)=>{const result=await page.evaluate(sel=>[...document.querySelectorAll(sel)].filter(el=>el.getClientRects().length).map(el=>({text:el.textContent.trim().slice(0,70),width:el.clientWidth,scroll:el.scrollWidth})),sel);for(const x of result)assert(x.scroll<=x.width+2,'Horizontal text overflow '+JSON.stringify(x));};
  await page.goto('http://127.0.0.1:'+server.address().port+'/#dev');
  await poll(()=>!!window.__martTest&&document.getElementById('loading').hidden);
  const title=await page.evaluate(()=>({logo:!!document.querySelector('.r2LogoEmblem svg'),portrait:!!document.querySelector('#titleArt canvas'),radius:getComputedStyle(document.getElementById('play')).borderRadius,theme:getComputedStyle(document.documentElement).getPropertyValue('--r2-blue').trim(),original:localStorage.getItem('mustacheMartV4')}));
  assert(title.logo&&title.portrait);assert.equal(title.radius,'14px');assert.equal(title.theme,'#245b80');assert.equal(title.original,legacy);
  await contrast([['.titleLeft h1',['#fff7e8','#f5dec0']],['.titleLeft h1 span',['#fff7e8','#f5dec0']],['.titleTag',['#fff7e8','#f5dec0']],['.titleNav button:not(:first-child):not(#play)',['#fffdf8']],['#devControls small',['#fffaf1']]]);
  await within('.titleLeft,.titleNav button:not([hidden])');await shot('01-title-desktop');
  await click('settings');assert(await page.evaluate(()=>!document.getElementById('settingsPanel').hidden&&document.querySelector('#audioSettings input[type=range]')));
  await page.evaluate(()=>document.querySelector('#bindingList button').click());await key('KeyI');assert.equal(await page.evaluate(()=>window.__martTest.menuV5Stats().bindings.KeyW),'KeyI');await click('bindingsReset');
  await contrast([['#settingsPanel h2',['#fffdfa','#fff3df']],['#settingsPanel .bindRow',['#fffdfa','#fff3df']]]);
  await within('#settingsPanel .bindRow');await shot('02-settings');await click('settingsBack');
  await page.setViewportSize({width:640,height:420});await within('.titleLeft,.titleNav button:not([hidden])');await shot('03-title-compact');await page.setViewportSize({width:1280,height:720});
  await click('resumeShift');
  await poll(()=>document.getElementById('coinflip').classList.contains('open'));await click('coinTails');await poll(()=>!document.getElementById('coinflip').classList.contains('open'));
  const hud=await page.evaluate(()=>({money:document.getElementById('money').textContent,icon:getComputedStyle(document.querySelector('.hudStat:nth-child(2) .hudIcon')).display,progress:getComputedStyle(document.getElementById('progress')).borderRadius}));
  assert(hud.money.startsWith('$'));assert.equal(hud.icon,'block');assert.equal(hud.progress,'16px');
  await contrast([['#stats .statReading small',['#23475e']],['#stats .statReading>span',['#23475e']],['#progressText',['#fffaf1']]]);
  await shot('04-hud');await page.evaluate(()=>window.__martTest.teleport(1.5,-7));await key('KeyE');assert.equal(await modal(),'shop');
  assert(await page.evaluate(()=>!!document.querySelector('.r2MikeAvatar')&&document.getElementById('tab-tools').getAttribute('aria-pressed')==='true'));
  await contrast([['.shopIdentity h2',['#fffdfa','#fff3df']],['.shopHeader p',['#fffdfa','#fff3df']],['.toolsHeading h3',['#23475e','#245b80']],['.toolsHeading small',['#23475e','#245b80']],['.toolUpgrade strong',['#fff','#fff7e8']],['.toolUpgrade small',['#fff','#fff7e8']],['.toolUpgrade button:not(:disabled)',['#245b80']],['.toolUpgrade button:disabled',['#e3e8e8']]]);
  await within('.toolUpgrade,.toolUpgrade button');await shot('05-shop');await click('tab-skills');assert(await page.evaluate(()=>!!document.querySelector('.skillBoard')&&document.getElementById('tab-skills').getAttribute('aria-pressed')==='true'));
  await contrast([['.skillLane h3',['#203d50']],['.skillLane small',['#203d50']],['.skillFoundation strong',['#294e65','#245b80']],['.skillNode strong',['#fffaf1','#e8edf0','#fff3e0']],['.skillNode small',['#fffaf1','#e8edf0','#fff3e0']],['.skillRequirement.unmet',['#f5e4c7']],['.skillRequirement.met',['#dcefe4']]]);
  const graph=await page.evaluate(()=>{const nodes=[...document.querySelectorAll('.skillNode,.skillFoundation')];const rects=nodes.map(n=>({x:n.offsetLeft,y:n.offsetTop,w:n.offsetWidth,h:n.offsetHeight}));let overlaps=0;for(let i=0;i<rects.length;i++)for(let j=i+1;j<rects.length;j++){const a=rects[i],b=rects[j];if(a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y)overlaps++;}return {overlaps,nodes:nodes.length,clipped:[...document.querySelectorAll('.skillNode .upgradeInfo small')].filter(n=>getComputedStyle(n).webkitLineClamp!=='none').length,scrollable:[...document.querySelectorAll('.skillNode .upgradeInfo')].every(n=>getComputedStyle(n).overflowY==='auto')};});
  assert(graph.nodes>15&&graph.overlaps===0&&graph.clipped===0&&graph.scrollable,JSON.stringify(graph));await shot('06-skill-tree');await click('tab-economy');assert(await page.evaluate(()=>document.getElementById('tab-economy').getAttribute('aria-pressed')==='true'));await click('tab-tools');
  await page.evaluate(()=>document.querySelector('[data-upgrade="fastTravel"] button').click());assert(await page.evaluate(()=>window.__martTest.bathroomV7Stats().travel));await key('KeyE');
  await page.evaluate(()=>window.__martTest.teleport(23,-6.6));await key('KeyR');assert.equal(await modal(),'elevator');await contrast([['.elevatorHeading h2',['#203f56','#245b80']],['.elevatorHeading p',['#203f56','#245b80']],['.elevatorFloor:not(.isCurrent) .floorState',['#fffdf8']],['.elevatorFloor.isCurrent .floorState',['#245b80']]]);await within('.elevatorHeading,.elevatorFloor');await shot('07-fast-travel');
  await page.evaluate(()=>document.querySelector('#elevatorlist button:not(:disabled)').click());assert.equal(await modal(),null);
  assert.deepEqual(errors,[]);console.log('PASS actual R2 UI loading, branding, settings/bindings, live HUD, shop tabs and fast-travel interaction; seven screenshots captured');
 }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1;});
