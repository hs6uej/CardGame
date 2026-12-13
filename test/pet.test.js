import test from 'node:test';
import assert from 'node:assert/strict';
import {newPet,tick,petAct,petView,petService,levelOf,stageOf,statCap,fighter,wildPet,newBattle,battleMove,battleReward,foeMove,adminPetList,adminPetEdit} from '../pet.js';
import {manageAdmin} from '../admin-tools.js';
const MIN=60000,H=60*MIN,t0=1e12;
const hatched=()=>{const p=newPet('ember','ถ่าน',t0);for(let i=0;i<3;i++)petAct(p,{type:'tap'},t0);return p;};
test('an egg needs three taps and nothing else works before it hatches',()=>{
 assert.throws(()=>newPet('dragon','x',t0));assert.throws(()=>newPet('leaf','  ',t0));assert.throws(()=>newPet('leaf','x'.repeat(17),t0));
 const p=newPet('leaf',' ใบ ',t0);assert.equal(p.name,'ใบ');assert.throws(()=>petAct(p,{type:'feed',food:'meal'},t0));
 tick(p,t0+48*H);assert.equal(p.hunger,70,'an egg does not get hungry');
 assert.deepEqual(petAct(p,{type:'tap'},t0+48*H),{kind:'tap',left:2});petAct(p,{type:'tap'},t0+48*H);assert.equal(petAct(p,{type:'tap'},t0+48*H).kind,'hatch');
 assert.equal(p.egg,0);assert.equal(p.born,t0+48*H);assert.equal(petView(p,t0+48*H).stage,'baby');});
test('needs drain in real time, poop piles up and neglect ends in a faint',()=>{
 const p=hatched();tick(p,t0+3*H);
 assert.equal(p.hunger,40);assert.equal(p.poops,1);assert.ok(p.happy<70&&p.energy<80&&p.clean<100);assert.equal(p.fainted,false);
 tick(p,t0+3*H+30000);assert.equal(p.hunger,40,'less than a minute changes nothing');
 tick(p,t0+72*H);assert.equal(p.fainted,true);assert.equal(p.health,0);assert.equal(p.mistakes,1);assert.equal(petView(p,t0+72*H).mood,'faint');
 assert.throws(()=>petAct(p,{type:'feed',food:'meal'},t0+72*H),/สลบ/);
 assert.equal(petAct(p,{type:'revive'},t0+72*H).kind,'revive');assert.equal(p.health,50);assert.equal(p.sick,false);assert.equal(p.poops,0);});
test('feeding, cleaning, sleeping and medicine',()=>{
 const p=hatched();p.energy=95;assert.throws(()=>petAct(p,{type:'sleep'},t0),/ไม่ง่วง/);p.energy=80;
 tick(p,t0+4*H);const before=p.hunger;assert.equal(petAct(p,{type:'feed',food:'meal'},t0+4*H).kind,'feed');assert.equal(p.hunger,before+30);assert.equal(p.xp,4);
 petAct(p,{type:'feed',food:'meal'},t0+4*H);assert.throws(()=>petAct(p,{type:'feed',food:'meal'},t0+4*H),/อิ่ม/);assert.throws(()=>petAct(p,{type:'feed',food:'pizza'},t0+4*H));
 assert.equal(p.poops,1);petAct(p,{type:'clean'},t0+4*H);assert.equal(p.poops,0);assert.equal(p.clean,100);assert.throws(()=>petAct(p,{type:'clean'},t0+4*H));
 assert.equal(petAct(p,{type:'sleep'},t0+4*H).kind,'sleep');assert.throws(()=>petAct(p,{type:'feed',food:'snack'},t0+4*H),/หลับ/);
 const e=p.energy;tick(p,t0+5*H);assert.equal(Math.round(p.energy-e),15);tick(p,t0+12*H);assert.equal(p.asleep,false,'wakes up when rested');
 p.sick=true;assert.throws(()=>petAct(p,{type:'train',stat:'str'},t0+12*H),/ป่วย/);assert.equal(petAct(p,{type:'heal'},t0+12*H).kind,'heal');assert.throws(()=>petAct(p,{type:'heal'},t0+12*H));});
test('play, training, levels and evolution',()=>{
 const p=hatched();assert.throws(()=>petAct(p,{type:'play',pick:'gun'},t0));
 assert.equal(petAct(p,{type:'play',pick:'paper'},t0,()=>0).result,'win');assert.equal(petAct(p,{type:'play',pick:'rock'},t0,()=>0).result,'draw');assert.equal(petAct(p,{type:'play',pick:'scissors'},t0,()=>0).result,'lose');
 assert.equal(p.energy,56);const str=p.str;const ev=petAct(p,{type:'train',stat:'str'},t0);assert.equal(ev.up,true);assert.equal(p.str,str+1);assert.equal(p.energy,36);
 petAct(p,{type:'train',stat:'spd'},t0);assert.throws(()=>petAct(p,{type:'train',stat:'def'},t0),/เหนื่อย/);assert.throws(()=>petAct(p,{type:'train',stat:'luck'},t0));
 assert.equal(levelOf(0),1);assert.equal(levelOf(40),3);assert.equal(stageOf(3).id,'kid');assert.equal(stageOf(10).id,'adult');assert.equal(statCap(2),11);
 p.xp=39;p.energy=100;const up=petAct(p,{type:'train',stat:'def'},t0);assert.equal(up.levelUp,3);assert.equal(up.evolved,'kid');
 p.str=statCap(levelOf(p.xp));p.energy=100;p.hunger=100;assert.equal(petAct(p,{type:'train',stat:'str'},t0).up,false);
 const v=petView(p,t0);assert.equal(v.stage,'kid');assert.equal(v.power,p.str+p.def+p.spd+v.level*2);assert.ok(!('poopT'in v));});
test('pet service: members only, one pet each, persistence and leaderboard',()=>{
 const db={users:[{id:'a',name:'Alice'},{id:'b',name:'Bob'}]};let saves=0;const service=petService(db,()=>saves++);
 const a={id:'a',role:'user'},b={id:'b',role:'user'},guest={id:'g',role:'guest'};
 const call=(body,user=a,path='/api/pet')=>{let result;const handled=service({method:body?'POST':'GET'},new URL('http://localhost'+path),body,user,(status,data)=>result={status,...data});return handled?result:false;};
 assert.equal(call(null,a,'/api/state'),false);assert.equal(call(null,guest).status,403);
 const first=call();assert.equal(first.pet,null);assert.equal(first.species.length,4);
 assert.throws(()=>call({action:'feed',food:'meal'}));assert.throws(()=>call({action:'adopt',species:'nope',name:'x'}));
 assert.equal(call({action:'adopt',species:'drop',name:'น้ำ'}).pet.egg,3);assert.throws(()=>call({action:'adopt',species:'leaf',name:'y'}));
 call({action:'tap'});call({action:'tap'});const born=call({action:'tap'});assert.equal(born.event.kind,'hatch');assert.equal(born.pet.mood,'happy');assert.equal(saves,4);
 assert.equal(call(null,b).pet,null);assert.deepEqual(call(null,b).top.map(t=>[t.owner,t.name]),[['Alice','น้ำ']]);
 assert.equal(call({action:'release'}).pet,null);assert.equal(db.pets.a,undefined);});
test('battle rounds: speed order, guard, charge, special with elements, and rewards',()=>{
 const mid=()=>.5,mine=hatched(),leaf=newPet('leaf','ใบ',t0);leaf.egg=0;
 const f=fighter(mine);assert.equal(f.maxHp,60+10+mine.def*3);assert.equal(f.hp,f.maxHp);assert.equal(f.stage,'baby');
 const b=newBattle(mine,leaf,{owner:'Bob'});assert.equal(b.foe.owner,'Bob');
 assert.throws(()=>battleMove(b,'bite',mid));assert.throws(()=>battleMove(b,'special',mid),/พลัง/);
 // rand .5: nobody misses, the foe attacks (.5 < .78), damage is the unrandomised midpoint.
 battleMove(b,'attack',mid);assert.deepEqual(b.log.map(l=>l.side),['me','foe'],'ember (spd 4) outruns leaf (spd 3)');
 assert.equal(b.log[0].dmg,Math.round(8+6*1.6+1-6*.6));assert.equal(b.foe.hp,b.foe.maxHp-b.log[0].dmg);assert.equal(b.me.charge,1);
 const hp=b.me.hp;battleMove(b,'guard',mid);const hit=b.log.at(-1);assert.equal(hit.blocked,true);assert.equal(hp-b.me.hp,hit.dmg);assert.ok(hit.dmg<b.log[1].dmg);assert.equal(b.me.charge,3);
 battleMove(b,'special',mid);const sp=b.log.find(l=>l.move==='special'&&l.side==='me');assert.equal(sp.elem,1.3,'fire beats leaf');assert.ok(sp.dmg>b.log[0].dmg*1.5);assert.equal(b.me.charge,0);
 assert.equal(b.foe.charge,3);assert.equal(foeMove(b,mid),'special');b.foe.hp=b.foe.maxHp;b.me.hp=b.me.maxHp;battleMove(b,'attack',mid);assert.equal(b.log.at(-1).elem,.8,'leaf special is weak against fire');
 b.foe.hp=1;while(!b.done)battleMove(b,'attack',mid);assert.equal(b.result,'win');assert.equal(b.foe.hp,0);assert.throws(()=>battleMove(b,'attack',mid),/จบ/);
 const xp=mine.xp;assert.equal(battleReward(mine,b).xp,18);assert.equal(mine.xp,xp+18);assert.equal(mine.wins,1);
 const lost=newBattle(leaf,mine);lost.done=true;lost.result='lose';assert.equal(battleReward(leaf,lost).xp,5);assert.equal(leaf.losses,1);
 const w=wildPet(5,()=>0);assert.equal(w.species,'leaf');assert.equal(levelOf(w.xp),4);assert.equal(w.def,6+3);
 const slow=newBattle(mine,leaf);slow.foe.spd=99;battleMove(slow,'attack',()=>.1);assert.equal(slow.log[0].side,'foe');assert.equal(slow.log[1].miss,true,'a much faster pet can dodge');});
test('arena service: rivals, wild fights, energy cost, flee and cleanup',()=>{
 const db={users:[{id:'a',name:'Alice'},{id:'b',name:'Bob'},{id:'c',name:'Cat'}]},service=petService(db,()=>{});
 const user=id=>({id,role:'user'}),call=(body,id='a')=>{let result;service({method:body?'POST':'GET'},new URL('http://localhost/api/pet'),body,user(id),(status,data)=>result={status,...data});return result;};
 const hatch=(id,species)=>{call({action:'adopt',species,name:id+'pet'},id);for(let i=0;i<3;i++)call({action:'tap'},id);};
 call({action:'adopt',species:'ember',name:'apet'});assert.throws(()=>call({action:'battle',target:'wild'}),/ฟักไข่/);for(let i=0;i<3;i++)call({action:'tap'});
 hatch('b','drop');call({action:'adopt',species:'leaf',name:'egg'},'c');
 assert.deepEqual(call().rivals.map(r=>[r.id,r.owner,r.name]),[['b','Bob','bpet']],'eggs and your own pet are not rivals');assert.equal(call().battle,null);
 for(const target of['a','c','nobody','__proto__',undefined])assert.throws(()=>call({action:'battle',target}),/ไม่พบ/);assert.throws(()=>call({action:'move',move:'attack'}));
 const energy=db.pets.a.energy,started=call({action:'battle',target:'b'});assert.equal(started.battle.foe.owner,'Bob');assert.equal(started.battle.foe.species,'drop');assert.equal(db.pets.a.energy,energy-15);
 assert.throws(()=>call({action:'battle',target:'wild'}),/กำลังประลอง/);assert.throws(()=>call({action:'feed',food:'snack'}),/กำลังประลอง/);assert.throws(()=>call({action:'battle-end'}));
 let r=started;for(let i=0;i<200&&!r.battle.done;i++)r=call({action:'move',move:r.battle.me.charge>=3?'special':'attack'});
 assert.ok(r.battle.done);assert.ok(['win','lose'].includes(r.battle.result));assert.equal(r.pet.wins+r.pet.losses,1);assert.equal(r.event.xp,r.battle.reward.xp);assert.equal(db.pets.b.wins+db.pets.b.losses,0,'the defender keeps a clean record');
 assert.throws(()=>call({action:'move',move:'attack'}));assert.equal(call({action:'battle-end'}).battle,null);
 db.pets.a.energy=100;db.pets.a.hunger=100;const wild=call({action:'battle',target:'wild'});assert.equal(wild.battle.foe.owner,null);
 const fled=call({action:'flee'});assert.equal(fled.battle.result,'flee');assert.equal(fled.event.xp,0);assert.equal(fled.pet.losses,r.pet.losses+1);
 assert.equal(call({action:'feed',food:'snack'}).battle,null,'caring for the pet closes a finished fight');
 db.pets.a.energy=10;assert.throws(()=>call({action:'battle',target:'wild'}),/เหนื่อย/);});
test('live duel: invite, accept, simultaneous hidden picks, round timer, forfeit and rewards for both',t=>{
 t.mock.timers.enable({apis:['Date'],now:t0});
 const db={users:['a','b','c'].map(id=>({id,name:id.toUpperCase()}))},notes=[],service=petService(db,()=>{},{notify:(id,text)=>notes.push([id,text])});
 const call=(body,id='a')=>{let result;service({method:body?'POST':'GET'},new URL('http://localhost/api/pet'),body,{id,role:'user',name:id.toUpperCase()},(status,data)=>result={status,...data});return result;};
 for(const[id,species]of[['a','ember'],['b','drop'],['c','leaf']]){call({action:'adopt',species,name:id+'pet'},id);for(let i=0;i<3;i++)call({action:'tap'},id);}
 assert.throws(()=>call({action:'duel-accept'},'b'));assert.throws(()=>call({action:'duel-invite',target:'a'}),/ไม่พบ/);
 // An invite lapses after a minute.
 call({action:'duel-invite',target:'b'});assert.equal(notes.at(-1)[0],'b');assert.equal(call(null,'b').invite.incoming,true);assert.equal(call().invite.incoming,false);assert.equal(call().invite.owner,'B');
 assert.throws(()=>call({action:'duel-invite',target:'a'},'c'),/ติดประลอง/);assert.throws(()=>call({action:'battle',target:'wild'}),/คำชวน/);assert.throws(()=>call({action:'duel-accept'}),/ไม่มีคำชวน/,'the inviter cannot accept');
 assert.equal(call(null,'c').rivals.find(r=>r.id==='a').busy,true);
 t.mock.timers.tick(61000);assert.equal(call(null,'b').invite,null);assert.throws(()=>call({action:'duel-accept'},'b'));
 // Declining tells the inviter.
 call({action:'duel-invite',target:'b'});call({action:'duel-decline'},'b');assert.equal(notes.at(-1)[0],'a');assert.equal(call().invite,null);
 // Accepting charges both pets and starts round one.
 call({action:'duel-invite',target:'b'});const ea=db.pets.a.energy,eb=db.pets.b.energy;const start=call({action:'duel-accept'},'b');
 assert.equal(db.pets.a.energy,ea-15);assert.equal(db.pets.b.energy,eb-15);assert.equal(start.battle.live,true);assert.equal(start.battle.me.name,'bpet');assert.equal(start.battle.foe.owner,'A');assert.equal(call().battle.me.name,'apet');
 assert.throws(()=>call({action:'feed',food:'snack'}),/กำลังประลอง/);assert.throws(()=>call({action:'release'},'b'),/สู้สด/);assert.throws(()=>call({action:'move',move:'special'}),/พลัง/);
 // Picks stay hidden until both are in.
 const one=call({action:'move',move:'guard'});assert.equal(one.battle.round,0);assert.equal(one.battle.myPick,'guard');assert.equal(one.battle.foePicked,false);assert.throws(()=>call({action:'move',move:'attack'}),/เลือกท่าไปแล้ว/);
 const seen=call(null,'b').battle;assert.equal(seen.foePicked,true);assert.equal(seen.myPick,null);assert.ok(!JSON.stringify(seen).includes(':"guard"'),'the other pick is not leaked');
 const two=call({action:'move',move:'attack'},'b').battle;assert.equal(two.round,1);assert.deepEqual(two.log.map(l=>[l.side,l.move]).sort(),[['foe','guard'],['me','attack']]);assert.equal(two.foe.charge,2);
 assert.deepEqual(call().battle.log.map(l=>[l.side,l.move]).sort(),[['foe','attack'],['me','guard']],'each player sees the log from their own side');
 // A round whose timer runs out plays 'attack' for whoever has not chosen.
 call({action:'move',move:'guard'},'b');t.mock.timers.tick(31000);const timed=call().battle;assert.equal(timed.round,2);assert.ok(timed.log.some(l=>l.round===2&&l.side==='me'&&l.move==='attack'));assert.equal(timed.left,30);
 // Forfeit: the quitter gets a loss and no XP, the other side a win.
 const xa=db.pets.a.xp,xb=db.pets.b.xp;const quit=call({action:'flee'},'b');assert.equal(quit.battle.result,'flee');assert.equal(quit.event.xp,0);assert.equal(db.pets.b.losses,1);assert.equal(db.pets.b.xp,xb);
 const won=call().battle;assert.equal(won.result,'win');assert.equal(won.foeFled,true);assert.equal(won.reward.xp,18);assert.equal(db.pets.a.xp,xa+18);assert.equal(db.pets.a.wins,1);
 assert.equal(call({action:'battle-end'}).battle,null);assert.equal(call(null,'b').battle.done,true,'the other player still sees the result');call({action:'battle-end'},'b');
 // Played to the end, exactly one side wins.
 for(const id of['a','b']){db.pets[id].energy=100;db.pets[id].hunger=100;}call({action:'duel-invite',target:'a'},'b');call({action:'duel-accept'});
 for(let i=0;i<200&&!call().battle.done;i++)for(const id of['a','b']){const b=call(null,id).battle;if(!b.done&&!b.myPick)call({action:'move',move:b.me.charge>=3?'special':'attack'},id);}
 const ra=call().battle,rb=call(null,'b').battle;assert.deepEqual([ra.result,rb.result].sort(),['lose','win']);assert.equal(db.pets.a.wins+db.pets.b.wins,2);assert.equal(db.pets.a.losses+db.pets.b.losses,2);
 t.mock.timers.tick(301000);assert.equal(call().battle,null,'finished duels are cleared after five minutes');});
test('admin pet tools: list, create, edit every field, restore and delete',()=>{
 const db={users:[{id:'adm',username:'boss',name:'Boss',role:'admin'},{id:'u1',username:'uone',name:'One',role:'user'},{id:'u2',username:'utwo',name:'Two',role:'user'}]},ctx={db,rooms:new Map(),sessions:new Map(),save(){}},admin=db.users[0];
 const run=(body,actor=admin)=>manageAdmin(ctx,{action:'pet',...body},actor);
 assert.throws(()=>run({op:'create',username:'uone',species:'leaf',name:'x'},db.users[1]),/แอดมิน/);
 assert.throws(()=>run({op:'create',username:'ghost',species:'leaf',name:'x'}),/ไม่พบ/);assert.throws(()=>run({op:'create',username:'uone',species:'dragon',name:'x'}));
 run({op:'create',username:'UONE',species:'leaf',name:'ใบ'});assert.equal(db.pets.u1.egg,0);assert.throws(()=>run({op:'create',username:'uone',species:'drop',name:'y'}),/มีสัตว์เลี้ยงอยู่แล้ว/);
 db.pets.u2=newPet('ember','ไข่',Date.now());
 assert.deepEqual(adminPetList(db).map(p=>[p.username,p.name,p.level,p.egg]),[['uone','ใบ',1,0],['utwo','ไข่',1,3]]);
 for(const values of[{level:0},{level:100},{str:-1},{str:1000},{hunger:101},{xp:1.5},{name:''},{name:'x'.repeat(17)},{species:'cat'},{sick:'yes'},{wins:-1}])assert.throws(()=>run({op:'set',id:'u1',values}),undefined,JSON.stringify(values));
 assert.throws(()=>run({op:'set',id:'nobody',values:{}}),/ไม่พบ/);assert.throws(()=>run({op:'set',id:'__proto__',values:{}}),/ไม่พบ/);assert.throws(()=>run({op:'boom',id:'u1'}));
 run({op:'set',id:'u1',values:{name:' เทพ ',species:'puff',level:10,str:500,def:40,spd:40,hunger:5,health:1,wins:9,losses:2,sick:true}});
 const p=db.pets.u1;assert.equal(p.name,'เทพ');assert.equal(p.species,'puff');assert.equal(levelOf(p.xp),10);assert.equal(p.xp,810);assert.equal(p.str,500,'above the level cap on purpose');assert.equal(p.sick,true);assert.equal(p.wins,9);
 assert.equal(petView(p).stage,'adult');
 run({op:'set',id:'u1',values:{xp:815}});assert.equal(p.xp,815);run({op:'set',id:'u1',values:{level:10,xp:999}});assert.equal(p.xp,999,'same level keeps the XP given');
 run({op:'set',id:'u1',values:{fainted:true,asleep:true}});assert.equal(p.asleep,false,'a fainted pet is not asleep');
 run({op:'restore',id:'u1'});assert.deepEqual([p.hunger,p.happy,p.energy,p.clean,p.health,p.sick,p.fainted,p.poops],[100,100,100,100,100,false,false,0]);
 run({op:'set',id:'u2',values:{hatch:true}});assert.equal(db.pets.u2.egg,0);
 run({op:'delete',id:'u2'});assert.equal(db.pets.u2,undefined);
 manageAdmin(ctx,{action:'delete-user',id:'u1'},admin);assert.equal(db.pets.u1,undefined,'deleting a member removes their pet');});
