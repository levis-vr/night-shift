import {WALL_MAP,ROUTE_EDGES} from '../src/content/route.js';
import {fir,house} from './field-kit-art.mjs';

// Each pair has a departure, arrival and position for its duration.
// Split the two diagonals from the central vertical at the lower crossing.
const lanes={
 M1R1:[-18,-18,.47], M1R2:[18,-18,.23], M2R1:[-18,18,.23],
 M2R3:[18,-18,.76], M3R2:[-18,18,.76], M3R3:[18,18,.47],
 R1S1:[-18,-18,.49], R1S3:[18,-42,.215], R2S2:[-46,-46,.80],
 R2S3:[22,16,.70], R3S1:[-21,24,.79], R3S2:[24,21,.31]
};
const rowY=index=>48+index*402;
export function fieldMapLayout(){
 const posts=WALL_MAP.flatMap(({id,values},i)=>values.map((value,j)=>({
  id:id+(j+1),value,x:207+j*308,y:rowY(i),wallIndex:i
 })));
 const get=id=>posts.find(post=>post.id===id);
 const edges=ROUTE_EDGES.map(([from,to,minutes])=>{
  const [offsetA,offsetB,t]=lanes[from+to],a=get(from),b=get(to);
  const start={x:a.x+offsetA,y:a.y+76},end={x:b.x+offsetB,y:b.y-50};
  const label={x:start.x+(end.x-start.x)*t,y:start.y+(end.y-start.y)*t,width:84,height:34};
  return {from,to,minutes,start,end,label};
 });
 return {posts,edges};
}
const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
function walls(w,i){
 // Masonry, timber braces and buttressed arches read differently in monochrome.
 const pattern=[
  '<path d="M0-12H22V-19H11V-12M0-6H22M6-12v6M17-6v6M0-19V0"/>',
  '<path d="M0-16L22 0H0L22-16H0ZM0-16V0" stroke-width="1.5"/>',
  '<path d="M0 0V-21H22V0M3 0V-8a8 8 0 0 1 16 0V0M0-18H22" stroke-width="1.6"/>'
 ][i];
 const roof=['M-23-23H-16V-29H-9V-23H-4V-29H4V-23H9V-29H16V-23H23V-18H-23Z',
 'M-25-20L0-39 25-20Z','M-25-24L-16-33H16L25-24Z'][i];
 const wallHeight=[19,16,21][i];
 const towers=[207,515,823].map(x=>`<g transform="translate(${x} 0)">
 <path d="M-21 1L-18-22H18L21 1Z" fill="#eee7d0"/>
 <path d="M12-22H18L21 0H12Z" fill="#7e8b7b"/>
 <path d="${roof}" fill="${i===0?'#9ca492':'#52665e'}"/>
 <path d="M-19-16H19M-17-12h6m-7 5h6M10-7h4" fill="none" stroke-width="1.2"/>
 <path d="M-8 0V-7a8 8 0 0 1 16 0V0Z" fill="#334d48"/>
 <path d="M-3.5-10v9M4-10v9M0-12v11" stroke="#dedaca" stroke-width="1"/>
 ${i===2?'<path d="M-14-23H14M-12-19H12M-8-30L-14-24M3-30L-3-24" stroke-width="1.3"/>':''}</g>`).join('');
 const trees=[131,150,280,294,337,347,396,432,579,594,664,711,724,753,878,923,943].map((x,n)=>fir(x,-3,19+(n*13+i*19)%28,'#849487',n+i)).join('');
 return `<g transform="translate(0 ${rowY(i)})">
 <text class="wall-row-name" x="0" y="-2">${w.name} · ${w.id}</text>
 <g aria-hidden="true">${trees}
 <g stroke="#52685f" stroke-linejoin="round" stroke-width="1.5">
 <path d="M119 0V-${wallHeight}h836V0Z" fill="#d2d3bb"/>
 <g fill="none" stroke-width="1" stroke="#758276">${repeat(38,n=>`<g transform="translate(${119+22*n} 0)">${pattern}</g>`)}</g>
 <path d="M119 -${wallHeight}H955M119 0H955" stroke-width="2.5"/>
 ${towers}</g></g></g>`;
}
function terrain(x,y,s){
 const trees=[8,20,31,42,71,79,92,101].map((c,i)=>fir(c,87-i%4*3,[32,46,74,60,35,59,46,22][i],'#6c847a',i)).join('');
 if(s<0)return `<g aria-hidden="true" transform="translate(${x-110} ${y})" opacity=".69">
 <path d="M3 83Q55 68 108 80M22 90L92 87M43 94L75 92" fill="none" stroke="#698276" stroke-width="1.5"/>
 ${fir(62,72,48)}${fir(81,78,67)}${fir(98,80,40)}${house(25,82,.89)}${house(55,83,1.08)}</g>`;
 return `<g aria-hidden="true" transform="translate(${x} ${y})" opacity=".68">
 <path d="M1 66L19 49L36 58L66 25L75 35L80 31L106 62M9 74L28 63L35 69L58 52L67 58L84 47L104 65M57 35L62 36L66 26L70 43L77 39" stroke="#889b8b" fill="none" stroke-width="1.6"/>
 ${trees}<path d="M0 87Q36 77 62 87T109 86M21 91L69 92M52 98L104 93" fill="none" stroke="#708276" stroke-width="1.5"/>
 </g>`;
}
export function fieldMapSVG(){
 const {posts,edges}=fieldMapLayout();
 // Paper-coloured underprint separates the lines at crossings. Labels stay searchable.
 return `<svg class="print-route-map field-chart" viewBox="0 0 960 920" xmlns="http://www.w3.org/2000/svg" aria-labelledby="field-title field-desc" role="img">
 <title id="field-title">Карта постов трёх стен</title>
 <desc id="field-desc">Девять постов и двенадцать разрешённых переходов. Время в минутах указано на каждой стрелке. Пересечение линий не является постом.</desc>
 <defs><marker id="print-route-direction" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5 0 10 2 5Z" fill="#263e3b"/></marker></defs>
 ${terrain(8,176,1)}${terrain(958,600,-1)}
 ${WALL_MAP.map(walls).join('')}
 ${posts.map(p=>`<g class="map-post" data-post="${p.id}" data-value="${p.value}" transform="translate(${p.x} ${p.y})">
 <text class="post-name" y="31" text-anchor="middle">${p.id}</text>
 <text class="post-value" y="58" text-anchor="middle">Цифра замка: <tspan>${p.value}</tspan></text></g>`).join('')}
 ${edges.map(({from,to,minutes,start:a,end:b,label:l})=>{
  const d=`M${a.x} ${a.y}L${b.x} ${b.y}`;
  return `<g class="print-transition" data-from="${from}" data-to="${to}" data-minutes="${minutes}">
  <g aria-hidden="true"><path d="${d}" fill="none" stroke="#fffdf5" stroke-width="12"/></g>
  <path d="${d}" marker-end="url(#print-route-direction)"/>
  <g class="edge-time" transform="translate(${l.x} ${l.y})"><rect x="-42" y="-17" width="84" height="34" rx="6"/><text text-anchor="middle" dy="7">${minutes} мин</text></g></g>`;
 }).join('')}</svg>`;
}
