import * as THREE from 'three';
import {R1_WORLD,moldedRing,moldedGeometry,r1Finish} from './mm-r1-world.js';
import {mountR1Head,mountR1ServiceArm} from './mm-r1-stocker.js';
// Mike is a stationary concierge in the same manufactured product family.
// The actual R1 head and arms are reused; the pedestal and torso profiles
// were authored as continuous surfaces in the Blender world kit.
export function makeBlenderMike({add,textLabel,x,z}){
 const root=new THREE.Group();root.name='blenderMustacheMike';root.userData={serviceRobot:true,keepProportion:true,blenderMike:true,r1Style:true};add(root);root.position.set(x,0,z);
 for(const [name,profile,finish] of R1_WORLD.mike){const o=new THREE.Mesh(moldedRing(profile),r1Finish(finish));o.name=name;root.add(o);}
 const trim=new THREE.Mesh(moldedRing([[1.105,.462,.325],[1.125,.477,.337],[1.17,.478,.34],[1.185,.472,.335]]),r1Finish('orange'));trim.name='Integrated orange waist band';root.add(trim);
 for(const side of [-1,1])mountR1ServiceArm(root,side,1.30);
 const head=new THREE.Group();head.name='mikeServoHead';head.position.y=2.93;root.add(head);mountR1Head(head,1.30,Math.PI);
 const badge=new THREE.Mesh(moldedGeometry(.63,.20,.042,.018),r1Finish('graphite'));badge.position.set(0,1.51,.407);root.add(badge);
 const label=textLabel('M I K E',.53,.13,'#344449','#98faff',37,'interior');label.name='mikeNameplate';label.position.set(0,1.51,.433);root.add(label);
 return root;
}
