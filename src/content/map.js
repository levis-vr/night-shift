import {WALL_MAP,ROUTE_EDGES} from './route.js';
export {WALL_MAP,ROUTE_EDGES} from './route.js';
const e=v=>String(v).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
export const wallMapLegend=()=>'<p class="map-legend">M — Мария, R — Роза, S — Сина. Буква и номер обозначают пост. Цифра замка указана отдельно. Стрелки — только разрешённые переходы; подписи на них — минуты. Пересечение линий не создаёт перехода.</p>';
export function wallsInset(){
 return '<svg class="walls-inset" viewBox="0 0 160 160" role="img" aria-label="Три стены и штаб в центре"><g fill="none" stroke="currentColor"><circle cx="80" cy="72" r="64"/><circle cx="80" cy="72" r="46"/><circle cx="80" cy="72" r="28"/></g><g fill="currentColor" font-family="Georgia,serif" font-size="10"><text x="143" y="78">M</text><text x="123" y="78">R</text><text x="104" y="78">S</text></g><circle cx="80" cy="72" r="4" fill="#f5efdf" stroke="#423e32" stroke-width="1.5"/><text x="80" y="91" text-anchor="middle" font-family="sans-serif" font-size="8" fill="#423e32">ШТАБ</text></svg>';
}
export function wallMapSVG({interactive=false,selected=[]}={}){
 const xs=[125,440,755],ys=[100,365,630],position=id=>[xs[Number(id[1])-1],ys['MRS'.indexOf(id[0])]];
 const edgeSvg=ROUTE_EDGES.map(([from,to,time],n)=>{
  const [x1,y1]=position(from),[x2,y2]=position(to),startY=y1+59,endY=y2-28,dx=x2-x1;
  const t=[.28,.63,.42,.69,.32,.54][n%6],cx=x1+dx*t,cy=startY+(endY-startY)*t;
  return '<g class="map-transition"><path d="M'+x1+' '+startY+' L'+x2+' '+endY+'" marker-end="url(#route-direction)"/><g class="edge-time" transform="translate('+cx+' '+cy+')"><rect x="-23" y="-12" width="46" height="23" rx="10"/><text text-anchor="middle" dy="4">'+time+' мин</text></g></g>';
 }).join('');
 const nodes=WALL_MAP.flatMap((wall,row)=>wall.values.map((value,n)=>{
  const id=wall.id+(n+1),[x,y]=position(id),chosen=selected.includes(id);
  return '<g class="map-post'+(chosen?' post-selected':'')+'" data-post="'+id+'"'+(interactive?' data-map-post="'+id+'" role="button" tabindex="0" aria-label="'+wall.name+', пост '+(n+1)+', цифра замка '+value+'" aria-pressed="'+chosen+'"':'')+' transform="translate('+x+' '+y+')"><rect class="post-hit" x="-103" y="-27" width="206" height="91" rx="5"/><circle r="5"/><text class="post-name" y="29" text-anchor="middle">'+id+'</text><text class="post-value" y="50" text-anchor="middle">Цифра замка: '+value+'</text></g>';
 })).join('');
 const labels=WALL_MAP.map((w,n)=>'<text class="wall-row-name" x="20" y="'+(ys[n]-49)+'">'+e(w.name)+' · '+w.id+'</text>').join('');
 return '<svg class="wall-map route-map" viewBox="0 0 880 715" xmlns="http://www.w3.org/2000/svg" role="'+(interactive?'group':'img')+'" aria-labelledby="route-map-title route-map-desc"><title id="route-map-title">Полевой лист переходов между постами</title><desc id="route-map-desc">Три ряда: Мария, Роза и Сина. Девять постов с цифрами замка. Двенадцать разрешённых переходов; время каждого подписано на линии. Те же данные доступны в таблицах.</desc><defs><marker id="route-direction" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8" fill="none" stroke="#736b57" stroke-width="1.3"/></marker></defs><g class="map-transitions">'+edgeSvg+'</g>'+labels+nodes+'</svg>';
}
export function wallMapTable({interactive=false,selected=[]}={}){
 return '<table class="map-post-table"><caption>Все посты и цифры замка</caption><thead><tr><th>Стена</th><th>Пост 1</th><th>Пост 2</th><th>Пост 3</th></tr></thead><tbody>'+WALL_MAP.map(w=>'<tr><th>'+w.name+' ('+w.id+')</th>'+w.values.map((v,n)=>{const id=w.id+(n+1);return '<td>'+(interactive?'<button data-map-post="'+id+'" data-map-post-table="'+id+'" aria-pressed="'+selected.includes(id)+'">'+id+'<small>Цифра замка: '+v+'</small></button>':id+' — цифра '+v)+'</td>';}).join('')+'</tr>').join('')+'</tbody></table>';
}
export function routeTable(){
 return '<table class="map-route-table"><caption>Журнал переходов · без остановок</caption><thead><tr><th>Откуда</th><th>Куда</th><th>Минуты</th></tr></thead><tbody>'+ROUTE_EDGES.map(([a,b,n])=>'<tr><td>'+a+'</td><td>'+b+'</td><td>'+n+'</td></tr>').join('')+'</tbody></table>';
}
