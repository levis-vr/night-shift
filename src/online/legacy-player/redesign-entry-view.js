import {NS} from '../content/night-shift-writing.js';
import {CL} from '../content/new-player-clarity-writing.js';
import {RD} from '../content/redesign-writing.js';
import {callsignIssue,normalizeRedesignCallsign} from '../content/redesign-callsign.js';
import {DISCONNECTED,entryStatus,ProtocolError} from './protocol.js';

export async function getPaperEntry(api){
 const {data,headers}=await api.request('/api/v1/entry',{maxBytes:1024});
 const entry=entryStatus(data);
 return entry.stage==='code'&&headers.get('X-Quest-Paper-Guide')==='candles-v1'?{...entry,paperGuide:'candles-v1'}:entry;
}

function withText(tag,id,text=RD(id)){
 const node=document.createElement(tag);
 node.dataset.textId=id;
 node.textContent=text;
 return node;
}
function paperAvailability(){
 const noPaper=document.createElement('details');
 noPaper.className='archive-entry-help';
 noPaper.append(withText('summary','RD.CODE.NO_PAPER.OPEN'),withText('p','RD.CODE.NO_PAPER'));
 return noPaper;
}

export function runEntryGate({api,initial,mount,refreshAccess,schedule,onRemote,onMenu}){
 return new Promise((resolve,reject)=>{
  let stage=initial.stage,stopTimer,life;
  function stop(){clearTimeout(stopTimer);life?.abort();}
  function finish(entry){stop();resolve(entry);}
  function enter(entry){
   stop();
   stage=entry.stage;
   if(stage==='ready'||stage==='legacy'){finish(entry);return;}
   const isCode=stage==='code',prefix=isCode?'RD.CODE.':'RD.NAME.';
   const form=document.createElement('form');
   form.className='archive-entry';
   form.dataset.entryStage=stage;
   form.noValidate=true;
   const title=withText('h1',prefix+'TITLE');
   const guide=isCode?(entry.paperGuide==='candles-v1'?withText('p','CL.ENTRY.PAPER',CL('CL.ENTRY.PAPER')):withText('p',prefix+'GUIDE')):
    withText('p','NS.ENTRY.NAME',NS('NS.ENTRY.NAME'));
   const feedback=document.createElement('p');
   feedback.id='entry-feedback';feedback.setAttribute('role','status');
   const fieldset=document.createElement('fieldset'),label=document.createElement('label'),input=document.createElement('input');
   input.type='text';input.name=stage;input.autocomplete='off';input.spellcheck=false;
   input.setAttribute('autocapitalize','off');input.setAttribute('autocorrect','off');
   input.setAttribute('aria-describedby','entry-feedback');
   if(isCode)input.inputMode='numeric';
   label.append(withText('span',prefix+'LABEL'),input);
   const submit=withText('button',prefix+'SUBMIT');
   submit.type='submit';
   fieldset.append(label,feedback,submit);
   const exitFeedback=document.createElement('p');exitFeedback.id='entry-exit-feedback';exitFeedback.setAttribute('role','status');
   if(isCode)fieldset.append(paperAvailability());
   const leave=document.createElement('button');
   leave.type='button';leave.textContent='Сохранить и выйти';leave.className='entry-exit';leave.dataset.entryExit='open';
   leave.addEventListener('click',()=>void askToLeave());
   const leaveActions=document.createElement('div');leaveActions.className='menu-exit-actions';leaveActions.hidden=true;
   const leaveConfirmed=document.createElement('button'),cancelLeave=document.createElement('button');
   leaveConfirmed.type=cancelLeave.type='button';leaveConfirmed.textContent='Выйти в меню';cancelLeave.textContent='Остаться';
   leaveActions.append(leaveConfirmed,cancelLeave);
   form.append(title,guide,fieldset,leave,exitFeedback,leaveActions);
   mount(form);input.focus();
   life=new AbortController();
   let busy=false,waitUntil=0;
   function show(id,value=RD(id)){
    const notice=id.startsWith('RD.MENU.');
    feedback.textContent=notice?'':value;exitFeedback.textContent=notice?value:'';
    if(notice){exitFeedback.dataset.textId=id;delete feedback.dataset.textId;}
    else{feedback.dataset.textId=id;delete exitFeedback.dataset.textId;}
    if(/(?:EMPTY|FORMAT|WRONG|INVALID)$/u.test(id))input.setAttribute('aria-invalid','true');
    else input.removeAttribute('aria-invalid');
   }
   input.addEventListener('input',()=>{
    if(input.hasAttribute('aria-invalid'))show(prefix+'EDIT','');
   });
   async function returnToMenu(){
    if(busy)return;
    busy=true;fieldset.disabled=true;leave.disabled=true;leaveActions.hidden=true;
    show('RD.MENU.SAVE_EXIT','Проверяем этап входа…');
    try{await api.getEntry();stop();onMenu();}
    catch(error){
     if(error.status===401||error.code==='game_changed'){stop();reject(error);return;}
     show('RD.MENU.RETURN_FAILED',"Не удалось вернуться в меню. Проверь соединение и попробуй ещё раз.");
     leave.disabled=false;unlock();
    }
   }
   async function askToLeave(){
    if(busy)return;
    if(input.value.trim()){
     show('RD.MENU.UNCONFIRMED',isCode?"Код ещё не принят. Если выйдешь в меню, его придётся ввести заново.":
      "Код уже принят. Если выйдешь в меню, позывной придётся ввести заново.");
     leaveActions.hidden=false;cancelLeave.focus();
    }else await returnToMenu();
   }
   leaveConfirmed.addEventListener('click',()=>void returnToMenu());
   cancelLeave.addEventListener('click',()=>{leaveActions.hidden=true;exitFeedback.textContent='';input.focus();});
   function waitForAttempt(){
    const seconds=Math.ceil((waitUntil-Date.now())/1000);
    submit.disabled=seconds>0;
    if(seconds<=0){feedback.textContent='';delete feedback.dataset.textId;return;}
    show('RD.ENTRY.WAIT',RD('RD.ENTRY.WAIT').replace('{seconds}',String(seconds)));
    stopTimer=setTimeout(waitForAttempt,Math.min(1000,waitUntil-Date.now()));
   }
   async function restore(value,cause){
    const recheck=cause.status===403;
    const conflict=cause.status===409;
    let attempt=0;
    if(cause.offline)show('U2.ACCESS.NETWORK',DISCONNECTED);
    else show(recheck?'RD.ENTRY.RECHECK':'RD.ENTRY.RESTORE');
    while(form.isConnected){
     try{
      if(recheck)await refreshAccess();
      const next=await getPaperEntry(api);
      if(next.stage!==stage){
       // A lost successful reply is compatible with this tab's own submission.
       // Only an incompatible outcome or an explicit conflict proves another action.
       if(cause.offline||cause.code==='entry_advanced'||(next.stage==='ready'&&(isCode||next.callsign!==value)))onRemote();
       enter(next);return;
      }
      if(Date.now()<waitUntil)waitForAttempt();
      else show('RD.ENTRY.SERVICE',conflict||cause.status===503?RD('RD.ENTRY.SERVICE'):'');
      return;
     }catch(error){
      if(error.status===401||error.code==='game_changed'||error instanceof ProtocolError)throw error;
      show('U2.ACCESS.NETWORK',DISCONNECTED);
      await schedule(Math.min(30000,600*2**Math.min(attempt++,5)));
     }
    }
   }
   function unlock(){if(form.isConnected){busy=false;fieldset.disabled=false;fieldset.inert=false;leave.disabled=false;input.focus();}}
   async function watchDisconnect(){
    if(busy)return;
    busy=true;fieldset.disabled=true;fieldset.inert=true;leave.disabled=true;clearTimeout(stopTimer);
    try{await restore(null,{offline:true});}
    catch(error){stop();reject(error);}
    finally{unlock();}
   }
   window.addEventListener('offline',watchDisconnect,{signal:life.signal});
   form.addEventListener('submit',async event=>{
    event.preventDefault();
    if(busy||Date.now()<waitUntil)return;
    const value=isCode?input.value:normalizeRedesignCallsign(input.value);
    if(!input.value.trim()){show(prefix+'EMPTY');input.focus();return;}
    if(isCode?!/^[0-9]{5}$/.test(value):!value){if(isCode)show('RD.CODE.FORMAT');else show('RD.NAME.INVALID',callsignIssue(input.value));input.focus();return;}
    busy=true;fieldset.disabled=true;leave.disabled=true;leaveActions.hidden=true;show(prefix+'PENDING');
    try{
     const next=await api.submitEntry(stage,value);
     if(next.stage===stage)throw new ProtocolError('Entry result did not advance');
     if(next.stage==='ready'&&(isCode||next.callsign!==value))onRemote();
     enter(next);
    }catch(error){
     try{
      if(error.status===401||error.code==='game_changed'||error instanceof ProtocolError)throw error;
      if(error.code==='incorrect_code'&&isCode)show('RD.CODE.WRONG',entry.paperGuide==='candles-v1'?RD('RD.CODE.WRONG'):
       "Код не подошёл. Проверь решение на бумажном листе и попробуй ещё раз.");
      else if(error.code==='invalid_code_format'&&isCode)show('RD.CODE.FORMAT');
      else if(error.code==='invalid_callsign'&&!isCode)show('RD.NAME.INVALID');
      else if(error.status===429){
       if(error.retryAfter){waitUntil=Date.now()+error.retryAfter;waitForAttempt();}
       else show('RD.ENTRY.WAIT_UNKNOWN');
      }else if(error.status===403||error.status===409||!error.status)await restore(value,error);
      else show('RD.ENTRY.SERVICE');
     }catch(failure){stop();reject(failure);}
    }finally{unlock();}
   });
   if(!navigator.onLine)void watchDisconnect();
  }
  enter(initial);
 });
}
