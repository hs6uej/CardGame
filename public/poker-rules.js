// Shared by server and browser: best five-card hand out of up to seven.
(()=>{
const NAMES=['ไฮการ์ด','วันแพร์','ทูแพร์','ตอง','สเตรท','ฟลัช','ฟูลเฮาส์','โฟร์การ์ด','สเตรทฟลัช','รอยัลฟลัช'];
const hi=c=>c.v===1?14:c.v;
// Score five cards as [category, ...tiebreakers]; larger arrays compare higher.
function score5(cs){const vals=cs.map(hi).sort((a,b)=>b-a),flush=cs.every(c=>c.s===cs[0].s);
 const counts=[...vals.reduce((m,v)=>m.set(v,(m.get(v)||0)+1),new Map())].sort((a,b)=>b[1]-a[1]||b[0]-a[0]);
 const uniq=[...new Set(vals)];let straight=0;
 if(uniq.length===5){if(uniq[0]-uniq[4]===4)straight=uniq[0];else if(uniq.join()==='14,5,4,3,2')straight=5;}
 if(straight&&flush)return [straight===14?9:8,straight];
 if(counts[0][1]===4)return [7,counts[0][0],counts[1][0]];
 if(counts[0][1]===3&&counts[1][1]===2)return [6,counts[0][0],counts[1][0]];
 if(flush)return [5,...vals];
 if(straight)return [4,straight];
 if(counts[0][1]===3)return [3,...counts.map(c=>c[0])];
 if(counts[0][1]===2&&counts[1][1]===2)return [2,...counts.map(c=>c[0])];
 if(counts[0][1]===2)return [1,...counts.map(c=>c[0])];
 return [0,...vals];}
const compare=(a,b)=>{for(let i=0;i<Math.max(a.length,b.length);i++){const d=(a[i]??0)-(b[i]??0);if(d)return d;}return 0;};
function bestHand(cards){let best=null,bestCards=null;const n=cards.length;
 if(n<5){return {score:[-1],name:'',cards:[]};}
 for(let a=0;a<n;a++)for(let b=a+1;b<n;b++)for(let c=b+1;c<n;c++)for(let d=c+1;d<n;d++)for(let e=d+1;e<n;e++){const five=[cards[a],cards[b],cards[c],cards[d],cards[e]],s=score5(five);if(!best||compare(s,best)>0){best=s;bestCards=five;}}
 return {score:best,name:NAMES[best[0]],cards:bestCards.map(c=>c.id)};}
globalThis.PokerRules={bestHand,compare,NAMES};
})();
