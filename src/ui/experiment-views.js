import {actionText} from './action-labels.js';
import {e,feedbackSlot} from './html.js';
import {NS} from '../content/night-shift-writing.js';
import {T} from '../content/scenario-rework.js';
import {storyDisplay} from '../content/story-display.js';
import {backupEvidence,portalEvidence} from '../tools/evidence.js';
import {backupField,portalRequestDetails} from './evidence.js';
import {OLD_RULE} from '../math/logic.js';
import {bench,code,conditions,requestRecord,checked,fields,linked,accepted,found,stages} from './experiment-model.js';

const keys=['P','S','R'],names=['Пропуск','Разрешение','Токен'];
const answer=ok=>ok?'Допуск':'Отказ';
const bits=v=>keys.map(k=>k+' = '+Number(v[k])).join(' · ');
const next=(stage,label)=>`<button type="button" class="primary" data-portal-stage="${stage}">${label}</button>`;
const tag=text=>`<span class="ex-tag">${text}</span>`;
const button=(action,label,cls='',disabled=false)=>`<button type="button" class="${cls}" data-action="${action}"${disabled?' disabled':''}>${label}</button>`;
const open=(id,label)=>`<button type="button" data-open="${id}">${label}</button>`;
const note=(who,text)=>`<aside class="ex-note"><b>${who}</b><p>${e(text)}</p></aside>`;
const signature='access-requirement';
const detail=(S,key)=>'data-ex-detail="'+key+'"'+(bench(S).opened.has(key)?' open':'');
function copy(S,D){
 const source=portalEvidence(D),shown=S.drafts.portal?.tab==='source',ready=found(S);
 // Both readings come from the same signed exhibit. Display its text, never insert its HTML.
 const lines=Array.from(source.matchAll(/<(h1|p)>([^<]*)<\/\1>/gi),m=>`<p>${e(storyDisplay(m[2]))}</p>`).join('');
 return `<div class="ex-columns"><aside class="ex-paper">
  ${tag('Армин · Снабжение')}<h3>Что осталось после переноса?</h3>
  <p>${actionText(NS('NS.C6.SEARCH'))}</p>
  <p>Обе вкладки показывают один лист. В исходнике видны и пометки, которые не попали на страницу.</p>
  ${ready?'<p class="ex-stamp">Копия найдена</p>':''}</aside>
  <section class="ex-sheet"><div class="ex-tools" role="group" aria-label="Один лист в двух видах">
  <button type="button" data-tab="page" aria-pressed="${!shown}">Страница</button>
  <button type="button" data-tab="source" aria-pressed="${shown}">Исходник</button></div>
  <div id="portal-content">${shown?'<pre>'+e(storyDisplay(source))+'</pre>':lines||e(storyDisplay(source))}</div>
  ${ready?`<div class="ex-tools">${open('backup','Открыть найденную копию')}${next(2,linked(S)?'Посмотреть сверку с журналом':'Сопоставить с журналом S-17')}</div>`:
  `<form id="portal-form"><input type="hidden" name="tab" value="${shown?'source':'page'}">
   <label class="field"><b>${e(NS('NS.C6.PATH'))}</b>
   <span>Путь включает папку и имя файла, например <code>/archive/list</code>. Начни со знака /.</span>
   <input type="text" name="path" maxlength="160" autocomplete="off" autocapitalize="off" spellcheck="false" value="${e(S.drafts.portal?.path||'')}" required data-required-message="Укажи обозначение из пометки о переносе."></label>
   <button type="submit" class="primary">Открыть файл</button></form>
   <pre id="portal-output" class="tool-output" role="status" hidden></pre>`}
  </section></div>`;
}
const fieldNames={credentialId:'Номер доступа',legacyToken:'Значение токена',issuedFor:'Выдан для',scope:'Назначение',session:'Сеанс',device:'Устройство'};
function evidence(S,D){
 const matched=linked(S),done=S.completed.includes(6),pair=fields(S),a=backupEvidence(D),b=requestRecord(D);
 const sheet=(i,label,record,list)=>`<section class="ex-paper"><h3>${label}</h3>
  ${list.map(k=>{
    const chosen=pair[i]===k;
    const attr=i?`data-request-field="${k}"${k==='credentialId'?' data-request-credential="'+e(record[k])+'"':''}`:`data-backup-field="${k}"`;
    const value=e(i?record[k]:backupField(record,k));
    const content=`<span>${chosen?'✓ ':''}${fieldNames[k]}</span><b>${value}</b>`;
    if(matched)return `<div class="ex-field${chosen?' ex-linked':''}">${content}</div>`;
    return `<button type="button" class="ex-field" ${attr} aria-pressed="${chosen}" aria-label="${fieldNames[k]} · ${label} · ${value}">${content}</button>`;
  }).join('')}
  ${i?`<details ${detail(S,'log')}><summary>Запись целиком</summary>${portalRequestDetails(b)}${matched?open('portal-requests','Открыть журнал'):''}</details>`:`<details ${detail(S,'copy')}><summary>Где обнаружена копия</summary><p>${e(backupField(a,'exposedAt'))}</p>${open('backup','Открыть документ')}</details>`}
 </section>`;
 return `${note(matched?'Армин':'Моблит',matched?NS('NS.C6.LINK.OK'):'При входе токен предъявляют как жетон. В журнале остаётся номер доступа. Отметь на каждом листе строку, по которой можно узнать один и тот же доступ.')}
 <div class="ex-pair">${sheet(0,'Старая копия',a,['credentialId','legacyToken','issuedFor','scope'])}${sheet(1,'Журнал S-17',b,['session','device','credentialId'])}</div>
 <p id="credential-selection" role="status">Копия · ${fieldNames[pair[0]]||'строка не выбрана'} &nbsp; / &nbsp; Журнал · ${fieldNames[pair[1]]||'строка не выбрана'}</p>
 ${feedbackSlot('portal-link-feedback')}
 ${matched?`<p class="ex-stamp">Подписи сверены · ${e(a.credentialId)} → ${e(b.session)}</p><p>Как жетон попал к тому, кто вошёл в архив, пока неизвестно.${done?'':' Проверим, почему его хватило для входа.'}</p>
  <div class="ex-tools">${next(3,done?'Посмотреть сохранённый опыт':'Провести опыт на копии')}</div>`:
  button('portal-link','Сопоставить записи и проверить подписи','primary')}`;
}
function lesson(S){
 const n=bench(S).lamps;
 return `<details class="ex-lesson" ${detail(S,'lesson')}><summary>Как читать знаки</summary>
  <p>1 означает «да», 0 — «нет». Для ∧ (И) нужны оба условия. Для ∨ (ИЛИ) хватит хотя бы одного. Знак ¬ (НЕ) меняет ответ на обратный.</p>
  <p>Сначала разбери скобки, затем НЕ, И, ИЛИ.</p><p>Зажги один фонарь, затем оба. Как меняются ответы?</p>
  <div class="ex-tools">${[1,2].map(j=>`<button type="button" data-lamp="${j}" aria-pressed="${!!(n&j)}">Фонарь ${j} · ${n&j?'горит':'погашен'}</button>`).join('')}</div>
  <p role="status">И · оба горят? ${n===3?'Да':'Нет'}<br>ИЛИ · горит хоть один? ${n?'Да':'Нет'}</p></details>`;
}
function policy(S,D,trial){
 const signed=checked(S,D,signature),v=S.math.logic.counterexample,record=requestRecord(D);
 return `<aside class="ex-paper">${tag('Штаб · Приказ о доступе')}
  <p class="ex-order">${e(D.archiveTheme?NS('NS.C6.REQUIREMENT'):JSON.parse(D.documents[signature].payload).requirement)}</p>
  ${signed?`<details class="ex-verified" ${detail(S,'order')}><summary>✓ Подпись приказа проверена</summary>${open(signature,'Открыть приказ')}</details>`:`<button type="button" data-verify="access-requirement">Проверить приказ о доступе</button>`}
  <div data-signature-result="access-requirement" role="status"></div>
  <p><b>P</b> — основной пропуск<br><b>S</b> — разрешение службы снабжения<br><b>R</b> — действующий резервный токен</p>
  ${trial?`<p>${tag('Из журнала S-17')}${bits(record.conditions)}</p>`:''}
  ${v?`<p>${tag('Приложенный опыт')}<b>${bits(v)}</b><br>Старый вход разрешил проход вопреки приказу.</p>`:''}
  ${lesson(S)}</aside>`;
}
function circuit(S,D,v,current){
 const wire=(path,on)=>`<path d="${path}" class="${on?'ex-on':''}"/>`;
 const gate=(x,y,text,on)=>`<rect class="${on?'ex-on':''}" x="${x}" y="${y}" width="72" height="38" rx="5"/><g transform="translate(${x+36} ${y+19})"><text y="6">${text}</text></g>`;
 return `<div class="ex-circuit"><div class="ex-inputs">
 ${keys.slice(0,2).map((k,j)=>`<label class="ex-switch"><input type="checkbox" name="${k}" ${v[k]?'checked':''}><span>${k} · ${names[j]}</span><b>${v[k]?'да':'нет'}</b></label>`).join('')}
 <input name="token" type="hidden" value="${e(S.drafts.legacy?.token||'')}">
 <button type="button" class="ex-switch" data-action="${v.R?'token-remove':'token-present'}" aria-pressed="${v.R}" aria-label="${v.R?'Убрать резервный токен':'Предъявить найденный токен'}"><span>R · Токен</span><b>${v.R?'да':'нет'}</b></button></div>
 <svg aria-hidden="true" viewBox="0 0 292 180" preserveAspectRatio="none">
 ${wire('M0 30H24V51H45',v.P)}${wire('M0 90H24V69H45',v.S)}
 ${wire('M117 60H137V92H163',current&&v.P&&v.S)}${wire('M0 150H137V110H163',v.R)}
 ${wire('M235 101H256',current?.observed)}
 ${gate(45,41,'∧ И',current&&v.P&&v.S)}${gate(163,82,'∨ ИЛИ',current?.observed)}
 <circle cx="272" cy="101" r="15"/><g transform="translate(272 101)"><text y="6">${current?+current.observed:'?'}</text></g></svg></div>`;
}
function result(t){
 const {values:v,required,observed,conflict}=t;
 const why=conflict?'Резервный токен сработал сам по себе. Старый вход пропустил без основного пропуска, хотя приказ требует его всегда.':
  required?'Пропуск и дополнительное основание есть. Оба правила разрешают вход.':v.P?'Одного пропуска недостаточно.':v.S?'Обычное разрешение без пропуска не сработало.':'Ничего не предъявлено. Оба правила отказывают.';
 return `<section id="legacy-output" tabindex="-1" role="status">${tag('Этот опыт · '+bits(v))}
  <div class="ex-verdict"><div>По приказу<b>${answer(required)}</b></div><div>Старый вход<b>${answer(observed)}</b></div></div>
  <p>${why}${conflict?'':' Измени одно условие и сравни два опыта.'}</p></section>`;
}
function trial(S,D){
 const t=bench(S),v=conditions(S,D),current=t.current&&code(t.current.values)===code(v)?t.current:null,prev=t.previous;
 const pinned=sample=>!!(accepted(S)&&sample&&code(sample.values)===code(S.math.logic.counterexample));
 const delta=prev?keys.map((k,j)=>prev.values[k]!==v[k]?names[j].toLowerCase():'').filter(Boolean):[];
 return `<div class="ex-columns">${policy(S,D,true)}<section class="ex-sheet">
 <h3>Когда старый вход нарушит приказ?</h3>
 <p>Найди случай, когда приказ запрещает вход, а старая копия всё равно пускает. Меняй условия на схеме или перенеси их из журнала.</p>
 <form id="legacy-form"><div class="ex-board">
 <p>Старое правило &nbsp; <b>${OLD_RULE}</b></p>
 <p>∧ И требует оба условия в скобках. Для ∨ ИЛИ хватит одной ветви.</p>
 ${circuit(S,D,v,current)}</div>
 ${current?result(current):`<div class="ex-tools">
  ${button('request-conditions','Взять условия из S-17')}${keys.some(k=>v[k])?button('ex-reset','Сбросить условия'):''}
  <button type="submit" class="primary">Провести опыт</button></div>`}
 ${current||accepted(S)?`<div class="ex-tools">
 ${current?button('ex-again','Другой опыт'):''}
 ${current?.conflict?(pinned(current)?'<span class="ex-stamp">✓ Этот опыт уже в деле</span>':button('save-experiment','Сохранить этот опыт','primary')):''}
 ${accepted(S)?open('logic-lab','Собрать новое правило'):''}</div>`:''}</form>
 ${feedbackSlot('counterexample-feedback')}
 ${prev?`<aside class="ex-previous">${tag('Предыдущий опыт · '+bits(prev.values))}
  <p>По приказу — ${answer(prev.required).toLowerCase()}. Старый вход — ${answer(prev.observed).toLowerCase()}.</p>
  <p>${delta.length?'Изменилось '+(delta.length===1?'одно условие':'несколько условий')+' ('+delta.join(', ')+').':'Условия те же.'}</p>
  ${prev.conflict&&!pinned(prev)&&(!current||code(prev.values)!==code(v))?button('ex-previous','Приложить прошлый опыт'):''}</aside>`:''}
 </section></div>`;
}
export function table(logic){
 if(!logic.rows.length)return '';
 const rows=logic.rows.map(r=>{
  const own=logic.counterexample&&code(r)===code(logic.counterexample),ok=r.proposed===r.required;
  return `<tr data-case="${code(r)}" class="${own?'ex-own ':''}${ok?'':'ex-bad'}">
  ${['P','S','R','old','proposed','required'].map(key=>`<td>${+r[key]}</td>`).join('')}
  <td>${own?'★ ':''}${ok?'✓':'×'}</td></tr>`;
 }).join('');
 return `<table class="truth-table"><caption>★ Твой опыт · 1 — да, 0 — нет · × проект расходится с приказом</caption>
 <thead><tr>${['P','S','R','Старое','Проект','Приказ','Итог'].map(label=>`<th scope="col">${label}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>`;
}
function verdict(l){
 const bad=l.rows.find(r=>r.proposed!==r.required);
 if(!bad)return l.verified?NS('NS.C6.PROJECT.OK'):'';
 return bits(bad)+'. '+(bad.proposed?(bad.P?'Пропуск есть, но нет ни разрешения снабжения, ни резервного токена. Проект всё равно разрешает вход.':T('C6.allowWrong')):T('C6.denyWrong'));
}
function project(S,D,justFiled){
 const l=S.math.logic,done=S.completed.includes(6),ready=l.verified&&accepted(S);
 if(done)return `<div class="ex-columns">${policy(S,D,false)}
 <section class="ex-sheet"><h3>Проверенное правило</h3><p class="ex-formula">${e(l.formula)}</p>
 <div id="truth-output">${table(l)}</div>
 <section class="case-finished" id="experiment-receipt" tabindex="-1">
  ${tag('Сохранено в деле · 8 из 8')}
  <p><b>${S.incident.ruleClosed?'Новое правило уже действует.':'Проект сохранён. Пока действует старое правило.'}</b></p>
  ${S.incident.ruleClosed?'<p>Старый вход закрыт. В таблице остались результаты проверки до восстановления.</p>':S.math.plan.verified?'<p>Порядок работ уже принят. За столом можно вернуться к восстановлению.</p>':justFiled?note('Армин',NS('NS.C6.SUCCESS')):''}
  ${justFiled&&S.completed.length===6?`<div class="ex-tools">${button('next-case','К главе VII','primary')}</div>`:''}
 </section></section></div>`;
 return `<div class="ex-columns">${policy(S,D,false)}
 <section class="ex-sheet"><h3>Как изменить правило?</h3>
 <p>${e(NS('NS.C6.FORMULA'))}. Впиши формулу или собери её кнопками.</p>
 <p>Старое условие <b>${OLD_RULE}</b> · Сначала скобки, затем ¬ НЕ, ∧ И, ∨ ИЛИ.</p>
 <form id="logic-form"><label class="field"><b>Твоё правило</b><input type="text" name="formula" id="formula-input" maxlength="512" value="${e(l.formula)}" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>
 <div class="ex-tools ex-tokens">${['P','S','R','∧','∨','¬','(',')'].map((k,j)=>`<button type="button" data-token="${k}">${[...names.map((n,i)=>keys[i]+' · '+n),'∧ И','∨ ИЛИ','¬ НЕ','(',')'][j]}</button>`).join('')}</div>
 <div class="ex-tools">${button('ex-erase','⌫ Стереть')}${button('ex-clear','Очистить')}
  <button class="primary" type="submit"${ready?' disabled hidden':''}>Проверить 8 случаев</button>
  <button class="primary" type="button" data-action="logic-finish"${ready?'':' disabled hidden'}>Сохранить проект в деле</button></div></form>
 ${feedbackSlot('logic-feedback')}
 <p class="project-status ${l.verified?'ex-stamp':''}" role="status" tabindex="-1">${e(verdict(l))}</p>
 <div id="truth-output">${table(l)}</div></section></div>`;
}
function hintLines(S,D,stage){
 const t=bench(S),pair=fields(S);
 if(stage===1)return found(S)?[]:['Что можно прочитать только в исходнике?','Пометки о переносе не видны на самой странице.',S.drafts.portal?.tab==='source'?'В пометке ищи всю строку пути от первой косой черты до конца имени файла.':'Открой вкладку «Исходник».'];
 if(stage===2)return linked(S)?[]:['По какому признаку один жетон отличить от другого?','Номер нужен для поиска. Сам токен нужен для входа.',pair[0]!=='credentialId'?'Выдели в копии номер доступа.':pair[1]!=='credentialId'?'В журнале нужен номер доступа. S-17 обозначает весь сеанс.':'Отметки готовы. Сопоставь записи и проверь подписи.'];
 if(stage===3){
  if(t.current?.conflict||accepted(S))return [];
  if(!checked(S,D,signature))return ['На основании чего сравним два решения?','Условия штаба записаны в приказе.','Проверь подпись приказа рядом со схемой.'];
  return ['В обеих частях опыта условия одинаковы.','Сравни приказ с решением старого входа.',t.current?'Оба решения здесь совпали. Измени одно условие и проверь, какое из двух решений от него зависит.':'Проведи опыт и сравни решение по приказу с тем, что показала копия.'];
 }
 const l=S.math.logic;
 const selected=l.rows.find(row=>code(row)===S.investigation.helpSelection.formulaRow);
 const step=!l.rows.length?'Проверь, к каким вариантам допуска относится пропуск в твоей записи.':
  !selected?'Выбери строку своей таблицы для разбора.':
  selected.proposed===selected.required?'Здесь решения совпали. Одна строка ещё не подтверждает весь проект.':
  bits(selected)+'. Проект — '+answer(selected.proposed).toLowerCase()+'. По приказу — '+answer(selected.required).toLowerCase()+'. Сверь, какие части условия сработали в этой строке.';
 return l.verified?[]:[l.rows.length?'Где разошлись ответы?':'Что обязательно при любом способе входа?',l.formula.includes('(')?'Прочти условие в скобках отдельно. Как оно связано с остальной записью?':'Какое условие приказ требует в каждом случае?',step];
}
export function help(S,D,stage){
 if(S.completed.includes(6))return '';
 const list=hintLines(S,D,stage),n=bench(S).help;
 if(!list.length)return '';
 const rows=stage===4&&n===3&&S.math.logic.rows.length?`<div class="ex-tools" role="group" aria-label="Строка для разбора в порядке P, S, R">${S.math.logic.rows.map(r=>`<button type="button" data-ex-row="${code(r)}" aria-pressed="${S.investigation.helpSelection.formulaRow===code(r)}">${code(r)}</button>`).join('')}</div>`:'';
 return `<div class="ex-help">${n?`<p><b>Армин · ${n} из 3.</b> ${actionText(list[n-1])}</p>`:''}${rows}
 <div class="ex-tools">${n<3?button('ex-hint',n?'Ещё подсказка':'Нужна подсказка'):''}${n?button('ex-hide','Скрыть'):''}</div></div>`;
}
export function experimentView(S,D,{id=S.chat.attachment,justFiled=false}={}){
 const done=S.completed.includes(6),available=stages(S);
 const wanted=id==='logic-lab'?4:S.investigation.portalStage;
 const stage=available[wanted-1]?wanted:1;
 // The next unlocked stage has one action, immediately after its evidence.
 // Keep other reachable destinations, including a direct return to a later stage.
 const buttons=['Копия','Доступ','Опыт','Правило'].map((label,i)=>{
  const n=i+1,text=label+((n<4?available[n]:done)?' ✓':'');
  if(stage===n)return `<span aria-current="step">${text}</span>`;
  if(!available[i]||n===stage+1&&(n!==4||done||accepted(S)))return `<span>${text}</span>`;
  return `<button type="button" data-portal-stage="${n}">${text}</button>`;
 }).join('');
 const panel=stage===1?copy(S,D):stage===2?evidence(S,D):stage===3&&done?
  `<div class="ex-columns">${policy(S,D,false)}<section class="ex-sheet"><h3>Опыт до восстановления</h3><p>Старый вход работал по правилу ${OLD_RULE}. В приложенном опыте резервный токен позволял пройти без обязательного пропуска.</p>${open('logic-lab','Посмотреть проверенное правило')}</section></div>`:
  stage===3?trial(S,D):project(S,D,justFiled);
 return `<section class="experiment-desk" data-ex-stage="${stage}"><header class="ex-heading"><h2 tabindex="-1">Старый вход снабжения</h2>
  <nav aria-label="Этапы исследования">${buttons}</nav></header>${panel}${feedbackSlot('investigation-feedback')}
  <div id="experiment-help">${help(S,D,stage)}</div></section>`;
}
