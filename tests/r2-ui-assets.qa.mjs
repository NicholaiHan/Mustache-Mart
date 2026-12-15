import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),html=readFileSync(new URL('../index.html',import.meta.url),'utf8'),css=readFileSync(new URL('../src/mm-r2-ui.css',import.meta.url),'utf8');
assert(html.includes('<link rel="stylesheet" href="./src/mm-r2-ui.css">'));
assert(html.indexOf('mm-r2-ui.css')>html.indexOf('</style>'));
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(x=>x[1]);assert.equal(new Set(ids).size,ids.length,'duplicate UI IDs');
for(const id of ['money','pending','carry','robots','floorStat','progressText','progress-bar','shop','shopMoney','shopitems','tab-tools','tab-skills','tab-economy','elevator','elevatorlist','play','resumeShift','savedGames','settings','pauseSave','savePicker','overwritePanel','saveImportFile','bindingList','audioSettings','graffitiCanvas','toast'])assert(ids.includes(id),id);
for(const token of ['--r2-blue','--r2-gold','--r2-cyan','#stats .hudIcon','#shopTabs button.selected','#elevatorlist .elevatorFloor.isCurrent','@media(max-width:700px)','prefers-reduced-motion'])assert(css.includes(token),token);
assert(!css.includes('--r2-purple')&&!css.includes('--r2-lilac'));
assert(html.includes('r2MikeAvatar')&&html.includes('r2LogoEmblem'));
assert(html.includes('role="status" aria-live="polite"'));
const server=require('../server.cjs').createServer();await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
try{const response=await fetch('http://127.0.0.1:'+server.address().port+'/src/mm-r2-ui.css');assert.equal(response.status,200);assert.match(response.headers.get('content-type'),/text\/css/);assert.equal(await response.text(),css);}finally{await new Promise(resolve=>server.close(resolve));}
console.log('PASS R2 UI stylesheet routing, unique control IDs, branded avatar, responsive states and live status');
