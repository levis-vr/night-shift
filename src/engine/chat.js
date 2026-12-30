import {holidayViewed} from './holiday.js';
import {DIALOGUES,OPENING,EPILOGUE_MESSAGES,ARCHIVE_NOTES,PATHS_DIALOGUE,EVENT_DIALOGUE} from '../content/dialogue.js';
import {STAGE_HINTS} from '../content/scenario-stage-hints.js';
import {CHAPTERS} from '../content/chapters.js';
export const emptyChat=()=>({messageIds:[],readIds:[],replies:{},draft:'',attachment:'',scrollTop:0,events:[]});
export function catalogue(){
 const map={};
 const put=(id,kind,line='',chapter=0,extra={})=>{const content=typeof line==='string'?{text:line}:line;map[id]={id,kind,text:content.text||'',chapter,speakerId:'armin',sourceType:'conversation',sceneId:chapter?'chapter-'+chapter:'orders',...content,...extra};};
 put('prologue:0','text',OPENING.greeting);put('opening:question','text',OPENING.question);
 put('opening:settle','text',OPENING.settle);
 put('prologue:1','text',OPENING.reason);put('opening:noteFound','text',OPENING.noteFound);
 put('n17','signed','',0,{documentId:'n17',speakerId:'archive',sourceType:'record'});
 put('opening:noteKept','text',OPENING.noteKept);
 put('opening:independenceQuestion','text',OPENING.independenceQuestion);put('opening:independence','text',OPENING.independence);
 for(const d of DIALOGUES){
  const scene={sceneId:d.sceneId};
  d.intro.forEach((line,n)=>put('c'+d.id+':intro:'+n,'text',line,d.id,scene));
  put('c'+d.id+':attachments','attachments','',d.id,{...scene,attachmentIds:d.attachments});
  put('c'+d.id+':reply','reply','',d.id,{...scene,speakerId:'player',sourceType:'reply'});
  d.success.forEach((line,n)=>put('c'+d.id+':success:'+n,'text',line,d.id,scene));
 }
 for(const [key,lines] of Object.entries(EVENT_DIALOGUE))lines.forEach((line,n)=>put('event:'+key+':'+n,'text',line,Number(key[1])));
 put('event:loop','loop','В начале осталась та же записка N-17.',8,{speakerId:'archive',sourceType:'record',sceneId:'paths'});
 PATHS_DIALOGUE.forEach((line,n)=>put('paths:'+n,'text',line,8,{sceneId:'paths'}));
 EPILOGUE_MESSAGES.forEach((line,n)=>put('epilogue:'+n,'text',line,9,{sceneId:'letter'}));
 return map;
}
export function expectedMessages(state){
 if(!state.started)return [];
 const events=state.investigation.events,ids=['prologue:0'];
 if(events.includes('C1.greeting-answer'))ids.push('opening:question','opening:settle','prologue:1');
 if(events.includes('C1.case-open'))ids.push('opening:noteFound');
 if(state.foundArtifacts.includes('n17'))ids.push('n17');
 if(!state.investigation.noteSaved)return ids;
 ids.push('opening:noteKept');
 for(let chapter=1;chapter<=Math.min(8,state.completed.length+1);chapter++){
  const scene=DIALOGUES[chapter-1];if(chapter!==1||events.includes('C1.independence-asked'))scene.intro.forEach((_,n)=>ids.push('c'+chapter+':intro:'+n));
  if(chapter===1&&events.includes('C1.independence-asked'))ids.push('opening:independenceQuestion','opening:independence');
  for(const key of events.filter(key=>Number(key[1])===chapter))EVENT_DIALOGUE[key]?.forEach((_,n)=>ids.push('event:'+key+':'+n));
  if(state.chat.replies[chapter])ids.push('c'+chapter+':reply');
  if(state.completed.includes(chapter)||(chapter===8&&state.branchReady))scene.success.forEach((_,n)=>ids.push('c'+chapter+':success:'+n));
 }
 if(state.finaleConfirmed)ids.push('event:loop',...EPILOGUE_MESSAGES.flatMap((_,n)=>n===2&&state.drafts.seasonal?.edition==='ny1'&&!holidayViewed(state,'envelope')?[]:['epilogue:'+n]));
 return ids;
}
// Pure, idempotent transitions; text of incoming messages is never taken from a save.
export function chatTransition(chat,event){
  const next=structuredClone(chat);
  if(event.type==='reply'&&!Object.hasOwn(next.replies,event.chapter))next.replies[event.chapter]={answer:structuredClone(event.answer),body:String(event.body||'').slice(0,1000)};
  if(event.type==='read'){next.readIds=[...new Set(event.ids)];}
  if(event.type==='event'&&!next.events.includes(event.id))next.events.push(event.id);
  return next;
}
export function syncChat(state){
  state.chat.messageIds=expectedMessages(state);
  state.chat.readIds=state.chat.readIds.filter(id=>state.chat.messageIds.includes(id));
  if(state.finaleConfirmed&&!state.chat.events.includes('loop'))state.chat.events.push('loop');
  return state.chat;
}
export function allowedAttachments(state,data){
  if(!state.started)return [];
  if(!state.investigation?.noteSaved)return state.investigation.events.includes('C1.case-open')?['desk','n17','archive','HOLD-04']:['desk','archive','HOLD-04'];
  const gate=Math.min(9,state.completed.length+1),ids=Object.values(data.documents).filter(d=>d.unlock<=gate&&(d.id!=='RELEASE-04'||state.incident.oldTokenRejected)&&(!['supply-policy','AUTH-04','r12'].includes(d.id)||state.investigation.supply.view.rule)&&(d.id!=='backup'||state.foundArtifacts.includes('backup'))).map(d=>d.id);
  ids.push('desk','archive','board','terminal');
  for(const scene of DIALOGUES.filter(d=>d.id<=gate))ids.push(...scene.attachments);
  if(gate>=1){ids.push('relay-original','relay-reserve','orders-workspace');if(['relay-original','relay-reserve'].every(id=>state.foundArtifacts.includes(id)))ids.push('trust-graph');}
  if(gate>=3)ids.push('cipher-note');
  if(gate>=6&&state.investigation.events.includes('C6.linked'))ids.push('access-requirement');
  if(gate>=6&&state.math.logic.counterexample)ids.push('logic-lab');
  if(gate>=8&&state.branchReady)ids.push('paths-workspace');
  if(state.completed.includes(2))ids.push('warm-two');
  if(state.completed.includes(4))ids.push('warm-four');
  if(state.completed.includes(5))ids.push('judge-memory');
  if(state.investigation.events.includes('C6.experiment'))ids.push('hange-experiments');
  if(state.completed.includes(7)){ids.push('levi-memory');if(state.math.plan.executed.includes('F')&&state.incident.oldTokenRejected)ids.push('warm-seven');}
  if(state.finaleConfirmed)ids.push('final-letter');
  if(data.media.music.length)ids.push('music');
  return [...new Set(ids)];
}
export function validateChat(state,allowedAttachments){
  const c=state.chat,keys=Object.keys(emptyChat());
  if(!c||Array.isArray(c)||Object.keys(c).length!==keys.length||keys.some(key=>!Object.hasOwn(c,key)))throw new Error('Схема переписки повреждена.');
  if(!c.replies||Array.isArray(c.replies)||typeof c.replies!=='object')throw new Error('Ответы переписки повреждены.');
  const expected=expectedMessages(state);
  if(!Array.isArray(c.messageIds)||JSON.stringify(c.messageIds)!==JSON.stringify(expected))throw new Error('В переписке есть преждевременные или повторные сообщения.');
  if(!Array.isArray(c.readIds)||new Set(c.readIds).size!==c.readIds.length||c.readIds.some(id=>!expected.includes(id)))throw new Error('Отметки прочтения повреждены.');
  if(typeof c.draft!=='string'||c.draft.length>1000||typeof c.attachment!=='string'||(c.attachment&&!allowedAttachments.includes(c.attachment))||!Number.isFinite(c.scrollTop)||c.scrollTop<0||c.scrollTop>1000000)throw new Error('Позиция переписки или черновик повреждены.');
  if(!Array.isArray(c.events)||new Set(c.events).size!==c.events.length||c.events.some(id=>!['loop'].includes(id))||c.events.includes('loop')!==state.finaleConfirmed)throw new Error('Сюжетное событие не соответствует прогрессу.');
  if(!c.replies||Array.isArray(c.replies)||typeof c.replies!=='object'||Object.keys(c.replies).some(key=>!/^([1-8])$/.test(key)))throw new Error('Ответы переписки повреждены.');
  for(const [id,reply] of Object.entries(c.replies))if(!reply||Object.keys(reply).length!==2||!Object.hasOwn(reply,'answer')||typeof reply.body!=='string'||reply.body.length>1000||!(state.completed.includes(Number(id))||(Number(id)===8&&state.branchReady)))throw new Error('Ответ относится к незавершённому этапу.');
  return true;
}
export {ARCHIVE_NOTES};
