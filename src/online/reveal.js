import {RD} from '../content/redesign-writing.js';

// Old game links can carry this hash. Entry now depends on a successful password submission.
export function consumeManualEntry(location=globalThis.location,history=globalThis.history){if(location?.hash!=='#site-open')return false;history.replaceState(history.state,'',location.pathname+location.search);return true;}

function holdAfterPaint(duration,signal){
 if(signal.aborted)return Promise.resolve(false);
 return new Promise(resolve=>{
  let frame,timer;
  const finish=()=>{
   cancelAnimationFrame(frame);clearTimeout(timer);
   signal.removeEventListener('abort',finish);resolve(!signal.aborted);
  };
  signal.addEventListener('abort',finish,{once:true});
  // Allow the new line to paint before counting its reading time.
  frame=requestAnimationFrame(()=>{frame=requestAnimationFrame(()=>{timer=setTimeout(finish,duration);});});
 });
}

export function beginArchiveReveal({cover,reduced=false}){
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 if(reduced||motion.matches||document.hidden)return null;
 const controller=new AbortController(),{signal}=controller;
 const layer=document.createElement('section');layer.className='online-layer password-layer archive-opening';
 const pane=document.createElement('div');pane.className='online-pane';
 const terminal=document.createElement('div');terminal.className='archive-boot';
 const title=document.createElement('h1');title.dataset.textId='RD.OPEN.TITLE';title.textContent=RD('RD.OPEN.TITLE');
 const row=document.createElement('p');row.className='archive-boot-status';row.setAttribute('role','status');row.setAttribute('aria-atomic','true');
 const line=document.createElement('span'),cursor=document.createElement('span');
 cursor.className='archive-boot-cursor';cursor.setAttribute('aria-hidden','true');
 row.append(line,cursor);terminal.append(title,row);pane.append(terminal);layer.append(pane);
 const previousFocus=document.activeElement,previous=cover.map(node=>[node,node.inert]);
 for(const [node] of previous)node.inert=true;
 document.body.append(layer);
 function show(phase){
  const id='RD.OPEN.'+phase.toUpperCase();
  if(document.body.classList.contains('watch-gate'))document.body.dataset.watchOpening=phase;
  terminal.dataset.openingPhase=phase;line.dataset.textId=id;line.textContent=RD(id);
 }
 function close(){
  if(signal.aborted)return;
  controller.abort();layer.remove();
  delete document.body.dataset.watchOpening;
  for(const [node,inert] of previous)node.inert=inert;
  if(!document.hidden&&previousFocus?.isConnected&&!previousFocus.closest('[hidden]'))previousFocus.focus({preventScroll:true});
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden)close();},{signal});
 motion.addEventListener('change',event=>{if(event.matches)close();},{signal});
 window.addEventListener('pagehide',close,{signal});
 show('access');
 const prepared=(async()=>{
  if(!await holdAfterPaint(1000,signal))return false;
  show('prepare');
  return holdAfterPaint(1000,signal);
 })();
 let finishing;
 return {close,finish(){
  finishing??=(async()=>{
   if(!await prepared||signal.aborted)return false;
   show('ready');
   return holdAfterPaint(1000,signal);
  })();
  return finishing;
 }};
}
