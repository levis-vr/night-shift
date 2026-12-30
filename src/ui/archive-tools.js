import {allowedAttachments} from '../engine/chat.js';
import {archiveTitle} from './archive-display.js';

const operations=[
 ['A','audit','сохранить журнал'],
 ['B','revoke RESERVE-03','отозвать пропуск и завершить сеансы'],
 ['D','restore C-04','восстановить донесение и адрес выдачи']
];
export function auditMessage(result){
 return result.ok&&!result.already?'Журнал и подпись сохранены в деле. Записи можно перечитать в главе V.':result.message;
}
function availableWork(S,id){
 const p=S.math.plan;
 return p.verified&&!p.executed.includes(id)&&(p.mode==='order'?p.order[p.executed.length]===id:
  p.edges.every(([before,after])=>after!==id||p.executed.includes(before)));
}
export function archiveCommands(S,D){
 const ids=allowedAttachments(S,D);
 const rows=['help — доступные команды','list — найденные документы'];
 if(S.foundArtifacts.some(id=>D.documents[id]&&ids.includes(id)))
  rows.push('inspect ID — открыть документ','verify ID — проверить подпись','Вместо ID укажи номер из списка list.');
 if(ids.includes('cipher-lab'))rows.push('decrypt СДВИГ СТРОКА — прочитать запись');
 if(ids.includes('comparison'))rows.push('compare report-a report-b — сравнить копии донесения');
 if(ids.includes('recovery-plan'))for(const [id,cmd,title] of operations)if(availableWork(S,id))rows.push(cmd+' — '+title);
 return rows.join('\n');
}
export function unavailableCommand(command,args,S){
 if(command==='inspect'||command==='verify')return args.length===1?'Этого документа пока нет в открытых материалах. Проверь номер в списке list.':'Укажи один номер документа после команды. Номера есть в списке list.';
 if(command==='compare')return S.completed.length<3?'Для сравнения понадобятся две копии донесения.':'Укажи оба экземпляра в порядке A, B. Команда — compare report-a report-b.';
 if(command==='decrypt')return S.completed.length<2?'Сначала открой конверт Ханджи.':'После команды укажи сдвиг и строку из книжки.';
 const work=operations.find(([,cmd])=>cmd.split(' ')[0]===command);
 if(work){
  if(!S.math.plan.verified)return 'Сначала нужно проверить план восстановления.';
  if(S.math.plan.executed.includes(work[0]))return 'Эта работа уже выполнена.';
  return availableWork(S,work[0])?'Для этой работы введи '+work[1]+'.':'По плану раньше нужно закончить другие работы.';
 }
 return 'Архив не знает такой команды. Список доступных команд можно открыть через help.';
}
export function returnTarget(route,S,D){
 const desk={view:'item',id:'desk'};
 if(!route||route.view!=='item'||!allowedAttachments(S,D).includes(route.id))route=desk;
 const name=route.id==='orders-workspace'&&!S.completed.length?'Вернуться на склад':route.id==='desk'?'К столу':route.id==='n17'?'К записке N-17':route.id==='paths-workspace'?'Вернуться в Пути':
  D.documents[route.id]?'К документу «'+archiveTitle(route.id,D)+'»':'Вернуться к материалам';
 return {route,name};
}
