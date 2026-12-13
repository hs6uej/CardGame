import './public/slave-rules.js';
import {randomInt} from 'node:crypto';
import {unoStart,unoAct} from './uno-game.js';
import {slaveStart,slaveAct} from './slave-game.js';
import {pokerStart,pokerAct} from './poker-game.js';
import {monopolyStart,monopolyAct,monopolyReact} from './monopoly-game.js';
import {kaengStart,kaengAct} from './kaeng-game.js';
import {maidStart,maidAct} from './maid-game.js';
import {snakesStart,snakesAct} from './snakes-game.js';
import {checkersStart,checkersAct} from './checkers-game.js';
import './public/poker-rules.js';
import {luck,luckyDeal,luckyDraw} from './luck.js';
export function shuffle(a){for(let i=a.length-1;i>0;i--){const j=randomInt(i+1);[a[i],a[j]]=[a[j],a[i]];}return a;}
export function deck(){return shuffle(['♣','♦','♥','♠'].flatMap((s,si)=>Array.from({length:13},(_,i)=>({id:`${si}-${i}`,s,v:i+1,label:`${['A','2','3','4','5','6','7','8','9','10','J','Q','K'][i]}${s}`,rank:((i+11)%13)*4+si}))));}
export function score(hand){return hand.reduce((n,c)=>n+Math.min(c.v,10),0)%10;}
// How good a player's starting cards are, per game (higher is better); ค่าดวง uses it to choose between candidate deals.
const UNO_WORTH=c=>c.v==='+4'?5:c.s==='wild'?4:c.v==='+2'?3:typeof c.v==='string'?2:0;
const DEAL_SCORE={uno:(g,id)=>g.hands[id].reduce((n,c)=>n+UNO_WORTH(c),0),slave:(g,id)=>g.hands[id].reduce((n,c)=>n+c.rank,0),pok:(g,id)=>score(g.hands[id]),
 kaeng:(g,id)=>-g.hands[id].reduce((n,c)=>n+Math.min(c.v,10),0),maid:(g,id)=>-g.hands[id].length-(g.hands[id].some(c=>c.v===12)?4:0)};
// Poker deals a fresh deck every hand: rate each candidate deck by where a player's final seven-card hand would place at showdown.
function pokerDeck(g){return ()=>{const ids=g.ids.filter(id=>g.chips[id]>0),{bestHand,compare}=globalThis.PokerRules;
 return luckyDeal('poker',ids,()=>{const d=deck(),t=[...d],hole={};for(const id of g.ids)if(ids.includes(id))hole[id]=[t.pop(),t.pop()];
   const board=[];t.pop();board.push(...t.splice(-3));t.pop();board.push(...t.splice(-1));t.pop();board.push(...t.splice(-1));
   const hands=Object.fromEntries(ids.map(id=>[id,bestHand([...hole[id],...board]).score]));
   return {d,place:Object.fromEntries(ids.map(id=>[id,ids.filter(o=>compare(hands[id],hands[o])>0).length]))};},(c,id)=>c.place[id]).d;};}
export function start(game,ids,settings,prev){return DEAL_SCORE[game]?luckyDeal(game,ids,()=>deal(game,ids,settings,prev),DEAL_SCORE[game]):deal(game,ids,settings,prev);}
function deal(game,ids,settings,prev){const g={game,ids,hands:Object.fromEntries(ids.map(id=>[id,[]])),turn:0,done:false,winners:[],message:'เริ่มเกมแล้ว'};
 if(game==='poker'){pokerStart(g,settings,pokerDeck(g));
 }else if(game==='monopoly'){monopolyStart(g,settings);
 }else if(game==='uno'){unoStart(g,settings);
 }else if(game==='kaeng'){kaengStart(g,deck);
 }else if(game==='maid'){maidStart(g,deck);
 }else if(game==='snakes'){snakesStart(g);
 }else if(game==='checkers'){checkersStart(g);
 }else {g.deck=deck();if(game==='slave'){slaveStart(g,g.deck,settings,prev);}else{for(const id of ids)g.hands[id]=g.deck.splice(0,2);g.stood=[];for(const id of ids)if(score(g.hands[id])>=8)g.stood.push(id);g.pok=[...g.stood];g.deal=randomInt(1e9);advancePok(g);}}
 return g;}
function advancePok(g){const available=g.ids.filter(id=>!g.stood.includes(id));if(!available.length){g.done=true;const best=Math.max(...g.ids.map(id=>score(g.hands[id])));g.winners=g.ids.filter(id=>score(g.hands[id])===best);g.message=`จบรอบ • แต้มสูงสุด ${best}`;}else g.turn=g.ids.indexOf(available[0]);}
export function act(g,id,a){if(g.game==='poker'&&!g.done){pokerAct(g,id,a,pokerDeck(g));return;}if(g.game==='monopoly'&&a.type==='react'){monopolyReact(g,id,a);return;}if(g.done||g.ids[g.turn]!==id)throw Error('ยังไม่ถึงตาของคุณ');const h=g.hands[id];
 if(g.game==='pok'){if(!['draw','stand'].includes(a.type))throw Error('เลือกจั่วหรืออยู่');if(a.type==='draw'){if(score(h)>=8)throw Error('ป๊อกแล้ว จั่วเพิ่มไม่ได้');luckyDraw('pok',id,g.deck,c=>score([...h,c]));h.push(g.deck.pop());}g.stood.push(id);advancePok(g);return;}
 if(g.game==='kaeng'){kaengAct(g,id,a);return;}
 if(g.game==='maid'){maidAct(g,id,a);return;}
 if(g.game==='snakes'){snakesAct(g,id,a);return;}
 if(g.game==='checkers'){checkersAct(g,id,a);return;}
 if(g.game==='uno'){unoAct(g,id,a);return;
 }else if(g.game==='monopoly'){monopolyAct(g,id,a);return;
 }else {slaveAct(g,id,a);return;}
}
