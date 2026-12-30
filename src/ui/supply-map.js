import {NS} from '../content/night-shift-writing.js';
import {ORDER_IDS,SERVICES,SUPPLY_NAMES} from '../content/supply.js';
import {e,feedbackSlot} from './html.js';
import {letter,other,supplyProjection,supplyAction,serviceOrder} from './supply-map-model.js';

const title=id=>e(SUPPLY_NAMES[id]||id);
const order=o=>'Приказ '+letter(o);
const moment=s=>e(s?.split(' ').at(-1));
const proof=p=>p.path.slice(1,-1).map(title).join(' → ');
const codes=p=>p.edges.map(e=>e.id).join(' → ');
const stamp={USABLE:'✓ Действует',REVOKED:'× Отзыв',NO_ORDER_RIGHT:'× Нет права',EXPIRED:'× Срок истёк'};
const label=p=>stamp[p.mark]||(p.draft?'Черновик':p.edges.slice(1).map(e=>e.id).join(' → '));
const btn=(a,id,text,cls='',active,aria='')=>`<button type="button" tabindex="0" data-sm="${a}" data-id="${e(id)}" class="${cls}"${active===undefined?'':' aria-pressed="'+active+'"'}${aria?' aria-label="'+e(aria)+'"':''}>${text}</button>`;
const mini=(a,text,cls='')=>btn(a,'',text,cls);
const seal=`<svg viewBox="0 0 64 48" width="46" height="36" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M2 42h60M6 38h52M10 35V19h44v16m-49-16 27-16 27 16H5Zm8-4h38M16 21v14m6-14v14m6-14v14m8-14v14m6-14v14m6-14v14M3 45h58"/><circle cx="32" cy="11" r="2"/></svg>`;

function chart(m){
 const {ui,byId,paths,orders,locked,group,byOrder}=m;
 const sel=(a,id)=>ui.page===a&&ui.key===id;
 const current=ui.page==='path'?byId(ui.key):null;
 const cards=ORDER_IDS.map(o=>`<button type="button" class="sm-order" id="sm-doc-${o}" data-open="${o}"><span class="sm-seal">${letter(o)}</span><span><small>${order(o)} · выдан в ${moment(orders[o].issuedAt)}</small><b>${e(orders[o].point)}</b><span>${e(orders[o].contact)}</span></span></button>`).join('');
 const tree=SERVICES.map(s=>{
  const branches=paths.filter(p=>p.firstService===s);
  const links=branches.map(p=>{
   const via=p.path.length>3?p.path.slice(2,-1).map(title).join(' → '):'Напрямую';
   const content=`<b>${letter(p.order)}</b><span>${via}</span><small>${label(p)}</small>`;
   return btn('path',p.id,content,'sm-link '+(p.mark?'sm-marked':''),sel('path',p.id),[order(p.order),proof(p),label(p)].join(' · '));
  }).join('');
  return `<div class="sm-line ${current?.firstService===s||sel('service',s)?'sm-active':''}"><div class="sm-dept"><strong>${title(s)}</strong><small>${branches[0]?.edges[0].id||''}</small></div><div class="sm-leaves">${links}</div></div>`;
 }).join('');
 const status=ORDER_IDS.map(o=>`<span><b>${letter(o)}</b> · ${group[o]?(group[o]===1?'общая служба':'разные службы'):'отметок '+byOrder(o).filter(p=>p.mark).length}</span>`).join('');
 return `<div class="sm-orders">${cards}</div><div class="sm-chart">
 <div class="sm-top"><b>Передача полномочий</b><span>${locked?'Вывод принят · Только чтение':'Выбери ветвь A или B, чтобы открыть записи'}</span></div>
 <div class="sm-tree"><div class="sm-root">${seal}<b>Штаб</b><small>ROOT</small></div><div class="sm-lanes">${tree}</div></div>
 <div class="sm-foot"><div>${status}</div></div></div>`;
}
function record(r,basis){
 return `<div class="sm-record ${r.id===basis?'sm-basis':''}"><b>${r.id}</b><div><strong>${title(r.from)} → ${title(r.to)}</strong><div><span>${r.rights.map(r=>r==='orders'?'приказы':'чтение').join(', ')}</span><time>${e(r.validFrom)}–${e(r.validUntil)}</time></div></div></div>`;
}
function revText(m){
 return m.pack.revocations.map(r=>`<div class="sm-note"><b>${e(r.id)} · Штаб</b> С ${moment(r.effectiveAt)} отозван сертификат <b>${e(r.certificateId)}</b>.</div>`).join('');
}
function revoke(m){return m.opened||m.locked?revText(m):mini('rev','Открыть запись отзыва · r12','sm-wide')}
function pair(m,o){
 const paths=m.active(o),count=m.group[o];
 if(paths.length!==2)return '';
 return `<div class="sm-pair"><strong>${count?letter(o)+' · '+(count===2?'Две независимые службы':'Одна общая служба'):'Сразу после штаба у этих путей одна служба или две?'}</strong>
 ${paths.map(p=>`<small>${proof(p)} · ${codes(p)}</small>`).join('')}
 ${count||m.locked?'':`<div class="sm-flex">${btn('pair','1'+o,'Одна общая')}${btn('pair','2'+o,'Две разные')}</div>`}</div>`;
}
function feedback(m){
 const {ui}=m;
 return ui.message?`<div tabindex="-1" class="sm-note sm-feedback ${ui.error?'is-error':''}" role="${ui.error?'alert':'status'}">${e(ui.message)}</div>`:'';
}
function originals(m){
 const {q,byOrder}=m;
 return ORDER_IDS.map(o=>{
  const stored=[...q.paths[o],...q.saved[o],...q.positive[o],...Object.values(q.negative[o].rows).flatMap(r=>r.paths)];
  const drafts=[...new Set(stored.filter(a=>a.length&&!byOrder(o).some(p=>p.mark&&a.join('>')===p.path.join('>'))).map(a=>a.map(title).join(' → ')))];
  return drafts.length?`<details><summary>Черновики · ${order(o)} (${drafts.length})</summary>${drafts.map(t=>'<p>'+t+'</p>').join('')}</details>`:'';
 }).join('');
}

const questions={
 L:'Оцени цепочки A и B отдельно. В каждом звене на 08:30 должно действовать право отдавать приказы — срок не истёк, разрешение не отозвано.',
 M:'Сверка на 08:30',K:'Посмотри, кому передала права каждая смена.'
};
const scope=m=>m.ui.page==='path'?m.byId(m.ui.key)?.firstService:m.ui.page==='service'?m.ui.key:'';
const point=(m,o)=>order(o)+' · '+e(m.orders[o].point);
const status=p=>p.mark?stamp[p.mark]+(p.basis?' · '+e(p.basis)+(p.mark==='REVOKED'?' + r12':''):''):'Без отметки';
const stories={
 L:['Что штаб разрешил Снабжению?','Право отдавать приказы должно дойти до отправителя.','Сверь права в общей записи с правами в той строке, которую проверяешь.'],
 M:['На какой час мы сверяем записи?','Важны и срок, и то, что произошло после выдачи.','Сопоставь 08:30 со сроком в выбранной строке и сверь номер с записью отзыва.'],
 K:['Кому смена передала права?','Проверь всю цепочку от штаба до отправителя.','Сравни права на стрелках к смене и от неё.'],
 pair:['Где эти пути расходятся?','Посмотри, кто получил полномочия прямо от штаба.','Сравни первые записи обеих цепочек.']
};
function hints(m){
 const {ui,q,active,group}=m,a=q.decision,p=ui.page==='path'&&m.byId(ui.key),reason=p&&ui.pending[p.id];
 if(ui.topic==='no-revocation')return ['При каких условиях цепочка действует?','Сверь права и сроки у каждой записи.','Посмотри, что разрешал каждый сертификат в 08:30. Есть ли основание отклонить ветвь?'];
 if(reason)return ['На какую запись ты сошлёшься?','Нужен сертификат именно из этой цепочки.',{
  NO_ORDER_RIGHT:'В каждой ли записи есть право отдавать приказы?',EXPIRED:'Сравни время окончания с 08:30',REVOKED:'Сопоставь номер в r12 с номерами в этой цепочке'
 }[reason]];
 if(scope(m)==='K'&&(p?p.edges.length===2:m.paths.filter(r=>r.firstService==='K'&&!r.mark).every(r=>r.edges.length===2)))
  return ['От кого пришло подтверждение?','Сверь права службы и отправителя.','Действовали ли обе записи в 08:30 и разрешали ли приказы?'];
 if(scope(m))return stories[scope(m)];
 if(ui.topic==='pair')return stories.pair;
 if(a&&group[a]===1)return ['Оба пути действуют, но служба у них одна. Для выбора адреса нужны две разные'];
 if(a&&active(a).length<2)return ['Что говорят отметки под этим адресом?','Для выбора нужны две разные службы.',`Посмотри, сколько действующих путей у приказа ${letter(a)} и с каких служб они начинаются.`];
 if(ORDER_IDS.some(o=>active(o).length===2&&!group[o]))return stories.pair;
 if(a&&m.byOrder(other(a)).some(r=>!r.mark))return ['Все ли службы мы учли?','Одной неудачной цепочки мало.',`В разборе приказа ${letter(other(a))} остались строки без отметки. Открой одну из них.`];
 return ['За каким адресом стоят независимые службы?','Проследи путь от штаба через первую службу к букве приказа.','Для выбора хватит двух независимых подтверждений. Чтобы отклонить другой приказ, проверь все пути к его отправителю.'];
}
function hint(m){
 if(!m.ui.hint||m.locked)return '';
 const lines=hints(m),n=Math.min(lines.length,m.ui.level);
 return `<div class="sm-hint" tabindex="-1" role="status"><span>Армин · ${n} из ${lines.length}</span> ${e(lines[n-1])}
  ${n<lines.length?mini('hint','Ещё подсказка'):''}${mini('hide','К делу')}</div>`;
}
function row(m,p){
 const {ui,locked,opened}=m,kind=ui.pending[p.id];
 const records=p.edges.slice(1).map(r=>record(r,p.basis)).join('');
 const choices=[['NO_ORDER_RIGHT','Нет права'],['EXPIRED','Истёк срок'],['REVOKED','Был отзыв']];
 const needRev=kind==='REVOKED'&&!opened;
 const answer=p.mark||locked?
  `<div class="sc-mark"><strong>${p.mark?status(p):'В вывод не вошла'}</strong>${locked?'':mini('erase','Снять отметку')}</div>`:
  `<div class="sc-ask">Можно учесть эту цепочку?</div>
    <div class="sc-choices">${btn('claim','USABLE','Да, цепочка действует','',false)}
    ${choices.map(([id,text])=>btn('claim',id,text,'',kind===id)).join('')}</div>
    ${kind&&!needRev?`<div class="sc-basis">Какой сертификат это доказывает? ${p.edges.map(r=>btn('basis',r.id,r.id)).join('')}</div>`:''}`;
 return `<section class="sc-row" aria-label="${order(p.order)} · ${proof(p)}" data-route="${p.id}">
  ${records}${answer}${ui.page==='path'&&ui.key===p.id&&!ui.hint?feedback(m):''}</section>`;
}
function service(m,s){
 const {paths,ui,locked}=m,rows=paths.filter(p=>p.firstService===s);
 const showNext=s==='L'&&!paths.some(p=>p.mark)&&!locked;
 const current=rows.find(p=>p.id===ui.key);
 return `<div class="sc-brief">${showNext?`<span class="sc-voice" data-text-id="NS.C1.AUTH.NEXT"><b>Армин</b> ${e(NS('NS.C1.AUTH.NEXT'))}</span>`:''}
 <div class="sc-common">${record(rows[0].edges[0])}<div class="sc-prompts">${questions[s]}${s==='M'?revoke(m):''}</div></div></div>
 <div class="sc-columns">${ORDER_IDS.map(o=>`<article class="sc-card">
  <h3>${point(m,o)}</h3>${rows.filter(p=>p.order===o).map(p=>row(m,p)).join('')}</article>`).join('')}</div>
 <div class="sc-foot">${!current&&ui.message?feedback(m):''}<p>${locked?'Принятый вывод · Только чтение':rows.some(p=>ui.pending[p.id])?'':rows.some(p=>!p.mark)?(s==='L'?'Если цепочка не действует, выбери причину и укажи сертификат.':'Оцени каждую цепочку отдельно. Если она не действует, выбери причину и укажи сертификат.'):'Отметки попадают в вывод сразу.'}</p></div>`;
}
function summary(m){
 const {q,locked,byOrder,orders,ui,S}=m,a=q.decision,b=other(a);
 const accepted=locked&&!!a;
 const result=accepted?`<div class="sc-receipt" tabindex="-1" id="sm-filed">
  <strong>${point(m,a)}. Подтверждение через «${e(orders[a].contact)}». Для приказа ${letter(b)} не хватило независимых подтверждений.</strong>
  <p>${S.incident?.oldTokenRejected&&S.math.plan.executed.includes('F')?'Разрешение на отправление выдано позже.':'По HOLD-04 груз остаётся у штаба до отдельного разрешения.'}</p>
  ${m.justFiled&&S.completed.length===1?`<div class="sc-next"><p><b>Армин</b> ${e(NS('NS.C1.SUCCESS'))}</p><button class="sm-main" data-action="next-case">К главе II</button></div>`:''}
 </div>`:`<h2>Какой адрес подтвердим снабженцам?</h2>`;
 const cards=ORDER_IDS.map(o=>{
  const label=point(m,o);
  const claims=byOrder(o).map(p=>btn('path',p.id,`<span>${proof(p)}</span><strong>${p.mark?status(p):locked?'В вывод не вошла':'Проверить →'}</strong>`,'sc-line',undefined,order(o)+' · '+proof(p)+' · '+status(p))).join('');
  return `<article class="sc-card" data-summary="${letter(o)}">
   <h3>${locked?label:btn('pick',o,label,'sc-address',a===o)}</h3>
   ${pair(m,o)}${ui.pairOrder===o&&!ui.hint?feedback(m):''}${claims}
  </article>`;
 }).join('');
 const started=m.paths.some(p=>p.mark);
 const send=a?mini('send','Подтвердить '+letter(a)+' и отклонить '+letter(b),'sm-main'):'';
 const early=!locked&&!started?'<p class="sc-empty">Здесь появятся твои отметки. Открой строку под любым адресом, чтобы проверить её.</p>':'';
 return result+early+(!ui.pairOrder&&!ui.hint?feedback(m):'')+`<div class="sc-columns">${cards}</div>`+
  (locked?'':`<div class="sc-foot"><p>Для выбора хватит двух независимых подтверждений. Чтобы отклонить другой приказ, проверь все пути к его отправителю.</p>${send}</div>`);
}
function reference(m){
 const {locked}=m;
 const button=(id,label)=>`<button type="button" id="sm-doc-${id}" data-open="${id}">${label}</button>`;
 return `<div class="sc-reference">
  <aside class="sc-terms"><b>Как читать цепочку</b><p>${e(NS('NS.C1.RULE'))}</p>
   <p>Стрелка показывает, кто кому передал права. Отзыв отменяет право с указанного времени.</p></aside>
  <h2>Схема полномочий</h2>${chart(m)}
  <div class="sc-foot">${button('supply-policy','Подписанное правило')}${button('AUTH-04','Ведомость')}
  ${button('orders-workspace','Оба приказа')}${locked?'':'<button type="button" data-supply-view="rule">К сверке ключа</button>'}</div>
  <h3>Записи из ведомости</h3>${originals(m)}${revoke(m)}
  <div class="sc-columns">${m.pack.records.map(r=>record(r)).join('')}</div></div>`;
}
// Highlight the next tab without adding a second navigation row. A seventh mark is optional.
function nextTab(m,s){
 if(!s||m.locked||m.ui.overview)return '';
 if(ORDER_IDS.some(o=>new Set(m.active(o).map(p=>p.firstService)).size>=m.pack.policy.independentServices
  &&m.byOrder(other(o)).every(p=>p.mark)))return 'verdict';
 const unfinished=id=>m.paths.some(p=>p.firstService===id&&!p.mark);
 if(unfinished(s))return '';
 const at=serviceOrder.indexOf(s);
 return serviceOrder.slice(at+1).concat(serviceOrder.slice(0,at)).find(unfinished)||'verdict';
}
function markup(m){
 const {ui,locked}=m,s=scope(m),next=nextTab(m,s);
 const body=ui.overview?reference(m):s?service(m,s):summary(m);
 const tab=(id,text)=>btn(id==='verdict'?'verdict':'service',id==='verdict'?'':id,
  (next===id?'<span aria-hidden="true">→ </span>':'')+text,next===id?'sm-main':'',!ui.overview&&(id==='verdict'?!s:s===id));
 return `<div class="sc-header"><div class="sc-tabs" role="group" aria-label="Сверка служб">
   ${serviceOrder.map(id=>tab(id,title(id))).join('')}
   ${tab('verdict',locked?'Принятый вывод':next==='verdict'?'К выводу':'Вывод')}
  </div><div class="sc-tools">
   ${!locked&&!ui.overview&&ui.undo.length?mini('undo','Отменить ход'):''}
   ${!locked&&!ui.overview&&!ui.hint?mini('hint','Подсказка'):''}
   <button type="button" data-sm="overview" aria-expanded="${!!ui.overview}" aria-controls="sc-content">${ui.overview?'К сверке':'Схема и правило'}</button>
  </div></div>
  ${!ui.overview&&s?`<div class="sc-status" data-text-id="NS.C1.AUTH.CHECKED">${e(NS('NS.C1.AUTH.CHECKED'))} <span>AUTH-04 · ${e(m.pack.policy.checkTime)}</span></div>`:''}
  ${hint(m)}<div id="sc-content">${body}</div>`;
}
export function supplyMap(S,D,{justFiled=false}={}){
 const m=supplyProjection(S,D);
 if(!m)return '<p role="alert">Вернись к сверке подписей и состава пакета.</p>';
 Object.assign(m.ui,{hint:false,level:0,message:'',topic:'',error:false});
 return `<section class="supply-workspace sm sc" id="path-message" tabindex="-1" data-supply-stage="6"><div class="sm-content">${markup({...m,justFiled})}</div>${feedbackSlot('investigation-feedback')}</section>`;
}
function update(ctx,root,button){
 const S=ctx.getState(),m=supplyProjection(S,ctx.data);
 if(!m)return;
 const {ui}=m,route=button.closest('[data-route]')?.dataset.route;
 const {sm:action,id=''}=button.dataset;
 const box=root.closest('.attachment-body'),top=box.scrollTop;
 const navigate=['service','verdict','overview','path'].includes(action);
 if(route&&route!==ui.key)supplyAction(m,'path',route);
 if(action==='overview'){
  ui.overview=!ui.overview;ui.hint=false;
 }else{
  if(navigate||action==='undo')ui.overview=false;
  let sent=false;
  supplyAction(m,action,id,(...args)=>{
   Object.assign(ui,{undo:[],page:'verdict',key:'',from:'',hint:false,overview:false});
   sent=true;ctx.submit(...args);
  });
  if(sent||!root.isConnected)return;
 }
 const current=supplyProjection(S,ctx.data);
 const area=root.querySelector('.sm-content');
 area.innerHTML=markup(current);
 box.scrollTop=navigate?0:top;
 const target=area.querySelector('[data-route="'+(route||ui.key||'')+'"]');
 const same=[...area.querySelectorAll('button[data-sm]')].find(el=>el.dataset.sm===action&&(el.dataset.id||'')===id);
 const anchor=(action==='overview'?same:null)||area.querySelector('.sm-hint,.sm-feedback')||
  (action==='claim'&&ui.pending[route]==='REVOKED'&&!current.opened?area.querySelector('[data-sm=rev]'):null)||
  (action==='claim'?target?.querySelector('[data-sm=basis]'):null)||
  (action==='rev'?target?.querySelector('[data-sm=basis]')||area.querySelector('.sc-prompts'):null)||
  (action==='hint'||action==='hide'?area.querySelector('[data-sm=hint]'):null)||
  (action==='pair'?area.querySelector('[data-summary="'+letter(id.slice(1))+'"] .sm-pair'):null)||
  (action==='path'||action==='undo'||route?target:null)||same||area.querySelector('[aria-pressed=true]');
 if(anchor){
  if(anchor.tagName!=='BUTTON')anchor.tabIndex=-1;
  anchor.focus({preventScroll:true});
  const rect=anchor.getBoundingClientRect(),clip=box.getBoundingClientRect();
  if(rect.top<clip.top+3||rect.bottom>clip.bottom-3)anchor.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
 }
 ctx.capture();ctx.persist();
}
export function supplyMapClick(ctx,button,event){
 const root=button.closest('.sm');if(!root)return;
 // On a pointer click WebKit may focus the enclosing sheet. Let history capture
 // the actual source link before the ordinary document handler navigates.
 if(button.dataset.open){button.focus({preventScroll:true});return;}
 if(!button.dataset.sm)return;
 event.preventDefault();event.stopImmediatePropagation();
 ctx.capture();ctx.motion.cancel();update(ctx,root,button);
}
export function installSupplyKeys(ctx){
 document.addEventListener('keydown',ev=>{
  if(ev.key!=='Escape'||document.querySelector('dialog[open]'))return;
  const root=document.querySelector('#path-message.sm');if(!root)return;
  const m=supplyProjection(ctx.getState(),ctx.data);if(!m)return;
  const action=m.ui.hint?'hide':m.ui.overview?'overview':'';
  if(!action)return;
  ev.preventDefault();ev.stopImmediatePropagation();
  update(ctx,root,root.querySelector('[data-sm='+action+']'));
 },true);
}

