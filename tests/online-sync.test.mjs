import test from 'node:test';import assert from 'node:assert/strict';
import {MemorySync} from '../src/online/sync.js';
import {QuestApi,canonical,envelope,bootstrap,ProtocolError,HttpError,STATE_BYTES,REMOTE_CONTINUED} from '../src/online/protocol.js';
const scope={gameId:'game',buildId:'build',schemaVersion:8};
const state=value=>({draft:value,accepted:[]});
const raw=(s=state(''),revision=0,serverEpoch='epoch')=>({...scope,stateSchemaVersion:8,revision,serverEpoch,state:s,savedAt:revision?'2026-11-08T10:00:00.000Z':null});
function response(s=state(''),rev=0,epoch='epoch'){const data=raw(s,rev,epoch);delete data.schemaVersion;return {data,headers:new Headers({ETag:'"'+epoch+':game:'+rev+'"'})};}
const decode=r=>envelope(r.data,r.headers.get('ETag'),scope,structuredClone);
function setup(t,unloadTarget){const calls=[];let remote=response(),fail=false;const api={async getSave(){calls.push('GET');if(fail)throw TypeError('network');return structuredClone(remote);},async putSave(body,etag){calls.push({body:structuredClone(body),etag});if(fail)throw TypeError('network');if(etag!==remote.headers.get('ETag'))throw new HttpError(412);remote=response(body.state,remote.data.revision+1,remote.data.serverEpoch);return remote;}};
 // Headers are platform objects, so keep responses rather than structuredClone-ing them.
 api.getSave=async()=>{calls.push('GET');if(fail)throw TypeError('network');return remote;};
 const states=[],notices=[],phases=[],sync=new MemorySync({api,scope,unloadTarget,validate:structuredClone,onState:s=>states.push(s),onStatus:s=>phases.push(s),onNotice:()=>notices.push(true),heartbeat:0,debounce:60000,retryBase:60000,random:()=>0});sync.initialize(decode(remote));t.after(()=>sync.dispose());
 return {api,sync,calls,states,notices,phases,setRemote:r=>remote=r,getRemote:()=>remote,fail:value=>fail=value};}
test('protocol: pinned scope, strong ETag, UTF-8 limits',()=>{
 assert.equal(bootstrap({gameId:'g',buildId:'b',playUrl:'/play/b',apiVersion:1,csrfToken:'t'}).buildId,'b');
 assert.throws(()=>bootstrap({gameId:'g',buildId:'b',playUrl:'https://foreign/b',apiVersion:1,csrfToken:'t'}),ProtocolError);
 const r=response();for(const tag of [null,'W/"weak"','unquoted'])assert.throws(()=>envelope(r.data,tag,scope,structuredClone),ProtocolError);
 assert.throws(()=>envelope({...r.data,gameId:'other'},'"x"',scope,structuredClone),ProtocolError);
 assert.throws(()=>decode(response(state('я'.repeat(STATE_BYTES/2)))),ProtocolError);
});
test('204 never parses a body; requests use same-origin/no-store and CSRF',async()=>{
 const seen=[];const api=new QuestApi({fetcher:async(url,init)=>{seen.push({url,init});return {ok:true,status:204,headers:new Headers({'X-CSRF-Token':'header'}),text(){throw Error('must not read');}};}});api.csrf='token';const r=await api.logout();assert.equal(r.data,null);assert.equal(r.headers.get('X-CSRF-Token'),'header');assert.equal(seen[0].init.headers['X-CSRF-Token'],'token');assert.equal(seen[0].init.cache,'no-store');assert.equal(seen[0].init.credentials,'same-origin');api.dispose();
});
test('normal snapshots serialize requests and retain newer draft while ACK is in flight',async t=>{
 const q=setup(t);let release;const original=q.api.putSave;q.api.putSave=async(...args)=>{await new Promise(resolve=>release=resolve);return original(...args);};q.sync.stage(state('first'));const done=q.sync.flush();await new Promise(r=>setTimeout(r,0));q.sync.stage(state('second'));release();q.api.putSave=original;await done;assert.equal(q.getRemote().data.state.draft,'second');assert.equal(q.getRemote().data.revision,2);assert.notEqual(q.calls[0].body.mutationId,q.calls[1].body.mutationId);
});
test('failed send pauses; reconnect GET precedes saving RAM draft with unchanged base',async t=>{
 const q=setup(t);q.fail(true);q.sync.stage(state('последняя буква я'));await q.sync.flush();assert.equal(q.sync.phase,'disconnected');assert.equal(q.sync.desired.state.draft,'последняя буква я');q.calls.length=0;q.fail(false);await q.sync.refresh();assert.equal(q.calls[0],'GET');assert.equal(q.getRemote().data.state.draft,'последняя буква я');assert.equal(q.sync.phase,'ready');
});
test('lost ACK after durable commit recognizes its own snapshot once without replay',async t=>{
 const q=setup(t),original=q.api.putSave;let first=true;q.api.putSave=async(...args)=>{const ack=await original(...args);if(first){first=false;throw TypeError('ACK lost');}return ack;};q.sync.stage(state('accepted'));await q.sync.flush();assert.equal(q.sync.phase,'disconnected');q.calls.length=0;await q.sync.refresh();assert.deepEqual(q.calls,['GET']);assert.equal(q.getRemote().data.revision,1);assert.equal(q.states.length,0);assert.equal(q.notices.length,0);assert.equal(q.sync.phase,'ready');
});
test('uncommitted retry keeps the exact mutation ID/body and If-Match',async t=>{
 const q=setup(t);q.fail(true);q.sync.stage(state('draft'));await q.sync.flush();const first=q.calls[0];q.fail(false);await q.sync.refresh();const second=q.calls.find((v,i)=>i>0&&typeof v==='object');assert.deepEqual(second,first);assert.equal(q.getRemote().data.revision,1);
});
test('second device wins: stale pending text is never resubmitted under its ETag',async t=>{
 const q=setup(t);q.fail(true);q.sync.stage(state('stale'));await q.sync.flush();q.setRemote(response(state('other device'),1));q.fail(false);q.calls.length=0;await q.sync.refresh();assert.deepEqual(q.calls,['GET']);assert.equal(q.states[0].draft,'other device');assert.equal(q.notices.length,1);await q.sync.refresh();assert.equal(q.notices.length,1);
});
test('412 between recovery GET and PUT reads again, adopts newer state, no stale overwrite',async t=>{
 const q=setup(t),original=q.api.putSave;let first=true;q.api.putSave=async(...args)=>{if(first){first=false;q.setRemote(response(state('new device'),1));}return original(...args);};q.sync.stage(state('old draft'));await q.sync.refresh();assert.deepEqual(q.calls.map(v=>typeof v==='string'?v:'PUT'),['GET','PUT','GET']);assert.equal(q.sync.base.state.draft,'new device');assert.equal(q.notices.length,1);
});
test('new epoch discards RAM draft even when revision is lower',async t=>{
 const q=setup(t);q.setRemote(response(state('base'),5));await q.sync.refresh();q.sync.stage(state('unconfirmed'));q.setRemote(response(state('restored'),0,'restored-epoch'));q.calls.length=0;await q.sync.refresh();assert.deepEqual(q.calls,['GET']);assert.equal(q.sync.base.serverEpoch,'restored-epoch');assert.equal(q.sync.desired.state.draft,'restored');
});
test('401 reauth preserves memory; 422 does not retry as a network error',async t=>{
 const q=setup(t),original=q.api.putSave;q.api.putSave=async()=>{throw new HttpError(401);};q.sync.stage(state('remember'));await q.sync.flush();assert.equal(q.sync.phase,'auth');assert.equal(q.sync.desired.state.draft,'remember');q.api.putSave=original;assert.equal(await q.sync.authenticated({...scope,csrfToken:'new'}),true);assert.equal(q.getRemote().data.state.draft,'remember');q.api.putSave=async()=>{throw new HttpError(422);};q.sync.stage(state('invalid'));await q.sync.flush();assert.equal(q.sync.phase,'invalid');assert.equal(q.sync.retryTimer,undefined);
});
test('old duplicate ACK triggers GET and never lowers the known revision',async t=>{
 const q=setup(t);q.setRemote(response(state('current'),5));await q.sync.refresh();q.sync.stage(state('pending'));q.api.putSave=async()=>response(state('pending'),2);q.calls.length=0;await q.sync.flush();assert.deepEqual(q.calls,['GET']);assert.equal(q.sync.base.revision,5);assert.equal(q.sync.desired.state.draft,'current');
});
test('refresh calls do not overlap; dispose drops all pending RAM state',async t=>{
 const q=setup(t);let release;let active=0,max=0;q.api.getSave=async()=>{max=Math.max(max,++active);await new Promise(resolve=>release=resolve);active--;return q.getRemote();};const first=q.sync.refresh();await new Promise(r=>setTimeout(r,0));q.sync.refresh();q.sync.refresh();release();q.api.getSave=async()=>q.getRemote();await first;assert.equal(max,1);q.sync.dispose();assert.equal(q.sync.base,null);assert.equal(q.sync.desired,null);assert.equal(q.sync.flight,null);
});
test('exit flush starts the original CAS request synchronously and does not duplicate it',async t=>{
 const q=setup(t);q.sync.stage(state('last letter'));const done=q.sync.flushForExit();assert.equal(q.calls.length,1);assert.equal(q.calls[0].body.state.draft,'last letter');assert.equal(q.calls[0].etag,'"epoch:game:0"');q.sync.flushForExit();assert.equal(q.calls.length,1);await done;assert.equal(q.getRemote().data.revision,1);
});
test('exit never sends paused/auth state or overwrites the active in-flight snapshot',async t=>{
 const q=setup(t);q.sync.stage(state('first'));let release;q.api.putSave=async()=>new Promise(resolve=>release=resolve);const done=q.sync.flush();await new Promise(r=>setTimeout(r,0));const id=q.sync.flight.body.mutationId;q.sync.stage(state('newer'));q.sync.flushForExit();assert.equal(q.sync.flight.body.mutationId,id);q.sync.disconnected();q.sync.flushForExit();q.sync.dispose({preserveKeepalive:true});release(response(state('first'),1));await done;assert.equal(q.sync.base,null);
});
test('small PUT survives lifecycle disposal, retains CSRF/If-Match, large PUT is not falsely keepalive',async()=>{
 const requests=[],resolvers=[];const api=new QuestApi({fetcher:async(path,init)=>{requests.push(init);return new Promise(resolve=>resolvers.push(resolve));}});api.csrf='csrf';const small=api.putSave({mutationId:'one',state:{draft:'А'}},'"rev"');assert.equal(requests[0].keepalive,true);assert.equal(requests[0].headers['If-Match'],'"rev"');assert.equal(requests[0].headers['X-CSRF-Token'],'csrf');api.dispose({preserveKeepalive:true});assert.equal(requests[0].signal.aborted,false);resolvers[0]({ok:true,status:204,headers:new Headers()});await small;
 const large=api.putSave({state:{draft:'я'.repeat(40000)}},'"rev"');assert.equal(requests[1].keepalive,false);api.dispose({preserveKeepalive:true});assert.equal(requests[1].signal.aborted,true);resolvers[1]({ok:true,status:204,headers:new Headers()});await large;
});
test('approved remote-device notice remains exact',()=>assert.equal(REMOTE_CONTINUED,'Разведкорпус продолжил операцию с другого устройства'));
test('final close sends latest text during a heartbeat GET using only the confirmed ETag',async t=>{
 const q=setup(t);let release;q.api.getSave=async()=>{q.calls.push('GET');return new Promise(resolve=>release=()=>resolve(q.getRemote()));};const reading=q.sync.refresh();await new Promise(r=>setTimeout(r,0));q.sync.stage(state('ИСКРА'));const writing=q.sync.flushForExit({final:true});assert.equal(q.calls[1].body.state.draft,'ИСКРА');assert.equal(q.calls[1].etag,'"epoch:game:0"');q.sync.dispose({preserveKeepalive:true});release();await Promise.all([reading,writing]);assert.equal(q.getRemote().data.state.draft,'ИСКРА');
});

function pendingSave(t){
 const guards=new Set();
 const q=setup(t,{
  addEventListener(type,fn){assert.equal(type,'beforeunload');guards.add(fn);},
  removeEventListener(type,fn){assert.equal(type,'beforeunload');assert.ok(guards.delete(fn));}
 });
 const prompt=expected=>{
  assert.equal(guards.size,Number(expected));
  const e={preventDefault(){this.cancelled=true;}};
  for(const guard of guards)guard(e);
  assert.equal(!!e.cancelled,expected);
  assert.equal(!!e.returnValue,expected);
 };
 const hold=()=>{
  let ack;
  const put=q.api.putSave;
  q.api.putSave=async(...args)=>{
   q.api.putSave=put;
   const reply=await put(...args);
   return new Promise((resolve,reject)=>{ack=lost=>lost?reject(TypeError('no acknowledgement')):resolve(reply);});
  };
  return lost=>ack(lost);
 };
 return {...q,prompt,hold};
}
test('Reload guard covers only the newer edit, from the coalescing turn until the next PUT can run',async t=>{
 const q=pendingSave(t),release=q.hold();
 const first=state('first'),last=state('second');
 q.sync.stage(first);q.prompt(false);
 const done=q.sync.flushForExit();
 await Promise.resolve();
 assert.equal(q.getRemote().data.state.draft,'first');
 q.prompt(false);
 q.sync.guardForExit(last);q.prompt(true); // before commitStage and before the save debounce
 q.sync.guardForExit(first);q.prompt(false);
 q.sync.stage(last);q.prompt(true);
 q.sync.stage(state(''));q.prompt(true); // reverted to old base while 'first' is on its way
 q.sync.stage(first);q.prompt(false);
 q.sync.stage(last);q.prompt(true);
 q.sync.flushForExit();q.sync.flushForExit({final:true});
 assert.equal(q.calls.length,1);
 const second=q.hold();
 release();await new Promise(resolve=>setImmediate(resolve));
 q.prompt(false);
 assert.equal(q.calls.length,2);
 assert.equal(q.calls[1].etag,'"epoch:game:1"');
 assert.equal(q.calls[1].body.state.draft,'second');
 second();await done;
 assert.equal(await q.sync.drain(),true);
 q.prompt(false);assert.equal(q.getRemote().data.revision,2);
});
test('Undo to the old confirmed value is still an edit until the intermediate PUT is acknowledged',async t=>{
 const q=pendingSave(t),release=q.hold();
 q.sync.stage(state('intermediate'));
 const done=q.sync.flushForExit();await Promise.resolve();
 q.sync.stage(state(''));q.prompt(true);
 assert.equal(q.calls.length,1);
 release();await done;q.prompt(false);
 assert.equal(q.getRemote().data.revision,2);
 assert.equal(q.getRemote().data.state.draft,'');
});
test('Reading, pause alone and returning to the in-flight value are not new edits',async t=>{
 const q=pendingSave(t),release=q.hold();
 const value={investigation:{capture:{time:'08:01'}},drafts:{},paused:false,chat:{draft:'',scrollTop:0}};
 q.sync.stage(value);
 const done=q.sync.flushForExit();await Promise.resolve();
 value.chat.scrollTop=314;value.chat.readIds=['seen'];value.paused=true;
 value.drafts={reading:{positions:'{}'},audit:{position:'25'},comparison:{position:'40'}};
 q.sync.stage(value);q.prompt(false);
 value.investigation.capture.time='08:02';q.sync.stage(value);q.prompt(true);
 value.paused=false;q.sync.stage(value);q.prompt(true);
 value.investigation.capture.time='08:01';q.sync.stage(value);q.prompt(false);
 release();await done;q.prompt(false);
 assert.deepEqual(q.getRemote().data.state,value);
});
test('A missed ACK keeps the second edit protected until reconciliation or adoption',async t=>{
 for(const remote of [false,true]){
  const q=pendingSave(t),release=q.hold();
  q.sync.stage(state('first'));
  const done=q.sync.flushForExit();await Promise.resolve();
  q.sync.stage(state('second'));q.prompt(true);
  release(true);await done;
  assert.equal(q.sync.phase,'disconnected');q.prompt(true);
  if(remote)q.setRemote(response(state('other'),2));
  await q.sync.refresh();q.prompt(false);
  assert.equal(q.sync.base.state.draft,remote?'other':'second');
  assert.equal(q.notices.length,Number(remote));
  assert.equal(q.calls.filter(x=>x.body).length,remote?1:2);
 }
});
test('A heartbeat, a single final flush and leaving an old slot do not install a permanent guard',async t=>{
 const q=pendingSave(t);
 q.sync.stage(state('draft'));
 const reading=q.sync.refresh();q.prompt(false);
 await reading;q.prompt(false);
 const release=q.hold();
 q.sync.stage(state('one'));
 const last=q.sync.flushForExit({final:true});await Promise.resolve();
 q.prompt(false);
 q.sync.stage(state('two'));q.prompt(true);
 q.sync.dispose({preserveKeepalive:true});q.prompt(false);
 release();await last;
 assert.equal(q.calls.filter(x=>x.body).length,2);
});
test('Both entry branches stage a form edit before debounce and wire the shared reminder and unload checks',async()=>{
 const {readFile}=await import('node:fs/promises');
 const {transformMessenger}=await import('../scripts/online-transform.mjs');
 const read=name=>readFile(new URL('../src/'+name,import.meta.url),'utf8');
 const source=await read('ui/messenger.js');
 for(const unified of [true,false]){
  const view=transformMessenger(source,{unified});
  assert.ok(view.includes('installRecapDismissal(app);'));
  assert.ok(view.includes('clearTimeout(draftTimer);capture();persist(true);'));
  assert.ok(view.includes('online.stage(S,{immediate})'));
  const runtime=await read('online/'+(unified?'':'legacy-player/')+'game-runtime.js');
  const stage=runtime.slice(runtime.indexOf('function stage('),runtime.indexOf('function applyServerState('));
  assert.match(stage,/sync\.guardForExit\(state\);[\s\S]*queueMicrotask\(commitStage\)/);
  assert.match(runtime,/import \{MemorySync\} from '\.\/sync\.js'/);
 }
});
test('II · anonymous map draft survives the delayed first receipt on staying and draining', {skip:!process.env.TEST_DEMO_GAMES},async t=>{
 const {demo}=await import('./helpers/anonymous-game.mjs');
 const {fixture}=await import('../scripts/online-contract-fixtures.mjs');
 const {validateSave}=await import('../src/engine/state.js');
 const draft=fixture(demo,1),q=pendingSave(t);
 draft.chat.attachment='map';
 const original=structuredClone(draft);
 q.setRemote(response(original));q.sync.initialize(decode(q.getRemote()));
 q.sync.validate=s=>validateSave(JSON.stringify(s),demo,{verifyFinalLetter:false});
 const release=q.hold();
 draft.investigation.capture.time='08:01';
 q.sync.stage(draft,{immediate:true});
 await new Promise(resolve=>setImmediate(resolve));
 q.prompt(false);
 assert.equal(q.getRemote().data.state.investigation.capture.time,'08:01');
 draft.investigation.capture.time='08:02';
 q.sync.guardForExit(draft);q.prompt(true);
 q.sync.stage(draft,{immediate:true});
 await Promise.resolve();
 assert.equal(q.calls.length,1);
 q.prompt(true);
 assert.equal(draft.investigation.capture.time,'08:02');
 const draining=q.sync.drain();
 release();assert.ok(await draining);q.prompt(false);
 assert.equal(q.calls.length,2);
 const resumed=q.sync.decode(q.getRemote()).state;
 assert.equal(resumed.investigation.capture.time,'08:02');
 assert.equal(resumed.chat.attachment,'map');
 assert.deepEqual(resumed.completed,original.completed);
});
