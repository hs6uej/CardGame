// เศรษฐี table: 11×11 board, hopping tokens, suspense dice, card flips, flying cash, sounds, turn clock,
// auctions, buy-outs, trades, emoji reactions, host settings, event log and banners.
const MONO_PRESETS={
 classic:{name:'คลาสสิก',note:'เงิน 1,500 • 30 รอบ • ครบทุกกติกาไทย',settings:{startMoney:1500,maxRounds:30,salary:200,jackpot:true,buyout:true,auction:true,festival:true,lateRent:20,turnSeconds:60}},
 quick:{name:'เล่นเร็ว',note:'เงิน 1,000 • 15 รอบ • ค่าเช่า ×2 หลังรอบ 10',settings:{startMoney:1000,maxRounds:15,salary:200,jackpot:true,buyout:true,auction:true,festival:true,lateRent:10,turnSeconds:30}},
 purist:{name:'ดั้งเดิม',note:'กติกา Monopoly ล้วน ไม่มีซื้อต่อ/เทศกาล',settings:{startMoney:1500,maxRounds:0,salary:200,jackpot:false,buyout:false,auction:true,festival:false,lateRent:0,turnSeconds:90}}};
const MONO_FIELDS=[['startMoney','เงินเริ่มต้น',[[1000,'1,000'],[1500,'1,500'],[2000,'2,000'],[3000,'3,000']]],['salary','เงินเดือนผ่านช่องเริ่มต้น',[[100,'100'],[200,'200'],[400,'400']]],['maxRounds','จำนวนรอบสูงสุด',[[15,'15 รอบ'],[30,'30 รอบ'],[50,'50 รอบ'],[0,'จนเหลือคนเดียว']]],['lateRent','ค่าเช่า ×2 หลังรอบที่',[[10,'10'],[20,'20'],[30,'30'],[0,'ไม่ใช้']]],['turnSeconds','เวลาต่อตา',[[30,'30 วิ'],[60,'60 วิ'],[90,'90 วิ'],[0,'ไม่จับเวลา']]]];
const MONO_TOGGLES=[['buyout','ซื้อต่อที่ดินคนอื่นได้','ตกช่องของคนอื่นที่ยังไม่มีบ้าน จ่ายค่าเช่าแล้วซื้อต่อได้ในราคา 2 เท่า'],['auction','ไม่ซื้อแล้วเปิดประมูล','ทุกคนเคาะราคาแข่งกัน เริ่มจากคนถัดไป'],['festival','เทศกาลประจำรอบ','ทุกรอบสุ่มกลุ่มสีที่ค่าเช่า ×2'],['jackpot','แจ็กพอตที่จอดรถฟรี','ภาษีและค่าปรับสะสมไว้ ใครหยุดที่ที่จอดรถฟรีรับไปทั้งก้อน']];
const MN_ICON={go:'➜',jail:'🔒',parking:'🅿️',gotojail:'👮',chance:'❓',fate:'🎴',tax:'💸',rail:'🚆'};
const MN_REACTIONS=['😂','😱','🔥','😭','👏','🤑'];
let mnView={room:null,seq:null,pos:{},money:{},turn:null,done:false},mnAnim={busy:false,pending:false},mnClock=null,mnClockBase=null,mnAudio=null,mnMuted=false;
try{mnMuted=localStorage.getItem('mn-mute')==='1';}catch{}
const MB=()=>globalThis.MonopolyBoard;
const mnSet=r=>({...MONO_PRESETS.classic.settings,...(r.settings||{})});
const mnName=(r,id)=>id===user.id?'คุณ':esc(r.players.find(p=>p.id===id)?.name||'ผู้เล่น');
const mnFmt=n=>Number(n||0).toLocaleString();
const mnIndex=(r,id)=>Math.max(0,(r.state?r.state.ids:r.players.map(p=>p.id)).indexOf(id));
const mnInitial=(r,id)=>esc([...(r.players.find(p=>p.id===id)?.name||'?').replace(/^🤖 /,'')][0]);
const mnSleep=ms=>new Promise(r=>setTimeout(r,ms));
const mnRoom=()=>data?.rooms.find(x=>x.players.some(p=>p.id===user.id));
/* ---------- Sounds (synthesised, no files) ---------- */
document.addEventListener('pointerdown',()=>{if(!mnAudio&&globalThis.AudioContext)try{mnAudio=new AudioContext();}catch{}},{once:true});
function mnTone(f,t,dur,type='sine',vol=.18,slide=0){const o=mnAudio.createOscillator(),g=mnAudio.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(slide)o.frequency.exponentialRampToValueAtTime(slide,t+dur);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.01);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.connect(g).connect(mnAudio.destination);o.start(t);o.stop(t+dur+.05);}
function mnNoise(t,dur,vol=.2,hp=800){const n=mnAudio.sampleRate*dur,b=mnAudio.createBuffer(1,n,mnAudio.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*(1-i/n);const s=mnAudio.createBufferSource();s.buffer=b;const f=mnAudio.createBiquadFilter();f.type='highpass';f.frequency.value=hp;const g=mnAudio.createGain();g.gain.value=vol;s.connect(f).connect(g).connect(mnAudio.destination);s.start(t);}
function mnSound(kind){if(mnMuted||!mnAudio||unoReduced())return;if(mnAudio.state==='suspended')mnAudio.resume();const t=mnAudio.currentTime;try{switch(kind){
 case 'dice':for(let i=0;i<6;i++)mnNoise(t+i*.09,.05,.25,1200);mnTone(220,t+.55,.12,'square',.08);break;
 case 'step':mnTone(900,t,.04,'square',.04);break;
 case 'land':mnTone(160,t,.15,'triangle',.2,80);break;
 case 'cash':mnTone(880,t,.1,'sine',.15);mnTone(1320,t+.09,.18,'sine',.15);mnTone(1760,t+.18,.25,'sine',.1);break;
 case 'pay':mnTone(520,t,.12,'sawtooth',.12);mnTone(330,t+.12,.25,'sawtooth',.12);break;
 case 'card':mnNoise(t,.25,.15,300);mnTone(660,t+.2,.1,'triangle',.1);break;
 case 'siren':for(let i=0;i<3;i++){mnTone(700,t+i*.3,.15,'square',.1);mnTone(500,t+i*.3+.15,.15,'square',.1);}break;
 case 'boom':mnNoise(t,.6,.5,60);mnTone(80,t,.6,'sine',.4,30);break;
 case 'win':[523,659,784,1047,1319].forEach((f,i)=>mnTone(f,t+i*.12,.35,'triangle',.15));break;
 case 'jackpot':for(let i=0;i<8;i++)mnTone(1000+i*150,t+i*.06,.2,'sine',.12);break;
 case 'tick':mnTone(1200,t,.04,'square',.06);break;
 case 'bid':mnTone(600,t,.08,'square',.1);mnTone(900,t+.08,.1,'square',.1);break;
 case 'pop':mnTone(400,t,.08,'sine',.15,800);break;
 case 'fanfare':[392,523,659,784].forEach((f,i)=>mnTone(f,t+i*.1,.3,'square',.08));break;}}catch{}}
/* ---------- Static text ---------- */
function mnRules(set){return [`เริ่มคนละ ฿${mnFmt(set.startMoney)} • ผ่านช่องเริ่มต้นรับ ฿${set.salary} หยุดพอดีรับ 2 เท่า`,'ตาของคุณ: สร้างบ้านหรือยื่นข้อเสนอแลกเปลี่ยนได้ก่อน แล้วทอยลูกเต๋า ตาส่งต่ออัตโนมัติ (แต้มคู่ทอยซ้ำ แต้มคู่ 3 ครั้งติดเข้าคุก)',`ตกช่องว่างซื้อได้ทันที${set.auction?' ไม่ซื้อเปิดประมูล เริ่มเคาะ 10 ขึ้นครั้งละอย่างน้อย 10':''} • ตกช่องของคนอื่นจ่ายค่าเช่า${set.buyout?' แล้วซื้อต่อได้ในราคา 2 เท่าถ้ายังไม่มีบ้าน':''}`,'ถือครบกลุ่มสีค่าเช่า ×2 และสร้างบ้านได้ (ต้องสร้างเท่ากันทั้งกลุ่ม บ้าน 4 หลังแล้วเป็นโรงแรม) • สถานี 25/50/100/200 • ไฟฟ้า/ประปา 4 หรือ 10 เท่าของแต้ม',...(set.festival?['ทุกรอบสุ่ม "เทศกาล" หนึ่งกลุ่มสี ค่าเช่ากลุ่มนั้น ×2 ตลอดรอบ']:[]),...(set.lateRent?[`หลังรอบที่ ${set.lateRent} ค่าเช่าทั้งกระดาน ×2`]:[]),'โอกาส/โชคชะตา มีการ์ดดราม่า: สลับตำแหน่งกับคนรวยสุด ยึดที่ดิน แผ่นดินไหว ภาษีเศรษฐี หวยออก','เงินไม่พอจ่าย ต้องขายบ้าน/ที่ดินคืนธนาคารครึ่งราคาจนครบ ไม่อย่างนั้นล้มละลาย ทรัพย์สินตกเป็นของเจ้าหนี้','ติดคุก: ทอยให้ได้แต้มคู่ จ่ายค่าประกัน ฿50 หรือใช้บัตรออกจากคุก (ครบ 3 ตาต้องจ่ายออก)',set.jackpot?'ภาษีและค่าปรับสะสมเป็นแจ็กพอต ใครหยุดที่ที่จอดรถฟรีรับไปทั้งหมด':'ภาษีและค่าปรับจ่ายให้ธนาคาร',...(set.turnSeconds?[`หมดเวลา ${set.turnSeconds} วินาทีต่อตา ระบบจะเล่นให้แบบปลอดภัย (ทอย/ไม่ซื้อ/ผ่าน/ปฏิเสธ)`]:[]),set.maxRounds?`จบเมื่อเหลือคนเดียวหรือครบ ${set.maxRounds} รอบ ทรัพย์สินรวม (เงิน + ราคาที่ดิน + ค่าบ้าน) มากสุดชนะ`:'เล่นจนเหลือเศรษฐีคนเดียว','เงินในเกมไม่เกี่ยวกับเครดิต ผู้ชนะรับ 100 เครดิตเหมือนเกมอื่น'].map(t=>`<li>${t}</li>`).join('');}
function mnSettingsPanel(r){const set=mnSet(r),host=r.host===user.id,dis=host?'':'disabled',preset=Object.entries(MONO_PRESETS).find(([,p])=>Object.entries(p.settings).every(([k,v])=>set[k]===v))?.[0];
 return `<section class="panel uno-settings"><div class="row"><h2>ตั้งค่าโต๊ะเศรษฐี</h2><span class="badge">${host?'คุณเป็นเจ้าของห้อง ปรับได้ก่อนเริ่มเกม':'เจ้าของห้องเป็นคนตั้งค่า'}</span></div>
 <div class="uno-presets">${Object.entries(MONO_PRESETS).map(([k,p])=>`<button type="button" class="uno-preset ${preset===k?'on':''}" data-mn-set="preset" data-value="${k}" ${dis}><strong>${p.name}</strong><span>${p.note}</span></button>`).join('')}</div>
 ${MONO_FIELDS.map(([k,label,opts])=>`<div class="uno-field"><span>${label}</span><div class="uno-chips">${opts.map(([v,t])=>`<button type="button" class="uno-chip ${set[k]===v?'on':''}" data-mn-set="set" data-key="${k}" data-value="${v}" ${dis}>${t}</button>`).join('')}</div></div>`).join('')}
 <div class="uno-toggles">${MONO_TOGGLES.map(([k,t,d])=>`<button type="button" role="switch" aria-checked="${set[k]}" class="uno-toggle" data-mn-set="set" data-key="${k}" data-value="${!set[k]}" ${dis}><span class="uno-switch" aria-hidden="true"></span><span><strong>${t}</strong><small>${d}</small></span></button>`).join('')}</div>
 <p class="small muted">เงินในเกมเท่านั้น • การตั้งค่าใช้กับเกมถัดไปที่กดเริ่ม</p></section>`;}
/* ---------- Board ---------- */
function mnSquare(r,g,i){const {BOARD,GROUPS}=MB(),s=BOARD[i],side=i%10===0?'corner':i<10?'b':i<20?'l':i<30?'t':'r',o=g?.owner[i],h=g?.houses[i]||0;
 const icon=s.type==='util'?(s.name.includes('ไฟ')?'💡':'🚰'):MN_ICON[s.type]||'';
 const tokens=g?g.ids.filter(id=>g.pos[id]===i&&!g.bankrupt.includes(id)).map(id=>`<i class="mn-token pc-${mnIndex(r,id)}" data-token="${esc(id)}" title="${mnName(r,id)}">${mnInitial(r,id)}</i>`).join(''):'';
 const bar=s.type==='property'?`<b class="mn-bar">${h===5?'<span class="mn-hotel">🏨</span>':h?`<span class="mn-houses">${'▲'.repeat(h)}</span>`:`<span class="mn-gicon">${GROUPS[s.group].icon}</span>`}</b>`:'';
 const price=s.price?`<span class="mn-price">${o!==undefined?'':'฿'+s.price}</span>`:s.amount?`<span class="mn-price">฿${s.amount}</span>`:'';
 const fest=g?.festival&&s.group===g.festival?'festival':'';
 return `<button type="button" class="mn-sq side-${side} t-${s.type} ${o!==undefined?'owned oc-'+mnIndex(r,o):''} ${s.group?'g-'+s.group:''} ${fest}" data-sq="${i}" aria-label="${esc(s.name)}">${bar}<span class="mn-icon">${icon}</span><span class="mn-name">${esc(s.name)}</span>${price}<span class="mn-tokens">${tokens}</span></button>`;}
function mnText(r,e){const {BOARD,GROUPS}=MB(),n=id=>mnName(r,id),sq=i=>esc(BOARD[i]?.name||''),to=x=>x==='jackpot'?'แจ็กพอต':x==='bank'?'ธนาคาร':n(x);
 switch(e.k){
  case 'roll':return `${n(e.by)} ทอยได้ ${e.dice[0]}+${e.dice[1]}${e.free?' แต้มคู่ ออกจากคุก!':e.stuck?' ยังติดคุก':e.fined?` จ่ายค่าประกัน ฿${e.fined} ออกจากคุก`:e.speeding?' แต้มคู่ 3 ครั้ง เข้าคุก!':e.dice[0]===e.dice[1]?' แต้มคู่!':''}`;
  case 'move':return `${n(e.by)} ${e.back?'ถอยไปที่':'ไปที่'} ${sq(e.to)}`;case 'salary':return `${n(e.by)} ${e.exact?'หยุดที่ช่องเริ่มต้นพอดี รับ 2 เท่า':'ผ่านช่องเริ่มต้น รับ'} ฿${e.amount}`;case 'land':return `${n(e.by)} เจอ ${sq(e.sq)} ยังว่าง`;
  case 'buy':return `${n(e.by)} ซื้อ ${sq(e.sq)} ฿${mnFmt(e.amount)}`;case 'skip':return `${n(e.by)} ไม่ซื้อ ${sq(e.sq)}`;case 'rent':return `${n(e.by)} จ่ายค่าเช่า ${sq(e.sq)} ฿${mnFmt(e.amount)} ให้ ${n(e.to)}${e.boost>1?` (×${e.boost})`:''}`;
  case 'tax':return `${n(e.by)} จ่าย${sq(e.sq)} ฿${e.amount}`;case 'jackpot':return `${n(e.by)} รับแจ็กพอต ฿${mnFmt(e.amount)}!`;case 'card':return `${n(e.by)} เปิด${e.deck==='chance'?'โอกาส':'โชคชะตา'}: ${esc(e.text)}`;
  case 'jail':return `${n(e.by)} เข้าคุก`;case 'bail':return `${n(e.by)} จ่ายค่าประกัน ฿${e.amount} ออกจากคุก`;case 'usecard':return `${n(e.by)} ใช้บัตรออกจากคุก`;
  case 'build':return `${n(e.by)} สร้าง${e.houses===5?'โรงแรม':'บ้านหลังที่ '+e.houses}ที่ ${sq(e.sq)}`;case 'sellHouse':return `${n(e.by)} ขายบ้านที่ ${sq(e.sq)}`;case 'sell':return `${n(e.by)} ขาย ${sq(e.sq)} คืนธนาคาร ฿${e.amount}`;
  case 'debt':return `${n(e.by)} เงินไม่พอจ่าย ฿${mnFmt(e.amount)} ต้องขายทรัพย์สิน`;case 'short':return `${n(e.by)} ไม่มีทางจ่าย ฿${mnFmt(e.amount)}`;case 'paid':return `${n(e.by)} จ่าย ฿${mnFmt(e.amount)} ให้ ${to(e.to)} แล้ว`;
  case 'bankrupt':return `${n(e.by)} ล้มละลาย!${e.to?' ทรัพย์สินตกเป็นของ '+n(e.to):''}`;case 'win':return `จบเกม • ${e.winners.map(n).join(', ')} ชนะ`;
  case 'auction':return `เปิดประมูล ${sq(e.sq)}`;case 'bid':return `${n(e.by)} เคาะ ${sq(e.sq)} ฿${mnFmt(e.amount)}`;case 'passBid':return `${n(e.by)} ผ่านการประมูล`;case 'auctionWin':return `${n(e.by)} ชนะประมูล ${sq(e.sq)} ที่ ฿${mnFmt(e.amount)}`;case 'unsold':return `${sq(e.sq)} ไม่มีคนประมูล`;
  case 'takeover':return `${n(e.by)} ซื้อต่อ ${sq(e.sq)} จาก ${n(e.to)} ฿${mnFmt(e.amount)}!`;case 'noTakeover':return `${n(e.by)} ไม่ซื้อต่อ ${sq(e.sq)}`;
  case 'offer':return `${n(e.by)} ยื่นข้อเสนอแลกเปลี่ยนให้ ${n(e.to)}`;case 'tradeDone':return `${n(e.by)} ตกลงแลกเปลี่ยนกับ ${n(e.from)}`;case 'tradeNo':return `${n(e.by)} ปฏิเสธข้อเสนอของ ${n(e.from)}`;
  case 'swap':return `${n(e.by)} สลับตำแหน่งกับ ${n(e.target)}!`;case 'seize':return `${n(e.by)} ยึด ${sq(e.sq)} จาก ${n(e.target)}!`;case 'quake':return `แผ่นดินไหว! บ้านพังไป ${e.lost} หลัง`;case 'richtax':return `${n(e.target)} จ่ายภาษีเศรษฐีรวม ฿${mnFmt(e.amount)}`;
  case 'festival':return `รอบ ${e.round} เทศกาลสี${GROUPS[e.group]?.name} ค่าเช่า ×2`;case 'surge':return `รอบ ${e.round} ค่าเช่าทั้งกระดาน ×2!`;case 'timeout':return `${n(e.by)} หมดเวลา ระบบเล่นให้`;case 'react':return `${n(e.by)} ${e.emoji}`;default:return '';}}
function mnBannerFor(r,e){const me=user.id,t=mnText(r,e);
 switch(e.k){case 'rent':return e.by===me||e.to===me?[t,e.to===me?'uno':'hit']:null;case 'jackpot':case 'auctionWin':case 'takeover':case 'tradeDone':case 'seize':case 'swap':return [t,'uno'];
  case 'jail':case 'bankrupt':case 'quake':case 'richtax':case 'surge':return [t,'hit'];case 'festival':case 'offer':case 'unsold':return [t,'swap'];
  case 'buy':case 'build':case 'bid':case 'timeout':case 'tradeNo':return e.by!==me?[t,'']:null;case 'win':return [t,'uno'];case 'salary':return e.exact?[t,'uno']:null;default:return null;}}
/* ---------- Centre panel and actions ---------- */
function mnActions(r,g,me){const {BOARD,owned}=MB(),s=BOARD[g.pos[me]],others=g.ids.filter(x=>x!==me&&!g.bankrupt.includes(x));
 if(g.phase==='buy')return `<div class="mn-actions"><button type="button" class="mn-buy" data-mn="buy" ${g.money[me]<s.price?'disabled':''}>ซื้อ ${esc(s.name)} ฿${s.price}</button><button type="button" class="secondary" data-mn="skip">${mnSet(r).auction&&others.length?'ไม่ซื้อ เปิดประมูล':'ไม่ซื้อ'}</button></div>`;
 if(g.phase==='auction'){const au=g.auction,next=au.bid?au.bid+10:10,cash=g.money[me];return `<div class="mn-actions mn-auction-actions">${[next,next+40,next+90].filter(v=>v<=cash).map(v=>`<button type="button" class="mn-bid" data-mn="bid" data-amount="${v}">เคาะ ฿${mnFmt(v)}</button>`).join('')}${next<=cash?'<button type="button" class="secondary" data-mn="bidCustom">เสนอเอง</button>':''}<button type="button" class="secondary" data-mn="pass">ผ่าน</button></div>`;}
 if(g.phase==='buyout'){const o=g.offer;return `<div class="mn-actions"><button type="button" class="mn-buy" data-mn="takeover">💰 ซื้อต่อ ${esc(BOARD[o.sq].name)} ฿${mnFmt(o.price)}</button><button type="button" class="secondary" data-mn="skip">ไม่เอา</button></div>`;}
 if(g.phase==='trade')return `<div class="mn-actions"><button type="button" class="mn-buy" data-mn="accept">🤝 ตกลง</button><button type="button" class="danger" data-mn="decline">ปฏิเสธ</button></div>`;
 if(g.phase==='debt')return `<div class="mn-actions"><p class="mn-debt">ต้องจ่าย ฿${mnFmt(g.owe.amount)} (${esc(g.owe.reason)}) • ขาดอีก ฿${mnFmt(g.owe.amount-g.money[me])}</p><button type="button" data-mn="manage">ขายบ้าน / ที่ดิน</button><button type="button" class="danger" data-mn="bankrupt">ยอมล้มละลาย</button></div>`;
 const jailed=g.jail[me]!==undefined;
 return `<div class="mn-actions">${jailed?`<button type="button" class="secondary" data-mn="bail" ${g.money[me]<50?'disabled':''}>จ่ายค่าประกัน ฿50</button>${g.jailCards[me]?'<button type="button" class="secondary" data-mn="card">🎫 ใช้บัตรออกจากคุก</button>':''}`:''}<button type="button" class="mn-roll" data-mn="roll">🎲 ทอยลูกเต๋า</button>${owned(g,me).length?'<button type="button" class="secondary" data-mn="manage">🏠 ทรัพย์สิน</button>':''}${others.length&&(owned(g,me).length||g.money[me]>0)?'<button type="button" class="secondary" data-mn="trade">🤝 ต่อรอง</button>':''}</div>`;}
function mnTradeSummary(r,g,tr){const {BOARD}=MB(),sq=l=>l.map(i=>esc(BOARD[i].name)).join(', ');const give=[tr.giveMoney?`฿${mnFmt(tr.giveMoney)}`:'',sq(tr.giveSquares)].filter(Boolean).join(' + ')||'ไม่มี';const get=[tr.getMoney?`฿${mnFmt(tr.getMoney)}`:'',sq(tr.getSquares)].filter(Boolean).join(' + ')||'ไม่มี';
 return `<div class="mn-tradebox"><p><strong>${mnName(r,tr.from)}</strong> เสนอให้: <b>${give}</b></p><p>ขอแลกกับ: <b>${get}</b></p></div>`;}
function mnStatus(r,g,set){const {BOARD,GROUPS}=MB(),me=user.id,turn=g.ids[g.turn],myTurn=!g.done&&turn===me;
 if(g.done){const ranked=[...g.ids].sort((a,b)=>(g.bankrupt.includes(a)-g.bankrupt.includes(b))||g.worth[b]-g.worth[a]);return `<div class="mn-result"><h2>${esc(g.message)}</h2><ol>${ranked.map((id,i)=>`<li class="${g.winners.includes(id)?'win':''}"><span>${i+1}</span><strong>${mnName(r,id)}</strong><em>${g.bankrupt.includes(id)?'ล้มละลาย':'฿'+mnFmt(g.worth[id])}</em></li>`).join('')}</ol></div>`;}
 if(g.phase==='auction'){const au=g.auction;return `<div class="mn-auction"><p class="uno-kicker">🔨 ประมูล</p><h3>${esc(BOARD[au.sq].name)}</h3><p class="mn-bidnow">${au.bidder?`฿${mnFmt(au.bid)} โดย ${mnName(r,au.bidder)}`:'ยังไม่มีคนเคาะ'}</p><p class="mn-hint">${myTurn?'ตาคุณเคาะ!':`รอ ${mnName(r,turn)} เคาะ`}</p></div>`;}
 if(g.phase==='trade'){const tr=g.trade;return `<div class="mn-auction"><p class="uno-kicker">🤝 ข้อเสนอแลกเปลี่ยน</p>${mnTradeSummary(r,g,tr)}<p class="mn-hint">${myTurn?'ตอบรับหรือปฏิเสธ':`รอ ${mnName(r,tr.to)} ตอบ`}</p></div>`;}
 return `<p class="mn-turn ${myTurn?'mine':''}">${myTurn?'ตาคุณ!':`ตาของ ${mnName(r,turn)}`}</p><p class="mn-hint">${esc(g.message)}</p>`;}
function mnCenter(r,g,set){if(!g)return `<div class="mn-center"><div class="mn-logo">เศรษฐี</div><p>${r.players.length<2?'รอเพื่อนเข้าวงอย่างน้อย 2 คน':'พร้อมเริ่มเกม กดเริ่มได้เลย'}</p></div>`;
 const {GROUPS}=MB(),me=user.id,d=g.dice||[0,0],surge=set.lateRent&&g.round>set.lateRent;
 const meta=`<div class="mn-meta"><span>รอบ ${g.round}${set.maxRounds?`/${set.maxRounds}`:''}</span>${set.jackpot?`<span>🅿️ ฿${mnFmt(g.jackpot)}</span>`:''}${g.festival?`<span class="fest g-${g.festival}">🎉 เทศกาลสี${GROUPS[g.festival].name} ×2</span>`:''}${surge?'<span class="surge">🔥 ค่าเช่า ×2</span>':''}${g.turnLeft!==undefined&&!g.done?`<span class="mn-clock" data-left="${g.turnLeft}">⏱ ${g.turnLeft}</span>`:''}<button type="button" class="mn-mute" data-mn="mute" aria-label="เปิดปิดเสียง">${mnMuted?'🔇':'🔊'}</button></div>`;
 return `<div class="mn-center"><span class="mn-watermark" aria-hidden="true">เศรษฐี</span>${meta}<div class="mn-dice ${g.dice?'':'idle'}"><span class="mn-die" data-v="${d[0]}"></span><span class="mn-die" data-v="${d[1]}"></span></div>${mnStatus(r,g,set)}${!g.done&&g.ids[g.turn]===me?mnActions(r,g,me):''}<div class="mn-log">${mnLog(r,g,5)}</div></div>`;}
const mnLog=(r,g,n)=>g.log.slice(-n).reverse().map(e=>`<p>${mnText(r,e)}</p>`).join('');
function mnPlayers(r,g){const {BOARD,owned,netWorth}=MB();
 return `<div class="mn-players">${(g?g.ids:r.players.map(p=>p.id)).map(id=>{const p=r.players.find(x=>x.id===id)||{name:'ผู้เล่น'},out=g?.bankrupt.includes(id),active=g&&!g.done&&g.ids[g.turn]===id,win=g?.done&&g.winners.includes(id);
  const props=g?owned(g,id).map(i=>`<button type="button" class="mn-chip g-${BOARD[i].group}" data-sq="${i}" title="${esc(BOARD[i].name)}" aria-label="${esc(BOARD[i].name)}">${g.houses[i]===5?'🏨':g.houses[i]?'▲'.repeat(g.houses[i]):(BOARD[i].type==='rail'?'🚆':BOARD[i].type==='util'?'⚡':'')}</button>`).join(''):'';
  const where=!g?(id===r.host?'เจ้าของห้อง':'พร้อมเล่น'):out?'ล้มละลาย':win?'👑 เศรษฐี':g.jail[id]!==undefined?'🔒 อยู่ในคุก':`📍 ${esc(BOARD[g.pos[id]].name)}`;
  return `<div class="mn-player pc-${mnIndex(r,id)} ${active?'active':''} ${out?'out':''} ${win?'winner':''}" data-id="${esc(id)}"><div class="mn-who"><i class="mn-token big">${mnInitial(r,id)}</i><div><strong>${esc(p.name)}${id===user.id?' (คุณ)':''}</strong><span class="mn-status">${where}</span></div></div>${g?`<div class="mn-money" data-id="${esc(id)}">฿${mnFmt(g.money[id])}</div><div class="mn-worth">ทรัพย์สินรวม ฿${mnFmt(g.done?g.worth[id]:netWorth(g,id))}${g.jailCards[id]?` • 🎫 ×${g.jailCards[id]}`:''}</div><div class="mn-chips">${props||'<span class="small muted">ยังไม่มีที่ดิน</span>'}</div>`:''}</div>`;}).join('')}</div>`;}
/* ---------- Render ---------- */
function renderMonopoly(r){if(mnAnim.busy){mnAnim.pending=true;return;}const g=r.state,me=user.id,set=mnSet(r);if(mnView.room!==r.id||!g)mnView={room:r.id,seq:null,pos:{},money:{},turn:null,done:false};
 app.innerHTML=`<div class="row"><div><p>เศรษฐี • รหัสชวนเพื่อน <strong>${r.id}</strong></p><h2>${esc(r.name)}</h2></div><button class="secondary" data-do="leave">ออกจากห้อง</button></div>
 <details><summary>กติกาของโต๊ะนี้</summary><ul class="uno-rules">${mnRules(set)}</ul></details>
 <div class="mn-wrap"><div class="mn-board">${MB().BOARD.map((_,i)=>mnSquare(r,g,i)).join('')}${mnCenter(r,g,set)}</div></div>
 ${g&&!g.done&&g.ids[g.turn]===me?`<div class="mn-actions-out">${mnActions(r,g,me)}</div>`:''}
 ${g&&!g.done?`<div class="mn-emojis" aria-label="ส่งอีโมจิ">${MN_REACTIONS.map(e=>`<button type="button" data-mn="react" data-emoji="${e}">${e}</button>`).join('')}</div>`:''}
 ${mnPlayers(r,g)}${g?`<section class="panel mn-log-out"><h2>เหตุการณ์ล่าสุด</h2>${mnLog(r,g,12)}</section>`:''}
 ${(!g||g.done)&&r.host===me?`<div class="center"><button class="mn-start" data-do="start" ${r.players.length<2?'disabled':''}>${g?'เริ่มเกมใหม่':'🎲 เริ่มเกม'}</button></div>`:''}${botControls(r)}
 ${!g||g.done?mnSettingsPanel(r):''}`;
 mnStartClock(g);
 if(!g)return;
 const prev=mnView;mnView={room:r.id,seq:g.seq,pos:{...g.pos},money:{...g.money},turn:g.turn,done:g.done};
 if(prev.seq!==null&&g.seq!==prev.seq){for(const id of g.ids)if(prev.money[id]!==undefined&&prev.money[id]!==g.money[id])mnCount(id,prev.money[id],g.money[id]);
  mnAnimate(r,g,prev,g.log.filter(e=>e.n>prev.seq));}}
/* ---------- Animations ---------- */
function mnCount(id,from,to){const el=app.querySelector(`.mn-money[data-id="${CSS.escape(id)}"]`);if(!el||unoReduced())return;const t0=performance.now(),dur=900;el.classList.add(to>from?'up':'down');const step=t=>{const p=Math.min(1,(t-t0)/dur),v=Math.round(from+(to-from)*(1-Math.pow(1-p,3)));el.textContent='฿'+mnFmt(v);if(p<1)requestAnimationFrame(step);else el.classList.remove('up','down');};requestAnimationFrame(step);}
const mnCenterOf=el=>{const b=el.getBoundingClientRect();return {x:b.left+b.width/2,y:b.top+b.height/2};};
async function mnAnimate(r,g,prev,events){if(!events.length)return;mnAnim.busy=true;const me=user.id;
 try{const reduced=unoReduced(),speed=reduced?0:Math.max(.3,Math.min(1,8/events.length)),S=ms=>mnSleep(ms*speed);
  const pos={...prev.pos},cells=[...Array(40)].map((_,i)=>{const el=app.querySelector(`.mn-sq[data-sq="${i}"]`);return el?mnCenterOf(el):null;});
  const token=id=>app.querySelector(`.mn-token[data-token="${CSS.escape(id)}"]`),natural={};
  for(const id of g.ids){const el=token(id);if(el&&pos[id]!==undefined&&pos[id]!==g.pos[id]&&!reduced){natural[id]=mnCenterOf(el);const c=cells[pos[id]];el.style.transform=`translate(${c.x-natural[id].x}px,${c.y-natural[id].y}px)`;}}
  const place=(id,sq)=>{const el=token(id);if(!el||!natural[id])return;const c=cells[sq];el.style.transform=sq===g.pos[id]?'':`translate(${c.x-natural[id].x}px,${c.y-natural[id].y}px)`;};
  const hop=async(id,from,to,back)=>{if(from===undefined||from===to||reduced){pos[id]=to;place(id,to);return;}let n=back?(from-to+40)%40:(to-from+40)%40,cur=from;
   for(let k=0;k<n;k++){cur=(cur+(back?39:1))%40;const el=token(id);if(el){el.classList.remove('hop');void el.offsetWidth;el.classList.add('hop');}place(id,cur);mnSound('step');await mnSleep(Math.max(70,120*speed));}
   pos[id]=to;mnSound('land');const el=token(id);el?.classList.add('landed');};
  const fly=async(id,to)=>{place(id,to);pos[id]=to;await S(500);};
  const banner=e=>{const b=mnBannerFor(r,e);if(b)unoBanner(...b);};
  for(const e of events){switch(e.k){
   case 'roll':await mnRollDice(e.dice,speed);if(e.stuck||e.speeding||e.free||e.fined)unoBanner(mnText(r,e),e.speeding?'hit':'');break;
   case 'move':await hop(e.by,pos[e.by],e.to,e.back);break;
   case 'jail':mnSound('siren');banner(e);await fly(e.by,10);break;
   case 'swap':mnSound('card');banner(e);await Promise.all([fly(e.by,e.to),fly(e.target,e.targetTo)]);break;
   case 'card':await mnCardFlip(e,r,speed);break;
   case 'rent':case 'paid':case 'tax':case 'buy':case 'auctionWin':case 'takeover':case 'bail':case 'sell':case 'sellHouse':case 'build':case 'salary':case 'jackpot':case 'richtax':case 'tradeDone':mnCashFx(r,e);banner(e);if(e.k==='rent'&&e.by===me&&e.amount>=150)mnShake();if(e.k==='jackpot')mnCoins();await S(e.k==='salary'||e.k==='build'?250:650);break;
   case 'bankrupt':mnBoom(e.by);banner(e);await S(1000);break;
   case 'win':unoConfetti(g.winners.includes(me));mnSound(g.winners.includes(me)?'win':'fanfare');await S(400);break;
   case 'react':mnFloat(e.by,e.emoji);mnSound('pop');break;
   case 'festival':mnSound('fanfare');banner(e);await S(600);break;
   case 'quake':mnShake(900);mnSound('boom');banner(e);await S(800);break;
   case 'seize':mnSound('siren');banner(e);await S(600);break;
   case 'bid':mnSound('bid');banner(e);await S(300);break;
   case 'offer':mnSound('pop');banner(e);break;
   case 'surge':mnSound('fanfare');banner(e);await S(500);break;
   default:banner(e);}}
  if(!g.done&&g.ids[g.turn]===me&&prev.turn!==g.turn)unoBanner('ตาคุณแล้ว!','mine');
 }catch(err){console.error(err);}finally{mnAnim.busy=false;if(mnAnim.pending){mnAnim.pending=false;render();}}}
async function mnRollDice(dice,speed){const dies=[...app.querySelectorAll('.mn-die')];if(!dies.length)return;mnSound('dice');app.querySelector('.mn-dice')?.classList.remove('idle');
 if(speed>0){const t0=performance.now(),dur=750*speed;while(performance.now()-t0<dur){dies.forEach(d=>d.dataset.v=1+Math.floor(Math.random()*6));await mnSleep(70);}}
 dies.forEach((d,i)=>{d.dataset.v=dice[i];d.classList.remove('roll');void d.offsetWidth;d.classList.add('roll');});await mnSleep(350*speed);}
function mnCardFlip(e,r,speed){return new Promise(done=>{if(speed===0){unoBanner(mnText(r,e),'swap');return done();}mnSound('card');const w=document.createElement('div');w.className=`mn-cardwrap ${e.deck}`;w.innerHTML=`<div class="mn-cardflip"><div class="mn-cardface front"><span>${e.deck==='chance'?'❓':'🎴'}</span><b>${e.deck==='chance'?'โอกาส':'โชคชะตา'}</b></div><div class="mn-cardface back"><small>${mnName(r,e.by)} เปิดได้</small><p>${esc(e.text)}</p></div></div>`;
 document.body.append(w);const end=()=>{if(!w.isConnected)return;w.classList.add('out');setTimeout(()=>{w.remove();done();},220);};w.addEventListener('click',end);requestAnimationFrame(()=>w.classList.add('flip'));setTimeout(end,2300*speed+400);});}
function mnCashFx(r,e){const me=user.id;const srcId=e.k==='salary'||e.k==='jackpot'||e.k==='sell'||e.k==='sellHouse'?null:e.k==='richtax'?e.target:e.by,dstId=e.k==='rent'||e.k==='takeover'?e.to:e.k==='paid'&&e.to!=='bank'&&e.to!=='jackpot'?e.to:e.k==='salary'||e.k==='jackpot'||e.k==='sell'||e.k==='sellHouse'?e.by:null;
 const amount=e.amount||(e.k==='tradeDone'?0:0);if(!amount)return;const from=srcId?app.querySelector(`.mn-player[data-id="${CSS.escape(srcId)}"] .mn-money`):app.querySelector('.mn-center .mn-meta'),to=dstId?app.querySelector(`.mn-player[data-id="${CSS.escape(dstId)}"] .mn-money`):app.querySelector('.mn-center .mn-meta');
 const gain=dstId===me,loss=srcId===me;mnSound(gain?'cash':loss?'pay':'cash');if(!from||!to||unoReduced())return;const a=mnCenterOf(from),b=mnCenterOf(to);
 for(let i=0;i<3;i++){const c=document.createElement('b');c.className='mn-flycash '+(gain?'gain':loss?'loss':'');c.textContent='฿'+mnFmt(amount);document.body.append(c);c.animate([{left:a.x+'px',top:a.y+'px',opacity:0,transform:'translate(-50%,-50%) scale(.6)'},{opacity:1,transform:'translate(-50%,-50%) scale(1.2)',offset:.2},{left:b.x+'px',top:b.y+'px',opacity:.9,transform:'translate(-50%,-50%) scale(1)'}],{duration:700,delay:i*110,easing:'cubic-bezier(.3,.7,.3,1)',fill:'both'});setTimeout(()=>c.remove(),900+i*110);}}
function mnShake(ms=500){if(unoReduced())return;document.body.classList.add('mn-shake');setTimeout(()=>document.body.classList.remove('mn-shake'),ms);}
function mnBoom(id){mnSound('boom');const card=app.querySelector(`.mn-player[data-id="${CSS.escape(id)}"]`);if(!card||unoReduced())return;card.classList.add('boom');const c=mnCenterOf(card);for(let i=0;i<26;i++){const p=document.createElement('i');p.className='mn-spark';p.style.left=c.x+'px';p.style.top=c.y+'px';document.body.append(p);const ang=Math.random()*Math.PI*2,dist=60+Math.random()*160;p.animate([{transform:'translate(-50%,-50%) scale(1)',opacity:1},{transform:`translate(calc(-50% + ${Math.cos(ang)*dist}px),calc(-50% + ${Math.sin(ang)*dist+80}px)) scale(.2)`,opacity:0}],{duration:900+Math.random()*400,easing:'cubic-bezier(.2,.8,.3,1)',fill:'both'});setTimeout(()=>p.remove(),1400);}}
function mnCoins(){mnSound('jackpot');if(unoReduced())return;const box=document.createElement('div');box.className='uno-confetti mn-coins';box.setAttribute('aria-hidden','true');for(let i=0;i<40;i++){const s=document.createElement('i');s.style.setProperty('--x',Math.random()*100+'vw');s.style.setProperty('--d',(Math.random()*.8)+'s');s.style.setProperty('--r',(Math.random()*720-360)+'deg');s.style.setProperty('--c',i%2?'#ffd336':'#e2ac20');box.append(s);}document.body.append(box);setTimeout(()=>box.remove(),4200);}
function mnFloat(id,emoji){const card=app.querySelector(`.mn-player[data-id="${CSS.escape(id)}"]`)||app.querySelector('.mn-center');if(!card)return;const c=mnCenterOf(card);for(let i=0;i<3;i++){const el=document.createElement('span');el.className='mn-emoji-float';el.textContent=emoji;el.style.left=c.x+(i-1)*28+'px';el.style.top=c.y+'px';document.body.append(el);el.animate([{transform:'translate(-50%,-50%) scale(.5)',opacity:0},{transform:'translate(-50%,-90px) scale(1.4)',opacity:1,offset:.3},{transform:`translate(calc(-50% + ${(i-1)*30}px),-220px) scale(1)`,opacity:0}],{duration:1500+i*150,easing:'ease-out',fill:'both'});setTimeout(()=>el.remove(),1800);}}
/* ---------- Turn clock ---------- */
function mnStartClock(g){clearInterval(mnClock);mnClock=null;if(!g||g.done||g.turnLeft===undefined){mnClockBase=null;return;}mnClockBase={left:g.turnLeft,at:performance.now(),turn:g.turn,phase:g.phase};let lastSec=null;
 mnClock=setInterval(()=>{const el=app.querySelector('.mn-clock');if(!el){clearInterval(mnClock);return;}const left=Math.max(0,Math.round(mnClockBase.left-(performance.now()-mnClockBase.at)/1000));el.textContent=`⏱ ${left}`;el.classList.toggle('urgent',left<=10);
  const mine=data?.rooms.find(x=>x.id===mnView.room)?.state?.ids[mnClockBase.turn]===user.id;if(mine&&left<=5&&left!==lastSec&&left>0)mnSound('tick');lastSec=left;},250);}
/* ---------- Modals ---------- */
async function mnSend(body){try{await api('action',body);}catch(e){toast(e.message);}await refresh(true);}
function mnSquareModal(r,i){const {BOARD,GROUPS,fullSet,countIn,canBuild,canSellHouse,canSell,rentBoost,buyoutPrice}=MB(),g=r.state,s=BOARD[i],me=user.id,set=mnSet(r),o=g?.owner[i],h=g?.houses[i]||0;
 const myTurn=g&&!g.done&&g.ids[g.turn]===me&&['roll','debt'].includes(g.phase);let body='',buttons='';
 if(s.price!==undefined){let rows,hl=-1;
  if(s.type==='property'){rows=[['ค่าเช่าพื้นฐาน',s.rent[0]],['ครบกลุ่มสี ไม่มีบ้าน',s.rent[0]*2],['บ้าน 1 หลัง',s.rent[1]],['บ้าน 2 หลัง',s.rent[2]],['บ้าน 3 หลัง',s.rent[3]],['บ้าน 4 หลัง',s.rent[4]],['โรงแรม',s.rent[5]]];if(o!==undefined)hl=h?h+1:fullSet(g,o,s.group)?1:0;}
  else if(s.type==='rail'){rows=[['ถือ 1 สถานี',25],['ถือ 2 สถานี',50],['ถือ 3 สถานี',100],['ถือ 4 สถานี',200]];if(o!==undefined)hl=countIn(g,o,'rail')-1;}
  else{rows=[['ถือ 1 แห่ง','4 × แต้มลูกเต๋า'],['ถือ 2 แห่ง','10 × แต้มลูกเต๋า']];if(o!==undefined)hl=countIn(g,o,'util')-1;}
  const boost=g?rentBoost(g,i):1;
  body=`<table class="mn-rent">${rows.map(([k,v],idx)=>`<tr class="${hl===idx?'on':''}"><td>${k}</td><td>${typeof v==='number'?'฿'+mnFmt(v):v}</td></tr>`).join('')}</table>${boost>1?`<p class="mn-boost">🔥 ตอนนี้ค่าเช่า ×${boost}</p>`:''}<p class="muted small">ราคา ฿${s.price}${s.type==='property'?` • ค่าสร้างบ้าน ฿${GROUPS[s.group].house}/หลัง`:''} • ขายคืนธนาคารได้ ฿${Math.floor(s.price/2)}${set.buyout?` • ซื้อต่อได้ ฿${buyoutPrice(i)}`:''}</p><p><strong>${o===undefined?'ยังไม่มีเจ้าของ':`เจ้าของ: ${mnName(r,o)}`}</strong>${h?` • ${h===5?'โรงแรม':`บ้าน ${h} หลัง`}`:''}</p>`;
  if(g&&g.phase==='buy'&&g.ids[g.turn]===me&&g.pos[me]===i&&o===undefined)buttons=`<button type="button" class="mn-buy" data-pick="buy" ${g.money[me]<s.price?'disabled':''}>ซื้อ ฿${s.price}</button><button type="button" class="secondary" data-pick="skip">ไม่ซื้อ</button>`;
  else if(myTurn&&o===me){const b=canBuild(g,me,i),sh=canSellHouse(g,me,i),sl=canSell(g,me,i);
   buttons=`${s.type==='property'?`<button type="button" data-pick="build" ${b?'disabled':''} title="${esc(b||'')}">🏠 สร้าง${h===4?'โรงแรม':'บ้าน'} ฿${GROUPS[s.group].house}</button><button type="button" class="secondary" data-pick="sellHouse" ${sh?'disabled':''} title="${esc(sh||'')}">ขายบ้าน +฿${GROUPS[s.group].house/2}</button>`:''}<button type="button" class="danger" data-pick="sell" ${sl?'disabled':''} title="${esc(sl||'')}">ขายคืนธนาคาร +฿${Math.floor(s.price/2)}</button>${b&&s.type==='property'?`<p class="small muted">${esc(b)}</p>`:''}`;}}
 else body=`<p>${{go:`ผ่านรับเงินเดือน ฿${set.salary} หยุดพอดีรับ ฿${set.salary*2}`,tax:`จ่าย ฿${s.amount} ${set.jackpot?'เข้าแจ็กพอต':'ให้ธนาคาร'}`,chance:'เปิดการ์ดโอกาสแล้วทำตามที่เขียน มีทั้งโชคดี โชคร้าย และการ์ดดราม่า',fate:'เปิดการ์ดโชคชะตาแล้วทำตามที่เขียน',jail:'แค่แวะเยี่ยม ถ้าโดนส่งเข้าคุกต้องทอยแต้มคู่ จ่าย ฿50 หรือใช้บัตรออกจากคุก (ครบ 3 ตาต้องจ่ายออก)',gotojail:'เข้าคุกทันที ไม่ผ่านช่องเริ่มต้น จบตา',parking:set.jackpot?`หยุดที่นี่รับแจ็กพอตทั้งหมด ตอนนี้ ฿${mnFmt(g?.jackpot||0)}`:'พักเหนื่อย ไม่มีอะไรเกิดขึ้น'}[s.type]}</p>`;
 const here=g?g.ids.filter(id=>g.pos[id]===i&&!g.bankrupt.includes(id)).map(id=>mnName(r,id)).join(', '):'';
 return unoModal(`<div class="mn-modal-head ${s.group?'g-'+s.group:'plain'}">${s.group&&s.type==='property'?`${GROUPS[s.group].icon} ${GROUPS[s.group].name}`:''}</div><h2>${esc(s.name)}</h2>${body}${here?`<p class="small muted">อยู่ที่นี่: ${here}</p>`:''}<div class="uno-modal-actions mn-modal-actions">${buttons}</div>`,{cls:'mn-modal'}).then(pick=>pick?mnSend({type:pick,square:i}):null);}
function mnManage(r){const {BOARD,GROUPS}=MB(),g=r.state,me=user.id,mine=MB().owned(g,me);
 return unoModal(`<p class="uno-kicker">ทรัพย์สินของคุณ • เงินสด ฿${mnFmt(g.money[me])}</p><h2>เลือกแปลงที่จะจัดการ</h2><div class="mn-manage">${mine.map(i=>`<button type="button" class="secondary g-${BOARD[i].group}" data-pick="sq:${i}"><b></b><span>${esc(BOARD[i].name)}</span><em>${g.houses[i]===5?'โรงแรม':g.houses[i]?`บ้าน ${g.houses[i]}`:'ว่าง'}</em></button>`).join('')||'<p>ยังไม่มีทรัพย์สิน</p>'}</div>`,{cls:'mn-modal'}).then(pick=>{if(pick?.startsWith('sq:')){const room=mnRoom();if(room?.state)return mnSquareModal(room,Number(pick.slice(3)));}});}
function mnTradeModal(r){const {BOARD,GROUPS}=MB(),g=r.state,me=user.id,others=g.ids.filter(x=>x!==me&&!g.bankrupt.includes(x));let picked=null;
 const list=(who,name)=>MB().owned(g,who).filter(i=>!g.houses[i]).map(i=>`<label class="mn-pick g-${BOARD[i].group}"><input type="checkbox" name="${name}" value="${i}"><b></b>${esc(BOARD[i].name)}</label>`).join('')||'<p class="small muted">ไม่มีที่ดินที่แลกได้ (ต้องไม่มีบ้าน)</p>';
 const html=`<p class="uno-kicker">🤝 ยื่นข้อเสนอแลกเปลี่ยน</p><h2>ต่อรองกับใคร?</h2><div class="mn-trade"><label>คู่ค้า<select id="mn-to">${others.map(id=>`<option value="${esc(id)}">${mnName(r,id)} • ฿${mnFmt(g.money[id])}</option>`).join('')}</select></label>
 <div class="mn-trade-cols"><section><h3>คุณให้</h3><label>เงิน<input id="mn-give-money" type="number" min="0" max="${g.money[me]}" step="10" value="0"></label><div class="mn-picks">${list(me,'give')}</div></section><section><h3>คุณขอ</h3><label>เงิน<input id="mn-get-money" type="number" min="0" step="10" value="0"></label><div class="mn-picks" id="mn-their-picks">${list(others[0],'get')}</div></section></div>
 <div class="uno-modal-actions"><button type="button" id="mn-trade-go" data-pick="go">ส่งข้อเสนอ</button></div></div>`;
 const p=unoModal(html,{cls:'mn-modal wide'});
 const sel=document.querySelector('#mn-to');sel?.addEventListener('change',()=>{document.querySelector('#mn-their-picks').innerHTML=list(sel.value,'get');document.querySelector('#mn-get-money').max=g.money[sel.value];});
 document.querySelector('#mn-trade-go')?.addEventListener('click',()=>{const val=s=>[...document.querySelectorAll(s+':checked')].map(x=>Number(x.value));picked={to:sel.value,giveMoney:Number(document.querySelector('#mn-give-money').value)||0,getMoney:Number(document.querySelector('#mn-get-money').value)||0,giveSquares:val('input[name=give]'),getSquares:val('input[name=get]')};});
 return p.then(pick=>pick==='go'&&picked?mnSend({type:'offer',...picked}):null);}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-mn],[data-mn-set],[data-sq]');if(!b||b.disabled||unoModalOpen)return;const r=mnRoom();if(!r||r.game!=='monopoly')return;
 try{if(b.dataset.mnSet){const v=b.dataset.value,val=v==='true'?true:v==='false'?false:Number(v);const settings=b.dataset.mnSet==='preset'?MONO_PRESETS[v].settings:{...mnSet(r),[b.dataset.key]:val};await api('settings',{settings});await refresh(true);return;}
  if(b.dataset.sq!==undefined)return mnSquareModal(r,Number(b.dataset.sq));
  const act=b.dataset.mn;
  if(act==='mute'){mnMuted=!mnMuted;try{localStorage.setItem('mn-mute',mnMuted?'1':'0');}catch{}b.textContent=mnMuted?'🔇':'🔊';if(!mnMuted)mnSound('pop');return;}
  if(act==='react')return mnSend({type:'react',emoji:b.dataset.emoji});
  if(act==='manage')return mnManage(r);
  if(act==='trade')return mnTradeModal(r);
  if(act==='bid')return mnSend({type:'bid',amount:Number(b.dataset.amount)});
  if(act==='bidCustom'){const au=r.state.auction,min=au.bid?au.bid+10:10;const v=prompt(`เคาะราคา (อย่างน้อย ${min} ไม่เกิน ${r.state.money[user.id]})`,min);if(v===null)return;return mnSend({type:'bid',amount:Number(v)});}
  if(act==='bankrupt'){const ok=await unoModal('<h2>ยอมล้มละลาย?</h2><p class="muted">ทรัพย์สินทั้งหมดจะตกเป็นของเจ้าหนี้ และคุณออกจากเกมรอบนี้</p><div class="uno-modal-actions"><button type="button" class="danger" data-pick="go">ล้มละลาย</button></div>',{cls:'mn-modal'});if(ok!=='go')return;}
  if(act==='roll'){mnSound('dice');app.querySelectorAll('.mn-die').forEach(d=>{d.classList.remove('roll');void d.offsetWidth;d.classList.add('roll');});}
  return mnSend({type:act});}catch(err){toast(err.message);}});
