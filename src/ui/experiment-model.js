import {addFact,discover} from '../engine/state.js';
import {captureCounterexample} from '../engine/math-state.js';
import {rememberRecapProof} from '../engine/recap-proofs.js';
import {verifyDocument} from '../crypto/verify.js';
import {backupEvidence} from '../tools/evidence.js';
import {legacyLogin} from '../tools/tools.js';
import {isCounterexample,intendedAccess} from '../math/logic.js';

// Only checked observations go into the case file.
const sessions=new WeakMap();
export function bench(S){
 if(!sessions.has(S))sessions.set(S,{opened:new Set(),current:null,previous:null,fields:null,lamps:0,help:0});
 return sessions.get(S);
}
// A resume can retain the comparison proof without either live observation.
export function hasAttachableObservation(S,D){
 const t=sessions.get(S);
 return !!(t?.previous?.conflict||t?.current?.conflict&&code(t.current.values)===code(conditions(S,D)));
}
export const code=v=>['P','S','R'].map(key=>Number(v[key])).join('');
export const requestRecord=D=>JSON.parse(D.documents['portal-requests'].payload);
export const linked=S=>S.investigation.events.includes('C6.linked');
export const checked=(S,D,id)=>S.checks.includes(id)&&verifyDocument(D.documents[id],D.certificates,S.rootFingerprint).trusted;
export const found=S=>S.facts.includes('backup-open')&&S.foundArtifacts.includes('backup');
export const accepted=S=>!!S.math.logic.counterexample&&S.investigation.legacyTested;
const addEvent=(S,id)=>{if(!S.investigation.events.includes(id))S.investigation.events.push(id);};
const blocked=S=>!S.started||S.completed.length!==5;
export function stages(S){
 const copy=found(S),pair=copy&&linked(S);
 return [true,copy,pair,pair&&!!S.math.logic.counterexample];
}
export function fields(S){
 if(linked(S))return ['credentialId','credentialId'];
 return bench(S).fields||['C6.number-selected','C6.request-selected'].map(id=>S.investigation.events.includes(id)?'credentialId':'');
}
export function selectField(S,index,key){
 if(blocked(S)||!found(S)||linked(S))return;
 const next=[...fields(S)];
 next[index]=next[index]===key?'':key;
 bench(S).fields=next;
 const event=['C6.number-selected','C6.request-selected'][index];
 if(next[index]==='credentialId')addEvent(S,event);
 else S.investigation.events=S.investigation.events.filter(id=>id!==event);
}
export function linkRecords(S,D,verify){
 if(blocked(S)||!found(S)||linked(S))return null;
 const [left,right]=fields(S);
 if(!left||!right)return 'Отметь по одной строке в копии и в журнале. Сейчас не хватает '+(!left&&!right?'обеих отметок.':!left?'строки из копии.':'строки из журнала.');
 if(left==='legacyToken')return 'Это значение предъявляли при входе. В журнале остаётся номер доступа, по которому можно найти тот же жетон.';
 if(left!=='credentialId')return 'У нескольких жетонов может быть одно назначение. Какая строка отличает один доступ от другого?';
 if(right!=='credentialId')return right==='session'?'S-17 обозначает весь сеанс. Какая строка указывает на предъявленный доступ?':'Устройство может использовать разные пропуска. По нему одному жетон не установить.';
 discover(S,'portal-requests',D);
 const copy=verify('backup'),log=verify('portal-requests');
 if(!copy.trusted||!log.trusted)return 'Не удалось подтвердить подпись '+(!copy.trusted?'копии.':'журнала запросов.');
 if(backupEvidence(D).credentialId!==requestRecord(D).credentialId)return 'Номера не совпадают. Эти записи относятся к разным доступам.';
 addFact(S,'portal-requests');
 addEvent(S,'C6.linked');
 return '';
}
export function conditions(S,D){
 const draft=S.drafts.legacy||{};
 return {P:!!draft.P?.length,S:!!draft.S?.length,R:!!draft.token&&draft.token===backupEvidence(D).legacyToken};
}
export function clearObservation(S){
 const t=bench(S);
 if(t.current)t.previous=t.current;
 t.current=null;t.help=0;
}
export function setConditions(S,D,v){
 if(blocked(S)||!found(S)||!linked(S))return;
 clearObservation(S);
 S.drafts.legacy={...(v.P?{P:['on']}:{}),...(v.S?{S:['on']}:{}),token:v.R?backupEvidence(D).legacyToken:''};
}
function observe(S,D,v){
 const result=legacyLogin(v.R?backupEvidence(D).legacyToken:'',S.incident,D,{P:v.P,S:v.S});
 const required=intendedAccess(result.values);
 return {values:result.values,observed:result.accepted,required,
   conflict:result.accepted!==required&&isCounterexample(result.values)};
}
export function conduct(S,D){
 if(blocked(S)||!found(S)||!linked(S))return 'Сначала сопоставь копию и запись S-17.';
 if(!checked(S,D,'access-requirement'))return 'Сначала проверь подпись приказа рядом со схемой.';
 const t=bench(S);
 t.current=observe(S,D,conditions(S,D));
 S.math.logic.experiment={...t.current.values};
 addEvent(S,'C6.tried');
 rememberRecapProof(S,D,'legacy');
 return '';
}
export function attach(S,D,previous=false){
 if(blocked(S)||!found(S)||!linked(S))return 'Нужны копия и запись S-17.';
 const t=bench(S),sample=previous?t.previous:t.current;
 if(!sample||(!previous&&code(sample.values)!==code(conditions(S,D))))return 'Условия изменились. Проведи опыт с ними ещё раз.';
 if(!sample.conflict||!observe(S,D,sample.values).conflict)return 'Решения совпадают. Для дела нужен случай нарушения приказа.';
 if(!['backup','portal-requests','access-requirement'].every(id=>checked(S,D,id)))return 'Сверь подписи копии, журнала и приказа.';
 const result=captureCounterexample(S,sample.values);
 if(!result.ok)return result.message;
 S.investigation.legacyTested=true;
 addEvent(S,'C6.experiment');
 return '';
}
export function invalidateRule(S,value){
 if(blocked(S))return;
 const l=S.math.logic;
 l.formula=value;l.verified=false;l.rows=[];
 S.investigation.helpSelection.formulaRow='';
 bench(S).help=0;
}
