import {BATHROOM as B,REAR_WALK} from './mega-layout.mjs';
// Reference-sheet lighting: warm friendly sales area, cool functional receiving,
// clean neutral restroom. Values are visual only; no gameplay positions change.
export const R2_LIGHTING=Object.freeze({
 retail:Object.freeze({sky:'#fff4e5',ground:'#b4adba',key:'#fff2d9',fill:'#d8edff',ambient:1.06,direct:1.18,bounce:.32}),
 receiving:Object.freeze({sky:'#e0edff',ground:'#8d9aa9',key:'#e7f2ff',fill:'#b5d7f5',ambient:.92,direct:1.08,bounce:.28}),
 bathroom:Object.freeze({sky:'#f3f8ff',ground:'#b4bbc8',key:'#fffaf1',fill:'#c6eaff',ambient:1.13,direct:.58,bounce:.18}),
 shadowMoveDistance:.30,shadowTeleportDistance:12,transitionRate:5,
 floor:Object.freeze({roughness:.39,clearcoat:.26,clearcoatRoughness:.30,envMapIntensity:.66,bumpScale:.00065})
});
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
export function lightingWeights(x,z){
 const rear=smooth((z-(REAR_WALK-12))/18);
 // Fade across the bathroom entrance only; the neighboring warehouse remains cool.
 const inside=Math.min(x-B.left,B.right-x,z-B.front,B.back-z);
 const bath=smooth((inside+.55)/1.5);
 return {retail:(1-rear)*(1-bath),receiving:rear*(1-bath),bathroom:bath};
}
export function shadowRefresh({dirty=false,elapsed,travel,minInterval,idleInterval}){
 return dirty||travel>=R2_LIGHTING.shadowTeleportDistance||elapsed>=idleInterval||
  (elapsed>=minInterval&&travel>=R2_LIGHTING.shadowMoveDistance);
}
// Preserve authored colors and material distinction. Paper, kraft and rubber
// remain matte; metallic and coated surfaces get controlled reflection strength.
export function r2FinishCalibration(roughness,metalness,clearcoat,emission=0){
 return {roughness,metalness,clearcoat,
  clearcoatRoughness:clearcoat>.20?.25:.34,
  envMapIntensity:roughness>=.65?.52:metalness>=.5?.95:.80,
  emissiveIntensity:Math.max(0,Math.min(2.4,emission))};
}
