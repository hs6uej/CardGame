function updateSlaveSelection(r){
 const g=r.state;if(!g||r.game!=='slave')return;
 const myTurn=!g.done&&g.ids[g.turn]===user.id;
 const hand=g.hands[user.id];for(const id of selected)if(!hand.some(c=>c.id===id))selected.delete(id);
 if(!myTurn)selected.clear();
 const chosen=hand.filter(c=>selected.has(c.id));
 const bombs=r.settings?.bombs!==false;
 const moves=myTurn?SlaveRules.moves(hand,g.top,bombs):[];
 const playable=new Set(moves.flat().map(c=>c.id));
 const compatible=new Set(moves.filter(m=>chosen.every(c=>m.some(x=>x.id===c.id))).flat().map(c=>c.id));
 document.querySelectorAll('.hand [data-card]').forEach(b=>{const id=b.dataset.card;b.classList.toggle('can-play',playable.has(id));b.classList.toggle('can-complete',chosen.length>0&&compatible.has(id)&&!selected.has(id));b.classList.toggle('unplayable',!playable.has(id));b.classList.toggle('selected',selected.has(id));b.setAttribute('aria-pressed',selected.has(id));});
 const preview=document.querySelector('#slave-preview');
 const ready=myTurn&&SlaveRules.canPlay(chosen,g.top,bombs);
 const slap=ready&&g.top&&chosen.length!==g.top.count;
 if(preview){preview.hidden=!myTurn;preview.classList.toggle('ready',ready);preview.innerHTML=`<p>${chosen.length?(ready?(slap?'พร้อมตบ!':'พร้อมลงไพ่'):'เลือกชุดไพ่ให้ครบก่อนลง'):'เลือกไพ่จากมือเพื่อเตรียมลง'}</p><div class="pile-cards">${chosen.map(c=>card(c)).join('')}</div>${chosen.length?'<div class="slave-actions"><button type="button" class="cancel-selection" data-clear-selection>ยกเลิกการเลือก</button></div>':''}`;}
 const button=document.querySelector('[data-do="play"]');if(button){button.disabled=!ready;button.textContent=slap?'ตบด้วยไพ่ที่เลือก':'ลงไพ่ที่เลือก';}
 const hint=document.querySelector('#slave-hint');if(hint)hint.textContent=!myTurn?'รอถึงตาของคุณ':moves.length?`กรอบเขียว = ไพ่ที่ลงได้ • กรอบม่วง = ไพ่ที่เลือก${bombs?' • ตองตบเดี่ยว / สี่ใบตบคู่':''}`:'ไม่มีชุดไพ่ที่ลงทับได้ กด ✋ ผ่าน';
}
document.addEventListener('click',e=>{if(!e.target.closest('[data-clear-selection]'))return;selected.clear();const r=data.rooms.find(r=>r.players.some(p=>p.id===user.id));if(r)updateSlaveSelection(r);});
