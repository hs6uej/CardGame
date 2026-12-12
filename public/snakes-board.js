// งูตกบันได board, shared by server and browser. Squares run 1–100 in a zigzag from the bottom-left corner.
globalThis.SnakesBoard={
 LADDERS:{3:22,8:30,15:44,28:56,36:65,51:72,62:81,71:92},
 SNAKES:{98:79,95:57,88:53,74:35,64:42,49:11,47:19,31:9,26:5},
 // Centre of square n on a 100×100 canvas (y grows downward).
 xy(n){const r=Math.floor((n-1)/10),c=(n-1)%10;return [(r%2?9-c:c)*10+5,95-r*10];},
 // Squares stepped on when rolling `roll` from `from`; overshooting 100 bounces back.
 path(from,roll){const p=[];for(let k=1;k<=roll;k++)p.push(from+k<=100?from+k:200-from-k);return p;}
};
