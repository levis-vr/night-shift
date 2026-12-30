import {notePending,legacyOpening,openingView,noteAcknowledged,noteInterrupted} from './opening-note.js';
import {cargoPage,cargoDesk,cargoRoute,oldSupply,priorSupply} from './cargo-scene.js';
import {cargoEvent,cargoState,enterCargo,fileCargo,setCargo} from '../engine/cargo.js';
import {mountFolder,returnToFolder} from './archive-folder.js';
import {archiveCommands,auditMessage,unavailableCommand,returnTarget} from './archive-tools.js';
import {actionText} from './action-labels.js';
import {artSource} from './art.js';
import {paperText} from './night-shift-copy.js';
import {archiveTitle,archiveDialogue,displayCallsign} from './archive-display.js';
import {storyDisplay} from '../content/story-display.js';
import {NS} from '../content/night-shift-writing.js';
import {CL} from '../content/new-player-clarity-writing.js';
import {C5W} from '../content/audit-writing.js';
import {auditConclusionIssue,captureFeedback,supportsClarity} from './new-player-clarity.js';
import {W} from '../content/warm-moments.js';
import {rememberRecapProof,markRecapChapter} from '../engine/recap-proofs.js';
import {installRecapChecks} from './recap-checks.js';
import {ReturnPresence,returnRecap,recapChapter,recapMarkup,markPortalVisit,installRecapDismissal} from './return-recap.js';
import {optionalMoments,momentsMarkup,keepsakeMarkup} from './optional-moments.js';
import {PaperSounds,paperSoundFor} from './sound-effects.js';
import {caseGuidanceMarkup,refreshCaseGuidance,feedbackContext,readingPlace} from './case-guidance.js';
import {CHAPTERS,EVIDENCE,GUIDE,BACKUP_PATH} from '../content/chapters.js';
import {answerReaction,SPEAKERS,MEMORY_FRAGMENTS,DIALOGUES} from '../content/dialogue.js';
import {newState,finalLetterCheck,unlockedChapter,login,discover,recordCheck,addFact,completeChapter,confirmLoop,remediate,validateSave,saveLocal,loadLocal,normalize} from '../engine/state.js';
import {catalogue,syncChat,allowedAttachments} from '../engine/chat.js';
import {verifySelectedPath,captureCounterexample,testLogicProject,acceptPlan,switchPlanMode} from '../engine/math-state.js';
import {newMath} from '../engine/math-state.js';
import {OPERATIONS} from '../math/graphs.js';
import {OLD_RULE,parseFormula,evaluateFormula} from '../math/logic.js';
import {verifyDocument,hashText,hashBytes} from '../crypto/verify.js';
import {caesar,readPNG,virtualRequest,legacyLogin,parseCommand} from '../tools/tools.js';
import {DRAFT_LIMITS} from '../engine/drafts.js';
import {attachmentMeta,attachmentLink,workspace,pinStatus,signatureResult,comparisonMarkup,portalTab,truthTable} from './workspaces.js';
import {e,fp,bytesFromData,feedbackSlot,clearFeedback,focusSection} from './html.js';

import {wings} from './art.js';
import {SceneAudioController} from './audio.js';
import {musicScene,SCENE_NAMES} from '../content/scenes.js';
import {wallMapSVG} from '../content/map.js';
import {cipherView,alphabetRows,hydrateMaterialViews,projectPreview,memoryReveal,waitingPlanWork} from './materials.js';
import {QuestMotion} from './motion.js';
import {parseReadingPositions} from '../engine/reading.js';
import {pendingChecks} from './verification-status.js';
import {QuestNavigation,routeFromState} from './navigation.js';
import {installFolio} from './folio-desk.js';
import {installExperiment} from './experiment-desk.js';
import {installPlan} from './plan-desk.js';
import {installTime} from './time-desk.js';
import {installFieldNotes,refreshNotebook} from './field-notes.js';
import {installInvestigation} from './interactions.js';
import {openingPaper} from '../content/paper.js';
import {T} from '../content/scenario-rework.js';
import {deskScene} from './desk.js';
import {installRemarks} from './remarks-interactions.js';
import {installFormValidation} from './validation.js';
import {EVENT_DIALOGUE} from '../content/dialogue.js';
import {STAGE_HINTS} from '../content/scenario-stage-hints.js';
import {HolidayController} from './holiday.js';
import {refreshSupplyConclusion,updateRootDraft} from './supply-workspace.js';


const D=__BUILD_DATA__,app=document.getElementById('app'),messages=catalogue();
const formValidation=installFormValidation(app);
let displayedPlace='',displayedDialog=false,warmDeskFocus=null;
let renderedIds=[],navigation,interactions,returnOriginRoute=null,pendingNavigationMotion='';const dialogRoutes=new Map();let dialogSerial=0;
let storage;try{storage=window.localStorage;}catch{storage=null;}
const saved=storage?loadLocal(storage,D):{state:null};
let S=saved.state||newState(D),storageFailed=false,draftTimer,toastTimer,lastFocused=null,atBottom=false,jumpTo='',effect='',sending=false;
const returnPresence=new ReturnPresence({storage,key:'letter-quest:return:'+D.buildId});
installRecapDismissal(app);
const motion=new QuestMotion({reduced:()=>S.settings.reducedMotion,onAction:action=>effects.play(paperSoundFor(action),{enabled:(D.archiveTheme||S.settings.sound)&&!S.paused,volume:D.archiveTheme?1:S.settings.volume,reduced:motion.isReduced()})});
const readingSelectors=['.attachment-body,.desk-talk','.order-text','.original-leaf','.working-leaf','.journal-context','.plan-editing','.operation-bank','.execution-desk'];
function captureReading(){
 if(!S.started||!S.chat.attachment)return;
 const places=parseReadingPositions(S.drafts.reading?.positions),key=readingPlace(S);
 places[key]=readingSelectors.map(selector=>Math.round(document.querySelector(selector)?.scrollTop||0));
 const keys=Object.keys(places);
 if(keys.length>64)delete places[keys.find(place=>place!==key)];
 S.drafts.reading={positions:JSON.stringify(places)};
}
function restoreReading(){
 const places=parseReadingPositions(S.drafts.reading?.positions);
 const positions=places[readingPlace(S)]||places[S.chat.attachment.toLowerCase()];
 readingSelectors.forEach((selector,n)=>{const el=document.querySelector(selector);if(el)el.scrollTop=positions?.[n]||0;});
}
const musicElement=document.createElement('audio');musicElement.id='scene-music';musicElement.hidden=true;musicElement.setAttribute('aria-hidden','true');document.body.append(musicElement);
const music=new SceneAudioController({tracks:D.media.music,cues:D.musicScenes,audio:musicElement,onStatus:syncSoundButton});
const effectsElement=document.createElement('audio');effectsElement.id='paper-sounds';effectsElement.hidden=true;effectsElement.setAttribute('aria-hidden','true');document.body.append(effectsElement);
const effects=new PaperSounds({tracks:D.media.soundEffects||[],audio:effectsElement});
const holiday=new HolidayController({data:D,getState:()=>S,capture,render,persist,music,setSound,openAttachment,showDialog});
function recapTransition(){return document.getAnimations().some(a=>a.playState==='running'&&a.effect?.getTiming().iterations!==Infinity);}
function recapBlocked(){return !S.started||S.paused||document.hidden||['final-letter','levi-memory','warm-two','warm-four','warm-seven','hange-experiments'].includes(S.chat.attachment)||recapTransition();}
function showRecap(){capture();persist();const r=returnRecap(S,D);if(recapBlocked()||!r){toast(recapTransition()?"Переход ещё не закончился. Попробуй через мгновение.":!S.investigation.noteSaved?"Сначала открой дело на столе.":'Здесь напоминание пока недоступно.');return;}returnPresence.acknowledge();document.getElementById('automatic-recap')?.remove();showDialog(W('RETURN.REPEAT'),()=>recapMarkup(S,D));}
function flushReturnRecap(){
 if(!returnPresence.pending||recapBlocked()||document.querySelector('dialog[open]'))return;
 const r=returnRecap(S,D);if(!r)return;
 returnPresence.acknowledge();document.getElementById('automatic-recap')?.remove();
 const note=document.createElement('aside');note.id='automatic-recap';note.className='automatic-recap';
 note.setAttribute('role','status');note.dataset.textId=r.id;
 note.innerHTML='<span class="message-author">Армин</span><p>'+e(r.text)+'</p><button data-dismiss-recap>Закрыть напоминание</button>';
 note.querySelector('button').addEventListener('click',()=>note.remove());
 placeAutomaticRecap(note);
}
// Only the map switches from a full-width header to a narrow sidebar.
const wideAtlas=window.matchMedia('(min-width:1041px)');
function placeAutomaticRecap(note){
 const panel=app.querySelector('#attachment-panel');
 const id=panel?.dataset.workspace;
 const inHeader=D.archiveTheme&&(['cipher-lab','comparison','audit-log','portal-workspace','logic-lab','recovery-plan'].includes(id)||
  (id==='map'&&!wideAtlas.matches));
 const header=inHeader?panel.querySelector(':scope > .attachment-header'):null;
 const cargo=app.querySelector('#cargo-host');
 if(cargo)note.slot='recap';
 (cargo||header||document.body).append(note);
 // The same paragraph can become scrollable after a resize or zoom.
 if(cargo||header)note.querySelector('p').tabIndex=0;
}
wideAtlas.addEventListener('change',()=>{
 const note=document.getElementById('automatic-recap');
 if(!note||!D.archiveTheme||app.querySelector('#attachment-panel')?.dataset.workspace!=='map')return;
 const focused=note.contains(document.activeElement)?document.activeElement:null;
 placeAutomaticRecap(note);
 focused?.focus({preventScroll:true});
});
if(D.archiveTheme){
 const startMusic=()=>{
  const status=music.snapshot();
  if(!app.inert&&!S.paused&&status.available&&!status.enabled&&!status.finished)void music.enable();
 };
 for(const type of ['pointerdown','keydown'])app.addEventListener(type,event=>{if(event.isTrusted)startMusic();},{capture:true});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)startMusic();});
}
let resumeAfterPause=false;
const illustration=id=>D.art[id]||'';
const TERMINAL_WELCOME='';
let terminalLines=[TERMINAL_WELCOME];
const chapterNow=()=>Math.min(9,S.completed.length+1);
const draftKey=form=>form.id==='answer-form'?'answer:'+form.dataset.id:({'login-form':'login','cipher-form':'cipher','portal-form':'portal','legacy-form':'legacy','terminal-form':'terminal'}[form.id]);
function capture(){
 captureReading();
 for(const form of app.querySelectorAll('form')){const key=draftKey(form),rules=DRAFT_LIMITS[key];if(!rules||key==='login'&&D.archiveTheme&&S.started)continue;const values={},data=new FormData(form);for(const name of Object.keys(rules)){const all=data.getAll(name);if(all.length)values[name]=Array.isArray(rules[name])?all.map(String):String(all[0]);}S.drafts[key]=values;}
 const rootInput=document.getElementById('root-manual');if(rootInput)S.drafts.trust={...S.drafts.trust,manual:rootInput.value};const conclusion=document.getElementById('audit-conclusion');if(conclusion)S.drafts.audit={...S.drafts.audit,conclusion:conclusion.value};
 const captureTime=document.getElementById('capture-time');if(captureTime)S.investigation.capture.time=captureTime.value;
 const formula=document.getElementById('formula-input');if(formula&&!S.completed.includes(6))S.math.logic.formula=formula.value;
 const body=document.getElementById('chat-draft');if(body)S.chat.draft=body.value;
 const scratch=document.getElementById('hash-text');if(scratch)S.drafts.scratch={text:scratch.value};
 const journal=document.querySelector('.journal-events');if(journal)S.drafts.audit={...S.drafts.audit,position:String(journal.scrollTop)};
 const reports=document.querySelector('[data-report-scroll="a"]');if(reports)S.drafts.comparison={...S.drafts.comparison,position:String(reports.scrollTop)};
  const delivery=document.querySelector('details.delivery');if(delivery)S.drafts.delivery={...S.drafts.delivery,open:delivery.open?'1':'0'};
  captureChatPosition();
}
function captureChatPosition(){const log=document.getElementById('chat-log');if(!log)return;S.chat.scrollTop=log.scrollTop;atBottom=log.scrollHeight-log.scrollTop-log.clientHeight<40;if(atBottom)S.chat.readIds=[...new Set([...S.chat.readIds,...S.chat.messageIds.slice(0,S.presentation.cursor)])];}
function restore(){
 for(const form of document.querySelectorAll('form')){const draft=S.drafts[draftKey(form)];if(!draft)continue;for(const input of form.elements){if(!input.name||!Object.hasOwn(draft,input.name)||input.type==='file'||input.name==='root'||input.name==='path'&&form.dataset.id==='1')continue;const value=draft[input.name];if(input.type==='checkbox')input.checked=Array.isArray(value)&&value.includes(input.value);else if(input.type==='radio')input.checked=input.value===value;else input.value=value;}}
 const body=document.getElementById('chat-draft');if(body)body.value=S.chat.draft;
 const scratch=document.getElementById('hash-text');if(scratch&&S.drafts.scratch)scratch.value=S.drafts.scratch.text;
 const rootInput=document.getElementById('root-manual');if(rootInput)rootInput.value=S.drafts.trust?.manual||'';const conclusion=document.getElementById('audit-conclusion');if(conclusion&&S.drafts.audit?.conclusion)conclusion.value=S.drafts.audit.conclusion;updateCipherDOM(false);const log=document.getElementById('terminal-log');if(log)log.textContent=terminalLines.join('\n');
}
function updateCipherDOM(mark=true){
 const form=document.getElementById('cipher-form');if(!form)return;
 const oldReading=document.getElementById('cipher-output').textContent,oldKey=Number(document.getElementById('cipher-alphabet')?.dataset.key||0);
 const text=form.elements.cipher.value,key=form.elements.key.value,view=cipherView(text,key);
 document.getElementById('cipher-output').textContent=view.error||view.output;
 document.getElementById('cipher-alphabet').innerHTML=alphabetRows(key);
 if(mark&&oldReading!==document.getElementById('cipher-output').textContent)motion.cipher(Number(key)-oldKey);document.getElementById('cipher-alphabet').dataset.key=key;
 const reset=document.querySelector('[data-action=cipher-original]');if(reset)reset.disabled=text===D.documents['cipher-note'].payload.split('\n')[0];
 const status=document.getElementById('cipher-reset-feedback');if(status&&!reset?.disabled)status.textContent='';
 const n=Number(key);document.querySelector('[data-cipher-shift="-1"]').disabled=n<=0;document.querySelector('[data-cipher-shift="1"]').disabled=n>=25;
 if(mark&&!view.error&&n===9&&normalize(text)===normalize(D.documents['cipher-note'].payload.split('\n')[0])){discover(S,'cipher-note',D);addFact(S,'cipher-nine');
  if(!S.investigation.events.includes('C3.decoded'))interactions?.sceneEvent('C3.decoded');
  queueMicrotask(()=>interactions?.checkCipher());
 }
 if(D.archiveTheme)refreshNotebook(S,D,{cipher:text,key});
}
function clearTrustResult(){const map=document.querySelector('.certificate-map');if(map)map.dataset.trust='draft';const output=document.getElementById('path-feedback');if(output){output.hidden=true;output.textContent='';output.classList.remove('success');}}
function updateLogicPreview(invalidate=false){
 const output=document.getElementById('project-preview');if(output)output.textContent=projectPreview(S);
 if(invalidate){clearFeedback('logic-feedback','investigation-feedback');const finish=document.querySelector('[data-action=logic-finish]');if(finish)finish.disabled=true;S.math.logic.verified=false;S.math.logic.rows=[];const rows=document.getElementById('truth-output');if(rows)rows.innerHTML='';const status=document.querySelector('.project-status');if(status)status.textContent='Проект изменён. Проверь восемь случаев перед отправкой.';}
}
function persist(){refreshCaseGuidance(S,D);if(D.archiveTheme)refreshSupplyConclusion(S);syncChat(S);storageFailed=!storage||!saveLocal(storage,S);const indicator=document.getElementById('save-state');if(indicator)indicator.textContent=storageFailed?'Сохрани в файл':'Сохранено';}
function toast(text,textId){
 const target=document.getElementById('toast');if(!target)return;
 target.innerHTML=actionText(text);if(textId)target.dataset.textId=textId;else delete target.dataset.textId;
 clearTimeout(toastTimer);toastTimer=setTimeout(()=>{target.textContent='';delete target.dataset.textId;},6500);
}
function feedback(id,text,ok=false,textId){
 const target=document.getElementById(id);if(!target){toast(text);return;}
 target.textContent=text;target.hidden=false;target.classList.toggle('success',ok);
 if(textId)target.dataset.textId=textId;
 else if(target.dataset.textId?.startsWith('CL.'))delete target.dataset.textId;
 const context=!D.archiveTheme&&feedbackContext(id,ok);
 if(context){const note=document.createElement('span');note.className='feedback-context';note.textContent=context;target.append(note);}
 if(!ok)target.focus({preventScroll:true});target.scrollIntoView({block:'nearest'});
}
function download(name,content,type='application/json;charset=utf-8'){const url=URL.createObjectURL(new Blob([content],{type})),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);}
function exportSave(){capture();syncChat(S);persist();download('Архив_'+D.buildId+'_сохранение.json',JSON.stringify(S,null,2));toast('Файл сохранения подготовлен. После перемещения HTML загрузи его.');}
function utilityMenu(){
 return '<div class="utility"><button data-action="settings" class="utility-button" aria-label="Записи и пауза">Записи и пауза <span aria-hidden="true">⋮</span></button></div>'+(storageFailed?'<aside class="save-alert" role="status">Браузер не подтвердил сохранение. Сохрани прогресс в файл через меню.</aside>':'');
}
function intro(){
 return '<main id="main" class="scene scene-card"><section class="pass-card">'+wings()+'<h1>Штаб разведкорпуса</h1><p class="opening-guide">Начни с приглашения из конверта. Пять отметок помогут заполнить пропуск.</p>'+(D.personal.buildMode==='demo'?'<button class="primary" data-action="demo-paper">Открыть приглашение</button>':'')+'<form id="login-form"><label class="field">Позывной<input name="callsign" type="text" autocomplete="off" maxlength="240" data-required-message="Впиши позывной из букв" required></label><label class="field">Код из пяти цифр<input name="phrase" type="text" inputmode="numeric" pattern="[0-9]{5}" autocomplete="off" maxlength="16" data-required-message="Впиши пять цифр из письма" data-format-message="Укажи пять цифр из бумажного письма" required></label><p class="small">Данные получатся из пяти отметок в бумажном письме</p><button type="submit" class="primary">Войти</button>'+feedbackSlot('login-feedback')+'</form>'+'</section></main>';
}
function replyText(chapter,reply){if(D.archiveTheme&&chapter===1)return cargoState(S).legacy?priorSupply:'На грузе 04 — герб Северного двора.';const a=reply.answer;const parts=chapter===1?[a.message==='relay-original'?'Приказ A':'Приказ B',...S.investigation.supply.positive[a.message].map(path=>path.join(' → '))]:chapter===2?['Код конверта: '+a.code]:chapter===3?[`Лист ${a.memory}`]:chapter===4?[`Для восстановления — копия ${a.keep==='report-a'?'A':'B'}. Копию ${a.isolate==='report-b'?'B':'A'} оставим как улику.`]:chapter===5?[`Сеанс ${a.session}. Обе правки сделаны под именем архивиста. Журнал не показывает, кто был за устройством.`]:chapter===6?[a.path,a.credential,"Мы сохранили опыт и проверили проект правила."]:chapter===7?['Все действия выполнены. Итоговая проверка пройдена.']:["Оставим записку в деле."];return parts.filter(Boolean).map(e).join('<br>');}
function messageHTML(id){
 const m=messages[id];if(!m||D.archiveTheme&&['hint','solution'].includes(m.kind))return '';let body='';
 const who=m.speakerId==='organizer'?D.personal.organizerName:m.speakerId==='player'&&D.archiveTheme?displayCallsign(S,D):SPEAKERS[m.speakerId]?.short||'Запись';
 const source=({notebook:'из записной книжки',annotation:'приписка',forwarded:'переданная записка',memory:'воспоминание',letter:'личное письмо',record:'найденная запись'})[m.sourceType]||'';
 const author='<span class="message-author">'+e(who)+(source?' <small>· '+e(source)+'</small>':'')+'</span>';
 if(D.archiveTheme&&m.kind==='attachments'&&m.chapter===1)return '';if(m.kind==='attachments')body='<div class="message-attachments">'+m.attachmentIds.map(id=>attachmentLink(id,D)).join('')+'</div>';
 else if(m.kind==='signed'){const p=JSON.parse(D.documents.n17.payload);body='<span class="message-label">Записка без отправителя</span><p class="warning-words">'+e(p.text)+'</p><button class="text-button" data-open="n17">Открыть запись</button>';}
 else if(m.kind==='reply'){const r=S.chat.replies[m.chapter];body=(r.body&&!(D.archiveTheme&&m.chapter===1)?'<p class="user-body">'+e(r.body)+'</p>':'')+'<p>'+replyText(m.chapter,r)+'</p>'+(r.answer.evidence?.length&&!(D.archiveTheme&&m.chapter===1)?'<ul class="reply-evidence">'+r.answer.evidence.map(id=>'<li>'+e(EVIDENCE[id])+'</li>').join('')+'</ul>':'');}
 else if(m.kind==='note')body=attachmentLink(m.noteId,D);
 else if(m.kind==='reference'||m.kind==='loop')body='<p>'+e(storyDisplay(m.text))+'</p><button class="text-button" data-action="jump-n17">'+(m.kind==='loop'?"Перечитать первую записку":'Перечитать первое предупреждение')+'</button>';
 else {
  let text=archiveDialogue(m,S,D,id);
  if(!text)return '';
  if(!D.archiveTheme&&!S.callsign)text=text.replaceAll('{recipientCallsign}',()=>D.personal.recipientCallsign).replace(/^ИСКРА(?=[.,\s])/u,()=>D.personal.recipientCallsign);
  body='<p>'+e(text)+'</p>';
 }
 return '<article class="message message-'+m.kind+' source-'+e(m.sourceType)+(effect==='substitution'&&id==='event:n17-reminder'?' event-accent':'')+'" id="message-'+id.replaceAll(':','-')+'" data-message-id="'+e(id)+'"'+(m.textId?' data-text-id="'+m.textId+'"':'')+' data-speaker="'+e(m.speakerId)+'">'+author+body+'</article>';
}
const MAIN_TOOLS=['orders-workspace','courtyard','cipher-lab','comparison','audit-log','portal-workspace','recovery-plan','n17'];
const NEXT_LABELS=['II','III','IV','V','VI','VII','VIII'].map(n=>'К главе '+n);
function conversation(){
 const ids=S.chat.messageIds.slice(0,S.presentation.cursor);
 const step=D.archiveTheme?'<button class="primary" data-action="return-origin">'+e(returnTarget(returnOriginRoute,S,D).name)+'</button>':returnOriginRoute?'<button class="primary" data-action="return-origin">'+(returnOriginRoute.id==='n17'?"К записке N-17":"Вернуться в Пути")+'</button>':S.branchReady?'<button class="primary" data-open="paths-workspace">Вернуться в Пути</button>':'<button class="primary" data-open="desk">К столу</button>';
 return '<main id="main" class="scene scene-conversation" '+(D.archiveTheme?'data-watch-art="archive"':'style="--conversation-art:url('+illustration('archive')+')"')+' data-chapter="'+chapterNow()+'"><section class="conversation" aria-label="Переписка с Армином"><header class="conversation-heading"><img class="contact-portrait" '+artSource(illustration('armin'),'portrait')+' alt="Армин за столом"><div><h1>Армин</h1><p>Разведкорпус</p></div><button class="read-latest" data-action="latest">К последним репликам ↓</button></header><div class="chat-log" id="chat-log" tabindex="0" aria-label="История разговора"><div class="conversation-thread">'+ids.map(messageHTML).join('')+'</div></div><footer class="conversation-step">'+step+'</footer></section></main>';
}
function documentScene(action){
 const id=S.chat.attachment;if(id==='desk')return deskScene(S,D);
 if(D.cargo&&S.investigation.noteSaved&&cargoRoute(id))return cargoPage(S,navigation.hasCaller(),navigation.win.history.state?.from?.id==='archive');
 const cases={'trust-graph':1,map:2,'cipher-lab':3,comparison:4,'audit-log':5,'logic-lab':6,'recovery-plan':7};
 const ch=cases[id]||D.documents[id]?.unlock,done=ch&&S.completed.includes(ch);
 const justFiled=['orders-filed','case-envelope-open','memory-found','report-filed','audit-filed','project-saved','remediation'].includes(action);
 const result=cases[id]&&done&&!(id==='trust-graph'&&D.archiveTheme||id==='audit-log'&&(D.archiveTheme||supportsClarity(D))||id==='logic-lab'&&D.archiveTheme)?'<section class="case-finished"><span class="document-label">Сохранено в деле</span>'+DIALOGUES[ch-1].success.map(line=>'<p><b>'+e(SPEAKERS[line.speakerId].short)+(line.sourceType==='notebook'?' · из книжки':line.sourceType==='annotation'?' · приписка':'')+':</b> '+e(archiveDialogue(line,S,D))+'</p>').join('')+(ch===1?'<div class="filed-orders"><button class="filed-order-folder" data-open="relay-original"><span class="filed-order-slip">A</span><b>Для снабжения</b></button><button class="filed-order-folder" data-open="relay-reserve"><span class="filed-order-slip">B</span><b>Отклонённый приказ</b></button></div>':'')+(ch===5?'<aside class="case-margin-note"><span class="message-author">Армин · на полях</span><p>'+e(T('C5.reference'))+'</p></aside>':'')+'<div class="actions">'+(ch===S.completed.length&&(!D.archiveTheme||justFiled)?'<button class="primary" data-action="next-case">'+e(NEXT_LABELS[ch-1])+'</button>':'')+(!D.archiveTheme&&ch===7?'<button data-open="levi-memory">Лист на память · необязательно</button>':'')+'</div></section>':'';
 const helpChapter=id==='portal-workspace'?6:id==='orders-workspace'?1:id==='n17'?8:ch;
 const help=!D.archiveTheme&&helpChapter===chapterNow()&&!S.completed.includes(helpChapter)&&S.investigation.noteSaved?'<aside class="workspace-help"><button data-help-menu="'+helpChapter+'">Армин, разберём вместе?</button></aside>':'';
 let material=workspace(id,S,D,{hasCaller:navigation.hasCaller(),justFiled,caller:navigation.win.history.state?.from?.id});const extra=D.archiveTheme?'':id==='audit-log'?'<div class="actions"><button data-recap-check="events">Сверить изменения и сеанс</button><button data-recap-check="travel">Сверить выбранную пару событий</button></div>':id==='n17'&&S.completed.length>=7?'<details><summary>Отдельные проверки</summary><div class="actions"><button data-recap-check="note-signature">Проверить подпись</button><button data-recap-check="note-chain">Проверить цепочку</button><button data-recap-check="note-audit">Проверить изменения записки</button></div></details>':'';if(extra)material=material.replace('<div class="attachment-body">','<div class="attachment-body">'+extra+feedbackSlot('recap-check-feedback'));const html=material.replace('<div class="attachment-body">','<div class="attachment-body">'+(D.archiveTheme||id==='trust-graph'?'':caseGuidanceMarkup(S,D,id))).replace('← Вернуться к переписке',D.archiveTheme?NS('NS.DOC.BACK'):'← К столу').replace('</header><div class="attachment-body">',help.replace('<aside class="workspace-help">','').replace('</aside>','')+'</header><div class="attachment-body">'),at=html.lastIndexOf('</div></section>');
 return '<main id="main" data-chapter="'+chapterNow()+'" class="scene scene-document '+(id==='paths-workspace'?'scene-paths':id==='final-letter'?'scene-letter':'')+'">'+html.slice(0,at)+result+html.slice(at)+'</main>';
}
let cleanupCargo,waitingCargo,oldUnfinished=D.cargo&&legacyOpening(S);
function cargoConfirmed(state){
 if(!waitingCargo||!state.completed.includes(1)||cargoEvent(state)!==waitingCargo)return;
 waitingCargo=null;
 if(app.querySelector('#cargo-host')&&S.completed.includes(1))render(false,'orders-filed');
}
function attachCargo(host,action){
 const first=oldUnfinished;
 oldUnfinished=false;
 cleanupCargo=cargoDesk(host,S,D,{
  change(board){
   // Keyboard shortcuts can change a crate or the lamp without a click.
   host.querySelector('#automatic-recap')?.remove();
   if(!waitingCargo&&setCargo(S,D,board))persist(true);
  },
  submit(){
   if(waitingCargo||S.completed.length)return 'CHECK';
   const next=structuredClone(S),result=fileCargo(next,D);
   if(result.error==='MISS'){S.investigation.events=next.investigation.events;persist(true);return 'MISS';}
   if(!result.answer||!completeChapter(1,result.answer,next,D).ok){
    toast('Не удалось проверить обе партии. Попробуй ещё раз.');return 'CHECK';
   }
   next.chat.draft='';next.chapter=2;next.presentation.replyOpen=false;
   const intro=next.chat.messageIds.indexOf('c2:intro:0');
   next.presentation.cursor=intro<0?next.chat.messageIds.length:intro;
   S=next;
   waitingCargo=cargoEvent(S);
   host.inert=true;host.setAttribute('aria-busy','true');
   persist(true);
   return 'OK';
  },
  advance(){
   if(!S.completed.includes(1)||waitingCargo)return;
   capture();S.presentation.cursor=S.chat.messageIds.length;S.chat.scrollTop=0;pendingNavigationMotion='case-filed';openAttachment('desk');
  }
 },first,action==='orders-filed'||S.completed.length===1&&S.presentation.cursor===S.chat.messageIds.indexOf('c2:intro:0')&&!navigation.hasCaller());
}
function render(shouldCapture=true,action=''){
 const moving=app.querySelector('.investigation-board details[open]')?.closest('[data-board-card]')?.dataset.boardCard;
 const tableWasOpen=D.archiveTheme&&app.querySelector('[data-post-table]')?.open;
 const pair=D.archiveTheme?[app.querySelector('#edge-from')?.value,app.querySelector('#edge-to')?.value]:[];
 holiday.beforeRender();
 document.getElementById('automatic-recap')?.remove();const transition=motion.before(action);transition.path=[...S.math.trust.path];
 const focused=document.activeElement,focusedId=focused?.id,focusData=focused?.dataset?['mapPostTable','mapPost','mapRemove','move','unpin','auditTime','auditChange','portalStage','planFocus','rootMode','supplyService','supplyCard','supplyRevocations','supplyView','supplyNode','supplyEdge','supplySlot','helpMenu','helpMode','helpConfirm','mapHypothesis','planMove','planRemove','edgeRemove','graphNode','auditEvent','auditChange','auditTime','auditStage','investigateSession','selectOrder','journalSource','planPick','action'].map(key=>[key,focused.dataset[key]]).find(([,value])=>value!==undefined):null;
 if(shouldCapture)capture();const oldIds=renderedIds;syncChat(S);markPortalVisit(S,D);persist();document.documentElement.classList.toggle('reduced',S.settings.reducedMotion);
 cleanupCargo?.();cleanupCargo=null;
 app.innerHTML=utilityMenu()+(S.started?(S.chat.attachment?documentScene(action):S.presentation.replyOpen?conversation():conversation()):intro())+'<div id="toast" class="toast" role="status" aria-live="polite"></div><input type="file" id="import-file" accept=".json,application/json" hidden><dialog id="modal" aria-labelledby="dialog-title"></dialog>';
 if(moving){
  const card=[...app.querySelectorAll('[data-board-card]')].find(el=>el.dataset.boardCard===moving);
  if(card)card.querySelector('details').open=true;
 }
 if(D.archiveTheme&&S.chat.attachment==='archive')mountFolder(app,S,D);
 if(tableWasOpen&&app.querySelector('[data-post-table]'))app.querySelector('[data-post-table]').open=true;
 if(pair[0]&&pair[1]&&app.querySelector('#edge-from')){
  document.getElementById('edge-from').value=pair[0];document.getElementById('edge-to').value=pair[1];syncPlanPair();
 }
 formValidation.prepare();restore();const log=document.getElementById('chat-log');if(log){if(jumpTo){const target=document.querySelector('[data-message-id="'+jumpTo+'"]');if(target)log.scrollTop+=target.getBoundingClientRect().top-log.getBoundingClientRect().top;jumpTo='';}else if(atBottom&&S.chat.messageIds.some(id=>!oldIds.includes(id)))log.scrollTop=log.scrollHeight;else log.scrollTop=S.chat.scrollTop;}
 if(!focusData&&focusedId)document.getElementById(focusedId)?.focus({preventScroll:true});if(focusData){
  const [key,value]=focusData;
  const button=[...document.querySelectorAll('button,[data-map-post]')].find(button=>button.dataset[key]===value);
  if(button?.disabled&&D.archiveTheme){
   const row=button.closest('[data-plan-item],[data-board-card]');
   (row?.querySelector('[data-plan-move]:enabled,[data-move]:enabled')||row?.querySelector('button:enabled'))?.focus({preventScroll:true});
  }else if(!button?.disabled)button?.focus({preventScroll:true});
 }
 hydrateMaterialViews(S);holiday.mount();restoreReading();
 if(D.archiveTheme&&S.chat.attachment==='archive')returnToFolder(app,S);
 const cargoHost=app.querySelector('#cargo-host');if(cargoHost)attachCargo(cargoHost,action);
 if(S.started&&S.chat.attachment==='desk'&&S.investigation.noteSaved&&!notePending(S))markRecapChapter(S,Math.min(8,chapterNow()));if(S.chat.attachment==='paths-workspace'&&S.branchReady)rememberRecapProof(S,D,'paths');motion.after(transition);setTimeout(flushReturnRecap,1100);renderedIds=[...S.chat.messageIds];music.duck(false);music.setVolume(D.archiveTheme?1:S.settings.volume);void music.setScene(musicScene(S));syncSoundButton();persist();effect='';if(saved.error&&!S.started)toast(saved.error);
}
function displayDialog(title,html){if(typeof html==='function')html=html();const dlg=document.getElementById('modal');if(!displayedDialog)lastFocused=document.activeElement;dlg.innerHTML='<header class="dialog-header"><h2 id="dialog-title">'+e(title)+'</h2><button data-action="close">Закрыть ×</button></header><div class="dialog-body">'+html+'</div>';formValidation.prepare();if(!dlg.open)dlg.showModal();}
function showDialog(title,html){if(S.paused)holiday.pause('manual');capture();const id='dialog-'+(++dialogSerial);dialogRoutes.set(id,{title,html});navigation.go({view:'dialog',id,base:routeFromState(S)},{replace:navigation.current?.view==='dialog'});}
function closeDialog(history=true){const dlg=document.getElementById('modal');if(dlg?.open)dlg.close();if(S.paused){S.paused=false;holiday.resume('manual');if(resumeAfterPause&&S.settings.sound)void music.enable();resumeAfterPause=false;persist();}if(history&&navigation.current?.view==='dialog')window.history.back();else lastFocused?.focus({preventScroll:true});setTimeout(flushReturnRecap,50);}
// A document can be closed through the desk as well as with browser Back.
// Keep the anchor next to this run only, outside the portable save schema.
const supplyReaders=new WeakMap();
const deskOrigins=new WeakMap();
function returnToDesk(){
 const origin=deskOrigins.get(S);
 openAttachment('desk');
 if(!origin||S.chat.attachment!=='desk')return;
 const desk=app.querySelector('.scene-desk');
 if(!desk||desk.dataset.deskStage!==origin.stage)return;
 const target=[...desk.querySelectorAll('button[data-open]')].find(b=>b.dataset.open===origin.id&&b.getClientRects().length&&!b.disabled);
 if(!target)return;
 target.focus({preventScroll:true});
 target.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
}
function resumeSupplyReader(){
 const q=S.investigation.supply;
 const reader=supplyReaders.get(q);
 if(!reader)return;
 supplyReaders.delete(q);
 const button=document.getElementById(reader.id);
 if(!button?.getClientRects().length)return;
 const sheet=button.closest('.sm-scroll');
 if(sheet)sheet.scrollTop=reader.top;
 button.focus({preventScroll:true});
 button.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
}
function applyRoute(route,options={}){
 const target=(route.view==='dialog'?route.base:route)||routeFromState(S),place=target.view+':'+(target.id||'')+':'+(target.stage||'');
 if(displayedPlace===place&&(route.view==='dialog'||displayedDialog)){
  if(route.view==='dialog'){const view=dialogRoutes.get(route.id);if(view)displayDialog(view.title,view.html);}
  else {closeDialog(false);const f=options.focus,node=f?.id?document.getElementById(f.id):f?.key?[...document.querySelectorAll('button,[data-map-post]')].find(button=>button.dataset[f.key]===f.value):lastFocused;node?.focus({preventScroll:true});}
  displayedDialog=route.view==='dialog';persist();return;
 }
 if(target.view!=='chat'&&route.view!=='dialog')returnOriginRoute=null;
 const auditChanged=target.view==='item'&&target.id==='audit-log'&&target.stage&&target.stage!==Number(S.drafts.audit?.stage||1);
 const returningDesk=target.view==='item'&&target.id==='desk'&&S.chat.attachment&&S.chat.attachment!=='desk';
 const returningEnvelope=returningDesk&&['n17','HOLD-04'].includes(S.chat.attachment)&&(!S.investigation.noteSaved||notePending(S));
 if(target.view==='item'&&target.id==='desk'&&S.finaleConfirmed)rememberRecapProof(S,D,'returned');
 document.getElementById('automatic-recap')?.remove();
 if(D.cargo&&target.view==='item'&&cargoRoute(target.id))enterCargo(S,D);
 const firstOrder=target.view==='item'&&['relay-original','relay-reserve'].includes(target.id)&&!S.foundArtifacts.includes(target.id);
 if(target.view==='item'){if(target.id==='portal-workspace'&&target.stage)S.investigation.portalStage=target.stage;if(target.id==='audit-log'&&target.stage)S.drafts.audit={...S.drafts.audit,stage:String(target.stage)};if(D.documents[target.id])discover(S,target.id,D);S.chat.attachment=target.id;}else S.chat.attachment='';
 S.presentation.replyOpen=false;
 const selectedMotion=firstOrder?'order-unfold':pendingNavigationMotion||(returningDesk?'document-return':'');pendingNavigationMotion='';render(false,selectedMotion||(auditChanged?'audit-stage':options.history||options.initial?'':target.view==='item'?(target.id==='paths-workspace'?'paths-open':target.id==='final-letter'?'personal-open':'document-open'):'document-return')); 
 displayedPlace=place;displayedDialog=false;
 if(auditChanged)focusSection('#audit-stage-title');
 if(target.id==='trust-graph'&&route.view==='item')resumeSupplyReader();
 if(route.view==='dialog'){const view=dialogRoutes.get(route.id);if(view)displayDialog(view.title,view.html);displayedDialog=true;}else if(returningEnvelope&&document.getElementById('night-envelope')){document.getElementById('night-envelope').focus({preventScroll:true});}else if(options.focus){const f=options.focus;const node=f.id?document.getElementById(f.id):[...document.querySelectorAll('button,[data-map-post]')].find(button=>f.key&&button.dataset[f.key]===f.value);node?.focus({preventScroll:true});}
}
function toChat({reveal=false}={}){capture();if(reveal){pendingNavigationMotion='story';syncChat(S);S.presentation.cursor=S.chat.messageIds.length;jumpTo='c'+Math.min(8,chapterNow())+':intro:0';}navigation.go({view:'chat'});}
function openAttachment(id){if(['warm-two','warm-four','warm-seven'].includes(id)){const active=document.activeElement;warmDeskFocus=S.chat.attachment==='archive'?null:S.chat.attachment==='desk'&&active?.dataset.open===id&&!active.closest('dialog')?{alias:id}:{action:lastFocused?.dataset.action==='side-notes'?'side-notes':'settings'};}if(id==='warm-seven'&&!['desk','archive','warm-seven'].includes(S.chat.attachment)){toast('Эту приписку можно открыть у стола Армина.');return;}if(!allowedAttachments(openingView(S),D).includes(id)){
  const earlyTool=['board','terminal'].includes(id)&&!S.investigation.noteSaved;
  toast(earlyTool?(S.investigation.events.includes('C1.case-open')?
   "Доска и терминал откроются, когда ты сохранишь записку из папки.":"К этим материалам вернёмся чуть позже. Пока загляни на стол."):"Этого материала в деле пока нет.");return;
 }capture();navigation.go({view:'item',id});}
function runVerify(id,trigger){
 const result=recordCheck(S,id,D);
 if(id==='n17'){rememberRecapProof(S,D,'note-signature');rememberRecapProof(S,D,'note-chain');}
 const preview=!D.archiveTheme&&result.valid&&!S.rootFingerprint&&S.math.trust.root
  ?verifyDocument(D.documents[id],D.certificates,S.math.trust.root):result;
 persist();
 for(const target of document.querySelectorAll('[data-signature-result="'+id+'"]')){
  target.innerHTML=signatureResult(id,preview,S,D);
  const control=target.closest('.signature-inspector')?.querySelector('[data-verify]');
  if(D.archiveTheme&&preview.valid&&control){
   const active=control===trigger||control===document.activeElement;
   control.replaceWith(target);
   if(active)target.focus({preventScroll:true});
  }
  motion.signature(target,preview.trusted);
 }
 return preview;
}
function runCompare(){
 if(unlockedChapter(S)<4)return;
 const compared=S.facts.includes('comparison');capture();discover(S,'report-a',D);discover(S,'report-b',D);addFact(S,'comparison');persist();
 const output=document.getElementById('compare-output');if(!output)return;
 if(D.archiveTheme)render(false);
 else{
  output.innerHTML=comparisonMarkup(D);
  const next=app.querySelector('[data-action="manifest-compare"]');if(next&&D.archiveTheme)next.disabled=false;
  hydrateMaterialViews(S);
 }
 if(!compared){motion.compare();interactions?.sceneEvent('C4.compared');}
 if(D.archiveTheme&&S.drafts.comparison?.manifest==='1'&&!S.completed.includes(4))interactions?.sceneEvent('C4.manifest');
}
function showAuditRejection(message){
 const {id,fields,stage,speaker='Армин',returnId}=auditConclusionIssue(message,S,D);
 const text=id.startsWith('CL.')?CL(id,fields):C5W(id,fields);
 feedback('investigation-feedback',text,false,id);
 const target=document.getElementById('investigation-feedback');
 if(!target)return;
 const credit=document.createElement('span');credit.className='message-author';credit.textContent=speaker;
 target.prepend(credit);
 if(stage){
  const button=document.createElement('button');
  const label=returnId||'C5W.FOUR.EDIT_'+{1:'EVENTS',2:'SESSION',3:'TIME'}[stage];
  button.dataset.auditStage=String(stage);button.dataset.textId=label;button.textContent=C5W(label);target.append(button);
 }
}
function submitAnswer(id,answer,{stay=false,action='story'}={}){
 if(sending||S.completed.includes(id)||(id===8&&S.branchReady))return;
 sending=true;capture();const result=completeChapter(id,answer,S,D,S.chat.draft);
 if(result.ok){S.chat.draft='';S.chapter=chapterNow();S.presentation.replyOpen=false;const next=S.chat.messageIds.indexOf('c'+(id+1)+':intro:0');S.presentation.cursor=next<0?S.chat.messageIds.length:next;if(!stay)S.chat.attachment='';render(false,action);if(id===1&&D.archiveTheme)focusSection('#sm-filed');else if(id===5&&(D.archiveTheme||supportsClarity(D)))focusSection('#audit-filed-title');else document.querySelector('.case-finished')?.scrollIntoView({block:'nearest'});}
 else if(id===5&&supportsClarity(D)){
  showAuditRejection(result.message);persist();
 }else{
  const clarity=supportsClarity(D),copy=id===2&&D.archiveTheme?captureFeedback(result,S,D):null;
  const missing=pendingChecks(id,S,{timeCovered:!!copy?.id,clarity});
  const auditCopy=id===5&&D.archiveTheme&&({'blame':result.message===answerReaction(5,'blame'),'wrong':result.message===answerReaction(5,'wrong')});
  const message=auditCopy?.blame?"Леви: Имя в журнале я вижу. Где доказательство, что за устройством был сам архивист?":auditCopy?.wrong?"Армин: По этому сеансу я не вижу обеих правок. Сверь номера у выбранных событий.":
   id===4&&D.archiveTheme&&result.message===answerReaction(4,'wrong')?"Армин: У выбранной копии другой отпечаток. Сравни его с записью в описи.":result.message;
  feedback('investigation-feedback',(copy?.message||message)+(missing.length?'\nОсталось:\n'+missing.slice(0,3).map(text=>'— '+text).join('\n'):''),false,copy?.id);
  persist();
 }
 sending=false;return result;
}
function showGuide(){
 const chapter=Math.min(8,chapterNow()),topics={1:[0,9],2:[1],3:[2],4:[3],5:[4],6:[5,9],7:[6,9],8:[0]},ids=S.started?topics[chapter]:[8];
 showDialog('На полях',ids.map(index=>'<section class="guide-item"><h3>'+e(GUIDE[index][0])+'</h3><p>'+e(GUIDE[index][1])+'</p></section>').join(''));
}
function showSettings(){
 const sound=D.media.music.length||D.media.soundEffects?.length||D.holiday?.enabled?'<section class="menu-sound"><button data-action="sound">Включить музыку</button><label>Громкость<input id="music-volume" type="range" min="0" max="100" value="'+Math.round(S.settings.volume*100)+'"></label><p id="music-status" role="status"></p></section>':'';
 showDialog('Записи и пауза','<div class="menu-actions"><button data-action="export">Сохранить прохождение</button><button data-action="import">Загрузить прохождение</button>'+(S.started?'<button data-action="recap" data-text-id="RETURN.REPEAT">Где мы остановились?</button>'+(optionalMoments(S).length?'<button data-action="side-notes">На полях · необязательно</button>':'')+(D.keepsake?.text?'<button data-action="keepsake">Приписка на конверте · необязательно</button>':'')+'<button data-settings-open="archive">Письма и находки</button><button data-action="read-history">Перечитать переписку</button>'+(S.branchReady?'<button data-settings-open="paths-workspace">Вернуться в Пути</button>':'')+'<button data-action="pause">Сделать паузу</button>':'')+'<button data-action="guide">На полях</button></div>'+sound+'<details class="extra-menu"><summary>Дополнительно</summary>'+(S.started?'<div class="menu-actions"><button data-settings-open="board">Заметки на столе</button><button data-settings-open="terminal">Терминал архива</button>'+(D.media.music.length?'<button data-settings-open="music">Выбрать трек</button>':'')+'</div>':'')+'<p class="small">'+(D.personal.buildMode==='demo'?'Демонстрационная версия.':'')+'</p><button class="danger" data-action="reset-dialog">Начать заново</button></details>');
 syncSoundButton();
}
function soundPlaying(){return music.snapshot().playing;}
function syncSoundButton(){
 const status=music.snapshot();
 for(const button of document.querySelectorAll('[data-action="sound"]')){
  button.textContent=!D.media.music.length?(D.media.soundEffects?.length?(S.settings.sound?'Выключить звуки':'Включить звуки'):'Звуки не добавлены'):(status.playing||(!status.available&&status.enabled))?'Пауза музыки':S.settings.sound?'Продолжить музыку':'Включить музыку';
  if(D.holiday?.enabled&&!D.media.music.length)button.textContent=S.settings.sound?'Выключить звук':'Включить звук';button.disabled=!D.media.music.length&&!D.media.soundEffects?.length&&!D.holiday?.enabled;button.setAttribute('aria-pressed',String(D.media.music.length?status.playing:S.settings.sound));
 }
 const label=document.getElementById('music-status');
 if(label)label.textContent=status.error||(!D.media.music.length?(D.holiday?.enabled?'Звук шкатулки доступен у стола. Основной саундтрек не добавлен.':D.media.soundEffects?.length?'Музыкальные треки не добавлены; звуки бумаги доступны.':'Локальные звуковые файлы пока не добавлены.'):status.available?(status.title+(status.ducked?' · тише на время голоса':status.finished?' · фрагмент завершён':status.playing?' · '+(SCENE_NAMES[status.sceneId]||'выбранный трек'):' · на паузе')):'Для этой сцены музыка не назначена.');
}
function setSound(enabled){S.settings.sound=enabled;if(enabled){void music.enable();}else {music.pause();effects.stop();}holiday.settingsChanged();persist();syncSoundButton();}
function syncPlanPair(){
 const from=document.getElementById('edge-from'),to=document.getElementById('edge-to');
 const button=document.querySelector('[data-action="edge-add"]'),status=document.getElementById('plan-pair-status');
 if(!from||!to||!button||!status)return;
 const self=from.value===to.value;
 button.disabled=from.disabled||self;
 status.textContent=self?'Выбери две разные работы.':'';
}
function planCheckCopy(result){
 if(!D.archiveTheme||result.ok)return result.message;
 const absent=/^В плане отсутствует ([A-F]) · /u.exec(result.message)?.[1];
 if(absent)return `В плане не хватает работы ${absent} — „${NS('NS.C7.'+absent+'.TITLE')}“.`;
 const relation=/^([A-F]) · .+ требует завершить ([A-F]) · /u.exec(result.message);
 if(relation){const [,b,a]=relation;return `Работу ${b} можно начать только после ${a}. Проверь условия на обеих карточках.`;}
 const cycle=result.message.match(/^Эти действия ждут друг друга: (.+)$/u)?.[1];
 return cycle?`Эти работы ждут друг друга. Проверь стрелки в цепочке ${cycle}.`:result.message;
}
function editPlan(){if(S.math.plan.executed.length)return false;S.math.plan.verified=false;return true;}
document.addEventListener('submit',event=>{
 const form=event.target;if(!(form instanceof HTMLFormElement))return;event.preventDefault();const data=new FormData(form);
 if(form.id==='login-form'){capture();const result=login(S,data.get('callsign'),data.get('phrase'),D);if(result.ok){S.chapter=1;S.chat.scrollTop=0;atBottom=false;navigation.go({view:'item',id:'desk'},{replace:true});motion.after({action:'login-success'});setSound(S.settings.sound);}else{feedback('login-feedback',result.message);if(result.field){const field=form.elements.namedItem(result.field);field.setAttribute('aria-invalid','true');field.focus();}}}
 else if(form.id==='answer-form'){const answer=Object.fromEntries(data);if(Number(form.dataset.id)!==7)answer.evidence=data.getAll('evidence');if(form.dataset.id==='1')answer.path=data.getAll('path');for(const key of Object.keys(answer))if(!Object.hasOwn(DRAFT_LIMITS['answer:'+form.dataset.id],key))delete answer[key];submitAnswer(Number(form.dataset.id),answer);}
 else if(form.id==='cipher-form'){capture();updateCipherDOM();persist();}
 else if(form.id==='portal-form'){capture();const path=String(data.get('path')).trim(),request=virtualRequest(path,S.incident,D);document.getElementById('portal-output').textContent='Статус '+request.status+'\n'+request.body;if(request.status===200&&path===BACKUP_PATH){discover(S,'backup',D);addFact(S,'backup-open');}persist();}
 else if(form.id==='legacy-form'){capture();const result=legacyLogin(String(data.get('token')).trim(),S.incident,D,{P:data.has('P'),S:data.has('S')});document.getElementById('legacy-output').textContent=(result.accepted?'Вход принят. ':'Вход отклонён. ')+result.reason+'\nP='+Number(result.values.P)+' S='+Number(result.values.S)+' R='+Number(result.values.R);}
 else if(form.id==='logic-form'){if(S.completed.includes(6))return;capture();const result=testLogicProject(S,String(data.get('formula')));persist();document.getElementById('truth-output').innerHTML=truthTable(S.math.logic.rows);feedback('logic-feedback',result.message,result.ok);const status=document.querySelector('.project-status');if(status)status.textContent=result.ok?'Проект прикреплён; ещё не применён.':'Проект пока не соответствует политике.';}
 else if(form.id==='terminal-form'){capture();terminalCommand(String(data.get('command')));form.reset();}
});
document.addEventListener('click',async event=>{
 const button=event.target.closest('button');if(!button||button.disabled)return;
 if(button.dataset.graphNode){if(S.completed.includes(1))return;capture();if(S.math.trust.path.length>=12){feedback('path-feedback','Путь уже слишком длинный.');return;}S.math.trust.path.push(button.dataset.graphNode);S.math.trust.verified=false;render(false,'graph-add');return;}
 if(button.dataset.cipherShift){const field=document.querySelector('#cipher-form [name=key]');field.value=String(Math.max(0,Math.min(25,(Number(field.value)||0)+Number(button.dataset.cipherShift))));updateCipherDOM();capture();persist();field.focus({preventScroll:true});return;}
 if(button.dataset.auditEvent!==undefined){capture();S.drafts.audit={...S.drafts.audit,event:button.dataset.auditEvent};if(!S.drafts.audit.source)S.drafts.audit.source='travel-sheet';discover(S,S.drafts.audit.source,D);render(false,'journal-event');return;}
 if(button.dataset.journalSource){capture();S.drafts.audit={...S.drafts.audit,source:button.dataset.journalSource};discover(S,button.dataset.journalSource,D);render(false,'journal-source');return;}
 if(button.dataset.planPick){capture();if(!editPlan()||S.math.plan.mode!=='order')return;if(!S.math.plan.order.includes(button.dataset.planPick))S.math.plan.order.push(button.dataset.planPick);render(false);return;}
 if(button.dataset.track){S.settings.sound=true;void music.preview(button.dataset.track);persist();return;}
 if(button.dataset.trayOpen){openAttachment(button.dataset.trayOpen);return;}
 if(button.dataset.open){
  if(button.id&&button.closest('.sm-sheet,.sm-content')){
   supplyReaders.set(S.investigation.supply,{id:button.id,top:button.closest('.sm-scroll')?.scrollTop||0});
  }
  const desk=button.closest('.scene-desk');
  if(D.archiveTheme&&desk)deskOrigins.set(S,{stage:desk.dataset.deskStage,id:button.dataset.open});
  if(button.closest('.investigation-board,.nw-work,.night-links'))button.focus({preventScroll:true});
  openAttachment(button.dataset.open);return;
 }
 if(button.dataset.settingsOpen){closeDialog(false);openAttachment(button.dataset.settingsOpen);return;}
 if(button.dataset.verify){runVerify(button.dataset.verify,button);return;}
 if(button.dataset.pin){const id=button.dataset.pin;if(!D.documents[id]||!allowedAttachments(S,D).includes(id))return;discover(S,id,D);if(!S.board.includes(id)){S.board.push(id);S.boardPositions[id]={x:0,y:0};}persist();
  if(D.archiveTheme){
   for(const pin of document.querySelectorAll('[data-pin]')){
    if(pin.dataset.pin!==id)continue;
    pin.insertAdjacentHTML('afterend',pinStatus(id,S));
    if(pin===button)pin.nextElementSibling.focus({preventScroll:true});
    pin.remove();
   }
  }else toast('Материал добавлен на доску.');
  return;
 }
 if(button.dataset.unpin){S.board=S.board.filter(id=>id!==button.dataset.unpin);delete S.boardPositions[button.dataset.unpin];render();
  if(D.archiveTheme)(app.querySelector('.investigation-board [data-open]')||app.querySelector('.attachment-header button'))?.focus({preventScroll:true});
  return;
 }
 if(button.dataset.move){const [id,dir]=button.dataset.move.split(':'),pos=S.boardPositions[id]||(S.board.includes(id)?(S.boardPositions[id]={x:0,y:0}):null);if(!pos)return;const axis=['left','right'].includes(dir)?'x':'y';pos[axis]=Math.max(0,Math.min(10,pos[axis]+(['right','down'].includes(dir)?1:-1)));render();return;}
 if(button.dataset.memory){const fragment=MEMORY_FRAGMENTS.find(item=>item.id===Number(button.dataset.memory));const out=document.getElementById('memory-output');out.innerHTML=memoryReveal(fragment,D);motion.memory(fragment?.id);document.querySelectorAll('[data-memory]').forEach(el=>el.setAttribute('aria-pressed',String(el===button)));const field=document.querySelector('#cipher-form [name=memory]');if(field)field.value=String(fragment?.id||'');if(fragment&&!S.investigation.memories.includes(fragment.id))S.investigation.memories.push(fragment.id);capture();persist();interactions?.checkCipher();out.focus({preventScroll:true});out.scrollIntoView({block:'nearest'});return;}
 if(button.dataset.tab){const name=button.dataset.tab;capture();S.drafts.portal={...S.drafts.portal,tab:name};if(name==='source')discover(S,'portal',D);if(name==='requests'){discover(S,'portal-requests',D);addFact(S,'portal-requests');}document.querySelectorAll('[data-tab]').forEach(tab=>tab.setAttribute('aria-selected',String(tab.dataset.tab===name)));document.querySelector('#portal-form [name="tab"]').value=name;const panel=document.getElementById('portal-content');panel.innerHTML=portalTab(name,D);panel.setAttribute('aria-labelledby','tab-'+name);persist();return;}
 if(button.dataset.token){const input=document.getElementById('formula-input');if(input.readOnly)return;const at=input.selectionStart??input.value.length;input.setRangeText(' '+button.dataset.token+' ',at,input.selectionEnd??at,'end');input.focus();capture();updateLogicPreview(true);persist();return;}
 if(button.dataset.planMove!==undefined){capture();if(!editPlan())return;const [value,dir]=button.dataset.planMove.split(':'),n=Number(value),other=n+(dir==='up'?-1:1),p=S.math.plan.order;if(other>=0&&other<p.length)[p[n],p[other]]=[p[other],p[n]];render(false,'plan-move');return;}
 if(button.dataset.planRemove!==undefined){if(!editPlan())return;S.math.plan.order.splice(Number(button.dataset.planRemove),1);render();return;}
 if(button.dataset.edgeRemove!==undefined){if(!editPlan())return;S.math.plan.edges.splice(Number(button.dataset.edgeRemove),1);render();return;}
 if(button.dataset.remediate){capture();const operation=OPERATIONS.find(op=>op.action===button.dataset.remediate);
  const waiting=operation?waitingPlanWork(S.math.plan,operation.id):[];
  const result=remediate(S,button.dataset.remediate,D);if(result.ok){render(false,'remediation');const entry=document.querySelector('[data-execution="'+S.math.plan.executed.at(-1)+'"]');entry?.classList.add('just-executed');motion.play(entry,[{backgroundColor:'#dbe3cc'},{backgroundColor:'transparent'}],220,'operation-result');}if(result.ok&&!result.already){if(button.dataset.remediate==='audit')interactions.sceneEvent('C7.saved');if(button.dataset.remediate==='close')interactions.sceneEvent('C7.closed');if(button.dataset.remediate==='test')submitAnswer(7,{},{stay:true,action:'remediation'});}feedback('remediation-feedback',!result.ok&&waiting.length?`По твоему плану сначала нужно выполнить ${waiting.join(', ')}.`:result.message,result.ok);persist();return;}
 switch(button.dataset.action){
  case 'return-chat':{const warm=['warm-two','warm-four','warm-seven'].includes(S.chat.attachment),focus=warmDeskFocus;returnToDesk();if(warm&&focus){if(focus.alias){const folder=document.querySelector('.desk-filed');if(folder)folder.open=true;document.querySelector('.desk-filed [data-open="'+focus.alias+'"]')?.focus({preventScroll:true});}else document.querySelector('[data-action="'+focus.action+'"]')?.focus({preventScroll:true});warmDeskFocus=null;}break;}
  case 'finale-desk':
   if(S.finaleConfirmed&&S.completed.includes(8)&&['n17','paths-workspace'].includes(S.chat.attachment)){
    returnToDesk();
    app.querySelector('.scene-desk :is([data-holiday-action="parcel-enter"],[data-open="final-letter"])')?.focus();
   }
   break;
  case 'back-to-caller':navigation.backToCaller();break;
  case 'next-case':capture();S.presentation.cursor=S.chat.messageIds.length;S.chat.scrollTop=0;pendingNavigationMotion='case-filed';openAttachment('desk');break;
  case 'demo-paper':effects.play('envelope',{enabled:S.settings.sound,volume:S.settings.volume,reduced:motion.isReduced()});showDialog('Образец бумажного письма · '+D.buildId,openingPaper(D));break;
  case 'guide':showGuide();break;
  case 'recap':showRecap();break;
  case 'side-notes':showDialog('На полях',momentsMarkup(S));break;
  case 'keepsake':if(D.keepsake?.text)showDialog('Приписка на конверте',keepsakeMarkup(D)+(D.archiveTheme?'':'<button data-action="close">Вернуться к материалам</button>'));break;
  case 'settings':capture();showSettings();break;
  case 'entry-letter':{const first=S.presentation.entry==='sealed';capture();S.presentation.entry='letter';render(false,first?'envelope-open':'');document.querySelector('h1')?.focus();break;}
  case 'entry-card':capture();S.presentation.entry='card';render(false);document.querySelector('[name=callsign]')?.focus();break;
  case 'reply-open':openAttachment(MAIN_TOOLS[chapterNow()-1]);break;
  case 'continue-story':{capture();const from=S.presentation.cursor,ids=S.chat.messageIds;let end=ids.findIndex((id,index)=>index>=from&&/^c[1-8]:question$/.test(id));S.presentation.cursor=end<0?ids.length:end+1;jumpTo=ids[from]||'';render(false,'story');break;}
  case 'read-history':if(D.archiveTheme)returnOriginRoute=routeFromState(S);closeDialog(false);capture();S.presentation.cursor=S.chat.messageIds.length;S.chat.scrollTop=0;atBottom=false;navigation.go({view:'chat'});break;
  case 'close':closeDialog();break;
  case 'export':exportSave();break;
  case 'import':document.getElementById('import-file').click();break;
  case 'pause':effects.stop();capture();resumeAfterPause=soundPlaying();music.pause();S.paused=true;persist();showDialog('Можно сделать паузу',`<p>${storageFailed?'Сохрани прогресс в файл.':'Разговор, черновик и открытое вложение сохранены.'} Архив не торопит тебя.</p><button data-action="export">Сохранить прохождение</button><button data-action="close">Продолжить</button>`);break;
  case 'chapter-materials':{const rows=[...document.querySelectorAll('.message-attachments')],target=rows.at(-1)?.closest('[data-message-id]');if(target){const log=document.getElementById('chat-log');log.scrollTop+=target.getBoundingClientRect().top-log.getBoundingClientRect().top;target.querySelector('button')?.focus({preventScroll:true});capture();persist();}break;}
  case 'latest':{const log=document.getElementById('chat-log');log.scrollTop=log.scrollHeight;captureChatPosition();persist();button.hidden=true;break;}
  case 'return-origin':{const route=D.archiveTheme?returnTarget(returnOriginRoute,S,D).route:returnOriginRoute;returnOriginRoute=null;if(route)navigation.go(route);break;}
  case 'jump-n17':if(['n17','paths-workspace'].includes(navigation.current?.id))returnOriginRoute=navigation.current;capture();S.presentation.cursor=Math.max(3,S.presentation.cursor);jumpTo='n17';atBottom=false;navigation.go({view:'chat'});document.querySelector('[data-message-id="n17"]')?.setAttribute('tabindex','-1');document.querySelector('[data-message-id="n17"]')?.focus({preventScroll:true});break;
  case 'sound':{const status=music.snapshot();setSound(D.media.music.length?!(status.playing||(!status.available&&status.enabled)):!S.settings.sound);break;}
  case 'metadata':{try{const d=D.documents[S.chat.attachment],bytes=bytesFromData(d.dataUrl),png=readPNG(bytes);document.getElementById('metadata-output').textContent=png.fields.map(field=>field.key+': '+storyDisplay(field.text)).join('\n')||'Текстовых полей нет.';if(d.id==='courtyard'&&hashBytes(bytes)===d.byteHash)addFact(S,'metadata-read');persist();}catch(error){document.getElementById('metadata-output').textContent=error.message;}break;}
  case 'compare':runCompare();break;
  case 'manifest-toggle':capture();S.drafts.comparison={...S.drafts.comparison,manifest:S.drafts.comparison?.manifest==='1'?'0':'1'};render(false);if(S.drafts.comparison.manifest==='1'&&S.facts.includes('comparison')&&!S.completed.includes(4))interactions.sceneEvent('C4.manifest');break;
  case 'path-undo':if(!S.completed.includes(1)){capture();S.math.trust.path.pop();S.math.trust.verified=false;render(false);}break;
  case 'scratch-hash':document.getElementById('scratch-hash-output').textContent=hashText(document.getElementById('hash-text').value);break;
  case 'path-add':{if(S.completed.includes(1))break;capture();const node=document.getElementById('path-node').value;if(!node)break;if(S.math.trust.path.length>=12){feedback('path-feedback','Путь уже слишком длинный.');break;}S.math.trust.path.push(node);S.math.trust.verified=false;render(false,'graph-add');break;}
  case 'path-clear':if(!S.completed.includes(1)){capture();S.math.trust.path=[];S.math.trust.verified=false;render(false);}break;
  case 'path-check':{capture();const result=verifySelectedPath(S,D);const map=document.querySelector('.certificate-map');if(map)map.dataset.trust=S.math.trust.verified?'verified':'draft';persist();feedback('path-feedback',result.message,result.ok);document.getElementById('trust-proof').textContent=S.math.trust.verified?'Подписи проверены; путь приложен к выводу.':'Путь не подтверждён. Выбор можно изменить.';break;}
  case 'counterexample':{if(S.completed.includes(6))break;capture();const result=captureCounterexample(S,S.math.logic.experiment);persist();feedback('counterexample-feedback',result.message,result.ok);break;}
  case 'plan-edit':if(editPlan()){render(false,'recovery-phase');document.getElementById('plan-mode')?.focus({preventScroll:true});}break;
  case 'plan-add':{capture();if(!editPlan())break;const id=document.getElementById('plan-node').value;if(!id)break;if(S.math.plan.order.includes(id)){feedback('plan-feedback','Эта работа уже есть в плане.');break;}S.math.plan.order.push(id);render(false);break;}
  case 'edge-add':{
   const edge=[document.getElementById('edge-from').value,document.getElementById('edge-to').value];
   if(D.archiveTheme&&edge[0]===edge[1]){syncPlanPair();break;}
   if(S.math.plan.edges.some(item=>item[0]===edge[0]&&item[1]===edge[1])){
    feedback('plan-feedback','Такая связь уже добавлена.',true);break;
   }
   capture();if(!editPlan())break;S.math.plan.edges.push(edge);render(false);
   if(D.archiveTheme)feedback('plan-feedback','Связь добавлена.',true);
   break;
  }
  case 'plan-clear':if(editPlan()){S.math.plan.order=[];S.math.plan.edges=[];render();}break;
  case 'plan-check':{capture();const result=acceptPlan(S,S.math.plan);if(result.ok)render(false,'recovery-phase');feedback('plan-feedback',planCheckCopy(result),result.ok);persist();break;}
  case 'loop':{capture();const result=confirmLoop(S,D);if(result.ok){effect='loop';S.chapter=9;S.presentation.cursor=S.chat.messageIds.length;render(false);motion.branches();if(D.archiveTheme){
    const next=app.querySelector('.surface-paths [data-action="finale-desk"]');
    next?.focus({preventScroll:true});
    next?.scrollIntoView({block:'end',inline:'nearest',behavior:'instant'});
   }}else toast("Не удалось подтвердить записку. Вернись к N-17.");break;}
  case 'contact-start':{
   S.drafts.delivery={...S.drafts.delivery,open:'1'};render(false);
   const review=document.getElementById('contact-review');
   review?.focus({preventScroll:true});
   review?.scrollIntoView({block:'nearest'});break;
  }
  case 'contact-retry':render(false);document.querySelector('[data-action="confirm-contact"]')?.focus();break;
  case 'confirm-contact':{
   if(!S.finaleConfirmed||S.chat.attachment!=='final-letter')break;
   const result=finalLetterCheck(S,D);
   if(!result.trusted){toast(result.reason);break;}
   capture();S.finalContactConfirmed=true;
   if(D.archiveTheme)S.drafts.delivery={...S.drafts.delivery,open:'1'};
   render(false);
   document.getElementById('contact-confirmed')?.focus({preventScroll:true});
   document.querySelector('.final-confirmed')?.scrollIntoView({block:'nearest'});
   break;
  }
  case 'contact-mismatch':
   S.finalContactConfirmed=false;persist();
   feedback('contact-feedback',D.archiveTheme?paperText('NS.F.CONTACT.MISMATCH_TEXT',D):'Контакт не подтверждён. Сверь бумажный лист и номер комплекта; код остаётся скрыт.');
   if(D.archiveTheme){
    document.querySelector('[data-contact-actions]').hidden=true;
    const retry=document.querySelector('[data-action="contact-retry"]');
    retry.hidden=false;
    retry.focus();
   }
   break;
  case 'reset-dialog':showDialog('Начать заново?',`<p>Текущий прогресс можно сначала сохранить в файл.</p><button data-action="export">Сохранить прохождение</button><button class="danger" data-action="reset-confirm">Подтверждаю сброс</button><button data-action="close">Отмена</button>`);break;
  case 'reset-confirm':returnPresence.reset();document.getElementById('automatic-recap')?.remove();effects.stop();music.reset();setSound(false);terminalLines=[TERMINAL_WELCOME];S=newState(D);motion.seenMessages.clear();motion.seenMemories.clear();motion.pathVisits.clear();atBottom=false;navigation.reset();render(false);toast('Начато новое прохождение.');break;
 }
});
document.addEventListener('change',async event=>{
 const input=event.target;document.getElementById('automatic-recap')?.remove();
 if(input.name==='graph-root'&&!S.completed.includes(1)){capture();S.math.trust.root=input.value;S.math.trust.verified=false;clearFeedback('root-feedback');if(D.archiveTheme)updateRootDraft(S,input.value);clearTrustResult();const map=document.querySelector('.certificate-map');if(map)map.dataset.trust='draft';const proof=document.getElementById('trust-proof');if(proof)proof.textContent='Корень изменён. Проверь выбранный путь.';persist();}
 if(input.id==='audit-conclusion'){
  const choice=document.getElementById('audit-choice-text');
  if(choice){choice.hidden=!input.value;choice.textContent=input.value?input.selectedOptions[0].textContent:'';}
  clearFeedback('investigation-feedback');const missing=document.getElementById('missing-audit-conclusion');if(missing)missing.hidden=!!input.value;const finish=document.querySelector('[data-action=audit-finish]');if(finish)finish.disabled=S.completed.includes(5)||!['compromised','traitor'].includes(input.value);capture();persist();}
 if(input.id==='path-message'&&!S.completed.includes(1)){capture();S.math.trust.message=input.value;S.math.trust.path=[...(S.investigation.orderProofs[input.value]?.path||[])];S.math.trust.verified=false;render(false);persist();}
 if(input.dataset.condition){S.math.logic.experiment[input.dataset.condition]=input.checked;document.getElementById('experiment-result').textContent='Старое правило: '+(evaluateFormula(parseFormula(OLD_RULE),S.math.logic.experiment)?'пропускает.':'отказывает.');document.querySelector('[data-condition-value="'+input.dataset.condition+'"]').textContent=Number(input.checked);updateLogicPreview();persist();}
 if(D.archiveTheme&&['edge-from','edge-to'].includes(input.id)){syncPlanPair();clearFeedback('plan-feedback');}
 if(input.id==='plan-mode'){capture();if(switchPlanMode(S,input.value))render(false);}
 if(input.id==='import-file'&&input.files[0]){try{const file=input.files[0];if(file.size>512*1024)throw new Error('Сохранение слишком большое: максимум 512 КБ.');const next=validateSave(await file.text(),D);returnPresence.reset();document.getElementById('automatic-recap')?.remove();effects.stop();music.reset();S=next;S.paused=false;terminalLines=[TERMINAL_WELCOME];atBottom=false;navigation.reset();render(false);toast('Сохранение загружено. Разговор и черновики восстановлены.');}catch(error){toast(error.message);}input.value='';}
 if(input.id==='custom-png'&&input.files[0]){try{const file=input.files[0];if(file.size>12*1024*1024)throw new Error('PNG больше 12 МБ.');const png=readPNG(new Uint8Array(await file.arrayBuffer()));document.getElementById('metadata-output').textContent=`Выбранный PNG: ${png.width} × ${png.height}\n`+png.fields.map(f=>f.key+': '+f.text).join('\n');}catch(error){document.getElementById('metadata-output').textContent=error.message;}}
});
document.addEventListener('toggle',event=>{if(event.target.isConnected&&!event.target.closest('.motion-ghost')&&S.finaleConfirmed&&event.target.matches?.('details.delivery')){S.drafts.delivery={...S.drafts.delivery,open:event.target.open?'1':'0'};persist();}},true);
document.addEventListener('play',event=>{if(event.target.matches('[data-voice]'))music.duck(true);},true);
for(const type of ['pause','ended','error'])document.addEventListener(type,event=>{if(event.target.matches('[data-voice]'))music.duck(false);},true);
document.addEventListener('input',event=>{document.getElementById('automatic-recap')?.remove();if(D.archiveTheme&&event.target.form?.id==='login-form'&&event.target.hasAttribute('aria-invalid')){event.target.removeAttribute('aria-invalid');clearFeedback('login-feedback');}if(event.target.id==='music-volume'){S.settings.volume=Number(event.target.value)/100;music.setVolume(S.settings.volume);holiday.settingsChanged();persist();return;}if(event.target.id==='root-manual'){clearFeedback('root-feedback');if(D.archiveTheme)updateRootDraft(S,event.target.value);}if(event.target.id==='formula-input'&&!S.completed.includes(6)){S.math.logic.formula=event.target.value;updateLogicPreview(true);}if(event.target.closest('#cipher-form')&&event.target.matches('textarea,input[name=key]'))updateCipherDOM();if(event.target.matches('input:not([type=file]),textarea:not([readonly]),select')){clearTimeout(draftTimer);draftTimer=setTimeout(()=>{capture();persist();},200);}});
document.addEventListener('scroll',event=>{if(event.target.matches?.('[data-report-scroll]')){const other=document.querySelector('[data-report-scroll="'+(event.target.dataset.reportScroll==='a'?'b':'a')+'"]');if(other&&Math.abs(other.scrollTop-event.target.scrollTop)>.5)other.scrollTop=event.target.scrollTop;S.drafts.comparison={...S.drafts.comparison,position:String(event.target.scrollTop)};clearTimeout(draftTimer);draftTimer=setTimeout(()=>{capture();persist();},200);}if(event.target.matches?.('.journal-events')){S.drafts.audit={...S.drafts.audit,position:String(event.target.scrollTop)};clearTimeout(draftTimer);draftTimer=setTimeout(()=>{capture();persist();},200);}if(event.target.id==='chat-log'){captureChatPosition();persist();const unread=document.querySelector('.unread');if(unread){const n=S.chat.messageIds.filter(id=>!S.chat.readIds.includes(id)).length;unread.hidden=!n;unread.textContent='Новые сообщения · '+n;}}},true);
window.addEventListener('pagehide',()=>{capture();persist();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){capture();persist();music.pause();}});
document.addEventListener('cancel',event=>{if(event.target.id==='modal'){event.preventDefault();closeDialog();}},true);
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&waitingCargo)return;if(event.key==='Escape'&&!document.querySelector('dialog[open]')&&S.chat.attachment&&S.chat.attachment!=='desk'){event.preventDefault();openAttachment('desk');return;}const tab=event.target.closest('[data-tab]');if(tab&&['ArrowLeft','ArrowRight'].includes(event.key)){event.preventDefault();const tabs=[...document.querySelectorAll('[data-tab]')],at=tabs.indexOf(tab),next=tabs[(at+(event.key==='ArrowRight'?1:tabs.length-1))%tabs.length];next.focus();next.click();}});
function terminalCommand(input){const {command,args}=parseCommand(input);let output='';
 if(command==='help'&&D.archiveTheme)output=archiveCommands(S,D);
 else if(command==='help')output='help — справка\nlist — найденные документы\ninspect ID — открыть\nverify ID — подпись/цепочка\ncompare report-a report-b — сравнение\ndecrypt КЛЮЧ ТЕКСТ — Цезарь\naudit / revoke ID / restore ID — операции принятого плана\nКоманд ОС здесь нет.';
 else if(command==='list')output=S.foundArtifacts.filter(id=>!D.cargo||!oldSupply(id)).map(id=>D.archiveTheme?archiveTitle(id,D)+' · '+id:id).join('\n');
 else if(['inspect','verify'].includes(command)&&args.length===1&&(!D.cargo||!oldSupply(args[0]))&&D.documents[args[0]]&&allowedAttachments(S,D).includes(args[0])){if(command==='inspect'){openAttachment(args[0]);output='Документ открыт.';}else{const r=recordCheck(S,args[0],D);output=r.reason+'\n'+r.chain.map(c=>c.id+' ← '+c.issuer).join('\n');}}
 else if(command==='compare'&&args.join(' ')==='report-a report-b'&&unlockedChapter(S)>=4){runCompare();output='Сравнение выполнено; SHA-256 A: '+hashText(D.documents['report-a'].payload)+'\nSHA-256 B: '+hashText(D.documents['report-b'].payload);}
 else if(command==='decrypt'&&args.length>=2&&unlockedChapter(S)>=3){try{const key=Number(args[0]),text=args.slice(1).join(' ');output=caesar(text,key);discover(S,'cipher-note',D);if(key===9&&normalize(text)===normalize(D.documents['cipher-note'].payload.split('\n')[0])){addFact(S,'cipher-nine');if(!S.investigation.events.includes('C3.decoded'))interactions?.sceneEvent('C3.decoded');queueMicrotask(()=>interactions?.checkCipher());}}catch(error){output=error.message;}}
 else if(command==='audit'&&!args.length){const result=remediate(S,'audit',D);output=D.archiveTheme?auditMessage(result):result.message;}
 else if(command==='revoke'&&args.join(' ')==='RESERVE-03')output=remediate(S,'revoke',D).message;
 else if(command==='restore'&&args.join(' ')==='C-04')output=remediate(S,'restore',D).message;
 else if(D.archiveTheme)output=unavailableCommand(command,args,S);
 else output='Сейчас эта команда недоступна. Введи help, чтобы посмотреть список команд.';
 terminalLines.push('> '+input,output);terminalLines=terminalLines.slice(-60);persist();const log=document.getElementById('terminal-log');if(log){log.textContent=terminalLines.join('\n');log.scrollTop=log.scrollHeight;}
}
if(D.archiveTheme){
 const deskContext={
  data:D,getState:()=>S,capture,render,persist,submit:submitAnswer,verify:runVerify,motion,feedback,toast,
  open:openAttachment,showDialog,toChat,sceneEvent:id=>interactions?.sceneEvent(id),
  auditStage:stage=>navigation.go({view:'item',id:'audit-log',stage}),
  portalStage:stage=>navigation.go({view:'item',id:'portal-workspace',stage})
 };
 installFieldNotes(deskContext);
 installFolio(deskContext);
 installTime(deskContext);
 installExperiment(deskContext);
 installPlan(deskContext);
}
installRecapChecks({data:D,getState:()=>S,capture,render,persist,feedback,verify:runVerify});
installRemarks({data:D,getState:()=>S,capture,render,persist,open:openAttachment,submit:submitAnswer,feedback,showDialog,motion,sceneEvent:id=>interactions?.sceneEvent(id)});
interactions=installInvestigation({data:D,getState:()=>S,capture,render,persist,open:openAttachment,submit:submitAnswer,feedback,toast,verify:runVerify,showDialog,motion,toChat,auditStage:stage=>navigation.go({view:'item',id:'audit-log',stage}),portalStage:stage=>navigation.go({view:'item',id:'portal-workspace',stage}),updateCipher:updateCipherDOM});
navigation=new QuestNavigation({window,buildId:D.buildId,state:()=>S,allowed:()=>allowedAttachments(openingView(S),D),capture:()=>{capture();persist();},focus:()=>{const el=document.activeElement;if(el?.id)return {id:el.id};for(const key of ['mapPost','mapRemove','open','action','rootMode','supplyService','supplyCard','supplyRevocations','supplyView','supplyNode','supplyEdge','supplySlot','helpMenu','helpMode','helpConfirm','mapHypothesis','graphNode','portalStage','auditStage','auditChange','auditTime','investigateSession','selectOrder'])if(el?.dataset?.[key])return {key,value:el.dataset[key]};return null;},apply:applyRoute});
syncChat(S);navigation.start();if(S.paused){S.paused=false;if(resumeAfterPause&&S.settings.sound)void music.enable();resumeAfterPause=false;persist();}if(S.settings.sound)toast('Нажми «Продолжить музыку», когда будешь готова.');

document.addEventListener('visibilitychange',()=>{if(document.hidden)motion.cancel();});
window.addEventListener('pagehide',()=>{motion.cancel();effects.stop();returnPresence.touch();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){effects.stop();returnPresence.touch();}else{returnPresence.arrive(S.started);flushReturnRecap();}});
for(const type of ['pointerdown','keydown','wheel'])document.addEventListener(type,event=>{if(event.isTrusted&&!document.hidden&&Date.now()-returnPresence.last>15000)returnPresence.touch();},{passive:true,capture:true});
holiday.syncMotion();returnPresence.arrive(!!saved.state?.started);queueMicrotask(flushReturnRecap);
