import p0 from './mm-r2-data-0.mjs';
import p1 from './mm-r2-data-1.mjs';
import p2 from './mm-r2-data-2.mjs';
import p3 from './mm-r2-data-3.mjs';
import p4 from './mm-r2-data-4.mjs';
import jack from './mm-r2-jack-patch.mjs';
import conveyor from './mm-r2-conveyor-data.mjs';
import lift0 from './mm-r2-lift-data-0.mjs';
import lift1 from './mm-r2-lift-data-1.mjs';
// Evaluated Blender meshes, encoded at 0.1mm position precision and
// octahedral corner-normal precision. No runtime primitive recreation.
export const R2_BYTES=550842;
export const R2_SHA256='7d3bda868d1f5a4d59b81af57c8385cfb16e5845190b7dc620a34b36b956ef02';
export const R2_PACKED=p0+p1+p2+p3+p4;
export const R2_JACK_BYTES=82836;
export const R2_JACK_SHA256='96ee675f426f3bfbcd1c8a3dcd63b9f431a51d8374c76d389510c0820dba16ff';
export const R2_JACK_PACKED=jack;
export const R2_CONVEYOR_BYTES=132259;
export const R2_CONVEYOR_SHA256='d30963e4bd75100651c819c861ff28cd0624499076857b6b65d4825f920ac7d2';
export const R2_CONVEYOR_PACKED=conveyor;
export const R2_LIFT_BYTES=268693;
export const R2_LIFT_SHA256='f1cb1d9dd6c96b5cf9812007b88fe47c7a395aea748e0ea40c04db50fc7539d3';
export const R2_LIFT_PACKED=lift0+lift1;
export function parseR2(buffer,expectedBytes=R2_BYTES){
 if(buffer.byteLength!==expectedBytes)throw Error('R2 asset length mismatch');
 const dv=new DataView(buffer),length=dv.getUint32(0,true),start=4+length;
 if(start>=buffer.byteLength)throw Error('R2 header out of bounds');
 const manifest=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,length)));
 const assets={};let end=start;
 const sign=v=>v<0?-1:1;
 for(const [name,groups] of Object.entries(manifest.assets)){
  assets[name]=[];
  for(const a of groups){
   let p=start+a.offset;if(p!==end||!manifest.materials[a.mat]||a.verts<=0||a.verts>65535||a.indices%3)throw Error('Invalid R2 batch '+name);
   function integer(){let v=0,bits=0,b;do{if(p>=dv.byteLength||bits>28)throw Error('R2 varint overflow');b=dv.getUint8(p++);v|=(b&127)<<bits;bits+=7;}while(b&128);return (v>>>1)^-(v&1);}
   const pos=new Float32Array(a.verts*3),norm=new Float32Array(a.verts*3),idx=new Uint16Array(a.indices),prev=[0,0,0];
   for(let i=0;i<a.verts;i++)for(let j=0;j<3;j++){prev[j]+=integer();pos[3*i+j]=prev[j]/10000;}
   for(let i=0;i<a.verts;i++){
    let x=dv.getInt8(p++)/127,y=dv.getInt8(p++)/127,z=1-Math.abs(x)-Math.abs(y);
    if(z<0){const ox=x;x=(1-Math.abs(y))*sign(ox);y=(1-Math.abs(ox))*sign(y);}
    const l=Math.hypot(x,y,z)||1;norm[3*i]=x/l;norm[3*i+1]=y/l;norm[3*i+2]=z/l;
   }
   let last=0;for(let i=0;i<a.indices;i++){last+=integer();if(last<0||last>=a.verts)throw Error('R2 index outside mesh');idx[i]=last;}
   end=p;assets[name].push({mat:a.mat,pos,norm,idx});
  }
 }
 if(end!==dv.byteLength)throw Error('R2 trailing or missing geometry');
 return {materials:manifest.materials,assets};
}
async function decodePacket(packed,expectedBytes,expectedHash){
 const compressed=Uint8Array.from(atob(packed),c=>c.charCodeAt(0));
 const raw=await new Response(new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
 if(globalThis.crypto?.subtle){const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),x=>x.toString(16).padStart(2,'0')).join('');if(hash!==expectedHash)throw Error('R2 asset checksum mismatch');}
 return parseR2(raw,expectedBytes);
}
export async function decodeR2(){
 const [base,patch,conveyors,lift]=await Promise.all([decodePacket(R2_PACKED,R2_BYTES,R2_SHA256),decodePacket(R2_JACK_PACKED,R2_JACK_BYTES,R2_JACK_SHA256),decodePacket(R2_CONVEYOR_PACKED,R2_CONVEYOR_BYTES,R2_CONVEYOR_SHA256),decodePacket(R2_LIFT_PACKED,R2_LIFT_BYTES,R2_LIFT_SHA256)]);base.assets.PalletJack=patch.assets.PalletJack;for(const packet of [conveyors,lift]){for(const [key,value] of Object.entries(packet.materials)){if(base.materials[key]&&JSON.stringify(base.materials[key])!==JSON.stringify(value))throw Error('R2 material mismatch '+key);base.materials[key]=value;}Object.assign(base.assets,packet.assets);}return base;
}
