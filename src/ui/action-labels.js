import {e} from './html.js';

// Apply only to authored guidance. Document titles, direct speech and input stay literal.
const controls=new Set([
 'Добавить шаг','Проверить этот путь','Сохранить гипотезу','На доску','Открыть файл',
 'Исходник','Проверить старый вход','Выполнить','Связать','Проверить план',
 'Проверить записку и журнал','Продолжить музыку','Открыть','Повторить',
 'Проверить подписи и состав','Сравнить приказы','Проверить подпись','Сверить отпечаток',
 'Прочитать сведения снимка','Проверить маршрут и открыть конверт','Вернуть исходную строку','Наследуемые силы','Числа по-английски',
 'Все записи','К выводу','К схеме','Подсказка','Ещё подсказка','Сохранить и выйти'
]);
// The writing handoff uses shortened names for two controls.
const names=new Map([['Проверить вход','Проверить старый вход'],['Проверить записку','Проверить записку и журнал']]);
const quoted=/«([^»\n]+)»|„([^“\n]+)“|“([^”\n]+)”|"([^"\n]+)"|\(([^()\n]+)\)/gu;
export function actionText(text){
 text=String(text??'');
 let html='',start=0;
 for(const match of text.matchAll(quoted)){
  const name=match.slice(1).find(Boolean),label=names.get(name)??name;
  if(!controls.has(label))continue;
  html+=e(text.slice(start,match.index))+'<em class="action-label">'+e(label)+'</em>';
  start=match.index+match[0].length;
 }
 return html+e(text.slice(start));
}
