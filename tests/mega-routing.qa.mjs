import assert from 'node:assert/strict';
import * as R from '../src/rules.mjs';
import {convertLegacySave} from '../src/mega-import.mjs';
export function fixture(i=0){
 const f=i%15,a=i%9,version=i%2?3:4,rows=fn=>Array.from({length:15},(_,ff)=>Array.from({length:10},(_,aa)=>fn(ff,aa)));
 const x=Math.round((8+a*10)/2.65)*2.65;
 return {version,fill:Array(15*10*2*30*(version===3?3:4)).fill(0),floor:f,money:50000,pending:0,levels:{itemClaw:1},
 belts:rows((ff,aa)=>ff===f&&[a,a+1].includes(aa)?3:0),
 beltItems:rows((ff,aa)=>ff===f&&aa===a?[1,0,0]:[0,0,0]),
 beltReceipts:rows((ff,aa)=>ff===f&&[a,a+1].includes(aa)?[12,13,14]:[]),
 beltDirection:rows((ff,aa)=>ff===f&&aa===a?[0,1,0]:[0,0,0]),
 freeBelts:[{id:1,floor:f,x,z:26.5,dir:0,items:1,paid:19},{id:2,floor:f,x,z:23.85,dir:0,items:0,paid:20}],
 claws:[{id:1,floor:f,aisle:a,bay:29,x:8+a*10+2.1,z:89.85,paid:450}],crab:{}};
}
export function runRoutingQA(){
 for(let i=0;i<30;i++){
  const data=fixture(i),raw=JSON.stringify(data),s=R.loadState(convertLegacySave(raw));
  assert.equal(s.freeBelts.length,8);
  const get=(state,id)=>state.freeBelts.find(o=>o.id===id);
  const b=get(s,3),b2=get(s,4),dest=get(s,7);
  assert.equal(b.routeTo,b2.id);assert.equal(b2.routeTo,dest.id);assert(R.isTransferBridge(b2,dest));
  assert.equal(R.nextFreeBelt(s,get(s,1))?.id,2);assert.equal(get(s,2).routeTo,0);
  assert.equal(s.claws.length,1);assert.equal(s.claws[0].freeBeltId,3);
  if(i%9===0){assert(s.claws[0].warehouseFeed);assert.equal(R.nearestClawSource(s,s.claws[0])?.type,'dock');}
  const stock=state=>state.freeBelts.reduce((n,o)=>n+o.items,0);
  assert.equal(stock(s),2);s.claws=[];
  R.advanceBelts(s,R.BELT_MOVE_SECONDS+.001);assert.equal(b.items,0);assert.equal(b2.items,1);assert.equal(dest.items,0);
  R.advanceBelts(s,R.BELT_MOVE_SECONDS*2);assert.equal(b2.items,1);assert.equal(dest.items,0);
  const t=R.loadState(R.serialize(s));assert(get(t,4).routeProgress>0);
  let transfer=0;R.advanceBelts(t,R.BELT_MOVE_SECONDS*200,e=>{if(e.bridge)transfer++;});
  assert.equal(transfer,1);assert.equal(stock(t),2);assert.equal(get(t,8).items,1);
  R.sellFreeBelt(t,7);assert.equal(get(t,4).routeTo,0);
  R.turnFreeBelt(t,4);assert.equal(get(t,4).routeTo,undefined);
  assert.equal(JSON.stringify(data),raw);
  console.log('PASS conveyor routing scenario '+(i+1)+'/30');
 }
}
if(process.argv[1]?.endsWith('mega-routing.qa.mjs'))runRoutingQA();
