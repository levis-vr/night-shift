import {hashText,verifyDocument} from '../crypto/verify.js';
import {checkSupplyPositive,checkSupplyNegative,inspectSupplyPath} from './supply.js';
import {captureSources,routeCalculation} from './capture.js';
import {auditChanges,auditComparison,manifestMatch,AUDIT_SOURCES} from './investigation.js';
import {legacyLogin} from '../tools/tools.js';
import {minutes} from '../content/route.js';
const keys=['path','pair','negative','capture','clock','time','remainder','events','travel','legacy','match','note-signature','note-chain','note-audit','paths','returned'];
export function recapStore(s){let p={};try{p=JSON.parse(s.drafts.recap?.proofs||'{}');}catch{}return p;}
export function trusted(s,d,id){return s.checks.includes(id)&&s.rootFingerprint===d.rootFingerprint&&!!d.documents[id]&&verifyDocument(d.documents[id],d.certificates,s.rootFingerprint).trusted;}
function input(s,k){const i=s.investigation,q=i.supply,root=s.rootFingerprint;
 if(k==='path')return [root,q.checked,q.selected,q.paths[q.selected]?.[q.activePath]];
 if(k==='pair')return [root,q.checked,q.decision,q.positive[q.decision]];
 if(k==='negative')return [root,q.checked,q.decision,q.negative[q.decision==='relay-original'?'relay-reserve':'relay-original']];
 if(k==='capture')return [root,s.facts.includes('metadata-read'),i.capture.time,i.posts];
 if(k==='clock')return [root,s.facts.includes('metadata-read'),i.capture.time];
 if(k==='time')return [root,s.facts.includes('metadata-read'),i.capture.time,i.posts];
 if(k==='remainder')return [root,s.facts.includes('metadata-read'),i.posts];
 if(k==='events')return [root,AUDIT_SOURCES.map(id=>s.checks.includes(id)),i.auditEvents,i.session];
 if(k==='travel')return [root,AUDIT_SOURCES.map(id=>s.checks.includes(id)),i.auditPair];
 if(k==='legacy')return [root,i.events.includes('C6.linked'),s.checks.includes('access-requirement'),s.drafts.legacy||{}];
 if(k==='match')return [root,['archive-manifest','report-a','report-b'].map(id=>s.checks.includes(id))];
 if(k.startsWith('note-'))return [root,k,k==='note-chain'?s.checks.includes('n17'):k==='note-audit'?s.checks.includes('audit-log'):null];
 if(k==='paths')return [root,s.branchReady];
 return [root,s.finaleConfirmed];
}
export function recapFingerprint(s,k){return hashText(JSON.stringify(input(s,k)));}
export function captureReview(s,d){
 const src=captureSources(d,s.rootFingerprint),flags=[];if(!src.ok||!s.facts.includes('metadata-read'))return flags;
 const entered=minutes(s.investigation.capture.time),actual=minutes(src.capture.CapturedAt)-src.capture.ClockOffsetMinutes,clock=Number.isFinite(entered)&&entered===actual;
 if(clock)flags.push('clock');const r=routeCalculation(s.investigation.posts,d,s.rootFingerprint);if(!r.ok)return flags;
 if(clock&&r.duration===entered-minutes(src.rules.departure))flags.push('time');
 if(r.remainder===src.capture.RouteCheckRemainder)flags.push('remainder');return flags;
}
export function proofOutcome(s,d,k){
 if(k==='path'){const q=s.investigation.supply;return q.checked&&q.selected&&inspectSupplyPath(q.paths[q.selected][q.activePath],d.documents[q.selected].signer,d,s.rootFingerprint).ok?['path']:[];}
 if(k==='pair')return checkSupplyPositive(s,d).ok?['pair']:[];
 if(k==='negative')return checkSupplyNegative(s,d).ok?['negative']:[];
 if(k==='capture')return captureReview(s,d);
 if(['clock','time','remainder'].includes(k))return captureReview(s,d).filter(f=>f===k);
 if(k==='events')return AUDIT_SOURCES.every(id=>trusted(s,d,id))&&s.investigation.session==='S-17'&&auditChanges(s,d)?['events']:[];
 if(k==='travel')return AUDIT_SOURCES.every(id=>trusted(s,d,id))&&auditComparison(s,d).ok?['travel']:[];
 if(k==='legacy'){const f=s.drafts.legacy||{},v=legacyLogin(f.token||'',{...s.incident,reserveRevoked:false,ruleClosed:false,accessFormula:''},d,{P:!!f.P?.length,S:!!f.S?.length});return s.investigation.events.includes('C6.linked')&&trusted(s,d,'access-requirement')&&v.accepted&&!v.values.P&&v.values.R?['legacy']:[];}
 if(k==='match')return ['archive-manifest','report-a','report-b'].every(id=>trusted(s,d,id))&&manifestMatch(d,'report-a')?['match']:[];
 if(k==='note-signature')return verifyDocument(d.documents.n17,d.certificates,s.rootFingerprint).valid?['note-signature']:[];
 if(k==='note-chain')return trusted(s,d,'n17')?['note-chain']:[];
 if(k==='note-audit')return trusted(s,d,'audit-log')&&JSON.parse(d.documents['audit-log'].payload).n17Changes.length===0?['note-audit']:[];
 if(k==='paths')return s.branchReady?['paths']:[];
 return s.finaleConfirmed?['returned']:[];
}
export function rememberRecapProof(s,d,k){if(!keys.includes(k))return [];const flags=proofOutcome(s,d,k),p=recapStore(s);for(const key of k==='capture'?['clock','time','remainder']:[k])p[key]={at:recapFingerprint(s,key),flags:k==='capture'?flags.filter(f=>f===key):flags};s.drafts.recap={...s.drafts.recap,proofs:JSON.stringify(p)};return flags;}
export function hasRecapProof(s,k,flag=k){if(k==='capture')k=flag;const p=recapStore(s)[k];return p?.at===recapFingerprint(s,k)&&p.flags.includes(flag);}
export function markRecapChapter(s,ch){const seen=new Set((s.drafts.recap?.seen||'').split(''));seen.add(String(ch));s.drafts.recap={...s.drafts.recap,seen:[...seen].sort().join('')};}
export function validateRecapDraft(draft,gate){if(!draft)return;if(draft.seen!==undefined&&(!/^[1-8]*$/.test(draft.seen)||new Set(draft.seen).size!==draft.seen.length||[...draft.seen].some(ch=>Number(ch)>gate)))throw Error('Повреждены отметки прочитанных вводных.');
 const p=JSON.parse(draft.proofs||'{}');if(!p||Array.isArray(p)||typeof p!=='object'||Object.keys(p).some(k=>!keys.includes(k)))throw Error('Неизвестная запись результата.');
 for(const [k,r] of Object.entries(p)){const ch=({path:1,pair:1,negative:1,capture:2,clock:2,time:2,remainder:2,events:5,travel:5,legacy:6,match:4,paths:8,returned:8,'note-signature':1,'note-chain':1,'note-audit':5}[k]||8);if(ch>gate||!r||Object.keys(r).sort().join()!=='at,flags'||!/^[0-9a-f]{64}$/.test(r.at)||!Array.isArray(r.flags)||r.flags.length>3||new Set(r.flags).size!==r.flags.length||r.flags.some(v=>!(k==='capture'?['clock','time','remainder']:[k]).includes(v)))throw Error('Повреждён результат проверки.');}
}
export function validateRecapProofs(s,d){validateRecapDraft(s.drafts.recap,Math.min(9,s.completed.length+1));for(const [k,r] of Object.entries(recapStore(s)))if(r.at===recapFingerprint(s,k)&&JSON.stringify(r.flags)!==JSON.stringify(proofOutcome(s,d,k)))throw Error('Запись проверки не соответствует сохранённым материалам.');}
