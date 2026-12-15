import * as THREE from 'three';
import {mountR1Mustache} from './mm-r1-world.js';
import {decodeR1,R1_GLTF_SHA256} from './mm-r1-asset.mjs';
// The asset is decoded once before the game initializes. All geometry is the
// actual evaluated Blender export, not a substitute primitive model.
const {json:g,buffer,start,nodes}=await decodeR1();
const component={5123:Uint16Array,5126:Float32Array};
function accessor(i){
 const a=g.accessors[i],v=g.bufferViews[a.bufferView],T=component[a.componentType],size=a.type==='VEC3'?3:a.type==='SCALAR'?1:0;
 if(!T||!size||v.byteStride||a.sparse)throw Error('Unsupported R1 accessor');
 return new T(buffer,start+(v.byteOffset||0)+(a.byteOffset||0),a.count*size);
}
const own=o=>{o.userData.mmSessionShared=true;return o;};
const materials=g.materials.map(m=>{
 const p=m.pbrMetallicRoughness,coat=m.extensions?.KHR_materials_clearcoat,em=m.extensions?.KHR_materials_emissive_strength;
 const o=new THREE.MeshPhysicalMaterial({color:new THREE.Color().fromArray(p.baseColorFactor),metalness:p.metallicFactor,roughness:p.roughnessFactor,clearcoat:coat?.clearcoatFactor||0,clearcoatRoughness:coat?.clearcoatRoughnessFactor||0,emissive:new THREE.Color().fromArray(m.emissiveFactor||[0,0,0]),emissiveIntensity:em?.emissiveStrength??1,side:m.doubleSided?THREE.DoubleSide:THREE.FrontSide});
 o.name=m.name;return own(o);
});
// All variants retain the exact original exported Blender geometry. Only
// the intentional robot colorway materials differ, never cargo or status lamps.
const ACCENTS={orange:'#f49c32',blue:'#397fe0',green:'#68b840',red:'#d84a42',purple:'#9b65d9',yellow:'#f4c82e',pink:'#e681ad',teal:'#28b9b8',black:'#23282e',gold:'#e9ac31'};
const variantMaterials=new Map();
export function applyRobotColorway(root,variant='orange'){
 if(!Object.hasOwn(ACCENTS,variant))variant='orange';
 root.userData.robotVariant=variant;
 root.traverse(o=>{
  if(!o.isMesh||o.name==='repairBeacon')return;
  const src=o.material;if(!src?.name||Array.isArray(src))return;
  const accent=src.name.includes('Tangerine trim'),enamel=src.name.includes('Warm white molded polymer');
  if(variant==='orange'||(!accent&&!(variant==='gold'&&enamel)))return;
  const key=variant+'|'+src.name;let mat=variantMaterials.get(key);
  if(!mat){mat=own(src.clone());mat.name=src.name;mat.color.set(variant==='gold'?(enamel?'#f1c75b':'#bf7a18'):ACCENTS[variant]);if(variant==='gold'){mat.metalness=.82;mat.roughness=.25;mat.clearcoat=.34;}variantMaterials.set(key,mat);}
  o.material=mat;
 });return root;
}
function localMatrix(n){
 if(n.matrix)return new THREE.Matrix4().fromArray(n.matrix);
 return new THREE.Matrix4().compose(new THREE.Vector3().fromArray(n.translation||[0,0,0]),new THREE.Quaternion().fromArray(n.rotation||[0,0,0,1]),new THREE.Vector3().fromArray(n.scale||[1,1,1]));
}
const excluded=new Set(['stockerArm-1','stockerArm1','crate']);
const templates=new Map();
function subassembly(name){
 if(templates.has(name))return templates.get(name);
 const headOnly=name==='R1Helmet',torsoOnly=name==='R1Torso';const index=nodes.get(headOnly||torsoOnly?'liftBody':name);if(index===undefined)throw Error('Missing '+name);
 const batches=new Map();
 function visit(i,matrix,isRoot=false){
  const n=g.nodes[i],key=n.extras?.game_node||n.name;
  if(!isRoot&&excluded.has(key))return;
  const transform=isRoot?matrix:matrix.clone().multiply(localMatrix(n)),normalMatrix=new THREE.Matrix3().getNormalMatrix(transform);
  if(n.mesh!==undefined&&(!headOnly||/^(Continuous helmet|Glowing cyan happy eye|Eye stroke cap|Integrated orange ear module)/.test(n.name))&&(!torsoOnly||/^Smooth tapered upper torso/.test(n.name)))for(const p of g.meshes[n.mesh].primitives){
   if((p.mode??4)!==4)throw Error('Expected triangles');
   const pos=accessor(p.attributes.POSITION),normal=accessor(p.attributes.NORMAL),indices=accessor(p.indices);
   let b=batches.get(p.material);if(!b){b={pos:[],normal:[],indices:[],material:materials[p.material]};batches.set(p.material,b);}
   const offset=b.pos.length/3,v=new THREE.Vector3(),nn=new THREE.Vector3();
   for(let j=0;j<pos.length;j+=3){v.fromArray(pos,j).applyMatrix4(transform);nn.fromArray(normal,j).applyMatrix3(normalMatrix).normalize();b.pos.push(v.x,v.y,v.z);b.normal.push(nn.x,nn.y,nn.z);}
   for(const k of indices)b.indices.push(offset+k);
  }
  for(const child of n.children||[])visit(child,transform);
 }
 visit(index,new THREE.Matrix4(),true);
 const out=[...batches.values()].map(b=>{
  const geom=own(new THREE.BufferGeometry());
  geom.setAttribute('position',new THREE.Float32BufferAttribute(b.pos,3));geom.setAttribute('normal',new THREE.Float32BufferAttribute(b.normal,3));geom.setIndex(b.indices);geom.computeBoundingBox();geom.computeBoundingSphere();
  return {geometry:geom,material:b.material};
 });templates.set(name,out);return out;
}
function mount(parent,name,displayName=name){
 const group=new THREE.Group();group.name=displayName;const n=g.nodes[nodes.get(name)];localMatrix(n).decompose(group.position,group.quaternion,group.scale);parent.add(group);
 for(const b of subassembly(name)){const m=new THREE.Mesh(b.geometry,b.material);m.name=b.material.name;group.add(m);}
 return group;
}
function single(parent,name,uniqueMaterial=false){
 const a=subassembly(name);if(a.length!==1)throw Error('Expected single material '+name);
 const m=new THREE.Mesh(a[0].geometry,uniqueMaterial?a[0].material.clone():a[0].material);
 if(uniqueMaterial)delete m.material.userData.mmSessionShared;
 m.name=name;localMatrix(g.nodes[nodes.get(name)]).decompose(m.position,m.quaternion,m.scale);parent.add(m);return m;
}
export function makeReferenceStocker(world,robot){
 const root=new THREE.Group();root.name='blenderStocker';root.userData.keepProportion=true;root.userData.blenderStocker=true;root.userData.referenceStocker=true;root.userData.assetSHA256=R1_GLTF_SHA256;
 world.add(root);mount(root,'StockerBase','blenderStocker:StockerBase');
 const upper=mount(root,'liftBody');mountR1Mustache(upper);
 for(const side of [-1,1]){const arm=mount(upper,'stockerArm'+side);arm.rotation.x=robot.carry>0?0:.24;}
 const crate=mount(upper,'crate');crate.visible=robot.carry>0;
 single(root,'liftingJack');
 const lamp=single(root,'repairBeacon',true);lamp.material.color.set(robot.broken?'#f04a3d':'#56e583');lamp.material.emissive.copy(lamp.material.color);
 root.position.set(robot.x,Math.max(0,robot.liftY||0),robot.z);return applyRobotColorway(root,robot.variant);
}
export function r1AssetStats(){return {sha:R1_GLTF_SHA256,nodes:g.nodes.length,sourceMeshes:g.meshes.length,materials:g.materials.length,triangles:[...templates.values()].flat().reduce((n,b)=>n+b.geometry.index.count/3,0)};}

// The exact same approved helmet and arm geometry is reused in the manager
// and wrecked variant, rather than building unrelated robot faces.
export function mountR1Head(parent,scale=1,angle=0){
 const pivot=new THREE.Group();pivot.name='R1 helmet';pivot.scale.setScalar(scale);pivot.rotation.y=angle;parent.add(pivot);
 const source=new THREE.Group();source.position.y=-1.61;pivot.add(source);
 for(const b of subassembly('R1Helmet')){const mesh=new THREE.Mesh(b.geometry,b.material);mesh.name=b.material.name;source.add(mesh);}
 const mark=mountR1Mustache(source);return pivot;
}
export function mountR1ServiceArm(parent,side,scale=1){
 const p=mount(parent,'stockerArm'+(-side));p.name='mikeArm'+side;p.position.set(side*.68,2.05,.05);p.rotation.y=Math.PI;p.rotation.x=.24;p.scale.setScalar(scale);return p;
}

export function mountR1WreckBody(parent){
 mount(parent,'StockerBase','wreckedR1Base');
 const upper=new THREE.Group();upper.name='wreckedR1Torso';upper.rotation.z=-.12;parent.add(upper);
 for(const b of subassembly('R1Torso'))upper.add(new THREE.Mesh(b.geometry,b.material));return upper;
}
