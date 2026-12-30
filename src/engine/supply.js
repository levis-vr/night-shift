import {verifyDocument,hashText,fingerprint} from '../crypto/verify.js';
import {SUPPLY_NAMES,SERVICE_ACCUSATIVE,SERVICES,ORDER_IDS} from '../content/supply.js';
import {minutes} from '../content/route.js';
let lastDigest='',lastResult=null;
const packageError='Пакет полномочий неполон. Отрицательный вывод по нему сделать нельзя';
export function checkSupplyDocuments(data,root){
 const digest=hashText(JSON.stringify([root,data.certificates,data.supply,...['supply-policy','AUTH-04','r12',...ORDER_IDS].map(id=>data.documents[id])]));
 if(digest===lastDigest)return structuredClone(lastResult);
 const fail=message=>({ok:false,message,records:[],revocations:[],policy:null});
 if(root!==fingerprint(data.certificates.ROOT.publicKey))return fail('Отпечаток не совпал с письмом этого комплекта');
 const policyDoc=data.documents['supply-policy'],authDoc=data.documents['AUTH-04'],revDoc=data.documents.r12,recordsDocs=Object.values(data.supply?.records||{});
 if(!policyDoc||!authDoc||!revDoc||recordsDocs.length!==12||ORDER_IDS.some(id=>!data.documents[id]))return fail(packageError);
 for(const doc of [policyDoc,authDoc,revDoc,...recordsDocs,...ORDER_IDS.map(id=>data.documents[id])]){
  const result=verifyDocument(doc,data.certificates,root);
  if(!result.trusted)return fail('Подпись не подтвердилась: '+doc.title);
 }
 let policy,auth,revocations,records;
 try{
  policy=JSON.parse(policyDoc.payload);auth=JSON.parse(authDoc.payload);revocations=JSON.parse(revDoc.payload).entries;
  const ids=Object.keys(auth.recordHashes||{}).sort();
  if(auth.scope!=='supply-orders'||auth.complete!==true||auth.at!=='D1 08:30'||ids.length!==12||ids.some((id,n)=>id!=='e'+String(n+1).padStart(2,'0'))||ids.some(id=>!data.supply.records[id]||hashText(data.supply.records[id].payload)!==auth.recordHashes[id])||auth.revocationHashes?.r12!==hashText(revDoc.payload))return fail(packageError);
  records=recordsDocs.map(doc=>{
   const r=JSON.parse(doc.payload),subject=data.certificates[r.to];
   if(doc.id!==r.id||doc.signer!==r.from||!subject||r.subjectFingerprint!==fingerprint(subject.publicKey)||r.scope!=='supply-orders'||r.day!=='D1'||r.delegation!==true||!Array.isArray(r.rights)||r.rights.some(x=>!['orders','read'].includes(x))||!Number.isFinite(minutes(r.validFrom))||!Number.isFinite(minutes(r.validUntil)))throw Error();
   return r;
  });
  if(policy.scope!=='supply-orders'||policy.requiredRight!=='orders'||policy.independentServices!==2||policy.checkTime!=='08:30'||policy.day!=='D1'||!Array.isArray(revocations)||revocations.length!==1)throw Error();
  for(const r of revocations)if(r.id!=='r12'||!records.some(e=>e.id===r.certificateId)||!Number.isFinite(minutes(r.effectiveAt)))throw Error();
 }catch{return fail('Не удалось прочитать пакет полномочий. Вернись к исходным материалам');}
 lastDigest=digest;lastResult={ok:true,message:'Подписи обоих приказов, правила, AUTH-04, двенадцати сертификатов и r12 подтверждены. Состав пакета полный. Пригодность путей ещё не проверена.',records,revocations,policy,auth};
 return structuredClone(lastResult);
}
export function inspectSupplyPath(path,signer,data,root){
 const checked=checkSupplyDocuments(data,root);
 if(!checked.ok)return {ok:false,message:checked.message,edges:[],rights:[]};
 if(!Array.isArray(path)||path.length<2||path[0]!=='ROOT'||path.at(-1)!==signer)return {ok:false,incomplete:true,message:'Дополни путь от ROOT до ключа этого приказа',edges:[],rights:[]};
 const edges=[],time=minutes(checked.policy.checkTime);let rights=new Set(['orders','read']);
 for(let n=1;n<path.length;n++){
  const edge=checked.records.find(r=>r.from===path[n-1]&&r.to===path[n]);
  if(!edge)return {ok:false,reason:'missing',message:'В пакете нет записи для перехода '+path[n-1]+' → '+path[n],edges,rights:[...rights]};
  edges.push(edge);rights=new Set([...rights].filter(right=>edge.rights.includes(right)));
 }
 const result={ok:false,edges,rights:[...rights],firstService:path[1],interval:[Math.max(...edges.map(e=>minutes(e.validFrom))),Math.min(...edges.map(e=>minutes(e.validUntil)))]};
 if(new Set(path).size!==path.length)return {...result,message:'Путь возвращается к уже выбранному ключу'};
 // First defect along the selected path; per-edge priority is revocation, time, rights.
 for(const edge of edges){
  let issue='',reason='';
  if(checked.revocations.some(r=>r.certificateId===edge.id&&minutes(r.effectiveAt)<=time)){reason='revoked';issue='запись '+edge.id+' отозвана к 08:30';}
  else if(time<minutes(edge.validFrom)){reason='time';issue='запись '+edge.id+' ещё не действовала в 08:30';}
  else if(time>=minutes(edge.validUntil)){reason='time';issue='срок записи '+edge.id+' закончился к 08:30';}
  else if(!edge.rights.includes(checked.policy.requiredRight)){reason='rights';issue='нет права “приказы” на записи '+edge.id;}
  if(issue)return {...result,reason,edge:edge.id,pathIssue:issue,message:'Этот путь не проходит условие: '+issue};
 }
 return {...result,ok:true,message:'В этой цепочке все записи разрешают приказы, действуют и не отозваны'};
}
export function allSupplyPaths(signer,data,root){
 const checked=checkSupplyDocuments(data,root);if(!checked.ok)return [];
 const result=[];
 function visit(path){if(path.at(-1)===signer){result.push([...path]);return;}for(const edge of checked.records.filter(e=>e.from===path.at(-1)))if(!path.includes(edge.to)&&path.length<10)visit([...path,edge.to]);}
 visit(['ROOT']);return result.map(path=>({path,...inspectSupplyPath(path,signer,data,root)}));
}
export const pathKey=path=>path.join('>');
export function pathEdges(path,data){
 const records=Object.values(data.supply.records).map(d=>JSON.parse(d.payload));
 return path.slice(1).map((id,n)=>records.find(r=>r.from===path[n]&&r.to===id)).filter(Boolean);
}
const result=(message,incomplete=false,armin='')=>({ok:false,message,incomplete,armin});
export function checkSupplyRow(state,data,order,service){
 const q=state.investigation.supply,row=q.negative[order].rows[service],paths=row.paths,signer=data.documents[order].signer;
 const bad=(message,incomplete=false,armin='')=>({...result(message,incomplete,armin),field:'negative-'+service,service});
 if(row.reason!=='NO_PATH'&&(!paths.length||paths.some(p=>p[0]!=='ROOT'||p.at(-1)!==signer||p.length<3)))return bad('Дополни путь от ROOT до ключа этого приказа',true,'Покажи, как подтверждение до него дошло');
 if(paths.some(p=>p[1]!==service||p.at(-1)!==signer))return bad('Этот путь относится к другой службе или другому ключу. Перенеси его в подходящий черновик');
 const checked=checkSupplyDocuments(data,state.rootFingerprint);
 if(!q.checked||!checked.ok)return bad('Сначала проверь состав пакета и подписи приложенных документов',true,'Пока мы не знаем, можно ли опираться на эти листы');
 if(!row.reason)return bad('Выбери вывод по этой службе',true);
 const all=allSupplyPaths(signer,data,state.rootFingerprint).filter(r=>r.firstService===service),inspections=paths.map(p=>inspectSupplyPath(p,signer,data,state.rootFingerprint));
 const edges=paths.flatMap(p=>pathEdges(p,data)),basis=edges.find(r=>r.id===row.basis),time=minutes(checked.policy.checkTime);
 if(['NO_ORDER_RIGHT','EXPIRED','BAD_SIGNATURE','REVOKED'].includes(row.reason)&&!row.basis)return bad(row.reason==='REVOKED'?'Приложи сертификат и запись его отзыва':'Выбери запись, на которой основан этот вывод',true);
 if(['NO_ORDER_RIGHT','EXPIRED','BAD_SIGNATURE','REVOKED'].includes(row.reason)&&row.basis&&!basis)return bad('Выбери основание из приложенного пути');
 if(row.reason==='REVOKED'&&!row.revocation)return bad('Приложи сертификат и запись его отзыва',true);
 if(row.reason==='BAD_SIGNATURE')return bad('Подпись выбранного документа подтвердилась. Эта причина не подходит',false,'Возможно, дело в полномочиях. Сама подпись проверку прошла');
 if(row.reason==='EXPIRED'&&minutes(basis.validUntil)>time)return bad('Срок выбранного сертификата не закончился к 08:30. Эта причина не подходит');
 if(row.reason==='NO_ORDER_RIGHT'&&basis.rights.includes('orders'))return bad('Выбранный сертификат разрешает приказы. Проверь, какой записью ты обосновываешь отказ');
 if(row.reason==='REVOKED'&&!checked.revocations.some(r=>r.id===row.revocation&&r.certificateId===basis.id&&minutes(r.effectiveAt)<=time))return bad('Эта запись не подтверждает отзыв выбранного сертификата к 08:30');
 if(row.reason==='SHARED_FIRST'&&new Set(paths.map(pathKey)).size<2)return bad('Для этого вывода нужны два разных пути. Приложи их или выбери вывод об одном пути',true);
 if(row.reason==='SHARED_FIRST'&&!row.first)return bad('Отметь общую первую службу двух путей',true);
 if(row.reason==='SHARED_FIRST'&&(paths.some(p=>p[1]!==row.first)||row.first!==service))return bad('Указанный узел не является общей первой службой этих путей',false,'Сравни первые шаги сразу после ROOT');
 if(['USABLE','SHARED_FIRST'].includes(row.reason)&&inspections.some(r=>!r.ok))return bad(inspections.find(r=>!r.ok).message,false,'Проверим именно эту цепочку');
 if(row.reason==='NO_PATH'&&paths.length)return bad('Ты приложила путь от этой службы. Вывод об отсутствии пути ему противоречит');
 if(row.reason==='NO_PATH'&&all.length)return bad('В пакете есть цепочка от этой службы к ключу приказа. Исследование ветви ещё не закончено',false,'Открой связи этой службы');
 // A single defective certificate cannot account for a path which does not contain it.
 if(['NO_ORDER_RIGHT','EXPIRED','REVOKED'].includes(row.reason)&&paths.some(p=>!pathEdges(p,data).some(r=>r.id===row.basis)))return bad('Выбери основание из приложенного пути');
 const coverage=new Set(paths.map(pathKey));
 if(all.some(r=>!coverage.has(pathKey(r.path))))return bad('Показанный путь проверен. В этой ветви есть ещё цепочка к тому же ключу — добавь её к рассмотрению',true,'Этот путь мы проверили. В ветви остались и другие записи');
 if(paths.some(p=>!all.some(r=>pathKey(r.path)===pathKey(p))))return bad('Этот путь относится к другой службе или другому ключу. Перенеси его в подходящий черновик');
 return {ok:true,message:'Вывод по службе подтверждён',field:'negative-'+service,service,usable:['USABLE','SHARED_FIRST'].includes(row.reason)&&inspections.some(r=>r.ok)};
}
export function checkSupplyPositive(state,data){
 const q=state.investigation.supply,checked=checkSupplyDocuments(data,state.rootFingerprint);
 if(!checked.ok)return {...checked,field:'root-step'};
 if(!q.checked)return {...result('Сначала проверь состав пакета и подписи приложенных документов',true),field:'supply-doc-feedback'};
 const selected=q.decision;
 if(!ORDER_IDS.includes(selected))return {...result('Выбери приказ, которому предлагаешь доверить поставку',true),field:'supply-choice'};
 const paths=q.positive[selected],signer=data.documents[selected].signer;
 if(paths.some(p=>p.length<3||p[0]!=='ROOT'||p.at(-1)!==signer))return {...result('Приложи два полных пути к выбранному приказу',true),field:'positive-proof'};
 const results=paths.map(path=>inspectSupplyPath(path,signer,data,state.rootFingerprint));
 const invalid=results.find(r=>!r.ok);if(invalid)return {...invalid,field:'positive-proof'};
 if(new Set(results.map(r=>r.firstService)).size<2)return {...result('Оба подтверждения пришли через '+SERVICE_ACCUSATIVE[results[0].firstService],false,'Если ошибка возникла в этой службе, два её подтверждения нас не защитят. Нужна ещё одна служба'),field:'positive-proof'};
 return {ok:true,selected,results};
}
export function checkSupplyNegative(state,data){
 const q=state.investigation.supply,checked=checkSupplyDocuments(data,state.rootFingerprint),selected=q.decision;
 if(!checked.ok||!q.checked||!ORDER_IDS.includes(selected))return {ok:false,message:'Сначала проверь пакет и выбери приказ'};
 const other=ORDER_IDS.find(id=>id!==selected),negative=q.negative[other];
 const rows=SERVICES.map(service=>checkSupplyRow(state,data,other,service));
 const contradiction=rows.find(r=>!r.ok&&!r.incomplete);if(contradiction)return contradiction;
 const missing=rows.filter(r=>!r.ok);if(missing.length)return {...result('Вывод сохранён частично. Осталось проверить: '+missing.map(r=>SUPPLY_NAMES[r.service]).join(', '),true),field:missing[0].field,service:missing[0].service};
 const count=rows.filter(r=>r.usable).length;
 if(negative.count!==''&&(!Number.isInteger(Number(negative.count))||Number(negative.count)<0||Number(negative.count)>3))return {...result('Укажи целое число от 0 до 3'),field:'negative-count'};
 if(negative.count===''||Number(negative.count)!==count)return {...result('Сосчитай первые службы, по которым остался хотя бы один пригодный путь. Несколько путей одной службы считаются один раз'),field:'negative-count'};
 if(count>=checked.policy.independentServices||negative.conclusion!=='insufficient')return {...result('Сопоставь своё число служб с правилом допуска'),field:'negative-conclusion'};
 return {ok:true,message:'Вывод подкреплён независимыми путями и полным исследованием второго приказа',selected};
}

export function evaluateSupply(state,data){const p=checkSupplyPositive(state,data);if(!p.ok)return p;const n=checkSupplyNegative(state,data);return n.ok?{...n,results:p.results}:n;}
