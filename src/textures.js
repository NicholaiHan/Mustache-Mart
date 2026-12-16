import * as THREE from 'three';
import {PRODUCT_ASSETS} from './mm-product-assets.mjs';
import {decodeR2ProductLabels} from './mm-r2-asset.mjs';
const originalProductLabels=await decodeR2ProductLabels();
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
 ctx.fillStyle='#a3a5aa';ctx.fillRect(0,0,512,512);
 for(let y=0;y<4;y++)for(let x=0;x<4;x++){
  const k=(x*5+y*3)%4;
  ctx.fillStyle=['#e0dedc','#e8e5e0','#e1e2e3','#ece8e3'][k];
  ctx.fillRect(x*128+2,y*128+2,124,124);
  const glaze=ctx.createLinearGradient(x*128,y*128,(x+1)*128,(y+1)*128);
  glaze.addColorStop(0,'rgba(255,255,255,.11)');glaze.addColorStop(.55,'rgba(255,255,255,0)');glaze.addColorStop(1,'rgba(50,48,43,.055)');
  ctx.fillStyle=glaze;ctx.fillRect(x*128+2,y*128+2,124,124);
  ctx.fillStyle='rgba(255,255,255,.15)';
  ctx.fillRect(x*128+8,y*128+9,113,2);
 }
 noise(ctx,512,512,400,9);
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
// Identical PNG artwork created in Blender and packed into the source models.
export function productTexture(type){
 const d=originalProductLabels[type%originalProductLabels.length];
 const map=new THREE.TextureLoader().load('data:image/png;base64,'+d.png);
 map.colorSpace=THREE.SRGBColorSpace;map.wrapS=THREE.RepeatWrapping;map.wrapT=THREE.ClampToEdgeWrapping;map.anisotropy=4;
 map.userData={brand:d.brand,blenderPackaging:true,r2OriginalPrint:true,frontU:type===3?.37:.5};return map;
}
export function shippingLabelTexture(variant=0){
 const [c,ctx]=canvas(512,256);const d=defs[variant%defs.length];
 ctx.fillStyle='#f0eee8';ctx.fillRect(0,0,512,256);ctx.fillStyle='#f49c32';ctx.fillRect(0,0,10,256);ctx.fillStyle='#344449';ctx.textAlign='left';
 ctx.font='800 32px "Helvetica Neue", Arial, sans-serif';ctx.fillText('MUSTACHE MART',24,38);ctx.font='700 22px "Helvetica Neue", Arial, sans-serif';ctx.fillText(d.name,24,69,464);
 ctx.font='500 17px "Helvetica Neue", Arial, sans-serif';ctx.fillText('RECEIVING  /  LOT '+String(1000+variant).padStart(4,'0'),24,96);ctx.fillText('KEEP DRY  •  THIS SIDE UP',24,120);
 for(let k=0;k<68;k++){const x=24+k*6;ctx.fillRect(x,137,1+(k*11)%4,70);}
 ctx.font='500 18px "Helvetica Neue", Arial, sans-serif';ctx.fillText('MM '+String(variant).padStart(5,'0')+'  '+String(24000+variant*7),24,235);
 return texture(c);
}
export function cartonTexture(){
 const [c,ctx]=canvas(512,512);
 ctx.fillStyle='#cb9659';ctx.fillRect(0,0,512,512);
 noise(ctx,512,512,700,314);
 ctx.fillStyle='#ad8350';ctx.fillRect(0,25,512,27);ctx.fillRect(0,455,512,25);
 ctx.fillStyle='#47504a';ctx.textAlign='center';
 ctx.beginPath();ctx.moveTo(256,134);ctx.bezierCurveTo(218,98,192,152,158,119);ctx.bezierCurveTo(170,173,225,178,256,147);ctx.bezierCurveTo(287,178,342,173,354,119);ctx.bezierCurveTo(320,152,294,98,256,134);ctx.fill();
 ctx.font='900 56px "Helvetica Neue", Arial, sans-serif';ctx.fillText('MUSTACHE',256,215);
 ctx.font='800 63px "Helvetica Neue", Arial, sans-serif';ctx.fillText('MART',256,288);
 ctx.font='600 23px "Helvetica Neue", Arial, sans-serif';ctx.fillText('WAREHOUSE  /  HANDLE WITH CARE',256,339);
 return texture(c);
}
