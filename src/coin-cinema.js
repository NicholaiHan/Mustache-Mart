import * as THREE from 'three';
import {R3_ART} from './mm-r3-blender-art.mjs';
import {COIN_TIMING,advanceCoinClock,coinPhase} from './coin-timeline.mjs';
export {COIN_TIMING};
const gold=0xe9bd62;
function faceTexture(heads){
 const c=document.createElement('canvas');c.width=c.height=512;const x=c.getContext('2d'),g=x.createRadialGradient(170,130,20,256,256,280);g.addColorStop(0,'#fff1b6');g.addColorStop(.6,'#d1a048');g.addColorStop(1,'#8b5b1b');x.fillStyle=g;x.fillRect(0,0,512,512);
 x.strokeStyle='#8a5b21';x.lineWidth=8;x.beginPath();x.arc(256,256,234,0,Math.PI*2);x.stroke();x.strokeStyle='#ffe2a0';x.lineWidth=4;x.beginPath();x.arc(256,256,222,0,Math.PI*2);x.stroke();
 for(let i=0;i<64;i++){const a=i*Math.PI*2/64;x.beginPath();x.moveTo(256+Math.cos(a)*207,256+Math.sin(a)*207);x.lineTo(256+Math.cos(a)*215,256+Math.sin(a)*215);x.stroke();}
 x.fillStyle='#795120';x.textAlign='center';x.font='600 30px "Helvetica Neue", Arial, sans-serif';x.fillText('MUSTACHE MART',256,91);
 if(heads){x.fillStyle='#805421';x.beginPath();x.roundRect(150,126,212,174,55);x.fill();x.fillStyle='#f2cc7b';x.beginPath();x.roundRect(174,152,164,112,40);x.fill();x.fillStyle='#805421';for(const a of [215,297]){x.beginPath();x.ellipse(a,195,12,21,0,0,Math.PI*2);x.fill();}x.beginPath();x.moveTo(256,235);x.bezierCurveTo(223,210,210,255,190,230);x.bezierCurveTo(198,277,237,277,256,250);x.bezierCurveTo(275,277,314,277,322,230);x.bezierCurveTo(302,255,289,210,256,235);x.fill();}
 else{x.strokeStyle='#815620';x.lineWidth=17;x.beginPath();x.roundRect(163,133,186,155,8);x.stroke();x.beginPath();x.moveTo(163,177);x.lineTo(256,220);x.lineTo(349,177);x.moveTo(256,220);x.lineTo(256,288);x.stroke();}
 x.fillStyle='#71481d';x.font='700 54px "Helvetica Neue", Arial, sans-serif';x.fillText(heads?'HEADS':'TAILS',256,382);x.font='500 23px "Helvetica Neue", Arial, sans-serif';x.fillText('ONE SHIFT • ONE CHANCE',256,427);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;
}
function makeCoin(radius){
 const root=new THREE.Group();root.name='cinematicMustacheCoin';if(R3_ART?.coin?.length){for(const b of R3_ART.coin){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(b.positions,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(b.normals,3));g.scale(radius,radius,radius);g.computeBoundingSphere();const m=new THREE.MeshStandardMaterial({color:new THREE.Color().fromArray(b.color),metalness:b.metalness,roughness:b.roughness});root.add(new THREE.Mesh(g,m));}root.userData.radius=radius;root.userData.blenderR3=true;root.userData.dispose=()=>{root.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});root.removeFromParent();};return root;}const edge=new THREE.MeshStandardMaterial({color:gold,metalness:.78,roughness:.27});const heads=faceTexture(true),tails=faceTexture(false);
 const face=t=>new THREE.MeshStandardMaterial({map:t,color:0xffffff,metalness:.34,roughness:.35});
 const thickness=radius*.16;root.add(new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,thickness,96),[edge,face(heads),face(tails)]));
 const rimGeo=new THREE.TorusGeometry(radius*.91,radius*.025,8,96);for(const side of [-1,1]){const rim=new THREE.Mesh(rimGeo,edge);rim.rotation.x=Math.PI/2;rim.position.y=side*thickness*.53;root.add(rim);}
 const teeth=new THREE.InstancedMesh(new THREE.BoxGeometry(radius*.026,thickness*.72,radius*.035),edge,80),m=new THREE.Object3D();for(let i=0;i<80;i++){const a=i*Math.PI*2/80;m.position.set(Math.cos(a)*radius,0,Math.sin(a)*radius);m.rotation.y=-a;m.updateMatrix();teeth.setMatrixAt(i,m.matrix);}root.add(teeth);root.userData.radius=radius;
 root.userData.dispose=()=>{const geos=new Set(),mats=new Set();root.traverse(o=>{if(o.geometry)geos.add(o.geometry);if(o.material)for(const mat of Array.isArray(o.material)?o.material:[o.material])mats.add(mat)});for(const g of geos)g.dispose();for(const mat of mats)mat.dispose();heads.dispose();tails.dispose();root.removeFromParent();};return root;
}
function sparks(){
 const count=240,pos=new Float32Array(count*3),seed=Array.from({length:count},(_,i)=>{const a=i*2.39996323;return [Math.cos(a)*(.3+(i%13)/9),Math.sin(a)*(.3+(i%11)/9),1.5+(i%19)*.13,(i%31)/31];});
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));const mat=new THREE.PointsMaterial({color:0xffd785,size:.043,transparent:true,opacity:.95,blending:THREE.AdditiveBlending,depthWrite:false});const mesh=new THREE.Points(geo,mat);mesh.frustumCulled=false;
 return {mesh,update(t){for(let i=0;i<count;i++){const [x,z,v,d]=seed[i],p=(t+d*1.6)%2.8;pos[i*3]=x*p;pos[i*3+1]=-1.15+v*p-1.3*p*p;pos[i*3+2]=z*p*.52;}geo.attributes.position.needsUpdate=true;mat.opacity=Math.min(1,Math.max(0,(COIN_TIMING.black-t)*1.4));},dispose(){geo.dispose();mat.dispose();mesh.removeFromParent();}};
}
export function createCoinCinema({renderer,worldScene,playerCamera,onLand,onResume,onFinish}){
 let active=null,last=null;
 function clear(){if(!active)return;renderer.shadowMap.autoUpdate=active.originalShadowAuto;active.studioCoin.userData.dispose();active.floorCoin.userData.dispose();active.sparks.dispose();active=null;document.body.classList.remove('coinCinematic');document.getElementById('coinCinemaOverlay').hidden=true;document.getElementById('coinFloorResult').hidden=true;}
 function start(result,point,now=performance.now()){
  clear();const stage=new THREE.Scene();stage.background=new THREE.Color(0x000000);const lens=new THREE.PerspectiveCamera(35,playerCamera.aspect,.1,30);lens.position.set(0,.1,5.5);lens.lookAt(0,.1,0);
  stage.add(new THREE.HemisphereLight('#fff6dc','#72501e',1.5));for(const [x,y,z,power,color] of [[-3,4,4,5,'#fff2c6'],[3,1,-2,5,'#f9a73a'],[0,-3,2,1.5,'#ffffff']]){const l=new THREE.DirectionalLight(color,power);l.position.set(x,y,z);stage.add(l);}
  const studioCoin=makeCoin(.8),floorCoin=makeCoin(.35),spark=sparks();stage.add(studioCoin,spark.mesh);worldScene.add(floorCoin);floorCoin.visible=false;
  const shot=new THREE.PerspectiveCamera(54,playerCamera.aspect,.2,55);
  const heading=new THREE.Vector3(point.x-playerCamera.position.x,0,point.z-playerCamera.position.z);if(heading.lengthSq()<.01)heading.set(0,0,-1);heading.normalize();
  active={result,point,start:now,lastFrame:now,animationTime:0,landTime:null,originalShadowAuto:renderer.shadowMap.autoUpdate,stage,lens,studioCoin,floorCoin,sparks:spark,shot,heading,landed:false,resumed:false,phase:'black'};last={landed:result.landed,phase:'black',removed:false,blackFrames:0,floorFrames:0,landingRendered:false,landedFace:null,holdSeconds:null,blender:!!floorCoin.userData.blenderR3};renderer.shadowMap.autoUpdate=false;
  document.body.classList.add('coinCinematic');document.getElementById('coinCinemaOverlay').hidden=false;document.getElementById('coinCinemaCaption').textContent='THE SECRET FLIP';document.getElementById('coinFloorResult').hidden=true;
 }
 function render(now){
  const a=active;if(!a)return false;advanceCoinClock(a,now);const t=a.animationTime,B=COIN_TIMING.black,F=COIN_TIMING.fall;
  if(coinPhase(t)==='black'){const u=t/B;a.phase='black';a.studioCoin.position.set(0,-.75+1.65*Math.sin(Math.PI*u),0);a.studioCoin.rotation.set(Math.PI/2+u*10*Math.PI,.18+u*4*Math.PI,.15*Math.sin(u*4));a.sparks.update(t);a.lens.aspect=playerCamera.aspect;a.lens.updateProjectionMatrix();renderer.render(a.stage,a.lens);last.blackFrames++;return true;}
  const q=Math.min(1,(t-B)/F);a.phase=q<1?'fall':'result';a.floorCoin.visible=true;const heads=a.result.landed==='heads';const finalX=heads?0:Math.PI;
  const restY=a.floorCoin.userData.blenderR3?.061:.031;const y=q<.72?2.9*(1-(q/.72)**2)+restY:restY+.33*Math.abs(Math.sin((q-.72)/.28*2*Math.PI))*(1-q)/.28;
  a.floorCoin.position.set(a.point.x,y,a.point.z);a.floorCoin.rotation.set(finalX+(1-q)*8*Math.PI,0,(1-q)*1.2);a.shot.aspect=playerCamera.aspect;a.shot.updateProjectionMatrix();a.shot.position.set(a.point.x-a.heading.x*2.35,1.65,a.point.z-a.heading.z*2.35);a.shot.lookAt(a.point.x,Math.min(1.45,y+.15),a.point.z);
  if(q>=1&&!a.landed){a.landed=true;a.landTime=now;a.floorCoin.position.y=restY;a.floorCoin.rotation.set(finalX,0,0);last.phase='result';document.getElementById('coinCinemaOverlay').hidden=true;document.body.classList.remove('coinCinematic');document.getElementById('coinFloorFace').textContent=a.result.landed.toUpperCase();document.getElementById('coinFloorAmount').textContent=(a.result.won?'Won ':'Lost ')+new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(a.result.stake/100);document.getElementById('coinFloorResult').hidden=false;last.landedFace=document.getElementById('coinFloorFace').textContent;onLand?.(a.result);}
  if(a.landed&&(now-a.landTime)/1000>=COIN_TIMING.cameraHold&&!a.resumed&&last.landingRendered){a.resumed=true;renderer.shadowMap.autoUpdate=a.originalShadowAuto;onResume?.();}
  if(a.landed&&(now-a.landTime)/1000>=COIN_TIMING.hold&&last.landingRendered){last.phase='finished';last.removed=true;last.holdSeconds=(now-a.landTime)/1000;clear();onFinish?.();return false;}
  if(!a.resumed){renderer.render(worldScene,a.shot);last.floorFrames++;if(a.landed&&!last.landingRendered){last.landingRendered=true;a.landTime=performance.now();}return true;}return false;
 }
 return {start,render,clear,isActive:()=>!!active,stats:()=>({...last,phase:active?.phase||last?.phase||'idle',landed:last?.landed||null,coinVisible:!!active?.floorCoin.visible,hasLanded:!!active?.landed||last?.phase==='finished',removed:!!last?.removed,active:!!active})};
}
