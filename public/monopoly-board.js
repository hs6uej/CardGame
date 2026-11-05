// เกมเศรษฐี: shared board data and pure rule helpers. Loaded by the server, the bots and the browser.
(function(){
const GROUPS={brown:{name:'น้ำตาล',color:'#9a5b2f',house:50,icon:'🕌'},lblue:{name:'ฟ้า',color:'#5bb8e6',house:50,icon:'🌾'},pink:{name:'ชมพู',color:'#d94c8a',house:100,icon:'⛰️'},orange:{name:'ส้ม',color:'#f0862c',house:100,icon:'🏖️'},red:{name:'แดง',color:'#d52b49',house:150,icon:'🎢'},yellow:{name:'เหลือง',color:'#e9c030',house:150,icon:'🏝️'},green:{name:'เขียว',color:'#1f9e5a',house:200,icon:'🏙️'},blue:{name:'น้ำเงิน',color:'#2454c5',house:200,icon:'🛍️'},rail:{name:'สถานีรถไฟ',color:'#3b3352',icon:'🚆'},util:{name:'สาธารณูปโภค',color:'#7a7390',icon:'⚡'}};
const PROPERTY_GROUPS=['brown','lblue','pink','orange','red','yellow','green','blue'];
const P=(name,group,price,rent)=>({name,type:'property',group,price,rent});
const R=name=>({name,type:'rail',group:'rail',price:200});
const BOARD=[
 {name:'เริ่มต้น',type:'go'},P('ปัตตานี','brown',60,[2,10,30,90,160,250]),{name:'โชคชะตา',type:'fate'},P('ยะลา','brown',60,[4,20,60,180,320,450]),{name:'ภาษีเงินได้',type:'tax',amount:200},
 R('สถานีหัวลำโพง'),P('นครพนม','lblue',100,[6,30,90,270,400,550]),{name:'โอกาส',type:'chance'},P('อุดรธานี','lblue',100,[6,30,90,270,400,550]),P('ขอนแก่น','lblue',120,[8,40,100,300,450,600]),
 {name:'คุก',type:'jail'},P('ลำปาง','pink',140,[10,50,150,450,625,750]),{name:'การไฟฟ้า',type:'util',group:'util',price:150},P('ลำพูน','pink',140,[10,50,150,450,625,750]),P('เชียงใหม่','pink',160,[12,60,180,500,700,900]),
 R('สถานีบางซื่อ'),P('ราชบุรี','orange',180,[14,70,200,550,750,950]),{name:'โชคชะตา',type:'fate'},P('เพชรบุรี','orange',180,[14,70,200,550,750,950]),P('หัวหิน','orange',200,[16,80,220,600,800,1000]),
 {name:'ที่จอดรถฟรี',type:'parking'},P('ระยอง','red',220,[18,90,250,700,875,1050]),{name:'โอกาส',type:'chance'},P('ชลบุรี','red',220,[18,90,250,700,875,1050]),P('พัทยา','red',240,[20,100,300,750,925,1100]),
 R('สถานีธนบุรี'),P('กระบี่','yellow',260,[22,110,330,800,975,1150]),P('สมุย','yellow',260,[22,110,330,800,975,1150]),{name:'การประปา',type:'util',group:'util',price:150},P('ภูเก็ต','yellow',280,[24,120,360,850,1025,1200]),
 {name:'เข้าคุก',type:'gotojail'},P('สีลม','green',300,[26,130,390,900,1100,1275]),P('สุขุมวิท','green',300,[26,130,390,900,1100,1275]),{name:'โชคชะตา',type:'fate'},P('สาทร','green',320,[28,150,450,1000,1200,1400]),
 R('สถานีดอนเมือง'),{name:'โอกาส',type:'chance'},P('ทองหล่อ','blue',350,[35,175,500,1100,1300,1500]),{name:'ภาษีหรูหรา',type:'tax',amount:100},P('สยาม','blue',400,[50,200,600,1400,1700,2000])];
const JAIL=10,GO_SALARY_SQUARE=0,JAIL_FINE=50;
const groupSquares=group=>BOARD.map((s,i)=>s.group===group?i:-1).filter(i=>i>=0);
const owned=(g,id)=>BOARD.map((s,i)=>g.owner[i]===id?i:-1).filter(i=>i>=0);
const fullSet=(g,id,group)=>!!group&&groupSquares(group).every(i=>g.owner[i]===id);
const countIn=(g,id,group)=>groupSquares(group).filter(i=>g.owner[i]===id).length;
// Rent owed by a visitor landing on square i with the given dice total.
function baseRent(g,i,dice){const s=BOARD[i],o=g.owner[i];if(o===undefined)return 0;
 if(s.type==='rail')return 25*2**(countIn(g,o,'rail')-1);
 if(s.type==='util')return dice*(countIn(g,o,'util')===2?10:4);
 const h=g.houses[i]||0;if(h>0)return s.rent[h];return fullSet(g,o,s.group)?s.rent[0]*2:s.rent[0];}
// Multipliers on top of the base rent: the festival colour of the round and the late-game surge.
function rentBoost(g,i){let m=1;if(g.festival&&BOARD[i].group===g.festival)m*=2;if(g.settings?.lateRent&&g.round>g.settings.lateRent)m*=2;return m;}
const rent=(g,i,dice)=>baseRent(g,i,dice)*rentBoost(g,i);
// Price to take a property over from another player (no houses on it).
const buyoutPrice=i=>BOARD[i].price*2;
const houseCost=i=>GROUPS[BOARD[i].group]?.house||0;
const netWorth=(g,id)=>g.money[id]+owned(g,id).reduce((n,i)=>n+BOARD[i].price+(g.houses[i]||0)*houseCost(i),0);
// Cash a player could raise by selling everything back to the bank at half price.
const liquid=(g,id)=>g.money[id]+owned(g,id).reduce((n,i)=>n+Math.floor(BOARD[i].price/2)+(g.houses[i]||0)*Math.floor(houseCost(i)/2),0);
// Each check returns null when allowed, or a Thai reason when not.
function canBuild(g,id,i){const s=BOARD[i];if(!s||s.type!=='property')return 'สร้างบ้านได้เฉพาะที่ดิน';if(g.owner[i]!==id)return 'ไม่ใช่ที่ดินของคุณ';
 if(!fullSet(g,id,s.group))return `ต้องถือครบทุกแปลงสี${GROUPS[s.group].name}ก่อน`;const h=g.houses[i]||0;if(h>=5)return 'มีโรงแรมแล้ว';
 if(groupSquares(s.group).some(j=>(g.houses[j]||0)<h))return 'ต้องสร้างให้เท่ากันทั้งกลุ่มสีก่อน';if(g.money[id]<houseCost(i))return `เงินไม่พอ ค่าก่อสร้าง ${houseCost(i)}`;return null;}
function canSellHouse(g,id,i){const s=BOARD[i];if(!s||g.owner[i]!==id)return 'ไม่ใช่ที่ดินของคุณ';const h=g.houses[i]||0;if(!h)return 'ไม่มีบ้านให้ขาย';
 if(groupSquares(s.group).some(j=>(g.houses[j]||0)>h))return 'ต้องขายบ้านจากแปลงที่มีมากกว่าก่อน';return null;}
function canSell(g,id,i){const s=BOARD[i];if(!s||g.owner[i]!==id)return 'ไม่ใช่ทรัพย์สินของคุณ';if(g.houses[i]>0)return 'ขายบ้านบนแปลงนี้ก่อน';return null;}
globalThis.MonopolyBoard={BOARD,GROUPS,PROPERTY_GROUPS,JAIL,JAIL_FINE,GO_SALARY_SQUARE,groupSquares,owned,fullSet,countIn,rent,baseRent,rentBoost,buyoutPrice,houseCost,netWorth,liquid,canBuild,canSellHouse,canSell};
})();
