import {e,feedbackSlot} from './html.js';
import {storyDisplay} from '../content/story-display.js';
import {T} from '../content/scenario-rework.js';
import {eventName,isCopy,isPost,timeAction,timeHints,timePrompt,timeProjection,timeReport} from './time-model.js';

const route=`<svg class="td-route" viewBox="0 0 350 78" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round">
 <path d="M13 57h52M25 57l5-25h20l5 25m-27-12 23 12m-23 0 23-12M25 32h30v-9H25zM19 23l21-13 21 13zM40 10V1l14 3-14 3m-8 16v9m15-9v9M278 57h64m-59 0V32h54v25m-61-25 34-21 34 21zM296 57V40h-7v17m24 0V44c0-6-7-6-7 0v13m24 0V40h-7v17"/>
 <path stroke-dasharray="4 5" d="M71 48C113 7 125 64 174 39S234 29 268 46"/><circle cx="71" cy="48" r="3"/><circle cx="268" cy="46" r="3"/>
 <g stroke="none" fill="currentColor" font-size="13" text-anchor="middle"><text x="43" y="74">Пост</text><text x="310" y="74">Архив</text></g></svg>`;
const icon=`<svg width="40" height="40" viewBox="0 0 40 40" fill="none" stroke="currentColor" aria-hidden="true"><circle cx="20" cy="20" r="19"/><circle cx="20" cy="20" r="16" stroke-dasharray="1.7 2.5"/><path d="M11 25l9-5 12-1" stroke-width="2"/><circle cx="20" cy="20" r="1.8" fill="currentColor"/></svg>`;
const steps=['Правки','Сеанс','Время','Вывод'];
const previousStep={2:'К правкам',3:'К сеансу',4:'К сравнению времени'};
const button=(key,value,label,cls='',attributes='')=>`<button type="button" class="${cls}" data-time-${key}="${e(value)}" ${attributes}>${label}</button>`;
const press=yes=>'aria-pressed="'+yes+'"';
const disable=blocked=>blocked?'disabled':'';
const next=(step,label,enabled)=>button('next',step,label+' →','td-primary',disable(!enabled));
const number=n=>String(n).padStart(2,'0');
const times=pair=>pair.map(row=>row[0]).join(' — ');
const count=list=>'Отмечено '+list.length+' из 2';
const sourceTitle=(title,tag)=>`<div class="td-caption">${e(tag)}</div><h4>${e(title)}</h4>`;
const quote=row=>`<div class="td-clip"><b>${e(row[0])} · ${e(row[1])}</b><p>${e(row[3])}</p></div>`;
const task=(title,text,tag='')=>`<div class="td-task"><div><h3 id="audit-stage-title" tabindex="-1">${e(title)}</h3>${tag?'<small>'+e(tag)+'</small>':''}</div><p>${e(text)}</p></div>`;
const sortedRows=m=>m.rows.map((row,index)=>({row,index})).sort((a,b)=>a.row[0].localeCompare(b.row[0]));
const diamond='<b class="td-diamond" aria-hidden="true">◆</b>';
function journal(m){
 const {locked,changes,i}=m;
 const ledger=sortedRows(m).map(({row,index})=>{
  const selected=i.auditEvents.includes(index);
  const mark='<span class="td-mark" aria-hidden="true">'+(selected?'◆':'◇')+'</span>';
  const content=`${mark}<time>${e(row[0])}</time><span class="td-code">${e(row[1])}</span><span>${e(row[3])}</span>`;
  return locked?`<div class="td-entry" data-marked="${selected}">${content}</div>`:button('change',index,content,'td-entry',press(selected));
 }).join('');
 const panel=locked?'Ромбом отмечены обе записи из принятого вывода.':'Отметь две записи. В одной меняли донесение, в другой — пункт и канал поставки.';
 const main=task(locked?'Изменения в архиве':'Что изменили в архиве?',panel,count(changes))+'<div class="td-log">'+ledger+'</div>';
 const side=sourceTitle('Дело о поставке 04','На полях · Армин')+
  (locked?'':'<p>В журнале стоит имя архивиста. Давай выясним, что под этим именем изменили.</p>')+
  '<p>C-04 — донесение о поставке. По нему отряд должен был забрать груз.</p>'+
  (changes.length?changes.map(row=>`<div class="td-clip"><b>${e(row[0])} · ${e(row[1])}</b><p>${e(row[2])} · ${e(eventName(row))}</p></div>`).join(''):'<blockquote>«С обвинениями погоди. Покажи, что записано в журнале».</blockquote><small>Леви</small>');
 return {main,side,action:next(2,'Сверить правки',changes.length===2),status:changes.length===2?'Сверь отмеченные строки. Чтобы заменить запись, сначала сними отметку.':'Нажми на строку, чтобы поставить или снять отметку.'};
}

function sessions(m){
 const {i,locked,changes,ui,previewOK}=m;
 const id=locked?i.session:ui.preview;
 const records=m.rows.filter(row=>row[1]===id);
 const buttons=m.sessions.map(code=>{
  const row=m.rows.find(r=>r[1]===code);
  const content=`<b>${e(code)}</b><small>${e(row[2])}</small>`;
  return button('session',code,content,'',press(id===code));
 }).join('');
 const selection=locked?'':`<div class="td-sessions">${buttons}</div>`;
 const matches=records.map(row=>`<div class="td-line" data-marked="${changes.includes(row)}"><time>${e(row[0])} ${changes.includes(row)?diamond:''}</time><span>${e(row[3])}</span></div>`).join('');
 const main=task(locked?'Сеанс '+id:'Что связывает обе правки?',locked?'Обе строки относятся к одному входу в журнал.':'У каждого входа свой номер сеанса. Посмотри записи по каждому номеру и подтверди сеанс, в котором прошли обе правки.')+
  selection+(matches||'<p class="td-wait">Открой сеанс, чтобы увидеть его записи.</p>');
 const side=sourceTitle('Твои две правки','Выписка из журнала')+changes.map(quote).join('')+
  '<p>Номер рядом со временем указывает на сеанс, в котором произошло событие. В самой записи может упоминаться другой сеанс.</p>';
 let status='Открой любой сеанс. Осмотр не меняет выбор.';
 if(id){
  if(previewOK)status='Здесь есть обе отмеченные правки. Можно проверить, хватило ли времени на дорогу.';
  else if(records.some(isCopy))status='BACKUP создал плановую копию. Ни донесение, ни поставку в этом сеансе не меняли.';
  else if(records.length&&records.every(isPost))status='На посту записи только читали. Ни одной из двух правок здесь нет.';
  else status='В этом сеансе нет обеих правок. Сопоставь его номер с выпиской.';
 }
 return {main,side,status,error:!!id&&!previewOK,action:next(3,id?'Выбрать '+e(id):'Выбрать сеанс',previewOK)};
}

function documents(m){
 const list=m.proof.map(({id,title,verified})=>{
  const text=id==='audit-log'?m.rows.map(row=>row.join(' · ')).join('\n\n'):storyDisplay(m.D.documents[id].payload);
  return `<details data-time-source="${id}" data-verified="${verified}"><summary>${e(title)} <span>${verified?'✓ Проверено':'Без проверки'}</span></summary><pre>${e(text)}</pre></details>`;
 }).join('');
 return '<div class="td-sources">'+list+'</div>';
}
function lanes(m){
 const {i,locked}=m;
 const head=`<div class="td-legend"><span>${diamond} Правка</span><span>● Время для сравнения</span></div>
  <div class="td-lane td-places"><div>Внешний пост</div><div>Центральный архив<small>Сеанс правок · ${e(i.session)}</small></div></div>`;
 return head+sortedRows(m).map(({row,index})=>{
  const [time,session,place]=row;
  const picked=m.indices.includes(index),change=i.auditEvents.includes(index);
  const cls='td-point '+(isPost(row)?'td-post':'td-archive');
  const label=`<span><span aria-hidden="true">${change?diamond+' ':''}${picked?'●':'○'}</span> ${e(eventName(row))}</span><span class="td-code">${e(session)}</span>`;
  const aria=`aria-label="${e([time,place,eventName(row),session,...(change?['отмечено как правка']:[])].join(', '))}"`;
  const point=locked?`<div class="${cls}" data-marked="${picked}">${label}</div>`:button('point',index,label,cls,press(picked)+' '+aria);
  return `<div class="td-lane" data-marked="${picked}"><time>${e(time)}</time>${point}</div>`;
 }).join('');
}
function ruler(m){
 const {pair,measured,minimum,comparison}=m;
 const scale=measured?Math.max(comparison.gap,minimum):minimum;
 const bar=value=>'<div><i style="width:'+(scale>0?value*100/scale:0)+'%"></i></div>';
 return `<div class="td-ruler">
  <span>Пешком с грузом нужно не меньше</span><b>${minimum||'—'} мин</b>${bar(minimum)}
  <span>${measured?e(times(pair)):'Между отметками'}</span><b data-time-gap>${measured?comparison.gap+' мин':'—'}</b>${bar(measured?comparison.gap:0)}
 </div>`;
}
function timeline(m){
 const {pair,pairOK,pairIssue,i,verified,locked,comparison,directed,measured}=m;
 const title=locked?'Сравнение времени':directed?'Успел бы человек с поста дойти до архива ко второй правке?':'Хватило бы времени на дорогу?';
 const resume=pair.length===2?'Продолжим с твоих отметок. ':pair.length===1?'Продолжим с твоей отметки. ':'';
 const goal=locked?'Здесь отмечены события, которые вошли в вывод.':directed?
  'Найди на внешнем посту событие между двумя правками. Отметь его и вторую правку в Центральном архиве. Сверь промежуток между ними с путевым листом.':
  resume+'Сравни событие на внешнем посту с записью сеанса '+i.session+' в Центральном архиве. Хватило бы времени дойти пешком с грузом?';
 const main=task(title,goal,count(pair))+lanes(m);
 const side=sourceTitle('Путевой лист','Внешний пост · ARCHIVIST-07')+route+ruler(m)+
  '<p>Удалённый вход с устройства поста FIELD-2 не предусмотрен. Назначение на пост не доказывает, что архивист всё время был там.</p>'+
  '<p>С правом SUPPLY-WRITE сервис может подписывать правки от имени архивиста.</p>'+documents(m);
 let status='События идут по порядку. Длительность показывают полосы на путевом листе.';
 const gap=measured?'Между отметками '+comparison.gap+' мин. ':'';
 if(pairIssue)status=gap+pairIssue;
 else if(pairOK)status=gap+(directed?'За это время дойти пешком с грузом ко второй правке нельзя.':'Пешком с грузом за это время не успеть.')+(verified?'':' Проверь подписи трёх источников.');
 else if(pair.length)status=timePrompt(m);
 const action=verified?next(4,'К черновику',m.ready):button('verify','','Проверить источники','td-primary');
 return {main,side,action,status,error:!!pairIssue};
}

function report(m,justFiled){
 const {locked,i,oldChoice,cuts,pair,changes,comparison}=m;
 const legacy=['compromised','traitor'].includes(oldChoice);
 const lines=timeReport(m).map(([text,kind],index)=>{
  const n=index+1;
  if(locked){
   if(kind===true||kind===null&&(!oldChoice?.startsWith('cut:')||cuts.has(n)))return '';
   return '<p class="td-filed-line">'+e(text)+'</p>';
  }
  return button('cut',n,'<small>'+number(n)+'</small><span>'+e(text)+'</span>','td-sentence'+(kind===null?' td-version':''),press(cuts.has(n)));
 }).join('');
 let main;
 if(locked){
  main=`<div class="td-filed" id="audit-stage-title"><h3 id="audit-filed-title" tabindex="-1">Вывод передан Леви</h3>${lines}
   ${justFiled?'<p><b>Армин</b> · В журнале упомянут резервный токен. Давай выясним, откуда он взялся.</p>':''}
   <details><summary>Армин · на полях</summary><p>${e(T('C5.reference'))}</p></details></div>`;
 }else{
  const previous=legacy?'<p class="td-prior">В прежнем черновике '+(oldChoice==='traitor'?'было обвинение архивиста':'была версия о чужом доступе')+'. Сверь каждую фразу с уликами.</p>':'';
  main=task('Что мы можем сказать наверняка?','Вычеркни необоснованные утверждения. Версию можно оставить или убрать. Повторное нажатие вернёт фразу в донесение.')+previous+lines;
 }
 const side=sourceTitle('Что есть в деле','Сверка · 3 источника')+
  '<div class="td-clip"><b>Сеанс '+e(i.session)+'</b>'+changes.map(row=>'<p>'+e(row[0])+' · '+e(eventName(row))+'</p>').join('')+'</div>'+
  '<div class="td-clip"><b>'+e(times(pair))+' · '+comparison.gap+' мин</b><p>'+pair.map(row=>e(row[2]+' · '+eventName(row))).join(' → ')+'</p><p>Пешком с грузом нужно минимум '+m.minimum+' мин.</p></div>'+
  '<p>Пропуск архивиста даёт только чтение. После выдачи SUPPLY-WRITE сервис может подписывать правки от его имени.</p>'+documents(m);
 return {main,side,status:'В донесение попадут оставшиеся строки.',action:button('submit','','Передать вывод Леви','td-primary')};
}

function contents(m,options={}){
 const {ui,locked,stage}=m;
 const sheet=[journal,sessions,timeline,report][stage-1](m,options.justFiled);
 const tools=locked?'<span class="td-stamp">Только чтение</span>':(ui.undo.length?button('undo','','Отменить ход'):'')+(ui.level||stage===3&&m.ready?'':button('help','','Подсказка'));
 const heading=steps.map((text,index)=>{
  const n=index+1;
  return locked?button('review',n,text,'',n===stage?'aria-current="step"':''):`<span ${n===stage?'aria-current="step"':''}><b>${n<stage?'✓':n}</b> ${text}</span>`;
 }).join('');
 const hint=ui.level&&!locked?`<div class="td-hint" tabindex="-1" role="status"><b>Армин · ${ui.level} из 3</b><p>${e(timeHints(m)[ui.level-1]).replace('Проверить источники','<em class="action-label">Проверить источники</em>')}</p><div>${ui.level<3?button('help','','Следующая →'):''}${button('hide','','Закрыть')}</div></div>`:'';
 const conflict=m.conflict&&ui.preview===m.i.session?m.conflict:'';
 const status=ui.message||conflict||sheet.status;
 const error=ui.message?ui.error:!!(sheet.error||conflict);
 const onward=options.justFiled&&stage===4?'<button type="button" class="td-primary" data-open="portal-workspace">К старому порталу снабжения →</button>':'';
 const actions=locked?onward:(stage>1?button('back','','← '+previousStep[stage]):'')+sheet.action;
 return `<div class="td-head"><div class="td-title">${icon}<h2>События одного утра</h2></div><nav aria-label="Этапы исследования">${heading}</nav><div class="td-tools">${tools}</div></div>
 ${hint}<div class="td-grid"><section class="td-paper">${sheet.main}</section><aside class="td-board">${sheet.side}</aside></div>
 <div class="td-footer"><p tabindex="-1" data-time-status role="${error?'alert':'status'}">${locked?'Вывод принят. Все материалы доступны для чтения.':e(status)}</p>${actions?'<div>'+actions+'</div>':''}</div>
 ${feedbackSlot('investigation-feedback')}`;
}
export function timeDesk(S,D,options={}){
 const m=timeProjection(S,D);
 return `<section id="time-desk" data-audit-current="${m.stage}" aria-label="События одного утра">${contents(m,options)}</section>`;
}

function update(root,m,key,value,keyboard){
 const box=root.closest('.attachment-body');
 const before=box?.scrollTop||0;
 const opened=[...root.querySelectorAll('details[data-time-source][open]')].map(el=>el.dataset.timeSource);
 root.dataset.auditCurrent=String(m.stage);
 root.innerHTML=contents(m);
 for(const el of root.querySelectorAll('details[data-time-source]'))el.open=opened.includes(el.dataset.timeSource);
 if(box)box.scrollTop=before;
 const find=action=>[...root.querySelectorAll('button[data-time-'+action+']')].find(btn=>!btn.disabled&&btn.getAttribute('data-time-'+action)===value);
 let target=find(key);
 if(key==='help'){
  if(m.ui.level===1)m.ui.helpTop=before;
  target=root.querySelector('.td-hint');
 }
 if(key==='hide')target=root.querySelector('.td-tools [data-time-help]');
 if(key==='verify'||key==='next'||key==='submit'||m.ui.error)target=root.querySelector('[data-time-status]');
 if(!target&&keyboard)target=root.querySelector('h3');
 if(!target)return;
 if(keyboard||key==='help'||key==='hide'||m.ui.error)target.focus({preventScroll:true});
 if(key==='hide'&&box&&!keyboard)box.scrollTop=m.ui.helpTop??before;
 else if(key==='help'||keyboard)target.scrollIntoView({block:'nearest',behavior:'instant'});
}

export function installTime(ctx){
 document.addEventListener('click',event=>{
  const button=event.target.closest('button');
  const root=button?.closest('#time-desk');
  if(!root||button.disabled||!root.isConnected)return;
  const attr=[...button.attributes].find(a=>a.name.startsWith('data-time-'));
  if(!attr)return;
  const key=attr.name.slice('data-time-'.length),value=attr.value;
  const S=ctx.getState();
  if(S.chat.attachment!=='audit-log')return;
  event.preventDefault();event.stopImmediatePropagation();
  ctx.capture();ctx.motion.cancel();
  const model=timeProjection(S,ctx.data);
  if(Number(root.dataset.auditCurrent)!==model.stage){ctx.render(false);return;}
  const repair=!model.locked&&model.stage!==model.requested;
  if(repair)S.drafts.audit={...S.drafts.audit,stage:String(model.stage)};
  const result=timeAction(model,key,value,ctx);
  if(result?.submitted)return;
  if(result?.go||repair){ctx.auditStage(result?.go||model.stage);return;}
  if(!root.isConnected||ctx.getState()!==S)return;
  update(root,timeProjection(S,ctx.data),key,value,event.detail===0);
  ctx.capture();ctx.persist();
 },true);
}
