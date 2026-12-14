import * as THREE from 'three';
import {BATHROOM_ASSETS} from './mm-bathroom-assets.mjs';
// Rebuild Blender's exact local fixture profiles in the game. The room's
// authoritative layout, doorway pivot and collision boxes remain unchanged.
function roundedBox(w,h,d,r){
 const b=Math.min(r,w*.2,h*.2,d*.2);if(b<.0001)return new THREE.BoxGeometry(w,h,d);
 const x=w/2-b,y=h/2-b,s=new THREE.Shape();s.moveTo(-x,-y);s.lineTo(x,-y);s.lineTo(x,y);s.lineTo(-x,y);s.closePath();
 const g=new THREE.ExtrudeGeometry(s,{depth:d-2*b,bevelEnabled:true,bevelSize:b,bevelThickness:b,bevelSegments:2,steps:1,curveSegments:1});
 g.translate(0,0,-d/2+b);return g;
}
function vanityCounter([x,z,rx,rz,y0,y1,n]){
 const shape=new THREE.Shape();shape.moveTo(-x,-z);shape.lineTo(x,-z);shape.lineTo(x,z);shape.lineTo(-x,z);shape.closePath();
 const hole=new THREE.Path();hole.absellipse(0,0,rx,rz,0,Math.PI*2,true);shape.holes.push(hole);
 const g=new THREE.ExtrudeGeometry(shape,{depth:y1-y0,bevelEnabled:false,curveSegments:n/4,steps:1});g.rotateX(-Math.PI/2);g.translate(0,y0,0);return g;
}
export function mountBathroomAsset(parent,name,x,y,z,angle=0,lightMaterial=null){
 const group=new THREE.Group();group.name='blenderBathroom:'+name;group.position.set(x,y,z);group.rotation.y=angle;parent.add(group);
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
  const mat=lightMaterial&&label==='Opal diffuser'?lightMaterial:new THREE.MeshStandardMaterial({color:'#'+color,roughness,metalness});
  const mesh=new THREE.Mesh(g,mat);mesh.name=label;mesh.position.set(pos[0],pos[2],-pos[1]);mesh.receiveShadow=true;group.add(mesh);
 }
 return group;
}
export function bathroomTileMap(w,h,tw=.32,th=.40){
 const c=document.createElement('canvas');c.width=256;c.height=320;const ctx=c.getContext('2d');
 ctx.fillStyle='#798782';ctx.fillRect(0,0,256,320);
 const g=ctx.createLinearGradient(0,0,256,320);g.addColorStop(0,'#d3d8d0');g.addColorStop(.65,'#c5ccc4');g.addColorStop(1,'#bec7bf');ctx.fillStyle=g;ctx.fillRect(3,3,250,314);
 ctx.fillStyle='rgba(255,255,255,.16)';ctx.fillRect(3,3,250,2);ctx.fillRect(3,3,2,314);
 ctx.fillStyle='rgba(55,74,67,.12)';ctx.fillRect(251,5,2,312);ctx.fillRect(5,315,248,2);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(w/tw,h/th);t.anisotropy=4;return t;
}
