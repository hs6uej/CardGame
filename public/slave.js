// Slave table: host settings, seat status, a clear pass/play bar and event banners. Reuses UNO modal/banner styles.
const SLAVE_PRESETS={
 thai:{name:'มาตรฐานไทย',note:'เล่นจนครบอันดับ แลกไพ่คิง-สลาฟ',settings:{endMode:'full',passLock:true,bombs:true,clubStart:true,exchange:true}},
 quick:{name:'เล่นเร็ว',note:'จบเมื่อมีคนหมดมือคนแรก',settings:{endMode:'first',passLock:true,bombs:true,clubStart:true,exchange:false}},
 casual:{name:'สบาย ๆ',note:'ผ่านแล้วกลับมาลงได้ ไม่แลกไพ่',settings:{endMode:'first',passLock:false,bombs:true,clubStart:false,exchange:false}}};
const SLAVE_TOGGLES=[
 ['passLock','ผ่านแล้วหมดสิทธิ์ในกองนั้น','กดผ่านแล้วต้องรอจนกว่าจะเปิดกองใหม่'],
 ['bombs','ตองตบเดี่ยว / สี่ใบตบคู่','ลงตองทับไพ่เดี่ยว หรือสี่ใบทับคู่ได้ไม่ต้องเทียบแต้ม'],
 ['clubStart','3♣ เริ่มก่อน','คนที่ถือ 3 ดอกจิกได้เปิดกองแรก'],
 ['exchange','แลกไพ่คิง-สลาฟ','รอบถัดไปสลาฟให้ไพ่ใหญ่สุด 2 ใบแก่คิง คิงคืนใบเล็กสุด 2 ใบ (4 คน ควีน-ไพร่แลก 1 ใบ) และสลาฟเริ่มก่อน']];
const SLAVE_TITLES=n=>n===2?['คิง','สลาฟ']:n===3?['คิง','ไพร่','สลาฟ']:['คิง','ควีน','ไพร่','สลาฟ'];
let slaveView={room:null,seq:null,top:null,hand:new Set(),turn:null};
const slaveSet=r=>({...SLAVE_PRESETS.thai.settings,...(r.settings||{})});
function slaveRules(set){return ['3 ต่ำสุด 2 สูงสุด • ดอกเรียง ♣ ♦ ♥ ♠','ลงเดี่ยว คู่ ตอง หรือสี่ใบเลขเดียวกัน จำนวนเท่ากองและใบสูงสุดต้องใหญ่กว่า',set.bombs?'ตองตบเดี่ยว และสี่ใบตบคู่ได้ หลังตบเล่นต่อด้วยจำนวนเท่าชุดที่ตบ':'ห้ามตบ ต้องลงจำนวนเท่ากองเสมอ',set.passLock?'ผ่านแล้วหมดสิทธิ์จนกว่าจะเปิดกองใหม่':'ผ่านแล้วกลับมาลงได้ถ้ามีคนลงทับ','ทุกคนผ่าน เจ้าของกองเปิดกองใหม่',set.clubStart?'คนที่มี 3♣ เริ่มก่อน':'เจ้าของห้องเริ่มก่อน',set.endMode==='full'?'เล่นจนเหลือคนสุดท้าย จัดอันดับ คิง ควีน ไพร่ สลาฟ':'จบรอบเมื่อมีคนหมดมือคนแรก',...(set.exchange&&set.endMode==='full'?['รอบถัดไปแลกไพ่: สลาฟให้ 2 ใบใหญ่สุดแก่คิง คิงคืน 2 ใบเล็กสุด (4 คน ควีน-ไพร่แลก 1 ใบ) สลาฟเริ่มก่อน']:[])].map(t=>`<li>${t}</li>`).join('');}
function slaveSettingsPanel(r){const set=slaveSet(r),host=r.host===user.id,dis=host?'':'disabled',preset=Object.entries(SLAVE_PRESETS).find(([,p])=>Object.entries(p.settings).every(([k,v])=>set[k]===v))?.[0];
 return `<section class="panel uno-settings"><div class="row"><h2>ตั้งค่าโต๊ะสลาฟ</h2><span class="badge">${host?'คุณเป็นเจ้าของห้อง ปรับได้ก่อนเริ่มเกม':'เจ้าของห้องเป็นคนตั้งค่า'}</span></div>
 <div class="uno-presets">${Object.entries(SLAVE_PRESETS).map(([k,p])=>`<button type="button" class="uno-preset ${preset===k?'on':''}" data-slave="preset" data-value="${k}" ${dis}><strong>${p.name}</strong><span>${p.note}</span></button>`).join('')}</div>
 <div class="uno-field"><span>จบรอบเมื่อ</span><div class="uno-chips">${[['full','เล่นจนครบอันดับ ★'],['first','มีคนหมดมือคนแรก (เร็วกว่า)']].map(([v,t])=>`<button type="button" class="uno-chip ${set.endMode===v?'on':''}" data-slave="set" data-key="endMode" data-value="${v}" ${dis}>${t}</button>`).join('')}</div></div>
 <div class="uno-toggles">${SLAVE_TOGGLES.map(([k,t,d])=>`<button type="button" role="switch" aria-checked="${set[k]}" class="uno-toggle" data-slave="set" data-key="${k}" data-value="${!set[k]}" ${dis||(k==='exchange'&&set.endMode!=='full'?'disabled':'')}><span class="uno-switch" aria-hidden="true"></span><span><strong>${t}</strong><small>${d}${k==='exchange'&&set.endMode!=='full'?' • ใช้ได้เฉพาะโหมดเล่นจนครบอันดับ':''}</small></span></button>`).join('')}</div>
 <p class="small muted">★ = กติกาที่วงไทยนิยม • การตั้งค่าใช้กับรอบถัดไปที่กดเริ่ม</p></section>`;}
const slaveName=(r,id)=>id===user.id?'คุณ':esc(r.players.find(p=>p.id===id)?.name||'ผู้เล่น');
function slaveSeat(r,g,p){const n=g?.hands[p.id]?.length??0,active=g&&!g.done&&g.ids[g.turn]===p.id,place=g?.finished?.indexOf(p.id)??-1,titles=SLAVE_TITLES(r.players.length);
 const chips=!g?`<div class="small">${p.id===r.host?'เจ้าของห้อง':'พร้อมเล่น'}</div>`:`<div class="uno-backs" aria-label="${n} ใบ">${Array.from({length:Math.min(n,13)},()=>'<i></i>').join('')}</div><div class="small">${n} ใบ</div><div class="slave-chips">${place>=0&&(g.done?g.settings?.endMode==='full':true)?`<b class="slave-rank r${place}">${place===0?'👑 ':''}${titles[place]||'ที่ '+(place+1)}</b>`:''}${!g.done&&g.top&&g.passed.includes(p.id)?'<b class="slave-passed">ผ่าน</b>':''}${!g.done&&g.top&&g.last===p.id?'<b class="slave-owner">เจ้าของกอง</b>':''}</div>`;
 return `<div class="player uno-seat ${active?'active':''} ${!g?.done&&place>=0?'out':''}">${avatarMarkup(p)}<strong>${esc(p.name)}${p.id===user.id?' (คุณ)':''}</strong>${chips}</div>`;}
function renderSlave(r){const g=r.state,set=slaveSet(r),me=user.id,turn=g?.ids[g.turn],myTurn=g&&!g.done&&turn===me,h=g?.hands[me]||[];
 if(slaveView.room!==r.id||!g)slaveView={room:r.id,seq:null,top:null,hand:new Set(),turn:null};
 const moves=myTurn?SlaveRules.moves(h,g.top,set.bombs):[],titles=SLAVE_TITLES(r.players.length);
 const exchange=g&&!g.done&&g.exchange?.length&&g.seq===0?`<p class="slave-note">${g.exchange.map(x=>`${slaveName(r,x.from)} ให้ไพ่ใหญ่สุด ${x.count} ใบแก่ ${slaveName(r,x.to)} และได้ใบเล็กสุดคืน`).join(' • ')}</p>`:'';
 const center=!g?'<h2>รอเพื่อนเข้าวง</h2><p>ส่งรหัสห้องให้เพื่อน แล้วกดเริ่มเกม</p>':g.done?`<div class="uno-result"><h2>${esc(g.message)}</h2>${g.ranks&&g.settings?.endMode==='full'?`<ol class="slave-ranking">${g.ranks.map((id,i)=>`<li class="r${i}"><span>${i===0?'👑 ':''}${titles[i]}</span><strong>${slaveName(r,id)}</strong></li>`).join('')}</ol>`:`<p>ผู้ชนะ: ${g.winners.map(id=>slaveName(r,id)).join(', ')||'ไม่มี'}</p>`}</div>`:
  `${exchange}<div class="slave-pile">${slavePile(g.top)}${g.top?`<p class="small">ลงโดย ${slaveName(r,g.top.by||g.last)}</p>`:''}</div><p class="uno-turn ${myTurn?'mine':''}">${myTurn?(g.top?'ตาคุณแล้ว! ลงทับหรือผ่าน':'ตาคุณ! เปิดกองใหม่ ลงอะไรก็ได้'):`ตาของ ${slaveName(r,turn)}`}</p>${myTurn?'<div id="slave-preview" class="slave-preview" aria-live="polite"></div>':''}`;
 const bar=myTurn?`<div class="slave-bar"><p id="slave-hint"></p><div class="slave-bar-buttons"><button type="button" class="slave-pass ${g.top&&!moves.length?'urge':''}" data-do="pass" ${g.top?'':'disabled'}><span aria-hidden="true">✋</span> ${g.top?'ผ่าน':'คุณเปิดกอง ผ่านไม่ได้'}</button><button type="button" class="slave-play" data-do="play" disabled>ลงไพ่ที่เลือก</button></div></div>`:'';
 app.innerHTML=`<div class="row"><div><p>ไพ่สลาฟ • รหัสชวนเพื่อน <strong>${r.id}</strong></p><h2>${esc(r.name)}</h2></div><button class="secondary" data-do="leave">ออกจากห้อง</button></div>
 <details><summary>กติกาของโต๊ะนี้</summary><ul class="uno-rules">${slaveRules(set)}</ul></details>
 <div class="table"><div class="players">${r.players.map(p=>slaveSeat(r,g,p)).join('')}</div><div class="center">${center}</div>${(!g||g.done)&&r.host===me?`<button data-do="start" ${r.players.length<2?'disabled':''}>${g?'เล่นรอบใหม่':'เริ่มเกม'}</button>`:''}${botControls(r)}</div>
 ${!g||g.done?slaveSettingsPanel(r):''}
 ${g?`${bar}<h2 class="center">ไพ่ของคุณ</h2><div class="hand ${myTurn?'slave-my-turn':''}">${h.map(c=>card(c,myTurn)).join('')}</div>${g.done?r.players.filter(p=>p.id!==me).map(p=>`<section class="center"><p>${esc(p.name)}</p>${(g.hands[p.id]||[]).map(c=>card(c)).join('')}</section>`).join(''):''}`:''}`;
 updateSlaveSelection(r);
 if(!g)return;
 let fresh=0;app.querySelectorAll('.hand .playing-card').forEach((el,i)=>{if(slaveView.seq===null){el.classList.add('dealt');el.style.setProperty('--i',fresh++);}});
 const topKey=g.top?g.top.label+'|'+(g.top.by||''):null;if(g.top&&slaveView.seq!==null&&topKey!==slaveView.top)app.querySelectorAll('.slave-pile .playing-card').forEach((el,i)=>{el.classList.add('enter');el.style.setProperty('--i',i);});
 if(slaveView.seq!==null&&g.seq!==slaveView.seq)slaveEvents(r,g,slaveView.turn!==turn);
 if(g.done&&slaveView.seq!==null&&slaveView.seq!==g.seq&&g.winners.length)unoConfetti(g.winners.includes(me));
 slaveView={room:r.id,seq:g.seq,top:topKey,hand:new Set(h.map(c=>c.id)),turn};}
function slaveEvents(r,g,turnChanged){const n=r.players.length;for(const e of g.events||[]){const b={pass:()=>[`${slaveName(r,e.by)} ผ่าน ✋`,''],slap:()=>[`${slaveName(r,e.by)} ตบ! ${e.count===3?'ตอง':'สี่ใบ'}`,'hit'],out:()=>[`${slaveName(r,e.by)} หมดมือ! ${g.settings?.endMode==='full'?SLAVE_TITLES(n)[e.place-1]||'':''}`,'uno'],clear:()=>[`ทุกคนผ่าน — ${slaveName(r,e.by)} เปิดกองใหม่`,'swap']}[e.kind]?.();if(b)unoBanner(...b);}
 if(turnChanged&&!g.done&&g.ids[g.turn]===user.id&&!(g.events||[]).some(e=>e.kind==='clear'))unoBanner('ตาคุณแล้ว!','mine');}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-slave]');if(!b||b.disabled)return;const r=data?.rooms.find(x=>x.players.some(p=>p.id===user.id));if(!r)return;
 try{const settings=b.dataset.slave==='preset'?SLAVE_PRESETS[b.dataset.value].settings:{...slaveSet(r),[b.dataset.key]:b.dataset.key==='endMode'?b.dataset.value:b.dataset.value==='true'};await api('settings',{settings});await refresh(true);}catch(err){toast(err.message);}});
