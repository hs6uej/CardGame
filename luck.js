// ค่าดวง: admin-set luck, from -100 (everything goes wrong) through 0 (fair) to +100 (everything goes right),
// per game and per player. Game modules ask luck(game,id) and bend their own random picks with the helpers below.
// With no resolver registered (unit tests) or a luck of 0 nothing changes and no extra random numbers are drawn.
export const LUCK_GAMES=['uno','slave','pok','kaeng','maid','poker','monopoly','snakes','pet','petbattle'];
export const LUCK_GROUPS=['default','bots','guests'];
let resolver=()=>0;
export const setLuckResolver=fn=>{resolver=fn||(()=>0);};
const clampLuck=n=>Math.max(-100,Math.min(100,Math.trunc(Number(n)||0)));
export const luck=(game,id)=>clampLuck(resolver(game,id));
// Stored shape: {default:{}, bots:{}, guests:{}, users:{[id]:{}}}; each entry maps a game (or '*' for every game) to a number.
// The most specific setting wins: the player's own, then their group (bots / guests), then the default for everyone.
export function luckFromConfig(cfg,game,id,group){
 const pick=e=>e?(e[game]??e['*']):undefined;
 return clampLuck(pick(cfg?.users?.[id])??(group?pick(cfg?.[group]):undefined)??pick(cfg?.default)??0);}
// Picks one of n options. With probability |l|% the best (l>0) or worst (l<0) option by score() is taken;
// otherwise, and on ties, the fair pick `natural` stands.
export function luckyIndex(l,n,score,natural=0,rand=Math.random){
 if(!l||n<2||rand()*100>=Math.abs(l))return natural;
 let best=natural,bv=score(natural);
 for(let i=0;i<n;i++){const v=score(i);if(l>0?v>bv:v<bv){best=i;bv=v;}}
 return best;}
// Before a player draws the top card (the array's last element): lets luck swap in one of the next few cards.
export function luckyDraw(game,id,deck,scoreCard,window=8){
 const l=luck(game,id),n=Math.min(window,deck.length),top=deck.length-1;if(!l||n<2)return;
 const i=luckyIndex(l,n,k=>scoreCard(deck[top-k]));if(i)[deck[top],deck[top-i]]=[deck[top-i],deck[top]];}
// Chooses a whole deal: builds several candidate deals and keeps the one that best matches everybody's luck.
// score(g,id) rates a player's start; the stronger the luck in play, the more candidates are tried.
export function luckyDeal(game,ids,build,score){
 const lucks=ids.map(id=>luck(game,id)),max=Math.max(...lucks.map(Math.abs));if(!max)return build();
 let best,bv=-Infinity;
 for(let k=0,K=2+Math.round(max*.38);k<K;k++){const g=build(),s=ids.map(id=>score(g,id)),mean=s.reduce((a,b)=>a+b,0)/s.length,v=s.reduce((n,x,i)=>n+lucks[i]*(x-mean),0);if(v>bv){best=g;bv=v;}}
 return best;}
// Admin API: {action:'luck', scope:'default'|'bots'|'guests'|<user id>, values:{'*'|game: number|null}} replaces that scope's settings.
export function setLuck(db,body){
 const user=LUCK_GROUPS.includes(body.scope)?null:db.users.find(u=>u.id===body.scope);
 if(!user&&!LUCK_GROUPS.includes(body.scope))throw Error('ไม่พบผู้เล่นที่จะตั้งค่าดวง');
 if(!body.values||typeof body.values!=='object'||Array.isArray(body.values))throw Error('ค่าดวงไม่ถูกต้อง');
 const entry={};
 for(const [k,v] of Object.entries(body.values)){
  if(k!=='*'&&!LUCK_GAMES.includes(k))throw Error('ไม่รู้จักเกมนี้');
  if(v===null||v==='')continue;
  if(!Number.isInteger(v)||v<-100||v>100)throw Error('ค่าดวงต้องเป็นจำนวนเต็ม -100 ถึง 100');
  entry[k]=v;}
 const cfg=db.luck||={};cfg.users||={};
 if(user){if(Object.keys(entry).length)cfg.users[user.id]=entry;else delete cfg.users[user.id];}
 else if(Object.keys(entry).length)cfg[body.scope]=entry;else delete cfg[body.scope];}
export function luckView(db){
 const cfg=db.luck||{};
 return {games:LUCK_GAMES,groups:Object.fromEntries(LUCK_GROUPS.map(k=>[k,cfg[k]||{}])),
  users:Object.entries(cfg.users||{}).map(([id,values])=>{const u=db.users.find(u=>u.id===id);return u?{id,username:u.username,name:u.name,values}:null;}).filter(Boolean)};}
