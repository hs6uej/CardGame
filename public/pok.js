// Pok Deng table: red-and-gold felt, dealing/drawing/reveal animations, score ring and result ranking.
let pdView={deal:null,counts:{},done:false,score:null};
const pdScore=h=>h.reduce((n,c)=>n+Math.min(c.v,10),0)%10;
const pdName=(r,id)=>id===user.id?'คุณ':esc(r.players.find(p=>p.id===id)?.name||'ผู้เล่น');
function pdLabel(h,pok){const s=pdScore(h);return pok&&h.length===2?`ป๊อก ${s}!`:`${s} แต้ม`;}
function pdSeat(r,g,id,me){const p=r.players.find(x=>x.id===id)||{name:'ผู้เล่น'},h=g?.hands[id]||[],active=g&&!g.done&&g.ids[g.turn]===id,pok=g?.pok?.includes(id),stood=g?.stood?.includes(id),win=g?.done&&g.winners.includes(id);
 const status=!g?(id===r.host?'เจ้าของห้อง':'พร้อมเล่น'):g.done?'':pok?'<b class="pd-chip pok">ป๊อก!</b>':active?'<b class="pd-chip think">กำลังคิด<i>.</i><i>.</i><i>.</i></b>':stood?`<b class="pd-chip">${h.length>2?'จั่วแล้ว':'อยู่'}</b>`:'<b class="pd-chip wait">รอตา</b>';
 const cards=h.map((c,i)=>`<span class="pd-card" data-i="${i}">${c.hidden?'<span class="pd-back"></span>':card(c)}</span>`).join('');
 const revealed=g&&!h.some(c=>c.hidden)&&h.length;
 return `<div class="pd-seat ${me?'me':''} ${active?'active':''} ${win?'winner':''}" data-seat="${esc(id)}">${win?'<span class="pd-crown" aria-hidden="true">👑</span>':''}<div class="pd-who">${avatarMarkup(p)}<strong>${esc(p.name)}${me?' (คุณ)':''}</strong></div><div class="pd-cards">${cards}</div>${revealed&&(me||g.done)?`<span class="pd-score ${pok&&h.length===2?'pok':''}">${pdLabel(h,pok)}</span>`:''}${status}</div>`;}
function renderPok(r){const g=r.state,me=user.id,myTurn=g&&!g.done&&g.ids[g.turn]===me,h=g?.hands[me]||[],mine=h.length&&!h[0].hidden?pdScore(h):null;
 const fresh=g&&pdView.deal!==g.deal,others=r.players.filter(p=>p.id!==me);
 const ranked=g?.done?[...g.ids].sort((a,b)=>pdScore(g.hands[b])-pdScore(g.hands[a])):[];
 const center=!g?`<div class="pd-center"><div class="pd-title">ป๊อกเด้ง</div><p>${r.players.length<2?'รอเพื่อนเข้าวงอย่างน้อย 2 คน':'พร้อมแจกไพ่แล้ว'}</p></div>`:
  g.done?`<div class="pd-center"><div class="pd-result"><h2>${esc(g.message)}</h2><ol>${ranked.map((id,i)=>`<li class="${g.winners.includes(id)?'win':''}"><span>${i+1}</span><strong>${pdName(r,id)}</strong><em>${pdLabel(g.hands[id],g.pok?.includes(id))}</em></li>`).join('')}</ol></div></div>`:
  `<div class="pd-center"><div class="pd-deck"><span></span><span></span><span></span></div><p class="pd-turn ${myTurn?'mine':''}">${myTurn?'ตาคุณ! จั่วหรืออยู่':`ตาของ ${pdName(r,g.ids[g.turn])}`}</p></div>`;
 app.innerHTML=`<div class="row"><div><p>ป๊อกเด้ง • รหัสชวนเพื่อน <strong>${r.id}</strong></p><h2>${esc(r.name)}</h2></div><button class="secondary" data-do="leave">ออกจากห้อง</button></div>
 <details><summary>กติกาของโต๊ะนี้</summary>${rules.pok}</details>
 <div class="pd-table"><div class="pd-row">${others.map(p=>pdSeat(r,g,p.id,false)).join('')}</div>${center}<div class="pd-row bottom">${r.players.some(p=>p.id===me)?pdSeat(r,g,me,true):''}</div></div>
 ${g&&!g.done&&mine!==null?`<div class="pd-mine"><div class="pd-ring" data-score="${mine}"><strong>${mine}</strong><span>แต้ม</span></div><p>${g.pok?.includes(me)?'ป๊อก! อยู่อัตโนมัติ รอเปิดไพ่':myTurn?(mine>=7?'แต้มดีแล้ว อยู่ก็ได้':mine<=3?'แต้มน้อย ลองจั่วดู':'จะเสี่ยงจั่ว หรืออยู่?'):g.stood?.includes(me)?'รอคนอื่นตัดสินใจ':'รอถึงตาคุณ'}</p></div>`:''}
 ${myTurn?`<div class="pd-actions"><button type="button" class="pd-draw" data-do="draw">🂠 จั่วใบที่ 3</button><button type="button" class="pd-stand" data-do="stand">✋ อยู่</button></div>`:''}
 ${(!g||g.done)&&r.host===me?`<div class="center"><button class="pd-start" data-do="start" ${r.players.length<2?'disabled':''}>${g?'แจกรอบใหม่':'แจกไพ่ เริ่มเกม'}</button></div>`:''}${botControls(r)}`;
 if(!g){pdView={deal:null,counts:{},done:false,score:null};return;}
 // Deal on a new round, slide in third cards, flip everything on reveal.
 let k=0;for(const id of g.ids){const seat=app.querySelector(`.pd-seat[data-seat="${CSS.escape(id)}"]`);if(!seat)continue;const n=g.hands[id].length,before=fresh?0:pdView.counts[id]??n;
  seat.querySelectorAll('.pd-card').forEach((el,i)=>{if(i>=before){el.classList.add('deal');el.style.setProperty('--i',fresh?i*g.ids.length+k:0);}else if(g.done&&!pdView.done&&id!==me){el.classList.add('reveal');el.style.setProperty('--i',k*3+i);}});k++;}
 if(g.done&&!pdView.done&&!fresh){if(g.winners.length)unoConfetti(g.winners.includes(me));}
 if(g.done&&!pdView.done)for(const id of g.pok||[])if(id!==me)unoBanner(`${pdName(r,id)} ป๊อก!`,'uno');
 if(!g.done&&fresh&&g.pok?.includes(me))unoBanner(`ป๊อก ${mine}!`,'uno');
 if(myTurn&&(fresh||pdView.turn!==g.turn))unoBanner('ตาคุณแล้ว!','mine');
 const ring=app.querySelector('.pd-ring');if(ring){const from=fresh||pdView.score===null?0:pdView.score;ring.style.setProperty('--p',mine/9);pdCount(ring.querySelector('strong'),from,mine);}
 pdView={deal:g.deal,counts:Object.fromEntries(g.ids.map(id=>[id,g.hands[id].length])),done:g.done,score:mine,turn:g.turn};}
function pdCount(el,from,to){if(from===to||unoReduced()){el.textContent=to;return;}const t0=performance.now();const step=t=>{const p=Math.min(1,(t-t0)/600);el.textContent=Math.round(from+(to-from)*p);if(p<1)requestAnimationFrame(step);};requestAnimationFrame(step);}
