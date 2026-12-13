import test from 'node:test';
import assert from 'node:assert/strict';
import {setLuckResolver,luckFromConfig,luckyIndex,luck,setLuck,luckView} from '../luck.js';
import {start,act,score} from '../game.js';
import {maidAct} from '../maid-game.js';
import {manageAdmin} from '../admin-tools.js';
import {newPet,petAct,newBattle,battleMove} from '../pet.js';
import '../public/poker-rules.js';
import '../public/snakes-board.js';
// Each test sets the luck table it needs; ids not listed are fair.
const lucky=table=>setLuckResolver((game,id)=>table[id]??0);
const avg=a=>a.reduce((n,x)=>n+x,0)/a.length;
test('settings resolve member > group > default, per game before all games',()=>{
 const cfg={default:{'*':10,uno:-20},bots:{'*':-50},guests:{poker:30},users:{a:{'*':80,poker:-100},b:{snakes:5}}};
 assert.equal(luckFromConfig(cfg,'poker','a'),-100);assert.equal(luckFromConfig(cfg,'uno','a'),80);
 assert.equal(luckFromConfig(cfg,'snakes','b'),5);assert.equal(luckFromConfig(cfg,'uno','b'),-20,'falls through to the default');
 assert.equal(luckFromConfig(cfg,'uno','bot1','bots'),-50);assert.equal(luckFromConfig(cfg,'poker','g1','guests'),30);assert.equal(luckFromConfig(cfg,'pok','g1','guests'),10);
 assert.equal(luckFromConfig(undefined,'uno','a'),0);assert.equal(luckFromConfig({users:{a:{'*':999}}},'uno','a'),100);
 setLuckResolver(()=>'-250');assert.equal(luck('uno','a'),-100);setLuckResolver();assert.equal(luck('uno','a'),0);});
test('luckyIndex: fair at 0, best or worst at ±100, ties keep the natural pick',()=>{
 const s=i=>[3,9,1,9][i];assert.equal(luckyIndex(0,4,s,2,()=>{throw Error('no random draw at luck 0');}),2);
 assert.equal(luckyIndex(100,4,s,2),1);assert.equal(luckyIndex(-100,4,s,0),2);assert.equal(luckyIndex(100,4,s,3),3,'already the best');
 assert.equal(luckyIndex(40,4,s,2,()=>.5),2,'50 ≥ 40: stays fair');assert.equal(luckyIndex(40,4,s,2,()=>.3),1);});
test('admin API validates and stores luck; deleting a member clears theirs',()=>{
 const db={users:[{id:'adm',username:'adm',name:'Adm',role:'admin'},{id:'u1',username:'uone',name:'One',role:'user'}]},ctx={db,rooms:new Map(),sessions:new Map(),save(){ctx.saves=(ctx.saves||0)+1;}},admin=db.users[0];
 assert.throws(()=>manageAdmin(ctx,{action:'luck',scope:'u1',values:{'*':50}},db.users[1]),/แอดมิน/);
 for(const bad of[{scope:'nobody',values:{}},{scope:'u1',values:{chess:5}},{scope:'u1',values:{uno:101}},{scope:'u1',values:{uno:1.5}},{scope:'u1',values:{uno:'9'}},{scope:'u1',values:[1]},{scope:'u1'}])assert.throws(()=>manageAdmin(ctx,{action:'luck',...bad},admin));
 assert.equal(manageAdmin(ctx,{action:'luck',scope:'u1',values:{'*':50,poker:-100,uno:null,pok:''}},admin),true);assert.equal(ctx.saves,1);
 manageAdmin(ctx,{action:'luck',scope:'bots',values:{'*':-30}},admin);
 assert.deepEqual(luckView(db).users,[{id:'u1',username:'uone',name:'One',values:{'*':50,poker:-100}}]);assert.deepEqual(luckView(db).groups,{default:{},bots:{'*':-30},guests:{}});
 assert.equal(luckFromConfig(db.luck,'poker','u1'),-100);assert.equal(luckFromConfig(db.luck,'uno','x','bots'),-30);
 manageAdmin(ctx,{action:'luck',scope:'bots',values:{}},admin);assert.equal(db.luck.bots,undefined);
 manageAdmin(ctx,{action:'delete-user',id:'u1'},admin);assert.deepEqual(db.luck.users,{});});
test('card deals lean towards the lucky player',()=>{
 lucky({a:100,b:-100});const ids=['a','b','c'],N=150;
 const pok=Array.from({length:N},()=>start('pok',ids,{})).map(g=>[score(g.hands.a),score(g.hands.b)]);assert.ok(avg(pok.map(x=>x[0]))>avg(pok.map(x=>x[1]))+3,'ป๊อกเด้ง');
 const rank=h=>avg(h.map(c=>c.rank)),slave=Array.from({length:60},()=>start('slave',ids,{}));assert.ok(avg(slave.map(g=>rank(g.hands.a)))>avg(slave.map(g=>rank(g.hands.b)))+8,'สลาฟ');
 const pts=h=>h.reduce((n,c)=>n+Math.min(c.v,10),0),kaeng=Array.from({length:N},()=>start('kaeng',ids,{}));assert.ok(avg(kaeng.map(g=>pts(g.hands.a)))<avg(kaeng.map(g=>pts(g.hands.b)))-10,'แคง');
 const wild=h=>h.filter(c=>c.s==='wild').length,uno=Array.from({length:N},()=>start('uno',ids,{}));assert.ok(avg(uno.map(g=>wild(g.hands.a)))>avg(uno.map(g=>wild(g.hands.b)))+.8,'UNO');
 const maid=Array.from({length:N},()=>start('maid',ids,{}));assert.ok(avg(maid.map(g=>g.hands.a.length))<avg(maid.map(g=>g.hands.b.length))-1,'อีแก่');
 lucky({});const fair=Array.from({length:400},()=>start('pok',ids,{}));assert.ok(Math.abs(avg(fair.map(g=>score(g.hands.a)))-avg(fair.map(g=>score(g.hands.b))))<1.2,'fair when nobody has luck');});
test('poker: the lucky player usually holds the best hand at showdown',()=>{
 lucky({a:100,b:-100});const {bestHand,compare}=globalThis.PokerRules,ids=['a','b','c','d'];let best=0,worst=0;const N=60;
 for(let i=0;i<N;i++){const g=start('poker',ids,{}),t=[...g.deck],board=[];t.pop();board.push(...t.splice(-3));t.pop();board.push(...t.splice(-1));t.pop();board.push(...t.splice(-1));
  const s=Object.fromEntries(ids.map(id=>[id,bestHand([...g.hands[id],...board]).score]));if(ids.every(o=>compare(s.a,s[o])>=0))best++;if(ids.every(o=>compare(s.b,s[o])<=0))worst++;}
 assert.ok(best>N*.7,`lucky player best in ${best}/${N}`);assert.ok(worst>N*.7,`unlucky player worst in ${worst}/${N}`);});
test('draws: UNO, ป๊อกเด้ง and อีแก่ hand out what luck says',()=>{
 lucky({a:100,b:-100});let good=0,bad=0;
 for(let i=0;i<80;i++)for(const id of['a','b']){const g=start('uno',['a','b'],{});g.turn=g.ids.indexOf(id);act(g,id,{type:'draw'});if(g.events[0].playable)id==='a'?good++:bad++;}
 assert.ok(good>70,`lucky draws were playable ${good}/80`);assert.ok(bad<10,`unlucky draws were playable ${bad}/80`);
 let hi=[],lo=[];for(let i=0;i<120;i++){const g=start('pok',['c','d'],{});for(const id of['c','d'])if(!g.stood.includes(id)){g.turn=g.ids.indexOf(id);lucky(id==='c'?{c:100}:{d:-100});act(g,id,{type:'draw'});(id==='c'?hi:lo).push(score(g.hands[id]));}}
 assert.ok(avg(hi)>avg(lo)+3,'third card in ป๊อกเด้ง');
 const table=()=>({ids:['a','b'],hands:{a:[{id:'a5',v:5}],b:[{id:'q',v:12},{id:'b5',v:5},{id:'b7',v:7}]},out:[],pairs:{a:0,b:0},seq:0});
 lucky({a:-100});let g=table();maidAct(g,'a',{type:'pick',index:1});assert.ok(g.hands.a.some(c=>c.v===12),'unlucky: reached for the 5, got the queen');
 lucky({a:100});g=table();maidAct(g,'a',{type:'pick',index:0});assert.deepEqual(g.last.pair.map(c=>c.v),[5,5],'lucky: reached for the queen, got the pair');
 lucky({});g=table();maidAct(g,'a',{type:'pick',index:2});assert.ok(g.hands.a.some(c=>c.v===7),'fair: gets the card picked');});
test('dice: งูตกบันได and เศรษฐี',()=>{
 const {LADDERS,SNAKES,path}=globalThis.SnakesBoard,end=(from,r)=>{const land=path(from,r).pop();return LADDERS[land]||SNAKES[land]||land;};
 for(const from of[0,20,50,93]){const ends=[1,2,3,4,5,6].map(r=>end(from,r));
  lucky({a:100});let g=start('snakes',['a','b'],{});g.pos.a=from;act(g,'a',{type:'roll'});assert.ok(g.pos.a>=Math.max(...ends.slice(0,5)),`lucky roll from ${from}`);
  lucky({a:-100});g=start('snakes',['a','b'],{});g.pos.a=from;act(g,'a',{type:'roll'});assert.equal(g.pos.a,Math.min(...ends),`unlucky roll from ${from}`);}
 // Six squares before "go to jail" (30): the unlucky always land on it, the lucky never do.
 for(let i=0;i<20;i++){lucky({a:-100});let g=start('monopoly',['a','b'],{});g.pos.a=24;act(g,'a',{type:'roll'});assert.notEqual(g.jail.a,undefined);
  lucky({a:100});g=start('monopoly',['a','b'],{});g.pos.a=24;act(g,'a',{type:'roll'});assert.equal(g.jail.a,undefined);assert.notEqual(g.pos.a,30);}
 // Someone else's hotel row ahead: the lucky roller owes nothing.
 lucky({a:100});for(let i=0;i<20;i++){const g=start('monopoly',['a','b'],{});g.pos.a=30;for(const sq of[31,32,34,37,39]){g.owner[sq]='b';g.houses[sq]=4;}const cash=g.money.a;act(g,'a',{type:'roll'});assert.ok(g.money.a>=cash-200,'avoided the rent');}});
test('pets: เป่ายิ้งฉุบ and battles follow luck',()=>{
 const t0=1e12,pet=()=>{const p=newPet('drop','น้ำ',t0);p.egg=0;return p;};
 for(const pick of['rock','paper','scissors']){assert.equal(petAct(pet(),{type:'play',pick},t0,()=>0,100).result,'win');assert.equal(petAct(pet(),{type:'play',pick},t0,()=>0,-100).result,'lose');}
 assert.equal(petAct(pet(),{type:'play',pick:'rock'},t0,()=>0,0).result,'draw','no luck: the pet throws what the dice say');
 let mine=0,theirs=0,wins=0;const N=60;
 for(let i=0;i<N;i++){const b=newBattle(pet(),pet(),{},{me:100,foe:-100});while(!b.done)battleMove(b,'attack');mine+=b.log.filter(l=>l.side==='me'&&l.miss).length;theirs+=b.log.filter(l=>l.side==='foe'&&l.miss).length;wins+=b.result==='win';}
 assert.equal(mine,0);assert.ok(theirs>N,'the unlucky side keeps missing');assert.ok(wins>N*.9,`won ${wins}/${N} mirror matches`);
 assert.ok(!JSON.stringify(newBattle(pet(),pet(),{},{me:100,foe:-100})).includes('100'),'luck is not in the battle state sent to players');});
