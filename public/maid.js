// อีแก่กินน้ำ table: purple felt on the shared Pok Deng layout. On your turn, tap one face-down card of the highlighted player.
let mdView={deal:null,seq:null,turn:null,done:false,hand:null};
const mdName=(r,id)=>id===user.id?'คุณ':esc(r.players.find(p=>p.id===id)?.name||'ผู้เล่น');
const mdSort=h=>[...h].sort((a,b)=>a.v-b.v||a.id.localeCompare(b.id));
// Mirrors maidSource on the server: the nearest earlier seat still in the game.
function mdSource(g,id){const n=g.ids.length,i=g.ids.indexOf(id);for(let k=1;k<n;k++){const x=g.ids[(i-k+n)%n];if(!g.out.includes(x))return x;}return null;}
function mdSeat(r,g,id,me,src,myTurn){const p=r.players.find(x=>x.id===id)||{name:'ผู้เล่น'},h=g?.hands[id]||[],active=g&&!g.done&&g.ids[g.turn]===id,rank=g?g.out.indexOf(id):-1,win=g?.done&&g.winners.includes(id),lose=g?.done&&g.loser===id,target=!!g&&!g.done&&src===id;
 const status=!g?(id===r.host?'เจ้าของห้อง':'พร้อมเล่น'):lose?'<b class="pd-chip md-old">👵 อีแก่!</b>':rank>=0?`<b class="pd-chip ${rank===0?'pok':''}">${rank===0?'🎉 หมดมือคนแรก':`หมดมือ อันดับ ${rank+1}`}</b>`:active?'<b class="pd-chip think">กำลังเลือก<i>.</i><i>.</i><i>.</i></b>':`<b class="pd-chip wait">${h.length} ใบ • ทิ้งแล้ว ${g.pairs[id]} คู่</b>`;
 const cards=me&&!g?.done?'':h.map((c,i)=>c.hidden?(target&&myTurn?`<button type="button" class="pd-card md-pick" data-md-pick="${i}" aria-label="จั่วใบที่ ${i+1}"><span class="pd-back"></span></button>`:`<span class="pd-card" data-i="${i}"><span class="pd-back"></span></span>`):`<span class="pd-card" data-i="${i}">${card(c)}</span>`).join('');
 return `<div class="pd-seat ${me?'me':''} ${active?'active':''} ${win?'winner':''} ${target?'md-target':''} ${lose?'md-loser':''}" data-seat="${esc(id)}">${win?'<span class="pd-crown" aria-hidden="true">👑</span>':''}<div class="pd-who">${avatarMarkup(p)}<strong>${esc(p.name)}${me?' (คุณ)':''}</strong></div>${cards?`<div class="pd-cards md-fan">${cards}</div>`:''}${target&&!me?`<span class="md-arrow">${myTurn?'👆 แตะไพ่หนึ่งใบเพื่อจั่ว':`${mdName(r,g.ids[g.turn])} จั่วจากคนนี้`}</span>`:''}${status}</div>`;}
function mdLast(r,g){const l=g.last;if(!l)return '<p class="kg-last">ทิ้งคู่ในมือให้แล้ว เริ่มจั่วไพ่จากเพื่อนได้เลย</p>';
 return `<p class="kg-last">${mdName(r,l.by)} จั่วจาก ${mdName(r,l.from)} ${l.pair?'แล้วได้คู่!':'• ยังไม่ได้คู่'}</p>${l.pair?`<div class="kg-top md-pair">${l.pair.map(c=>card(c)).join('')}</div>`:''}`;}
function renderMaid(r){const g=r.state,me=user.id,myTurn=!!g&&!g.done&&g.ids[g.turn]===me,h=g?mdSort(g.hands[me]||[]):[],others=r.players.filter(p=>p.id!==me),src=g&&!g.done?mdSource(g,g.ids[g.turn]):null,fresh=g&&mdView.deal!==g.deal,iAmOut=g?.out.includes(me);
 const order=g?.done?[...g.out,...(g.loser?[g.loser]:[])]:[];
 const center=!g?`<div class="pd-center"><div class="pd-title">อีแก่กินน้ำ</div><p>${r.players.length<2?'รอเพื่อนเข้าวงอย่างน้อย 2 คน':'พร้อมแจกไพ่แล้ว'}</p></div>`:
  g.done?`<div class="pd-center"><div class="pd-result"><h2>${g.loser?`${mdName(r,g.loser)} ${g.loser===me?'เป็น':'คือ'}อีแก่! 👵`:esc(g.message)}</h2><ol>${order.map((id,i)=>`<li class="${g.winners.includes(id)?'win':''}"><span>${i+1}</span><strong>${mdName(r,id)}</strong><em>${id===g.loser?'ถือควีนใบสุดท้าย':`ทิ้ง ${g.pairs[id]} คู่`}</em></li>`).join('')}</ol></div></div>`:
  `<div class="pd-center">${mdLast(r,g)}<p class="pd-turn ${myTurn?'mine':''}">${myTurn?`ตาคุณ! จั่วไพ่หนึ่งใบจาก ${mdName(r,src)}`:`ตาของ ${mdName(r,g.ids[g.turn])}`}</p></div>`;
 app.innerHTML=`<div class="row"><div><p>อีแก่กินน้ำ • รหัสชวนเพื่อน <strong>${r.id}</strong></p><h2>${esc(r.name)}</h2></div><button class="secondary" data-do="leave">ออกจากห้อง</button></div>
 <details><summary>กติกาของโต๊ะนี้</summary>${rules.maid}</details>
 <div class="pd-table md-table"><div class="pd-row">${others.map(p=>mdSeat(r,g,p.id,false,src,myTurn)).join('')}</div>${center}<div class="pd-row bottom">${r.players.some(p=>p.id===me)?mdSeat(r,g,me,true,src,myTurn):''}</div></div>
 ${g&&!g.done?(iAmOut?'<p class="center md-safe">🎉 ไพ่หมดมือแล้ว คุณรอดจากอีแก่! นั่งลุ้นเพื่อนต่อได้เลย</p>':`<p class="center muted kg-hint">${src===me?`ระวัง! ${mdName(r,g.ids[g.turn])} กำลังจะจั่วไพ่จากมือคุณ`:h.some(c=>c.v===12)?'คุณถือควีนอยู่ ลุ้นให้เพื่อนจั่วไป 🤫':'ไพ่ในมือคุณ • ได้คู่เมื่อไหร่ระบบทิ้งให้อัตโนมัติ'}</p><div class="hand md-hand">${h.map(c=>`<span class="playing-card" data-md-card="${esc(c.id)}" aria-label="${esc(c.label)}" title="${esc(c.label)}">${cardArtwork(c)}</span>`).join('')}</div>`):''}
 ${(!g||g.done)&&r.host===me?`<div class="center"><button class="pd-start md-start" data-do="start" ${r.players.length<2?'disabled':''}>${g?'แจกรอบใหม่':'แจกไพ่ เริ่มเกม'}</button></div>`:''}${botControls(r)}`;
 if(!g){mdView={deal:null,seq:null,turn:null,done:false,hand:null};return;}
 if(fresh)app.querySelectorAll('.md-hand .playing-card').forEach((el,i)=>{el.classList.add('kg-in');el.style.setProperty('--i',i);});
 else if(mdView.seq!==g.seq){app.querySelector('.md-pair')?.classList.add('kg-drop');const l=g.last;
  if(l?.by===me&&mdView.hand){const got=h.find(c=>!mdView.hand.includes(c.id));if(got)app.querySelector(`[data-md-card="${CSS.escape(got.id)}"]`)?.classList.add('kg-in','kg-new');if(l.pair)unoBanner('ได้คู่! ทิ้งไป 2 ใบ','uno');else if(got?.v===12)unoBanner('โอ๊ะ… ได้ควีนมา 👵','mine');}
  if(!g.done&&g.out.includes(me)&&!mdView.out)unoBanner('ไพ่หมดมือ รอดแล้ว! 🎉','uno');}
 if(g.done&&!mdView.done)unoConfetti(g.winners.includes(me));
 else if(myTurn&&(fresh||mdView.turn!==g.turn))unoBanner('ตาคุณแล้ว!','mine');
 mdView={deal:g.deal,seq:g.seq,turn:g.turn,done:g.done,hand:h.map(c=>c.id),out:g.out.includes(me)};}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-md-pick]');if(!b)return;
 try{b.classList.add('md-picked');await api('action',{type:'pick',index:Number(b.dataset.mdPick)});await refresh(true);}catch(err){toast(err.message);}});
