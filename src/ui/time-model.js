import {auditEvidence} from '../tools/evidence.js';
import {AUDIT_SOURCES,auditChanges,auditComparison,auditStage} from '../engine/investigation.js';
import {discover,unlockedChapter} from '../engine/state.js';
import {rememberRecapProof,hasRecapProof,trusted} from '../engine/recap-proofs.js';

const views=new WeakMap();
// New comparisons live in the existing UI draft until both points answer
// the question. A previous run's untagged auditPair always keeps its rules.
// The optional numeric suffix preserves the old reader's event highlight.
const trialPattern=/^v:(\d{1,2}(?:,\d{1,2})?)?(?::\d{1,2})?$/;
function timeSelection(S,rows){
 const {auditPair}=S.investigation;
 const {event,conclusion}=S.drafts.audit||{};
 const trial=trialPattern.exec(event);
 if(trial&&!S.completed.includes(5)){
  const indices=trial[1]?trial[1].split(',').map(Number):[];
  if(indices.every(n=>rows[n])&&new Set(indices).size===indices.length&&
   (!auditPair.length||indices.join(',')===auditPair.join(',')))return {directed:true,indices};
 }
 const previous=S.completed.includes(5)||auditPair.length>0||!!conclusion||/^old:(?:\d{1,2})?$/.test(event);
 return {directed:!previous,indices:auditPair};
}
export const isPost=row=>row?.[2]==='Внешний пост';
export const isArchive=row=>row?.[2]==='Центральный архив';
export const isCopy=row=>/\bBACKUP\b/u.test(row?.[3]||'');
const byTime=([a],[b])=>a.localeCompare(b);
const signedRows=(rows,indices)=>indices.map(n=>rows[n]).filter(Boolean).sort(byTime);
const sources={'audit-log':'Журнал действий','travel-sheet':'Путевой лист','access-policy':'Прежние правила доступа'};
const hasSession=(changes,id)=>Boolean(id)&&changes.length===2&&changes.every(row=>row[1]===id&&isArchive(row));
function changeIssue(row){
 const [time,,,text]=row;
 if(/C-04|контакт|адрес|канал|пункт/iu.test(text))return '';
 if(isCopy(row))return time+' — резервная копия. Снабженцы от неё не получат новых указаний.';
 if(/роль|право/iu.test(text))return time+' — выдали право менять записи. Когда этим правом воспользовались?';
 if(/прочитан/iu.test(text))return time+' — здесь только прочитали журнал. Ищи изменение донесения или поставки.';
 if(/сеанс/iu.test(text))return time+' — создали ещё один сеанс. Эта строка не меняет указаний для отряда.';
 return time+' — это вход. Что изменили после входа?';
}
export function eventName(row){
 const text=row[3];
 if(isCopy(row))return 'Копия';
 if(/C-04/u.test(text))return 'Правка C-04';
 if(/поставк|канал|адрес/iu.test(text))return 'Поставка';
 if(/роль|право/iu.test(text))return 'Выдача прав';
 if(/прочитан/iu.test(text))return 'Чтение';
 if(/сеанс/iu.test(text))return 'Новый сеанс';
 return /^Вход/iu.test(text)?'Вход':text;
}
const copyWarning='Это служебная копия. Обе правки прошли в другом сеансе.';
const sessionWarning=(row,session)=>'Здесь сеанс '+row[1]+'. Сверь номер с сеансом правок — '+session+'.';
export function timePrompt({i,pair,directed}){
 const row=pair[0];
 if(!row)return directed?'Найди событие на посту между правками и вторую правку в архиве.':'Сравни запись поста с событием сеанса '+i.session+' в архиве.';
 if(isCopy(row))return copyWarning;
 if(isPost(row))return directed?'Эта запись на посту сделана между двумя правками?':'Теперь выбери запись сеанса '+i.session+' в архиве.';
 if(row[1]!==i.session)return sessionWarning(row,i.session);
 return directed?'Это вторая из двух правок?':'Теперь отметь событие на внешнем посту.';
}
export function travelTimeIssue(gap,minimum){
 if(gap===minimum)return 'Времени хватило бы впритык.';
 if(gap>minimum)return 'За это время можно было дойти пешком с грузом.';
 return '';
}
function pairError(pair,session,comparison,directed,changes){
 if(pair.length!==2)return null;
 if(pair.some(isCopy))return ['place',copyWarning];
 const archive=pair.find(isArchive),post=pair.find(isPost);
 if(!archive||!post)return ['place','Обе отметки в одном месте. Сними одну и выбери событие на другом конце пути.'];
 if(archive[1]!==session)return ['place',sessionWarning(archive,session)];
 if(!comparison.comparable)return ['place','Эти записи не подтверждают использование одного доступа. Сверь имена в журнале.'];
 if(!Number.isFinite(comparison.minimum)||!Number.isFinite(comparison.gap))return ['time','По этим записям не удалось определить время. Сверь журнал и путевой лист.'];
 if(directed&&changes.length===2){
  const [first,second]=changes;
  if(byTime(archive,post)<0)return ['reverse','Получился путь из архива на пост. Проверяем, успел бы человек с поста в архив.'];
  if(archive===first)return ['archive','Это первая правка. Сколько времени было до второй?'];
  if(byTime(post,first)<=0)return ['post','Эта запись на посту сделана до первой правки. Найди событие между двумя правками.'];
  if(byTime(post,second)>=0)return ['post','Время на посту должно быть позже первой правки и раньше второй.'];
  if(archive!==second)return ['archive','Сеанс верный. Но это событие не показывает, когда внесли вторую правку.'];
 }
 const issue=travelTimeIssue(comparison.gap,comparison.minimum);
 return issue?['time',issue]:null;
}
function compareSelection(S,D,rows,changes,directed,indices){
 const pair=signedRows(rows,indices);
 const comparison=auditComparison({...S,investigation:{...S.investigation,auditPair:indices}},D);
 const [issueKind,pairIssue]=pairError(pair,S.investigation.session,comparison,directed,changes)||['',''];
 return {pair,comparison,issueKind,pairIssue};
}
function writeSelection(m,indices){
 const {S,D,i,rows,changes,directed}=m;
 const draft=S.drafts.audit??={};
 const event=draft.event||'';
 if(!directed){
  i.auditPair=indices;
  if(!indices.length&&!event.startsWith('old:'))draft.event='old:'+(/^\d{1,2}$/.test(event)?event:'');
  return;
 }
 const highlight=trialPattern.test(event)?event.split(':')[2]:event;
 draft.event='v:'+indices.join(',')+(/^\d{1,2}$/.test(highlight)?':'+highlight:'');
 const {comparison,pairIssue}=compareSelection(S,D,rows,changes,directed,indices);
 i.auditPair=indices.length===2&&!pairIssue&&comparison.ok?indices:[];
}

// The editable conclusion stays inside the existing, bounded audit draft.
// Historical verdict strings are never treated as a pre-edited report.
function cutsOf(draft){
 return /^cut:[1-6](?:,[1-6]){0,5}$/.test(draft||'')?new Set(draft.slice(4).split(',').map(Number)):new Set();
}
const snapshot=S=>{
 const {auditEvents,auditPair,session}=S.investigation;
 return {auditEvents:[...auditEvents],auditPair:[...auditPair],session,event:S.drafts.audit?.event,conclusion:S.drafts.audit?.conclusion};
};
const currentKey=S=>JSON.stringify(snapshot(S));
function view(S){
 const i=S.investigation,key=currentKey(S);
 if(!views.has(i)||views.get(i).key!==key)views.set(i,{key,preview:i.session,undo:[],message:'',error:false,level:0});
 return views.get(i);
}
// Repaint can run several times during a single tap. Cache only the display
// status for this slot and these exact documents. Submission still uses the engine.
function sourceStatus(S,D,ui){
 const input=JSON.stringify([S.rootFingerprint,D.rootFingerprint,D.certificates,...AUDIT_SOURCES.map(id=>[S.checks.includes(id),D.documents[id]])]);
 if(ui.sourceKey!==input){
  ui.proof=AUDIT_SOURCES.map(id=>({id,title:sources[id],verified:trusted(S,D,id)}));
  ui.sourceKey=input;
 }
 return ui.proof;
}
export function timeProjection(S,D){
 const i=S.investigation,ui=view(S),locked=S.completed.includes(5);
 const rows=auditEvidence(D.documents['audit-log']).rows;
 const changes=signedRows(rows,i.auditEvents);
 const {directed,indices}=timeSelection(S,rows);
 const {pair,comparison,issueKind,pairIssue}=compareSelection(S,D,rows,changes,directed,indices);
 const sessions=[...new Set(rows.map(row=>row[1]))];
 const proof=sourceStatus(S,D,ui);
 const verified=proof.every(p=>p.verified);
 const travel=D.documents['travel-sheet'].payload;
 const minimum=comparison.minimum??Number(/(?:минимум|не менее)\s+(\d+)\s+мин/iu.exec(travel)?.[1]||/минимальное время[^\d]*(\d+)/iu.exec(travel)?.[1]);
 const changesOK=changes.length===2&&auditChanges(S,D);
 const sessionOK=changesOK&&hasSession(changes,i.session);
 const measured=pair.length===2&&Number.isFinite(comparison.gap)&&minimum>0;
 const pairOK=measured&&sessionOK&&i.auditPair.length===2&&!pairIssue&&comparison.ok;
 const ready=pairOK&&verified;
 const requested=auditStage(S);
 const limit=!changesOK?1:!sessionOK?2:!ready?3:4;
 const stage=locked?(S.drafts.audit?.stage?requested:4):Math.min(requested,limit);
 const oldChoice=S.drafts.audit?.conclusion;
 const cuts=cutsOf(oldChoice);
 const editsIssue=changes.map(changeIssue).find(Boolean)||'Нужны две разные правки, одна в донесении и одна в указаниях о поставке.';
 const conflict=!locked&&requested>stage?(stage===1?editsIssue:stage===2?'В старом черновике указан сеанс '+i.session+'. Он не объединяет обе правки. Сопоставь номера и подтверди другой сеанс.':pairIssue||'Проверь источники и отметки времени перед выводом.'):'';
 if(ui.stage!==stage){
  ui.stage=stage;ui.message='';ui.error=false;ui.level=0;
  if(stage===2)ui.preview=i.session;
 }
 return {S,D,i,ui,rows,directed,indices,issueKind,changes,pair,sessions,proof,comparison,minimum,locked,stage,requested,changesOK,
  sessionOK,previewOK:hasSession(changes,ui.preview)&&changesOK,measured,pairOK,pairIssue,verified,ready,oldChoice,cuts,editsIssue,conflict};
}
export function timeReport(m){
 const {i,pair,comparison}=m;
 const times=pair.map(row=>row[0]).join(' — ');
 return [
  ['Обе правки прошли в сеансе '+i.session+' под именем ARCHIVIST-07.',false,'У двух правок один номер. Посмотри, под чьим именем открыли этот сеанс.'],
  ['Донесение изменил сам архивист.',true,'Леви спрашивает, кто видел архивиста за устройством. Подпись от его имени мог поставить сервис.'],
  [times+'. Между отметками — '+comparison.gap+' мин. Этого мало для перехода пешком с грузом.',false,'Сверь свои две отметки с путевым листом. Здесь речь только о пешем переходе с грузом.'],
  ['Значит, попасть из одного места в другое невозможно при любых обстоятельствах.',true,'В путевом листе указано время пешего перехода с грузом. Сколько занял бы другой путь, мы не знаем.'],
  ['Версия. Доступом архивиста мог воспользоваться кто-то другой.',null,''],
  ['Личность вошедшего в архив установить не удалось.',false,'В журнале указано имя учётной записи. Скажи Леви, что мы знаем о человеке за устройством.']
 ];
}
function reportIssue(m){
 const lines=timeReport(m);
 const index=lines.findIndex(([,cut],n)=>cut!==null&&cut!==m.cuts.has(n+1));
 return index===-1?'':'Строка 0'+(index+1)+'. '+lines[index][2];
}

export function timeHints(m){
 const {changes,changesOK,editsIssue,previewOK,ui,pair,pairOK,verified}=m;
 if(m.stage===1)return [
  'Посмотри, что именно произошло с записями. Вход, чтение и правка оставляют разные следы.',
  'Выдать право на изменение и воспользоваться им — разные действия.',
  changesOK?'Обе строки отмечены. Сверь правки, чтобы сравнить номера сеансов.':
   changes.length===2?editsIssue:changes.length&&changeIssue(changes[0])||(
    changes.some(row=>/C-04/u.test(row[3]))?'Какая запись меняет сразу и место выдачи, и журнал для связи?':'Поищи строку, где сервис подписал новую версию донесения.')
 ];
 if(m.stage===2)return previewOK?[
  'Сравни две выделенные строки с выпиской.','Здесь оба действия объединены одним входом.','Теперь подтверди открытый сеанс.'
 ]:[
  'Время двух правок разное. Какая ещё пометка стоит рядом с каждой?',
  'Сеанс объединяет действия после одного входа. Сверь короткие номера рядом со временем обеих правок.',
  (ui.preview?'В открытом сеансе нет обеих правок. ':'')+'Посмотри на номер возле '+changes[0][0]+' в выписке.'
 ];
 if(m.stage===3){
  if(pairOK)return verified?[]:['Чем подтвердим наши записи?','Нам нужны журнал, путевой лист и прежние правила.','Нажми Проверить источники.'];
  if(!m.directed)return ['Какие два места мы сравниваем?','Номер сеанса правок нужен только в архиве.','Сравни промежуток между отметками с минимумом в путевом листе.'];
  if(m.issueKind==='place'||pair.some(row=>isArchive(row)&&row[1]!==m.i.session))return ['Где сделана каждая запись?','Номер сеанса правок нужен только в архиве.','На посту выбери одно событие. В архиве сверь номер с '+m.i.session+'.'];
  if(m.issueKind==='reverse')return ['Откуда вышел человек?','Сколько времени оставалось после отметки на посту?','Сравни время самих событий. Порядок нажатий ничего не меняет.'];
  if(m.issueKind==='post')return ['Когда уже внесли первую правку?','Нам важно, что произошло после неё.','Время на посту должно быть позже первой правки и раньше второй.'];
  if(m.issueKind==='archive')return ['К какому моменту нужно было успеть?','За один сеанс успели сделать несколько записей.','Сравни две строки с ромбами. Какая из правок была позже?'];
  return ['Вспомни две правки, которые мы нашли.','Ромбы показывают, когда внесли каждую из них.','Посмотри, что записали на посту между ромбами.'];
 }
 return ['На какую запись ты сошлёшься для каждой фразы?','Отдельно проверь, кого называет подпись и для какого способа передвижения указано время.',reportIssue(m)||'Черновик можно передать Леви.'];
}

function saveUndo(m){
 m.ui.undo.push({...snapshot(m.S),stage:m.stage,preview:m.ui.preview});
 if(m.ui.undo.length>32)m.ui.undo.shift();
}
function resetDependent(m){
 if(m.indices.length)writeSelection(m,m.indices.filter(n=>isPost(m.rows[n])));
 if(m.S.drafts.audit)delete m.S.drafts.audit.conclusion;
}
function updateEvidence(m,ctx){
 const {S,D,sessionOK,verified,pairOK}=m;
 if(!sessionOK||!verified)return;
 if(!hasRecapProof(S,'events'))rememberRecapProof(S,D,'events');
 if(pairOK){
  if(!hasRecapProof(S,'travel'))rememberRecapProof(S,D,'travel');
  if(!S.investigation.events.includes('C5.compared'))ctx.sceneEvent?.('C5.compared');
 }
}

// Every command is checked again against the current slot, even after history navigation.
export function timeAction(m,action,value,ctx){
 const {ui,S,D,i,stage,locked}=m;
 const n=Number(value);
 if(ui.key!==currentKey(S)||S.completed.includes(5)!==locked)return;
 const message=(text,error=false)=>{ui.message=text;ui.error=error;};
 const reject=text=>message(text,true);
 if(action==='review'&&locked&&[1,2,3,4].includes(n))return {go:n};
 if(locked||!S.started||unlockedChapter(S)!==5)return;
 if(action==='help'){
  if(stage===3&&m.ready)return;
  ui.level=ui.level%3+1;
  S.hints[5]=Math.max(S.hints[5],ui.level);
  return;
 }
 ui.level=0;
 if(action==='hide')return;
 message('');
 if(action==='back'&&stage>1)return {go:stage-1};
 if(action==='undo'&&ui.undo.length){
  const prev=ui.undo.pop();
  i.auditEvents=prev.auditEvents;i.auditPair=prev.auditPair;i.session=prev.session;ui.preview=prev.preview;
  if(prev.event===undefined){if(S.drafts.audit)delete S.drafts.audit.event;}
  else S.drafts.audit={...S.drafts.audit,event:prev.event};
  if(prev.conclusion===undefined){if(S.drafts.audit)delete S.drafts.audit.conclusion;}
  else S.drafts.audit={...S.drafts.audit,conclusion:prev.conclusion};
  ui.key=currentKey(S);
  updateEvidence(timeProjection(S,D),ctx);
  if(prev.stage!==stage)return {go:prev.stage};
  if(stage!==3)message('Последняя правка отменена.');
  return;
 }
 if((action==='change'&&stage===1)||(action==='point'&&stage===3)){
  if(!Number.isInteger(n)||!m.rows[n])return;
  const list=action==='change'?i.auditEvents:m.indices;
  const selected=list.includes(n);
  if(list.length===2&&!selected)return reject('Уже отмечены '+list.map(j=>m.rows[j][0]).join(' и ')+'. Сними одну отметку, чтобы поставить другую.');
  saveUndo(m);
  const updated=selected?list.filter(index=>index!==n):[...list,n];
  if(action==='change'){
   i.auditEvents=updated;
   i.session=ui.preview='';resetDependent(m);
  }else{
   writeSelection(m,updated);
   if(S.drafts.audit)delete S.drafts.audit.conclusion;
  }
  ui.key=currentKey(S);
  if(action==='point')updateEvidence(timeProjection(S,D),ctx);
  return;
 }
 if(action==='session'&&stage===2&&m.sessions.includes(value)){
  ui.preview=value;
  return;
 }
 if(action==='verify'&&stage===3){
  const failed=m.proof.filter(p=>!ctx.verify(p.id).trusted);
  if(failed.length)return reject('Подпись не подтверждена. Проверь документ «'+failed[0].title+'». Пока на него нельзя опираться.');
  const checked=timeProjection(S,D);
  updateEvidence(checked,ctx);
  if(!checked.verified)return reject('Пока нельзя подтвердить все три источника.');
  if(checked.pairOK)message('Подписи проверены. Можно перейти к черновику.');
  else if(checked.pair.length<2)message('Подписи проверены. '+timePrompt(checked));
  return;
 }
 if(action==='next'&&n===stage+1){
  if(stage===1){
   if(i.auditEvents.length!==2)return reject('Отметь две записи.');
   if(!m.changesOK)return reject(m.editsIssue);
  }else if(stage===2){
   if(!m.previewOK)return reject('Сверь номер открытого сеанса с обеими отмеченными правками.');
   if(i.session!==ui.preview){
    saveUndo(m);
    if(i.session||m.indices.some(index=>!isPost(m.rows[index])&&m.rows[index][1]!==ui.preview))resetDependent(m);
    i.session=ui.preview;ui.key=currentKey(S);
   }
   for(const id of AUDIT_SOURCES)discover(S,id,D);
   updateEvidence(timeProjection(S,D),ctx);
  }else if(stage===3){
   if(!m.ready)return reject(m.pairIssue||'Нужны две отметки и проверенные подписи.');
   updateEvidence(m,ctx);
  }else return;
  return {go:n};
 }
 if(action==='cut'&&stage===4&&m.ready&&Number.isInteger(n)&&n>=1&&n<=6){
  saveUndo(m);
  const cuts=new Set(m.cuts);
  if(cuts.has(n))cuts.delete(n);else cuts.add(n);
  S.drafts.audit={...S.drafts.audit,conclusion:cuts.size?'cut:'+[...cuts].sort().join(','):''};
  ui.key=currentKey(S);
  return;
 }
 if(action==='submit'&&stage===4&&m.ready){
  const issue=reportIssue(m);
  if(issue)return reject(issue);
  updateEvidence(m,ctx);
  ctx.submit(5,{session:i.session,conclusion:'compromised'},{stay:true,action:'audit-filed'});
  if(S.completed.includes(5))ui.undo.length=0;
  return {submitted:true};
 }
}
