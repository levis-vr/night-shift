import {paintGate} from './watch-art.js';
import { HolidayLights, readLampPreference, renderGarland } from '../ui/holiday-lights.js';
import {QuestApi} from './protocol.js';
import {createPasswordForm} from './password-form.js';
import {archiveMenu} from './main-menu.js';
import {beginArchiveReveal} from './reveal.js';
const api=new QuestApi({
 fetcher:(url,options)=>fetch(url,url==='/api/v1/games'
  ?{...options,headers:{...options.headers,'X-Quest-Run-Details':'2'}}:options),
}),root=document.getElementById('launcher');document.body.classList.add('password-page');
let activeForm,rail;
function mountLights(){
 const config=__PUBLIC_GARLAND__;
 if(!config.enabled)return;
 rail=document.createElement('div');
 const lit=readLampPreference(document.body.classList.contains('archive-ui'));
 rail.className='holiday-rail';rail.innerHTML=renderGarland(lit,config.labels,{individualOnly:config.individualOnly});
 root.before(rail);document.body.classList.add('with-password-lights');
 new HolidayLights({labels:config.labels,lit}).mount(rail.firstElementChild);
}
paintGate(root);
mountLights();
const menu=archiveMenu(root,api,{showLogin:form});
const gateHeading='<header class="watch-title"><div><svg viewBox="0 0 40 40" fill="none" stroke="currentColor" aria-hidden="true"><circle cx="20" cy="20" r="13"/><path d="M20 1 24 16 39 20 24 24 20 39 16 24 1 20 16 16Z M8 8 15 13M32 8 25 13M8 32 15 27M32 32 25 27"/><path fill="currentColor" d="M20 1 20 20 24 16ZM20 20 16 24 20 39Z"/></svg>Штаб разведкорпуса</div><h1>Ночная <span>смена</span></h1></header>';
const pageVisibility=()=>document.body.classList.toggle('watch-rest',document.hidden);
document.addEventListener('visibilitychange',pageVisibility);
pageVisibility();
function form(error){
 activeForm?.dispose();root.classList.remove('archive-home');root.replaceChildren();
 activeForm=createPasswordForm({id:'card-login',onSubmit:async password=>{
  const currentForm=activeForm;
  let opening,loaded=false,shown=false;
  try{
   const session=await api.loginPassword(password,{onAccepted(){
    currentForm.clear();
    opening=beginArchiveReveal({cover:rail?[root,rail]:[root]});
   }});
   currentForm.dispose();activeForm=null;
   loaded=await menu.load(session);
   if(loaded&&opening)shown=await opening.finish();
  }finally{opening?.close();}
  if(loaded){
   if(shown)root.animate([{opacity:.8},{opacity:1}],{duration:180,easing:'ease-out'});
   root.querySelector('.home-primary')?.focus({preventScroll:true});
  }
 }});
 root.insertAdjacentHTML('afterbegin',gateHeading);
 activeForm.submit.insertAdjacentHTML('beforeend','<svg aria-hidden="true" viewBox="0 0 26 16" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M1 8H24M17 2 24 8 17 14"/></svg>');
 root.append(activeForm.form);if(error)activeForm.show('network');
}
window.addEventListener('pageshow',event=>{if(event.persisted)void menu.load();});
void menu.load();
