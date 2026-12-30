import {PAPER_CALLSIGN} from '../content/redesign-callsign.js';
import {CL} from '../content/new-player-clarity-writing.js';
import {minutes,ROUTE_RULES} from '../content/route.js';
import {C5W} from '../content/audit-writing.js';
import {answerReaction} from '../content/dialogue.js';
import {auditChanges,auditComparison,AUDIT_SOURCES} from '../engine/investigation.js';
import {verifyDocument} from '../crypto/verify.js';

export const supportsClarity = data => data?.archiveTheme && data.entryCapability===PAPER_CALLSIGN;

export function auditIntervalIssue(comparison, selectedSession) {
 const [first,second]=comparison.rows||[];
 if(!first||!second)return {id:'CL.C5.PAIR_INVALID'};
 if(first[2]===second[2])return {id:'CL.C5.PAIR_SAME_PLACE'};
 // Preserve every pair the existing timing check accepts.
 if(comparison.comparable)return null;
 const archive=[first,second].find(row=>row[2]==='Центральный архив');
 if(archive?.[1]==='S-20'&&/\bBACKUP\b/u.test(archive[3]))return {id:'CL.C5.PAIR_BACKUP'};
 if(archive&&archive[1]!==selectedSession){
  return {id:'CL.C5.PAIR_OTHER_SESSION',fields:{recordSession:archive[1],session:selectedSession}};
 }
 return null;
}

const auditSourceNames={
 'audit-log':'C5W.SOURCE.AUDIT',
 'travel-sheet':'C5W.SOURCE.TRAVEL',
 'access-policy':'C5W.SOURCE.POLICY',
};
export const auditSourceId = id => auditSourceNames[id];
export const auditSourceTrusted = (state,data,id) => state.checks.includes(id)&&
 verifyDocument(data.documents[id],data.certificates,state.rootFingerprint).trusted;

export function auditConclusionIssue(message,state,data){
 const i=state.investigation;
 if(message===answerReaction(5,'blame'))return {id:'C5W.ERROR.BLAME',speaker:'Леви'};
 if(message===answerReaction(5,'routine'))return {id:'C5W.ERROR.ROUTINE',stage:1};
 if(message===answerReaction(5,'wrong')){
  const id=i.session==='S-16'?'C5W.ERROR.SESSION_READ':i.session==='S-20'?'C5W.ERROR.SESSION_BACKUP':
   i.session?'C5W.ERROR.SESSION_OTHER':'C5W.ERROR.SESSION_EMPTY';
  return {id,stage:2};
 }
 if(message===answerReaction(5,'missing')){
  if(i.auditEvents.length!==2)return {id:'C5W.ERROR.EVENTS_COUNT',stage:1};
  if(!auditChanges(state,data))return {id:'C5W.ERROR.EVENTS_KIND',stage:1};
  if(i.auditPair.length!==2)return {id:'C5W.ERROR.TIME_EMPTY',stage:3};
  const comparison=auditComparison(state,data);
  if(!comparison.ok){
   const issue=auditIntervalIssue(comparison,i.session)||{id:'C5W.ERROR.TIME_RESULT'};
   return {...issue,stage:3,returnId:'C5W.ERROR.TIME_RETURN'};
  }
  const source=AUDIT_SOURCES.find(id=>!auditSourceTrusted(state,data,id));
  if(source)return {id:'C5W.ERROR.SOURCE',fields:{title:C5W(auditSourceId(source))},stage:3,returnId:'C5W.FOUR.SOURCES_RETURN'};
 }
 return {id:'C5W.ERROR.GENERAL'};
}

// Advise only on the part already selected. Never fill in a missing post.
export function routeIssue(posts){
 const {wallOrder,edges}=ROUTE_RULES;
 if(posts.length&&posts[0][0]!==wallOrder[0])return posts.length===1?
  'Обход начался на стене Мария. Убери первую отметку и начни с поста на этой стене.':
  'Обход начался на стене Мария. Убери все отметки и набери маршрут заново, начиная с этой стены.';
 if(posts.length>1&&posts[1][0]!==wallOrder[1])return posts.length===2?
  'Второй пост должен быть на стене Роза. Убери вторую отметку и проследи стрелку от первой. Затем выбери третий пост заново.':
  'Второй пост должен быть на стене Роза. Убери вторую и третью отметки. Начни заново от первого поста.';
 for(let n=1;n<posts.length;n++){
  const from=posts[n-1],to=posts[n];
  if(to[0]!==wallOrder[n])return ''; // The complete route check already explains the third wall.
  if(!edges.some(([a,b])=>a===from&&b===to)){
   const reset=n===1&&posts.length===3?'Убери вторую и третью отметки.':'Убери последнюю отметку.';
   return 'В журнале нет перехода '+from+' → '+to+'. '+reset+' Проверь стрелки от поста '+from+'.';
  }
 }
 return '';
}

export function captureFeedback(result,state,data){
 if(result.reason==='clock-empty')return {id:'CL.C2.TIME_EMPTY',message:CL('CL.C2.TIME_EMPTY')};
 if(result.reason==='clock'&&supportsClarity(data))return {id:'CL.C2.TIME_OFFSET',message:CL('CL.C2.TIME_OFFSET')};
 if(result.reason==='time'){
  const expected=minutes(state.investigation.capture.time)-minutes(result.sources.rules.departure);
  return {message:`На эти переходы нужно ${result.duration} мин. Между выходом Ханджи и снимком прошло ${expected} мин.`};
 }
 if(result.reason==='remainder')return {message:`По времени путь подходит. У выбранных постов отметка ${result.remainder}, а в файле — ${result.sources.capture.RouteCheckRemainder}.`};
 return null;
}
