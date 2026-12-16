import * as THREE from 'three';
import {mountR2} from './mm-r2-models.js';
import {moldedGeometry,softFinish} from './mm-r1-world.js';
import {BATHROOM_ASSETS} from './mm-bathroom-assets.mjs';
// Rebuild Blender's exact local fixture profiles in the game. The room's
// authoritative layout, doorway pivot and collision boxes remain unchanged.
function roundedBox(w,h,d,r){
 return moldedGeometry(w,h,d,Math.max(r,Math.min(w,h,d)*.20),'near');
}
function vanityCounter([x,z,rx,rz,y0,y1,n]){
 const shape=new THREE.Shape();shape.moveTo(-x,-z);shape.lineTo(x,-z);shape.lineTo(x,z);shape.lineTo(-x,z);shape.closePath();
 const hole=new THREE.Path();hole.absellipse(0,0,rx,rz,0,Math.PI*2,true);shape.holes.push(hole);
 const bevel=.009;const g=new THREE.ExtrudeGeometry(shape,{depth:y1-y0-2*bevel,bevelEnabled:true,bevelSize:bevel,bevelThickness:bevel,bevelSegments:3,curveSegments:n/4,steps:1});g.rotateX(-Math.PI/2);g.translate(0,y0+bevel,0);return g;
}
export function mountBathroomAsset(parent,name,x,y,z,angle=0,lightMaterial=null){
 const group=new THREE.Group();group.name='blenderBathroom:'+name;group.position.set(x,y,z);group.rotation.y=angle;parent.add(group);
 // These fixtures are newly sculpted actual Blender meshes, not the legacy
 // box/lathe recipes. The original bathroom module origin stays fixed.
 if(name==='BathroomToiletKit'){
  mountR2(group,'ToiletBody');mountR2(group,'ToiletBowl',{displayName:'Hollow vitreous bowl'});mountR2(group,'ToiletSeat',{displayName:'Open oval toilet seat'});mountR2(group,'ToiletWater',{displayName:'Visible water surface'});return group;
 }
 if(name==='BathroomSinkKit'){mountR2(group,'BathroomVanity',{displayName:'Continuous vanity countertop'});return group;}
 if(name==='BathroomAccessoryKit'){mountR2(group,'BathroomPaperDispenser',{displayName:'Paper dispenser housing'});return group;}
 if(name==='BathroomStallHardware'){mountR2(group,'BathR2StallDoor',{x:-.47,z:-.41,angle:Math.PI/2});return group;}
 if(name==='BathroomLightKit'){mountR2(group,'BathR2CeilingLight');return group;}
 for(const p of BATHROOM_ASSETS[name]){
  const [kind,label,pos,shape]=p;
  let g,color,roughness,metalness;
  if(kind==='lathe'){
   const ell=p[4];[color,roughness,metalness]=p.slice(5,8);
   g=new THREE.LatheGeometry(shape.map(([r,y])=>new THREE.Vector2(r,y)),40);g.scale(ell[0],1,ell[1]);
  }else{
   [color,roughness,metalness]=p.slice(4,7);
   g=kind==='counter'?vanityCounter(shape):roundedBox(shape[0],shape[2],shape[1],p[7]);
  }
  const mat=lightMaterial&&label==='Opal diffuser'?lightMaterial:softFinish('#'+color,metalness,roughness);
  const mesh=new THREE.Mesh(g,mat);mesh.name=label;mesh.position.set(pos[0],pos[2],-pos[1]);mesh.receiveShadow=true;group.add(mesh);
 }
 return group;
}
export function bathroomTileMap(w,h,tw=.32,th=.40){
 const c=document.createElement('canvas');c.width=256;c.height=320;const ctx=c.getContext('2d');
 ctx.fillStyle='#9da9a8';ctx.fillRect(0,0,256,320);
 const g=ctx.createLinearGradient(0,0,256,320);g.addColorStop(0,'#f0eee8');g.addColorStop(.65,'#e3e7df');g.addColorStop(1,'#dce3de');ctx.fillStyle=g;ctx.fillRect(3,3,250,314);
 ctx.fillStyle='rgba(255,255,255,.16)';ctx.fillRect(3,3,250,2);ctx.fillRect(3,3,2,314);
 ctx.fillStyle='rgba(55,74,67,.12)';ctx.fillRect(251,5,2,312);ctx.fillRect(5,315,248,2);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(w/tw,h/th);t.anisotropy=4;return t;
}
