import {BACKUP_PATH} from '../content/chapters.js';
import {testLogicProject} from '../engine/math-state.js';
import {backupEvidence} from '../tools/evidence.js';
import {clearFeedback,focusSection} from './html.js';
import {experimentView,help} from './experiment-views.js';
import {accepted,attach,bench,clearObservation,conditions,conduct,found,invalidateRule,linkRecords,linked,requestRecord,selectField,setConditions,stages} from './experiment-model.js';

export function experimentDesk(S,D,options){
 return experimentView(S,D,options);
}

const root='.experiment-desk';
const find=selector=>document.querySelector(root+' '+selector);
const reveal=selector=>{
 const node=find(selector);if(!node)return;
 node.focus({preventScroll:true});
 node.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
};
const owns=element=>element?.isConnected&&element.closest(root)&&!element.closest('.motion-ghost');
function consume(event){
 event.preventDefault();event.stopImmediatePropagation();
}
function editFormula(key){
 const field=find('#formula-input');if(!field||field.readOnly)return;
 let start=field.selectionStart??field.value.length,end=field.selectionEnd??start;
 const insert=['ex-clear','ex-erase'].includes(key)?'':key+' ';
 if(key==='ex-clear'){start=0;end=field.value.length;}
 if(key==='ex-erase'&&start===end)start=Math.max(0,field.value.slice(0,start).trimEnd().length-1);
 if(field.value.length-(end-start)+insert.length>field.maxLength)return false;
 field.setRangeText(insert,start,end,'end');
 field.dispatchEvent(new Event('input',{bubbles:true}));
 return true;
}
export function installExperiment(ctx){
 const {getState,data:D,capture,persist,render,verify,feedback}=ctx;
 const stage=()=>Number(document.querySelector(root)?.dataset.exStage);
 function refresh(target,action=''){
  const field=find('#formula-input'),range=field?[field.selectionStart,field.selectionEnd]:null;
  render(false,action);
  if(range)find('#formula-input')?.setSelectionRange(...range);
  if(target)reveal(target);
 }
 function issue(id,text){
  feedback(id,text);reveal('#'+id);
 }
 function handleToggle(event){
  const el=event.target;
  if(!owns(el)||!el.matches('details[data-ex-detail]'))return;
  const {opened}=bench(getState()),key=el.dataset.exDetail;
  if(el.open)opened.add(key);else opened.delete(key);
 }
 function handleInput(event){
  const field=event.target;
  if(!owns(field))return;
  const S=getState(),t=bench(S);
  if(S.completed.includes(6))return;
  if(field.id==='formula-input'){
   invalidateRule(S,field.value);
   clearFeedback('logic-feedback','investigation-feedback');
   const table=find('#truth-output');if(table)table.replaceChildren();
   const finish=find('[data-action="logic-finish"]'),check=find('#logic-form [type="submit"]');
   if(finish)finish.hidden=finish.disabled=true;
   if(check)check.hidden=check.disabled=false;
   const status=find('.project-status');if(status){status.classList.remove('ex-stamp');status.textContent='После изменения правила проверь все восемь случаев.';}
  }else if(field.closest('#legacy-form')){
   clearObservation(S);capture();persist();
   refresh('[name="'+field.name+'"]');return;
  }else if(!field.closest('#portal-form'))return;
  t.help=0;
  find('#experiment-help').innerHTML=help(S,D,stage());
 }
 function handleSubmit(event){
  const form=event.target;if(!owns(form)||!['legacy-form','logic-form'].includes(form.id))return;
  consume(event);
  const S=getState();
  if(S.completed.includes(6)||!linked(S)||!found(S))return;
  capture();bench(S).help=0;
  if(form.id==='legacy-form'){
   const message=conduct(S,D);
   if(message){issue('counterexample-feedback',message);return;}
   refresh('#legacy-output');
   find('#legacy-form')?.dispatchEvent(new CustomEvent('nw-access',{detail:bench(S).current.observed}));
   return;
  }
  if(!accepted(S)){issue('logic-feedback','Сначала приложи опыт, в котором старый вход нарушает приказ.');return;}
  if(S.math.logic.verified)return;
  const result=testLogicProject(S,form.elements.formula.value);
  refresh('.project-status','logic-results');
  if(!S.math.logic.rows.length)issue('logic-feedback',result.message==='Закрой скобку.'?'Проверь, где заканчивается группа в скобках.':result.message);
  else if(result.ok)reveal('[data-action="logic-finish"]');
  else find('#truth-output')?.scrollIntoView({block:'nearest',behavior:'instant'});
 }
 function handleClick(event){
  const b=event.target.closest('button');
  if(!owns(b)||b.disabled)return;
  const S=getState(),t=bench(S),a=b.dataset.action,ds=b.dataset;
  if(ds.tab){t.help=0;return;}
  if(ds.open){t.help=0;return;}
  if(ds.portalStage){
   consume(event);const next=Number(ds.portalStage);
   if(!stages(S)[next-1])return;
   t.help=0;ctx.portalStage(next);
   if(next===4&&!S.completed.includes(6))ctx.sceneEvent?.('C6.project');
   focusSection(root+' h2');return;
  }
  if(ds.lamp){
   consume(event);capture();t.lamps^=Number(ds.lamp);
   refresh('[data-lamp="'+ds.lamp+'"]');return;
  }
  if(ds.exRow&&stage()===4&&!S.completed.includes(6)&&t.help===3&&S.math.logic.rows.length){
   consume(event);S.investigation.helpSelection.formulaRow=ds.exRow;persist();
   find('#experiment-help').innerHTML=help(S,D,4);
   reveal('[data-ex-row="'+ds.exRow+'"]');return;
  }
  if(ds.token||a==='ex-clear'||a==='ex-erase'){
   consume(event);if(S.completed.includes(6))return;
   if(editFormula(ds.token||a)===false)issue('logic-feedback','В записи помещается до 512 символов.');
   persist();return;
  }
  const action=['portal-link','token-present','token-remove','request-conditions','save-experiment','logic-finish',
    'ex-reset','ex-again','ex-previous','ex-hint','ex-hide'].includes(a);
  if(!action&&!ds.backupField&&!ds.requestField&&!ds.verify)return;
  consume(event);
  if(S.completed.includes(6))return;
  capture();ctx.motion?.cancel();
  if(a==='ex-hint'||a==='ex-hide'){
   t.help=a==='ex-hide'?0:Math.min(3,t.help+1);
   const i=stage()-1;
   S.investigation.portalHints[i]=Math.max(t.help,S.investigation.portalHints[i]);
   S.hints[6]=Math.max(t.help,S.hints[6]);persist();
   find('#experiment-help').innerHTML=help(S,D,i+1);
   reveal('.ex-help button');find('.ex-help')?.scrollIntoView({block:'nearest'});return;
  }
  t.help=0;
  if(ds.backupField||ds.requestField){
   selectField(S,ds.requestField?1:0,ds.requestField||ds.backupField);
   refresh(ds.requestField?'[data-request-field="'+ds.requestField+'"]':'[data-backup-field="'+ds.backupField+'"]');
   return;
  }
  if(a==='portal-link'){
   const message=linkRecords(S,D,verify);
   if(message){issue('portal-link-feedback',message);persist();return;}
   if(message===null)return;
   refresh(null,'access-linked');
   ctx.sceneEvent?.('C6.linked');
   const next=find('.ex-pair ~ .ex-tools [data-portal-stage="3"]');
   next?.focus({preventScroll:true});next?.scrollIntoView({block:'nearest'});return;
  }
  if(ds.verify==='access-requirement'){
   const result=verify(ds.verify,b);
   if(result.trusted)refresh('.ex-verified summary');
   else issue('counterexample-feedback','Подпись приказа не подтверждена. Сравнение недоступно.');
   return;
  }
  if(['token-present','token-remove','request-conditions','ex-reset','ex-again'].includes(a)){
   if(a==='ex-again')clearObservation(S);
   else setConditions(S,D,a==='request-conditions'?requestRecord(D).conditions:a==='ex-reset'?{P:false,S:false,R:false}:{...conditions(S,D),R:a==='token-present'});
   refresh(a.startsWith('token')?'.ex-inputs button':a==='ex-again'||a==='ex-reset'?'[name="P"]':'[data-action="'+a+'"]');return;
  }
  if(a==='save-experiment'||a==='ex-previous'){
   const message=attach(S,D,a==='ex-previous');
   if(message){issue('counterexample-feedback',message);return;}
   refresh('[data-open="logic-lab"]','experiment-saved');
   ctx.sceneEvent?.('C6.experiment');return;
  }
  if(a==='logic-finish'&&accepted(S)&&S.math.logic.verified){
   const result=ctx.submit(6,{path:BACKUP_PATH,credential:backupEvidence(D).credentialId},{stay:true,action:'project-saved'});
   if(result?.ok)reveal('#experiment-receipt');
  }
 }
 document.addEventListener('toggle',handleToggle,true);
 document.addEventListener('input',handleInput,true);
 document.addEventListener('submit',handleSubmit,true);
 document.addEventListener('click',handleClick,true);
 return ()=>{document.removeEventListener('toggle',handleToggle,true);document.removeEventListener('input',handleInput,true);document.removeEventListener('submit',handleSubmit,true);document.removeEventListener('click',handleClick,true);};
}
