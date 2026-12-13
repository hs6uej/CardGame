import {randomUUID,randomBytes,scryptSync} from 'node:crypto';
import {setLuck} from './luck.js';
import {adminPetEdit} from './pet.js';
export function manageAdmin({db,rooms,sessions,save},body,actor){
 const actions=['create-user','role','delete-user','kick','close-room','luck','pet'];
 if(!actions.includes(body.action))return false;
 if(actor.role!=='admin')throw Error('เฉพาะแอดมิน');
 if(body.action==='luck'){setLuck(db,body);save();return true;}
 if(body.action==='pet'){adminPetEdit(db,body);save();return true;}
 if(body.action==='create-user'){
  const username=typeof body.username==='string'?body.username.trim():'';
  const name=typeof body.name==='string'?body.name.trim():'';
  if(!/^[a-zA-Z0-9_]{3,24}$/.test(username))throw Error('ชื่อผู้ใช้ต้องเป็น a-z, 0-9 หรือ _ จำนวน 3–24 ตัว');
  if(!name||name.length>40)throw Error('ชื่อแสดงผลต้องยาว 1–40 ตัว');
  if(typeof body.password!=='string'||body.password.length<8||body.password.length>128)throw Error('รหัสผ่านต้องยาว 8–128 ตัว');
  if(body.password!==body.confirmPassword)throw Error('รหัสผ่านยืนยันไม่ตรงกัน');
  if(db.users.some(u=>u.username.toLowerCase()===username.toLowerCase()))throw Error('ชื่อผู้ใช้นี้ถูกใช้แล้ว');
  const salt=randomBytes(16).toString('hex');
  db.users.push({id:randomUUID(),username,name,password:salt+':'+scryptSync(body.password,salt,64).toString('hex'),role:'user',credits:1000,wins:0,played:0,disabled:false});
  save();return true;
 }
 const removePlayer=(room,id)=>{if(room.state&&!room.state.done){room.state.done=true;room.state.winners=[];room.state.message='แอดมินนำผู้เล่นออก จึงยกเลิกรอบนี้';room.settled=true;}room.players=room.players.filter(p=>p!==id);if(!room.players.length)rooms.delete(room.id);else if(room.host===id)room.host=room.players[0];};
 if(['role','delete-user'].includes(body.action)){
  const target=db.users.find(u=>u.id===body.id);if(!target)throw Error('ไม่พบสมาชิก');
  if(body.action==='role'&&!['admin','user'].includes(body.role))throw Error('เลือกสิทธิ์ admin หรือ user');
  const removingAdmin=target.role==='admin'&&(body.action==='delete-user'||body.role==='user');
  if(removingAdmin&&!target.disabled&&db.users.filter(u=>u.role==='admin'&&!u.disabled).length<=1)throw Error('ต้องเหลือแอดมินที่ใช้งานได้อย่างน้อย 1 คน');
  if(body.action==='role')target.role=body.role;
  else {for(const room of rooms.values())if(room.players.includes(target.id))removePlayer(room,target.id);db.users=db.users.filter(u=>u.id!==target.id);if(db.luck?.users)delete db.luck.users[target.id];if(db.pets)delete db.pets[target.id];}
  for(const [token,s]of sessions)if(s.id===target.id)sessions.delete(token);
  save();return true;
 }
 const room=rooms.get(body.roomId);if(!room)throw Error('ไม่พบห้อง');
 if(body.action==='close-room')rooms.delete(room.id);
 else {if(!room.players.includes(body.id))throw Error('ผู้เล่นไม่ได้อยู่ในห้องนี้');removePlayer(room,body.id);}
 return true;
}
