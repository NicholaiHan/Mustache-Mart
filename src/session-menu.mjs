import {MEGA_CELLS} from './mega-layout.mjs';
// Browser-local named shift snapshots and key bindings, with no automatic
// deletion of earlier shifts. The main save remains backward compatible.
export const BINDINGS_KEY='mustacheMartControlsV1';
export const SLOT_PREFIX='mustacheMartShiftV1:';
export const DEFAULT_BINDINGS=Object.freeze({
 KeyW:'KeyW',KeyA:'KeyA',KeyS:'KeyS',KeyD:'KeyD',KeyE:'KeyE',KeyR:'KeyR',KeyL:'KeyL',KeyC:'KeyC',
 KeyX:'KeyX',KeyB:'KeyB',KeyF:'KeyF',KeyU:'KeyU',KeyK:'KeyK',KeyZ:'KeyZ',KeyJ:'KeyJ',KeyG:'KeyG',
 Space:'Space',ShiftLeft:'ShiftLeft',ControlLeft:'ControlLeft',ArrowLeft:'ArrowLeft',ArrowRight:'ArrowRight',ArrowUp:'ArrowUp',ArrowDown:'ArrowDown'
});
export const BINDING_LABELS={KeyW:'Move forward / climb',KeyA:'Move left',KeyS:'Move back / descend',KeyD:'Move right',KeyE:'Interact / stock / repair',KeyR:'Fast Travel',KeyL:'Place / stack ladder',KeyC:'Climb / release ladder',KeyX:'Sell equipment',KeyB:'Build conveyor',KeyF:'Mount / dismount vehicle',KeyU:'Load / unload pallet',KeyK:'Install claw',KeyZ:'Rotate conveyor',KeyJ:'Sorting junction',KeyG:'Ride crab',Space:'Jump / raise platform',ShiftLeft:'Sprint',ControlLeft:'Lower platform',ArrowLeft:'Look left',ArrowRight:'Look right',ArrowUp:'Look up',ArrowDown:'Look down'};
export function readBindings(storage){try{const d=JSON.parse(storage.getItem(BINDINGS_KEY)||'{}'),result={...DEFAULT_BINDINGS},used=new Set();for(const k of Object.keys(result)){const v=d[k];if(typeof v==='string'&&/^(Key[A-Z]|Digit[0-9]|Arrow(Left|Right|Up|Down)|Space|Shift(Left|Right)|Control(Left|Right)|Numpad[0-9])$/.test(v))result[k]=v;}for(const v of Object.values(result)){if(used.has(v))return {...DEFAULT_BINDINGS};used.add(v);}return result;}catch{return {...DEFAULT_BINDINGS};}}
export function bindKey(bindings,action,code){if(!(action in DEFAULT_BINDINGS)||! /^(Key[A-Z]|Digit[0-9]|Arrow(Left|Right|Up|Down)|Space|Shift(Left|Right)|Control(Left|Right)|Numpad[0-9])$/.test(code))return null;const result={...bindings},other=Object.keys(result).find(k=>result[k]===code);if(other&&other!==action)result[other]=result[action];result[action]=code;return result;}
export const canonicalKey=(bindings,code)=>Object.keys(bindings).find(k=>bindings[k]===code)||(code in DEFAULT_BINDINGS?'Unbound':code);
export function listSlots(storage){const result=[];try{for(let i=0;i<storage.length;i++){const key=storage.key(i);if(!key?.startsWith(SLOT_PREFIX))continue;const raw=storage.getItem(key),d=JSON.parse(raw);if(d.version===5&&Array.isArray(d.fill)&&[36000,MEGA_CELLS].includes(d.fill.length)&&!isDeletedShift(storage,raw,key.slice(SLOT_PREFIX.length)))result.push({id:key.slice(SLOT_PREFIX.length),raw,at:d.savedAt||0});}}catch{}return result.sort((a,b)=>b.at-a.at);}
export function writeSlot(storage,id,raw){try{if(!/^[a-zA-Z0-9_-]{1,80}$/.test(id))return false;const d=JSON.parse(raw);if(d.version!==5||![36000,MEGA_CELLS].includes(d.fill?.length))return false;const key=SLOT_PREFIX+id;if(isDeletedShift(storage,raw,id))return false;storage.setItem(key,raw);return storage.getItem(key)===raw;}catch{return false;}}

export const AUDIO_KEY='mustacheMartAudioV1';
export const DEFAULT_AUDIO=Object.freeze({music:65,stock:75,robotMove:45,robotBreak:75});
export function normalizeAudio(value){const out={...DEFAULT_AUDIO};for(const k of Object.keys(out)){const v=value?.[k];if(typeof v==='number'&&Number.isFinite(v))out[k]=Math.round(Math.max(0,Math.min(100,v)));}return out;}
export function readAudio(storage){try{return normalizeAudio(JSON.parse(storage.getItem(AUDIO_KEY)||'{}'));}catch{return {...DEFAULT_AUDIO};}}
export function storeAudio(storage,value){const audio=normalizeAudio(value);try{storage.setItem(AUDIO_KEY,JSON.stringify(audio));}catch{}return audio;}
// Every occupied slot, even an unreadable one, must receive explicit consent.
// Exact prior raw value guards against another tab modifying it mid-dialog.
export function slotStatus(storage,id){try{if(!/^[a-zA-Z0-9_-]{1,80}$/.test(id))return {ok:false};const raw=storage.getItem(SLOT_PREFIX+id);return {ok:true,occupied:raw!==null,raw};}catch{return {ok:false};}}
export function commitSelectedSlot(storage,id,raw,expected,confirmed=false){const slot=slotStatus(storage,id);if(!slot.ok)return 'unavailable';if(slot.raw!==expected)return 'changed';if(slot.occupied&&!confirmed)return 'confirm';try{const data=JSON.parse(raw);data.shiftId=id;return writeSlot(storage,id,JSON.stringify(data))?'saved':'failed';}catch{return 'failed';}}
export function nextPortrait(previous,random=Math.random()){const n=Math.floor(Math.max(0,Math.min(.999999999,random))* (Number.isInteger(previous)&&previous>=0&&previous<15?14:15));return Number.isInteger(previous)&&previous>=0&&previous<15&&n>=previous?n+1:n;}

export const DELETED_SHIFT_KEY='mustacheMartDeletedShiftsV1';
export function shiftIdentity(raw){try{const id=JSON.parse(raw||'{}').shiftId;return typeof id==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(id)?id:null;}catch{return null;}}
function fingerprint(raw){if(typeof raw!=='string'||!raw)return null;let h=2166136261;for(let i=0;i<raw.length;i++)h=Math.imul(h^raw.charCodeAt(i),16777619);return raw.length+':'+(h>>>0).toString(16);}
function deletedRecords(storage){try{return JSON.parse(storage.getItem(DELETED_SHIFT_KEY)||'{"ids":[],"raws":[]}');}catch{return {ids:[],raws:[]};}}
export function isDeletedShift(storage,raw,id=shiftIdentity(raw)){const d=deletedRecords(storage);return !!(id&&d.ids?.includes(id)||raw&&d.raws?.includes(fingerprint(raw)));}
export function deleteShift(storage,{id,raw,expectedSlot,keys=[],archiveKey,extraRaw=null}){
 if(!/^[a-zA-Z0-9_-]{1,80}$/.test(id||''))return 'invalid';
 try{
  const slot=SLOT_PREFIX+id;if(storage.getItem(slot)!==expectedSlot)return 'changed';
  const match=v=>!!v&&(shiftIdentity(v)===id||v===raw||!!extraRaw&&v===extraRaw);
  const old=deletedRecords(storage),ids=[...new Set([...(old.ids||[]),id])],raws=[...new Set([...(old.raws||[]),...[raw,extraRaw].filter(Boolean).map(fingerprint)])];
  // A small persistent tombstone prevents another open tab from recreating a deleted file.
  storage.setItem(DELETED_SHIFT_KEY,JSON.stringify({ids,raws}));
  if(!isDeletedShift(storage,raw,id))return 'failed';
  storage.removeItem(slot);
  for(const key of keys){const v=storage.getItem(key);if(match(v))storage.removeItem(key);}
  if(archiveKey){const a=JSON.parse(storage.getItem(archiveKey)||'[]');if(Array.isArray(a)){const keep=a.filter(x=>!match(x?.data));if(keep.length!==a.length)storage.setItem(archiveKey,JSON.stringify(keep));}}
  return storage.getItem(slot)===null?'deleted':'failed';
 }catch{return 'failed';}
}
