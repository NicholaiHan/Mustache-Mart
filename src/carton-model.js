import * as THREE from 'three';
import {mountFixturePallet} from './mm-fixtures.js';
import {shippingLabelTexture} from './textures.js';

// Single packing-carton model shared by pickup inventory and backroom props.
// Presentation-only; there is no item creation or transfer logic in this file.
export function cartonMaterials(){
 return {
  cardboard:new THREE.MeshStandardMaterial({color:'#b9976b',roughness:.91}),
  light:new THREE.MeshStandardMaterial({color:'#d7b98e',roughness:.9}),
  tape:new THREE.MeshStandardMaterial({color:'#e9dfc9',roughness:.77}),
  label:new THREE.MeshStandardMaterial({color:'#f5f0dc',roughness:.95}),
  ink:new THREE.MeshStandardMaterial({color:'#46504c',roughness:.77}),
  wood:new THREE.MeshStandardMaterial({color:'#98734b',roughness:.91}),
  slat:new THREE.MeshStandardMaterial({color:'#694c36',roughness:.91})
 };
}
export function addPackedCarton({round,parent,x,y,z,materials,variant=0,scale=1}){
 const g=new THREE.Group();g.name='boxedInventoryCarton';g.position.set(x,y,z);g.scale.setScalar(scale);parent.add(g);
 // Treat all six cardboard faces, tape and labels as ONE proportional object.
 // The wide-store transform cannot stretch their offsets apart.
 g.userData.keepProportion=true;g.userData.cartonDimensions={width:1.02,height:.67,depth:.94};
 const R=(w,h,d,material,px,py,pz)=>{
  const mesh=round(w,h,d,material,g);mesh.position.set(px,py,pz);return mesh;
 };
 R(1.02,.67,.94,variant%3===0?materials.light:materials.cardboard,0,0,0);
 // Blender shipping carton: two closed flaps, narrow seam tape, end tape and printed label.
 R(.499,.006,.934,materials.light,-.253,.336,0);
 R(.499,.006,.934,materials.cardboard,.253,.336,0);
 R(.11,.006,.94,materials.tape,0,.342,0);
 for(const side of [-1,1])R(.11,.38,.004,materials.tape,0,.145,side*.472);
 const label=new THREE.Mesh(new THREE.PlaneGeometry(.30,.21),new THREE.MeshStandardMaterial({map:shippingLabelTexture(variant),roughness:.88,side:THREE.FrontSide}));
 label.name='blenderShippingLabel';label.position.set(-.20,-.005,-.479);label.rotation.y=Math.PI;g.add(label);
 g.userData.blenderCarton=true;
 return g;
}
export function addInventoryPallet({round,parent,materials,x=0,z=0,width=2.1,depth=1.82}){
 const g=new THREE.Group();g.name='boxedInventoryPallet';g.position.set(x,0,z);parent.add(g);
 // Preserve the entire wooden deck, feet, and nested packed cartons together.
 // Without this, widened aisles shrink each individual face but move boxes
 // apart, leaving malformed gaps and stretched inventory pallets.
 g.userData.keepProportion=true;g.userData.palletDimensions={width,depth};
 mountFixturePallet(g,width,depth);
 return g;
}
