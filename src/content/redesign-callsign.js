export const PAPER_CALLSIGN = 'paper-callsign-v1';

// Keep this input rule in sync with the /api/v1/entry contract.
export function normalizeRedesignCallsign(raw) {
  if (typeof raw !== 'string') return null;
  const name = raw.normalize('NFC').replace(/^ +| +$/gu, '');
  const size = [...name].length;
  if (size < 2 || size > 24 || /\p{Default_Ignorable_Code_Point}/u.test(name)) return null;
  return /^[\p{L}\p{Nd}][\p{L}\p{M}\p{Nd} _-]*[\p{L}\p{Nd}]$/u.test(name) ? name : null;
}

export function callsignIssue(raw){
 const value=String(raw??'').normalize('NFC').replace(/^ +| +$/gu,'');
 const length=[...value].length;
 if(!length)return 'Придумай позывной от 2 до 24 символов.';
 if(length<2)return 'Добавь ещё символ. В позывном должно быть не меньше двух.';
 if(length>24)return 'Сократи позывной до 24 символов.';
 if(/[^\p{L}\p{M}\p{Nd} _-]|\p{Default_Ignorable_Code_Point}/u.test(value))
  return 'В позывном допустимы только буквы, цифры, пробелы, дефисы и подчёркивания.';
 return 'Начни и закончи позывной буквой или цифрой.';
}
