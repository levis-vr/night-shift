import {e,fp} from './html.js';
import {NS} from '../content/night-shift-writing.js';
import {CL} from '../content/new-player-clarity-writing.js';
import {archiveDocumentText,archiveTitle} from './archive-display.js';
import {evaluateCapture} from '../engine/capture.js';
import {routeIssue} from './new-player-clarity.js';
import {brief} from './night-shift-copy.js';
import {actionText} from './action-labels.js';

// Hints describe the working copy only. They never add evidence or change a save.
export function fieldHelp(area){
 return `<div class="field-help" data-field-help="${area}"><button type="button" data-field-hint>Подсказка</button>
 <span role="status"></span><button type="button" data-field-hide hidden>Скрыть</button></div>`;
}
export function fieldHints(area,S,D){
 if(area==='photo')return ['Что могло сохраниться вместе со снимком двора?','Журнал подскажет, как читать часы камеры. В самом файле есть ещё одна отметка обхода.','Нажми «Прочитать сведения снимка». Паспорт проверится при чтении.'];
 if(area==='map'){
  const result=evaluateCapture(S,D),p=S.investigation.posts;
  if(!result.ok&&(!S.investigation.capture.time||result.reason?.startsWith('clock')||result.message?.includes('до начала')))return [
   'На чьих часах стоит время в файле?','Сопоставь показание камеры с записью Моблита о поправке.',
   /^\d{4}$/.test(S.investigation.capture.time)?CL('CL.C2.TIME_EMPTY'):'Камера спешит. На часах штаба в этот момент было на четыре минуты меньше.'
  ];
  if(result.reason==='time')return ['Сколько минут прошло от выхода до снимка?','Время на стрелках относится к переходам между постами. Сложи оба числа.',result.message.replace('мин.;','мин.,')];
  if(p.length<3||!result.ok&&!result.reason)return [
   'Где Ханджи начала и закончила обход?','Найди по одному посту на каждой стене. На пересечении стрелок повернуть нельзя.',
   routeIssue(p)||(!p.length?'Начни со стены Мария. Выбери один из трёх постов в первом ряду.':p.length<3?'Проследи стрелку от последнего поста до стены '+(p.length===1?'Роза':'Сина')+'. Если хода нет, убери последний пост.':result.message)
  ];
  return ['Одинаковое время ещё не означает одинаковый путь.','Сложи три цифры замка. С отметкой в файле сравни остаток от деления суммы на семь.',result.ok?'Обе проверки пройдены. Нажми «Проверить маршрут и открыть конверт».':result.message];
 }
 return notebookHints(S,D);
}
// A saved reading is evidence, but the strip may now show a different line or shift.
function notebookReading(S,D,work=S.drafts.cipher||{}){
 const source=D.documents['cipher-note'].payload.split('\n')[0];
 if((work.cipher??source)!==source)return 'trial';
 if(!S.facts.includes('cipher-nine'))return 'initial';
 return Number(work.key)===9?'read':'changed';
}
export function notebookGuide(S,D,work){
 return notebookReading(S,D,work)==='read'?'NS.C3.FOLDER_NEXT':'NS.C3.INTRO';
}
export function notebookHints(S,D){
 const reading=notebookReading(S,D);
 if(reading==='trial')return [
  'На полосе сейчас твой пример.','Проверь этот же сдвиг на записи Ханджи.','Нажми «Вернуть исходную строку». Сдвиг сохранится.'
 ];
 if(reading==='changed')return [
  'Что сейчас видно на полосе?','Мы уже читали эту запись. С тех пор сдвиг изменился.','Верни сдвиг, при котором получилась фраза. Число в ней укажет на лист в папке.'
 ];
 if(reading==='read')return [
  'Какое слово в строке обозначает число?','У каждого листа есть номер. Заголовок пригодится уже при чтении.','Рядом с папкой есть «Числа по-английски». Сверь со справкой слово из строки и открой нужный лист.'
 ];
 return ['Зачем Ханджи оставила пометку рядом с записью?','Посмотри, что именно Моблит перечислил на полях. Сдвиг одинаков для всей строки.','Раскрой «Наследуемые силы». Сосчитай названия и попробуй сдвинуть буквы назад на столько же шагов.'];
}
function resetHelp(panel){
 if(!panel)return;
 const b=panel.querySelector('[data-field-hint]');
 b.textContent='Подсказка';b.hidden=false;delete b.dataset.step;
 panel.querySelector('[data-field-hide]').hidden=true;
 panel.querySelector('span').textContent='';
}
export function installFieldNotes({data:D,getState,capture}){
 if(!D.archiveTheme)return;
 // The last removal or clear button disappears on redraw. Continue at the nearest
 // remaining row or the route heading. Table and diagram picks keep their own focus.
 document.addEventListener('click',event=>{
  const button=event.target.closest('.map-selection [data-map-remove],.map-selection [data-action="map-clear"],.notebook-transcription [data-action="cipher-original"]');
  if(!button||button.disabled)return;
  requestAnimationFrame(()=>{
   if(document.activeElement!==document.body)return;
   if(button.dataset.action==='cipher-original'){
    if(button.isConnected&&button.disabled)button.closest('details').querySelector('summary').focus();
    return;
   }
   if(button.isConnected)return;
   const pane=document.querySelector('#main .map-selection');
   const rows=pane?.querySelectorAll('[data-map-remove]');
   if(!rows)return;
   const target=rows[Math.min(Number(button.dataset.mapRemove),rows.length-1)]||pane.querySelector('h3');
   target?.focus({preventScroll:true});
   target?.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
  });
 },true);
 document.addEventListener('click',event=>{
  const b=event.target.closest('[data-field-hint],[data-field-hide]');
  if(!b)return;
  const panel=b.closest('[data-field-help]');
  if(b.hasAttribute('data-field-hide')){
   resetHelp(panel);panel.querySelector('[data-field-hint]').focus({preventScroll:true});return;
  }
  capture();
  const lines=fieldHints(panel.dataset.fieldHelp,getState(),D),n=Number(b.dataset.step||0);
  panel.querySelector('span').innerHTML=actionText(lines[n]);
  const close=panel.querySelector('[data-field-hide]');close.hidden=false;
  b.dataset.step=String(n+1);b.textContent='Ещё подсказка';
  if(n+1===lines.length){b.hidden=true;close.focus({preventScroll:true});}
 });
 document.addEventListener('input',event=>{
  if(event.target.id==='capture-time'){
   resetHelp(document.querySelector('[data-field-help="map"]'));
   const feedback=document.querySelector('#investigation-feedback');
   if(feedback){feedback.textContent='';feedback.hidden=true;}
  }
 });
}
export function refreshNotebook(S,D,work){
 const tag=document.querySelector('[data-reading-strip]');
 if(!tag)return;
 const trial=notebookReading(S,D,work)==='trial';
 tag.textContent=trial?'Пробная строка':'Запись Ханджи';
 tag.closest('form').classList.toggle('is-trial',trial);
 const guide=document.querySelector('.notebook-workspace > .investigation-brief');
 if(guide){
  const id=notebookGuide(S,D,work);
  if(guide.dataset.textId!==id){guide.dataset.textId=id;guide.querySelector('p').textContent=NS(id);}
 }
 resetHelp(document.querySelector('[data-field-help="notebook"]'));
}
export function captureCard(S,D,sources,passport){
 const checked=sources?.ok,read=S.facts.includes('metadata-read'),locked=S.completed.includes(2);
 const status=checked?`<div class="field-stamp">Паспорт сверен</div>
  <h3>Запись обхода</h3>${captureReadings(sources.capture)}
  <p data-text-id="CL.C2.SOURCE_OK">${e(CL('CL.C2.SOURCE_OK'))}</p>
  <button class="primary" data-open="map">Открыть маршрутный лист</button>`:
  `<div class="locked-envelope${locked?' unlocked':''}"><span class="envelope-flap" aria-hidden="true"></span><h3>Конверт Ханджи</h3></div>
  ${read?'<p>'+e(sources?.message)+'</p>':brief('CL.C2.PHOTO','',CL('CL.C2.PHOTO'))}
  <button class="primary" data-action="metadata">${e(NS('NS.C2.READ'))}</button>${fieldHelp('photo')}`;
 return `<section class="photo-desk field-photo"><h2>${e(archiveTitle('courtyard',D,'Снимок и конверт Ханджи'))}</h2>
  ${!read?brief('NS.C2.INTRO','Армин'):''}
  <div class="photo-and-envelope"><figure>${D.capturePreview?'<span class="watch-capture">':''}<img ${D.capturePreview?'data-watch-art="capture-preview" ':''}src="${e(D.documents.courtyard.dataUrl)}" alt="Двор штаба в день обхода">${D.capturePreview?'</span>':''}<figcaption>Q-17 · Снимок двора</figcaption></figure>
  <aside class="capture-file"><div id="metadata-output" role="status">${status}</div></aside></div>
  ${checked?`<details class="capture-passport"><summary>Паспорт Q-17 и данные файла</summary>
   <p>Паспорт зарегистрирован в 09:24 в день расследования</p><p>${e(archiveDocumentText('courtyard',passport.text,D))}</p>
   <p>${e(sources.capture.CameraLabel)} · ${e(sources.capture.Caption)}</p>
   <p>Камера спешит на ${e(sources.capture.ClockOffsetMinutes)} мин. Постов на маршруте — ${e(sources.capture.RouteCount)}. Для проверки сложи цифры постов и возьми остаток от деления на ${e(sources.capture.RouteCheckModulus)}.</p>
   <p>PNG · ${sources.png.width} × ${sources.png.height} · ${sources.png.bytes.toLocaleString('ru')} байт</p>
   <p class="fp">SHA-256 · ${fp(passport.sha256)}</p><p class="fp">ML-17 · ${e(passport.routeSheetSha256)}</p></details>`:''}</section>`;
}
export function captureReadings(c){
 return c?`<dl class="field-readings"><div><dt>Часы камеры</dt><dd>${e(c.CapturedAt.replace(/:00$/,''))}</dd></div><div><dt>Контрольная отметка</dt><dd>${e(c.RouteCheckRemainder)}</dd></div></dl>`:'';
}
