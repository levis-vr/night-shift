// Проекция штатного черновика. Отдельно живут только открытый лист, подсказка и отмена.
import {ORDER_IDS} from '../content/supply.js';
import {checkSupplyDocuments,allSupplyPaths,checkSupplyRow,checkSupplyPositive,checkSupplyNegative,evaluateSupply,pathKey} from '../engine/supply.js';
import {rememberRecapProof} from '../engine/recap-proofs.js';

export const letter=o=>o===ORDER_IDS[0]?'A':'B';
export const other=o=>ORDER_IDS.find(id=>id!==o);
const contexts=new WeakMap();
const copy=x=>JSON.parse(JSON.stringify(x));
const has=(paths,p)=>paths.some(x=>pathKey(x)===pathKey(p.path));
export const serviceOrder=['L','M','K'];
const validReasons=['USABLE','SHARED_FIRST'];
const emptyRow=()=>({paths:[],reason:'',basis:'',revocation:'',first:'',verified:false});
const forDecision=(s,o)=>({...s,investigation:{...s.investigation,supply:{...s.investigation.supply,decision:o}}});
const servicePaths=(rows,p)=>rows.filter(r=>r.order===p.order&&r.firstService===p.firstService);
export function supplyProjection(S,D){
 const q=S.investigation.supply,locked=S.completed.includes(1);
 const pack=checkSupplyDocuments(D,S.rootFingerprint);
 if(!q.checked||!pack.ok)return null;
 const orders=Object.fromEntries(ORDER_IDS.map(o=>[o,JSON.parse(D.documents[o].payload)]));
 const paths=ORDER_IDS.flatMap(order=>allSupplyPaths(D.documents[order].signer,D,S.rootFingerprint).map(p=>({...p,order,id:p.edges.at(-1).id})));
 const byId=id=>paths.find(p=>p.id===id);
 const byOrder=o=>paths.filter(p=>p.order===o);
 const active=o=>byOrder(o).filter(p=>p.mark==='USABLE');
 // У ранее принятых выводов строки могли не иметь отдельных отметок проверки.
 const proved=checkSupplyNegative(S,D).ok?other(q.decision):'';
 const group={};
 for(const o of ORDER_IDS){
  const n=q.negative[o];
  const independent=checkSupplyPositive(forDecision(S,o),D).ok;
  for(const p of byOrder(o)){
   const row=n.rows[p.firstService];
   const used=has(row.paths,p);
   p.draft=used||has(q.saved[o],p)||has(q.positive[o],p)||has(q.paths[o],p);
   p.mark='';
   if(p.ok&&((independent&&has(q.positive[o],p))||(used&&validReasons.includes(row.reason))))p.mark='USABLE';
   else if(used&&(row.verified||proved===o)&&!validReasons.includes(row.reason)&&checkSupplyRow(S,D,o,p.firstService).ok)p.mark=row.reason;
   p.basis=p.mark&&p.mark!=='USABLE'?row.basis:'';
  }
  const pair=active(o);
  if(independent)group[o]=2;
  else if(pair.length===2&&new Set(pair.map(p=>p.firstService)).size===1){
   const row=n.rows[pair[0].firstService];
   if(proved===o||(row.verified&&row.reason==='SHARED_FIRST'&&row.first===pair[0].firstService&&checkSupplyRow(S,D,o,pair[0].firstService).ok))group[o]=1;
  }
 }
 if(!contexts.has(q)){
  const current=byId(q.view.expanded.at(-1));
  const fromRoute=current&&current.order===q.selected&&current.firstService===q.view.service;
  const unfinished=serviceOrder.find(s=>paths.some(p=>p.firstService===s&&!p.mark));
  const service=q.view.service||unfinished;
  const page=locked||q.view.tab==='conclusion'||!service?'verdict':fromRoute?'path':'service';
  contexts.set(q,{page,key:page==='path'?current.id:service,undo:[],message:'',error:false,level:0,pending:{},from:'',topic:'',anchor:'',hint:false});
 }
 const ui=contexts.get(q);
 const opened=pack.revocations.every(r=>q.view.revocations.includes(r.certificateId));
 return {S,D,q,locked,proved,ui,pack,orders,paths,byId,byOrder,active,group,opened};
}

function report(ui,text,topic=''){
 ui.pairOrder='';ui.error=!!topic;ui.message=text;ui.topic=topic;ui.hint=false;ui.level=0;
}
function remember(m,id){
 const {q,ui}=m;
 const previous=copy({saved:q.saved,positive:q.positive,negative:q.negative,decision:q.decision});
 ui.undo.push({id,previous,verified:m.S.math.trust.verified});if(ui.undo.length>32)ui.undo.shift();
 // При редактировании старого полного вывода не теряем подтверждение остальных строк.
 if(m.proved)for(const row of Object.values(q.negative[m.proved].rows))row.verified=true;
 m.S.math.trust.verified=false;
}
function pickPage(m,page,id=''){
 const {q,ui,locked,byId}=m;
 const p=page==='path'?byId(id):null;
 if(page==='path'&&!p)return;
 ui.from=page==='path'&&['verdict','order','service','all'].includes(ui.page)?ui.page:'';
 ui.key=id;ui.page=page;report(ui,'');
 if(locked)return;
 q.view.tab=page==='verdict'?'conclusion':page==='all'?'all':'branch';
 if(page==='verdict')q.view.conclusion=true;
 if(p||page==='order'){
  const o=p?p.order:id;
  if(q.selected!==o)q.activePath=0;
  q.selected=o;
 }
 if(p)q.view.expanded=p.edges.map(e=>e.id);
 else if(page==='service'||page==='rule'||page==='order')q.view.expanded=[];
 if(p||page==='service'||page==='rule'||page==='order')q.view.service=p?p.firstService:page==='service'?id:'';
}
function mark(m,p,reason,basis=''){
 const {q,S,D,ui}=m,o=p.order,s=p.firstService,n=q.negative[o],row=n.rows[s];
 const removing=reason==='erase';
 const paths=servicePaths(m.paths,p).filter(r=>r.id!==p.id&&r.mark==='USABLE').map(r=>[...r.path]);
 const next=emptyRow();
 if(!removing){
  next.reason=reason;next.paths=[...paths,[...p.path]];next.basis=basis;
  if(reason==='REVOKED')next.revocation=m.pack.revocations.find(r=>r.certificateId===basis)?.id||'';
 }else if(paths.length){next.paths=paths;next.reason='USABLE'}
 // Проверяем пробную строку без изменения принятого черновика.
 const sample=forDecision(S,q.decision);
 sample.investigation.supply.negative={...q.negative,[o]:{...n,rows:{...n.rows,[s]:next}}};
 const checked=checkSupplyRow(sample,D,o,s);
 const partial=next.reason==='USABLE'&&next.paths.length<servicePaths(m.paths,p).length;
 if(!removing&&!checked.ok&&!partial)return report(ui,checked.message,'basis');
 remember(m,p.id);
 next.verified=checked.ok;
 n.rows[s]=next;
 if(removing){
  if(has(q.positive[o],p))q.positive[o]=q.positive[o].map(a=>pathKey(a)===pathKey(p.path)?[]:a);
  if(p.mark==='USABLE'){n.count='';n.conclusion=''}
 }else if(!has(q.saved[o],p)&&q.saved[o].length<12)q.saved[o].push([...p.path]);
 delete ui.pending[p.id];
 const remaining=m.paths.filter(r=>r.id!==p.id&&r.firstService===s&&!r.mark);
 const pair=m.paths.some(r=>r.order===o&&r.id!==p.id&&r.mark==='USABLE')&&reason==='USABLE';
 report(ui,removing?'Отметка снята. Остальные отметки сохранены.':
   remaining.length===1&&!pair&&m.active(remaining[0].order).length<2?'Отметка сохранена. У этой службы осталась ещё одна строка.':'Отметка сохранена.');
}
function checkClaim(m,p,kind,id){
 const {ui,pack,opened}=m;
 if(!p||p.mark)return;
 const rev=pack.revocations.find(r=>p.edges.some(e=>e.id===r.certificateId));
 if(kind==='USABLE'){
  delete ui.pending[p.id];
  if(!p.ok)return report(ui,({
   rights:'Сверь права у службы и у отправителя. Достаточно ли того, что ему разрешили?',
   time:'Действовали ли обе записи в 08:30?',
   revoked:opened?'Сверь номер в отзыве с сертификатом, а время отзыва — с 08:30':'Сверь эту цепочку с записью отзыва'
  })[p.reason]||p.message,p.reason||'path');
  return mark(m,p,kind);
 }
 if(!['REVOKED','EXPIRED','NO_ORDER_RIGHT'].includes(kind))return;
 if(kind==='REVOKED'&&!rev){
  delete ui.pending[p.id];
  return report(ui,'В описи нет отзыва ни для одного сертификата этой ветви. Сверь номера и пересмотри основание','no-revocation');
 }
 ui.pending[p.id]=kind;
 if(kind==='REVOKED'&&!opened)return report(ui,'Открой запись отзыва и сверь номер сертификата','read');
 if(!id)return;
 const e=p.edges.find(r=>r.id===id);if(!e)return;
 if(kind==='REVOKED'&&rev?.certificateId!==id)return report(ui,'В r12 и в выбранном сертификате разные номера. Сверь их ещё раз','basis');
 if(kind==='EXPIRED'&&e.validUntil>pack.policy.checkTime)return report(ui,`Срок ${id} — с ${e.validFrom} до ${e.validUntil}. В ${pack.policy.checkTime} он ещё не истёк.`,'basis');
 if(kind==='NO_ORDER_RIGHT'&&e.rights.includes(pack.policy.requiredRight))return report(ui,`Запись ${id} разрешает приказы. Сверь остальные записи или смени основание.`,'basis');
 mark(m,p,kind,id);
}
function groupPair(m,o,count){
 const {active,group,q,S,D,ui}=m;
 const pair=active(o);
 if(group[o]||pair.length!==2)return;
 const shared=pair[0].firstService===pair[1].firstService;
 if(count!==(shared?1:2))return report(ui,shared?'Разные смены могут получить право у одной службы. Сравни номер первой записи в каждой цепочке.':'Общий штаб есть у всех путей. Сравни службы, которые получили право прямо от него.','pair');
 const routes=pair.map(p=>[...p.path]),n=q.negative[o],sample=forDecision(S,o);
 if(shared){
  const s=pair[0].firstService,row={...emptyRow(),paths:routes,reason:'SHARED_FIRST',first:s};
  sample.investigation.supply.negative={...q.negative,[o]:{...n,rows:{...n.rows,[s]:row}}};
  const result=checkSupplyRow(sample,D,o,s);
  if(!result.ok)return report(ui,result.message,'pair');
  remember(m,ui.page==='path'?ui.key:'');
  row.verified=true;n.rows[s]=row;
 }else{
  sample.investigation.supply.positive={...q.positive,[o]:routes};
  const result=checkSupplyPositive(sample,D);
  if(!result.ok)return report(ui,result.message,'pair');
  remember(m,ui.page==='path'?ui.key:'');
  q.positive[o]=routes;
 }
 n.count=String(count);n.conclusion='';
 if(q.decision===o&&!shared)rememberRecapProof(S,D,'pair');
 report(ui,'');
}
function finish(m,submit){
 const {q,ui,group,active,byOrder,S,D}=m,a=q.decision,b=other(a);
 if(!a)return report(ui,'Выбери приказ, на который опирается твой вывод.','choice');
 if(active(a).length<2)return report(ui,'У выбранного приказа пока нет двух действующих путей. Проверь оставшиеся ветви или пересмотри выбор.','choice');
 if(!group[a])return report(ui,'Сравни первые службы у двух действующих путей выбранного приказа.','pair');
 if(group[a]!==2)return report(ui,'Оба пути действуют, но служба у них одна. Для выбора адреса нужны две разные','choice');
 const missing=byOrder(b).find(p=>!p.mark);
 if(missing)return report(ui,'Для отказа проверь оставшиеся строки приказа '+letter(b)+'.','missing');
 if(!group[b])return report(ui,'Покажи, сколько первых служб подтвердили приказ '+letter(b)+'.','pair');
 const n=q.negative[b];
 if(m.proved!==b&&byOrder(b).some(p=>p.mark==='REVOKED'&&!q.view.revocations.includes(p.basis)))return report(ui,'Вернись к основанию отзыва и прочти запись в описи.','read');
 // Кнопка сдачи явно подтверждает и выбор, и отказ. Состав и число служб вводит игрок на схеме.
 const sample=forDecision(S,a);
 sample.investigation.supply.negative={...q.negative,[b]:{...n,open:true,count:String(group[b]),conclusion:'insufficient'}};
 const result=evaluateSupply(sample,D);
 if(!result.ok)return report(ui,result.message,'proof');
 Object.assign(n,{open:true,count:String(group[b]),conclusion:'insufficient'});
 rememberRecapProof(S,D,'pair');rememberRecapProof(S,D,'negative');
 submit(1,{root:S.rootFingerprint,message:a},{stay:true,action:'orders-filed'});
}
export function supplyAction(m,action,id,submit){
 const {ui,q,locked,byId}=m;
 const p=byId(ui.key);
 if(action==='hint'){ui.level=ui.hint?Math.min(3,ui.level+1):ui.level||1;ui.hint=true;return}
 if(action==='hide'){ui.hint=false;return}
 if(action==='back'){
  const where=ui.from;
  return pickPage(m,where||'rule',where==='order'?p?.order:where==='service'?p?.firstService:'');
 }
 if(['rule','verdict','order','service','all','path'].includes(action))return pickPage(m,action,id);
 if(locked)return;
 if(action==='rev'){
  if(!ui.overview&&!['path','service'].includes(ui.page))pickPage(m,'rev');
  const ids=m.pack.revocations.map(r=>r.certificateId);
  q.view.revocations=[...new Set([...q.view.revocations,...ids])];
  report(ui,'');return;
 }
 report(ui,'');
 if(action==='pick'&&ORDER_IDS.includes(id)){
  if(id!==q.decision){remember(m,'');q.decision=id;q.negative[other(id)].open=true}
  return;
 }
 if(action==='pair'){
  groupPair(m,id.slice(1),Number(id[0]));
  ui.pairOrder=id.slice(1);return;
 }
 if(action==='send')return finish(m,submit);
 if(action==='undo'){
  const last=ui.undo.pop();if(!last)return;
  Object.assign(q,last.previous);m.S.math.trust.verified=last.verified;pickPage(m,last.id?'path':'verdict',last.id);
  return report(ui,'Последнее изменение отменено.');
 }
 if(ui.page!=='path'||!p)return;
 if(action==='erase'&&p.mark)return mark(m,p,'erase');
 if(action==='claim')return checkClaim(m,p,id);
 if(action==='basis')return checkClaim(m,p,ui.pending[p.id],id);
}

