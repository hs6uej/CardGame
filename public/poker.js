// Texas Hold'em table: dark felt, seats around the rail, raise modal, chip and card animations.
const POKER_PRESETS={
 turbo:{name:'เทอร์โบ',note:'บลายด์ใหญ่ ขึ้นทุก 5 ตา จบใน 10 ตา',settings:{startChips:1000,smallBlind:25,blindUp:5,maxHands:10}},
 standard:{name:'มาตรฐาน',note:'10/20 ขึ้นทุก 10 ตา สูงสุด 20 ตา',settings:{startChips:1000,smallBlind:10,blindUp:10,maxHands:20}},
 tourney:{name:'ทัวร์นาเมนต์',note:'2,000 ชิป เล่นจนเหลือคนสุดท้าย',settings:{startChips:2000,smallBlind:10,blindUp:5,maxHands:0}}};
const POKER_FIELDS=[['startChips','ชิปเริ่มต้น',[[500,'500'],[1000,'1,000'],[2000,'2,000'],[5000,'5,000']]],['smallBlind','บลายด์เริ่ม',[[5,'5/10'],[10,'10/20'],[25,'25/50'],[50,'50/100']]],['blindUp','บลายด์ขึ้น ×2 ทุก',[[0,'ไม่ขึ้น'],[5,'5 ตา'],[10,'10 ตา']]],['maxHands','จำนวนตาสูงสุด',[[10,'10'],[20,'20'],[30,'30'],[0,'จนเหลือคนเดียว']]]];
const PK_STREET={preflop:'พรีฟล็อป',flop:'ฟล็อป',turn:'เทิร์น',river:'ริเวอร์'};
let pkView={room:null,seq:null,board:0,hand:null,acts:{}},pkRaiseTo=0,pkNextTimer=null,pkNextHand=null;
const pkSet=r=>({...POKER_PRESETS.standard.settings,...(r.settings||{})});
const pkName=(r,id)=>id===user.id?'คุณ':esc(r.players.find(p=>p.id===id)?.name||'ผู้เล่น');
const pkFmt=n=>Number(n||0).toLocaleString();
const pkSum=o=>Object.values(o||{}).reduce((a,b)=>a+b,0);
function pkRules(set){return [`ชิปเริ่มคนละ ${pkFmt(set.startChips)} • บลายด์ ${set.smallBlind}/${set.smallBlind*2}${set.blindUp?` ขึ้น ×2 ทุก ${set.blindUp} ตา`:''}`,'ได้ไพ่ 2 ใบ + ไพ่กลาง 5 ใบ (ฟล็อป 3 • เทิร์น 1 • ริเวอร์ 1) ใช้ 5 ใบที่ดีที่สุด','หมอบ • เช็ค • สู้ • เพิ่ม (ขั้นต่ำเท่ากับการเพิ่มครั้งก่อน) • ออลอินได้ทุกเมื่อ มีไซด์พอตให้อัตโนมัติ',set.maxHands?`จบเมื่อเหลือคนเดียวหรือครบ ${set.maxHands} ตา ชิปมากสุดชนะ`:'เล่นจนเหลือคนสุดท้ายที่มีชิป','ชิปเป็นของในเกม ไม่หักเครดิต ผู้ชนะรับ 100 เครดิตเหมือนเกมอื่น','อันดับมือ (สูง→ต่ำ): '+[...PokerRules.NAMES].reverse().join(' › ')].map(t=>`<li>${t}</li>`).join('');}
function pkSettingsPanel(r){const set=pkSet(r),host=r.host===user.id,dis=host?'':'disabled',preset=Object.entries(POKER_PRESETS).find(([,p])=>Object.entries(p.settings).every(([k,v])=>set[k]===v))?.[0];
 return `<section class="panel uno-settings"><div class="row"><h2>ตั้งค่าโต๊ะโป๊กเกอร์</h2><span class="badge">${host?'คุณเป็นเจ้าของห้อง ปรับได้ก่อนเริ่มเกม':'เจ้าของห้องเป็นคนตั้งค่า'}</span></div>
 <div class="uno-presets">${Object.entries(POKER_PRESETS).map(([k,p])=>`<button type="button" class="uno-preset ${preset===k?'on':''}" data-pk-set="preset" data-value="${k}" ${dis}><strong>${p.name}</strong><span>${p.note}</span></button>`).join('')}</div>
 ${POKER_FIELDS.map(([k,label,opts])=>`<div class="uno-field"><span>${label}</span><div class="uno-chips">${opts.map(([v,t])=>`<button type="button" class="uno-chip ${set[k]===v?'on':''}" data-pk-set="set" data-key="${k}" data-value="${v}" ${dis}>${t}</button>`).join('')}</div></div>`).join('')}
 <p class="small muted">ชิปเป็นของในเกมเท่านั้น • การตั้งค่าใช้กับเกมถัดไปที่กดเริ่ม</p></section>`;}
function pkSeats(r,g){const ids=g?g.ids:r.players.map(p=>p.id),i=ids.indexOf(user.id);return i<0?ids:[...ids.slice(i),...ids.slice(0,i)];}
const PK_SIDES={1:['b'],2:['b','t'],3:['b','tl','tr'],4:['b','l','t','r']};
function pkSeat(r,g,id,pos,n){const p=r.players.find(x=>x.id===id)||{name:'ผู้เล่น'},me=id===user.id,side=PK_SIDES[n]?.[pos]||'b';
 if(!g)return `<div class="pk-seat side-${side}" data-seat="${esc(id)}"><div class="pk-avatar">${avatarMarkup(p)}</div><strong>${esc(p.name)}${me?' (คุณ)':''}</strong><span class="pk-stack">${id===r.host?'เจ้าของห้อง':'พร้อมเล่น'}</span></div>`;
 const seat=g.ids.indexOf(id),live=g.live?.includes(id),folded=g.folded?.includes(id),active=g.phase==='betting'&&g.ids[g.turn]===id&&!g.done,allin=live&&!folded&&g.chips[id]===0,shown=g.result?.shown?.[id];
 const cards=!live?'':shown?shown.cards.map(c=>card(c)).join(''):me?'':shown?shown.cards.map(c=>card(c)).join(''):folded?'':'<span class="pk-back"></span><span class="pk-back"></span>';
 const tags=[seat===g.dealer?'<b class="pk-btn d">D</b>':'',seat===g.sbSeat&&g.phase==='betting'?'<b class="pk-btn">SB</b>':'',seat===g.bbSeat&&g.phase==='betting'?'<b class="pk-btn">BB</b>':''].join('');
 const act=pkView.acts[id],status=g.chips[id]===0&&(!live||g.phase==='result')?'<em class="pk-status bust">หมดชิป</em>':folded?'<em class="pk-status">หมอบ</em>':allin?'<em class="pk-status allin">ALL IN</em>':act?`<em class="pk-status act">${act}</em>`:'';
 return `<div class="pk-seat side-${side} ${active?'active':''} ${folded||!live?'out':''} ${shown&&g.result.pots.some(x=>x.winners.includes(id))?'winner':''}" data-seat="${esc(id)}"><div class="pk-avatar">${avatarMarkup(p)}${tags}</div><strong>${esc(p.name)}${me?' (คุณ)':''}</strong><span class="pk-stack">◉ ${pkFmt(g.chips[id])}</span>${status}<div class="pk-hole">${cards}</div>${shown?`<span class="pk-handname">${shown.name}</span>`:''}${g.bets?.[id]?`<span class="pk-bet"><i></i>${pkFmt(g.bets[id])}</span>`:''}</div>`;}
function renderPoker(r){const g=r.state,me=user.id,set=pkSet(r);
 if(pkView.room!==r.id||!g)pkView={room:r.id,seq:null,board:0,hand:null,acts:{}};
 if(g&&pkView.seq!==null&&g.seq!==pkView.seq)pkCollect(r,g);
 const myTurn=g&&!g.done&&g.phase==='betting'&&g.ids[g.turn]===me,seats=pkSeats(r,g),hole=g?.hands?.[me]||[];
 const pot=g?(g.phase==='result'&&g.result?g.result.pots.reduce((n,p)=>n+p.amount,0):pkSum(g.committed)-pkSum(g.bets)):0;
 const winText=g?.result?g.result.pots.map(p=>`${p.winners.map(id=>pkName(r,id)).join(' & ')} ได้ ${pkFmt(p.amount)}${p.hand?` • ${p.hand}`:''}`).join('<br>'):'';
 const center=!g?`<div class="pk-center"><div class="pk-logo">♠ HOLD'EM ♥</div><p>${r.players.length<2?'รอเพื่อนเข้าวงอย่างน้อย 2 คน':'พร้อมแจกไพ่'}</p></div>`:
  `<div class="pk-center"><div class="pk-meta"><span>ตาที่ ${g.handNo}${set.maxHands?`/${set.maxHands}`:''}</span><span>บลายด์ ${g.blinds?.[0]}/${g.blinds?.[1]}</span>${g.phase==='betting'?`<span>${PK_STREET[g.street]}</span>`:''}</div>
  <div class="pk-board">${[0,1,2,3,4].map(i=>g.board[i]?card(g.board[i]):'<span class="pk-slot"></span>').join('')}</div>
  <div class="pk-pot"><i></i><i></i><i></i><span>POT</span><strong>${pkFmt(pot)}</strong></div>
  ${g.done?`<div class="pk-result final"><h2>${esc(g.message)}</h2><p>ผู้ชนะ: ${g.winners.map(id=>pkName(r,id)).join(', ')}</p></div>`:g.phase==='result'?`<div class="pk-result"><p>${winText}</p><button type="button" class="pk-next" data-pk="next">แจกตาต่อไป ▶</button>${r.host===me?'<div class="pk-countdown"><span></span></div>':''}</div>`:''}</div>`;
 const owe=g?Math.max(0,g.currentBet-g.bets[me]):0,stack=g?.chips?.[me]||0,maxTo=g?(g.bets[me]+stack):0,minTo=g?g.currentBet+g.minRaise:0;
 const strength=hole.length?(g.board.length>=3?PokerRules.bestHand([...hole,...g.board]).name:hole[0].v===hole[1].v?'พ็อกเก็ตแพร์':'ไพ่ในมือ'):'';
 const bar=myTurn?`<div class="pk-actions"><button type="button" class="pk-fold" data-pk="fold">หมอบ</button>${owe>0?`<button type="button" class="pk-call" data-pk="call">${owe>=stack?`ออลอิน ${pkFmt(stack)}`:`สู้ ${pkFmt(owe)}`}</button>`:'<button type="button" class="pk-call" data-pk="check">เช็ค</button>'}${maxTo>g.currentBet&&owe<stack?`<button type="button" class="pk-raise" data-pk="raise">${g.currentBet>0?'เพิ่ม':'เบท'} ▲</button>`:''}${owe<stack?`<button type="button" class="pk-allin" data-pk="allin">ALL IN</button>`:''}</div>`:'';
 app.innerHTML=`<div class="row"><div><p>โป๊กเกอร์ • รหัสชวนเพื่อน <strong>${r.id}</strong></p><h2>${esc(r.name)}</h2></div><button class="secondary" data-do="leave">ออกจากห้อง</button></div>
 <details><summary>กติกาของโต๊ะนี้</summary><ul class="uno-rules">${pkRules(set)}</ul></details>
 <div class="pk-wrap"><div class="pk-table n${seats.length}"><div class="pk-felt"></div>${center}${seats.map((id,i)=>pkSeat(r,g,id,i,seats.length)).join('')}</div></div>
 ${(!g||g.done)&&r.host===me?`<div class="center"><button class="pk-start" data-do="start" ${r.players.length<2?'disabled':''}>${g?'เริ่มเกมใหม่':'แจกไพ่ เริ่มเกม'}</button></div>`:''}${botControls(r)}
 ${g&&!g.done&&hole.length?`<div class="pk-mine ${myTurn?'my-turn':''}"><div class="pk-mycards">${hole.map(c=>card(c)).join('')}</div><div><p class="pk-strength">${strength}</p><p class="small">${myTurn?(owe>0?`ต้องสู้ ${pkFmt(owe)} • ชิปคุณ ${pkFmt(stack)}`:'ไม่มีใครเบท จะเช็คหรือเบทก็ได้'):g.phase==='betting'?`รอ ${pkName(r,g.ids[g.turn])}`:''}</p></div></div>${bar}`:''}
 ${!g||g.done?pkSettingsPanel(r):''}`;
 if(!g)return;
 // Animations against what this client showed last.
 const fresh=pkView.hand!==g.handNo;app.querySelectorAll('.pk-board .playing-card').forEach((el,i)=>{if(fresh?pkView.seq!==null:i>=pkView.board){el.classList.add('flip');el.style.setProperty('--i',fresh?i:i-pkView.board);}});
 if(fresh)app.querySelectorAll('.pk-mycards .playing-card,.pk-back').forEach((el,i)=>{el.classList.add('dealt');el.style.setProperty('--i',i);});
 if(g.result&&pkView.seq!==null&&g.seq!==pkView.seq&&(g.events||[]).some(e=>e.kind==='win'))pkChipsFly(g.result.pots);
 if(g.result?.showdown){const best=new Set(g.result.shown[g.result.pots[0].winners[0]]?.best||[]);app.querySelectorAll('.pk-board .playing-card').forEach((el,i)=>el.classList.add(best.has(g.board[i].id)?'best':'dim'));app.querySelectorAll('.pk-seat.winner .pk-hole .playing-card').forEach((el,i)=>{const id=g.result.shown[el.closest('.pk-seat').dataset.seat]?.cards[i]?.id;if(best.has(id))el.classList.add('best');});}
 if(g.done&&pkView.seq!==null&&g.seq!==pkView.seq)unoConfetti(g.winners.includes(me));
 if(myTurn&&pkView.seq!==null&&g.seq!==pkView.seq)unoBanner('ตาคุณแล้ว!','mine');
 pkView={room:r.id,seq:g.seq,board:g.board.length,hand:g.handNo,acts:pkView.acts};
 pkAutoNext(r,g);}
function pkCollect(r,g){for(const e of g.events||[]){
 if(e.kind==='deal'||e.kind==='street')pkView.acts={};
 const t={fold:'หมอบ',check:'เช็ค',call:`สู้ ${pkFmt(e.amount)}`,raise:`เพิ่ม ${pkFmt(e.amount)}`,bet:`เบท ${pkFmt(e.amount)}`,allin:'ALL IN'}[e.kind];if(t)pkView.acts[e.by]=t;
 if(e.kind==='allin')unoBanner(`${pkName(r,e.by)} ALL IN! ${pkFmt(e.amount)}`,'hit');
 if(e.kind==='win')for(const p of e.pots)unoBanner(`${p.winners.map(id=>pkName(r,id)).join(' & ')} ได้ ${pkFmt(p.amount)}${p.hand?' • '+p.hand:''}`,'uno');}}
function pkChipsFly(pots){if(unoReduced())return;const from=app.querySelector('.pk-pot');if(!from)return;const a=from.getBoundingClientRect();
 pots.forEach(p=>p.winners.forEach(id=>{const seat=app.querySelector(`.pk-seat[data-seat="${CSS.escape(id)}"] .pk-avatar`);if(!seat)return;const b=seat.getBoundingClientRect();
  for(let i=0;i<8;i++){const c=document.createElement('i');c.className='pk-flychip';document.body.append(c);c.animate([{left:a.left+a.width/2-10+(Math.random()*30-15)+'px',top:a.top+a.height/2-10+'px',opacity:1},{left:b.left+b.width/2-10+'px',top:b.top+b.height/2-10+'px',opacity:.2}],{duration:650,delay:300+i*60,easing:'cubic-bezier(.3,.7,.3,1)',fill:'both'});setTimeout(()=>c.remove(),1600);}}));}
// The host's page deals the next hand automatically after a short pause; anyone can press the button sooner.
function pkAutoNext(r,g){if(g.phase!=='result'||g.done||r.host!==user.id){clearTimeout(pkNextTimer);pkNextHand=null;return;}if(pkNextHand===g.handNo)return;pkNextHand=g.handNo;clearTimeout(pkNextTimer);
 pkNextTimer=setTimeout(async()=>{const room=data.rooms.find(x=>x.id===r.id);if(room?.state?.phase==='result'&&room.state.handNo===g.handNo&&!unoModalOpen){try{await api('action',{type:'next'});}catch{}await refresh(true);}},7000);}
function pkRaiseModal(r){const g=r.state,me=user.id,maxTo=g.bets[me]+g.chips[me],minTo=Math.min(maxTo,g.currentBet+g.minRaise),pot=pkSum(g.committed);
 pkRaiseTo=minTo;const quick=[['ขั้นต่ำ',minTo],['½ พอต',g.currentBet+Math.ceil(pot/2)],['พอต',g.currentBet+pot],['ALL IN',maxTo]].filter(([,v],i,a)=>v>=minTo&&v<=maxTo&&a.findIndex(x=>x[1]===v)===i);
 const view=unoModal(`<p class="uno-kicker">${g.currentBet>0?'เพิ่มเดิมพันเป็น':'เบท'}</p><div class="pk-amount" id="pk-amount">${pkFmt(minTo)}</div><input id="pk-range" type="range" min="${minTo}" max="${maxTo}" step="${g.blinds[0]}" value="${minTo}" aria-label="จำนวนชิป"><div class="pk-quick">${quick.map(([t,v])=>`<button type="button" class="secondary" data-amt="${v}">${t}</button>`).join('')}</div><p class="muted">ชิปคุณ ${pkFmt(g.chips[me])} • พอตตอนนี้ ${pkFmt(pot)}</p><div class="uno-modal-actions"><button type="button" class="pk-raise" data-pick="go">ยืนยัน</button></div>`,{cls:'pk-modal'});
 const set=v=>{pkRaiseTo=Math.max(minTo,Math.min(maxTo,Number(v)));const el=document.querySelector('#pk-amount');if(el){el.textContent=pkFmt(pkRaiseTo)+(pkRaiseTo===maxTo?' • ALL IN':'');el.classList.remove('bump');void el.offsetWidth;el.classList.add('bump');}const range=document.querySelector('#pk-range');if(range&&Number(range.value)!==pkRaiseTo)range.value=pkRaiseTo;};
 document.querySelector('#pk-range')?.addEventListener('input',e=>set(e.target.value));
 document.querySelectorAll('[data-amt]').forEach(b=>b.addEventListener('click',()=>set(b.dataset.amt)));
 return view.then(pick=>pick==='go'?pkRaiseTo:null);}
async function pkSend(body){try{await api('action',body);}catch(e){toast(e.message);}await refresh(true);}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-pk],[data-pk-set]');if(!b||b.disabled)return;const r=data?.rooms.find(x=>x.players.some(p=>p.id===user.id));if(!r)return;
 try{if(b.dataset.pkSet){const settings=b.dataset.pkSet==='preset'?POKER_PRESETS[b.dataset.value].settings:{...pkSet(r),[b.dataset.key]:Number(b.dataset.value)};await api('settings',{settings});await refresh(true);return;}
  const act=b.dataset.pk;
  if(act==='raise'){const to=await pkRaiseModal(r);if(to===null)return;const g=r.state;return pkSend(to>=g.bets[user.id]+g.chips[user.id]?{type:'allin'}:{type:'raise',to});}
  if(act==='allin'){const ok=await unoModal(`<p class="uno-kicker">ยืนยัน</p><div class="pk-amount">ALL IN</div><p class="muted">ลงชิปทั้งหมด ${pkFmt(r.state.chips[user.id])} ในตานี้</p><div class="uno-modal-actions"><button type="button" class="pk-allin" data-pick="go">ออลอินเลย!</button></div>`,{cls:'pk-modal'});if(ok!=='go')return;}
  if(act==='fold'&&r.state.currentBet-r.state.bets[user.id]<=0){const ok=await unoModal('<h2>หมอบทั้งที่เช็คได้?</h2><p class="muted">ตอนนี้ไม่ต้องจ่ายอะไรเพิ่ม กดเช็คได้ฟรี</p><div class="uno-modal-actions"><button type="button" class="pk-fold" data-pick="go">หมอบเลย</button></div>',{cls:'pk-modal'});if(ok!=='go')return;}
  return pkSend({type:act});}catch(err){toast(err.message);}});
