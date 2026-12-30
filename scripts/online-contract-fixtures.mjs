import {setCargo,fileCargo} from '../src/engine/cargo.js';
import assert from 'node:assert/strict';
import {newState,startStory,login,discover,recordCheck,addFact,completeChapter,confirmLoop,remediate,validateSave} from '../src/engine/state.js';
import {PAPER_CALLSIGN} from '../src/content/redesign-callsign.js';
import {captureCounterexample,testLogicProject,acceptPlan} from '../src/engine/math-state.js';
import {OPERATIONS} from '../src/math/graphs.js';
import {BACKUP_PATH} from '../src/content/chapters.js';
import {syncChat} from '../src/engine/chat.js';
function prepareEvidence(s,ch,data){
 const i=s.investigation;i.noteSaved=true;
 if(ch===1){
  for(const key of ['C1.greeting-answer','C1.case-open','C1.note-read'])if(!i.events.includes(key))i.events.push(key);
  discover(s,'n17',data);
  // This solution belongs only to synthetic server fixtures, never to the player.
  const layout='ABCHXDGFE......JKLQYMPON',pieces='ABCDEFGHJKLMNOPQXY';
  const items=Array.from(layout,c=>c==='.'?null:pieces.indexOf(c)),angles=[];
  for(const start of [0,15])for(let n=0;n<9;n++)angles[items[start+n]]=[0,0,1,3,0,1,3,2,2][n];
  assert.ok(setCargo(s,data,{items,angles,side:false,rejected:false}));
 }
 if(ch===2){i.posts=['M2','R1','S3'];i.capture.time='09:22';}
 if(ch===3)i.memories=[4];
 if(ch===4){i.reportSource='report-a';for(const id of ['report-a','report-b'])recordCheck(s,id,data);}
 if(ch===5){i.auditEvents=[3,5];i.auditPair=[3,4];i.session='S-17';for(const id of ['audit-log','travel-sheet','access-policy'])recordCheck(s,id,data);}
 if(ch===6){i.legacyTested=true;if(!i.events.includes('C6.linked'))i.events.push('C6.linked');for(const id of ['backup','portal-requests'])recordCheck(s,id,data);}
}
export function fixture(data,count=0,{ready=false}={}){
 const s=newState(data);
 if(data.entryCapability===PAPER_CALLSIGN){s.callsign='Ласточка';startStory(s);}
 else assert.ok(login(s,data.personal.recipientCallsign,'38164',data).ok);
 const answers={2:{code:'768'},3:{memory:'4'},4:{keep:'report-a',isolate:'report-b',evidence:['period','manifest']},5:{session:'S-17',conclusion:'compromised'},6:{path:BACKUP_PATH,credential:'RESERVE-03'},7:{},8:{conclusion:'preserve'}};
 for(let ch=1;ch<=count+(ready?1:0);ch++){
  for(const id of ({1:[],2:['courtyard'],3:['cipher-note'],4:['report-a','report-b','archive-manifest'],5:['audit-log','travel-sheet','access-policy'],6:['portal','portal-requests','backup','access-requirement'],8:['n17']}[ch]||[])){discover(s,id,data);recordCheck(s,id,data);}
  for(const f of ({2:['metadata-read'],3:['cipher-nine'],4:['comparison'],6:['backup-open','portal-requests']}[ch]||[]))addFact(s,f);
  if(ch===6){assert.ok(captureCounterexample(s,{P:false,S:true,R:true}).ok);assert.ok(testLogicProject(s,'(P & S) | (P & R)').ok);}
  prepareEvidence(s,ch,data);
  if(ch===1&&count>0){answers[1]=fileCargo(s,data).answer;assert.ok(answers[1]);}
  if(ch===7){const order=['A','C','B','D','E','F'];assert.ok(acceptPlan(s,{mode:'order',order}).ok);for(const id of order)assert.ok(remediate(s,OPERATIONS.find(o=>o.id===id).action,data).ok);}
  if(ch<=count){assert.ok(completeChapter(ch,answers[ch],s,data).ok,'chapter '+ch);if(ch===8)assert.ok(confirmLoop(s,data).ok);}
 }
 s.chapter=Math.min(8,count+1);s.chat.attachment=ready&&count===0?'orders-workspace':count===8?'final-letter':'desk';syncChat(s);s.presentation.cursor=s.chat.messageIds.length;
 return validateSave(JSON.stringify(s),data);
}
