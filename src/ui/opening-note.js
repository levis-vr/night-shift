import {NS} from '../content/night-shift-writing.js';
import {e} from './html.js';
import {cargoEvent} from '../engine/cargo.js';

// Only new readings pause here. A pre-existing saved note never rewinds the desk.
const pause='C1.note-pending',continued='C1.note-continued';
export const pinWaitMessage='Документ закреплён. Доска откроется, когда перейдём к делу.';
const writes=new WeakMap();
export function notePending(s){
 return !s.completed.length&&s.investigation.noteSaved&&s.investigation.events.includes(pause)&&!cargoEvent(s);
}
export function legacyOpening(s){
 return s.investigation.noteSaved&&!s.completed.length&&!notePending(s)&&!s.investigation.events.includes(continued)&&!cargoEvent(s);
}
// Keep the opening's navigation and archive until the player explicitly leaves the note.
export function openingView(s){
 return notePending(s)?{...s,investigation:{...s.investigation,noteSaved:false}}:s;
}
export function noteMessage(s){
 const phase=writes.get(s);
 return NS(phase==='saving'?'NS.OPEN.NOTE_SAVING':phase==='error'?'NS.OPEN.NOTE_ERROR':'NS.OPEN.NOTE_SAVED');
}
export function noteControls(s){
 const phase=writes.get(s);
 const saved=notePending(s)&&!phase;
 const label=saved?'NS.OPEN.NOTE_CONTINUE':phase==='saving'?'NS.OPEN.NOTE_SAVING':'NS.OPEN.NOTE_SAVE';
 const status=saved?'NS.OPEN.NOTE_SAVED':phase==='error'?'NS.OPEN.NOTE_ERROR':'';
 const text=status?'<span role="status" id="note-save-status" data-text-id="'+status+'">'+e(NS(status))+'</span>':'';
 return text+'<button type="button" class="primary" data-text-id="'+label+'" data-action="'+(saved?'note-continue':'save-note')+'"'+
  (status?' aria-describedby="note-save-status"':'')+(phase==='saving'?' aria-disabled="true"':'')+'>'+e(NS(label))+'</button>';
}
function update(s){
 if(s.chat.attachment==='desk'){
  const status=document.querySelector('#night-note-status');
  if(status)status.textContent=noteMessage(s);
 }
 if(s.chat.attachment!=='n17')return;
 const box=document.querySelector('#app [data-note-controls]');
 if(!box)return;
 const focus=box.contains(document.activeElement)||document.activeElement===document.body;
 box.innerHTML=noteControls(s);
 if(focus){
  const button=box.querySelector('button');
  button.focus({preventScroll:true});
  button.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
 }
}
export function noteAcknowledged(s,confirmed){
 if(!writes.has(s)||!notePending(s)||!notePending(confirmed))return;
 writes.delete(s);
 update(s);
}
export function noteInterrupted(s){
 if(writes.get(s)!=='saving')return;
 writes.set(s,'error');
 update(s);
}
export function saveOpeningNote(s,persist){
 if(s.chat.attachment!=='n17'||s.completed.length||s.investigation.noteSaved&&writes.get(s)!=='error')return;
 const i=s.investigation;
 i.noteSaved=true;
 for(const id of ['C1.note-read',pause])if(!i.events.includes(id))i.events.push(id);
 writes.set(s,'saving');
 update(s);
 persist(true);
}
export function leaveOpeningNote(s){
 if(s.chat.attachment!=='n17'||!notePending(s)||writes.has(s))return false;
 const events=s.investigation.events;
 events[events.indexOf(pause)]=continued;
 return true;
}
