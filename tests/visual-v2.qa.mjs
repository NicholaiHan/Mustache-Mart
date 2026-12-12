import assert from 'node:assert/strict';
import * as R from '../src/rules.mjs';
import {convertLegacySave} from '../src/mega-import.mjs';
import {fixture} from './mega-routing.qa.mjs';
for(let i=0;i<30;i++){
 const state=R.newState(),x=2.65*(4+i),z=2.65*(10+i);state.money=100000;
 const b=R.placeFreeBelt(state,0,x,z,0),n=R.placeFreeBelt(state,0,x,z-2.65,0),e=R.placeFreeBelt(state,0,x+2.65,z,1);
 assert(b&&n&&e);assert.equal(R.toggleFreeBeltJunction(state,b.id),true);
 b.items=3;R.advanceBelts(state,R.BELT_MOVE_SECONDS*3+.001);
 assert.equal(b.items,0);assert.equal(n.items,2);assert.equal(e.items,1);
 const restored=R.loadState(R.serialize(state)),get=id=>restored.freeBelts.find(o=>o.id===id);
 const rb=get(b.id),rn=get(n.id),re=get(e.id);
 assert(rb.junctionMode);assert.equal(rb.junctionCursor,1);
 rb.items=1;rn.items=3;R.advanceBelts(restored,R.BELT_MOVE_SECONDS+.001);
 assert.equal(rb.items,0);assert.equal(re.items,2);assert.equal(rn.items,3);
 rn.items=3;re.items=3;rb.items=1;R.advanceBelts(restored,R.BELT_MOVE_SECONDS*3);
 assert.equal(rb.items,1);assert.equal(rn.items,3);assert.equal(re.items,3);
 assert.equal(R.toggleFreeBeltJunction(restored,rb.id),false);
 const raw=JSON.stringify(fixture(i)),old=R.loadState(convertLegacySave(raw));
 assert.equal(old.freeBelts.length,8);const bridge=old.freeBelts.find(p=>R.isTransferBridge(p,R.nextFreeBelt(old,p)));
 assert(bridge);assert.equal(R.toggleFreeBeltJunction(old,bridge.id),null);
 console.log('PASS visual-v2 routing scenario '+(i+1)+'/30');
}
