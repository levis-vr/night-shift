import {cargoState} from '../engine/cargo.js';
import {notePending} from './opening-note.js';
import {normalizeRedesignCallsign} from '../content/redesign-callsign.js';
import {NS} from '../content/night-shift-writing.js';
import {RD} from '../content/redesign-writing.js';
import {storyDisplay} from '../content/story-display.js';
import {T} from '../content/scenario-rework.js';
import {C5W} from '../content/audit-writing.js';
import {supportsClarity} from './new-player-clarity.js';

const titles={
 'HOLD-04':'HOLD','RELEASE-04':'RELEASE','AUTH-04':'AUTH','supply-policy':'RULE',
 r12:'REVOCATION','relay-original':'ORDER_A','relay-reserve':'ORDER_B',
 'order-registration':'ORDER_REGISTER',n17:'NOTE',courtyard:'PHOTO','route-sheet':'ROUTE',
 'cipher-note':'NOTEBOOK','cipher-lab':'NOTEBOOK','report-a':'REPORT_A','report-b':'REPORT_B',
 'report-registration':'REPORT_REGISTER','archive-manifest':'MANIFEST',timeline:'TIMELINE',
 'audit-log':'AUDIT','travel-sheet':'TRAVEL','access-policy':'ACCESS_OLD',
 'access-requirement':'ACCESS_NEW',portal:'PORTAL','portal-workspace':'PORTAL',
 'portal-requests':'REQUESTS',backup:'BACKUP','final-letter':'FINAL',
};
const displayCopy={
 'HOLD-04':'RD.HOLD.TEXT','RELEASE-04':'RD.RELEASE.TEXT','AUTH-04':'RD.AUTH.TEXT',
 'relay-original':'RD.ORDER.A','relay-reserve':'RD.ORDER.B',courtyard:'RD.PHOTO.PASSPORT',
 'route-sheet':'RD.PRINT.ROUTE.HEADER',
};
const nightDocuments={'HOLD-04':'NS.C1.HOLD.TEXT','AUTH-04':'NS.C1.AUTH.TEXT',
 'relay-original':'NS.C1.ORDER.A','relay-reserve':'NS.C1.ORDER.B'};
const nightSpoken={
 'S3.noteKept':'NS.OPEN.NOTE_KEPT','C1.success':'NS.C1.SUCCESS','C2.success':'NS.C2.SUCCESS',
 'C3.folder':'NS.C3.FOLDER','C3.success':'NS.C3.SUCCESS','C4.success':'NS.C4.SUCCESS',
 'C5.levi':'NS.C5.LEVI','C5.success':'NS.C5.SUCCESS','C6.linked':'NS.C6.LINK.OK',
 'C6.success':'NS.C6.SUCCESS','C7.success':'NS.C7.SUCCESS','C8.checked':'NS.C8.QUESTION',
};
const useAtWorkspace=['S3.reason','S3.noteFound','C1.intro','C1.independence','C2.intro','C2.moblit','C2.rule','C2.remainder',
 'C3.hange','C3.moblit','C3.intro','C4.intro','C4.manifest','C5.intro','C5.action','C6.intro','C6.search',
 'C6.moblit','C6.experimentIntro','C6.project','C7.intro','C8.intro'].map(T);
const nightHistory=new Map(Object.entries(nightSpoken).map(([id,value])=>[T(id),value]));
export function archiveTitle(id,data,fallback=data.documents[id]?.title){
 if(data.archiveTheme&&id==='AUTH-04')return 'Полномочия штабных служб';
 const key=data.archiveTheme&&titles[id];
 return key?RD('RD.TITLE.'+key):fallback;
}
export function archiveDocumentText(id,value,data){
 if(data.archiveTheme&&nightDocuments[id])return NS(nightDocuments[id]);
 const key=data.archiveTheme&&displayCopy[id];
 return key?RD(key):storyDisplay(value);
}
export function displayCallsign(state,data){
 if(state.callsign)return state.callsign;
 const login=state.drafts.login;
 // Older completed entry forms retained the code and used the callsign from print.
 const chosen=data.archiveTheme&&state.started&&login?.phrase===undefined&&normalizeRedesignCallsign(login?.callsign);
 return chosen||data.personal.recipientCallsign;
}
const revisedRemarks=new Map([
 [T('C2.reference'),"Помнишь фотографию из подвала? С тех пор мне всегда интересно, что ещё можно узнать по одному снимку."],
 [T('C4.signatures'),"Обе подписи верны. Выходит, в архиве подписали и изменённый текст."],
]);
export function archiveDialogue(line,state,data,historyId){
 if(data.archiveTheme){
  if(line.textId==='OPEN.S3.SETTLE.01')return NS('NS.OPEN.GREETING',{callsign:displayCallsign(state,data)});
  if(line.textId==='OPEN.S3.SETTLE.03')return cargoState(state).legacy?'':NS('NS.OPEN.FOLDER');
  if(historyId==='opening:question')return NS('NS.OPEN.REPLY');
  if(historyId==='opening:noteFound')return T('S3.noteFound');
  if(historyId==='opening:independence'||historyId==='opening:independenceQuestion'||historyId?.startsWith('event:C1.'))return '';
  if(historyId==='opening:noteKept')return notePending(state)||cargoState(state).legacy?'':'Утром ящики перепутали. Для какого двора вчера собрали груз 04? Вмятины от шнуров лучше видны при боковом свете.';
  if(historyId==='c1:success:0')return cargoState(state).legacy?'':NS('NS.C1.SUCCESS');
  if(historyId==='c2:intro:0')return NS('NS.C2.INTRO');
  if(historyId==='event:C8.checked:0')return "Записку подписали ключом R-09. А в нашей выписке ни одной правки N-17.";
  if(historyId==='c8:success:0')return 'Но почему она уже лежала здесь, когда ты пришла?';
  if(revisedRemarks.has(line.text))return revisedRemarks.get(line.text);
  if(useAtWorkspace.includes(line.text))return '';
  const copy=nightHistory.get(line.text);
  if(copy==='NS.C5.SUCCESS'&&supportsClarity(data))return C5W('C5W.DONE.ARMIN');
  if(copy)return NS(copy);
 }
 const text=storyDisplay(line.text);
 if(data.archiveTheme)return text.replaceAll('{recipientCallsign}',()=>displayCallsign(state,data)).replace(/^ИСКРА(?=[.,\s])/u,()=>displayCallsign(state,data));
 return storyDisplay(line.text);
}
