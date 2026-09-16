import {randomUUID} from 'node:crypto';
export function forumService(db,save){
 if(!db.forum){db.forum={categories:[{id:'friends',name:'หาเพื่อน'},{id:'general',name:'เรื่องทั่วไป'}],topics:[],replies:[]};save();}
 const f=db.forum;
 const author=id=>{const u=db.users.find(u=>u.id===id);return {id,name:u?.name||'สมาชิก',avatar:u?.avatar||null};};
 const text=(v,min,max)=>{if(typeof v!=='string'||v.trim().length<min||v.trim().length>max)throw Error(`กรุณากรอกข้อความ ${min}–${max} ตัวอักษร`);return v.trim();};
 const paging=(rows,url)=>{const n=Number(url.searchParams.get('page')||1);if(!Number.isSafeInteger(n)||n<1)throw Error('เลขหน้าไม่ถูกต้อง');const pages=Math.max(1,Math.ceil(rows.length/20)),page=Math.min(n,pages);return {items:rows.slice((page-1)*20,page*20),page,pages,total:rows.length};};
 return (req,url,body,user,send)=>{
  if(!url.pathname.startsWith('/api/forum'))return false;
  const id=url.searchParams.get('topic');
  if(req.method==='GET'){
   if(id){const topic=f.topics.find(t=>t.id===id&&!t.deleted);if(!topic){send(404,{error:'ไม่พบกระทู้'});return true;}const result=paging(f.replies.filter(r=>r.topicId===id&&!r.deleted),url);send(200,{topic:{...topic,author:author(topic.userId)},...result,items:result.items.map(r=>({...r,author:author(r.userId)}))});}
   else{const category=url.searchParams.get('category'),q=(url.searchParams.get('q')||'').toLowerCase().slice(0,100);const rows=f.topics.filter(t=>!t.deleted&&(!category||t.categoryId===category)&&(!q||t.title.toLowerCase().includes(q)||t.body.toLowerCase().includes(q))).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));const result=paging(rows,url);send(200,{categories:f.categories.map(c=>({...c,count:f.topics.filter(t=>!t.deleted&&t.categoryId===c.id).length})),...result,items:result.items.map(({body,...t})=>({...t,author:author(t.userId),replyCount:f.replies.filter(r=>r.topicId===t.id&&!r.deleted).length}))});}return true;
  }
  if(req.method!=='POST'){send(405,{error:'Method not allowed'});return true;}
  if(!user||user.role==='guest'){send(403,{error:'เข้าสู่ระบบสมาชิกเพื่อเขียนในกระดานสนทนา'});return true;}
  const now=new Date().toISOString();let result={ok:true};
  if(['rename-category','delete-category'].includes(body.action)){
   if(user.role!=='admin'){send(403,{error:'เฉพาะแอดมิน'});return true;}
   const category=f.categories.find(c=>c.id===body.categoryId);if(!category)throw Error('ไม่พบหมวดหมู่');
   if(body.action==='rename-category'){const name=text(body.name,2,40);if(f.categories.some(c=>c.id!==category.id&&c.name.toLowerCase()===name.toLowerCase()))throw Error('มีหมวดชื่อนี้แล้ว');category.name=name;}
   else {if(f.categories.length<=1)throw Error('ต้องเหลืออย่างน้อยหนึ่งหมวด');const topics=f.topics.filter(t=>t.categoryId===category.id);const destination=f.categories.find(c=>c.id===body.destinationId&&c.id!==category.id);if(topics.length&&!destination)throw Error('เลือกหมวดปลายทางสำหรับย้ายกระทู้');for(const t of topics)t.categoryId=destination.id;f.categories=f.categories.filter(c=>c.id!==category.id);}
  }
  else if(body.action==='category'){const name=text(body.name,2,40);if(f.categories.some(c=>c.name.toLowerCase()===name.toLowerCase()))throw Error('มีหมวดชื่อนี้แล้ว');if(f.categories.length>=100)throw Error('จำนวนหมวดหมู่เต็มแล้ว');const category={id:randomUUID(),name,userId:user.id};f.categories.push(category);result.category=category;}
  else if(body.action==='topic'){if(!f.categories.some(c=>c.id===body.categoryId))throw Error('เลือกหมวดหมู่');const title=text(body.title,3,120),content=text(body.body,1,5000);const topic={id:randomUUID(),categoryId:body.categoryId,title,body:content,userId:user.id,createdAt:now,updatedAt:now,locked:false};f.topics.push(topic);result.id=topic.id;}
  else {const topic=f.topics.find(t=>t.id===body.topicId&&!t.deleted);if(!topic)throw Error('ไม่พบกระทู้');if(body.action==='reply'){if(topic.locked)throw Error('กระทู้นี้ปิดรับคำตอบแล้ว');f.replies.push({id:randomUUID(),topicId:topic.id,userId:user.id,body:text(body.body,1,5000),createdAt:now});topic.updatedAt=now;result.replyPage=Math.ceil(f.replies.filter(r=>r.topicId===topic.id&&!r.deleted).length/20);}
   else if(body.action==='lock'){if(user.role!=='admin'){send(403,{error:'เฉพาะแอดมิน'});return true;}topic.locked=!topic.locked;}
   else if(body.action==='delete'){const target=body.replyId?f.replies.find(r=>r.id===body.replyId&&r.topicId===topic.id&&!r.deleted):topic;if(!target)throw Error('ไม่พบข้อความ');if(user.role!=='admin'&&target.userId!==user.id){send(403,{error:'จัดการได้เฉพาะข้อความของคุณ'});return true;}target.deleted=true;}
   else throw Error('คำสั่งไม่ถูกต้อง');
  }
  save();send(200,result);return true;
 };
}
