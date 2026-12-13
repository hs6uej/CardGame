// สัตว์เลี้ยง: a virtual pet each member raises in real time. Needs drain by the minute (also while offline),
// care earns XP, XP grows the pet through four stages, and training builds the stats the battle arena will use.
import {randomInt} from 'node:crypto';
import {luck} from './luck.js';
export const SPECIES={
 leaf:{name:'ใบตอง',element:'พืช',desc:'ต้นกล้าขี้อ้อน ถึกทน ป้องกันเก่ง',base:{str:4,def:6,spd:3}},
 ember:{name:'ถ่านแดง',element:'ไฟ',desc:'ลูกไฟใจร้อน โจมตีหนัก',base:{str:6,def:3,spd:4}},
 drop:{name:'หยดน้ำ',element:'น้ำ',desc:'หยดน้ำใจเย็น สมดุลทุกด้าน',base:{str:4,def:5,spd:4}},
 puff:{name:'ปุยฝ้าย',element:'ลม',desc:'ก้อนเมฆจอมซน ว่องไวที่สุด',base:{str:3,def:4,spd:6}}};
export const STAGES=[{id:'baby',name:'วัยแบเบาะ',level:1},{id:'kid',name:'วัยเด็ก',level:3},{id:'teen',name:'วัยรุ่น',level:6},{id:'adult',name:'โตเต็มวัย',level:10}];
const MIN=60000,MAX_OFFLINE_MIN=7*24*60,RPS=['rock','paper','scissors'];
const clamp=v=>Math.max(0,Math.min(100,v));
export const levelOf=xp=>1+Math.floor(Math.sqrt(xp/10));
export const xpForLevel=l=>10*(l-1)**2;
export const stageOf=level=>[...STAGES].reverse().find(s=>level>=s.level);
export const statCap=level=>5+level*3;
export const maxHp=(level,def)=>60+level*10+def*3;
export function newPet(species,name,now=Date.now()){
 if(!Object.hasOwn(SPECIES,species))throw Error('เลือกสายพันธุ์ก่อน');
 if(typeof name!=='string'||!name.trim()||name.trim().length>16)throw Error('ชื่อสัตว์เลี้ยงต้องยาว 1–16 ตัว');
 return {species,name:name.trim(),egg:3,born:now,at:now,hunger:70,happy:70,energy:80,clean:100,health:100,poops:0,poopT:0,sickT:0,asleep:false,sick:false,fainted:false,xp:0,mistakes:0,...SPECIES[species].base,wins:0,losses:0};}
// Advances the pet minute by minute up to `now`. Deterministic, so a pet left alone ages the same whenever it is next looked at.
export function tick(p,now=Date.now()){
 let mins=Math.floor((now-p.at)/MIN);if(mins<=0)return p;p.at+=mins*MIN;
 if(p.egg||p.fainted)return p;
 for(mins=Math.min(mins,MAX_OFFLINE_MIN);mins>0&&!p.fainted;mins--){
  if(p.asleep){p.hunger=clamp(p.hunger-1/12);p.energy=clamp(p.energy+1/4);if(p.energy>=100)p.asleep=false;}
  else{p.hunger=clamp(p.hunger-1/6);p.energy=clamp(p.energy-1/9);p.happy=clamp(p.happy-(p.poops||p.hunger<20?1/4:1/8));if(++p.poopT>=150){p.poopT=0;p.poops=Math.min(4,p.poops+1);}if(p.energy<=0)p.asleep=true;}
  p.clean=clamp(p.clean-1/30-p.poops*.15);
  if(p.clean<25||p.hunger<=0){if(++p.sickT>=120)p.sick=true;}else if(p.sickT>0)p.sickT--;
  if(p.hunger<=0||p.sick||p.clean<=0)p.health=clamp(p.health-(p.hunger<=0?1/6:0)-(p.sick?1/8:0)-(p.clean<=0?1/20:0));
  else if(p.hunger>50)p.health=clamp(p.health+1/10);
  if(p.health<=0){p.fainted=true;p.asleep=false;p.mistakes++;}}
 for(const k of['hunger','happy','energy','clean','health'])p[k]=Math.round(p[k]*100)/100;
 return p;}
const gain=(p,xp)=>{const before=levelOf(p.xp);p.xp+=xp;const after=levelOf(p.xp);return after>before?{levelUp:after,...(stageOf(after)!==stageOf(before)?{evolved:stageOf(after).id}:{})}:{};};
// Applies one care action and returns an event describing what happened (for the client to animate/announce).
export function petAct(p,a,now=Date.now(),rand=randomInt,fortune=0){
 tick(p,now);const type=a?.type;
 if(p.egg){if(type!=='tap')throw Error('เคาะไข่ให้ฟักก่อน');if(--p.egg>0)return {kind:'tap',left:p.egg};p.egg=0;p.born=p.at=now;return {kind:'hatch'};}
 if(p.fainted){if(type!=='revive')throw Error(`${p.name}สลบอยู่ พาไปหาหมอก่อน`);Object.assign(p,{fainted:false,sick:false,sickT:0,poops:0,poopT:0,health:50,hunger:50,happy:30,energy:50,clean:100});return {kind:'revive'};}
 if(type==='sleep'){if(p.asleep){p.asleep=false;return {kind:'wake'};}if(p.energy>=90)throw Error(`${p.name}ยังไม่ง่วง`);p.asleep=true;return {kind:'sleep'};}
 if(type==='clean'){if(!p.poops&&p.clean>=90)throw Error('สะอาดอยู่แล้ว');const n=p.poops;p.poops=0;p.clean=100;return {kind:'clean',...gain(p,2+n*2)};}
 if(type==='heal'){if(!p.sick)throw Error(`${p.name}ไม่ได้ป่วย`);p.sick=false;p.sickT=0;p.health=clamp(p.health+20);p.happy=clamp(p.happy-5);return {kind:'heal',...gain(p,5)};}
 if(type==='revive')throw Error(`${p.name}ยังแข็งแรงดี`);
 if(p.asleep)throw Error(`${p.name}หลับอยู่ ปลุกก่อนนะ`);
 if(type==='feed'){const snack=a.food==='snack';if(!snack&&a.food!=='meal')throw Error('เลือกอาหารก่อน');
  if(snack){if(p.hunger>=100)throw Error(`${p.name}อิ่มจนกินไม่ไหวแล้ว`);p.hunger=clamp(p.hunger+8);p.happy=clamp(p.happy+10);p.clean=clamp(p.clean-4);return {kind:'feed',food:'snack',...gain(p,1)};}
  if(p.hunger>=90)throw Error(`${p.name}อิ่มแล้ว`);const hungry=p.hunger<70;p.hunger=clamp(p.hunger+30);p.clean=clamp(p.clean-3);return {kind:'feed',food:'meal',...gain(p,hungry?4:1)};}
 if(p.sick)throw Error(`${p.name}ป่วยอยู่ ให้ยาก่อน`);
 if(type==='play'){if(!RPS.includes(a.pick))throw Error('เลือก ค้อน กรรไกร หรือกระดาษ');if(p.energy<8)throw Error(`${p.name}เหนื่อยเกินไป ให้นอนพักก่อน`);
  // ค่าดวง: a lucky owner's pet throws the losing hand, an unlucky one's the winning hand.
  const fixed=fortune&&Math.random()*100<Math.abs(fortune),pet=fixed?RPS[(RPS.indexOf(a.pick)+(fortune>0?2:1))%3]:RPS[rand(3)],d=(RPS.indexOf(a.pick)-RPS.indexOf(pet)+3)%3,result=d===0?'draw':d===1?'win':'lose';
  p.energy=clamp(p.energy-8);p.hunger=clamp(p.hunger-4);p.happy=clamp(p.happy+(result==='win'?18:result==='draw'?12:9));return {kind:'play',you:a.pick,pet,result,...gain(p,result==='win'?8:5)};}
 if(type==='train'){if(!['str','def','spd'].includes(a.stat))throw Error('เลือกท่าฝึกก่อน');if(p.energy<20)throw Error(`${p.name}เหนื่อยเกินไป ให้นอนพักก่อน`);if(p.hunger<20)throw Error(`${p.name}หิวเกินกว่าจะฝึก`);
  const cap=statCap(levelOf(p.xp)),up=p[a.stat]<cap;p.energy=clamp(p.energy-20);p.hunger=clamp(p.hunger-10);p.happy=clamp(p.happy-4);if(up)p[a.stat]++;return {kind:'train',stat:a.stat,up,...gain(p,12)};}
 throw Error('คำสั่งไม่ถูกต้อง');}
export function petView(p,now=Date.now()){
 tick(p,now);const level=levelOf(p.xp),stage=stageOf(level),next=STAGES[STAGES.indexOf(stage)+1];
 const mood=p.egg?'egg':p.fainted?'faint':p.asleep?'sleep':p.sick?'sick':p.hunger<25||p.happy<25||p.clean<25?'sad':p.happy>=70&&p.hunger>=50?'happy':'ok';
 const {poopT,sickT,at,...rest}=p;
 return {...rest,level,stage:stage.id,stageName:stage.name,nextStage:next?{name:next.name,level:next.level}:null,xpFloor:xpForLevel(level),xpNext:xpForLevel(level+1),cap:statCap(level),mood,
  maxHp:maxHp(level,p.def),power:p.str+p.def+p.spd+level*2,ageHours:Math.floor((now-p.born)/3600000),element:SPECIES[p.species].element,speciesName:SPECIES[p.species].name};}
// สนามประลอง: turn-based fights against another member's pet (played by the server, so the owner need not be online) or a wild one.
// Each round both sides pick attack / guard / special; the faster pet acts first. Special needs 3 charge and uses the element wheel.
export const BEATS={ember:'leaf',leaf:'puff',puff:'drop',drop:'ember'};
const MOVES=['attack','guard','special'];
export function fighter(p,extra={}){const level=levelOf(p.xp),hp=maxHp(level,p.def);return {name:p.name,species:p.species,stage:stageOf(level).id,level,str:p.str,def:p.def,spd:p.spd,hp,maxHp:hp,charge:0,guard:false,...extra};}
export function wildPet(level,rand=Math.random){const ids=Object.keys(SPECIES),species=ids[Math.floor(rand()*ids.length)],l=Math.max(1,level+Math.floor(rand()*3)-1),b=SPECIES[species].base,grow=Math.floor((l-1)*1.2);return {name:SPECIES[species].name+'ป่า',species,xp:xpForLevel(l),str:b.str+grow,def:b.def+grow,spd:b.spd+grow};}
// ค่าดวง of each fighter, kept off the fighter objects because those are sent to the players.
const fortunes=new WeakMap(),fortuneOf=f=>fortunes.get(f)||0;
export function newBattle(mine,theirs,foeExtra={},lucks={}){const b={me:fighter(mine),foe:fighter(theirs,foeExtra),round:0,log:[],done:false,result:null};fortunes.set(b.me,lucks.me||0);fortunes.set(b.foe,lucks.foe||0);return b;}
function strike(a,d,special,rand){
 // net luck (-200..200) of attacker over defender: bends the dodge chance and where in its ±15% range the damage lands.
 const net=fortuneOf(a)-fortuneOf(d),dodge=Math.max(0,Math.min(.25,(d.spd-a.spd)*.02));
 if(rand()<(net?Math.max(0,Math.min(.6,dodge-net*.002)):dodge))return {miss:true};
 const elem=!special?1:BEATS[a.species]===d.species?1.3:BEATS[d.species]===a.species?.8:1;
 const dmg=Math.max(1,Math.round(((8+a.str*1.6+a.level)*(special?1.6:1)*elem*(.85+(net?rand()**(2**(-net/50)):rand())*.3)-d.def*.6)*(d.guard?.5:1)));
 d.hp=Math.max(0,d.hp-dmg);return {dmg,...(elem!==1?{elem}:{}),...(d.guard?{blocked:true}:{})};}
export const foeMove=(b,rand=Math.random)=>b.foe.charge>=3?'special':b.foe.hp<b.foe.maxHp*.3&&rand()<.35?'guard':rand()<.78?'attack':'guard';
const checkMove=(f,move)=>{if(!MOVES.includes(move))throw Error('เลือกท่าก่อน');if(move==='special'&&f.charge<3)throw Error('พลังยังไม่เต็ม ใช้ท่าไม้ตายไม่ได้');};
// Plays one round with both sides' moves already chosen. `coin` breaks a speed tie at random (live duels); otherwise `me` goes first.
export function resolveRound(b,moves,rand=Math.random,coin=false){
 b.round++;b.me.guard=moves.me==='guard';b.foe.guard=moves.foe==='guard';
 const first=b.me.spd===b.foe.spd?(coin&&rand()<.5?'foe':'me'):b.me.spd>b.foe.spd?'me':'foe';
 for(const side of first==='me'?['me','foe']:['foe','me']){const a=b[side],d=b[side==='me'?'foe':'me'],m=moves[side];
  if(m==='guard'){b.log.push({round:b.round,side,move:m});continue;}
  b.log.push({round:b.round,side,move:m,...strike(a,d,m==='special',rand)});if(d.hp<=0)break;}
 for(const side of['me','foe']){const f=b[side],m=moves[side];f.charge=m==='special'?0:Math.min(3,f.charge+(m==='guard'?2:1));}
 if(b.log.length>40)b.log.splice(0,b.log.length-40);
 if(b.me.hp<=0||b.foe.hp<=0){b.done=true;b.result=b.foe.hp<=0?'win':'lose';}
 return b;}
export function battleMove(b,move,rand=Math.random){
 if(b.done)throw Error('การประลองจบแล้ว');checkMove(b.me,move);
 return resolveRound(b,{me:move,foe:foeMove(b,rand)},rand);}
// Books a result on the pet: XP either way (more for a win, none for running away), the win/loss record, mood and appetite.
function reward(p,result,foeLevel){
 const win=result==='win',xp=win?15+foeLevel*3:result==='lose'?5:0;
 if(win)p.wins++;else p.losses++;p.happy=clamp(p.happy+(win?10:-8));p.hunger=clamp(p.hunger-8);
 return {xp,...gain(p,xp)};}
export function battleReward(p,b){return b.reward=reward(p,b.result,b.foe.level);}
// Admin tools: list every member's pet and edit, restore, delete or hand one out. Called from /api/admin (admin-only).
const CARE=['hunger','happy','energy','clean','health'],FLAGS=['sick','asleep','fainted'];
export function adminPetList(db,now=Date.now()){
 return Object.entries(db.pets||{}).map(([id,p])=>{const u=db.users.find(u=>u.id===id);if(!u)return null;tick(p,now);const level=levelOf(p.xp);
  return {id,owner:u.name,username:u.username,name:p.name,species:p.species,egg:p.egg,level,stage:stageOf(level).id,xp:p.xp,str:p.str,def:p.def,spd:p.spd,...Object.fromEntries(CARE.map(k=>[k,Math.round(p[k])])),poops:p.poops,sick:p.sick,asleep:p.asleep,fainted:p.fainted,wins:p.wins,losses:p.losses};})
  .filter(Boolean).sort((a,b)=>b.level-a.level||a.username.localeCompare(b.username)).slice(0,200);}
// {op:'create',username,species,name} | {op:'delete'|'restore',id} | {op:'set',id,values:{name,species,level,xp,str,def,spd,hunger…health,wins,losses,sick,asleep,fainted,hatch}}
export function adminPetEdit(db,body,now=Date.now()){
 db.pets||={};const int=(v,min,max,label)=>{if(!Number.isInteger(v)||v<min||v>max)throw Error(`${label}ต้องเป็นจำนวนเต็ม ${min}–${max}`);return v;};
 if(body.op==='create'){const u=db.users.find(u=>typeof body.username==='string'&&u.username.toLowerCase()===body.username.trim().toLowerCase());if(!u)throw Error('ไม่พบสมาชิกชื่อนี้');if(Object.hasOwn(db.pets,u.id))throw Error('สมาชิกคนนี้มีสัตว์เลี้ยงอยู่แล้ว');
  const p=newPet(body.species,body.name,now);p.egg=0;db.pets[u.id]=p;return;}
 const p=typeof body.id==='string'&&Object.hasOwn(db.pets,body.id)?db.pets[body.id]:null;if(!p)throw Error('ไม่พบสัตว์เลี้ยงตัวนี้');
 if(body.op==='delete'){delete db.pets[body.id];return;}
 tick(p,now);
 if(body.op==='restore'){Object.assign(p,{hunger:100,happy:100,energy:100,clean:100,health:100,poops:0,poopT:0,sickT:0,sick:false,asleep:false,fainted:false});return;}
 if(body.op!=='set'||!body.values||typeof body.values!=='object')throw Error('คำสั่งไม่ถูกต้อง');
 const v=body.values,next={};
 if(v.name!==undefined){if(typeof v.name!=='string'||!v.name.trim()||v.name.trim().length>16)throw Error('ชื่อสัตว์เลี้ยงต้องยาว 1–16 ตัว');next.name=v.name.trim();}
 if(v.species!==undefined){if(!Object.hasOwn(SPECIES,v.species))throw Error('ไม่รู้จักสายพันธุ์นี้');next.species=v.species;}
 if(v.xp!==undefined)next.xp=int(v.xp,0,1000000,'XP ');
 if(v.level!==undefined&&int(v.level,1,99,'เลเวล')!==levelOf(next.xp??p.xp))next.xp=xpForLevel(v.level);
 for(const k of['str','def','spd'])if(v[k]!==undefined)next[k]=int(v[k],0,999,'ค่าพลัง');
 for(const k of CARE)if(v[k]!==undefined)next[k]=int(v[k],0,100,'ค่าสถานะ');
 for(const k of['wins','losses'])if(v[k]!==undefined)next[k]=int(v[k],0,1000000,'สถิติ');
 for(const k of FLAGS)if(v[k]!==undefined){if(typeof v[k]!=='boolean')throw Error('คำสั่งไม่ถูกต้อง');next[k]=v[k];}
 if(v.hatch===true&&p.egg){next.egg=0;next.born=now;}
 Object.assign(p,next);if(next.sick===false)p.sickT=0;if(p.fainted)p.asleep=false;else if(next.fainted===false&&p.health<=0)p.health=50;}
export function petService(db,save,{notify=()=>{}}={}){
 if(!db.pets){db.pets={};}
 const speciesList=Object.entries(SPECIES).map(([id,s])=>({id,...s}));
 const power=p=>p.str+p.def+p.spd+levelOf(p.xp)*2,ownerName=id=>db.users.find(u=>u.id===id)?.name;
 const card=(id,p)=>({id,owner:ownerName(id),name:p.name,species:p.species,level:levelOf(p.xp),stage:stageOf(levelOf(p.xp)).id,power:power(p)});
 const hatchedPets=()=>Object.entries(db.pets).filter(([id,p])=>!p.egg&&ownerName(id)!==undefined).map(([id,p])=>card(id,p));
 const top=()=>hatchedPets().sort((a,b)=>b.power-a.power).slice(0,5).map(({id,...t})=>t);
 const rivals=id=>{const mine=db.pets[id];if(!mine||mine.egg)return [];const mp=power(mine);return hatchedPets().filter(r=>r.id!==id).sort((a,b)=>Math.abs(a.power-mp)-Math.abs(b.power-mp)).slice(0,12).map(r=>({...r,busy:(duels.has(r.id)&&duels.get(r.id).status!=='done')||(battles.has(r.id)&&!battles.get(r.id).done)}));};
 // Fights live in memory only: a restart simply ends them. `battles` are solo fights against the server,
 // `duels` are live two-player fights: both owners map to one shared duel object.
 const battles=new Map(),duels=new Map(),BATTLE_ENERGY=15,INVITE_MS=60000,ROUND_MS=30000,DONE_MS=300000;
 function fit(p,now){tick(p,now);
  if(p.egg)throw Error('ฟักไข่ก่อนนะ');if(p.fainted)throw Error(`${p.name}สลบอยู่ พาไปหาหมอก่อน`);if(p.asleep)throw Error(`${p.name}หลับอยู่ ปลุกก่อนนะ`);if(p.sick)throw Error(`${p.name}ป่วยอยู่ ให้ยาก่อน`);
  if(p.energy<BATTLE_ENERGY)throw Error(`${p.name}เหนื่อยเกินไป ให้นอนพักก่อน`);if(p.hunger<15)throw Error(`${p.name}หิวเกินกว่าจะสู้`);}
 const rivalPet=(me,target)=>{const ok=typeof target==='string'&&target!==me&&Object.hasOwn(db.pets,target)&&ownerName(target)!==undefined&&!db.pets[target].egg;if(!ok)throw Error('ไม่พบคู่ต่อสู้');return db.pets[target];};
 const other=(d,id)=>d.a===id?d.b:d.a,dropDuel=d=>{for(const id of[d.a,d.b])if(duels.get(id)===d)duels.delete(id);};
 // Ends a live duel: `winner` takes the win; `fled` (if any) forfeited and earns nothing.
 function finishDuel(d,winner,now,fled=null){
  d.status='done';d.winner=winner;d.fled=fled;d.until=now+DONE_MS;d.picks={};d.fight.done=true;
  for(const id of[d.a,d.b]){const p=db.pets[id];if(p)d.rewards[id]=reward(p,id===winner?'win':id===fled?'flee':'lose',(id===d.a?d.fight.foe:d.fight.me).level);}
  save();}
 function playRound(d,now){
  resolveRound(d.fight,{me:d.picks[d.a]||'attack',foe:d.picks[d.b]||'attack'},Math.random,true);d.picks={};
  if(d.fight.done)finishDuel(d,d.fight.result==='win'?d.a:d.b,now);else d.until=now+ROUND_MS;}
 // Lazy clock, run on every request: stale invites lapse, a round whose timer ran out is played with 'attack' for whoever did not choose.
 function sweep(now){for(const d of new Set(duels.values())){if(now<d.until)continue;if(d.status==='active')playRound(d,now);else dropDuel(d);}}
 function duelView(d,id,now){
  const mine=d.a===id,left=Math.max(0,Math.ceil((d.until-now)/1000));
  if(d.status==='invited')return {invite:{incoming:!mine,left,...card(other(d,id),db.pets[other(d,id)]||{name:'?',species:'leaf',xp:0,str:0,def:0,spd:0})}};
  const f=d.fight,flip=s=>mine?s:s==='me'?'foe':'me';
  return {battle:{live:true,me:mine?f.me:f.foe,foe:mine?f.foe:f.me,round:f.round,log:f.log.map(l=>({...l,side:flip(l.side)})),done:d.status==='done',
   result:d.status!=='done'?null:d.winner===id?'win':d.fled===id?'flee':'lose',foeFled:d.status==='done'&&!!d.fled&&d.fled!==id,reward:d.rewards[id],
   ...(d.status==='active'?{left,myPick:d.picks[id]||null,foePicked:!!d.picks[other(d,id)]}:{})}};}
 const state=(user,now)=>{const p=db.pets[user.id],d=duels.get(user.id);return {pet:p?petView(p,now):null,species:speciesList,top:top(),rivals:rivals(user.id),battle:battles.get(user.id)||null,invite:null,battleEnergy:BATTLE_ENERGY,...(d?duelView(d,user.id,now):{})};};
 return (req,url,body,user,send)=>{
  if(url.pathname!=='/api/pet')return false;
  if(user.role==='guest'){send(403,{error:'สมัครสมาชิกเพื่อเลี้ยงสัตว์เลี้ยงของคุณเอง'});return true;}
  const now=Date.now(),p=db.pets[user.id];sweep(now);
  if(req.method==='GET'){send(200,state(user,now));return true;}
  let event;const b=battles.get(user.id),d=duels.get(user.id),act=body.action,fighting=(b&&!b.done)||d?.status==='active';
  if(act==='adopt'){if(p)throw Error('คุณมีสัตว์เลี้ยงอยู่แล้ว');db.pets[user.id]=newPet(body.species,body.name,now);event={kind:'adopt'};}
  else if(!p)throw Error(act==='release'?'ยังไม่มีสัตว์เลี้ยง':'ยังไม่มีสัตว์เลี้ยง รับไข่มาเลี้ยงก่อน');
  else if(act==='release'){if(d?.status==='active')throw Error('กำลังสู้สดอยู่ สู้ให้จบก่อน');if(d?.status==='invited')dropDuel(d);duels.delete(user.id);delete db.pets[user.id];battles.delete(user.id);event={kind:'release'};}
  else if(act==='battle'){if(fighting)throw Error('กำลังประลองอยู่');if(d?.status==='invited')throw Error('มีคำชวนสู้สดค้างอยู่ ตอบหรือยกเลิกก่อน');fit(p,now);
   let foe,extra;if(body.target==='wild'){foe=wildPet(levelOf(p.xp));extra={owner:null};}else{foe=rivalPet(user.id,body.target);extra={owner:ownerName(body.target)};}
   duels.delete(user.id);p.energy=clamp(p.energy-BATTLE_ENERGY);battles.set(user.id,newBattle(p,foe,extra,{me:luck('petbattle',user.id),foe:extra.owner===null?0:luck('petbattle',body.target)}));event={kind:'battle'};}
  else if(act==='duel-invite'){if(fighting)throw Error('กำลังประลองอยู่');if(d?.status==='invited')throw Error('มีคำชวนสู้สดค้างอยู่ ตอบหรือยกเลิกก่อน');fit(p,now);rivalPet(user.id,body.target);
   const busy=duels.get(body.target),solo=battles.get(body.target);if((busy&&busy.status!=='done')||(solo&&!solo.done))throw Error('อีกฝ่ายกำลังติดประลองอยู่ ลองใหม่อีกครั้ง');
   const nd={a:user.id,b:body.target,status:'invited',until:now+INVITE_MS,picks:{},rewards:{}};duels.set(nd.a,nd);duels.set(nd.b,nd);battles.delete(user.id);
   notify(nd.b,`⚔️ ${user.name} ชวน ${db.pets[nd.b].name} สู้สด! เปิดเมนู “สัตว์เลี้ยง” เพื่อตอบรับภายใน 1 นาที`);event={kind:'duel-invite'};}
  else if(act==='duel-accept'){if(d?.status!=='invited'||d.b!==user.id)throw Error('ไม่มีคำชวนให้ตอบรับ');fit(p,now);const theirs=db.pets[d.a];
   try{if(!theirs)throw Error();fit(theirs,now);}catch{dropDuel(d);throw Error('อีกฝ่ายไม่พร้อมสู้แล้ว คำชวนถูกยกเลิก');}
   for(const x of[p,theirs])x.energy=clamp(x.energy-BATTLE_ENERGY);battles.delete(d.a);battles.delete(d.b);
   d.fight=newBattle(theirs,p,{},{me:luck('petbattle',d.a),foe:luck('petbattle',d.b)});d.fight.me.owner=ownerName(d.a);d.fight.foe.owner=ownerName(d.b);d.status='active';d.until=now+ROUND_MS;
   notify(d.a,`⚔️ ${user.name} รับคำท้าแล้ว! เปิดเมนู “สัตว์เลี้ยง” เพื่อเริ่มสู้`);event={kind:'duel-accept'};}
  else if(act==='duel-decline'){if(d?.status!=='invited')throw Error('ไม่มีคำชวนค้างอยู่');dropDuel(d);if(d.b===user.id)notify(d.a,`${user.name} ยังไม่พร้อมสู้ตอนนี้`);event={kind:'duel-decline'};}
  else if(d?.status==='active'&&(act==='move'||act==='flee')){
   if(act==='flee')finishDuel(d,other(d,user.id),now,user.id);
   else{if(d.picks[user.id])throw Error('เลือกท่าไปแล้ว รออีกฝ่าย');checkMove(d.a===user.id?d.fight.me:d.fight.foe,body.move);d.picks[user.id]=body.move;if(d.picks[d.a]&&d.picks[d.b])playRound(d,now);}
   event={kind:act,...(d.status==='done'?d.rewards[user.id]:{})};}
  else if(act==='move'||act==='flee'){if(!b||b.done)throw Error('ยังไม่ได้เริ่มประลอง');
   if(act==='flee'){b.done=true;b.result='flee';}else battleMove(b,body.move);
   event={kind:act,...(b.done?battleReward(p,b):{})};}
  else if(act==='battle-end'){if(fighting)throw Error('การประลองยังไม่จบ');if(d?.status==='done')duels.delete(user.id);battles.delete(user.id);event={kind:'battle-end'};}
  else{if(fighting)throw Error('กำลังประลองอยู่ สู้ให้จบก่อน');if(d?.status==='done')duels.delete(user.id);battles.delete(user.id);event=petAct(p,{...body,type:act},now,randomInt,luck('pet',user.id));}
  save();send(200,{...state(user,now),event});return true;};}
