// หมากฮอสไทย for two players. The room host plays side 0 (moves first, up the board). No legal move or no pieces left loses;
// 40 moves in a row with no capture and no man move is a draw.
import './public/checkers-rules.js';
import {randomInt} from 'node:crypto';
const R=()=>globalThis.CheckersRules;
export function checkersStart(g){if(g.ids.length!==2)throw Error('หมากฮอสเล่นได้ 2 คนเท่านั้น');
 g.board=R().setup();g.chain=null;g.quiet=0;g.taken=Object.fromEntries(g.ids.map(id=>[id,0]));g.seq=0;g.last=null;g.deal=randomInt(1e9);g.turn=0;}
export function checkersAct(g,id,a){if(a.type!=='move')throw Error('เลือกหมากแล้วเลือกช่องที่จะเดิน');
 const side=g.ids.indexOf(id),legal=R().moves(g.board,side,g.chain),m=legal.find(x=>x.from===a.from&&x.to===a.to);
 if(!m)throw Error(g.chain!==null?'ต้องกินต่อด้วยหมากตัวเดิม':legal[0]?.cap!==null&&legal.length?'มีหมากให้กิน ต้องกินก่อน':'เดินแบบนี้ไม่ได้');
 const man=!g.board[m.from].k,n=R().play({board:g.board,side,chain:g.chain},m);
 g.board=n.board;g.chain=n.chain;g.turn=n.side;g.seq++;if(m.cap!==null)g.taken[id]++;g.quiet=m.cap!==null||man?0:g.quiet+1;
 g.last={by:id,from:m.from,to:m.to,cap:m.cap,crowned:n.crowned};
 if(n.side!==side&&!R().moves(g.board,n.side).length){g.done=true;g.winners=[id];g.message=R().count(g.board,n.side)?'อีกฝ่ายไม่มีตาเดิน ชนะ!':'กินหมากหมดกระดาน ชนะ!';return;}
 if(g.quiet>=40){g.done=true;g.winners=[];g.message='เสมอ • เดิน 40 ตาโดยไม่มีการกินหรือเดินเบี้ย';}}
