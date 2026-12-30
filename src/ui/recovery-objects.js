import {e} from './html.js';
export function recoveryObjects(S){
 const i=S.incident;
 const objects=[
  ['A',i.auditSaved,'Доказательства',i.auditSaved?'Запечатанная копия сохранена в деле':'Исходные материалы перед нами'],
  ['B',i.reserveRevoked,'RESERVE-03',i.reserveRevoked?'Отозван · S-17 / S-18 закрыты':'Резервный доступ действует'],
  ['C',i.backupClosed,'Публичная копия',i.backupClosed?'Путь закрыт · правило применено':'Копия пока доступна'],
  ['D',i.recordsRestored,'Рабочее донесение C-04',i.recordsRestored?'Донесение и адрес выдачи восстановлены':'Ожидает восстановления'],
  ['E',i.newKey,'NEW-READ-01',i.newKey?'Выдан · только ARCHIVE-READ':'Новый доступ ещё не выдан'],
  ['F',i.oldTokenRejected,'Итоговое испытание',i.oldTokenRejected?'Старый токен отклонён · источники совпали':'Итоговая проверка впереди']
 ];
 return '<section class="recovery-objects" aria-label="Предметы после выполненных действий">'+objects.map(([id,done,title,state])=>'<article data-operation-object="'+id+'" class="'+(done?'object-committed':'')+'"><svg viewBox="0 0 70 60" aria-hidden="true"><path d="M10 8H46L60 22V53H10Z" fill="#f2e7cb" stroke="#8b7550"/><path d="M46 8V22H60" fill="none" stroke="#8b7550"/>'+(done?'<circle cx="34" cy="37" r="12" fill="#e0d1a9" stroke="#735b36"/><path d="M27 37L32 42L42 30" fill="none" stroke="#735b36" stroke-width="2"/>':'<path d="M20 28H47M20 35H47M20 42H39" stroke="#b09c76"/>')+'</svg><div><h4>'+e(title)+'</h4><p>'+e(state)+'</p></div></article>').join('')+'</section>';
}
