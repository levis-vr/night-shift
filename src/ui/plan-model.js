import {OPERATIONS,DEPENDENCIES,planCycle,reachability,validatePlan} from '../math/graphs.js';
import {acceptPlan,switchPlanMode} from '../engine/math-state.js';
import {remediate} from '../engine/state.js';

export const tasks=OPERATIONS.map(op=>op.id);
const operation=id=>OPERATIONS.find(o=>o.id===id);
export const completed=(S,id)=>S.math.plan.executed.includes(id)&&!!S.incident[operation(id).flag];
export const canEdit=S=>S.completed.includes(6)&&!S.completed.includes(7)&&!S.math.plan.executed.length;
const views=new WeakMap();
export function planView(S){
 if(!views.has(S))views.set(S,{pick:'',priority:'',step:false,hint:0,error:'',busy:false,undo:[]});
 return views.get(S);
}

// The two editors use the engine's distinct draft slots. No sample order is inserted.
export function planIssue(p){
 if(p.mode==='order'){
  if(new Set(p.order).size!==p.order.length)return {kind:'duplicate'};
  const missing=tasks.filter(id=>!p.order.includes(id));
  if(missing.length)return {kind:'short',missing};
 }else{
  if(new Set(p.edges.map(e=>e.join(''))).size!==p.edges.length)return {kind:'duplicate'};
  const loop=planCycle(tasks,p.edges);
  if(loop)return {kind:'loop',loop:loop.split(' → ')};
 }
 const broken=DEPENDENCIES.find(([a,b])=>p.mode==='order'?p.order.indexOf(a)>p.order.indexOf(b):!reachability(tasks,p.edges,a).has(b));
 return broken?{kind:'wait',need:broken[0],job:broken[1]}:null;
}
export function editPlan(S,action,key='',target=''){
 if(!canEdit(S))return;
 const p=S.math.plan,v=planView(S);
 v.hint=0;v.error='';v.issue=null;
 if(action==='edit'&&p.verified){p.verified=false;v.priority='';return}
 if(p.verified)return;
 if(action==='check'){
  const r=acceptPlan(S,p);
  if(!r.ok){v.issue=planIssue(p);if(!v.issue)v.error=r.message}
  else{v.pick='';v.priority=''}
  return;
 }
 if(action==='mode'){
  if(switchPlanMode(S,key)){v.pick='';v.undo=[]}
  return;
 }
 const list=p.mode==='order'?p.order:p.edges;
 const save=()=>{v.undo.push(list.map(item=>Array.isArray(item)?[...item]:item));if(v.undo.length>40)v.undo.shift()};
 if(action==='undo'){if(v.undo.length)list.splice(0,list.length,...v.undo.pop());v.pick='';return}
 if(action==='clear'){if(list.length){save();list.length=0}v.pick='';return}
 if(action==='remove'){
  const at=Number(key);if(!Number.isInteger(at)||at<0||at>=list.length)return;
  save();list.splice(at,1);v.pick='';return;
 }
 if(action==='up'||action==='down'){
  const index=Number(key),to=index+(action==='up'?-1:1);
  if(p.mode!=='order'||!Number.isInteger(index)||!list[index]||!list[to])return;
  save();[list[index],list[to]]=[list[to],list[index]];return;
 }
 if(action!=='pick'||!tasks.includes(key))return;
 if(p.mode==='order'){
  if(list.includes(key))return;
  if(list.length>=tasks.length){v.error='В списке уже шесть строк. Удали повторяющуюся работу.';return}
  save();list.push(key);
 }else{
  const a=target||v.pick,b=key;
  if(!a){v.pick=b;return}
  if(!tasks.includes(a)||a===b){v.pick='';return}
  if(list.some(([x,y])=>x===a&&y===b)){v.error='Такая связь уже добавлена. Выбери другую пару.';v.pick='';return}
  if(list.length>=36)return;
  save();list.push([a,b]);v.pick='';
 }
}

// Only the order accepted by the engine determines eligibility. Preserve the actual
// prefix of an old graph, even if its other topological ordering was used.
export function forecast(S,step=planView(S).step){
 const p=S.math.plan,n=p.executed.length,v=planView(S);
 const valid=p.verified&&validatePlan(p);
 if(!valid?.ok)return {jobs:[],order:[],free:false,choose:false};
 const free=p.mode==='graph'&&!reachability(tasks,p.edges,'B').has('C')&&!reachability(tasks,p.edges,'C').has('B');
 const branch=p.executed.find(i=>i==='B'||i==='C')||(free?v.priority:'');
 const order=[...valid.order];
 if(branch&&order[1]!==branch)[order[1],order[2]]=[order[2],order[1]];
 const end=step?n+1:n<2?2:n<5?5:6;
 const choose=free&&n<2&&end>1;
 return {order,free,choose,unresolved:choose&&!branch,jobs:order.slice(n,end)};
}
export function executeStep(S,D,id){
 const p=S.math.plan;
 if(!p.verified||S.completed.includes(7)||!tasks.includes(id)||p.executed.includes(id))
  return {ok:false,message:'Сверь выполненные работы с квитанциями.'};
 return remediate(S,operation(id).action,D);
}

