import {readFileSync} from 'node:fs';
import {ROUTE_EDGES} from '../src/content/route.js';
import {wallMapTable} from '../src/content/map.js';
import {renderPaperVerification} from './redesign-paper.mjs';
import {PAPER_TEXTS,CANDLE_COLUMNS} from './redesign-paper-copy.mjs';
import {proofCopy} from './paper-proof.mjs';
import {fieldMapSVG} from './field-kit-map.mjs';
import {winter,seal,sprig,candle,watch,flake,ragPaper} from './field-kit-art.mjs';

export const FIELD_PROOF_REVISION='2026-12-13-field-kit-proof';
export const fieldKitStyle=()=>readFileSync(new URL('../assets/print/field-kit.css',import.meta.url),'utf8').replace('/*fiber*/',ragPaper());
const copy={
 ...proofCopy,
 invitation:'сегодня твоя первая ночная смена в штабе Разведкорпуса. Армин уже ждёт тебя в архиве.',
 delay:'Груз должны были передать ещё в девять утра. Почему же снабженцы до сих пор ждут разрешения на выезд?',
 intro:'Адрес игры и путь к файлу с паролем указаны в терминале. А вот с кодом для встречи с Армином вышла заминка. В ведомости из кладовой размыло все пять цифр. Хорошо, что посыльный оставил записку.',
 question:'Сколько свечей посыльный отнёс в каждое помещение? Впиши по одной цифре в каждую графу.',
 mapLegend:'M — Мария, R — Роза, S — Сина. Цифра рядом с буквой — номер поста. Цифра замка указана строкой ниже.',
 camera:'Чуть не забыл. Часы камеры спешат на четыре минуты. Вычти их из времени в файле снимка. — Моблит',
 time:'Выбери по одному посту каждой стены (Мария → Роза → Сина). Прибавь к 09:08 время обоих переходов. Сравни время прибытия со временем снимка по часам штаба.',
 mark:'По времени могут подойти разные пути. Сложи три цифры замка, по одной с каждого выбранного поста. Раздели сумму на семь и сравни остаток с контрольной отметкой в файле снимка. Маршрут подходит, если совпали и остаток, и время.'
};

function transitionLedger(){
 // Two independent sets of columns. Keep one table, ordered as in the signed sheet.
 const left=ROUTE_EDGES.filter(([from])=>from[0]==='M'),right=ROUTE_EDGES.filter(([from])=>from[0]==='R');
 if(left.length!==right.length||left.length!==6)throw Error('Unexpected ML-17 column counts');
 const columns=['Откуда','Куда','Минуты'];
 const cells=row=>row.map(value=>'<td>'+value+'</td>').join('');
 const headers=columns.map(title=>'<th scope="col">'+title+'</th>').join('');
 return `<table class="map-route-table"><caption>${copy.transitions}</caption>
 <thead><tr>${headers}${headers}</tr></thead><tbody>
 ${left.map((row,i)=>'<tr>'+cells(row)+cells(right[i])+'</tr>').join('')}</tbody></table>`;
}
export function renderFieldProof(data,e,footer){
 const p=(value,id='')=>`<p${id?' data-text-id="'+id+'"':''}>${e(value)}</p>`;
 const title=(brow,name)=>`<header class="ledger-top"><div><span class="paper-eyebrow">${brow}</span><h1>${name}</h1></div>${winter()}</header>`;
 const lines=n=>'<div class="ruled" aria-hidden="true">'+'<span></span>'.repeat(n)+'</div>';
 const sheet=(id,n,body)=>`<section class="page" data-print-page="${id}" data-field-kit="${id}">${body}${footer(n).replace('<footer>','<footer>'+flake())}</section>`;
 const puzzle='RD.PAPER.PUZZLE.';
 const notes=[copy.firstClue,...[2,3,4].map(n=>PAPER_TEXTS[puzzle+'CLUE.0'+n])];
 const signature='RD.PAPER.SIGNATURE';
 const letter=sheet('invitation',1,`<article class="personal-invite">
 <header><h2>${e(data.personal.recipientName)},</h2>${winter()}${seal()}</header>
 ${p(copy.invitation,'RD.PAPER.INVITATION')}${p(copy.delay)}
 ${p(copy.intro,'RD.PAPER.INTRO')}${p(copy.keep,'RD.PAPER.KEEP')}
 <div class="sign-off">${sprig()}<p class="paper-sender" data-text-id="${signature}">${e(data.personal.organizerName || PAPER_TEXTS[signature])}</p></div>
 </article>
 <section class="inventory">
 <h3 data-text-id="${puzzle}TITLE">${e(PAPER_TEXTS[puzzle+'TITLE'])}</h3>
 ${p(copy.condition,puzzle+'BODY')}
 <aside class="messenger-note"><div>${notes.map((note,i)=>p(note,puzzle+'CLUE.0'+(i+1))).join('')}</div>${candle()}</aside>
 ${p(copy.question).replace('? ','?<br>')}
 <table class="candles" data-text-id="${puzzle}TABLE"><thead><tr>${CANDLE_COLUMNS.map(room=>'<th scope="col">'+e(room)+'</th>').join('')}</tr></thead>
 <tbody><tr>${CANDLE_COLUMNS.map(()=>'<td><span class="paper-blank"></span></td>').join('')}</tr></tbody></table>
 <div class="instruction">${p(copy.code,puzzle+'READ').replace('«Встреча в штабе»','<span>«Встреча в штабе»</span>')}${p(copy.callsign)}</div>
 ${lines(3)}</section>`);
 const map=sheet('map',2,`${title('РАЗВЕДКОРПУС · ПОЛЕВОЙ ЛИСТ',copy.mapTitle)}
 <div class="orders">${p(copy.mapIntro,'RD.PRINT.MAP.INTRO').replace('сверху вниз','<span>сверху вниз</span>')}${p(copy.mapReferences)}</div>
 ${fieldMapSVG()}<p class="map-legend">${e(copy.mapLegend).replace('Сина. ','Сина.<br>')}</p>
 ${renderPaperVerification(data,e,{heading:false})}`);
 const journal=sheet('journal',3,`${title('ПРИЛОЖЕНИЕ МОБЛИТА','Журнал переходов')}
 <div class="registration">${e(copy.registered)}</div>${p(copy.departure,'RD.PRINT.ROUTE.HEADER')}
 <aside class="moblit-note">${watch()}<div>
 <p>${e(copy.camera).replace('— Моблит','<span>— Моблит</span>')}</p>
 <div class="time-line">Время снимка по часам штаба <i></i> : <i></i></div></div></aside>
 ${wallMapTable().replace(/<caption>[^<]*<\/caption>/u,'<caption>'+copy.posts+'</caption>')}
 ${transitionLedger()}
 <section class="control-mark"><h3>${e(copy.routeCheckTitle)}</h3>${p(copy.time)}${p(copy.mark)}
 <div class="working"><span>Цифры замка <i></i> + <i></i> + <i></i></span><span>Контрольная отметка <i></i></span></div></section>
 ${lines(4)}`);
 return letter+map+journal;
}
