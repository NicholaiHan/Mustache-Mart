import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {inflateSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {R2_PRODUCT_PACKED,R2_PRODUCT_BYTES,R2_PRODUCT_SHA256,R2_LABEL_PACKED,R2_LABEL_BYTES,R2_LABEL_SHA256,parseR2,decodeR2ProductLabels,decodeR2} from '../src/mm-r2-asset.mjs';
function verify(packed,size,hash){const raw=inflateSync(Buffer.from(packed,'base64'));assert.equal(raw.length,size);assert.equal(createHash('sha256').update(raw).digest('hex'),hash);return raw;}
const raw=verify(R2_PRODUCT_PACKED,R2_PRODUCT_BYTES,R2_PRODUCT_SHA256);
const kit=parseR2(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),R2_PRODUCT_BYTES);
assert.equal(Object.keys(kit.assets).length,16);
verify(R2_LABEL_PACKED,R2_LABEL_BYTES,R2_LABEL_SHA256);
const labels=await decodeR2ProductLabels();
assert.deepEqual(labels.map(l=>l.brand),['HEARTH & ROW','RIDGELINE','ORCHARD CELLAR','GOLDEN MEADOW','SUNBURST']);
function bounds(batches){const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(const b of batches)for(let i=0;i<b.pos.length;i++){const j=i%3;lo[j]=Math.min(lo[j],b.pos[i]);hi[j]=Math.max(hi[j],b.pos[i]);}return hi.map((x,i)=>x-lo[i]);}
for(const [key,dimensions] of [['Soup',[.37,.33,.37]],['Water',[.316,.665,.316]],['Wine',[.34,.86,.34]],['Cereal',[.4,.59,.24]],['Soda',[.28,.51,.28]]]){
 const b=kit.assets['Product'+key+'Body'];assert.equal(b.length,1);
 assert(bounds(b).every((n,i)=>Math.abs(n-dimensions[i])<.001));
 assert(b[0].uv.length===b[0].pos.length/3*2&&b[0].uv.every(Number.isFinite));
 assert(b[0].uv.every(n=>n>=0&&n<=2));
 let aligned=0;for(let i=0;i<b[0].pos.length/3;i++){if(b[0].pos[i*3+2]>.09&&Math.abs(b[0].pos[i*3])<.01&&Math.abs(b[0].uv[i*2]-(key==='Cereal'?.37:.5))<.02)aligned++;}
 // The rectangular carton has four corner vertices, not a center vertex.
 // Verify the exact planar UV interpolation instead of requiring a vertex at x=0.
 if(key==='Cereal'){
  const m=b[0],front=[];
  for(let i=0;i<m.pos.length/3;i++)if(m.pos[i*3+2]>.11&&m.norm[i*3+2]>.99){
   const x=m.pos[i*3],u=m.uv[i*2];assert(Math.abs(u-(x/.4+.5)*.74)<.025);front.push(u);
  }
  assert(front.length>=4&&Math.min(...front)<.05&&Math.max(...front)>.69,'Cereal full front planar UV');
 }else assert(aligned>0,key+' front art centered on +Z');
 for(const suffix of ['Cap','Seal'])assert(kit.assets['Product'+key+suffix].every(v=>v.idx.length>0));
 const label=labels.find(v=>v.key===key);const png=Buffer.from(label.png,'base64');assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');assert.equal(png.readUInt32BE(16),512);assert.equal(png.readUInt32BE(20),512);
 console.log('PASS actual '+key+' mesh, source print PNG, front UV, body envelope and closure details');
}
const vendor=new URL('../vendor/three.module.js',import.meta.url).href;
registerHooks({resolve(specifier,context,nextResolve){return nextResolve(specifier==='three'?vendor:specifier,context);}});
const THREE=await import(vendor);
const {addCargoCarton}=await import('../src/carton-model.js');
const {r2Geometry}=await import('../src/mm-r2-models.js');
const world=new THREE.Group();
const a=addCargoCarton(world,.59,.37,.48,0,.88,0),b=addCargoCarton(world,.59,.37,.48,0,.88,2);
const size=new THREE.Box3().setFromObject(a).getSize(new THREE.Vector3());
assert(Math.abs(size.x-.59)<.001&&Math.abs(size.y-.37)<.001&&Math.abs(size.z-.48)<.001);
assert.equal(a.children[0].children[0].geometry,b.children[0].children[0].geometry);
assert(a.children[0].children[0].geometry.userData.mmSessionShared);
const g=r2Geometry('ProductWaterBody');assert(g.attributes.uv&&g.userData.r2Authored==='ProductWaterBody');
assert.equal(Object.keys((await decodeR2()).assets).length,60);
console.log('PASS shared sealed cargo geometry, original cargo dimensions and cumulative import');
