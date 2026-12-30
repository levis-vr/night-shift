import {NS} from '../content/night-shift-writing.js';
import {CL} from '../content/new-player-clarity-writing.js';
import {supportsClarity} from './new-player-clarity.js';
import {notebookGuide} from './field-notes.js';
import {editions,node,printScene,instrumentViews} from './watch-plates.js';

// The archive edition moves a few opening lines to the document reader.
// Reuse that edition's line on an otherwise empty leaf, never over a reply.
function contextLine(n,S,D){
 const events=S.investigation.events;
 switch(n){
  case 1:return 'NS.OPEN.NOTE_KEPT';
  case 2:return S.facts.includes('metadata-read')?'NS.C2.ROUTE':'NS.C2.INTRO';
  case 3:return notebookGuide(S,D);
  case 4:
   if(!S.facts.includes('comparison'))return 'NS.C4.INTRO';
   if(S.checks.includes('archive-manifest'))return '';
   if(S.drafts.comparison?.manifest==='1')return 'NS.C4.MANIFEST';
   return supportsClarity(D)?'CL.C4.DIFF_NEXT':'NS.C4.DIFF';
  case 6:
   if(S.math.logic.counterexample)return 'NS.C6.FORMULA';
   if(events.includes('C6.linked'))return 'NS.C6.EXPERIMENT';
   if(S.facts.includes('backup-open'))return 'NS.C6.LINK';
   return supportsClarity(D)?'CL.C6.PATH_ACTION':'NS.C6.SEARCH';
  case 7:return S.math.plan.verified?'':'NS.C7.INTRO';
  case 8:return S.branchReady||events.includes('C8.checked')?'NS.C8.QUESTION':'NS.C8.INTRO';
  default:return '';
 }
}
// Preserve the game's own controls (including their IDs and eligibility). The
// folio presents whichever papers deskScene actually placed on the desk.
function materialButton(button,primary=false){
 const title=button.querySelector('.desk-object-title');
 const action=button.querySelector('.desk-object-action');
 const mark=button.querySelector('.desk-object-progress');
 const parcel=button.dataset.holidayAction==='parcel-enter';
 const note=button.matches('.desk-saved-note');
 if(title||parcel||note){
  const label=parcel?button.lastElementChild.textContent:note?'Записка N-17':
   button.dataset.open==='final-letter'?action.textContent:title.textContent;
  button.replaceChildren(node('span','nw-title',label));
  if(mark)button.append(node('small','nw-mark',mark.textContent));
 }
 button.className='nw-material'+(primary?' primary':'');
 return button;
}
let detachLayout;
export function mountArchiveDesk(app,S,D){
 detachLayout?.();detachLayout=null;
 const main=app.querySelector('#main');
 if(!main||!D.archiveTheme)return;
 const night=main.querySelector('.night-links');
 if(night){
  night.append(...app.querySelectorAll('.utility [data-action=online-menu]'));
  app.querySelector('.utility')?.remove();
  return;
 }
 const room=main.querySelector('.desk-room');
 if(!room){instrumentViews(main,S,D);return;}
 const n=main.dataset.deskStage==='personal'?9:Number(main.dataset.chapter);
 const atPaths=main.dataset.deskStage==='paths';
 const top=node('header','nw-top');
 const heading=room.querySelector('.desk-topbar h1'),name=room.querySelector('.desk-callsign');
 heading.className='nw-sr';
 top.append(heading);
 if(name){name.className='nw-call';top.append(name);}
 const nav=node('div','nw-actions');
 nav.append(...room.querySelectorAll('.desk-topbar button'),...app.querySelectorAll('.utility [data-action=online-menu]'));
 app.querySelector('.utility')?.remove();top.append(nav);
 const bookmark=room.querySelector('.desk-saved-note');
 const book=node('section','nw-folio');
 const notes=node('div','nw-notes');
 const chapter=node('span','nw-chapter',n===9?'Ночная смена':atPaths?'Глава 8 из 8 · R-09':'Глава '+n+' из 8');
 const title=node('h2','',atPaths?'Пути':editions[n-1][0]);
 const buttons=node('div','nw-papers');
 const voice=room.querySelector('.desk-voice');
 voice.querySelector('img')?.remove();
 for(const b of room.querySelectorAll('.desk-object[data-open],.desk-holiday-parcel')){
  const primary=b.classList.contains('desk-active')||n===9;
  buttons.append(materialButton(b,primary));
 }
 const talk=voice.querySelector('.desk-talk');
 if(!talk.childElementCount){
  const key=contextLine(n,S,D);
  if(key){
   const line=node('div','desk-line');line.dataset.textId=key;
   line.append(node('span','message-author','Армин'),node('p','',key.startsWith('CL.')?CL(key):NS(key)));
   talk.append(line);
  }
 }
 if(n===1){
  const goal=node('p','nw-cargo-goal','Собери обе партии. В каждой раме должны сойтись и герб, и следы сетки.');
  talk.after(goal,buttons);
 }else talk.after(buttons);
 notes.append(chapter,title,voice);
 const picture=node('div','nw-photo');
 picture.append(printScene(n,S,D));
 book.append(picture,notes);
 room.className='nw-work';room.replaceChildren(top,book);
 if(bookmark){
  bookmark.className='nw-bookmark';bookmark.setAttribute('aria-label','Перечитать записку N-17');
  bookmark.textContent='N-17';book.append(bookmark);
 }
 // On a short phone, put the live task ahead of general navigation, including in Tab order.
 const compact=matchMedia('(max-width:750px) and (max-height:700px)');
 function layout(){
  const first=compact.matches?book:top;
  if(room.firstElementChild!==first)room.prepend(first);
 }
 compact.addEventListener('change',layout);layout();
 detachLayout=()=>compact.removeEventListener('change',layout);
 main.classList.add('nw-album');
 main.classList.toggle('nw-dawn',n===9);
}
