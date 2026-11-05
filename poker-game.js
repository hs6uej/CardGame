// Texas Hold'em, no-limit, played over several hands with in-game chips.
export const POKER_DEFAULTS={startChips:1000,smallBlind:10,blindUp:10,maxHands:20};
export function pokerSettings(s={}){const d=POKER_DEFAULTS,pick=(k,opts)=>opts.includes(s[k])?s[k]:d[k];
 return {startChips:pick('startChips',[500,1000,2000,5000]),smallBlind:pick('smallBlind',[5,10,25,50]),blindUp:pick('blindUp',[0,5,10]),maxHands:pick('maxHands',[0,10,20,30])};}
import './public/poker-rules.js';
const {bestHand,compare}=globalThis.PokerRules;
const seated=g=>g.ids.filter(id=>g.chips[id]>0);
const inHand=g=>g.ids.filter(id=>g.live.includes(id)&&!g.folded.includes(id));
const canAct=g=>inHand(g).filter(id=>g.chips[id]>0);
function seatAfter(g,i,ok){for(let k=1;k<=g.ids.length;k++){const j=(i+k)%g.ids.length;if(ok(g.ids[j]))return j;}return -1;}
function put(g,id,amount){const n=Math.min(amount,g.chips[id]);g.chips[id]-=n;g.bets[id]+=n;g.committed[id]+=n;return n;}
export function pokerStart(g,settings,makeDeck){const set=g.settings=pokerSettings(settings);
 Object.assign(g,{bets:{},committed:{},chips:Object.fromEntries(g.ids.map(id=>[id,set.startChips])),handNo:0,dealer:-1,seq:0,events:[],phase:'result',board:[],result:null});
 newHand(g,makeDeck);}
function blinds(g){const lvl=g.settings.blindUp?Math.floor((g.handNo-1)/g.settings.blindUp):0;const sb=g.settings.smallBlind*2**lvl;return [sb,sb*2];}
function newHand(g,makeDeck){g.handNo++;g.deck=makeDeck();g.live=seated(g);g.folded=[];g.board=[];g.result=null;g.phase='betting';g.street='preflop';
 for(const id of g.ids){g.hands[id]=g.live.includes(id)?[g.deck.pop(),g.deck.pop()]:[];g.bets[id]=0;g.committed[id]=0;}
 g.dealer=seatAfter(g,g.dealer<0?g.ids.length-1:g.dealer,id=>g.live.includes(id));
 const [sb,bb]=blinds(g);g.blinds=[sb,bb];const heads=g.live.length===2;
 const sbSeat=heads?g.dealer:seatAfter(g,g.dealer,id=>g.live.includes(id)),bbSeat=seatAfter(g,sbSeat,id=>g.live.includes(id));
 g.sbSeat=sbSeat;g.bbSeat=bbSeat;put(g,g.ids[sbSeat],sb);put(g,g.ids[bbSeat],bb);
 g.currentBet=Math.max(g.bets[g.ids[sbSeat]],g.bets[g.ids[bbSeat]]);g.minRaise=bb;g.acted=[];
 g.events.push({kind:'deal',hand:g.handNo,blinds:[sb,bb]});
 g.turn=seatAfter(g,bbSeat,id=>canAct(g).includes(id));
 if(g.turn<0||settledStreet(g))advance(g);}
function settledStreet(g){const able=canAct(g);if(inHand(g).length<=1)return true;
 return able.every(id=>g.acted.includes(id)&&g.bets[id]===g.currentBet)||(able.length===1&&g.bets[able[0]]>=g.currentBet)||able.length===0;}
function advance(g){
 if(inHand(g).length===1){finish(g);return;}
 for(const id of g.ids)g.bets[id]=0;g.currentBet=0;g.minRaise=g.blinds[1];g.acted=[];
 const order=['preflop','flop','turn','river'],next=order[order.indexOf(g.street)+1];
 if(!next){finish(g);return;}
 g.deck.pop();g.board.push(...g.deck.splice(-(next==='flop'?3:1)));g.street=next;g.events.push({kind:'street',street:next});
 if(canAct(g).length<2){advance(g);return;}
 g.turn=seatAfter(g,g.dealer,id=>canAct(g).includes(id));}
function finish(g){const players=inHand(g),shown={},pots=[];
 const hands=Object.fromEntries(players.map(id=>[id,bestHand([...g.hands[id],...g.board])]));
 const levels=[...new Set(g.ids.map(id=>g.committed[id]).filter(n=>n>0))].sort((a,b)=>a-b);let prev=0;
 for(const lv of levels){const amount=g.ids.reduce((n,id)=>n+Math.max(0,Math.min(g.committed[id],lv)-prev),0);const eligible=players.filter(id=>g.committed[id]>=lv);prev=lv;if(!amount)continue;
  const pool=eligible.length?eligible:players;let winners=pool;
  if(pool.length>1){const top=pool.reduce((b,id)=>compare(hands[id].score,hands[b].score)>0?id:b,pool[0]);winners=pool.filter(id=>compare(hands[id].score,hands[top].score)===0);}
  const last=pots[pots.length-1];if(last&&last.winners.join()===winners.join())last.amount+=amount;else pots.push({amount,winners,hand:pool.length>1?hands[winners[0]].name:''});}
 for(const p of pots){const share=Math.floor(p.amount/p.winners.length);p.winners.forEach((id,i)=>{g.chips[id]+=share+(i===0?p.amount-share*p.winners.length:0);});}
 const showdown=players.length>1;if(showdown)for(const id of players)shown[id]={name:hands[id].name,best:hands[id].cards,cards:g.hands[id]};
 g.result={pots,shown,showdown};g.phase='result';g.turn=-1;g.events.push({kind:'win',pots});
 const left=seated(g);if(left.length<=1||(g.settings.maxHands&&g.handNo>=g.settings.maxHands)){const best=Math.max(...g.ids.map(id=>g.chips[id]));g.done=true;g.winners=g.ids.filter(id=>g.chips[id]===best);g.message=left.length<=1?'เหลือผู้รอดคนเดียว!':`ครบ ${g.handNo} ตา • ชิปมากสุดชนะ`;}}
export function pokerAct(g,id,a,makeDeck){g.events=[];g.seq++;
 if(a.type==='next'){if(g.phase!=='result')throw Error('ตานี้ยังไม่จบ');if(!g.ids.includes(id))throw Error('คุณไม่ได้อยู่ในโต๊ะ');newHand(g,makeDeck);return;}
 if(g.phase!=='betting'||g.ids[g.turn]!==id)throw Error('ยังไม่ถึงตาของคุณ');
 const owe=g.currentBet-g.bets[id],stack=g.chips[id];
 if(a.type==='fold'){g.folded.push(id);g.events.push({kind:'fold',by:id});}
 else if(a.type==='check'){if(owe>0)throw Error(`ต้องสู้ ${owe} หรือหมอบ`);g.events.push({kind:'check',by:id});}
 else if(a.type==='call'||(a.type==='allin'&&g.bets[id]+stack<=g.currentBet)){if(owe<=0)throw Error('ไม่มีอะไรให้สู้ กดเช็คได้เลย');const n=put(g,id,owe);g.events.push({kind:g.chips[id]?'call':'allin',by:id,amount:g.bets[id],paid:n});}
 else if(a.type==='raise'||a.type==='allin'){const max=g.bets[id]+stack,to=a.type==='allin'?max:Math.floor(Number(a.to));
  if(!Number.isFinite(to)||to<=g.currentBet)throw Error('ยอดเพิ่มต้องมากกว่าเดิมพันตอนนี้');if(to>max)throw Error('ชิปไม่พอ');
  if(to<g.currentBet+g.minRaise&&to<max)throw Error(`เพิ่มขั้นต่ำเป็น ${g.currentBet+g.minRaise}`);
  if(to-g.currentBet>=g.minRaise){g.minRaise=to-g.currentBet;g.acted=[];}
  put(g,id,to-g.bets[id]);g.currentBet=Math.max(g.currentBet,g.bets[id]);g.events.push({kind:g.chips[id]?(owe>0||g.street==='preflop'?'raise':'bet'):'allin',by:id,amount:g.bets[id]});}
 else throw Error('เลือก หมอบ / เช็ค / สู้ / เพิ่ม');
 if(!g.acted.includes(id))g.acted.push(id);
 if(settledStreet(g)){advance(g);return;}
 g.turn=seatAfter(g,g.turn,x=>canAct(g).includes(x));}
