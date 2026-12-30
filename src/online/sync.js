import {canonical,envelope,byteLength,STATE_BYTES,HttpError,ProtocolError} from './protocol.js';
// Compare only for the leave warning. Passive reading and pause metadata still
// travel in the original save, and never turn a scroll into an unsent edit.
function editableState(state){
 const {chat,drafts={},paused,presentation,...game}=state;
 const {reading,recap,comparison,audit,...fields}=drafts;
 const withoutPosition=({position,...values}={})=>values;
 return canonical([game,chat?.draft,fields,withoutPosition(comparison),withoutPosition(audit)]);
}
// A pending snapshot and its mutation ID exist only in this open document's memory.
export class MemorySync{
 constructor({api,scope,validate,onConfirmed,onState=()=>{},onStatus=()=>{},onNotice=()=>{},uuid=()=>crypto.randomUUID(),debounce=350,retryBase=600,heartbeat=5000,random=Math.random,unloadTarget=globalThis.window}={}){
  this.unloadTarget=unloadTarget;
  Object.assign(this,{api,scope,validate,onConfirmed,onState,onStatus,onNotice,uuid,debounce,retryBase,heartbeat,random});this.phase='loading';this.base=null;this.desired=null;this.flight=null;this.job=null;this.generation=0;this.stopped=false;this.retryCount=0;this.refreshQueued=false;this.suppress=false;this.noticeKey='';this.waiters=[];
 }
 decode(r){return envelope(r.data,r.headers.get('ETag'),this.scope,this.validate);}
 initialize(base){this.base=base;this.desired={state:structuredClone(base.state),serial:base.serial,generation:++this.generation};this.status('ready');this.armHeartbeat();this.onConfirmed?.(base.state);return structuredClone(base.state);}
 status(phase){if(this.phase===phase)return;this.phase=phase;this.guardForExit();this.onStatus(phase);}
 guardForExit(state=this.desired?.state){
  if(!this.unloadTarget)return;
  const pending=this.flight?.body.state;
  const warn=!!(pending&&state&&!this.stopped&&this.phase!=='game-changed'&&this.phase!=='invalid'&&
   editableState(state)!==editableState(pending));
  if(warn===!!this.leaveWarning)return;
  if(warn){
   this.leaveWarning=event=>{event.preventDefault();event.returnValue=true;};
   this.unloadTarget.addEventListener('beforeunload',this.leaveWarning);
  }else{
   this.unloadTarget.removeEventListener('beforeunload',this.leaveWarning);
   this.leaveWarning=null;
  }
 }
 endFlight(){this.flight=null;this.guardForExit();}
 stage(state,{immediate=false}={}){
  if(this.stopped||this.suppress||this.phase==='invalid'||this.phase==='game-changed')return;
  this.guardForExit(state);
  const serial=canonical(state);if(serial===this.desired?.serial)return;
  this.desired={state:structuredClone(state),serial,generation:++this.generation};clearTimeout(this.saveTimer);
  if(this.phase==='ready'){if(immediate)queueMicrotask(()=>this.flush());else this.saveTimer=setTimeout(()=>this.flush(),this.debounce);}
 }
 flush(){if(this.stopped||this.phase!=='ready')return this.job||Promise.resolve();return this.launch(false);}
 // Start fetch before returning from the lifecycle event, rather than relying on
 // a timer or a later microtask in a document that is about to be destroyed.
 flushForExit({final=false}={}){
  clearTimeout(this.saveTimer);if(this.stopped||this.phase!=='ready')return this.job||Promise.resolve();
  // A closing document need not wait for a heartbeat GET. One final write can
  // use the already-confirmed ETag; CAS still rejects any intervening version.
  // Never do this behind an unresolved PUT, whose committed ETag is unknown.
  if(final&&this.job&&!this.flight&&this.desired?.serial!==this.base?.serial){const write=this.write();void write.catch(error=>this.failure(error));return write;}
  return this.launch(false,true);
 }
 refresh(){if(this.stopped||this.phase==='auth'||this.phase==='invalid'||this.phase==='game-changed')return this.job||Promise.resolve();if(this.job){this.refreshQueued=true;return this.job;}clearTimeout(this.saveTimer);clearTimeout(this.retryTimer);return this.launch(true);}
 launch(readFirst,writeNow=false){
  if(this.job)return this.job;
  const firstWrite=writeNow&&this.desired?.serial!==this.base?.serial?this.write():null;
  this.job=(async()=>{
   await Promise.resolve();
   try{
    if(firstWrite)await firstWrite;
    if(readFirst)await this.reconcile();
    while(!this.stopped&&this.phase!=='auth'&&this.phase!=='invalid'){
     if(this.refreshQueued){this.refreshQueued=false;await this.reconcile();continue;}
     if(!this.flight&&this.desired?.serial===this.base?.serial)break;
     await this.write();
    }
    if(!this.stopped){this.retryCount=0;this.status('ready');}
   }catch(error){this.failure(error);}finally{this.job=null;this.armHeartbeat();this.resolveWaiters();if(this.phase==='ready'&&this.base)this.onConfirmed?.(this.base.state);}
  })();return this.job;
 }
 async reconcile(){
  const response=await this.api.getSave();if(this.stopped)return;
  const remote=this.decode(response),old=this.base,f=this.flight;
  if(this.forceAdopt){this.forceAdopt=false;this.adopt(remote,true);return;}
  if(remote.serverEpoch!==old.serverEpoch){this.adopt(remote,true);return;}
  if(remote.revision<old.revision)throw new ProtocolError('Server revision moved backwards without a new epoch');
  if(remote.etag===old.etag){if(remote.serial!==old.serial)throw new ProtocolError('ETag body changed');return;}
  // The response was lost, but the exact committed body is now visible in GET.
  if(f&&remote.revision===f.base.revision+1&&remote.serial===f.serial){this.base=remote;this.endFlight();if(this.desired.generation<=f.generation)this.desired={state:structuredClone(remote.state),serial:remote.serial,generation:++this.generation};return;}
  this.adopt(remote,true);
 }
 adopt(remote,notice){
  this.base=remote;this.endFlight();this.desired={state:structuredClone(remote.state),serial:remote.serial,generation:++this.generation};
  this.suppress=true;try{this.onState(structuredClone(remote.state));}finally{this.suppress=false;}
  const key=remote.serverEpoch+':'+remote.revision;if(notice&&key!==this.noticeKey){this.noticeKey=key;this.onNotice();}
 }
 async write(){
  if(!this.flight){
   if(byteLength(this.desired.state)>STATE_BYTES)throw new ProtocolError('Oversized draft');
   let state;try{state=this.validate(structuredClone(this.desired.state));}catch{throw new ProtocolError('Invalid local game state');}
   this.flight={body:{buildId:this.scope.buildId,stateSchemaVersion:this.scope.schemaVersion,mutationId:this.uuid(),state},serial:canonical(state),generation:this.desired.generation,base:this.base};
  }
  const flight=this.flight;let response;
  try{response=await this.api.putSave(flight.body,flight.base.etag);}catch(error){if(this.stopped)return;if(error instanceof HttpError&&error.status===412){await this.reconcile();return;}throw error;}
  if(this.stopped)return;
  const ack=this.decode(response);
  if(ack.serverEpoch!==this.base.serverEpoch||ack.revision<this.base.revision){this.forceAdopt=true;this.refreshQueued=true;return;}
  if(ack.serial!==flight.serial||ack.revision<flight.base.revision+1)throw new ProtocolError('Invalid save acknowledgement');
  this.base=ack;this.endFlight();
  if(this.desired.generation<=flight.generation)this.desired={state:structuredClone(ack.state),serial:ack.serial,generation:++this.generation};
 }
 failure(error){
  if(this.stopped)return;
  if(error instanceof HttpError&&error.status===409&&error.code==='game_changed'){this.status('game-changed');return;}
  if(error instanceof HttpError&&[401,403].includes(error.status)){this.status('auth');return;}
  if(error instanceof ProtocolError||error instanceof HttpError&&[400,409,413,422,428].includes(error.status)){this.status('invalid');return;}
  this.status('disconnected');const delay=Math.max(error.retryAfter||0,Math.min(30000,this.retryBase*2**Math.min(this.retryCount++,6)))+Math.round(this.random()*200);
  clearTimeout(this.retryTimer);this.retryTimer=setTimeout(()=>this.refresh(),delay);
 }
 disconnected(){if(!this.stopped&&this.phase!=='auth'&&this.phase!=='invalid'&&this.phase!=='game-changed'){this.status('disconnected');this.refreshQueued=true;clearTimeout(this.retryTimer);this.retryTimer=setTimeout(()=>this.refresh(),this.retryBase);}}
 async authenticated(scope){if(scope.gameId!==this.scope.gameId||scope.buildId!==this.scope.buildId)return false;this.api.csrf=scope.csrfToken;this.phase='disconnected';await this.refresh();return this.phase==='ready';}
 armHeartbeat(){clearTimeout(this.heartTimer);if(!this.stopped&&this.phase==='ready'&&this.heartbeat>0)this.heartTimer=setTimeout(()=>this.refresh(),this.heartbeat);}
 async drain(){clearTimeout(this.saveTimer);await this.flush();if(this.phase!=='ready')return false;if(this.job)await this.job;return this.phase==='ready'&&this.desired.serial===this.base.serial;}
 resolveWaiters(){for(const f of this.waiters.splice(0))f();}
 dispose(options){this.stopped=true;for(const t of [this.saveTimer,this.retryTimer,this.heartTimer])clearTimeout(t);this.api.dispose?.(options);this.endFlight();this.desired=null;this.base=null;this.resolveWaiters();}
}
