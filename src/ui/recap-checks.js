import {NS} from '../content/night-shift-writing.js';
import {supplyFeedback} from './supply-copy.js';
import {captureFeedback,routeIssue} from './new-player-clarity.js';
import {evaluateCapture} from '../engine/capture.js';
import {SERVICES,ORDER_IDS,SUPPLY_NAMES} from '../content/supply.js';
import {rememberRecapProof} from '../engine/recap-proofs.js';
import {checkSupplyPositive,checkSupplyNegative,checkSupplyRow} from '../engine/supply.js';
import {captureReview} from '../engine/recap-proofs.js';
import {auditComparison,auditChanges,AUDIT_SOURCES,manifestMatch} from '../engine/investigation.js';
import {trusted} from '../engine/recap-proofs.js';
import {verifyDocument} from '../crypto/verify.js';
export function variantFeedback(S,D,flags){
 if(!S.facts.includes('metadata-read'))return {message:'Нажми „К снимку“, затем „Прочитать сведения снимка“.'};
 const result=evaluateCapture(S,D),specific=captureFeedback(result,S,D);
 if(specific||result.ok||!flags.includes('clock'))return specific;
 const posts=S.investigation.posts;
 const issue=posts.length<3&&routeIssue(posts);
 return {message:'Время снимка указано верно. '+(issue||result.message)};
}

// Optional checks evaluate only the player's current draft; they never select or submit it.
export function installRecapChecks({data:D,getState,capture,persist,feedback,verify}){
 document.addEventListener('click',event=>{
  const b=event.target.closest('[data-recap-check]');if(!b||b.disabled)return;
  event.preventDefault();event.stopImmediatePropagation();capture();const S=getState(),kind=b.dataset.recapCheck;
  let text='',ok=false,textId;
  if(kind==='pair'||kind==='negative'){
   const r=(kind==='pair'?checkSupplyPositive:checkSupplyNegative)(S,D);
   ok=r.ok;text=ok?(kind==='pair'?'Два приложенных пути пригодны и независимы.':'Полный отказ второму приказу обоснован.'):r.message;
   if(D.archiveTheme){
    if(!ok)text=supplyFeedback(r);
    const q=S.investigation.supply;
    if(ok&&kind==='pair')text=NS('NS.C1.FORM.PAIR_OK');
    if(kind==='negative'&&q.decision){
     const other=ORDER_IDS.find(id=>id!==q.decision),negative=q.negative[other];
     const missing=SERVICES.filter(service=>!checkSupplyRow(S,D,other,service).ok);
     if(ok)text='Вывод по второму приказу подтверждён.';
     else if(missing.length===3&&r.incomplete)text="Проверь вывод по каждой из трёх служб.";
     else if(missing.length&&missing.length<3&&r.incomplete)text=NS('NS.C1.FORM.PARTIAL',{services:missing.map(id=>SUPPLY_NAMES[id]).join(', ')});
     else if(!missing.length&&!negative.count)text=NS('NS.C1.FORM.COUNT_EMPTY');
     else if(!missing.length&&!negative.conclusion)text=NS('NS.C1.FORM.RESULT_EMPTY');
    }
   }
   rememberRecapProof(S,D,kind);
  }
  if(kind==='capture'){
   const f=captureReview(S,D);rememberRecapProof(S,D,'capture');ok=f.includes('time')&&f.includes('remainder');
   text=['Поправка часов: '+(f.includes('clock')?'подтвердилась.':'не подтверждена.'),'Длительность выбранного пути: '+(f.includes('time')?'подтвердилась.':'не подтверждена.'),'Контрольная отметка выбранного пути: '+(f.includes('remainder')?'совпала.':'не подтверждена.')].join('\n');
   if(D.archiveTheme){
    const result=variantFeedback(S,D,f);
    if(result){textId=result.id;text=result.message;}
   }
  }
  if(kind==='events'||kind==='travel'){
   const sources=AUDIT_SOURCES.every(id=>trusted(S,D,id));
   ok=sources&&(kind==='events'?S.investigation.session==='S-17'&&auditChanges(S,D):auditComparison(S,D).ok);
   rememberRecapProof(S,D,kind);text=!sources?'Сначала проверь источники на этом столе.':kind==='events'?(ok?'Оба выбранных изменения относятся к выбранному сеансу. Личность вошедшего не установлена.':'Выбранные изменения и сеанс пока не связаны.'):auditComparison(S,D).message;
  }
  if(kind==='match-a'||kind==='match-b'){
   const id=kind==='match-a'?'report-a':'report-b',sources=['archive-manifest','report-a','report-b'].every(id=>trusted(S,D,id));
   ok=sources&&manifestMatch(D,id);if(sources&&id==='report-a')rememberRecapProof(S,D,'match');
   text=!sources?'Сначала проверь подписи описи и обеих копий.':ok?'Отпечаток выбранной копии совпал с первоначальной описью.':'Отпечаток выбранной копии отличается от первоначальной описи.';
  }
  if(kind==='note-signature'){
   const r=verifyDocument(D.documents.n17,D.certificates,S.rootFingerprint);ok=r.valid;rememberRecapProof(S,D,kind);text=ok?'Математическая подпись записки верна. Полная цепочка и журнал проверяются отдельно.':r.reason;
  }
  if(kind==='note-chain'){
   const r=verify('n17');ok=r.trusted;rememberRecapProof(S,D,'note-signature');rememberRecapProof(S,D,kind);text=r.reason;
  }
  if(kind==='note-audit'){
   const r=verify('audit-log');ok=r.trusted&&JSON.parse(D.documents['audit-log'].payload).n17Changes.length===0;rememberRecapProof(S,D,kind);text=ok?'В этой проверенной выписке нет изменений N-17. Источник записки проверяется отдельно.':'Выписка об изменениях записки не подтверждена.';
  }
  persist();feedback(b.dataset.feedback||'recap-check-feedback',text,ok,textId);
 },true);
}
