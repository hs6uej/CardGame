// UNO table: host settings, modals for wild colour / drawn card / 7-swap target, and play animations.
const UNO_COLORS={red:'แดง',yellow:'เหลือง',green:'เขียว',blue:'น้ำเงิน'};
const UNO_PRESETS={
 standard:{name:'มาตรฐาน',note:'กติกา Mattel',settings:{handSize:7,drawFour:true,fourRule:true,drawMode:'one',stacking:false,unoCall:true,sevenZero:false}},
 quick:{name:'เล่นเร็ว',note:'แจก 5 ใบ ไม่มี +4 ไม่ต้องกด UNO',settings:{handSize:5,drawFour:false,fourRule:true,drawMode:'one',stacking:false,unoCall:false,sevenZero:false}},
 party:{name:'ปาร์ตี้',note:'ซ้อน +2/+4, 7-0, บลัฟ +4 ได้',settings:{handSize:7,drawFour:true,fourRule:false,drawMode:'one',stacking:true,unoCall:true,sevenZero:true}}};
const UNO_TOGGLES=[
 ['drawFour','ใส่ไพ่ +4','Wild Draw Four 4 ใบ (สำรับ 108 ใบ)'],
 ['fourRule','+4 ลงได้เฉพาะตอนไม่มีสีตรง','กติกาจริง ห้ามบลัฟ +4 ถ้ามีไพ่สีเดียวกับกอง'],
 ['stacking','ซ้อน +2 / +4','โดน +2 ซ้อน +2 หรือ +4 ส่งต่อได้ คนที่ซ้อนไม่ได้รับทั้งหมด'],
 ['unoCall','ต้องกด UNO!','ลงจนเหลือ 1 ใบโดยไม่กด UNO โดนจั่ว 2 ใบ'],
 ['sevenZero','กติกา 7-0','ลง 7 สลับไพ่กับคนที่เลือก • ลง 0 ทุกคนส่งไพ่ต่อตามทิศ']];
let unoView={room:null,top:null,hand:new Set(),seq:null,turn:null,won:null},unoArmed=false,unoModalCall=false,unoModalOpen=false,unoFlying=null,unoBanners=[],unoBannerBusy=false;
const unoSet=r=>({...UNO_PRESETS.standard.settings,...(r.settings||{})});
const unoName=(r,id)=>id===user.id?'คุณ':esc(r.players.find(p=>p.id===id)?.name||'ผู้เล่น');
function unoLegal(g,h,c,set){if(!c||c.hidden)return false;
 if(g.stack>0)return c.v==='+4'||(c.v==='+2'&&g.top.v==='+2');
 if(c.v==='+4'&&set.fourRule&&h.some(x=>x!==c&&x.s===g.color))return false;
 return c.s==='wild'||c.s===g.color||c.v===g.top.v;}
function unoRules(set){return [`แจกคนละ ${set.handSize} ใบ • สำรับ ${set.drawFour?108:104} ใบ`,'ลงสีหรือเลข/สัญลักษณ์ให้ตรงกับกอง • W เลือกสีได้ทุกเมื่อ',set.drawFour?`+4 ให้คนถัดไปจั่ว 4 และเลือกสี${set.fourRule?' (ลงได้เฉพาะตอนไม่มีสีตรงกอง)':''}`:'ไม่มีไพ่ +4','+2 ให้คนถัดไปจั่ว 2 • ⊘ ข้ามตา • ⇄ กลับทิศ (2 คน = ข้ามตา)',set.drawMode==='one'?'ลงไม่ได้ให้จั่ว 1 ใบ ถ้าใบนั้นลงได้จะเลือกลงหรือผ่านก็ได้':'ลงไม่ได้ให้จั่วไปเรื่อย ๆ จนได้ใบที่ลงได้ แล้วเลือกลงหรือผ่าน',set.stacking?'ซ้อน +2 บน +2 หรือ +4 บน +2/+4 ได้':'ห้ามซ้อน +2/+4',set.unoCall?'เหลือ 1 ใบต้องกด UNO! ไม่งั้นโดนจั่ว 2':'ไม่ต้องกด UNO',...(set.sevenZero?['7 = สลับไพ่กับคนที่เลือก • 0 = ทุกคนส่งไพ่ต่อตามทิศ']:[]),'ไพ่หมดมือก่อนชนะ'].map(t=>`<li>${t}</li>`).join('');}
function unoSettingsPanel(r){const set=unoSet(r),host=r.host===user.id,dis=host?'':'disabled',preset=Object.entries(UNO_PRESETS).find(([,p])=>Object.entries(p.settings).every(([k,v])=>set[k]===v))?.[0];
 return `<section class="panel uno-settings"><div class="row"><h2>ตั้งค่าโต๊ะ UNO</h2><span class="badge">${host?'คุณเป็นเจ้าของห้อง ปรับได้ก่อนเริ่มเกม':'เจ้าของห้องเป็นคนตั้งค่า'}</span></div>
 <div class="uno-presets">${Object.entries(UNO_PRESETS).map(([k,p])=>`<button type="button" class="uno-preset ${preset===k?'on':''}" data-uno="preset" data-value="${k}" ${dis}><strong>${p.name}</strong><span>${p.note}</span></button>`).join('')}</div>
 <div class="uno-field"><span>ไพ่เริ่มต้นต่อคน</span><div class="uno-chips">${[4,5,6,7,8,10].map(n=>`<button type="button" class="uno-chip ${set.handSize===n?'on':''}" data-uno="set" data-key="handSize" data-value="${n}" ${dis}>${n}${n===7?' ★':''}</button>`).join('')}</div></div>
 <div class="uno-field"><span>เมื่อไม่มีไพ่ลง</span><div class="uno-chips">${[['one','จั่ว 1 ใบ ★'],['until','จั่วจนกว่าจะลงได้ (เกมยาวขึ้นเกือบ 2 เท่า)']].map(([v,t])=>`<button type="button" class="uno-chip ${set.drawMode===v?'on':''}" data-uno="set" data-key="drawMode" data-value="${v}" ${dis}>${t}</button>`).join('')}</div></div>
 <div class="uno-toggles">${UNO_TOGGLES.map(([k,t,d])=>`<button type="button" role="switch" aria-checked="${set[k]}" class="uno-toggle" data-uno="set" data-key="${k}" data-value="${!set[k]}" ${dis||(k==='fourRule'&&!set.drawFour?'disabled':'')}><span class="uno-switch" aria-hidden="true"></span><span><strong>${t}</strong><small>${d}</small></span></button>`).join('')}</div>
 <p class="small muted">★ = กติกามาตรฐาน • การตั้งค่าใช้กับรอบถัดไปที่กดเริ่ม</p></section>`;}
function unoSeat(r,g,p){const n=g?.hands[p.id]?.length??0,active=g&&!g.done&&g.ids[g.turn]===p.id;
 return `<div class="player uno-seat ${active?'active':''}">${avatarMarkup(p)}<strong>${esc(p.name)}${p.id===user.id?' (คุณ)':''}</strong>${g?`<div class="uno-backs" aria-label="${n} ใบ">${Array.from({length:Math.min(n,12)},()=>'<i></i>').join('')}</div><div class="small">${n} ใบ${n===1&&!g.done?' <b class="uno-flag">UNO!</b>':''}</div>`:`<div class="small">${p.id===r.host?'เจ้าของห้อง':'พร้อมเล่น'}</div>`}</div>`;}
function renderUno(r){const g=r.state,set=unoSet(r),me=user.id,turn=g?.ids[g.turn],myTurn=g&&!g.done&&turn===me,h=g?.hands[me]||[];
 if(unoView.room!==r.id||!g)unoView={room:r.id,top:null,hand:new Set(),seq:null,turn:null,won:null};
 const canDraw=myTurn&&!g.drawn,needUno=myTurn&&set.unoCall&&h.length===2&&h.some(c=>unoLegal(g,h,c,set));if(!needUno)unoArmed=false;
 const board=g&&!g.done?`<div class="uno-board"><div class="uno-dir ${g.direction<0?'ccw':''}" aria-label="ทิศการเล่น ${g.direction>0?'ตามเข็ม':'ทวนเข็ม'}">${g.direction>0?'↻':'↺'}</div>
  <button type="button" class="uno-deck" data-uno="draw" ${canDraw?'':'disabled'} aria-label="${g.stack>0?`รับ +${g.stack}`:'จั่วไพ่'}"><span class="uno-back"></span><span class="uno-back"></span><span class="uno-back"></span><em>${canDraw?(g.stack>0?`รับ +${g.stack}`:'จั่ว'):'กองจั่ว'}</em></button>
  <div class="uno-pile c-${esc(g.color)}">${card(g.top)}${g.stack>0?`<span class="uno-stack">+${g.stack}</span>`:''}</div>
  <div class="uno-color c-${esc(g.color)}"><span></span>${UNO_COLORS[g.color]}</div></div>
  <p class="uno-turn ${myTurn?'mine':''}">${myTurn?(g.stack>0?`ตาคุณ! ซ้อน +2/+4 หรือรับ +${g.stack}`:g.drawn?'เลือกลงใบที่จั่วหรือผ่าน':'ตาคุณแล้ว!'):`ตาของ ${unoName(r,turn)}`}</p>`:'';
 const center=!g?'<h2>รอเพื่อนเข้าวง</h2><p>ส่งรหัสห้องให้เพื่อน แล้วกดเริ่มเกม</p>':g.done?`<div class="uno-result"><h2>${esc(g.message)}</h2><p>ผู้ชนะ: ${g.winners.map(id=>unoName(r,id)).join(', ')||'ไม่มี'}</p></div>`:board;
 app.innerHTML=`<div class="row"><div><p>UNO • รหัสชวนเพื่อน <strong>${r.id}</strong></p><h2>${esc(r.name)}</h2></div><button class="secondary" data-do="leave">ออกจากห้อง</button></div>
 <details><summary>กติกาของโต๊ะนี้</summary><ul class="uno-rules">${unoRules(set)}</ul></details>
 <div class="table uno-table"><div class="players">${r.players.map(p=>unoSeat(r,g,p)).join('')}</div><div class="center">${center}</div>${(!g||g.done)&&r.host===me?`<button data-do="start" ${r.players.length<2?'disabled':''}>${g?'เล่นรอบใหม่':'เริ่มเกม'}</button>`:''}${botControls(r)}</div>
 ${!g||g.done?unoSettingsPanel(r):''}
 ${g?`<h2 class="center">ไพ่ของคุณ</h2><div class="hand uno-hand ${myTurn?'my-turn':''}">${h.map(c=>card(c,myTurn)).join('')}</div>
 ${myTurn?`<div class="row center uno-actions">${needUno?`<button type="button" class="uno-call ${unoArmed?'on':''}" data-uno="call" aria-pressed="${unoArmed}">UNO!</button>`:''}${g.stack>0?`<button type="button" class="danger" data-uno="draw">รับ +${g.stack}</button>`:''}${g.drawn?'<button type="button" data-uno="drawn">ไพ่ที่จั่ว: ลงหรือผ่าน</button>':''}</div>`:''}
 ${g.done?r.players.filter(p=>p.id!==me).map(p=>`<section class="center"><p>${esc(p.name)}</p>${(g.hands[p.id]||[]).map(c=>card(c)).join('')}</section>`).join(''):''}`:''}`;
 if(!g)return;
 // Animations: diff against what this client showed last time.
 let fresh=0;app.querySelectorAll('.uno-hand .playing-card').forEach((el,i)=>{const c=h[i];if(myTurn)el.classList.add(unoLegal(g,h,c,set)&&(!g.drawn||i===h.length-1)?'playable':'blocked');if(unoView.seq===null||!unoView.hand.has(c.id)){el.classList.add('dealt');el.style.setProperty('--i',fresh++);}});
 const pile=app.querySelector('.uno-pile .playing-card');if(pile&&unoView.top!==g.top.id&&unoView.top!==null&&unoFlying!==g.top.id)pile.classList.add('enter');
 if(unoView.seq!==null&&g.seq!==unoView.seq)unoQueueEvents(r,g.events||[]);
 if(myTurn&&unoView.turn!==turn&&unoView.seq!==null&&!g.drawn&&!(g.events||[]).length)unoBanner('ตาคุณแล้ว!','mine');
 const wonKey=g.top.id+'-'+g.seq;if(g.done&&unoView.won!==wonKey){unoView.won=wonKey;if(g.winners.length)unoConfetti(g.winners.includes(me));}
 unoView={room:r.id,top:g.top.id,hand:new Set(h.map(c=>c.id)),seq:g.seq,turn,won:unoView.won};unoFlying=null;
 if(myTurn&&g.drawn&&!unoModalOpen&&!r.players.find(p=>p.id===me)?.auto)unoDrawnFlow(r);}
function unoQueueEvents(r,events){const t={pass:e=>[`${unoName(r,e.by)} ผ่าน`,''],take:e=>[e.forced?`${unoName(r,e.by)} โดน +${e.count}!`:`${unoName(r,e.by)} รับ +${e.count}`,'hit'],stack:e=>[`+${e.count} สะสม! ส่งไป ${unoName(r,e.target)}`,'hit'],skip:e=>[`⊘ ข้าม ${unoName(r,e.target)}`,''],reverse:()=>['⇄ กลับทิศ!',''],uno:e=>[`${unoName(r,e.by)} UNO!`,'uno'],penalty:e=>[`${unoName(r,e.by)} ลืมกด UNO! จั่ว ${e.count}`,'hit'],swap:e=>[`${unoName(r,e.by)} สลับไพ่กับ ${unoName(r,e.target)}`,'swap'],rotate:()=>['ทุกคนส่งไพ่ต่อตามทิศ!','swap'],draw:e=>e.by===user.id&&e.playable?null:[e.playable?`${unoName(r,e.by)} จั่ว ${e.count} ใบ`:`${unoName(r,e.by)} จั่ว ${e.count} ใบแล้วผ่าน`,''],play:()=>null};
 for(const e of events){const b=t[e.kind]?.(e);if(b)unoBanner(...b);}}
function unoBanner(text,kind=''){unoBanners.push([text,kind]);if(unoBanners.length>2)unoBanners.splice(0,unoBanners.length-2);if(!unoBannerBusy)unoNextBanner();}
function unoNextBanner(){const next=unoBanners.shift();if(!next){unoBannerBusy=false;return;}unoBannerBusy=true;const el=document.createElement('div');el.className=`uno-banner ${next[1]}`;el.setAttribute('role','status');el.textContent=next[0];document.body.append(el);setTimeout(()=>{el.remove();unoNextBanner();},unoReduced()?900:1500);}
const unoReduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
function unoConfetti(win){unoBanner(win?'คุณชนะ! 🎉':'จบเกม!','uno');if(!win||unoReduced())return;const box=document.createElement('div');box.className='uno-confetti';box.setAttribute('aria-hidden','true');const cols=['#d52b49','#2063c5','#178452','#e8b82d','#594bed'];for(let i=0;i<70;i++){const s=document.createElement('i');s.style.setProperty('--x',Math.random()*100+'vw');s.style.setProperty('--d',(Math.random()*.8)+'s');s.style.setProperty('--r',(Math.random()*720-360)+'deg');s.style.setProperty('--c',cols[i%cols.length]);box.append(s);}document.body.append(box);setTimeout(()=>box.remove(),4200);}
// Promise-based modal: resolves with the data-value of the pressed button, or null on cancel.
function unoModal(html,{cancel=true,cls=''}={}){unoModalOpen=true;return new Promise(done=>{const wrap=document.createElement('div');wrap.className='uno-modal-wrap';wrap.innerHTML=`<div class="uno-modal ${cls}" role="dialog" aria-modal="true">${html}${cancel?'<button type="button" class="secondary uno-cancel" data-pick="">ยกเลิก</button>':''}</div>`;const prev=document.activeElement;
 const close=v=>{unoModalCall=!!wrap.querySelector('.uno-call.on');document.removeEventListener('keydown',key);wrap.classList.add('out');setTimeout(()=>{wrap.remove();unoModalOpen=false;prev?.focus?.();done(v);},unoReduced()?0:180);};
 const key=e=>{if(e.key==='Escape'&&cancel)close(null);if(e.key==='Tab'){const f=[...wrap.querySelectorAll('button:not(:disabled)')];if(!f.length)return;const i=f.indexOf(document.activeElement);if(e.shiftKey&&i<=0){e.preventDefault();f[f.length-1].focus();}else if(!e.shiftKey&&i===f.length-1){e.preventDefault();f[0].focus();}}};
 wrap.addEventListener('click',e=>{const b=e.target.closest('[data-pick]');if(b&&!b.disabled){e.stopPropagation();if(b.dataset.pick==='uno'){b.classList.toggle('on');b.setAttribute('aria-pressed',b.classList.contains('on'));return;}close(b.dataset.pick||null);}else if(e.target===wrap&&cancel)close(null);});
 document.addEventListener('keydown',key);document.body.append(wrap);wrap.querySelector('[data-pick]:not(.uno-cancel)')?.focus();});}
const unoColorModal=c=>unoModal(`<h2>เลือกสีถัดไป</h2><p class="muted">ไพ่ ${esc(c.label)} จะเปลี่ยนสีกองเป็นสีที่เลือก</p><div class="uno-wheel">${Object.entries(UNO_COLORS).map(([k,n])=>`<button type="button" class="uno-swatch c-${k}" data-pick="${k}"><span>${n}</span></button>`).join('')}<div class="uno-wheel-card">${card(c)}</div></div>`,{cls:'color'});
const unoTargetModal=r=>unoModal(`<h2>สลับไพ่กับใคร?</h2><p class="muted">ไพ่ 7 ให้คุณสลับไพ่ทั้งมือกับผู้เล่นที่เลือก</p><div class="uno-targets">${r.players.filter(p=>p.id!==user.id).map(p=>`<button type="button" class="secondary" data-pick="${esc(p.id)}">${avatarMarkup(p)}<strong>${esc(p.name)}</strong><span>${r.state.hands[p.id].length} ใบ</span></button>`).join('')}</div>`);
async function unoChoices(r,c,handLeft){const set=unoSet(r),g=r.state,body={};
 if(c.s==='wild'){body.color=await unoColorModal(c);if(!body.color)return null;}
 if(set.sevenZero&&c.v===7&&handLeft>0&&g.ids.length>2){body.target=await unoTargetModal(r);if(!body.target)return null;}
 return body;}
async function unoSend(body){try{await api('action',body);}catch(e){toast(e.message);}await refresh(true);}
function unoFly(id){const from=[...app.querySelectorAll('.uno-hand [data-card]')].find(b=>b.dataset.card===id),to=app.querySelector('.uno-pile .playing-card');if(!from||!to||unoReduced())return;const a=from.getBoundingClientRect(),b=to.getBoundingClientRect(),ghost=from.cloneNode(true);ghost.className='playing-card uno-ghost';ghost.removeAttribute('data-card');document.body.append(ghost);ghost.animate([{left:a.left+'px',top:a.top+'px',width:a.width+'px',height:a.height+'px',transform:'rotate(0deg)'},{left:b.left+'px',top:b.top+'px',width:b.width+'px',height:b.height+'px',transform:`rotate(${Math.random()*24-12}deg)`}],{duration:380,easing:'cubic-bezier(.2,.8,.2,1)',fill:'forwards'});setTimeout(()=>ghost.remove(),600);from.classList.add('gone');unoFlying=id;}
async function unoCardClick(id,r){const g=r.state,set=unoSet(r),h=g.hands[user.id],c=h.find(x=>x.id===id);if(!c||unoModalOpen)return;
 if(g.drawn&&c!==h[h.length-1])return unoDrawnFlow(r);
 if(!unoLegal(g,h,c,set)){const el=[...app.querySelectorAll('.uno-hand [data-card]')].find(b=>b.dataset.card===id);el?.classList.remove('shake');void el?.offsetWidth;el?.classList.add('shake');return toast(g.stack>0?`ต้องซ้อน +2/+4 หรือกดรับ +${g.stack}`:c.v==='+4'&&set.fourRule?'+4 ลงได้เฉพาะตอนไม่มีไพ่สีเดียวกับกอง':'ไพ่ต้องมีสีหรือสัญลักษณ์ตรงกับกอง');}
 const extra=await unoChoices(r,c,h.length-1);if(!extra)return;unoFly(id);await unoSend({type:'play',card:id,uno:unoArmed,...extra});unoArmed=false;}
async function unoDrawnFlow(r){const g=r.state,set=unoSet(r),h=g.hands[user.id],c=h[h.length-1],call=set.unoCall&&h.length===2;
 const pick=await unoModal(`<p class="uno-kicker">คุณจั่วได้</p><div class="uno-drawn">${card(c)}</div><h2>ใบนี้ลงได้!</h2><p class="muted">จะลงเลย หรือเก็บไว้แล้วผ่านตา</p>${call?'<button type="button" class="uno-call small-call" data-pick="uno" aria-pressed="false">กด UNO! ด้วย</button>':''}<div class="uno-modal-actions"><button type="button" data-pick="play">ลงไพ่ใบนี้</button><button type="button" class="secondary" data-pick="pass">เก็บไว้ แล้วผ่าน</button></div>`,{cancel:false,cls:'drawn'});
 const called=unoModalCall;
 if(pick==='pass')return unoSend({type:'pass'});
 const extra=await unoChoices(r,c,h.length-1);if(!extra)return refresh(true);
 unoFly(c.id);return unoSend({type:'play',card:c.id,uno:called,...extra});}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-uno]');if(!b||b.disabled)return;const r=data?.rooms.find(x=>x.players.some(p=>p.id===user.id));if(!r)return;
 try{const act=b.dataset.uno;
  if(act==='call'){unoArmed=!unoArmed;b.classList.toggle('on',unoArmed);b.setAttribute('aria-pressed',unoArmed);if(unoArmed)unoBanner('UNO!','uno');return;}
  if(act==='draw'){app.querySelector('.uno-deck')?.classList.add('pulled');return unoSend({type:'draw'});}
  if(act==='drawn')return unoDrawnFlow(r);
  const settings=act==='preset'?UNO_PRESETS[b.dataset.value].settings:{...unoSet(r),[b.dataset.key]:b.dataset.key==='handSize'?Number(b.dataset.value):b.dataset.key==='drawMode'?b.dataset.value:b.dataset.value==='true'};
  await api('settings',{settings});await refresh(true);}catch(err){toast(err.message);}});
