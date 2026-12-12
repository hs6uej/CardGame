// Bot players. Each move only looks at the bot's own hand and public table state, never the deck or other hands.
import './public/slave-rules.js';
import './public/poker-rules.js';
import './public/monopoly-board.js';
import './public/checkers-rules.js';
import {unoLegal,COLORS} from './uno-game.js';
import {deck} from './game.js';
const pick=a=>a[Math.floor(Math.random()*a.length)];
const chance=p=>Math.random()<p;
export const BOT_LEVELS={easy:'ง่าย',medium:'กลาง',hard:'ยาก'};
const BOT_NAMES=['น้องเมฆ','พี่หมี','ลุงต้น','ป้าแดง','น้องฟ้า','พี่ตูน','เจ๊ไก่','ลุงหนวด','น้องส้ม','พี่โอ๊ต'];
export function botName(taken){return pick(BOT_NAMES.filter(n=>!taken.some(t=>t.includes(n))))||'บอท';}
export function botMove(g,id,level){return ({uno:unoBot,slave:slaveBot,pok:pokBot,kaeng:kaengBot,maid:maidBot,snakes:()=>({type:'roll'}),checkers:checkersBot,poker:pokerBot,monopoly:monopolyBot})[g.game](g,id,level);}
// Safe fallback when a chosen move is rejected.
export function botFallback(g,id){if(g.game==='uno')return g.drawn?{type:'pass'}:{type:'draw'};if(g.game==='slave')return g.top?{type:'pass'}:{cards:[g.hands[id][0].id]};if(g.game==='pok')return {type:'stand'};if(g.game==='kaeng')return {type:'discard',cards:[g.hands[id][0].id],take:'deck'};if(g.game==='maid')return {type:'pick',index:0};if(g.game==='snakes')return {type:'roll'};if(g.game==='checkers'){const m=globalThis.CheckersRules.moves(g.board,g.ids.indexOf(id),g.chain)[0];return {type:'move',from:m.from,to:m.to};}if(g.game==='monopoly')return {type:{buy:'skip',debt:'bankrupt',auction:'pass',buyout:'skip',trade:'decline'}[g.phase]||'roll'};return g.currentBet>g.bets[id]?{type:'fold'}:{type:'check'};}

// เศรษฐี: buy when cash stays comfortable, build on full colour sets before rolling, raise money by selling houses then loose properties,
// bid in auctions up to what the land is worth to it, take over land that completes or blocks a set, and judge trades by net value.
function monopolyBot(g,id,level){const {BOARD,GROUPS,owned,fullSet,countIn,groupSquares,canBuild,canSellHouse,canSell,buyoutPrice}=globalThis.MonopolyBoard;const cash=g.money[id],mine=owned(g,id);
 const others=g.ids.filter(x=>x!==id&&!g.bankrupt.includes(x));
 // How much a square is worth to this bot: more when it completes a set or stops someone else completing one.
 const worth=(i,who=id)=>{const s=BOARD[i],base=s.price;if(!s.group||s.type!=='property')return base*(level==='hard'?1.1:1);const n=countIn(g,who,s.group),size=groupSquares(s.group).length;
  if(n===size-1)return base*(level==='hard'?2:1.5);if(others.some(o=>o!==who&&countIn(g,o,s.group)===size-1))return base*(level==='hard'?1.6:1.2);return base;};
 if(g.phase==='buy'){const s=BOARD[g.pos[id]];if(cash<s.price)return {type:'skip'};if(level==='easy')return {type:chance(.7)?'buy':'skip'};
  const reserve=level==='hard'?(worth(g.pos[id])>s.price?0:120):150;return cash-s.price>=reserve?{type:'buy'}:{type:'skip'};}
 if(g.phase==='auction'){const au=g.auction,min=au.bid?au.bid+10:10,cap=Math.min(cash-(level==='hard'?100:150),level==='easy'?BOARD[au.sq].price*(.5+Math.random()*.4):worth(au.sq)*(level==='hard'?1:.9));
  if(min>cap||(level==='easy'&&chance(.3)))return {type:'pass'};const step=level==='hard'&&au.bid?Math.min(cap,au.bid+10+Math.floor(Math.random()*40)):min;return {type:'bid',amount:Math.max(min,Math.min(cap,Math.round(step/10)*10))};}
 if(g.phase==='buyout'){const o=g.offer;if(cash-o.price<(level==='hard'?100:200))return {type:'skip'};if(level==='easy')return {type:chance(.2)?'takeover':'skip'};
  return {type:worth(o.sq)>=o.price*(level==='hard'?.8:1)?'takeover':'skip'};}
 if(g.phase==='trade'){const tr=g.trade,val=(sqs,who)=>sqs.reduce((n,i)=>n+worth(i,who),0);const gain=tr.giveMoney+val(tr.giveSquares,id)-tr.getMoney-val(tr.getSquares,id);
  const lose=tr.getSquares.some(i=>fullSet(g,id,BOARD[i].group));return {type:gain>=(level==='easy'?-50:level==='medium'?0:40)&&!lose?'accept':'decline'};}
 if(g.phase==='debt'){const hs=mine.filter(i=>!canSellHouse(g,id,i));if(hs.length)return {type:'sellHouse',square:hs.reduce((a,b)=>(g.houses[b]||0)>(g.houses[a]||0)?b:a)};
  const ps=mine.filter(i=>!canSell(g,id,i));if(!ps.length)return {type:'bankrupt'};
  ps.sort((a,b)=>(fullSet(g,id,BOARD[a].group)-fullSet(g,id,BOARD[b].group))||BOARD[a].price-BOARD[b].price);return {type:'sell',square:ps[0]};}
 if(g.jail[id]!==undefined){if(g.jailCards[id]>0)return {type:'card'};if(level!=='easy'&&cash>=(level==='hard'?250:400)&&g.round<8)return {type:'bail'};return {type:'roll'};}
 const reserve=level==='easy'?100:level==='medium'?300:200;
 const can=mine.filter(i=>!canBuild(g,id,i)&&cash-GROUPS[BOARD[i].group].house>=reserve);
 if(can.length&&(level!=='easy'||chance(.5))){const gain=i=>{const s=BOARD[i],h=g.houses[i]||0;return (s.rent[h+1]-(h?s.rent[h]:s.rent[0]*2))/GROUPS[s.group].house;};
  return {type:'build',square:level==='hard'?can.reduce((a,b)=>gain(b)>gain(a)?b:a):pick(can)};}
 return {type:'roll'};}

function unoBot(g,id,level){const h=g.hands[id],set=g.settings,legal=h.filter(c=>unoLegal(g,h,c));
 const counts=COLORS.map(col=>[col,h.filter(c=>c.s===col).length]).sort((a,b)=>b[1]-a[1]);
 const color=level==='easy'?pick(COLORS):counts[0][1]?counts[0][0]:pick(COLORS);
 const nextId=g.ids[(g.turn+g.direction+g.ids.length)%g.ids.length],nextCount=g.hands[nextId].length,others=g.ids.filter(x=>x!==id);
 const play=c=>({type:'play',card:c.id,color,uno:h.length===2?(level==='easy'?chance(.6):true):false,target:level==='hard'?others.reduce((a,b)=>g.hands[b].length<g.hands[a].length?b:a):pick(others)});
 if(g.drawn){const c=h[h.length-1];return legal.includes(c)&&(level!=='easy'||chance(.6))?play(c):{type:'pass'};}
 if(!legal.length)return {type:'draw'};
 if(level==='easy')return play(pick(legal));
 const attack=c=>['+2','+4','skip'].includes(c.v)||(c.v==='reverse'&&g.ids.length===2);
 const value=c=>{let v=0;if(c.s==='wild')v-=level==='hard'&&h.length>3?30:10;if(c.s===color)v+=5;if(typeof c.v==='number')v+=c.v/3;
  if(level==='hard'){if(attack(c))v+=nextCount<=2?40:-4;if(c.v==='+2'&&g.stack>0)v+=10;}return v;};
 return play(legal.reduce((a,b)=>value(b)>value(a)?b:a));}

function slaveBot(g,id,level){const h=g.hands[id],bombs=g.settings?.bombs!==false,moves=SlaveRules.moves(h,g.top,bombs);
 if(!moves.length)return {type:'pass'};
 const groups=h.reduce((m,c)=>m.set(c.v,(m.get(c.v)||0)+1),new Map()),top=m=>Math.max(...m.map(c=>c.rank)),splits=m=>groups.get(m[0].v)!==m.length;
 const as=m=>({cards:m.map(c=>c.id)});
 if(level==='easy'){if(g.top&&chance(.25))return {type:'pass'};return as(pick(moves));}
 if(!g.top){// Leading: play a whole low group; hard bots keep 2s and lead pairs/triples while their hand is big.
  const whole=moves.filter(m=>!splits(m));const pool=level==='hard'&&h.length>4?whole.filter(m=>m[0].v!==2):whole;
  const score=m=>top(m)-(level==='hard'?m.length*6:0);return as((pool.length?pool:whole.length?whole:moves).reduce((a,b)=>score(b)<score(a)?b:a));}
 const fits=moves.filter(m=>m.length===g.top.count),bomb=moves.filter(m=>m.length!==g.top.count);
 let pool=fits.length?fits:bomb;
 if(level==='hard'){const clean=pool.filter(m=>!splits(m));if(clean.length)pool=clean;const best=pool.reduce((a,b)=>top(b)<top(a)?b:a);
  if(best[0].v===2&&h.length>4&&g.top.rank<40)return {type:'pass'};if(!fits.length&&h.length>6)return {type:'pass'};return as(best);}
 return as(pool.reduce((a,b)=>top(b)<top(a)?b:a));}

function pokBot(g,id,level){const s=g.hands[id].reduce((n,c)=>n+Math.min(c.v,10),0)%10;
 if(level==='easy')return {type:chance(.5)?'draw':'stand'};
 return {type:s<=(level==='hard'?4:3)?'draw':'stand'};}

// ไพ่แคง: flow whenever possible, otherwise dump the heaviest rank group; pick up a low discard instead of drawing blind;
// knock once the total is low enough for the level (hard bots knock later when opponents hold few cards).
function kaengBot(g,id,level){const h=g.hands[id],pts=c=>Math.min(c.v,10),total=h.reduce((n,c)=>n+pts(c),0),top=g.top;
 const fewest=Math.min(...g.ids.filter(x=>x!==id).map(x=>g.hands[x].length));
 const limit=level==='easy'?9:level==='medium'?6:fewest<=2?3:g.deckCount<=g.ids.length?9:5;
 if(total<=limit&&(level!=='easy'||chance(.6)))return {type:'knock'};
 const groups=[...h.reduce((m,c)=>m.set(c.v,[...(m.get(c.v)||[]),c]),new Map()).values()],sum=cs=>cs.reduce((n,c)=>n+pts(c),0);
 const flow=top&&groups.find(cs=>cs[0].v===top.cards[0].v);
 if(flow&&(level!=='easy'||chance(.5)))return {type:'flow',cards:flow.map(c=>c.id)};
 const drop=level==='easy'?[pick(h)]:groups.reduce((a,b)=>sum(b)>sum(a)?b:a);
 const rest=h.filter(c=>!drop.includes(c)),low=top&&top.cards.reduce((a,b)=>pts(b)<pts(a)?b:a);
 const want=low&&(level==='easy'?chance(.2):pts(low)<=(level==='hard'?3:2)||(level==='hard'&&pts(low)<=6&&rest.some(c=>c.v===low.v)));
 return {type:'discard',cards:drop.map(c=>c.id),take:want?'pile':'deck',...(want?{pick:low.id}:{})};}

// อีแก่กินน้ำ is pure luck: the cards are face down, so every level just picks one.
function maidBot(g,id){const src=g.ids.map((_,k)=>g.ids[(g.ids.indexOf(id)-k-1+g.ids.length*2)%g.ids.length]).find(x=>x!==id&&!g.out.includes(x));
 return {type:'pick',index:Math.floor(Math.random()*g.hands[src].length)};}

// หมากฮอสไทย: easy picks any legal move; medium and hard search ahead with alpha-beta (2 and 6 single moves deep),
// scoring material (a ฮอส is worth far more than a man), how far men have advanced, and mobility.
function checkersBot(g,id,level){const R=globalThis.CheckersRules,me=g.ids.indexOf(id),root={board:g.board,side:me,chain:g.chain},legal=R.moves(g.board,me,g.chain);
 const as=m=>({type:'move',from:m.from,to:m.to});
 if(level==='easy'||legal.length===1)return as(pick(legal));
 const score=b=>{let n=0;for(let i=0;i<64;i++){const x=b[i];if(!x)continue;const r=i>>3,v=x.k?320:100+(x.p?r:7-r)*6+((i&7)===0||(i&7)===7?4:0);n+=x.p===me?v:-v;}return n;};
 const search=(s,depth,a,b)=>{const ms=R.moves(s.board,s.side,s.chain);if(!ms.length)return s.side===me?-9000-depth:9000+depth;if(depth<=0&&s.chain===null&&ms[0].cap===null)return score(s.board);
  if(depth<-6)return score(s.board);
  ms.sort((x,y)=>(y.cap!==null)-(x.cap!==null));let best=s.side===me?-Infinity:Infinity;
  for(const m of ms){const v=search(R.play(s,m),depth-1,a,b);if(s.side===me){if(v>best)best=v;if(best>a)a=best;}else{if(v<best)best=v;if(best<b)b=best;}if(a>=b)break;}
  return best;};
 const depth=level==='hard'?6:2;let best=-Infinity,pool=[];
 for(const m of legal){const v=search(R.play(root,m),depth-1,-Infinity,Infinity)+(level==='medium'?Math.random()*30:Math.random()*4);if(v>best+.5){best=v;pool=[m];}else if(Math.abs(v-best)<=.5)pool.push(m);}
 return as(pick(pool));}

// Monte Carlo equity from the bot's point of view: unknown cards are everything not in its hand or on the board.
function equity(g,id,sims){const {bestHand,compare}=globalThis.PokerRules;const mine=g.hands[id],known=new Set([...mine,...g.board].map(c=>c.id));
 const unknown=deck().filter(c=>!known.has(c.id)),opps=g.ids.filter(x=>x!==id&&g.live.includes(x)&&!g.folded.includes(x)).length;let won=0;
 for(let i=0;i<sims;i++){const pool=[...unknown];const draw=()=>pool.splice(Math.floor(Math.random()*pool.length),1)[0];
  const board=[...g.board];while(board.length<5)board.push(draw());const me=bestHand([...mine,...board]).score;let best=true,ties=0;
  for(let o=0;o<opps;o++){const d=compare(me,bestHand([draw(),draw(),...board]).score);if(d<0){best=false;break;}if(d===0)ties++;}
  if(best)won+=1/(ties+1);}
 return won/sims;}
function pokerBot(g,id,level){const owe=Math.max(0,g.currentBet-g.bets[id]),stack=g.chips[id],max=g.bets[id]+stack,pot=Object.values(g.committed).reduce((a,b)=>a+b,0);
 const call=owe>0?{type:'call'}:{type:'check'};
 const raise=to=>{const min=g.currentBet+g.minRaise;if(max<=g.currentBet)return call;to=Math.max(min,Math.round(to));return to>=max?{type:'allin'}:{type:'raise',to};};
 if(level==='easy'){const x=Math.random();if(owe>0&&owe>stack*.3&&x<.4)return {type:'fold'};if(x<.08)return raise(g.currentBet+g.minRaise);if(owe>0&&x<.15)return {type:'fold'};return call;}
 const eq=equity(g,id,level==='hard'?500:80)+(level==='medium'?(Math.random()-.5)*.3:0),odds=owe/(pot+owe||1),bb=g.blinds[1];
 if(level==='hard'){if(stack<=bb*4&&eq>.42)return owe>=stack?call:{type:'allin'};
  if(eq>.82)return raise(g.currentBet+pot);if(eq>.62)return raise(g.currentBet+pot*.66);
  if(owe===0&&g.street!=='preflop'&&chance(.08))return raise(g.currentBet+pot*.5);
  return owe===0||eq>odds+.03?call:{type:'fold'};}
 if(eq>.78&&chance(.5))return raise(g.currentBet+g.minRaise*2);
 return owe===0||eq>odds-.04?call:{type:'fold'};}
