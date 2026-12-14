import * as THREE from 'three';
import {moldedGeometry,softFinish} from './mm-r1-world.js';
import {FIXTURES} from './mm-fixture-assets.mjs';
// Reconstruct Blender's source meshes and bevel parameters in the game,
// without expanding the gameplay rack envelope or changing item transforms.
function boxGeometry(w,h,d,r){
 return moldedGeometry(w,h,d,Math.max(r,Math.min(w,h,d)*.16),'far');
}
function partGeometry(part,sx=1,sz=1){
 const [name,p,d,color,rough,metal,bevel,verts,faces]=part;
 let g;
 if(verts){
  const a=[];for(const f of faces)for(let i=1;i<f.length-1;i++)for(const n of [f[0],f[i],f[i+1]])a.push(...verts[n]);
  g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(a,3));g.computeVertexNormals();
 }else g=boxGeometry(...d,bevel);
 g.translate(...p);g.scale(sx,1,sz);
 if(g.index){const q=g.toNonIndexed();g.dispose();g=q;}
 return g;
}
function merge(parts,sx=1,sz=1){
 const pos=[],norm=[];
 for(const part of parts){const g=partGeometry(part,sx,sz);const p=g.getAttribute('position'),n=g.getAttribute('normal');
  for(let i=0;i<p.count;i++){pos.push(p.getX(i),p.getY(i),p.getZ(i));norm.push(n.getX(i),n.getY(i),n.getZ(i));}g.dispose();
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(norm,3));g.computeBoundingBox();g.computeBoundingSphere();return g;
}
export const fixtureGeometry=name=>name==='FixtureShelfDeck'?moldedGeometry(2.64,.11,7.76,.025,'near'):name==='FixtureShelfRail'?moldedGeometry(.09,.18,7.74,.021,'near'):merge(FIXTURES[name]);
export function mountFixturePallet(parent,width,depth){
 const groups=new Map();
 for(const p of FIXTURES.FixturePallet){
  const k=JSON.stringify(p.slice(3,6));if(!groups.has(k))groups.set(k,[]);groups.get(k).push(p);
 }
 for(const [k,parts] of groups){
  const [color,roughness,metalness]=JSON.parse(k);const mesh=new THREE.Mesh(merge(parts,width,depth),softFinish('#'+color,metalness,roughness));mesh.name='blenderPallet:'+color;mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);
 }
 return parent;
}
