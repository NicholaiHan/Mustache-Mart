import * as THREE from 'three';
import {moldedGeometry} from './mm-r1-world.js';
// Shared scene-graph geometry helpers. Model detail can change independently of gameplay.
export function createRendering({getWorld,scene,toon}){
function add(mesh,parent=getWorld()){parent.add(mesh);return mesh;}
function cube(w,h,d,c,parent=getWorld()){return add(new THREE.Mesh(new THREE.BoxGeometry(w,h,d),typeof c==='string'||typeof c==='number'?toon(c):c),parent);}
function roundedGeo(w,h,d,r=null){
 // Full three-axis round-over from the Blender source mesh. Thin, flat
 // components retain their exact envelope and use the compact topology.
 const small=Math.min(w,h,d),radius=r??Math.min(.24,small*.20);return moldedGeometry(w,h,d,Math.min(radius,small*.23),small<.12?'far':'near');
}
function round(w,h,d,mat,parent=getWorld()){return add(new THREE.Mesh(roundedGeo(w,h,d),typeof mat==='string'||typeof mat==='number'?toon(mat):mat),parent);}
function textLabel(text,w=3,h=.75,bg='#f7f6ef',fg='#303a3b',font=44,face='entrance'){
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=Math.round(512*h/w);
 const ctx=canvas.getContext('2d');ctx.fillStyle=bg;ctx.fillRect(0,0,canvas.width,canvas.height);
 ctx.strokeStyle='#344449';ctx.lineWidth=3;ctx.beginPath();ctx.roundRect(2,2,canvas.width-4,canvas.height-4,Math.min(20,canvas.height*.20));ctx.stroke();
 ctx.fillStyle=fg;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='700 '+font+'px "Arial Narrow", "DIN Alternate", Arial, sans-serif';ctx.fillText(text,256,canvas.height/2,480);
 const sign=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(canvas),transparent:false,side:THREE.FrontSide}));
 // Every lettered sign faces the entrance (-Z); its reverse is never mirrored.
 sign.rotation.y=face==='entrance'?Math.PI:0;
 return sign;
}
function clearWorld(world){
 if(!world)return;
 scene.remove(world);
 const gg=new Set(),mm=new Set(),tt=new Set();
 world.traverse(o=>{if(o.geometry)gg.add(o.geometry);if(o.material)for(const m of(Array.isArray(o.material)?o.material:[o.material])){mm.add(m);for(const k of ['map','bumpMap','normalMap','roughnessMap','metalnessMap','emissiveMap','alphaMap','aoMap'])if(m[k]?.isTexture)tt.add(m[k]);}});
 // Session-owned shared resources remain valid for subsequent dynamic worlds.
 for(const g of gg)if(!g.userData?.mmSessionShared)g.dispose();for(const m of mm)if(!m.userData?.mmSessionShared)m.dispose();for(const t of tt)if(!t.userData?.mmSessionShared)t.dispose();
}

return {add,cube,roundedGeo,round,textLabel,clearWorld};
}
