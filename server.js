import {manageAdmin} from './admin-tools.js';
import {forumService} from './forum.js';
import {petService,adminPetList} from './pet.js';
import {setLuckResolver,luckFromConfig,luckView} from './luck.js';
import http from 'node:http';
import {readFileSync,writeFileSync,mkdirSync,existsSync,renameSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import {randomBytes,scryptSync,timingSafeEqual,randomUUID} from 'node:crypto';
import {start,act} from './game.js';
import {unoSettings} from './uno-game.js';
import {slaveSettings} from './slave-game.js';
import {pokerSettings} from './poker-game.js';
import {monopolySettings,monopolyTimeout} from './monopoly-game.js';
import {botMove,botFallback,botName,BOT_LEVELS} from './bots.js';
const GAMES=['uno','slave','pok','kaeng','maid','poker','monopoly','snakes','checkers'];
// Seats per room: most tables take four, หมากฮอส is strictly two.
const maxPlayers=r=>r.game==='checkers'?2:4;
const gameSettings=(game,s)=>game==='uno'?unoSettings(s):game==='slave'?slaveSettings(s):game==='poker'?pokerSettings(s):game==='monopoly'?monopolySettings(s):{};
const dir=resolve(process.env.DATA_DIR||'data');mkdirSync(dir,{recursive:true});const file=resolve(dir,'store.json');
let db=existsSync(file)?JSON.parse(readFileSync(file,'utf8')):{users:[],ledger:[]};
function save(){writeFileSync(file+'.tmp',JSON.stringify(db));renameSync(file+'.tmp',file);}
function password(p,salt=randomBytes(16).toString('hex')){return `${salt}:${scryptSync(p,salt,64).toString('hex')}`;}
function matches(p,hash){return timingSafeEqual(Buffer.from(password(p,hash.split(':')[0])),Buffer.from(hash));}
function addUser(username,p,role='user'){const u={id:randomUUID(),username,name:username,password:password(p),role,credits:1000,wins:0,played:0,disabled:false};db.users.push(u);save();return u;}
if(!db.users.some(u=>u.role==='admin')){if(!process.env.ADMIN_PASSWORD||process.env.ADMIN_PASSWORD.length<6)throw Error('Set ADMIN_PASSWORD to at least 6 characters');addUser(process.env.ADMIN_USERNAME||'admin',process.env.ADMIN_PASSWORD,'admin');}
const sessions=new Map(),rooms=new Map(),limits=new Map(),guests=new Map(),bots=new Map(),notices=new Map();
// Rooms close on their own when no human has acted (played, chatted, toggled anything) for this long.
const ROOM_IDLE_MS=Number(process.env.ROOM_IDLE_MS)||300000;
const touch=r=>{r.activeAt=Date.now();};
function chatPush(r,msg){r.chat.push({id:++r.chatSeq,at:Date.now(),...msg});if(r.chat.length>100)r.chat.shift();}
const chatSystem=(r,text)=>chatPush(r,{sys:true,text});
const findPlayer=id=>db.users.find(u=>u.id===id)||guests.get(id)||bots.get(id);
const isBot=id=>bots.has(id);
// Autopilot: a human asks the server to play their turns with the bot logic until they switch it off.
const isAuto=(r,id)=>!!r.auto?.has(id);
// Bots leave with the last human; the host is always a human.
function removeFromRoom(r,id){r.players=r.players.filter(p=>p!==id);r.auto?.delete(id);if(!r.players.some(p=>!isBot(p))){for(const p of r.players)bots.delete(p);clearTimeout(r.botTimer);rooms.delete(r.id);}else if(r.host===id)r.host=r.players.find(p=>!isBot(p));}
// Plays the bot (or autopilot human) whose turn it is after a short, human-looking pause, then checks for the next one.
function scheduleBots(r){clearTimeout(r.botTimer);const g=r.state;if(!g||g.done||!rooms.has(r.id))return;
 if(g.game==='poker'&&g.phase!=='betting'){if(g.phase==='result'&&isAuto(r,r.host))r.botTimer=setTimeout(()=>{if(r.state!==g||g.phase!=='result'||!isAuto(r,r.host))return;try{act(g,r.host,{type:'next'});}catch(e){console.error('auto next failed',e.message);}settle(r);scheduleBots(r);},7000);return;}
 const id=g.ids[g.turn];if(!isBot(id)&&!isAuto(r,id))return;
 r.botTimer=setTimeout(()=>{if(r.state!==g||g.done||g.ids[g.turn]!==id||!(bots.has(id)||isAuto(r,id)))return;const level=isBot(id)?bots.get(id).level:'hard';if(!isBot(id))r.autoUsed.add(id);
  try{try{act(g,id,botMove(g,id,level));}catch{act(g,id,botFallback(g,id));}}catch(e){console.error('bot move failed',e.message);}settle(r);scheduleBots(r);},700+Math.random()*700);}
// เศรษฐี turn timer: when a human lets the clock run out, the server plays the safe move for them.
function expireTurns(now){for(const r of rooms.values()){const g=r.state;if(!g||g.done||g.game!=='monopoly')continue;const id=g.ids[g.turn];if(isBot(id))continue;const a=monopolyTimeout(g,now);if(!a)continue;
 try{g.events=[];g.seq++;g.log.push({k:'timeout',by:id,n:g.seq});act(g,id,a==='bot'?botMove(g,id,'hard'):a);}catch(e){console.error('timeout move failed',e.message);g.turnAt=now;}settle(r);scheduleBots(r);}}
function closeRoom(r,reason){if(r.state&&!r.state.done){r.state.done=true;r.state.winners=[];r.state.message=reason;r.settled=true;}clearTimeout(r.botTimer);
 for(const p of r.players){if(isBot(p))bots.delete(p);else notices.set(p,`ห้อง “${r.name}” ถูกปิด: ${reason}`);}rooms.delete(r.id);}
function sweepRooms(now){for(const r of rooms.values())if(now-r.activeAt>ROOM_IDLE_MS)closeRoom(r,`ไม่มีใครเล่นนาน ${Math.max(1,Math.round(ROOM_IDLE_MS/60000))} นาที ระบบจึงปิดห้อง`);}
function leaveGuest(id){for(const r of rooms.values()){if(!r.players.includes(id))continue;if(r.state&&!r.state.done){r.state.done=true;r.state.winners=[];r.state.message='ยกเลิกรอบเนื่องจากนักท่องเที่ยวออกจากห้อง';r.settled=true;}removeFromRoom(r,id);}guests.delete(id);}
function openSession(res,u,seconds=604800){const token=randomBytes(32).toString('hex');sessions.set(token,{id:u.id,expires:Date.now()+seconds*1000});res.setHeader('Set-Cookie',`session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${seconds}${process.env.COOKIE_SECURE==='true'?'; Secure':''}`);}
const publicUser=({password,...u})=>u;
const roomPlayer=u=>({id:u.id,name:u.name,role:u.role,avatar:u.avatar||null,...(u.level?{level:u.level}:{})});
function validateAvatar(value){
 if(value===null)return null;
 if(typeof value!=='string'||value.length>350000)throw Error('รูปโปรไฟล์ใหญ่เกินไป');
 const match=value.match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/);
 if(!match)throw Error('รองรับรูป PNG, JPEG หรือ WebP เท่านั้น');
 const bytes=Buffer.from(match[2],'base64');
 const valid=match[1]==='png'?bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):match[1]==='jpeg'?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP';
 if(!valid)throw Error('ไฟล์รูปภาพไม่ถูกต้อง');
 return value;
}
function credit(u,n,reason){u.credits+=n;db.ledger.push({id:randomUUID(),userId:u.id,username:u.username,amount:n,reason,at:new Date().toISOString()});if(db.ledger.length>5000)db.ledger.shift();}
function viewRoom(r,u){const out={id:r.id,name:r.name,game:r.game,max:maxPlayers(r),host:r.host,stake:r.stake,settings:r.settings||{},players:r.players.map(id=>({...roomPlayer(findPlayer(id)),...(isAuto(r,id)?{auto:true}:{})})),status:r.state?(r.state.done?'finished':'playing'):'waiting'};out.idleLeft=Math.max(0,Math.round((ROOM_IDLE_MS-(Date.now()-r.activeAt))/1000));if(r.players.includes(u.id))out.chat=r.chat.slice(-60);if(r.players.includes(u.id)&&r.state){const {deck,discard,hands,...state}=r.state;out.state={...state,hands:Object.fromEntries(Object.entries(hands).map(([id,h])=>[id,id===u.id||r.state.done?h:h.map(()=>({hidden:true}))]))};if(state.game==='monopoly'&&state.settings?.turnSeconds&&!state.done)out.state.turnLeft=Math.max(0,Math.round(state.settings.turnSeconds-(Date.now()-state.turnAt)/1000));}return out;}
function settle(r){if(!r.state.done||r.settled)return;r.settled=true;if(r.players.some(isBot)){r.state.message+=' • เล่นกับบอท ไม่นับเครดิต';return;}const auto=[...(r.autoUsed||[])].filter(id=>r.players.includes(id));
 for(const id of r.players){const u=findPlayer(id);u.played++;if(r.state.winners.includes(id)&&!auto.includes(id)){u.wins++;if(u.role!=='guest')credit(u,100,'รางวัลชนะ '+r.game);}}
 if(auto.length)r.state.message+=` • ${auto.map(id=>findPlayer(id)?.name||'ผู้เล่น').join(', ')} ใช้เล่นอัตโนมัติ ไม่นับเครดิต`;save();}
// ค่าดวง: every game module asks luck.js, which reads the admin's settings from the store.
setLuckResolver((game,id)=>luckFromConfig(db.luck,game,id,bots.has(id)?'bots':guests.has(id)?'guests':null));
const handleForum=forumService(db,save);
const handlePet=petService(db,save,{notify:(id,text)=>notices.set(id,text)});
const server=http.createServer(async(req,res)=>{res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Frame-Options','DENY');res.setHeader('Referrer-Policy','same-origin');res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self'; script-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'");const send=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));};try{const url=new URL(req.url,'http://localhost');if(url.pathname==='/health')return send(200,{ok:true});if(!url.pathname.startsWith('/api/')){if(req.method!=='GET')return send(405,{error:'Method not allowed'});const files={'/':'index.html','/app.js':'app.js','/style.css':'style.css','/tokens.css':'tokens.css','/slave-rules.js':'slave-rules.js','/slave-selection.js':'slave-selection.js','/cards.js':'cards.js','/cards.css':'cards.css','/theme.css':'theme.css','/forum.js':'forum.js','/admin-tools.js':'admin-tools.js','/uno.js':'uno.js','/uno.css':'uno.css','/slave.js':'slave.js','/slave.css':'slave.css','/poker.js':'poker.js','/pok.js':'pok.js','/bots-ui.js':'bots-ui.js','/lobby.css':'lobby.css','/pok.css':'pok.css','/kaeng.js':'kaeng.js','/kaeng.css':'kaeng.css','/maid.js':'maid.js','/maid.css':'maid.css','/snakes-board.js':'snakes-board.js','/snakes.js':'snakes.js','/snakes.css':'snakes.css','/checkers-rules.js':'checkers-rules.js','/checkers.js':'checkers.js','/checkers.css':'checkers.css','/poker-rules.js':'poker-rules.js','/poker.css':'poker.css','/monopoly-board.js':'monopoly-board.js','/monopoly.js':'monopoly.js','/monopoly.css':'monopoly.css','/chat.js':'chat.js','/pet.js':'pet.js','/pet.css':'pet.css','/chat.css':'chat.css'};const p=files[url.pathname];if(!p)return send(404,{error:'Not found'});res.setHeader('Content-Type',{'html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8'}[extname(p)]||'text/html; charset=utf-8');return res.end(readFileSync(resolve('public',p)));}
 if(req.method==='POST'&&req.headers.origin&&req.headers.origin!==`http://${req.headers.host}`&&req.headers.origin!==`https://${req.headers.host}`)return send(403,{error:'Origin rejected'});
 const ip=req.socket.remoteAddress;const now=Date.now();let rate=limits.get(ip);if(!rate||rate.until<now){rate={n:0,until:now+60000};limits.set(ip,rate);}if(++rate.n>500)return send(429,{error:'คำขอถี่เกินไป กรุณารอสักครู่'});
 let body={};if(req.method==='POST'){let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>(url.pathname==='/api/profile'?400000:16384))return send(413,{error:'ข้อมูลใหญ่เกินไป'});}try{body=JSON.parse(raw||'{}');}catch{return send(400,{error:'ข้อมูลไม่ถูกต้อง'});}}
 const token=req.headers.cookie?.match(/(?:^|; )session=([a-f0-9]+)/)?.[1];const session=sessions.get(token);let user=session&&session.expires>now?findPlayer(session.id):null;
 if(user?.disabled)user=null;
 const route=url.pathname;
 if(req.method==='POST'&&route==='/api/guest'){
  if(user)return send(200,{user:publicUser(user)});
  const guestKey='guest:'+ip;let rate=limits.get(guestKey);if(!rate||rate.until<now){rate={n:0,until:now+60000};limits.set(guestKey,rate);}if(++rate.n>15||guests.size>=1000)return send(429,{error:'กรุณารอสักครู่แล้วลองใหม่'});
  const id=randomUUID();user={id,name:'นักท่องเที่ยว '+randomBytes(3).toString('hex').toUpperCase(),role:'guest',wins:0,played:0};guests.set(id,user);openSession(res,user,86400);return send(200,{user:publicUser(user)});
 }
 if(req.method==='POST'&&['/api/login','/api/register'].includes(route)){const authKey='auth:'+ip;let ar=limits.get(authKey);if(!ar||ar.until<now){ar={n:0,until:now+60000};limits.set(authKey,ar);}if(++ar.n>15)return send(429,{error:'ลองเข้าสู่ระบบใหม่ในหนึ่งนาที'});const {username,password:p}=body;if(typeof username!=='string'||typeof p!=='string'||p.length>128)throw Error('ข้อมูลเข้าสู่ระบบไม่ถูกต้อง');if(route.endsWith('register')){if(!/^[a-zA-Z0-9_]{3,24}$/.test(username)||p.length<8)throw Error('ชื่อใช้ a-z, 0-9 หรือ _ จำนวน 3–24 ตัว และรหัสผ่านอย่างน้อย 8 ตัว');if(db.users.some(u=>u.username.toLowerCase()===username.toLowerCase()))throw Error('ชื่อผู้ใช้นี้ถูกใช้แล้ว');user=addUser(username,p);}else{user=db.users.find(u=>u.username.toLowerCase()===username.toLowerCase());if(!user||user.disabled||!matches(p,user.password))return send(401,{error:'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง'});}if(session&&guests.has(session.id)){leaveGuest(session.id);sessions.delete(token);}openSession(res,user);return send(200,{user:publicUser(user)});}
 if(!user)return send(401,{error:'กรุณาเข้าสู่ระบบ'});
 if(handleForum(req,url,body,user,send))return;
 if(handlePet(req,url,body,user,send))return;
 if(req.method==='GET'&&route==='/api/state'){expireTurns(now);sweepRooms(now);const notice=notices.get(user.id);notices.delete(user.id);return send(200,{user:publicUser(user),rooms:[...rooms.values()].map(r=>viewRoom(r,user)),ledger:db.ledger.filter(l=>l.userId===user.id).slice(-30).reverse(),...(notice?{notice}:{})});}
 if(req.method==='GET'&&route==='/api/admin'){
  if(user.role!=='admin')return send(403,{error:'เฉพาะแอดมิน'});
  const q=(url.searchParams.get('q')||'').trim().toLowerCase().slice(0,100);
  const requestedPage=Number(url.searchParams.get('page')||1);
  const pageSize=Number(url.searchParams.get('pageSize')||10);
  if(!Number.isSafeInteger(requestedPage)||requestedPage<1||![10,25,50].includes(pageSize))throw Error('ข้อมูลแบ่งหน้าไม่ถูกต้อง');
  const filtered=db.users.filter(u=>u.username.toLowerCase().includes(q)||u.name.toLowerCase().includes(q));
  const total=filtered.length,pages=Math.max(1,Math.ceil(total/pageSize)),page=Math.min(requestedPage,pages);
  return send(200,{users:filtered.slice((page-1)*pageSize,page*pageSize).map(publicUser),total,totalUsers:db.users.length,page,pageSize,pages,rooms:[...rooms.values()].map(r=>viewRoom(r,user)),ledger:db.ledger.slice(-100).reverse(),luck:luckView(db),pets:adminPetList(db)});
 }
 if(req.method!=='POST')return send(404,{error:'Not found'});
 if(route==='/api/logout'){if(user.role==='guest')leaveGuest(user.id);sessions.delete(token);res.setHeader('Set-Cookie','session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');return send(200,{ok:true});}
 if(route==='/api/profile'){if(user.role==='guest')return send(403,{error:'กรุณาเข้าสู่ระบบสมาชิกเพื่อใช้โปรไฟล์'});if(typeof body.name!=='string'||!body.name.trim()||body.name.length>40)throw Error('ชื่อแสดงผลต้องยาว 1–40 ตัว');const avatar=body.avatar===undefined?user.avatar:validateAvatar(body.avatar);user.name=body.name.trim();user.avatar=avatar;save();}
 else if(route==='/api/password'){
  if(user.role==='guest')return send(403,{error:'เฉพาะบัญชีสมาชิก'});
  const key='password:'+user.id;let limit=limits.get(key);if(!limit||limit.until<now){limit={n:0,until:now+60000};limits.set(key,limit);}if(++limit.n>10)return send(429,{error:'กรุณารอหนึ่งนาทีแล้วลองใหม่'});
  if(typeof body.currentPassword!=='string'||body.currentPassword.length>128||!matches(body.currentPassword,user.password))throw Error('รหัสผ่านเดิมไม่ถูกต้อง');
  if(typeof body.password!=='string'||body.password.length<8||body.password.length>128)throw Error('รหัสผ่านใหม่ต้องยาว 8–128 ตัว');
  if(body.password!==body.confirmPassword)throw Error('รหัสผ่านยืนยันไม่ตรงกัน');
  user.password=password(body.password);save();
  for(const [key,value]of sessions)if(value.id===user.id)sessions.delete(key);
  openSession(res,user);
 }
 else if(route==='/api/rooms'){if([...rooms.values()].some(r=>r.players.includes(user.id)))throw Error('ออกจากห้องเดิมก่อน');if(rooms.size>=100)throw Error('ห้องเต็มระบบ');if(!GAMES.includes(body.game))throw Error('เลือกเกม');const name=String(body.name||'โต๊ะของ '+user.name).trim().slice(0,50);const id=randomBytes(4).toString('hex').toUpperCase();rooms.set(id,{id,name,game:body.game,host:user.id,players:[user.id],stake:0,settings:gameSettings(body.game,body.settings),auto:new Set(),autoUsed:new Set(),activeAt:now,chat:[],chatSeq:0});chatSystem(rooms.get(id),`${user.name} เปิดห้อง`);}
 else if(route==='/api/join'){const r=rooms.get(String(body.id).toUpperCase());if(!r)throw Error('ไม่พบห้อง');if([...rooms.values()].some(x=>x.players.includes(user.id)))throw Error('ออกจากห้องเดิมก่อน');if(r.state||r.players.length>=maxPlayers(r))throw Error('ห้องกำลังเล่นหรือเต็มแล้ว');r.players.push(user.id);touch(r);chatSystem(r,`${user.name} เข้าห้อง`);}
 else if(['/api/leave','/api/start','/api/action','/api/settings','/api/bot','/api/auto','/api/chat'].includes(route)){const r=[...rooms.values()].find(r=>r.players.includes(user.id));if(!r)throw Error('คุณยังไม่ได้เข้าห้อง');touch(r);if(route==='/api/chat'){
  const text=String(body.text??'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,300);if(!text)throw Error('พิมพ์ข้อความก่อน');
  const key='chat:'+user.id;let cl=limits.get(key);if(!cl||cl.until<now){cl={n:0,until:now+60000};limits.set(key,cl);}if(++cl.n>30)return send(429,{error:'ส่งข้อความถี่เกินไป พักสักครู่'});
  chatPush(r,{by:user.id,name:user.name,text});}else if(route==='/api/leave'){chatSystem(r,`${user.name} ออกจากห้อง`);if(r.state&&!r.state.done){r.state.done=true;r.state.message='ยกเลิกรอบเนื่องจากผู้เล่นออกจากห้อง';r.state.winners=[];r.settled=true;}removeFromRoom(r,user.id);}else if(route==='/api/start'){if(r.host!==user.id)throw Error('เฉพาะเจ้าของห้อง');if(r.players.length<2)throw Error('ต้องมีผู้เล่นอย่างน้อย 2 คน');if(r.state&&!r.state.done)throw Error('เกมยังไม่จบ');r.state=start(r.game,[...r.players],r.settings,r.state?.ranks);r.settled=false;r.autoUsed=new Set();chatSystem(r,'เริ่มรอบใหม่แล้ว');settle(r);scheduleBots(r);}else if(route==='/api/auto'){if(body.on===true){if(!r.auto.has(user.id))chatSystem(r,`${user.name} เปิดเล่นอัตโนมัติ`);r.auto.add(user.id);}else if(body.on===false){if(r.auto.has(user.id))chatSystem(r,`${user.name} กลับมาเล่นเองแล้ว`);r.auto.delete(user.id);}else throw Error('เลือกเปิดหรือปิดเล่นอัตโนมัติ');scheduleBots(r);}else if(route==='/api/bot'){if(r.host!==user.id)throw Error('เฉพาะเจ้าของห้อง');if(r.state&&!r.state.done)throw Error('เพิ่มหรือเอาบอทออกได้ตอนเกมยังไม่เริ่มหรือจบรอบแล้ว');
  if(body.action==='add'){if(r.players.length>=maxPlayers(r))throw Error('ห้องเต็มแล้ว');const level=Object.hasOwn(BOT_LEVELS,body.level)?body.level:'medium';const id='bot-'+randomBytes(6).toString('hex');bots.set(id,{id,name:'🤖 '+botName(r.players.map(p=>findPlayer(p)?.name||'')),role:'bot',level,played:0,wins:0});r.players.push(id);}
  else if(body.action==='remove'){if(!isBot(body.id)||!r.players.includes(body.id))throw Error('ไม่พบบอทในห้องนี้');r.players=r.players.filter(p=>p!==body.id);bots.delete(body.id);}
  else throw Error('เลือกเพิ่มหรือเอาบอทออก');}else if(route==='/api/settings'){if(r.host!==user.id)throw Error('เฉพาะเจ้าของห้อง');if(r.state&&!r.state.done)throw Error('เปลี่ยนการตั้งค่าได้เมื่อเกมยังไม่เริ่มหรือจบรอบแล้ว');if(['pok','kaeng','maid','snakes','checkers'].includes(r.game))throw Error('เกมนี้ไม่มีการตั้งค่า');r.settings=gameSettings(r.game,body.settings);}else{if(!r.state)throw Error('ยังไม่เริ่มเกม');act(r.state,user.id,body);settle(r);scheduleBots(r);}}
 else if(route==='/api/admin'){if(user.role!=='admin')return send(403,{error:'เฉพาะแอดมิน'});if(manageAdmin({db,rooms,sessions,save},body,user))return send(200,{ok:true});const u=db.users.find(u=>u.id===body.id);if(!u)throw Error('ไม่พบผู้ใช้');if(body.action==='credit'){if(!Number.isSafeInteger(body.amount)||Math.abs(body.amount)>1000000||u.credits+body.amount<0)throw Error('จำนวนเครดิตไม่ถูกต้อง');credit(u,body.amount,`แอดมิน ${user.username}: ${String(body.reason||'ปรับเครดิต').slice(0,100)}`);}else if(body.action==='disable'){if(u.role==='admin')throw Error('ระงับบัญชีแอดมินไม่ได้');if([...rooms.values()].some(r=>r.players.includes(u.id)))throw Error('ผู้เล่นยังอยู่ในห้อง');u.disabled=!u.disabled;}else if(body.action==='password'){
  if(u.role==='admin')throw Error('เมนูนี้เปลี่ยนรหัสผ่านได้เฉพาะสมาชิก');
  if(typeof body.password!=='string'||body.password.length<8||body.password.length>128)throw Error('รหัสผ่านต้องยาว 8–128 ตัว');
  if(body.password!==body.confirmPassword)throw Error('รหัสผ่านยืนยันไม่ตรงกัน');
  u.password=password(body.password);
  save();
  for(const [key,value] of sessions)if(value.id===u.id)sessions.delete(key);
  return send(200,{ok:true});
 }else throw Error('คำสั่งไม่ถูกต้อง');save();}
 else return send(404,{error:'Not found'});send(200,{ok:true});
 }catch(e){send(400,{error:e.message||'เกิดข้อผิดพลาด'});}});
server.listen(Number(process.env.PORT||3000),'0.0.0.0',()=>console.log(`Card Club on port ${process.env.PORT||3000}`));
setInterval(()=>{const now=Date.now();for(const [k,v]of sessions)if(v.expires<now){sessions.delete(k);if(guests.has(v.id))leaveGuest(v.id);}for(const [k,v]of limits)if(v.until<now)limits.delete(k);},60000).unref();
setInterval(()=>sweepRooms(Date.now()),15000).unref();
