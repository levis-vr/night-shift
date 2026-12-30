import {wallMapTable,routeTable} from '../src/content/map.js';
import {printMapSVG} from '../src/content/print-map.js';
import {CANDLE_COLUMNS,PAPER_TEXTS} from './redesign-paper-copy.mjs';
import {renderPaperVerification} from './redesign-paper.mjs';

// This revision is selected only by the proof renderer. Shipped print revisions retain their templates.
export const PAPER_PROOF_REVISION='2026-12-13-candles-proof';
export const proofCopy=Object.freeze({
 invitation:'приглашаю тебя на ночную смену в штаб Разведкорпуса. Снабженцы с утра ждут разрешения на выезд. Поможешь Армину разобраться, почему задержали груз?',
 intro:'Ссылку и пароль от сайта я передам отдельно. А код для встречи с Армином ты получишь, когда заполнишь ведомость внизу.',
 keep:'Сохрани все три листа. Карта и журнал понадобятся позже.',
 condition:'Накануне вечером посыльный разнёс 25 свечей из кладовой по пяти помещениям штаба. Он раздал их все, оставив в каждом помещении от одной до девяти свечей. Число свечей нигде не повторялось.',
 note:'Цифры в ведомости размыло, но записка посыльного уцелела.',
 firstClue:'На кухню я отнёс вдвое больше свечей, чем в конюшню.',
 question:'Сколько свечей он отнёс в каждое помещение? Впиши по одной цифре в каждую графу.',
 code:'Прочти заполненную строку слева направо, от архива до караульной. На экране «Встреча в штабе» введи ответ без пробелов в поле «Код из пяти цифр» и нажми «Проверить код».',
 callsign:'Когда игра примет код, придумай себе позывной. Так к тебе будут обращаться в штабе.',
 mapTitle:'Карта постов трёх стен',
 mapIntro:'Ханджи побывала на одном посту каждой стены. Идти можно только по стрелкам, сверху вниз. Число у стрелки — время перехода в минутах. На пересечении линий свернуть нельзя.',
 mapReferences:'Привычный контакт и полный отпечаток ROOT указаны внизу листа.',
 mapLegend:'M — Мария, R — Роза, S — Сина. Буква обозначает стену, цифра рядом с буквой — номер поста. Для замка бери цифру из отдельной строки под номером поста.',
 registered:'Дело о поставке 04. Журнал зарегистрирован в день расследования в 09:24.',
 departure:'В 09:08 по часам штаба Ханджи вышла с одного из постов Марии. Она шла без остановок. Миновала один пост Розы и, как только добралась до поста Сины, сделала снимок.',
 camera:'Часы камеры спешат на четыре минуты. Вычти их из времени, указанного в файле снимка. Результат впиши в поле «Время снимка по часам штаба» на маршрутном листе.',
 posts:'Посты и цифры замка',
 transitions:'Время перехода между постами',
 routeCheckTitle:'Как проверить маршрут',
 time:'Выбери по одному посту каждой стены (Мария → Роза → Сина). Прибавь к 09:08 время первого перехода, потом второго. Сверь результат со временем снимка по часам штаба.',
 mark:'Сложи три цифры замка, по одной с каждого выбранного поста. Раздели сумму на семь и сравни остаток с контрольной отметкой в файле снимка. Маршрут подходит, если совпали и остаток, и время.',
});
const copy=proofCopy;

export const paperProofStyles=`
[data-paper-proof] p,.paper-proof-invitation{font-size:15px;line-height:1.43}
[data-paper-proof] .paper-sender{font-style:italic;margin-top:3mm}
[data-paper-proof=invitation] .paper-puzzle h3{margin-top:4mm}
[data-paper-proof=invitation] .paper-puzzle table{font-size:14px;margin-bottom:4mm}
[data-paper-proof=invitation] .paper-puzzle td{height:11mm;vertical-align:bottom;padding-bottom:2.5mm}
[data-paper-proof] .paper-blank{display:inline-block;width:16mm;border-bottom:1px solid #73664d}
[data-paper-proof] .map-legend{font:13.6px/1.45 Arial,sans-serif}
[data-paper-proof] .fp{overflow-wrap:normal;word-break:normal}
[data-paper-proof] .journal-registration{font:13.5px/1.4 Arial,sans-serif;margin:0 0 1.5mm}
[data-paper-proof=journal] caption{margin:2.8mm 0 1.7mm}
[data-paper-proof=journal] table{font-size:14px}
[data-paper-proof=journal] .map-post-table th,
[data-paper-proof=journal] .map-post-table td{padding-block:1.7mm}
[data-paper-proof=journal] .map-route-table td,
[data-paper-proof=journal] .map-route-table th{padding-block:1.2mm}
[data-paper-proof=journal] .control-mark p{margin:0 0 1.6mm}
`;

export function renderPaperProof(data,escape,footer){
 const p=(text,id)=>'<p'+(id?' data-text-id="'+id+'"':'')+'>'+escape(text)+'</p>';
 const head=(format,title)=>'<span class="paper-eyebrow">'+format+'</span><h1>'+escape(title)+'</h1>';
 const sheet=(id,n,body)=>'<section class="page" data-print-page="'+id+'" data-paper-proof="'+id+'">'+body+footer(n)+'</section>';
 const withCaption=(table,caption)=>table.replace(/<caption>[^<]*<\/caption>/u,()=>'<caption>'+escape(caption)+'</caption>');
 const puzzle='RD.PAPER.PUZZLE.';
 const clues=[copy.firstClue,...[2,3,4].map(number=>PAPER_TEXTS[puzzle+'CLUE.0'+number])];
 const invitation=sheet('invitation',1,'<article class="opening-letter candles-paper paper-proof-invitation">'+
  '<h2>'+escape(data.personal.recipientName)+',</h2>'+p(copy.invitation,'RD.PAPER.INVITATION')+
  p(copy.intro,'RD.PAPER.INTRO')+p(copy.keep,'RD.PAPER.KEEP')+
  '<p class="paper-sender" data-text-id="RD.PAPER.SIGNATURE">'+escape(PAPER_TEXTS['RD.PAPER.SIGNATURE'])+'</p>'+
  '<section class="paper-puzzle"><h3 data-text-id="'+puzzle+'TITLE">'+escape(PAPER_TEXTS[puzzle+'TITLE'])+'</h3>'+
  p(copy.condition,puzzle+'BODY')+p(copy.note)+'<ul>'+clues.map((clue,n)=>'<li data-text-id="'+puzzle+'CLUE.0'+(n+1)+'">'+escape(clue)+'</li>').join('')+'</ul>'+
  p(copy.question)+'<table data-text-id="'+puzzle+'TABLE"><thead><tr>'+
  CANDLE_COLUMNS.map(title=>'<th scope="col">'+escape(title)+'</th>').join('')+
  '</tr></thead><tbody><tr>'+CANDLE_COLUMNS.map(()=>'<td><span class="paper-blank"></span></td>').join('')+'</tr></tbody></table>'+
  p(copy.code,puzzle+'READ')+p(copy.callsign)+'</section></article>');
 const map=sheet('map',2,head('РАЗВЕДКОРПУС · ПОЛЕВОЙ ЛИСТ',copy.mapTitle)+
  p(copy.mapIntro,'RD.PRINT.MAP.INTRO')+p(copy.mapReferences)+printMapSVG()+
  '<p class="map-legend">'+escape(copy.mapLegend)+'</p>'+renderPaperVerification(data,escape,{heading:false}));
 const journal=sheet('journal',3,head('ПРИЛОЖЕНИЕ МОБЛИТА','Журнал переходов')+
  '<p class="journal-registration">'+escape(copy.registered)+'</p>'+p(copy.departure,'RD.PRINT.ROUTE.HEADER')+p(copy.camera)+
  withCaption(wallMapTable(),copy.posts)+withCaption(routeTable(),copy.transitions)+
  '<section class="control-mark"><h3>'+escape(copy.routeCheckTitle)+'</h3>'+p(copy.time)+p(copy.mark)+'</section>');
 return invitation+map+journal;
}
