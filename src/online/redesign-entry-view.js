import {NS} from '../content/night-shift-writing.js';
import {CL} from '../content/new-player-clarity-writing.js';
import {RD} from '../content/redesign-writing.js';
import {callsignIssue,normalizeRedesignCallsign} from '../content/redesign-callsign.js';
import {DISCONNECTED,entryStatus,ProtocolError} from './protocol.js';

export async function getPaperEntry(api){
 const {data,headers}=await api.request('/api/v1/entry',{maxBytes:1024});
 const entry=entryStatus(data);
 if(entry.stage==='ready'&&headers.get('X-Quest-Callsign-Review')==='1'){
  const reviewEtag=headers.get('ETag');
  if(!reviewEtag)throw new ProtocolError('Missing callsign review revision');
  return {...entry,reviewEtag};
 }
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
  let stopTimer,life;
  function stop(){clearTimeout(stopTimer);life?.abort();}
  function finish(entry){stop();resolve(entry);}
  function enter(entry){
   stop();
   const reviewing=Boolean(entry.reviewEtag);
   const stage=reviewing?'callsign':entry.stage;
   if(stage==='ready'||stage==='legacy'){finish(entry);return;}
   life=new AbortController();
   const {signal}=life;
   const isCode=stage==='code',prefix=isCode?'RD.CODE.':'RD.NAME.';
   const form=document.createElement('form');
   form.className='archive-entry';
   form.dataset.entryStage=stage;
   form.noValidate=true;form.autocomplete='off';
   if(reviewing)form.dataset.callsignReview='true';
   const live=()=>!signal.aborted&&form.isConnected;
   const title=withText('h1',prefix+'TITLE');
   const guide=isCode?(entry.paperGuide==='candles-v1'?withText('p','CL.ENTRY.PAPER',CL('CL.ENTRY.PAPER')):withText('p',prefix+'GUIDE')):
    withText('p','NS.ENTRY.NAME',NS('NS.ENTRY.NAME'));
   if(reviewing){
    title.textContent='Выбери новый позывной';
    guide.textContent='Вместо позывного сохранился код с листа. Придумай позывной от 2 до 24 символов. Весь прогресс останется на месте.';
    delete title.dataset.textId;delete guide.dataset.textId;
   }
   title.id='entry-title';guide.id='entry-guide';
   form.setAttribute('aria-labelledby',title.id);
   const feedback=document.createElement('p');
   feedback.id='entry-feedback';feedback.setAttribute('role','status');
   const fieldset=document.createElement('fieldset'),label=document.createElement('label'),input=document.createElement('input');
   input.type='text';input.name=stage;input.autocomplete='off';input.spellcheck=false;
   input.setAttribute('autocapitalize','off');input.setAttribute('autocorrect','off');
   input.id='entry-'+stage;input.value='';
   input.setAttribute('aria-describedby','entry-guide entry-feedback');
   input.inputMode=isCode?'numeric':'text';
   input.enterKeyHint=isCode?'next':'done';
   label.append(withText('span',prefix+'LABEL'),input);
   const submit=withText('button',prefix+'SUBMIT');
   submit.type='submit';
   fieldset.append(label,feedback,submit);
   if(reviewing){
    submit.textContent='Сохранить позывной и продолжить';delete submit.dataset.textId;
    const keep=document.createElement('button');
    keep.type='button';keep.textContent='Продолжить без изменений';keep.dataset.keepCallsign='true';
    keep.addEventListener('click',()=>void keepCurrent(),{signal});
    fieldset.append(keep);
   }
   const exitFeedback=document.createElement('p');exitFeedback.id='entry-exit-feedback';exitFeedback.setAttribute('role','status');
   if(isCode)fieldset.append(paperAvailability());
   const leave=document.createElement('button');
   leave.type='button';leave.textContent='Сохранить и выйти';leave.className='entry-exit';leave.dataset.entryExit='open';
   leave.addEventListener('click',()=>void askToLeave());
   const leaveActions=document.createElement('div');leaveActions.className='menu-exit-actions';leaveActions.hidden=true;
   const leaveConfirmed=document.createElement('button'),cancelLeave=document.createElement('button');
   leaveConfirmed.type=cancelLeave.type='button';leaveConfirmed.textContent='Выйти в меню';cancelLeave.textContent='Остаться';
   leaveActions.append(leaveConfirmed,cancelLeave);
   if(!isCode&&!reviewing){
    const step=document.createElement('strong');
    step.textContent='Шаг 2 из 2 · Позывной';step.id='entry-step';
    form.append(step);form.setAttribute('aria-labelledby','entry-step entry-title');
   }
   form.append(title,guide,fieldset,leave,exitFeedback,leaveActions);
   let busy=false,waitUntil=0;
   signal.addEventListener('abort',()=>{
    input.value='';fieldset.disabled=true;leave.disabled=true;leaveActions.hidden=true;
   },{once:true});
   const codeAsName=()=>show('RD.NAME.INVALID','Позывной не может состоять только из пяти цифр. Выбери другой.');
   const looksLikeCode=value=>!isCode&&/^\p{Nd}{5}$/u.test(value);
   function show(id,value=RD(id)){
    const notice=id.startsWith('RD.MENU.');
    feedback.textContent=notice?'':value;exitFeedback.textContent=notice?value:'';
    if(notice){exitFeedback.dataset.textId=id;delete feedback.dataset.textId;}
    else{feedback.dataset.textId=id;delete exitFeedback.dataset.textId;}
    if(/(?:EMPTY|FORMAT|WRONG|INVALID)$/u.test(id))input.setAttribute('aria-invalid','true');
    else input.removeAttribute('aria-invalid');
   }
   input.addEventListener('input',()=>{
    if(looksLikeCode(normalizeRedesignCallsign(input.value)))codeAsName();
    else if(input.hasAttribute('aria-invalid'))show(prefix+'EDIT','');
   },{signal});
   form.addEventListener('keydown',event=>{
    if(event.key==='Enter'&&event.repeat)event.preventDefault();
   },{signal});
   async function keepCurrent(){
    if(!live()||busy)return;
    busy=true;fieldset.disabled=true;leave.disabled=true;leaveActions.hidden=true;
    try{
     const next=await getPaperEntry(api);
     if(!live())return;
     if(next.reviewEtag===entry.reviewEtag)finish({stage:'ready',callsign:next.callsign});
     else{onRemote();enter(next);}
    }catch(error){
     if(error.status===401||error.code==='game_changed'||error instanceof ProtocolError){stop();reject(error);return;}
     show('RD.ENTRY.SERVICE');
    }finally{unlock();}
   }
   async function returnToMenu(){
    if(!live()||busy)return;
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
    if(!live()||busy)return;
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
    const conflict=cause.status===409||cause.status===412;
    let attempt=0;
    if(cause.offline)show('U2.ACCESS.NETWORK',DISCONNECTED);
    else show(recheck?'RD.ENTRY.RECHECK':'RD.ENTRY.RESTORE');
    while(live()){
     try{
      if(recheck)await refreshAccess();
      const next=await getPaperEntry(api);
      if(!live())return;
      if(next.reviewEtag&&next.reviewEtag===entry.reviewEtag){
       show('RD.ENTRY.SERVICE',cause.offline?'':RD('RD.ENTRY.SERVICE'));
       return;
      }
      if(next.stage!==stage||next.reviewEtag!==entry.reviewEtag){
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
   function unlock(){if(live()){busy=false;fieldset.disabled=false;fieldset.inert=false;leave.disabled=false;input.focus();}}
   async function watchDisconnect(){
    if(!live()||busy)return;
    busy=true;fieldset.disabled=true;fieldset.inert=true;leave.disabled=true;clearTimeout(stopTimer);
    try{await restore(null,{offline:true});}
    catch(error){stop();reject(error);}
    finally{unlock();}
   }
   window.addEventListener('offline',watchDisconnect,{signal});
   // Even a detached form must consume the native submit. Only its own live step may send.
   form.addEventListener('submit',async event=>{
    event.preventDefault();
    if(!live()||busy||Date.now()<waitUntil)return;
    const value=isCode?input.value:normalizeRedesignCallsign(input.value);
    if(looksLikeCode(value)){codeAsName();input.focus();return;}
    if(!input.value.trim()){show(prefix+'EMPTY');input.focus();return;}
    if(isCode?!/^[0-9]{5}$/.test(value):!value){if(isCode)show('RD.CODE.FORMAT');else show('RD.NAME.INVALID',callsignIssue(input.value));input.focus();return;}
    busy=true;fieldset.disabled=true;leave.disabled=true;leaveActions.hidden=true;show(prefix+'PENDING');
    try{
     const next=reviewing?
      entryStatus((await api.request('/api/v1/entry/callsign',{method:'POST',body:{callsign:value,correct:true},etag:entry.reviewEtag,maxBytes:1024})).data):
      await api.submitEntry(stage,value);
     if(!live())return;
     if(next.stage===stage)throw new ProtocolError('Entry result did not advance');
     if(next.stage==='ready'&&(isCode||next.callsign!==value)){
      onRemote();enter(await getPaperEntry(api));return;
     }
     enter(next);
    }catch(error){
     try{
      if(error.status===401||error.code==='game_changed'||error instanceof ProtocolError)throw error;
      if(error.code==='incorrect_code'&&isCode)show('RD.CODE.WRONG',entry.paperGuide==='candles-v1'?RD('RD.CODE.WRONG'):
       "Код не подошёл. Проверь решение на бумажном листе и попробуй ещё раз.");
      else if(error.code==='invalid_code_format'&&isCode)show('RD.CODE.FORMAT');
      else if(error.code==='callsign_is_code'&&!isCode)codeAsName();
      else if(error.code==='invalid_callsign'&&!isCode)show('RD.NAME.INVALID');
      else if(error.status===429){
       if(error.retryAfter){waitUntil=Date.now()+error.retryAfter;waitForAttempt();}
       else show('RD.ENTRY.WAIT_UNKNOWN');
      }else if(error.status===403||error.status===409||error.status===412||!error.status)await restore(value,error);
      else show('RD.ENTRY.SERVICE');
     }catch(failure){stop();reject(failure);}
    }finally{unlock();}
   });
   mount(form);input.focus();
   if(!navigator.onLine)void watchDisconnect();
  }
  enter(initial);
 });
}
