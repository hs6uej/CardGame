import test from 'node:test';
import assert from 'node:assert/strict';
import {newPet,tick,petAct,petView,petService,levelOf,stageOf,statCap} from '../pet.js';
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
