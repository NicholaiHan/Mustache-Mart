import * as THREE from 'three';
import {BATHROOM as B,BATHROOM_WALLS,cleanGraffiti} from './mega-layout.mjs';
// Actual room and functional collision geometry use the same logical coordinates.
// The parent remains unnormalized so door frames and partitions never separate.
export function paintGraffiti(canvas,strokes){
 const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
 c.fillStyle='#e7e3d5';c.fillRect(0,0,w,h);c.strokeStyle='#252827';c.lineWidth=Math.max(3,w*.005);c.lineCap='round';c.lineJoin='round';
 c.beginPath();for(const [x,y,u,v] of cleanGraffiti(strokes)){c.moveTo(x*w,y*h);c.lineTo(u*w,v*h);}c.stroke();
}
export function createBathroom({state}){
 let door=null,texture=null,art=null;
 const mat=(color,roughness=.65,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
 const wall=mat('#858983'),partition=mat('#c2bfb1'),porcelain=mat('#f0eee5',.27),steel=mat('#7d8d90',.32,.55),dark=mat('#344044'),doorMat=mat('#607d75'),rubber=mat('#353c39');
 function build(parent){
  const room=new THREE.Group();room.name='robotBathroom';room.userData.proportionFixed=true;parent.add(room);
  const mesh=(name,geo,material,x,y,z,p=room)=>{const m=new THREE.Mesh(geo,material);m.name=name;m.position.set(x,y,z);m.receiveShadow=true;p.add(m);return m;};
  const box=(name,w,h,d,x,y,z,material,p=room)=>mesh(name,new THREE.BoxGeometry(w,h,d),material,x,y,z,p);
  const cylinder=(name,top,bottom,h,x,y,z,material,p=room)=>mesh(name,new THREE.CylinderGeometry(top,bottom,h,24),material,x,y,z,p);
  const oval=(name,x,y,z,sx,sy,sz,material)=>{const m=mesh(name,new THREE.SphereGeometry(1,24,16),material,x,y,z);m.scale.set(sx,sy,sz);return m;};
  for(const b of BATHROOM_WALLS){
   if(b.name.startsWith('toilet')||b.name.startsWith('open stall door')||b.name==='sink counter')continue;
   const stall=b.name.startsWith('stall'),height=stall?2.18:B.height;
   box(b.name,b.hx*2,height,b.hz*2,b.x,height/2,b.z,stall?partition:wall);
   if(stall)box('stall edging',b.hx*2+.035,.055,b.hz*2+.035,b.x,height+.025,b.z,steel);
   else box('bathroom skirting',b.hx*2+.02,.15,b.hz*2+.02,b.x,.075,b.z,dark);
  }
  const span=B.right-B.left,depth=B.back-B.front,cx=(B.left+B.right)/2,cz=(B.front+B.back)/2;
  box('bathroom ceiling',span,.16,depth,cx,B.height,cz,wall);
  const tile=document.createElement('canvas');tile.width=tile.height=128;const tc=tile.getContext('2d');tc.fillStyle='#7f8b87';tc.fillRect(0,0,128,128);tc.fillStyle='#d6dbd4';tc.fillRect(3,3,122,122);
  const tileTex=new THREE.CanvasTexture(tile);tileTex.colorSpace=THREE.SRGBColorSpace;tileTex.wrapS=tileTex.wrapT=THREE.RepeatWrapping;tileTex.repeat.set(span*1.6/.65,depth/.65);
  const floor=mesh('bathroom ceramic tile',new THREE.PlaneGeometry(span,depth),new THREE.MeshStandardMaterial({map:tileTex,roughness:.58}),cx,.018,cz);floor.rotation.x=-Math.PI/2;
  const lightMat=new THREE.MeshStandardMaterial({color:'#f5fff3',emissive:'#eaf6eb',emissiveIntensity:2});
  for(const z of [412.4,416.3]){box('bathroom light',2.5,.09,.35,cx,B.height-.13,z,lightMat);const l=new THREE.PointLight('#f5f6e8',26,12,2);l.position.set(cx,B.height-.45,z);room.add(l);}
  // Full height door aperture is clear and its header meets the wall jambs.
  box('bathroom door lintel',B.doorHalf*2,B.height-2.65,.20,B.doorX,(B.height+2.65)/2,B.front,wall);
  for(const side of [-1,1])box('bathroom door jamb',.055,2.65,.25,B.doorX+side*(B.doorHalf+.025),1.325,B.front,steel);
  door=new THREE.Group();door.name='bathroomDoorPivot';door.position.set(B.doorX-B.doorHalf,0,B.front);room.add(door);
  box('bathroom entry door',B.doorHalf*2,2.56,.14,B.doorHalf,1.30,0,doorMat,door);
  for(const side of [-1,1]){box('door handle',.18,.065,.20,B.doorHalf*2-.18,1.05,side*.115,steel,door);box('door handle plate',.095,.27,.03,B.doorHalf*2-.18,1.05,side*.085,steel,door);}
  // One black robot silhouette, not human gender icons.
  const sign=document.createElement('canvas');sign.width=1024;sign.height=256;const c=sign.getContext('2d');c.fillStyle='#e7e5dc';c.fillRect(0,0,1024,256);c.strokeStyle='#35403d';c.lineWidth=8;c.strokeRect(5,5,1014,246);
  c.fillStyle='#171b1a';c.beginPath();c.roundRect(48,47,160,121,22);c.fill();c.fillRect(118,22,18,25);c.beginPath();c.arc(127,19,13,0,Math.PI*2);c.fill();c.fillRect(69,178,118,42);c.fillRect(32,76,13,60);c.fillRect(211,76,13,60);
  c.fillStyle='#e7e5dc';c.beginPath();c.arc(93,98,12,0,Math.PI*2);c.arc(165,98,12,0,Math.PI*2);c.fill();c.fillRect(99,134,58,9);
  c.fillStyle='#171b1a';c.textAlign='center';c.textBaseline='middle';c.font='bold 91px Arial';c.fillText('BATHROOM',627,128);
  const signTex=new THREE.CanvasTexture(sign);signTex.colorSpace=THREE.SRGBColorSpace;
  const plaque=mesh('bathroom robot sign',new THREE.PlaneGeometry(2.3,.92),new THREE.MeshBasicMaterial({map:signTex}),B.doorX,3.1,B.front-.112);plaque.rotation.y=Math.PI;
  // Three separate toilet bays. Open stall doors are shown folded inward.
  for(const [i,x] of [295.3,297.8,300.3].entries()){
   const toiletGroup=new THREE.Group();toiletGroup.name='bathroomToilet'+(i+1);room.add(toiletGroup);
   const base=cylinder('toilet pedestal',.25,.31,.38,x,.19,417.49,porcelain);toiletGroup.add(base);
   const bowl=oval('ceramic toilet bowl',x,.48,417.44,.35,.25,.44,porcelain);toiletGroup.add(bowl);
   const seat=mesh('toilet seat',new THREE.TorusGeometry(.285,.055,12,32),porcelain,x,.65,417.39);seat.rotation.x=Math.PI/2;seat.scale.y=1.23;toiletGroup.add(seat);
   const water=oval('toilet water',x,.585,417.39,.235,.012,.29,mat('#8aaeb1',.22));toiletGroup.add(water);
   box('toilet cistern',.64,.55,.24,x,.85,417.94,porcelain,toiletGroup);box('cistern lid',.70,.065,.28,x,1.15,417.94,porcelain,toiletGroup);box('flush handle',.10,.06,.065,x+.21,1.07,417.79,steel,toiletGroup);
   box('open stall door',.075,1.91,.82,x-.47,1.12,415.03,partition);box('stall latch',.09,.12,.08,x-.41,1.18,415.24,steel);
  }
  // Counter and basin outside all three stalls.
  box('sink cabinet',.72,.82,1.56,294.65,.43,412.25,dark);box('sink countertop',.79,.10,1.67,294.65,.90,412.25,porcelain);
  oval('sink basin',294.65,.955,412.25,.30,.045,.55,mat('#b4c2bd',.25));cylinder('faucet stem',.045,.055,.30,294.37,1.12,412.25,steel);box('faucet spout',.26,.065,.07,294.47,1.25,412.25,steel);
  box('mirror backing',.04,1.16,1.40,294.14,1.93,412.25,steel);box('mirror',.025,1.08,1.32,294.175,1.93,412.25,mat('#a8c3c5',.12,.65));
  // Second stall's right divider carries the player's exact drawing.
  art=document.createElement('canvas');art.width=1024;art.height=640;texture=new THREE.CanvasTexture(art);texture.colorSpace=THREE.SRGBColorSpace;
  const panel=mesh('secondStallGraffitiSurface',new THREE.PlaneGeometry(2.25,1.40),new THREE.MeshStandardMaterial({map:texture,roughness:.83}),298.971,1.35,B.markerZ);panel.rotation.y=-Math.PI/2;
  box('marker tray',.16,.06,.30,298.88,.58,B.markerZ,rubber);
  const marker=cylinder('interactableGraffitiMarker',.04,.04,.24,298.88,.645,B.markerZ,mat('#242724'));marker.rotation.x=Math.PI/2;
  sync();
 }
 function sync(){if(door)door.rotation.y=state.bathroomOpen?-Math.PI/2:0;if(art&&texture){paintGraffiti(art,state.graffiti);texture.needsUpdate=true;}}
 return {build,sync};
}
