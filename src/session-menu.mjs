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
export function listSlots(storage){const result=[];try{for(let i=0;i<storage.length;i++){const key=storage.key(i);if(!key?.startsWith(SLOT_PREFIX))continue;const raw=storage.getItem(key),d=JSON.parse(raw);if(d.version===5&&Array.isArray(d.fill)&&d.fill.length===36000)result.push({id:key.slice(SLOT_PREFIX.length),raw,at:d.savedAt||0});}}catch{}return result.sort((a,b)=>b.at-a.at);}
export function writeSlot(storage,id,raw){try{if(!/^[a-zA-Z0-9_-]{1,80}$/.test(id))return false;const d=JSON.parse(raw);if(d.version!==5||d.fill?.length!==36000)return false;const key=SLOT_PREFIX+id;storage.setItem(key,raw);return storage.getItem(key)===raw;}catch{return false;}}
