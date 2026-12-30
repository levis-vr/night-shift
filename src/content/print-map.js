import {WALL_MAP,ROUTE_EDGES} from './route.js';
// Geometry only: values, directions and durations always come from route.js.
const LABEL_FRACTIONS=[.4,.18,.18,.82,.18,.55,.4,.18,.72,.18,.82,.85];
export const PRINT_MAP_SIZE={width:880,height:850};
export function printMapLayout(){
 const position=id=>({x:[130,440,750][Number(id[1])-1],y:[80,420,760]['MRS'.indexOf(id[0])]});
 const posts=WALL_MAP.flatMap(w=>w.values.map((value,n)=>({id:w.id+(n+1),wall:w.name,value,...position(w.id+(n+1))})));
 const edges=ROUTE_EDGES.map(([from,to,minutes],n)=>{
  const a=position(from),b=position(to),start={x:a.x,y:a.y+60};
  // Stagger the two diagonal arrowheads arriving at S3 without rerouting either edge.
  const inset=from==='R1'&&to==='S3'?44:24;
  const length=Math.hypot(b.x-start.x,b.y-start.y);
  const end={x:b.x-(b.x-start.x)*inset/length,y:b.y-(b.y-start.y)*inset/length};
  const t=LABEL_FRACTIONS[n];
  return {from,to,minutes,start,end,label:{x:start.x+(end.x-start.x)*t,y:start.y+(end.y-start.y)*t,width:70,height:28}};
 });
 return {posts,edges};
}
export function printMapSVG(){
 const {posts,edges}=printMapLayout();
 return '<svg class="wall-map print-route-map" viewBox="0 0 880 850" xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="print-map-title print-map-desc"><title id="print-map-title">Обход постов трёх стен</title><desc id="print-map-desc">Девять постов и двенадцать разрешённых переходов. Число минут стоит непосредственно на своей стрелке, вне пересечений. Пересечение линий не является постом.</desc><defs><marker id="print-route-direction" viewBox="0 0 9 9" refX="8" refY="4.5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0L9 4.5L0 9Z" fill="#554f43"/></marker></defs><g class="print-transitions">'+edges.map(edge=>'<g class="print-transition" data-from="'+edge.from+'" data-to="'+edge.to+'" data-minutes="'+edge.minutes+'"><path d="M'+edge.start.x+' '+edge.start.y+'L'+edge.end.x+' '+edge.end.y+'" marker-end="url(#print-route-direction)"/><g class="edge-time" transform="translate('+edge.label.x+' '+edge.label.y+')"><rect x="-35" y="-14" width="70" height="28" rx="4"/><text text-anchor="middle" dy="6">'+edge.minutes+' мин</text></g></g>').join('')+'</g>'+WALL_MAP.map((wall,n)=>'<text class="wall-row-name" x="20" y="'+([80,420,760][n]-42)+'">'+wall.name+' · '+wall.id+'</text>').join('')+posts.map(p=>'<g class="map-post" data-post="'+p.id+'" data-value="'+p.value+'" transform="translate('+p.x+' '+p.y+')"><circle r="5"/><text class="post-name" y="28" text-anchor="middle">'+p.id+'</text><text class="post-value" y="50" text-anchor="middle">Цифра замка: '+p.value+'</text></g>').join('')+'</svg>';
}
