import {validateRecapDraft} from './recap-proofs.js';
import {parseReadingPositions} from './reading.js';
// Only game form data and numeric reading offsets are persisted. Messages come from signed content.
export const DRAFT_LIMITS = {
  login: { callsign:240, phrase:160 },
  cipher: { cipher:5000, key:30, memory:12 },
  comparison: { position:30, manifest:4 },
  audit: { event:12, source:80, position:30, conclusion:80, stage:1 },
  trust: {manual:96,mode:8},
  plan: {order:80,edges:600},
  reading: { positions:12000 },
  recap: {seen:8,proofs:12000},
  portal: { path:160, tab:20 },
  legacy: { token:120, P:['on'], S:['on'] },
  terminal: { command:2000 },
  scratch: { text:20000 },
  delivery: { choice:80,open:1,parcel:1 },
  seasonal: {edition:3,seen:240,leviRead:1},
  'answer:1': { root:64, message:80, path:['ROOT','RELAY','RESERVE','K','L','M','X','Y','AUDIT','R-09','ARCHIVIST-07'], evidence:['contact','chain','emblem','name'] },
  'answer:2': { code:12 },
  'answer:3': { memory:12 },
  'answer:4': { keep:80, isolate:80, evidence:['period','manifest','familiar','hashOnly'] },
  'answer:5': { session:80, conclusion:80, evidence:['simultaneous','device','changes','role','backup','blame'] },
  'answer:6': { path:160, credential:80 },
  'answer:7': {},
  'answer:8': { conclusion:80 }
};
const gates={login:0,seasonal:0,trust:1,plan:7,cipher:3,comparison:4,audit:5,reading:1,recap:1,portal:6,legacy:6,terminal:1,scratch:4,delivery:9};
export function validateDrafts(drafts,unlocked) {
  if(!drafts||typeof drafts!=='object'||Array.isArray(drafts)||Object.keys(drafts).length>Object.keys(DRAFT_LIMITS).length) throw new Error('Черновики ответов повреждены.');
  for(const [key,fields] of Object.entries(drafts)) {
    if(!Object.hasOwn(DRAFT_LIMITS,key)||!fields||typeof fields!=='object'||Array.isArray(fields)) throw new Error('Неизвестный черновик ответа.');
    const gate=key.startsWith('answer:')?Number(key.split(':')[1]):gates[key];
    if(gate>unlocked)throw new Error('Черновик относится к закрытой главе.');
    const rules=DRAFT_LIMITS[key];
    for(const [name,value] of Object.entries(fields)) {
      if(!Object.hasOwn(rules,name))throw new Error('Неизвестное поле в черновике.');
      const rule=rules[name];
      if(Array.isArray(rule)) {
        if(!Array.isArray(value)||value.length>rule.length||new Set(value).size!==value.length||value.some(x=>!rule.includes(x))) throw new Error('Карточки доказательств в черновике повреждены.');
      }else if(typeof value!=='string'||value.length>rule)throw new Error('Поле черновика слишком большое или имеет неверный тип.');
    }
  }
  validateRecapDraft(drafts.recap,unlocked);
  if(drafts.delivery?.open!==undefined&&!/^[01]$/.test(drafts.delivery.open))throw new Error('Неизвестное состояние листа вручения.');
  if(drafts.delivery?.parcel!==undefined&&!/^[0-3]$/.test(drafts.delivery.parcel))throw new Error('Неизвестное состояние свёртка.');
  if(drafts.trust?.mode!==undefined&&!['select','manual'].includes(drafts.trust.mode))throw new Error('Неизвестный способ сверки отпечатка.');
  if(drafts.reading?.positions!==undefined)parseReadingPositions(drafts.reading.positions);
  if(drafts.audit?.stage!==undefined&&!/^[1-4]$/.test(drafts.audit.stage))throw new Error('Неизвестный этап исследования журнала.');
  for(const [key,text] of Object.entries(drafts.plan||{})){
    let value;try{value=JSON.parse(text);}catch{throw new Error('Черновик плана повреждён.');}
    if(!Array.isArray(value)||value.length>(key==='order'?6:36)||value.some(item=>key==='order'?!/^[A-F]$/.test(item):!Array.isArray(item)||item.length!==2||item.some(n=>!/^[A-F]$/.test(n))))throw new Error('Черновик плана повреждён.');
  }
  return true;
}
