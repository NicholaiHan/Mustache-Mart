import assert from 'node:assert/strict';
import {makeAmbientLoop,createStoreMusic} from '../src/store-music.js';
const a=makeAmbientLoop(),b=makeAmbientLoop();assert.equal(a.length,384000);assert.deepEqual(a,b);
let peak=0,sum=0,delta=0;
for(let i=0;i<a.length;i++){assert(Number.isFinite(a[i]));peak=Math.max(peak,Math.abs(a[i]));sum+=a[i]**2;delta=Math.max(delta,Math.abs(a[i]-a[(i+1)%a.length]));}
assert(peak>.025&&peak<=.141);assert(Math.abs(a[0]-a.at(-1))<.015);assert(delta<.03);
assert(Math.sqrt(sum/a.length)<.07);
const contexts=[];
class Audio{
 constructor(){this.state='suspended';this.currentTime=1;this.sampleRate=24000;this.destination={};this.sources=[];this.gains=[];contexts.push(this);}
 createGain(){const g={gain:{value:1,setValueAtTime(v){this.value=v},linearRampToValueAtTime(v){this.value=v},setTargetAtTime(v){this.value=v},exponentialRampToValueAtTime(v){this.value=v}},connect(n){this.target=n;return n}};this.gains.push(g);return g;}
 createDynamicsCompressor(){return {connect(){}};}
 createBuffer(c,n,s){const a=new Float32Array(n);return {duration:n/s,getChannelData(){return a}};}
 createBufferSource(){const o={starts:0,stops:0,connect(n){this.target=n;return n},start(){this.starts++},stop(){this.stops++},disconnect(){this.disconnected=true}};this.sources.push(o);return o;}
 createOscillator(){return {frequency:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(n){return n},start(){},stop(){}}}
 createBiquadFilter(){return {frequency:{},Q:{},connect(n){return n}}}
 resume(){this.state='running';return Promise.resolve();}
 suspend(){this.state='suspended';return Promise.resolve();}
 close(){this.state='closed';return Promise.resolve();}
}
globalThis.window={AudioContext:Audio};
for(let i=0;i<30;i++){
 const music=createStoreMusic({music:65,stock:75,robotMove:45,robotBreak:75});
 music.start();const ctx=contexts.at(-1),source=ctx.sources[0];
 assert(source.loop&&source.loopStart===0&&source.loopEnd===16);assert.equal(source.starts,1);
 assert.deepEqual(source.buffer.getChannelData(0),a);
 music.start();music.pause();assert.equal(ctx.state,'suspended');music.start();assert.equal(ctx.sources.length,1);assert.equal(source.starts,1);
 music.setVolumes({music:0,stock:22,robotMove:61,robotBreak:100});
 assert.deepEqual(ctx.gains.slice(0,4).map(g=>g.gain.value),[0,.22,.61,1]);
 music.stock();music.robotMove(1);music.robotBreak();assert.equal(ctx.sources.filter(s=>s.loop).length,1);
 music.stop();assert.equal(ctx.state,'closed');assert.equal(source.stops,1);assert(source.disconnected);
 console.log('PASS ambient audio lifecycle '+(i+1)+'/30');
}
console.log('PASS deterministic seamless sample buffer, quiet amplitude, independent volume buses, sound effects, 30 pause/resume/stop cycles');
