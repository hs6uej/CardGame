// งูตกบันได: roll one die, climb ladders, slide down snakes. A six rolls again; square 100 needs an exact roll (overshoot bounces back).
import './public/snakes-board.js';
import {randomInt} from 'node:crypto';
import {luck,luckyIndex} from './luck.js';
export function snakesStart(g){g.pos=Object.fromEntries(g.ids.map(id=>[id,0]));g.rolls=Object.fromEntries(g.ids.map(id=>[id,0]));g.seq=0;g.last=null;g.deal=randomInt(1e9);g.turn=0;}
// ค่าดวง: rates each face by where it would leave the player (a six also earns another roll).
function luckyRoll(g,id){const {LADDERS,SNAKES,path}=globalThis.SnakesBoard,from=g.pos[id];
 return 1+luckyIndex(luck('snakes',id),6,i=>{const land=path(from,i+1).pop(),to=LADDERS[land]||SNAKES[land]||land;return to+(to===100?1000:i===5?3.5:0);},randomInt(6));}
export function snakesAct(g,id,a,roll){if(a.type!=='roll')throw Error('กดทอยลูกเต๋า');roll??=luckyRoll(g,id);
 const {LADDERS,SNAKES,path}=globalThis.SnakesBoard,from=g.pos[id],land=path(from,roll).pop(),via=LADDERS[land]?'ladder':SNAKES[land]?'snake':null,to=LADDERS[land]||SNAKES[land]||land;
 g.pos[id]=to;g.rolls[id]++;g.seq++;g.last={by:id,roll,from,land,to,via,again:roll===6&&to!==100};
 if(to===100){g.done=true;g.winners=[id];g.message='ถึงช่อง 100 แล้ว!';return;}
 if(roll!==6)g.turn=(g.turn+1)%g.ids.length;}
