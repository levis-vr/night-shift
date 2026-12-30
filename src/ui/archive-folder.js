import {notePending,openingView,pinWaitMessage} from './opening-note.js';
import {allowedAttachments} from '../engine/chat.js';
import {holidayEnabled,holidayAvailable,holidayViewed} from '../engine/holiday.js';
import {optionalMoments,momentLinks} from './optional-moments.js';
import {archiveTitle} from './archive-display.js';
import {cargoState} from '../engine/cargo.js';
import {filedCaption,cargoLink,priorSupplySource} from './case-guidance.js';
import {editions} from './watch-plates.js';
import {e} from './html.js';

const roman=['I','II','III','IV','V','VI','VII','VIII'];
const cases=['orders-workspace','map','cipher-lab','comparison','audit-log','logic-lab','recovery-plan','n17'];
const seasonal=[['branch','Ветка'],['lights','Гирлянда']];
// A view preference has no bearing on the evidence, history or portable save.
const views=new WeakMap();
function view(s){
 if(!views.has(s))views.set(s,{seen:new Set(),sections:new Map(),focus:''});
 return views.get(s);
}
function notes(s,d){
 const written=optionalMoments(s,{filed:true});
 const winter=holidayEnabled(d)?seasonal.filter(([id])=>holidayAvailable(s,id,holidayViewed(s,id))):[];
 const keepsake=s.investigation.noteSaved&&d.keepsake?.text&&!d.keepsake.preview;
 const keys=[...written.map(n=>n.id),...winter.filter(([id])=>!holidayViewed(s,id)).map(([id])=>id),...(keepsake?['keepsake']:[])];
 return {winter,keys,keepsake,available:!!(written.length||winter.length||keepsake)};
}
function marker(s,d){
 return notes(s,d).keys.some(id=>!view(s).seen.has(id))?'<span class="af-new" role="img" aria-label="Новое на полях"></span>':'';
}
export function archiveButton(s,d){
 return '<button type="button" data-open="archive">Все материалы'+marker(s,d)+'</button>';
}
function margins(s,d){
 const {winter,keepsake,available}=notes(s,d);
 if(!available)return '';
 const holiday=winter.map(([id,label])=>{
  const seen=holidayViewed(s,id);
  return `<button type="button" data-holiday-note="${id}"${seen?' data-holiday-reread':''}>${label}<span>${seen?'Перечитать приписку':'Прочесть приписку'}</span></button>`;
 }).join('');
 return `<details data-folder="notes"><summary>На полях${marker(s,d)}</summary>
  <div class="af-links">${momentLinks(s,{filed:true})}${keepsake?'<button data-action="keepsake">Приписка на конверте</button>':''}${holiday}</div></details>`;
}
function index(s,d){
 const allowed=new Set(allowedAttachments(openingView(s),d));
 const last=Math.min(8,s.completed.length+1);
 // Keep undiscovered evidence behind the original scene that reveals it.
 const sources=new Set([...s.foundArtifacts,'HOLD-04','RELEASE-04']);
 if(s.investigation.noteSaved){
  for(const id of ['n17','courtyard','archive-manifest','travel-sheet'])sources.add(id);
 }
 // The journal is itself the active workspace, including before its first open.
 if(s.investigation.noteSaved&&allowed.has('audit-log'))sources.add('audit-log');
 const docs=Array.from({length:last},()=>[]);
 for(const id of sources){
  if(!allowed.has(id)||!d.documents[id]||priorSupplySource(id))continue;
  const chapter=id==='n17'&&last===8?8:Math.max(1,d.documents[id].unlock);
  if(chapter<=last)docs[chapter-1].push(id);
 }
 return docs.map((ids,i)=>{
  const n=i+1,done=s.completed.includes(n),preferred=cases[i];
  const target=allowed.has(preferred)?preferred:null;
  const link=(id,title,cls='')=>`<button type="button" class="${cls}" data-open="${e(id)}">${e(title)}</button>`;
  const legacy=n===1&&done&&cargoState(s).legacy;
  const lead=done&&target?link(target,n===1?cargoLink(s):filedCaption(n),'af-ruling'):'';
  const lines=ids.filter(id=>!lead||id!==target).map(id=>link(id,archiveTitle(id,d))).join('');
  const extra=n===6&&allowed.has('portal-workspace')?link('portal-workspace','Старый портал снабжения'):'';
  const work=!done&&target&&!ids.includes(target)?link(target,n===1?cargoLink(s):['','Карта постов','Записная книжка Ханджи','Две копии C-04','Журнал','Проект правила','Порядок работ','Записка N-17'][i]):'';
  if(!lead&&!lines&&!extra&&!work)return '';
  return `<details class="af-case" data-folder="case-${n}"${n===last?' open':''}>
   <summary><span class="af-number">${roman[i]}</span><span>${e(legacy?'Поставка 04':editions[i][0])}</span><small>${done?'Подшито':'В работе'}</small></summary>
   <div class="af-content">${lead?'<h4>Мой вывод</h4>'+lead:''}
    ${lines||extra||work?'<h4>Материалы</h4><div class="af-docs">'+work+lines+extra+'</div>':''}
   </div></details>`;
 }).reverse().join('');
}
export function archiveFolder(s,d){
 const started=s.investigation.noteSaved&&!notePending(s);
 return `<div class="af-folder">
 <header><span>Архив разведкорпуса</span><h2>Все материалы</h2></header>
 <section class="af-index" aria-label="Дела по главам">${index(s,d)}</section>
 <aside><div class="af-dialogue"><button data-action="read-history">К разговору</button>
 ${started&&!s.finaleConfirmed?'<button data-action="recap" data-text-id="RETURN.REPEAT">Где мы остановились?</button>':''}</div>
 ${margins(s,d)}
 ${started?'<details data-folder="tools"><summary>Инструменты</summary><div class="af-links"><button data-open="board">Доска расследования</button><button data-open="terminal">Терминал архива</button></div></details>':s.board.length?'<p>'+pinWaitMessage+'</p>':''}
 </aside></div>`;
}

export function mountFolder(app,s,d){
 const folder=app.querySelector('.af-folder');
 if(!folder)return;
 const pref=view(s);
 for(const section of folder.querySelectorAll('details[data-folder]')){
  const name=section.dataset.folder;
  if(pref.sections.has(name))section.open=pref.sections.get(name);
  section.addEventListener('toggle',()=>{
   if(!section.isConnected)return;
   pref.sections.set(name,section.open);
   if(name==='notes'&&section.open){
    for(const id of notes(s,d).keys)pref.seen.add(id);
    section.querySelector('.af-new')?.remove();
   }
  });
 }
 for(const button of folder.querySelectorAll('button')){
  const {open,action,holidayNote}=button.dataset;
  button.id='af-'+(open||action||holidayNote);
  button.addEventListener('click',()=>{
   pref.focus=button.id;
   for(const section of folder.querySelectorAll('details[data-folder]'))pref.sections.set(section.dataset.folder,section.open);
   button.focus({preventScroll:true});
  },true);
 }
}
export function returnToFolder(app,s){
 const id=view(s).focus;
 const target=id&&app.querySelector('.af-folder #'+id);
 if(target&&target.getClientRects().length)target.focus({preventScroll:true});
}
