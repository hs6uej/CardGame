import test from 'node:test';
import assert from 'node:assert/strict';
import {act,start} from '../game.js';
const cards=(v,n)=>Array.from({length:n},(_,i)=>({id:`${v}-${i}`,v,rank:((v+10)%13)*4+i,label:v+'♣',s:'♣'}));
test('slaps, new pile sizes, and highlighting use the same rules',()=>{
 for(const [count,n]of [[1,3],[2,4]]){const g=start('slave',['a','b'],{clubStart:false});g.top={count,rank:51};g.hands.a=[...cards(3,n),...cards(5,1)];act(g,'a',{cards:cards(3,n).map(c=>c.id)});assert.equal(g.top.count,n);assert.equal(g.hands.a.length,1);assert.equal(g.turn,1);}
 assert.equal(SlaveRules.canPlay(cards(3,4),{count:1,rank:51}),false);
 assert.equal(SlaveRules.canPlay(cards(3,3),{count:2,rank:51}),false);
 assert.equal(SlaveRules.canPlay(cards(3,3),{count:3,rank:51}),false);
 assert.equal(SlaveRules.canPlay(cards(4,3),{count:3,rank:2}),true);
 const moves=SlaveRules.moves([...cards(3,3),...cards(5,2)],{count:1,rank:51});assert.equal(moves.length,1);assert.equal(moves[0].length,3);
 assert.equal(SlaveRules.canPlay(moves[0].slice(0,2),{count:1,rank:51}),false);
 assert.equal(SlaveRules.moves(cards(3,2),{count:1,rank:51}).length,0);
});
