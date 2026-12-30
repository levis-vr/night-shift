import {parcelStage} from '../engine/holiday.js';
import {assertCargoTransition,cargoFiled} from '../engine/cargo.js';
import {newState,startStory,validateSave} from '../engine/state.js';
import {normalizeRedesignCallsign,PAPER_CALLSIGN} from '../content/redesign-callsign.js';
import {CHAPTERS} from '../content/chapters.js';
import {canonical,byteLength,STATE_BYTES} from './protocol.js';
import {entryAuthorizer,ENTRY_POLICY} from './entry-authorization.js';
export function versionValidator(data){
 const redesign=data.entryCapability===PAPER_CALLSIGN;
 function validate(state){if(byteLength(state)>STATE_BYTES)throw Error('State exceeds UTF-8 limit');return validateSave(JSON.stringify(state),data);}
 function initialState(){return validate(newState(data));}
 function validateTransition(oldState,nextState){
  const old=validate(oldState),next=validate(nextState);
  if(old.started&&!next.started||old.branchReady&&!next.branchReady||old.finaleConfirmed&&!next.finaleConfirmed||old.rootFingerprint&&next.rootFingerprint!==old.rootFingerprint)throw Error('Accepted progress rollback');
  if(redesign&&old.started&&old.callsign!==next.callsign)throw Error('Confirmed callsign replacement');
  assertCargoTransition(old,next);
  const oldViews=JSON.parse(old.drafts.seasonal?.seen||'[]'),nextViews=JSON.parse(next.drafts.seasonal?.seen||'[]');
  if(oldViews.some(id=>!nextViews.includes(id))||old.drafts.seasonal?.leviRead==='1'&&next.drafts.seasonal?.leviRead!=='1'||old.finaleConfirmed&&parcelStage(next)<parcelStage(old))throw Error('Seasonal progress rollback');
  if(canonical(next.completed.slice(0,old.completed.length))!==canonical(old.completed))throw Error('Completed chapters rollback');
  for(const [chapter,reply] of Object.entries(old.chat.replies))if(canonical(next.chat.replies[chapter])!==canonical(reply))throw Error('Accepted answer replacement');
 }
 function project(state){const s=validate(state),n=s.completed.length;return {currentChapter:Math.min(8,n+1),lastCompletedTask:n?{chapter:n,title:n===1&&!cargoFiled(s)?'Поставка 04':CHAPTERS[n-1].title}:null,finaleConfirmed:s.finaleConfirmed===true&&s.completed.includes(8)};}
 const version={buildId:data.buildId,schemaVersion:8,initialState,validate,validateTransition,project};
 if(!redesign)return {...version,entryPolicy:ENTRY_POLICY,authorizeEntry:entryAuthorizer({validate,validateTransition})};
 function startRedesignEntry(state,{callsign}){
  const next=validate(state);
  if(next.started||typeof callsign!=='string'||normalizeRedesignCallsign(callsign)!==callsign)throw Error('Invalid paper entry transition');
  next.callsign=callsign;
  startStory(next);
  return validate(next);
 }
 return {...version,entryCapability:PAPER_CALLSIGN,startRedesignEntry,readRedesignCallsign:state=>state.callsign};
}
