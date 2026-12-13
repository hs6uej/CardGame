// สัตว์เลี้ยง: the virtual-pet page. The server owns the simulation; this file draws the pet and sends care actions.
let petData=null,petSay=null,petPicking=false,petRequest=0,petSig='',petFx='',petHurtKey='';
// Countdown seconds tick on every poll; they are left out of the change signature and patched into the page instead.
const petSign=a=>JSON.stringify(a,(k,v)=>k==='left'?undefined:v);
const PET_COLORS={leaf:['#8fd46a','#4f9a3a','#dcf6c8'],ember:['#ff8a4c','#d9502a','#ffdcae'],drop:['#6cc0f5','#2f86c9','#d9f1ff'],puff:['#efeaff','#b3a2e8','#ffffff']};
const PET_SCALE={baby:.68,kid:.8,teen:.9,adult:1};
const PET_HANDS={rock:'✊',scissors:'✌️',paper:'✋'};
const PET_STATS={str:['⚔️','โจมตี'],def:['🛡️','ป้องกัน'],spd:['💨','ความเร็ว']};
const INK='#2d2a3e';
function petFace(mood){
 const eye=x=>mood==='happy'?`<path d="M${x-5} 70 Q${x} 62 ${x+5} 70" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`
  :mood==='sleep'?`<path d="M${x-5} 68 Q${x} 73 ${x+5} 68" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`
  :mood==='faint'?`<path d="M${x-4} 64 l8 8 m0 -8 l-8 8" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`
  :mood==='sick'?`<path d="M${x<60?x-4:x+4} 64 L${x<60?x+4:x-4} 68 L${x<60?x-4:x+4} 72" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`
  :`<circle cx="${x}" cy="68" r="4.6" fill="${INK}"/><circle cx="${x+1.5}" cy="66.4" r="1.6" fill="#fff"/>${mood==='sad'?`<path d="M${x-6} ${x<60?59:62} L${x+6} ${x<60?62:59}" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>`:''}`;
 const mouth=mood==='happy'?`<path d="M53 76 Q60 87 67 76Z" fill="#c2395a" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`
  :mood==='sad'?`<path d="M55 82 Q60 77 65 82" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>`
  :mood==='sick'?`<path d="M53 80 q3.5 -4 7 0 t7 0" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>`
  :mood==='sleep'||mood==='faint'?`<circle cx="60" cy="80" r="2.6" fill="${INK}"/>`
  :`<path d="M55 78 Q60 83 65 78" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>`;
 return `${eye(49)}${eye(71)}${mouth}<circle cx="40" cy="77" r="4.5" fill="${mood==='sick'?'#9fd38a':'#ff8fa8'}" opacity=".55"/><circle cx="80" cy="77" r="4.5" fill="${mood==='sick'?'#9fd38a':'#ff8fa8'}" opacity=".55"/>`;}
function petBody(species,stage){
 const [c,d,belly]=PET_COLORS[species],o=`stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"`;
 const grown=stage!=='baby',big=stage==='teen'||stage==='adult',adult=stage==='adult';
 const feet=grown?`<ellipse cx="46" cy="101" rx="10" ry="5.5" fill="${d}" ${o}/><ellipse cx="74" cy="101" rx="10" ry="5.5" fill="${d}" ${o}/>`:'';
 const arms=big?`<ellipse cx="27" cy="78" rx="6" ry="10" fill="${c}" ${o} transform="rotate(24 27 78)"/><ellipse cx="93" cy="78" rx="6" ry="10" fill="${c}" ${o} transform="rotate(-24 93 78)"/>`:'';
 const star=adult?`<path d="M60 87 l2.4 4.9 5.4.8 -3.9 3.8 .9 5.4 -4.8 -2.6 -4.8 2.6 .9 -5.4 -3.9 -3.8 5.4 -.8z" fill="#ffd336" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>`:'';
 const tummy=`<ellipse cx="60" cy="86" rx="17" ry="12" fill="${belly}" opacity=".85"/>`;
 let shape,top;
 if(species==='leaf'){shape=`<ellipse cx="60" cy="72" rx="31" ry="30" fill="${c}" ${o}/>`;
  top=`<path d="M60 44 C54 24 36 22 30 27 C34 41 48 47 60 44Z" fill="#5fb548" ${o}/><path d="M60 44 C66 24 84 22 90 27 C86 41 72 47 60 44Z" fill="#7ccf5c" ${o}/>${adult?`<circle cx="60" cy="36" r="6" fill="#ff8fb3" ${o}/><circle cx="60" cy="36" r="2" fill="#ffd336"/>`:''}`;}
 else if(species==='ember'){shape=`<ellipse cx="60" cy="74" rx="30" ry="28" fill="${c}" ${o}/>`;
  top=`<path d="M60 ${adult?8:16} C70 28 80 36 72 50 L48 50 C40 38 54 32 60 ${adult?8:16}Z" fill="#ffc93c" ${o}/><path d="M60 30 C65 38 68 42 65 49 L55 49 C52 43 57 39 60 30Z" fill="#fff3b0"/>`;}
 else if(species==='drop'){shape=`<path d="M60 20 C70 42 92 56 92 76 A32 27 0 0 1 28 76 C28 56 50 42 60 20Z" fill="${c}" ${o}/><path d="M44 52 Q40 60 40 66" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".7"/>`;
  top=adult?`<path d="M30 60 L18 48 L26 70Z" fill="${d}" ${o}/><path d="M90 60 L102 48 L94 70Z" fill="${d}" ${o}/>`:'';}
 else{shape=`<circle cx="38" cy="56" r="15" fill="${c}" ${o}/><circle cx="82" cy="56" r="15" fill="${c}" ${o}/><circle cx="60" cy="46" r="18" fill="${c}" ${o}/><ellipse cx="60" cy="76" rx="32" ry="26" fill="${c}" ${o}/><circle cx="38" cy="58" r="12" fill="${c}"/><circle cx="82" cy="58" r="12" fill="${c}"/><circle cx="60" cy="50" r="15" fill="${c}"/>`;
  top=adult?`<path d="M26 74 C8 66 8 84 22 86Z" fill="${d}" ${o}/><path d="M94 74 C112 66 112 84 98 86Z" fill="${d}" ${o}/>`:'';}
 return `${species==='drop'||species==='puff'?top:''}${feet}${arms}${species==='leaf'||species==='ember'?top:''}${shape}${tummy}${star}`;}
function petSvg(species,stage,mood,cls=''){
 const s=PET_SCALE[stage]||1;
 return `<svg class="pet-svg ${cls}" viewBox="0 0 120 112" role="img" aria-label="สัตว์เลี้ยง"><ellipse cx="60" cy="105" rx="${Math.round(30*s)}" ry="4.5" fill="#000" opacity=".12"/><g class="pet-g" transform="translate(60 104) scale(${s}) translate(-60 -104)">${petBody(species,stage)}${petFace(mood)}</g></svg>`;}
function petEgg(species,left=3){
 const [c,d]=PET_COLORS[species],o=`stroke="${INK}" stroke-width="2.5"`;
 const cracks=['<path d="M38 60 l8 6 l6 -8 l7 7" />','<path d="M82 74 l-9 -4 l-5 8 l-8 -5" />','<path d="M52 38 l6 8 l8 -4 l4 8" />'].slice(0,3-left).join('');
 return `<svg class="pet-svg pet-egg" viewBox="0 0 120 112" role="img" aria-label="ไข่"><ellipse cx="60" cy="105" rx="26" ry="4.5" fill="#000" opacity=".12"/><g class="pet-g"><path d="M60 22 C82 22 92 56 92 72 A32 32 0 0 1 28 72 C28 56 38 22 60 22Z" fill="#fffaf0" ${o}/><circle cx="46" cy="78" r="7" fill="${c}"/><circle cx="74" cy="56" r="6" fill="${c}"/><circle cx="68" cy="88" r="5" fill="${d}"/><circle cx="50" cy="48" r="4" fill="${d}"/><g fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${cracks}</g></g></svg>`;}
function petBanner(){return `<section class="pet-banner"><div class="pet-banner-art" aria-hidden="true">${Object.keys(PET_COLORS).map((s,i)=>petSvg(s,['kid','teen','adult','kid'][i],['happy','ok','happy','ok'][i])).join('')}</div><div class="pet-banner-copy"><span class="tile-new">ใหม่</span><h2>สัตว์เลี้ยงของคุณ</h2><p>รับไข่มาฟัก ป้อนข้าว พาเล่น เก็บอึ แล้วฝึกให้แกร่ง<br>เลี้ยงให้โตไว้ เดี๋ยวจะได้พาลงสนามประลองกับเพื่อน</p><button data-page="pet">${user.role==='guest'?'ดูสัตว์เลี้ยง':'ไปหาสัตว์เลี้ยง'}</button></div></section>`;}
function petMood(p){
 if(p.fainted)return `${p.name}สลบไปแล้ว… รีบพาไปหาหมอ`;if(p.asleep)return 'Zzz… กำลังหลับปุ๋ย';if(p.sick)return 'ไม่สบายเลย… ขอยาหน่อย';
 if(p.hunger<25)return 'หิวแล้วววว';if(p.poops)return 'เหม็นจัง ช่วยเก็บอึหน่อย';if(p.clean<25)return 'ตัวเหนียวไปหมด อยากอาบน้ำ';
 if(p.energy<20)return 'ง่วงจัง… ขอนอนได้ไหม';if(p.happy<25)return 'เหงาจัง มาเล่นกันหน่อย';return p.mood==='happy'?'วันนี้อารมณ์ดีสุด ๆ!':'สบายดี~';}
function petEventText(ev,p){
 const up=ev.evolved?` ✨ ${p.name}โตเป็น${p.stageName}แล้ว!`:ev.levelUp?` ⬆️ เลเวล ${ev.levelUp}!`:'';
 const t={tap:'กึก กึก… ไข่เริ่มร้าวแล้ว',hatch:`ฟักแล้ว! สวัสดี ${p?.name||''} 🎉`,revive:'ฟื้นแล้ว… ขอบคุณที่ไม่ทิ้งกัน',sleep:'ราตรีสวัสดิ์…',wake:'ตื่นแล้ว! ยืดดด',clean:'สะอาดเอี่ยม หอมฟุ้ง ✨',heal:'ยาขมจัง แต่ดีขึ้นแล้ว',
  feed:ev.food==='snack'?'ขนมอร่อยยย 🍡':'อิ่มจัง ขอบคุณนะ 🍚',train:ev.up?`ฝึกสำเร็จ! ${PET_STATS[ev.stat]?.[1]} +1`:'ฝึกแล้ว แต่ค่านี้ตันแล้ว ต้องเลเวลเพิ่มก่อน',
  play:ev.kind==='play'?`คุณ ${PET_HANDS[ev.you]} • ${p.name} ${PET_HANDS[ev.pet]} — ${ev.result==='win'?'คุณชนะ! เก่งจัง':ev.result==='draw'?'เสมอ! เอาใหม่ ๆ':'เย้ ชนะแล้ว!'}`:''}[ev.kind]||'';
 return t+up;}
const petBar=(label,icon,v,cls)=>`<div class="pet-stat"><span>${icon} ${label}</span><progress class="pet-bar ${cls} ${v<25?'low':''}" max="100" value="${Math.round(v)}"></progress><b>${Math.round(v)}</b></div>`;
function petAdoptView(a){
 app.innerHTML=`<div class="pet-adopt"><h1>รับไข่มาเลี้ยง</h1><p>เลือกสายพันธุ์ ตั้งชื่อ แล้วช่วยกันเคาะไข่ให้ฟัก • สัตว์เลี้ยงจะหิว ง่วง และเลอะเทอะตามเวลาจริง แวะมาดูแลบ่อย ๆ นะ</p><form id="pet-adopt" class="panel"><div class="pet-choices">${a.species.map((s,i)=>`<label class="pet-choice"><input type="radio" name="species" value="${s.id}" ${i?'':'checked'}>${petSvg(s.id,'kid','happy')}<strong>${esc(s.name)}</strong><span class="pet-el el-${s.id}">ธาตุ${esc(s.element)}</span><small>${esc(s.desc)}</small><small>⚔️ ${s.base.str} • 🛡️ ${s.base.def} • 💨 ${s.base.spd}</small></label>`).join('')}</div><label>ชื่อสัตว์เลี้ยง<input name="name" required maxlength="16" placeholder="เช่น เจ้าก้อน"></label><button>รับไข่ใบนี้</button></form>${petTop(a.top)}</div>`;}
const petTop=top=>top?.length?`<section class="panel pet-top"><h2>สัตว์เลี้ยงตัวท็อป</h2>${top.map((t,i)=>`<div class="pet-top-row"><b>${i+1}</b>${petSvg(t.species,t.stage,'ok')}<div><strong>${esc(t.name)}</strong><small>ของ ${esc(t.owner)} • Lv ${t.level}</small></div><span>พลัง ${t.power}</span></div>`).join('')}</section>`:'';
function petView(a){
 const p=a.pet;if(!p)return petAdoptView(a);if(a.battle)return petBattleView(a);
 const say=petSay||petMood(p),busy=p.asleep||p.fainted;
 if(p.egg){app.innerHTML=`<div class="pet-page"><section class="pet-stage"><div class="pet-bubble">${esc(petSay||'เคาะเบา ๆ ให้ไข่ฟัก')}</div><div class="pet-sprite ${petFx}">${petEgg(p.species,p.egg)}</div></section><section class="panel pet-info"><h2>ไข่ของ ${esc(p.name)}</h2><p>${esc(p.speciesName)} • ธาตุ${esc(p.element)} • เคาะอีก ${p.egg} ครั้ง</p><div class="pet-actions"><button data-pet="tap">🥚 เคาะไข่</button><button class="secondary" data-pet="release">เปลี่ยนไข่</button></div></section></div>`;return;}
 const xp=p.xp-p.xpFloor,need=p.xpNext-p.xpFloor;
 app.innerHTML=`<div class="pet-page">${petInvite(a)}
 <section class="pet-stage mood-${p.mood} ${p.asleep?'night':''}"><span class="pet-sun" aria-hidden="true">${p.asleep?'🌙':'☀️'}</span><div class="pet-bubble" role="status">${esc(say)}</div>
  <div class="pet-sprite ${petFx}">${petSvg(p.species,p.stage,p.mood)}${p.asleep?'<span class="pet-zzz" aria-hidden="true">Z<i>z</i><i>z</i></span>':''}</div>
  <div class="pet-poops" aria-label="อึ ${p.poops} กอง">${'<i>💩</i>'.repeat(p.poops)}</div></section>
 <section class="panel pet-info"><div class="row"><div><h2>${esc(p.name)} <span class="pet-el el-${p.species}">ธาตุ${esc(p.element)}</span></h2><p class="small">${esc(p.speciesName)} • ${esc(p.stageName)} • อายุ ${p.ageHours<24?p.ageHours+' ชม.':Math.floor(p.ageHours/24)+' วัน'}</p></div><div class="pet-level"><b>Lv ${p.level}</b><progress class="pet-bar b-xp" max="${need}" value="${xp}"></progress><small>${xp}/${need} XP${p.nextStage?` • ${esc(p.nextStage.name)}ที่ Lv ${p.nextStage.level}`:''}</small></div></div>
  ${petBar('ความอิ่ม','🍚',p.hunger,'b-hunger')}${petBar('ความสุข','💗',p.happy,'b-happy')}${petBar('พลังงาน','⚡',p.energy,'b-energy')}${petBar('ความสะอาด','🫧',p.clean,'b-clean')}${petBar('สุขภาพ','❤️‍🩹',p.health,'b-health')}
  ${p.fainted?`<div class="pet-actions"><button data-pet="revive">🚑 พาไปหาหมอ</button></div>`
  :petPicking?`<p class="pet-hint">เป่ายิ้งฉุบ! เลือกเลย</p><div class="pet-actions pet-rps">${Object.entries(PET_HANDS).map(([k,v])=>`<button data-pet="play" data-pick="${k}" aria-label="${k}">${v}</button>`).join('')}<button class="secondary" data-pet="cancel-play">ยกเลิก</button></div>`
  :`<div class="pet-actions"><button data-pet="feed" data-food="meal" ${busy?'disabled':''}>🍚 ป้อนข้าว</button><button data-pet="feed" data-food="snack" ${busy?'disabled':''}>🍡 ขนม</button><button data-pet="pick" ${busy||p.sick?'disabled':''}>✊ เล่นด้วย</button><button data-pet="clean">🧼 เก็บอึ / อาบน้ำ</button><button data-pet="sleep">${p.asleep?'☀️ ปลุก':'🌙 เข้านอน'}</button>${p.sick?'<button class="danger" data-pet="heal">💊 ให้ยา</button>':''}</div>`}
 </section>
 <section class="panel pet-battle"><div class="row"><h2>ฝึกฝนเตรียมประลอง</h2><span class="pet-power">พลังรวม ${p.power}</span></div><p class="small">ฝึก 1 ครั้งใช้พลังงาน 20 และความอิ่ม 10 • ค่าพลังแต่ละด้านสูงสุด ${p.cap} ที่เลเวลนี้</p>
  <div class="pet-train">${Object.entries(PET_STATS).map(([k,[icon,label]])=>`<div class="pet-train-row"><span>${icon} ${label}</span><progress class="pet-bar b-${k}" max="${p.cap}" value="${Math.min(p[k],p.cap)}"></progress><b>${p[k]}</b><button class="secondary" data-pet="train" data-stat="${k}" ${busy||p.sick||p.energy<20?'disabled':''}>ฝึก</button></div>`).join('')}<div class="pet-train-row"><span>❤️ พลังชีวิต</span><span class="pet-hp">${p.maxHp} HP</span></div></div>
  ${petArena(a,busy)}</section>
 ${petTop(a.top)}<p class="pet-release"><button class="secondary" data-pet="release">ปล่อยกลับธรรมชาติ</button></p></div>`;}
function petInvite(a){const v=a.invite;if(!v)return '';
 return `<section class="pet-invite ${v.incoming?'incoming':''}" role="status">${petSvg(v.species,v.stage,'happy')}<div><strong>${v.incoming?`${esc(v.owner)} ชวนสู้สด!`:`ส่งคำชวนถึง ${esc(v.owner)} แล้ว`}</strong><small>${esc(v.name)} • Lv ${v.level} • พลัง ${v.power} • ${v.incoming?'ตอบรับภายใน':'รอตอบรับอีก'} <span class="pet-left">${v.left}</span> วิ</small></div>${v.incoming?'<button data-pet="duel-accept">⚔️ รับคำท้า</button><button class="secondary" data-pet="duel-decline">ไม่ตอนนี้</button>':'<button class="secondary" data-pet="duel-decline">ยกเลิก</button>'}</section>`;}
function petArena(a,busy){
 const p=a.pet,cost=a.battleEnergy||15,off=busy||a.invite||p.sick||p.energy<cost||p.hunger<15?'disabled':'';
 const row=(svg,name,sub,power,target,live)=>`<div class="pet-rival">${svg}<div><strong>${name}</strong><small>${sub}</small></div><span>${power}</span><span class="pet-rival-btns">${live!==undefined?`<button data-pet="duel-invite" data-target="${target}" ${off||(live?'':'disabled')}>${live?'🔴 สู้สด':'ไม่ว่าง'}</button>`:''}<button class="secondary" data-pet="battle" data-target="${target}" ${off}>${live!==undefined?'สู้กับบอท':'ท้าสู้'}</button></span></div>`;
 return `<div class="pet-arena"><div class="row"><strong>⚔️ สนามประลอง</strong><span class="pet-record">ชนะ ${p.wins} • แพ้ ${p.losses}</span></div><small>เข้าสู้ครั้งละพลังงาน ${cost} • ชนะได้ XP เยอะ แพ้ก็ยังได้นิดหน่อย • <b>สู้สด</b> ชวนเพื่อนที่ออนไลน์มาเลือกท่าพร้อมกัน • <b>สู้กับบอท</b> ระบบเล่นแทนเจ้าของ ไม่ต้องออนไลน์</small>
  ${(a.rivals||[]).map(r=>row(petSvg(r.species,r.stage,'ok'),esc(r.name),`ของ ${esc(r.owner)} • Lv ${r.level}`,`พลัง ${r.power}`,esc(r.id),!r.busy)).join('')}
  ${row('<span class="pet-wild" aria-hidden="true">🌿</span>','สัตว์ป่า',(a.rivals||[]).length?'สุ่มสายพันธุ์ เลเวลใกล้เคียงคุณ':'ยังไม่มีสัตว์ของเพื่อน ซ้อมกับตัวป่าไปก่อน','พลัง ?','wild')}</div>`;}
const PET_BEATS={ember:'leaf',leaf:'puff',puff:'drop',drop:'ember'};
const PET_MOVES={attack:'โจมตี',special:'ปล่อยท่าไม้ตาย',guard:'ตั้งรับสะสมพลัง'};
function petLogLine(l,b){
 const who=esc(b[l.side].name);if(l.move==='guard')return `🛡️ ${who}ตั้งรับ สะสมพลัง`;
 if(l.miss)return `💨 ${who}${PET_MOVES[l.move]} แต่พลาด!`;
 return `${l.move==='special'?'💥':'⚔️'} ${who}${PET_MOVES[l.move]} <b>-${l.dmg}</b>${l.elem>1?' ได้ผลดีมาก!':l.elem<1?' ไม่ค่อยได้ผล…':''}${l.blocked?' (โดนกันไว้ครึ่งหนึ่ง)':''}`;}
function petBattleView(a){
 const b=a.battle,p=a.pet,last=b.log.filter(l=>l.round===b.round),key=`${b.round}:${b.log.length}`,fresh=key!==petHurtKey,hurt=side=>fresh&&last.some(l=>l.side!==side&&l.dmg)?'fx-hurt':'';petHurtKey=key;
 const live=b.live&&!b.done,waiting=live&&b.myPick,lock=waiting?'disabled':'';
 const edge=PET_BEATS[b.me.species]===b.foe.species?'<span class="duel-edge good">ธาตุได้เปรียบ</span>':PET_BEATS[b.foe.species]===b.me.species?'<span class="duel-edge bad">ธาตุเสียเปรียบ</span>':'';
 const side=(f,k)=>`<div class="duel-side duel-${k}"><div class="duel-card"><strong>${esc(f.name)} <small>Lv ${f.level}</small></strong><small>${k==='me'?'สัตว์เลี้ยงของคุณ':f.owner?`ของ ${esc(f.owner)}`:'สัตว์ป่า'}${live?` • ${(k==='me'?b.myPick:b.foePicked)?'✅ เลือกแล้ว':'🤔 กำลังคิด'}`:''}</small><progress class="pet-bar b-hp ${f.hp<f.maxHp*.3?'low':''}" max="${f.maxHp}" value="${f.hp}"></progress><div class="duel-meta"><span>${f.hp}/${f.maxHp} HP</span><span class="duel-charge" aria-label="พลัง ${f.charge} จาก 3">${'<i class="on"></i>'.repeat(f.charge)}${'<i></i>'.repeat(3-f.charge)}</span></div></div><div class="pet-sprite ${hurt(k)}">${petSvg(f.species,f.stage,f.hp<=0?'faint':b.done&&b.result!=='flee'?'happy':f.hp<f.maxHp*.3?'sad':'ok')}</div></div>`;
 const r=b.reward||{},result=b.result==='win'?`🏆 ${b.foeFled?'อีกฝ่ายยอมแพ้ — ':''}ชนะแล้ว! ${esc(b.me.name)}ได้ ${r.xp} XP`:b.result==='lose'?`😵 แพ้… แต่ยังได้ ${r.xp} XP จากประสบการณ์`:'🏳️ ถอยออกมาก่อน นับเป็นแพ้ 1 ครั้ง';
 app.innerHTML=`<div class="pet-page"><section class="pet-duel ${b.done?'done':''}"><span class="duel-round">${b.live?'🔴 สู้สด • ':''}${b.round?`ยกที่ ${b.round}`:'เริ่มประลอง!'}${live?` • เหลือ <span class="pet-left">${b.left}</span> วิ`:''}</span>${side(b.me,'me')}<b class="duel-vs" aria-hidden="true">VS</b>${side(b.foe,'foe')}</section>
 <section class="panel pet-battle"><div class="row"><h2>${b.done?'ผลการประลอง':waiting?`เลือก “${PET_MOVES[b.myPick]}” แล้ว • รออีกฝ่าย…`:'เลือกท่า'}</h2>${edge}</div>
 ${b.done?`<p class="duel-result">${result}</p><div class="pet-actions"><button data-pet="battle-end">กลับไปหา ${esc(p.name)}</button></div>`
 :`<div class="pet-actions"><button data-pet="move" data-move="attack" ${lock}>⚔️ โจมตี</button><button data-pet="move" data-move="special" ${b.me.charge<3?'disabled':lock}>💥 ท่าไม้ตาย${b.me.charge<3?` (${b.me.charge}/3)`:''}</button><button data-pet="move" data-move="guard" ${lock}>🛡️ ตั้งรับ</button><button class="secondary" data-pet="flee">🏳️ ${b.live?'ยอมแพ้':'ถอย'}</button></div><p class="small">${b.live?'สองฝ่ายเลือกท่าพร้อมกัน ไม่เห็นท่าของกัน • หมดเวลาแล้วยังไม่เลือก ระบบจะโจมตีให้ • ':''}ตัวที่เร็วกว่าได้ออกก่อน • ตั้งรับลดดาเมจครึ่งหนึ่งและได้พลัง +2 • พลังครบ 3 ใช้ท่าไม้ตาย (แรง ×1.6 และคิดธาตุ: ไฟ › พืช › ลม › น้ำ › ไฟ)</p>`}
 <div class="duel-log" role="log">${[...b.log].reverse().slice(0,8).map(l=>`<p class="${l.round===b.round?'now':''}"><i>ยก ${l.round}</i> ${petLogLine(l,b)}</p>`).join('')||'<p>ยังไม่มีใครขยับ… เลือกท่าได้เลย</p>'}</div></section></div>`;}
async function showPet(quiet=false){
 const request=++petRequest;
 try{const a=await api('pet');if(page!=='pet'||request!==petRequest)return;const sig=petSign(a);if(quiet&&sig===petSig){petData=a;const left=a.battle?.left??a.invite?.left;document.querySelectorAll('.pet-left').forEach(el=>el.textContent=left??'');return;}petSig=sig;petData=a;if(quiet)petFx='';petView(a);}
 catch(e){if(page!=='pet')return;if(user?.role==='guest')app.innerHTML=`<div class="pet-adopt"><h1>สัตว์เลี้ยง</h1><section class="panel"><div class="pet-banner-art">${Object.keys(PET_COLORS).map(s=>petSvg(s,'kid','happy')).join('')}</div><p>สัตว์เลี้ยงต้องมีบ้านถาวร — สมัครสมาชิก (ฟรี) แล้วรับไข่ใบแรกได้เลย</p><button data-do="logout">เข้าสู่ระบบ / สมัครสมาชิก</button></section></div>`;else if(!quiet)toast(e.message);}}
async function petDo(body){
 const a=await api('pet',body);petRequest++;petData=a;petSig=petSign(a);const ev=a.event||{};
 petSay=a.pet?petEventText(ev,a.pet):null;petFx=ev.kind==='tap'?'fx-shake':ev.kind==='hatch'||ev.evolved?'fx-pop':['feed','play','train','clean'].includes(ev.kind)?'fx-hop':'';
 if(ev.evolved)toast(`✨ ${a.pet.name}โตเป็น${a.pet.stageName}แล้ว!`);else if(ev.levelUp)toast(`⬆️ ${a.pet.name}ขึ้นเลเวล ${ev.levelUp}`);
 if(page==='pet')petView(a);const said=petSay;if(said)setTimeout(()=>{if(petSay===said){petSay=null;petFx='';if(page==='pet'&&petData)petView(petData);}},4500);}
document.addEventListener('submit',async e=>{const f=e.target;if(f.getAttribute('id')!=='pet-adopt')return;e.preventDefault();e.stopImmediatePropagation();const b=Object.fromEntries(new FormData(f)),button=f.querySelector('button');button.disabled=true;try{await petDo({action:'adopt',...b});}catch(error){toast(error.message);button.disabled=false;}},true);
document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b||!b.dataset.pet)return;e.stopImmediatePropagation();const act=b.dataset.pet;
 try{if(act==='pick'||act==='cancel-play'){petPicking=act==='pick';petView(petData);return;}
  if(act==='release'&&!confirm(petData?.pet?.egg?'คืนไข่ใบนี้แล้วเลือกใหม่?':`ปล่อย ${petData?.pet?.name} กลับธรรมชาติ? เลเวลและค่าพลังทั้งหมดจะหายไป`))return;
  if(act==='flee'&&!confirm(petData?.battle?.live?'ยอมแพ้การสู้สด? จะนับเป็นแพ้ 1 ครั้งและไม่ได้ XP':'ถอยจากการประลอง? จะนับเป็นแพ้ 1 ครั้ง'))return;
  b.disabled=true;petPicking=false;await petDo({action:act,food:b.dataset.food,pick:b.dataset.pick,stat:b.dataset.stat,target:b.dataset.target,move:b.dataset.move});}
 catch(error){toast(error.message);b.disabled=false;}},true);
// Live duels and open invites poll fast; otherwise a slow poll keeps the pet's needs (and incoming invites) fresh.
let petPollAt=0;
setInterval(()=>{if(typeof page==='undefined'||page!=='pet'||!user||document.hidden||!petData?.pet)return;const fast=(petData.battle?.live&&!petData.battle.done)||petData.invite,now=Date.now();if(!fast&&(petSay||now-petPollAt<6000))return;petPollAt=now;showPet(true);},1200);
