import * as THREE from 'three';

// Organic crab model. Render-only: combat, stocking, damage and saves are owned
// by rules.mjs. Natural shell, articulated chitin legs and muscular claws use
// shared materials, so refining the creature never changes game state.
export function createNaturalCrab({getWorld,tamed=false}){
 const root=new THREE.Group();
 root.name='megaRobotCrab'; // Retained historic scene identifier for dev QA.
 getWorld().add(root);
 const shell=new THREE.MeshPhysicalMaterial({color:'#a86a42',roughness:.44,metalness:0,clearcoat:.15,clearcoatRoughness:.50,flatShading:false});
 const rusty=new THREE.MeshStandardMaterial({color:'#79513b',roughness:.51,metalness:0});
 const warm=new THREE.MeshStandardMaterial({color:'#a97b50',roughness:.48,metalness:0});
 const pale=new THREE.MeshStandardMaterial({color:'#d2b58a',roughness:.56,metalness:0});
 const underside=new THREE.MeshStandardMaterial({color:'#c5aa87',roughness:.68,metalness:0});
 const joints=new THREE.MeshStandardMaterial({color:'#5e4236',roughness:.73,metalness:0});
 const ebony=new THREE.MeshStandardMaterial({color:'#191a14',roughness:.24,metalness:0});
 const glint=new THREE.MeshStandardMaterial({color:'#f5dfbd',roughness:.39,metalness:0});
 // Deterministic organic cuticle microtexture: pores, shallow growth lines,
 // and uneven chitin, not metal panels or separate spherical decorations.
 const size=256,data=new Uint8Array(size*size*4),roughData=new Uint8Array(size*size*4);let seed=0x8e97c3;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  const grain=(seed>>>24)/255, pore=grain<.09?-.18:0, waves=.07*Math.sin(x*.19+y*.13)+.04*Math.sin(y*.42+Math.sin(x*.17));
  const v=Math.round(255*THREE.MathUtils.clamp(.62+grain*.12+pore+waves,0,1)),k=(y*size+x)*4;
  data[k]=data[k+1]=data[k+2]=v;data[k+3]=255;
  roughData[k]=roughData[k+1]=roughData[k+2]=Math.round(255*(.72+.24*grain));roughData[k+3]=255;
 }
 const cuticle=new THREE.DataTexture(data,size,size);cuticle.wrapS=cuticle.wrapT=THREE.RepeatWrapping;
 cuticle.magFilter=THREE.LinearFilter;cuticle.minFilter=THREE.LinearFilter;cuticle.needsUpdate=true;
 const roughnessMap=new THREE.DataTexture(roughData,size,size);roughnessMap.wrapS=roughnessMap.wrapT=THREE.RepeatWrapping;roughnessMap.magFilter=THREE.LinearFilter;roughnessMap.minFilter=THREE.LinearFilter;roughnessMap.needsUpdate=true;
 for(const mat of [shell,rusty,warm,pale,underside,joints]){mat.bumpMap=cuticle;mat.bumpScale=.022;mat.roughnessMap=roughnessMap;}
 const sphere=new THREE.SphereGeometry(1,32,24);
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
   const t=.035+.93*i/10;
   const width=(r1*(1-t)+r2*t)*(.89+.23*Math.sin(Math.PI*t));
   points.push(new THREE.Vector2(width,length*t));
  }
  points.push(new THREE.Vector2(0,length));
  const geo=new THREE.LatheGeometry(points,24);
  const attr=geo.attributes.position,curve=Math.min(length*.09,Math.max(r1,r2)*.33);
  for(let i=0;i<attr.count;i++){
   const t=attr.getY(i)/length;
   attr.setX(i,attr.getX(i)+curve*Math.sin(Math.PI*t));
   attr.setZ(i,attr.getZ(i)*(.86+.12*Math.sin(Math.PI*t)));
  }
  attr.needsUpdate=true;geo.computeVertexNormals();geo.computeBoundingSphere();
  const mesh=new THREE.Mesh(geo,material);mesh.name=name;mesh.position.copy(from);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),axis.normalize());
  mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
 }
 // Continuous swept, flattened cuticle sections. Unlike a stack of
 // overlapping capsules, each palm and finger has one uninterrupted mesh.
 function sculpt(parent,name,mat,sections,segments=36,sides=24){
  const centers=sections.map(s=>new THREE.Vector3(...s.slice(0,3))),curve=new THREE.CatmullRomCurve3(centers,false,'centripetal');
  const widths=new THREE.CatmullRomCurve3(sections.map((s,i)=>new THREE.Vector3(s[3],s[4],i)),false,'catmullrom',.35);
  const p=[],uv=[],idx=[],colors=[];const base=new THREE.Color(0xffffff),edge=new THREE.Color('#ceb48c');
  for(let i=0;i<=segments;i++){
   const t=i/segments,center=curve.getPoint(t),tangent=curve.getTangent(t).normalize(),across=new THREE.Vector3(0,1,0).cross(tangent).normalize(),up=tangent.clone().cross(across).normalize();
   if(across.lengthSq()<.1){across.set(1,0,0);up.copy(tangent).cross(across).normalize();}
   const radii=widths.getPoint(t),w=Math.max(.007,radii.x),h=Math.max(.007,radii.y);
   for(let j=0;j<sides;j++){
    const a=j/sides*Math.PI*2,point=center.clone().addScaledVector(across,w*Math.cos(a)).addScaledVector(up,h*Math.sin(a));p.push(point.x,point.y,point.z);uv.push(j/sides,t);
    const shade=base.clone().lerp(edge,Math.max(0,-Math.sin(a))*.26+t*.12).multiplyScalar(.91+.055*Math.sin(t*19+Math.cos(a)*2));colors.push(shade.r,shade.g,shade.b);
   }
  }
  for(let i=0;i<segments;i++)for(let j=0;j<sides;j++){const a=i*sides+j,b=i*sides+(j+1)%sides,d=(i+1)*sides+j,e=(i+1)*sides+(j+1)%sides;idx.push(a,b,d,b,e,d);}
  for(const end of [0,segments]){const k=p.length/3,center=centers[end?centers.length-1:0];p.push(center.x,center.y,center.z);uv.push(.5,end?1:0);colors.push(1,1,1);for(let j=0;j<sides;j++){const a=end*sides+j,b=end*sides+(j+1)%sides;idx.push(k,...(end?[a,b]:[b,a]));}}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.setIndex(idx);geo.computeVertexNormals();geo.computeBoundingSphere();
  const material=mat.clone();material.vertexColors=true;
  const mesh=new THREE.Mesh(geo,material);mesh.name=name;mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
 }
 // A natural crab silhouette with broad shoulders and a tapered hind edge.
 const outline=[
  [-2.25,-1.38],[-1.58,-1.85],[-.86,-1.84],[-.48,-2.03],[0,-1.94],[.48,-2.03],[.86,-1.84],[1.58,-1.85],[2.25,-1.38],[2.70,-.77],[2.79,-.12],[2.53,.72],[1.84,1.43],[.80,1.79],[-.80,1.79],[-1.84,1.43],[-2.53,.72],[-2.79,-.12],[-2.70,-.77]
 ];
 // Shared vertices and intermediate contour rings create a gently domed,
 // broad crab carapace with smooth normals instead of triangular facets.
 const perimeter=new THREE.CatmullRomCurve3(outline.map(([x,z])=>new THREE.Vector3(x,0,z)),true,'centripetal');
 const count=144,positions=[0,4.30,.02],colors=[] ,indices=[];
 const base=new THREE.Color('#946a44'),brown=new THREE.Color('#654735'),ochre=new THREE.Color('#c59c66'),rust=new THREE.Color('#a34d35');
 const tint=(x,y,z)=>{const m=.5+.24*Math.sin(x*2.3+z*2.9)+.16*Math.sin(z*7.7-x*5.8)+.10*Math.cos(x*13.7+z*9.2);const rim=Math.max(0,(Math.abs(x)-1.75)*.6);const v=base.clone().lerp(brown,THREE.MathUtils.clamp(m*.55,0,.6)).lerp(ochre,Math.max(0,(y-3.85)*.6)).lerp(rust,rim*.65);colors.push(v.r,v.g,v.b);};
 tint(0,4.30,.02);
 const rings=[[.12,4.30],[.24,4.31],[.37,4.30],[.49,4.28],[.60,4.23],[.70,4.18],[.79,4.10],[.86,4.02],[.93,3.94],[.97,3.88],[1,3.82],[.995,3.69],[.97,3.49],[.91,3.32],[.72,3.23]];
 for(const [scale,y] of rings)for(let n=0;n<count;n++){
  const p=perimeter.getPoint(n/count),x=p.x*scale,z=p.z*scale;
  const groove=-.075*Math.exp(-Math.pow((Math.abs(x)-(.66+.34*z))/.17,2))*Math.exp(-Math.pow((z+.05)/1.35,2));
  const lobe=.052*Math.exp(-Math.pow((Math.abs(x)-1.6)/.62,2)-Math.pow((z+.25)/.8,2));
  const yy=y-.035*Math.abs(z)+(scale<.97&&y>3.9?groove+lobe:0);positions.push(x,yy,z);tint(x,yy,z);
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
 ellipsoid(root,'naturalCrabUnderside',underside,0,3.02,.09,2.53,.56,2.09);
 // Flattened, segmented ventral plates tucked under the carapace.
 for(let i=0;i<5;i++){const plate=ellipsoid(root,'naturalCrabVentralPlate',i%2?pale:underside,0,2.67+i*.045,.90-i*.38,1.04-i*.10,.12,.39);plate.rotation.x=-.11;}
 // Carapace rim is a continuous smooth chitin edge, not rows of balls.
 // The curved carapace carries natural mottled highlights.
 for(const side of [-1,1]){
  // Two eyes on organic stalks and wet-looking black pupils.
  const eye=new THREE.Group();eye.name='crabEyeStalk';root.add(eye);
  eye.position.set(side*1.13,3.73,-1.59);
  branch(eye,'eyestalk',rusty,[0,0,0],[side*.13,.39,-.20],.115,.13);
  ellipsoid(eye,'eyebulb',warm,side*.13,.40,-.24,.21,.20,.19);
  ellipsoid(eye,'livingEye',ebony,side*.13,.43,-.35,.185,.17,.15);
  ellipsoid(eye,'eyeReflection',glint,side*.18,.49,-.47,.028,.023,.012);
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
  ellipsoid(hip,'legCoxa',rusty,side*.13,0,0,.47,.35,.42);
  // Thick muscular crab legs with articulated joints and a tapered walking tip.
  const merusEnd=[side*1.10,.42,(i-1.5)*.24];
  const elbow=[side*2.08,.10,(i-1.5)*.48];
  const ankle=[side*2.53,-1.63,(i-1.5)*.62];
  const foot=[side*2.68,-3.18,(i-1.5)*.70];
  const sub=(a,b)=>a.map((v,k)=>v-b[k]);
  branch(hip,'legMerus',warm,[side*.12,0,0],merusEnd,.36,.27);
  const knee=new THREE.Group();knee.name='crabArticulatedKnee';knee.position.set(...merusEnd);hip.add(knee);
  ellipsoid(knee,'legJoint',joints,0,0,0,.28,.22,.25);
  branch(knee,'legCarpus',shell,[0,0,0],sub(elbow,merusEnd),.29,.23);
  const lower=new THREE.Group();lower.name='crabArticulatedLowerLeg';lower.position.set(...sub(elbow,merusEnd));knee.add(lower);
  ellipsoid(lower,'legKnee',rusty,0,0,0,.24,.21,.24);
  branch(lower,'legPropodus',warm,[0,0,0],sub(ankle,elbow),.245,.14);
  const toe=new THREE.Group();toe.name='crabArticulatedFoot';toe.position.set(...sub(ankle,elbow));lower.add(toe);
  ellipsoid(toe,'legAnkle',joints,0,0,0,.15,.16,.14);
  branch(toe,'legDactylus',rusty,[0,0,0],sub(foot,ankle),.14,.025);
  legs.push({joint:hip,knee,lower,toe,tip:new THREE.Vector3(...sub(foot,ankle)),index:i,side});
 }
 const jaws=[];
 for(const side of [-1,1]){
  const arm=new THREE.Group();arm.name='livingCrabClaw';root.add(arm);
  arm.position.set(side*1.94,3.05,-1.39);
  // A large crusher on the right, a narrow cutter on the left.
  if(side===1){arm.scale.set(1.18,1.14,1.16);arm.userData.crusherClaw=true;}
  else{arm.scale.set(1.04,1.08,1.08);arm.userData.cutterClaw=true;}
  ellipsoid(arm,'clawShoulder',rusty,side*.13,0,0,.59,.50,.52);
  branch(arm,'clawArm',warm,[side*.11,0,0],[side*1.24,-.15,-.72],.55,.43);
  const S=(x,y,z,w,h)=>[side*x,y,z,w,h];
  // A biological chela: the fixed finger grows continuously from the palm;
  // only the opposing dactyl moves about its real hinge. Both curve inward.
  sculpt(arm,'clawPalm',shell,[S(.85,-.13,-.52,.30,.31),S(1.22,-.13,-.79,.65,.51),S(1.56,-.13,-1.06,.73,.55),S(1.94,-.13,-1.35,.46,.38),S(2.28,-.13,-1.70,.25,.23),S(2.33,-.13,-1.99,.14,.13),S(2.20,-.13,-2.26,.009,.009)],44,28);
  const grip=new THREE.Group();grip.name='crabOrganicPincerFinger';grip.userData.pincerSign=side;grip.position.set(side*1.37,-.13,-1.40);arm.add(grip);
  ellipsoid(grip,'pincerHinge',rusty,0,0,0,.34,.30,.31);
  sculpt(grip,'curvingClawFinger',shell,[S(0,0,0,.27,.29),S(.16,0,-.25,.23,.23),S(.44,0,-.54,.18,.17),S(.72,0,-.77,.12,.12),S(.83,0,-.86,.008,.008)],32,24);
  for(let n=0;n<3;n++){
   const x=.23+n*.16,z=-.29-n*.15;
   ellipsoid(grip,'pincerTooth',pale,side*(x+.12),0,z,.09,.095,.095);
  }
  arm.userData.movablePincer=grip;
  jaws.push(arm);
 }
 // Natural cuticle markings belong to the continuous carapace material.
 // No round shell nodules, rings, spots, oval gill decals or pincer beads.
 // Tough, attached mandibles and defined brow remain anatomical, not trim.
 
 for(const side of [-1,1]){
  branch(root,'naturalCrabMandiblePlate',underside,[side*.63,3.06,-1.98],
   [side*.75,2.83,-2.23],.17,.085);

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
 root.userData.detailStats={legs:8,claws:2,organic:true,metalParts:0,anatomyRevision:3,articulatedKnees:8,articulatedFeet:8,continuousChelae:2};
 return root;
}

// Renderer-only gait: the joint chain bends independently, and a small
// analytic roll correction keeps the tip at the intended ground height.
// Travel phase follows actual distance, not an endless idle walk cycle.
export function poseNaturalCrab(root,{now=0,moving=0,distance=0,striking=false}={}){
 const phase=distance*2.7,amount=THREE.MathUtils.clamp(moving,0,1),time=now*.001;
 for(const leg of root.userData.legs||[]){
  const t=phase+((leg.index+(leg.side===1?1:0))%2)*Math.PI+leg.index*.13;
  const wave=Math.sin(t),lift=Math.max(0,wave)*.30*amount;
  leg.knee.rotation.y=.085*Math.cos(t)*amount;
  leg.lower.rotation.z=leg.side*.11*wave*amount;
  leg.toe.rotation.z=-leg.side*.09*wave*amount;
  const p=leg.tip.clone().applyEuler(leg.toe.rotation).add(leg.toe.position)
    .applyEuler(leg.lower.rotation).add(leg.lower.position)
    .applyEuler(leg.knee.rotation).add(leg.knee.position);
  const target=.045+lift-leg.joint.position.y;
  let roll=0;
  for(let n=0;n<4;n++){const y=p.x*Math.sin(roll)+p.y*Math.cos(roll),d=p.x*Math.cos(roll)-p.y*Math.sin(roll);if(Math.abs(d)<.2)break;roll=THREE.MathUtils.clamp(roll+(target-y)/d,-.22,.22);}
  leg.joint.rotation.order='YXZ';
  leg.joint.rotation.set(0,leg.side*.10*Math.cos(t)*amount,roll);
 }
 for(const claw of root.userData.jaws||[]){
  const side=claw.userData.crusherClaw?1:-1;
  claw.rotation.y=side*(.025+.035*Math.sin(time*1.4))+(striking?side*.44*Math.sin(time*8):0);
  claw.rotation.z=side*(.025+.025*Math.sin(time*1.9))+(striking?side*.16*Math.sin(time*8):0);
  const finger=claw.userData.movablePincer;
  if(finger)finger.rotation.y=side*(striking?.24+.24*Math.sin(time*13):.10+.075*Math.sin(time*1.8));
 }
 for(const eye of root.children.filter(o=>o.name==='crabEyeStalk')){eye.rotation.x=.035*Math.sin(time*1.3+eye.position.x);eye.rotation.y=.07*Math.sin(time*.9+eye.position.x);}
}
