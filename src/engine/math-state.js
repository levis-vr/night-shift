import {evaluateSupply} from './supply.js';
import { checkTrustPath,validatePlan,OPERATIONS } from '../math/graphs.js';
import { checkPolicy,isCounterexample } from '../math/logic.js';
export const newMath=()=>({trust:{root:'',path:[],message:'relay-original',verified:false},logic:{formula:'',counterexample:null,experiment:{P:false,S:false,R:false},rows:[],verified:false},plan:{mode:'order',order:[],edges:[],verified:false,executed:[]}});
export function verifySelectedPath(state,data,message=state.math.trust.message){
  if(!state.started)return {ok:false,message:'Сначала открой переписку.'};
  const t=state.math.trust,result=checkTrustPath(data.documents[message],data.certificates,t.root,t.path);
  if(!state.completed.includes(1))t.verified=message==='relay-original'&&result.ok;return result;
}
export function captureCounterexample(state,values){
  if(!state.started||state.completed.length<5)return {ok:false,message:'Лаборатория ещё не открыта.'};
  if(!isCounterexample(values))return {ok:false,message:'В этом случае старый маршрут не нарушает обязательность пропуска. Попробуй другие условия.'};
  state.math.logic.counterexample={...values};return {ok:true,message:'Контрпример приложен: резервный маршрут пускает без основного пропуска.'};
}
export function testLogicProject(state,formula){
  if(!state.started||state.completed.length<5)return {ok:false,message:'Лаборатория ещё не открыта.'};
  if(state.completed.includes(6))return {ok:false,message:'Принятый проект сохранён для исполнения; его нельзя заменить после вывода.'};
  const l=state.math.logic;l.formula=formula;l.verified=false;l.rows=[];
  try{const result=checkPolicy(formula);l.rows=result.rows;l.verified=result.ok;return {...result,message:result.ok?'Проект соответствует письменной политике на всех восьми комбинациях. Пока он не применён.':'Есть случаи, в которых правило нарушает приказ: лишний доступ или отказ законному маршруту.'};}
  catch(error){return {ok:false,message:error.message};}
}
export function acceptPlan(state,plan){
  if(!state.started||state.completed.length<6)return {ok:false,message:'Сначала установи источник доступа и проверь проект правила.'};
  if(state.math.plan.executed.length)return {ok:false,message:'Исполнение уже началось. Сохранённый принятый план остаётся действующим.'};
  const result=validatePlan(plan);if(!result.ok)return result;
  state.math.plan={mode:plan.mode,order:plan.mode==='order'?[...plan.order]:result.order,edges:plan.mode==='graph'?plan.edges.map(e=>[...e]):[],verified:true,executed:[]};
  return {ok:true,message:'План принят. Теперь можно выполнить операции; сами данные ещё не изменены.'};
}
export function switchPlanMode(state,mode){
  const p=state.math.plan;if(p.executed.length||!['order','graph'].includes(mode)||mode===p.mode)return false;
  state.drafts.plan={...state.drafts.plan,[p.mode==='order'?'order':'edges']:JSON.stringify(p.mode==='order'?p.order:p.edges)};
  p.order=mode==='order'?JSON.parse(state.drafts.plan.order||'[]'):[];
  p.edges=mode==='graph'?JSON.parse(state.drafts.plan.edges||'[]'):[];
  p.verified=false;p.mode=mode;return true;
}
export function validateMath(state,data){
  const m=state.math,defaults=newMath(),gate=state.started?Math.min(9,state.completed.length+1):0;
  const shape=(value,reference)=>value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===Object.keys(reference).length&&Object.keys(reference).every(key=>Object.hasOwn(value,key));
  const fail=message=>{throw new Error(message);};
  if(!shape(m,defaults)||!shape(m.trust,defaults.trust)||!shape(m.logic,defaults.logic)||!shape(m.plan,defaults.plan))fail('Математические черновики повреждены.');
  const t=m.trust,l=m.logic,p=m.plan;
  if(typeof t.root!=='string'||(t.root&&!data.rootCandidates.includes(t.root))||!['relay-original','relay-reserve'].includes(t.message)||!Array.isArray(t.path)||t.path.length>12||t.path.some(id=>typeof id!=='string'||!Object.hasOwn(data.certificates,id))||typeof t.verified!=='boolean')fail('Путь доверия повреждён.');
  if(t.verified&&!(data.supply?evaluateSupply(state,data).ok:checkTrustPath(data.documents['relay-original'],data.certificates,t.root,t.path).ok))fail('Путь не подтверждён настоящими подписями.');
  if(!gate&&JSON.stringify(t)!==JSON.stringify(defaults.trust))fail('Путь находится в закрытом архиве.');
  if(typeof l.formula!=='string'||l.formula.length>512||typeof l.verified!=='boolean'||!shape(l.experiment,defaults.logic.experiment)||Object.values(l.experiment).some(v=>typeof v!=='boolean')||(l.counterexample!==null&&!isCounterexample(l.counterexample))||!Array.isArray(l.rows))fail('Логический эксперимент повреждён.');
  if(l.rows.length){let result;try{result=checkPolicy(l.formula);}catch{fail('Таблица не соответствует выражению.');}if(JSON.stringify(result.rows)!==JSON.stringify(l.rows)||result.ok!==l.verified)fail('Таблица не соответствует выражению.');}
  if(l.verified&&(!l.rows.length||!checkPolicy(l.formula).ok))fail('Проект правила не прошёл проверку.');
  if(gate<6&&JSON.stringify(l)!==JSON.stringify(defaults.logic))fail('Лаборатория относится к закрытой главе.');
  const ids=OPERATIONS.map(op=>op.id);
  if(!['order','graph'].includes(p.mode)||!Array.isArray(p.order)||p.order.length>ids.length||p.order.some(id=>!ids.includes(id))||!Array.isArray(p.edges)||p.edges.length>36||p.edges.some(edge=>!Array.isArray(edge)||edge.length!==2||edge.some(id=>!ids.includes(id)))||typeof p.verified!=='boolean'||!Array.isArray(p.executed)||new Set(p.executed).size!==p.executed.length||p.executed.some(id=>!ids.includes(id)))fail('План восстановления повреждён.');
  if(p.verified&&!validatePlan(p).ok)fail('Принятый план не подтверждает обязательные зависимости.');
  if(p.executed.length&&!p.verified)fail('Операции запущены без принятого плана.');
  if(p.mode==='order'&&p.executed.some((id,n)=>id!==p.order[n]))fail('Исполнение не соответствует плану.');
  if(p.mode==='graph')for(let n=0;n<p.executed.length;n++)if(p.edges.some(([a,b])=>b===p.executed[n]&&!p.executed.slice(0,n).includes(a)))fail('Исполнение обошло зависимость плана.');
  for(const op of OPERATIONS)if(Boolean(state.incident[op.flag])!==p.executed.includes(op.id))fail('План и фактические операции не совпадают.');
  if(gate<7&&JSON.stringify(p)!==JSON.stringify(defaults.plan))fail('План относится к закрытой главе.');
  if(typeof state.incident.accessFormula!=='string'||state.incident.accessFormula.length>512||Boolean(state.incident.accessFormula)!==state.incident.ruleClosed||(state.incident.ruleClosed&&(!l.verified||state.incident.accessFormula!==l.formula||!checkPolicy(state.incident.accessFormula).ok)))fail('Действующее правило не соответствует проверенному проекту.');
  return true;
}
