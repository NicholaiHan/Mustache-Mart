import * as THREE from 'three';
import {moldedGeometry,softFinish} from './mm-r1-world.js';
import {mountR2} from './mm-r2-models.js';
import {mountBathroomAsset,bathroomTileMap} from './mm-bathroom-fixtures.js';
import {BATHROOM as B,BATHROOM_WALLS,cleanGraffiti,STALL_CENTERS,normalizeStallDoors} from './mega-layout.mjs';
// Actual room and functional collision geometry use the same logical coordinates.
// The parent remains unnormalized so door frames and partitions never separate.
export function paintGraffiti(canvas,strokes){
 const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
 c.fillStyle='#e7e3d5';c.fillRect(0,0,w,h);c.strokeStyle='#252827';c.lineWidth=Math.max(3,w*.005);c.lineCap='round';c.lineJoin='round';
 c.beginPath();for(const [x,y,u,v] of cleanGraffiti(strokes)){c.moveTo(x*w,y*h);c.lineTo(u*w,v*h);}c.stroke();
}
export function createBathroom({state}){
 let door=null,texture=null,art=null,stallPivots=[];
 const mat=(color,roughness=.65,metalness=0)=>softFinish(color,metalness,roughness);
 const wall=mat('#e1e4de'),partition=mat('#f0eee8',.36),porcelain=mat('#f0eee5',.27),steel=mat('#b7c2c3',.32,.45),dark=mat('#344449'),doorMat=mat('#e6a657',.39),rubber=mat('#353c39');
 function build(parent){
  stallPivots=[];const room=new THREE.Group();room.name='robotBathroom';room.userData.proportionFixed=true;parent.add(room);
  const mesh=(name,geo,material,x,y,z,p=room)=>{const m=new THREE.Mesh(geo,material);m.name=name;m.position.set(x,y,z);m.receiveShadow=true;p.add(m);return m;};
  const box=(name,w,h,d,x,y,z,material,p=room)=>mesh(name,moldedGeometry(w,h,d,Math.min(.08,Math.min(w,h,d)*.20),'far'),material,x,y,z,p);
  const cylinder=(name,top,bottom,h,x,y,z,material,p=room)=>mesh(name,new THREE.CylinderGeometry(top,bottom,h,24),material,x,y,z,p);
  // A single tiled interior face on a solid lower wall, rather than a decal over
  // a second almost-coplanar wall face. Other five faces use the base finish.
  function tiledWall(b){
   const alongX=b.name==='bathroom rear wall'||b.name.startsWith('bathroom front');
   const face=b.name==='bathroom left wall'?0:b.name==='bathroom right wall'?1:b.name==='bathroom rear wall'?5:4;
   const h=2.42,base=.15,top=base+h,ww=b.hx*2,dd=b.hz*2;
   const tile=new THREE.MeshStandardMaterial({map:bathroomTileMap(alongX?ww*1.6:dd,h),roughness:.59});
   const materials=Array(6).fill(wall);materials[face]=tile;
   const lower=mesh('blenderBathroomWallTiles',new THREE.BoxGeometry(ww,h,dd),materials,b.x,base+h/2,b.z);
   lower.receiveShadow=false;lower.userData.stableWallSurface=true;
   const upper=mesh(b.name,new THREE.BoxGeometry(ww,B.height-top,dd),wall,b.x,(B.height+top)/2,b.z);
   upper.receiveShadow=false;upper.userData.stableWallSurface=true;
   const foot=mesh('bathroom skirting',new THREE.BoxGeometry(ww,base,dd),dark,b.x,base/2,b.z);
   foot.receiveShadow=false;foot.userData.stableWallSurface=true;
  }
  for(const b of BATHROOM_WALLS){
   if(b.name.startsWith('toilet')||b.name.startsWith('open stall door')||b.name==='sink counter')continue;
   const stall=b.name.startsWith('stall'),height=stall?2.18:B.height;
   if(b.name.startsWith('stall front')){mountR2(room,'BathR2StallFront',{x:b.x,z:b.z,displayName:b.name});continue;}
   if(stall){
    const divider=box(b.name,b.hx*2,height,b.hz*2,b.x,height/2,b.z,partition);divider.receiveShadow=false;divider.userData.stableWallSurface=true;
    box('stall edging',b.hx*2+.035,.055,b.hz*2+.035,b.x,height+.025,b.z,mat('#28518a',.32));
   }else tiledWall(b);
  }
  const span=B.right-B.left,depth=B.back-B.front,cx=(B.left+B.right)/2,cz=(B.front+B.back)/2;
  box('bathroom ceiling',span,.16,depth,cx,B.height,cz,wall);
  const tileTex=bathroomTileMap(span*1.6,depth,.65,.65);
  const floor=mesh('bathroom ceramic tile',new THREE.PlaneGeometry(span,depth),new THREE.MeshStandardMaterial({map:tileTex,roughness:.63,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}),cx,.035,cz);floor.rotation.x=-Math.PI/2;floor.receiveShadow=false;
  const lightMat=new THREE.MeshStandardMaterial({color:'#f5fff3',emissive:'#eaf6eb',emissiveIntensity:2});
  for(const z of [412.4,416.3]){mountBathroomAsset(room,'BathroomLightKit',cx,B.height-.10,z,0,lightMat);const l=new THREE.PointLight('#f5f6e8',26,12,2);l.position.set(cx,B.height-.45,z);room.add(l);}
  // Full height door aperture is clear and its header meets the wall jambs.
  box('bathroom door lintel',B.doorHalf*2,B.height-2.65,.20,B.doorX,(B.height+2.65)/2,B.front,wall);
  mountR2(room,'BathR2EntryFrame',{x:B.doorX,z:B.front,angle:Math.PI,displayName:'blenderArchitecture:BathroomFrame'});
  door=new THREE.Group();door.name='bathroomDoorPivot';door.position.set(B.doorX-B.doorHalf,0,B.front);room.add(door);
  mountR2(door,'BathR2EntryLeaf',{displayName:'blenderArchitecture:BathroomLeaf'});
  // One black robot silhouette, not human gender icons.
  const sign=document.createElement('canvas');sign.width=1024;sign.height=256;const c=sign.getContext('2d');c.fillStyle='#e7e5dc';c.fillRect(0,0,1024,256);c.strokeStyle='#35403d';c.lineWidth=8;c.strokeRect(5,5,1014,246);
  c.fillStyle='#171b1a';c.beginPath();c.roundRect(48,47,160,121,22);c.fill();c.fillRect(118,22,18,25);c.beginPath();c.arc(127,19,13,0,Math.PI*2);c.fill();c.fillRect(69,178,118,42);c.fillRect(32,76,13,60);c.fillRect(211,76,13,60);
  c.fillStyle='#e7e5dc';c.beginPath();c.arc(93,98,12,0,Math.PI*2);c.arc(165,98,12,0,Math.PI*2);c.fill();c.fillRect(99,134,58,9);
  c.fillStyle='#171b1a';c.textAlign='center';c.textBaseline='middle';c.font='bold 91px "Helvetica Neue", Arial, sans-serif';c.fillText('BATHROOM',627,128);
  const signTex=new THREE.CanvasTexture(sign);signTex.colorSpace=THREE.SRGBColorSpace;
  const plaque=mesh('bathroom robot sign',new THREE.PlaneGeometry(2.3,.92),new THREE.MeshBasicMaterial({map:signTex}),B.doorX,3.1,B.front-.112);plaque.rotation.y=Math.PI;
  // Three independent ceramic assemblies, with the original toilet collision centers.
  for(const [i,x] of [295.3,297.8,300.3].entries()){
   const toilet=mountBathroomAsset(room,'BathroomToiletKit',x,0,417.49);toilet.name='bathroomToilet'+(i+1);toilet.userData.blenderBathroomKit=true;
   const pivot=new THREE.Group();pivot.name='bathroomStallDoorPivot'+i;pivot.position.set(x-.47,0,414.55);room.add(pivot);stallPivots.push(pivot);
   mountR2(pivot,'BathR2StallDoor',{x:.47,displayName:'blenderBathroom:BathroomStallHardware'});
  }
  mountBathroomAsset(room,'BathroomSinkKit',294.65,0,412.25);
  mountBathroomAsset(room,'BathroomAccessoryKit',294.21,1.40,413.45);
  for(const x of [294.11,296.63,299.13])mountR2(room,'BathR2ToiletPaper',{x,y:1.06,z:417.12,angle:Math.PI/2});
  mountR2(room,'BathR2HandDryer',{x:301.49,y:1.28,z:412.25,angle:-Math.PI/2});
  mountR2(room,'BathR2WallHook',{x:301.49,y:1.78,z:413.35,angle:-Math.PI/2});
  mountR2(room,'BathR2FloorDrain',{x:297.8,y:.045,z:412.6});
  // Compact, noninteractive props are tucked beside the walls, away from door and marker.
  mountR2(room,'DecorTrashBin',{x:301.26,z:411.05,angle:-Math.PI/2});
  mountR2(room,'DecorPlunger',{x:294.36,z:418.05});
  mountR2(room,'DecorBrushHolder',{x:294.62,z:418.05});
  // Second stall's right divider carries the player's exact drawing.
  art=document.createElement('canvas');art.width=1024;art.height=640;texture=new THREE.CanvasTexture(art);texture.colorSpace=THREE.SRGBColorSpace;
  const panel=mesh('secondStallGraffitiSurface',new THREE.PlaneGeometry(2.25,1.40),new THREE.MeshStandardMaterial({map:texture,roughness:.70,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}),298.925,1.35,B.markerZ);panel.rotation.y=-Math.PI/2;panel.receiveShadow=false;panel.userData.stableWallSurface=true;
  box('marker tray',.16,.06,.30,298.88,.58,B.markerZ,rubber);
  const marker=cylinder('interactableGraffitiMarker',.04,.04,.24,298.88,.645,B.markerZ,mat('#242724'));marker.rotation.x=Math.PI/2;
  sync();
 }
 function sync(){normalizeStallDoors(state.stallDoors).forEach((open,i)=>{if(stallPivots[i])stallPivots[i].rotation.y=open?-Math.PI/2:0;});if(door)door.rotation.y=state.bathroomOpen?-Math.PI/2:0;if(art&&texture){paintGraffiti(art,state.graffiti);texture.needsUpdate=true;}}
 return {build,sync};
}
