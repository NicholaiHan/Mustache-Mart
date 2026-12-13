import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const threeUrl=new URL('../vendor/three.module.js',import.meta.url).href;
const THREE=await import(threeUrl);
const source=(await readFile(new URL('../src/natural-crab.js',import.meta.url),'utf8')).replace("from 'three'","from "+JSON.stringify(threeUrl));
const {createNaturalCrab,poseNaturalCrab}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
for(let n=0;n<30;n++){
 const world=new THREE.Group(),tamed=n%2===0,root=createNaturalCrab({getWorld:()=>world,tamed});
 assert.equal(root.userData.legs.length,8);assert.equal(root.userData.jaws.length,2);
 assert(root.userData.legs.every(l=>l.knee.parent===l.joint&&l.lower.parent===l.knee&&l.toe.parent===l.lower));
 assert(root.userData.jaws.every(j=>j.userData.movablePincer&&j.getObjectByName('clawPalm')));
 assert.equal(!!root.getObjectByName('crabKingRidingSaddle'),tamed);
 assert.equal(root.userData.jaws.filter(j=>j.userData.crusherClaw).length,1);
 assert(root.getObjectByName('naturalCrabShell').geometry.index.count/3>4000);
 assert(root.getObjectByName('naturalCrabShell').material.roughnessMap);
 let triangles=0;
 root.traverse(o=>{if(!o.isMesh)return;assert(o.geometry.attributes.position.array.every(Number.isFinite));assert(o.geometry.attributes.normal.array.every(Number.isFinite));assert.equal(o.material.metalness,0);triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;});
 assert(triangles<80000,'triangle budget');
 const moving=n%3===0?0:1,striking=!tamed&&n%5===0;
 for(let frame=0;frame<10;frame++){
  poseNaturalCrab(root,{now:(n*10+frame)*81,moving,distance:n*.13+frame*.21,striking});root.updateMatrixWorld(true);
  for(const l of root.userData.legs){const foot=l.toe.localToWorld(l.tip.clone());assert(foot.y>=-.015&&foot.y<=.39,'grounded foot');}
  if(!striking){const bounds=new THREE.Box3().setFromObject(root,true);assert((bounds.max.x-bounds.min.x)*.77<8.192,'walking width exceeds aisle');}
 }
 console.log('PASS natural crab scenario '+(n+1)+'/30');
}
