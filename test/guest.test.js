import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

test('guests play without credits, cannot use member tools, and leave cleanly',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'card-guest-test-'));
 const child=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:'31989',DATA_DIR:dir,ADMIN_USERNAME:'mac',ADMIN_PASSWORD:'test-admin-password'},stdio:['ignore','pipe','pipe']});
 try{
  await new Promise((resolve,reject)=>{child.stdout.once('data',resolve);child.once('error',reject);child.once('exit',()=>reject(Error('Server exited')));});
  const call=async(path,body,cookie)=>{const r=await fetch('http://127.0.0.1:31989/api/'+path,{method:body?'POST':'GET',headers:{...(cookie?{cookie}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,body:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]};};
  const a=await call('guest',{}),b=await call('guest',{});
  assert.equal(a.body.user.role,'guest');assert.equal(a.body.user.credits,undefined);
  assert.equal((await call('guest',{},a.cookie)).body.user.id,a.body.user.id);
  assert.equal((await call('admin',undefined,a.cookie)).status,403);
  assert.equal((await call('profile',{name:'test'},a.cookie)).status,403);
  await call('rooms',{game:'pok'},a.cookie);
  const id=(await call('state',undefined,a.cookie)).body.rooms[0].id;
  assert.equal((await call('join',{id},b.cookie)).status,200);
  await call('start',{},a.cookie);
  let state=(await call('state',undefined,a.cookie)).body;
  while(!state.rooms[0].state.done){const turn=state.rooms[0].state.ids[state.rooms[0].state.turn];await call('action',{type:'stand'},turn===a.body.user.id?a.cookie:b.cookie);state=(await call('state',undefined,a.cookie)).body;}
  assert.ok(state.rooms[0].state.winners.length);assert.equal(state.user.credits,undefined);assert.deepEqual(state.ledger,[]);
  await call('logout',{},b.cookie);
  assert.equal((await call('state',undefined,b.cookie)).status,401);
  assert.equal((await call('state',undefined,a.cookie)).body.rooms[0].players.length,1);
  const admin=await call('login',{username:'mac',password:'test-admin-password'});
  assert.equal(admin.status,200);assert.equal(admin.body.user.credits,1000);
  const members=(await call('admin',undefined,admin.cookie)).body;
  assert.equal(members.totalUsers,1);
  await call('rooms',{game:'uno'},admin.cookie);
  const guestView=(await call('state',undefined,a.cookie)).body;
  assert.ok(guestView.rooms.every(r=>r.players.every(p=>!('credits' in p))));
  const loggedIn=await call('login',{username:'mac',password:'test-admin-password'},a.cookie);
  assert.equal(loggedIn.status,200);
  assert.equal((await call('state',undefined,a.cookie)).status,401);
  assert.equal((await call('state',undefined,loggedIn.cookie)).body.rooms.length,1);
  const saved=JSON.parse(await readFile(join(dir,'store.json'),'utf8'));
  assert.equal(saved.users.length,1);assert.deepEqual(saved.ledger,[]);
 }finally{const exit=new Promise(resolve=>child.once('exit',resolve));child.kill();await exit;await rm(dir,{recursive:true,force:true});}
});
