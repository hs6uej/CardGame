import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {start,act} from '../game.js';
import {botMove} from '../bots.js';

test('every game finishes with only bots at every level',()=>{
 for(const game of ['uno','slave','pok','kaeng','maid','snakes','checkers','poker','monopoly'])for(const level of ['easy','medium','hard']){
  const ids=game==='checkers'?['x','y']:['x','y','z'],g=start(game,ids,game==='poker'?{startChips:500,smallBlind:25,blindUp:5,maxHands:10}:game==='monopoly'?{maxRounds:15}:{});let n=0;
  while(!g.done&&n++<6000){if(game==='poker'&&g.phase==='result'){act(g,'x',{type:'next'});continue;}const id=g.ids[g.turn];act(g,id,botMove(g,id,level));}
  assert.ok(g.done,`${game} ${level} finished`);}
});

test('host adds bots, bots play their own turns, and nobody gets credits',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'card-bot-test-'));
 const child=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:'31988',DATA_DIR:dir,ADMIN_USERNAME:'mac',ADMIN_PASSWORD:'test-admin-password'},stdio:['ignore','pipe','pipe']});
 try{
  await new Promise((resolve,reject)=>{child.stdout.once('data',resolve);child.once('error',reject);child.once('exit',()=>reject(Error('Server exited')));});
  const call=async(path,body,cookie)=>{const r=await fetch('http://127.0.0.1:31988/api/'+path,{method:body?'POST':'GET',headers:{...(cookie?{cookie}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,body:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]};};
  const a=await call('register',{username:'solo',password:'password123'}),b=await call('guest',{});
  await call('rooms',{game:'pok'},a.cookie);
  assert.equal((await call('bot',{action:'add',level:'hard'},a.cookie)).status,200);
  assert.equal((await call('bot',{action:'add',level:'nope'},a.cookie)).status,200);
  let room=(await call('state',undefined,a.cookie)).body.rooms[0];
  const botsIn=room.players.filter(p=>p.role==='bot');assert.equal(botsIn.length,2);assert.deepEqual(botsIn.map(p=>p.level),['hard','medium']);
  assert.equal((await call('join',{id:room.id},b.cookie)).status,200);
  assert.equal((await call('bot',{action:'add'},b.cookie)).status,400);
  assert.equal((await call('bot',{action:'add'},a.cookie)).status,400);
  assert.equal((await call('bot',{action:'remove',id:botsIn[1].id},a.cookie)).status,200);
  await call('start',{},a.cookie);
  for(let i=0;i<40;i++){room=(await call('state',undefined,a.cookie)).body.rooms[0];if(room.state.done)break;const turn=room.state.ids[room.state.turn];
   if(turn===a.body.user.id)await call('action',{type:'stand'},a.cookie);else if(turn===b.body.user.id)await call('action',{type:'stand'},b.cookie);else await new Promise(r=>setTimeout(r,500));}
  assert.equal(room.state.done,true);assert.match(room.state.message,/บอท/);
  const me=(await call('state',undefined,a.cookie)).body.user;assert.equal(me.credits,1000);assert.equal(me.played,0);
  assert.equal((await call('leave',{},b.cookie)).status,200);assert.equal((await call('leave',{},a.cookie)).status,200);
  assert.equal((await call('state',undefined,a.cookie)).body.rooms.length,0);
 }finally{child.kill();await rm(dir,{recursive:true,force:true});}
});
