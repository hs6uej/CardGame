// งูตกบันได table: a dark neon board drawn in SVG, tokens that hop square by square, then ride the ladder or slide down the snake.
const SN_SNAKE=['#ff4fd8','#ff7a45','#b76bff','#ff4f7b','#ffb02e','#e84fff','#ff5e5e','#c86bff','#ff8a3d'];
let snView={deal:null,seq:null,turn:null,done:false},snTimers=[],snBoardSvg='';
const snName=(r,id)=>id===user.id?'คุณ':esc(r.players.find(p=>p.id===id)?.name||'ผู้เล่น');
function snSvg(){if(snBoardSvg)return snBoardSvg;const {LADDERS,SNAKES,xy}=globalThis.SnakesBoard;let cells='',ladders='',snakes='';
 for(let n=1;n<=100;n++){const [x,y]=xy(n),kind=LADDERS[n]?'up':SNAKES[n]?'down':n===100?'goal':'';
  cells+=`<rect class="sn-cell ${(Math.floor((n-1)/10)+(n-1)%10)%2?'alt':''} ${kind}" x="${x-5}" y="${y-5}" width="10" height="10"/><text class="sn-num ${kind}" x="${x-4.2}" y="${y-2}">${n===100?'★':n}</text>`;}
 for(const [a,b] of Object.entries(LADDERS)){const [x1,y1]=xy(+a),[x2,y2]=xy(b),dx=x2-x1,dy=y2-y1,len=Math.hypot(dx,dy),nx=-dy/len*1.5,ny=dx/len*1.5,rungs=Math.round(len/3.4);let rung='';
  for(let i=1;i<rungs;i++){const t=i/rungs,px=x1+dx*t,py=y1+dy*t;rung+=`<path d="M${px-nx} ${py-ny}L${px+nx} ${py+ny}"/>`;}
  ladders+=`<g class="sn-ladder"><path d="M${x1-nx} ${y1-ny}L${x2-nx} ${y2-ny}M${x1+nx} ${y1+ny}L${x2+nx} ${y2+ny}"/>${rung}</g>`;}
 Object.entries(SNAKES).forEach(([a,b],k)=>{const [x1,y1]=xy(+a),[x2,y2]=xy(b),dx=x2-x1,dy=y2-y1,len=Math.hypot(dx,dy),nx=-dy/len,ny=dx/len,waves=Math.max(2,Math.round(len/11)),col=SN_SNAKE[k%SN_SNAKE.length];let d='';
  for(let i=0;i<=40;i++){const t=i/40,w=Math.sin(t*Math.PI*waves)*2.3*(1-t*.35);d+=`${i?'L':'M'}${(x1+dx*t+nx*w).toFixed(2)} ${(y1+dy*t+ny*w).toFixed(2)}`;}
  const ang=Math.atan2(dy+ny*waves*1.5,dx+nx*waves*1.5)*180/Math.PI;
  snakes+=`<g class="sn-snake" fill="${col}" stroke="${col}"><path class="glow" d="${d}"/><path class="body" d="${d}"/><path class="scale" d="${d}"/><g transform="translate(${x1} ${y1}) rotate(${ang})"><path class="tongue" d="M-1.6 0L-4.2 0M-4.2 0L-5.2 -.8M-4.2 0L-5.2 .8"/><ellipse class="head" rx="2.5" ry="1.9"/><circle class="eye" cx="-.7" cy="-.85" r=".5"/><circle class="eye" cx="-.7" cy=".85" r=".5"/></g></g>`;});
 return snBoardSvg=`<svg class="sn-board" viewBox="0 0 100 100" aria-hidden="true"><defs><filter id="sn-blur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1"/></filter></defs>${cells}${ladders}${snakes}</svg>`;}
// Where a token sits: on its square (nudged when sharing it) or on the start tray under the board.
function snSpot(n,seat,shared){if(!n)return [8+seat*9,104.2];const [x,y]=globalThis.SnakesBoard.xy(n);return shared?[x+(seat%2?2.1:-2.1),y+(seat>1?2.1:-2.1)]:[x,y];}
function snPut(el,n,seat,shared){const [x,y]=snSpot(n,seat,shared);el.style.left=x+'%';el.style.top=y/1.08+'%';}
function snLast(r,g){const l=g.last;if(!l)return 'เริ่มจากนอกกระดาน ทอยเต๋าแล้วเดินไปให้ถึงช่อง 100';
 return `${snName(r,l.by)} ทอยได้ <b>${l.roll}</b> เดินไปช่อง ${l.land}${l.via==='ladder'?` ขึ้นบันไดไป <b>${l.to}</b> 🪜`:l.via==='snake'?` โดนงูกินลงไป <b>${l.to}</b> 🐍`:''}${l.again?' • ได้ 6 ทอยอีกครั้ง':''}`;}
function renderSnakes(r){snTimers.forEach(clearTimeout);snTimers=[];const g=r.state,me=user.id,myTurn=!!g&&!g.done&&g.ids[g.turn]===me,order=g?g.ids:r.players.map(p=>p.id),fresh=g&&snView.deal!==g.deal,moved=g&&!fresh&&g.last&&snView.seq!==g.seq;
 const shared=n=>!!n&&g.ids.filter(id=>g.pos[id]===n).length>1;
 const tokens=g?g.ids.map((id,i)=>{return `<span class="sn-tok sn-c${i} ${id===me?'me':''} ${!g.done&&g.ids[g.turn]===id?'active':''} ${g.done&&g.winners.includes(id)?'win':''}" data-id="${esc(id)}"><b>${i+1}</b></span>`;}).join(''):'';
 const players=order.map((id,i)=>{const p=r.players.find(x=>x.id===id)||{name:'ผู้เล่น'},active=g&&!g.done&&g.ids[g.turn]===id,win=g?.done&&g.winners.includes(id);
  return `<li class="sn-player sn-c${i} ${active?'active':''} ${win?'win':''}"><span class="sn-dot">${i+1}</span>${avatarMarkup(p)}<strong>${esc(p.name)}${id===me?' (คุณ)':''}</strong><em>${!g?(id===r.host?'เจ้าของห้อง':'พร้อมเล่น'):win?'👑 ถึงเส้นชัย':g.pos[id]?`ช่อง ${g.pos[id]}`:'จุดเริ่ม'}</em><i class="sn-bar"><i data-w="${g?g.pos[id]:0}"></i></i></li>`;}).join('');
 const panel=!g?`<p class="sn-msg">${r.players.length<2?'รอเพื่อนเข้าห้องอย่างน้อย 2 คน':'พร้อมแล้ว กดเริ่มเกมได้เลย'}</p>`:
  g.done?`<div class="sn-result"><span>🏁</span><h2>${snName(r,g.winners[0])}${g.winners[0]===me?'ชนะ!':' ชนะ!'}</h2><p>ถึงช่อง 100 ด้วยการทอย ${g.rolls[g.winners[0]]} ครั้ง</p></div>`:
  `<div class="sn-dice"><i class="mn-die sn-die ${moved?'roll':''}" data-v="${g.last?.roll||1}"></i><p class="sn-turn ${myTurn?'mine':''}">${myTurn?'ตาคุณแล้ว!':`ตาของ ${snName(r,g.ids[g.turn])}`}</p></div>${myTurn?'<button type="button" class="sn-roll" data-sn-roll>🎲 ทอยเต๋า</button>':''}<p class="sn-msg">${snLast(r,g)}</p>`;
 app.innerHTML=`<div class="row"><div><p>งูตกบันได • รหัสชวนเพื่อน <strong>${r.id}</strong></p><h2>${esc(r.name)}</h2></div><button class="secondary" data-do="leave">ออกจากห้อง</button></div>
 <details><summary>กติกาของโต๊ะนี้</summary>${rules.snakes}</details>
 <div class="sn-wrap"><div class="sn-stage">${snSvg()}<span class="sn-tray">จุดเริ่ม</span>${tokens}</div><aside class="sn-side"><h3>งูตกบันได</h3><ol class="sn-players">${players}</ol>${panel}${(!g||g.done)&&r.host===me?`<button type="button" class="sn-roll sn-start" data-do="start" ${r.players.length<2?'disabled':''}>${g?'เล่นรอบใหม่':'เริ่มเกม'}</button>`:''}</aside></div>${botControls(r)}`;
 app.querySelectorAll('.sn-bar i').forEach(el=>{el.style.width=el.dataset.w+'%';});
 if(!g){snView={deal:null,seq:null,turn:null,done:false};return;}
 g.ids.forEach((id,i)=>{const tok=app.querySelector(`.sn-tok[data-id="${CSS.escape(id)}"]`);tok.style.transition='none';snPut(tok,g.pos[id],i,shared(g.pos[id]));});app.offsetWidth;app.querySelectorAll('.sn-tok').forEach(t=>{t.style.transition='';});
 const finish=()=>{if(g.done&&!snView.celebrated){snView.celebrated=true;unoConfetti(g.winners.includes(me));}else if(!g.done&&myTurn)unoBanner(g.last?.again&&g.last.by===me?'ได้ 6! ทอยอีกครั้ง':'ตาคุณแล้ว!','mine');};
 const wasDone=snView.done,turnChanged=fresh||snView.turn!==g.turn||snView.seq!==g.seq;
 snView={deal:g.deal,seq:g.seq,turn:g.turn,done:g.done,celebrated:wasDone&&g.done&&!fresh};
 if(moved&&!unoReduced()){const l=g.last,seat=g.ids.indexOf(l.by),tok=app.querySelector(`.sn-tok[data-id="${CSS.escape(l.by)}"]`),later=(f,t)=>snTimers.push(setTimeout(f,t));
  tok.style.transition='none';snPut(tok,l.from,seat,false);tok.offsetWidth;tok.style.transition='';tok.classList.add('moving');let t=750;
  for(const n of globalThis.SnakesBoard.path(l.from,l.roll)){later(()=>{snPut(tok,n,seat,false);tok.animate([{transform:'translate(-50%,-70%) scale(1.25)'},{transform:'translate(-50%,-50%) scale(1)'}],{duration:170});},t);t+=180;}
  if(l.via){later(()=>{tok.classList.add('ride');snPut(tok,l.to,seat,false);unoBanner(l.via==='ladder'?`${snName(r,l.by)} ขึ้นบันได! 🪜`:`${snName(r,l.by)} โดนงูกิน! 🐍`,l.via==='ladder'?'uno':'mine');},t+200);t+=1000;}
  later(()=>{tok.classList.remove('moving','ride');snPut(tok,l.to,seat,shared(l.to));finish();},t+150);}
 else if(turnChanged)finish();}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-sn-roll]');if(!b)return;b.disabled=true;try{await api('action',{type:'roll'});await refresh(true);}catch(err){toast(err.message);b.disabled=false;}});
