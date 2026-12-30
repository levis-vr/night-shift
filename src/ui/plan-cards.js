export const work={
 C:['Закрыть копию','После сохранения журнала убери общедоступную копию и примени новое правило. Это не завершит старые сеансы.','Копия закрыта. Новое правило действует.','M4 13h20v15H4z M9 13V9a5 5 0 0 1 10 0v4 M14 19v4 M25 6h4v17h-4'],
 E:['Выдать доступ','Новый пропуск разрешает только чтение. Выдать его можно для уже восстановленного архива.','Теперь записи можно читать. Менять их с этим доступом нельзя.','M14 12a6 6 0 1 1-12 0 6 6 0 0 1 12 0ZM14 12h16v6h-4v-3h-5v3h-3v-6 M8 23h21m-21 4h13'],
 A:['Сохранить журнал','После изменения доступа журнал пополнится. Для дела нужен исходный журнал вместе с подписью.','Журнал и подпись сохранены. План закреплён.','M6 4h20v24H6z M10 4v24 M14 10h8m-8 5h8m-8 9q2-9 4-2t6-2'],
 F:['Провести испытание','Проверь оба пропуска, правило и восстановленные записи. Без этого груз останется у штаба.','Старый пропуск отклонён, правило и записи проверены. Отправление разрешено.','M23 13a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM20 20l9 9 M8 13l4 4 6-7'],
 D:['Вернуть донесение','Верни C-04 и адрес выдачи, когда закрыты и старые сеансы, и вход через копию. Иначе записи снова подменят.','Отпечаток донесения и канал связи совпали с описью. Адрес выдачи восстановлен. Снова указан Северный двор.','M5 8h5V3h16v21h-5v5H5z M10 8h11v16 M9 14h8m-8 4h8m-8 4h5'],
 B:['Отозвать пропуск','Сохрани журнал до отзыва пропуска. Отзыв завершит оба старых сеанса. Копию надо закрывать отдельно.','Резервный доступ отозван. Связанные с ним сеансы завершены.','M2 5h28v21H2z M7 11h6m-6 5h4m-4 5h6 M18 11l8 9m-8 0 8-9']
};
export const reasons={
 AB:'После отзыва пропуска в журнале появятся новые события. Для дела нужна исходная запись.',
 AC:'Новое правило меняет доступ. Что сохранит исходные следы до этого изменения?',
 BD:'Старые сеансы ещё позволят переписать восстановленное донесение.',
 CD:'Пока доступна копия со старым правилом, подмена может повториться.',
 DE:'Пропуск должен вести в уже восстановленный архив.',
 EF:'Без нового пропуска нельзя испытать, что он позволяет делать.'
};

import {e} from './html.js';
import {cargoFiled} from '../engine/cargo.js';
import {tasks,planIssue,planView,completed,forecast} from './plan-model.js';
const short={A:'Журнал',B:'Отзыв',C:'Копия',D:'Возврат',E:'Выдача',F:'Проверка'};
const name=id=>work[id][0];
const icon=id=>`<svg class="p7-icon" aria-hidden="true" viewBox="0 0 32 32" width="32" height="32" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="${work[id][3]}"/></svg>`;
const btn=(a,k,body,attrs='')=>`<button type="button" data-p7="${a}" data-key="${k}" id="p7-${a}-${k}" ${attrs}>${body}</button>`;
const toggle=on=>'aria-pressed="'+on+'"';
const primary='class="p7-primary"';
const proof=(key,label)=>btn('proof',key,label,'class="p7-proof"');
const upper=text=>`<span class="p7-label">${text}</span>`;
const modes=(a,first,second,active)=>`<div class="p7-tabs">${[first,second].map(([key,title])=>btn(a,key,title,toggle(active===key))).join('')}</div>`;
const alert=text=>text?`<div class="p7-feedback" role="alert" tabindex="-1">${e(text)}</div>`:'';
function issueText(err){
 if(!err)return '';
 if(err.kind==='short')return 'В плане ещё нет работ — '+err.missing.map(name).join(', ')+'.';
 if(err.kind==='loop')return 'Работы ждут друг друга. Проверь круг — '+err.loop.map(name).join(' → ')+'.';
 if(err.kind==='duplicate')return 'Повтор в плане. Удали лишнюю строку и проверь ещё раз.';
 return '«'+name(err.job)+'» пока нельзя выполнить. '+reasons[err.need+err.job];
}
function adviser(p,v,fork=false){
 const issue=v.issue||planIssue(p);
 const conditions={A:'журнал сохранён',B:'старые сеансы завершены',C:'новое правило действует',D:'архив восстановлен',E:'доступ для чтения выдан'};
 let hints;
 if(fork)hints=['Что ещё действует?','Закрытие копии и отзыв доступа решают разные задачи.','Что останется открытым после каждого поручения?'];
 else if(issue?.kind==='short')hints=['Все работы попали в список?','У добавленных работ есть номер.',`В списке ${p.order.length} из шести работ. Сверь его с карточками.`];
 else if(issue?.kind==='loop')hints=['Какая работа ждёт сама себя?','В таком круге никто не может начать.',`От «${name(issue.loop.includes(v.pick)?v.pick:issue.loop[0])}» стрелки возвращаются к ней же. Проверь их направление.`];
 else if(issue?.kind==='wait'&&p.mode==='graph')hints=['Чьего результата ждёт эта работа?','Связь через другие работы тоже считается.',`Стрелки позволяют начать «${name(issue.job)}» до выполнения условия «${conditions[issue.need]}».`];
 else if(issue?.kind==='wait')hints=['Что должно быть готово к началу этой работы?','Прочти свой список сверху вниз.',`Перед работой «${name(issue.job)}» ещё не выполнено условие «${conditions[issue.need]}».`];
 else hints=[issueText(issue)||'Сверь с планом условия каждого поручения. Теперь можно проверить план.'];
 return `<aside class="p7-help" tabindex="-1"><b>Армин · ${v.hint} из ${hints.length}</b><p role="status">${e(hints[v.hint-1])}</p><div class="p7-row">${v.hint<hints.length?btn('more','','Ещё подсказка'):''}${btn('hide','','К делу')}</div></aside>`;
}
const point={A:[62,45],B:[225,26],C:[62,176],D:[225,198],E:[388,176],F:[388,45]};
function graph(p,v){
 const lines=p.edges.map(([a,b])=>{
  if(a===b)return '';
  const [x,y]=point[a],[u,z]=point[b],dx=u-x,dy=z-y,l=Math.hypot(dx,dy);
  const gap=Math.min(56/Math.abs(dx),23/Math.abs(dy));
  const k=p.edges.some(([i,j])=>i===b&&j===a)?16:0;
  let d=`M${x+dx*gap} ${y+dy*gap} Q${(x+u)/2-k*dy/l} ${(y+z)/2+k*dx/l} ${u-dx*gap} ${z-dy*gap}`;
  if(y===z){
   const dir=y<100?-1:1;
   d=`M${x} ${y+dir*22} Q225 ${y+dir*(103+(dx>0?k:-k))} ${u} ${z+dir*22}`;
  }
  return `<path d="${d}" stroke="#f4cd8a" stroke-width="2.2" fill="none" marker-end="url(#p7-tip)"/>`;
 }).join('');
 const nodes=tasks.map(id=>`<g data-p7="pick" data-key="${id}" transform="translate(${point[id].join(' ')})"><rect x="-53" y="-19" width="106" height="38" rx="5" fill="${id===v.pick?'#795325':'#1f3939'}" stroke="#cfb684"/><text text-anchor="middle" y="5" fill="#ffefc9" font-size="15">${short[id]}</text></g>`).join('');
 return `<svg class="p7-network" viewBox="0 -22 450 270" aria-hidden="true"><defs><marker id="p7-tip" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path fill="#f4cd8a" d="M0 0L10 5 0 10Z"/></marker></defs>${lines}${nodes}</svg>
 <p class="p7-sub" role="status">${v.pick?'«'+name(v.pick)+'» → Какое поручение ждёт эту работу?':'Выбери две карточки подряд. Чтобы убрать стрелку, нажми на подпись с крестиком под схемой.'}</p>
 <div class="p7-chips">${p.edges.map(([a,b],n)=>btn('remove',n,short[a]+' → '+short[b]+' ×','aria-label="Убрать связь '+name(a)+' → '+name(b)+'"')).join('')}</div>`;
}
function queue(p){
 return `<ol class="p7-queue">${Array.from({length:6},(_,n)=>{
  const id=p.order[n];
  const move=(a,title,glyph,off)=>btn(a,n,glyph,'aria-label="'+title+' · '+name(id)+'"'+(off?' disabled':''));
  return `<li data-slot="${n}"><span class="p7-num">${n+1}</span>${id?`<strong>${name(id)}</strong>${move('up','Раньше','↑',n===0)}${move('down','Позже','↓',n===p.order.length-1)}${move('remove','Убрать','×',false)}`:'<span class="p7-blank"></span>'}</li>`;
 }).join('')}</ol>`;
}
function editor(p,v){
 const net=p.mode==='graph';
 const cards=tasks.map(id=>{
  const n=p.order.indexOf(id),selected=net?v.pick===id:n>=0;
  const body=`${icon(id)}<strong>${name(id)}</strong>${selected?`<b class="p7-tick">${net?'→':n+1}</b>`:''}<span>${work[id][1]}</span>`;
  if(!net&&selected)return `<div class="p7-card p7-added" id="p7-added-${id}" tabindex="-1" role="group" aria-label="${name(id)} · в плане, ${n+1} из 6">${body}</div>`;
  return btn('pick',id,body,'class="p7-card" draggable="true"'+(net?' '+toggle(selected):''));
 }).join('');
 return `<div class="p7-strip"><div>${upper(net?'Два поручения · одна связь':'Армин · Снабжение')}<p>${net?'Проведи стрелку от работы, которую нужно закончить первой, к той, которая её ждёт. Связь через промежуточную работу тоже считается.':'Снабженцы заждались. А если мы сейчас вернём донесение, его могут снова подменить. Давай решим, с чего начать.'}</p></div>${modes('mode',['order','Порядок'],['graph','Связи'],p.mode)}</div>
 <div class="p7-grid"><section class="p7-bank"><div class="p7-row"><h3>Поручения</h3>${btn('hint','','Подсказка')}</div>
 <p class="p7-sub">${net?'Нажми на карточку, затем на следующую. Повторный выбор снимает отметку.':'Добавь все шесть работ по одному разу. Проверка плана ничего не меняет в архиве.'}</p>
 <div class="p7-cards">${cards}</div></section>
 <section class="p7-board"><div class="p7-row"><h3>${net?'Твои связи':'Твой план'}</h3><span class="p7-count" role="status">${net?'Связей · '+p.edges.length:p.order.length+' из 6'}</span></div>
 ${net?graph(p,v):queue(p)}
 <p class="p7-sub">У порядка и связей разные черновики.</p>
 ${v.hint?adviser(p,v):alert(v.error||issueText(v.issue))}
 <div class="p7-dock">${v.undo.length?btn('undo','','Отменить ход'):''}${(net?p.edges:p.order).length?btn('clear','','Очистить'):''}${btn('check','','Проверить план',primary)}</div></section></div>`;
}

const titles=['Зафиксировать улики','Журнал и подпись сохранены','Один риск остался','Оба пути подмены закрыты','Записи восстановлены','Можно ли отпустить снабженцев?','Снабженцы получили ответ'];
const nextText={
 A:'Сохрани исходный журнал вместе с подписью. После первой работы изменить план уже нельзя.',
 B:'Отзови резервный доступ. Вместе с ним закроются сеансы, в которых им пользовались.',
 C:'Закрой копию и примени проверенное правило. Тогда через прежний вход уже нельзя будет получить лишние права.',
 D:'Донесение C-04 и канал связи сверим с описью. Адрес выдачи восстановим по гербу на ящиках груза 04.',
 E:'Выдай доступ к восстановленному архиву только для чтения. С ним можно будет открыть записи, но нельзя будет их менять.'
};
const payload=(D,id)=>JSON.parse(D.documents[id].payload);
// A cargo draft may survive a rollback followed by a legacy filing.
// Only a filed warehouse proof establishes the address from a crest.
const addressLabel='I · Адрес выдачи';
const restored=S=>cargoFiled(S)?work.D[2]:'Отпечаток донесения и канал сверены с описью. Адрес выдачи — с принятым приказом.';
const addressSource=S=>cargoFiled(S)?
 'Груз 04 готовили для Северного двора. Это видно по гербу на ящиках. В утреннем приказе указан Восточный двор.':
 'По проверенным распоряжениям первоначальный адрес поставки 04 — Северный двор.';
const links={
 A:()=>proof('journal','Журнал'),B:()=>proof('sessions','Сеансы'),C:()=>proof('rule','Проект VI'),
 D:()=>proof('order',addressLabel)+proof('inventory','IV · Опись'),E:()=>proof('access','Право'),F:()=>proof('release','Разрешение')
};
export function evidence(S,D,key){
 key=({address:'order',manifest:'inventory',policy:'rule'})[key]||key;
 const i=S.incident,id=S.investigation.supply.decision;
 if(key==='journal'&&i.auditSaved){
  const events=payload(D,'audit-log').rows.filter(r=>r.includes('S-17')||r.includes('S-18'));
  return ['V · Журнал действий',events.map(row=>row.join(' · ')).join('\n')+'\nЖурнал вместе с подписью сохранён в деле.'];
 }
 if(key==='sessions'&&i.reserveRevoked)return ['V · Резервный пропуск','RESERVE-03 отозван. Оба сеанса, S-17 и S-18, завершены.'];
 if(key==='rule')return ['VI · Проект допуска',payload(D,'access-requirement').requirement+'\n\n'+S.math.logic.formula+'\n'+(i.ruleClosed?'Проект применён.':'Проект сохранён. Пока действует прежнее правило.')];
 if(key==='order'&&id&&S.completed.includes(1)){
  const status=i.oldTokenRejected?'Леви разрешил отправление в Северный двор.':'Груз остаётся у штаба до разрешения на выезд.';
  return [addressLabel,addressSource(S)+'\n\n'+status];
 }
 if(key==='inventory'){
  const doc=payload(D,'archive-manifest');
  return ['IV · Подписанная опись',doc.record+' · '+doc.relayContact+'\nОтпечаток — '+doc.sha256.match(/.{1,4}/g).join(' ')+'\n\n'+(i.recordsRestored?restored(S):'Источник выбран. Запись ещё не восстановлена.')];
 }
 if(key==='access'&&i.newKey)return ['Доступ к архиву','Новый пропуск NEW-READ-01 разрешает только чтение (ARCHIVE-READ).'+'\n'+(i.oldTokenRejected?'Проверка пройдена.':'Испытание впереди.')];
 if(key==='release'&&i.oldTokenRejected)return ['RELEASE-04 · Поставка 04',payload(D,'RELEASE-04').text];
}
function receipts(S,plan){
 const p=S.math.plan,n=p.executed.length;
 return `<section class="p7-board"><div class="p7-row"><h3>Квитанции восстановления</h3><span class="p7-count">${n} из 6</span></div>
 ${p.mode==='graph'&&!n?'<p class="p7-sub">Один из возможных порядков</p>':''}
 <ol class="p7-receipts">${plan.order.map((id,k)=>{
  const done=completed(S,id),open=plan.free&&n<2&&!planView(S).priority&&['B','C'].includes(id);
  const mark=done?'✓':open?'◇':k+1;
  const text=done?(id==='D'?restored(S):work[id][2]):id==='B'?'Оба сеанса ещё открыты.':id==='C'?'Копия доступна. Старое правило действует.':'В плане';
  return `<li class="${done?'p7-done':!open&&plan.jobs.includes(id)?'p7-next':''}"><span class="p7-num">${mark}</span><div><strong>${name(id)}</strong><small>${text}</small>
  </div>${done?`<div class="p7-chips">${links[id]()}</div>`:''}</li>`;
 }).join('')}</ol></section>`;
}
function priority(v,p){
 const choice=(k,text)=>btn('priority',k,`<strong>${v.priority===k?'✓ ':''}${name(k)}</strong><small>${text}</small>`,toggle(v.priority===k));
 return `<fieldset class="p7-priority"><legend class="p7-fork-help">Какой риск убрать первым?${btn('hint','','Подсказка')}</legend>${v.hint?adviser(p,v,true):''}${choice('B','Сеансы завершатся. Копия пока останется доступной.')}${choice('C','Новое правило вступит в силу. Старые сеансы пока останутся открытыми.')}</fieldset>`;
}
function execution(S,D,groups){
 const p=S.math.plan,v=planView(S),n=p.executed.length,step=!groups||v.step,plan=forecast(S,step);
 const finished=S.completed.includes(7),cargo=cargoFiled(S);
 const {jobs,choose,unresolved}=plan;
 const summary=['','Оба сеанса ещё открыты, копия доступна.',S.incident.backupClosed?'Копия закрыта, проверенное правило действует. Старые сеансы всё ещё открыты.':'Оба старых сеанса завершены. Копия всё ещё доступна, пока действует прежнее правило.','Сеансы завершены, копия закрыта. Теперь можно вернуть донесение и адрес.','Донесение и адрес выдачи восстановлены.','Осталось проверить восстановление. Груз пока у штаба.'];
 const toolbar=!finished&&n<5&&groups?modes('pace',['group','По группам'],['step','По одной работе'],step?'step':'group'):'';
 let body='';
 if(finished){
  const release=payload(D,'RELEASE-04');
  body=`<article class="p7-sheet">${upper('RELEASE-04 · Поставка 04')}<h3>${e(release.point)}</h3><p>${e(release.text)}</p><strong class="p7-stamp">Отправление разрешено</strong></article>
  <p>${cargo?'Старый пропуск отклонён. Новый даёт только чтение. Правило проверено. Донесение и канал совпали с описью, адрес — с гербом на грузе 04.':'Старый пропуск отклонён. Правило проверено, новый доступ даёт только чтение. Отпечаток C-04 и канал совпали с описью, двор — с приказом.'}</p>`;
 }else if(n===6){
  body=btn('file','','Подтвердить итог испытания',primary);
 }else{
  const preview=n===5?`${upper('Протокол испытания')}<ul><li>Старый пропуск должен получить отказ.</li><li>Правило должно совпасть с приказом. У нового пропуска должно быть только право чтения.</li><li>${cargo?'Отпечаток C-04 и канал должны совпасть с описью. Адрес выдачи должен соответствовать гербу на грузе 04.':'Отпечаток C-04 и канал должны совпасть с описью, адрес — с принятым приказом.'}</li><li>Требуется подтверждение разрешения на отправление.</li></ul>`:
   upper(step?'Следующее поручение':'До следующей паузы')+jobs.map(id=>unresolved&&id!=='A'?'<p>Одно из двух поручений по доступу</p>':`<div class="p7-job">${icon(id)}<div><strong>${name(id)}</strong><small>${id==='D'&&!cargo?'Копию C-04 вернут по описи. Адрес возьмут из принятого приказа и сверят канал.':nextText[id]}</small></div></div>`).join('');
  const runText=jobs.length===1?(unresolved?'Выполнить поручение':name(jobs[0])):n?'Продолжить по плану':'Начать работы';
  const sources=(completed(S,'D')?'':proof('address',addressLabel)+proof('manifest','IV · Донесение и канал'))+
   (completed(S,'C')?'':proof('policy','VI · Правило'));
  body=`${summary[n]?'<p>'+summary[n]+'</p>':''}<article class="p7-sheet">${preview}</article>${choose?priority(v,p):''}
  ${sources?'<div class="p7-chips">'+sources+'</div>':''}
  ${v.hint?'':alert(v.error)}<div class="p7-dock">${n?'':btn('edit','','Изменить план')}${btn('run','',runText,primary)}</div>`;
 }
 return `<div class="p7-grid"><section class="p7-bank">${toolbar}<h3 tabindex="-1" id="p7-next">${titles[n]}</h3>${body}</section>${receipts(S,plan)}</div>`;
}
export function content(S,D,groups){
 const v=planView(S),p=S.math.plan;
 return `<div class="p7-content" ${v.busy?'inert':''}>${p.verified?execution(S,D,groups):editor(p,v)}</div>${v.busy?'<div role="status" class="p7-wait">Сохраняем результат работы…</div>':''}`;
}
export function phase(S){
 const p=S.math.plan,n=p.executed.length;
 return !p.verified?'Черновик':!n?'План принят. До первой работы его можно изменить.':S.completed.includes(7)?'Испытание пройдено':'План закреплён · '+n+' из 6';
}

