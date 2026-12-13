// Shared deterministic ladder mechanics, used by live movement and QA simulations.
// Base stepstool and three progressively taller extensions. Boolean true is
// retained as a compatibility alias for the historical fully extended ladder.
export const ladderTop=level=>[4.75,6.55,8.40,10.25][level===true?3:Math.max(0,Math.min(3,Math.floor(Number(level)||0)))];
export const ROBOT_BODY_EXTENSION=1.0;
export const stackedLadderTop=(level,stack)=>Math.min(10.25,ladderTop(level)+(stack?5.5:0));
export function ladderHeight(current,verticalInput,elapsed,extended=false,stack=false){
 const floor=Number.isFinite(current)?current:0;
 const seconds=Math.min(.3,Math.max(0,Number(elapsed)||0));
 const top=stackedLadderTop(extended,stack);
 return Math.max(0,Math.min(top,floor+Math.max(-1,Math.min(1,verticalInput))*seconds*3.1));
}
export function canStockFromHeight(tier,height,cartNearby=false){
 if(tier===0)return true;
 if(tier===1)return height>.35||cartNearby;
 if(tier===2)return height>4.6||cartNearby;
 if(tier===3)return height>9.0||cartNearby;
 return false;
}
