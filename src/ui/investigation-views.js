import {NS} from '../content/night-shift-writing.js';
import {CL} from '../content/new-player-clarity-writing.js';
import {brief} from './night-shift-copy.js';
import {archiveTitle} from './archive-display.js';
import {supportsClarity} from './new-player-clarity.js';
import {auditPanel,auditReviewActions,auditReviewNames} from './audit-panel.js';
import {portalRequestDetails} from './evidence.js';
import {storyDisplay} from '../content/story-display.js';
import {e,fp,feedbackSlot,bytesFromData} from './html.js';
import {wallMapSVG,wallMapLegend,WALL_MAP} from '../content/map.js';
import {auditEvidence,backupEvidence,portalEvidence} from '../tools/evidence.js';
import {postCode,mapSelection,orderProof,manifestMatch,auditComparison,auditChanges,auditStage,auditStages,AUDIT_SOURCES} from '../engine/investigation.js';
import {readPNG,caesar} from '../tools/tools.js';
import {verifyDocument} from '../crypto/verify.js';
import {certificateEdges} from '../math/graphs.js';
import {notebookWorkspace,comparisonWorkspace,journalWorkspace,logicWorkspace,recoveryWorkspace} from './materials.js';
import {lessonOffer} from './tutorials.js';

const reportName=id=>id==='report-a'?'Копия A':'Копия B';
export {ordersWorkspace,trustDesk,photoDesk,mapDesk} from './case-workspaces.js';
export function reportDesk(S,D,signature){
 const checked=['archive-manifest','report-a','report-b'].every(id=>S.checks.includes(id)&&verifyDocument(D.documents[id],D.certificates,S.rootFingerprint).trusted);
 const locked=S.completed.includes(4),compared=S.facts.includes('comparison');
 const source=locked?(S.chat.replies[4]?.answer.keep||S.investigation.reportSource):S.investigation.reportSource;
 const letter=source==='report-b'?'B':'A';
 const guide=locked?'':checked?(source?brief('NS.C4.SELECT.CHOSEN','',`Для восстановления выбрана копия ${letter}. Вторую сохраним как улику. Архив пока не изменён.`):brief('NS.C4.SELECT')):
  compared&&S.drafts.comparison?.manifest==='1'?brief('NS.C4.MANIFEST','Армин'):'';
 const cards=['report-a','report-b'].map(id=>{
  const chosen=source===id;
  const match=checked?`<p>${manifestMatch(D,id)?'Отпечаток совпадает с записью в описи':'Отпечаток отличается от записи в описи'}</p>`:'';
  const choice=locked?`<p class="report-role">${chosen?(S.incident.recordsRestored?'Возвращена в архив':'Выбрана для восстановления'):'Сохранена как улика'}</p>`:
   `<button data-report-source="${id}" ${checked?'':'disabled'} aria-pressed="${chosen}">${chosen?'Выбрана для восстановления':'Выбрать для восстановления'}</button>`;
  return `<article><h4>${reportName(id)} C-04</h4>${match}${choice}</article>`;
 }).join('');
 return (D.archiveTheme?'':lessonOffer('comparison',S))+comparisonWorkspace(S,D,signature,checked)+`<section class="source-decision"><h3>Источник восстановления</h3>${guide}
  ${locked?'':`<button class="primary" data-action="manifest-compare" ${compared?'':'disabled'}>${e(D.archiveTheme?NS('NS.C4.VERIFY'):'Проверить опись и копии')}</button>`}
  ${feedbackSlot('manifest-feedback')}<div class="report-assignments">${cards}</div>${locked?'':`<button class="primary" data-action="report-finish" ${checked&&compared&&source?'':'disabled'}>Подтвердить выбор</button>`}
  ${feedbackSlot('investigation-feedback')}</section>`;
}
export function auditDesk(S,D,options){
 if(supportsClarity(D))return auditPanel(S,D,options);
 const rows=auditEvidence(D.documents['audit-log']).rows,i=S.investigation,stage=auditStage(S),available=auditStages(S),comparison=auditComparison(S,D),locked=S.completed.includes(5);
 const trusted=id=>S.checks.includes(id)&&verifyDocument(D.documents[id],D.certificates,S.rootFingerprint).trusted;
 const sources=AUDIT_SOURCES.every(trusted),eventText=(row,compact=false)=>'<time>'+e(storyDisplay(row[0]))+'</time> <b>'+e(row[1])+'</b> · '+e(row[2])+(compact?'':'<p>'+e(row[3])+'</p>');
 const selected=(ids,empty,compact=false)=>ids.length?'<ul class="audit-selected">'+ids.map(n=>'<li>'+eventText(rows[n],compact)+'</li>').join('')+'</ul>':'<p>'+empty+'</p>';
 const names=locked?auditReviewNames:['Найти изменения',"Выбрать сеанс",'Сопоставить время','Сформулировать вывод'];
 const nav='<nav class="audit-stages" aria-label="Этапы исследования журнала">'+names.map((name,n)=>'<button data-audit-stage="'+(n+1)+'" aria-current="'+(stage===n+1?'step':'false')+'" '+(!available[n]?'disabled':'')+'>'+(n+1)+'. '+name+'</button>').join('')+'</nav>';
 const table=kind=>{
  const caption=kind==='change'?'События журнала · выбор улик':'События журнала · точки времени';
  const markup='<table class="audit-timeline"><caption>'+caption+'</caption><thead><tr><th>Событие</th><th>'+
   (kind==='change'?'Улика для исследования доступа':'Точка для расчёта интервала')+'</th></tr></thead><tbody>'+
   rows.map((row,n)=>{
    const chosen=(kind==='change'?i.auditEvents:i.auditPair).includes(n);
    return '<tr data-audit-row="'+n+'"><td>'+eventText(row)+'</td><td>'+(locked?(chosen?'Выбрано':'—'):'<button data-audit-'+kind+'="'+n+'" aria-pressed="'+chosen+'">'+(chosen?'Убрать из выбора':kind==='change'?'Выбрать как улику':'Выбрать время')+'</button>')+'</td></tr>';
   }).join('')+'</tbody></table>';
  return markup;
 };
 const sourceState='<div class="audit-sources-state">'+AUDIT_SOURCES.map(id=>'<p data-audit-source="'+id+'"><strong>'+e(archiveTitle(id,D))+'</strong>: '+(trusted(id)?'подпись и цепочка проверены':'подпись этого источника ещё не проверена')+'</p>').join('')+'</div>';
 const hasPair=i.auditPair.length===2;
 const [first,second]=comparison.rows||[];
 const samePlace=first&&second&&first[2]===second[2];
 const backup=!!comparison.rows?.some(row=>row[1]==='S-20'&&/\bBACKUP\b/u.test(row[3]));
 const intervalMessage=comparison.comparable?comparison.message:samePlace?'Обе записи относятся к одному месту. Сравни событие на внешнем посту с записью в Центральном архиве.':backup?'В архиве в это время делали плановую копию. Она не показывает, когда воспользовались доступом архивиста.':'По этой паре нельзя проверить время в пути. Сверь место и номер сеанса у обеих записей.';
 const interval='<div class="time-comparison" role="status">'+(hasPair?
  '<p>'+e(intervalMessage)+'</p>'+(comparison.comparable?'<div class="interval-band" style="--interval:'+Math.max(2,Math.min(100,(comparison.gap||0)/(comparison.minimum||40)*100))+'%" aria-hidden="true"><i></i></div>':''):
  e(D.archiveTheme?NS('NS.C5.MISSING.TIME'):'Выбери две точки времени. Интервал будет рассчитан из записей журнала.'))+'</div>';
 let body='';
 if(stage===1)body=(locked?'':D.archiveTheme?brief('NS.C5.INTRO','Армин'):'<p>Отметь два события, которые хочешь исследовать как следы изменения донесения и адреса. Это выбор улик; время будем сравнивать отдельно.</p>')+
  '<p class="audit-selection-count" role="status">'+e(D.archiveTheme?NS('NS.C5.EVENTS',{count:i.auditEvents.length}):'Выбрано улик: '+i.auditEvents.length+' из 2. Повторное нажатие убирает событие.')+'</p>'+table('change')+(locked?'':'<button class="primary" data-audit-stage="2" '+(!available[1]?'disabled':'')+'>Перейти к выбору сеанса</button>');
 if(stage===2)body='<h4>Выбранные улики</h4>'+selected(i.auditEvents,'Улики не выбраны.')+(locked?'':D.archiveTheme?brief('NS.C5.SESSION'):'<p>Сеанс — отдельное использование доступа. Его ID связывает действия. Выбери доступ, который хочешь исследовать; ниже появятся все его записи.</p>')+'<div class="audit-session-options">'+[...new Set(rows.map(row=>row[1]))].map(id=>'<article><h4>Сеанс '+e(id)+'</h4><p>'+e(rows.find(row=>row[1]===id).slice(2).join(' · '))+'</p>'+(locked?(i.session===id?'<p>Сеанс выбран</p>':''):'<button data-investigate-session="'+e(id)+'" aria-pressed="'+(i.session===id)+'">'+(i.session===id?'Сеанс выбран':'Исследовать сеанс')+'</button>')+'</article>').join('')+'</div>'+(i.session?'<section class="audit-session-records"><h4>Записи сеанса '+e(i.session)+'</h4>'+selected(rows.flatMap((row,n)=>row[1]===i.session?[n]:[]),'')+'<p>В выбранном сеансе — '+i.auditEvents.filter(n=>rows[n][1]===i.session).length+' из '+i.auditEvents.length+' отмеченных событий.</p></section>':'')+feedbackSlot('investigation-feedback')+(locked?'':'<button class="primary" data-audit-stage="3" '+(!available[2]?'disabled':'')+'>Перейти к сравнению времени</button>');
 if(stage===3)body=(locked?'':D.archiveTheme?brief('NS.C5.TIME','Армин'):'<p>Сейчас выбираются две точки времени, а не улики из первого этапа. Выбор улик сохранён. Исследуемый доступ: '+e(i.session)+'.</p>')+'<div class="audit-timeline-layout"><section>'+table('time')+interval+'</section><aside class="audit-case"><h4>Источники сравнения</h4><p>Журнал, путевой лист и допуск сотрудника.</p>'+sourceState+(locked?'':'<button data-action="audit-verify">Проверить источники</button>')+feedbackSlot('audit-feedback')+'<h4>Путевой лист</h4><pre>'+e(storyDisplay(D.documents['travel-sheet'].payload))+'</pre><h4>Роль: чтение / изменение</h4><p>Устройство указывает, откуда выполнен вход; роль — что этому входу разрешено.</p><pre>'+e(storyDisplay(D.documents['access-policy'].payload))+'</pre></aside></div>'+(locked?'':'<button class="primary" data-audit-stage="4" '+(!available[3]||!sources?'disabled':'')+'>Собрать вывод из выбранных сведений</button>')+(D.archiveTheme?
  (!sources?'<p class="field-notice">'+e(NS('NS.C5.MISSING.SOURCE',{title:archiveTitle(AUDIT_SOURCES.find(id=>!trusted(id)),D)}))+'</p>':''):
  '<p class="small">Для следующего этапа нужны две точки времени и проверенные источники. Выбор ещё не означает, что вывод подтверждён.</p>');
 if(stage===4){
  const choiceLabels={compromised:'Доступ использован посторонним; виновник не установлен',traitor:'Этого достаточно, чтобы обвинить владельца'};
  const choice=S.drafts.audit?.conclusion,chosen=Object.hasOwn(choiceLabels,choice)?choiceLabels[choice]:'';
  const prompt=D.archiveTheme?NS('NS.C5.CONCLUSION'):'Что эти сведения устанавливают?';
  const form=locked?'':'<label class="field">'+e(prompt)+'<select id="audit-conclusion" '+(locked?'disabled':'')+
   '><option value="" disabled selected>Выбери заключение</option>'+Object.entries(choiceLabels).map(([id,label])=>
    '<option value="'+id+'">'+e(label)+'</option>').join('')+'</select></label>'+
   (D.archiveTheme?'':'<p>Передадим выбранные события, сравнение времени и проверенные источники.</p>')+
   '<button class="primary" data-action="audit-finish" '+(!sources||locked||!chosen?'disabled':'')+'>'+
   e(D.archiveTheme?NS('NS.C5.SEND'):'Передать вывод Леви')+'</button>'+
   (D.archiveTheme?'<p class="field-notice" id="missing-audit-conclusion" '+(choice?'hidden':'')+'>'+e(NS('NS.C5.MISSING.RESULT'))+'</p>':'')+
   feedbackSlot('investigation-feedback');
  body='<div class="audit-conclusion-layout"><section><h4>Улики</h4>'+selected(i.auditEvents,'Улики не выбраны.')+
    `<button data-audit-stage="1">${locked?auditReviewActions[0]:'Изменить улики'}</button><h4>Выбранный сеанс — ${e(i.session)}</h4><button data-audit-stage="2">${locked?auditReviewActions[1]:'Вернуться к выбору сеанса'}</button>`+
    '<h4>События для сравнения времени</h4>'+selected(i.auditPair,'Точки времени не выбраны.')+interval+`<button data-audit-stage="3">${locked?auditReviewActions[2]:'Изменить сравнение'}</button></section>`+
    '<aside class="audit-case"><h4>Источники вывода</h4>'+sourceState+form+'</aside></div>';
 }
 return '<section class="audit-desk"><header class="material-heading"><div><span class="eyebrow">Использование доступа</span><h2>События одного утра</h2></div></header>'+(D.archiveTheme?'':lessonOffer('audit-log',S))+nav+'<section class="audit-stage" data-audit-current="'+stage+'"><h3 id="audit-stage-title" tabindex="-1">'+stage+'. '+names[stage-1]+'</h3>'+body+'</section></section>';
}
export function portalDesk(S,D){
 const i=S.investigation,stage=i.portalStage,backup=S.facts.includes('backup-open'),linked=i.events.includes('C6.linked'),tested=!!S.math.logic.counterexample;
 const source=portalEvidence(D),path=/(\/backup\/[a-z0-9.-]+)/i.exec(source)?.[1],b=backup?backupEvidence(D):null,requests=JSON.parse(D.documents['portal-requests'].payload);
 const steps=[['Копия',true],['Доступ',backup],['Опыт',linked],['Исправление',tested]];
 let body='';
 if(stage===1)body=(D.archiveTheme&&!backup?(supportsClarity(D)?brief('CL.C6.PATH_ACTION','Армин',CL('CL.C6.PATH_ACTION')):brief('NS.C6.SEARCH','Армин')):D.archiveTheme?'':'<dl class="terms-inline"><dt>Страница</dt><dd>То, что видел посетитель.</dd><dt>Исходник</dt><dd>Текст страницы, включая невидимые на ней пометки.</dd></dl>')+'<div class="tabs" role="tablist" aria-label="Портал"><button role="tab" data-tab="page" aria-selected="'+(S.drafts.portal?.tab!=='source')+'">Страница</button><button role="tab" data-tab="source" aria-selected="'+(S.drafts.portal?.tab==='source')+'">Исходник</button></div><div id="portal-content">'+(S.drafts.portal?.tab==='source'?'<pre>'+e(storyDisplay(source))+'</pre>':'<h3>Снабжение</h3><p>Перенос закончен. Старый реестр оставлен для чтения.</p>')+'</div><form id="portal-form"><input type="hidden" name="tab" value="'+e(S.drafts.portal?.tab||'page')+'"><label class="field">'+e(D.archiveTheme?NS('NS.C6.PATH'):'Путь в архиве')+(D.archiveTheme&&!backup?'<span class="field-notice">Сюда впиши найденный в архиве путь к файлу. Затем нажми <em class="action-label">Открыть файл</em>.</span>':'')+'<input type="text" name="path" value="'+e(S.drafts.portal?.path||'')+'" maxlength="160" autocomplete="off" placeholder="/папка/файл" data-required-message="Впиши путь к файлу из материалов дела." required></label><button type="submit" class="primary">Открыть файл</button></form><pre id="portal-output" class="tool-output" role="status">'+(backup?e(D.documents.backup.payload):'')+'</pre>'+(backup?'<button class="primary" data-portal-stage="2">Сопоставить с запросами S-17</button>':'');
 if(stage===2&&backup)body=(D.archiveTheme?brief(linked?'NS.C6.LINK.OK':'NS.C6.LINK',linked?'Армин':'Моблит'):'<p>Запрос — обращение к порталу. Эта запись показывает, какой доступ предъявили и что портал разрешил.</p>')+'<div class="portal-records"><section><h3>Открытая копия</h3><dl>'+[['credentialId','Номер доступа'],['legacyToken','Значение резервного токена'],['issuedFor','Выдан для'],['exposedAt','Где обнаружен'],['scope','Назначение']].map(([key,label])=>'<dt>'+label+'</dt><dd>'+e(b[key])+(key==='credentialId'||key==='legacyToken'?'<button data-backup-field="'+key+'">Выбрать '+(key==='credentialId'?'номер':'значение')+'</button>':'')+'</dd>').join('')+'</dl></section><section><h3>Запросы S-17</h3>'+portalRequestDetails(requests)+'<button data-request-credential="'+e(requests.credentialId)+'">Выбрать номер '+e(requests.credentialId)+'</button></section></div>'+(D.archiveTheme?'':'<p>По номеру ищем один и тот же доступ. Значение токена предъявляют при входе. Это разные строки.</p>')+'<p id="credential-selection">'+e(i.events.includes('C6.number-selected')?'Выбран номер доступа из копии.':'Выбери номер в каждом источнике.')+'</p>'+(D.archiveTheme?'':'<p>Проверим подписи обоих источников и сравним номера.</p>')+'<button class="primary" data-action="portal-link">Сопоставить записи</button>'+feedbackSlot('portal-link-feedback')+(linked?'<p class="access-link">'+e(b.credentialId)+' → '+e(requests.session)+' → '+e(requests.device)+'</p><button class="primary" data-portal-stage="3">Воспроизвести вход</button>':'');
 if(stage===3&&linked)body=(D.archiveTheme&&!tested?brief('NS.C6.EXPERIMENT','Армин'):D.archiveTheme?'':'<p class="document-label">Проверка на копии. Действующий вход не меняется.</p>')+'<section class="policy-beside"><h3>Приказ о доступе</h3><p>'+e(D.archiveTheme?NS('NS.C6.REQUIREMENT'):JSON.parse(D.documents['access-requirement'].payload).requirement)+'</p><button data-verify="access-requirement">Проверить приказ о доступе</button><div data-signature-result="access-requirement" role="status"></div></section><p>'+e(D.archiveTheme?NS('NS.C6.SYMBOLS').split(' ∧')[0]+' '+NS('NS.C6.TOKEN.STATE'):
  'P — основной пропуск действителен; S — обычное разрешение снабжения есть; R — резервный токен действителен. 0 — нет, 1 — да.')+'</p><form id="legacy-form"><label class="field">Токен из найденной копии<input type="text" name="token" value="'+e(S.drafts.legacy?.token||'')+'" maxlength="120" autocomplete="off"></label><div class="actions"><button type="button" data-action="token-present">Предъявить найденный токен</button><button type="button" data-action="token-remove">Убрать токен</button></div><label class="choice"><input type="checkbox" name="P" '+(S.drafts.legacy?.P?.length?'checked':'')+'>P — основной пропуск есть</label><label class="choice"><input type="checkbox" name="S" '+(S.drafts.legacy?.S?.length?'checked':'')+'>S — обычное разрешение есть</label><button type="button" data-action="request-conditions">Взять условия из запросов</button><button type="submit" class="primary">Проверить старый вход</button></form><pre id="legacy-output" class="tool-output" role="status"></pre><button data-action="save-experiment">Сохранить этот опыт</button>'+feedbackSlot('counterexample-feedback')+(tested?'<button class="primary" data-portal-stage="4">Подготовить новое правило</button>':'');
 if(stage===4&&tested)body='<p>Сохранённый опыт: P='+Number(S.math.logic.counterexample.P)+', S='+Number(S.math.logic.counterexample.S)+', R='+Number(S.math.logic.counterexample.R)+'.</p><button class="primary" data-open="logic-lab">Открыть проект правила входа</button>';
 return '<section class="portal-investigation"><header class="material-heading"><h2>Старый вход снабжения</h2></header>'+(D.archiveTheme?'':lessonOffer('portal-workspace',S))+'<nav class="portal-stages" aria-label="Этапы исследования">'+steps.map(([name,available],n)=>'<button data-portal-stage="'+(n+1)+'" aria-current="'+(stage===n+1?'step':'false')+'" '+(!available?'disabled':'')+'>'+name+(n===0&&backup||n===1&&linked||n===2&&tested?' ✓':'')+'</button>').join('')+'</nav><div class="portal-stage">'+body+'</div>'+feedbackSlot('investigation-feedback')+'</section>';
}
export function noteDesk(S,D,signature){
 const p=JSON.parse(D.documents.n17.payload),checked=S.checks.includes('n17')&&S.checks.includes('audit-log')&&verifyDocument(D.documents.n17,D.certificates,S.rootFingerprint).trusted&&verifyDocument(D.documents['audit-log'],D.certificates,S.rootFingerprint).trusted;
 const start=!S.investigation.noteSaved;
 if(D.archiveTheme){
  const later=S.completed.length>=7,proof=later&&(S.branchReady||S.investigation.events.includes('C8.checked'))&&checked;
  const note='<section class="original-note"><h2>Записка N-17</h2><p class="warning-words">'+e(p.text)+'</p>';
  if(start)return note+'<button class="primary" data-action="save-note">'+e(NS('NS.OPEN.NOTE_SAVE'))+'</button></section>';
  if(!later)return note+signature('n17')+'</section>';
  const clarity=supportsClarity(D),nextId=S.branchReady?'CL.C8.ONE_REOPEN':'CL.C8.ONE_SAVE_OPEN';
  const next=clarity?'<button class="primary" data-action="note-preserve" data-text-id="'+nextId+'">'+e(CL(nextId))+'</button>':
   S.branchReady?'<button class="primary" data-open="paths-workspace">'+e(NS('NS.C8.REOPEN'))+'</button>':
    '<button class="primary" data-action="note-preserve">'+e(NS('NS.C8.OPEN'))+'</button>';
  return note+'<section class="note-investigation">'+(proof?
   brief('NS.C8.RESULT')+(S.finaleConfirmed?'':brief('NS.C8.QUESTION','Армин')+next):
   brief('NS.C8.INTRO','Армин')+'<button class="primary" data-action="note-verify">'+e(NS('NS.C8.CHECK'))+'</button>')+
   feedbackSlot('note-feedback')+'<button data-action="jump-n17">Перечитать начало</button>'+
   (clarity?'<p id="paths-save-status" class="paths-save-status" role="status" hidden>Ждём подтверждения сохранения…</p>':'')+
   feedbackSlot('investigation-feedback')+'</section></section>';
 }
 return '<section class="original-note"><span class="document-label">Найденный лист · в пакете дела</span><h2>'+(D.archiveTheme?'Записка N-17':'Записка без отправителя')+'</h2><p class="warning-words">'+e(p.text)+'</p><details><summary>Сведения о записи</summary><p>N-17 — для поиска в архиве.</p><p>'+e(storyDisplay(p.timeStatus))+'</p></details>'+(start?'<button class="primary" data-action="save-note">Сохранить записку и вернуться к приказам</button>':S.completed.length>=7?'<section class="note-investigation"><button class="primary" data-action="note-verify">Проверить записку и журнал</button>'+feedbackSlot('note-feedback')+(checked?'<p class="small">Подписи R-09 и AUDIT проверены. В данной выписке изменений N-17 нет.</p>'+(S.branchReady?'<button class="primary" data-open="paths-workspace">Открыть R-09</button>':'<button class="primary" data-action="note-preserve">Сохранить записку и открыть R-09</button>'):'')+'<button data-action="jump-n17">Перечитать начало</button>'+feedbackSlot('investigation-feedback')+'</section>':'<details><summary>Сведения о подписи</summary>'+signature('n17')+'</details>')+'</section>';
}
