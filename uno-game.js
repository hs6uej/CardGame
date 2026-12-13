// UNO rules with host-selectable options. Defaults follow the official Mattel rules.
import {randomInt} from 'node:crypto';
import {luckyDraw} from './luck.js';
export const COLORS=['red','yellow','green','blue'];
export const UNO_DEFAULTS={handSize:7,drawFour:true,fourRule:true,drawMode:'one',stacking:false,unoCall:true,sevenZero:false};
export function unoSettings(s={}){const d=UNO_DEFAULTS,bool=(k)=>typeof s[k]==='boolean'?s[k]:d[k];
 return {handSize:[4,5,6,7,8,10].includes(s.handSize)?s.handSize:d.handSize,drawFour:bool('drawFour'),fourRule:bool('fourRule'),drawMode:['one','until'].includes(s.drawMode)?s.drawMode:d.drawMode,stacking:bool('stacking'),unoCall:bool('unoCall'),sevenZero:bool('sevenZero')};}
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=randomInt(i+1);[a[i],a[j]]=[a[j],a[i]];}return a;}
export function unoDeck(set){const values=[0,...[1,2,3,4,5,6,7,8,9].flatMap(v=>[v,v]),'skip','skip','reverse','reverse','+2','+2'];
 const cards=COLORS.flatMap(s=>values.map((v,i)=>({id:`${s}-${i}`,s,v,label:String(v)})));
 for(let i=0;i<4;i++)cards.push({id:`wild-${i}`,s:'wild',v:'wild',label:'W'});
 if(set.drawFour)for(let i=0;i<4;i++)cards.push({id:`wild4-${i}`,s:'wild',v:'+4',label:'+4'});
 return shuffle(cards);}
export function unoStart(g,settings){const set=g.settings=unoSettings(settings);g.deck=unoDeck(set);
 for(const id of g.ids)g.hands[id]=g.deck.splice(0,set.handSize);
 g.top=g.deck.splice(g.deck.findIndex(c=>typeof c.v==='number'),1)[0];g.color=g.top.s;g.discard=[];g.direction=1;g.stack=0;g.drawn=false;g.seq=0;g.events=[];}
function take(g,id,count){let got=0;for(let i=0;i<count;i++){if(!g.deck.length)g.deck=shuffle(g.discard.splice(0));if(!g.deck.length)break;luckyDraw('uno',id,g.deck,c=>(unoLegal(g,g.hands[id],c)?10:0)+(c.v==='+4'?5:c.s==='wild'?4:c.v==='+2'?3:typeof c.v==='string'?2:0));g.hands[id].push(g.deck.pop());got++;}return got;}
// Whether card c may be played now from hand h.
export function unoLegal(g,h,c){if(!c)return false;
 if(g.stack>0)return c.v==='+4'||(c.v==='+2'&&g.top.v==='+2');
 if(c.v==='+4'&&g.settings.fourRule&&h.some(x=>x!==c&&x.s===g.color))return false;
 return c.s==='wild'||c.s===g.color||c.v===g.top.v;}
const next=(g,n=1)=>(g.turn+n*g.direction+g.ids.length*4)%g.ids.length;
function endTurn(g,steps=1){g.turn=next(g,steps);g.drawn=false;}
export function unoAct(g,id,a){const h=g.hands[id],set=g.settings,ev=[];g.events=ev;g.seq++;
 if(a.type==='pass'){if(!g.drawn)throw Error('ต้องจั่วก่อนจึงจะผ่านได้');ev.push({kind:'pass',by:id});endTurn(g);return;}
 if(a.type==='draw'){
  if(g.drawn)throw Error('จั่วไปแล้ว เลือกลงใบที่จั่วหรือผ่าน');
  if(g.stack>0){const n=take(g,id,g.stack);ev.push({kind:'take',by:id,count:n});g.stack=0;endTurn(g);return;}
  let n=0,c;do{if(!take(g,id,1))break;n++;c=h[h.length-1];}while(set.drawMode==='until'&&!unoLegal(g,h,c)&&n<40);
  if(n&&unoLegal(g,h,c)){g.drawn=true;ev.push({kind:'draw',by:id,count:n,playable:true});return;}
  ev.push({kind:'draw',by:id,count:n,playable:false});endTurn(g);return;}
 const c=h.find(c=>c.id===a.card);
 if(!c)throw Error('ไม่พบไพ่ใบนี้');
 if(g.drawn&&c!==h[h.length-1])throw Error('หลังจั่ว ลงได้เฉพาะใบที่เพิ่งจั่ว');
 if(!unoLegal(g,h,c))throw Error(g.stack>0?`ต้องซ้อน +2/+4 หรือรับ +${g.stack}`:c.v==='+4'&&set.fourRule?'+4 ลงได้เฉพาะตอนไม่มีไพ่สีเดียวกับกอง':'ไพ่ต้องมีสีหรือสัญลักษณ์ตรงกัน');
 if(c.s==='wild'&&!COLORS.includes(a.color))throw Error('เลือกสี');
 const others=g.ids.filter(x=>x!==id);
 if(set.sevenZero&&c.v===7&&h.length>1&&!others.includes(a.target)){if(others.length===1)a.target=others[0];else throw Error('เลือกคนที่จะสลับไพ่ด้วย');}
 h.splice(h.indexOf(c),1);g.discard.push(g.top);g.top=c;g.color=c.s==='wild'?a.color:c.s;g.drawn=false;
 ev.push({kind:'play',by:id,card:c,color:g.color});
 if(h.length===1&&set.unoCall){if(a.uno)ev.push({kind:'uno',by:id});else ev.push({kind:'penalty',by:id,count:take(g,id,2)});}
 else if(h.length===1)ev.push({kind:'uno',by:id});
 let steps=1;
 if(c.v==='reverse'){g.direction*=-1;ev.push({kind:'reverse',by:id});if(g.ids.length===2)steps=2;}
 if(c.v==='skip'){steps=2;ev.push({kind:'skip',by:id,target:g.ids[next(g)]});}
 if(c.v==='+2'||c.v==='+4'){const n=c.v==='+2'?2:4;
  if(set.stacking){g.stack+=n;ev.push({kind:'stack',by:id,target:g.ids[next(g)],count:g.stack});}
  else{const target=g.ids[next(g)];ev.push({kind:'take',by:target,count:take(g,target,n),forced:true});steps=2;}}
 if(!h.length){endTurn(g,steps);g.done=true;g.winners=[id];g.message='มีผู้ชนะแล้ว!';return;}
 if(set.sevenZero&&c.v===7){const t=a.target;[g.hands[id],g.hands[t]]=[g.hands[t],g.hands[id]];ev.push({kind:'swap',by:id,target:t});}
 if(set.sevenZero&&c.v===0){const hands=g.ids.map(x=>g.hands[x]);g.ids.forEach((x,i)=>{g.hands[x]=hands[(i-g.direction+g.ids.length)%g.ids.length];});ev.push({kind:'rotate',by:id});}
 endTurn(g,steps);}
