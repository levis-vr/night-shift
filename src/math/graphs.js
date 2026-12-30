import { fingerprint, verifySignature, verifyDocument } from '../crypto/verify.js';
export const OPERATIONS = [
  {id:'C',action:'close',flag:'backupClosed',title:'Закрыть копию и применить правило',detail:'Закроет публичную копию, применит проверенный проект и снимет лишнюю роль записи и подписания.'},
  {id:'E',action:'issue',flag:'newKey',title:'Выдать доступ только для чтения',detail:'Выдаст NEW-READ-01 с правом ARCHIVE-READ для восстановленного архива.'},
  {id:'A',action:'audit',flag:'auditSaved',title:'Сохранить аудит',detail:'Сохранит исходные байты журнала и его подпись до изменения доступа.'},
  {id:'F',action:'test',flag:'oldTokenRejected',title:'Проверить восстановление',detail:'Проверит отказ старого токена, правило допуска, права, хеш донесения, пункт и канал поставки.'},
  {id:'D',action:'restore',flag:'recordsRestored',title:'Восстановить C-04 и маршрут',detail:'Вернёт данные из доверенных источников. До закрытия чужого доступа их можно подменить снова.'},
  {id:'B',action:'revoke',flag:'reserveRevoked',title:'Отозвать резервный пропуск и сеансы',detail:'Отзовёт RESERVE-03 и завершит производные сеансы, включая S-17 и S-18.'}
];
export const DEPENDENCIES=[['A','B'],['A','C'],['B','D'],['C','D'],['D','E'],['E','F']];
const problem=(message)=>({ok:false,message});
export function certificateEdges(certificates) {
  return Object.values(certificates).map(cert=>{
    const issuer=certificates[cert.issuer];let fields;try{fields=JSON.parse(cert.payload);}catch{}
    const valid=Boolean(issuer&&fields?.id===cert.id&&fields.publicKey===cert.publicKey&&fields.issuer===cert.issuer&&verifySignature(cert.payload,cert.signature,issuer.publicKey));
    return {from:cert.issuer,to:cert.id,valid};
  });
}
export function checkTrustPath(document,certificates,root,path) {
  if(!Array.isArray(path)||path.length<1||path.length>12)return problem('Выбери хотя бы один узел; в пути допускается до 12 узлов.');
  const edges=certificateEdges(certificates),trace=[],seen=new Set();
  for(let n=0;n<path.length;n++){
    if(n){const valid=edges.some(edge=>edge.from===path[n-1]&&edge.to===path[n]&&edge.valid);trace.push({from:path[n-1],to:path[n],valid});if(!valid)return {...problem('В пути нет подтверждённой связи '+path[n-1]+' → '+path[n]+'.'),trace};}
    if(seen.has(path[n]))return {...problem('Путь вернулся к '+path[n]+'. Взаимные подписи образуют круг. Он не добавляет связи с исходным ключом.'),cycle:path[n],trace};
    seen.add(path[n]);
  }
  const first=certificates[path[0]],last=certificates[path.at(-1)];
  if(!first||!last||first.issuer!==first.id||fingerprint(first.publicKey)!==root)return {...problem('Начало пути не совпадает с выбранным корнем на бумаге.'),trace};
  if(!edges.some(edge=>edge.from===first.id&&edge.to===first.id&&edge.valid))return problem('Сертификат корня не подтверждён.');
  if(document.signer!==last.id)return {...problem('Путь заканчивается ключом '+last.id+', а приказ подписан ключом '+document.signer+'.'),trace};
  const result=verifyDocument(document,certificates,root);
  return result.trusted?{ok:true,path:[...path],trace,message:'Все подписи пути проверены. Конечный ключ совпадает с подписью сообщения.'}:{...problem(result.reason),trace};
}
export function reachability(nodes,edges,start){
  const found=new Set(),queue=[start];
  while(queue.length){const node=queue.shift();if(found.has(node))continue;found.add(node);for(const [a,b] of edges)if(a===node&&!found.has(b))queue.push(b);}
  return found;
}
export function validatePlan(plan,nodes=OPERATIONS.map(x=>x.id),required=DEPENDENCIES) {
  if(!plan||!['order','graph'].includes(plan.mode))return problem('Выбери список или связи между действиями.');
  if(plan.mode==='order'){
    const order=plan.order;
    if(!Array.isArray(order)||new Set(order).size!==order.length||order.some(id=>!nodes.includes(id)))return problem('В плане нужны все операции, каждая ровно один раз.');
    const absent=nodes.find(id=>!order.includes(id));if(absent)return problem('В плане отсутствует '+absent+' · '+(OPERATIONS.find(op=>op.id===absent)?.title||absent));
    const bad=required.find(([a,b])=>order.indexOf(a)>order.indexOf(b));
    if(bad)return problem(dependencyMessage(bad));
    return {ok:true,order:[...order],edges:order.slice(1).map((id,index)=>[order[index],id])};
  }
  const edges=plan.edges;
  if(!Array.isArray(edges)||edges.length>nodes.length*nodes.length||edges.some(edge=>!Array.isArray(edge)||edge.length!==2||edge.some(id=>!nodes.includes(id)))||new Set(edges.map(edge=>edge.join(':'))).size!==edges.length)return problem('Связь должна соединять две операции; повторяющиеся связи не нужны.');
  const incoming=Object.fromEntries(nodes.map(id=>[id,0]));for(const [,b] of edges)incoming[b]++;
  const order=[],ready=nodes.filter(id=>incoming[id]===0).sort();
  while(ready.length){const next=ready.shift();order.push(next);for(const [a,b] of edges)if(a===next&&--incoming[b]===0){ready.push(b);ready.sort();}}
  if(order.length!==nodes.length)return problem('Эти действия ждут друг друга: '+planCycle(nodes,edges));
  const bad=required.find(([a,b])=>!reachability(nodes,edges,a).has(b));
  if(bad)return problem(dependencyMessage(bad));
  return {ok:true,order,edges:edges.map(edge=>[...edge])};
}
function dependencyMessage([a,b]) {
  const name=id=>OPERATIONS.find(op=>op.id===id)?.title||id;
  return b+' · '+name(b)+' требует завершить '+a+' · '+name(a);
}

export function planCycle(nodes,edges){
 const visiting=new Set(),done=new Set();let cycle=[];
 function visit(path){
  const id=path.at(-1);visiting.add(id);
  for(const next of edges.filter(([a])=>a===id).map(([,b])=>b).sort()){
   if(visiting.has(next)){cycle=path.slice(path.indexOf(next));return true;}
   if(!done.has(next)&&visit([...path,next]))return true;
  }
  visiting.delete(id);done.add(id);return false;
 }
 for(const id of [...nodes].sort())if(!done.has(id)&&visit([id]))break;
 if(!cycle.length)return '';
 const first=cycle.indexOf([...cycle].sort()[0]),rotated=[...cycle.slice(first),...cycle.slice(0,first)];
 return [...rotated,rotated[0]].join(' → ');
}
