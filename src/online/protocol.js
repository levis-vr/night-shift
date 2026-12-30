export const DISCONNECTED='Связь с разведкорпусом прервана. Игра продолжится, когда сигнал восстановится';
export const REMOTE_CONTINUED='Разведкорпус продолжил операцию с другого устройства';
export const UNOPENED='Приглашение ещё не открыто';
export const STATE_BYTES=512*1024,ENVELOPE_BYTES=640*1024;
export const KEEPALIVE_BYTES=64*1024;
export class ProtocolError extends Error{constructor(message='Unexpected API response'){super(message);this.name='ProtocolError';}}
export class HttpError extends Error{constructor(status,retryAfter=0,code=''){super('HTTP '+status);this.name='HttpError';this.status=status;this.retryAfter=retryAfter;this.code=code;}}
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
export const exactKeys=(v,keys)=>object(v)&&Object.keys(v).sort().join('|')===[...keys].sort().join('|');
const text=(v,max=256)=>typeof v==='string'&&v.length>0&&v.length<=max&&!/[\u0000-\u001f]/u.test(v);
const check=(ok,message)=>{if(!ok)throw new ProtocolError(message);};
export const canonical=v=>JSON.stringify(sort(v));
function sort(v){return Array.isArray(v)?v.map(sort):object(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sort(v[k])])):v;}
export const byteLength=v=>new TextEncoder().encode(typeof v==='string'?v:JSON.stringify(v)).length;
export function bootstrap(data){
 check(exactKeys(data,['gameId','buildId','playUrl','apiVersion','csrfToken']),'Invalid bootstrap fields');
 check(data.apiVersion===1&&text(data.gameId,128)&&text(data.buildId,128)&&text(data.csrfToken,2048),'Invalid bootstrap');
 check(data.playUrl==='/play'||data.playUrl==='/play/'+encodeURIComponent(data.buildId),'Invalid pinned play URL');return data;
}
export function entryStatus(data){
 check(exactKeys(data,['stage','callsign'])&&['code','callsign','ready','legacy'].includes(data.stage),'Invalid entry status');
 check(data.stage==='ready'?typeof data.callsign==='string'&&normalizeRedesignCallsign(data.callsign)===data.callsign:data.callsign===null,'Invalid entry callsign');
 return data;
}
export function envelope(value,etag,scope,validate){
 check(exactKeys(value,['gameId','buildId','stateSchemaVersion','revision','serverEpoch','state','savedAt']),'Invalid save envelope');
 check(byteLength(value)<=ENVELOPE_BYTES&&byteLength(value.state)<=STATE_BYTES,'Oversized save');
 check(text(etag,1024)&&/^"[^"\r\n]+"$/u.test(etag),'A strong ETag is required');
 check(value.gameId===scope.gameId&&value.buildId===scope.buildId&&value.stateSchemaVersion===scope.schemaVersion,'Wrong save scope');
 check(Number.isSafeInteger(value.revision)&&value.revision>=0&&text(value.serverEpoch,128),'Invalid revision');
 check(value.savedAt===null||isoTime(value.savedAt),'Invalid save timestamp');
 let state;try{state=validate(value.state);}catch{throw new ProtocolError('Invalid pinned game state');}
 return {...value,state,etag,serial:canonical(state)};
}
export function isoTime(value){return typeof value==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/u.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString()===value;}
export function runIndex(data){
 check(exactKeys(data,['activeGameId','selectionVersion','games'])&&Number.isSafeInteger(data.selectionVersion)&&data.selectionVersion>=0
  &&Array.isArray(data.games),'Invalid run list');
 const ids=new Set(),numbers=new Set();
 for(const run of data.games){
  const keys=['gameId','number','started','chapter','savedAt'];
  const hasStage=object(run)&&Object.hasOwn(run,'entryStage');
  if(hasStage)keys.push('entryStage');
  check(exactKeys(run,keys)
    &&(!hasStage||['code','callsign','ready','legacy'].includes(run.entryStage))
    &&text(run.gameId,128)&&Number.isSafeInteger(run.number)&&run.number>0
    &&Number.isInteger(run.chapter)&&run.chapter>=1&&run.chapter<=8
    &&typeof run.started==='boolean'
    &&(run.savedAt===null||isoTime(run.savedAt))&&!ids.has(run.gameId)&&!numbers.has(run.number),'Invalid run summary');
  ids.add(run.gameId);numbers.add(run.number);
 }
 check(ids.has(data.activeGameId),'Invalid selected run');
 return data;
}
const FINAL_LETTER='/api/v1/content/final-letter';
const photoType=/^image\/(?:png|jpeg|webp)$/u;
const photoPath=/^\/api\/v1\/content\/photos\/[a-z0-9][a-z0-9-]{0,63}$/u;
async function readChunks(response,maxBytes){
 if(Number(response.headers.get('Content-Length'))>maxBytes)throw new ProtocolError('Oversized response');
 if(!response.body?.getReader){
  const bytes=new Uint8Array(await response.arrayBuffer());
  check(bytes.byteLength<=maxBytes,'Oversized response');
  return [bytes];
 }
 const reader=response.body.getReader(),chunks=[];
 let size=0;
 for(;;){
  const {done,value}=await reader.read();
  if(done)return chunks;
  size+=value.byteLength;
  if(size>maxBytes){await reader.cancel();throw new ProtocolError('Oversized response');}
  chunks.push(value);
 }
}
export class QuestApi{
 constructor({fetcher=globalThis.fetch.bind(globalThis),timeout=8000}={}){this.fetcher=fetcher;this.timeout=timeout;this.csrf='';this.gameId='';this.controllers=new Map();}
 async request(path,{method='GET',body,etag,csrf=this.csrf,maxBytes=ENVELOPE_BYTES,keepalive=false,signal}={}){
  const gift='/api/v1/content/keepsake';
  const photoRequest=photoPath.test(path)||/^\/api\/v1\/content\/keepsake\/\d{4}-(small|large)$/u.test(path);
  const contentRequest=path===FINAL_LETTER||photoRequest||path===gift||path===gift+'/status';
  if(contentRequest)check(method==='GET'&&this.gameId,'Scoped content request required');
  else if(!/^\/api\/v1\/(?:bootstrap|save|session|entry(?:\/(?:code|callsign))?|games)$/u.test(path))throw new ProtocolError('Unexpected API path');
  const entryRequest=path==='/api/v1/entry'||path.startsWith('/api/v1/entry/');
  const runsRequest=path==='/api/v1/games';
  const serialized=body===undefined?undefined:JSON.stringify(body);
  // Fetch limits all outstanding keepalive bodies in this document to 64 KiB.
  // Saves are serialized; oversized snapshots use ordinary online fetch instead.
  keepalive=keepalive&&serialized!==undefined&&byteLength(serialized)<=KEEPALIVE_BYTES;
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),this.timeout);this.controllers.set(controller,{keepalive,timer});
  const abort=()=>controller.abort();
  signal?.addEventListener('abort',abort,{once:true});
  if(signal?.aborted)abort();
  try{
   const headers={Accept:photoRequest?'image/png,image/jpeg,image/webp':'application/json'};if(body!==undefined)headers['Content-Type']='application/json';if(etag)headers['If-Match']=etag;if(method!=='GET'&&(method!=='POST'||entryRequest||runsRequest)&&csrf)headers['X-CSRF-Token']=csrf;
   if(this.gameId&&(entryRequest||contentRequest||path==='/api/v1/save'))headers['X-Quest-Game-Id']=this.gameId;
   const res=await this.fetcher(path,{method,headers,body:serialized,credentials:'same-origin',cache:'no-store',redirect:'error',signal:controller.signal,keepalive});
   if(!res.ok){
    let code='';
    if(entryRequest||runsRequest||contentRequest||path==='/api/v1/save'){try{const raw=await res.text();if(raw.length<=1024){const error=JSON.parse(raw);if(exactKeys(error,['error'])&&/^[a-z_]{1,64}$/.test(error.error))code=error.error;}}catch{}}
    throw new HttpError(res.status,Math.min(entryRequest?600000:60000,Math.max(0,Number(res.headers.get('Retry-After'))*1000||0)),code);
   }
   if(res.status===204)return {status:204,data:null,headers:res.headers};
   const contentType=(res.headers.get('Content-Type')||'').toLowerCase();
   if(photoRequest){
    check(photoType.test(contentType),'Photo response required');
    return {status:res.status,data:new Blob(await readChunks(res,maxBytes),{type:contentType}),headers:res.headers};
   }
   check(contentType.startsWith('application/json'),'JSON response required');
   const chunks=await readChunks(res,maxBytes),decoder=new TextDecoder('utf-8',{fatal:true});
   let data;
   try{data=JSON.parse(chunks.map(bytes=>decoder.decode(bytes,{stream:true})).join('')+decoder.decode());}
   catch{throw new ProtocolError('Invalid JSON response');}
   return {status:res.status,data,headers:res.headers};
  }finally{signal?.removeEventListener('abort',abort);clearTimeout(timer);this.controllers.delete(controller);}
 }
 async bootstrap(){const r=await this.request('/api/v1/bootstrap',{maxBytes:8192});const b=bootstrap(r.data);this.csrf=b.csrfToken;return b;}
 async login(inviteId,accessSecret){await this.request('/api/v1/session',{method:'POST',body:{inviteId,accessSecret},maxBytes:8192});return this.bootstrap();}
 async loginPassword(password,{onAccepted}={}){
  await this.request('/api/v1/session',{method:'POST',body:{password},maxBytes:8192});
  onAccepted?.();
  return this.bootstrap();
 }
 async getRuns(){return runIndex((await this.request('/api/v1/games',{maxBytes:ENVELOPE_BYTES})).data);}
 async changeRun(body){
  const {data}=await this.request('/api/v1/games',{method:'POST',body,maxBytes:8192});
  check(exactKeys(data,['gameId','activeGameId','selectionVersion'])&&text(data.gameId,128)&&text(data.activeGameId,128)
   &&Number.isSafeInteger(data.selectionVersion)&&data.selectionVersion>=0,'Invalid run selection');
  return data;
 }
 startRun(mutationId,selectionVersion){return this.changeRun({action:'start',mutationId,selectionVersion});}
 selectRun(gameId,selectionVersion){return this.changeRun({action:'select',gameId,selectionVersion});}
 async getEntry(){return entryStatus((await this.request('/api/v1/entry',{maxBytes:1024})).data);}
 async submitEntry(stage,value){
  check(stage==='code'||stage==='callsign','Invalid entry request');
  return entryStatus((await this.request('/api/v1/entry/'+stage,{method:'POST',body:{[stage]:value},maxBytes:1024})).data);
 }
 async getFinalLetter(signal,availability){
  const {status,data,headers}=await this.request(FINAL_LETTER,{maxBytes:64*1024,signal});
  check(status===200&&exactKeys(data,['epilogueB64'])&&typeof data.epilogueB64==='string'
   &&/^[A-Za-z0-9+/]+={0,2}$/u.test(data.epilogueB64),'Invalid signed letter');
  availability?.(headers.get('X-Quest-Keepsake')==='1',headers.get('X-Quest-Video'));
  return data.epilogueB64;
 }
 async getPrivatePhoto(id,signal){
  const path='/api/v1/content/photos/'+id;
  check(photoPath.test(path),'Invalid private photo ID');
  const {status,data}=await this.request(path,{maxBytes:15*1024*1024,signal});
  check(status===200&&data.size>0,'Missing private photo');
  return data;
 }
 getSave(){return this.request('/api/v1/save');}
 putSave(body,etag){return this.request('/api/v1/save',{method:'PUT',body,etag,keepalive:true});}
 logout(){return this.request('/api/v1/session',{method:'DELETE'});}
 dispose({preserveKeepalive=false}={}){for(const [c,request] of this.controllers){clearTimeout(request.timer);if(!preserveKeepalive||!request.keepalive)c.abort();}this.controllers.clear();}
}
import {normalizeRedesignCallsign} from '../content/redesign-callsign.js';

