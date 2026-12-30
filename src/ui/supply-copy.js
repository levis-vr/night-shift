import {NS} from '../content/night-shift-writing.js';

// Translate validator outcomes only where they are displayed. The old message format remains valid.
export function supplyFeedback(result){
 const message=result.message;
 if(message.startsWith('Этот путь относится к другой службе'))return "Проверь первую службу после штаба и отправителя в конце пути. Этот путь не подходит к выбранной строке.";
 if(message.startsWith('Указанный узел не является общей первой службой'))return "Посмотри, какая служба идёт сразу после штаба в обоих путях.";
 if(message.startsWith('Показанный путь проверен.'))return NS('NS.C1.FORM.MORE_PATHS');
 if(message.startsWith('Вывод сохранён частично. Осталось проверить: ')&&message.split(', ').length===3)return "Проверь вывод по каждой из трёх служб.";
 if(message.startsWith('Сосчитай первые службы'))return NS('NS.C1.FORM.COUNT_EMPTY');
 return message;
}
