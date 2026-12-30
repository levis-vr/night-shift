import {validateHolidaySave} from './holiday.js';
import {validateRecapProofs} from './recap-proofs.js';
import {evaluateSupply} from './supply.js';
import {cargoFiled} from './cargo.js';
import {evaluateCapture} from './capture.js';
import { answerReaction } from '../content/dialogue.js';
import { PASSPHRASE, BACKUP_PATH } from '../content/chapters.js';
import { verifyDocument, hashText } from '../crypto/verify.js';
import { legacyLogin } from '../tools/tools.js';
import { validateDrafts } from './drafts.js';
import { newMath,validateMath } from './math-state.js';
import { emptyChat,syncChat,chatTransition,validateChat,allowedAttachments } from './chat.js';
import { checkTrustPath,validatePlan,OPERATIONS } from '../math/graphs.js';
import { checkPolicy } from '../math/logic.js';
import {newInvestigation,validateInvestigation,orderProof,postCode,auditChanges,auditComparison,manifestMatch} from './investigation.js';
import {PAPER_CALLSIGN,callsignIssue,normalizeRedesignCallsign} from '../content/redesign-callsign.js';

export const normalize = value => String(value).normalize('NFKC').trim().replace(/\s+/g, ' ').toUpperCase().replace(/Ё/g, 'Е');
export const unlockedChapter = s => s.started ? Math.min(9, s.completed.length + 1) : 0;
export const INCIDENT_KEYS = ['auditSaved','reserveRevoked','backupClosed','ruleClosed','recordsRestored','newKey','oldTokenRejected'];
export const FACTS = ['metadata-read','cipher-nine','comparison','backup-open','portal-requests'];
export function newState(data) {
  return { schemaVersion: 8, buildId: data.buildId, ...data.entryCapability===PAPER_CALLSIGN?{callsign:null}:{}, started: false, completed: [], foundArtifacts: [], checks: [], facts: [], hints: Object.fromEntries(Array.from({length:8}, (_,i)=>[i+1,0])), rootFingerprint: '', incident: {...Object.fromEntries(INCIDENT_KEYS.map(k=>[k,false])),accessFormula:''}, math:newMath(), investigation:newInvestigation(), chat:emptyChat(), presentation:{entry:'card',replyOpen:false,cursor:0}, branchReady: false, finaleConfirmed: false, finalContactConfirmed: false, chapter: 1, board: [], boardPositions: {}, drafts:data.holiday?.enabled?{seasonal:{edition:'ny1',seen:'[]'}}:{}, settings: { sound: false, reducedMotion: false, volume: 0.35 }, paused: false };
}
export function login(state, callsign, phrase, data) {
  if (data.archiveTheme) {
    const name=normalizeRedesignCallsign(callsign),code=String(phrase??'').trim();
    if (!name) return {ok:false,field:'callsign',message:callsignIssue(callsign)};
    if (!/^[0-9]{5}$/u.test(code)) return {ok:false,field:'phrase',message:'Введи ровно пять цифр с бумажного листа.'};
    if (code!==PASSPHRASE) return {ok:false,field:'phrase',message:'Код не совпал. Проверь результат загадки на бумажном листе.'};
    // The pinned legacy validator already preserves login fields in the slot.
    state.drafts.login={callsign:name};
  } else if (normalize(callsign) !== normalize(data.personal.recipientCallsign) || String(phrase).trim() !== PASSPHRASE) {
    return {ok:false,message:'Порядок отметок пока не сходится с записью посыльного. Проверь, что двор стоит между воротами и мостом.'};
  }
  startStory(state);
  return { ok: true, message: 'Пропуск принят. Можно начать разговор.' };
}
export function startStory(state) {
  state.started = true;
  state.chat.attachment='desk';
  syncChat(state);
  state.presentation={entry:'card',replyOpen:false,cursor:1};
}
export function availableArtifact(state, id, data) {
  return Boolean((id!=='RELEASE-04'||state.incident.oldTokenRejected) && state.started && data.documents[id] && data.documents[id].unlock <= unlockedChapter(state));
}
export function discover(state, id, data) {
  if (!availableArtifact(state,id,data)) return false;
  if (!state.foundArtifacts.includes(id)) state.foundArtifacts.push(id);
  return true;
}
export function recordCheck(state, id, data) {
  if (!discover(state,id,data) || (id === 'n17' && !state.rootFingerprint)) return { valid: false, trusted: false, reason: 'Сначала выбери исходный ключ по бумажному письму.', chain: [] };
  const result = verifyDocument(data.documents[id],data.certificates,state.rootFingerprint);
  if (result.valid && !state.checks.includes(id)) state.checks.push(id);
  return result;
}
export function addFact(state, fact) {
  const gates = { 'metadata-read':2, 'cipher-nine':3, comparison:4, 'backup-open':6, 'portal-requests':6 };
  if (!FACTS.includes(fact) || unlockedChapter(state) < gates[fact]) return false;
  if (!state.facts.includes(fact)) state.facts.push(fact);
  return true;
}
const exact = (actual, expected) => Array.isArray(actual) && actual.length === expected.length && expected.every(item => actual.includes(item));
export function validateAnswer(chapter, answer, state, data) {
  if (!Number.isInteger(chapter) || chapter < 1 || chapter > 8 || !state.started || unlockedChapter(state) < chapter) return {ok:false,message:'Эта ветвь ещё не открыта.'};
  if(!answer||typeof answer!=='object'||Array.isArray(answer))return {ok:false,message:'Ответ пока не записан.'};
  const found = (...ids) => ids.every(id=>state.foundArtifacts.includes(id));
  const trusted = id => state.checks.includes(id) && verifyDocument(data.documents[id],data.certificates,state.rootFingerprint || (chapter===1 ? answer.root : '')).trusted;
  const wrong = {ok:false,message:answerReaction(chapter,'wrong')};
  const reaction=key=>({ok:false,message:answerReaction(chapter,key)});
  const missing = reaction('missing');
  switch (chapter) {
    case 1:
      // Only a previously completed save can still use the original proof alone.
      if(!state.completed.includes(1)&&!cargoFiled(state))return missing;
      if(answer.root!==data.rootFingerprint)return reaction('root');
      if(answer.message!==state.investigation.supply.decision)return reaction('issuer');
      {const proof=evaluateSupply(state,data);if(!proof.ok)return proof;}
      break;
    case 2:
      {const proof=evaluateCapture(state,data);if(!proof.ok)return proof;if(String(answer.code)!==proof.code)return wrong;}
      if (!found('courtyard')) return missing;
      break;
    case 3:
      if (Number(answer.memory)!==4) return wrong;
      if (!state.facts.includes('cipher-nine') || !found('cipher-note') || !state.investigation.memories.includes(4)) return missing;
      break;
    case 4:
      if(Array.isArray(answer.evidence)&&answer.evidence.includes('hashOnly'))return reaction('hash');
      if(Array.isArray(answer.evidence)&&answer.evidence.includes('familiar'))return reaction('name');
      if (answer.keep!=='report-a' || answer.isolate!=='report-b' || state.investigation.reportSource!==answer.keep || !manifestMatch(data,answer.keep)) return wrong;
      if (!trusted('archive-manifest') || !trusted('report-a') || !trusted('report-b') || !state.facts.includes('comparison')) return missing;
      break;
    case 5:
      if(answer.conclusion==='traitor'||Array.isArray(answer.evidence)&&answer.evidence.includes('blame'))return reaction('blame');
      if(answer.conclusion==='routine')return reaction('routine');
      if (normalize(answer.session).replace(/\s/g,'')!=='S-17' || answer.conclusion!=='compromised') return wrong;
      if(state.investigation.session!=='S-17'||!auditChanges(state,data)||!auditComparison(state,data).ok)return missing;
      if (!trusted('audit-log') || !trusted('travel-sheet') || !trusted('access-policy')) return missing;
      break;
    case 6:
      if (String(answer.path).trim()!==BACKUP_PATH || normalize(answer.credential)!=='RESERVE-03') return wrong;
      if (!state.facts.includes('backup-open') || !state.facts.includes('portal-requests') || !state.investigation.legacyTested || !state.investigation.events.includes('C6.linked') || !trusted('backup') || !trusted('portal-requests')) return missing;
      if(!trusted('access-requirement')||!state.math.logic.verified||!state.math.logic.counterexample||!checkPolicy(state.math.logic.formula).ok)return reaction('logic');
      break;
    case 7:
      if (!INCIDENT_KEYS.every(key=>state.incident[key])) return wrong;
      break;
    case 8:
      if(answer.conclusion==='obey')return reaction('obey');
      if(answer.conclusion==='destroy')return reaction('destroy');
      if (answer.conclusion!=='preserve') return wrong;
      if (!trusted('n17') || !trusted('audit-log') || JSON.parse(data.documents['audit-log'].payload).n17Changes.length) return missing;
      break;
  }
  return {ok:true};
}
export function completeChapter(chapter, answer, state, data,body='') {
  const result = validateAnswer(chapter,answer,state,data);
  if (!result.ok) return result;
  const replyAnswer=Object.fromEntries(Object.entries(answer).map(([key,value])=>[key,Array.isArray(value)?value.map(String):String(value??'')]));
  state.chat=chatTransition(state.chat,{type:'reply',chapter,answer:replyAnswer,body});
  if (chapter===8) { state.branchReady=true;syncChat(state); return {ok:true,branch:true}; }
  if (!state.completed.includes(chapter)) {
    if (state.completed.length!==chapter-1) return {ok:false,message:'Предыдущая глава ещё не завершена.'};
    state.completed.push(chapter);
  }
  if (chapter===1) state.rootFingerprint=data.rootFingerprint;
  syncChat(state);
  return {ok:true};
}
export function confirmLoop(state, data) {
  if(state.finaleConfirmed)return {ok:true,already:true};
  if (unlockedChapter(state)!==8 || !state.branchReady || !recordCheck(state,'n17',data).trusted) return {ok:false,message:'Сначала установи происхождение предупреждения.'};
  state.finaleConfirmed=true;
  if (!state.completed.includes(8)) state.completed.push(8);
  syncChat(state);
  return {ok:true};
}
export function currentArchive(state,data) {
  const order=JSON.parse(data.documents[state.incident.recordsRestored?'relay-original':'relay-reserve'].payload);
  return {reportPayload:data.documents[state.incident.recordsRestored?'report-a':'report-b'].payload,point:order.point,contact:order.contact};
}
export function finalLetterCheck(state,data){
 let document;try{document=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(data.epilogueB64),c=>c.charCodeAt(0))));}catch{return {trusted:false,reason:'Формат личного письма повреждён.'};}
 const result=verifyDocument(document,data.certificates,state.rootFingerprint);
 if(!result.trusted)return result;
 const payload=JSON.parse(document.payload);
 if(payload.contact!==data.personal.trustedContactDisplay)return {...result,trusted:false,reason:'Контакты не совпали. Код пока скрыт; проверь, что бумажное письмо и архив относятся к одному комплекту.'};
 return result;
}
export function verifyRestoredArchive(state,data) {
  const manifest=data.documents['archive-manifest'],relay=data.documents['relay-original'];
  if(!verifyDocument(manifest,data.certificates,state.rootFingerprint).trusted||!verifyDocument(relay,data.certificates,state.rootFingerprint).trusted) return false;
  const reference=JSON.parse(manifest.payload),records=currentArchive(state,data);
  return hashText(records.reportPayload)===reference.sha256&&records.point===reference.supplyPoint&&records.contact===reference.relayContact;
}
export function remediate(state, action, data) {
  if (unlockedChapter(state)<7) return {ok:false,message:'Сначала установи источник доступа.'};
  const i=state.incident;
  const operation=OPERATIONS.find(op=>op.action===action),plan=state.math.plan;
  if(!operation)return {ok:false,message:'Такого действия в архиве нет.'};
  if(!plan.verified||!validatePlan(plan).ok)return {ok:false,message:'Сначала проверь план операций во вложении восстановления.'};
  if(plan.executed.includes(operation.id)){
    if(action==='test'&&!verifyRestoredArchive(state,data))return {ok:false,message:'Повторная сверка не подтвердила подписанный эталон.'};
    return {ok:true,already:true,message:'Эта операция уже выполнена; повторно данные не изменялись.'};
  }
  if((plan.mode==='order'&&plan.order[plan.executed.length]!==operation.id)||(plan.mode==='graph'&&plan.edges.some(([a,b])=>b===operation.id&&!plan.executed.includes(a))))return {ok:false,message:'Операция ждёт предыдущего результата в принятом плане.'};
  const outcomes = {
    audit: ['auditSaved','Журнал сохранён в дело. Исходные байты и подпись можно перечитать в реестре.'],
    revoke: ['reserveRevoked','RESERVE-03 отозван. Связанные с ним S-17 и S-18 завершены.'],
    close: ['backupClosed','Публичная копия закрыта. Проверенное правило применено; права записи и подписания сняты.'],
    restore: ['recordsRestored','C-04, Северный двор и Северный журнал восстановлены по описи.'],
    issue: ['newKey','Выдан NEW-READ-01. Его единственное право — ARCHIVE-READ.'],
    test: ['oldTokenRejected','Старый токен отклонён. Хеш, пункт и канал поставки совпали с описью.']
  };
  if (!Object.hasOwn(outcomes,action)) return {ok:false,message:'Такого действия в архиве нет.'};
  if (action==='audit' && !recordCheck(state,'audit-log',data).trusted) return {ok:false,message:'Перед сохранением требуется подлинный подписанный аудит.'};
  if (['revoke','close'].includes(action) && !i.auditSaved) return {ok:false,message:'Сначала сохрани аудит. После изменения доступа исходные следы должны остаться в деле.'};
  if (action==='restore' && !(i.auditSaved&&i.reserveRevoked&&i.backupClosed&&i.ruleClosed)) return {ok:false,message:'Данные ещё можно подменить повторно. Перед восстановлением сохрани аудит, отзови резервный пропуск и закрой прежний вход.'};
  if (action==='restore' && !verifyRestoredArchive({...state,incident:{...i,recordsRestored:true}},data)) return {ok:false,message:'Источник восстановления не проходит подпись, контрольную сумму или сверку контакта.'};
  if (action==='issue' && !i.recordsRestored) return {ok:false,message:'Сначала восстанови данные: новый пропуск должен вести в уже проверенный архив.'};
  if (action==='test' && !(i.recordsRestored&&i.newKey)) return {ok:false,message:'Для итоговой проверки сначала восстанови данные и выдай новый доступ только для чтения.'};
  if (action==='test' && legacyLogin(JSON.parse(data.documents.backup.payload).legacyToken,i,data).accepted) return {ok:false,message:'Старый токен всё ещё действует.'};
  if(action==='test'&&!verifyDocument(data.documents['RELEASE-04'],data.certificates,state.rootFingerprint).trusted)return {ok:false,message:'Подпись разрешения отправления не подтвердилась'};
  if (action==='test' && !verifyRestoredArchive(state,data)) return {ok:false,message:'Байты восстановленного отчёта или контакт не совпали с подписанным эталоном.'};
  if(action==='close'&&(!state.math.logic.verified||!checkPolicy(state.math.logic.formula).ok))return {ok:false,message:'Нет проверенного проекта правила из лаборатории.'};
  if(action==='test'&&(!i.ruleClosed||!checkPolicy(i.accessFormula).ok||legacyLogin('',i,data,{P:true,S:true}).role!=='ARCHIVE-READ'))return {ok:false,message:'Применённое правило или минимальные права не прошли итоговую проверку.'};
  i[outcomes[action][0]]=true;
  if(action==='close'){i.ruleClosed=true;i.accessFormula=state.math.logic.formula;}
  plan.executed.push(operation.id);
  if(action==='test')recordCheck(state,'RELEASE-04',data);
  return {ok:true,message:outcomes[action][1]};
}

const fail = message => { throw new Error(message); };
const uniqueStrings = (arr, allowed, max=100) => Array.isArray(arr) && arr.length<=max && new Set(arr).size===arr.length && arr.every(x=>typeof x==='string'&&allowed.includes(x));
export function validateSave(text, data, {verifyFinalLetter=true}={}) {
  if (typeof text!=='string'||text.length>512*1024) fail('Сохранение слишком большое. Допустимо до 512 КБ.');
  let s;
  try { s=JSON.parse(text); } catch { fail('Не удалось прочитать JSON сохранения. Текущий прогресс сохранён.'); }
  if (!s||Array.isArray(s)||typeof s!=='object'||s.schemaVersion!==8)fail('Этот файл относится к другой версии взаимодействий. Открой его в прежнем HTML; текущее прохождение не изменено.');
  if(s.buildId!==data.buildId)fail('Этот файл не подходит к данной сборке. Текущее прохождение не изменено.');
  const defaults=newState(data);
  if (!Object.keys(defaults).every(key=>Object.hasOwn(s,key)) || Object.keys(s).some(key=>!Object.hasOwn(defaults,key))) fail('Схема сохранения повреждена.');
  for(const key of ['started','branchReady','finaleConfirmed','finalContactConfirmed','paused']) if(typeof s[key]!=='boolean') fail('Неверный тип состояния.');
  if(data.entryCapability===PAPER_CALLSIGN){
    const valid=s.started?typeof s.callsign==='string'&&normalizeRedesignCallsign(s.callsign)===s.callsign:s.callsign===null;
    if(!valid)fail('Позывной не соответствует началу игры.');
  }
  if (!Array.isArray(s.completed)||s.completed.length>8||s.completed.some((x,i)=>x!==i+1)) fail('В сохранении нарушен порядок глав.');
  const gate=unlockedChapter(s), ids=Object.keys(data.documents);
  if(!s.started&&(s.completed.length||s.branchReady||s.finaleConfirmed||s.finalContactConfirmed)) fail('Закрытый архив не может содержать завершённое прохождение.');
  if(!uniqueStrings(s.foundArtifacts,ids)||s.foundArtifacts.some(id=>data.documents[id].unlock>gate)) fail('В сохранении есть закрытые материалы.');
  if(!s.started&&s.foundArtifacts.length)fail('Закрытый архив не содержит найденных материалов.');
  validateDrafts(s.drafts,gate);
  if(!uniqueStrings(s.checks,ids)||s.checks.some(id=>!s.foundArtifacts.includes(id)||!verifyDocument(data.documents[id],data.certificates,s.rootFingerprint).valid||(id==='n17'&&!s.rootFingerprint))) fail('Проверки документов повреждены.');
  if(!uniqueStrings(s.facts,FACTS,5)||s.facts.some(f=>({'metadata-read':2,'cipher-nine':3,comparison:4,'backup-open':6,'portal-requests':6}[f]>gate))) fail('Обнаружены проверки из закрытой главы.');
  if(!s.hints||Array.isArray(s.hints)||Object.keys(s.hints).length!==8||Array.from({length:8},(_,i)=>i+1).some(k=>!Number.isInteger(s.hints[k])||s.hints[k]<0||s.hints[k]>3||(k>gate&&s.hints[k]!==0))) fail('Состояние намёков повреждено.');
  if(typeof s.rootFingerprint!=='string'||(s.rootFingerprint&&s.rootFingerprint!==data.rootFingerprint)||(s.completed.length>0&&!s.rootFingerprint)||(!s.started&&s.rootFingerprint)) fail('Корень доверия не соответствует прогрессу.');
  if(!s.incident||Array.isArray(s.incident)||Object.keys(s.incident).length!==INCIDENT_KEYS.length+1||INCIDENT_KEYS.some(k=>typeof s.incident[k]!=='boolean')) fail('Неверное состояние инцидента.');
  const i=s.incident;
  if((gate<7&&INCIDENT_KEYS.some(k=>i[k]))||((i.reserveRevoked||i.backupClosed||i.ruleClosed)&&!i.auditSaved)||i.ruleClosed!==i.backupClosed||(i.recordsRestored&&!(i.reserveRevoked&&i.backupClosed))||(i.newKey&&!i.recordsRestored)||(i.oldTokenRejected&&!i.newKey)||(s.completed.length>=7&&!INCIDENT_KEYS.every(k=>i[k]))) fail('Нарушены зависимости устранения инцидента.');
  if((s.branchReady&&gate<8)||(s.finaleConfirmed&&(s.completed.length!==8||!s.branchReady))||(s.completed.length===8&&!s.finaleConfirmed)||(s.finalContactConfirmed&&!s.finaleConfirmed)) fail('Финал не соответствует завершённым главам.');
  if(s.finalContactConfirmed&&verifyFinalLetter&&!finalLetterCheck(s,data).trusted)fail('Подпись или контакт личного письма не подтверждены.');
  if(!Number.isInteger(s.chapter)||s.chapter<1||s.chapter>Math.max(1,gate)) fail('Недоступная глава.');
  if(!s.settings||Object.keys(s.settings).length!==3||typeof s.settings.sound!=='boolean'||typeof s.settings.reducedMotion!=='boolean'||!Number.isFinite(s.settings.volume)||s.settings.volume<0||s.settings.volume>1) fail('Неверные настройки.');
  if(!uniqueStrings(s.board,ids,50)||s.board.some(id=>!s.foundArtifacts.includes(id))||!s.boardPositions||Array.isArray(s.boardPositions)||typeof s.boardPositions!=='object'||Object.keys(s.boardPositions).some(id=>!s.board.includes(id))) fail('Доска повреждена.');
  for(const [id,pos] of Object.entries(s.boardPositions)) if(!pos||Object.keys(pos).length!==2||!Number.isInteger(pos.x)||!Number.isInteger(pos.y)||pos.x<0||pos.x>10||pos.y<0||pos.y>10) fail('Положение карточки повреждено.');
  validateMath(s,data);validateInvestigation(s,data);validateRecapProofs(s,data);validateChat(s,allowedAttachments(s,data));
  const p=s.presentation;
  if(!p||Array.isArray(p)||Object.keys(p).length!==3||!['sealed','letter','card'].includes(p.entry)||typeof p.replyOpen!=='boolean'||!Number.isInteger(p.cursor)||p.cursor<0||p.cursor>s.chat.messageIds.length||(!s.started&&(p.replyOpen||p.cursor))||(s.started&&p.entry!=='card')||(p.replyOpen&&(s.finaleConfirmed||s.branchReady||s.chat.attachment)))fail('Состояние открытой сцены повреждено.');
  for(const [chapter,reply] of Object.entries(s.chat.replies)){
    validateDrafts({['answer:'+chapter]:reply.answer},gate);
    if(!validateAnswer(Number(chapter),reply.answer,s,data).ok)fail('Сообщение игрока не подтверждено сохранёнными уликами.');
  }
  if(s.completed.some(ch=>!Object.hasOwn(s.chat.replies,ch))||(s.branchReady&&!Object.hasOwn(s.chat.replies,8)))fail('В истории нет принятых выводов.');
  // Check that each completed chapter retains its mandatory evidence, not just a count.
  const canonical = [null,{root:data.rootFingerprint,message:'relay-original',evidence:['contact','chain']},{code:'768'},{memory:4},{keep:'report-a',isolate:'report-b',evidence:['period','manifest']},{session:'S-17',conclusion:'compromised',evidence:['simultaneous','device','changes','role']},{path:BACKUP_PATH,credential:'RESERVE-03'},{},{conclusion:'preserve'}];
  for(const chapter of s.completed) if(!validateAnswer(chapter,canonical[chapter],s,data).ok) fail('Завершённая глава не подтверждена сохранёнными уликами.');
  if(s.branchReady&&!validateAnswer(8,canonical[8],s,data).ok) fail('Ветвь открыта без проверки N-17.');
  validateHolidaySave(s,data);
  return JSON.parse(JSON.stringify(s));
}
export function saveLocal(storage, state) {
  try { const key='letter-quest:'+state.buildId, text=JSON.stringify(state); storage.setItem(key,text); return storage.getItem(key)===text; } catch { return false; }
}
export function loadLocal(storage,data) {
  try { const value=storage.getItem('letter-quest:'+data.buildId); return value?{state:validateSave(value,data)}:{state:null}; } catch(error) {return {state:null,error:error.message};}
}
