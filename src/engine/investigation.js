import {newSupply,SUPPLY_REASONS,SERVICES,ORDER_IDS} from '../content/supply.js';
import {checkSupplyRow} from './supply.js';
import {validCargo} from './cargo.js';
import {checkSupplyDocuments,evaluateSupply} from './supply.js';
import {captureSources} from './capture.js';
import {verifyDocument,hashText,fingerprint} from '../crypto/verify.js';
import {certificateEdges,checkTrustPath,reachability} from '../math/graphs.js';
import {auditEvidence} from '../tools/evidence.js';
import {readPNG,legacyLogin} from '../tools/tools.js';
import {WALL_MAP} from '../content/map.js';

export const LESSONS=['signatures','metadata','cipher','comparison','timeline','portal','logic','recovery','paths'];
export const AUDIT_SOURCES=['audit-log','travel-sheet','access-policy'];
// Presentation gates use selections, never the puzzle's correct events or conclusion.
export function auditStages(s){const i=s.investigation,changes=i.auditEvents.length===2,session=changes&&!!i.session;return [true,changes,session,session&&i.auditPair.length===2&&AUDIT_SOURCES.every(id=>s.checks.includes(id))];}
export function auditStage(s){const stage=Number(s.drafts.audit?.stage||1);return auditStages(s)[stage-1]?stage:1;}
export function newInvestigation(){return {noteSaved:false,ordersOpen:false,orderProofs:{},posts:[],memories:[],reportSource:'',auditEvents:[],auditPair:[],session:'',legacyTested:false,portalStage:1,portalHints:[0,0,0,0],lessons:[],events:[],supply:newSupply(),helpSelection:{sourceLine:-1,sourcePath:'',leftField:'',rightField:'',formulaRow:'',operation:'',noteRow:''},capture:{time:'',hypotheses:[]}};}
export function originalMetadata(data){
 const bytes=Uint8Array.from(atob(data.documents.courtyard.dataUrl.split(',')[1]),c=>c.charCodeAt(0));
 return readPNG(bytes);
}
export function mapSelection(posts){
 return posts.map(id=>{const wall=WALL_MAP.find(w=>w.id===id[0]);return {id,value:wall?.values[Number(id[1])-1]};});
}
export function postCode(posts){return mapSelection(posts).map(p=>p.value??'?').join('');}
export function inspectOrder(s,id,data){
 if(!['relay-original','relay-reserve'].includes(id)||s.math.trust.root!==data.rootFingerprint)return {ok:false,message:'Сначала выбери исходный ключ по отпечатку в бумажном письме.'};
 const document=data.documents[id],root=s.math.trust.root,path=s.math.trust.path;
 const signature=verifyDocument(document,data.certificates,root);
 const allEdges=certificateEdges(data.certificates),edges=allEdges.filter(edge=>edge.valid);
 const rootNode=Object.values(data.certificates).find(cert=>fingerprint(cert.publicKey)===root)?.id;
 const network=reachability(Object.keys(data.certificates),edges.map(edge=>[edge.from,edge.to]),rootNode);
 const route=checkTrustPath(document,data.certificates,root,path);
 // A failed short draft is not a proof of absence. B is established by the full verified network.
 const conclusive=signature.valid&&(id==='relay-original'?route.ok:allEdges.every(edge=>edge.valid)&&!network.has(document.signer));
 if(conclusive)s.investigation.orderProofs[id]={root,path:[...path]};
 return {ok:conclusive,signature,route,network:[...network],unreachable:!network.has(document.signer),message:conclusive?'Проверка приказа закончена.':route.message};
}
export function orderProof(s,id,data){
 const p=s.investigation.orderProofs[id];if(!p||p.root!==data.rootFingerprint)return false;
 const copy={...s,math:{...s.math,trust:{...s.math.trust,root:p.root,path:p.path}},investigation:{...s.investigation,orderProofs:{}}};
 return inspectOrder(copy,id,data).ok;
}
export function auditComparison(s,data){
 const rows=auditEvidence(data.documents['audit-log']).rows,pair=s.investigation.auditPair;
 if(pair.length!==2)return {ok:false,message:'Выбери два события для сравнения времени.'};
 const [a,b]=pair.map(n=>rows[n]);if(!a||!b)return {ok:false,message:'Этих событий нет в исходном журнале.'};
 const minutes=value=>{const m=/^(\d{2}):(\d{2})$/.exec(value);return m?Number(m[1])*60+Number(m[2]):NaN;};
 const gap=Math.abs(minutes(a[0])-minutes(b[0]));
 const travel=data.documents['travel-sheet'].payload,minimum=Number(/(?:минимум|не менее)\s+(\d+)\s+мин/i.exec(travel)?.[1]||/минимальное время[^\d]*(\d+)/i.exec(travel)?.[1]);
 const sessions=[a[1],b[1]],comparable=sessions.includes('S-16')&&sessions.includes('S-17');
 return {ok:comparable&&Number.isFinite(minimum)&&gap<minimum,comparable,gap,minimum,rows:[a,b],message:comparable?`Между событиями ${gap} мин.; по путевому листу дорога занимает не меньше ${minimum} мин.`:'Оба события относятся к одному месту; сравнение перехода не выполнено'};
}
export function auditChanges(s,data){
 const rows=auditEvidence(data.documents['audit-log']).rows;
 const chosen=s.investigation.auditEvents.map(n=>rows[n]);
 return chosen.length===2&&chosen.every(row=>row?.[1]==='S-17')&&chosen.some(row=>/C-04/.test(row[3]))&&chosen.some(row=>/контакт|адрес|канал|пункт/i.test(row[3]));
}
export function manifestMatch(data,id){const manifest=JSON.parse(data.documents['archive-manifest'].payload);return hashText(data.documents[id].payload)===manifest.sha256;}
export function validLegacyExperiment(s,data){
 const v=s.math.logic.counterexample;if(!v||!s.foundArtifacts.includes('backup'))return false;
 const token=JSON.parse(data.documents.backup.payload).legacyToken;
 const result=legacyLogin(v.R?token:'',s.incident,data,{P:v.P,S:v.S});
 return result.accepted&&!v.P&&v.R;
}
export function validateInvestigation(s,data){
 const i=s.investigation,keys=Object.keys(newInvestigation());
 const fail=()=>{throw new Error('Результаты исследования повреждены.');};
 if(!i||typeof i!=='object'||Array.isArray(i)||Object.keys(i).length!==keys.length||keys.some(k=>!Object.hasOwn(i,k)))fail();
 for(const key of ['noteSaved','ordersOpen','legacyTested'])if(typeof i[key]!=='boolean')fail();
 const gate=s.started?Math.min(9,s.completed.length+1):0;
 const array=(key,max,predicate)=>{const a=i[key];if(!Array.isArray(a)||a.length>max||new Set(a).size!==a.length||!a.every(predicate))fail();};
 array('posts',3,id=>typeof id==='string'&&/^[MRS][1-3]$/.test(id));
 array('memories',6,n=>Number.isInteger(n)&&n>=1&&n<=6);
 const rowCount=auditEvidence(data.documents['audit-log']).rows.length;
 for(const key of ['auditEvents','auditPair'])array(key,2,n=>Number.isInteger(n)&&n>=0&&n<rowCount);
 array('lessons',LESSONS.length,id=>LESSONS.includes(id));
 array('events',120,id=>typeof id==='string'&&/^C[1-8]\.[A-Za-z0-9.-]+$/.test(id)&&Number(id[1])<=gate);
 if(!validCargo(s))fail();
 if(!Array.isArray(i.portalHints)||i.portalHints.length!==4||i.portalHints.some(n=>!Number.isInteger(n)||n<0||n>3)||(gate<6&&i.portalHints.some(Boolean)))fail();
 if(!['','report-a','report-b'].includes(i.reportSource)||!['','S-16','S-17','S-18','S-20'].includes(i.session)||!Number.isInteger(i.portalStage)||i.portalStage<1||i.portalStage>4)fail();
 if(!i.orderProofs||Array.isArray(i.orderProofs)||typeof i.orderProofs!=='object'||Object.keys(i.orderProofs).some(id=>!['relay-original','relay-reserve'].includes(id)))fail();
 if(Object.keys(i.orderProofs).length)fail();
 const supply=i.supply,capture=i.capture;
 const shape=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
 const canonical=newSupply();
 if(!shape(supply,Object.keys(canonical))||!shape(supply.paths,ORDER_IDS)||!shape(supply.saved,ORDER_IDS)||!shape(supply.positive,ORDER_IDS)||!shape(supply.negative,ORDER_IDS)||!['',...ORDER_IDS].includes(supply.selected)||!['',...ORDER_IDS].includes(supply.decision)||typeof supply.checked!=='boolean'||!Number.isInteger(supply.activePath))fail();
 const validPath=p=>Array.isArray(p)&&p.length<=10&&p.every(id=>Object.hasOwn(data.certificates,id));
 for(const id of ORDER_IDS){
  const paths=supply.paths[id],saved=supply.saved[id],positive=supply.positive[id],n=supply.negative[id];
  if(!Array.isArray(paths)||paths.length<2||paths.length>12||!paths.every(validPath)||!Array.isArray(saved)||saved.length>12||!saved.every(validPath)||new Set(saved.map(p=>p.join('>'))).size!==saved.length||!Array.isArray(positive)||positive.length!==2||!positive.every(validPath))fail();
  if(!shape(n,['open','rows','count','conclusion'])||typeof n.open!=='boolean'||!shape(n.rows,SERVICES)||typeof n.count!=='string'||n.count.length>16||!/^[+-]?(?:[0-9]*(?:\.[0-9]*)?)(?:[eE][+-]?[0-9]*)?$/.test(n.count)||!['','sufficient','insufficient'].includes(n.conclusion))fail();
  for(const service of SERVICES){
   const row=n.rows[service];
   if(!shape(row,['paths','reason','basis','revocation','first','verified'])||!Array.isArray(row.paths)||row.paths.length>12||!row.paths.every(validPath)||new Set(row.paths.map(p=>p.join('>'))).size!==row.paths.length||!['',...Object.keys(SUPPLY_REASONS)].includes(row.reason)||!['',...Object.keys(data.supply.records)].includes(row.basis)||!['','r12'].includes(row.revocation)||!['',...Object.keys(data.certificates)].includes(row.first)||typeof row.verified!=='boolean')fail();
   if(row.verified&&!checkSupplyRow(s,data,id,service).ok)fail();
  }
 }
 if(supply.activePath<0||supply.activePath>=(supply.paths[supply.selected]?.length||2))fail();
 if(!shape(supply.view,Object.keys(canonical.view))||typeof supply.view.rule!=='boolean'||typeof supply.view.conclusion!=='boolean'||!['branch','all','rule','conclusion'].includes(supply.view.tab)||!['',...SERVICES].includes(supply.view.service)||!['all','key','service'].includes(supply.view.filter))fail();
 for(const [key,ids] of [['expanded',Object.keys(data.supply.records)],['revocations',Object.keys(data.supply.records)]])if(!Array.isArray(supply.view[key])||new Set(supply.view[key]).size!==supply.view[key].length||supply.view[key].some(id=>!ids.includes(id)))fail();
 if(supply.checked&&!checkSupplyDocuments(data,s.rootFingerprint).ok)fail();
 const hs=i.helpSelection;
 if(!shape(hs,['sourceLine','sourcePath','leftField','rightField','formulaRow','operation','noteRow'])||!Number.isInteger(hs.sourceLine)||hs.sourceLine< -1||hs.sourceLine>=data.documents.portal.payload.split('\n').length||typeof hs.sourcePath!=='string'||hs.sourcePath.length>160||!['','credentialId','legacyToken','issuedFor','scope'].includes(hs.leftField)||!['','credentialId','session','device'].includes(hs.rightField)||!['',...Array.from({length:8},(_,n)=>n.toString(2).padStart(3,'0'))].includes(hs.formulaRow)||!['','A','B','C','D','E','F'].includes(hs.operation)||!['','signature','chain','audit'].includes(hs.noteRow))fail();
 if(!shape(capture,['time','hypotheses'])||typeof capture.time!=='string'||capture.time.length>5||!Array.isArray(capture.hypotheses)||capture.hypotheses.length>12||capture.hypotheses.some(path=>!Array.isArray(path)||path.length!==3||path.some(id=>typeof id!=='string'||!/^[MRS][1-3]$/.test(id))))fail();
 if(gate<2&&(capture.time||capture.hypotheses.length))fail();
 if(s.facts.includes('metadata-read')&&!captureSources(data,s.rootFingerprint).ok)fail();
 if((gate<1&&(i.noteSaved||i.ordersOpen||Object.keys(i.orderProofs).length))||(gate<2&&i.posts.length)||(gate<3&&i.memories.length)||(gate<4&&i.reportSource)||(gate<5&&(i.auditPair.length||i.auditEvents.length||i.session))||(gate<6&&(i.legacyTested||i.portalStage!==1)))fail();
 // An already executed repair revokes the token, but the preserved experiment is still reproducible against the old rule.
 if(i.legacyTested&&!validLegacyExperiment({...s,incident:{...s.incident,reserveRevoked:false,ruleClosed:false,accessFormula:''}},data))fail();
 return true;
}
