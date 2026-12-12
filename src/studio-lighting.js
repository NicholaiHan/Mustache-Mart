import * as THREE from 'three';
// A generated indoor light-probe environment gives steel, glass and enamel
// believable highlights without an external HDR download or Blender runtime.
export function createStudioLighting(renderer,scene,keyLight){
 renderer.shadowMap.enabled=true;
 renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 renderer.shadowMap.autoUpdate=false;
 keyLight.castShadow=true;keyLight.shadow.mapSize.set(1024,1024);
 keyLight.shadow.camera.left=-28;keyLight.shadow.camera.right=28;
 keyLight.shadow.camera.top=28;keyLight.shadow.camera.bottom=-28;
 keyLight.shadow.camera.near=.5;keyLight.shadow.camera.far=95;
 keyLight.shadow.bias=-.00025;keyLight.shadow.normalBias=.035;
 keyLight.shadow.camera.updateProjectionMatrix();scene.add(keyLight.target);
 let reflection=null;
 try{
  const probe=new THREE.Scene();probe.background=new THREE.Color('#d4dce1');
  const room=new THREE.Mesh(new THREE.BoxGeometry(40,22,40),new THREE.MeshBasicMaterial({color:'#e2e5e6',side:THREE.BackSide}));room.position.y=5;probe.add(room);
  const panelMat=new THREE.MeshBasicMaterial({color:new THREE.Color('#f1f7ff').multiplyScalar(3.5),side:THREE.DoubleSide});
  for(const x of [-14,-7,0,7,14]){const p=new THREE.Mesh(new THREE.PlaneGeometry(3.4,25),panelMat);p.rotation.x=Math.PI/2;p.position.set(x,15,0);probe.add(p);}
  const fill=new THREE.Mesh(new THREE.PlaneGeometry(20,8),new THREE.MeshBasicMaterial({color:'#d1e4ec',side:THREE.DoubleSide}));fill.position.set(0,3,-19);probe.add(fill);
  const pmrem=new THREE.PMREMGenerator(renderer);reflection=pmrem.fromScene(probe,.06);
  scene.environment=reflection.texture;pmrem.dispose();
  const geometries=new Set(),materials=new Set();probe.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)materials.add(o.material);});for(const g of geometries)g.dispose();for(const m of materials)m.dispose();
 }catch(error){console.warn('Reflection probe unavailable; using direct lighting.',error);}
 let previousX=Infinity,previousZ=Infinity,last=0,dirty=true;
 function update(x,z,now){
  if(now-last<230&&!dirty)return;
  if(!dirty&&Math.hypot(x-previousX,z-previousZ)<.35&&now-last<520)return;
  // Follow the player rather than rendering a 500m shadow map.
  const step=56/1024,xx=Math.round(x/step)*step,zz=Math.round(z/step)*step;
  keyLight.target.position.set(xx,0,zz);keyLight.position.set(xx-9,37,zz+6);
  keyLight.target.updateMatrixWorld();renderer.shadowMap.needsUpdate=true;
  previousX=x;previousZ=z;last=now;dirty=false;
 }
 return {update,invalidate:()=>{dirty=true;renderer.shadowMap.needsUpdate=true;},dispose:()=>reflection?.dispose()};
}
