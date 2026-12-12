import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {start,act} from '../game.js';
import {snakesAct} from '../snakes-game.js';
const SB=globalThis.SnakesBoard,R=globalThis.CheckersRules;

test('snakes board has distinct ladder and snake ends and a zigzag layout',()=>{const ends=[...Object.entries(SB.LADDERS),...Object.entries(SB.SNAKES)].flat().map(Number);
 assert.equal(new Set(ends).size,ends.length);for(const [a,b] of Object.entries(SB.LADDERS))assert.ok(b>+a);for(const [a,b] of Object.entries(SB.SNAKES))assert.ok(b<+a);
 assert.ok(!ends.includes(100)&&!ends.includes(1));assert.deepEqual(SB.xy(1),[5,95]);assert.deepEqual(SB.xy(10),[95,95]);assert.deepEqual(SB.xy(11),[95,85]);assert.deepEqual(SB.xy(100),[5,5]);
 assert.deepEqual(SB.path(97,5),[98,99,100,99,98]);});
test('snakes rolls climb ladders, slide down snakes, repeat on six and need an exact finish',()=>{const g=start('snakes',['a','b']);
 assert.throws(()=>act(g,'b',{type:'roll'}),/ยังไม่ถึงตา/);assert.throws(()=>snakesAct(g,'a',{type:'jump'},3));
 snakesAct(g,'a',{type:'roll'},3);assert.equal(g.pos.a,22);assert.equal(g.last.via,'ladder');assert.equal(g.turn,1);
 snakesAct(g,'b',{type:'roll'},6);assert.equal(g.pos.b,6);assert.equal(g.turn,1);assert.equal(g.last.again,true);
 snakesAct(g,'b',{type:'roll'},2);assert.equal(g.pos.b,30);assert.equal(g.turn,0);
 g.pos.a=45;snakesAct(g,'a',{type:'roll'},2);assert.equal(g.pos.a,19);assert.equal(g.last.via,'snake');
 g.pos.b=97;snakesAct(g,'b',{type:'roll'},5);assert.equal(g.last.land,98);assert.equal(g.pos.b,79);assert.equal(g.done,false);
 g.pos.a=96;snakesAct(g,'a',{type:'roll'},4);assert.equal(g.done,true);assert.deepEqual(g.winners,['a']);assert.equal(g.rolls.a,3);});

const empty=()=>Array(64).fill(null),sq=(r,c)=>r*8+c;
const ck=(pieces,turn=0)=>{const g=start('checkers',['a','b']);g.board=empty();for(const [r,c,p,k] of pieces)g.board[sq(r,c)]={p,k:!!k};g.turn=turn;return g;};
test('checkers opens with eight men a side on dark squares and seven opening moves',()=>{const b=R.setup();assert.equal(R.count(b,0),8);assert.equal(R.count(b,1),8);
 b.forEach((x,i)=>{if(x)assert.equal(((i>>3)+(i&7))%2,1);});assert.equal(R.moves(b,0).length,7);assert.equal(R.moves(b,1).length,7);
 assert.throws(()=>start('checkers',['a','b','c']),/2 คน/);});
test('checkers men move forward only and capturing is compulsory',()=>{const g=ck([[5,2,0],[4,3,1],[5,6,0],[0,1,1]]);
 assert.throws(()=>act(g,'a',{type:'move',from:sq(5,6),to:sq(4,7)}),/ต้องกิน/);assert.throws(()=>act(g,'b',{type:'move',from:sq(0,1),to:sq(1,0)}),/ยังไม่ถึงตา/);
 act(g,'a',{type:'move',from:sq(5,2),to:sq(3,4)});assert.equal(g.board[sq(4,3)],null);assert.equal(g.taken.a,1);assert.equal(g.turn,1);
 assert.throws(()=>act(g,'b',{type:'move',from:sq(0,1),to:sq(0,3)}));
 const h=ck([[4,3,0],[5,2,1]],1);assert.deepEqual(R.moves(h.board,1).map(m=>m.to),[sq(6,1),sq(6,3)],'men never capture backwards');});
test('checkers chains captures with the same piece and crowns end the turn',()=>{let g=ck([[6,1,0],[5,2,1],[3,4,1],[1,6,1],[0,1,1]]);
 act(g,'a',{type:'move',from:sq(6,1),to:sq(4,3)});assert.equal(g.chain,sq(4,3));assert.equal(g.turn,0);
 assert.throws(()=>act(g,'a',{type:'move',from:sq(4,3),to:sq(3,2)}),/กินต่อ/);
 act(g,'a',{type:'move',from:sq(4,3),to:sq(2,5)});act(g,'a',{type:'move',from:sq(2,5),to:sq(0,7)});
 assert.equal(g.board[sq(0,7)].k,true);assert.equal(g.last.crowned,true);assert.equal(g.chain,null);assert.equal(g.turn,1);assert.equal(g.taken.a,3);
 g=ck([[2,1,0],[1,2,1],[1,4,1],[7,0,1]]);act(g,'a',{type:'move',from:sq(2,1),to:sq(0,3)});assert.equal(g.board[sq(0,3)].k,true);assert.equal(g.turn,1,'a freshly crowned man does not keep capturing');});
test('checkers kings fly and land right behind the piece they take',()=>{const g=ck([[7,0,0,1],[3,4,1],[0,1,1]]);
 assert.deepEqual(R.moves(g.board,0),[{from:sq(7,0),to:sq(2,5),cap:sq(3,4)}]);
 const open=ck([[7,0,0,1],[0,1,1]]);assert.equal(R.moves(open.board,0).length,7);
 const blocked=ck([[7,0,0,1],[3,4,1],[2,5,1],[0,1,1]]);assert.ok(R.moves(blocked.board,0).every(m=>m.cap===null));});
test('checkers ends when a side has no pieces or no moves, and draws after 40 quiet moves',()=>{let g=ck([[3,2,0],[2,3,1]]);act(g,'a',{type:'move',from:sq(3,2),to:sq(1,4)});
 assert.equal(g.done,true);assert.deepEqual(g.winners,['a']);assert.match(g.message,/หมดกระดาน/);
 g=ck([[2,3,0],[1,0,0],[3,0,0],[0,1,1],[7,6,1]]);g.turn=0;act(g,'a',{type:'move',from:sq(3,0),to:sq(2,1)});assert.equal(g.done,false);
 g=ck([[7,0,0,1],[0,7,1,1]]);g.quiet=39;act(g,'a',{type:'move',from:sq(7,0),to:sq(6,1)});assert.equal(g.done,true);assert.deepEqual(g.winners,[]);assert.match(g.message,/เสมอ/);});

test('a checkers room seats two players and plays a bot through the API',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'card-board-test-'));
 const child=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:'31991',DATA_DIR:dir,ADMIN_USERNAME:'mac',ADMIN_PASSWORD:'test-admin-password'},stdio:['ignore','pipe','pipe']});
 try{
  await new Promise((resolve,reject)=>{child.stdout.once('data',resolve);child.once('error',reject);child.once('exit',()=>reject(Error('Server exited')));});
  const call=async(path,body,cookie)=>{const r=await fetch('http://127.0.0.1:31991/api/'+path,{method:body?'POST':'GET',headers:{...(cookie?{cookie}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,body:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]};};
  const a=await call('guest',{}),b=await call('guest',{}),c=await call('guest',{});
  await call('rooms',{game:'checkers'},a.cookie);let room=(await call('state',undefined,a.cookie)).body.rooms[0];assert.equal(room.max,2);
  assert.equal((await call('start',{},a.cookie)).status,400);
  assert.equal((await call('join',{id:room.id},b.cookie)).status,200);assert.equal((await call('join',{id:room.id},c.cookie)).status,400);
  assert.equal((await call('bot',{action:'add'},a.cookie)).status,400,'full at two');
  await call('leave',{},b.cookie);assert.equal((await call('bot',{action:'add',level:'medium'},a.cookie)).status,200);
  assert.equal((await call('start',{},a.cookie)).status,200);
  assert.equal((await call('action',{type:'move',from:49,to:33},a.cookie)).status,400);
  assert.equal((await call('action',{type:'move',from:49,to:40},a.cookie)).status,200);
  for(let i=0;i<20;i++){room=(await call('state',undefined,a.cookie)).body.rooms[0];if(room.state.turn===0)break;await new Promise(r=>setTimeout(r,300));}
  assert.equal(room.state.turn,0,'bot replied');assert.equal(room.state.seq,2);assert.equal(room.state.board.filter(Boolean).length,16);
  await call('leave',{},a.cookie);
  await call('rooms',{game:'snakes'},a.cookie);room=(await call('state',undefined,a.cookie)).body.rooms[0];assert.equal(room.max,4);
  assert.equal((await call('join',{id:room.id},b.cookie)).status,200);assert.equal((await call('start',{},a.cookie)).status,200);
  assert.equal((await call('action',{type:'roll'},b.cookie)).status,400);assert.equal((await call('action',{type:'roll'},a.cookie)).status,200);
  room=(await call('state',undefined,b.cookie)).body.rooms[0];assert.equal(room.state.last.by,a.body.user.id);assert.ok(room.state.pos[a.body.user.id]>0);
 }finally{child.kill();await rm(dir,{recursive:true,force:true});}
});
