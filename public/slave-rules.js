// Shared by server and browser so hints and accepted moves use identical rules.
globalThis.SlaveRules={
 canPlay(cards,top,bombs=true){
  if(!cards.length||cards.length>4||!cards.every(c=>c.v===cards[0].v))return false;
  if(!top)return true;
  if(bombs&&((cards.length===3&&top.count===1)||(cards.length===4&&top.count===2)))return true;
  return cards.length===top.count&&Math.max(...cards.map(c=>c.rank))>top.rank;
 },
 moves(hand,top,bombs=true){
  const groups=new Map();for(const c of hand){if(!groups.has(c.v))groups.set(c.v,[]);groups.get(c.v).push(c);}
  const result=[];for(const group of groups.values())for(let mask=1;mask<(1<<group.length);mask++){const cards=group.filter((_,i)=>mask&(1<<i));if(this.canPlay(cards,top,bombs))result.push(cards);}return result;
 }
};
