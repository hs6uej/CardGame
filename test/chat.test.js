import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

test('room chat is for members only, validated and rate limited; idle rooms close and tell everyone',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'card-chat-test-'));
 const child=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:'31990',DATA_DIR:dir,ADMIN_USERNAME:'mac',ADMIN_PASSWORD:'test-admin-password',ROOM_IDLE_MS:'1500'},stdio:['ignore','pipe','pipe']});
 try{
  await new Promise((resolve,reject)=>{child.stdout.once('data',resolve);child.once('error',reject);child.once('exit',()=>reject(Error('Server exited')));});
  const call=async(path,body,cookie)=>{const r=await fetch('http://127.0.0.1:31990/api/'+path,{method:body?'POST':'GET',headers:{...(cookie?{cookie}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,body:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]};};
  const a=await call('register',{username:'alice',password:'password123'}),b=await call('register',{username:'bob',password:'password123'}),c=await call('register',{username:'carol',password:'password123'});
  assert.equal((await call('chat',{text:'hi'},a.cookie)).status,400,'needs a room');
  await call('rooms',{game:'uno',name:'คุยกัน'},a.cookie);
  let room=(await call('state',undefined,a.cookie)).body.rooms[0];
  assert.equal((await call('join',{id:room.id},b.cookie)).status,200);
  room=(await call('state',undefined,a.cookie)).body.rooms[0];
  assert.ok(room.idleLeft<=2&&room.idleLeft>=0);
  assert.deepEqual(room.chat.map(m=>m.sys&&m.text),['alice เปิดห้อง','bob เข้าห้อง']);
  assert.equal((await call('state',undefined,c.cookie)).body.rooms[0].chat,undefined,'outsiders see no chat');
  assert.equal((await call('chat',{text:'   '},b.cookie)).status,400);
  assert.equal((await call('chat',{text:'สวัสดี\u0007 ทุกคน '+'x'.repeat(400)},b.cookie)).status,200);
  room=(await call('state',undefined,a.cookie)).body.rooms[0];const m=room.chat.at(-1);
  assert.equal(m.by,b.body.user.id);assert.equal(m.name,'bob');assert.equal(m.text.length,300);assert.ok(m.text.startsWith('สวัสดี  ทุกคน'));assert.ok(m.id>0&&m.at>0);
  let limited=0;for(let i=0;i<32;i++)if((await call('chat',{text:'spam '+i},b.cookie)).status===429)limited++;
  assert.ok(limited>0,'rate limited');
  const n=(await call('state',undefined,a.cookie)).body.rooms[0].chat.length;assert.ok(n>=30&&n<=60,'30 messages got through, view capped at 60: '+n);
  // Activity (a chat message) keeps the room alive; silence closes it and everyone is told once.
  await sleep(900);assert.equal((await call('chat',{text:'ยังอยู่'},a.cookie)).status,200);
  await sleep(900);assert.equal((await call('state',undefined,a.cookie)).body.rooms.length,1,'recent chat kept the room open');
  await sleep(1700);
  const after=(await call('state',undefined,a.cookie)).body;assert.equal(after.rooms.length,0);assert.match(after.notice,/ปิด/);
  assert.equal((await call('state',undefined,a.cookie)).body.notice,undefined,'notice is delivered once');
  assert.match((await call('state',undefined,b.cookie)).body.notice||'',/ปิด/);
  // A running game with a bot closes the same way and pays nothing.
  await call('rooms',{game:'pok',name:'idle game'},a.cookie);await call('bot',{action:'add',level:'easy'},a.cookie);assert.equal((await call('start',{},a.cookie)).status,200);
  await sleep(1800);const gone=(await call('state',undefined,a.cookie)).body;assert.equal(gone.rooms.length,0);assert.equal(gone.user.credits,1000);
 }finally{child.kill();await rm(dir,{recursive:true,force:true});}
});
