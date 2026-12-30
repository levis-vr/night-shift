import {ProtocolError} from './protocol.js';
export function classifyLoginFailure(error){
 const status=error?.status;
 if(status===401)return {kind:'rejected'};
 if(status===429)return {kind:'rate-limit',retryAfterMs:Number.isFinite(error.retryAfter)&&error.retryAfter>0?error.retryAfter:0};
 if(status===400||status===413)return {kind:'bad-request'};
 if(status===409)return {kind:'conflict'};
 if(status===503||status>=500)return {kind:'unavailable'};
 if(error instanceof ProtocolError||status===403)return {kind:'technical'};
 return {kind:'network'};
}
// Authentication fields never share gameplay form IDs or capture/draft handlers.
export function createPlayerLoginForm({document:doc=globalThis.document,id,labels,messages,textIds={},onSubmit,phrase=false,revealLabels,clock=()=>Date.now(),schedule=(fn,ms)=>setTimeout(fn,ms),cancel=id=>clearTimeout(id)}={}){
 const form=doc.createElement('form');form.id=id;form.className='player-login-form';form.noValidate=true;
 const lifecycle=new AbortController();let busy=false,disposed=false,retryUntil=0,timer=0,revealed=false;
 function field(name,label,tag,type,max){const wrap=doc.createElement('label'),caption=doc.createElement('span');caption.textContent=label;if(textIds[name])caption.dataset.textId=textIds[name];wrap.append(caption);const input=doc.createElement(tag);input.name=name;input.id=id+'-'+name;input.required=true;input.maxLength=max;input.autocomplete='off';input.spellcheck=false;input.setAttribute('autocapitalize','off');if(type)input.type=type;if(tag==='textarea'){input.rows=3;input.wrap='soft';input.className='login-phrase';input.setAttribute('inputmode','text');}wrap.append(input);form.append(wrap);return input;}
 const inviteId=field('inviteId',labels.inviteId,'input','text',128),accessSecret=field('accessSecret',labels.accessSecret,phrase?'textarea':'input',phrase?undefined:'password',phrase?2048:512);
 let reveal;
 const resize=()=>{if(!phrase)return;accessSecret.style.height='auto';accessSecret.style.height=Math.max(96,Math.min(208,accessSecret.scrollHeight))+'px';};
 if(phrase){accessSecret.addEventListener('input',resize,{signal:lifecycle.signal});}
 if(revealLabels){revealed=phrase&&!doc.defaultView.CSS.supports('-webkit-text-security','disc');reveal=doc.createElement('button');reveal.type='button';reveal.className='login-reveal';reveal.setAttribute('aria-controls',accessSecret.id);form.append(reveal);const update=()=>{if(phrase)accessSecret.dataset.masked=String(!revealed);else accessSecret.type=revealed?'text':'password';reveal.textContent=revealed?revealLabels.hide:revealLabels.show;reveal.setAttribute('aria-pressed',String(revealed));const textId=revealed?revealLabels.hideId:revealLabels.showId;if(textId)reveal.dataset.textId=textId;};update();reveal.addEventListener('click',()=>{revealed=!revealed;update();resize();},{signal:lifecycle.signal});}
 if(labels.format){const hint=doc.createElement('p');hint.className='login-format';hint.id=id+'-format';hint.textContent=labels.format;if(textIds.format)hint.dataset.textId=textIds.format;accessSecret.setAttribute('aria-describedby',hint.id);form.append(hint);}
 const submit=doc.createElement('button');submit.type='submit';submit.textContent=labels.submit;if(textIds.submit)submit.dataset.textId=textIds.submit;form.append(submit);
 const feedback=doc.createElement('p');feedback.className='login-feedback';feedback.id=id+'-feedback';feedback.setAttribute('role','status');feedback.setAttribute('aria-live','polite');form.append(feedback);
 function show(kind,params={}){form.dataset.loginStatus=kind;const value=messages[kind]??messages.technical??'';feedback.textContent=typeof value==='function'?value(params):value;if(textIds[kind])feedback.dataset.textId=textIds[kind];else delete feedback.dataset.textId;}
 const revealFeedback=()=>feedback.scrollIntoView({block:'nearest',behavior:'instant'});
 function tick(){if(disposed)return;const seconds=Math.max(0,Math.ceil((retryUntil-clock())/1000));submit.disabled=busy||seconds>0;show('rate-limit',{seconds});if(seconds>0)timer=schedule(tick,Math.min(1000,Math.max(1,retryUntil-clock())));else{timer=0;retryUntil=0;}}
 for(const type of ['input','change','keydown'])form.addEventListener(type,event=>event.stopPropagation(),{signal:lifecycle.signal});
 form.addEventListener('submit',async event=>{event.preventDefault();event.stopImmediatePropagation();if(disposed||busy||clock()<retryUntil)return;
  if(!inviteId.value.trim()){show('empty-id');inviteId.focus();revealFeedback();return;}
  if(!accessSecret.value||phrase&&!accessSecret.value.replace(/\p{White_Space}/gu,'')){show('empty-secret');accessSecret.focus();revealFeedback();return;}
  busy=true;submit.disabled=true;feedback.textContent='';form.dataset.loginStatus='pending';let secret=accessSecret.value;if(!phrase)accessSecret.value='';
  try{await onSubmit(inviteId.value.trim(),secret);accessSecret.value='';if(!disposed)form.dataset.loginStatus='ready';}
  catch(error){if(!disposed){const failure=classifyLoginFailure(error);if(failure.kind==='rate-limit'&&failure.retryAfterMs>0){retryUntil=clock()+failure.retryAfterMs;tick();}else show(failure.kind==='rate-limit'?'rate-limit-unknown':failure.kind);revealFeedback();}}
  finally{secret='';busy=false;if(!disposed)submit.disabled=clock()<retryUntil;}
 },{capture:true,signal:lifecycle.signal});
 return {form,inviteId,accessSecret,submit,feedback,dispose(){if(disposed)return;disposed=true;lifecycle.abort();if(timer)cancel(timer);accessSecret.value='';feedback.textContent='';}};
}
