// เกมเศรษฐี: Monopoly-style board game with Thai-style house rules (buy-outs, auctions, festivals, late-game rent surge, trades).
// A turn: build/trade before rolling, roll, resolve the square (buy, auction, rent, buy-out, cards), then the turn passes on its own.
import './public/monopoly-board.js';
import {randomInt} from 'node:crypto';
import {luck,luckyIndex} from './luck.js';
const {BOARD,PROPERTY_GROUPS,JAIL,JAIL_FINE,owned,fullSet,rent,rentBoost,buyoutPrice,houseCost,netWorth,liquid,canBuild,canSellHouse,canSell}=globalThis.MonopolyBoard;
export const MONO_DEFAULTS={startMoney:1500,maxRounds:30,salary:200,jackpot:true,buyout:true,auction:true,festival:true,lateRent:20,turnSeconds:60};
export const REACTIONS=['😂','😱','🔥','😭','👏','🤑'];
export function monopolySettings(s={}){const d=MONO_DEFAULTS,pick=(k,opts)=>opts.includes(s[k])?s[k]:d[k],bool=k=>typeof s[k]==='boolean'?s[k]:d[k];
 return {startMoney:pick('startMoney',[1000,1500,2000,3000]),maxRounds:pick('maxRounds',[0,15,30,50]),salary:pick('salary',[100,200,400]),jackpot:bool('jackpot'),buyout:bool('buyout'),auction:bool('auction'),festival:bool('festival'),lateRent:pick('lateRent',[0,10,20,30]),turnSeconds:pick('turnSeconds',[0,30,60,90])};}
// Cards: text shown to players plus the effect. 'goto' collects salary when passing start. Index order matters for tests.
export const CHANCE=[
 {text:'เดินไปช่องเริ่มต้น รับเงินเดือน',kind:'goto',to:0},{text:'ไปเที่ยวสยาม',kind:'goto',to:39},{text:'ขึ้นเหนือไปเชียงใหม่',kind:'goto',to:14},{text:'นั่งรถไฟจากหัวลำโพง',kind:'goto',to:5},
 {text:'ธนาคารจ่ายเงินปันผล รับ 50',kind:'money',amount:50},{text:'บัตรออกจากคุกฟรี เก็บไว้ใช้ได้',kind:'card'},{text:'ลืมของ ถอยหลัง 3 ช่อง',kind:'back',steps:3},{text:'ขับรถย้อนศร ตำรวจจับเข้าคุก!',kind:'jail'},
 {text:'ซ่อมแซมบ้าน จ่ายบ้านละ 25 โรงแรมละ 100',kind:'repairs',house:25,hotel:100},{text:'โดนใบสั่งจราจร จ่าย 15',kind:'money',amount:-15},{text:'เดินไปสถานีรถไฟถัดไป',kind:'rail'},
 {text:'จ่ายค่าเทอมลูก 150',kind:'money',amount:-150},{text:'ชนะประกวดคำขวัญ รับ 100',kind:'money',amount:100},{text:'สลับตำแหน่งกับผู้เล่นที่รวยที่สุด!',kind:'swap'},
 {text:'ยึดที่ดินว่างราคาถูกสุดของผู้เล่นที่รวยที่สุดมาเป็นของคุณ!',kind:'seize'},{text:'ไปที่จอดรถฟรี',kind:'goto',to:20},{text:'ถูกหวยงวดนี้! รับ 300',kind:'money',amount:300},{text:'เพื่อนยืมเงินแล้วหายไป เสีย 60',kind:'money',amount:-60}];
export const FATE=[
 {text:'เดินไปช่องเริ่มต้น รับเงินเดือน',kind:'goto',to:0},{text:'ธนาคารคิดเงินผิด รับ 200',kind:'money',amount:200},{text:'ค่าหมอ จ่าย 50',kind:'money',amount:-50},{text:'ขายหุ้นได้กำไร รับ 50',kind:'money',amount:50},
 {text:'บัตรออกจากคุกฟรี เก็บไว้ใช้ได้',kind:'card'},{text:'ค้างค่าปรับ โดนจับเข้าคุก!',kind:'jail'},{text:'วันเกิดคุณ รับ 10 จากผู้เล่นทุกคน',kind:'each',amount:10},{text:'ได้คืนภาษี รับ 20',kind:'money',amount:20},
 {text:'ประกันชีวิตครบกำหนด รับ 100',kind:'money',amount:100},{text:'ค่ารักษาพยาบาล จ่าย 100',kind:'money',amount:-100},{text:'ค่าเล่าเรียน จ่าย 50',kind:'money',amount:-50},{text:'ค่าที่ปรึกษา รับ 25',kind:'money',amount:25},
 {text:'น้ำท่วม! ซ่อมบ้านละ 40 โรงแรมละ 115',kind:'repairs',house:40,hotel:115},{text:'ชนะประกวดความงาม รับ 10',kind:'money',amount:10},{text:'รับมรดก 100',kind:'money',amount:100},
 {text:'แผ่นดินไหว! ทุกคนเสียบ้าน 1 หลังทุกแปลง',kind:'quake'},{text:'ภาษีเศรษฐี: คนที่ทรัพย์สินมากสุดจ่ายคนละ 50 ให้ทุกคน',kind:'richtax',amount:50},{text:'ขายของออนไลน์ปัง รับ 120',kind:'money',amount:120},{text:'ตำรวจเรียกตรวจใบขับขี่ จ่าย 30',kind:'money',amount:-30}];
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=randomInt(i+1);[a[i],a[j]]=[a[j],a[i]];}return a;}
export function monopolyStart(g,settings){const set=g.settings=monopolySettings(settings);const each=v=>Object.fromEntries(g.ids.map(id=>[id,v]));
 Object.assign(g,{money:each(set.startMoney),pos:each(0),owner:{},houses:{},jail:{},jailCards:each(0),bankrupt:[],phase:'roll',dice:null,doubles:0,round:1,turnNo:0,jackpot:0,owe:null,offer:null,auction:null,trade:null,festival:null,seq:0,events:[],log:[],reactAt:{},turnAt:Date.now(),
  deck:{chance:shuffle(CHANCE.map((_,i)=>i)),fate:shuffle(FATE.map((_,i)=>i))}});
 g.turn=0;g.message='เริ่มเกมแล้ว • ทอยลูกเต๋าได้เลย';}
const alive=g=>g.ids.filter(id=>!g.bankrupt.includes(id));
const sink=g=>g.settings.jackpot?'jackpot':'bank';
const richest=g=>alive(g).reduce((a,b)=>netWorth(g,b)>netWorth(g,a)?b:a);
function ev(g,e){e.n=g.seq;g.events.push(e);g.log.push(e);if(g.log.length>80)g.log.shift();}
function give(g,to,amount){if(to==='jackpot')g.jackpot+=amount;else if(to!=='bank')g.money[to]+=amount;}
// Moves money. When the payer is short, the turn stops in the 'debt' phase (or ends in bankruptcy when nothing could cover it).
function pay(g,from,to,amount,reason){if(amount<=0)return true;
 if(g.money[from]>=amount){g.money[from]-=amount;give(g,to,amount);return true;}
 if(liquid(g,from)<amount){ev(g,{k:'short',by:from,amount,reason});goBankrupt(g,from,to);return false;}
 g.owe={to,amount,reason};g.phase='debt';ev(g,{k:'debt',by:from,to,amount,reason});return false;}
function goBankrupt(g,id,to){const creditor=to!=='bank'&&to!=='jackpot'&&!g.bankrupt.includes(to)?to:null;let cash=g.money[id];
 for(const i of owned(g,id)){cash+=(g.houses[i]||0)*Math.floor(houseCost(i)/2);delete g.houses[i];if(creditor)g.owner[i]=creditor;else delete g.owner[i];}
 if(creditor){g.money[creditor]+=cash;g.jailCards[creditor]+=g.jailCards[id];}else if(to==='jackpot')g.jackpot+=cash;
 g.money[id]=0;g.jailCards[id]=0;delete g.jail[id];g.bankrupt.push(id);g.owe=null;ev(g,{k:'bankrupt',by:id,to:creditor});
 if(alive(g).length<=1)finish(g,'เหลือเศรษฐีคนเดียว!');else if(g.ids[g.turn]===id)nextTurn(g);else if(g.phase==='debt')g.phase='roll';}
function finish(g,why){const live=alive(g),worth=Object.fromEntries(g.ids.map(id=>[id,netWorth(g,id)]));const best=Math.max(...live.map(id=>worth[id]));
 g.done=true;g.phase='done';g.winners=live.filter(id=>worth[id]===best);g.worth=worth;g.message=why;ev(g,{k:'win',winners:g.winners,why});}
function nextTurn(g){const live=alive(g);if(live.length<=1){if(!g.done)finish(g,'เหลือเศรษฐีคนเดียว!');return;}
 g.doubles=0;g.owe=null;g.offer=null;g.turnNo++;let i=g.turn;for(let k=1;k<=g.ids.length;k++){const j=(g.turn+k)%g.ids.length;if(live.includes(g.ids[j])){i=j;break;}}
 if(i<=g.turn){g.round++;if(g.settings.maxRounds&&g.round>g.settings.maxRounds){g.turn=i;finish(g,`ครบ ${g.settings.maxRounds} รอบ • ทรัพย์สินรวมมากสุดชนะ`);return;}
  if(g.settings.festival){g.festival=PROPERTY_GROUPS[randomInt(PROPERTY_GROUPS.length)];ev(g,{k:'festival',group:g.festival,round:g.round});}
  if(g.settings.lateRent&&g.round===g.settings.lateRent+1)ev(g,{k:'surge',round:g.round});}
 g.turn=i;g.phase='roll';g.turnAt=Date.now();g.message=g.jail[g.ids[i]]!==undefined?'ติดคุกอยู่ ทอยให้ได้แต้มคู่ หรือจ่ายค่าประกัน':'สร้างบ้าน ต่อรอง หรือทอยลูกเต๋าได้เลย';}
function endMove(g){if(g.done||g.phase!=='roll')return;const id=g.ids[g.turn];if(g.doubles>0&&g.jail[id]===undefined&&!g.bankrupt.includes(id)){g.message='แต้มคู่! ทอยได้อีกครั้ง';return;}nextTurn(g);}
function toJail(g,id){g.pos[id]=JAIL;g.jail[id]=0;g.doubles=0;ev(g,{k:'jail',by:id});nextTurn(g);}
function moveTo(g,id,to,collect=true){const from=g.pos[id];if(collect&&to<from){const bonus=to===0?2:1;g.money[id]+=g.settings.salary*bonus;ev(g,{k:'salary',by:id,amount:g.settings.salary*bonus,exact:to===0});}g.pos[id]=to;}
function land(g,id,dice){const i=g.pos[id],s=BOARD[i];
 if(s.price!==undefined){const o=g.owner[i];if(o===undefined){g.phase='buy';g.message=`ซื้อ ${s.name} ราคา ${s.price} หรือไม่`;ev(g,{k:'land',by:id,sq:i});return;}
  if(o!==id){const r=rent(g,i,dice);ev(g,{k:'rent',by:id,to:o,sq:i,amount:r,boost:rentBoost(g,i)});
   if(pay(g,id,o,r,`ค่าเช่า ${s.name}`)&&g.settings.buyout&&!g.houses[i]&&g.money[id]>=buyoutPrice(i)){g.phase='buyout';g.offer={sq:i,price:buyoutPrice(i),to:o};g.message=`ซื้อต่อ ${s.name} ในราคา ${buyoutPrice(i)} หรือไม่`;}}return;}
 if(s.type==='tax'){ev(g,{k:'tax',by:id,sq:i,amount:s.amount});pay(g,id,sink(g),s.amount,s.name);return;}
 if(s.type==='gotojail'){toJail(g,id);return;}
 if(s.type==='parking'){if(g.settings.jackpot&&g.jackpot>0){const n=g.jackpot;g.jackpot=0;g.money[id]+=n;ev(g,{k:'jackpot',by:id,amount:n});}return;}
 if(s.type==='chance'||s.type==='fate')drawCard(g,id,s.type,dice);}
function drawCard(g,id,deck,dice){const pile=g.deck[deck],n=pile.shift();pile.push(n);const c=(deck==='chance'?CHANCE:FATE)[n];ev(g,{k:'card',by:id,deck,text:c.text,kind:c.kind});
 if(c.kind==='money'){if(c.amount>=0)g.money[id]+=c.amount;else pay(g,id,sink(g),-c.amount,c.text);}
 else if(c.kind==='card')g.jailCards[id]++;
 else if(c.kind==='jail')toJail(g,id);
 else if(c.kind==='goto'){moveTo(g,id,c.to);ev(g,{k:'move',by:id,to:c.to});land(g,id,dice);}
 else if(c.kind==='back'){moveTo(g,id,(g.pos[id]-c.steps+40)%40,false);ev(g,{k:'move',by:id,to:g.pos[id],back:true});land(g,id,dice);}
 else if(c.kind==='rail'){let p=g.pos[id];do p=(p+1)%40;while(BOARD[p].type!=='rail');moveTo(g,id,p);ev(g,{k:'move',by:id,to:p});land(g,id,dice);}
 else if(c.kind==='repairs'){const bill=owned(g,id).reduce((n,i)=>n+((g.houses[i]||0)===5?c.hotel:(g.houses[i]||0)*c.house),0);if(bill)pay(g,id,sink(g),bill,c.text);}
 else if(c.kind==='each'){let got=0;for(const o of alive(g))if(o!==id){const n=Math.min(g.money[o],c.amount);g.money[o]-=n;got+=n;}g.money[id]+=got;}
 else if(c.kind==='swap'){const r=richest(g);if(r!==id){const p=g.pos[r];g.pos[r]=g.pos[id];g.pos[id]=p;ev(g,{k:'swap',by:id,target:r,to:p,targetTo:g.pos[r]});}}
 else if(c.kind==='seize'){const r=richest(g);const free=r===id?[]:owned(g,r).filter(i=>!g.houses[i]).sort((a,b)=>BOARD[a].price-BOARD[b].price);if(free.length){g.owner[free[0]]=id;ev(g,{k:'seize',by:id,target:r,sq:free[0]});}}
 else if(c.kind==='quake'){let lost=0;for(const i of Object.keys(g.houses)){g.houses[i]--;lost++;if(!g.houses[i])delete g.houses[i];}ev(g,{k:'quake',by:id,lost});}
 else if(c.kind==='richtax'){const r=richest(g);let paid=0;for(const o of alive(g))if(o!==r){const n=Math.min(g.money[r],c.amount);g.money[r]-=n;g.money[o]+=n;paid+=n;}ev(g,{k:'richtax',by:id,target:r,amount:paid});}}
// ค่าดวง: what a dice result is worth to the roller — rent owed, taxes, jail, salary for passing start, the jackpot, a free property.
function diceWorth(g,id,a,b){const sum=a+b,dbl=a===b;
 if(g.jail[id]!==undefined){if(!dbl)return -60;}else if(dbl&&g.doubles>=2)return -200;
 const from=g.pos[id],to=(from+sum)%40,s=BOARD[to],o=g.owner[to];let v=(to<from?g.settings.salary:0)+(dbl&&g.jail[id]===undefined?15:0);
 if(s.type==='gotojail')return v-200;
 if(s.type==='tax')v-=s.amount||100;else if(s.type==='parking')v+=g.settings.jackpot?g.jackpot:0;
 else if(s.price){if(o===undefined)v+=30;else if(o!==id&&!g.bankrupt.includes(o))v-=rent(g,to,sum);}
 return v;}
function luckyDice(g,id){const i=luckyIndex(luck('monopoly',id),36,k=>diceWorth(g,id,1+Math.floor(k/6),1+k%6),randomInt(36));return [1+Math.floor(i/6),1+i%6];}
function roll(g,id){const d=luckyDice(g,id),sum=d[0]+d[1],dbl=d[0]===d[1];g.dice=d;
 if(g.jail[id]!==undefined){if(dbl){delete g.jail[id];ev(g,{k:'roll',by:id,dice:d,free:true});}
  else{g.jail[id]++;if(g.jail[id]<3||g.money[id]<JAIL_FINE){ev(g,{k:'roll',by:id,dice:d,stuck:true});nextTurn(g);return;}
   g.money[id]-=JAIL_FINE;give(g,sink(g),JAIL_FINE);delete g.jail[id];ev(g,{k:'roll',by:id,dice:d,fined:JAIL_FINE});}
  g.doubles=0;}
 else{if(dbl)g.doubles++;if(g.doubles>=3){ev(g,{k:'roll',by:id,dice:d,speeding:true});toJail(g,id);return;}ev(g,{k:'roll',by:id,dice:d});}
 const before=g.turnNo;moveTo(g,id,(g.pos[id]+sum)%40);ev(g,{k:'move',by:id,to:g.pos[id]});land(g,id,sum);
 if(g.turnNo===before)endMove(g);}
function manage(g,id,a){const i=Number(a.square),s=BOARD[i];if(!s)throw Error('ไม่พบช่องนี้');
 if(a.type==='build'){const why=canBuild(g,id,i);if(why)throw Error(why);g.money[id]-=houseCost(i);g.houses[i]=(g.houses[i]||0)+1;ev(g,{k:'build',by:id,sq:i,houses:g.houses[i]});return;}
 if(a.type==='sellHouse'){const why=canSellHouse(g,id,i);if(why)throw Error(why);g.houses[i]--;if(!g.houses[i])delete g.houses[i];g.money[id]+=Math.floor(houseCost(i)/2);ev(g,{k:'sellHouse',by:id,sq:i,houses:g.houses[i]||0});return;}
 const why=canSell(g,id,i);if(why)throw Error(why);delete g.owner[i];g.money[id]+=Math.floor(s.price/2);ev(g,{k:'sell',by:id,sq:i,amount:Math.floor(s.price/2)});}
// Auction: bidders act in seat order after the lander, who bids last. It ends when nobody but the high bidder is left.
function startAuction(g,sq){g.auction={sq,bid:0,bidder:null,passed:[],mover:g.turn};g.phase='auction';ev(g,{k:'auction',sq});nextBidder(g);}
function nextBidder(g){const a=g.auction,live=alive(g);for(let k=1;k<=g.ids.length;k++){const j=(g.turn+k)%g.ids.length,id=g.ids[j];if(live.includes(id)&&!a.passed.includes(id)&&id!==a.bidder){g.turn=j;g.message=`ประมูล ${BOARD[a.sq].name} • ราคาตอนนี้ ${a.bid}`;return;}}
 g.turn=a.mover;g.auction=null;g.phase='roll';
 if(a.bidder){g.money[a.bidder]-=a.bid;g.owner[a.sq]=a.bidder;ev(g,{k:'auctionWin',by:a.bidder,sq:a.sq,amount:a.bid});}else ev(g,{k:'unsold',sq:a.sq});
 endMove(g);}
function validTrade(g,t){if(!alive(g).includes(t.from)||!alive(g).includes(t.to))return 'ผู้เล่นไม่อยู่ในเกมแล้ว';
 if(t.giveMoney>g.money[t.from])return 'เงินของผู้เสนอไม่พอ';if(t.getMoney>g.money[t.to])return 'เงินของอีกฝ่ายไม่พอ';
 for(const i of t.giveSquares)if(g.owner[i]!==t.from||g.houses[i])return 'ที่ดินที่เสนอต้องเป็นของคุณและไม่มีบ้าน';
 for(const i of t.getSquares)if(g.owner[i]!==t.to||g.houses[i])return 'ที่ดินที่ขอต้องเป็นของอีกฝ่ายและไม่มีบ้าน';return null;}
export function monopolyAct(g,id,a){g.events=[];g.seq++;const t=a.type;g.turnAt=Date.now();
 if(g.phase==='buy'){const i=g.pos[id],s=BOARD[i];
  if(t==='buy'){if(g.money[id]<s.price)throw Error('เงินไม่พอ');g.money[id]-=s.price;g.owner[i]=id;ev(g,{k:'buy',by:id,sq:i,amount:s.price});}
  else if(t==='skip'){ev(g,{k:'skip',by:id,sq:i});if(g.settings.auction&&alive(g).length>1){startAuction(g,i);return;}}
  else throw Error('เลือกซื้อหรือไม่ซื้อก่อน');
  g.phase='roll';endMove(g);return;}
 if(g.phase==='auction'){const au=g.auction;
  if(t==='bid'){const amount=Math.floor(Number(a.amount)),min=au.bid?au.bid+10:10;if(!Number.isFinite(amount)||amount<min)throw Error(`ต้องเคาะอย่างน้อย ${min}`);if(amount>g.money[id])throw Error('เงินไม่พอ');au.bid=amount;au.bidder=id;ev(g,{k:'bid',by:id,sq:au.sq,amount});}
  else if(t==='pass'){au.passed.push(id);ev(g,{k:'passBid',by:id,sq:au.sq});}
  else throw Error('เคาะราคาหรือผ่าน');
  nextBidder(g);return;}
 if(g.phase==='buyout'){const o=g.offer;
  if(t==='takeover'){if(g.money[id]<o.price)throw Error('เงินไม่พอ');g.money[id]-=o.price;g.money[o.to]+=o.price;g.owner[o.sq]=id;ev(g,{k:'takeover',by:id,to:o.to,sq:o.sq,amount:o.price});}
  else if(t==='skip')ev(g,{k:'noTakeover',by:id,sq:o.sq});
  else throw Error('เลือกซื้อต่อหรือไม่');
  g.offer=null;g.phase='roll';endMove(g);return;}
 if(g.phase==='trade'){const tr=g.trade;
  if(t==='accept'){const why=validTrade(g,tr);if(why)throw Error(why);g.money[tr.from]+=tr.getMoney-tr.giveMoney;g.money[tr.to]+=tr.giveMoney-tr.getMoney;for(const i of tr.giveSquares)g.owner[i]=tr.to;for(const i of tr.getSquares)g.owner[i]=tr.from;ev(g,{k:'tradeDone',by:tr.to,from:tr.from,trade:tr});}
  else if(t==='decline')ev(g,{k:'tradeNo',by:tr.to,from:tr.from});
  else throw Error('ตอบรับหรือปฏิเสธข้อเสนอก่อน');
  g.turn=tr.mover;g.trade=null;g.phase='roll';g.message='ทอยลูกเต๋าได้เลย';return;}
 if(g.phase==='debt'){
  if(t==='bankrupt'){goBankrupt(g,id,g.owe.to);return;}
  if(!['sell','sellHouse'].includes(t))throw Error(`ต้องหาเงินอีก ${g.owe.amount-g.money[id]} ขายบ้านหรือที่ดิน หรือยอมล้มละลาย`);
  manage(g,id,a);const o=g.owe;if(g.money[id]>=o.amount){g.money[id]-=o.amount;give(g,o.to,o.amount);g.owe=null;g.phase='roll';ev(g,{k:'paid',by:id,to:o.to,amount:o.amount,reason:o.reason});endMove(g);}return;}
 if(['build','sell','sellHouse'].includes(t)){manage(g,id,a);return;}
 if(t==='offer'){const sq=v=>Array.isArray(v)?[...new Set(v.map(Number))].filter(i=>BOARD[i]?.price!==undefined):[];const money=v=>{const n=Math.floor(Number(v)||0);if(n<0||n>1e6)throw Error('จำนวนเงินไม่ถูกต้อง');return n;};
  const tr={from:id,to:String(a.to),giveMoney:money(a.giveMoney),getMoney:money(a.getMoney),giveSquares:sq(a.giveSquares),getSquares:sq(a.getSquares),mover:g.turn};
  if(tr.to===id||!g.ids.includes(tr.to))throw Error('เลือกผู้เล่นที่จะต่อรอง');if(!tr.giveMoney&&!tr.getMoney&&!tr.giveSquares.length&&!tr.getSquares.length)throw Error('ข้อเสนอว่างเปล่า');
  const why=validTrade(g,tr);if(why)throw Error(why);g.trade=tr;g.phase='trade';g.turn=g.ids.indexOf(tr.to);g.message='รอคำตอบข้อเสนอแลกเปลี่ยน';ev(g,{k:'offer',by:id,to:tr.to,trade:tr});return;}
 const jailed=g.jail[id]!==undefined;
 if(t==='bail'){if(!jailed)throw Error('คุณไม่ได้อยู่ในคุก');if(g.money[id]<JAIL_FINE)throw Error('เงินไม่พอจ่ายค่าประกัน');g.money[id]-=JAIL_FINE;give(g,sink(g),JAIL_FINE);delete g.jail[id];ev(g,{k:'bail',by:id,amount:JAIL_FINE});g.message='ออกจากคุกแล้ว ทอยลูกเต๋าได้เลย';return;}
 if(t==='card'){if(!jailed)throw Error('คุณไม่ได้อยู่ในคุก');if(!g.jailCards[id])throw Error('ไม่มีบัตรออกจากคุก');g.jailCards[id]--;delete g.jail[id];ev(g,{k:'usecard',by:id});g.message='ใช้บัตรออกจากคุกแล้ว ทอยลูกเต๋าได้เลย';return;}
 if(t!=='roll')throw Error('ทอยลูกเต๋า หรือจัดการทรัพย์สินก่อนทอย');
 roll(g,id);}
// Emoji reactions: any player in the game, any time, at most one every two seconds.
export function monopolyReact(g,id,a){if(!g.ids.includes(id))throw Error('คุณไม่ได้อยู่ในเกม');const emoji=String(a.emoji);if(!REACTIONS.includes(emoji))throw Error('เลือกอีโมจิจากรายการ');
 const now=Date.now();if(g.reactAt[id]&&now-g.reactAt[id]<2000)throw Error('ใจเย็น ๆ');g.reactAt[id]=now;g.events=[];g.seq++;ev(g,{k:'react',by:id,emoji});}
// What to do for a player who let the turn timer run out; 'bot' means "let the bot logic sell things off".
export function monopolyTimeout(g,now=Date.now()){const s=g.settings.turnSeconds;if(!s||g.done||!g.turnAt||now-g.turnAt<s*1000)return null;
 return {buy:{type:'skip'},auction:{type:'pass'},buyout:{type:'skip'},trade:{type:'decline'},debt:'bot',roll:{type:'roll'}}[g.phase]||null;}
// Teleports a player onto a square and resolves it like a roll would (used by tests and tooling, never by the API).
export function monopolyLand(g,id,square,dice=7){g.events=[];g.seq++;const before=g.turnNo;g.pos[id]=square;ev(g,{k:'move',by:id,to:square});land(g,id,dice);if(g.turnNo===before)endMove(g);}
