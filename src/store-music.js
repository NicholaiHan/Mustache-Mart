// Original, quiet instrumental supermarket loop. Web Audio unlocks only on a
// genuine player gesture; no downloads, streaming services or licensed tracks.
export function createStoreMusic(){
 let ctx=null,bus=null,timer=null,next=0,bar=0;
 const chords=[[48,55,59,64],[45,52,55,60],[41,48,52,57],[43,50,57,60],[40,47,55,59],[45,52,59,64],[41,48,55,60],[43,50,57,62]];
 const beat=60/76;
 const hz=m=>440*Math.pow(2,(m-69)/12);
 function note(m,t,d,vol,kind){
  const o=ctx.createOscillator(),g=ctx.createGain();o.type=kind;o.frequency.value=hz(m);
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.055);g.gain.exponentialRampToValueAtTime(.0001,t+d);
  o.connect(g).connect(bus);o.start(t);o.stop(t+d+.02);
 }
 function schedule(){
  if(!ctx||ctx.state!=='running')return;
  if(next<ctx.currentTime)next=ctx.currentTime+.1;
  while(next<ctx.currentTime+1.1){
   const c=chords[bar%chords.length],t=next;
   for(const [i,n] of c.entries())note(n+12,t+i*.027,beat*3.6,.013,'sine');
   note(c[0]-12,t,beat*1.7,.027,'sine');note(c[1]-12,t+beat*2,beat*1.7,.018,'sine');
   const pattern=[2,3,1,3,2,1];for(let i=0;i<6;i++)note(c[pattern[i]]+24,t+(i*.5+.4)*beat,beat*.95,.012,'triangle');
   next+=beat*4;bar++;
  }
 }
 return {start(){try{
  if(!ctx){const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;ctx=new Audio();bus=ctx.createGain();bus.gain.value=.65;bus.connect(ctx.destination);next=ctx.currentTime+.1;timer=setInterval(schedule,280);}
  ctx.resume().then(schedule).catch(()=>{});
 }catch{}},stop(){if(timer)clearInterval(timer);timer=null;if(ctx)ctx.close().catch(()=>{});ctx=null;bus=null;bar=0;},pause(){ctx?.suspend().catch(()=>{});}};
}
