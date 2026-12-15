// Original deterministic ambient store loop and independent local sound effects.
// No percussion, random notes, tempo changes or timer-driven music scheduling.
export function makeAmbientLoop(sampleRate=24000){
 const seconds=16, length=seconds*sampleRate;
 const out=new Float32Array(length);
 const tau=Math.PI*2, hz=m=>440*2**((m-69)/12), smooth=x=>.5-.5*Math.cos(Math.PI*Math.max(0,Math.min(1,x)));
 // Four gentle major/minor seventh/add-nine voicings, one every four seconds.
 // Identical timing and instrumentation on each pass, with overlapping soft tails.
 const chords=[[48,55,59,64],[45,52,55,60],[41,48,52,57],[48,55,62,64]];
 function note(m,start,duration,amp,attack,release,harmonic){
  const f=hz(m),first=Math.round(start*sampleRate),n=Math.round(duration*sampleRate),w=tau*f/sampleRate;
  for(let i=0;i<n;i++){
   const t=i/sampleRate,env=smooth(t/attack)*smooth((duration-t)/release);
   const wave=Math.sin(w*i)+harmonic*Math.sin(2*w*i)+harmonic*.18*Math.sin(3*w*i);
   const index=((first+i)%length+length)%length;
   out[index]+=amp*env*wave;
  }
 }
 for(let bar=0;bar<4;bar++){
  const t=bar*4, chord=chords[bar];
  // Soft sustained pad; the release of the last chord wraps into the first.
  for(let i=0;i<4;i++)note(chord[i],t-.6,5.2,i===0?.027:.013,1.4,1.4,.07);
  // A low, muted electric-key pulse, exactly the same rhythm in every bar.
  note(chord[2],t+.5,2.4,.019,.19,1.65,.10);
  note(chord[3],t+2.5,2.4,.016,.19,1.65,.10);
 }
 let peak=0;for(const v of out)peak=Math.max(peak,Math.abs(v));
 if(peak>.14){const scale=.14/peak;for(let i=0;i<out.length;i++)out[i]*=scale;}
 return out;
}

export function createStoreMusic(initial={}){
 let ctx=null,buses={},loopSource=null,noise=null,moveAt=0,stockAt=0,breakAt=0;
 let levels={music:65,stock:75,robotMove:45,robotBreak:75,...initial};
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
 function setVolumes(value){levels={...levels,...value};if(ctx)for(const k of Object.keys(buses))buses[k].gain.setTargetAtTime(Math.max(0,Math.min(1,(Number(levels[k])||0)/100)),ctx.currentTime,.04);}
 function ready(){return ctx&&ctx.state==='running';}
 return {setVolumes,start(){try{
  if(!ctx){const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;ctx=new Audio();
   const master=ctx.createDynamicsCompressor();master.connect(ctx.destination);
   for(const k of ['music','stock','robotMove','robotBreak']){buses[k]=ctx.createGain();buses[k].connect(master);}
   noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);const a=noise.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;setVolumes(levels);
   const samples=makeAmbientLoop(24000),buffer=ctx.createBuffer(1,samples.length,24000);buffer.getChannelData(0).set(samples);
   loopSource=ctx.createBufferSource();loopSource.buffer=buffer;loopSource.loop=true;loopSource.loopStart=0;loopSource.loopEnd=buffer.duration;
   const fade=ctx.createGain();const t=ctx.currentTime+.03;fade.gain.setValueAtTime(0,t);fade.gain.linearRampToValueAtTime(1,t+.65);
   loopSource.connect(fade).connect(buses.music);loopSource.start(t);}
  ctx.resume().catch(()=>{});
 }catch{}},
 stock(strength=1){if(!ready()||ctx.currentTime-stockAt<.065)return;const t=ctx.currentTime+.008;stockAt=t;brush(t,.12,.065*strength,'stock',720);tone(190,t,.105,.075*strength,'stock','sine',74,.005);},
 robotMove(strength){if(!ready()||strength<=0||ctx.currentTime-moveAt<.17)return;const t=ctx.currentTime+.008;moveAt=t;brush(t,.22,.035*strength,'robotMove',320);tone(97,t,.20,.019*strength,'robotMove','triangle',82,.035);},
 robotBreak(strength=1){if(!ready()||ctx.currentTime-breakAt<.20)return;const t=ctx.currentTime+.008;breakAt=t;tone(740,t,.18,.055*strength,'robotBreak','triangle',330,.01);tone(330,t+.19,.28,.060*strength,'robotBreak','square',82,.01);brush(t+.13,.30,.08*strength,'robotBreak',1050);},
 stop(){if(loopSource){try{loopSource.stop();}catch{}loopSource.disconnect();}loopSource=null;if(ctx)ctx.close().catch(()=>{});ctx=null;buses={};noise=null;moveAt=stockAt=breakAt=0;},pause(){ctx?.suspend().catch(()=>{});}};
}
