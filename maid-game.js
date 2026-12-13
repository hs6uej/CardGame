// อีแก่กินน้ำ (Old Maid): 51 cards (one queen removed). Pairs are dropped automatically; each turn draws one hidden card
// from the previous player still in the game. Whoever is left holding the odd queen is the อีแก่.
import {randomInt} from 'node:crypto';
import {luck,luckyIndex} from './luck.js';
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=randomInt(i+1);[a[i],a[j]]=[a[j],a[i]];}return a;}
// Drops every pair of equal ranks from a hand and returns the dropped cards.
function strip(g,id){const h=g.hands[id],by=new Map(),gone=[];for(const c of h)by.set(c.v,[...(by.get(c.v)||[]),c]);
 for(const group of by.values())gone.push(...group.slice(0,group.length-group.length%2));
 g.hands[id]=shuffle(h.filter(c=>!gone.includes(c)));g.pairs[id]+=gone.length/2;return gone;}
const active=g=>g.ids.filter(id=>!g.out.includes(id));
function checkOut(g,ids){for(const id of ids)if(!g.hands[id].length&&!g.out.includes(id))g.out.push(id);
 const left=active(g);if(left.length>1)return;
 g.done=true;g.loser=left[0]||null;g.winners=g.out.slice(0,1);g.message='จบเกม • หมดมือก่อนชนะ คนถือควีนใบสุดท้ายคืออีแก่';}
// The player this one draws from: the nearest earlier seat that is still in.
export function maidSource(g,id){const n=g.ids.length,i=g.ids.indexOf(id);for(let k=1;k<n;k++){const x=g.ids[(i-k+n)%n];if(!g.out.includes(x))return x;}return null;}
function advance(g,from){const n=g.ids.length;for(let k=1;k<=n;k++){const i=(from+k)%n;if(!g.out.includes(g.ids[i])){g.turn=i;return;}}}
export function maidStart(g,deck){const d=deck();d.splice(d.findIndex(c=>c.v===12),1);
 d.forEach((c,i)=>g.hands[g.ids[i%g.ids.length]].push(c));
 g.out=[];g.pairs=Object.fromEntries(g.ids.map(id=>[id,0]));g.seq=0;g.last=null;g.loser=null;g.deal=randomInt(1e9);
 for(const id of g.ids)strip(g,id);checkOut(g,g.ids);if(!g.done)advance(g,g.ids.length-1);}
export function maidAct(g,id,a){if(a.type!=='pick')throw Error('เลือกไพ่ที่จะจั่วจากเพื่อน');
 const src=maidSource(g,id),from=g.hands[src];
 if(!Number.isInteger(a.index)||a.index<0||a.index>=from.length)throw Error('เลือกไพ่ใบที่มีอยู่');
 // ค่าดวง: the cards are face down, so luck may quietly hand over a different one — a pair-maker, or the lone queen.
 const mine=g.hands[id],take=luckyIndex(luck('maid',id),from.length,i=>mine.some(c=>c.v===from[i].v)?2:from[i].v===12?-3:0,a.index);
 mine.push(from.splice(take,1)[0]);shuffle(from);
 const pair=strip(g,id);g.seq++;g.last={by:id,from:src,pair:pair.length?pair:null};
 checkOut(g,[id,src]);if(!g.done)advance(g,g.ids.indexOf(id));}
