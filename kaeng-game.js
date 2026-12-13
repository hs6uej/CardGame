// ไพ่แคง: five cards each, lowest total wins. A turn is one action: discard (then draw or pick up), flow, or knock.
import {randomInt} from 'node:crypto';
import {luckyDraw} from './luck.js';
export const kaengPoints=h=>h.reduce((n,c)=>n+Math.min(c.v,10),0);
export function kaengStart(g,deck){g.deck=deck();for(const id of g.ids)g.hands[id]=g.deck.splice(0,5);
 g.discard=[];g.top=null;g.deckCount=g.deck.length;g.turn=randomInt(g.ids.length);g.seq=0;g.last=null;g.totals=null;g.knocker=null;g.deal=randomInt(1e9);}
// Ends the round. A knocker wins only with the strictly lowest total; otherwise the lowest of the others win.
function finish(g,how,by){g.done=true;g.how=how;g.totals=Object.fromEntries(g.ids.map(id=>[id,kaengPoints(g.hands[id])]));
 const low=ids=>{const m=Math.min(...ids.map(id=>g.totals[id]));return ids.filter(id=>g.totals[id]===m);};
 if(how==='empty'){g.winners=[by];g.message='ไพ่หมดมือ ชนะทันที!';return;}
 if(how==='deck'){g.winners=low(g.ids);g.message='ไพ่กองหมด เปิดไพ่วัดแต้ม';return;}
 g.knocker=by;const others=g.ids.filter(id=>id!==by),best=low(others);
 if(g.totals[by]<g.totals[best[0]]){g.winners=[by];g.message=`แคงผ่าน! ${g.totals[by]} แต้ม ต่ำสุดในวง`;}
 else{g.winners=best;g.message=`แคงไม่ผ่าน! มีคนแต้มต่ำกว่าหรือเท่ากัน (${g.totals[best[0]]} แต้ม)`;}}
export function kaengAct(g,id,a){const h=g.hands[id];
 if(a.type==='knock'){g.seq++;g.last={kind:'knock',by:id};finish(g,'knock',id);return;}
 if(!['discard','flow'].includes(a.type))throw Error('เลือกทิ้งไพ่ ไหล หรือแคง');
 const cards=[...new Set(Array.isArray(a.cards)?a.cards:[])].map(x=>h.find(c=>c.id===x));
 if(!cards.length||cards.some(c=>!c))throw Error('เลือกไพ่ที่จะทิ้ง');
 if(cards.some(c=>c.v!==cards[0].v))throw Error('ทิ้งหลายใบได้เฉพาะไพ่เลขเดียวกัน');
 const prev=g.top;let got=null;
 if(a.type==='flow'){if(!prev||prev.cards[0].v!==cards[0].v)throw Error('ไหลได้เฉพาะไพ่เลขเดียวกับที่คนก่อนหน้าทิ้ง');}
 else if(a.take==='pile'){if(!prev)throw Error('ยังไม่มีไพ่ในกองทิ้ง');got=prev.cards.find(c=>c.id===a.pick)||prev.cards[0];}
 else if(a.take!=='deck')throw Error('เลือกจั่วจากกองหรือเก็บไพ่ที่ทิ้ง');
 g.hands[id]=h.filter(c=>!cards.includes(c));
 if(prev)g.discard.push(...prev.cards.filter(c=>c!==got));
 g.top={cards,by:id};
 if(a.type==='discard'){if(!got)luckyDraw('kaeng',id,g.deck,c=>-Math.min(c.v,10)+(g.hands[id].some(x=>x.v===c.v)?6:0));g.hands[id].push(got||g.deck.pop());}
 g.deckCount=g.deck.length;g.seq++;g.last={kind:a.type,by:id,count:cards.length,take:a.type==='flow'?null:got?'pile':'deck',...(got?{card:got}:{})};
 if(!g.hands[id].length)return finish(g,'empty',id);
 if(!g.deck.length)return finish(g,'deck');
 g.turn=(g.turn+1)%g.ids.length;}
