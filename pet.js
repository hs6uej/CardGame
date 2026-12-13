// สัตว์เลี้ยง: a virtual pet each member raises in real time. Needs drain by the minute (also while offline),
// care earns XP, XP grows the pet through four stages, and training builds the stats the battle arena will use.
import {randomInt} from 'node:crypto';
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
export function petAct(p,a,now=Date.now(),rand=randomInt){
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
  const pet=RPS[rand(3)],d=(RPS.indexOf(a.pick)-RPS.indexOf(pet)+3)%3,result=d===0?'draw':d===1?'win':'lose';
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
export const newBattle=(mine,theirs,foeExtra={})=>({me:fighter(mine),foe:fighter(theirs,foeExtra),round:0,log:[],done:false,result:null});
function strike(a,d,special,rand){
 if(rand()<Math.max(0,Math.min(.25,(d.spd-a.spd)*.02)))return {miss:true};
 const elem=!special?1:BEATS[a.species]===d.species?1.3:BEATS[d.species]===a.species?.8:1;
 const dmg=Math.max(1,Math.round(((8+a.str*1.6+a.level)*(special?1.6:1)*elem*(.85+rand()*.3)-d.def*.6)*(d.guard?.5:1)));
 d.hp=Math.max(0,d.hp-dmg);return {dmg,...(elem!==1?{elem}:{}),...(d.guard?{blocked:true}:{})};}
export const foeMove=(b,rand=Math.random)=>b.foe.charge>=3?'special':b.foe.hp<b.foe.maxHp*.3&&rand()<.35?'guard':rand()<.78?'attack':'guard';
export function battleMove(b,move,rand=Math.random){
 if(b.done)throw Error('การประลองจบแล้ว');if(!MOVES.includes(move))throw Error('เลือกท่าก่อน');if(move==='special'&&b.me.charge<3)throw Error('พลังยังไม่เต็ม ใช้ท่าไม้ตายไม่ได้');
 const moves={me:move,foe:foeMove(b,rand)};b.round++;b.me.guard=moves.me==='guard';b.foe.guard=moves.foe==='guard';
 for(const side of b.me.spd>=b.foe.spd?['me','foe']:['foe','me']){const a=b[side],d=b[side==='me'?'foe':'me'],m=moves[side];
  if(m==='guard'){b.log.push({round:b.round,side,move:m});continue;}
  b.log.push({round:b.round,side,move:m,...strike(a,d,m==='special',rand)});if(d.hp<=0)break;}
 for(const side of['me','foe']){const f=b[side],m=moves[side];f.charge=m==='special'?0:Math.min(3,f.charge+(m==='guard'?2:1));}
 if(b.log.length>40)b.log.splice(0,b.log.length-40);
 if(b.me.hp<=0||b.foe.hp<=0){b.done=true;b.result=b.foe.hp<=0?'win':'lose';}
 return b;}
// Books the result on the pet: XP either way (more for a win), the win/loss record, mood and appetite.
export function battleReward(p,b){
 const win=b.result==='win',xp=win?15+b.foe.level*3:b.result==='lose'?5:0;
 if(win)p.wins++;else p.losses++;p.happy=clamp(p.happy+(win?10:-8));p.hunger=clamp(p.hunger-8);
 b.reward={xp,...gain(p,xp)};return b.reward;}
export function petService(db,save){
 if(!db.pets){db.pets={};}
 const speciesList=Object.entries(SPECIES).map(([id,s])=>({id,...s}));
 const top=now=>Object.entries(db.pets).filter(([,p])=>!p.egg).map(([id,p])=>{const u=db.users.find(u=>u.id===id);return u?{owner:u.name,name:p.name,species:p.species,level:levelOf(p.xp),stage:stageOf(levelOf(p.xp)).id,power:p.str+p.def+p.spd+levelOf(p.xp)*2}:null;}).filter(Boolean).sort((a,b)=>b.power-a.power).slice(0,5);
 // Fights live in memory only: a restart simply ends them.
 const battles=new Map(),BATTLE_ENERGY=15,power=p=>p.str+p.def+p.spd+levelOf(p.xp)*2;
 const rivals=id=>{const mine=db.pets[id];if(!mine||mine.egg)return [];return Object.entries(db.pets).filter(([o,p])=>o!==id&&!p.egg).map(([o,p])=>{const u=db.users.find(u=>u.id===o);return u?{id:o,owner:u.name,name:p.name,species:p.species,level:levelOf(p.xp),stage:stageOf(levelOf(p.xp)).id,power:power(p)}:null;}).filter(Boolean).sort((a,b)=>Math.abs(a.power-power(mine))-Math.abs(b.power-power(mine))).slice(0,12);};
 const state=(user,now)=>{const p=db.pets[user.id];return {pet:p?petView(p,now):null,species:speciesList,top:top(now),rivals:rivals(user.id),battle:battles.get(user.id)||null,battleEnergy:BATTLE_ENERGY};};
 return (req,url,body,user,send)=>{
  if(url.pathname!=='/api/pet')return false;
  if(user.role==='guest'){send(403,{error:'สมัครสมาชิกเพื่อเลี้ยงสัตว์เลี้ยงของคุณเอง'});return true;}
  const now=Date.now(),p=db.pets[user.id];
  if(req.method==='GET'){send(200,state(user,now));return true;}
  let event;const b=battles.get(user.id),act=body.action;
  if(act==='adopt'){if(p)throw Error('คุณมีสัตว์เลี้ยงอยู่แล้ว');db.pets[user.id]=newPet(body.species,body.name,now);event={kind:'adopt'};}
  else if(act==='release'){if(!p)throw Error('ยังไม่มีสัตว์เลี้ยง');delete db.pets[user.id];battles.delete(user.id);event={kind:'release'};}
  else if(!p)throw Error('ยังไม่มีสัตว์เลี้ยง รับไข่มาเลี้ยงก่อน');
  else if(act==='battle'){if(b&&!b.done)throw Error('กำลังประลองอยู่');tick(p,now);
   if(p.egg)throw Error('ฟักไข่ก่อนนะ');if(p.fainted)throw Error(`${p.name}สลบอยู่ พาไปหาหมอก่อน`);if(p.asleep)throw Error(`${p.name}หลับอยู่ ปลุกก่อนนะ`);if(p.sick)throw Error(`${p.name}ป่วยอยู่ ให้ยาก่อน`);
   if(p.energy<BATTLE_ENERGY)throw Error(`${p.name}เหนื่อยเกินไป ให้นอนพักก่อน`);if(p.hunger<15)throw Error(`${p.name}หิวเกินกว่าจะสู้`);
   let foe,extra;if(body.target==='wild'){foe=wildPet(levelOf(p.xp));extra={owner:null};}
   else{const owner=typeof body.target==='string'&&body.target!==user.id&&Object.hasOwn(db.pets,body.target)?db.users.find(u=>u.id===body.target):null;foe=owner&&db.pets[owner.id];if(!foe||foe.egg)throw Error('ไม่พบคู่ต่อสู้');extra={owner:owner.name};}
   p.energy=clamp(p.energy-BATTLE_ENERGY);battles.set(user.id,newBattle(p,foe,extra));event={kind:'battle'};}
  else if(act==='move'||act==='flee'){if(!b||b.done)throw Error('ยังไม่ได้เริ่มประลอง');
   if(act==='flee'){b.done=true;b.result='flee';}else battleMove(b,body.move);
   event={kind:act,...(b.done?battleReward(p,b):{})};}
  else if(act==='battle-end'){if(b&&!b.done)throw Error('การประลองยังไม่จบ');battles.delete(user.id);event={kind:'battle-end'};}
  else{if(b&&!b.done)throw Error('กำลังประลองอยู่ สู้ให้จบก่อน');battles.delete(user.id);event=petAct(p,{...body,type:act},now);}
  save();send(200,{...state(user,now),event});return true;};}
