import {hasRecapProof,markRecapChapter,trusted} from '../engine/recap-proofs.js';
import {comparisonStatus} from './folio-desk.js';
import {hasAttachableObservation} from './experiment-model.js';
import {EDITORIAL_RECAPS} from '../content/editorial-recaps.js';
import {W} from '../content/warm-moments.js';
import {e} from './html.js';
import {cargoState} from '../engine/cargo.js';
export const RETURN_BREAK_MS=30*60*1000;
// Presence is local UI metadata, deliberately outside portable puzzle saves.
export class ReturnPresence{
 constructor({storage,key,now=()=>Date.now()}={}){Object.assign(this,{storage,key,now});this.last=this.read();this.pending=false;}
 read(){try{const n=JSON.parse(this.storage?.getItem(this.key));return Number.isSafeInteger(n)&&n>0&&n<=this.now()?n:0;}catch{return 0;}}
 due(){return !!this.last&&this.now()-this.last>=RETURN_BREAK_MS;}
 arrive(started){this.pending=!!started&&(this.pending||this.due());this.touch();return this.pending;}
 touch(){this.last=this.now();try{this.storage?.setItem(this.key,JSON.stringify(this.last));}catch{}}
 acknowledge(){this.pending=false;this.touch();}
 reset(){this.acknowledge();}
}
// Some workspaces consume the event on document and redraw only their own controls.
// Observe activation before them, without cancelling or replaying the original event.
export function installRecapDismissal(app){
 const doc=app.ownerDocument;
 const controls='button,summary,a[href],select,input:is([type=button],[type=submit],[type=radio],[type=checkbox]),[role="button"],[data-p7]';
 function dismiss(event){
  const note=doc.getElementById('automatic-recap');
  if(!note||app.inert||!app.contains(event.target)||note.contains(event.target))return;
  const origin=event.composedPath()[0];
  if(event.type==='keydown'){
   if(event.isComposing||event.altKey||event.metaKey||event.ctrlKey||!['Enter',' ','Spacebar'].includes(event.key))return;
  }
  if(event.type==='pointerup'){
   // Cargo uses pointer capture instead of a native drag. Wait for the gesture to finish.
   if(!origin.hasPointerCapture?.(event.pointerId)||!origin.matches('.boxface:not(.fixed),#lamp'))return;
  }else if(event.type==='dragstart'){
   if(!origin.closest?.('[draggable="true"]'))return;
  }else if(event.type==='click'||event.type==='keydown'){
   const control=origin.closest?.(controls);
   if(!control||control.disabled||control.getAttribute('aria-disabled')==='true')return;
  }
  note.remove();
 }
 for(const type of ['click','keydown','pointerup','dragstart','input','change','submit'])
  doc.defaultView.addEventListener(type,dismiss,{capture:true,passive:true});
}
const contexts={
 'orders-workspace':1,'relay-original':1,'relay-reserve':1,'trust-graph':1,'supply-policy':1,'AUTH-04':1,r12:1,'HOLD-04':1,
 courtyard:2,map:2,'route-sheet':2,'warm-two':2,
 'cipher-lab':3,'cipher-note':3,'hange-note':3,
 comparison:4,'report-a':4,'report-b':4,'archive-manifest':4,timeline:4,'warm-four':4,
 'audit-log':5,'travel-sheet':5,'access-policy':5,'levi-order':5,'judge-memory':5,
 'portal-workspace':6,backup:6,'portal-requests':6,'access-requirement':6,'logic-lab':6,'hange-experiments':6,
 'recovery-plan':7,'RELEASE-04':7,'warm-seven':7,'levi-memory':7,
 n17:8,'paths-workspace':8,'final-letter':8
};
const warehouseRecaps={
 RELEASED:'Груз 04 ждали в Северном дворе. Леви уже разрешил снабженцам выезжать.',
 DONE:'На грузе 04 — герб Северного двора, в приказе — Восточный двор. Груз пока у штаба.',
 RETRY:'В прошлый раз не всё сошлось. Ящики стоят так, как ты их оставила.',
 FULL:'Все ящики в рамах. Осталось проверить обе партии вместе.',
 DRAFT:'На столе ещё остались ящики. Подберём им места по рисунку и следам сетки.',
 START:'На складе перепутали две партии. Нужно выяснить, для какого двора собрали груз 04.'
};
const startingBoard=cargoState({completed:[],investigation:{events:[]}});
function warehouseRecap(S){
 if(!S.investigation.noteSaved)return null;
 const board=cargoState(S);
 const released=S.math.plan.executed.includes('F')&&S.incident.oldTokenRejected;
 let stage='START';
 if(board.done)stage=released?'RELEASED':'DONE';
 else if(board.rejected)stage='RETRY';
 else if(board.items.slice(9,15).every(v=>v===null))stage='FULL';
 else {
  if(board.items.some((v,i)=>v!==startingBoard.items[i])||board.angles.some((v,i)=>v!==startingBoard.angles[i]))stage='DRAFT';
 }
 const text=board.legacy?'По проверенным распоряжениям первоначальный адрес поставки 04 — Северный двор. '+
  (released?'Леви разрешил отправление в Северный двор.':'Груз остаётся у штаба до разрешения на выезд.'):warehouseRecaps[stage];
 return {id:'RETURN.C1.'+stage,text,chapter:1};
}
export function recapChapter(S){const id=S.chat.attachment;return id==='n17'&&S.completed.length<7?Math.min(8,S.completed.length+1):contexts[id]||Math.min(8,S.completed.length+1);}
export function markPortalVisit(S,D){
 if(D.archiveTheme&&S.started&&S.completed.length===5&&S.chat.attachment==='portal-workspace'&&
    !S.drafts.recap?.seen?.includes('6'))markRecapChapter(S,6);
}
export function returnRecap(S,D,{chapter=recapChapter(S)}={}){
 if(!S.started||chapter>S.completed.length+1||!(S.completed.includes(chapter)||(S.drafts.recap?.seen||'').includes(String(chapter))))return null;
 const i=S.investigation,q=i.supply,done=S.completed.includes(chapter),has=(k,f)=>hasRecapProof(S,k,f),v=id=>trusted(S,D,id),executed=S.math.plan.executed;
 let suffix='START';
 if(chapter===1){
  if(D.archiveTheme)return warehouseRecap(S);
  if(done)suffix=executed.includes('F')&&S.incident.oldTokenRejected?'RELEASED':'DONE';
   else if(has('pair')&&has('negative'))suffix='BOTH';else if(has('pair'))suffix='PAIR';else if(has('negative'))suffix='REJECTION';
  else if(has('path')||Object.values(q.negative).some(n=>Object.values(n.rows).some(r=>r.verified)))suffix='PARTIAL';
  else if(q.checked&&S.rootFingerprint===D.rootFingerprint)suffix='PACKAGE';
  else if(q.decision||Object.values(q.paths).some(paths=>paths.some(p=>p.length)))suffix='DRAFT';
 }
 if(chapter===2){
  if(done)suffix='DONE';else if(has('capture','time')&&has('capture','remainder'))suffix='BOTH';else if(has('capture','time'))suffix='TIME';else if(has('capture','remainder'))suffix='REMAINDER';else if(has('capture','clock'))suffix='CLOCK';
  else if(S.facts.includes('metadata-read')&&v('courtyard')&&v('route-sheet'))suffix='PASSPORT';else if(i.capture.time||i.posts.length)suffix='DRAFT';
 }
 if(chapter===3){
  if(done)suffix='DONE';else if(S.facts.includes('cipher-nine'))suffix='DECODED';else if(i.memories.includes(4))suffix='LEAF_SEEN';else if(i.memories.length||Number(S.drafts.cipher?.key||0)!==0)suffix='DRAFT';
 }
 if(chapter===4){
  if(done)suffix=executed.includes('D')?'RESTORED':'DONE';
  else if(D.archiveTheme&&comparisonStatus(S,D).checked)suffix=i.reportSource?'SELECTED':'MATCH';
  else if(!D.archiveTheme&&has('match'))suffix='MATCH';
  else if(S.facts.includes('comparison')&&v('report-a')&&v('report-b'))suffix='DIFF_SIG';else if(S.facts.includes('comparison'))suffix='DIFF';else if(v('report-a')&&v('report-b'))suffix='SIG';
 }
 if(chapter===5){
  if(done)suffix='DONE';else if(has('events')&&has('travel'))suffix='BOTH';else if(has('events'))suffix='EVENTS';else if(has('travel'))suffix='TRAVEL';else if(['audit-log','travel-sheet','access-policy'].every(v))suffix='SOURCES';
 }
 if(chapter===6){
  const linked=i.events.includes('C6.linked')&&v('backup')&&v('portal-requests');
  if(done)suffix=executed.includes('C')?'APPLIED':'DONE';else if(linked&&S.math.logic.counterexample&&S.math.logic.verified)suffix='FORMULA';else if(linked&&S.math.logic.counterexample)suffix='COUNTER';else if(linked&&has('legacy'))suffix='EXPERIMENT';else if(linked)suffix='LINK';else if(S.facts.includes('backup-open'))suffix='FILE';
 }
 if(chapter===7){
  if(executed.includes('F')&&S.incident.oldTokenRejected&&done)suffix='DONE';else if(executed.includes('E'))suffix='E';else if(executed.includes('D'))suffix='D';else if(executed.includes('B')&&executed.includes('C'))suffix='BC';else if(executed.includes('B'))suffix='B';else if(executed.includes('C'))suffix='C';else if(executed.includes('A'))suffix='A';else if(S.math.plan.verified)suffix='PLAN';
 }
 if(chapter===8){
  if(S.finaleConfirmed)suffix=has('returned')&&S.chat.attachment!=='paths-workspace'?'DONE':'LEFT';else if(has('paths'))suffix='PATHS';else if(has('note-signature')&&has('note-chain')&&has('note-audit'))suffix='VERIFIED';else if(has('note-signature')&&has('note-chain'))suffix='SOURCE';else if(has('note-audit'))suffix='AUDIT';else if(has('note-signature'))suffix='SIGNATURE';
 }
 const id='RETURN.C'+chapter+'.'+suffix;
 let text=D.archiveTheme?(EDITORIAL_RECAPS[id]??W(id)):W(id);
 if(D.archiveTheme&&id==='RETURN.C6.EXPERIMENT'&&!hasAttachableObservation(S,D))
  text+=' Повтори опыт с теми же условиями, чтобы приложить результат к делу.';
 return {id,text,chapter};
}
export function recapMarkup(S,D,options){const r=returnRecap(S,D,options);return r?'<section class="return-recap" data-text-id="'+r.id+'"><span class="message-author">Армин</span><p>'+e(r.text)+'</p>'+(D.archiveTheme?'':'<button data-action="close">Вернуться к материалам</button>')+'</section>':'';}
