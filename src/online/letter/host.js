import './reader.js';
const path='/api/v1/content/keepsake';

// The reader is outside the saveable game UI. Keep the approved delivery controls
// mounted underneath it. No letter, URLs or reading position enter the save.
export function createLetterHost(api,sync){
 let active=null,hasRead=false;
 function close({focus=false,delivery=false}={}){
  const was=active;if(!was)return;
  active=null;
  was.controller.abort();
  clearInterval(was.timer);
  document.removeEventListener('visibilitychange',was.visibility);
  try{was.cleanup?.();}finally{
   was.layer.close();was.layer.replaceChildren();was.layer.remove();
   for(const url of was.urls)URL.revokeObjectURL(url);
   was.urls.clear();
   document.documentElement.classList.remove('reading-gift');
  }
  if(focus){
   const target=delivery
    ?document.querySelector('.personal-letter [data-action=contact-retry]:not([hidden])')||
      document.querySelector('.personal-letter :is(#contact-confirmed,[data-action=contact-start],#contact-review:not([hidden]))')
    :document.querySelector('[data-read-gift]');
   target?.focus({preventScroll:true});
   (target?.closest('.final-confirmed,#contact-review')||target)?.scrollIntoView({block:'nearest'});
  }
 }
 async function open(){
  const connection=sync(),saved=connection?.base;
  if(active||connection?.phase!=='ready'||!saved||!document.querySelector('[data-read-gift]'))return;
  const layer=document.createElement('dialog'),root=document.createElement('div'),exit=document.createElement('button');
  const controller=new AbortController(),urls=new Set(),cache=new Map();
  const current=active={layer,controller,urls};
  const valid=()=>active===current&&!controller.signal.aborted&&sync()?.base?.serverEpoch===saved.serverEpoch
   &&sync()?.base?.gameId===saved.gameId&&sync()?.phase==='ready'&&api.gameId===saved.gameId;
  layer.className=hasRead?'gift-cover gift-reread':'gift-cover';layer.setAttribute('aria-label','Личное письмо');
  root.className='gift-reader';root.tabIndex=0;
  exit.type='button';exit.className='gift-dismiss';exit.setAttribute('aria-label','Закрыть письмо');
  exit.innerHTML='<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>';
  root.addEventListener('scroll',()=>layer.classList.toggle('gift-past-start',root.scrollTop>48),{passive:true});
  exit.onclick=()=>close({focus:true});
  layer.oncancel=e=>{e.preventDefault();if(!exit.hidden&&!root.querySelector('dialog[open]'))close({focus:true});};
  root.addEventListener('gift-return',()=>close({focus:true,delivery:true}));
  layer.append(root,exit);
  document.body.append(layer);
  document.documentElement.classList.add('reading-gift');
  layer.showModal();
  function notice(message,retry=false){
   const panel=document.createElement('div'),label=document.createElement('p');
   panel.className='gift-status';label.setAttribute('role','status');label.textContent=message;
   panel.append(label);
   if(retry){
    const button=document.createElement('button');button.textContent='Попробовать снова';
    button.onclick=()=>{close();void open();};panel.append(button);
   }
   root.replaceChildren(panel);
  }
  notice('Открываем письмо…');
  async function get(suffix='',maxBytes=65536){
   if(!valid())throw Error('Reader closed');
   try{
    const response=await api.request(path+suffix,{signal:controller.signal,maxBytes});
    if(!valid())throw Error('Scope changed');
    if(response.status!==(suffix==='/status'?204:200))throw Error('Missing confirmation');
    return response.data;
   }catch(error){
    if(active===current&&([401,403,409,428].includes(error.status)||!valid()))close();
    throw error;
   }
  }
  function load(id,large){
   const asset='/'+id+(large?'-large':'-small');
   if(!cache.has(asset)){
    cache.set(asset,get(asset,15*1024*1024).then(blob=>{
     if(!valid()||blob?.type!=='image/webp'||!blob.size)throw Error('No photo');
     const url=URL.createObjectURL(blob);urls.add(url);return url;
    }).catch(error=>{cache.delete(asset);throw error;}));
   }
   return cache.get(asset);
  }
  function showCinema(scope){
   if(!/^[a-f0-9]{64}$/.test(scope))throw Error('Missing reader scope');
   const frame=document.createElement('iframe');
   frame.className='gift-cinema';frame.title=layer.getAttribute('aria-label');
   frame.referrerPolicy='no-referrer';
   frame.src=path+'/cinema/'+scope+'/index.html';
   let detach;
   current.cleanup=()=>{
    detach?.();
    frame.onload=null;
    for(const media of frame.contentDocument?.querySelectorAll('audio,video')??[]){
     media.pause();media.removeAttribute('src');media.load();
    }
    frame.remove();
   };
   frame.onload=()=>{
    detach?.();
    if(!valid()){if(active===current)close();return;}
    const doc=frame.contentDocument;
    const zoom=doc?.getElementById('zoom'),movie=doc?.getElementById('movie');
    if(!doc?.getElementById('openLetter')||!zoom||!movie){
     current.cleanup();notice('Письмо не открылось.',true);void verify();return;
    }
    // Reserve a row outside the film so the native controls and replay stay usable.
    const film=movie.querySelector('#reel')||movie.querySelector('video');
    const bar=document.createElement('div'),next=document.createElement('button');
    bar.className='gift-cinema-footer';bar.hidden=true;
    next.type='button';next.dataset.giftCode='';next.textContent='Перейти к коду';
    bar.append(next);root.append(bar);
    let watched=false,atEnd=false,nativeFull=false,showing=!movie.hidden;
    const update=()=>{
     if(movie.hidden)atEnd=false;
     showing=!movie.hidden;
     exit.hidden=showing||!zoom.hidden;
     const full=nativeFull||doc.fullscreenElement||doc.webkitFullscreenElement||film?.webkitDisplayingFullscreen;
     bar.hidden=!watched||!zoom.hidden||!!full||(showing&&!atEnd);
    };
    const observer=new MutationObserver(update);
    for(const panel of [zoom,movie])observer.observe(panel,{attributes:true,attributeFilter:['hidden']});
    const listeners=new AbortController(),signal=listeners.signal;
    detach=()=>{
     listeners.abort();observer.disconnect();bar.remove();exit.hidden=false;
    };
    if(film){
     // Capture the natural end even when the movie closes itself in its own handler.
     doc.addEventListener('ended',event=>{
      if(event.target!==film||(!showing&&movie.hidden)||!valid())return;
      watched=atEnd=true;update();
     },{capture:true,signal});
     const restart=()=>{atEnd=false;update();};
     for(const name of ['play','playing','seeking','emptied'])film.addEventListener(name,restart,{signal});
     film.addEventListener('webkitbeginfullscreen',()=>{nativeFull=true;update();},{signal});
     film.addEventListener('webkitendfullscreen',()=>{nativeFull=false;update();},{signal});
     for(const name of ['fullscreenchange','webkitfullscreenchange'])doc.addEventListener(name,update,{signal});
     next.addEventListener('click',()=>{
      if(!watched||bar.hidden||!valid()||document.hidden||layer.hasAttribute('data-covered'))return;
      close({focus:true,delivery:true});
      // Opening the review never acknowledges the match.
      document.querySelector('#app .personal-letter [data-action=contact-start]')?.click();
     },{signal});
    }
    update();
    frame.contentWindow.addEventListener('gift-return',()=>{if(valid())close({focus:true,delivery:true});},{signal});
    frame.focus({preventScroll:true});
   };
   root.tabIndex=-1;
   root.replaceChildren(frame);
  }
  let checking=false,visibilityGeneration=0;
  async function verify(){
   if(checking||document.hidden||active!==current)return;
   checking=true;const generation=visibilityGeneration;
   try{await get('/status');if(valid()&&!document.hidden&&generation===visibilityGeneration)layer.removeAttribute('data-covered');}
   catch{if(active===current)close();}
   finally{checking=false;if(generation!==visibilityGeneration&&!document.hidden)void verify();}
  }
  current.visibility=()=>{
   visibilityGeneration++;
   if(document.hidden)layer.setAttribute('data-covered','');
   else void verify();
  };
  document.addEventListener('visibilitychange',current.visibility);
  if(document.hidden)current.visibility();
  try{
   const body=await get();
   if(!valid())return;
   if(body.cinema===1){
    showCinema(body.scope);
    hasRead=true;
    current.timer=setInterval(verify,10000);
    return;
   }
   if(typeof body.text!=='string'||Object.keys(body.photos).length!==8)throw Error('Incomplete album');
   for(const [id,p] of Object.entries(body.photos)){
    if(!/^\d{4}$/.test(id))throw Error('Unexpected image');
    p.load=(large=false)=>load(id,large);
   }
   root.replaceChildren();
   current.cleanup=window.mountGiftReader(root,{text:body.text,photos:body.photos,instant:hasRead});
   hasRead=true;
   root.focus({preventScroll:true});
   current.timer=setInterval(verify,10000);
  }catch{
   if(active===current)notice('Письмо не открылось.',true);
  }
 }
 return {open,close};
}
