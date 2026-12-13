// Original procedural supermarket lounge music and local sound effects.
// Four separate gain buses. Gentle syncopation, changing phrases, brush-like
// percussion and soft electric-piano harmonics rather than a repeated arp.
export function createStoreMusic(initial={}){
 let ctx=null,buses={},timer=null,next=0,bar=0,noise=null,moveAt=0,stockAt=0,breakAt=0;
 let levels={music:65,stock:75,robotMove:45,robotBreak:75,...initial};
 const changes=[[48,55,59,64,67],[45,52,55,60,64],[41,48,52,57,60],[43,50,57,60,65],[40,47,55,59,62],[45,52,59,64,67],[41,48,55,60,64],[43,50,57,62,65],[48,55,59,64,69],[46,53,57,60,65],[41,48,52,57,65],[43,50,55,59,64],[45,52,55,60,69],[38,45,53,57,60],[43,50,53,59,64],[48,55,59,62,64]];
 const melodies=[[2,4,3,1],[4,3,2],[1,3,4,2,3],[3,2,0],[2,3,4],[4,2,1,2],[1,2,3,4],[3,1]];
 const hz=m=>440*2**((m-69)/12);
 function tone(f,t,d,vol,bus='music',kind='sine',end=f,attack=.035){
  if(!ctx||!buses[bus]||vol<=0)return;
  const o=ctx.createOscillator(),g=ctx.createGain();o.type=kind;o.frequency.setValueAtTime(Math.max(20,f),t);if(end!==f)o.frequency.exponentialRampToValueAtTime(Math.max(20,end),t+d);
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,vol),t+Math.min(attack,d*.4));g.gain.exponentialRampToValueAtTime(.0001,t+d);
  o.connect(g).connect(buses[bus]);o.start(t);o.stop(t+d+.015);
 }
 function brush(t,d,vol,bus='music',freq=2200){
  if(!ctx||!noise||vol<=0)return;const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),g=ctx.createGain();
  source.buffer=noise;filter.type='bandpass';filter.frequency.value=freq;filter.Q.value=.7;
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,vol),t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+d);
  source.connect(filter).connect(g).connect(buses[bus]);source.start(t,Math.random()*.4);source.stop(t+d+.01);
 }
 function piano(m,t,d,vol){tone(hz(m),t,d,vol,'music','sine',hz(m),.016);tone(hz(m)*2,t,d*.48,vol*.20,'music','triangle',hz(m)*2,.009);}
 function schedule(){
  if(!ctx||ctx.state!=='running')return;if(next<ctx.currentTime)next=ctx.currentTime+.08;
  while(next<ctx.currentTime+1.2){
   const c=changes[bar%changes.length],t=next,beat=60/(74+2*Math.sin(bar/8)),phrase=Math.floor(bar/4),swing=.09;
   const comp=bar%3===0?[0,2.45]:bar%3===1?[.5,2.75]:[0,1.8,3.3];
   for(const p of comp)for(let i=1;i<c.length;i++)piano(c[i]+12,t+(p+i*.026)*beat,beat*(p===0?1.9:1.1),(.012+Math.random()*.004)/(comp.length===3?1.2:1));
   tone(hz(c[0]-12),t,beat*1.6,.036);tone(hz(c[1]-12),t+beat*2,beat*1.25,.025);
   if(bar%4===3)tone(hz(c[0]-10),t+beat*3.4,beat*.45,.012);
   const melody=melodies[(bar+phrase*3)%melodies.length],start=bar%4===0?.6:.25;
   if(bar%8!==7)for(let i=0;i<melody.length;i++){const at=start+i*.68+(i%2?swing:0);if(at<3.85)piano(c[melody[i]]+24,t+at*beat+(Math.random()-.5)*.022,beat*(i===melody.length-1?1.05:.7),.016+Math.random()*.009);}
   for(let i=0;i<4;i++){brush(t+(i+.49+(i%2?swing:0))*beat,.095,.012, 'music',3400);if(i%2)brush(t+i*beat,.17,.022,'music',1350);}
   tone(62,t,.12,.018,'music','sine',40,.006);next+=beat*4;bar++;
  }
 }
 function setVolumes(value){levels={...levels,...value};if(ctx)for(const k of Object.keys(buses))buses[k].gain.setTargetAtTime(Math.max(0,Math.min(1,(Number(levels[k])||0)/100)),ctx.currentTime,.04);}
 function ready(){return ctx&&ctx.state==='running';}
 return {setVolumes,start(){try{
  if(!ctx){const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;ctx=new Audio();
   const master=ctx.createDynamicsCompressor();master.connect(ctx.destination);
   for(const k of ['music','stock','robotMove','robotBreak']){buses[k]=ctx.createGain();buses[k].connect(master);}
   noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);const a=noise.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;setVolumes(levels);next=ctx.currentTime+.1;timer=setInterval(schedule,220);}
  ctx.resume().then(schedule).catch(()=>{});
 }catch{}},
 stock(strength=1){if(!ready()||ctx.currentTime-stockAt<.065)return;const t=ctx.currentTime+.008;stockAt=t;brush(t,.12,.065*strength,'stock',720);tone(190,t,.105,.075*strength,'stock','sine',74,.005);},
 robotMove(strength){if(!ready()||strength<=0||ctx.currentTime-moveAt<.17)return;const t=ctx.currentTime+.008;moveAt=t;brush(t,.22,.035*strength,'robotMove',320);tone(97,t,.20,.019*strength,'robotMove','triangle',82,.035);},
 robotBreak(strength=1){if(!ready()||ctx.currentTime-breakAt<.20)return;const t=ctx.currentTime+.008;breakAt=t;tone(740,t,.18,.055*strength,'robotBreak','triangle',330,.01);tone(330,t+.19,.28,.060*strength,'robotBreak','square',82,.01);brush(t+.13,.30,.08*strength,'robotBreak',1050);},
 stop(){if(timer)clearInterval(timer);timer=null;if(ctx)ctx.close().catch(()=>{});ctx=null;buses={};noise=null;bar=0;moveAt=stockAt=breakAt=0;},pause(){ctx?.suspend().catch(()=>{});}};
}
