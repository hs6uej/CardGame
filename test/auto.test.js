import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {botMove} from '../bots.js';

test('a player on autopilot is played by the server, can take back control, and earns no credit for that round',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'card-auto-test-'));
 const child=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:'31989',DATA_DIR:dir,ADMIN_USERNAME:'mac',ADMIN_PASSWORD:'test-admin-password'},stdio:['ignore','pipe','pipe']});
 try{
  await new Promise((resolve,reject)=>{child.stdout.once('data',resolve);child.once('error',reject);child.once('exit',()=>reject(Error('Server exited')));});
  const call=async(path,body,cookie)=>{const r=await fetch('http://127.0.0.1:31989/api/'+path,{method:body?'POST':'GET',headers:{...(cookie?{cookie}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,body:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]};};
  const a=await call('register',{username:'host',password:'password123'}),b=await call('register',{username:'busy',password:'password123'});
  assert.equal((await call('auto',{on:true},b.cookie)).status,400,'needs a room');
  await call('rooms',{game:'monopoly',settings:{maxRounds:15,turnSeconds:0,auction:false}},a.cookie);
  let room=(await call('state',undefined,a.cookie)).body.rooms[0];
  assert.equal((await call('join',{id:room.id},b.cookie)).status,200);
  assert.equal((await call('auto',{on:'yes'},b.cookie)).status,400);
  assert.equal((await call('auto',{on:true},b.cookie)).status,200);
  room=(await call('state',undefined,a.cookie)).body.rooms[0];
  assert.deepEqual(room.players.map(p=>!!p.auto),[false,true]);
  assert.equal((await call('start',{},a.cookie)).status,200);
  // The host plays by hand (using the bot brain on the public view); the server must keep playing for the busy player.
  let autoTurns=0,done=false;
  for(let i=0;i<400&&!done;i++){room=(await call('state',undefined,a.cookie)).body.rooms[0];const g=room.state;if(g.done){done=true;break;}
   const turn=g.ids[g.turn];
   if(turn===a.body.user.id){const r=await call('action',botMove(g,a.body.user.id,'medium'),a.cookie);if(r.status!==200)await call('action',{type:g.phase==='buy'?'skip':g.phase==='debt'?'bankrupt':'roll'},a.cookie);}
   else{autoTurns++;await new Promise(r=>setTimeout(r,250));}}
  assert.ok(done,'game finished while one player was on autopilot');
  assert.ok(autoTurns>0);
  assert.match(room.state.message,/เล่นอัตโนมัติ/);
  const busy=(await call('state',undefined,b.cookie)).body.user,host=(await call('state',undefined,a.cookie)).body.user;
  assert.equal(busy.credits,1000);assert.equal(busy.wins,0);assert.equal(busy.played,1);
  assert.equal(host.played,1);assert.equal(host.credits,room.state.winners.includes(host.id)?1100:1000);
  assert.equal((await call('auto',{on:false},b.cookie)).status,200);
  room=(await call('state',undefined,b.cookie)).body.rooms[0];assert.equal(room.players[1].auto,undefined);
  await call('leave',{},b.cookie);await call('leave',{},a.cookie);
 }finally{child.kill();await rm(dir,{recursive:true,force:true});}
});
