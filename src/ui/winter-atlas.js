// Presentation only. The field sheet, keyboard route and validator share one dataset.
import {WALL_MAP,ROUTE_EDGES} from '../content/route.js';
const xs=[171,441,711],ys=[113,274,435];
function landscape(){
 let seed=127;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const pick=(a,b)=>Math.round(a+random()*(b-a));
 const use=(id,x,y,s=1)=>`<use href="#wa-${id}" transform="translate(${x} ${y}) scale(${s})"/>`;
 const trees=(x,y,n,w,h,z)=>Array.from({length:n},()=>[pick(x-w,x+w),pick(y-h,y+h),pick(40,100)*z/100]).sort((a,b)=>a[1]-b[1]).map(([a,b,c])=>use('fir',a,b,c.toFixed(2))).join('');
 const stars=Array.from({length:175},()=>`<circle cx="${pick(-56,884)}" cy="${pick(0,101)}" r="${pick(3,10)/10}" opacity=".${pick(2,9)}"/>`).join('');
 const mountains=(color,h,step,offset)=>{
  let silhouettes='',light='';
  for(let x=-85;x<950;x+=step){
   const y=pick(h-17,h+12)+Math.sin(x/100)*10;
   silhouettes+='L'+x+' '+Math.round(y);
   light+=`<path d="M${x} ${Math.round(y)}l-${step} 38 19 -10 3 2 4 -8 12 -5 -4 9 10 -7 -8 18 18 -15z" fill="#b9e2ef" opacity=".${pick(3,6)}"/>`;
  }
  return `<g transform="translate(${offset} 0)"><path fill="${color}" d="M-86 150${silhouettes} L960 160H-86Z"/>${light}</g>`;
 };
 const wall=y=>`<g transform="translate(0 ${y})">
  <path d="M-61 25H889" stroke="#0a1a2e" stroke-width="14" opacity=".34"/>
  <rect x="-61" y="-6" width="950" height="31" fill="url(#wa-rock)"/>
  <rect x="-61" y="-6" width="950" height="31" fill="url(#wa-bricks)"/>
  <rect x="-61" y="-15" width="950" height="14" fill="url(#wa-parapet)"/>
  <path d="M-61 -4H889M-61 24H889" stroke="#95b5ce" stroke-width="1.5"/>
  ${[-35,20,89,259,313,365,526,606,639,787,843].map(x=>use('pier',x,0)).join('')}
  ${[-17,61,125,225,249,288,350,409,502,567,629,755,795,825].map(x=>use('lantern',x,6)).join('')}</g>`;
 const village=(x,y,n)=>Array.from({length:n},(_,i)=>use('house',x+pick(-30,30),y+i*4,pick(55,105)/100)).join('');
 const forest=[
  [70,109,32,70,6,.86],[240,106,38,72,5,.75],[375,103,50,80,5,.6],[575,110,43,106,5,.8],[777,110,43,93,3,.94],
  [26,210,48,50,33,1.3],[104,195,34,32,22,.95],[241,241,24,44,15,.8],[363,209,29,44,24,1],[511,212,37,44,44,1],[659,239,34,54,13,.83],[816,239,51,70,28,1.37],
  [95,352,32,50,42,.93],[20,401,36,48,26,1.4],[308,364,27,64,16,.95],[492,383,27,46,16,.85],[757,335,26,41,21,1],[807,403,52,55,18,1.75]
 ];
 return `<defs>
 <linearGradient id="wa-dusk" x2="0" y2="1">
 <stop stop-color="#081b31" stop-opacity=".04"/><stop offset=".18" stop-color="#0b2338" stop-opacity=".46"/>
 <stop offset=".8" stop-color="#0b2338" stop-opacity=".52"/><stop offset="1" stop-color="#081b31" stop-opacity=".08"/></linearGradient>
 <linearGradient id="wa-sky" x2="0" y2="1"><stop stop-color="#08172e"/><stop offset=".43" stop-color="#183d62"/><stop offset=".73" stop-color="#5a89a1"/><stop offset="1" stop-color="#f2bc8a"/></linearGradient>
 <linearGradient id="wa-frost" x2=".15" y2="1"><stop stop-color="#869ec0"/><stop offset=".3" stop-color="#4f7494"/><stop offset=".71" stop-color="#385e80"/><stop offset="1" stop-color="#192e49"/></linearGradient>
 <linearGradient id="wa-rock" x2="0" y2="1"><stop stop-color="#243552"/><stop offset=".15" stop-color="#4a6486"/><stop offset="1" stop-color="#182b44"/></linearGradient>
 <linearGradient id="wa-roof" x2="1" y2=".6"><stop stop-color="#d6f2ff"/><stop offset=".57" stop-color="#6e91b1"/><stop offset=".59" stop-color="#274367"/><stop offset="1" stop-color="#10263e"/></linearGradient>
 <linearGradient id="wa-gold" x2=".2" y2="1"><stop stop-color="#fff5c8"/><stop offset="1" stop-color="#dbaa61"/></linearGradient>
 <radialGradient id="wa-fire"><stop stop-color="#ffed99"/><stop offset=".21" stop-color="#ffb02d" stop-opacity=".85"/><stop offset=".54" stop-color="#ffa134" stop-opacity=".3"/><stop offset="1" stop-color="#ff8e28" stop-opacity="0"/></radialGradient>
 <radialGradient id="wa-moon"><stop stop-color="#fffcd5" stop-opacity=".7"/><stop offset=".46" stop-color="#bee9fc" stop-opacity=".23"/><stop offset="1" stop-color="#c1e8fa" stop-opacity="0"/></radialGradient>
 <pattern id="wa-bricks" patternUnits="userSpaceOnUse" width="36" height="12"><path d="M0 0H36M0 6H36M9 0V6M26 6V12" stroke="#0b1930" fill="none" stroke-width="1" opacity=".69"/><path d="M10 1h14M1 7h11" stroke="#aecada" opacity=".3"/></pattern>
 <pattern id="wa-parapet" patternUnits="userSpaceOnUse" width="18" height="14" y="-15"><path fill="#253b54" d="M0 14V8h4V2h10v6h4v6"/><path fill="#6687a1" d="M4 3h7v7H4z"/><path fill="#d5edfa" d="M0 7h4V2Q7 -1 14 2v3L4 4v5l-4 1zM14 7h4v2h-4z"/></pattern>
 <g id="wa-fir"><path d="M0 0L17 2 1 -3" fill="#061a2b" opacity=".46"/><path d="M0 0v-12" stroke="#162335" stroke-width="2"/>
 <path fill="#102738" d="M0 -34l-6 13 3 -1 -6 10 5 -1 -8 11 12 -3 10 3 -6 -10 4 1 -5 -11 3 1z"/>
 <path fill="#48758b" d="M0 -33l-6 12 3 -2 3 1 -9 10 7 -3 -9 13 10 -5 1 -14 5 1z"/>
 <path fill="#8aaebb" d="M0 -34l-5 12 4 -4 4 3zM-2 -22l-7 10 7 -5 5 2zM-4 -12l-7 9 6 -4 4 1z"/></g>
 <g id="wa-lantern"><circle r="13" fill="url(#wa-fire)"/><path fill="#fff2b0" d="M-1 -2h2v5h-2z"/></g>
 <g id="wa-pier"><path fill="#15263c" d="M-7 -7h14l2 34H-9z"/><path fill="url(#wa-rock)" d="M-7 -7h10l2 34H-9z"/><path fill="#b1d6e8" d="M-8 -8H6l2 3H-8z"/><path d="M-10 26h16" stroke="#6b8da9" stroke-width="2"/></g>
 <g id="wa-house"><path d="M-12 0l11 -2 16 4 12 -1 -14 -8h-24" fill="#20354b" opacity=".43"/>
 <path d="M-11 -10h24V0h-24z" fill="#16293a"/><path d="M-12 -10l7 -8H9l6 8z" fill="url(#wa-roof)" stroke="#cae7f3"/><path d="M-11 -10l6 -7 5 7z" fill="#233e56"/><path d="M7 -17v-6" stroke="#1b2c44" stroke-width="3"/>${use('lantern',-5,-5,.82)}${use('lantern',5,-5,.7)}</g>
 <g id="wa-tower">
 <ellipse pointer-events="none" cy="28" rx="31" ry="7" fill="#102235" opacity=".65"/>
 <path d="M-16 -23H16l4 50 -11 5 -29 -3z" fill="url(#wa-rock)" stroke="#0c1a32" stroke-width="2"/>
 <path d="M-16 -23H16l4 50 -11 5 -29 -3z" fill="url(#wa-bricks)"/>
 <path d="M10 -21h6l4 48 -11 5z" fill="#081628" opacity=".6"/>
 <path d="M-11 27v-11a7 7 0 0 1 14 0v13" stroke="#69869d" stroke-width="2" fill="#0c1930"/>
 <path d="M-8 26v-9q4 -9 8 0v10" fill="#bd6321"/><path d="M-6 26v-8q2 -6 4 0v9" fill="#ffdd8f"/>
 <path d="M-20 27l28 3 11 -5 3 3 -13 7 -31 -5z" fill="#abcfe4"/>
 <path d="M-19 -31H18V-9H-19z" fill="#182739" stroke="#0e162a" stroke-width="2"/>
 <path d="M-16 -26h29v11h-29z" fill="#ffc85e"/>
 <ellipse pointer-events="none" cy="-20" rx="39" ry="26" fill="url(#wa-fire)"/>
 <path d="M-15 -25h27v6h-27z" fill="#fffaba"/><path d="M-11 -29v15M-3 -29v15M5 -29v15M12 -29v15M-20 -21h37" stroke="#623a21" stroke-width="2"/>
 <path d="M-23 -14H22v5h-45z" fill="#142339"/><path d="M-23 -14h45M-18 -9h33" stroke="#c3e1f6" stroke-width="2"/>
 <path d="M-23 -31L-3 -50 24 -30z" fill="url(#wa-roof)" stroke="#163048" stroke-width="2"/>
 <path d="M-25 -30l22 -22 27 22 -11 -3 -7 2 -12 -3 -11 3z" fill="#d1e6f4"/><path d="M-3 -53v-10" stroke="#192637" stroke-width="2"/>
 <path d="M-2 -64l14 3 -4 2 5 3 -15 -1z" fill="#d36a49"/><g pointer-events="none">${use('lantern',-4,23,1.3)}</g></g>
 </defs>
 <g aria-hidden="true">
 <rect x="-61" width="950" height="496" fill="url(#wa-frost)"/><rect x="-61" width="950" height="120" fill="url(#wa-sky)"/>
 <circle cx="499" cy="52" r="95" fill="url(#wa-moon)"/><circle cx="499" cy="52" r="17" fill="#ecdfbb"/>
 <g fill="#e0f6ff">${stars}</g>
 ${mountains('#486581',72,42,2)}${mountains('#284660',95,36,16)}
 <path d="M-61 104Q143 88 261 117T520 105 889 97V496H-61Z" fill="url(#wa-frost)"/>
 ${[0,1,2,3,4,5,6].map((n)=>`<path d="M-9 ${126+53*n}q70 32 191 -6t198 0 248 4 264 -2" stroke="#a9c8dd" stroke-width="${pick(16,33)}" opacity=".13" fill="none"/>`).join('')}
 <path id="wa-river" d="M550 105C657 208 234 164 390 260S650 317 577 377 332 407 452 522" fill="none" stroke="#94bdd9" stroke-width="31"/>
 <use href="#wa-river" style="stroke:#254960;stroke-width:20"/><path d="M550 105C657 208 234 164 390 260S650 317 577 377 332 407 452 522" fill="none" stroke="#295573" stroke-width="17"/>
 ${forest.map(a=>trees(...a)).join('')}${[108,265,430].map(y=>trees(-55,y,26,78,13,1.35)+trees(831,y,25,54,10,1.1)).join('')}${village(77,214,5)}${village(550,210,5)}${village(758,176,7)}${village(180,351,5)}${village(625,401,5)}
 <path d="M-61 134H889V265H-61Z" fill="url(#wa-dusk)"/><path d="M-61 295H889V426H-61Z" fill="url(#wa-dusk)"/>
 ${ys.map(wall).join('')}${trees(18,496,50,102,19,1.45)}${trees(630,501,82,230,18,1.23)}${trees(220,494,35,102,10,.88)}
 <rect x="-61" width="950" height="490" fill="#15293a" opacity=".18"/>
 <path d="M-61 23H889V479H-61z" fill="none" stroke="#0a1d32" stroke-width="10"/>
 <path d="M-55 29H883V473H-55z" fill="none" stroke="#dcc28a" stroke-width="1.2" opacity=".86"/>
 </g>`;
}
let scenery;
// Via points separate the long crossings. Each road ends at the lower gate.
// The route list, durations and which gates are linked come exclusively from ROUTE_EDGES.
const paths={
 M1R1:[166,166,166,193],M1R2:[207,449,277,161,[442,216]],
 M2R1:[468,212,276,200,[217,220]],
 M2R3:[483,714,550,160,[705,215]],
 M3R2:[731,486,546,200,[494,218]],M3R3:[751,751,751,193],
 R1S1:[166,166,166,356],R1S3:[211,709,292,317,[384,339],[482,341],[602,368],[691,368],[709,384]],
 R2S2:[451,451,451,314],R2S3:[502,753,550,315,[545,315],[613,320],[749,380]],
 R3S1:[708,212,305,374,[671,322],[492,370],[360,367],[224,385]],
 R3S2:[765,487,760,318,[755,332],[706,332],[608,388],[494,389]]
};
const follows=(posts,from,to)=>posts.some((id,i)=>id===from&&posts[i+1]===to);
export function winterMap(selected,locked){
 scenery??=landscape();
 const roads=ROUTE_EDGES.map(([from,to,min])=>{
  const [x,x2,tx,ty,...via]=paths[from+to],r='MR'.indexOf(from[0]);
  const start=[x,ys[r]+23],end=[x2,ys[r+1]-23];
  const [vx,vy]=via.at(-1)||start;
  const angle=Math.atan2(end[1]-vy,end[0]-vx)*180/Math.PI;
  const on=follows(selected,from,to);
  const path=[start,...via,end];
  const d='M'+path.map(p=>p.join(' ')).join(' L');
  // Join the painted shaft inside the arrow, so its outline never cuts the shaft in two.
  const length=path.slice(1).reduce((total,[x,y],i)=>total+Math.hypot(x-path[i][0],y-path[i][1]),0);
  return {from,to,on,line:`<g class="map-transition${on?' atlas-lit':''}" data-leg="${from}-${to}">
   <path class="wa-bed" d="${d}"/>
   <path class="wa-point" transform="translate(${end}) rotate(${angle})" d="M-4 0L-21 -9 -17 0 -21 9Z"/>
   <path class="wa-shine" d="${d}" stroke-dasharray="${length-12} 16"/></g>`,
   time:`<g class="edge-time${on?' atlas-lit':''}" data-near="${from} ${to}" transform="translate(${tx} ${ty})">
   <rect x="-34" y="-14" width="68" height="28" rx="12"/><text text-anchor="middle" y="6">${min} мин</text></g>`};
 }).sort((a,b)=>a.on-b.on);
 const nodes=WALL_MAP.flatMap((wall,row)=>wall.values.map((digit,i)=>{
  const id=wall.id+(i+1),n=selected.indexOf(id);
  const label=wall.name+', пост '+(i+1)+', цифра замка '+digit;
  return `<g class="map-post${n>=0?' post-selected':''}" data-post="${id}" ${locked?'':`data-map-post="${id}" role="button" tabindex="0" aria-label="${label}" aria-pressed="${n>=0}"`} transform="translate(${xs[i]} ${ys[row]})">
   <title>${label}</title>
   <path class="post-hit" d="M-32 -22H71L78 -15V15L71 22H-32L-39 15V-15Z"/>
   <use href="#wa-tower" x="-53" y="1"/>
   <g class="wa-sign">
    <path d="M-32 -22H71L78 -15V15L71 22H-32L-39 15V-15Z"/>
    <path d="M-30 -19H69L75 -13V13L69 19H-30L-36 13V-13Z" fill="none" stroke="#f7daa3" opacity=".52"/>
    <text class="post-name" text-anchor="middle" x="-7" y="8">${id}</text>
    <path d="M21 -14V14" stroke="#cda876"/>
    <g class="wa-lock" transform="translate(30 -7)"><path d="M2 5V2a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2"/><rect y="5" width="12" height="10" rx="2" fill="currentColor"/><circle cx="6" cy="9" r="1.5" style="fill:#183449;stroke:none"/></g>
    <text class="post-value" text-anchor="middle" x="57" y="8">${digit}</text>
    <path class="wa-focus" d="M-29 -18H68L74 -12V12L68 18H-29L-35 12V-12Z"/>
    ${n<0?'':`<g transform="translate(72 -20)"><circle r="13"/><text text-anchor="middle" y="5">${n+1}</text></g>`}
   </g>
  </g>`;
 })).join('');
 const names=WALL_MAP.map((w,n)=>`<g transform="translate(7 ${ys[n]})">
  <path d="M0 -16H79L90 0 79 16H0" fill="#15293d" stroke="#d7bb7f"/>
  <text class="wall-row-name" text-anchor="middle" x="40" y="6">${w.name}</text></g>`).join('');
 return `<svg class="wall-map route-map wa-chart" viewBox="-61 23 950 456" preserveAspectRatio="xMidYMid meet" role="${locked?'img':'group'}" aria-labelledby="route-map-title route-map-desc" xmlns="http://www.w3.org/2000/svg"><title id="route-map-title">Полевой лист переходов между постами</title><desc id="route-map-desc">Три ряда: Мария, Роза и Сина. Девять постов с цифрами замка. Двенадцать разрешённых переходов; время каждого подписано на линии. Те же данные доступны в таблицах.</desc>
 ${scenery}${names}<g class="map-transitions">${roads.map(r=>r.line).join('')}${roads.map(r=>r.time).join('')}</g>${nodes}</svg>`;
}
export const pocketWatch=`<svg class="wa-watch" viewBox="0 0 80 94" aria-hidden="true">
 <circle cx="40" cy="11" r="9" fill="none" stroke="#8b6631" stroke-width="3"/><rect x="34" y="12" width="12" height="10" fill="#9b7543"/>
 <circle cx="40" cy="55" r="37" fill="#ab7f40" stroke="#715533" stroke-width="1.8"/>
 <circle cx="40" cy="55" r="34" fill="#ffefbc" stroke="#efd698" stroke-width="2"/>
 <circle cx="40" cy="55" r="31" fill="#fff7df" stroke="#57401a" stroke-width="1.4"/>
 ${Array.from({length:60},(_,n)=>`<path transform="rotate(${n*6} 40 55)" d="M40 25v${n%5?2:5}" stroke="#75572f" stroke-width="${n%5?.6:1.6}"/>`).join('')}
 <g fill="#513625" font-family="Georgia,serif" font-size="9" text-anchor="middle"><text x="40" y="39">XII</text><text x="60" y="58">III</text><text x="40" y="78">VI</text><text x="20" y="58">IX</text></g>
 <path d="M29 50L40 55 54 41" fill="none" stroke="#30414b" stroke-width="2.4" stroke-linecap="round"/>
 <circle cx="40" cy="55" r="3" fill="#bc8d4a" stroke="#5b4520"/></svg>`;
export const fieldEnvelope=`<svg class="wa-envelope" viewBox="0 0 130 82" aria-hidden="true">
 <defs><linearGradient id="wa-paper" x2=".15" y2="1"><stop stop-color="#fff5ce"/><stop offset="1" stop-color="#d8ae6f"/></linearGradient><radialGradient id="wa-wax" cx=".35" cy=".2" r=".78"><stop stop-color="#e55c3b"/><stop offset=".55" stop-color="#b3381d"/><stop offset="1" stop-color="#721f16"/></radialGradient></defs>
 <rect x="3" y="4" width="124" height="74" rx="2" fill="url(#wa-paper)" stroke="#916336"/>
 <path d="M4 76L65 29 126 77" fill="#f2d5a0" stroke="#ae8552"/>
 <path d="M4 5L65 54 126 5" fill="#875529" opacity=".55"/>
 <path d="M4 5L65 49 126 5" fill="url(#wa-paper)" stroke="#b48b54"/>
 <path d="M7 11L65 54 122 11M6 4V76H125V5" stroke="#a98149" stroke-dasharray="2 2" fill="none"/>
 <path d="M63 27Q75 25 79 34T81 51Q76 63 65 61Q47 64 47 46Q44 32 63 27" fill="url(#wa-wax)" stroke="#792615"/>
 <circle cx="64" cy="44" r="13" fill="none" stroke="#f09064" stroke-width="1.6"/><circle cx="64" cy="45" r="10" fill="none" stroke="#801909"/>
 <path d="M64 34L66 42 73 44 66 46 64 54 62 46 55 44 62 42Z" fill="#ffbd80" stroke="#8d2616"/></svg>`;

// Two small ink vignettes share the line work, each has its own skyline.
const engraving=(east=false)=>{
 const pine=(x,y,k)=>`<path transform="translate(${x} ${y}) scale(${k})" fill="currentColor" d="M0 -43l-4 12 3 -2 -6 11 5 -3 -7 12 6 -3 -9 13 10 -4 1 7h2l1 -7 9 4 -8 -13 6 3 -7 -12 4 2 -5 -11 3 2z"/>`;
 const tower=(x,y,k)=>`<g transform="translate(${x} ${y}) scale(${k})" stroke="currentColor" stroke-width="1.25" stroke-linejoin="round">
  <path d="M0 -63v-18" fill="none"/><path d="M1 -80q8 -3 13 0t9 0l-4 4 3 3q-5 2-10 0t-11 0Z" fill="#ad5735" stroke="none"/>
  <path fill="#f3e7c9" d="M-11 -37l-3 37 15 -2 14 2 -4 -37z"/><path d="M1 -36L12 -37 15 0 1 -2Z" fill="#637578"/>
  <path stroke-width=".8" fill="none" d="M-12 -29l13 -2 11 2M-12 -22l13 -2 12 2M-13 -15l14 -2 12 2M-13 -8l14 -2 13 2M-8 -29v6M-4 -24v7M-10 -15v7M-6 -9v7M5 -30v6M9 -22v6M5 -16v6"/>
  <path fill="currentColor" d="M-15 -39h30l-4 4H-11zM-13 -52h26v13h-26zM-17 -51L0 -66 17 -51Z"/>
  <path d="M-14 -52L0 -64 -5 -52zM-3 -52L0 -63 1 -52z" fill="#f4e3ba" stroke="none"/>
  <path d="M-10 -49h4v7h-4zM-3 -49h5v7h-5zM5 -49h4v7h-4z" fill="#efb95b" stroke="none"/>
  <path d="M-8 -1v-8a3.5 3.5 0 0 1 7 0v7" fill="currentColor"/>
  <path d="M-17 -53h34m-31 16h28" stroke="#f8efd5" stroke-width=".95"/>
 </g>`;
 const forest=east?[[4,86,.33],[13,86,.49],[27,83,.26],[39,82,.61],[47,81,.44],[59,79,.62],[75,78,.4],[86,79,.56],[119,79,.63],[128,80,.97],[139,80,.36],[148,79,1.3],[162,83,1.03],[167,83,1.45],[179,86,.8],[188,86,.55],[197,87,.47]]:[[5,87,.58],[17,85,1.12],[33,82,.85],[72,79,.4],[87,81,.68],[99,83,.48],[114,83,.56],[126,85,.33],[136,85,.46],[145,87,.36],[154,89,.23],[167,89,.22]];
 return `<svg viewBox="0 0 202 94" class="journal-engraving" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">
  <g transform="${east?'translate(202 4) scale(-1 1)':'translate(0 1)'}">
   <path d="M1 74L19 58 26 61 48 39 61 52 73 47 81 53 99 32 118 50 125 46 141 61 148 58 183 80" fill="none" stroke="#637072" stroke-width="1.3"/>
   <path d="M12 73l36 -34 -13 24 11 -7 -6 15M62 64l11 -17 -2 13M74 67l25 -35 -6 20 7 -5 -4 13M108 68l17 -22 -3 13 6 -2 -4 9" opacity=".29" fill="currentColor"/>
   <path fill="none" stroke="currentColor" stroke-width=".8" opacity=".63" d="M75 66l24 -34 -16 29m4 -3 13 -25 6 16m-11 5 5 -11 9 15 -2 -10 14 12m-13 9 18 -22 -4 14 6 -7 8 13m-115 3 27 -30 -13 22m8 -8 5 -11 3 12 5 -3 11 11M135 68l13 -10 19 14"/>
   <path stroke="#b18643" d="M41 23h21m6 0h9m55 8h26m-19 4h28m-51 -19h25m-41 4h15" opacity=".65"/>
  </g>
  ${east?'<circle cx="142" cy="24" r="13" fill="#d2a154" opacity=".72"/>':''}
  <path d="M0 85Q50 71 106 79T202 89V94H0Z" fill="#fbf1d8"/>
  ${east?tower(103,79,.69):tower(53,81,.91)}
  <g opacity=".9">${forest.map(a=>pine(...a)).join('')}</g>
  <g transform="${east?'translate(202 0) scale(-1 1)':'translate(0 0)'}" stroke="currentColor" fill="none">
   <path d="M1 86Q43 73 75 78T200 90M10 88Q53 74 87 83l30 4M0 91h101m17 -1h35" stroke-width="1.2"/>
   <path d="M7 86h26l18 -5m-28 7h30l10 -5 16 1m-15 4h26m-5 -2h16m5 3h7" opacity=".72"/>
  </g></svg>`;
};
const journalHead=`<header class="journal-heading">${engraving()}<h3 id="wa-journal-title">Журнал переходов<span> · без остановок</span></h3>${engraving(true)}</header>`;
const journalFoot=`<svg class="journal-rose" viewBox="0 0 82 30" aria-hidden="true" focusable="false">
 <path d="M0 15h82M41 1v28M32 6l18 18M50 6L32 24" fill="none" stroke="currentColor" stroke-width=".8"/>
 <circle cx="41" cy="15" r="9" stroke="currentColor" fill="none"/>
 <path fill="currentColor" d="M41 0l3 12 14 3 -14 3 -3 12 -3 -12 -14 -3 14 -3zM15 12l4 3 -4 3 -4 -3zM67 12l4 3 -4 3 -4 -3z"/>
 <path d="M41 3v12l-2 -2zM54 15H41l2 -2zM41 27V15l2 2zM28 15h13l-2 2z" fill="#fcf1d1"/>
</svg>`;
export function routeJournal(posts){
 const pages=WALL_MAP.slice(0,-1).map((wall,i)=>{
  const next=WALL_MAP[i+1];
  const groups=new Map();
  for(const [from,to,min] of ROUTE_EDGES){
   if(!from.startsWith(wall.id)||!to.startsWith(next.id))continue;
   if(!groups.has(from))groups.set(from,[]);
   const marked=follows(posts,from,to);
   groups.get(from).push(`<tr data-journal-leg="${from}-${to}"${marked?' class="journal-selected" aria-current="true"':''}><td>${from}</td><td>${to}</td><td>${min}</td></tr>`);
  }
  return `<table class="map-route-table"><caption>${wall.name} <span>→</span> ${next.name}</caption>
   <thead><tr><th scope="col">Откуда</th><th scope="col">Куда</th><th scope="col">Минуты</th></tr></thead>
   ${Array.from(groups.values(),rows=>`<tbody>${rows.join('')}</tbody>`).join('')}</table>`;
 }).join('');
 return `<section class="atlas-journal" aria-labelledby="wa-journal-title">${journalHead}
  <div class="journal-leaves">${pages}</div><div class="journal-foot" aria-hidden="true">${journalFoot}</div></section>`;
}
