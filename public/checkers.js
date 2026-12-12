// หมากฮอสไทย table: carbon board with glowing cyan and amber pieces. Tap a piece, then a lit square. Your side is always at the bottom.
let ckView={deal:null,seq:null,turn:null,done:false},ckSel=null;
const ckName=(r,id)=>id===user.id?'คุณ':esc(r.players.find(p=>p.id===id)?.name||'ผู้เล่น');
function ckBar(r,g,id,side,me){const p=r.players.find(x=>x.id===id),R=globalThis.CheckersRules;if(!p)return `<div class="ck-bar empty"><span class="ck-chip s${side}"></span><strong>รอคู่แข่งเข้าห้อง…</strong></div>`;
 const active=g&&!g.done&&g.ids[g.turn]===id,win=g?.done&&g.winners.includes(id),left=g?R.count(g.board,side):8,kings=g?g.board.filter(x=>x&&x.p===side&&x.k).length:0;
 return `<div class="ck-bar s${side} ${active?'active':''} ${win?'win':''}"><span class="ck-chip s${side}"></span>${avatarMarkup(p)}<strong>${esc(p.name)}${me?' (คุณ)':''}</strong><span class="ck-stat">เหลือ <b>${left}</b>${kings?` • ฮอส <b>${kings}</b>`:''}${g?` • กินได้ <b>${g.taken[id]}</b>`:''}</span>${win?'<em class="ck-tag win">👑 ชนะ</em>':active?`<em class="ck-tag">${me?'ตาคุณ':'กำลังคิด…'}</em>`:''}</div>`;}
function renderCheckers(r){const R=globalThis.CheckersRules,g=r.state,me=user.id,ids=g?g.ids:r.players.map(p=>p.id),side=Math.max(0,ids.indexOf(me)),flip=side===1,myTurn=!!g&&!g.done&&g.ids[g.turn]===me;
 const board=g?g.board:R.setup(),legal=myTurn?R.moves(board,side,g.chain):[],movable=new Set(legal.map(m=>m.from)),must=legal.length>0&&legal[0].cap!==null;
 if(myTurn&&g.chain!==null)ckSel=g.chain;if(!movable.has(ckSel))ckSel=movable.size===1?[...movable][0]:null;
 const targets=new Map(legal.filter(m=>m.from===ckSel).map(m=>[m.to,m])),l=g?.last,fresh=g&&ckView.deal!==g.deal,moved=g&&!fresh&&l&&ckView.seq!==g.seq;
 let cells='';for(let vr=0;vr<8;vr++)for(let vc=0;vc<8;vc++){const rr=flip?7-vr:vr,cc=flip?7-vc:vc,i=rr*8+cc,pc=board[i];
  if(!((rr+cc)%2)){cells+='<span class="ck-sq light"></span>';continue;}
  const t=targets.get(i),piece=pc?`<span class="ck-pc s${pc.p} ${pc.k?'king':''} ${movable.has(i)?'movable':''} ${ckSel===i?'sel':''} ${moved&&l.to===i?'ck-move':''} ${moved&&l.to===i&&l.crowned?'ck-crown':''}" ${moved&&l.to===i?`data-dx="${((l.from&7)-(i&7))*(flip?-1:1)}" data-dy="${((l.from>>3)-(i>>3))*(flip?-1:1)}"`:''}><i></i></span>`:moved&&l.cap===i?`<span class="ck-pc s${1-g.ids.indexOf(l.by)} ck-ghost"><i></i></span>`:'';
  cells+=`<button type="button" class="ck-sq dark ${t?(t.cap!==null?'target cap':'target'):''} ${l&&(l.from===i||l.to===i)?'last':''}" data-ck="${i}" aria-label="ช่อง ${String.fromCharCode(65+cc)}${8-rr}${pc?(pc.p===side?' หมากของคุณ':' หมากคู่แข่ง')+(pc.k?' (ฮอส)':''):''}${t?' เดินมาช่องนี้ได้':''}">${piece}${t?'<b class="ck-dot"></b>':''}</button>`;}
 const opp=ids.find(id=>id!==me),hint=!g?(r.players.length<2?'หมากฮอสเล่น 2 คน • ส่งรหัสห้องให้เพื่อน หรือเพิ่มบอทมาเป็นคู่แข่ง':'พร้อมแล้ว เจ้าของห้องกดเริ่มเกมได้เลย'):g.done?'':!myTurn?`รอ ${ckName(r,g.ids[g.turn])} เดิน`:g.chain!==null?'กินต่อได้อีก! ต้องกินต่อด้วยหมากตัวเดิม':must?'มีหมากให้กิน ต้องกิน • แตะหมากที่เรืองแสงแล้วเลือกช่อง':ckSel===null?'ตาคุณ • แตะหมากที่เรืองแสงเพื่อเลือก':'เลือกช่องที่มีจุดเพื่อเดิน';
 const result=g?.done?`<div class="ck-result"><span>${g.winners.length?'🏆':'🤝'}</span><h2>${g.winners.length?`${ckName(r,g.winners[0])}ชนะ!`:'เสมอกัน'}</h2><p>${esc(g.message)}</p></div>`:'';
 app.innerHTML=`<div class="row"><div><p>หมากฮอสไทย • รหัสชวนเพื่อน <strong>${r.id}</strong></p><h2>${esc(r.name)}</h2></div><button class="secondary" data-do="leave">ออกจากห้อง</button></div>
 <details><summary>กติกาของโต๊ะนี้</summary>${rules.checkers}</details>
 <div class="ck-table">${ckBar(r,g,opp,1-side,false)}<div class="ck-frame"><div class="ck-board ${myTurn?'mine':''}">${cells}</div>${result}</div>${ckBar(r,g,me,side,true)}<p class="ck-hint ${myTurn?'mine':''}">${hint}</p>
 ${(!g||g.done)&&r.host===me?`<button type="button" class="ck-start" data-do="start" ${r.players.length<2?'disabled':''}>${g?'เล่นรอบใหม่':'เริ่มเกม'}</button>`:''}</div>${botControls(r)}`;
 app.querySelectorAll('.ck-move').forEach(el=>{el.style.setProperty('--dx',el.dataset.dx);el.style.setProperty('--dy',el.dataset.dy);});
 if(!g){ckView={deal:null,seq:null,turn:null,done:false};ckSel=null;return;}
 if(g.done&&!ckView.done){if(!fresh)unoConfetti(g.winners.includes(me));}
 else if(moved&&l.crowned)unoBanner(`${ckName(r,l.by)} ได้ฮอส! ♛`,'uno');
 else if(myTurn&&(fresh||ckView.turn!==g.turn))unoBanner(must?'ตาคุณ • ต้องกิน!':'ตาคุณแล้ว!','mine');
 ckView={deal:g.deal,seq:g.seq,turn:g.turn,done:g.done};}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-ck]');if(!b)return;const r=data.rooms.find(r=>r.players.some(p=>p.id===user.id)),g=r?.state;
 if(!g||r.game!=='checkers'||g.done||g.ids[g.turn]!==user.id)return;const i=Number(b.dataset.ck),side=g.ids.indexOf(user.id),legal=globalThis.CheckersRules.moves(g.board,side,g.chain);
 const m=legal.find(x=>x.from===ckSel&&x.to===i);
 if(m){ckSel=null;try{await api('action',{type:'move',from:m.from,to:m.to});await refresh(true);}catch(err){toast(err.message);}return;}
 if(legal.some(x=>x.from===i)){ckSel=i;return renderCheckers(r);}
 if(g.board[i]?.p===side)toast(legal[0]?.cap!==null?'มีหมากให้กิน ต้องเดินหมากที่กินได้ก่อน':'หมากตัวนี้เดินไม่ได้');});
