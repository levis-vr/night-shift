import {C5W} from '../content/audit-writing.js';
import {auditSourceId,supportsClarity} from './new-player-clarity.js';
import {NS} from '../content/night-shift-writing.js';
import {CL} from '../content/new-player-clarity-writing.js';
import {clearFeedback,e,bytesFromData,focusSection} from './html.js';
import {archiveDialogue,archiveTitle} from './archive-display.js';
import {rememberRecapProof} from '../engine/recap-proofs.js';
import {discover,addFact,unlockedChapter,normalize} from '../engine/state.js';
import {inspectOrder,postCode,auditComparison,validLegacyExperiment,orderProof,auditStages,AUDIT_SOURCES} from '../engine/investigation.js';
import {backupEvidence} from '../tools/evidence.js';
import {virtualRequest,legacyLogin,readPNG} from '../tools/tools.js';
import {hashBytes,verifyDocument} from '../crypto/verify.js';
import {captureCounterexample,testLogicProject} from '../engine/math-state.js';
import {isCounterexample} from '../math/logic.js';
import {BACKUP_PATH} from '../content/chapters.js';
import {EVENT_DIALOGUE} from '../content/dialogue.js';
import {T} from '../content/scenario-rework.js';

// The route grows above the rebuilt table. Correct only the clipped edge after restoreReading.
function revealPickedTablePost(id){
 const button=document.querySelector('[data-post-table][open] button[data-map-post-table="'+CSS.escape(id)+'"]');
 const pane=button?.closest('.attachment-body');
 if(!pane)return;
 // A tap need not focus a button in WebKit. Always restore the table control, never its SVG twin.
 if(document.activeElement!==button)button.focus({preventScroll:true});
 const frame=pane.getBoundingClientRect(),rect=button.getBoundingClientRect();
 const header=pane.parentElement.querySelector('.attachment-header');
 const start=frame.top+pane.clientTop;
 const top=Math.max(0,start,header?.getBoundingClientRect().bottom??0);
 const bottom=Math.min(innerHeight,start+pane.clientHeight);
 const style=getComputedStyle(button);
 const ring=Math.max(0,parseFloat(style.outlineWidth)+parseFloat(style.outlineOffset));
 if(rect.bottom+ring>bottom)pane.scrollTop+=Math.ceil(rect.bottom+ring-bottom);
 else if(rect.top-ring<top)pane.scrollTop-=Math.ceil(top-rect.top+ring);
}

// Tool actions commit synchronously; animation never decides whether an action happened.
export function installInvestigation(ctx){
 const {data:D,getState,capture,render,persist,open,submit,feedback,toast,verify,showDialog,motion}=ctx;
 let observedState=getState(),shownEvents=new Set(observedState.investigation.events);
 let openingPaths=false;
 async function preserveNote(S){
  const answer={conclusion:'preserve'},presentation={stay:true,action:'branch-ready'};
  if(!ctx.confirmPaths){submit(8,answer,presentation);return;}
  if(openingPaths)return;
  const alreadySaved=S.branchReady;
  if(!alreadySaved&&!submit(8,answer,presentation)?.ok)return;
  openingPaths=true;
  const control=document.querySelector('[data-action="note-preserve"]');
  const pending=document.getElementById('paths-save-status');
  if(!alreadySaved&&control){control.dataset.textId='CL.C8.ONE_SAVE_OPEN';control.textContent=CL('CL.C8.ONE_SAVE_OPEN');}
  control?.setAttribute('aria-disabled','true');
  if(pending&&!alreadySaved)pending.hidden=false;
  try{
   const confirmed=await ctx.confirmPaths();
   if(confirmed&&getState()===S&&S.chat.attachment==='n17'&&control?.isConnected){
    open('paths-workspace');
    focusSection('[data-workspace="paths-workspace"] h2');
   }
  }finally{
   openingPaths=false;
   if(pending)pending.hidden=true;
   if(control?.isConnected){
    control.removeAttribute('aria-disabled');
    if(S.branchReady){control.dataset.textId='CL.C8.ONE_REOPEN';control.textContent=CL('CL.C8.ONE_REOPEN');}
    control.focus({preventScroll:true});
   }
  }
 }
 function emit(id){const S=getState();if(!S.investigation.events.includes(id))S.investigation.events.push(id);persist();}
 function sceneEvent(id){const current=getState();if(observedState!==current){observedState=current;shownEvents=new Set(current.investigation.events);}if(shownEvents.has(id))return;shownEvents.add(id);emit(id);const all=EVENT_DIALOGUE[id];
 if(!all||D.archiveTheme&&['C3.folder-open','C6.linked','C8.checked'].includes(id))return;
 const lines=all.map(line=>({...line,text:D.archiveTheme?archiveDialogue(line,current,D):line.text})).filter(line=>line.text);
 if(!lines.length)return;let out=document.querySelector('.tool-conversation');if(!out){out=document.createElement('aside');out.className='tool-conversation';out.setAttribute('role','status');document.querySelector('.attachment-body')?.append(out);}out.innerHTML=lines.map(line=>'<p><span>'+({hange:'Ханджи',moblit:'Моблит',levi:'Леви',eren:'Эрен'}[line.speakerId]||'Армин')+'</span>'+e(line.text)+'</p>').join('');motion.play(out,[{opacity:.2,transform:'translateY(8px)'},{opacity:1,transform:'translateY(0)'}],180,'tool-reaction');}
 function checkCipher(){
  const S=getState(),memory=S.drafts.cipher?.memory;
  // Reading is durable. A previously visited sheet is not the current choice.
  if(unlockedChapter(S)!==3||!S.facts.includes('cipher-nine')||memory!=='4'||!S.investigation.memories.includes(Number(memory)))return;
  submit(3,{memory},{stay:true,action:'memory-found'});
 }
 function request(path){
  const S=getState();capture();S.drafts.portal={...S.drafts.portal,path};if(!path.startsWith('/')){feedback('portal-output','Здесь нужен путь внутри архива, начинающийся с /.');return;}const r=virtualRequest(path,S.incident,D);
  if(r.status===200&&path===BACKUP_PATH){discover(S,'backup',D);addFact(S,'backup-open');emit('C6.backup');render(false,'document-open');sceneEvent('C6.backup');}
  const out=document.getElementById('portal-output');if(out){out.hidden=false;out.textContent=r.status===404?'Такого файла в архиве нет.':'Статус '+r.status+'\n'+r.body;}persist();
 }
 let lastExperiment=null;
 document.addEventListener('submit',event=>{
  const form=event.target;if(!(form instanceof HTMLFormElement))return;
  if(!['portal-form','legacy-form','logic-form'].includes(form.id))return;
  event.preventDefault();event.stopImmediatePropagation();capture();const S=getState(),fd=new FormData(form);
  if(form.id==='portal-form'){request(String(fd.get('path')||'').trim());return;}
  if(form.id==='legacy-form'){
   const old={...S.incident,...(S.completed.includes(6)?{reserveRevoked:false,ruleClosed:false,accessFormula:''}:{})};
   lastExperiment=legacyLogin(String(fd.get('token')||'').trim(),old,D,{P:fd.has('P'),S:fd.has('S')});
   const v=lastExperiment.values,r=lastExperiment;S.math.logic.experiment={...v};emit('C6.tried');
   form.dispatchEvent(new CustomEvent('nw-access',{detail:r.accepted}));
   document.getElementById('legacy-output').hidden=false;document.getElementById('legacy-output').textContent='P='+Number(v.P)+' S='+Number(v.S)+' R='+Number(v.R)+'\nСтарый вход: '+(r.accepted?'разрешён, роль '+r.role:'запрещён')+'\n'+(isCounterexample(v)?'Приказ: вход запрещён — нет основного пропуска.':'При этих условиях старое правило и приказ дают одинаковый результат. Можно изменить условия и проверить ещё раз.')+(v.R?'':'\nТокен не предъявлен или не распознан: R = нет.');
   rememberRecapProof(S,D,'legacy');if(!D.archiveTheme&&isCounterexample(v))sceneEvent('C6.experiment');motion.play(document.getElementById('legacy-output'),[{opacity:.4},{opacity:1}],180,'legacy-result');persist();return;
  }
  if(form.id==='logic-form'){
   if(S.completed.includes(6))return;
   const result=testLogicProject(S,String(fd.get('formula')||''));persist();render(false,'logic-results');
   const bad=S.math.logic.rows.find(row=>row.proposed!==row.required);let why=result.message;
   if(bad){why='P='+Number(bad.P)+', S='+Number(bad.S)+', R='+Number(bad.R)+'. Армин: '+(bad.proposed?(bad.P?'Пропуск есть, но нет ни разрешения снабжения, ни резервного токена. А вход открыт':T('C6.allowWrong')):T('C6.denyWrong'));}
   if(!D.archiveTheme||!result.ok)feedback('logic-feedback',why,result.ok);return;
  }
 },true);
 document.addEventListener('input',event=>{if(event.target.closest('#legacy-form')){lastExperiment=null;clearFeedback('legacy-output','counterexample-feedback');}if(event.target.closest('#portal-form'))clearFeedback('portal-output');});
 document.addEventListener('click',event=>{
  const button=event.target.closest('button,[data-map-post]');if(!button||button.disabled)return;
  const S=getState(),i=S.investigation,a=button.dataset.action;
  const consume=()=>{event.preventDefault();event.stopImmediatePropagation();capture();motion.cancel();};
  if(button.dataset.mapPost){
   consume();if(unlockedChapter(S)!==2)return;
   if(i.posts.length>=3){toast('Выбраны три поста. Можно убрать позицию или очистить выбор.');return;}
   const id=button.dataset.mapPost;
   if(!i.posts.includes(id))i.posts.push(id);
   render(false,'map-pick');
   if(button.dataset.mapPostTable)revealPickedTablePost(id);
   return;
  }
  if(button.dataset.mapRemove!==undefined){consume();if(!S.completed.includes(2))i.posts.splice(Number(button.dataset.mapRemove),1);render(false,'map-pick');return;}
  if(button.dataset.selectOrder){consume();S.math.trust.message=button.dataset.selectOrder;S.math.trust.path=[...(i.orderProofs[button.dataset.selectOrder]?.path||[])];S.math.trust.verified=false;render(false);focusSection('.chain-step h3');return;}
  if(button.dataset.auditStage){consume();const stage=Number(button.dataset.auditStage);if(auditStages(S)[stage-1])ctx.auditStage(stage);return;}
  if(button.dataset.orderChoice){consume();submit(1,{root:S.rootFingerprint,message:button.dataset.orderChoice,path:i.orderProofs['relay-original']?.path||[]},{stay:true,action:'orders-filed'});return;}
  if(button.dataset.reportSource){consume();if(S.completed.includes(4))return;i.reportSource=button.dataset.reportSource;render(false,'report-choice');return;}
  if(button.dataset.auditChange!==undefined||button.dataset.auditTime!==undefined){
   consume();if(S.completed.includes(5))return;
   const key=button.dataset.auditChange!==undefined?'auditEvents':'auditPair',n=Number(button.dataset.auditChange??button.dataset.auditTime),arr=i[key];
   const replacing=!arr.includes(n)&&arr.length===2;
   if(arr.includes(n))arr.splice(arr.indexOf(n),1);else{if(replacing)arr.shift();arr.push(n);}
   render(false,'timeline-compare');
   if(replacing&&key==='auditEvents'&&supportsClarity(D))toast(C5W('C5W.SELECTION.REPLACED'),'C5W.SELECTION.REPLACED');
   if(key==='auditPair'&&auditComparison(S,D).ok&&AUDIT_SOURCES.every(id=>S.checks.includes(id)&&verifyDocument(D.documents[id],D.certificates,S.rootFingerprint).trusted))sceneEvent('C5.compared');
   return;
  }
  if(button.dataset.investigateSession){
   consume();if(S.completed.includes(5))return;
   const session=button.dataset.investigateSession;
   if(supportsClarity(D)&&i.session===session)return;
   i.session=session;discover(S,'access-policy',D);render(false,'timeline-select');
   if(supportsClarity(D)){
    const id=session==='S-16'?'C5W.TWO.READ_ONLY':session==='S-20'?'C5W.TWO.BACKUP':'';
    const target=document.getElementById('audit-session-feedback');
    if(id&&target){
     const speaker=document.createElement('span'),line=document.createElement('p');
     speaker.className='message-author';speaker.textContent='Армин';line.textContent=C5W(id);
     target.dataset.textId=id;target.hidden=false;target.replaceChildren(speaker,line);
    }
   }else{
    if(session==='S-20')feedback('investigation-feedback','Армин: '+T('C5.routine'));
    if(session==='S-16')feedback('investigation-feedback','Армин: '+T('C5.readOnly'));
   }
   return;
  }
  if(button.dataset.portalPath){consume();request(button.dataset.portalPath);return;}
  if(button.dataset.portalStage){consume();const stage=Number(button.dataset.portalStage),ok=stage===1||stage===2&&S.facts.includes('backup-open')||stage===3&&i.events.includes('C6.linked')||stage===4&&S.math.logic.counterexample;if(ok){ctx.portalStage(stage);if(stage===4)sceneEvent('C6.project');}return;}
  if(button.dataset.backupField){consume();const key=button.dataset.backupField;if(key==='credentialId'){clearFeedback('portal-link-feedback');emit('C6.number-selected');}else feedback('portal-link-feedback',D.archiveTheme?NS('NS.C6.WRONG.FIELD'):'Выбрано значение токена. Для сопоставления нужен номер доступа — поле credentialId.');const out=document.getElementById('credential-selection');if(out&&key==='credentialId')out.textContent='Выбран номер доступа из копии.';return;}
  if(button.dataset.requestCredential){consume();clearFeedback('portal-link-feedback');emit('C6.request-selected');const out=document.getElementById('credential-selection');if(out)out.textContent+=' Выбран номер доступа из запросов.';return;}
  if(button.dataset.tab&&S.chat.attachment==='portal-workspace'){consume();S.drafts.portal={...S.drafts.portal,tab:button.dataset.tab};render(false,'portal-step');return;}
  const actions=['compare-order-results','save-note','orders-reveal','root-use','root-manual','path-check','map-undo','map-clear','map-open','manifest-compare','report-finish','audit-verify','audit-finish','portal-link','token-present','token-remove','request-conditions','save-experiment','logic-finish','note-verify','note-preserve','memory-folder','cipher-original','metadata','execution-start'];
  if(!actions.includes(a))return;
  consume();
  if(a==='compare-order-results'){focusSection('.order-decision h3');return;}
  if(a==='save-note'){i.noteSaved=true;ctx.toChat({reveal:true});return;}
  if(a==='orders-reveal'){i.ordersOpen=true;emit('C1.revealed');render(false,'orders-unfold');sceneEvent('C1.revealed');return;}
  if(a==='root-use'||a==='root-manual'){
   const root=a==='root-manual'?document.getElementById('root-manual').value.replace(/\s/g,'').toLowerCase():S.math.trust.root;
   if(root!==D.rootFingerprint){feedback('root-feedback','Этот отпечаток отличается от отпечатка выпуска в бумажном письме. Сверь группы символов и номер комплекта.');return;}
   S.math.trust.root=root;S.rootFingerprint=root;render(false,'root-chosen');feedback('root-feedback','Исходный ключ выбран по бумажному письму.',true);document.querySelector('.chain-step')?.scrollIntoView({block:'start'});return;
  }
  if(a==='path-check'){
   const id=S.math.trust.message,eventId=id==='relay-original'&&orderProof(S,'relay-reserve',D)?'C1.checkedA.afterB':id==='relay-original'?'C1.checkedA':'C1.checkedB';discover(S,id,D);const r=inspectOrder(S,id,D);if(r.signature?.valid)verify(id);
   if(r.ok){if(id==='relay-original')S.math.trust.verified=r.route.ok;emit(eventId);}
   render(false,'graph-verified');feedback('path-feedback',r.ok?(id==='relay-original'?'Подпись и связь с исходным ключом подтверждены.':((r.route?.cycle?r.route.message+' ':'')+'Подпись верна; проверена вся сеть. Пути от исходного ключа к отправителю B нет.')):r.message,r.ok);motion.verifyGraph(S.math.trust.path,r.route);
   if(r.ok){sceneEvent(eventId);document.querySelector('.trust-next')?.scrollIntoView({block:'nearest'});}return;
  }
  if(a==='map-undo'||a==='map-clear'){if(!S.completed.includes(2))i.posts=a==='map-clear'?[]:i.posts.slice(0,-1);render(false,'map-pick');return;}
  if(a==='map-open'){submit(2,{code:postCode(i.posts)},{stay:true,action:'case-envelope-open'});return;}
  if(a==='metadata'){
   try{const d=D.documents.courtyard,bytes=bytesFromData(d.dataUrl),png=readPNG(bytes);document.getElementById('metadata-output').textContent=png.fields.map(f=>f.key+': '+f.text).join('\n')||'Текстовых полей нет.';if(hashBytes(bytes)===d.byteHash&&png.fields.some(f=>f.key==='ArchiveRecord')){discover(S,'courtyard',D);addFact(S,'metadata-read');emit('C2.metadata');render(false,'metadata-open');sceneEvent('C2.metadata');}persist();}catch(error){feedback('metadata-output',error.message);}return;
  }
  if(a==='memory-folder'){emit('C3.folder-open');render(false,'memory-open');sceneEvent('C3.folder-open');return;}
  if(a==='cipher-original'){const f=document.getElementById('cipher-form'),source=D.documents['cipher-note'].payload.split('\n')[0],changed=f.elements.cipher.value!==source;f.elements.cipher.value=source;ctx.updateCipher();capture();persist();const out=document.getElementById('cipher-reset-feedback');if(out)out.textContent=changed?'Текст из книжки восстановлен. Выбранный сдвиг сохранён.':'Здесь уже записан текст из книжки. Выбранный сдвиг сохранён.';motion.play(f.elements.cipher,[{backgroundColor:'#e1d5b7'},{backgroundColor:'#f6efe1'}],180,'notebook-text-restored');return;}
  if(a==='manifest-compare'){const ids=['archive-manifest','report-a','report-b'],ok=ids.every(id=>verify(id).trusted);if(ok){S.drafts.comparison={...S.drafts.comparison,manifest:'1'};rememberRecapProof(S,D,'match');}render(false,'comparison-result');if(ok){sceneEvent('C4.manifest');sceneEvent('C4.signatures');}feedback('manifest-feedback',ok?"Проверили подписи на описи и обеих копиях. Отпечатки сверены.":"Не удалось подтвердить подлинность всех трёх документов. Выбрать копию пока нельзя.",ok);return;}
  if(a==='report-finish'){const keep=i.reportSource;submit(4,{keep,isolate:keep==='report-a'?'report-b':'report-a'},{stay:true,action:'report-filed'});return;}
  if(a==='audit-verify'){
   discover(S,'access-policy',D);
   const failed=AUDIT_SOURCES.filter(id=>!verify(id).trusted),ok=failed.length===0;
   render(false);
   if(supportsClarity(D)){
    for(const id of failed){
     const status=document.querySelector('[data-audit-source="'+id+'"] small [data-text-id]');
     if(status){status.dataset.textId='C5W.SOURCE.FAILED';status.textContent=C5W('C5W.SOURCE.FAILED');}
    }
    if(!ok){
     const id='C5W.SOURCES.ERROR';
     feedback('audit-feedback',C5W(id,{title:C5W(auditSourceId(failed[0]))}),false,id);
    }
   }else feedback('audit-feedback',ok?'Подписи и цепочки всех трёх источников подтверждены.':D.archiveTheme?
    NS('NS.C5.MISSING.SOURCE',{title:archiveTitle(failed[0],D)}):'Проверка источников не завершена. Результат указан у каждого листа.',ok);
   if(ok&&auditComparison(S,D).ok)sceneEvent('C5.compared');
   return;
  }
  if(a==='audit-finish'){
   const conclusion=document.getElementById('audit-conclusion').value;
   if(supportsClarity(D)&&!conclusion){const id='C5W.FOUR.EMPTY';feedback('investigation-feedback',C5W(id),false,id);return;}
   submit(5,{session:i.session,conclusion},{stay:true,action:'audit-filed'});return;
  }
  if(a==='portal-link'){
   if(!i.events.includes('C6.number-selected')||!i.events.includes('C6.request-selected')){feedback('portal-link-feedback','Выбери номер доступа в обоих источниках.');return;}
   const b=backupEvidence(D),r=JSON.parse(D.documents['portal-requests'].payload);discover(S,'portal-requests',D);addFact(S,'portal-requests');const ok=['backup','portal-requests'].every(id=>verify(id).trusted)&&b.credentialId===r.credentialId;
   if(ok){emit('C6.linked');render(false,'access-linked');sceneEvent('C6.linked');}else feedback('portal-link-feedback','Номера доступа или подтверждённые источники не совпали.');return;
  }
  if(['token-present','token-remove','request-conditions'].includes(a)){
   const form=document.getElementById('legacy-form');if(a==='token-present')form.elements.token.value=backupEvidence(D).legacyToken;if(a==='token-remove')form.elements.token.value='';if(a==='request-conditions'){const r=JSON.parse(D.documents['portal-requests'].payload);form.elements.P.checked=r.conditions.P;form.elements.S.checked=r.conditions.S;form.elements.token.value=r.conditions.R?backupEvidence(D).legacyToken:'';}form.dispatchEvent(new CustomEvent('nw-access',{detail:null}));lastExperiment=null;clearFeedback('legacy-output','counterexample-feedback');capture();persist();return;
  }
  if(a==='save-experiment'){
   const current=legacyLogin(S.drafts.legacy?.token||'',{...S.incident,reserveRevoked:false,ruleClosed:false,accessFormula:''},D,{P:!!S.drafts.legacy?.P?.length,S:!!S.drafts.legacy?.S?.length});
   if(!lastExperiment||JSON.stringify(current.values)!==JSON.stringify(lastExperiment.values)||!isCounterexample(current.values)){feedback('counterexample-feedback','Сначала вычисли опыт с текущими условиями, в котором старый вход нарушает приказ.');return;}
   if(!S.checks.includes('access-requirement')||!verifyDocument(D.documents['access-requirement'],D.certificates,S.rootFingerprint).trusted){feedback('counterexample-feedback','Сначала проверь подпись приказа о доступе рядом с опытом.');return;}
   const result=captureCounterexample(S,current.values);if(result.ok){i.legacyTested=true;emit('C6.experiment');render(false,'experiment-saved');if(D.archiveTheme)sceneEvent('C6.experiment');}feedback('counterexample-feedback',result.message,result.ok);return;
  }
  if(a==='logic-finish'){submit(6,{path:BACKUP_PATH,credential:backupEvidence(D).credentialId},{stay:true,action:'project-saved'});return;}
  if(a==='execution-start'){emit('C7.execution');render(false,'recovery-phase');sceneEvent('C7.execution');return;}
  if(a==='note-verify'){
   const signatures=['n17','audit-log'].every(id=>verify(id).trusted),ok=signatures&&JSON.parse(D.documents['audit-log'].payload).n17Changes.length===0;for(const key of ['note-signature','note-chain','note-audit'])rememberRecapProof(S,D,key);if(ok)emit('C8.checked');render(false,'note-checked');if(!D.archiveTheme||!ok)feedback('note-feedback',ok?'Источник записи подтверждён; в этой выписке нет её изменения.':signatures?"В выписке есть изменения N-17. Проверка не пройдена.":"Не удалось подтвердить обе подписи. Сохранить результат пока нельзя.",ok);if(ok){sceneEvent('C8.checked');if(D.archiveTheme)focusSection('[data-text-id="NS.C8.RESULT"]');}return;}
  if(a==='note-preserve'){void preserveNote(S);return;}
 },true);
 document.addEventListener('toggle',event=>{
  const list=event.target;
  if(list instanceof HTMLDetailsElement&&list.open&&list.classList.contains('notebook-powers'))list.scrollIntoView({block:'nearest',behavior:'instant'});
 },true);
 document.addEventListener('keydown',event=>{if(event.target.matches('[data-map-post]')&&['Enter',' '].includes(event.key)){event.preventDefault();event.target.dispatchEvent(new MouseEvent('click',{bubbles:true}));}});
 return {emit,sceneEvent,checkCipher};
}
