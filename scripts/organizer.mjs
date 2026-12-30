import {FIELD_PROOF_REVISION,fieldKitStyle,renderFieldProof} from './field-kit.mjs';
import {PAPER_CALLSIGN} from '../src/content/redesign-callsign.js';
import {RD} from '../src/content/redesign-writing.js';
import {PAPER_TEXTS} from './redesign-paper-copy.mjs';
import {PAPER_PROOF_REVISION,paperProofStyles,renderPaperProof} from './paper-proof.mjs';
import {CURRENT_CANDLES_PRINT,LEGACY_CANDLES_PRINT,renderPaperVerification,renderRedesignPaper} from './redesign-paper.mjs';
import {storyDisplay} from '../src/content/story-display.js';
import {ROUTE_RULES} from '../src/content/route.js';
import {openingPaper} from '../src/content/paper.js';
import {wallMapLegend,wallMapTable,routeTable} from '../src/content/map.js';
import {printMapSVG} from '../src/content/print-map.js';
import {readFileSync} from 'node:fs';
import {validatePrintDelivery} from './print-delivery.mjs';
import {CHAPTERS} from '../src/content/chapters.js';
import {SOLUTIONS} from './solutions.mjs';
export const escapeHTML=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function renderPrint(data,delivery={}){
 if(delivery.mode==='online')validatePrintDelivery(delivery);
 const redesign=delivery.mode==='online'&&data.entryCapability===PAPER_CALLSIGN;
 const printRevision=delivery.printRevision??CURRENT_CANDLES_PRINT;
 const proof=printRevision===PAPER_PROOF_REVISION,fieldKit=printRevision===FIELD_PROOF_REVISION;
 if((proof||fieldKit)&&(!redesign||delivery.authMode!=='password-only'))throw Error('The proof requires the online paper entry');
 const legacy=redesign&&printRevision===LEGACY_CANDLES_PRINT;
 const controlMark=redesign&&printRevision===CURRENT_CANDLES_PRINT
  ? 'Найди на карте три поста своего маршрута. Рядом с названием каждого поста указана отдельная цифра. Сложи эти три цифры. Раздели сумму на семь и сравни остаток с контрольной отметкой в файле снимка. Затем сверь время прибытия по своему маршруту со временем снимка с учётом поправки часов камеры. Маршрут подходит, если совпали и остаток, и время.'
  : 'Сложи цифры выбранных постов и найди остаток при делении на семь. Отметка в файле — для сверки вместе со временем, а не вместо него.';
 const e=escapeHTML,footer=n=>'<footer>Лист '+n+' из 3</footer>';
 const invitation=redesign?renderRedesignPaper(data,delivery.siteUrl,e,{legacy}):openingPaper(data,delivery);
 const reference=redesign&&!legacy?renderPaperVerification(data,e,{heading:false}):'';
 const style=readFileSync(new URL('../assets/print/print.css',import.meta.url),'utf8')+(fieldKit?fieldKitStyle():proof?paperProofStyles:'');
 const pages=fieldKit?renderFieldProof(data,e,footer):proof?renderPaperProof(data,e,footer):'<section class="page" data-print-page="invitation">'+invitation+footer(1)+'</section><section class="page" data-print-page="map"><span class="paper-eyebrow">РАЗВЕДКОРПУС · ПОЛЕВОЙ ЛИСТ</span><h1>Обход постов трёх стен</h1><p>'+e(redesign?PAPER_TEXTS['RD.PRINT.MAP.INTRO']:'Между постами можно двигаться по направлению стрелок. Число рядом со стрелкой показывает, сколько минут занимает этот переход. Посыльный двигался без остановок.')+'</p>'+printMapSVG()+wallMapLegend()+reference+footer(2)+'</section><section class="page" data-print-page="journal"><span class="paper-eyebrow">ПРИЛОЖЕНИЕ МОБЛИТА</span><h1>Журнал переходов</h1><p>'+e(redesign?RD('RD.PRINT.ROUTE.HEADER'):storyDisplay(ROUTE_RULES.header))+'</p><p>Часы камеры спешат на четыре минуты.</p>'+wallMapTable()+routeTable()+'<section class="control-mark"><h3>Контрольная отметка</h3><p>'+e(controlMark)+'</p></section>'+footer(3)+'</section>';
 return '<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="quest-build-id" content="'+e(data.buildId)+'"><title>Письмо · печатный комплект</title><style>'+style+'</style></head><body><div class="controls"><button onclick="window.print()">Печатать комплект</button><p>A4, 100%, без колонтитулов браузера.</p></div>'+pages+'</body></html>';
}
export function organizerReadme(data){
 return '# Служебные материалы выпуска\n\nСборка '+data.buildId+'. Этот файл не является основной памяткой текущего online-выпуска. Единый актуальный источник инструкций: docs/ORGANIZER_CURRENT_RU.md в исходном проекте.\n\nДля online-печати используйте scripts/prepare-online-print.mjs с отдельными настройками выбранной сборки и конкретного приглашения, затем scripts/render-print.mjs. Секрет приглашения не встраивается в общую игру и не переносится между личными комплектами. Не использовать PDF или финальный код от другого buildId. Решения и приватные материалы не передавать игрокине.\n';
}
export function walkthrough(data){
 return '# Решения — только для организатора\n\nСборка '+data.buildId+'. Не класть этот файл в папку игрока.\n\n## Вход\n\n'+(data.entryCapability===PAPER_CALLSIGN?'Пароль выдаётся отдельно. Решение бумажной задачи находится в закрытом REDESIGN_PAPER_SOLUTION_PRIVATE_RU.md. После проверки кода игрок выбирает собственный позывной.':SOLUTIONS[0])+'\n\n'+CHAPTERS.map((ch,n)=>'## '+ch.id+'. '+ch.title+'\n\n'+SOLUTIONS[n+1]).join('\n\n')+'\n\nНеверные ответы, помощь и необязательные листы не штрафуют. Полного решения в игровом интерфейсе нет. H3 проверяет один выбранный шаг по актуальному черновику, не подставляя следующий. Повторных запросов сколько угодно; помощь не расходуется. Сверить контакт вручную и отправить сообщение должна сама получательница.\n';
}
