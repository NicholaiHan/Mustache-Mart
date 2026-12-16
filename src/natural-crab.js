import * as THREE from 'three';

// Organic crab model. Render-only: combat, stocking, damage and saves are owned
// by rules.mjs. Natural shell, articulated chitin legs and muscular claws use
// shared materials, so refining the creature never changes game state.
export function createNaturalCrab({getWorld,tamed=false}){
 const root=new THREE.Group();
 root.name='megaRobotCrab'; // Retained historic scene identifier for dev QA.
 getWorld().add(root);
 const shell=new THREE.MeshPhysicalMaterial({color:'#80503b',roughness:.46,metalness:0,clearcoat:.13,clearcoatRoughness:.54,flatShading:false});
 const rusty=new THREE.MeshStandardMaterial({color:'#75452e',roughness:.53,metalness:0});
 const warm=new THREE.MeshStandardMaterial({color:'#a4653d',roughness:.49,metalness:0});
 const pale=new THREE.MeshStandardMaterial({color:'#c6a17c',roughness:.62,metalness:0});
 const underside=new THREE.MeshStandardMaterial({color:'#e0b899',roughness:.70,metalness:0});
 const joints=new THREE.MeshStandardMaterial({color:'#753b2b',roughness:.66,metalness:0});
 const ebony=new THREE.MeshStandardMaterial({color:'#211913',roughness:.16,metalness:0});
 const glint=new THREE.MeshStandardMaterial({color:'#f5dfbd',roughness:.39,metalness:0});
 // Deterministic organic cuticle microtexture: pores, shallow growth lines,
 // and uneven chitin, not metal panels or separate spherical decorations.
 const size=128,data=new Uint8Array(size*size*4);let seed=0x8e97c3;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  const v=Math.max(0,Math.min(255,183+(seed>>>26)+6*Math.sin(x*.20+y*.17)+4*Math.sin(y*.62+Math.sin(x*.21)))),k=(y*size+x)*4;
  data[k]=data[k+1]=data[k+2]=v;data[k+3]=255;
 }
 const cuticle=new THREE.DataTexture(data,size,size);cuticle.wrapS=cuticle.wrapT=THREE.RepeatWrapping;
 cuticle.magFilter=THREE.LinearFilter;cuticle.minFilter=THREE.LinearFilter;cuticle.needsUpdate=true;
 for(const mat of [shell,rusty,warm,pale,underside,joints]){mat.bumpMap=cuticle;mat.bumpScale=.038;}
 const sphere=new THREE.SphereGeometry(1,36,24);
 function ellipsoid(parent,name,material,x,y,z,sx,sy,sz){
  const mesh=new THREE.Mesh(sphere,material);mesh.name=name;
  mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);
  mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
 }
 // Rounded, tapered cuticle segments curve naturally rather than appearing
 // as hydraulic cylinders. The rig's hip and claw pivots are unchanged.
 function branch(parent,name,material,a,b,r1,r2){
  const from=new THREE.Vector3(...a),to=new THREE.Vector3(...b),axis=to.clone().sub(from),length=axis.length();
  const points=[new THREE.Vector2(0,0)];
  for(let i=0;i<=10;i++){
   const t=.012+.976*i/10;
   // Nearly straight tapered exoskeletal segments, not inflated sausages.
   const width=(r1*(1-t)+r2*t)*(.94+.045*Math.sin(Math.PI*t));
   points.push(new THREE.Vector2(width,length*t));
  }
  points.push(new THREE.Vector2(0,length));
  const geo=new THREE.LatheGeometry(points,24);
  const attr=geo.attributes.position,curve=Math.min(length*.09,Math.max(r1,r2)*.33);
  for(let i=0;i<attr.count;i++){
   const t=attr.getY(i)/length;
   attr.setX(i,attr.getX(i)+curve*Math.sin(Math.PI*t));
   attr.setZ(i,attr.getZ(i)*(.72+.12*Math.sin(Math.PI*t)));
  }
  attr.needsUpdate=true;geo.computeVertexNormals();geo.computeBoundingSphere();
  const mesh=new THREE.Mesh(geo,material);mesh.name=name;mesh.position.copy(from);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),axis.normalize());
  mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
 }
 // A natural crab silhouette with broad shoulders and a tapered hind edge.
 const outline=[
  [-2.15,-1.34],[-1.47,-1.77],[-.68,-1.99],[-.32,-1.84],[.32,-1.84],[.68,-1.99],
  [1.47,-1.77],[2.15,-1.34],[2.77,-.90],[2.91,-.44],[2.78,.05],
  [2.55,.87],[1.72,1.58],[.64,1.91],[-.64,1.91],[-1.72,1.58],
  [-2.55,.87],[-2.78,.05],[-2.91,-.44],[-2.77,-.90]
 ];
 // Shared vertices and intermediate contour rings create a gently domed,
 // broad crab carapace with smooth normals instead of triangular facets.
 const perimeter=new THREE.CatmullRomCurve3(outline.map(([x,z])=>new THREE.Vector3(x,0,z)),true,'centripetal');
 const count=144,positions=[0,4.24,.02],colors=[] ,indices=[];
 const base=new THREE.Color('#80503b');
 const tint=(x,y,z)=>{const m=.92+.035*Math.sin(x*1.8+z*2.1)+.025*Math.sin(z*5.7-x*4.2);const edge=Math.min(1,Math.abs(x)/2.9);const v=base.clone().lerp(new THREE.Color('#b67d53'),Math.max(0,(y-3.75)*.38)).lerp(new THREE.Color('#683c26'),edge*.28).multiplyScalar(m*(.82+.18*(y-3.17)/1.15));colors.push(v.r,v.g,v.b);};
 tint(0,4.24,.02);
 const rings=[[.16,4.24],[.32,4.22],[.49,4.18],[.64,4.14],[.78,4.06],[.88,3.98],[.96,3.87],[1,3.75],[.992,3.68],[.96,3.48],[.73,3.27]];
 for(const [scale,y] of rings)for(let n=0;n<count;n++){
  const p=perimeter.getPoint(n/count),x=p.x*scale,z=p.z*scale;
  const crown=Math.max(0,1-Math.abs(y-4.02)*2);const ridge=.075*Math.cos(x*2.4+Math.sin(z*1.5))+.040*Math.sin(z*3.7);const edge=scale>.94?.028*Math.cos(n/count*Math.PI*36):0;const yy=y-.035*Math.abs(z)+ridge*crown+edge;positions.push(x*(1+edge*.18),yy,z*(1+edge*.18));tint(x,yy,z);
 }
 for(let n=0;n<count;n++){const next=(n+1)%count;indices.push(0,1+next,1+n);}
 for(let ring=0;ring<rings.length-1;ring++)for(let n=0;n<count;n++){
  const a=1+ring*count+n,b=1+ring*count+(n+1)%count,c=a+count,d=b+count;indices.push(a,b,d,a,d,c);
 }
 const bottom=positions.length/3;positions.push(0,3.17,.05);tint(0,3.17,.05);
 for(let n=0;n<count;n++)indices.push(bottom,1+(rings.length-1)*count+n,1+(rings.length-1)*count+(n+1)%count);
 const shellGeo=new THREE.BufferGeometry();
 shellGeo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
 shellGeo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
 const uv=[];for(let i=0;i<positions.length;i+=3)uv.push(positions[i]/6+.5,positions[i+2]/5+.5);
 shellGeo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
 shellGeo.setIndex(indices);shellGeo.computeVertexNormals();
 const shellBodyMaterial=shell.clone();
 shellBodyMaterial.side=THREE.DoubleSide;
 shellBodyMaterial.flatShading=false;
 shellBodyMaterial.color.set('#ffffff');shellBodyMaterial.vertexColors=true;
 const mainShell=new THREE.Mesh(shellGeo,shellBodyMaterial);
 mainShell.name='naturalCrabShell';mainShell.castShadow=true;mainShell.receiveShadow=true;root.add(mainShell);
 // Subtle continuous seam lines trace the natural armored carapace. The
 // shell itself carries the color and texture: NO round plates or beads.
 // No raised mechanical seam bars: color and bump detail follow the shell itself.
 ellipsoid(root,'naturalCrabUnderside',underside,0,3.13,.09,2.48,.30,1.83);
 // Flattened, overlapping abdominal plates on the underside rather than a round belly.
 for(let i=0;i<5;i++){const z=.16+i*.28,w=1.34-i*.15;const plate=ellipsoid(root,'naturalCrabAbdominalPlate',i%2?pale:underside,0,2.86+i*.022,z,w,.085,.28);plate.rotation.x=-.045*i;}
 branch(root,'naturalCrabFrontRim',warm,[-2.29,3.55,-1.18],[2.29,3.55,-1.18],.16,.16);
 // Carapace rim is a continuous smooth chitin edge, not rows of balls.
 // The curved carapace carries natural mottled highlights.
 for(const side of [-1,1]){
  // Two eyes on organic stalks and wet-looking black pupils.
  const eye=new THREE.Group();eye.name='crabEyeStalk';root.add(eye);
  eye.position.set(side*1.43,3.65,-1.48);
  branch(eye,'eyestalk',warm,[0,0,0],[side*.09,.52,-.18],.12,.15);
  ellipsoid(eye,'eyebulb',warm,side*.09,.53,-.23,.22,.19,.23);
  ellipsoid(eye,'livingEye',ebony,side*.09,.55,-.40,.165,.15,.095);
  ellipsoid(eye,'eyeReflection',glint,side*.13,.59,-.48,.026,.021,.010);
 }
 // Six flexible mouthparts around the mandibles.
 for(let i=0;i<6;i++){
  const x=(i-2.5)*.25;
  const feeler=ellipsoid(root,'movingCrabMouthpart',i%2?pale:warm,
   x,2.92,-1.86,.10,.32,.11);
  feeler.rotation.z=(i-2.5)*.13;
 }
 const legs=[];
 for(const side of [-1,1])for(let i=0;i<4;i++){
  const z=-1.25+i*.86,hip=new THREE.Group();
  hip.name='naturalCrabWalkingLeg';hip.position.set(side*2.22,3.22,z);root.add(hip);
  ellipsoid(hip,'legCoxa',rusty,side*.13,0,0,.30,.22,.29);
  // Thick muscular crab legs with articulated joints and a tapered walking tip.
  const merusEnd=[side*(1.03+.10*Math.sin(i)),.60,(i-1.5)*.26];
  const elbow=[side*(2.02+.14*Math.sin(i)),.27,(i-1.5)*.43];
  const ankle=[side*2.60,-1.76,(i-1.5)*.43];
  const foot=[side*2.69,-3.04,(i-1.5)*.45];
  branch(hip,'legMerus',warm,[side*.12,0,0],merusEnd,.38,.29);
  ellipsoid(hip,'legJoint',joints,...merusEnd,.20,.18,.20);
  branch(hip,'legCarpus',shell,merusEnd,elbow,.31,.23);
  ellipsoid(hip,'legKnee',rusty,...elbow,.19,.18,.20);
  branch(hip,'legPropodus',warm,elbow,ankle,.25,.14);
  ellipsoid(hip,'legAnkle',joints,...ankle,.12,.11,.12);
  branch(hip,'legDactylus',rusty,ankle,foot,.14,.025);
   legs.push({joint:hip,index:i,side});
 }
 const jaws=[];
 for(const side of [-1,1]){
  const arm=new THREE.Group();arm.name='livingCrabClaw';root.add(arm);
  arm.position.set(side*1.94,3.05,-1.39);
  // A large crusher on the right, a narrow cutter on the left.
  if(side===1){arm.scale.set(1.18,1.14,1.16);arm.userData.crusherClaw=true;}
  else{arm.scale.set(1.04,1.08,1.08);arm.userData.cutterClaw=true;}
  ellipsoid(arm,'clawShoulder',rusty,side*.13,0,0,.38,.31,.36);
  branch(arm,'clawArm',warm,[side*.11,0,0],[side*1.24,-.15,-.72],.55,.43);
  // Broad flattened chela with a continuous tapered shoulder and squared wrist.
  const palm=branch(arm,'clawPalm',shell,[side*.91,-.15,-.60],[side*2.05,-.15,-1.40],.66,.53);
  const attr=palm.geometry.attributes.position;for(let j=0;j<attr.count;j++){const x=attr.getX(j),z=attr.getZ(j);attr.setX(j,Math.sign(x)*Math.pow(Math.abs(x),.92));attr.setZ(j,z*.76);}attr.needsUpdate=true;palm.geometry.computeVertexNormals();palm.geometry.computeBoundingSphere();
  // Two independently curving cuticle fingers taper toward pointed ends.
  for(const sign of [-1,1]){
   const grip=new THREE.Group();grip.name='crabOrganicPincerFinger';grip.userData.pincerSign=sign;
   grip.position.set(side*1.93,-.15+sign*.25,-1.34);arm.add(grip);
   const b=[side*.26,sign*.32,-.49],c=[side*.34,sign*.055,-1.17];
   branch(grip,'curvingClawFinger',sign===1?shell:warm,[0,0,0],b,.29,.21);
   branch(grip,'taperedClawTip',sign===1?shell:warm,b,c,.21,.035);
   for(let n=0;n<3;n++){
    const tx=side*(.14+n*.11),ty=sign*(.24-n*.013),tz=-.31-n*.18;
    branch(grip,'pincerTooth',underside,[tx,ty,tz],[tx-side*.045,ty-sign*.12,tz-.035],.083,.015);
   }
  }
  jaws.push(arm);
 }
 // Natural cuticle markings belong to the continuous carapace material.
 // No round shell nodules, rings, spots, oval gill decals or pincer beads.
 // Tough, attached mandibles and defined brow remain anatomical, not trim.
 const blackShell=new THREE.MeshStandardMaterial({color:'#53231e',roughness:.94,metalness:0});
 for(const side of [-1,1]){
  branch(root,'naturalCrabMandiblePlate',underside,[side*.63,3.06,-1.98],
   [side*.75,2.83,-2.23],.17,.085);
  const brow=ellipsoid(root,'naturalCrabHeavyBrow',blackShell,
   side*1.45,4.03,-1.72,.35,.075,.14);
  brow.rotation.z=-side*.14;
 }
 // A tamed crab gets a simple leather riding pad and rope grip, never
 // robotic armor or an engine. Saddle is cosmetic; purchasing controls AI.
 if(tamed){
  const leather=new THREE.MeshStandardMaterial({color:'#514037',roughness:.93,metalness:0});
  const rope=new THREE.MeshStandardMaterial({color:'#ad956d',roughness:.97,metalness:0});
  const pad=ellipsoid(root,'crabKingRidingSaddle',leather,0,4.28,.40,1.24,.23,1.13);
  pad.rotation.x=.05;
  for(const side of [-1,1]){
   const strap=ellipsoid(root,'crabKingRopeStrap',rope,side*1.11,4.13,.43,.075,.18,1.05);
   strap.rotation.z=side*.09;
  }
  const handle=new THREE.Mesh(new THREE.TorusGeometry(.38,.057,8,22,Math.PI),rope);
  handle.name='crabKingSaddleHandle';handle.rotation.x=Math.PI/2;
  handle.position.set(0,4.61,-.23);root.add(handle);
 }
 root.userData.tamed=tamed;
 root.userData.legs=legs;root.userData.jaws=jaws;
 root.userData.warningLights=[]; // Living crab has no robotic warning LEDs.
 root.userData.organicCrab=true;
 root.userData.detailStats={legs:8,claws:2,organic:true,metalParts:0};
 return root;
}
