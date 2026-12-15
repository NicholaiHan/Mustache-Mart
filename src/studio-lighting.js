import * as THREE from 'three';
import {POLISH_PROFILE as P} from './mm-polish-profile.mjs';
import {R2_LIGHTING as L,lightingWeights,shadowRefresh} from './mm-r2-lighting-profile.mjs';
// A single generated PMREM light probe and one local shadow map, not hundreds
// of independently shadow-casting ceiling fixtures. No external HDR assets.
export function createStudioLighting(renderer,scene,keyLight,skyLight){
 renderer.shadowMap.enabled=true;
 renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 renderer.shadowMap.autoUpdate=false;
 keyLight.castShadow=true;keyLight.shadow.mapSize.set(P.shadowMapSize,P.shadowMapSize);
 keyLight.shadow.camera.left=-P.shadowRadius;keyLight.shadow.camera.right=P.shadowRadius;
 keyLight.shadow.camera.top=P.shadowRadius;keyLight.shadow.camera.bottom=-P.shadowRadius;
 keyLight.shadow.camera.near=.5;keyLight.shadow.camera.far=95;
 keyLight.shadow.bias=P.shadowBias;keyLight.shadow.normalBias=P.shadowNormalBias;
 keyLight.shadow.camera.updateProjectionMatrix();scene.add(keyLight.target);
 // A broad non-shadowed bounce supplies gentle blue-gray edge highlights.
 const fill=new THREE.DirectionalLight(L.retail.fill,L.retail.bounce);fill.position.set(20,11,-14);fill.castShadow=false;scene.add(fill);
 let reflection=null,probe=null,pmrem=null;
 try{
  probe=new THREE.Scene();probe.background=new THREE.Color(P.probeBackground);
  const room=new THREE.Mesh(new THREE.BoxGeometry(40,22,40),new THREE.MeshBasicMaterial({color:P.probeWall,side:THREE.BackSide}));room.position.y=5;probe.add(room);
  const warm=new THREE.MeshBasicMaterial({color:new THREE.Color(P.panelColor).multiplyScalar(P.panelIntensity),side:THREE.DoubleSide});
  const cool=new THREE.MeshBasicMaterial({color:new THREE.Color('#e2f2ff').multiplyScalar(1.9),side:THREE.DoubleSide});
  for(const x of [-14,-7,0,7,14]){const p=new THREE.Mesh(new THREE.PlaneGeometry(3.4,25),x===0?cool:warm);p.rotation.x=Math.PI/2;p.position.set(x,15,0);probe.add(p);}
  for(const z of [-19,19]){const p=new THREE.Mesh(new THREE.PlaneGeometry(20,8),new THREE.MeshBasicMaterial({color:P.fillColor,side:THREE.DoubleSide}));p.position.set(0,3,z);probe.add(p);}
  pmrem=new THREE.PMREMGenerator(renderer);reflection=pmrem.fromScene(probe,P.probeBlur);scene.environment=reflection.texture;
 }catch(error){console.warn('Reflection probe unavailable; using direct lighting.',error);}
 finally{
  pmrem?.dispose();const geometries=new Set(),materials=new Set();
  probe?.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)materials.add(o.material);});
  for(const g of geometries)g.dispose();for(const m of materials)m.dispose();
 }
 const names=['retail','receiving','bathroom'],colors=Object.fromEntries(names.map(n=>[n,Object.fromEntries(['sky','ground','key','fill'].map(k=>[k,new THREE.Color(L[n][k])]))]));
 const targetColor=new THREE.Color();let weights={retail:1,receiving:0,bathroom:0},previousX=Infinity,previousZ=Infinity,last=0,lastLight=null,dirty=true,refreshes=0;
 const blend=(k)=>names.reduce((sum,n)=>sum+L[n][k]*weights[n],0);
 function tint(k,out){targetColor.setRGB(0,0,0);for(const n of names){const color=colors[n][k];targetColor.r+=color.r*weights[n];targetColor.g+=color.g*weights[n];targetColor.b+=color.b*weights[n];}out.copy(targetColor);}
 function update(x,z,now,{logicalX=x,ending=false,immediate=false}={}){
  const dt=lastLight===null?.25:Math.max(0,Math.min(.25,(now-lastLight)/1000));lastLight=now;
  if(!ending){
   const desired=lightingWeights(logicalX,z),a=immediate?1:1-Math.exp(-L.transitionRate*dt);
   for(const n of names)weights[n]+=(desired[n]-weights[n])*a;
   if(skyLight){skyLight.intensity=blend('ambient');tint('sky',skyLight.color);tint('ground',skyLight.groundColor);}
   keyLight.intensity=blend('direct');tint('key',keyLight.color);
   fill.intensity=blend('bounce');tint('fill',fill.color);
  }else fill.intensity=L.retail.bounce*.45;
  const travel=Math.hypot(x-previousX,z-previousZ);
  if(!shadowRefresh({dirty,elapsed:now-last,travel,minInterval:P.shadowMinIntervalMs,idleInterval:P.shadowIdleIntervalMs}))return;
  // Texel-snap in world space and follow the player; immediate refresh after
  // fast travel avoids a stale shadow map at the destination.
  const step=2*P.shadowRadius/P.shadowMapSize,xx=Math.round(x/step)*step,zz=Math.round(z/step)*step;
  keyLight.target.position.set(xx,0,zz);keyLight.position.set(xx-9,37,zz+6);
  keyLight.target.updateMatrixWorld();renderer.shadowMap.needsUpdate=true;
  previousX=x;previousZ=z;last=now;dirty=false;refreshes++;
 }
 function stats(){return {weights:{...weights},reflection:!!reflection,shadowSize:P.shadowMapSize,shadowRadius:P.shadowRadius,shadowRefreshes:refreshes,shadowAutoUpdate:renderer.shadowMap.autoUpdate,fillShadow:fill.castShadow,ambient:skyLight?.intensity,key:keyLight.intensity,fill:fill.intensity};}
 return {update,stats,invalidate:()=>{dirty=true;renderer.shadowMap.needsUpdate=true;},dispose:()=>{scene.remove(fill);if(reflection){if(scene.environment===reflection.texture)scene.environment=null;reflection.dispose();}}};
}
