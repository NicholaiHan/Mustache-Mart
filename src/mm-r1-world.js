import * as THREE from 'three';
import packed from './mm-r1-world-data.mjs';
// Actual tangent-normal rounded mesh authored in Blender. Scaling the inner
// plane, not the corner radius, keeps functional square envelopes.
const bytes=Uint8Array.from(atob(packed),c=>c.charCodeAt(0));
const raw=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))).text();
export const R1_WORLD=JSON.parse(raw);
export function moldedGeometry(w,h,d,r=.08,detail='near'){
 const source=R1_WORLD[detail==='far'?'far':'near'],half=[w/2,h/2,d/2],radius=Math.max(.000001,Math.min(r,...half.map(x=>x*.48)));
 const vertices=[],normals=[],uv=[];
 for(let i=0;i<source.v.length;i++){
  const p=source.v[i],n=source.n[i];
  for(let k=0;k<3;k++){vertices.push((p[k]-.4*n[k])/.6*(half[k]-radius)+n[k]*radius);normals.push(n[k]);}
  uv.push(...source.uv[i]);
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(source.f.flat());g.computeBoundingBox();g.computeBoundingSphere();g.userData.r1Molded=true;return g;
}
export function r1Finish(key,extras={}){
 const [color,roughness,metalness,clearcoat]=R1_WORLD.palette[key];
 return new THREE.MeshPhysicalMaterial({color:'#'+color,roughness,metalness,clearcoat,clearcoatRoughness:.25,...extras});
}
export function softFinish(color,metalness=.12,roughness=.48,extra={}){
 // Preserve semantic colors, especially safety signals and labels; unify the
 // highlights on painted hard surfaces without making rubber/kraft glossy.
 const coated=roughness<.72&&metalness<.65;
 return new THREE.MeshPhysicalMaterial({color,metalness,roughness:coated?Math.max(.26,roughness*.82):roughness,clearcoat:coated?.18:0,clearcoatRoughness:.30,...extra});
}
let mustacheGeometry,mustacheMaterial;
export function mountR1Mustache(parent){
 if(!mustacheGeometry){
  const {v,f}=R1_WORLD.mustache;mustacheGeometry=new THREE.BufferGeometry();mustacheGeometry.setAttribute('position',new THREE.Float32BufferAttribute(v.flat(),3));mustacheGeometry.setIndex(f.flat());mustacheGeometry.computeVertexNormals();mustacheGeometry.computeBoundingSphere();mustacheGeometry.userData.mmSessionShared=true;
  mustacheMaterial=new THREE.MeshBasicMaterial({color:'#98faff',side:THREE.DoubleSide});mustacheMaterial.userData.mmSessionShared=true;
 }
 const m=new THREE.Mesh(mustacheGeometry,mustacheMaterial);m.name='Signature R1 curled moustache';parent.add(m);return m;
}
function cat(a,b,c,d,t){return .5*(2*b+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t);}
export function moldedRing(profile,n=40,sub=4){
 const rows=[];
 for(let i=0;i<profile.length-1;i++){
  const p=[-1,0,1,2].map(k=>profile[Math.max(0,Math.min(profile.length-1,i+k))]);
  for(let j=0;j<sub;j++)rows.push([0,1,2].map(k=>cat(p[0][k],p[1][k],p[2][k],p[3][k],j/sub)));
 }
 rows.push(profile.at(-1));
 const v=[],indices=[],uv=[];
 for(let j=0;j<rows.length;j++){const [y,rx,rz]=rows[j];for(let i=0;i<n;i++){const a=i/n*Math.PI*2;v.push(rx*Math.cos(a),y,rz*Math.sin(a));uv.push(i/n,j/(rows.length-1));}}
 for(let j=0;j<rows.length-1;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n;indices.push(a,b+n,b,a,a+n,b+n);}
 for(let i=1;i<n-1;i++){indices.push(0,i,i+1);const a=(rows.length-1)*n;indices.push(a,a+i+1,a+i);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();g.userData.r1Molded=true;return g;
}
