import {notePending,pinWaitMessage} from './opening-note.js';
import {archiveFolder} from './archive-folder.js';
import {artSource} from './art.js';
import {C5W} from '../content/audit-writing.js';
import {supportsClarity} from './new-player-clarity.js';
import {PAPER_CALLSIGN} from '../content/redesign-callsign.js';
import {saveAndExitButton} from '../online/player-controls.js';
import {archiveTitle,archiveDocumentText} from './archive-display.js';
import {RD} from '../content/redesign-writing.js';
import {documentFields,portalRequestDetails,structuredDocumentDetails,warehouseOrder} from './evidence.js';
import {storyDisplay} from '../content/story-display.js';
import {planDesk} from './plan-desk.js';
import {reportFolio,noteFolio,finaleDeskButton} from './folio-desk.js';
import {timeDesk} from './time-desk.js';
import {experimentDesk} from './experiment-desk.js';
import {NS} from '../content/night-shift-writing.js';
import {T} from '../content/scenario-rework.js';
import {cargoLink,priorSupplySource,signatureContext} from './case-guidance.js';
import {renderFinalLetter} from './final-letter.js';
import {e,bytesFromData,feedbackSlot} from './html.js';
import {ordersWorkspace,trustDesk,photoDesk,mapDesk,reportDesk,auditDesk,portalDesk,noteDesk} from './investigation-views.js';
import {lessonOffer} from './tutorials.js';
import {readPNG} from '../tools/tools.js';
import {portalEvidence} from '../tools/evidence.js';
import {ARCHIVE_NOTES,EPILOGUE_MESSAGES,PATHS_DIALOGUE,SPEAKERS,MEMORY_FRAGMENTS} from '../content/dialogue.js';
import {fileIcon,wings} from './art.js';
import {wallMapSVG,wallMapTable,wallMapLegend} from '../content/map.js';
import {verifyDocument} from '../crypto/verify.js';
import {orderLetter,trustWorkspace,notebookWorkspace,comparisonView,comparisonWorkspace,journalWorkspace,logicWorkspace,recoveryWorkspace} from './materials.js';
const art=(D,id,alt,cls='scene-banner')=>'<img class="'+cls+'" '+artSource(D.art[id],id)+' alt="'+e(alt)+'">';
const TITLES={
 'orders-workspace':['Два приказа','Материалы дела'],
 'trust-graph':['Сеть сертификатов','Ключи и подписи'],map:['Карта постов трёх стен','Полевой лист'],
 'cipher-lab':['Записная книжка Ханджи','Записки и фрагменты'],comparison:['Сопоставить версии C-04','Сверка'],
 'portal-workspace':['Старый портал снабжения','Служебная страница'],'logic-lab':['Проверка допуска','Ведомость склада'],
 'recovery-plan':['Приказ восстановления','Операции'],'paths-workspace':['Пути','Ветвь R-09'],
 'final-letter':['Личный конверт','Письмо организатора'],archive:['Найденные материалы','Реестр'],board:['Доска расследования','Заметки'],terminal:['Терминал архива','Инструмент'],music:['Передышка','Музыка']
};
export function attachmentMeta(id,data){
  if(data.archiveTheme&&(id==='orders-workspace'||priorSupplySource(id)))return {title:'Два больших герба',kind:'Ночной склад'};
  if(data.documents[id]){const d=data.documents[id];return {title:archiveTitle(id,data),kind:({image:'Снимок',audit:'Журнал',message:'Входящее письмо',cipher:'Записка',report:'Отчёт',n17:'Сообщение'})[d.type]||'Документ'};}
  if(ARCHIVE_NOTES[id])return {title:ARCHIVE_NOTES[id].title,kind:'На полях'};
  return {title:archiveTitle(id,data,TITLES[id]?.[0]||id),kind:TITLES[id]?.[1]||'Материал'};
}
export function attachmentLink(id,data){
 const m=attachmentMeta(id,data),type=data.documents[id]?.type;
 const icon=id==='map'?'map':['trust-graph','recovery-plan'].includes(id)?'graph':type==='image'?'photo':type==='audit'||id==='logic-lab'?'table':type==='message'||id==='final-letter'||type==='n17'?'letter':'book';
 return '<button class="attachment-link file-'+icon+'" data-open="'+e(id)+'"><span class="file-mark">'+fileIcon(icon)+'</span><span>'+e(m.title)+'<small>'+e(m.kind)+'</small></span><span aria-hidden="true">→</span></button>';
}
export function signatureMarkup(result,archive=false,nightShift=false,openingHold=false){
 if(nightShift){
  const textId=result.trusted?'NS.SIGNATURE.OK':result.valid?'NS.SIGNATURE.NO_ROOT':'NS.SIGNATURE.BAD';
  const status=openingHold&&textId==='NS.SIGNATURE.NO_ROOT'?
   'Подпись верна. Ключ штаба пока не подтверждён. Сверять его вручную не нужно.':NS(textId);
  return '<div class="signature-verdict '+(result.trusted?'signature-ok':result.valid?'signature-untrusted':'signature-bad')+
   '"><strong data-text-id="'+textId+'">'+e(status)+'</strong></div>'+
   (result.chain.length||!result.valid?'<details class="verified-chain"><summary>Сведения о проверке</summary>'+
    (!result.valid?'<p>'+e(result.reason)+'</p>':'')+result.chain.map(key=>'<p>'+e(key.id)+' · подписал '+e(key.issuer)+'</p>').join('')+'</details>':'');
 }
 if(archive){
  const status=result.trusted?'TRUSTED':result.valid?'UNTRUSTED':'INVALID';
  const textId='RD.SIGNATURE.'+status;
  return '<div class="signature-verdict '+(result.trusted?'signature-ok':result.valid?'signature-untrusted':'signature-bad')+'"><strong data-text-id="'+textId+'">'+e(RD(textId))+'</strong></div>'+
    (result.chain.length?'<details class="verified-chain"><summary>Цепочка подтверждения</summary><ol class="certificate-chain">'+result.chain.map(c=>'<li><strong>'+e(c.id)+'</strong> · подписал '+e(c.issuer)+'</li>').join('')+'</ol></details>':'');
 }
 return '<div class="signature-verdict '+(result.trusted?'signature-ok':result.valid?'signature-untrusted':'signature-bad')+'">'+(result.trusted?'<span class="proof-seal" aria-label="Цепочка подтверждена">✓</span>':'')+'<strong>'+(result.valid?'Подпись математически верна':'Подпись не подтверждена')+'</strong><p>'+e(result.reason)+'</p></div>'+(result.chain.length?'<details class="verified-chain"><summary>Проверенная цепочка ключей</summary><ol class="certificate-chain">'+result.chain.map(c=>'<li><strong>'+e(c.id)+'</strong> · подписал '+e(c.issuer)+'</li>').join('')+'</ol></details>':'');
}
export function pinStatus(id,S){
 if(S&&(!S.investigation.noteSaved||notePending(S)))return '<span class="pinned-status pin-wait" data-pinned="'+e(id)+'" tabindex="-1" role="status">'+e(pinWaitMessage)+'</span>';
 return '<span class="pinned-status" data-pinned="'+e(id)+'" tabindex="-1" role="status" data-text-id="NS.BOARD.PINNED">'+e(NS('NS.BOARD.PINNED'))+'</span>';
}
function signedActions(id,S,D,standalone=true){
 const d=D.documents[id],root=D.archiveTheme?S.rootFingerprint:S.rootFingerprint||S.math.trust.root;
 const result=S.checks.includes(id)?verifyDocument(d,D.certificates,root):null;
 const checked=result?signatureResult(id,result,S,D):D.archiveTheme?'<p class="small">'+e(NS('NS.SIGNATURE.PENDING'))+'</p>':'';
 const signer=D.archiveTheme?`Ключ подписи — ${d.signer}`:d.signer;
 const waiting=D.archiveTheme&&!S.completed.includes(1)&&id==='n17';
 const action=waiting?'':id==='n17'&&!S.rootFingerprint
  ? (D.archiveTheme?'<p>Сначала сверь отпечаток ROOT по '+(D.entryCapability===PAPER_CALLSIGN?'бумажной карте':'бумажному письму')+'.</p>':'<p>Сначала выберем исходный ключ по бумажному письму.</p>')
  : '<button data-verify="'+e(id)+'" data-text-id="RD.EVIDENCE.CHECK">Проверить подпись</button>';
 const status='<div '+(standalone?'id="signature-result" ':'')+'data-signature-result="'+e(id)+'" class="signature-result" tabindex="-1" aria-live="polite">'+checked+'</div>';
 const done=D.archiveTheme&&result?.valid;
 const pin='<button data-pin="'+e(id)+'" data-text-id="RD.EVIDENCE.PIN">На доску</button>';
 return '<footer class="signature-inspector" aria-label="Сведения о документе"><div class="signature-line">'+
  (done?status:action)+(D.archiveTheme&&d.type==='message'?'':'<span class="small">'+e(signer)+'</span>')+'</div>'+
  (done||waiting?'':status)+'<div class="signature-actions">'+(D.archiveTheme?(S.board.includes(id)?pinStatus(id,S):'<details class="af-pin"><summary>Действия с документом</summary>'+pin+'</details>'):pin)+'</div></footer>';
}
export function signatureResult(id,result,S,D){
 const scope=displaySignatureScope(id,result,D,S);
 const openingHold=id==='HOLD-04'&&!S.completed.includes(1);
 return signatureMarkup(result,D.archiveTheme,D.archiveTheme,openingHold)+(scope?'<p class="signature-context">'+e(scope)+'</p>':'');
}
export function displaySignatureScope(id,result,D,S){
 if(D.archiveTheme){
  if(!result.trusted)return '';
  if(['report-a','report-b'].includes(id)&&!S.completed.includes(4)&&!['report-a','report-b','archive-manifest'].every(key=>S.checks.includes(key)))return NS('NS.SIGNATURE.COPY');
  return '';
 }
 if(D.archiveTheme&&result.valid){
  if(id==='relay-original'||id==='relay-reserve')return RD('RD.SIGNATURE.ORDER_SCOPE');
  if(id==='report-a'||id==='report-b')return RD('RD.SIGNATURE.COPY_SCOPE');
 }
 return signatureContext(id,result);
}
function documentBody(id,S,D){const d=D.documents[id];if(d.type==='message')return orderLetter(id,S,D,key=>signedActions(key,S,D));if(d.type==='audit')return journalWorkspace(S,D,key=>signedActions(key,S,D,key==='audit-log'));let body;
 try{
  if(d.type==='notice'){const p=JSON.parse(d.payload);body='<article class="supply-notice"><span class="document-label">'+e(D.archiveTheme?'Разведкорпус · снабжение':p.id+' · ROOT')+'</span><h2>'+e(archiveTitle(id,D))+'</h2><p class="small">'+e(storyDisplay(p.issuedAt))+'</p><p>'+e(archiveDocumentText(id,p.text,D))+'</p></article>';}
  else if(d.type==='image'){const png=readPNG(bytesFromData(d.dataUrl)),p=JSON.parse(d.payload);body=`<figure class="photo-document">${id==='courtyard'&&D.capturePreview?'<span class="watch-capture">':''}<img ${id==='courtyard'&&D.capturePreview?'data-watch-art="capture-preview" ':''}src="${d.dataUrl}" alt="Сохранённый Моблитом снимок двора: дерево, скамья, стена вдали">${id==='courtyard'&&D.capturePreview?'</span>':''}<figcaption>${e(p.note)}</figcaption></figure><p class="small muted">PNG · ${png.width} × ${png.height} · ${png.bytes.toLocaleString('ru')} байт</p><details><summary>Дополнительные поля</summary><p>Посмотрим на данные, которые не попали в кадр.</p><button data-action="metadata">Прочитать метаданные</button><pre id="metadata-output" class="tool-output" role="status"></pre></details>`;}
  else if(d.type==='n17'){const p=JSON.parse(d.payload);body=`<div class="document-heading"><span>${e(p.id)} · ${e(p.source)}</span><h2>Записка без отправителя</h2></div><p class="warning-words">${e(archiveDocumentText(id,p.text,D))}</p><p>Метка времени: ${e(storyDisplay(p.timeStatus))}.</p>`;}
  else if(d.type==='manifest'){
   const p=JSON.parse(d.payload);
   body='<span class="document-label">Штабная опись · сохранённая Моблитом копия</span><h2>Исходные материалы</h2>'+
    documentFields([['Запись',p.record],['Кодировка и строки',`${p.encoding} · ${p.lineEndings} · последний перевод строки сохранён`],
     ['SHA-256',p.sha256,true],['Контакт',p.relayContact]]);
  }
  else if(d.type==='policy')body=warehouseOrder(JSON.parse(d.payload),D);
  else if(d.type==='cipher')body=`<span class="document-label">Ханджи · из записной книжки</span><h2>Незаконченный подсчёт</h2><pre class="cipher-slip">${e(d.payload.split('\n')[0])}</pre><p class="serif">${e(storyDisplay(d.payload.split('\n').slice(2).join('\n')))}</p><div class="margin-mark">A · B · C … Z</div>`;
  else {
   const details=structuredDocumentDetails(d,D,{
    trusted:S.checks.includes(id)&&verifyDocument(d,D.certificates,S.rootFingerprint).trusted,
    packageChecked:S.investigation.supply.checked
   });
   const content=details??(d.type==='portal'
    ?`<details class="document-source"><summary>Исходник страницы</summary><pre class="typed-document">${e(d.payload)}</pre></details>`
    :`<div class="document-prose">${e(storyDisplay(d.payload))}</div>`);
   body=`<div class="document-heading"><h2>${e(archiveTitle(id,D))}</h2></div>${content}`;
  }
 }catch{body=`<p>Документ не удалось прочитать. Можно проверить его подпись.</p>`;}
 return body+signedActions(id,S,D);
}
function noteBody(id,D){
 const n=ARCHIVE_NOTES[id];
 const labels={'levi-order':'Переданная записка','warm-two':'Приписка на конверте',
  'warm-four':'Донесение C-04','warm-seven':'Когда снабженцев отпустили','judge-memory':'Журнал архива','levi-memory':'Воспоминание'};
 const sketch=id==='levi-memory';
 const lines=sketch?[['',"Леви приложил кулак к сердцу Ханджи. Дальше лист пуст."]]:n.lines;
 return (n.art?art(D,n.art,'Ханджи проверяет заметки; Моблит сохраняет исходный снимок','notebook-art'):'')+'<span class="document-label">'+(labels[id]||'На полях записной книжки')+'</span><h2>'+e(n.title)+'</h2>'+lines.map(([who,line,textId])=>'<p'+(textId?' data-text-id="'+textId+'"':'')+' class="note-line">'+(who?'<span>'+e(who)+'</span>':'')+e(D.archiveTheme&&id==='levi-order'?NS('NS.C5.LEVI'):line)+'</p>').join('')+(sketch?'<p class="small muted">Авторская зарисовка</p>':n.note?'<p class="small muted">'+e(n.note)+'</p>':'')+(['warm-four','warm-seven','judge-memory','levi-memory'].includes(id)?'':'<p class="small muted">Архивный лист; приложен к делу</p>');
}
export function graphDrawing(nodes,edges,{label='Сеть сертификатов'}={}){
 const positions={ROOT:[140,90],RELAY:[140,270],U1:[540,70],U2:[750,230],U3:[390,260],AUDIT:[330,90],'ARCHIVIST-07':[330,270],'R-09':[740,65],A:[90,160],B:[235,75],C:[235,245],D:[420,160],E:[600,160],F:[780,160]};
 const visible=new Set(nodes),lines=edges.filter(([a,b])=>visible.has(a)&&visible.has(b)&&a!==b).map(([a,b])=>{const [x1,y1]=positions[a]||[60,60],[x2,y2]=positions[b]||[840,310],length=Math.hypot(x2-x1,y2-y1),cut=50;return `<line x1="${x1+(x2-x1)*cut/length}" y1="${y1+(y2-y1)*cut/length}" x2="${x2-(x2-x1)*cut/length}" y2="${y2-(y2-y1)*cut/length}" marker-end="url(#arrow)"/>`;}).join('');
 return `<svg class="working-graph" viewBox="0 0 900 350" role="img" aria-label="${e(label)}"><defs><marker id="arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0L8 4L0 8z"/></marker></defs><g class="graph-lines">${lines}</g><g>${nodes.map(id=>{const [x,y]=positions[id]||[80,320];return `<g transform="translate(${x} ${y})"><rect x="-45" y="-23" width="90" height="46" rx="8"/><text text-anchor="middle" y="6">${e(id)}</text></g>`;}).join('')}</g></svg>`;
}
function trustGraph(S,D){return trustWorkspace(S,D);}
function cipherLab(S,D){return notebookWorkspace(S,D,id=>signedActions(id,S,D,false));}
export function comparisonMarkup(D){return comparisonView(D,true);}
function comparison(S,D){return comparisonWorkspace(S,D,id=>signedActions(id,S,D,false));}
export function portalPage(D){const source=portalEvidence(D),parsed=new DOMParser().parseFromString(source,'text/html');return [...parsed.body.querySelectorAll('h1,p')].map(node=>`<${node.tagName.toLowerCase()}>${e(node.textContent)}</${node.tagName.toLowerCase()}>`).join('')||`<pre>${e(source)}</pre>`;}
export function portalTab(name,D){return name==='source'?`<pre>${e(storyDisplay(portalEvidence(D)).replace('migration note: убрать public ','Заметка о переносе: убрать общедоступную копию '))}</pre>`:name==='requests'?portalRequestDetails(JSON.parse(D.documents['portal-requests'].payload)):`<div class="portal-page">${portalPage(D)}</div>`;}
function portal(S,D){const tab=S.drafts.portal?.tab||'page';return `<div class="legacy-masthead"><span>Снабжение</span><small>Склад · прежний реестр выдачи</small></div><div class="tabs" role="tablist" aria-label="Портал">${[['page','Страница'],['source','Исходник'],['requests','Запросы']].map(([id,title])=>`<button role="tab" id="tab-${id}" aria-selected="${tab===id}" aria-controls="portal-content" data-tab="${id}">${title}</button>`).join('')}</div><div id="portal-content" role="tabpanel" aria-labelledby="tab-${tab}">${portalTab(tab,D)}</div><form id="portal-form" class="portal-address"><input type="hidden" name="tab" value="${tab}"><label class="field">Путь внутри портала<input name="path" type="text" placeholder="/index.html" autocomplete="off" maxlength="160" required></label><button type="submit">Открыть путь</button></form><pre id="portal-output" class="tool-output" role="status">Здесь можно открыть путь внутри старого портала.</pre><details><summary>Испытать найденный токен</summary><form id="legacy-form"><label class="field">Резервный токен<input name="token" type="text" maxlength="120" autocomplete="off" required></label><label class="choice"><input name="P" type="checkbox">Действительный основной пропуск P</label><label class="choice"><input name="S" type="checkbox">Обычное разрешение снабжения S</label><button type="submit">Проверить вход</button></form><pre id="legacy-output" class="tool-output" role="status"></pre><p class="small">R определяется токеном и его отзывом, а не переключателем.</p></details>`;}
function logicLab(S,D){return logicWorkspace(S,D,truthTable);}
export function truthTable(rows){return rows.length?`<div class="table-wrap"><table class="truth-table"><caption>Результат твоего эксперимента на восьми комбинациях</caption><thead><tr><th>P</th><th>S</th><th>R</th><th>Старое</th><th>Твоё</th><th>По приказу</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${Number(r.P)}</td><td>${Number(r.S)}</td><td>${Number(r.R)}</td><td>${Number(r.old)}</td><td>${Number(r.proposed)}</td><td>${Number(r.required)}${r.proposed!==r.required?' · несовпадение':''}</td></tr>`).join('')}</tbody></table></div>`:'';}
function recovery(S,D){return recoveryWorkspace(S,graphDrawing,D);}
function paths(S,D){
 const link='<button class="text-button" data-open="n17">К записке N-17</button>';
 const finale=D.archiveTheme?finaleDeskButton(S):'';
 const footer=finale?'<div class="paths-finale">'+link+finale+'</div>':link;
 const p=JSON.parse(D.documents.n17.payload),lines=S.finaleConfirmed?EPILOGUE_MESSAGES.slice(0,2):PATHS_DIALOGUE;
 return '<div class="paths-stage" '+(D.archiveTheme?'data-watch-art="paths"':'style="--paths-art:url('+D.art.paths+')"')+'><div class="paths-distance" aria-hidden="true"></div><div class="paths-copy"><p class="paths-overline">Пути · ключ R-09</p><h2>По другую сторону стола</h2>'+lines.map(line=>'<p class="paths-line"><span>'+e(SPEAKERS[line.speakerId].short)+'</span>'+e(D.archiveTheme&&line.text===T('C8.erenReply')?"Да. Видишь, где она лежит?":storyDisplay(line.text))+'</p>').join('')+'<div class="actions">'+(S.finaleConfirmed?'':'<button class="primary" data-action="loop">Оставить эту записку</button>')+'<button data-action="jump-n17">Перечитать начало</button></div>'+'<div class="paths-first-table" aria-label="Стол первого разговора"><span class="paths-first-folder" aria-hidden="true">Снабжение</span><div class="first-scene-note" data-note-id="N-17" data-document-id="'+e(D.documents.n17.id)+'"><span>Тот же лист · N-17</span><p>'+e(storyDisplay(p.text))+'</p></div></div>'+footer+'</div></div>';
}
export const finalLetter=renderFinalLetter;
function investigationBoard(S,D){
 const position=id=>S.boardPositions[id]||{x:0,y:0};
 const cards=S.board.filter(id=>!priorSupplySource(id)).sort((a,b)=>position(a).y-position(b).y||position(a).x-position(b).x);
 return `<h2>Доска расследования</h2><p>Разложи улики на доске. Их можно перечитать в любой момент.</p>
 <div class="board investigation-board">${cards.map(id=>{
  const {x,y}=position(id),title=e(archiveTitle(id,D)),number=filingNumber(id,D);
  const moves=[['left','влево','←',x===0],['right','вправо','→',x===10],['up','вверх','↑',y===0],['down','вниз','↓',y===10]];
  return `<article data-board-card="${e(id)}" style="--board-x:${x};--board-y:${y}">
   <h3><button class="af-card" data-open="${e(id)}" aria-label="Перечитать «${title}»">${number?`<span class="document-label">${e(number)}</span>`:''}${title}</button></h3>
   <details name="card-tools"><summary aria-label="Положение и снятие · ${title}">Действия</summary>
   <div class="actions"><button data-unpin="${e(id)}" aria-label="Снять с доски «${title}»">Снять с доски</button></div>
   <div class="board-controls">${moves.map(([dir,name,arrow,disabled])=>
    `<button data-move="${e(id)}:${dir}" aria-label="Переместить «${title}» ${name}" title="Переместить ${name}" ${disabled?'disabled':''}>${arrow}</button>`
   ).join('')}</div></details></article>`;
 }).join('')||'<p>Открой документ и нажми <em class="action-label">На доску</em>, чтобы прикрепить его сюда.</p>'}</div>`;
}
// A route key may identify a screen without ever appearing on the exhibit.
const archiveNumbers={
 n17:'N-17',courtyard:'Q-17','relay-original':'04 / A','relay-reserve':'04 / B','report-a':'C-04 / A','report-b':'C-04 / B',
 'HOLD-04':'HOLD-04','RELEASE-04':'RELEASE-04','AUTH-04':'AUTH-04',r12:'r12',
};
function filingNumber(id,D) {
 if(id==='audit-log')return C5W('C5W.HEADER');
 if(id==='route-sheet'){
  try{return JSON.parse(D.documents[id].payload).id;}catch{return '';}
 }
 return archiveNumbers[id]||'';
}

// Keep a direct exit on work surfaces where returning to the desk would leave a draft.
const saveWorkspaces=new Set(['trust-graph','map','courtyard','cipher-lab','comparison','audit-log',
 'portal-workspace','logic-lab','recovery-plan','paths-workspace','final-letter']);
export function workspace(id,S,D,options){
 let body='',surface='working';
 if(D.archiveTheme&&(id==='orders-workspace'||priorSupplySource(id))){
  // The live warehouse is mounted by messenger. Never render an old puzzle on a stale link.
  body=S.investigation.noteSaved?'<button data-open="orders-workspace">'+e(cargoLink(S))+'</button>':'';
  surface='paper';
 }
 else if(id==='orders-workspace'){body=ordersWorkspace(S,D);surface='paper orders';}
 else if(id==='trust-graph'){body=trustDesk(S,D,options);surface='network';}
 else if(id==='courtyard'){body=photoDesk(S,D);surface='paper photo';}
 else if(id==='map'){body=mapDesk(S,D);surface='paper map';}
 else if(id==='n17'){body=(D.archiveTheme?noteFolio:noteDesk)(S,D,key=>signedActions(key,S,D));surface='paper note';}
 else if(id==='comparison'){body=(D.archiveTheme?reportFolio:reportDesk)(S,D,key=>signedActions(key,S,D,false));surface='comparison';}
 else if(id==='audit-log'){body=(D.archiveTheme?timeDesk:auditDesk)(S,D,options);surface='journal';}
 else if(id==='portal-workspace'){body=D.archiveTheme?experimentDesk(S,D,{...options,id}):portalDesk(S,D);surface='portal';}
 else if(D.documents[id]){body=documentBody(id,S,D);surface=D.documents[id].type==='message'?'order':D.documents[id].type==='audit'?'journal':D.documents[id].type==='image'?'photo':'paper';}
 else if(ARCHIVE_NOTES[id]){body=noteBody(id,D);surface='note';}
 else if(id==='trust-graph'){body=trustGraph(S,D);surface='network';}
 else if(id==='map'){body='<section class="field-map"><header><span class="document-label">Полевой чертёж разведкорпуса</span><h2>Карта постов трёх стен</h2><p>Точки обозначают посты. На бумаге — те же значения.</p></header><div class="map-drawing">'+wallMapSVG()+'</div><aside class="map-key"><h3>Как читать карту</h3>'+wallMapLegend()+'<details open><summary>Текстовая таблица карты</summary>'+wallMapTable()+'</details></aside></section>';surface='paper map';}
 else if(id==='cipher-lab'){body=(D.archiveTheme?'':lessonOffer(id,S))+cipherLab(S,D);surface='notebook';}
 else if(id==='comparison'){body=comparison(S,D);surface='comparison';}
 else if(id==='portal-workspace'){body=portal(S,D);surface='portal';}
 else if(id==='logic-lab'&&D.archiveTheme){body=experimentDesk(S,D,{...options,id});surface='logic';}
 else if(id==='logic-lab'){body=lessonOffer(id,S)+logicLab(S,D)+'<footer class="source-decision">'+(D.archiveTheme?'':'<p>Проект ещё не применяется. Результаты копии, сопоставления и опыта сохранены рядом.</p>')+'<button class="primary" data-action="logic-finish" '+(!S.math.logic.verified||!S.math.logic.counterexample||S.completed.includes(6)?'disabled':'')+'>Сохранить проект и перейти к восстановлению</button>'+feedbackSlot('investigation-feedback')+'</footer>';surface='logic';}
 else if(id==='recovery-plan'){body=D.archiveTheme?planDesk(S,D):lessonOffer(id,S)+recovery(S,D);surface='recovery';}
 else if(id==='paths-workspace'){body=paths(S,D);surface='paths';}
 else if(id==='final-letter'){body=finalLetter(S,D);surface='paper personal';}
 else if(id==='archive'&&D.archiveTheme){body=archiveFolder(S,D);surface='folder';}
 else if(id==='archive')body=`<h2>Материалы дела</h2><p>Здесь собраны найденные документы.</p>${D.archiveTheme&&!S.investigation.noteSaved?'<p>'+(S.board.length?'Документ закреплён. ':'')+'Доска откроется, когда сохранишь записку из папки.</p>':`<p>На доске — закреплённые улики. Подшитые дела можно перечитать за столом.</p><div class="actions archive-tools"><button data-open="board">Доска расследования</button><button data-open="terminal">Терминал архива</button>${D.archiveTheme?'':'<button data-action="guide">Памятка</button>'}</div>`}<div class="attachment-list">${S.foundArtifacts.map(id=>attachmentLink(id,D)).join('')}</div>`;
 else if(id==='board'&&D.archiveTheme)body=investigationBoard(S,D);
 else if(id==='board')body=`<h2>Доска расследования</h2><p>Здесь можно разложить найденные улики и вернуться к любой из них.</p><div class="board">${S.board.length?S.board.map(id=>`<article><h3>${e(archiveTitle(id,D))}</h3><button data-open="${e(id)}">Перечитать</button><div class="board-controls">${['left','right','up','down'].map((dir,n)=>`<button data-move="${id}:${dir}" aria-label="Переместить «${e(archiveTitle(id,D))}» ${['влево','вправо','вверх','вниз'][n]}">${['←','→','↑','↓'][n]}</button>`).join('')}<button data-unpin="${id}">Убрать</button></div><small>Положение ${S.boardPositions[id].x}, ${S.boardPositions[id].y}</small></article>`).join(''):'<p>Добавляй сюда документы кнопкой <em class="action-label">На доску</em>.</p>'}</div>`;
 else if(id==='terminal')body='<h2>Терминал архива</h2><p>Введи <code>help</code>, чтобы увидеть доступные сейчас команды архива. Все задачи можно решить и за столом.</p><pre id="terminal-log" class="terminal-log" role="log"></pre><form id="terminal-form"><label class="field">Команда<input name="command" type="text" maxlength="2000" autocomplete="off" required></label><button type="submit">Выполнить</button></form>';
 else if(id==='music')body='<h2>Передышка</h2><p>Вернувшись к разговору, ты услышишь музыку этой сцены.</p>'+D.media.music.map(track=>'<button class="music-track" data-track="'+e(track.id)+'">'+e(track.title)+'</button>').join('');
 const meta=attachmentMeta(id,D);
 const archiveNumber=D.archiveTheme&&!priorSupplySource(id)&&D.documents[id]&&filingNumber(id,D);
 const fromCargo=D.archiveTheme&&options?.caller==='orders-workspace'&&!S.completed.includes(1);
 const previous=options?.hasCaller?'<button type="button" class="player-action" data-action="back-to-caller">← '+(fromCargo?'Вернуться на склад':'Назад')+'</button>':'';
 const back=previous+'<button type="button" class="player-action" data-action="return-chat"'+(ARCHIVE_NOTES[id]?.openId?' data-text-id="WARM.CLOSE"':'')+'>← Вернуться к переписке</button>';
 const heading=D.archiveTheme
  ? '<div class="attachment-controls">'+back+(saveWorkspaces.has(id)||id==='n17'&&(!S.investigation.noteSaved||notePending(S))?saveAndExitButton:'')+'</div>'+(archiveNumber?'<span class="archive-number">'+e(archiveNumber)+'</span>':'')
  : back+'<span>'+e(meta.kind)+'</span>';
 return `<section id="attachment-panel" class="attachment-panel surface-${surface}" data-workspace="${e(id)}" aria-label="${e(meta.title)}"><header class="attachment-header">${heading}</header><div class="attachment-body">${body}</div></section>`;
}
