// Shared animation clock: slow frames never skip the actual toss or landing.
export const COIN_TIMING=Object.freeze({black:4.8,fall:1.65,hold:10,cameraHold:1.6});
export function advanceCoinClock(a,now){a.animationTime+=Math.min(.5,Math.max(0,(now-a.lastFrame)/1000));a.lastFrame=now;return a.animationTime;}
export function coinPhase(t){return t<COIN_TIMING.black?'black':t<COIN_TIMING.black+COIN_TIMING.fall?'fall':'result';}
