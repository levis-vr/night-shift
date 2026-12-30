import {e} from './html.js';
import {planView,editPlan,forecast,executeStep} from './plan-model.js';
import {content,phase,evidence} from './plan-cards.js';

let groups=false;
export function planDesk(S,D){
 return `<section class="recovery-workspace" id="plan-desk"><header class="material-heading"><h2>Восстановление архива</h2><output aria-live="polite">${phase(S)}</output></header><div class="p7-paper">${content(S,D,groups)}</div></section>`;
}
function draw(root,S,D,id){
 if(!root.isConnected)return;
 const box=root.closest('.attachment-body'),top=box?.scrollTop;
 root.querySelector('output').textContent=phase(S);
 root.querySelector('.p7-paper').innerHTML=content(S,D,groups);
 if(box)box.scrollTop=top;
 const target=root.querySelector('.p7-feedback,.p7-help')||document.getElementById(id);
 if(!target||target.disabled||!root.contains(target))return;
 target.focus({preventScroll:true});
 if(box){
  const r=target.getBoundingClientRect(),b=box.getBoundingClientRect();
  if(r.top<b.top+4)box.scrollTop+=r.top-b.top-4;
  else if(r.bottom>b.bottom-4)box.scrollTop+=r.bottom-b.bottom+4;
 }
}
function file(ctx,S){
 if(S.math.plan.executed.length===6&&S.incident.oldTokenRejected&&!S.completed.includes(7))
  ctx.submit(7,{},{stay:true,action:'remediation'});
}
async function run(ctx,root,S){
 const v=planView(S),p=S.math.plan;
 if(v.busy||!p.verified||S.completed.includes(7))return;
 const initial=forecast(S,!groups||v.step);
 const active=()=>root.isConnected&&ctx.getState()===S&&S.math.plan===p&&!S.paused&&S.chat.attachment==='recovery-plan';
 if(!active())return;
 if(initial.unresolved){
  v.hint=0;v.error='Выбери, какой из двух рисков убрать первым.';draw(root,S,ctx.data);return;
 }
 if(!initial.jobs.length)return;
 v.error='';v.hint=0;v.busy=true;
 try{
  draw(root,S,ctx.data);
  for(const id of initial.jobs){
   if(!active()||document.hidden||forecast(S,true).jobs[0]!==id)break;
   const result=executeStep(S,ctx.data,id);
   if(!result.ok){v.error=result.message;break}
   if(id==='A')ctx.sceneEvent?.('C7.execution');
   if(id==='A'||id==='C')ctx.sceneEvent?.(id==='A'?'C7.saved':'C7.closed');
   if(id==='F'){v.busy=false;file(ctx,S);ctx.persist();return}
   ctx.persist();
   if(!groups)break;
   const count=p.executed.length;
   const confirmed=await ctx.confirmPlanStep();
   if(!confirmed||!active()||p.executed.length!==count||p.executed.at(-1)!==id)break;
  }
 }finally{
  v.busy=false;
  if(ctx.getState()===S&&S.chat.attachment==='recovery-plan'){
   const target=document.getElementById('plan-desk');
   if(target)draw(target,S,ctx.data,target===root?'p7-next':'');
  }
 }
}
export function installPlan(ctx){
 groups=typeof ctx.confirmPlanStep==='function';
 let dragged='';
 const act=(root,action,key='',source='')=>{
  const S=ctx.getState(),v=planView(S),p=S.math.plan;
  if(!root.isConnected||S.chat.attachment!=='recovery-plan'||v.busy)return;
  if(action==='proof'){
   const doc=evidence(S,ctx.data,key);
   if(doc)ctx.showDialog(doc[0],`<div class="p7-source" style="white-space:pre-line;overflow-wrap:anywhere">${e(doc[1])}</div>`);
   return;
  }
  if(S.completed.includes(7))return;
  ctx.capture();
  if(action==='run'){void run(ctx,root,S);return}
  if(action==='file'){file(ctx,S);return}
  let focus='p7-'+action+'-'+key;
  if(action==='hint')v.hint=1;
  else if(action==='more')v.hint=Math.min(v.hint+1,3);
  else if(action==='hide'){v.hint=0;focus='p7-hint-'}
  else if(action==='pace'){v.step=key==='step';v.hint=0;v.error=''}
  else if(action==='priority'&&['B','C'].includes(key)){v.priority=key;v.hint=0;v.error=''}
  else{
   editPlan(S,action,key,source);
   if(action==='pick'&&p.mode==='order'&&p.order.includes(key))focus='p7-added-'+key;
   if(action==='mode'||action==='edit')focus='p7-mode-'+S.math.plan.mode;
   if(action==='check'&&S.math.plan.verified)focus='p7-next';
   if(action==='remove'){
    const n=(p.mode==='order'?p.order:p.edges).length;
    focus=n?'p7-remove-'+Math.min(Number(key),n-1):'p7-check-';
   }
   if(action==='up'||action==='down'){
    const n=Number(key)+(action==='up'?-1:1);
    focus='p7-'+(n===0?'down':n===p.order.length-1?'up':action)+'-'+n;
   }
   if(action==='clear'||action==='undo')focus='p7-check-';
  }
  draw(root,S,ctx.data,focus);
  ctx.capture();ctx.persist();
 };
 document.addEventListener('click',ev=>{
  const b=ev.target.closest?.('#plan-desk [data-p7]');
  if(!b||b.disabled)return;
  ev.preventDefault();ev.stopImmediatePropagation();
  act(b.closest('#plan-desk'),b.dataset.p7,b.dataset.key);
 },true);
 document.addEventListener('dragstart',ev=>{
  const card=ev.target.closest?.('#plan-desk button.p7-card');if(!card)return;
  dragged=card.dataset.key;ev.dataTransfer.setData('text/plain',card.querySelector('strong').textContent);
 });
 document.addEventListener('dragover',ev=>{if(dragged&&ev.target.closest?.('#plan-desk'))ev.preventDefault()});
 document.addEventListener('dragend',()=>{dragged=''});
 document.addEventListener('drop',ev=>{
  const root=ev.target.closest?.('#plan-desk'),from=dragged;dragged='';
  if(!root||!from)return;ev.preventDefault();
  const p=ctx.getState().math.plan;
  if(p.mode==='graph'){
   const to=ev.target.closest('[data-p7="pick"]')?.dataset.key;
   if(to&&to!==from)act(root,'pick',to,from);
  }else if(!p.order.includes(from)&&ev.target.closest('.p7-board'))act(root,'pick',from);
 });
}

