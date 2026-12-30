import {winterMap,routeJournal,pocketWatch,fieldEnvelope} from './winter-atlas.js';
import {captureCard,captureReadings,fieldHelp} from './field-notes.js';
import {NS} from '../content/night-shift-writing.js';
import {CL} from '../content/new-player-clarity-writing.js';
import {supportsClarity} from './new-player-clarity.js';
import {brief} from './night-shift-copy.js';
import {archiveTitle,archiveDocumentText} from './archive-display.js';
import {RD} from '../content/redesign-writing.js';
import {storyDisplay} from '../content/story-display.js';
import {e,fp,feedbackSlot} from './html.js';
import {SUPPLY_NAMES} from '../content/supply.js';
import {checkSupplyDocuments,inspectSupplyPath} from '../engine/supply.js';
import {captureSources,routeCalculation} from '../engine/capture.js';
import {wallMapSVG,wallMapTable,wallMapLegend,wallsInset,routeTable} from '../content/map.js';
import {postValue} from '../content/route.js';
import {T} from '../content/scenario-rework.js';
export {ordersWorkspace,supplyGraph,trustDesk} from './supply-workspace.js';
const captureRows={CaptureId:'Номер приложения',GameDay:'День съёмки',CapturedAt:'Часы камеры',ClockOffsetMinutes:'Камера спешит, минут',RouteCount:'Посещено постов',WallOrder:'Порядок стен',RouteCheckModulus:'Делитель контрольной суммы',RouteCheckRemainder:'Контрольная отметка',RouteCheckAlgorithm:'Как получена отметка',CameraLabel:'Камера',Caption:'Пометка',Software:'Программа'};
export function photoDesk(S,D){
 const d=D.documents.courtyard,passport=JSON.parse(d.payload),read=S.facts.includes('metadata-read'),sources=read?captureSources(D,S.rootFingerprint):null;
 if(D.archiveTheme)return captureCard(S,D,sources,passport);
 const clarity=supportsClarity(D);
 const verified=clarity?'<p data-text-id="CL.C2.SOURCE_OK">'+e(CL('CL.C2.SOURCE_OK'))+'</p>':
  '<p>'+e(sources?.message)+'</p>';
 let fields='';if(sources?.ok)fields='<section class="capture-file"><h3>Данные файла</h3><dl><dt>Формат</dt><dd>PNG</dd><dt>Размеры</dt><dd>'+sources.png.width+' × '+sources.png.height+'</dd><dt>Размер</dt><dd>'+sources.png.bytes.toLocaleString('ru')+' байт</dd><dt>SHA-256</dt><dd class="fp">'+fp(passport.sha256)+'</dd></dl>'+verified+'<section class="capture-passport"><h3>Q-17 · паспорт</h3><p>Паспорт зарегистрирован в 09:24 в день расследования</p><p>'+e(archiveDocumentText('courtyard',passport.text,D))+'</p><p class="small">ML-17: '+e(passport.routeSheetSha256)+'</p></section><h3>Запись обхода</h3><p class="small">Эта запись приложена к снимку для расследования. Личные данные фотографа здесь не используются.</p><dl>'+Object.entries(sources.capture).filter(([k,v])=>(!D.archiveTheme||k!=='Software')&&(k!=='GameDay'||(D.archiveTheme&&v==='D1'))).map(([k,v])=>'<dt>'+e(captureRows[k]||k)+'</dt><dd>'+e(D.archiveTheme?(k==='GameDay'?'День расследования':k==='WallOrder'?'Мария → Роза → Сина':k==='RouteCheckAlgorithm'?'Сложить три цифры замка и взять остаток от деления суммы на семь':v):v)+'</dd>').join('')+'</dl></section>';
 return '<section class="photo-desk"><h2>'+e(archiveTitle('courtyard',D,'Снимок и конверт Ханджи'))+'</h2>'+(D.archiveTheme&&!read?brief('NS.C2.INTRO','Армин'):'')+'<div class="photo-and-envelope"><figure>'+(D.capturePreview?'<span class="watch-capture">':'')+'<img '+(D.capturePreview?'data-watch-art="capture-preview" ':'')+'src="'+d.dataUrl+'" alt="Снимок двора, приложенный к делу">'+(D.capturePreview?'</span>':'')+'<figcaption>'+e(passport.note)+'</figcaption></figure><aside class="locked-envelope '+(S.completed.includes(2)?'unlocked':'')+'"><span class="envelope-flap" aria-hidden="true"></span><h3>Конверт Ханджи</h3>'+(S.completed.includes(2)?'<p>Конверт открыт. Внутри была книжка Ханджи.</p>':'')+'</aside></div>'+(D.archiveTheme?(read?'':(clarity?brief('CL.C2.PHOTO','',CL('CL.C2.PHOTO')):brief('NS.C2.PHOTO'))):'<p>Метаданные — сведения внутри файла: время, устройство, пометки.</p>')+
  (D.archiveTheme&&read?'':'<button class="primary" data-action="metadata">'+e(D.archiveTheme?NS('NS.C2.READ'):'Открыть сведения и проверить паспорт')+'</button>')+'<div id="metadata-output" class="metadata-output" role="status">'+fields+'</div>'+(read?'<div class="actions"><button class="primary" data-open="map">Открыть маршрутный лист</button></div>':'')+'</section>';
}
function routeNotes(hypotheses,locked,full){
 if(locked&&!hypotheses.length)return '';
 const rows=hypotheses.map((p,n)=>locked?`<p>${p.join(' → ')}</p>`:
  `<button type="button" data-map-hypothesis="${n}">${p.join(' → ')}</button>`).join('');
 // Keep the disclosure open through a synchronous map redraw, not in the portable save.
 const open=!locked&&typeof document!=='undefined'&&document.querySelector('#main [data-map-variants]')?.open;
 return `<details data-map-variants${open?' open':''}><summary>Варианты маршрута${hypotheses.length?' · '+hypotheses.length:''}</summary>
  ${locked?'':`<div class="actions">
   <button type="button" data-recap-check="capture" data-feedback="investigation-feedback">Сверить этот вариант</button>
   ${full?'<button type="button" data-action="map-save-hypothesis">Сохранить вариант маршрута</button>':''}
   </div>${feedbackSlot('map-variant-feedback')}`}
  ${rows?`<div class="route-hypotheses">${rows}</div>`:''}</details>`;
}
function routeSelection(S,D,read,locked,posts){
 const calc=read&&posts.length===3?routeCalculation(posts,D,S.rootFingerprint):null;
 const rows=posts.map((id,n)=>`<li><span><b>${id}</b>${D.archiveTheme?" ":" · "}Цифра замка: ${postValue(id)}</span>
  ${locked?'':`<button type="button" data-map-remove="${n}" aria-label="Убрать пост ${id}">Убрать</button>`}</li>`).join('');
 const result=calc?.ok?`<dl class="route-calculation"><dt>Переходы</dt><dd>${calc.edges.map(edge=>edge[2]).join(' + ')} = ${calc.duration} мин.</dd>
  <dt>Цифры замка</dt><dd>${posts.map(postValue).join(' + ')} = ${calc.sum}</dd>
  <dt>Остаток при делении на 7</dt><dd>${calc.remainder}</dd></dl>
  ${D.archiveTheme&&!locked?'<p class="lock-copy">По времени могут подойти разные пути. Сравни остаток с отметкой в файле снимка. Цифры замка вручную вводить не нужно.</p>':''}`:calc?'<p>'+e(calc.message)+'</p>':'';
 return `<aside class="map-selection"><h3 tabindex="-1">Твой маршрут</h3>${D.archiveTheme?fieldEnvelope:''}${D.archiveTheme&&read?brief('NS.C2.CHECKSUM'):''}
  <ol>${rows}</ol><div class="route-count"><span>${posts.length} из 3 постов</span>
  ${!locked&&posts.length>1?'<button type="button" data-action="map-clear">Очистить выбор</button>':''}</div>
  ${result}${locked?'':'<button type="button" class="primary" data-action="map-open">Проверить маршрут и открыть конверт</button>'+feedbackSlot('investigation-feedback')}
  ${routeNotes(S.investigation.capture.hypotheses,locked,posts.length===3)}</aside>`;
}
function winterDesk(S,D,read,locked,posts){
 const photo='<div class="atlas-photo"></div>';
 const start=read?captureReadings(captureSources(D,S.rootFingerprint).capture):
  '<div class="atlas-start"><p>Сначала прочитай сведения снимка. Там есть время по часам камеры и контрольная отметка.</p><button data-open="courtyard">К снимку</button></div>';
 const time=`<label class="field capture-time">${supportsClarity(D)?'<span data-text-id="CL.C2.TIME_LABEL">'+e(CL('CL.C2.TIME_LABEL'))+'</span>':'Время снимка по часам штаба'}<input id="capture-time" type="text" inputmode="numeric" maxlength="5" placeholder="ЧЧ:ММ" value="${e(S.investigation.capture.time)}" ${locked?'readonly':''}></label>`;
 const notes=read?`<div class="atlas-quotes">${locked?'':brief('NS.C2.ROUTE','Армин')}${brief('NS.C2.BOUNDARY','Моблит')}</div>`:'';
 return `<section class="field-map winter-atlas ${read?'atlas-read':'atlas-unread'}${locked?' atlas-filed':''}">
  <div class="map-work">
   <div class="atlas-west">
    <div class="atlas-face">
     <header class="map-heading"><div><span class="document-label">Полевой лист разведкорпуса</span><h2>Обход постов</h2></div></header>
     <div class="atlas-assignment">${read?notes:`<div class="atlas-evidence">${photo}${start}</div>`}</div>
     <div class="map-drawing">${winterMap(posts,locked)}</div>
    </div>
    <aside class="map-key">
     <details data-post-table><summary>Посты в доступной таблице</summary>
      ${wallMapTable({interactive:!locked,selected:posts})}
     </details>
     ${brief('NS.C2.LEGEND')}${routeJournal(posts)}
    </aside>
   </div>
   <div class="atlas-east">
    ${read?`<div class="atlas-evidence">${photo}${start}</div>`:''}
    <div class="field-clock">${pocketWatch}${time}</div>
    ${read&&!locked?fieldHelp('map'):''}
    ${routeSelection(S,D,read,locked,posts)}
   </div>
  </div>
 </section>`;
}
export function mapDesk(S,D){
 const posts=S.investigation.posts,read=S.facts.includes('metadata-read'),locked=S.completed.includes(2);
 if(D.archiveTheme)return winterDesk(S,D,read,locked,posts);
 return '<section class="field-map"><header class="map-heading"><div><span class="document-label">Полевой лист разведкорпуса</span><h2>Обход постов</h2>'+(D.archiveTheme?(read?(locked?'':brief('NS.C2.ROUTE','Армин'))+brief('NS.C2.BOUNDARY','Моблит'):''):'<p>Моблит: «'+e(D.archiveTheme?RD('RD.C2.MOBLIT'):storyDisplay(T('C2.moblit')))+'»</p><p class="route-boundary">'+e(archiveDocumentText('route-sheet',JSON.parse(D.documents['route-sheet'].payload).header,D))+'</p>')+'</div>'+(D.archiveTheme?'':wallsInset())+'</header>'+(!read?'<p>Сначала прочитай сведения снимка. Там есть время по часам камеры и контрольная отметка.</p><button data-open="courtyard">К снимку</button>':D.archiveTheme?'<div class="field-clock">'+captureReadings(captureSources(D,S.rootFingerprint).capture):'<details class="capture-reference"><summary>Сведения исходного снимка</summary>'+(D.archiveTheme?'<dl>'+Object.entries(captureSources(D,S.rootFingerprint).capture||{})
 .filter(([key])=>['CapturedAt','RouteCheckRemainder'].includes(key)).map(([k,v])=>'<dt>'+e(captureRows[k])+'</dt><dd>'+e(v)+'</dd>').join('')+'</dl>':
 photoDesk(S,D).split('<div id="metadata-output" class="metadata-output" role="status">')[1].split('</div>')[0])+'</details>')+'<label class="field capture-time">'+(supportsClarity(D)?'<span data-text-id="CL.C2.TIME_LABEL">'+e(CL('CL.C2.TIME_LABEL'))+'</span>':'Время снимка по часам штаба')+'<input id="capture-time" type="text" inputmode="numeric" maxlength="5" placeholder="ЧЧ:ММ" value="'+e(S.investigation.capture.time)+'" '+(locked?'readonly':'')+'></label>'+(D.archiveTheme&&read?'</div>'+(locked?'':fieldHelp('map')):'')+'<div class="map-work"><div class="map-drawing">'+wallMapSVG({interactive:!locked,selected:posts})+'</div>'+routeSelection(S,D,read,locked,posts)+'</div><aside class="map-key">'+(D.archiveTheme?brief('NS.C2.LEGEND'):wallMapLegend())+'<details data-post-table><summary>Посты в доступной таблице</summary>'+wallMapTable({interactive:!locked,selected:posts})+'</details>' +routeTable()+(D.archiveTheme?'':'<p>'+e(T('C2.remainder'))+'</p>')+'</aside></section>';
}
