import {fp} from './html.js';
import {archiveDocumentText} from './archive-display.js';
import {NS} from '../content/night-shift-writing.js';
import {RD} from '../content/redesign-writing.js';
import {storyDisplay} from '../content/story-display.js';
import { auditEvidence } from '../tools/evidence.js';
const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function auditTable(document,{includeNote=false}={}) {
  try{
    const audit=auditEvidence(document);
    return `<div class="table-wrap"><table data-evidence="audit-log"><caption class="sr-only">Содержимое подписанного журнала; происхождение проверяется отдельно</caption><thead><tr><th>Время</th><th>Сеанс</th><th>Узел</th><th>Событие</th></tr></thead><tbody>${audit.rows.map(row=>`<tr>${row.map(cell=>`<td>${escape(storyDisplay(cell))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${includeNote?`<p class="muted">${escape(storyDisplay(audit.note))}</p>`:''}`;
  }catch{
    return `<p class="feedback">Не удалось прочитать журнал. Проверь подпись.</p>`;
  }
}

export function documentFields(rows) {
 return '<dl class="document-fields">'+rows.map(([label,value,grouped])=>{
  const key=label.startsWith('RD.FIELD.')?label:null;
  return '<div><dt'+(key?' data-text-id="'+key+'"':'')+'>'+escape(key?RD(key):label)+'</dt>'+
   (grouped?'<dd class="fp">'+fp(value):'<dd>'+escape(storyDisplay(value)))+'</dd></div>';
 }).join('')+'</dl>';
}

export function warehouseOrder(p,data) {
 const explanations={
  P:'Сотрудник предъявил действующий основной пропуск.',
  S:'Служба снабжения разрешила сотруднику пройти.',
  R:'Сотрудник предъявил действующий резервный токен.',
 };
 const text=data.archiveTheme?NS('NS.C6.REQUIREMENT'):p.requirement;
 const scope=data.archiveTheme?'Сохраните журнал вместе с подписью. Затем можно применить новое правило. Оно разрешает только чтение архива (ARCHIVE-READ).':p.scope;
 return `<span class="document-label">Приказ о доступе</span><h2>Правила доступа к складу</h2>
  <p class="policy-clause">${escape(text)}</p>
  <table class="document-register permit-symbols"><thead><tr><th scope="col">Обозначение</th><th scope="col">Что проверяем</th></tr></thead>
  <tbody>${['P','S','R'].map(key=>`<tr><th scope="row">${key}</th><td>${escape(data.archiveTheme?explanations[key]:p.variables[key])}</td></tr>`).join('')}</tbody></table>
  <p class="permit-scope">${escape(scope)}</p>`;
}

export function backupField(record,key) {
 if(key==='exposedAt'&&record[key]==='public-backup')return 'Общедоступная копия';
 if(key==='scope'&&record[key]==='supply-migration')return 'Перенос данных снабжения';
 return record[key];
}
const actionLabels={
 'activate SUPPLY-WRITE':'Получить право изменения SUPPLY-WRITE',
 'write C-04':'Изменить донесение C-04',
 'write dispatch-address':'Изменить адрес выдачи',
 'create S-18':'Создать сеанс S-18',
};
export function portalRequestDetails(record) {
  return '<p class="request-legend">Здесь P — пропуск, S — разрешение, R — резервный токен. 1 означает «да», 0 — «нет». Знак ∧ означает «и», ∨ — «или».</p>'+documentFields([
    ['RD.FIELD.REGISTERED', storyDisplay(record.registeredAt)+' в день расследования'], ['RD.FIELD.SESSION', record.session], ['RD.FIELD.DEVICE', record.device],
    ['RD.FIELD.CREDENTIAL', record.credentialId], ['RD.FIELD.CONDITIONS', Object.entries(record.conditions).map(([key,value])=>key+' = '+Number(value)).join(', ')],
    ['RD.FIELD.RULE', record.rule], ['RD.FIELD.ACTIONS', record.actions.map(action=>actionLabels[action]||action).join(' → ')],
    ['Пункт после изменения', record.modifiedSupplyPoint], ['Канал после изменения', record.modifiedRelayContact],
  ]);
}
export function structuredDocumentDetails(document,data,{trusted=false,packageChecked=false}={}) {
  if (!['supply-manifest','supply-policy','supply-revocations','registration','route-sheet','json','backup'].includes(document.type)) return null;
  const value=JSON.parse(document.payload);
  switch(document.type){
   case 'supply-manifest':
    if(data?.archiveTheme)return '<h3>Сведения на '+escape(storyDisplay(value.at))+'</h3>'+
      NS('NS.C1.AUTH.TEXT').split('\n\n').map(line=>'<p>'+escape(line)+'</p>').join('')+
      '<p class="package-status" data-text-id="'+(packageChecked?'NS.C1.AUTH.CHECKED':'NS.C1.AUTH.UNCHECKED')+'">'+
      escape(NS(packageChecked?'NS.C1.AUTH.CHECKED':'NS.C1.AUTH.UNCHECKED'))+'</p>';
    return '<p>'+escape(data?archiveDocumentText(document.id,value.text,data):storyDisplay(value.text))+'</p>'+
    documentFields([['Состояние полномочий',value.at],['Состав пакета',value.complete?RD(trusted?'RD.AUTH.COMPLETE':'RD.AUTH.UNVERIFIED'):'Неполный пакет']]);
   case 'supply-policy': return '<p>'+escape(storyDisplay(value.text))+'</p>'+documentFields([['RD.FIELD.ISSUED',value.issuedAt],['Время проверки',value.checkTime]]);
   case 'supply-revocations': return value.entries.map(entry=>documentFields([['Номер записи',document.id],['Отозванный сертификат',entry.certificateId],['Отзыв действует с',entry.effectiveAt]])).join('');
   case 'registration': {
    const registrations=(value.orders||[]).map(item=>documentFields([['Приказ',item.id==='relay-original'?'A':'B'],['RD.FIELD.ISSUED',item.issuedAt]]));
    const copies=(value.files||[]).map(item=>documentFields([['Копия',item.id==='report-a'?'A':'B'],['Отпечаток файла',item.sha256,true]]));
    return documentFields([['RD.FIELD.REGISTERED',storyDisplay(value.registeredAt)+' в день расследования']])+registrations.join('')+copies.join('')+(value.note?'<p>'+escape(storyDisplay(value.note))+'</p>':'');
   }
   case 'route-sheet': return '<p>'+escape(data?archiveDocumentText(document.id,value.header,data):storyDisplay(value.header))+'</p><table class="document-register route-register"><thead><tr><th scope="col">Откуда</th><th scope="col">Куда</th><th scope="col">Минуты</th></tr></thead><tbody>'+value.edges.map(row=>'<tr>'+row.map(cell=>'<td>'+escape(cell)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
   case 'json': return portalRequestDetails(value);
   case 'backup': return documentFields([['RD.FIELD.RECORD',value.record],['RD.FIELD.CREDENTIAL',value.credentialId],['RD.FIELD.TOKEN',value.legacyToken],['Выдан для',value.issuedFor],['Где обнаружен',backupField(value,'exposedAt')],['Назначение',backupField(value,'scope')]]);
  }
}
