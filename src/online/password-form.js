import {classifyLoginFailure} from './login-form.js';
import {U2} from '../content/password-entry-writing.js';
// The password belongs only to this native form; never to game state or storage.
export function createPasswordForm({document:doc=globalThis.document,id='card-login',onSubmit,clock=()=>Date.now()}={}){
 const form=doc.createElement('form');form.id=id;form.className='player-login-form password-form';form.noValidate=true;form.method='post';form.action='/api/v1/session';
 const lifecycle=new AbortController();let busy=false,disposed=false,retryUntil=0,timer;
 const label=doc.createElement('label'),caption=doc.createElement('span');caption.textContent=U2('U2.ACCESS.PASSWORD');caption.dataset.textId='U2.ACCESS.PASSWORD';
 const password=doc.createElement('input');password.name='password';password.id=id+'-password';password.type='password';password.autocomplete='current-password';password.required=true;password.maxLength=2048;password.spellcheck=false;password.setAttribute('autocapitalize','off');password.setAttribute('autocorrect','off');label.append(caption,password);
 const reveal=doc.createElement('button');reveal.type='button';reveal.className='login-reveal';reveal.setAttribute('aria-controls',password.id);
 function visibility(shown){password.type=shown?'text':'password';const key='U2.ACCESS.'+(shown?'HIDE':'SHOW');reveal.textContent=U2(key);reveal.dataset.textId=key;reveal.setAttribute('aria-pressed',String(shown));}visibility(false);
 reveal.addEventListener('click',()=>visibility(password.type==='password'),{signal:lifecycle.signal});
 const submit=doc.createElement('button');submit.type='submit';submit.textContent=U2('U2.ACCESS.SUBMIT');submit.dataset.textId='U2.ACCESS.SUBMIT';
 const feedback=doc.createElement('p');feedback.id=id+'-feedback';feedback.className='login-feedback';feedback.setAttribute('role','status');feedback.setAttribute('aria-live','polite');password.setAttribute('aria-describedby',feedback.id);form.append(label,reveal,submit,feedback);
 const ids={empty:'EMPTY',pending:'PENDING',rejected:'REJECTED','rate-limit':'WAIT','rate-limit-unknown':'WAIT_UNKNOWN',network:'NETWORK','bad-request':'BAD_REQUEST',conflict:'CONFLICT',technical:'CONFLICT',unavailable:'UNAVAILABLE'};
 function show(kind,values={}){form.dataset.loginStatus=kind;feedback.dataset.textId='U2.ACCESS.'+ids[kind];feedback.textContent=U2(feedback.dataset.textId,values);}
 function tick(){if(disposed)return;const seconds=Math.max(0,Math.ceil((retryUntil-clock())/1000));submit.disabled=busy||seconds>0;if(seconds>0){show('rate-limit',{seconds});timer=setTimeout(tick,Math.min(1000,Math.max(1,retryUntil-clock())));}else{retryUntil=0;feedback.textContent='';delete feedback.dataset.textId;form.dataset.loginStatus='ready';}}
 for(const type of ['input','change','keydown'])form.addEventListener(type,event=>event.stopPropagation(),{signal:lifecycle.signal});
 form.addEventListener('submit',async event=>{event.preventDefault();event.stopImmediatePropagation();if(disposed||busy||clock()<retryUntil)return;
  if(!password.value.trim()){show('empty');password.focus();feedback.scrollIntoView({block:'nearest',behavior:'instant'});return;}
  busy=true;submit.disabled=true;show('pending');let raw=password.value;
  try{await onSubmit(raw);password.value='';if(!disposed)form.dataset.loginStatus='ready';}
  catch(error){if(!disposed){const failure=classifyLoginFailure(error);if(failure.kind==='rate-limit'&&failure.retryAfterMs>0){retryUntil=clock()+failure.retryAfterMs;tick();}else show(failure.kind==='rate-limit'?'rate-limit-unknown':failure.kind);feedback.scrollIntoView({block:'nearest',behavior:'instant'});}}
  finally{raw='';busy=false;if(!disposed)submit.disabled=clock()<retryUntil;}
 },{capture:true,signal:lifecycle.signal});
 return {form,password,submit,feedback,show,clear(){password.value='';},pending(){show('pending');for(const el of [password,reveal,submit])el.disabled=true;},dispose(){if(disposed)return;disposed=true;lifecycle.abort();clearTimeout(timer);password.value='';feedback.textContent='';}};
}
