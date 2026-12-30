import {saveOpeningNote,leaveOpeningNote} from './opening-note.js';
import {actionText} from './action-labels.js';
import {supplyMapClick,installSupplyKeys} from './supply-map.js';
import {paperText} from './night-shift-copy.js';
import {SUPPLY_NAMES} from '../content/supply.js';
import {NS} from '../content/night-shift-writing.js';
import {archiveTitle} from './archive-display.js';
import {rememberRecapProof} from '../engine/recap-proofs.js';
import {helpDraftMarkup} from './case-guidance.js';
import {discover,recordCheck,addFact} from '../engine/state.js';
import {supplyFeedback} from './supply-copy.js';
import {checkSupplyDocuments,inspectSupplyPath,checkSupplyRow,evaluateSupply,pathKey} from '../engine/supply.js';
import {ORDER_IDS} from '../content/supply.js';
import {captureSources} from '../engine/capture.js';
import {helpMenu,helpRule,hintLines,selectedStep,helpSelectionMarkup} from './help.js';
import {T} from '../content/scenario-rework.js';
import {e,focusSection} from './html.js';
export function installRemarks(ctx){
 installSupplyKeys(ctx);
 document.addEventListener('keydown',ev=>{
  if(ev.repeat&&(ev.key==='Enter'||ev.key===' ')&&ev.target.closest?.('[data-note-controls]'))ev.preventDefault();
 },true);
 const {data:D,getState,capture,persist,render,open,submit,feedback,showDialog,motion}=ctx;
 const event=id=>{const S=getState();if(!S.investigation.events.includes(id))S.investigation.events.push(id);persist();};
 function selectSupplyOrder(S,order,service=''){
  const q=S.investigation.supply;
  if(q.selected!==order)q.activePath=0;
  q.selected=order;q.view.service=service;
  S.math.trust.message=order;S.math.trust.path=[...q.paths[order][q.activePath]];
 }
 function help(ch,mode){
  const S=getState();if(ch!==Math.min(8,S.completed.length+1))return;
  if(mode==='menu'){showDialog('Армин, разберём вместе?',helpMenu(ch));return;}
  if(mode==='rule'){showDialog('Объясним правило',helpRule(ch));return;}
  const lines=hintLines(ch,S);
  if(mode==='direction'){S.hints[ch]=Math.max(S.hints[ch],1);persist();showDialog('Подсказка Армина','<div class="help-conversation"><p class="message-author">Армин</p><p>'+actionText(lines[0])+'</p><button data-action="close">Вернуться к делу</button></div>');return;}
  if(mode==='step'){S.hints[ch]=Math.max(S.hints[ch],2);persist();showDialog('Проверим один шаг','<div class="help-conversation"><p class="message-author">Армин</p><p>'+actionText(lines[1])+'</p><p>Посмотрим только на выбранный шаг. Остальной вывод останется за тобой</p>'+helpDraftMarkup(ch,S,D)+helpSelectionMarkup(ch,S,D)+'<div class="actions"><button data-help-confirm="'+ch+'">Проверить только этот шаг</button><button data-action="close">Попробую сама</button></div></div>');return;}
  const result=selectedStep(ch,S,D);
  // This number records the kind of help seen. It is never a consumable limit.
  if(!result.missing)S.hints[ch]=3;persist();
  showDialog(result.title||'Твой выбранный шаг','<div class="help-conversation">'+helpDraftMarkup(ch,S,D)+'<p class="message-author">Армин</p><p class="selected-step">'+actionText(result.text)+'</p>'+(result.timeline?'<button data-open="timeline">Вспомнить передачу силы</button><p class="small">Открыть хронологию; текущий выбор сохранится</p>':'')+(result.notes?'<button data-action="help-hange-notes">Открыть пометки</button>':'')+'<p>Теперь можно вернуться к твоему черновику</p><div class="actions"><button data-help-mode="'+ch+':step">Выбрать фрагмент для разбора</button><button data-help-mode="'+ch+':confirmed">Повторить по текущему черновику</button><button data-action="close">Вернуться к делу</button></div></div>');
 }
 document.addEventListener('click',ev=>{
  const b=ev.target.closest('button');if(!b||b.disabled)return;
  const S=getState(),i=S.investigation,q=i.supply,a=b.dataset.action,locked=S.completed.includes(1);
  const take=()=>{ev.preventDefault();ev.stopImmediatePropagation();capture();motion.cancel();};
  if(b.hasAttribute('data-orders-help')){
   take();
   const tip=document.querySelector('[data-orders-tip]');
   const hints=['Что изменилось для снабженцев?','Посмотри, при каком условии новое распоряжение отменяет прежнее.','Перечитай последнюю фразу приказа B. Когда он отменяет прежний?'];
   const i=Number(tip.dataset.level||0);
   tip.hidden=i===3;tip.textContent=tip.hidden?'':'Армин · '+hints[i];
   tip.dataset.level=String((i+1)%4);
   b.textContent=['Ещё подсказка','Ещё подсказка','К делу','Подсказка'][i];return;
  }
  if(b.dataset.helpMenu){take();help(Number(b.dataset.helpMenu),'menu');return;}
  if(b.dataset.helpMode){take();const [ch,mode]=b.dataset.helpMode.split(':');help(Number(ch),mode);return;}
  if(b.dataset.helpConfirm){take();help(Number(b.dataset.helpConfirm),'confirmed');return;}
  if(a==='help-hange-notes'){take();showDialog('Пометки Ханджи','<p>Атакующий, Прародитель, Колоссальный, Бронированный, Женская особь, Звероподобный, Челюстной, Перевозчик, Молотоборец.</p><button data-action="close">Вернуться к делу</button>');return;}
  if(b.dataset.rootMode){
   take();
   const mode=b.dataset.rootMode,prior=S.drafts.trust;
   S.drafts.trust={...prior,mode};
   if(D.archiveTheme&&mode==='manual'&&prior?.mode!=='manual'&&S.rootFingerprint&&!prior?.manual)
    S.drafts.trust.manual=S.rootFingerprint;
   render(false);return;
  }
  if(q.checked&&b.closest('.sm')&&(b.dataset.sm||b.dataset.open)){supplyMapClick(ctx,b,ev);return;}
  if(b.dataset.supplyView){
   take();q.view.tab=b.dataset.supplyView;
   const {supplyOrder,supplyBranch}=b.dataset;
   if(supplyOrder)selectSupplyOrder(S,supplyOrder,supplyBranch);
   render(false);
   if(supplyBranch)document.querySelector('[data-supply-service="'+supplyBranch+'"]')?.focus();
   return;
  }
  if(b.dataset.supplyService){take();q.view.service=q.view.service===b.dataset.supplyService?'':b.dataset.supplyService;render(false,'folder-open');return;}
  if(b.dataset.supplyCard){take();const id=b.dataset.supplyCard;q.view.expanded=q.view.expanded.includes(id)?q.view.expanded.filter(v=>v!==id):[...q.view.expanded,id];render(false,'folder-open');return;}
  if(b.dataset.supplyRevocations){take();q.view.revocations=[...new Set([...q.view.revocations,b.dataset.supplyRevocations])];render(false);return;}
  if(b.dataset.supplyNode||b.dataset.supplyEdge||b.dataset.supplySlot!==undefined||b.dataset.supplyLoad!==undefined){
   take();if(!q.selected)return;
   if(b.dataset.supplySlot!==undefined){q.activePath=Number(b.dataset.supplySlot);render(false);return;}
   if(locked)return;
   if(b.dataset.supplyLoad!==undefined){q.paths[q.selected][q.activePath]=[...q.saved[q.selected][Number(b.dataset.supplyLoad)]];S.math.trust.path=[...q.paths[q.selected][q.activePath]];render(false);return;}
   const p=q.paths[q.selected][q.activePath];
   if(p.length>=10){feedback('path-feedback','Путь уже содержит десять ключей. Убери лишние шаги.');return;}
   if(b.dataset.supplyNode)p.push(b.dataset.supplyNode);
   else {const edge=JSON.parse(D.supply.records[b.dataset.supplyEdge].payload);if(!p.length)p.push(edge.from,edge.to);else if(p.at(-1)===edge.from)p.push(edge.to);else{feedback('path-feedback','В пакете нет записи для перехода '+p.at(-1)+' → '+edge.to);return;}}
   S.math.trust.path=[...p];render(false,'supply-path');return;
  }
  if(b.dataset.negativeCheck){take();if(!q.decision)return;const other=ORDER_IDS.find(id=>id!==q.decision),service=b.dataset.negativeCheck,r=checkSupplyRow(S,D,other,service);q.negative[other].rows[service].verified=r.ok;
   const msg=D.archiveTheme?(r.ok?NS('NS.C1.FORM.ROW_OK',{service:SUPPLY_NAMES[service]}):
     supplyFeedback(r)):r.message;
   feedback('negative-feedback-'+service,msg+(!D.archiveTheme&&r.armin?'\nАрмин: '+r.armin:''),r.ok);persist();return;}
  if(b.dataset.mapHypothesis!==undefined){take();if(!S.completed.includes(2)){i.posts=[...i.capture.hypotheses[Number(b.dataset.mapHypothesis)]];render(false,'map-pick');}return;}
  const actions=['opening-answer','opening-case','opening-independence','save-note','note-continue','root-use','supply-open-rule','supply-check-documents','supply-path-undo','supply-path-clear','supply-add-path','supply-path-check','supply-save-path','supply-conclusion','supply-negative-open','supply-finish','metadata','map-save-hypothesis'];
  if(!actions.includes(a))return;take();
  if(a==='opening-answer'){
   const night=b.closest('.scene-night-shift');
   event('C1.greeting-answer');render(false,'story');
   if(night)document.getElementById('night-envelope')?.focus({preventScroll:true});
   return;
  }
  if(a==='opening-case'){
   if(b.id==='night-envelope'){
    if(!i.events.includes('C1.greeting-answer'))return;
    b.focus({preventScroll:true});
    event('C1.case-open');open('n17');
   }else{event('C1.case-open');render(false,'folder-open');}
   return;
  }
  if(a==='opening-independence'||a==='supply-open-rule'){q.view.rule=true;event('C1.independence-asked');render(false,'story');
   if(D.archiveTheme)document.getElementById('root-step')?.closest('.attachment-body')?.scrollTo(0,0);
   return;}
  if(a==='save-note'){
   if(!D.archiveTheme){i.noteSaved=true;event('C1.note-read');open('desk');return;}
   if(b.isConnected&&b.closest('[data-note-controls]'))saveOpeningNote(S,persist);
   return;
  }
  if(a==='note-continue'){
   if(ev.detail>1||!b.isConnected||!leaveOpeningNote(S))return;
   open('desk');
   persist(true);
   document.querySelector('#main .nw-papers [data-open="orders-workspace"]')?.focus({preventScroll:true});
   return;
  }
  if(a==='root-use'){
   if(locked)return;const mode=S.drafts.trust?.mode||'select',root=mode==='manual'?(S.drafts.trust?.manual||'').replace(/\s/g,'').toLowerCase():S.math.trust.root;
   if(D.archiveTheme&&mode==='manual'&&root&&root.length<D.rootFingerprint.length){
    feedback('root-feedback','Отпечаток введён не целиком. Проверь, все ли группы ты перенесла.');return;
   }
   if(root!==D.rootFingerprint){feedback('root-feedback',D.archiveTheme?paperText(root?'NS.C1.ROOT.WRONG':'NS.C1.ROOT.EMPTY',D):'Отпечаток не совпал с письмом этого комплекта');return;}
   S.math.trust.root=root;S.rootFingerprint=root;render(false,'root-chosen');feedback('root-feedback',D.archiveTheme?NS('NS.C1.ROOT.OK'):'Отпечаток совпал',true);return;
  }
  if(a==='supply-check-documents'){
   const r=checkSupplyDocuments(D,S.rootFingerprint);
   if(r.ok){for(const id of [...ORDER_IDS,'supply-policy','AUTH-04','r12'])recordCheck(S,id,D);q.checked=true;q.view.tab='branch';}
   render(false,'verification-done');
   if(D.archiveTheme){
    if(r.ok){document.getElementById('path-message')?.focus();return;}
    const missing=r.message.startsWith('Пакет полномочий неполон');
    const badTitle=r.message.startsWith('Подпись не подтвердилась: ')?r.message.slice('Подпись не подтвердилась: '.length):'';
    const doc=badTitle&&[...Object.values(D.documents),...Object.values(D.supply.records)].find(item=>item.title===badTitle);
    feedback('supply-doc-feedback',missing?NS('NS.C1.AUTH.MISSING'):
     doc?NS('NS.C1.AUTH.BAD_SIGNATURE',{title:archiveTitle(doc.id,D,doc.title)}):r.message);
   }else feedback(r.ok?'path-feedback':'supply-doc-feedback',r.ok?'Выбери приказ для исследования':r.message,r.ok);
   return;
  }
  if(a==='supply-conclusion'){q.view.conclusion=true;q.view.tab='conclusion';render(false);focusSection('#supply-conclusion');return;}
  if(a==='supply-negative-open'){if(q.decision){q.negative[ORDER_IDS.find(id=>id!==q.decision)].open=true;render(false);}return;}
  if(a==='supply-path-undo'||a==='supply-path-clear'){if(!locked&&q.selected){const p=q.paths[q.selected][q.activePath];q.paths[q.selected][q.activePath]=a==='supply-path-clear'?[]:p.slice(0,-1);S.math.trust.path=[...q.paths[q.selected][q.activePath]];render(false,'supply-path');}return;}
  if(a==='supply-add-path'){if(!locked&&q.selected&&q.paths[q.selected].length<12){q.paths[q.selected].push([]);q.activePath=q.paths[q.selected].length-1;render(false);}return;}
  if(a==='supply-save-path'){
   if(locked||!q.selected)return;const p=q.paths[q.selected][q.activePath];
   if(p[0]!=='ROOT'||p.at(-1)!==D.documents[q.selected].signer){feedback('path-feedback','Начни путь в штабе (ROOT) и доведи его до отправителя выбранного приказа.');return;}
   if(!q.saved[q.selected].some(v=>pathKey(v)===pathKey(p))&&q.saved[q.selected].length<12)q.saved[q.selected].push([...p]);
   render(false,'folder-open');feedback('path-feedback',D.archiveTheme?NS('NS.C1.PATH.SAVED',{order:q.selected==='relay-original'?'A':'B'}):'Гипотеза сохранена',true);return;
  }
  if(a==='supply-path-check'){
   if(!q.checked||!q.selected){feedback('path-feedback','Сначала проверь состав пакета и подписи приложенных документов');return;}
   const p=q.paths[q.selected][q.activePath],r=inspectSupplyPath(p,D.documents[q.selected].signer,D,S.rootFingerprint);
   rememberRecapProof(S,D,'path');feedback('path-feedback',D.archiveTheme&&(r.ok||r.incomplete)?NS(r.ok?'NS.C1.PATH.OK':'NS.C1.PATH.INCOMPLETE'):r.message,r.ok);if(!r.ok&&!r.incomplete)ctx.sceneEvent('C1.rejected');motion.play(document.getElementById('path-feedback'),[{opacity:.4},{opacity:1}],180,'selected-path-result');persist();return;
  }
  if(a==='supply-finish'){
   const r=evaluateSupply(S,D);if(!r.ok){
    q.view.conclusion=true;q.view.tab='conclusion';if(q.decision)q.negative[ORDER_IDS.find(id=>id!==q.decision)].open=true;render(false);
    feedback('investigation-feedback',(D.archiveTheme?supplyFeedback(r):r.message)+(!D.archiveTheme&&r.armin?'\nАрмин: '+r.armin:''));focusSection('#'+(r.field||'investigation-feedback'));persist();return;
   }
   submit(1,{root:S.rootFingerprint,message:q.decision},{stay:true,action:'orders-filed'});return;
  }
  if(a==='metadata'){
   const r=captureSources(D,S.rootFingerprint);
   if(!r.ok){feedback('metadata-output',r.message);return;}
   discover(S,'courtyard',D);discover(S,'route-sheet',D);recordCheck(S,'courtyard',D);recordCheck(S,'route-sheet',D);addFact(S,'metadata-read');
   render(false,'metadata-open');ctx.sceneEvent('C2.metadata');return;
  }
  if(a==='map-save-hypothesis'){
   if(S.completed.includes(2)||i.posts.length!==3)return;
   if(i.capture.hypotheses.some(p=>p.join()===i.posts.join())){feedback('map-variant-feedback',"Этот маршрут уже есть в списке.");return;}
   if(i.capture.hypotheses.length>=12){feedback('map-variant-feedback',"В списке уже 12 маршрутов. Этот вариант можно проверить без сохранения.");return;}
   i.capture.hypotheses.push([...i.posts]);render(false,'map-pick');return;
  }
 },true);
 document.addEventListener('change',ev=>{
  const el=ev.target,S=getState(),q=S.investigation.supply,locked=S.completed.includes(1);
  if(el.dataset.helpSelection){
   ev.stopImmediatePropagation();const key=el.dataset.helpSelection;S.investigation.helpSelection[key]=key==='sourceLine'?(el.value===''?-1:Number(el.value)):el.value;const preview=document.querySelector('#modal .help-current-draft');if(preview)preview.outerHTML=helpDraftMarkup(Math.min(8,S.completed.length+1),S,D);persist();return;
  }
  if(el.id==='path-message'){
   ev.preventDefault();ev.stopImmediatePropagation();capture();if(!el.value)return;selectSupplyOrder(S,el.value);render(false);return;
  }
  if(el.id==='supply-filter'){ev.stopImmediatePropagation();capture();q.view.filter=el.value||'all';render(false);return;}
  if(el.id==='supply-choice'){ev.stopImmediatePropagation();capture();if(!locked){q.decision=el.value;render(false);}return;}
  if(el.dataset.positiveSlot!==undefined){ev.stopImmediatePropagation();capture();if(!locked&&q.decision){q.positive[q.decision][Number(el.dataset.positiveSlot)]=el.value!==''?[...q.saved[q.decision][Number(el.value)]]:[];persist();}return;}
  if(el.id==='negative-count'||el.id==='negative-conclusion'){ev.stopImmediatePropagation();if(!locked&&q.decision){const n=q.negative[ORDER_IDS.find(id=>id!==q.decision)];if(el.id==='negative-count')n.count=el.value.slice(0,16);else n.conclusion=el.value;persist();}return;}
  const key=Object.keys(el.dataset).find(k=>k.startsWith('negative'));
  if(!key||key==='negativeCheck'||locked||!q.decision)return;
  ev.stopImmediatePropagation();capture();const other=ORDER_IDS.find(id=>id!==q.decision),[service,index]=el.dataset[key].split(':'),row=q.negative[other].rows[service];if(!row)return;
  if(key==='negativePath'){const p=q.saved[other][Number(index)];row.paths=el.checked?[...new Map([...row.paths,[...p]].map(v=>[pathKey(v),v])).values()]:row.paths.filter(v=>pathKey(v)!==pathKey(p));}
  else {const field=key.slice('negative'.length).toLowerCase();if(['reason','basis','revocation','first'].includes(field))row[field]=el.value;}
  const verified=row.verified;
  row.verified=false;render(false);
  if(D.archiveTheme&&verified)feedback('negative-feedback-'+service,NS('NS.C1.FORM.CHANGED'));
 },true);
 return {help};
}
