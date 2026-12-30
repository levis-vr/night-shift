import {oldSupply} from './cargo-scene.js';
import {cargoState,cargoEvent} from '../engine/cargo.js';
import {T} from '../content/scenario-rework.js';
import {e} from './html.js';
import {SUPPLY_NAMES} from '../content/supply.js';
const chapterFor={'trust-graph':1,'orders-workspace':1,courtyard:2,map:2,'cipher-lab':3,comparison:4,'audit-log':5,'portal-workspace':6,'logic-lab':6,'recovery-plan':7,n17:8};
const order=id=>id==='relay-original'?'A':id==='relay-reserve'?'B':'';
const names=path=>path.map(id=>SUPPLY_NAMES[id]||id).join(' → ');
// These sources stay in the signed record for RC3.3 compatibility.
export const priorSupplySource=id=>id==='trust-graph'||oldSupply(id);
export function cargoLink(S){
 if(S.completed.includes(1))return cargoState(S).legacy?'Перечитать вывод':'Груз 04 и утренний приказ';
 return cargoEvent(S)?'Вернуться на склад':'На склад';
}
export function caseGuidance(S,D,id){
 const ch=chapterFor[id],i=S.investigation,q=i.supply,has=f=>S.facts.includes(f),checked=d=>S.rootFingerprint===D.rootFingerprint&&S.checks.includes(d);
 if(!ch||S.completed.includes(ch)||ch!==Math.min(8,S.completed.length+1)||!i.noteSaved)return null;
 if(ch===1){
  if(D.archiveTheme)return {now:'Собери обе партии. В каждой раме должны сойтись и герб, и следы сетки.',known:'Утром ящики перепутали. Для какого двора вчера собрали груз 04? Вмятины от шнуров лучше видны при боковом свете.'};
  if(id==='orders-workspace'||!q.view.rule)return {now:'Прочитай оба распоряжения и сравни, что в них изменилось.',known:'На листах одно имя ответственного. Подписавшие службы указаны отдельно.'};
  if(!S.rootFingerprint)return {speaker:'Армин',now:T('C1.packageIntro'),known:'Сверь исходный ключ с полным отпечатком в бумажном письме. Это основа проверки подписей, а не вывод о поставке.'};
  if(!q.checked||q.view.tab==='rule')return {now:q.checked?'Правило и исходный ключ можно перечитать; черновики исследования сохранены.':'Проверь подписи и состав пакета по выбранному исходному ключу.',known:'Отпечаток совпал с письмом. Две независимые службы понадобятся для вывода о приказе.'};
  if(q.view.tab==='all')return {now:'Здесь те же записи, что в ветвях. Можно сравнить права, сроки и отзывы.',known:'Таблица не отбирает пригодные пути. Возврат к ветви сохранит твой выбор.'};
  if(q.view.tab==='conclusion'){
   const n=q.decision?q.negative[q.decision==='relay-original'?'relay-reserve':'relay-original']:null;
   return {now:'Обоснуй выбранный приказ и проверь, что осталось у каждой службы второго.',known:'Заполнено подтверждений: '+(q.decision?q.positive[q.decision].filter(p=>p.length>1).length:0)+'. Проверено строк второго приказа: '+(n?Object.values(n.rows).filter(r=>r.verified).length:0)+' из 3.'};
  }
  if(!q.selected)return {speaker:'Армин',now:T('C1.chooseKey'),known:'Подписи и состав пакета проверены. Полномочия ещё предстоит установить.'};
  if(!q.view.service)return {now:'Открой любую службу и проследи её записи до ключа выбранного приказа.',known:'Исследуется приказ '+order(q.selected)+'. У каждого приказа свой черновик; предыдущие записи доступны.'};
  return {now:'Собери свою цепочку из открытых записей и проверь её ограничения на 08:30.',known:'Приказ '+order(q.selected)+' · '+SUPPLY_NAMES[q.view.service]+'. Сохранено гипотез: '+q.saved[q.selected].length+'. Сохранение пути ещё не подтверждает его пригодность.'};
 }
 if(ch===2)return {now:has('metadata-read')?'Запиши своё настоящее время снимка и сравни с выбранным маршрутом и отметкой файла.':'Открой сведения внутри снимка и сверь его с подписанным паспортом.',known:has('metadata-read')?'Снимок и маршрутный лист сверены. Постов в твоём маршруте: '+i.posts.length+' из 3.':'Изображение и запись обхода — разные источники. Номера постов из картинки угадывать не нужно.'};
 if(ch===3)return {now:'Прочитай строку при выбранном сдвиге и сопоставь указание с листами из папки.',known:'Листов открыто: '+i.memories.length+'. Их можно перечитывать; выбор листа не заменяет чтение шифра.'};
 if(ch===4)return {now:has('comparison')?'Сверь копии с первоначальной описью, затем назначь источник восстановления.':'Сравни строки двух файлов. До сравнения различия не отмечены.',known:has('comparison')?'Различия показаны. Проверенных подписей: '+['archive-manifest','report-a','report-b'].filter(checked).length+' из 3. Подпись и совпадение с описью проверяются отдельно.':'Ни знакомое имя, ни более новая копия сами по себе не устанавливают исходный файл.'};
 if(ch===5)return {now:'Свяжи изменения с сеансом и сравни события в разных местах с путевым листом.',known:'Выбрано изменений: '+i.auditEvents.length+' из 2; временных точек: '+i.auditPair.length+' из 2. Использование доступа и личность человека — разные выводы.'};
 if(ch===6){
  const stage=id==='logic-lab'?4:i.portalStage;
  const lines=[
   ['Найди путь в сохранённом исходнике и проверь, остался ли файл в архиве.','Это локальная копия портала; обращения не уходят в интернет.'],
   ['Сопоставь одинаковые поля в копии и запросах.','Копия найдена. Номер доступа и значение токена обозначают разные сведения.'],
   ['Проверь свой случай старого входа и сравни результат с письменным приказом.','Опыт идёт на копии. Даже найденное нарушение не меняет рабочую систему.'],
   ['Проверь свой проект на всех восьми случаях, прежде чем сохранять его.','Контрпример '+(S.math.logic.counterexample?'сохранён':'ещё не сохранён')+'. Проект '+(S.math.logic.verified?'проверен, но пока не применён':'ещё требует проверки')+'.']
  ][stage-1];return {now:lines[0],known:lines[1]};
 }
 if(ch===7)return {now:S.math.plan.verified?'Выполни принятый план. Квитанции показывают, что действительно изменилось.':'Составь порядок операций или зависимости. Проверка плана пока ничего не выполняет.',known:'Выполнено операций: '+S.math.plan.executed.length+' из 6. Итог появится после фактической проверки восстановленного состояния.'};
 return {now:'Проверь саму записку и запись о ней в журнале, прежде чем открывать её источник.',known:checked('n17')&&checked('audit-log')?'Источник и выписка сверены. Это ещё не объясняет, почему лист оказался на столе.':'Это тот же сохранённый лист N-17. Его текст не заменяется новой версией.'};
}
export function caseGuidanceMarkup(S,D,id){
 const note=caseGuidance(S,D,id);return note?'<aside class="case-guidance" data-case-guidance="'+e(id)+'" aria-label="Пометка к текущему действию"><p><span>'+e(note.speaker||'Сейчас')+'</span>'+e(note.now)+'</p><p class="case-known"><span>В деле</span>'+e(note.known)+'</p></aside>':'';
}
export function refreshCaseGuidance(S,D){
 for(const node of document.querySelectorAll('[data-case-guidance]')){
  const note=caseGuidance(S,D,node.dataset.caseGuidance);if(!note)continue;
  const p=node.querySelectorAll('p');p[0].querySelector('span').textContent=note.speaker||'Сейчас';p[0].lastChild.textContent=note.now;p[1].lastChild.textContent=note.known;
 }
}
export function signatureContext(id,result){
 if(!result.valid)return 'Эта проверка не подтвердила байты документа. Вывод по его содержанию пока делать рано.';
 if(!result.trusted)return 'Подпись сходится, но исходный ключ ещё нужно сверить с письмом. Доверенный источник пока не установлен.';
 if(['relay-original','relay-reserve'].includes(id))return 'Подпись подтверждает эти байты и ключ службы. Право отдавать приказ проверяется отдельно по пакету полномочий.';
 if(['report-a','report-b'].includes(id))return 'Эта копия подписана архивным сервисом. Чтобы установить исходный файл, нужна сверка с проверенной описью.';
 if(id==='n17')return 'Подтверждён ключ, подписавший этот лист. Имя человека и смысл записки подпись сама по себе не устанавливает.';
 if(id==='archive-manifest')return 'Источник эталонного отпечатка подтверждён. Теперь с ним можно сравнить настоящие байты копий.';
 return 'Источник и неизменность этих байтов подтверждены. Вывод по делу зависит от того, что в них записано.';
}
export function feedbackContext(id,ok){
 if(!ok)return '';
 if(id==='path-feedback')return 'Это результат для текущего пути или гипотезы. Полный вывод о двух приказах остаётся отдельной работой.';
 if(id.startsWith('negative-feedback-'))return 'Подтверждена только эта строка. Остальные части твоего вывода сохранены.';
 if(id==='logic-feedback')return 'Проект проверен на восьми случаях. Рабочий вход ещё не изменён: применение входит в план восстановления.';
 if(id==='remediation-feedback')return 'Результат записан в квитанции. Уже выполненные действия не повторяются.';
 return '';
}
export function helpDraftSummary(ch,S,D){
 const i=S.investigation,q=i.supply,hs=i.helpSelection;
 if(ch===1&&D.archiveTheme)return 'Собери обе партии. В каждой раме должны сойтись и герб, и следы сетки.';
 if(ch===1){const p=q.paths[q.selected]?.[q.activePath]||[];return 'Приказ '+(order(q.selected)||'ещё не выбран')+' · '+(p.length?names(p):'путь пока пуст');}
 if(ch===2)return i.posts.length?i.posts.join(' → '):'Посты пока не выбраны';
 if(ch===3)return 'Сдвиг в твоём черновике: '+(S.drafts.cipher?.key||'не задан')+'. Открыто листов: '+i.memories.length+'.';
 if(ch===4)return i.reportSource?'Выбранная копия: '+(i.reportSource==='report-a'?'A':'B'):'Источник восстановления пока не выбран';
 if(ch===5)return i.auditPair.length?i.auditPair.map(n=>JSON.parse(D.documents['audit-log'].payload).rows[n]?.[0]||'событие').join(' и '):'Пара временных точек пока не выбрана';
 if(ch===6){const stage=S.chat.attachment==='logic-lab'?4:i.portalStage;
  if(stage===1)return hs.sourceLine>=0?'Строка исходника '+(Number(hs.sourceLine)+1):'Строка исходника пока не выбрана';
  if(stage===2){const labels={credentialId:'Номер доступа',legacyToken:'Значение токена',issuedFor:'Выдан для',scope:'Назначение',session:'Сеанс',device:'Устройство'};return 'Выбранные поля: '+(labels[hs.leftField]||'—')+' / '+(labels[hs.rightField]||'—');}
  if(stage===3)return 'Текущий опыт: пропуск '+(S.drafts.legacy?.P?.length?'есть':'нет')+', разрешение снабжения '+(S.drafts.legacy?.S?.length?'есть':'нет')+'. Результат разбирается после проверки входа.';
  return 'Проект: '+(S.math.logic.formula||'пока пуст')+' · строка '+(hs.formulaRow||'ещё не выбрана');
 }
 if(ch===7)return hs.operation?'Операция '+hs.operation+' в твоём текущем плане':'Операция пока не выбрана';
 return hs.noteRow?({signature:'Подпись записки',chain:'Цепочка источника',audit:'Выписка журнала'}[hs.noteRow]||'Выбранный результат'):'Строка проверки пока не выбрана';
}
export function helpDraftMarkup(ch,S,D){return '<div class="help-current-draft"><span class="document-label">Твой текущий фрагмент</span><p>'+e(helpDraftSummary(ch,S,D))+'</p><small>Разбираем один фрагмент за запрос. Обращаться снова можно без ограничений.</small></div>';}

export function deskMark(id,S){
 if(id==='courtyard'&&S.facts.includes('metadata-read'))return 'Сведения файла сверены';
 if(id==='map'&&S.investigation.posts.length)return 'Постов в черновике: '+S.investigation.posts.length;
 if(id==='cipher-lab'&&S.investigation.memories.length)return 'Открыто листов: '+S.investigation.memories.length;
 if(id==='comparison'&&S.facts.includes('comparison'))return 'Различия отмечены';
 if(id==='audit-log'&&S.investigation.auditEvents.length)return 'Отмечено событий: '+S.investigation.auditEvents.length;
 if(id==='portal-workspace'&&S.facts.includes('backup-open'))return S.math.logic.counterexample?'Опыт сохранён':'Копия найдена';
 if(id==='logic-lab'&&S.math.logic.verified)return 'Проект проверен';
 if(id==='recovery-plan'&&S.math.plan.executed.length)return 'Квитанций: '+S.math.plan.executed.length+' / 6';
 return '';
}
export const filedCaption=chapter=>['','Оба приказа и вывод по ним','Снимок и сверенный маршрут','Книжка и открытые листы','Исходная копия и улика','Журнал и вывод о доступе','Копия, опыт и проект','Квитанции восстановления','Сохранённая записка'][chapter]||'Материалы дела';

// Reading positions belong to a view, not to a guessed answer or a tutorial step.
export function readingPlace(S){
 const id=S.chat.attachment;
 if(id==='trust-graph'){
  const q=S.investigation.supply;
  if(!q.view.rule)return id+'-orders';
  if(!q.checked||q.view.tab==='rule')return id+'-rule';
  if(q.view.tab!=='branch')return id+'-'+q.view.tab;
  return id+'-branch-'+(q.selected||'none')+'-'+(q.view.service||'none').toLowerCase();
 }
 if(id==='portal-workspace')return id+'-stage-'+S.investigation.portalStage;
 if(id==='audit-log')return id+'-stage-'+(S.drafts.audit?.stage||1);
 return id.toLowerCase();
}
