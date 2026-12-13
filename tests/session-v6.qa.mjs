import assert from 'node:assert/strict';
import {newState,serialize} from '../src/rules.mjs';
import {AUDIO_KEY,DEFAULT_AUDIO,readAudio,storeAudio,normalizeAudio,SLOT_PREFIX,slotStatus,commitSelectedSlot,listSlots,nextPortrait} from '../src/session-menu.mjs';
function memory(){const m=new Map();return {get length(){return m.size},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v))};}
for(let i=0;i<30;i++){
 const st=memory(),a='file-'+i,b='new-'+i;const state=newState();state.money=12345+i;
 const raw=serialize(state);assert.equal(commitSelectedSlot(st,a,raw,null,false),'saved');
 const before=slotStatus(st,a).raw;assert(before);assert.equal(JSON.parse(before).shiftId,a);
 const newer=newState();newer.money=99999+i;const replacement=serialize(newer);
 assert.equal(commitSelectedSlot(st,a,replacement,before,false),'confirm');assert.equal(slotStatus(st,a).raw,before);
 assert.equal(commitSelectedSlot(st,b,replacement,null,false),'saved');assert.equal(listSlots(st).length,2);assert.equal(slotStatus(st,a).raw,before);
 assert.equal(commitSelectedSlot(st,a,replacement,'wrong expected',true),'changed');assert.equal(slotStatus(st,a).raw,before);
 assert.equal(commitSelectedSlot(st,a,replacement,before,true),'saved');assert.equal(JSON.parse(slotStatus(st,a).raw).money,99999+i);assert.equal(JSON.parse(slotStatus(st,a).raw).shiftId,a);
 st.setItem(SLOT_PREFIX+'damaged','unreadable');assert(slotStatus(st,'damaged').occupied);assert.equal(commitSelectedSlot(st,'damaged',raw,'unreadable',false),'confirm');assert.equal(slotStatus(st,'damaged').raw,'unreadable');
 assert.equal(commitSelectedSlot(st,'bad key',raw,null,true),'unavailable');assert.equal(commitSelectedSlot(st,'broken','invalid',null,false),'failed');
 assert.deepEqual(readAudio(st),DEFAULT_AUDIO);const levels=storeAudio(st,{music:i,stock:100+i,robotMove:-i-1,robotBreak:35+i});assert.deepEqual(levels,{music:i,stock:100,robotMove:0,robotBreak:35+i});assert.deepEqual(readAudio(st),levels);
 st.setItem(AUDIO_KEY,'broken');assert.deepEqual(readAudio(st),DEFAULT_AUDIO);assert.equal(normalizeAudio({music:NaN}).music,65);
 const first=nextPortrait(-1,i/30),next=nextPortrait(first,i/30);assert(first>=0&&first<15&&next>=0&&next<15&&first!==next);
 console.log('PASS V6 save/audio/portrait scenario '+(i+1)+'/30');
}
const all=new Set(Array.from({length:15},(_,i)=>nextPortrait(-1,(i+.5)/15)));assert.equal(all.size,15);
