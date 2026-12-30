import {C5W} from '../content/audit-writing.js';
import {CL} from '../content/new-player-clarity-writing.js';
import {T} from '../content/scenario-rework.js';
import {storyDisplay} from '../content/story-display.js';
import {auditComparison,auditStage,auditStages,AUDIT_SOURCES} from '../engine/investigation.js';
import {auditEvidence} from '../tools/evidence.js';
import {e,feedbackSlot} from './html.js';
import {brief} from './night-shift-copy.js';
import {auditIntervalIssue,auditSourceId,auditSourceTrusted} from './new-player-clarity.js';

export const auditReviewNames=["Изменения", "Сеанс", "Сравнение времени", "Вывод"];
export const auditReviewActions=["Посмотреть события", "Посмотреть сеанс", "Посмотреть сравнение времени"];
const navigationIds=['ONE','TWO','THREE','FOUR'].map(stage=>'C5W.NAV.'+stage);
const copy=(id,fields)=>`<span data-text-id="${id}">${e(C5W(id,fields))}</span>`;
const line=(id,fields)=>`<p>${copy(id,fields)}</p>`;
const armin=id=>brief(id,'Армин',C5W(id));
const stageButton=(stage,id)=>`<button data-audit-stage="${stage}">${copy(id)}</button>`;

function eventText([time,session,place,description],compact=false){
 return `<div class="audit-event-meta"><time>${e(storyDisplay(time))}</time><b>${copy('C5W.ROW.SESSION',{session})}</b><span>${copy('C5W.ROW.PLACE',{place})}</span></div>${compact?'':`<p>${e(description)}</p>`}`;
}
function selectedEvents(rows,ids,emptyId,compact=false){
 const selected=ids.flatMap(index=>rows[index]?[rows[index]]:[]);
 return selected.length?`<ul class="audit-selected">${selected.map(row=>`<li>${eventText(row,compact)}</li>`).join('')}</ul>`:
  line(emptyId);
}
function auditTable(rows,kind,selected,locked){
 const events=kind==='change',caption=events?'C5W.ONE.TABLE':'C5W.THREE.TABLE';
 const cells=rows.map((row,index)=>{
  const chosen=selected.includes(index),id=chosen?'C5W.ROW.REMOVE':events?'C5W.ONE.SELECT':'C5W.THREE.SELECT';
  return `<tr data-audit-row="${index}"><td>${eventText(row)}</td><td>${locked?(chosen?'Выбрано':'—'):`<button data-audit-${kind}="${index}" aria-pressed="${chosen}">${copy(id)}</button>`}</td></tr>`;
 }).join('');
 return `<div class="audit-table-scroll" tabindex="0" role="region" aria-label="${e(C5W(caption))}"><table class="audit-timeline">
  <caption>${copy(caption)}</caption><thead><tr><th scope="col">${copy('C5W.TABLE.EVENT')}</th>
  <th scope="col">${copy(events?'C5W.ONE.COLUMN':'C5W.THREE.COLUMN')}</th></tr></thead><tbody>${cells}</tbody></table></div>`;
}
function advance(stage,id,enabled,wait=''){
 return `<div class="audit-stage-continue"><button class="primary" data-audit-stage="${stage}" ${enabled?'':'disabled'}>${copy(id)}</button>${wait?line(wait):''}</div>`;
}
function sessionPicker(rows,i,locked,events){
 const sessions=[...new Set(rows.map(row=>row[1]))];
 const options=sessions.map(session=>{
  const [, ,place,description]=rows.find(row=>row[1]===session);
  const chosen=session===i.session;
  return `<article><h4>${copy('C5W.TWO.CARD',{session})}</h4><p>${copy('C5W.ROW.PLACE',{place})}</p><p>${e(description)}</p>
   ${locked?(chosen?copy('C5W.TWO.SELECTED'):''):`<button data-investigate-session="${e(session)}" aria-pressed="${chosen}">${copy(chosen?'C5W.TWO.SELECTED':'C5W.TWO.SELECT')}</button>`}</article>`;
 }).join('');
 const choices=`<div class="audit-session-options">${options}</div>
  <div id="audit-session-feedback" class="investigation-brief" role="status" hidden></div>
  <section class="audit-event-summary"><h4>${copy('C5W.SELECTED_EVENTS')}</h4>${events}</section>`;
 if(!i.session)return choices;
 const indices=rows.flatMap((row,index)=>row[1]===i.session?[index]:[]);
 const matched=i.auditEvents.filter(index=>indices.includes(index)).length;
 return choices+`<section class="audit-session-records"><h4>${copy('C5W.TWO.RECORDS',{session:i.session})}</h4>
  ${selectedEvents(rows,indices,'C5W.SELECTED_EVENTS.EMPTY')}${line('C5W.TWO.MATCHED',{matched,count:i.auditEvents.length})}</section>`;
}
function intervalMarkup(i,comparison,verified,{review=false}={}){
 if(i.auditPair.length!==2)return '';
 const issue=auditIntervalIssue(comparison,i.session);
 const result=issue?`<p data-text-id="${issue.id}">${e(CL(issue.id,issue.fields))}</p>`:
  Number.isFinite(comparison.gap)&&Number.isFinite(comparison.minimum)?line('C5W.THREE.INTERVAL',comparison):'';
 const noContradiction=!issue&&verified&&comparison.comparable&&comparison.gap>=comparison.minimum;
 return `<div class="time-comparison" role="status">${review?'':`<h4>${copy('C5W.THREE.INTERVAL_TITLE')}</h4>`}${result}${noContradiction?line('C5W.THREE.NO_CONTRADICTION'):''}</div>`;
}
function sourceSummary(state,data,verified){
 return `<h4>${copy(verified?'C5W.SOURCES.VERIFIED_TITLE':'C5W.SOURCES.TITLE')}</h4><ul class="audit-sources-state">${AUDIT_SOURCES.map(id=>{
  const trusted=auditSourceTrusted(state,data,id);
  return `<li data-audit-source="${id}" data-verified="${trusted}"><strong>${copy(auditSourceId(id))}</strong><small>${copy(trusted?'C5W.SOURCE.OK':'C5W.SOURCE.PENDING')}</small></li>`;
 }).join('')}</ul>${verified?`<p class="audit-source-scope" role="status">${copy('C5W.SOURCES.SCOPE')}</p>`:''}`;
}
function sourcesPanel(state,data,verified,locked){
 const document=id=>`<details ${id==='travel-sheet'?'open':''}><summary>${copy('C5W.SOURCE.OPEN')}</summary><pre>${e(data.documents[id].payload)}</pre></details>`;
 return `<aside class="audit-case">${sourceSummary(state,data,verified)}
  ${locked?'':`<button data-action="audit-verify">${copy(verified?'C5W.SOURCES.RECHECK':'C5W.SOURCES.CHECK')}</button>${feedbackSlot('audit-feedback')}`}
  <div class="audit-source-documents">
   <section><h4>${copy('C5W.SOURCE.TRAVEL')}</h4>${document('travel-sheet')}</section>
   <section><h4>${copy('C5W.SOURCE.POLICY')}</h4>${line('C5W.POLICY.LEGEND')}${document('access-policy')}</section>
  </div></aside>`;
}
function conclusion(choice,verified){
 return `<section class="audit-conclusion-form" aria-labelledby="audit-conclusion-label">
  <label class="field" id="audit-conclusion-label" for="audit-conclusion">${copy('C5W.FOUR.LABEL')}
   <select id="audit-conclusion"><option value="" data-text-id="C5W.FOUR.PLACEHOLDER" disabled ${choice?'':'selected'}>${e(C5W('C5W.FOUR.PLACEHOLDER'))}</option>
   ${['compromised','traitor'].map(value=>`<option value="${value}" data-text-id="C5W.FOUR.${value.toUpperCase()}" ${choice===value?'selected':''}>${e(C5W('C5W.FOUR.'+value.toUpperCase()))}</option>`).join('')}</select>
  </label><p id="audit-choice-text" class="audit-choice-text" ${choice?'':'hidden'}>${choice?e(C5W('C5W.FOUR.'+choice.toUpperCase())):''}</p>
  <button class="primary" data-action="audit-finish" ${verified&&choice?'':'disabled'}>${copy('C5W.FOUR.SEND')}</button>
  ${feedbackSlot('investigation-feedback')}</section>`;
}
function filedConclusion(justFiled){
 const context=justFiled?armin('C5W.DONE.ARMIN'):line('C5W.DONE.REVIEW');
 return `<section class="audit-conclusion-form audit-filed" aria-labelledby="audit-filed-title"><h4 id="audit-filed-title" tabindex="-1">${copy('C5W.DONE.TITLE')}</h4>
  <p class="audit-filed-fact">${copy('C5W.DONE.FACT')}</p>${context}
  <aside class="case-margin-note"><span class="message-author">Армин · на полях</span><p>${e(T('C5.reference'))}</p></aside>
  <button class="primary" data-open="portal-workspace">${copy('C5W.DONE.NEXT')}</button></section>`;
}

export function auditPanel(state,data,{justFiled=false}={}){
 const rows=auditEvidence(data.documents['audit-log']).rows,i=state.investigation,stage=auditStage(state),available=auditStages(state);
 const locked=state.completed.includes(5),verified=AUDIT_SOURCES.every(id=>auditSourceTrusted(state,data,id));
 const events=selectedEvents(rows,i.auditEvents,'C5W.SELECTED_EVENTS.EMPTY');
 const timing=selectedEvents(rows,i.auditPair,'C5W.FOUR.TIME_EMPTY',true);
 const comparison=auditComparison(state,data);
 const session=i.session?copy('C5W.CURRENT_SESSION',{session:i.session}):copy('C5W.CURRENT_SESSION.EMPTY');
 const heading=(id,index)=>locked?e(auditReviewNames[index]):copy(id);
 const revisit=(index,id)=>locked?`<button data-audit-stage="${index+1}">${e(auditReviewActions[index])}</button>`:stageButton(index+1,id);
 let body;
 if(stage===1){
  body=(locked?'':armin('C5W.ONE.INTRO')+`<p class="audit-selection-count" role="status">${copy('C5W.ONE.COUNT',{count:i.auditEvents.length})}</p>`)+
   auditTable(rows,'change',i.auditEvents,locked)+(locked?'':advance(2,'C5W.ONE.NEXT',available[1],available[1]?'':'C5W.ONE.WAIT'));
 }else if(stage===2){
  body=(locked?'':armin('C5W.TWO.INTRO'))+sessionPicker(rows,i,locked,events)+(locked?'':advance(3,'C5W.TWO.NEXT',available[2],i.session?'':'C5W.TWO.WAIT'));
 }else if(stage===3){
  const ready=available[3]&&verified,wait=i.auditPair.length!==2?'C5W.THREE.WAIT_PAIR':!verified?'C5W.THREE.WAIT_SOURCES':'';
  body=(locked?'':brief('CL.C5.TIME_TASK','Армин',CL('CL.C5.TIME_TASK')+'.'))+`<div class="audit-timeline-layout"><section>
   <div class="audit-time-context"><p class="audit-current-session">${session}</p>
   <p class="audit-selection-count" role="status">${copy('C5W.THREE.COUNT',{count:i.auditPair.length})}</p></div>
   ${i.auditPair.length?timing:''}${intervalMarkup(i,comparison,verified)}${auditTable(rows,'time',i.auditPair,locked)}</section>
   ${sourcesPanel(state,data,verified,locked)}</div>`+(locked?'':advance(4,'C5W.THREE.NEXT',ready,wait));
 }else{
  const savedChoice=state.drafts.audit?.conclusion,choice=['compromised','traitor'].includes(savedChoice)?savedChoice:'';
  body=(locked?'':armin('C5W.FOUR.INTRO'))+`<div class="audit-conclusion-layout"><section class="audit-review" aria-labelledby="audit-evidence-title">
   <div class="audit-review-group"><div class="audit-review-heading"><h4 id="audit-evidence-title">${copy('C5W.SELECTED_EVENTS')}</h4>${revisit(0,'C5W.FOUR.EDIT_EVENTS')}</div>${events}</div>
   <div class="audit-review-group"><div class="audit-review-heading"><h4 class="audit-current-session">${session}</h4>${revisit(1,'C5W.FOUR.EDIT_SESSION')}</div></div>
   <div class="audit-review-group"><div class="audit-review-heading"><h4>${copy('C5W.FOUR.TIME_TITLE')}</h4>${revisit(2,'C5W.FOUR.EDIT_TIME')}</div>${timing}${intervalMarkup(i,comparison,verified,{review:true})}</div>
   </section><div class="audit-conclusion-side">${locked?filedConclusion(justFiled):conclusion(choice,verified)}
   <section class="audit-conclusion-sources">${sourceSummary(state,data,verified)}${verified?'':stageButton(3,'C5W.FOUR.SOURCES_RETURN')}</section>
   </div></div>`;
 }
 return `<section class="audit-desk audit-desk-inset"><header class="material-heading"><div><span class="eyebrow">${copy('C5W.EYEBROW')}</span><h2>${copy('C5W.TITLE')}</h2></div></header>
  <nav class="audit-stages" aria-label="Этапы исследования журнала">${navigationIds.map((id,index)=>`<button data-audit-stage="${index+1}"
   aria-current="${index+1===stage?'step':'false'}" ${available[index]?'':'disabled'}>${index+1}. ${heading(id,index)}</button>`).join('')}</nav>
  <section class="audit-stage" data-audit-current="${stage}"><h3 id="audit-stage-title" tabindex="-1">${stage}. ${heading(navigationIds[stage-1],stage-1)}</h3>${body}</section></section>`;
}
