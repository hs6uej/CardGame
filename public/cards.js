// Vector card artwork stays sharp at every screen size.
function cardArtwork(c){
 const standard=['♠','♥','♦','♣'].includes(c.s);
 const symbol=standard?c.s:({skip:'⊘',reverse:'⇄',wild:'W'}[c.v]??String(c.v));
 const rank=standard?({1:'A',11:'J',12:'Q',13:'K'}[c.v]||String(c.v)):symbol;
 const color=standard?(['♥','♦'].includes(c.s)?'#c32942':'#202839'):({red:'#d52b49',blue:'#2063c5',green:'#178452',yellow:'#e8b82d',wild:'#342954'}[c.s]||'#342954');
 const txt=(x,y,value,size=22,extra='')=>`<text x="${x}" y="${y}" text-anchor="middle" font-family="Georgia,serif" font-weight="bold" font-size="${size}" ${extra}>${esc(value)}</text>`;
 const corner=`<g fill="${color}">${txt(15,25,rank,20)}${txt(15,44,c.s,19)}</g>`;
 let content='';
 if(standard){
  if(c.v>10){
   const crown=c.v===12?'M38 49 L34 35 L45 41 L50 29 L55 41 L66 35 L62 49 Z':'M35 48 L32 32 L43 40 L50 26 L57 40 L68 32 L65 48 Z';
   const portrait=`<path d="M26 100 Q28 78 42 75 L58 75 Q73 78 74 100" fill="${color}"/><path d="M35 85 L50 98 L65 85 M42 79 L50 90 L58 79" fill="none" stroke="#e5c47d" stroke-width="3"/><path d="M38 53 Q50 43 62 53 L61 67 Q50 83 39 67 Z" fill="#f1d8b1" stroke="${color}" stroke-width="1.5"/><path d="M38 53 Q45 45 62 53 L61 60 L56 55 L38 59Z" fill="${color}"/><path d="M43 62h3 M54 62h3 M48 70h5" stroke="${color}" stroke-width="2"/><path d="${crown}" fill="#d7ac54" stroke="${color}" stroke-width="1.4"/><path d="M35 49h30" stroke="${color}" stroke-width="3"/>`;
   content=`<rect x="27" y="25" width="46" height="90" rx="3" fill="#f5eddc" stroke="#d7ac54"/><g>${portrait}</g><path d="M29 105h42" stroke="#d7ac54" stroke-width="2"/>${txt(50,119,rank,14,`fill="${color}"`)}`;
  }else{
   const rows={1:[[50,73]],2:[[50,35],[50,108]],3:[[50,35],[50,72],[50,108]],4:[[34,35],[66,35],[34,108],[66,108]],5:[[34,35],[66,35],[50,72],[34,108],[66,108]],6:[[34,35],[66,35],[34,72],[66,72],[34,108],[66,108]],7:[[34,35],[66,35],[50,53],[34,72],[66,72],[34,108],[66,108]],8:[[34,35],[66,35],[50,53],[34,72],[66,72],[50,91],[34,108],[66,108]],9:[[34,32],[66,32],[34,57],[66,57],[50,72],[34,87],[66,87],[34,112],[66,112]],10:[[34,32],[66,32],[50,44],[34,57],[66,57],[34,87],[66,87],[50,100],[34,112],[66,112]]};
   content=`<g fill="${color}">${(rows[c.v]||[]).map(([x,y])=>txt(x,y+7,c.s,c.v===1?48:22)).join('')}</g>`;
  }
  return `<svg viewBox="0 0 100 140" aria-hidden="true" focusable="false"><rect x=".75" y=".75" width="98.5" height="138.5" rx="8" fill="#fffefb" stroke="#c8c9ce" stroke-width="1.5"/>${content}${corner}<g transform="rotate(180 50 70)">${corner}</g></svg>`;
 }
 const fg=c.s==='yellow'?'#302915':'#fff';
 return `<svg viewBox="0 0 100 140" aria-hidden="true" focusable="false"><rect x=".75" y=".75" width="98.5" height="138.5" rx="8" fill="#fffefb" stroke="#c8c9ce" stroke-width="1.5"/><rect x="6" y="6" width="88" height="128" rx="5" fill="${color}"/>${c.s==='wild'?'<path d="M9 70V10h41v60Z" fill="#d52b49"/><path d="M50 10h41v60H50Z" fill="#2063c5"/><path d="M9 70h41v60H9Z" fill="#e8b82d"/><path d="M50 70h41v60H50Z" fill="#178452"/>':''}<ellipse cx="50" cy="70" rx="33" ry="49" transform="rotate(27 50 70)" fill="#fff" fill-opacity=".96"/>${txt(50,85,symbol,symbol.length>1?37:52,`fill="${color}" font-family="Arial,sans-serif"`)}${txt(21,29,symbol,17,`fill="${fg}"`)}<g transform="rotate(180 50 70)">${txt(21,29,symbol,17,`fill="${fg}"`)}</g></svg>`;
}
function card(c,click=false){const label=['♠','♥','♦','♣'].includes(c.s)?c.label:`${c.s} ${c.label}`;return `<${click?'button':'span'} class="playing-card ${selected.has(c.id)?'selected':''}" ${click?`type="button" data-card="${esc(c.id)}" aria-pressed="${selected.has(c.id)}"`:''} aria-label="${esc(label)}" title="${esc(label)}">${cardArtwork(c)}<span class="card-check" aria-hidden="true">✓</span></${click?'button':'span'}>`;}
function slavePile(top){if(!top)return '<div class="empty-pile">♠<p>เริ่มกองใหม่</p></div>';const cards=top.cards||String(top.label).split(' ').map((label,i)=>({id:'pile-'+i,label,s:label.slice(-1),v:({A:1,J:11,Q:12,K:13}[label.slice(0,-1)]||Number(label.slice(0,-1)))}));return `<div class="pile-cards">${cards.map(c=>card(c)).join('')}</div>`;}
