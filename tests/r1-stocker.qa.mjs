import assert from 'node:assert/strict';
import {inflateSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {R1_BASE64,R1_GLTF_SHA256,R1_GLTF_BYTES,parseR1Glb} from '../src/mm-r1-asset.mjs';
import * as R from '../src/rules.mjs';
import {isBlocked,blockedEquipment} from '../src/collision.mjs';
const b=inflateSync(Buffer.from(R1_BASE64,'base64'));assert.equal(b.length,R1_GLTF_BYTES);assert.equal(createHash('sha256').update(b).digest('hex'),R1_GLTF_SHA256);
const {json:g,nodes}=parseR1Glb(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));assert.equal(g.nodes.length,44);assert.equal(g.meshes.length,38);assert.equal(g.materials.length,13);
assert(g.materials.some(m=>m.name.includes('Deep smoked glass')&&m.extensions.KHR_materials_clearcoat.clearcoatFactor>.4));assert(g.materials.some(m=>m.name.includes('Cyan display')&&m.emissiveFactor));
assert.equal(g.nodes[nodes.get('liftBody')].children.includes(nodes.get('crate')),true);
for(const side of [-1,1])assert(g.nodes[nodes.get('liftBody')].children.includes(nodes.get('stockerArm'+side)));
const triangles=g.meshes.flatMap(m=>m.primitives).reduce((n,p)=>n+g.accessors[p.indices].count/3,0);assert.equal(triangles,28238);
const s=R.newState();s.levels.robotReliability=4;s.levels.robotSpeed=4;
for(let a=0;a<30;a++){const r=R.hireRobot(s,250,false);assert(r);assert(R.moveRobotFromMike(s,r.id,0,a));}
const picked=new Set(),stocked=new Map();
const canMove=(x,z,platformId,ladderId)=>!isBlocked(x,z,0,.34)&&!blockedEquipment(s,x,z,.34,{ignoreRobots:true,boardPlatformId:platformId,boardLadderId:ladderId});
for(let tick=0;tick<20000&&(stocked.size<30||[...stocked.values()].some(n=>n<3));tick++)for(const bot of s.robots){const id=R.botStep(s,bot,.1,canMove);if(bot.carry>0)picked.add(bot.id);if(id>=0)stocked.set(bot.id,(stocked.get(bot.id)||0)+1);}
for(let a=0;a<30;a++){const r=s.robots[a];assert(picked.has(r.id));assert((stocked.get(r.id)||0)>=3);console.log('PASS R1 robot '+(a+1)+'/30 pickup and repeated stocking');}
const restored=R.loadState(R.serialize(s));assert.equal(restored.robots.length,30);assert.deepEqual(restored.fill,s.fill);assert.equal(restored.fill.length*4,144000);
console.log('PASS exact Blender GLB checksum, material channels, pivots, '+triangles+' triangles, save preservation');
