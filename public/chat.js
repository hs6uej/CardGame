// Room chat drawer and the idle-room countdown, shared by every game. They live outside #app, so game re-renders never touch them.
const CHAT_QUICK=['รอแป๊บ 🙏','ตาใคร? 👀','555 😂','GG 🎉'];
let chatBox=null,chatState={room:null,seen:0,open:false,last:0},idleTimer=null,idleBase=null;
function chatMount(){if(chatBox)return;chatBox=document.createElement('div');chatBox.id='chat';chatBox.className='chat hidden';
 chatBox.innerHTML=`<div id="idle-bar" class="idle-bar" hidden role="status"></div><button type="button" class="chat-fab" data-chat="toggle" aria-label="เปิดแชทห้อง">💬<b class="chat-badge" hidden>0</b></button>
 <section class="chat-drawer" hidden aria-label="แชทห้อง"><header><strong>💬 แชทห้อง</strong><span class="chat-title"></span><button type="button" class="chat-close" data-chat="close" aria-label="ปิดแชท">×</button></header><div class="chat-list" role="log" aria-live="polite"></div><div class="chat-quick">${CHAT_QUICK.map(t=>`<button type="button" data-chat-quick="${esc(t)}">${esc(t)}</button>`).join('')}</div><div class="chat-form"><input id="chat-input" maxlength="300" placeholder="พิมพ์ข้อความถึงเพื่อนในห้อง…" autocomplete="off" aria-label="ข้อความ"><button type="button" data-chat="send" aria-label="ส่งข้อความ">➤</button></div></section>`;
 document.body.append(chatBox);}
function chatLine(room,m){if(m.sys)return `<p class="chat-sys">${esc(m.text)}</p>`;const mine=m.by===user.id,p=room.players.find(x=>x.id===m.by),t=new Date(m.at).toLocaleTimeString('th-TH',{hour:'2-digit',minute:'2-digit'});
 return `<div class="chat-msg ${mine?'mine':''}">${mine?'':`<span class="chat-who">${esc(p?.name||m.name||'ผู้เล่น')}</span>`}<span class="chat-bubble">${esc(m.text)}</span><time>${t}</time></div>`;}
// Called after every state poll: shows the drawer only while the player is in a room, keeps the list and unread badge current.
function chatSync(d){chatMount();const room=d&&user?d.rooms.find(r=>r.players.some(p=>p.id===user.id)):null;const drawer=chatBox.querySelector('.chat-drawer'),list=chatBox.querySelector('.chat-list'),badge=chatBox.querySelector('.chat-badge'),fab=chatBox.querySelector('.chat-fab');
 if(!room){chatBox.classList.add('hidden');chatBox.classList.remove('open');drawer.hidden=true;chatState={room:null,seen:0,open:false,last:0};idleStop();return;}
 chatBox.classList.remove('hidden');const msgs=room.chat||[],last=msgs.length?msgs[msgs.length-1].id:0;
 if(chatState.room!==room.id){chatState={room:room.id,seen:last,open:false,last:-1};drawer.hidden=true;chatBox.classList.remove('open');}
 chatBox.querySelector('.chat-title').textContent=room.name;
 if(last!==chatState.last){const atBottom=list.scrollHeight-list.scrollTop-list.clientHeight<48;list.innerHTML=msgs.map(m=>chatLine(room,m)).join('')||'<p class="chat-empty">ยังไม่มีข้อความ ทักทายเพื่อนได้เลย</p>';if(chatState.open||atBottom||chatState.last<0)list.scrollTop=list.scrollHeight;chatState.last=last;}
 if(chatState.open)chatState.seen=last;const unread=msgs.filter(m=>m.id>chatState.seen&&!m.sys&&m.by!==user.id).length;
 badge.hidden=!unread;badge.textContent=unread>9?'9+':String(unread);fab.classList.toggle('ping',unread>0);
 idleSync(room);}
function chatToggle(open){if(!chatBox)return;const drawer=chatBox.querySelector('.chat-drawer');chatState.open=open;drawer.hidden=!open;chatBox.classList.toggle('open',open);
 if(open){const list=chatBox.querySelector('.chat-list');list.scrollTop=list.scrollHeight;chatState.seen=chatState.last;chatBox.querySelector('.chat-badge').hidden=true;chatBox.querySelector('.chat-fab').classList.remove('ping');if(matchMedia('(hover:hover)').matches)setTimeout(()=>chatBox.querySelector('#chat-input')?.focus(),60);}}
async function chatSend(text){text=String(text||'').trim();if(!text)return;try{await api('chat',{text});await refresh(true);}catch(e){toast(e.message);}}
// Idle countdown: the server reports seconds left before an idle room closes; the bar appears for the last minute.
function idleSync(room){const bar=chatBox.querySelector('#idle-bar');if(room.idleLeft===undefined||room.idleLeft>60){bar.hidden=true;idleStop();return;}
 idleBase={left:room.idleLeft,at:performance.now()};bar.hidden=false;idleTick();if(!idleTimer)idleTimer=setInterval(idleTick,1000);}
function idleTick(){const bar=chatBox?.querySelector('#idle-bar');if(!bar||!idleBase)return;const left=Math.max(0,Math.round(idleBase.left-(performance.now()-idleBase.at)/1000));bar.textContent=`⏳ ไม่มีใครเล่นมาสักพัก ห้องจะปิดอัตโนมัติใน ${left} วินาที • เล่นต่อหรือส่งแชทเพื่อยกเลิก`;}
function idleStop(){clearInterval(idleTimer);idleTimer=null;idleBase=null;}
document.addEventListener('click',e=>{const b=e.target.closest('[data-chat],[data-chat-quick]');if(!b)return;
 if(b.dataset.chatQuick!==undefined)return chatSend(b.dataset.chatQuick);
 if(b.dataset.chat==='send'){const input=chatBox.querySelector('#chat-input'),t=input.value;input.value='';return chatSend(t);}
 chatToggle(b.dataset.chat==='toggle'?!chatState.open:false);});
document.addEventListener('keydown',e=>{if(e.target.id==='chat-input'&&e.key==='Enter'){e.preventDefault();const t=e.target.value;e.target.value='';chatSend(t);}
 else if(e.key==='Escape'&&chatState.open&&!document.querySelector('.uno-modal-wrap'))chatToggle(false);});
