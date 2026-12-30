import {actionText} from './action-labels.js';
import {ORDER_IDS,SUPPLY_NAMES} from '../content/supply.js';
import {postValue} from '../content/route.js';
import {CHAPTERS,BACKUP_PATH} from '../content/chapters.js';
import {STAGE_HINTS} from '../content/scenario-stage-hints.js';
import {T} from '../content/scenario-rework.js';
import {inspectSupplyPath} from '../engine/supply.js';
import {routeCalculation} from '../engine/capture.js';
import {auditComparison} from '../engine/investigation.js';
import {DEPENDENCIES,OPERATIONS,reachability} from '../math/graphs.js';
import {isCounterexample,OLD_RULE,evaluateFormula,parseFormula,intendedAccess} from '../math/logic.js';
import {verifyDocument} from '../crypto/verify.js';
import {e} from './html.js';
const RULES=[
 T('C1.independence'),T('C2.rule')+' '+T('C2.remainder'),T('C3.intro'),T('C4.manifest'),
 'Сеанс — один вход и связанные с ним действия. Устройство — откуда вошли. Роль — что разрешили делать.',
 T('C6.experimentIntro'),'Стрелка в плане означает «выполнить раньше». «Проверить план» ничего не исполняет. Независимые действия можно менять местами.',
 'Подпись связывает запись с ключом и позволяет заметить изменение. Она не устанавливает время появления записи или истинность всех её слов.'
];
const EXAMPLES=[
 T('C1.example'),T('C2.example'),T('C3.example'),
 'Разные отпечатки показывают различие файлов. Чтобы узнать, какой был исходным, нужен проверенный эталон.',
 'Между 10:00 и 10:05 — пять минут. Если переход занимает не меньше пятнадцати, одно имя в двух местах требует объяснения.',
 '(X ∨ Y) ∧ Z и X ∨ (Y ∧ Z) при X=1, Y=0, Z=0 дают разные результаты: скобки меняют группировку.',
 'Опись нужно подписать до подшивки. Пересчитать карандаши можно до или после: это независимое действие.',
 'Подтверждённый источник письма и правота его содержания — разные вопросы.'
];
const noDraft='Выбери строку или начни свой вариант — разберём его';
const format=(id,values={})=>T(id).replace(/\{([A-Za-z0-9_]+)\}/g,(whole,key)=>Object.hasOwn(values,key)?String(values[key]):whole);
const missing=id=>({text:T(id),missing:true});
const selection=(key,values,value)=>'<label class="field">Выбранный фрагмент<select data-help-selection="'+key+'"><option value="">Выбрать</option>'+values.map(([id,text])=>'<option value="'+e(id)+'" '+(String(id)===String(value)?'selected':'')+'>'+e(text)+'</option>').join('')+'</select></label>';
export function helpStage(S){return S.chat.attachment==='logic-lab'?4:S.investigation.portalStage;}
export function hintLines(ch,S){
 if(ch===6)return STAGE_HINTS[helpStage(S)-1];
 if(ch===1){const q=S.investigation.supply,negative=q.decision&&q.negative[ORDER_IDS.find(id=>id!==q.decision)].open;return [T('C1.h1'),T(negative?'C1.h2-negative':'C1.h2')];}
 return CHAPTERS[ch-1].hints;
}
export function helpMenu(ch){
 return '<div class="help-conversation"><p><b>Армин</b></p><div class="help-options"><button data-help-mode="'+ch+':rule">Объясни правило</button><button data-help-mode="'+ch+':direction">Подскажи, куда посмотреть</button><button data-help-mode="'+ch+':step">Помоги проверить мой шаг</button></div></div>';
}
export function helpRule(ch){
 return '<section class="help-conversation"><p class="message-author">Армин</p><p>'+actionText(RULES[ch-1])+'</p><details class="rule-example"><summary>Короткий пример</summary><div class="example-leaf"><span class="document-label">Пример</span><p>'+actionText(EXAMPLES[ch-1])+'</p></div></details><button data-action="close">Вернуться к делу</button></section>';
}
export function helpSelectionMarkup(ch,S,D){
 const hs=S.investigation.helpSelection,stage=helpStage(S);
 if(ch===6&&stage===1)return selection('sourceLine',D.documents.portal.payload.split('\n').map((line,n)=>[String(n),String(n+1)+'. '+line]),hs.sourceLine)+'<label class="field">Если в строке несколько путей — выбранный путь<input data-help-selection="sourcePath" maxlength="160" value="'+e(hs.sourcePath)+'"></label>';
 if(ch===6&&stage===2)return selection('leftField',[['credentialId','Копия: Номер доступа'],['legacyToken','Копия: Значение токена'],['issuedFor','Копия: Выдан для'],['scope','Копия: Назначение']],hs.leftField)+selection('rightField',[['credentialId','Запросы: Номер доступа'],['session','Запросы: Сеанс'],['device','Запросы: Устройство']],hs.rightField);
 if(ch===6&&stage===4)return selection('formulaRow',S.math.logic.rows.map(row=>{const id=[row.P,row.S,row.R].map(Number).join('');return [id,'P='+Number(row.P)+', S='+Number(row.S)+', R='+Number(row.R)];}),hs.formulaRow);
 if(ch===7)return selection('operation',OPERATIONS.map(op=>[op.id,op.id+' · '+op.title]),hs.operation);
 if(ch===8)return selection('noteRow',[['signature','Подпись'],['chain','Цепочка'],['audit','Журнал']],hs.noteRow);
 return '';
}
const conditions=v=>[v.P?'пропуск есть':'пропуска нет',v.S?'разрешение снабжения есть':'разрешения снабжения нет',v.R?'резервный токен действителен':'резервный токен недействителен'].join(', ');
const access=v=>v?'вход разрешён':'вход запрещён';
function selectedCycle(edges,selected){
 const outgoing=id=>edges.filter(([a])=>a===id).map(([,b])=>b).sort(),found=[];
 function visit(path){for(const next of outgoing(path.at(-1))){if(next===selected){found.push([...path,selected]);return;}if(!path.includes(next)&&path.length<6)visit([...path,next]);}}
 visit([selected]);if(!found.length)return '';
 const path=found[0].slice(0,-1),first=path.indexOf([...path].sort()[0]),rotated=[...path.slice(first),...path.slice(0,first)];
 return [...rotated,rotated[0]].join(' → ');
}
export function selectedStep(ch,S,D){
 if(ch===1){
  const q=S.investigation.supply,p=q.paths[q.selected]?.[q.activePath]||[],signer=D.documents[q.selected]?.signer;
  if(p.length<3||p[0]!=='ROOT'||p.at(-1)!==signer)return missing('C1.h3-missing');
  const r=inspectSupplyPath(p,signer,D,S.rootFingerprint);
  if(!r.edges.length)return {text:r.message,missing:true};
  return {text:format('C1.h3',{firstService:SUPPLY_NAMES[p[1]],oneFinding:r.ok?'В этой цепочке все записи разрешают приказы, действуют и не отозваны':r.pathIssue||r.message})};
 }
 if(ch===2){
  const r=routeCalculation(S.investigation.posts,D,S.rootFingerprint);if(!r.ok)return missing('C2.h3-missing');
  const values=S.investigation.posts.map(postValue);
  return {text:format('C2.h3',{t1:r.edges[0][2],t2:r.edges[1][2],duration:r.duration,v1:values[0],v2:values[1],v3:values[2],sum:r.sum,quotient:Math.floor(r.sum/7),remainder:r.remainder})};
 }
 if(ch===3)return {text:T('C3.h3'),notes:true};
 if(ch===4)return {text:T('C4.h3'),timeline:true};
 if(ch===5){
  const r=auditComparison(S,D);if(r.rows?.length!==2||!r.rows.some(row=>row[1]==='S-16')||!r.rows.some(row=>row[1]==='S-17'))return missing('C5.h3-missing');
  const times=r.rows.map(row=>row[0]).sort();
  return {text:format('C5.h3',{time1:times[0],time2:times[1],minutes:r.gap,comparison:r.gap<r.minimum?'На такой переход времени не хватает':'Эта пара сама по себе не исключает переход'})};
 }
 if(ch===6){
  const hs=S.investigation.helpSelection,stage=helpStage(S);
  if(stage===1){
   if(hs.sourceLine<0)return missing('C6.h3-copy-missing');
   const line=D.documents.portal.payload.split('\n')[hs.sourceLine]||'',paths=[...line.matchAll(/\/[a-zA-Z0-9_./-]+/g)].map(m=>m[0]);
   if(!paths.length)return {text:T('C6.h3-copy-none')};
   if(paths.length>1&&!paths.includes(hs.sourcePath))return missing('C6.h3-copy-many');
   return {text:format('C6.h3-copy',{selectedPath:paths.length===1?paths[0]:hs.sourcePath})};
  }
  if(stage===2){
   if(!hs.leftField||!hs.rightField)return missing('C6.h3-link-missing');
   const labels={credentialId:'Номер доступа',legacyToken:'Значение токена',issuedFor:'Выдан для',scope:'Назначение',session:'Сеанс',device:'Устройство'};
   const left=labels[hs.leftField],right=labels[hs.rightField];
   if(left!==right)return {text:format('C6.h3-link-different',{leftLabel:left,rightLabel:right})};
   if(hs.leftField!=='credentialId')return {text:T('C6.h3-link-type')};
   const a=JSON.parse(D.documents.backup.payload)[hs.leftField],b=JSON.parse(D.documents['portal-requests'].payload)[hs.rightField];
   return {text:format('C6.h3-link',{leftValue:a,rightValue:b,idComparison:a===b?'Номера совпали':'Номера различаются'})};
  }
  if(stage===3){
   const v=S.math.logic.experiment,d=S.drafts.legacy||{},current={P:!!d.P?.length,S:!!d.S?.length,R:d.token===JSON.parse(D.documents.backup.payload).legacyToken};
   if(!S.investigation.events.includes('C6.tried')||['P','S','R'].some(k=>current[k]!==v[k]))return missing('C6.h3-experiment-missing');
   const old=evaluateFormula(parseFormula(OLD_RULE),v),required=intendedAccess(v);
   if(!old&&required)return {text:'Проверку не удалось завершить. Повтори её; твой выбор сохранён',missing:true};
   return {text:format('C6.h3-experiment',{conditions:conditions(v),oldResult:access(old),requiredResult:access(required),experimentConclusion:old&&!required?'Здесь вход разрешён вопреки приказу. Такой случай можно сохранить как доказательство':'В этом случае нарушения нет'})};
  }
  let ast;try{ast=parseFormula(S.math.logic.formula);}catch{return missing('C6.h3-formula-syntax');}
  const row=S.math.logic.rows.find(r=>[r.P,r.S,r.R].map(Number).join('')===hs.formulaRow);
  if(!row||S.math.logic.rows.some(r=>evaluateFormula(ast,r)!==r.proposed))return missing('C6.h3-formula-missing');
  const conclusion=row.proposed===row.required?'В этой строке всё сошлось; по ней одной весь проект не проверить':row.proposed?(row.P?'Проверь, почему достаточно одного пропуска, когда нет ни разрешения снабжения, ни резервного токена':'Проверь, почему отсутствие пропуска не закрыло вход'):'Проверь, не потребовал ли твой проект лишнее условие';
  return {text:format('C6.h3-formula',{conditions:conditions(row),projectResult:access(row.proposed),requiredResult:access(row.required),rowConclusion:conclusion})};
 }
 if(ch===7){
  const p=S.math.plan,op=S.investigation.helpSelection.operation;if(!op)return missing('C7.h3-missing');
  const cycle=p.mode==='graph'?selectedCycle(p.edges,op):'';if(cycle)return {text:format('C7.h3-cycle',{path:cycle,'путь':cycle}).replace('{путь}',cycle)};
  if(op==='A')return {text:T('C7.h3-a')};
  const bad=DEPENDENCIES.find(([a,b])=>b===op&&(p.mode==='order'?p.order.indexOf(a)<0||p.order.indexOf(b)<0||p.order.indexOf(a)>p.order.indexOf(b):!reachability(OPERATIONS.map(o=>o.id),p.edges,a).has(b)));
  if(!bad)return {text:T('C7.h3-good')};
  const reasons={'A:B':'Иначе изменения начнутся до сохранения улик','A:C':'Иначе изменения начнутся до сохранения улик','B:D':'Иначе старый доступ останется у восстановленных записей','C:D':'Иначе старое правило снова выдаст право их менять','D:E':'Новый доступ выдаём уже к восстановленному архиву','E:F':'Иначе новый доступ ещё нельзя испытать'};
  return {text:format('C7.h3',{operationId:op,requiredId:bad[0],dependencyReason:reasons[bad.join(':')]})};
 }
 if(ch===8){
  const row=S.investigation.helpSelection.noteRow;if(!row)return missing('C8.h3-missing');
  if(!S.checks.includes(row==='audit'?'audit-log':'n17'))return missing('C8.h3-unchecked');
  try{
   const doc=D.documents[row==='audit'?'audit-log':'n17'],r=verifyDocument(doc,D.certificates,S.rootFingerprint);
   if(!r.trusted)return {text:format('C8.h3-failed',{'причина':!r.valid?'подпись не подтвердилась':'нет подтверждённой цепочки от ROOT'}).replace('{причина}',!r.valid?'подпись не подтвердилась':'нет подтверждённой цепочки от ROOT')};
   if(row==='audit'&&JSON.parse(doc.payload).n17Changes.length)return {text:format('C8.h3-failed',{}).replace('{причина}','журнал не удалось проверить')};
   return {text:T('C8.h3-'+row)};
  }catch{return {text:T('C8.h3-failed').replace('{причина}','файл не читается')};}
 }
 return {text:noDraft,missing:true};
}
