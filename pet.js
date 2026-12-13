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
  maxHp:40+level*6+p.def*2,power:p.str+p.def+p.spd+level*2,ageHours:Math.floor((now-p.born)/3600000),element:SPECIES[p.species].element,speciesName:SPECIES[p.species].name};}
export function petService(db,save){
 if(!db.pets){db.pets={};}
 const speciesList=Object.entries(SPECIES).map(([id,s])=>({id,...s}));
 const top=now=>Object.entries(db.pets).filter(([,p])=>!p.egg).map(([id,p])=>{const u=db.users.find(u=>u.id===id);return u?{owner:u.name,name:p.name,species:p.species,level:levelOf(p.xp),stage:stageOf(levelOf(p.xp)).id,power:p.str+p.def+p.spd+levelOf(p.xp)*2}:null;}).filter(Boolean).sort((a,b)=>b.power-a.power).slice(0,5);
 return (req,url,body,user,send)=>{
  if(url.pathname!=='/api/pet')return false;
  if(user.role==='guest'){send(403,{error:'สมัครสมาชิกเพื่อเลี้ยงสัตว์เลี้ยงของคุณเอง'});return true;}
  const now=Date.now(),p=db.pets[user.id];
  if(req.method==='GET'){send(200,{pet:p?petView(p,now):null,species:speciesList,top:top(now)});return true;}
  let event;
  if(body.action==='adopt'){if(p)throw Error('คุณมีสัตว์เลี้ยงอยู่แล้ว');db.pets[user.id]=newPet(body.species,body.name,now);event={kind:'adopt'};}
  else if(body.action==='release'){if(!p)throw Error('ยังไม่มีสัตว์เลี้ยง');delete db.pets[user.id];event={kind:'release'};}
  else{if(!p)throw Error('ยังไม่มีสัตว์เลี้ยง รับไข่มาเลี้ยงก่อน');event=petAct(p,{...body,type:body.action},now);}
  save();const cur=db.pets[user.id];send(200,{pet:cur?petView(cur,now):null,species:speciesList,top:top(now),event});return true;};}
