import {cargoState} from '../engine/cargo.js';
// Procedural reminders only: never fill a route, code, formula or conclusion.
export function pendingChecks(chapter,state,{timeCovered=false,clarity=false}={}){
 const missing=[],checked=id=>state.checks.includes(id),fact=id=>state.facts.includes(id);
 const need=(done,text)=>{if(!done)missing.push(text);},i=state.investigation;
 if(chapter===1&&!state.completed.includes(1)){
  const board=cargoState(state);
  missing.push(board.items.slice(9,15).every(x=>x===null)?'Проверить обе партии':'Заполнить обе рамы');
 }
 if(chapter===2){need(fact('metadata-read'),'Открыть сведения исходного снимка и проверить паспорт');need(timeCovered||/^\d{2}:\d{2}$/.test(i.capture.time),"Записать время снимка по часам штаба");need(i.posts.length===3,'Выбрать свой маршрут на карте');}
 if(chapter===3){need(fact('cipher-nine'),'Прочитать зашифрованную строку в записной книжке');need(i.memories.length,'Открыть лист по прочитанному указанию');}
 if(chapter===4){need(fact('comparison')&&['archive-manifest','report-a','report-b'].every(checked),"Проверить опись и сравнить копии");need(i.reportSource,'Выбрать источник восстановления');}
 if(chapter===5&&!clarity){
  need(i.auditEvents.length===2,"Выбрать два события с изменениями");need(i.session,"Выбрать сеанс");
  need(i.auditPair.length===2,"Выбрать два события для сравнения времени");
  need(['audit-log','travel-sheet','access-policy'].every(checked),"Проверить источники на этапе сравнения времени");
 }
 if(chapter===6){need(fact('backup-open'),'Открыть файл копии внутри портала');need(fact('portal-requests'),'Прочитать запросы к порталу');need(i.events.includes('C6.linked'),'Сопоставить номер доступа в двух источниках');need(checked('access-requirement'),'Проверить подпись приказа о допуске');need(state.math.logic.counterexample,'Сохранить собственный контрпример');need(state.math.logic.verified,'Проверить проект на восьми сочетаниях');}
 if(chapter===7){
  if(!state.math.plan.verified)missing.push("Проверить план");
  else if(state.math.plan.executed.length<5)missing.push("Завершить оставшиеся работы");
  else if(!state.incident.oldTokenRejected)missing.push("Проверить восстановление");
 }
 if(chapter===8)need(checked('n17')&&checked('audit-log'),"Проверить записку и журнал");
 return missing;
}
