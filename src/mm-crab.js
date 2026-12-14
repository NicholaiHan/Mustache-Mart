import * as THREE from 'three';
import {CRAB_ASSETS} from './mm-crab-assets.mjs';
// Reconstruct the authored Blender organic surfaces with local animation pivots.
const materials=new Map(),geometries=new Map();
const size=128,data=new Uint8Array(size*size*4);let seed=0x8e97c3;
for(let y=0;y<size;y++)for(let x=0;x<size;x++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const v=Math.max(0,Math.min(255,183+(seed>>>26)+6*Math.sin(x*.20+y*.17)+4*Math.sin(y*.62+Math.sin(x*.21)))),k=(y*size+x)*4;data[k]=data[k+1]=data[k+2]=v;data[k+3]=255;}
const cuticle=new THREE.DataTexture(data,size,size);cuticle.wrapS=cuticle.wrapT=THREE.RepeatWrapping;cuticle.magFilter=cuticle.minFilter=THREE.LinearFilter;cuticle.needsUpdate=true;cuticle.userData.mmSessionShared=true;
function material(hex,rough){
 const key=hex+':'+rough;if(!materials.has(key)){const m=new THREE.MeshPhysicalMaterial({color:'#'+hex,roughness:Math.max(.29,rough*.78),metalness:0,clearcoat:rough<.8?.16:0,clearcoatRoughness:.36});if(hex!=='221913'&&hex!=='FFF2D8'){m.bumpMap=cuticle;m.bumpScale=.008;}m.userData.mmSessionShared=true;materials.set(key,m);}return materials.get(key);
}
function makeGeometry(v,indices,uv){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();return g;}
function shellGeometry(outline,rings,n){
 const per=[];for(let j=0;j<n;j++){const u=j/n*outline.length,i=Math.floor(u),t=u-i;const p=[-1,0,1,2].map(k=>outline[(i+k+outline.length)%outline.length]);per.push([0,1].map(k=>.5*(2*p[1][k]+(-p[0][k]+p[2][k])*t+(2*p[0][k]-5*p[1][k]+4*p[2][k]-p[3][k])*t*t+(-p[0][k]+3*p[1][k]-3*p[2][k]+p[3][k])*t*t*t)));}
 const v=[0,4.25,0],indices=[],uv=[.5,.5];
 for(const [scale,y] of rings)for(const [x,z] of per){const xx=x*scale,zz=z*scale,yy=y+(.018*Math.cos(xx*2.1)*Math.cos(zz*1.8)+.008*Math.sin(xx*4.1+zz*2.2))*Math.min(1,scale*3)-.032*Math.abs(zz);v.push(xx,yy,zz);uv.push(xx/6+.5,zz/5+.5);}
 for(let j=0;j<n;j++)indices.push(0,1+(j+1)%n,1+j);
 for(let i=0;i<rings.length-1;i++)for(let j=0;j<n;j++){const a=1+i*n+j,b=1+i*n+(j+1)%n;indices.push(a,b,b+n,a,b+n,a+n);}
 const bottom=v.length/3;v.push(0,3.12,0);uv.push(.5,.5);for(let j=0;j<n;j++)indices.push(bottom,1+(rings.length-1)*n+j,1+(rings.length-1)*n+(j+1)%n);
 const g=makeGeometry(v,indices,uv),colors=[];
 for(let i=0;i<v.length;i+=3){const [x,y,z]=v.slice(i,i+3),t=Math.max(0,Math.min(1,(y-3.18)/1.07)),edge=Math.min(1,Math.abs(x)/2.92),k=.98+.016*Math.sin(x*2.3+z*2.9)+.008*Math.sin(z*6-x*4);colors.push((.44+.24*t-.05*edge)*k,(.115+.12*t)*k,(.052+.055*t)*k);}
 g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));return g;
}
function tubeGeometry(points,radii,flatten){
 const [a,b,d]=points.map(p=>new THREE.Vector3(...p)),n=20,k=16,v=[],indices=[],uv=[];
 for(let i=0;i<=n;i++){const t=i/n,center=a.clone().multiplyScalar((1-t)**2).addScaledVector(b,2*(1-t)*t).addScaledVector(d,t*t),axis=b.clone().sub(a).multiplyScalar(2*(1-t)).addScaledVector(d.clone().sub(b),2*t).normalize();const helper=Math.abs(axis.z)<.93?new THREE.Vector3(0,0,1):new THREE.Vector3(1,0,0),u=axis.clone().cross(helper).normalize(),w=axis.clone().cross(u).normalize(),x=t*(radii.length-1),lo=Math.min(Math.floor(x),radii.length-2),q=x-lo,r=radii[lo]*(1-q)+radii[lo+1]*q;
  for(let j=0;j<=k;j++){const th=2*Math.PI*j/k,p=center.clone().addScaledVector(u,r*Math.cos(th)).addScaledVector(w,r*flatten*Math.sin(th));v.push(p.x,p.y,p.z);uv.push(j/k,t);}
 }
 for(let i=0;i<n;i++)for(let j=0;j<k;j++){const a=i*(k+1)+j,b=a+1,c=a+k+1,d=c+1;indices.push(a,b,d,a,d,c);}
 // End caps are triangulated with the appropriate outward winding.
 for(let j=1;j<k-1;j++){indices.push(0,j+1,j);const a=n*(k+1);indices.push(a,a+j,a+j+1);}
 return makeGeometry(v,indices,uv);
}
function geometry(recipe){
 const key=JSON.stringify(recipe);if(geometries.has(key))return geometries.get(key);
 const [kind,...args]=recipe;let g;
 if(kind==='ellipsoid'){g=new THREE.SphereGeometry(1,24,16);g.scale(...args[0]);}
 else if(kind==='tube')g=tubeGeometry(...args);
 else if(kind==='carapace')g=shellGeometry(...args);
 else throw Error('Unknown organic geometry '+kind);
 g.userData.mmSessionShared=true;geometries.set(key,g);return g;
}
function mount(parent,key){
 const asset=CRAB_ASSETS[key];
 for(const [name,recipe,p,hex,rough] of asset.parts){
  let m=material(hex,rough);
  if(recipe[0]==='carapace'){m=m.clone();delete m.userData.mmSessionShared;m.color.set('#ffffff');m.vertexColors=true;}
  const mesh=new THREE.Mesh(geometry(recipe),m);mesh.name=name;mesh.position.set(...p);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);
 }
}
export function createBlenderCrab({getWorld,tamed=false}){
 const root=new THREE.Group();root.name='megaRobotCrab';getWorld().add(root);mount(root,'CrabBody');
 const legs=[],jaws=[];
 for(const side of [-1,1])for(let i=0;i<4;i++){const key='CrabLeg'+side+'_'+i,joint=new THREE.Group();joint.name='naturalCrabWalkingLeg';joint.position.set(...CRAB_ASSETS[key].pivot);root.add(joint);mount(joint,key);legs.push({joint,index:i,side});}
 for(const side of [-1,1]){const key='CrabClaw'+side,arm=new THREE.Group();arm.name='livingCrabClaw';arm.position.set(...CRAB_ASSETS[key].pivot);root.add(arm);mount(arm,key);
  if(side===1){arm.scale.set(1.18,1.14,1.16);arm.userData.crusherClaw=true;}else{arm.scale.set(1.04,1.08,1.08);arm.userData.cutterClaw=true;}
  for(const sign of [-1,1]){const key='CrabFinger'+side+'_'+sign,grip=new THREE.Group();grip.name='crabOrganicPincerFinger';grip.userData.pincerSign=sign;grip.position.set(...CRAB_ASSETS[key].fingerPivot);arm.add(grip);mount(grip,key);}
  jaws.push(arm);
 }
 if(tamed){const leather=material('514037',.93),rope=material('AD956D',.97);
  const pad=new THREE.Mesh(geometry(['ellipsoid',[1.24,.23,1.13]]),leather);pad.name='crabKingRidingSaddle';pad.position.set(0,4.28,.40);pad.rotation.x=.05;root.add(pad);
  for(const side of [-1,1]){const strap=new THREE.Mesh(geometry(['ellipsoid',[.075,.18,1.05]]),rope);strap.name='crabKingRopeStrap';strap.position.set(side*1.11,4.13,.43);strap.rotation.z=side*.09;root.add(strap);}
  const handle=new THREE.Mesh(new THREE.TorusGeometry(.38,.057,8,22,Math.PI),rope);handle.name='crabKingSaddleHandle';handle.rotation.x=Math.PI/2;handle.position.set(0,4.61,-.23);root.add(handle);
 }
 root.userData={tamed,legs,jaws,warningLights:[],organicCrab:true,blenderCrab:true,detailStats:{legs:8,claws:2,organic:true,metalParts:0,blenderCrab:true}};
 return root;
}
