import {supplyMap} from './supply-map.js';
import {NS} from '../content/night-shift-writing.js';
import {CL} from '../content/new-player-clarity-writing.js';
import {brief,paperText} from './night-shift-copy.js';
import {archiveTitle} from './archive-display.js';
import {supportsClarity} from './new-player-clarity.js';
import {RD} from '../content/redesign-writing.js';
import {storyDisplay} from '../content/story-display.js';
import {caseGuidanceMarkup} from './case-guidance.js';
import {e,fp,feedbackSlot} from './html.js';
import {ORDER_IDS,SERVICES,SUPPLY_NAMES,SUPPLY_REASONS} from '../content/supply.js';
import {allSupplyPaths,pathEdges,checkSupplyDocuments} from '../engine/supply.js';
import {orderLetter} from './materials.js';
import {hasRecapProof} from '../engine/recap-proofs.js';
import {T} from '../content/scenario-rework.js';
const label=id=>id==='relay-original'?'A':'B';
const options=(values,selected,empty='Выбрать')=>'<option value="">'+empty+'</option>'+values.map(([value,text])=>'<option value="'+e(value)+'" '+(value===selected?'selected':'')+'>'+e(text)+'</option>').join('');
const pathText=path=>path.map(id=>SUPPLY_NAMES[id]||id).join(' → ');
export function rootDraftText(S,value){
 if(!S.rootFingerprint)return '';
 const draft=(value||'').replace(/\s/g,'').toLowerCase();
 if(!draft)return 'Поле пусто. Для проверки документов действует отпечаток, который ты уже сверила.';
 return draft!==S.rootFingerprint?'В поле другой отпечаток. Для проверки документов пока действует тот, который ты уже сверила.':'';
}
export function updateRootDraft(S,value){
 const status=document.getElementById('root-draft-status');
 if(!status)return;
 status.textContent=rootDraftText(S,value);
 status.hidden=!status.textContent;
 const previous=document.querySelector('#root-step .verified-fingerprint');
 if(!previous)return;
 previous.hidden=status.hidden;
 previous.open=!status.hidden;
 if(status.hidden&&S.rootFingerprint){
  const success=document.getElementById('root-feedback');
  success.textContent=NS('NS.C1.ROOT.OK');
  success.classList.add('success');
  success.hidden=false;
 }
}
function rootStep(S,D){
 const mode=S.drafts.trust?.mode||'select',locked=S.completed.includes(1);
 const draft=D.archiveTheme?rootDraftText(S,mode==='manual'?S.drafts.trust?.manual:S.math.trust.root):'';
 const accepted=S.rootFingerprint&&!draft;
 return '<section class="root-step" id="root-step"><h3>'+e(D.archiveTheme?NS('NS.C1.ROOT.TITLE'):'Бумажное письмо')+'</h3>'+(D.archiveTheme&&!S.rootFingerprint?brief('NS.C1.ROOT','Армин',paperText('NS.C1.ROOT',D)):'')+'<div class="root-mode actions"><button data-root-mode="select" aria-pressed="'+(mode==='select')+'">Выбрать отпечаток</button><button data-root-mode="manual" aria-pressed="'+(mode==='manual')+'">Ввести вручную</button></div><fieldset class="root-options" '+(mode==='manual'?'hidden':'')+'><legend>Полные отпечатки</legend><div class="root-candidates">'+D.rootCandidates.map((r,n)=>'<label class="choice"><input type="radio" name="graph-root" value="'+r+'" '+(S.math.trust.root===r?'checked':'')+' '+(locked?'disabled':'')+'><span>Кандидат '+(n+1)+'<span class="fp">'+fp(r)+'</span></span></label>').join('')+'</div></fieldset><label class="field root-manual" '+(mode==='select'?'hidden':'')+'>Отпечаток целиком<input type="text" id="root-manual" maxlength="96" value="'+e(S.drafts.trust?.manual||'')+'" autocomplete="off" '+(locked?'readonly':'')+'></label><button class="primary" data-action="root-use" '+(locked?'disabled':'')+'>'+(D.archiveTheme?NS('NS.C1.ROOT.CHECK'):'Сверить с письмом')+'</button><p id="root-feedback" class="feedback '+(accepted&&D.archiveTheme?'success':'')+'" role="status" tabindex="-1" '+(accepted?'':'hidden')+'>'+(accepted?D.archiveTheme?e(NS('NS.C1.ROOT.OK')):'Отпечаток совпал':'')+'</p>'+(D.archiveTheme?'<p id="root-draft-status" class="draft-status" role="status" '+(draft?'':'hidden')+'>'+e(draft)+'</p>'+(S.rootFingerprint?'<details class="verified-fingerprint"'+(draft?' open':' hidden')+'><summary>Ранее сверенный отпечаток</summary><p class="fp">'+fp(S.rootFingerprint)+'</p></details>':''):'')+'</section>';
}
export function ordersWorkspace(S,D){
 const both=ORDER_IDS.every(id=>S.foundArtifacts.includes(id));
 if(D.archiveTheme&&both&&S.investigation.supply.view.rule){
  return '<section class="supply-workspace"><h2>Два приказа по поставке 04</h2>'+
   '<div class="order-comparison">'+ORDER_IDS.map(id=>orderLetter(id,S,D,()=>'',{comparison:true})).join('')+'</div>'+
   '<button class="primary" data-open="trust-graph">Вернуться к проверке приказов</button></section>';
 }
 if(D.archiveTheme){
  const opened=ORDER_IDS.filter(id=>S.foundArtifacts.includes(id));
  return `<section class="orders-desk"><h2>${e(NS('NS.C1.QUESTION'))}</h2>
   ${opened.length===1?'':brief(both?'NS.C1.ORDERS.INTRO':'NS.OPEN.NOTE_KEPT','Армин')}
   <div class="closed-orders">${ORDER_IDS.map(id=>`<button class="order-envelope" data-open="${id}">
    <span class="order-fold" aria-hidden="true"></span><b>Приказ ${label(id)} · ${e(JSON.parse(D.documents[id].payload).point)}</b>
    <span>${opened.includes(id)?'Перечитать':'Открыть'} приказ ${label(id)}</span></button>`).join('')}</div>
   ${both?'<button class="primary" data-open="trust-graph">Сравнить приказы</button>':''}
   <button data-open="HOLD-04">${e(RD('RD.HOLD.OPEN'))}</button></section>`;
 }
 return '<section class="orders-desk"><span class="document-label">Снабжение · поставка 04</span><h2>Приказы на одну поставку</h2>'+(D.archiveTheme&&!both?brief('NS.C1.ORDERS.INTRO','Армин'):'')+'<div class="closed-orders">'+ORDER_IDS.map(id=>'<button class="order-envelope" data-open="'+id+'" aria-label="Открыть приказ '+label(id)+'"><span class="order-fold" aria-hidden="true"></span><b>'+e(archiveTitle(id,D,'Приказ '+label(id)))+'</b><small>Армин Арлерт</small><span>'+(S.foundArtifacts.includes(id)?'Открыть снова':'Открыть документ')+'</span></button>').join('')+'</div><button data-open="HOLD-04"'+(D.archiveTheme?' data-text-id="RD.HOLD.OPEN"':'')+'>'+e(D.archiveTheme?RD('RD.HOLD.OPEN'):'Уведомление о задержке')+'</button>'+(both?'<button class="primary" data-open="trust-graph">Сравнить приказы</button>':D.archiveTheme?'':'<p class="small">Каждый приказ открывается отдельно.</p>')+'</section>';
}
export function supplyGraph(q,D){
 if(!q.selected||!q.view.service)return '';
 const records=allSupplyPaths(D.documents[q.selected].signer,D,D.rootFingerprint).filter(p=>p.firstService===q.view.service).flatMap(p=>p.edges);
 const unique=[...new Map(records.map(r=>[r.id,r])).values()];
 const positions={ROOT:[50,8],K:[20,31],L:[50,31],M:[80,31],X:[20,57],Y:[46,57],RELAY:[76,86],RESERVE:[34,86]};
 const nodes=new Set(['ROOT',q.view.service,D.documents[q.selected].signer,...unique.flatMap(r=>[r.from,r.to])]);
 return '<div class="supply-graph" role="group" aria-label="Связи выбранной службы"><svg viewBox="0 0 1000 420" preserveAspectRatio="none" aria-hidden="true"><defs><marker id="supply-direction" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8" fill="#877b62"/></marker></defs>'+unique.map(r=>{const a=positions[r.from],b=positions[r.to];return '<line x1="'+a[0]*10+'" y1="'+(a[1]*4.2+17)+'" x2="'+b[0]*10+'" y2="'+(b[1]*4.2-19)+'" marker-end="url(#supply-direction)"/>';}).join('')+'</svg>'+Object.entries(positions).filter(([id])=>nodes.has(id)).map(([id,[x,y]])=>'<span class="supply-key" style="left:'+x+'%;top:'+y+'%"><b>'+e(SUPPLY_NAMES[id])+'</b><small>'+id+'</small></span>').join('')+'</div>';
}
function certificate(r,q,records=[],locked=false,archive=false,nightShift=false){
 const related=[...new Map(records.filter(x=>x.id!==r.id&&(x.from===r.to||x.to===r.from)).map(x=>[x.id,x])).values()];
 const open=q.view.expanded.includes(r.id),rev=q.view.revocations.includes(r.id);
 const path=q.paths[q.selected]?.[q.activePath]||[];
 const added=nightShift&&path.some((id,n)=>id===r.from&&path[n+1]===r.to);
 const rights=r.rights.map(v=>v==='orders'?'приказы':'чтение').join(', ');
 const relatedNames=related.map(x=>SUPPLY_NAMES[x.from]+' → '+SUPPLY_NAMES[x.to]).join('; ');
 return '<article class="authority-card" data-authority="'+r.id+'"><button class="authority-title" data-supply-card="'+r.id+'" aria-expanded="'+open+'"><b>'+e(SUPPLY_NAMES[r.from])+' → '+e(SUPPLY_NAMES[r.to])+'</b><span>'+e(archive?RD('RD.TITLE.CERTIFICATE').replace('{recordId}',r.id):'Открыть запись')+'</span></button>'+(open?'<div class="authority-body"><dl><dt>Права</dt><dd>'+rights+'</dd><dt>Действует</dt><dd>'+r.validFrom+'–'+r.validUntil+(nightShift?'':'<small>Начало включительно, конец исключительно</small>')+'</dd>'+(!nightShift||relatedNames?'<dt>Связанные записи</dt><dd>'+e(relatedNames||'—')+'</dd>':'')+'</dl><details><summary>Сведения о записи</summary><p>'+r.id+' · '+r.from+' → '+r.to+'</p></details><div class="actions"><button data-supply-edge="'+r.id+'" '+(locked||added?'disabled':'')+'>'+(added?'В черновике':'Добавить шаг')+'</button><button data-supply-revocations="'+r.id+'">Записи об отзыве</button></div>'+(rev?'<p class="revocation-reading">'+(r.id==='e12'?'Запись r12 · сертификат e12. Действует с 08:20 в день расследования.':'В полном пакете нет записи об отзыве этого сертификата.')+'</p>':'')+'</div>':'')+'</article>';
}
function packageTable(S,D){
 const q=S.investigation.supply,locked=S.completed.includes(1),all=Object.values(D.supply.records).map(d=>JSON.parse(d.payload));
 const paths=q.selected?allSupplyPaths(D.documents[q.selected].signer,D,S.rootFingerprint):[];
 const included=new Set(paths.filter(p=>q.view.filter!=='service'||p.firstService===q.view.service).flatMap(p=>p.edges.map(r=>r.id)));
 const rows=all.filter(r=>q.view.filter==='all'||included.has(r.id));
 return '<section class="whole-authority"><div class="actions"><label class="field compact">Показывать<select id="supply-filter">'+options([['key','Выбранный ключ'],['service','Выбранная служба']],q.view.filter,'Все')+'</select></label></div><div class="table-wrap"><table><caption>'+e(D.archiveTheme?'Полный пакет полномочий на 08:30':'AUTH-04 · полный пакет на 08:30')+'</caption><thead><tr><th>Запись</th><th>Кто подтвердил → чей ключ</th><th>Права</th><th>Действует</th><th>Подпись</th><th>Действие</th></tr></thead><tbody>'+rows.map(r=>'<tr><td>'+r.id+'</td><td>'+e(SUPPLY_NAMES[r.from])+' → '+e(SUPPLY_NAMES[r.to])+'</td><td>'+r.rights.map(v=>v==='orders'?'приказы':'чтение').join(', ')+'</td><td>'+r.validFrom+'–'+r.validUntil+'</td><td>Верна</td><td><button data-supply-edge="'+r.id+'" '+(locked?'disabled':'')+'>Добавить шаг</button><button data-supply-revocations="'+r.id+'">Записи об отзыве</button>'+(q.view.revocations.includes(r.id)?'<p>'+(r.id==='e12'?'r12 · e12 · 08:20':'Нет записей об отзыве')+'</p>':'')+'</td></tr>').join('')+'</tbody></table></div></section>';
}
function hypothesis(S,D){
 const q=S.investigation.supply;if(!q.selected)return '';
 const p=q.paths[q.selected][q.activePath],saved=q.saved[q.selected];
 const canGuide=D.archiveTheme&&q.view.service&&q.view.tab==='branch'&&!S.completed.includes(1)&&
  !saved.some(path=>path.join('>')===p.join('>'));
 const guidance=!p.length?['CL.C1.CARD_ACTION',CL('CL.C1.CARD_ACTION')]:
  p.at(-1)!==D.documents[q.selected].signer?['NS.C1.BRANCH.CONTINUE',"Следующая стрелка должна начинаться там, где закончилась предыдущая. Открой карточку и нажми „Добавить шаг“."]:
  ['NS.C1.BRANCH.CHECK_FIRST',"Проверь этот путь. Сохрани гипотезу, если хочешь приложить её к выводу. Пригодится и путь, который не дал подтверждения."];
 const guide=canGuide?brief(guidance[0],'',guidance[1]):'';
 return '<section class="hypothesis-sheet" id="supply-draft"><h3>Черновик путей · приказ '+label(q.selected)+'</h3>'+guide+(S.investigation.events.includes('C1.rejected')?'<p class="small"><s>Имя знакомое — принять</s></p>':'')+'<div class="supply-path-tabs">'+q.paths[q.selected].map((p,n)=>'<button data-supply-slot="'+n+'" aria-pressed="'+(n===q.activePath)+'">Гипотеза '+(n+1)+'<small>'+e(p.join(' → ')||'Пока пусто')+'</small></button>').join('')+'<button data-action="supply-add-path" '+(q.paths[q.selected].length>=12?'disabled':'')+'>Ещё гипотеза</button></div><output class="path-draft" aria-live="polite">'+e((D.archiveTheme?pathText(p):p.join(' → '))||(D.archiveTheme?NS('NS.C1.PATH.EMPTY'):'Выбери записи для своей цепочки'))+'</output><div class="actions path-actions"><button data-action="supply-path-undo" '+(D.archiveTheme&&!p.length?'disabled':'')+'>Убрать последний шаг</button><button data-action="supply-path-clear" '+(D.archiveTheme&&!p.length?'disabled':'')+'>Очистить этот путь</button><button data-action="supply-path-check">Проверить этот путь</button><button data-action="supply-save-path">Сохранить гипотезу</button></div>'+feedbackSlot('path-feedback')+(saved.length?'<p>Сохранённые гипотезы</p><ol class="saved-paths">'+saved.map((p,n)=>'<li><button data-supply-load="'+n+'">'+e(pathText(p))+'</button></li>').join('')+'</ol><button data-action="supply-conclusion">Составить вывод</button>':'')+'</section>';
}
function conclusionProgress(S){
 const q=S.investigation.supply;
 const positive=q.decision?q.positive[q.decision].filter(path=>path.length).length:0;
 const negative=q.decision?q.negative[ORDER_IDS.find(id=>id!==q.decision)]:null;
 const checked=negative?Object.values(negative.rows).filter(row=>row.verified).length:0;
 const pairChecked=hasRecapProof(S,'pair');
 const otherChecked=hasRecapProof(S,'negative');
 const details=[];
 if(!q.decision)details.push(NS('NS.C1.FORM.NO_ORDER'));
 else{
  details.push(NS('NS.C1.FORM.PAIR',{order:label(q.decision),attached:positive}));
  if(pairChecked)details.push(NS('NS.C1.FORM.PAIR_OK'));
  else if(positive===2)details.push(NS('NS.C1.FORM.PAIR_PENDING'));
  if(negative.open)details.push(NS('NS.C1.FORM.ROWS',{verified:checked}));
  if(S.completed.includes(1))details.push("Вывод по обоим приказам передан Армину.");
  else if(pairChecked&&otherChecked&&checked===3)details.push(NS('NS.C1.CONCLUSION.READY'));
 }
 return '<h3>Что приложено</h3><ul>'+details.map(line=>'<li>'+e(line)+'</li>').join('')+'</ul>';
}
export function refreshSupplyConclusion(S){
 const panel=document.querySelector('[data-supply-proof-status]');
 if(!panel)return;
 const html=conclusionProgress(S);if(panel.innerHTML!==html)panel.innerHTML=html;
}
function conclusion(S,D){
 const q=S.investigation.supply,decision=q.decision,other=ORDER_IDS.find(id=>id!==decision),negative=decision?q.negative[other]:null;
 let html='<section class="order-decision" id="supply-conclusion" tabindex="-1"><h3>Вывод о двух приказах</h3>'+(D.archiveTheme&&!S.completed.includes(1)?brief('NS.C1.CONCLUSION'):'')+(D.archiveTheme?'<div class="conclusion-layout"><div class="conclusion-form">':'')+'<fieldset class="conclusion-fields" '+(S.completed.includes(1)?'disabled':'')+'><label class="field">Приказ для поставки<select id="supply-choice">'+options(ORDER_IDS.map(id=>[id,'Приказ '+label(id)]),decision)+'</select></label><div id="positive-proof" tabindex="-1">';
 if(decision)html+=q.positive[decision].map((p,n)=>'<label class="field">Подтверждение '+(n+1)+'<select data-positive-slot="'+n+'">'+options(q.saved[decision].map((p,k)=>[String(k),pathText(p)]),String(q.saved[decision].findIndex(v=>v.join('>')===p.join('>'))),'Приложить сохранённый путь')+'</select></label>').join('');
 html+='</div>'+(decision?'<button data-recap-check="pair" data-feedback="investigation-feedback">Проверить приложенную пару</button>':'');
 if(negative){
  html+='<button data-action="supply-negative-open">Исследовать второй приказ</button>';
  if(negative.open)html+='<section class="negative-proof"><h3>Проверка второго приказа · '+label(other)+'</h3>'+SERVICES.map(service=>{
   const row=negative.rows[service],saved=q.saved[other],edges=[...new Map(row.paths.flatMap(p=>pathEdges(p,D)).map(r=>[r.id,r])).values()],nodes=[...new Set(row.paths.flat())];
   let fields='<fieldset><legend>Какие пути проходят через эту службу сразу после штаба?</legend>'+saved.map((p,n)=>'<label class="choice"><input type="checkbox" data-negative-path="'+service+':'+n+'" '+(row.paths.some(v=>v.join('>')===p.join('>'))?'checked':'')+'>'+e(pathText(p))+'</label>').join('')+(saved.length||D.archiveTheme?'':'<p>Сначала сохрани свои пути к этому приказу.</p>')+'</fieldset><label class="field">Вывод по службе<select data-negative-reason="'+service+'">'+options(Object.entries(SUPPLY_REASONS),row.reason)+'</select></label>';
   if(row.reason==='SHARED_FIRST')fields+='<label class="field">Общая первая служба<select data-negative-first="'+service+'">'+options(nodes.map(id=>[id,SUPPLY_NAMES[id]||id]),row.first)+'</select></label>';
   if(['NO_ORDER_RIGHT','EXPIRED','REVOKED','BAD_SIGNATURE'].includes(row.reason))fields+='<label class="field">На какой записи основан вывод?<select data-negative-basis="'+service+'">'+options(edges.map(r=>[r.id,r.id+' · '+SUPPLY_NAMES[r.from]+' → '+SUPPLY_NAMES[r.to]]),row.basis)+'</select></label>';
   const openedRevocation=q.view.revocations.includes('e12');
   const needsRevocation=row.reason==='REVOKED';
   const closedRevocation=needsRevocation&&(!openedRevocation||row.basis&&!q.view.revocations.includes(row.basis));
   if(needsRevocation)fields+='<label class="field">Приложить запись отзыва<select data-negative-revocation="'+service+'">'+
     options(openedRevocation?[['r12','r12 · 08:20 · e12']]:[],row.revocation)+'</select></label>'+
     (D.archiveTheme?'':'<small>Выбираются записи, которые ты открывала в материалах.</small>');
   if(D.archiveTheme&&!row.verified){
    let missing='';
    if(!row.paths.length&&row.reason!=='NO_PATH')missing=saved.length?'NS.C1.FORM.NO_PATH_PICKED':'NS.C1.FORM.NO_SAVED';
    else if(!row.reason)missing='NS.C1.FORM.NO_REASON';
    else if(['NO_ORDER_RIGHT','EXPIRED','REVOKED','BAD_SIGNATURE'].includes(row.reason)&&!row.basis)missing='NS.C1.FORM.NO_BASIS';
    else if(closedRevocation)missing='NS.C1.FORM.REVOCATION_CLOSED';
    else if(needsRevocation&&!row.revocation)missing='NS.C1.FORM.REVOCATION_PICK';
    else if(row.reason==='SHARED_FIRST'&&row.paths.length<2)missing='NS.C1.FORM.TWO_PATHS';
    else if(row.reason==='SHARED_FIRST'&&!row.first)missing='NS.C1.FORM.FIRST_SERVICE';
    if(missing)fields+='<p class="field-notice" data-text-id="'+missing+'">'+e(NS(missing,{other:label(other),serviceGenitive:{K:'канцелярии',L:'снабжения',M:'дежурной службы'}[service]}))+'</p>';
    if(missing==='NS.C1.FORM.REVOCATION_CLOSED'||missing==='NS.C1.FORM.NO_SAVED'){
     const link=supportsClarity(D)?' data-supply-order="'+other+'" data-supply-branch="'+service+'"':'';
     fields+='<button data-supply-view="branch"'+link+'>К записям служб</button>';
    }
   }
   return '<article class="negative-service" id="negative-'+service+'" tabindex="-1"><h4>'+SUPPLY_NAMES[service]+'</h4>'+fields+'<button data-negative-check="'+service+'">Проверить эту строку</button><p class="feedback '+(row.verified?'success':'')+'" id="negative-feedback-'+service+'" tabindex="-1" role="status" '+(row.verified?'':'hidden')+'>'+(row.verified?(D.archiveTheme?e(NS('NS.C1.FORM.ROW_OK',{service:SUPPLY_NAMES[service]})):'Вывод по службе подтверждён'):'')+'</p></article>';
  }).join('')+'<label class="field">Сколько независимых служб подтвердили приказ?<input id="negative-count" type="number" min="0" max="3" step="1" value="'+e(negative.count)+'"></label><label class="field">Итог по второму приказу<select id="negative-conclusion">'+options([['sufficient','Подтверждений достаточно'],['insufficient','Независимых подтверждений недостаточно']],negative.conclusion)+'</select></label></section>';
 }
 return html+(negative?.open?'<button data-recap-check="negative" data-feedback="investigation-feedback">'+(D.archiveTheme?NS('NS.C1.CONCLUSION.CHECK'):'Проверить полный отказ')+'</button>':'')+'</fieldset><button class="primary" data-action="supply-finish" '+(S.completed.includes(1)?'disabled':'')+'>Передать вывод Армину</button>'+feedbackSlot('investigation-feedback')+(D.archiveTheme?'</div><aside class="supply-proof-status" data-supply-proof-status aria-live="polite">'+conclusionProgress(S)+'</aside></div>':'')+'</section>';
}
export function trustDesk(S,D,options={}){
 const q=S.investigation.supply,both=ORDER_IDS.every(id=>S.foundArtifacts.includes(id));
 if(!both)return ordersWorkspace(S,D);
 const nav=D.archiveTheme?(q.view.rule?'<nav class="actions supply-navigation" aria-label="Материалы исследования"><button data-open="orders-workspace">К приказам</button>'+(q.checked?'<button data-supply-view="branch">К записям служб</button>':'')+'</nav>':''):'<nav class="actions supply-navigation" aria-label="Материалы исследования"><button data-open="orders-workspace">К приказам</button>'+(q.view.rule?'<button data-supply-view="rule">К правилу</button>':'')+(q.checked?'<button data-supply-view="branch">К записям служб</button><button data-supply-view="all">Все записи пакета</button>'+(D.archiveTheme&&q.view.conclusion?'<button data-supply-view="conclusion">К выводу</button>':''):'')+'</nav>';
 const heading=D.archiveTheme?'<header class="material-heading"><h2>'+ (S.completed.includes(1)?'Проверка двух приказов':e(NS('NS.C1.QUESTION')))+'</h2></header>':
  '<header class="material-heading"><div><h2>Какой приказ был допустим на 08:30?</h2><p>Проверяем сохранённые полномочия, а не текущее время</p></div></header>'+caseGuidanceMarkup(S,D,'trust-graph');
 if(!q.view.rule&&D.archiveTheme)return '<section class="supply-workspace" data-supply-stage="2"><div class="comparison-bar">'+heading+nav+'</div>'+
  brief('NS.C1.COMPARE','Армин')+
  '<div class="actions"><button class="primary" data-action="supply-open-rule" data-text-id="NS.C1.RULE.OPEN">'+e(NS('NS.C1.RULE.OPEN'))+'</button><button type="button" data-orders-help>Подсказка</button></div><p data-orders-tip role="status" hidden></p>'+
  '<div class="order-comparison">'+ORDER_IDS.map(id=>orderLetter(id,S,D,()=>'',{comparison:true})).join('')+'</div></section>';
 if(!q.view.rule)return '<section class="supply-workspace" data-supply-stage="2">'+heading+nav+'<div class="order-comparison">'+ORDER_IDS.map(id=>{const p=JSON.parse(D.documents[id].payload);return '<article><h3>Приказ '+label(id)+'</h3><dl><dt>Пункт</dt><dd>'+p.point+'</dd><dt>Канал</dt><dd>'+p.contact+'</dd><dt>Срок</dt><dd>9 утра</dd><dt>Ответственный</dt><dd>'+p.displayName+'</dd><dt>Выпущен</dt><dd>'+e(storyDisplay(p.issuedAt))+'</dd><dt>Ключ службы</dt><dd>'+D.documents[id].signer+'</dd></dl></article>';}).join('')+'</div><p class="armin-reading">Армин: '+e(T('C1.compare'))+'</p><button class="primary" data-action="supply-open-rule">Открыть правило</button></section>';
 const nightRule='<div class="supply-rule-desk"><div class="supply-root-pane">'+rootStep(S,D)+
  '<button class="primary" data-action="supply-check-documents" '+(!S.rootFingerprint?'disabled':'')+'>'+e(NS('NS.C1.PACKAGE.CHECK'))+'</button>'+
  feedbackSlot('supply-doc-feedback')+'</div><section class="supply-reading"><h3>Что нужно подтвердить</h3>'+
  brief('NS.C1.RULE')+'<div class="authority-folder"><b>'+e(archiveTitle('AUTH-04',D))+'</b>'+
  (q.checked?'':brief('NS.C1.AUTH.WHY','Армин'))+'<div class="actions"><button data-open="AUTH-04">Открыть ведомость</button>'+
  '<button data-open="supply-policy">Подписанное правило</button></div></div></section></div>';
 const rule=D.archiveTheme?nightRule:'<div class="supply-rule-desk"><div class="supply-root-pane">'+rootStep(S,D)+'<button class="primary" data-action="supply-check-documents" '+(!S.rootFingerprint?'disabled':'')+'>Проверить документы</button>'+feedbackSlot('supply-doc-feedback')+'</div><section class="supply-reading"><h3>'+e(archiveTitle('supply-policy',D,'Правило допуска поставок'))+'</h3><p>'+e(T('C1.intro'))+'</p><p>'+e(T('C1.independence'))+'</p><details><summary>Подписанное правило</summary><p>'+e(T('C1.policy'))+'</p></details><p>Стрелка — кто подтвердил чей ключ, не маршрут груза.</p><div class="authority-folder"><b>'+e(D.archiveTheme?RD('RD.TITLE.AUTH'):'AUTH-04 · полномочия на 08:30')+'</b><p>'+(D.archiveTheme?'Ведомость перечисляет записи, которые действовали или уже были отозваны к 08:30. Сначала проверим подпись ведомости.':'Полный состав сертификатов и отзывов · ROOT')+'</p>'+(D.archiveTheme?'<button data-open="AUTH-04" data-text-id="RD.AUTH.OPEN">'+e(RD('RD.AUTH.OPEN'))+'</button>':'')+'</div></section></div>';
 if(!q.checked||q.view.tab==='rule')return '<section class="supply-workspace" data-supply-stage="3">'+heading+nav+rule+'</section>';
 if(D.archiveTheme)return supplyMap(S,D,options);
 const summary=D.archiveTheme?'<section class="authority-summary">'+brief('NS.C1.AUTH.CHECKED')+'</section>':'<details class="authority-summary"><summary>Подписи и состав пакета проверены</summary><div><p>'+e(D.archiveTheme?RD('RD.AUTH.CHECKED'):checkSupplyDocuments(D,S.rootFingerprint).message)+'</p><details><summary>Открыть выписку проверок</summary><ul>'+['Приказ A','Приказ B','Правило допуска','AUTH-04',...Object.keys(D.supply.records),'r12'].map(id=>'<li>'+id+' · подпись верна</li>').join('')+'</ul></details></div></details>';
 let body='';
 if(q.view.tab==='conclusion')return '<section class="supply-workspace" data-supply-stage="7">'+heading+nav+conclusion(S,D)+'</section>';
 if(q.view.tab==='all')body=packageTable(S,D);
 else{
  body=(D.archiveTheme&&!q.selected?brief('NS.C1.BRANCH.START','Армин'):'')+'<label class="field compact">Приказ для исследования<select id="path-message">'+options(ORDER_IDS.map(id=>[id,'Приказ '+label(id)]),q.selected)+'</select></label>';
  if(q.selected){
   body+='<p class="supply-root-label">ROOT · штаб</p><div class="service-branches">'+SERVICES.map(id=>'<button data-supply-service="'+id+'" aria-expanded="'+(q.view.service===id)+'">'+SUPPLY_NAMES[id]+'<small>Внутри — записи этой службы</small></button>').join('')+'</div>';
   if(q.view.service){
    const records=allSupplyPaths(D.documents[q.selected].signer,D,S.rootFingerprint).filter(p=>p.firstService===q.view.service).flatMap(p=>p.edges),ids=new Set(records.map(r=>r.id));
    body+=supplyGraph(q,D)+(D.archiveTheme?brief('NS.C1.CERT.TIME'):'')+'<section class="authority-cards">'+Object.values(D.supply.records).map(d=>JSON.parse(d.payload)).filter(r=>ids.has(r.id)).map(r=>certificate(r,q,records,S.completed.includes(1),D.archiveTheme,D.archiveTheme)).join('')+'</section>';
   }
  }
 }
 return '<section class="supply-workspace" data-supply-stage="'+(q.view.service?'6':q.selected?'5':'4')+'">'+heading+nav+(D.archiveTheme?summary+'<div class="supply-investigation"><div class="supply-evidence">'+body+'</div>'+hypothesis(S,D)+'</div>':body+summary+hypothesis(S,D))+'</section>';
}
