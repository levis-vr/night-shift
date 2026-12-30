import {notePending,noteMessage} from './opening-note.js';
import {archiveButton} from './archive-folder.js';
import {artSource} from './art.js';
import {NS} from '../content/night-shift-writing.js';
import {RD} from '../content/redesign-writing.js';
import {archiveTitle,archiveDialogue,displayCallsign} from './archive-display.js';
import {holidayEnabled} from '../engine/holiday.js';
import {renderDeskParcel} from './holiday.js';
import {W} from '../content/warm-moments.js';
import {optionalMoments,momentLinks} from './optional-moments.js';
import {cargoEvent} from '../engine/cargo.js';
import {deskMark,filedCaption,cargoLink} from './case-guidance.js';
import {e} from './html.js';
import {receiptTime} from '../content/chronology.js';
import {DIALOGUES,OPENING,SPEAKERS,EVENT_DIALOGUE} from '../content/dialogue.js';
import {T} from '../content/scenario-rework.js';
import {wings} from './art.js';
import {nightShiftDesk} from './night-shift.js';
export const CASE_TOOLS=['orders-workspace','courtyard','cipher-lab','comparison','audit-log','portal-workspace','recovery-plan','n17'];
const paper=(id,title,kind,body='',active=false)=>'<button class="desk-object desk-'+kind+(active?' desk-active':'')+'" data-open="'+id+'"><span class="desk-object-title">'+title+'</span><span class="desk-object-body" aria-hidden="true">'+body+'</span><span class="desk-object-action">Открыть</span></button>';
function voice(lines,S,D){return lines.map(line=>{
 const speech=archiveDialogue(line,S,D,line===OPENING.noteFound?'opening:noteFound':undefined);
 if(!speech)return '';
 return '<div'+(line.textId?' data-text-id="'+line.textId+'"':'')+' class="desk-line '+(line.speakerId==='player'?'desk-line-player':'')+'"><span class="message-author">'+e(SPEAKERS[line.speakerId]?.short||'Армин')+(line.sourceType==='notebook'?' · из книжки':line.sourceType==='annotation'?' · приписка':line.sourceType==='forwarded'?' · переданная записка':'')+'</span><p>'+e(speech)+'</p></div>';}).join('');}
export function deskScene(S,D){
 const title=(id,fallback)=>e(archiveTitle(id,D,fallback));
 const i=S.investigation,ch=Math.min(8,S.completed.length+1),events=i.events,final=S.finaleConfirmed,paths=S.branchReady&&!final;
 let lines=[],reply='',objects='',stage='chapter-'+ch;
 if(!events.includes('C1.greeting-answer')){
  stage='greeting';lines=[OPENING.greeting];reply='<button class="primary" data-action="opening-answer" data-text-id="OPEN.S3.SETTLE.02">'+e(D.archiveTheme?NS('NS.OPEN.REPLY'):W('OPEN.S3.SETTLE.02'))+'</button>';
 }else if(!events.includes('C1.case-open')){
  stage='case-closed';lines=D.archiveTheme?[OPENING.settle]:[OPENING.question,OPENING.settle,OPENING.reason];
  reply='<button class="primary" data-action="opening-case" data-text-id="OPEN.S3.CASE">'+e(W('OPEN.S3.CASE'))+'</button>';
 }else if(!i.noteSaved||notePending(S)){
  stage='note-found';lines=notePending(S)?[]:[OPENING.noteFound];objects=paper('n17','Записка без отправителя','note',e(T('N17.text')),true);
 }else if(final){
  stage='personal';lines=holidayEnabled(D)?[]:[{speakerId:'armin',text:T('F.envelope')}];objects=holidayEnabled(D)?renderDeskParcel(S):paper('final-letter','Этот — тебе','personal','<span class="desk-fold"></span>'+wings(),true);
 }else if(paths){
  stage='paths';lines=D.archiveTheme?[]:[{speakerId:'armin',text:T('C8.checked')}];objects=paper('paths-workspace',D.archiveTheme?'Открыть Пути':'R-09','paths','<span class="paths-thread"></span>',true);
 }else {
  const warehouse=D.archiveTheme&&ch===1;
  lines=warehouse?[{speakerId:'armin',text:cargoEvent(S)?'На складе остались две партии. Нужно выяснить, для кого собрали груз 04.':NS('NS.OPEN.NOTE_KEPT')}]:
   ch===1?[S.investigation.supply.view.rule?OPENING.independence:OPENING.noteKept]:DIALOGUES[ch-1].intro;
  const recent={1:['C1.rejected'],2:['C2.metadata'],3:['C3.folder-open'],4:['C4.signatures','C4.manifest'],6:['C6.project','C6.experiment','C6.linked','C6.backup']}[ch]?.find(id=>events.includes(id)&&EVENT_DIALOGUE[id]?.length);
  if(recent&&!warehouse)lines=EVENT_DIALOGUE[recent];
  if(ch===7&&S.math.plan.verified)lines=DIALOGUES[6].intro.filter(line=>line.speakerId==='levi');
  if(warehouse)objects=paper('orders-workspace',cargoLink(S),'cargo','',true);
  else if(ch===1)objects='<div class="desk-orders">'+paper('relay-original',title('relay-original','Приказ A'),'order','<span class="desk-fold"></span><b>Армин Арлерт</b>',!S.foundArtifacts.includes('relay-original'))+paper('relay-reserve',title('relay-reserve','Приказ B'),'order','<span class="desk-fold"></span><b>Армин Арлерт</b>',!S.foundArtifacts.includes('relay-reserve'))+'</div>'+( ['relay-original','relay-reserve'].every(id=>S.foundArtifacts.includes(id))?'<button class="desk-compare primary" data-open="trust-graph">'+(i.supply.view.rule?'Вернуться к проверке приказов':'Сравнить приказы')+'</button>':'');
  if(ch===2)objects=paper('courtyard',title('courtyard','Снимок двора'),'photo','<img src="'+D.documents.courtyard.dataUrl+'" alt="">',true)+paper('map','Маршрутный лист','route','<span class="mini-route" aria-hidden="true">M<br>R<br>S</span>')+'<div class="desk-locked-envelope" aria-label="Закрытый конверт Ханджи"><span class="desk-fold"></span><b>Ханджи</b><span class="desk-lock">— — —</span></div><span class="desk-key" aria-hidden="true"></span>';
  if(ch===3)objects=paper('cipher-lab','Записная книжка Ханджи','book','<span class="book-spine"></span><span class="book-page">XYNW VNVXAH OXDA<br><i>Рабочие записи</i></span>',true)+'<span class="desk-pencil" aria-hidden="true"></span>';
  if(ch===4)objects=paper('comparison','Две копии C-04','copies','<span class="copy-under"><span class="copy-under-label">C-04 / B</span></span><span class="copy-over">C-04 / A<br><i>Период: до операции<br>по возвращению Шиганшины</i></span>',true)+paper('archive-manifest',title('archive-manifest','Первоначальная опись'),'manifest','C-04<br>SHA-256');
  if(ch===5)objects=paper('audit-log',title('audit-log','Журнал и путевой лист'),'journal','<span>08:04<br>08:11<br>08:12<br>08:14</span><i>ARCHIVIST-07</i>',true)+paper('travel-sheet',title('travel-sheet','Путевой лист'),'travel','Внешний пост<br>08:00–12:00')+'<span class="desk-ruler" aria-hidden="true"></span>';
  if(ch===6)objects=paper('portal-workspace',title('portal-workspace','Старый портал'),'portal','<b>Снабжение</b><i>Перенос завершён</i>',!S.math.logic.counterexample)+(S.facts.includes('backup-open')?paper('backup',title('backup','Найденная копия'),'backup','dispatch-03.json'):'')+(S.math.logic.counterexample?paper('logic-lab','Проект правила','project','P · S · R<br>Лист опыта',true):'');
  if(ch===7)objects=paper('recovery-plan','Порядок работ','plan','<span class="operation-slips">'+(S.math.plan.verified?S.math.plan.order:['C','E','A','F','D','B']).map((id,n)=>'<span style="--slip:'+n+'" class="'+(S.math.plan.executed.includes(id)?'slip-done':'')+'">'+id+'</span>').join('')+'</span>',true)+'<div class="desk-evidence"><b>Доказательства</b><span>Подписанные источники</span></div><div class="desk-receipts">'+S.math.plan.executed.map((id,n)=>'<span>'+id+' · '+receiptTime(n)+'</span>').join('')+'</div>';
  if(ch===8)objects=paper('n17','Записка N-17','note',e(T('N17.text')),true);
 }
 if(D.archiveTheme&&!S.completed.length&&['greeting','case-closed','note-found'].includes(stage)){
  return nightShiftDesk({stage,callsign:displayCallsign(S,D),portrait:D.art.armin,conversation:notePending(S)?'<p id="night-note-status" role="status">'+e(noteMessage(S))+'</p>':voice(lines,S,D),reply,holdTitle:title('HOLD-04','Поставка задержана')});
 }
 if(['greeting','case-closed','note-found','rule-question'].includes(stage)){
  const pending='<div class="desk-pending-orders" aria-label="Два закрытых приказа"><span><i>A</i></span><span><i>B</i></span></div>';
  objects=pending+objects;
 }
 objects=objects.replace(/(<button class="desk-object[^>]*data-open="([^"]+)">)([\s\S]*?)(<\/button>)/g,(all,start,id,body,end)=>{const mark=deskMark(id,S);return start+body+(mark?'<span class="desk-object-progress">'+e(mark)+'</span>':'')+end;});
 const keepNote=i.noteSaved&&ch!==8&&!final&&!paths?'<button class="desk-saved-note" data-open="n17">Записка<br><small>N-17</small></button>':'';
 const folder=!D.archiveTheme&&S.completed.length?'<details class="desk-filed"><summary>Подшитые дела · '+S.completed.length+'</summary><div>'+S.completed.map(c=>'<button data-open="'+CASE_TOOLS[c-1]+'"><b>'+e(DIALOGUES[c-1].id+'. '+['Снабжение','Обход постов','Книжка Ханджи','Копии C-04','Чужой доступ','Старый портал','Восстановление','Записка'][c-1])+'</b><span>'+e(filedCaption(c))+'</span></button>').join('')+momentLinks(S,{filed:true})+'</div></details>':'';
 const related=D.archiveTheme?keepNote:keepNote+
  (ch<8&&!final&&!paths?paper('HOLD-04',title('HOLD-04','Поставка задержана'),'hold',D.archiveTheme?'':'HOLD-04<br>08:25'):'')+
  (S.incident.oldTokenRejected&&!final&&!paths?paper('RELEASE-04',title('RELEASE-04','Разрешение отправления'),'release',D.archiveTheme?'':'RELEASE-04<br>10:15'):'');
 const firstWorkingDesk=D.archiveTheme&&stage==='chapter-1';
 const papers=firstWorkingDesk?objects+'<div class="desk-related">'+related+'</div>':related+objects;

 return '<main id="main" class="scene scene-desk" data-chapter="'+ch+'" data-desk-stage="'+stage+'"><div class="desk-room'+(final?' is-personal':firstWorkingDesk?' first-case-desk':'')+'"><header class="desk-topbar"><h1>Стол Армина</h1>'+(D.archiveTheme?'<p class="desk-callsign" data-text-id="RD.NAME.PREVIEW">'+e(RD('RD.NAME.PREVIEW').replace('{callsign}',()=>displayCallsign(S,D)))+'</p>':'')+'<div class="actions">'+(D.archiveTheme?archiveButton(S,D):'<button data-action="read-history">К разговору</button><button data-open="archive">Все материалы</button>'+((i.noteSaved||S.completed.length)&&!final?'<button data-action="recap" data-text-id="RETURN.REPEAT">Где мы остановились?</button>':''))+'</div></header><section class="desk-surface" aria-label="Рабочий стол">'+papers+folder+'</section><aside class="desk-voice"><img '+artSource(D.art.armin,'portrait')+' alt="Армин у рабочего стола"><div class="desk-talk" id="chat-log" tabindex="0" aria-label="Текущий разговор">'+voice(lines,S,D)+'</div><div class="desk-reply">'+reply+(!D.archiveTheme&&i.noteSaved&&!reply&&!final?'<button data-help-menu="'+ch+'">Армин, разберём вместе?</button>':'')+(!D.archiveTheme&&!final&&optionalMoments(S).length?'<button class="desk-side-note" data-action="side-notes">На полях · необязательно</button>':'')+(!D.archiveTheme&&!final&&i.noteSaved&&ch===1&&D.keepsake?.text?'<button class="desk-side-note" data-action="keepsake">Приписка на конверте · необязательно</button>':'')+'</div></aside></div></main>';
}
