import {actionText} from '../ui/action-labels.js';
import {ENVELOPE_BYTES,ProtocolError,exactKeys,isoTime,runIndex} from './protocol.js';

const title='Архив разведкорпуса';
const selectedRun=(index,id)=>index.games.find(run=>run.gameId===id);
const savedTime=new Intl.DateTimeFormat('ru-RU',{dateStyle:'short',timeStyle:'short'});
function node(tag,text,className){
 const el=document.createElement(tag);
 if(text)el.textContent=text;
 if(className)el.className=className;
 return el;
}
function button(label,action,className){
 const el=node('button',label,className);
 el.type='button';el.dataset.menuAction=action;return el;
}
function runCaption(run){
 const status=run.completed?'История завершена':run.entryStage==='callsign'?'Код принят · выбери позывной':
  run.startFresh?'Код с бумажного листа':run.entryStage==='legacy'&&run.started===false?'Код и позывной':
  run.hasProgress?'Глава '+run.chapter:run.entryStage==='code'?'Код с бумажного листа':'';
 const heading=run.title||run.callsign||(run.hasProgress?status:'Начать игру');
 const details=[run.title&&run.callsign,heading!==status&&status,run.savedAt&&'Сохранено '+savedTime.format(new Date(run.savedAt))]
  .filter(Boolean).join(' · ');
 return {heading,details};
}
function addCaption(element,run){
 const {heading,details}=runCaption(run);
 element.append(node('span',heading,'home-run-heading'));
 if(details)element.append(node('span',details,'home-run-detail'));
}
function readRunIndex(data){
 if(!Array.isArray(data?.games))throw new ProtocolError('Invalid run list');
 const bounded=value=>value===null||typeof value==='string'&&value.length>0&&value.length<=80&&!/[\p{Cc}\p{Cf}]/u.test(value);
 const summaries=data.games.map(run=>{
  if(!run||typeof run!=='object'||Array.isArray(run))throw new ProtocolError('Invalid run summary');
  const {title,callsign,completed,startFresh,...summary}=run;
  if([title,callsign,completed].some(value=>value!==undefined)
    &&(!bounded(title)||!bounded(callsign)||typeof completed!=='boolean'||title!==null&&!completed)){
   throw new ProtocolError('Invalid run details');
  }
  if(startFresh!==undefined&&typeof startFresh!=='boolean')throw new ProtocolError('Invalid fresh start flag');
  return summary;
 });
 runIndex({...data,games:summaries});
 return data;
}
function markProgress(index){
 for(const run of index.games)run.hasProgress=run.started||run.savedAt!==null||run.entryStage==='callsign';
}
async function singleRun(api,session){
 const run={gameId:session.gameId,number:1,hasProgress:false,chapter:1,completed:false,savedAt:null};
 try{
  const {data}=await api.getSave();
  const state=data?.state;
  if(data?.gameId!==session.gameId||data?.buildId!==session.buildId||typeof state?.started!=='boolean'||
     !Array.isArray(state.completed)||state.completed.length>8||!(data.savedAt===null||isoTime(data.savedAt)))throw new ProtocolError('Invalid current run');
  Object.assign(run,{started:state.started,hasProgress:state.started||data.savedAt!==null,chapter:Math.min(8,state.completed.length+1),
   completed:state.finaleConfirmed===true&&state.finalContactConfirmed===true,savedAt:data.savedAt});
 }catch(error){
  if(error.status!==409||error.code!=='entry_required')throw error;
  const entry=await api.getEntry();
  if(entry.stage!=='code'&&entry.stage!=='callsign')throw new ProtocolError('Unexpected initial entry');
  run.entryStage=entry.stage;
  run.hasProgress=entry.stage==='callsign';
 }
 return {activeGameId:session.gameId,selectionVersion:null,games:[run]};
}

export function archiveMenu(root,api,{showLogin,open=url=>location.assign(url)}){
 let running=false,knownSession=false,pendingStart=null;
 function loading(){
  root.classList.add('archive-home');
  const status=node('p','Открываем архив…','home-status');status.setAttribute('role','status');
  root.replaceChildren(node('h1',title),status);
 }
 function handleError(error,feedback,retry){
  if(error.status===401){knownSession=false;showLogin();return;}
  const message=error.status===409?'Прохождение изменилось. Обнови список и попробуй ещё раз.':
   error.status===429?'Слишком много попыток. Попробуй чуть позже.':!error.status&&!(error instanceof ProtocolError)&&retry?
   'Не удалось загрузить прохождения. Проверь соединение и нажми „Повторить“.':"Не удалось загрузить список прохождений. Попробуй ещё раз.";
  feedback.innerHTML=actionText(message);
  if(retry)feedback.append(' ',retry);
 }
 async function load(session,notice='',checkRemoval){
  if(running)return;
  running=true;loading();
  try{
   session ||= await api.bootstrap();
   knownSession=true;
   api.gameId=session.gameId;
   let index,multiple=true;
   try{
    index=readRunIndex((await api.request('/api/v1/games')).data);
    const active=selectedRun(index,index.activeGameId);
    if(active.gameId!==session.gameId)throw new ProtocolError('Menu and bootstrap refer to different games');
    if(!active.entryStage&&!active.started&&active.savedAt===null)active.entryStage=(await api.getEntry()).stage;
    markProgress(index);
   }
   catch(error){if(error.status!==404)throw error;multiple=false;index=await singleRun(api,session);}
   const deleted=checkRemoval&&multiple&&!selectedRun(index,checkRemoval.gameId);
   if(checkRemoval&&multiple&&!deleted)notice='Прохождение осталось в списке.';
   render(index,multiple,{notice,deleted});
   if(checkRemoval)root.querySelector('.home-primary').focus();
   return true;
  }catch(error){
   if(error.status===401||!knownSession){knownSession=false;showLogin(error.status!==401);return;}
   const feedback=root.querySelector('.home-status'),retry=button('Повторить','retry-menu');
   retry.addEventListener('click',()=>{void load(undefined,notice,checkRemoval);});
   handleError(error,feedback,retry);
  }finally{running=false;}
 }
 function render(index,multiple,{notice='',deleted=false}={}){
  const active=selectedRun(index,index.activeGameId);
  const feedback=node('p',notice,'home-status');feedback.setAttribute('role','status');
  const actions=node('div','','home-actions');
  const manager=node('details','','home-manage');
  manager.append(node('summary','Управление прохождениями'));
  const resume=button(active.hasProgress?'Продолжить':'Начать игру',active.hasProgress?'continue':'start','home-primary');
  const otherRuns=index.games.filter(run=>run.gameId!==index.activeGameId);
  async function perform(task,onError){
   if(running)return;
   running=true;feedback.textContent='';
   const controls=[...root.querySelectorAll('button:not(:disabled)')];
   controls.forEach(control=>control.disabled=true);
   let refresh='',failure;
   try{refresh=await task();}
   catch(error){
    if(onError&&error.status!==401){
     failure=error;
    }else if(['selection_changed','game_not_found','fresh_start_required'].includes(error.code)){
     pendingStart=null;refresh='Список обновился. Выбери прохождение.';
    }else if(error.status===409&&error.code==='slot_limit_reached'){
     pendingStart=null;
     feedback.textContent='В архиве уже 32 прохождения. Можно продолжить текущее или выбрать другое из списка.';
    }else handleError(error,feedback);
   }
   finally{
    running=false;
    for(const control of controls)control.disabled=false;
   }
   if(failure)onError(failure);
   if(refresh)await load(undefined,refresh);
  }
  function offerRefresh(feedback,message,refresh){
   feedback.textContent=message;
   const retry=button('Обновить список','refresh-menu');
   retry.addEventListener('click',refresh);
   feedback.append(' ',retry);
   retry.focus();
  }
  async function openSelected(gameId){
   const fresh=await api.bootstrap();
   if(fresh.gameId!==gameId)return 'Список обновился. Выбери прохождение.';
   open(fresh.playUrl);
  }
  async function openResult(result){
   return result.gameId===result.activeGameId?openSelected(result.gameId):'Список обновился. Выбери прохождение.';
  }
  async function beginFresh(){
   pendingStart ||= {mutationId:crypto.randomUUID(),selectionVersion:index.selectionVersion};
   const result=await api.startRun(pendingStart.mutationId,pendingStart.selectionVersion);
   const next=await openResult(result);
   pendingStart=null;
   return next;
  }
  async function chooseRun(run){
   if(run.startFresh)return beginFresh();
   if(!multiple)return openSelected(run.gameId);
   const result=await api.selectRun(run.gameId,index.selectionVersion);
   if(result.gameId!==run.gameId)throw new ProtocolError('Unexpected run');
   return openResult(result);
  }
  resume.addEventListener('click',()=>void perform(()=>chooseRun(active)));
  actions.append(resume);
  const removal=node('dialog','','restart-confirm home-remove-confirm');
  removal.setAttribute('aria-labelledby','remove-run-title');
  removal.setAttribute('aria-describedby','remove-run-details remove-run-warning');
  const removalTitle=node('h2','Точно удалить?');
  removalTitle.id='remove-run-title';
  const removalDetails=node('p','','home-run-description');
  removalDetails.id='remove-run-details';
  const removalWarning=node('p','Ваш прогресс будет удалён');
  removalWarning.id='remove-run-warning';
  const removalActions=node('div','','home-confirm-actions');
  const keepRun=button('Отмена','cancel-remove','home-primary');
  const confirmRemoval=button('Удалить','confirm-remove','home-danger');
  removalActions.append(keepRun,confirmRemoval);
  removal.append(removalTitle,removalDetails,removalWarning,removalActions);
  let removalTarget;
  function closeRemoval(){
   removal.close();
   removalTarget.control.focus({preventScroll:true});
  }
  keepRun.addEventListener('click',closeRemoval);
  removal.addEventListener('cancel',event=>{event.preventDefault();closeRemoval();});
  removal.addEventListener('keydown',event=>{
   // Keep both choices reachable with Safari's default keyboard navigation settings.
   if(event.key!=='Tab')return;
   event.preventDefault();
   (document.activeElement===keepRun?confirmRemoval:keepRun).focus();
  });
  confirmRemoval.addEventListener('click',()=>{
   const {run}=removalTarget;
   closeRemoval();
   void perform(async()=>{
    const body={action:'delete',gameId:run.gameId,selectionVersion:index.selectionVersion};
    const {status,data}=await api.request('/api/v1/games',{method:'POST',body,maxBytes:ENVELOPE_BYTES});
    if(status!==200||!exactKeys(data,['deletedGameId','index'])||data.deletedGameId!==run.gameId){
     throw new ProtocolError('Unexpected run deletion');
    }
    const updated=readRunIndex(data.index);
    if(updated.selectionVersion!==index.selectionVersion+1||selectedRun(updated,run.gameId)){
     throw new ProtocolError('Invalid run list after deletion');
    }
    markProgress(updated);
    api.gameId=updated.activeGameId;
    pendingStart=null;
    render(updated,multiple,{deleted:true});
    root.querySelector('.home-primary').focus();
   },error=>{
    for(const control of root.querySelectorAll('[data-menu-action=remove-run]'))control.disabled=true;
    const message=error.status===409||error.status===404
     ?'Список прохождений изменился. Обнови его перед удалением.'
     :'Обнови список, чтобы проверить, удалилось ли прохождение.';
    offerRefresh(feedback,message,()=>{void load(undefined,'',run);});
   });
  });
  function removalButton(run){
   const {heading,details}=runCaption(run);
   const description=[heading,details].filter(Boolean).join(' · ');
   const control=button('×','remove-run','home-run-remove');
   control.setAttribute('aria-label','Удалить прохождение · '+description);
   control.addEventListener('click',()=>{
    removalTarget={run,control};
    removalDetails.textContent=description;
    removal.showModal();
    keepRun.focus();
   });
   return control;
  }
  const naming=node('dialog','','restart-confirm home-name-confirm');
  naming.setAttribute('aria-labelledby','name-run-title');
  const namingTitle=node('h2','Название прохождения');
  namingTitle.id='name-run-title';
  const nameForm=node('form','','home-name-form');
  const nameLabel=node('label','Название (необязательно)');
  const nameInput=node('input');
  nameInput.type='text';nameInput.name='title';nameInput.maxLength=80;nameInput.autocomplete='off';
  nameLabel.append(nameInput);
  const nameFeedback=node('p','','home-status');
  nameFeedback.id='name-run-status';nameFeedback.setAttribute('role','status');
  nameInput.setAttribute('aria-describedby',nameFeedback.id);
  const nameActions=node('div','','home-confirm-actions');
  const saveName=button('Сохранить','save-name','home-primary'),cancelName=button('Отмена','cancel-name');
  saveName.type='submit';nameActions.append(saveName,cancelName);
  nameForm.append(nameLabel,nameFeedback,nameActions);naming.append(namingTitle,nameForm);
  let namingTarget;
  function closeNaming(){
   naming.close();
   namingTarget.control.focus({preventScroll:true});
  }
  cancelName.addEventListener('click',closeNaming);
  naming.addEventListener('cancel',event=>{
   event.preventDefault();
   if(!running)closeNaming();
  });
  nameInput.addEventListener('input',()=>{
   if(!saveName.disabled){nameFeedback.textContent='';nameInput.removeAttribute('aria-invalid');}
  });
  nameForm.addEventListener('submit',event=>{
   event.preventDefault();
   if(saveName.disabled)return;
   const {run}=namingTarget;
   void perform(async()=>{
    const title=nameInput.value.normalize('NFC').trim();
    const body={action:'name',gameId:run.gameId,selectionVersion:index.selectionVersion,title};
    const {status,data}=await api.request('/api/v1/games',{method:'POST',body});
    if(status!==200||!exactKeys(data,['gameId','index'])||data.gameId!==run.gameId){
     throw new ProtocolError('Unexpected run title');
    }
    const updated=readRunIndex(data.index);
    if(updated.activeGameId!==index.activeGameId||updated.selectionVersion!==index.selectionVersion+1
      ||selectedRun(updated,run.gameId)?.title!==(title||null)){
     throw new ProtocolError('Invalid run list after naming');
    }
    markProgress(updated);
    naming.close();
    const named=render(updated,multiple);
    const savedControl=named.get(run.gameId);
    if(savedControl){
     savedControl.closest('.home-manage').open=true;
     savedControl.focus();
    }
   },error=>{
    if(error.code==='invalid_run_title'){
     nameInput.setAttribute('aria-invalid','true');
     nameFeedback.textContent='Введи до 80 символов в одну строку.';
     nameInput.focus();
    }else{
     saveName.disabled=true;
     const message=error.code==='game_not_completed'?"Название можно выбрать после сверки контакта в финале.":
      error.status===409||error.status===404?'Список прохождений изменился. Обнови его перед сохранением.':
      "Обнови список, чтобы проверить, сохранилось ли название.";
     offerRefresh(nameFeedback,message,()=>{naming.close();void load();});
    }
   });
  });
  const named=new Map();
  function runInfo(run,primary){
   const info=node('div','','home-run-info');
   addCaption(primary,run);
   info.append(primary);
   if(run.completed&&multiple){
    const control=button(run.title?'Изменить название':'Назвать прохождение','name-run','home-run-name');
    named.set(run.gameId,control);
    control.addEventListener('click',()=>{
     namingTarget={run,control};
     nameInput.value=run.title||'';
     nameInput.removeAttribute('aria-invalid');
     if(!saveName.disabled)nameFeedback.textContent='';
     naming.showModal();
     nameInput.focus();
    });
    info.append(control);
   }
   return info;
  }
  const dialog=node('dialog');
  dialog.className='restart-confirm';
  dialog.setAttribute('aria-labelledby','new-run-title');
  if(active.hasProgress){
   const startOver=button('Начать сначала','start-over');
   startOver.disabled=!multiple;
   if(!multiple){const note=node('p','Новое прохождение пока недоступно.','home-availability');note.id='run-availability';startOver.setAttribute('aria-describedby',note.id);manager.append(startOver,note);}
   else manager.append(startOver);
   const heading=node('h2','Начать сначала?');heading.id='new-run-title';
   const confirm=button('Начать новое прохождение','confirm-new','home-primary'),cancel=button('Отмена','cancel-new');
   dialog.append(heading,node('p','Откроется новое прохождение. Текущее останется в списке.'),confirm,cancel);
   startOver.addEventListener('click',()=>{dialog.showModal();cancel.focus();});
   cancel.addEventListener('click',()=>dialog.close());
   confirm.addEventListener('click',()=>{
    dialog.close();
    void perform(beginFresh);
   });
  }
  const list=node('section','','home-runs');
  const currentRows=[];
  if(active.hasProgress){
   const current=node('p','','home-current');
   addCaption(current,active);
   currentRows.push(current);
   if(multiple){
    const row=node('div','','home-run-row');
    const info=runInfo(active,node('p','','home-current'));
    const label=info.querySelector('.home-current');
    label.textContent='Текущее прохождение';
    row.append(info,removalButton(active));
    manager.append(row);
   }
  }
  if(otherRuns.length){
   const rows=node('ul');
   for(const run of [...otherRuns].sort((a,b)=>a.number-b.number)){
    const select=button('','select-run');
    select.addEventListener('click',()=>void perform(()=>chooseRun(run)));
    const li=node('li','','home-run-row');
    li.append(runInfo(run,select));
    if(run.hasProgress)li.append(removalButton(run));
    rows.append(li);
   }
   list.append(node('h2','Другие прохождения'),rows);
  }
  const logout=button('Выйти','logout','home-logout');
  logout.addEventListener('click',()=>void perform(async()=>{await api.logout();knownSession=false;pendingStart=null;showLogin();}));
  if(otherRuns.length)manager.append(list);
  const management=manager.childElementCount>1?[manager]:[];
  root.replaceChildren(node('h1',title),...currentRows,actions,feedback,...management,logout,dialog,removal,naming);
  if(deleted){
   const notice=node('p','Прохождение удалено.','online-notice home-removal-notice');
   notice.setAttribute('role','status');
   root.append(notice);
  }
  return named;
 }
 return {load};
}
