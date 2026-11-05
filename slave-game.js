// Thai Slave (ไพ่สลาฟ) with host-selectable house rules.
import './public/slave-rules.js';
export const SLAVE_DEFAULTS={endMode:'full',passLock:true,bombs:true,clubStart:true,exchange:true};
export function slaveSettings(s={}){const d=SLAVE_DEFAULTS,bool=k=>typeof s[k]==='boolean'?s[k]:d[k];
 return {endMode:['full','first'].includes(s.endMode)?s.endMode:d.endMode,passLock:bool('passLock'),bombs:bool('bombs'),clubStart:bool('clubStart'),exchange:bool('exchange')};}
const titles=n=>n===2?['คิง','สลาฟ']:n===3?['คิง','ไพร่','สลาฟ']:['คิง','ควีน','ไพร่','สลาฟ'];
export const slaveTitle=(rank,n)=>titles(n)[rank];
// prev: finishing order of the previous round, used for the king/slave card exchange.
export function slaveStart(g,deal,settings,prev){const set=g.settings=slaveSettings(settings),ids=g.ids;let i=0;
 while(deal.length)g.hands[ids[i++%ids.length]].push(deal.pop());
 const sort=()=>{for(const h of Object.values(g.hands))h.sort((a,b)=>a.rank-b.rank);};sort();
 Object.assign(g,{top:null,passed:[],finished:[],last:null,seq:0,events:[],exchange:[]});
 const ranked=set.exchange&&set.endMode==='full'&&prev?.length===ids.length&&prev.every(id=>ids.includes(id));
 if(ranked){const n=ids.length,pairs=[[prev[0],prev[n-1],n===2?1:2],...(n===4?[[prev[1],prev[2],1]]:[])];
  for(const [high,low,count] of pairs){const hh=g.hands[high],lh=g.hands[low];const up=lh.splice(lh.length-count,count),down=hh.splice(0,count);hh.push(...up);lh.push(...down);g.exchange.push({from:low,to:high,count});}
  sort();g.turn=ids.indexOf(prev[n-1]);g.message='แลกไพ่แล้ว สลาฟเริ่มก่อน';}
 else if(set.clubStart){g.turn=ids.findIndex(id=>g.hands[id].some(c=>c.rank===0));g.message='คนที่มี 3♣ เริ่มก่อน';}}
const active=g=>g.ids.filter(id=>!g.finished.includes(id));
function nextSeat(g,from,ok){for(let k=1;k<=g.ids.length;k++){const id=g.ids[(from+k)%g.ids.length];if(ok(id))return g.ids.indexOf(id);}return from;}
export function slaveAct(g,id,a){const h=g.hands[id],set=g.settings,ev=[];g.events=ev;g.seq++;
 if(a.type==='pass'){if(!g.top)throw Error('คุณเป็นคนเปิดกอง ต้องลงไพ่');g.passed.push(id);ev.push({kind:'pass',by:id});}
 else{const selected=h.filter(c=>(a.cards||[]).includes(c.id));
  if(!selected.length||selected.length>4||!selected.every(c=>c.v===selected[0].v))throw Error('ลงไพ่เดี่ยว คู่ ตอง หรือสี่ใบเลขเดียวกัน');
  if(!SlaveRules.canPlay(selected,g.top,set.bombs))throw Error(set.bombs?'ลงชุดที่ใหญ่กว่า หรือใช้ตองตบเดี่ยว / สี่ใบตบคู่':'ลงจำนวนเท่ากองและใหญ่กว่า');
  const slap=!!g.top&&selected.length!==g.top.count;
  g.top={count:selected.length,rank:Math.max(...selected.map(c=>c.rank)),label:selected.map(c=>c.label).join(' '),by:id};
  g.hands[id]=h.filter(c=>!selected.includes(c));g.last=id;if(!set.passLock)g.passed=[];
  ev.push({kind:slap?'slap':'play',by:id,count:selected.length});
  if(!g.hands[id].length){g.finished.push(id);ev.push({kind:'out',by:id,place:g.finished.length});
   if(set.endMode==='first'||active(g).length===1){g.finished.push(...active(g));g.done=true;g.winners=[g.finished[0]];g.ranks=g.finished;g.message=set.endMode==='first'?'มีผู้ชนะแล้ว!':'จบรอบ จัดอันดับครบแล้ว';return;}}}
 const alive=active(g),waiting=alive.filter(x=>x!==g.last&&!g.passed.includes(x));
 if(!waiting.length){g.top=null;g.passed=[];g.turn=alive.includes(g.last)?g.ids.indexOf(g.last):nextSeat(g,g.ids.indexOf(g.last),x=>alive.includes(x));ev.push({kind:'clear',by:g.ids[g.turn]});return;}
 g.turn=nextSeat(g,g.turn,x=>waiting.includes(x));}
