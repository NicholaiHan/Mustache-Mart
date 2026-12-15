import * as THREE from 'three';
import {PRODUCT_ASSETS} from './mm-product-assets.mjs';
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
 ctx.fillStyle='#8c9a99';ctx.fillRect(0,0,512,512);
 for(let y=0;y<4;y++)for(let x=0;x<4;x++){
  const k=(x*5+y*3)%4;
  ctx.fillStyle=['#d6dedb','#e1e7e1','#d9e1df','#e5e9e2'][k];
  ctx.fillRect(x*128+2,y*128+2,124,124);
  const glaze=ctx.createLinearGradient(x*128,y*128,(x+1)*128,(y+1)*128);
  glaze.addColorStop(0,'rgba(255,255,255,.11)');glaze.addColorStop(.55,'rgba(255,255,255,0)');glaze.addColorStop(1,'rgba(50,48,43,.055)');
  ctx.fillStyle=glaze;ctx.fillRect(x*128+2,y*128+2,124,124);
  ctx.fillStyle='rgba(255,255,255,.15)';
  ctx.fillRect(x*128+8,y*128+9,113,2);
 }
 noise(ctx,512,512,400,14);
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
 noise(ctx,512,512,500,71);
 return texture(c,9,1.2);
}
const defs=PRODUCT_ASSETS.map(p=>({...p,bg:'#'+p.hex,side:'#'+p.side,accent:'#'+p.accent,kind:p.key}));
export function productTexture(type){
 const d=defs[type%defs.length],[c,ctx]=canvas(512,512);
 const surface=ctx.createLinearGradient(0,0,512,0);surface.addColorStop(0,d.side);surface.addColorStop(.23,d.bg);surface.addColorStop(.77,d.bg);surface.addColorStop(1,d.side);
 ctx.fillStyle=surface;ctx.fillRect(0,0,512,512);
 const top=type===1?180:type===2?200:type===3?18:52,bottom=type===1?391:type===2?422:type===3?494:460;
 const h=bottom-top,center=type===3?190:210;
 ctx.fillStyle=d.side;ctx.fillRect(0,top,512,h);
 ctx.fillStyle=type===1?'#f2fbfb':'#f4ebd8';ctx.fillRect(0,top+7,512,h-14);
 // The entire readable front occupies the aisle-facing sector of each wrap.
 const x=center,y=top+h*.57,med=Math.min(type===3?71:54,h*.20);
 ctx.fillStyle=d.side;ctx.fillRect(x-146,top+8,292,h*.205);
 ctx.fillStyle='#fff5e2';ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.font=(type===2?'700 ':'800 ')+Math.floor(Math.min(27,h*.115))+'px Georgia, serif';ctx.fillText(d.brand,x,top+h*.115,282);
 ctx.fillStyle=d.side;ctx.font='900 '+Math.floor(Math.min(36,h*.15))+'px "Arial Narrow", Arial, sans-serif';ctx.fillText(d.name,x,top+h*.32,288);
 ctx.save();ctx.translate(x,y);ctx.fillStyle=d.accent;ctx.beginPath();ctx.arc(0,0,med,0,Math.PI*2);ctx.fill();
 if(d.kind==='water'){
  ctx.fillStyle='#48849b';ctx.beginPath();ctx.moveTo(-med*.88,med*.55);ctx.lineTo(-med*.25,-med*.7);ctx.lineTo(med*.13,-med*.05);ctx.lineTo(med*.52,-med*.57);ctx.lineTo(med*.88,med*.55);ctx.closePath();ctx.fill();
  ctx.fillStyle='#edf9f9';ctx.beginPath();ctx.moveTo(-med*.47,-med*.25);ctx.lineTo(-med*.25,-med*.7);ctx.lineTo(0,-med*.25);ctx.closePath();ctx.fill();
 }else if(d.kind==='soup'){
  ctx.fillStyle='#b44135';for(const [dx,dy,r] of [[-.34,.05,.40],[.28,.14,.43],[.05,-.25,.42]]){ctx.beginPath();ctx.arc(dx*med,dy*med,r*med,0,Math.PI*2);ctx.fill();}
  ctx.strokeStyle='#4f7549';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(0,-med*.28);ctx.lineTo(-med*.19,-med*.78);ctx.stroke();
 }else if(d.kind==='soda'){
  ctx.fillStyle='#f2d55b';ctx.beginPath();ctx.arc(0,0,med*.82,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#fff7d2';ctx.lineWidth=3;
  for(let i=0;i<8;i++){ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(Math.cos(i*Math.PI/4)*med*.73,Math.sin(i*Math.PI/4)*med*.73);ctx.stroke();}
 }else if(d.kind==='cereal'){
  ctx.fillStyle='#b18143';for(let i=0;i<13;i++){ctx.beginPath();ctx.ellipse(Math.cos(i*2.4)*med*.57,Math.sin(i*2.4)*med*.57,med*.12,med*.23,i*.7,0,Math.PI*2);ctx.fill();}
 }else{
  ctx.fillStyle='#704351';for(let i=0;i<7;i++){ctx.beginPath();ctx.arc(Math.cos(i*2.2)*med*.41,Math.sin(i*2.2)*med*.41,med*.23,0,Math.PI*2);ctx.fill();}
 }
 ctx.restore();
 ctx.fillStyle=d.side;ctx.textAlign='center';ctx.font='600 '+Math.floor(Math.min(16,h*.07))+'px Arial, sans-serif';ctx.fillText(d.sub,x,top+h*.83,292);ctx.font='700 15px Arial';ctx.fillText(d.amount,x,top+h*.92,120);
 ctx.fillStyle='#f9f5e8';ctx.fillRect(382,top+16,120,h-32);ctx.fillStyle='#263239';ctx.textAlign='left';ctx.font='bold 11px sans-serif';ctx.fillText('PRODUCT INFO',389,top+29,105);
 for(let k=0;k<6;k++)ctx.fillRect(390,top+41+k*10,100-(k%3)*18,2);
 for(let k=0;k<25;k++)ctx.fillRect(390+k*4,bottom-51,1+(k*7)%3,22);
 noise(ctx,512,512,1000,37+type);
 const map=texture(c);if(type!==3)map.offset.x=center/512;
 map.userData={brand:d.brand,blenderPackaging:true,frontU:center/512};return map;
}
export function shippingLabelTexture(variant=0){
 const [c,ctx]=canvas(512,256);const d=defs[variant%defs.length];
 ctx.fillStyle='#f0eee8';ctx.fillRect(0,0,512,256);ctx.fillStyle='#f49c32';ctx.fillRect(0,0,10,256);ctx.fillStyle='#344449';ctx.textAlign='left';
 ctx.font='800 32px Arial';ctx.fillText('MUSTACHE MART',24,38);ctx.font='700 22px Arial';ctx.fillText(d.name,24,69,464);
 ctx.font='500 17px Arial';ctx.fillText('RECEIVING  /  LOT '+String(1000+variant).padStart(4,'0'),24,96);ctx.fillText('KEEP DRY  •  THIS SIDE UP',24,120);
 for(let k=0;k<68;k++){const x=24+k*6;ctx.fillRect(x,137,1+(k*11)%4,70);}
 ctx.font='500 18px monospace';ctx.fillText('MM '+String(variant).padStart(5,'0')+'  '+String(24000+variant*7),24,235);
 return texture(c);
}
export function cartonTexture(){
 const [c,ctx]=canvas(512,512);
 ctx.fillStyle='#cb9659';ctx.fillRect(0,0,512,512);
 noise(ctx,512,512,700,314);
 ctx.fillStyle='#a58d69';ctx.fillRect(0,25,512,35);ctx.fillRect(0,455,512,33);
 ctx.fillStyle='#47504a';ctx.textAlign='center';
 ctx.font='900 56px system-ui';ctx.fillText('MUSTACHE',256,215);
 ctx.font='800 63px system-ui';ctx.fillText('MART',256,288);
 ctx.font='600 23px system-ui';ctx.fillText('WAREHOUSE  /  HANDLE WITH CARE',256,339);
 return texture(c);
}
