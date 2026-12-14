// Exact Blender-exported GLB, compressed without geometry loss.
// Browser and Node tests share these immutable bytes and parser.
import p0 from './mm-r1-data-0.mjs';
import p1 from './mm-r1-data-1.mjs';
import p2 from './mm-r1-data-2.mjs';
import p3 from './mm-r1-data-3.mjs';
export const R1_GLTF_SHA256='9b3073ba4cbc7fd2d3efffcbd91ec2997d0d41505977baae78e1332d2e0fece3';
export const R1_GLTF_BYTES=557960;
export const R1_BASE64=p0+p1+p2+p3;
export function parseR1Glb(buffer){
 const dv=new DataView(buffer);
 if(dv.getUint32(0,true)!==0x46546c67||dv.getUint32(4,true)!==2||dv.getUint32(8,true)!==buffer.byteLength||buffer.byteLength!==R1_GLTF_BYTES)throw Error('Invalid R1 Blender GLB');
 const n=dv.getUint32(12,true);
 if(dv.getUint32(16,true)!==0x4e4f534a||dv.getUint32(24+n,true)!==0x004e4942)throw Error('Invalid R1 chunks');
 const json=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,n)));
 const start=28+n,binLength=dv.getUint32(20+n,true);
 if(start+binLength!==buffer.byteLength||json.buffers.length!==1||json.buffers[0].byteLength>binLength)throw Error('Invalid R1 buffer length');
 const required=['R1_Stocker','StockerBase','liftBody','stockerArm-1','stockerArm1','liftingJack','repairBeacon','crate'];
 const nodes=new Map(json.nodes.map((v,i)=>[v.extras?.game_node||v.name,i]));
 if(required.some(k=>!nodes.has(k))||json.cameras?.length)throw Error('Invalid R1 hierarchy');
 return {json,buffer,start,nodes};
}
export async function decodeR1(){
 const compressed=Uint8Array.from(atob(R1_BASE64),c=>c.charCodeAt(0));
 const buffer=await new Response(new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
 if(globalThis.crypto?.subtle){
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buffer)),x=>x.toString(16).padStart(2,'0')).join('');
  if(hash!==R1_GLTF_SHA256)throw Error('R1 Blender asset checksum mismatch');
 }
 return parseR1Glb(buffer);
}
