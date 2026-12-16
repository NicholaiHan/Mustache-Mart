import assert from 'node:assert/strict';
import {COIN_TIMING,advanceCoinClock,coinPhase} from '../src/coin-timeline.mjs';
import {newState,refreshCoinOffers,acceptCoinFlip,COIN_FLIP_FIRST_STAKE} from '../src/rules.mjs';
for(let i=0;i<30;i++){
 const state=newState();state.money=100000000;refreshCoinOffers(state);const original=state.money;
 const expected=i%2?'tails':'heads',r=acceptCoinFlip(state,'cash',i%2?.75:.25);assert.equal(r.landed,expected);assert.equal(state.money,original+(i%2?-1:1)*COIN_FLIP_FIRST_STAKE);assert.equal(acceptCoinFlip(state,'cash',.1),null);
 const a={animationTime:0,lastFrame:0};let now=0,phases=new Set();for(let f=0;f<2000&&coinPhase(a.animationTime)!=='result';f++){now+=([16,30,60,250,800,1400][(i+f)%6]);advanceCoinClock(a,now);phases.add(coinPhase(a.animationTime));}assert(phases.has('black'));assert(phases.has('fall'));assert(phases.has('result'));assert.equal(COIN_TIMING.hold,10);
}
console.log('PASS 30 coin payout, no-reroll and slow-frame timeline scenarios');
