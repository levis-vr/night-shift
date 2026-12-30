// Runtime evidence always comes from the exact document payload that is signed.
export function auditEvidence(document) {
  const value=JSON.parse(document.payload);
  if(!value||!Array.isArray(value.rows)||value.rows.length>100||value.rows.some(row=>!Array.isArray(row)||row.length!==4||row.some(cell=>typeof cell!=='string'))||typeof value.note!=='string'||!Array.isArray(value.n17Changes))throw new Error('Формат журнала повреждён.');
  return value;
}
export function backupEvidence(data) {
  const document=data?.documents?.backup;
  if(!document||typeof document.payload!=='string')throw new Error('Нет документа резервной копии.');
  const value=JSON.parse(document.payload);
  if(!value||typeof value.credentialId!=='string'||typeof value.legacyToken!=='string')throw new Error('Формат резервной копии повреждён.');
  return value;
}
export function portalEvidence(data) {
  const payload=data?.documents?.portal?.payload;
  if(typeof payload!=='string')throw new Error('Нет исходника портала.');
  return payload;
}
