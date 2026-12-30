import {paintGame} from './watch-art.js';
import {HolidayLights,renderGarland,readLampPreference} from '../ui/holiday-lights.js';
import {NY} from '../content/holiday-writing.js';
import {QuestApi,DISCONNECTED,REMOTE_CONTINUED,ProtocolError,canonical,envelope} from './protocol.js';
import {MemorySync} from './sync.js';
import {privateFinale} from './private-finale.js';
import {createPasswordForm} from './password-form.js';
import {beginArchiveReveal,consumeManualEntry} from './reveal.js';
import {U2} from '../content/password-entry-writing.js';
import {RD} from '../content/redesign-writing.js';
import {PAPER_CALLSIGN} from '../content/redesign-callsign.js';
import {getPaperEntry,runEntryGate} from './redesign-entry-view.js';
function connectionView(app,data){
 const layer=document.createElement('section');layer.id='online-layer';layer.className='online-layer password-layer';layer.setAttribute('aria-live','polite');
 const pane=document.createElement('div');pane.className='online-pane';layer.append(pane);document.body.append(layer);
 const notice=document.createElement('div');notice.id='online-notice';notice.className='online-notice';notice.setAttribute('role','status');notice.hidden=true;document.body.append(notice);
 let mode='',noticeTimer,pendingNotice=false,activeForm;const frozen=new Map();
 let paperRail,lights;
 function lightEntry(){
  if(!data.archiveTheme||!data.holiday?.enabled||paperRail)return;
  const labels={off:NY('NY.LIGHTS.BULB.OFF'),on:NY('NY.LIGHTS.BULB.ON')},lit=readLampPreference(true);
  paperRail=document.createElement('div');paperRail.className='holiday-rail';
  paperRail.innerHTML=renderGarland(lit,labels,{individualOnly:true});
  layer.prepend(paperRail);lights=new HolidayLights({lit,labels});
  lights.mount(paperRail.firstElementChild);
 }
 function clearEntry(){
  lights?.viewport?.disconnect();lights=null;paperRail?.remove();paperRail=null;
 }
 function freeze(){app.inert=true;for(const el of app.querySelectorAll('input,textarea,select,button')){if(!frozen.has(el))frozen.set(el,el.disabled);el.disabled=true;}}
 function show(next,login,{expired=false}={}){
  clearEntry();pane.classList.remove('menu-exit-pane');
  if(next==='ready'){app.inert=false;app.style.visibility='';for(const [el,disabled]of frozen)el.disabled=disabled;frozen.clear();activeForm?.dispose();activeForm=null;layer.hidden=true;mode=next;if(pendingNotice){pendingNotice=false;notice.textContent=REMOTE_CONTINUED;notice.hidden=false;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>notice.hidden=true,6500);}return;}
  freeze();app.style.visibility=next==='auth'||next==='loading'?'hidden':'';
  if(mode===next&&!layer.hidden)return;mode=next;layer.hidden=false;activeForm?.dispose();activeForm=null;pane.replaceChildren();notice.hidden=true;layer.classList.toggle('password-layer',next==='auth'||next==='loading');
  if(next==='auth'){activeForm=createPasswordForm({id:'server-login',onSubmit:login});pane.append(activeForm.form);if(expired){const label=document.createElement('p');label.dataset.textId='RD.ENTRY.SESSION';label.textContent=RD('RD.ENTRY.SESSION');pane.prepend(label);}return;}
  const p=document.createElement('p');p.id='connection-message';p.textContent=next==='loading'?U2('U2.ACCESS.PENDING'):next==='invalid'?U2('U2.ACCESS.CONFLICT'):DISCONNECTED;pane.append(p);
 }
 function showMenuExit({message,actions=[],draft=''}){
  clearEntry();freeze();app.style.visibility='';mode='menu-exit';layer.hidden=false;notice.hidden=true;
  layer.classList.remove('password-layer');pane.classList.add('menu-exit-pane');
  const heading=document.createElement('h1');heading.textContent='Сохранить и выйти';
  const status=document.createElement('p');status.id='menu-exit-status';status.setAttribute('role','status');status.textContent=message;
  pane.replaceChildren(heading,status);
  if(draft){
   const label=document.createElement('label');label.textContent='Твой текст из этой вкладки';
   const field=document.createElement('textarea');field.readOnly=true;field.value=draft;field.rows=3;
   label.append(field);pane.append(label);
  }
  if(actions.length){
   const controls=document.createElement('div');controls.className='menu-exit-actions';
   for(const [text,action,handler] of actions){
    const button=document.createElement('button');button.type='button';button.textContent=text;button.dataset.exitAction=action;
    button.addEventListener('click',handler);controls.append(button);
   }
   pane.append(controls);controls.firstElementChild.focus();
  }
 }
 return {show,showMenuExit,
  openAfterPassword(reduced){activeForm?.clear();return beginArchiveReveal({cover:[layer],reduced});},
  entryDraft:()=>pane.querySelector('.archive-entry input[name=callsign]')?.value||'',
  mountEntry(form){mode='entry';layer.hidden=false;layer.classList.add('password-layer');pane.replaceChildren(form);lightEntry();},
  remote(){pendingNotice=true;if(mode==='ready')show('ready');},contains:target=>layer.contains(target),hideOnLeave(){app.style.visibility='hidden';},clear(){app.replaceChildren();notice.hidden=true;}};
}
export function createGameRuntime({data,validate}){
 const redesign=data.entryCapability===PAPER_CALLSIGN;
 const app=document.getElementById('app'),api=new QuestApi(),view=connectionView(app,data);let sync,callbacks=null,bootLogin,staging=false,stagedState,stagedImmediate=false,previousCompleted=0,previousStarted=false,stopped=false,bootWake;
 const art=paintGame(()=>api.gameId);
 const finale=privateFinale({api,data,sync:()=>sync,onUpdate:()=>callbacks?.finale?.()});
 const scheduleBoot=delay=>new Promise(resolve=>{const id=setTimeout(()=>{bootWake=null;resolve();},delay);bootWake=()=>{clearTimeout(id);bootWake=null;resolve();};});
 consumeManualEntry();
 let opening,uiReady=false,currentPhase='loading',menuExit=null,manualPending=false;
 function cancelOpening(){opening?.close();opening=null;}
 async function finishOpening(){
  const sequence=opening;
  if(!sequence)return;
  await sequence.finish();
  if(opening===sequence)cancelOpening();
 }
 async function finishReady(){
  if(!uiReady||currentPhase!=='ready'||menuExit||stopped)return;
  if(opening)await finishOpening();
  if(opening||currentPhase!=='ready'||menuExit||stopped)return;
  const manual=manualPending;manualPending=false;
  view.show('ready');callbacks?.resume?.({manualAuth:manual});finale.resume();
 }
 function status(phase,{expired=false}={}){
  currentPhase=phase;
  if(['auth','invalid','game-changed'].includes(phase))finale.clear();
  if(phase!=='ready')finale.hide();
  if(menuExit)return;
  if(phase!=='ready')cancelOpening();
  if(phase==='game-changed'){callbacks?.pause?.();showGameChanged(visibleDraft()||view.entryDraft());return;}
  if(phase!=='ready'){view.show(phase,login,{expired});if(phase==='disconnected'||phase==='auth'||phase==='invalid')callbacks?.pause?.();}
  else void finishReady();
 }
 async function loginWithOpening(password){
  try{
   return await api.loginPassword(password,{onAccepted(){
    opening=view.openAfterPassword(!!sync?.base?.state?.settings?.reducedMotion);
   }});
  }catch(error){cancelOpening();throw error;}
 }
 async function login(password){
  const b=await loginWithOpening(password);manualPending=!redesign;
  if(sync){
   if(b.gameId!==sync.scope.gameId||b.buildId!==sync.scope.buildId){cancelOpening();finale.clear();sync.dispose();view.clear();location.replace(b.playUrl);return;}
   view.show('loading',login);
   if(!await sync.authenticated(b))status(sync.phase);
  }else if(bootLogin){view.show('loading',login);bootLogin(b);bootLogin=null;}
 }
 // The actual boot operation stays explicit so GET/save headers remain available.
 async function start(){
  status('loading');let attempt=0;
  while(!stopped){try{
   let b;try{b=await api.bootstrap();}catch(error){if(error.status!==401)throw error;status('auth');b=await new Promise(resolve=>bootLogin=resolve);}
   if(api.gameId&&api.gameId!==b.gameId){status('game-changed');await new Promise(()=>{});}
   if(b.buildId!==data.buildId){cancelOpening();view.clear();location.replace(b.playUrl);await new Promise(()=>{});}
   api.gameId=b.gameId;
   let entry;
   if(redesign){
    if(b.playUrl!=='/play')throw new ProtocolError('Canonical entry URL required');
    entry=await getPaperEntry(api);
    if(entry.stage==='code'||entry.stage==='callsign'||entry.reviewEtag){
     if(opening)await finishOpening();
     entry=await runEntryGate({api,initial:entry,mount:view.mountEntry,schedule:scheduleBoot,onRemote:view.remote,onMenu:goToMenu,async refreshAccess(){
      const latest=await api.bootstrap();
      if(latest.gameId!==b.gameId||latest.buildId!==b.buildId)throw new ProtocolError('Entry scope changed');
     }});
    }
   }
   const scope={gameId:b.gameId,buildId:b.buildId,schemaVersion:data.schemaVersion};const response=await api.getSave(),saved=envelope(response.data,response.headers.get('ETag'),scope,validate);
   if(redesign&&(entry.stage!=='ready'||saved.state.callsign!==entry.callsign))throw new ProtocolError('Entry status and saved callsign disagree');
   sync=new MemorySync({api,scope,validate,onConfirmed(state){art.confirmed(state);callbacks?.cargoConfirmed?.(state);},onState:applyServerState,onStatus:status,onNotice:()=>{if(!menuExit)view.remote();}});sync.initialize(saved);previousCompleted=saved.state.completed.length;previousStarted=saved.state.started;
   return {state:structuredClone(saved.state),savedAt:saved.savedAt};
  }catch(error){if(error.code==='game_changed'){status('game-changed');await new Promise(()=>{});}if(error instanceof ProtocolError){status('invalid');await new Promise(()=>{});}if(error.status===401){status('auth',{expired:redesign});await new Promise(resolve=>bootLogin=resolve);}else{status('disconnected');await scheduleBoot(Math.min(30000,600*2**Math.min(attempt++,5)));}}}
 }
 function commitStage(){
  if(!staging)return;staging=false;if(!sync||stopped||sync.suppress)return;
  const value=stagedState,immediate=stagedImmediate||value.completed.length>previousCompleted||value.started&&!previousStarted;stagedImmediate=false;previousCompleted=value.completed.length;previousStarted=value.started;sync.stage(value,{immediate});
 }
 function stage(state,{immediate=false}={}){
  if(!sync||stopped||sync.suppress)return;
  // Reload can start before this turn's coalesced save reaches MemorySync.stage.
  sync.guardForExit(state);
  stagedState=state;stagedImmediate=stagedImmediate||immediate;if(staging)return;staging=true;queueMicrotask(commitStage);
 }
 function applyServerState(state){
  if(menuExit?.dirty&&canonical(state)!==menuExit.serial){menuExit.remote=state;return;}
  callbacks?.apply?.(state);
 }
 function goToMenu(){
  cancelOpening();stopped=true;
  finale.clear();
  sync?.dispose();
  location.replace('/');
 }
 function visibleDraft(){
  const fields=app.querySelectorAll('input[type=text]:not([readonly]),input[type=number]:not([readonly]),textarea:not([readonly])');
  return [...fields].filter(field=>field.value.trim()).map(field=>field.value).join('\n');
 }
 function showGameChanged(draft){
  view.showMenuExit({message:draft?"Сейчас открыто другое прохождение. Если хочешь сохранить свой текст, скопируй его перед выходом в меню.":
   "Сейчас открыто другое прохождение. Выбери нужное в главном меню.",draft,
   actions:[['В главное меню','game-changed',goToMenu]]});
 }
 function stayInGame(){
  const exit=menuExit;menuExit=null;
  if(exit.remote){callbacks?.apply?.(exit.remote);view.remote();}
  status(sync.phase);
  if(sync.phase==='ready')exit.focus?.focus({preventScroll:true});
 }
 function askToRetryExit(exit){
  if(sync.phase==='game-changed'){showGameChanged(exit.draft);return;}
  if(exit.remote){
   const message="У этого прохождения есть более новое сохранение. Можно открыть его сейчас или вернуться в меню."+(exit.draft?' Если нужен текст из этой вкладки, скопируй его сейчас.':'');
   view.showMenuExit({message,draft:exit.draft,actions:[
    ["Открыть новое сохранение",'use-server',stayInGame],
    ["Вернуться в меню",'exit-server',goToMenu],
   ]});
   return;
  }
  const message=sync.phase==='auth'?"Войди ещё раз, чтобы закончить сохранение.":
   sync.phase==='invalid'?'Сервер не подтвердил сохранение. Ввод остаётся в этой вкладке.':
   "Пока не удалось подтвердить сохранение. Попробуй ещё раз или останься в игре.";
  const retry=sync.phase==='auth'?()=>view.show('auth',reauthenticateForExit,{expired:true}):saveAndExit;
  view.showMenuExit({message,actions:[[sync.phase==='auth'?'Войти снова':'Повторить','retry',retry],['Остаться в игре','stay',stayInGame]]});
 }
 async function reauthenticateForExit(password){
  const session=await loginWithOpening(password);
  if(session.gameId!==sync.scope.gameId||session.buildId!==sync.scope.buildId){
   cancelOpening();
   showGameChanged(menuExit.draft);
   return;
  }
  await sync.authenticated(session);
  await saveAndExit();
 }
 async function saveAndExit(){
  if(!sync||stopped||menuExit?.busy)return;
  if(!menuExit){
   const focus=document.activeElement;
   callbacks?.capture?.();commitStage();
   menuExit={focus,serial:sync.desired.serial,dirty:sync.desired.serial!==sync.base.serial,
    draft:visibleDraft(),remote:null,busy:false};
   callbacks?.pause?.();
  }
  const exit=menuExit;exit.busy=true;
  view.showMenuExit({message:'Ждём подтверждения сохранения…'});
  try{
   await sync.refresh();
   const saved=await sync.drain();
   if(saved&&!exit.remote&&opening)await finishOpening();
   if(stopped)return;
   if(saved&&!exit.remote&&sync.phase==='ready')goToMenu();
   else{cancelOpening();askToRetryExit(exit);}
  }finally{exit.busy=false;}
 }
 function flushBeforeLeave(final=false){
  if(!sync||stopped||sync.phase!=='ready')return;
  callbacks?.capture?.();commitStage();void sync.flushForExit({final});
 }
 // Each item in a group must be confirmed before the next may run.
 async function confirmPlanStep(){
  if(!sync||stopped||menuExit||sync.phase!=='ready')return false;
  commitStage();
  const active=sync,expected=active.desired.serial;
  const saved=await active.drain();
  return saved&&active===sync&&!stopped&&!menuExit&&active.phase==='ready'&&active.base.serial===expected;
 }
 async function confirmPaths(){
  if(!sync||stopped||menuExit||sync.phase!=='ready')return false;
  if(sync.base?.state.branchReady===true)return true;
  commitStage();
  await sync.flush();
  return !stopped&&!menuExit&&sync.phase==='ready'&&sync.base?.state.branchReady===true;
 }
 function refresh(){if(bootWake)bootWake();if(sync)void sync.refresh();}
 for(const type of ['click','submit','input','change','keydown','wheel','drop'])document.addEventListener(type,event=>{if(app.inert&&!view.contains(event.target)){if(event.cancelable)event.preventDefault();event.stopImmediatePropagation();}}, {capture:true,passive:false});
 for(const type of ['popstate','hashchange'])window.addEventListener(type,event=>{if(app.inert)event.stopImmediatePropagation();});
 window.addEventListener('online',refresh);window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',()=>{if(document.hidden)flushBeforeLeave();else refresh();});window.addEventListener('offline',()=>sync?.disconnected());
 window.addEventListener('pagehide',()=>{cancelOpening();flushBeforeLeave(true);stopped=true;finale.clear();view.hideOnLeave();sync?.dispose({preserveKeepalive:true});api.dispose({preserveKeepalive:true});});window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
 return {boot:start,stage,finale,attach(value){callbacks=value;},async playerReady(){uiReady=true;await finishReady();},saveAndExit,confirmPaths,confirmPlanStep};
}
