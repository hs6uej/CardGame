// งูตกบันได: roll one die, climb ladders, slide down snakes. A six rolls again; square 100 needs an exact roll (overshoot bounces back).
import './public/snakes-board.js';
import {randomInt} from 'node:crypto';
export function snakesStart(g){g.pos=Object.fromEntries(g.ids.map(id=>[id,0]));g.rolls=Object.fromEntries(g.ids.map(id=>[id,0]));g.seq=0;g.last=null;g.deal=randomInt(1e9);g.turn=0;}
export function snakesAct(g,id,a,roll=randomInt(6)+1){if(a.type!=='roll')throw Error('กดทอยลูกเต๋า');
 const {LADDERS,SNAKES,path}=globalThis.SnakesBoard,from=g.pos[id],land=path(from,roll).pop(),via=LADDERS[land]?'ladder':SNAKES[land]?'snake':null,to=LADDERS[land]||SNAKES[land]||land;
 g.pos[id]=to;g.rolls[id]++;g.seq++;g.last={by:id,roll,from,land,to,via,again:roll===6&&to!==100};
 if(to===100){g.done=true;g.winners=[id];g.message='ถึงช่อง 100 แล้ว!';return;}
 if(roll!==6)g.turn=(g.turn+1)%g.ids.length;}
