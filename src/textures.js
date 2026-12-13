import * as THREE from 'three';
// Deterministic procedural game textures: no external assets, networks or downloads.
// Every texture is reused by instanced materials and released on world rebuild.
function canvas(w=512,h=512){const c=document.createElement('canvas');c.width=w;c.height=h;return [c,c.getContext('2d')];}
function noise(ctx,w,h,amount,seed=1){
 let v=seed>>>0;
 for(let i=0;i<amount;i++){
  v=(Math.imul(v,1664525)+1013904223)>>>0;const x=v%w;
  v=(Math.imul(v,1664525)+1013904223)>>>0;const y=v%h;
  v=(Math.imul(v,1664525)+1013904223)>>>0;
  ctx.fillStyle=(v&1)?'rgba(255,255,255,.08)':'rgba(11,31,30,.065)';
  ctx.fillRect(x,y,1+v%3,1+((v>>>3)%3));
 }
}
function texture(c,repeatX=1,repeatY=1){
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
 t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(repeatX,repeatY);
 t.anisotropy=4;return t;
}
export function polishedTileTexture(){
 const [c,ctx]=canvas();
 ctx.fillStyle='#a7afb5';ctx.fillRect(0,0,512,512);
 for(let y=0;y<4;y++)for(let x=0;x<4;x++){
  const k=(x*5+y*3)%4;
  ctx.fillStyle=['#d9dfe1','#e0e4e6','#d5dbde','#e5e8e9'][k];
  ctx.fillRect(x*128+2,y*128+2,124,124);
  const glaze=ctx.createLinearGradient(x*128,y*128,(x+1)*128,(y+1)*128);
  glaze.addColorStop(0,'rgba(255,255,255,.11)');glaze.addColorStop(.55,'rgba(255,255,255,0)');glaze.addColorStop(1,'rgba(50,48,43,.055)');
  ctx.fillStyle=glaze;ctx.fillRect(x*128+2,y*128+2,124,124);
  ctx.fillStyle='rgba(255,255,255,.15)';
  ctx.fillRect(x*128+8,y*128+9,113,2);
 }
 noise(ctx,512,512,2000,14);
 return texture(c,16,16);
}
export function brushedMetalTexture(){
 const [c,ctx]=canvas(256,256);ctx.fillStyle='#e2e4e6';ctx.fillRect(0,0,256,256);
 let seed=31;for(let x=0;x<256;x++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const k=seed>>>28;ctx.fillStyle=k%2?'rgba(255,255,255,'+(.025+k*.004)+')':'rgba(47,58,66,'+(.014+k*.003)+')';ctx.fillRect(x,0,1,256);}
 return texture(c);
}
export function matteWallTexture(){
 const [c,ctx]=canvas();
 ctx.fillStyle='#e8e6e1';ctx.fillRect(0,0,512,512);
 const cloud=ctx.createRadialGradient(190,200,15,250,250,350);cloud.addColorStop(0,'rgba(255,255,255,.18)');cloud.addColorStop(1,'rgba(114,116,120,.08)');ctx.fillStyle=cloud;ctx.fillRect(0,0,512,512);
 ctx.fillStyle='rgba(70,77,84,.10)';ctx.fillRect(0,0,2,512);ctx.fillRect(0,0,512,2);
 ctx.fillStyle='rgba(255,255,255,.26)';ctx.fillRect(2,2,1,510);
 noise(ctx,512,512,3500,71);
 return texture(c,9,1.2);
}
const defs=[
 {name:'TOMATO SOUP',sub:'SLOW SIMMERED',bg:'#ad4638',side:'#752c23',accent:'#e9ad62',kind:'soup',amount:'400 g'},
 {name:'SPRING WATER',sub:'NATURAL MINERAL WATER',bg:'#b3d9e1',side:'#397e99',accent:'#ebf9ff',kind:'water',amount:'500 mL'},
 {name:'RED WINE',sub:'VINTAGE TABLE RED',bg:'#39493a',side:'#27342a',accent:'#a46a66',kind:'wine',amount:'750 mL'},
 {name:'HONEY OATS',sub:'CRUNCHY WHOLE GRAIN',bg:'#d49b3a',side:'#8d531f',accent:'#f3d394',kind:'cereal',amount:'450 g'},
 {name:'CITRUS SODA',sub:'SPARKLING LEMON LIME',bg:'#578949',side:'#295f43',accent:'#e3e684',kind:'soda',amount:'330 mL'}
];
export function productTexture(type){
 const d=defs[type%defs.length],[c,ctx]=canvas(512,512);
 const surface=ctx.createLinearGradient(0,0,512,0);surface.addColorStop(0,d.side);surface.addColorStop(.28,d.bg);surface.addColorStop(.78,d.bg);surface.addColorStop(1,d.side);
 ctx.fillStyle=surface;ctx.fillRect(0,0,512,512);
 const top=type===1?151:type===2?140:36, bottom=type===1?340:type===2?396:477;
 ctx.fillStyle=type===1?'#f3fbfc':'#f5e9d2';ctx.fillRect(0,top,512,bottom-top);
 ctx.fillStyle=d.side;ctx.fillRect(0,top,512,9);ctx.fillRect(0,bottom-7,512,7);
 // Authored fictional packaging artwork: no downloaded logos or real brands.
 ctx.save();ctx.translate(210,(top+bottom)/2);
 const med=Math.min(62,(bottom-top)*.20);
 ctx.fillStyle=d.accent;ctx.beginPath();ctx.arc(0,0,med,0,Math.PI*2);ctx.fill();
 if(d.kind==='water'){ctx.fillStyle='#4c8ea9';ctx.beginPath();ctx.moveTo(-med*.8,med*.55);ctx.lineTo(-med*.2,-med*.7);ctx.lineTo(med*.2,-med*.16);ctx.lineTo(med*.55,-med*.62);ctx.lineTo(med*.9,med*.55);ctx.closePath();ctx.fill();}
 else if(d.kind==='soup'||d.kind==='soda'){
  ctx.fillStyle=d.kind==='soup'?'#b82f29':'#b7c34b';ctx.beginPath();ctx.arc(0,0,med*.73,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#fff3c3';ctx.lineWidth=3;for(let i=0;i<6;i++){ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(Math.cos(i*Math.PI/3)*med*.66,Math.sin(i*Math.PI/3)*med*.66);if(d.kind==='soda')ctx.stroke();}
  ctx.fillStyle='#52764b';ctx.fillRect(-med*.13,-med*.84,med*.26,med*.19);
 }else if(d.kind==='cereal'){ctx.fillStyle='#b3823e';for(let i=0;i<9;i++){ctx.beginPath();ctx.ellipse(Math.cos(i*2.4)*med*.53,Math.sin(i*2.4)*med*.56,med*.16,med*.27,i*.5,0,Math.PI*2);ctx.fill();}}
 else{ctx.fillStyle='#6f3d52';for(let i=0;i<7;i++){ctx.beginPath();ctx.arc(Math.cos(i*2.2)*med*.40,Math.sin(i*2.2)*med*.40,med*.24,0,Math.PI*2);ctx.fill();}}
 ctx.restore();
 ctx.fillStyle=d.side;ctx.textAlign='center';ctx.font='800 21px sans-serif';ctx.fillText('MUSTACHE MART',210,top+34,290);
 ctx.font='900 36px sans-serif';ctx.fillText(d.name,210,top+72,330);
 ctx.font='600 15px sans-serif';ctx.fillText(d.sub,210,bottom-36,320);
 ctx.font='600 15px sans-serif';ctx.fillText(d.amount,210,bottom-16);
 // A separate information and barcode panel makes the package read as printed retail stock.
 ctx.fillStyle='#fffef5';ctx.fillRect(383,top+20,120,bottom-top-40);
 ctx.textAlign='left';ctx.fillStyle='#263239';ctx.font='bold 12px sans-serif';ctx.fillText('PRODUCT INFO',389,top+34,108);
 for(let j=0;j<6;j++){ctx.fillRect(390,top+44+j*11,100-(j%3)*17,2);}
 for(let j=0;j<22;j++)ctx.fillRect(390+j*4,bottom-58,1+(j*7)%3,26);
 noise(ctx,512,512,1100,37+type);
 const map=texture(c);if(type!==3)map.offset.x=210/512;return map;
}
export function cartonTexture(){
 const [c,ctx]=canvas(512,512);
 ctx.fillStyle='#c3ac88';ctx.fillRect(0,0,512,512);
 noise(ctx,512,512,6000,314);
 ctx.fillStyle='#a58d69';ctx.fillRect(0,25,512,35);ctx.fillRect(0,455,512,33);
 ctx.fillStyle='#47504a';ctx.textAlign='center';
 ctx.font='900 56px system-ui';ctx.fillText('MUSTACHE',256,215);
 ctx.font='800 63px system-ui';ctx.fillText('MART',256,288);
 ctx.font='600 23px system-ui';ctx.fillText('WAREHOUSE  /  HANDLE WITH CARE',256,339);
 return texture(c);
}
