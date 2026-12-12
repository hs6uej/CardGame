// ไพ่แคง table: teal felt on the shared Pok Deng layout. Pick same-rank cards, then discard+draw, discard+pick up, flow, or knock.
let kgView={deal:null,seq:null,turn:null,done:false},kgSel=new Set();
const kgPts=c=>Math.min(c.v,10),kgTotal=h=>h.reduce((n,c)=>n+kgPts(c),0);
const kgName=(r,id)=>id===user.id?'คุณ':esc(r.players.find(p=>p.id===id)?.name||'ผู้เล่น');
const kgSort=h=>[...h].sort((a,b)=>a.v-b.v||a.id.localeCompare(b.id));
function kgSeat(r,g,id,me){const p=r.players.find(x=>x.id===id)||{name:'ผู้เล่น'},h=g?.hands[id]||[],active=g&&!g.done&&g.ids[g.turn]===id,win=g?.done&&g.winners.includes(id);
 const status=!g?(id===r.host?'เจ้าของห้อง':'พร้อมเล่น'):g.done?(g.knocker===id?`<b class="pd-chip ${win?'pok':''}">แคง${win?'ผ่าน':'ไม่ผ่าน'}</b>`:''):active?'<b class="pd-chip think">กำลังคิด<i>.</i><i>.</i><i>.</i></b>':`<b class="pd-chip wait">${h.length} ใบ</b>`;
 const cards=me&&!g?.done?'':(g?.done?kgSort(h):h).map((c,i)=>`<span class="pd-card" data-i="${i}">${c.hidden?'<span class="pd-back"></span>':card(c)}</span>`).join('');
 return `<div class="pd-seat ${me?'me':''} ${active?'active':''} ${win?'winner':''}" data-seat="${esc(id)}">${win?'<span class="pd-crown" aria-hidden="true">👑</span>':''}<div class="pd-who">${avatarMarkup(p)}<strong>${esc(p.name)}${me?' (คุณ)':''}</strong></div>${cards?`<div class="pd-cards">${cards}</div>`:''}${g?.done?`<span class="pd-score ${win?'pok':''}">${g.totals[id]} แต้ม</span>`:me&&g?`<span class="pd-score">${kgTotal(h)} แต้ม</span>`:''}${status}</div>`;}
function kgLast(r,g){const l=g.last;if(!l)return 'เริ่มรอบใหม่ ยังไม่มีไพ่ในกองทิ้ง';const who=kgName(r,l.by);
 if(l.kind==='flow')return `${who} ไหล ${l.count} ใบ ไม่ต้องจั่ว`;
 return `${who} ทิ้ง ${l.count} ใบ แล้ว${l.take==='pile'?`เก็บ ${esc(l.card?.label||'ไพ่')} จากกองทิ้ง`:'จั่วจากกอง'}`;}
function renderKaeng(r){const g=r.state,me=user.id,myTurn=g&&!g.done&&g.ids[g.turn]===me,h=g?kgSort(g.hands[me]||[]):[],others=r.players.filter(p=>p.id!==me);
 for(const id of kgSel)if(!myTurn||!h.some(c=>c.id===id))kgSel.delete(id);
 const chosen=h.filter(c=>kgSel.has(c.id)),top=g?.top,canFlow=myTurn&&top&&chosen.length&&chosen[0].v===top.cards[0].v,fresh=g&&kgView.deal!==g.deal,total=kgTotal(h);
 const ranked=g?.done?[...g.ids].sort((a,b)=>g.totals[a]-g.totals[b]):[];
 const center=!g?`<div class="pd-center"><div class="pd-title">ไพ่แคง</div><p>${r.players.length<2?'รอเพื่อนเข้าวงอย่างน้อย 2 คน':'พร้อมแจกไพ่แล้ว'}</p></div>`:
  g.done?`<div class="pd-center"><div class="pd-result"><h2>${esc(g.message)}</h2><ol>${ranked.map((id,i)=>`<li class="${g.winners.includes(id)?'win':''}"><span>${i+1}</span><strong>${kgName(r,id)}${g.knocker===id?' (แคง)':''}</strong><em>${g.totals[id]} แต้ม</em></li>`).join('')}</ol></div></div>`:
  `<div class="pd-center"><div class="kg-piles"><div class="kg-pile"><div class="pd-deck"><span></span><span></span><span></span></div><small>กองจั่ว ${g.deckCount} ใบ</small></div><div class="kg-pile"><div class="kg-top">${top?top.cards.map(c=>card(c)).join(''):'<div class="kg-empty">กองทิ้ง</div>'}</div><small>${top?`${kgName(r,top.by)} ทิ้งล่าสุด`:'ยังไม่มีไพ่ทิ้ง'}</small></div></div><p class="kg-last">${kgLast(r,g)}</p><p class="pd-turn ${myTurn?'mine':''}">${myTurn?'ตาคุณ! เลือกไพ่ที่จะทิ้ง หรือแคง':`ตาของ ${kgName(r,g.ids[g.turn])}`}</p></div>`;
 const hint=!myTurn?'รอถึงตาของคุณ':!chosen.length?(top&&h.some(c=>c.v===top.cards[0].v)?'กรอบเขียว = ไหลได้ (ทิ้งโดยไม่ต้องจั่ว) • แตะไพ่เพื่อเลือก':'แตะไพ่ที่จะทิ้ง เลขเดียวกันทิ้งพร้อมกันได้หลายใบ'):`เลือก ${chosen.length} ใบ (${chosen.reduce((n,c)=>n+kgPts(c),0)} แต้ม) • เลือกวิธีทิ้งด้านล่าง`;
 app.innerHTML=`<div class="row"><div><p>ไพ่แคง • รหัสชวนเพื่อน <strong>${r.id}</strong></p><h2>${esc(r.name)}</h2></div><button class="secondary" data-do="leave">ออกจากห้อง</button></div>
 <details><summary>กติกาของโต๊ะนี้</summary>${rules.kaeng}</details>
 <div class="pd-table kg-table"><div class="pd-row">${others.map(p=>kgSeat(r,g,p.id,false)).join('')}</div>${center}<div class="pd-row bottom">${r.players.some(p=>p.id===me)?kgSeat(r,g,me,true):''}</div></div>
 ${g&&!g.done?`<p class="center muted kg-hint">${hint}</p><div class="hand kg-hand">${h.map(c=>`<button type="button" class="playing-card ${kgSel.has(c.id)?'selected':''} ${myTurn&&top&&c.v===top.cards[0].v?'can-play':''}" data-kg-card="${esc(c.id)}" aria-pressed="${kgSel.has(c.id)}" aria-label="${esc(c.label)}" title="${esc(c.label)}" ${myTurn?'':'disabled'}>${cardArtwork(c)}<span class="card-check" aria-hidden="true">✓</span></button>`).join('')}</div>`:''}
 ${myTurn?`<div class="pd-actions kg-actions"><button type="button" class="pd-draw" data-kg-do="deck" ${chosen.length?'':'disabled'}>🂠 ทิ้งแล้วจั่ว</button>${(top?.cards||[]).map(c=>`<button type="button" class="kg-take" data-kg-do="pile" data-kg-pick="${esc(c.id)}" ${chosen.length?'':'disabled'}>↩ ทิ้งแล้วเก็บ ${esc(c.label)}</button>`).join('')}<button type="button" class="pd-stand" data-kg-do="flow" ${canFlow?'':'disabled'}>🌊 ไหล</button><button type="button" class="kg-knock" data-kg-do="knock">✊ แคง! (${total} แต้ม)</button></div>`:''}
 ${(!g||g.done)&&r.host===me?`<div class="center"><button class="pd-start kg-start" data-do="start" ${r.players.length<2?'disabled':''}>${g?'แจกรอบใหม่':'แจกไพ่ เริ่มเกม'}</button></div>`:''}${botControls(r)}`;
 if(!g){kgView={deal:null,seq:null,turn:null,done:false};return;}
 if(fresh)app.querySelectorAll('.pd-seat .pd-card,.kg-hand .playing-card').forEach((el,i)=>{el.classList.add(el.classList.contains('pd-card')?'deal':'kg-in');el.style.setProperty('--i',i);});
 else if(kgView.seq!==g.seq&&!g.done){app.querySelector('.kg-top')?.classList.add('kg-drop');const got=g.last?.by===me&&g.last.kind==='discard'&&kgView.hand&&h.find(c=>!kgView.hand.includes(c.id));if(got)app.querySelector(`[data-kg-card="${CSS.escape(got.id)}"]`)?.classList.add('kg-in','kg-new');}
 if(g.done&&!kgView.done){if(!fresh)app.querySelectorAll('.pd-seat:not(.me) .pd-card').forEach((el,i)=>{el.classList.add('reveal');el.style.setProperty('--i',i);});
  if(g.knocker)unoBanner(`${kgName(r,g.knocker)} แคง!`,'uno');unoConfetti(g.winners.includes(me));}
 else if(myTurn&&(fresh||kgView.turn!==g.turn))unoBanner('ตาคุณแล้ว!','mine');
 kgView={deal:g.deal,seq:g.seq,turn:g.turn,done:g.done,hand:h.map(c=>c.id)};}
document.addEventListener('click',async e=>{const c=e.target.closest('[data-kg-card]'),b=e.target.closest('[data-kg-do]');if(!c&&!b)return;
 const r=data.rooms.find(r=>r.players.some(p=>p.id===user.id)),g=r?.state;if(!g||r.game!=='kaeng')return;
 if(c){const h=g.hands[user.id],x=h.find(k=>k.id===c.dataset.kgCard);if(!x)return;
  if(kgSel.has(x.id))kgSel.delete(x.id);else{for(const id of kgSel)if(h.find(k=>k.id===id)?.v!==x.v)kgSel.delete(id);kgSel.add(x.id);}
  return renderKaeng(r);}
 const act=b.dataset.kgDo;
 try{if(act==='knock'){if(!confirm(`แคงด้วย ${kgTotal(g.hands[user.id])} แต้ม?\nถ้ามีคนแต้มต่ำกว่าหรือเท่ากัน คุณจะแพ้ทันที`))return;await api('action',{type:'knock'});}
  else await api('action',act==='flow'?{type:'flow',cards:[...kgSel]}:{type:'discard',cards:[...kgSel],take:act,pick:b.dataset.kgPick});
  kgSel.clear();await refresh(true);}catch(err){toast(err.message);}});
