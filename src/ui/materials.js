import {cargoLink} from './case-guidance.js';
import {fieldHelp,notebookGuide} from './field-notes.js';
import {artSource} from './art.js';
import {NS} from '../content/night-shift-writing.js';
import {CL,INHERITED_POWERS} from '../content/new-player-clarity-writing.js';
import {supportsClarity} from './new-player-clarity.js';
import {brief} from './night-shift-copy.js';
import {archiveTitle,archiveDocumentText} from './archive-display.js';
import {RD} from '../content/redesign-writing.js';
import {storyDisplay} from '../content/story-display.js';
import {receiptTime} from '../content/chronology.js';
import {recoveryObjects} from './recovery-objects.js';
import {e,fp,feedbackSlot} from './html.js';
import {caesar,compareText} from '../tools/tools.js';
import {auditEvidence} from '../tools/evidence.js';
import {certificateEdges,OPERATIONS,DEPENDENCIES} from '../math/graphs.js';
import {OLD_RULE,parseFormula,evaluateFormula} from '../math/logic.js';
import {MEMORY_FRAGMENTS,NOTEBOOK_ASIDE} from '../content/dialogue.js';
import {memoryArtwork} from './art.js';

export function orderLetter(id,S,D,signature){
 if(D.archiveTheme)return S.investigation.noteSaved?'<button data-open="orders-workspace">'+e(cargoLink(S))+'</button>':'';
 const doc=D.documents[id],p=JSON.parse(doc.payload);
 return '<article class="order-letter"><header class="order-address"><div><span>'+e(archiveTitle(id,D,'Снабжение · распоряжение '+(id==='relay-original'?'A':'B')))+'</span><h2>'+e(S.callsign?RD('RD.NAME.PREVIEW').replace('{callsign}',()=>S.callsign):'Кому: '+D.personal.recipientCallsign)+'</h2></div><p>Ответственный<br><strong>'+e(p.displayName)+'</strong></p></header><div class="order-text" tabindex="0" aria-label="Текст распоряжения"><p>'+e(archiveDocumentText(id,p.message,D))+'</p><dl class="order-contact"><dt>Канал подтверждения</dt><dd>'+e(p.contact)+'</dd></dl></div><div class="order-signoff"><span class="written-name">'+e(p.displayName)+'</span><span class="small">Выпущен: '+e(storyDisplay(p.issuedAt))+'</span><span class="small">Ключ подписавшей службы: '+e(D.documents[id].signer)+'</span></div>'+signature(id)+'</article>';
}

const graphPositions={ROOT:[17,27],RELAY:[17,76],U1:[65,20],U2:[83,76],U3:[47,76]};
function selectableGraph(S,D){
 const t=S.math.trust,locked=S.completed.includes(1),nodes=Object.keys(graphPositions);
 const edges=certificateEdges(D.certificates).filter(edge=>nodes.includes(edge.from)&&nodes.includes(edge.to)&&edge.from!==edge.to);
 return '<div class="certificate-map" data-trust="'+(t.verified?'verified':'draft')+'" role="group" aria-label="Узлы сертификатов. Нажатие добавляет узел в конец пути"><svg viewBox="0 0 1000 340" preserveAspectRatio="none" aria-hidden="true"><defs><marker id="certificate-arrow" markerUnits="userSpaceOnUse" markerWidth="9" markerHeight="9" refX="8" refY="4.5" orient="auto"><path d="M0 0L9 4.5L0 9z"/></marker></defs>'+edges.map(edge=>{
  const a=graphPositions[edge.from],b=graphPositions[edge.to],chosen=t.path.some((id,n)=>n>0&&t.path[n-1]===edge.from&&id===edge.to);
  return '<line data-edge-from="'+edge.from+'" data-edge-to="'+edge.to+'" class="'+(chosen?'chosen-edge':'')+'" x1="'+a[0]*10+'" y1="'+a[1]*3.4+'" x2="'+b[0]*10+'" y2="'+b[1]*3.4+'" marker-end="url(#certificate-arrow)"/>';
 }).join('')+'</svg>'+nodes.map(id=>{
  const pos=graphPositions[id],picked=t.path.includes(id);
  return '<button class="certificate-node" data-graph-node="'+id+'" aria-pressed="'+picked+'" style="left:'+pos[0]+'%;top:'+pos[1]+'%" '+(locked?'disabled':'')+'><b>'+e(id)+'</b><span>'+({ROOT:'предлагаемый корень',RELAY:'отправитель A',U1:'сертификат B',U2:'отправитель B',U3:'сертификат B'})[id]+'</span></button>';
 }).join('')+'</div>';
}
export function trustWorkspace(S,D){
 const t=S.math.trust,locked=S.completed.includes(1),disable=locked?'disabled':'';
 return '<div class="trust-workspace"><header class="material-heading"><div><span class="eyebrow">Ключи из двух приказов</span><h2>Сеть сертификатов</h2></div><p>Стрелка X → Y: X подписал ключ Y.<br>Нажимай узлы в порядке выбранного пути.</p></header><fieldset class="root-options"><legend>Сначала сверь корень с отдельной карточкой</legend><div class="root-candidates">'+D.rootCandidates.map((root,n)=>'<label class="choice"><input type="radio" name="graph-root" value="'+e(root)+'" '+(t.root===root?'checked':'')+' '+disable+'><span>Кандидат '+(n+1)+'<span class="fp">'+fp(root)+'</span></span></label>').join('')+'</div></fieldset>'+selectableGraph(S,D)+'<footer class="trust-controls"><div class="route-line"><span>Выбранный путь</span><output class="path-draft" aria-label="Выбранный путь">'+(t.path.length?t.path.map(e).join(' → '):'Пока пуст')+'</output><button data-action="path-undo" '+disable+' aria-label="Убрать последний узел">← Узел</button><button data-action="path-clear" '+disable+'>Очистить</button></div><div class="path-controls"><label>Узел<select id="path-node" '+disable+'><option value="">Выбери</option>'+Object.keys(graphPositions).map(id=>'<option>'+id+'</option>').join('')+'</select></label><button data-action="path-add" '+disable+'>Добавить узел</button><label>Приказ<select id="path-message" '+disable+'><option value="relay-original" '+(t.message==='relay-original'?'selected':'')+'>A</option><option value="relay-reserve" '+(t.message==='relay-reserve'?'selected':'')+'>B</option></select></label><button class="primary" data-action="path-check">Проверить путь</button></div>'+feedbackSlot('path-feedback')+'<p class="small" id="trust-proof">'+(t.verified?'Подписи проверены; путь приложен к выводу.':'Выделен только твой выбор. Проверка ещё не подтверждает путь.')+'</p><details class="graph-records"><summary>Связи и сертификаты в виде таблицы</summary><table><thead><tr><th>Кто подписал</th><th>Чей ключ</th></tr></thead><tbody>'+certificateEdges(D.certificates).filter(edge=>Object.hasOwn(graphPositions,edge.from)&&Object.hasOwn(graphPositions,edge.to)).map(edge=>'<tr><td>'+e(edge.from)+'</td><td>'+e(edge.to)+'</td></tr>').join('')+'</tbody></table><div class="actions"><button data-open="relay-original">Открыть приказ A</button><button data-open="relay-reserve">Открыть приказ B</button></div></details></footer></div>';
}

export function cipherView(text,key){
 const n=Number(key);
 if(String(key).trim()===''||!Number.isInteger(n)||n<0||n>25)return {error:'Сдвиг — целое число от 0 до 25.',output:'',alphabet:''};
 const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ',output=caesar(text,n);
 return {output,alphabet:alphabet.split('').map(letter=>caesar(letter,n)).join(''),error:''};
}
export function alphabetRows(key){
 const a='ABCDEFGHIJKLMNOPQRSTUVWXYZ',view=cipherView('',key);
 return '<tr><th scope="row">Запись</th>'+a.split('').map(x=>'<td>'+x+'</td>').join('')+'</tr><tr><th scope="row">Чтение</th>'+(view.alphabet||a).split('').map(x=>'<td>'+x+'</td>').join('')+'</tr>';
}
export function memoryReveal(fragment,D){
 if(!fragment)return '';
 return '<div class="opened-find">'+memoryArtwork(fragment.id,D?.archiveTheme?null:D?.art.notebook)+'<div><span class="eyebrow">Лист '+fragment.id+'</span><h4>'+e(fragment.title)+'</h4><p>'+e(storyDisplay(fragment.text))+'</p></div></div>';
}
const englishNumbers=['one','two','three','four','five','six'];
export function notebookWorkspace(S,D,signature){
 const draft=S.drafts.cipher||{},source=D.documents['cipher-note'].payload,lines=source.split('\n'),text=draft.cipher??lines[0],key=draft.key??'0',view=cipherView(text,key);
 const fragment=MEMORY_FRAGMENTS.find(item=>String(item.id)===draft.memory);
 const clarity=supportsClarity(D);
 const powers=D.archiveTheme?brief('CL.C3.LIST_POINTER','Моблит · приписка к книжке',CL('CL.C3.LIST_POINTER'))+
  '<details class="notebook-powers"><summary data-text-id="CL.C3.LIST_TITLE">'+e(CL('CL.C3.LIST_TITLE'))+'</summary>'+
  '<ul data-text-id="CL.C3.LIST_BODY">'+INHERITED_POWERS.map(name=>'<li>'+e(name)+'</li>').join('')+'</ul></details>':'';
 const numbers=D.archiveTheme?'<details class="notebook-numbers"><summary data-text-id="CL.C3.NUMBERS_TITLE">Числа по-английски</summary><dl data-text-id="CL.C3.NUMBERS_LIST">'+
  MEMORY_FRAGMENTS.map(({id})=>'<div><dt>'+id+'</dt><dd lang="en">'+englishNumbers[id-1]+'</dd></div>').join('')+'</dl></details>':'';
 const folderNote=S.completed.includes(3)?'':clarity?
  '<p data-text-id="CL.C3.FOLDER_MEANING">'+e(CL('CL.C3.FOLDER_MEANING'))+'</p>':'<p>Число в расшифровке написано по-английски. Это номер листа в папке.</p>';
 const folderOpen=S.investigation.events.includes('C3.folder-open');
 return `<div class="notebook-workspace"><header class="notebook-binding"><span>Ханджи Зоэ · рабочие записи</span><h2>${e(archiveTitle('cipher-note',D,'Записная книжка'))}</h2><span>Сохранено Моблитом</span></header>
 ${D.archiveTheme&&!S.completed.includes(3)?brief(notebookGuide(S,D),'Армин'):''}
 <div class="notebook-spread"><section class="notebook-leaf original-leaf"><span class="eyebrow">Исходный лист</span><blockquote class="cipher-original">${e(lines[0])}</blockquote>
 <figure class="notebook-keepsake"><img ${artSource(D.art.notebook,'notebook')} alt="Ханджи и Моблит за рабочим столом"><figcaption>Из папки Моблита</figcaption></figure>
 ${lines.slice(2).filter(Boolean).map((line,n)=>'<p class="'+(n===0?'hange-note':'moblit-note')+'">'+e(storyDisplay(line))+'</p>').join('')}
 ${powers}<div class="notebook-provenance">${signature('cipher-note')}</div></section>
 <section class="notebook-leaf working-leaf"><form id="cipher-form"><details class="notebook-transcription"${text===lines[0]?'':' open'}><summary>${D.archiveTheme?'Попробовать другую строку · необязательно':'Изменить рабочую строку'}</summary><label class="field">Рабочая запись<textarea name="cipher" maxlength="5000" rows="2">${e(text)}</textarea></label><button type="button" data-action="cipher-original" aria-describedby="cipher-reset-feedback" ${text===lines[0]?'disabled':''}>Вернуть исходную строку</button><p id="cipher-reset-feedback" class="cipher-reset-feedback" role="status"></p></details>
 <div class="cipher-stepper"><span>Сдвиг назад</span><button type="button" data-cipher-shift="-1" aria-label="Уменьшить сдвиг">−</button><label class="sr-only" for="cipher-key">Сдвиг от 0 до 25</label><input id="cipher-key" name="key" type="number" min="0" max="25" step="1" value="${e(key)}" required><button type="button" data-cipher-shift="1" aria-label="Увеличить сдвиг">+</button>${D.archiveTheme?'':'<button type="submit">Пересчитать</button>'}</div>
 <p class="small">${e(D.archiveTheme?NS('NS.C3.CONTROL'):'Сдвигаем буквы записи назад по A–Z. После A продолжаем с Z.')}</p><div class="alphabet-wrap"><table class="cipher-alphabet" aria-label="Соответствие букв алфавита"><tbody id="cipher-alphabet">${alphabetRows(key)}</tbody></table></div><span class="eyebrow" data-reading-strip>${D.archiveTheme?'Запись Ханджи':'Чтение с выбранным сдвигом'}</span><pre id="cipher-output" class="cipher-reading" role="status">${e(view.error||view.output)}</pre><input type="hidden" name="memory" value="${e(draft.memory||'')}"></form>
 ${D.archiveTheme&&!S.completed.includes(3)?fieldHelp('notebook'):''}
 <section class="memory-index"><h3>Листы из папки</h3>${D.archiveTheme&&folderOpen&&!S.completed.includes(3)?brief('NS.C3.FOLDER','Армин'):''}${folderNote}${numbers}${folderOpen?'':'<button type="button" data-action="memory-folder">Открыть папку с листами</button>'}<div class="memory-shelf" ${folderOpen?'':'hidden'}>${MEMORY_FRAGMENTS.map(item=>'<button data-memory="'+item.id+'" aria-pressed="'+(item===fragment)+'">'+memoryArtwork(item.id,D.archiveTheme?null:D.art.notebook)+'<span><b>'+(D.archiveTheme?'Лист ':'')+item.id+'</b>'+e(item.title)+'</span></button>').join('')}</div><div id="memory-output" class="memory-output" role="status" tabindex="-1">${memoryReveal(fragment,D)}</div></section></section></div></div>`;
}

function markedLine(a,b){
 if(a===b)return e(a)||'&nbsp;';
 let start=0,end=0;
 while(start<Math.min(a.length,b.length)&&a[start]===b[start])start++;
 while(end<Math.min(a.length,b.length)-start&&a[a.length-end-1]===b[b.length-end-1])end++;
 const changed=a.slice(start,a.length-end);
 return e(a.slice(0,start))+'<mark>'+(e(changed)||'<span aria-label="Пустое место">∅</span>')+'</mark>'+e(end?a.slice(-end):'');
}
export function compareCopies(D,compared=true){
 const diff=compareText(D.documents['report-a'].payload,D.documents['report-b'].payload);
 return '<div class="report-pair">'+['a','b'].map((side,n)=>'<article class="report-copy"><header><h3>'+e(archiveTitle('report-'+side,D,'Копия '+side.toUpperCase()))+'</h3><button data-open="report-'+side+'">Открыть отдельно</button></header><div class="report-scroll" data-report-scroll="'+side+'" tabindex="0" aria-label="Текст копии '+side.toUpperCase()+'"><ol class="report-lines">'+diff.rows.map(row=>'<li data-line="'+row.line+'" class="'+(compared&&row.different?'line-changed'+(n===0?' different':''):'')+'"><span class="line-number">'+row.line+'</span><div>'+((compared&&row.different)?markedLine(row[side],row[side==='a'?'b':'a']):e(row[side])||'&nbsp;')+'</div></li>').join('')+'</ol></div><footer><details><summary>Отпечаток файла (SHA-256)</summary><code class="fp">'+fp(n===0?diff.hashA:diff.hashB)+'</code></details></footer></article>').join('')+'</div>';
}
export function comparisonView(D,compared,{opened=false,checked=false}={}){
 let guide='';
 if(D.archiveTheme){
  if(!compared)guide=brief('NS.C4.INTRO','Армин');
  else if(!supportsClarity(D)&&!checked)guide=brief('NS.C4.DIFF');
  else if(!opened&&!checked)guide=brief('CL.C4.DIFF_NEXT','',CL('CL.C4.DIFF_NEXT'));
 }
 return guide+compareCopies(D,compared);
}
export function comparisonWorkspace(S,D,signature,checked=false){
 const manifest=JSON.parse(D.documents['archive-manifest'].payload),opened=S.drafts.comparison?.manifest==='1';
 const compared=S.facts.includes('comparison'),clarity=supportsClarity(D);
 const next=clarity&&compared&&!opened&&!checked;
 const toggleText=opened?'CL.C4.MANIFEST_CLOSE':'CL.C4.MANIFEST_OPEN';
 const toggle=clarity?'<button '+(next?'class="primary" ':'')+'data-action="manifest-toggle" data-text-id="'+toggleText+
  '" aria-controls="manifest-dock" aria-expanded="'+opened+'">'+e(CL(toggleText))+'</button>':
  '<button data-action="manifest-toggle" aria-controls="manifest-dock" aria-expanded="'+opened+'">'+(opened?"Закрыть опись":"Открыть опись")+'</button>';
 return '<div class="comparison-workspace '+(opened?'manifest-open':'')+'"><header class="material-heading"><div><span class="eyebrow">C-04 · две сохранённые копии</span><h2>Сравнение донесений</h2></div><div class="inline-actions"><button '+(next?'':'class="primary" ')+'data-action="compare">Сравнить строки</button>'+toggle+'</div></header><div class="comparison-desk"><div id="compare-output">'+comparisonView(D,compared,{opened,checked})+'</div><aside class="manifest-dock" id="manifest-dock" '+(opened?'':'hidden')+'><header><h3>'+e(archiveTitle('archive-manifest',D,'Исходная опись'))+'</h3><button data-action="manifest-toggle" aria-label="Закрыть опись">×</button></header><dl><dt>Запись</dt><dd>'+e(manifest.record)+'</dd><dt>Кодировка</dt><dd>'+e(manifest.encoding)+'</dd><dt>Концы строк</dt><dd>Перевод строки '+e(manifest.lineEndings)+'</dd><dt>Последний перевод строки</dt><dd>'+(manifest.trailingLF?'Есть':'Нет')+'</dd><dt>SHA-256 исходного файла</dt><dd class="fp">'+fp(manifest.sha256)+'</dd><dt>Канал поставки</dt><dd>'+e(manifest.relayContact)+'</dd></dl>'+signature('archive-manifest')+'</aside></div><aside class="chronology-reference"><span>Период донесения: до операции по возвращению Шиганшины</span><button class="text-button" data-open="timeline">Вспомнить передачу силы</button><small>Открыть хронологию; текущий выбор сохранится</small></aside><footer class="comparison-footer"><span>'+ (compared?"Копии прокручиваются вместе. Различия выделены.":"Обе копии прокручиваются вместе.")+'</span><details><summary>Вычислить отпечаток другого текста</summary><label class="field">Текст<textarea id="hash-text" maxlength="20000"></textarea></label><button data-action="scratch-hash">Рассчитать SHA-256</button><pre id="scratch-hash-output"></pre></details></footer></div>';
}

export function journalSelection(S,D,signature){
 const rows=auditEvidence(D.documents['audit-log']).rows,n=Number(S.drafts.audit?.event),selected=S.drafts.audit?.event!==undefined&&rows[n];
 const source=['travel-sheet','access-policy'].includes(S.drafts.audit?.source)?S.drafts.audit.source:'travel-sheet';
 if(!selected)return '<div class="journal-empty"><span class="eyebrow">Сопоставление</span><h3>Выбери время в журнале</h3><p>Рядом откроются запись этого события и документы о посте, устройстве и полномочиях. Вывод о человеке останется за тобой.</p></div>';
 return '<section class="selected-event"><span class="eyebrow">Выбранная запись</span><h3>'+e(storyDisplay(selected[0]))+' · '+e(selected[1])+'</h3><p class="event-place">'+e(selected[2])+'</p><p class="event-verbatim">'+e(selected[3])+'</p></section><div class="journal-sources" role="group" aria-label="Сопоставить с документом"><button data-journal-source="travel-sheet" aria-pressed="'+(source==='travel-sheet')+'">Место и устройство</button><button data-journal-source="access-policy" aria-pressed="'+(source==='access-policy')+'">Полномочия</button></div><section class="journal-reference"><h3>'+e(archiveTitle(source,D))+'</h3><pre>'+e(storyDisplay(D.documents[source].payload))+'</pre>'+signature(source)+'</section>';
}
export function journalWorkspace(S,D,signature){
 const audit=auditEvidence(D.documents['audit-log']),picked=S.drafts.audit?.event;
 return '<div class="journal-workspace"><header class="material-heading"><div><span class="eyebrow">Независимый журнал</span><h2>'+e(archiveTitle('audit-log',D,'События одного утра'))+'</h2></div><span class="small">Выбери запись, затем сопоставь документы</span></header><div class="journal-columns"><section class="journal-events"><table data-evidence="audit-log"><caption class="sr-only">Исходные значения подписанного журнала</caption><thead><tr><th>Время</th><th>Сеанс / узел / событие</th></tr></thead><tbody>'+audit.rows.map((row,n)=>'<tr class="'+(picked===String(n)?'selected-row':'')+'"><td><button data-audit-event="'+n+'" aria-pressed="'+(picked===String(n))+'" aria-label="Сопоставить запись '+e(storyDisplay(row[0]))+' '+e(row[1])+'">'+e(storyDisplay(row[0]))+'</button></td><td><b>'+e(row[1])+'</b> · '+e(row[2])+'<p>'+e(row[3])+'</p></td></tr>').join('')+'</tbody></table><p class="small">'+e(audit.note)+'</p>'+signature('audit-log')+'</section><aside class="journal-context" id="journal-context">'+journalSelection(S,D,signature)+'</aside></div></div>';
}

export function projectPreview(S){
 try{return S.math.logic.formula?'Твоё правило: '+(evaluateFormula(parseFormula(S.math.logic.formula),S.math.logic.experiment)?'пропускает.':'отказывает.'):'Твоё правило пока не записано.';}
 catch{return 'Выражение пока не закончено.';}
}
export function logicWorkspace(S,D,table){
 const l=S.math.logic,locked=S.completed.includes(6),disable=locked?'disabled':'';
 if(D.archiveTheme){
  const example=l.counterexample;
  return `<div class="logic-workspace night-logic"><header class="material-heading">
   <h2>Проверка допуска</h2><button data-open="access-requirement">Открыть подписанный приказ</button></header>
   ${!l.verified?brief('NS.C6.FORMULA','Армин'):''}
   <p class="logic-policy">${e(NS('NS.C6.REQUIREMENT'))}</p>${brief('NS.C6.SYMBOLS')}
   ${example?`<p class="project-experiment">Подтверждённый опыт · P = ${Number(example.P)}, S = ${Number(example.S)}, R = ${Number(example.R)}</p>`:''}
   <form id="logic-form"><label class="field">Проект исправленного правила<input id="formula-input" class="formula-input" name="formula" value="${e(l.formula)}" maxlength="512" autocomplete="off" ${locked?'readonly':''}></label>
   <div class="formula-tokens">${['P','S','R','∧','∨','¬','(',')'].map(token=>`<button type="button" data-token="${token}" ${disable}>${token}</button>`).join('')}</div>
   <button type="submit" class="primary" ${disable}>Проверить восемь случаев</button></form>
   ${feedbackSlot('logic-feedback')}<div id="truth-output">${table(l.rows)}</div>
   <p class="project-status" data-text-id="NS.C6.PROJECT.OK">${l.verified?(S.incident.ruleClosed?"Новое правило уже действует.":locked?"Проект сохранён. Пока действует старое правило.":e(NS('NS.C6.PROJECT.OK'))):''}</p></div>`;
 }
 return '<div class="logic-workspace"><header class="material-heading"><h2>Проверка допуска</h2><button data-open="access-requirement">Открыть подписанный приказ</button></header><p class="logic-policy">'+e(JSON.parse(D.documents['access-requirement'].payload).requirement)+'</p><div class="logic-benches"><section class="logic-experiment"><span class="eyebrow">Один случай</span><h3>Условия входа</h3><div class="old-formula"><span>Старое правило</span><code>'+OLD_RULE+'</code></div><div class="logic-switches">'+[['P','Основной пропуск'],['S','Обычное разрешение'],['R','Резервный токен']].map(([id,title])=>'<label class="choice"><input type="checkbox" data-condition="'+id+'" '+(l.experiment[id]?'checked':'')+'><span><b>'+id+'</b>'+title+'</span><output data-condition-value="'+id+'">'+Number(l.experiment[id])+'</output></label>').join('')+'</div><div class="logic-reading"><p id="experiment-result">Старое правило: '+(evaluateFormula(parseFormula(OLD_RULE),l.experiment)?'пропускает.':'отказывает.')+'</p><p id="project-preview">'+e(projectPreview(S))+'</p></div><button data-action="counterexample" '+disable+'>Приложить как контрпример</button>'+feedbackSlot('counterexample-feedback')+'<p class="small">'+(l.counterexample?'Приложено: P='+Number(l.counterexample.P)+', S='+Number(l.counterexample.S)+', R='+Number(l.counterexample.R)+'.':'Найди случай, в котором старый вход нарушает приказ.')+'</p></section><section class="logic-project"><form id="logic-form"><label class="field">Проект исправленного правила<input id="formula-input" class="formula-input" name="formula" value="'+e(l.formula)+'" maxlength="512" autocomplete="off" '+(locked?'readonly':'')+'></label><div class="formula-tokens">'+['P','S','R','∧','∨','¬','(',')'].map(token=>'<button type="button" data-token="'+token+'" '+disable+'>'+token+'</button>').join('')+'</div><button type="submit" class="primary" '+disable+'>Проверить восемь случаев</button></form>'+feedbackSlot('logic-feedback')+'<div id="truth-output">'+table(l.rows)+'</div><p class="project-status">'+(l.verified?'Проект проверен и прикреплён. '+(S.incident.ruleClosed?'Применён в восстановлении.':'Ещё не применён.'):'Проверка проекта ещё не завершена.')+'</p></section></div></div>';
}

export function waitingPlanWork(plan,id){
 if(!plan.verified||plan.executed.includes(id))return [];
 if(plan.mode==='order'){
  const next=plan.order[plan.executed.length];
  return next&&next!==id?[next]:[];
 }
 return plan.edges.filter(([before,after])=>after===id&&!plan.executed.includes(before)).map(([before])=>before);
}

export function recoveryWorkspace(S,draw,D){
 const nightShift=D.archiveTheme,clarity=supportsClarity(D);
 const p=S.math.plan,locked=p.executed.length>0,disable=locked?'disabled':'',done=id=>p.executed.includes(id);
 const prerequisites=id=>DEPENDENCIES.filter(([,b])=>b===id).map(([a])=>a);
 const operations=nightShift?OPERATIONS.map(op=>({...op,title:NS('NS.C7.'+op.id+'.TITLE'),detail:NS('NS.C7.'+op.id)})):OPERATIONS;
 const operation=id=>operations.find(op=>op.id===id);
 const executing=p.verified&&S.investigation.events.includes('C7.execution');
 const resultText={A:'Журнал сохранён вместе с исходной подписью.',B:'RESERVE-03 отозван; S-17 и S-18 завершены.',C:'Публичная копия закрыта. Новое правило действует.',D:'Донесение C-04 и адрес выдачи восстановлены и сверены.',E:'NEW-READ-01 выдан только для чтения: ARCHIVE-READ.',F:'Старый токен отклонён. Итоговая проверка пройдена.'};
 function executionStatus(op){
  if(done(op.id)){
   return '<p>'+receiptTime(p.executed.indexOf(op.id))+' · '+e(resultText[op.id])+'</p>';
  }
  const waiting=waitingPlanWork(p,op.id);
  if(waiting.length)return `<p>По твоему плану сначала нужно выполнить ${waiting.join(', ')}.</p>`;
  if(!clarity)return p.executed.length?'<p>Готово к выполнению</p>':'<p>Можно выполнить первым</p>';
  const id=p.executed.length?'CL.C7.NEXT_READY':'CL.C7.FIRST_READY';
  return '<p data-text-id="'+id+'">'+e(CL(id))+'</p>';
 }
 const order=(nightShift&&!locked?brief('NS.C7.MODE.ORDER'):'')+'<div class="plan-add-row"><label>Работа<select id="plan-node" '+disable+'><option value="">Выбери</option>'+operations.map(op=>'<option value="'+op.id+'">'+op.id+' · '+e(op.title)+'</option>').join('')+'</select></label><button data-action="plan-add" '+disable+'>Добавить</button></div><ol class="plan-order">'+p.order.map((id,n)=>'<li data-plan-item="'+id+'"><span><b>'+id+'</b> '+e(operation(id).title)+'</span><div><button data-plan-focus="'+id+':up" data-plan-move="'+n+':up" aria-label="'+id+': раньше" '+(nightShift&&n===0?'disabled':disable)+'>↑</button><button data-plan-focus="'+id+':down" data-plan-move="'+n+':down" aria-label="'+id+': позже" '+(nightShift&&n===p.order.length-1?'disabled':disable)+'>↓</button><button data-plan-remove="'+n+'" aria-label="Убрать '+id+'" '+disable+'>×</button></div></li>').join('')+'</ol>';
 const graph=(nightShift?(locked?'':brief('NS.C7.MODE.GRAPH')):'<p>Стрелка означает: это действие должно завершиться раньше следующего. Здесь нет сертификатов и поручительств.</p>')+'<div class="edge-controls"><label>Сначала<select id="edge-from" '+disable+'>'+operations.map(op=>'<option>'+op.id+'</option>').join('')+'</select></label><span>→</span><label>Затем<select id="edge-to" '+disable+'>'+operations.map(op=>'<option>'+op.id+'</option>').join('')+'</select></label><button data-action="edge-add" '+(nightShift?'disabled':disable)+'>Связать</button></div>'+(nightShift?'<p id="plan-pair-status" class="small" role="status">Выбери две разные работы.</p>':'')+draw(operations.map(op=>op.id),p.edges,{label:'Твой проект зависимостей'})+'<ul class="edge-list">'+p.edges.map(([a,b],n)=>'<li>'+a+' → '+b+'<button data-edge-remove="'+n+'" '+disable+'>Убрать связь</button></li>').join('')+'</ul>';
 return '<div class="recovery-workspace '+(locked||executing?'execution-started':'')+'"><header class="material-heading"><div><h2>Восстановление архива</h2></div><output class="recovery-phase">'+(p.executed.length?'Выполнено '+p.executed.length+' / 6':p.verified?'План принят · данные ещё не изменены':'Подготовка · данные ещё не изменены')+'</output></header>'+(nightShift&&!p.verified?brief('NS.C7.INTRO','Армин'):'')+'<div class="recovery-columns '+(p.verified?'execution-phase':'preparation-phase')+'"><section class="operation-bank"><h3>Работы и условия</h3>'+operations.map(op=>'<article data-operation="'+op.id+'" class="'+(done(op.id)?'operation-done':'')+'"><div class="operation-name"><b>'+op.id+'</b><h4>'+e(op.title)+'</h4><button data-plan-pick="'+op.id+'" '+(locked||p.mode!=='order'||p.order.includes(op.id)?'disabled':'')+' aria-label="Добавить '+op.id+' в план">+</button></div>'+(nightShift?'<p class="operation-detail" data-text-id="NS.C7.'+op.id+'">'+e(op.detail)+'</p>':'<p class="operation-dependencies">'+(prerequisites(op.id).length?'После: '+prerequisites(op.id).map(id=>'<span>'+id+' · '+e(operation(id).title)+'</span>').join('; '):'Можно начать без предыдущих операций.')+'</p><details><summary>Что изменит операция</summary><p>'+e(op.detail)+'</p></details>')+'</article>').join('')+'</section><section class="plan-desk"><header><h3>Твой план</h3><label class="sr-only" for="plan-mode">Способ составления</label><select id="plan-mode" '+disable+'><option value="order" '+(p.mode==='order'?'selected':'')+'>Порядок</option><option value="graph" '+(p.mode==='graph'?'selected':'')+'>Связи</option></select></header><div class="plan-editing">'+(p.mode==='order'?order:graph)+'</div><footer class="plan-validation"><button class="primary" data-action="plan-check" '+disable+'>Проверить план</button><button data-action="plan-clear" '+disable+'>Очистить план</button>'+(locked?'<p class="plan-locked-note">План уже нельзя изменить. Результаты записаны в квитанциях.</p>':'')+feedbackSlot('plan-feedback')+'</footer></section><section class="execution-desk"><header class="execution-heading"><h3>Работы по плану</h3>'+(p.verified&&!locked?'<button data-action="plan-edit">Изменить план</button>':'')+'</header>'+(p.verified?'<details class="accepted-plan"><summary>'+ (p.mode==='graph'?"Один из возможных порядков":'Принятый план и условия')+'</summary><p>'+p.order.map(e).join(' → ')+'</p>'+operations.map(op=>'<p><b>'+op.id+'</b> '+e(op.title)+' · '+(prerequisites(op.id).length?'после '+prerequisites(op.id).join(', '):'можно начать')+'</p>').join('')+'</details>':'')+(nightShift?(p.executed.length?'':executing?brief('NS.C7.EXECUTE'):p.verified?brief('NS.C7.PLAN.OK'):''):'<p class="small">'+
 (p.verified?'Операции исполняются по одной; результат сохраняется.':'Сначала проверь план. Подготовка ещё не запускает операции.')+'</p>')+feedbackSlot('remediation-feedback')+(p.verified?'<button class="primary" data-action="execution-start">Перейти к работам</button><div class="execution">'+(p.order.length===6?p.order.map(operation):operations).map(op=>'<div class="execution-entry" data-execution="'+op.id+'"><button data-remediate="'+op.action+'" '+(done(op.id)||waitingPlanWork(p,op.id).length?'disabled':'')+'><span><b>'+op.id+'</b> '+e(op.title)+'</span><small>'+(done(op.id)?'Выполнено ✓':'Выполнить')+'</small></button>'+executionStatus(op)+'</div>').join('')+'</div>':'<div class="execution-empty"><span>0 / 6</span><p>Ни одна операция не выполнена.</p></div>')+recoveryObjects(S)+'<dl class="incident-status"><dt>Резервные сеансы</dt><dd>S-17 / S-18: '+(S.incident.reserveRevoked?'завершены':'действуют')+'</dd><dt>Публичная копия</dt><dd>'+(S.incident.backupClosed?'закрыта':'доступна')+'</dd><dt>Правило доступа</dt><dd>'+(S.incident.ruleClosed?'проект применён; только чтение':'старое правило')+'</dd><dt>Данные</dt><dd>'+(S.incident.recordsRestored?'восстановлены и сверены':'ожидают восстановления')+'</dd></dl></section></div></div>';
}

const active=selector=>document.getElementById('app')?.querySelector(selector);
const activeAll=selector=>document.getElementById('app')?.querySelectorAll(selector)||[];
let reportObserver,graphObserver;
export function alignReportRows(){
 const pair=active('.report-pair');if(!pair)return;
 const first=[...pair.querySelectorAll('[data-report-scroll="a"] li')],second=[...pair.querySelectorAll('[data-report-scroll="b"] li')];
 for(const row of [...first,...second])row.style.minHeight='';
 first.forEach((row,n)=>{if(!second[n])return;const height=Math.max(row.getBoundingClientRect().height,second[n].getBoundingClientRect().height);row.style.minHeight=second[n].style.minHeight=height+'px';});
}
export function fitCertificateArrows(){
 const map=active('.certificate-map');if(!map)return;
 const box=map.getBoundingClientRect(),svg=map.querySelector('svg');if(!box.width||!box.height)return;
 svg.setAttribute('viewBox','0 0 '+box.width+' '+box.height);
 const fraction=(size,delta)=>delta===0?Infinity:size/Math.abs(delta);
 for(const line of svg.querySelectorAll('line')){
  const from=map.querySelector('[data-graph-node="'+line.dataset.edgeFrom+'"]').getBoundingClientRect(),to=map.querySelector('[data-graph-node="'+line.dataset.edgeTo+'"]').getBoundingClientRect();
  const a={x:from.x+from.width/2-box.x,y:from.y+from.height/2-box.y},b={x:to.x+to.width/2-box.x,y:to.y+to.height/2-box.y},dx=b.x-a.x,dy=b.y-a.y;
  const cutA=Math.min(fraction(from.width/2+6,dx),fraction(from.height/2+6,dy)),cutB=Math.min(fraction(to.width/2+10,dx),fraction(to.height/2+10,dy));
  for(const [key,value] of Object.entries({x1:a.x+dx*cutA,y1:a.y+dy*cutA,x2:b.x-dx*cutB,y2:b.y-dy*cutB}))line.setAttribute(key,String(value));
 }
}
export function hydrateMaterialViews(S){
 reportObserver?.disconnect();graphObserver?.disconnect();
 if(active('.certificate-map')){
  fitCertificateArrows();
  if(typeof ResizeObserver!=='undefined'){graphObserver=new ResizeObserver(fitCertificateArrows);graphObserver.observe(active('.certificate-map'));}
 }
 const journal=active('.journal-events');if(journal)journal.scrollTop=Math.max(0,Number(S.drafts.audit?.position)||0);
 if(active('.report-pair')){
  alignReportRows();
  const position=Math.max(0,Number(S.drafts.comparison?.position)||0);
  activeAll('[data-report-scroll]').forEach(el=>el.scrollTop=position);
  if(typeof ResizeObserver!=='undefined'){let queued=false;reportObserver=new ResizeObserver(()=>{if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;alignReportRows();});});reportObserver.observe(active('.report-pair'));}
 }
}
