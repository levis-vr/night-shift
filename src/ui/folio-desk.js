import {notePending,noteControls} from './opening-note.js';
import {e, fp, feedbackSlot} from './html.js';
import {NS} from '../content/night-shift-writing.js';
import {CL} from '../content/new-player-clarity-writing.js';
import {storyDisplay} from '../content/story-display.js';
import {supportsClarity} from './new-player-clarity.js';
import {compareText} from '../tools/tools.js';
import {trusted} from '../engine/recap-proofs.js';
import {manifestMatch} from '../engine/investigation.js';
import {addFact, discover, unlockedChapter} from '../engine/state.js';

// Pencil marks belong to the open reader. A new game, slot or restored state
// must never inherit an unconfirmed guess from another one.
const readers=new WeakMap();
const copies=['report-a','report-b'];
const letter=id=>id==='report-a'?'A':'B';
function reader(S){
 if(!readers.has(S))readers.set(S,{guess:'',view:'pair',side:'both',blend:50,signature:false,audit:false});
 return readers.get(S);
}
const button=(attributes,text)=>'<button type="button" '+attributes+'>'+e(text)+'</button>';
const changedText=(left,right)=>{
 let start=0;
 while(start<left.length&&left[start]===right[start])start++;
 return e(left.slice(0,start))+'<mark>'+e(left.slice(start)||'—')+'</mark>';
};
function guide(steps){
 const format=text=>e(text).replace(/«(Сравнить строки|Развести листы|Вспомнить передачу силы|Проверить опись и сравнить копии|Проверить записку и журнал)»/gu,'<em class="action-label">$1</em>');
 return '<details class="fd-hints"><summary>Подсказка Армина</summary><p>'+format(steps[0])+'</p>'+
 '<details><summary>Как это проверить?</summary><p>'+format(steps[1])+'</p>'+
 '<details><summary>Где посмотреть?</summary><p>'+format(steps[2])+'</p></details></details></details>';
}
export function comparisonStatus(S,D){
 const compared=S.facts.includes('comparison'),locked=S.completed.includes(4);
 const checked=compared&&['archive-manifest',...copies].every(id=>trusted(S,D,id));
 const source=locked?(S.chat.replies[4]?.answer.keep||S.investigation.reportSource):S.investigation.reportSource;
 return {compared,checked,locked,source,opened:S.drafts.comparison?.manifest==='1'};
}
// These disclosures are local to the current reader, just like the pencil mark.
const disclosure=(view,key)=>'data-folio-detail="'+key+'"'+(view.details?.has(key)?' open':'');
function sideBySide(diff,compared,view){
 return '<div class="report-pair" data-side="'+view.side+'" '+(view.view==='light'?'hidden':'')+'>'+copies.map((id,n)=>{
  const side=n?'b':'a',other=n?'a':'b';
  return '<article class="report-copy" data-copy="'+side+'"><header><h3>Копия '+letter(id)+'</h3>'+
   '</header><div class="report-scroll" data-report-scroll="'+side+'" tabindex="0" aria-label="Копия '+letter(id)+'"><ol class="report-lines">'+
   diff.rows.map(row=>{
    const changed=compared&&row.different;
    const value=changed?changedText(row[side],row[other]):e(row[side]);
    const cell=compared?'<div>'+value+'</div>':'<button type="button" class="fd-row" data-folio-row="'+row.line+'" aria-label="Сравнить строку '+row.line+' копии '+letter(id)+'. '+e(row[side])+'">'+value+'</button>';
    return '<li data-line="'+row.line+'" class="'+(changed?'line-changed different':'')+'"><span class="line-number">'+row.line+'</span>'+(row[side]?cell:'<div aria-label="Пустая строка">&nbsp;</div>')+'</li>';
   }).join('')+'</ol></div><footer><details '+disclosure(view,id)+'><summary>Сведения о копии '+letter(id)+'</summary>'+
    button('id="fd-open-'+side+'" data-open="'+id+'" aria-label="Открыть копию '+letter(id)+' отдельно"','Открыть отдельно')+
    '<p>Отпечаток файла</p><code class="fp">'+fp(n?diff.hashB:diff.hashA)+'</code></details></footer></article>';
 }).join('')+'</div>';
}
function lightTable(diff,view){
 const b=view.blend;
 return '<section id="nw-lightbox" class="fd-light" '+(view.view==='light'?'':'hidden')+'>'+
 '<label class="fd-ruler"><span>Копия A</span><input type="range" min="0" max="100" value="'+b+'" data-folio-blend aria-label="Какая копия видна ярче" aria-valuetext="A '+(100-b)+'%, B '+b+'%"><span>Копия B</span></label>'+
 '<div class="fd-tracing" style="--fd-blend:'+b/100+'">'+diff.rows.map(row=>{
  const line='<span class="line-number">'+row.line+'</span>';
  const bands=['a','b'].map(side=>'<div class="fd-band fd-'+side+'"><b>'+side.toUpperCase()+'</b> '+e(row[side])+'</div>').join('');
  return '<div class="fd-layer">'+line+(row.different?'<div>'+bands+'</div>':'<div>'+e(row.a)+'</div>')+'</div>';
 }).join('')+'</div><p>Общие строки совпадут на просвет. Там, где текст разный, видны обе строки.</p></section>';
}
function tools(S,D,status,diff){
 const view=reader(S),{compared,locked}=status,light=view.view==='light';
 const sideTabs=['both','a','b'].map((side,i)=>button('data-folio-side="'+side+'" aria-pressed="'+(view.side===side)+'"',['Обе','Копия A','Копия B'][i])).join('');
 return '<section class="fd-copies"><div class="fd-tools">'+
 (compared?'<span class="fd-compared" role="status">Строки сравнены ✓</span>':button('data-action="compare" class="primary"','Сравнить строки'))+
 button('data-folio-view="'+(light?'pair':'light')+'" aria-controls="nw-lightbox" aria-expanded="'+light+'"',light?'Развести листы':'Совместить на просвет')+
 '</div><div class="fd-reader"><div id="compare-output">'+
 (light?'':'<div class="fd-switch" role="group" aria-label="Показать копии">'+sideTabs+'</div>')+
 sideBySide(diff,compared,view)+lightTable(diff,view)+'</div>'+
 '</div>'+
 '<p id="fd-row-note" role="status">'+(!compared?(light?'Чтобы отметить различия, нажми <em class="action-label">Сравнить строки</em>.':'Нажми на спорную строку или сравни все строки сразу.'):locked?'Обе копии остались в деле.':light?'Чтобы увидеть выделенные различия, нажми <em class="action-label">Развести листы</em>.':'Расхождение выделено. Историю файла устанавливают по описи.')+'</p>'+
 '<div class="fd-bottom"><details id="fd-chronology" '+disclosure(view,'timeline')+'><summary>Вспомнить передачу силы</summary>'+
 '<p>'+e(storyDisplay(D.documents.timeline.payload))+'</p>'+button('id="fd-open-history" data-open="timeline"','Открыть хронологию отдельно')+'</details>'+
 '<details class="fd-experiment" '+disclosure(view,'scratch')+'><summary>Опыт со своим текстом · необязательно</summary>'+
 '<p>Попробуй изменить букву или перенос строки. Это отдельный опыт. Для дела обе копии сверяются автоматически.</p>'+
 '<label class="field">Свой текст<textarea id="hash-text" maxlength="20000">'+e(S.drafts.scratch?.text||'')+'</textarea></label>'+
 button('data-action="scratch-hash"','Рассчитать SHA-256')+'<output class="fp" id="scratch-hash-output" aria-live="polite"></output></details></div></section>';
}
function manifest(D,signature,status,diff){
 const doc=JSON.parse(D.documents['archive-manifest'].payload);
 const {opened,compared,checked,locked}=status;
 const hashes=[['Опись',doc.sha256],['Копия A',diff.hashA],['Копия B',diff.hashB]];
 const toggleId=opened?'CL.C4.MANIFEST_CLOSE':'CL.C4.MANIFEST_OPEN';
 return '<div class="fd-manifest"><div class="fd-actions">'+
 button('data-action="manifest-toggle" data-text-id="'+toggleId+'" aria-expanded="'+opened+'" aria-controls="manifest-dock"',CL(toggleId))+
 (compared&&!locked&&!checked?button('data-action="manifest-compare" class="primary"',NS('NS.C4.VERIFY')):'')+
 '</div>'+feedbackSlot('manifest-feedback')+
 '<section id="manifest-dock" '+(opened?'':'hidden')+'><h4>Опись · '+e(doc.record)+'</h4>'+
 '<p>Отпечаток зависит от всего файла, включая последний перенос строки.</p>'+
 '<div class="fd-hashes">'+hashes.map(([title,value])=>'<div><strong>'+title+'</strong><code class="fp">'+fp(value)+'</code></div>').join('')+'</div>'+
 '<details><summary>Формат и сведения о подписи</summary><p>'+e(doc.encoding)+' · '+e(doc.lineEndings)+' · '+(doc.trailingLF?'Последний перевод строки сохранён':'Без последнего перевода строки')+'. Канал поставки — '+e(doc.relayContact)+'.</p>'+
 signature('archive-manifest')+'</details></section></div>';
}
function pencil(S){
 const draft=reader(S);
 return '<details class="fd-pencil" '+disclosure(draft,'guess')+'><summary>Карандашная пометка'+(draft.guess?' · копия '+letter(draft.guess):' · по желанию')+'</summary>'+
 '<p>Какой экземпляр, по-твоему, приняли в архив первым?</p><div class="fd-choices">'+
 copies.map(id=>button('data-folio-guess="'+id+'" aria-pressed="'+(draft.guess===id)+'"',(draft.guess===id?'✎ ':'')+'Копия '+letter(id))).join('')+
 '</div><p class="fd-quiet" role="status">'+(draft.guess?'Твоя версия — '+letter(draft.guess)+'. Нажми ещё раз, чтобы стереть.':'Это только предположение. Выбрать источник можно после сверки.')+'</p></details>';
}
function roles(S,D,{source,locked},diff){
 const guess=reader(S).guess;
 const outcome=guess&&!locked&&!source?'<p class="fd-reveal">Твоя версия — '+letter(guess)+'. '+(manifestMatch(D,guess)?'Отпечаток совпал с описью.':'У этой копии другой отпечаток. Теперь можно пересмотреть версию.')+'</p>':'';
 const cards=copies.map((id,n)=>{
  const chosen=source===id,match=manifestMatch(D,id);
  const verdict=locked?'<strong class="report-role">'+(chosen?(S.incident.recordsRestored?'Возвращена в архив':'Выбрана для восстановления'):'Сохранена как улика')+'</strong>':
   button('data-report-source="'+id+'" aria-pressed="'+chosen+'"'+(chosen?' aria-disabled="true" aria-label="Для восстановления выбрана копия '+letter(id)+'"':''),chosen?'✓ Для восстановления':'Выбрать копию '+letter(id));
  return '<article data-folio-copy="'+id+'"><div class="fd-result"><div><h4>Копия '+letter(id)+'</h4><span class="fd-signature">Подпись верна</span></div>'+verdict+'</div>'+
   '<p class="'+(match?'fd-match':'fd-mismatch')+'">'+(match?'✓ Отпечаток совпал с описью':'≠ Отпечаток отличается от описи')+'</p>'+
   '<details><summary aria-label="Сверить отпечатки копии '+letter(id)+' и описи">Сверить отпечатки</summary><div class="fd-hashes"><div>Опись<code class="fp">'+fp(JSON.parse(D.documents['archive-manifest'].payload).sha256)+'</code></div><div>Копия '+letter(id)+'<code class="fp">'+fp(n?diff.hashB:diff.hashA)+'</code></div></div></details></article>';
 }).join('');
 const designation=source?'Для восстановления выбрана копия '+letter(source)+'. Вторую сохраним как улику. Архив пока не изменён.':NS('NS.C4.SELECT');
 return outcome+'<div class="fd-assigned" role="group" aria-labelledby="fd-source">'+cards+'</div>'+(locked?'':'<p role="status" id="fd-selection">'+e(designation)+'</p>'+
 button('class="primary" data-action="report-finish" '+(source?'':'disabled'),'Подтвердить выбор'));
}
function reportGuide(status,light){
 const {compared,checked,source}=status;
 if(!compared)return guide(['Прочти рядом строки с одинаковыми заголовками.','Что меняет смысл донесения?',light?'Нажми «Сравнить строки», затем «Развести листы».':'Нажми «Сравнить строки». Расхождения выделятся.']);
 if(!checked)return guide(['Что записали при приёме донесения?','В описи остался отпечаток принятого файла.','В разделе «Источник восстановления» нажми «Проверить опись и сравнить копии».']);
 if(source)return guide(['Что говорит подпись и что говорит отпечаток?','Сама подпись не устанавливает, какой файл приняли первым.','Посмотри результат сверки у отмеченной копии. До подтверждения можно поменять выбор.']);
 return guide(['Какая копия была в архиве с самого начала?','У каждой своя подпись. С исходным файлом их связывает опись.','Сравни результаты под обеими копиями. Где отпечаток совпал?']);
}
export function reportFolio(S,D,signature){
 const status=comparisonStatus(S,D),{compared,checked,locked}=status;
 const diff=compareText(...copies.map(id=>D.documents[id].payload));
 const headline=locked?'Решение сохранено. Исходный экземпляр и улику можно перечитать.':checked?'Подписи на описи и обеих копиях подтверждены. Какой файл приняли в архив первым?':
  compared?CL('CL.C4.DIFF_NEXT'):NS('NS.C4.INTRO');
 return '<section class="fd-report" data-folio="comparison"><div class="fd-intro"><h2>Донесение C-04</h2><p '+(!checked&&compared?'data-text-id="CL.C4.DIFF_NEXT"':!compared?'data-text-id="NS.C4.INTRO"':'')+'><b>Армин</b> · '+e(headline)+'</p></div>'+
  '<div class="fd-grid">'+tools(S,D,status,diff)+'<section class="fd-decision" aria-labelledby="fd-source"><h3 id="fd-source">'+(compared?'Источник восстановления':'К сравнению')+'</h3>'+
  (checked?roles(S,D,status,diff):locked?'<p>Подлинность материалов не подтверждена. Сохранённое решение не изменено.</p>':'')+
  feedbackSlot('investigation-feedback')+manifest(D,signature,status,diff)+
  (locked||checked?'':pencil(S))+(locked?'':reportGuide(status,reader(S).view==='light'))+'</section></div></section>';
}

function noteProof(S,D){
 if(S.completed.length<7||(!S.branchReady&&!S.investigation.events.includes('C8.checked')))return false;
 return trusted(S,D,'n17')&&trusted(S,D,'audit-log')&&JSON.parse(D.documents['audit-log'].payload).n17Changes.length===0;
}
function proofPanel(S,D){
 const audit=JSON.parse(D.documents['audit-log'].payload),signer=e(D.documents.n17.signer);
 const from=e(storyDisplay(audit.coverage.from)),until=e(storyDisplay(audit.coverage.until));
 const record=reader(S);
 return '<p data-text-id="NS.C8.RESULT">'+e(NS('NS.C8.RESULT'))+'</p><div class="fd-findings">'+
 '<details data-folio-proof="signature" '+(record.signature?'open':'')+'><summary><span>Цифровая подпись</span><strong>Что говорит ключ <span class="fd-key">'+signer+'</span>?</strong></summary>'+
 '<p>Подпись записи N-17 верна. Связь ключа '+signer+' с исходным ключом штаба подтверждена. Кто оставил бумажный листок, по подписи установить нельзя.</p></details>'+
 '<details data-folio-proof="audit" '+(record.audit?'open':'')+'><summary><span>Выписка · '+from+' — '+until+'</span><strong>Какой период мы проверили?</strong></summary>'+
 '<p>Подпись журнала подтверждена. В нём нет записей о правках N-17 за это время. Когда написали записку и что было за пределами выписки, мы не знаем.</p></details>'+
 '</div>';
}
export function finaleDeskButton(S){
 return S.finaleConfirmed&&S.completed.includes(8)?button('class="primary" data-action="finale-desk"','Перейти к финалу'):'';
}
export function noteFolio(S,D,signature){
 const p=JSON.parse(D.documents.n17.payload),start=!S.investigation.noteSaved,later=S.completed.length>=7;
 const leaf='<div class="fd-edge"><article class="fd-leaf" data-note-id="N-17"><h2>Записка '+e(p.id)+'</h2><p class="warning-words">'+e(p.text)+'</p><div class="fd-blank" aria-label="На листке нет имени"></div></article></div>';
 if(!later){
  if(D.archiveTheme&&(start||notePending(S))){
   return '<section class="original-note fd-note" data-folio="n17">'+leaf+'<div data-note-controls>'+noteControls(S)+'</div></section>';
  }
  const next=start?button('class="primary" data-action="save-note"',D.archiveTheme?NS('NS.OPEN.NOTE_SAVE'):'Сохранить записку и вернуться к приказам'):
   '<details><summary>Сведения об архивной записи</summary><p>'+e(storyDisplay(p.timeStatus))+'</p>'+signature('n17')+'</details>';
  return '<section class="original-note fd-note" data-folio="n17">'+leaf+next+'</section>';
 }
 const checked=noteProof(S,D),finished=S.finaleConfirmed||S.completed.includes(8);
 const nextId=S.branchReady?'CL.C8.ONE_REOPEN':'CL.C8.ONE_SAVE_OPEN';
 const next=supportsClarity(D)?button('class="primary" data-action="note-preserve" data-text-id="'+nextId+'"',CL(nextId)):
  S.branchReady?button('class="primary" data-open="paths-workspace"',NS('NS.C8.REOPEN')):
   button('class="primary" data-action="note-preserve"',NS('NS.C8.OPEN'));
 const prompt=checked?proofPanel(S,D)+(finished?'':(
  '<p data-text-id="NS.C8.QUESTION"><b>Армин</b> · '+e(NS('NS.C8.QUESTION'))+'</p>'+next)):
  '<p data-text-id="NS.C8.INTRO"><b>Армин</b> · '+e(NS('NS.C8.INTRO'))+'</p>'+
  button('class="primary" data-action="note-verify"',NS('NS.C8.CHECK'));
 return '<section class="original-note fd-note" data-folio="n17">'+leaf+
 '<section class="note-investigation"><span class="fd-kicker">У края стола · Тот же листок</span>'+prompt+
 feedbackSlot('note-feedback')+
 '<p id="paths-save-status" class="paths-save-status" role="status" hidden>Ждём подтверждения сохранения…</p>'+
 feedbackSlot('investigation-feedback')+'<div class="fd-reread">'+button('data-action="jump-n17"','Перечитать начало')+finaleDeskButton(S)+
 (checked?'':guide(['Узнаёшь этот листок?','На бумаге нет имени. У самой записи есть подпись.','Нажми «Проверить записку и журнал».']))+'</div></section></section>';
}

function focusReader(selector){
 const el=document.querySelector('[data-folio] '+selector);
 if(!el)return;
 if(!el.matches('button,summary,input,textarea'))el.tabIndex=-1;
 el.focus({preventScroll:true});
 el.scrollIntoView({block:'nearest'});
}
export function installFolio(ctx){
 const {data:D,getState,capture,render,persist,motion,sceneEvent}=ctx;
 document.addEventListener('input',event=>{
  const el=event.target;
  if(el.matches('[data-folio] #hash-text')){
   document.getElementById('scratch-hash-output').textContent='';
   return;
  }
  if(!el.matches('[data-folio-blend]'))return;
  event.stopImmediatePropagation();
  const amount=Number(el.value);
  reader(getState()).blend=amount;
  el.setAttribute('aria-valuetext','A '+(100-amount)+'%, B '+amount+'%');
  el.closest('.fd-light').querySelector('.fd-tracing').style.setProperty('--fd-blend',String(amount/100));
 },true);
 document.addEventListener('toggle',event=>{
  const el=event.target;
  if(el.isConnected&&el.matches('details[data-folio-detail]')&&!el.closest('.motion-ghost')){
   const S=getState(),view=reader(S),key=el.dataset.folioDetail;
   view.details??=new Set();
   if(el.open){
    view.details.add(key);
    if(key==='timeline'&&S.chat.attachment==='comparison'&&!S.foundArtifacts.includes('timeline')){
     discover(S,'timeline',D);persist();
    }
   }else view.details.delete(key);
  }
  if(el.isConnected&&el.matches('details[data-folio-proof]')){
   const key=el.dataset.folioProof;
   if(key==='signature'||key==='audit')reader(getState())[key]=el.open;
  }
 },true);
 document.addEventListener('click',event=>{
  const target=event.target.closest('button');
  if(!target||target.disabled||!target.closest('[data-folio]'))return;
  const S=getState(),view=reader(S),data=target.dataset,action=data.action;
  if(S.chat.attachment!==target.closest('[data-folio]').dataset.folio)return;
  // The existing handlers own the checks, chapter submissions, and online
  // acknowledgement. Follow their render without reissuing any operation.
  if(data.reportSource&&data.reportSource===S.investigation.reportSource){
   event.preventDefault();event.stopImmediatePropagation();return;
  }
  if(action==='manifest-compare'||action==='manifest-toggle'||data.reportSource){
   requestAnimationFrame(()=>{
    if(getState()!==S||S.chat.attachment!=='comparison')return;
    if(data.reportSource)focusReader('[data-report-source="'+data.reportSource+'"]');
    else if(action==='manifest-toggle')focusReader(S.drafts.comparison?.manifest==='1'?'#manifest-dock h4':'[data-action="manifest-toggle"]');
    else if(comparisonStatus(S,D).checked)focusReader('#fd-source');
    else{
     const slot=document.getElementById('manifest-feedback');
     const missing=['archive-manifest',...copies].find(id=>!trusted(S,D,id));
     if(slot&&!slot.hidden&&missing){
      const name=missing==='archive-manifest'?'Опись':'Копия '+letter(missing);
      slot.textContent='Подпись документа «'+name+'» не подтверждена. Пока нельзя выбрать источник.';
     }
    }
   });
   return;
  }
  if(action==='report-finish'){
   requestAnimationFrame(()=>{
    if(getState()!==S||S.chat.attachment!=='comparison'||S.completed.includes(4))return;
    const slot=document.getElementById('investigation-feedback');
    const {source,checked}=comparisonStatus(S,D);
    if(slot&&!slot.hidden&&checked&&copies.includes(source)&&!manifestMatch(D,source)){
     slot.textContent='У выбранной копии другой отпечаток. Сверь результаты под обеими копиями.';
    }
   });
   return;
  }
  if(action==='scratch-hash'){
   requestAnimationFrame(()=>{
    const result=document.querySelector('[data-folio] #scratch-hash-output');
    if(getState()===S&&result&&/^[a-f0-9]{64}$/i.test(result.textContent))result.textContent=result.textContent.match(/.{8}/g).join(' ');
   });
   return;
  }
  if(S.chat.attachment!=='comparison'||unlockedChapter(S)<4)return;
  if(action!=='compare'&&!data.folioRow&&!data.folioView&&!data.folioSide&&!data.folioGuess)return;
  event.preventDefault();event.stopImmediatePropagation();
  const refresh=(selector)=>{
   capture();
   render(false);
   focusReader(selector);
  };
  if(data.folioView){
   view.view=data.folioView;
   refresh(view.view==='light'?'[data-folio-blend]':'[data-folio-view]');
   return;
  }
  if(data.folioSide){
   view.side=data.folioSide;
   refresh('[data-folio-side="'+view.side+'"]');
   return;
  }
  if(data.folioGuess){
   const {checked,locked}=comparisonStatus(S,D);
   if(checked||locked||!copies.includes(data.folioGuess))return;
   view.guess=view.guess===data.folioGuess?'':data.folioGuess;
   refresh('[data-folio-guess="'+data.folioGuess+'"]');
   return;
  }
  if(S.facts.includes('comparison')){
   const status=comparisonStatus(S,D);
   focusReader(status.checked?'#fd-source':'[data-action="manifest-compare"]');
   return;
  }
  if(data.folioRow){
   const row=compareText(...copies.map(id=>D.documents[id].payload)).rows[Number(data.folioRow)-1];
   if(!row?.different){
    const note=document.getElementById('fd-row-note');
    note.textContent='Строка '+data.folioRow+' совпадает в обеих копиях. Сравни другую строку.';
    note.scrollIntoView({block:'nearest'});
    return;
   }
  }
  capture();motion?.cancel();
  for(const id of copies)discover(S,id,D);
  addFact(S,'comparison');
  view.side='both';
  render(false);
  motion?.compare();
  sceneEvent?.('C4.compared');
  if(S.drafts.comparison?.manifest==='1')sceneEvent?.('C4.manifest');
  persist();
  focusReader(comparisonStatus(S,D).checked?'#fd-source':'[data-action="manifest-compare"]');
 },true);
}
