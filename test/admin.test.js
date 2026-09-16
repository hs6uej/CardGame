import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises';
import {scryptSync} from 'node:crypto';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

test('admin search, pagination, password validation and session revocation',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'card-admin-test-'));
 const hash='test-salt:'+scryptSync('old-password','test-salt',64).toString('hex');
 const users=Array.from({length:24},(_,i)=>({id:String(i),username:`member${i}`,name:i===1?'สมชาย':`Player ${i}`,password:hash,role:'user',credits:1000,wins:0,played:0,disabled:false}));
 await writeFile(join(dir,'store.json'),JSON.stringify({users,ledger:[]}));
 const child=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:'31988',DATA_DIR:dir,ADMIN_USERNAME:'admin',ADMIN_PASSWORD:'test-admin-password'},stdio:['ignore','pipe','pipe']});
 try{
  await new Promise((resolve,reject)=>{child.stdout.once('data',resolve);child.once('error',reject);child.once('exit',()=>reject(Error('Server exited')));});
  const call=async(path,body,cookie)=>{const response=await fetch('http://127.0.0.1:31988/api/'+path,{method:body?'POST':'GET',headers:{...(cookie?{cookie}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:response.status,body:await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0]};};
  const admin=await call('login',{username:'admin',password:'test-admin-password'});
  const member=await call('login',{username:'member1',password:'old-password'});
  const second=await call('login',{username:'member1',password:'old-password'});
  const first=(await call('admin',undefined,admin.cookie)).body;
  assert.equal(first.total,25);assert.equal(first.users.length,10);assert.equal(first.pages,3);
  const next=(await call('admin?page=2',undefined,admin.cookie)).body;
  assert.equal(next.users.length,10);assert.ok(!next.users.some(u=>first.users.some(x=>x.id===u.id)));
  assert.equal((await call('admin?page=999',undefined,admin.cookie)).body.page,3);
  assert.equal((await call('admin?pageSize=25',undefined,admin.cookie)).body.users.length,25);
  assert.equal((await call('admin?pageSize=50',undefined,admin.cookie)).body.pages,1);
  assert.equal((await call('admin?page=-1',undefined,admin.cookie)).status,400);
  assert.equal((await call('admin?pageSize=1000',undefined,admin.cookie)).status,400);
  const found=(await call('admin?q='+encodeURIComponent('สมชาย'),undefined,admin.cookie)).body;
  assert.equal(found.total,1);assert.equal(found.users[0].username,'member1');assert.equal(found.users[0].password,undefined);
  assert.equal((await call('admin?q=MEMBER23',undefined,admin.cookie)).body.total,1);
  const empty=(await call('admin?q=missing',undefined,admin.cookie)).body;
  assert.equal(empty.total,0);assert.equal(empty.pages,1);
  const reset={action:'password',id:'1',password:'new-password',confirmPassword:'new-password'};
  assert.equal((await call('admin',reset,member.cookie)).status,403);
  assert.equal((await call('admin',{...reset,password:'short',confirmPassword:'short'},admin.cookie)).status,400);
  assert.equal((await call('admin',{...reset,confirmPassword:'mismatch'},admin.cookie)).status,400);
  assert.equal((await call('admin',{...reset,id:admin.body.user.id},admin.cookie)).status,400);
  assert.equal((await call('state',undefined,member.cookie)).status,200);
  assert.equal((await call('admin',reset,admin.cookie)).status,200);
  assert.equal((await call('state',undefined,member.cookie)).status,401);
  assert.equal((await call('state',undefined,second.cookie)).status,401);
  assert.equal((await call('login',{username:'member1',password:'old-password'})).status,401);
  assert.equal((await call('login',{username:'member1',password:'new-password'})).status,200);
  const saved=JSON.parse(await readFile(join(dir,'store.json'),'utf8')).users.find(u=>u.id==='1');
  assert.notEqual(saved.password,hash);assert.ok(!saved.password.includes('new-password'));
  const [salt,value]=saved.password.split(':');assert.equal(value,scryptSync('new-password',salt,64).toString('hex'));
 }finally{
  const exited=new Promise(resolve=>child.once('exit',resolve));child.kill();await exited;
  await rm(dir,{recursive:true,force:true});
 }
});
