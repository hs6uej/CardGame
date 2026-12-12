// หมากฮอสไทย rules, shared by server, bots and browser. 8×8 board, pieces on dark squares ((row+col) odd), 8 men a side.
// Side 0 starts on rows 6–7 and moves up; side 1 starts on rows 0–1 and moves down. Men step and capture forward only.
// A ฮอส (king) slides any distance and captures by landing on the square right behind the piece it jumps. Capturing is compulsory
// and chains with the same piece; a man that reaches the far row is crowned and its turn ends.
globalThis.CheckersRules=(()=>{
 const DIRS=[[-1,-1],[-1,1],[1,-1],[1,1]],on=(r,c)=>r>=0&&r<8&&c>=0&&c<8;
 function setup(){const b=Array(64).fill(null);for(let r=0;r<8;r++)for(let c=0;c<8;c++)if((r+c)%2&&(r<2||r>5))b[r*8+c]={p:r<2?1:0,k:false};return b;}
 function captures(b,i){const pc=b[i],r=i>>3,c=i&7,out=[];if(!pc)return out;
  for(const [dr,dc] of DIRS){if(!pc.k&&dr!==(pc.p?1:-1))continue;let mr=r+dr,mc=c+dc;
   if(pc.k)while(on(mr,mc)&&!b[mr*8+mc]){mr+=dr;mc+=dc;}
   const lr=mr+dr,lc=mc+dc;if(on(lr,lc)&&b[mr*8+mc]&&b[mr*8+mc].p!==pc.p&&!b[lr*8+lc])out.push({from:i,to:lr*8+lc,cap:mr*8+mc});}
  return out;}
 function steps(b,i){const pc=b[i],r=i>>3,c=i&7,out=[];if(!pc)return out;
  for(const [dr,dc] of DIRS){if(!pc.k&&dr!==(pc.p?1:-1))continue;let nr=r+dr,nc=c+dc;
   while(on(nr,nc)&&!b[nr*8+nc]){out.push({from:i,to:nr*8+nc,cap:null});if(!pc.k)break;nr+=dr;nc+=dc;}}
  return out;}
 // Legal moves for side p. `chain` is the square of a piece that must keep capturing.
 function moves(b,p,chain=null){if(chain!==null)return captures(b,chain);const caps=[],plain=[];
  for(let i=0;i<64;i++)if(b[i]&&b[i].p===p){caps.push(...captures(b,i));if(!caps.length)plain.push(...steps(b,i));}
  return caps.length?caps:plain;}
 // Applies a legal move to state {board,side,chain} and returns the next state plus what happened.
 function play(s,m){const b=s.board.slice(),pc={...b[m.from]};b[m.from]=null;b[m.to]=pc;if(m.cap!==null)b[m.cap]=null;
  const crowned=!pc.k&&(m.to>>3)===(pc.p?7:0);if(crowned)pc.k=true;
  const more=m.cap!==null&&!crowned&&captures(b,m.to).length>0;
  return {board:b,side:more?s.side:1-s.side,chain:more?m.to:null,crowned};}
 const count=(b,p)=>b.reduce((n,x)=>n+(x&&x.p===p?1:0),0);
 return {setup,captures,steps,moves,play,count};
})();
