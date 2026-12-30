const opening='Утром ящики перепутали. Для какого двора вчера собрали груз 04? Вмятины от шнуров лучше видны при боковом свете.';
const refusal='Так эти ящики стоять не могли. Давай ещё раз сверим рисунок и следы сетки на стыках.';
const instruction='Собери обе партии. В каждой раме должны сойтись и герб, и следы сетки.';
const finale='Вечером груз 04 готовили для Северного двора. Откуда в приказе Восточный? Поищем ответ в конверте Ханджи.';

// Mount the approved "Two crests" workbench on the active game attachment.
// Only the game engine can accept a layout. The board keeps transient gestures local.
export function mountCargo(root,{graphics,state,change,submit,advance,canAdvance,hold,replyText}){
 const {imgs:skins,lights,turns:initialTurns}=graphics;
 const {host}=root;
 const controller=new AbortController();
 const listen=(target,type,fn,capture=false)=>target.addEventListener(type,fn,{capture,signal:controller.signal});
 const q=s=>root.querySelector(s);
 const workshop=q('#shop'),left=q('#left'),right=q('#right'),rack=q('#reserve'),reply=q('#reply'),check=q('#check'),goal=q('#goal'),verdict=q('#verdict');
 const img=key=>'data:image/webp;base64,'+skins[key];
 const glyph=name=>'<svg aria-hidden="true"><use href="#'+name+'"/></svg>';
 const fixed=i=>i===0||i===15;
 const reserve=i=>i>=9&&i<15;
 const valid=i=>Number.isInteger(i)&&i>=0&&i<24&&!fixed(i);
 const placeName=i=>{
  const n=i<9?i:reserve(i)?i-9:i-15,w=reserve(i)?2:3;
  return (i<9?'Груз 04':reserve(i)?'На столе':'Соседняя партия')+', ряд '+(Math.floor(n/w)+1)+', место '+(n%w+1);
 };
 const hotkeys=['KeyR','Delete','Backspace'];
 const slotEl=[],buttons=[];
 const items=[...state.items],angles=[...state.angles];
 const won=state.done;
 const rotation=id=>(angles[id]-initialTurns[id]+4)%4*90;
 const ready=()=>items.slice(9,15).every(v=>v===null);
 let picked=null,drag=null;
 function save(){
  // Keep the visual angle continuous across 270° → 360° but persist exact quarter turns.
  change({items:[...items],angles:angles.map(a=>a%4),side,rejected:workshop.classList.contains('failure')});
 }
 for(const frame of [left,rack,right])frame.replaceChildren();
 const icon=(name,text,keys)=>'<button type="button" class="'+name+'" aria-label="'+text+'" aria-keyshortcuts="'+keys+'" title="'+text+' · '+keys+'">'+glyph(name)+'</button>';
 for(let i=0;i<24;i++){
  const tile=document.createElement('div');
  tile.dataset.slot=i;tile.className='place';
  tile.innerHTML='<button type="button" class="space" aria-describedby="keys"></button>'+(!fixed(i)?'<div class="tools">'+icon('turn','Повернуть','R')+(!reserve(i)?icon('remove','Убрать из рамы','Delete'):'')+'</div>':'<div class="tag"><strong>'+(i?'05':'04')+'</strong><span>Закреплён</span></div>');
  slotEl.push(tile);buttons.push(tile.firstElementChild);
  (i<9?left:reserve(i)?rack:right).append(tile);
 }
 for(const frame of [left,right])for(const corner of ['tl','tr','bl','br'])frame.insertAdjacentHTML('beforeend','<svg class="corner '+corner+'" aria-hidden="true"><use href="#bracket"/></svg>');

 const lamp=q('#lamp'),hint=q('#hint');
 const hints=['','Каждый штабель стянули своей сеткой. Проверь узор и следы шнуров на всех четырёх стыках вокруг центра.','Одну и ту же партию можно собрать по-разному. Если подходящего ящика не хватает, загляни в соседнюю раму.'];
 let side=state.side,lampDrag=null,skipTap=false,helping=0;
 function lampPosition(level){
  host.style.setProperty('--side',String(level));
 }
 function light(next){
  const changed=side!==next;
  side=next;
  host.classList.remove('sliding');
  lampPosition(+side);
  lamp.setAttribute('aria-pressed',String(side));
  lamp.title=side?'Вернуть фонарь':'Посветить сбоку';
  if(changed)save();
 }
 function lampAbort(){
  const {id}=lampDrag;
  lampDrag=null;
  if(lamp.hasPointerCapture(id))lamp.releasePointerCapture(id);
  light(side);
 }
 listen(lamp,'pointerdown',e=>{
  if(won||e.button!==0||!e.isPrimary||drag||lampDrag)return;
  skipTap=false;
  lampDrag={id:e.pointerId,x:e.clientX,travel:lamp.getBoundingClientRect().width*.378,level:+side,moved:false};
  lamp.setPointerCapture(e.pointerId);
 });
 function slide(e){
  if(!lampDrag||lampDrag.id!==e.pointerId)return;
  const d=lampDrag,dx=e.clientX-d.x;
  if(Math.abs(dx)<4&&!d.moved)return;
  d.moved=true;
  host.classList.add('sliding');
  d.level=Math.min(1,Math.max(0,+side+dx/d.travel));
  lampPosition(d.level);
 }
 listen(lamp,'pointermove',slide);
 listen(lamp,'pointerup',e=>{
  if(!lampDrag||lampDrag.id!==e.pointerId)return;
  slide(e);
  const d=lampDrag;lampDrag=null;
  if(d.moved){
    skipTap=true;
    light(d.level>=.5);
  }
 });
 for(const what of ['lostpointercapture','pointercancel'])listen(lamp,what,()=>{if(lampDrag)lampAbort()});
 listen(window,'blur',()=>{if(lampDrag)lampAbort()});
 listen(lamp,'click',e=>{
  e.stopPropagation();
  if(skipTap&&e.detail){skipTap=false;return}
  if(!won)light(!side);
 });
 listen(lamp,'keydown',e=>{
  if(!won&&['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){
   e.stopPropagation();e.preventDefault();
   light(e.key==='ArrowRight'||e.key==='End');
  }
 });
 function speak(){
  reply.textContent=helping?hints[helping]:workshop.classList.contains('failure')?refusal:opening;
  hint.textContent=['Подсказка','Ещё подсказка','К делу'][helping];
  hint.setAttribute('aria-expanded',String(!!helping));
 }
 listen(hint,'click',()=>{if(!won){helping=(helping+1)%3;speak()}});

 function announce(text){q('#status').textContent=text}
 function render(){
  workshop.classList.toggle('held',picked!==null);
  workshop.classList.toggle('won',won);
  for(const [i,tile] of slotEl.entries()){
   const id=items[i],full=id!==null,face=buttons[i];
   const changed=face.dataset.box!==String(id);
   if(changed){
    face.dataset.box=String(id);face.replaceChildren();
    if(full){const picture=new Image();picture.alt='';picture.draggable=false;picture.src=img(id);face.append(picture);const shadow=new Image();shadow.alt='';shadow.draggable=false;shadow.className='groove';face.append(shadow)}
   }
   face.className=full?'boxface'+(fixed(i)||won?' fixed':''):'space';
   face.disabled=won||fixed(i);
   tile.classList.toggle('chosen',picked===i);
   if(!fixed(i)){
    tile.querySelector('.tools').hidden=!full||won;
    tile.querySelector('.turn').setAttribute('aria-label','Повернуть · '+placeName(i));
    if(!reserve(i))tile.querySelector('.remove').hidden=picked!==i||items.slice(9,15).every(v=>v!==null);
   }
   if(full){
    const [wood,relief]=face.children;
    if(changed||relief.dataset.orientation!==String(angles[id]%4)){
     relief.dataset.orientation=String(angles[id]%4);
     relief.src='data:image/webp;base64,'+lights[id][angles[id]%4];
     wood.style.transform=relief.style.transform='rotate('+(angles[id]*90)+'deg)';
    }
    face.setAttribute('aria-label',!fixed(i)?'Ящик, '+placeName(i)+', поворот '+rotation(id)+'°':(i?'05':'04')+' · Закреплён');
    if(!fixed(i)&&!won)face.setAttribute('aria-pressed',String(picked===i));else face.removeAttribute('aria-pressed');
   }else{
    face.removeAttribute('aria-pressed');face.setAttribute('aria-label',(!reserve(i)?'Поставить ящик':'Вернуть на стол')+' · '+placeName(i));
   }
   if(changed&&full&&!fixed(i)&&!won&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&face.animate)face.animate([{transform:'scale(1.02) translateY(-2px)'},{transform:'scale(1)'}],{duration:150,easing:'ease-out'});
  }
  check.disabled=!won&&!ready();
 }
 function revise(){
  if(workshop.classList.contains('failure')){workshop.classList.remove('failure');speak()}
  save();
 }
 function select(i){
  if(won||!valid(i))return;
  if(picked!==null&&picked!==i)return move(picked,i);
  buttons[i].focus({preventScroll:true});
  if(items[i]===null){announce('Сначала выбери ящик.');return}
  picked=picked===i?null:i;
  announce(picked===null?'Выбор снят.':'Ящик выбран. Укажи место.');
  render();
 }
 function move(from,to){
  if(won||!valid(from)||!valid(to)||from===to||items[from]==null)return;
  [items[from],items[to]]=[items[to],items[from]];
  picked=null;revise();render();buttons[to].focus({preventScroll:true});
  announce((items[from]===null?'Ящик перенесён. ':'Ящики поменялись местами. ')+placeName(to)+'.');
 }
 function rotate(i){
  if(won||!valid(i)||items[i]==null)return;
  const id=items[i];
  angles[id]++;revise();render();announce(placeName(i)+', поворот '+rotation(id)+'°.');
 }
 function removeBox(i){
  if(won||!valid(i)||reserve(i)||items[i]==null)return;
  const empty=items.findIndex((v,j)=>reserve(j)&&v===null);
  if(empty!==-1)move(i,empty);
 }
 function clearDrag(){
  if(!drag)return;
  const old=drag;drag=null;
  old.ghost?.remove();old.tile.classList.remove('dragging');
  for(const el of slotEl)el.classList.remove('over');
  if(old.face.hasPointerCapture(old.pid))old.face.releasePointerCapture(old.pid);
 }
 function restore(){
  light(side);
  lamp.disabled=won;
  hint.hidden=won;
  rack.hidden=won;
  verdict.hidden=!won;
  check.type='button';
  check.hidden=won&&!canAdvance;
  workshop.classList.toggle('failure',!won&&state.rejected);
  announce('');
  render();
  if(!won){
   q('#left-label').textContent='Груз 04';
   goal.textContent=instruction;
   check.querySelector('span').textContent='Проверить обе партии';
   delete check.dataset.action;
   q('#order').textContent='';
   q('#hold').textContent='';
   speak();
   return;
  }
  goal.textContent='Герб Северного двора';q('#left-label').textContent='Груз 04 · Герб Северного двора';reply.textContent=replyText??finale;
  q('#order').innerHTML='Поставка 04 · Доставить груз <strong>в Восточный двор.</strong>';
  q('#hold').textContent=hold??'Груз остаётся у штаба до разрешения на выезд.';
  check.querySelector('span').textContent='К конверту Ханджи';
  check.dataset.action='next-case';
  q('#seal').setAttribute('aria-describedby','goal order hold');
  q('#seal').focus({preventScroll:true});
 }
 listen(check,'click',event=>{
  event.stopPropagation();
  if(won){if(canAdvance)advance();return}
  if(!ready()||drag||lampDrag)return;
  // On success the game remounts this view. A technical error remains with the host.
  if(submit()==='MISS'&&!controller.signal.aborted){
   helping=0;workshop.classList.add('failure');speak();
   if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&reply.animate)reply.animate([{opacity:.55},{opacity:1}],{duration:210});
  }
 });
 const pos=el=>Number(el?.closest('[data-slot]')?.dataset.slot);
 const at=(x,y)=>pos(root.elementFromPoint(x,y));
 listen(root,'pointerdown',event=>{
  if(won||!event.isPrimary||event.button!==0||drag||lampDrag)return;
  const face=event.target.closest('.boxface:not(.fixed)');if(!face)return;
  const tile=face.parentNode,rect=tile.getBoundingClientRect();
  drag={tile,face,pid:event.pointerId,i:pos(tile),x:event.clientX,y:event.clientY,dx:event.clientX-rect.x,dy:event.clientY-rect.y,size:rect.width};
  face.setPointerCapture(event.pointerId);
 });
 listen(root,'pointermove',event=>{
  if(!drag||drag.pid!==event.pointerId)return;
  const d=drag,x=event.clientX,y=event.clientY;
  if(!d.ghost){
   if(Math.hypot(x-d.x,y-d.y)<6)return;
   d.ghost=document.createElement('div');d.ghost.id='ghost';d.ghost.setAttribute('aria-hidden','true');
   d.ghost.style.width=d.ghost.style.height=d.size+'px';
   for(const layer of d.face.children)d.ghost.append(layer.cloneNode());root.append(d.ghost);
   d.tile.classList.add('dragging');
  }
  d.ghost.style.left=x-d.dx+'px';d.ghost.style.top=y-d.dy+'px';
  const j=at(x,y);
  for(let i=1;i<24;i++)slotEl[i].classList.toggle('over',!fixed(i)&&j===i&&j!==d.i);
 });
 let suppress=null;
 listen(root,'pointerup',event=>{
  if(!drag||event.pointerId!==drag.pid)return;
  const d=drag,j=at(event.clientX,event.clientY);clearDrag();
  if(!d.ghost)return;
  suppress={pid:event.pointerId,at:event.timeStamp};
  if(valid(j)&&j!==d.i)move(d.i,j);
 });
 listen(root,'pointerdown',()=>{suppress=null});
 for(const type of ['lostpointercapture','pointercancel'])listen(root,type,e=>{if(drag?.pid===e.pointerId)clearDrag()});
 listen(window,'blur',clearDrag);
 listen(q('#work'),'click',event=>{
  if(won)return;
  if(suppress&&event.detail&&event.timeStamp-suppress.at<550){suppress=null;return}
  const btn=event.target.closest('button');
  if(!btn||btn.disabled)return;
  const i=pos(btn);
  if(btn.matches('.turn'))rotate(i);
  else if(btn.matches('.remove'))removeBox(i);
  else select(i);
 });
 listen(q('#work'),'contextmenu',event=>{
  const i=pos(event.target);
  if(valid(i)&&items[i]!=null&&!won){event.preventDefault();rotate(i)}
 });
 const coords=Array.from({length:24},(_,i)=>i<9?[i%3,i/3|0]:i<15?[3+(i-9)%2,(i-9)/2|0]:[5+(i-15)%3,(i-15)/3|0]);
 function keyboard(event){
  if(won||event.defaultPrevented||event.isComposing||event.metaKey||event.altKey||event.ctrlKey)return;
  const i=pos(event.target);
  if(event.key==='Escape'){
   if(!lampDrag&&!drag&&!helping&&picked===null)return;
   event.preventDefault();
   event.stopPropagation();
   if(lampDrag){lampAbort();skipTap=true;return}
   if(drag)suppress={pid:drag.pid,at:event.timeStamp};
   else if(helping){helping=0;speak();return}
   clearDrag();picked=null;announce('Выбор снят.');render();
   return;
  }
  if(drag||lampDrag)return;
  if(event.code==='KeyL'||/^[lLдД]$/.test(event.key)){event.preventDefault();if(!event.repeat)light(!side);return}
  if(event.code==='KeyR'||/^r$/i.test(event.key)||hotkeys.includes(event.key)){
   const source=valid(i)&&items[i]!==null?i:picked;
   if(!source)return;
   event.preventDefault();
   if(event.key==='Backspace'||event.key==='Delete')removeBox(source);else rotate(source);
   return;
  }
  if(!valid(i)||!event.key.startsWith('Arrow'))return;
  const [x,y]=coords[i];
  const axis=event.key==='ArrowLeft'||event.key==='ArrowRight'?0:1;
  const sign=event.key==='ArrowLeft'||event.key==='ArrowUp'?-1:1;
  const options=coords.map(([a,b],n)=>[n,(axis?a-x:b-y),(axis?b-y:a-x)*sign]).filter(([n,off,d])=>valid(n)&&d>0).sort((a,b)=>Math.abs(a[1])-Math.abs(b[1])||a[2]-b[2]);
  if(options.length){event.preventDefault();buttons[options[0][0]].focus()}
 }
 listen(root,'keydown',keyboard);
 // WebKit can leave the body focused after a pointer click. In that case handle
 // an active gesture before the game's document-level Escape returns to the desk.
 listen(document,'keydown',event=>{
  const origin=event.composedPath()[0];
  if(origin!==document.body&&origin!==host&&origin!==document.documentElement)return;
  if(!host.isConnected||host.closest('[inert],[hidden]')||document.querySelector('dialog[open]'))return;
  keyboard(event);
 },true);
 restore();
 return ()=>{
  controller.abort();
  clearDrag();
  if(lampDrag)lampAbort();
 };
}
