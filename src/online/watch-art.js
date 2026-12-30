// The gate receives only courtyard and study. Private URLs require a live,
// scoped request and are never put in persistent client storage.
const catalogue=typeof __WATCH_ART__==='undefined'?{}:__WATCH_ART__;
const publicNames=new Set(['courtyard','study']);
const chapterFor=name=>name.startsWith('plate-')?Number(name.slice(6)):({'capture-preview':2,notebook:3,paths:8})[name]||1;
function density(){
 return devicePixelRatio*Math.max(1,window.visualViewport?.scale||1);
}
function choose(name,width,height=0){
 const variants=catalogue[name],dpr=density();
 return variants.find(([w,h])=>w>=width*dpr&&h>=height*dpr)||variants.at(-1);
}
function dataUri(blob){
 return new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onload=()=>resolve(reader.result);
  reader.onerror=()=>reject(reader.error);
  reader.readAsDataURL(blob);
 });
}
function loader({scope}={}){
 const cache=new Map(),targets=new WeakMap();
 async function load(path,privateArt){
  const init={mode:'same-origin',redirect:'error',credentials:'omit'};
  if(privateArt){
   init.credentials='same-origin';init.cache='no-store';
   init.headers={'X-Quest-Game-Id':scope()};
  }
  const response=await fetch(path,init);
  if(!response.ok||response.headers.get('Content-Type')!=='image/webp')throw Error('Unavailable artwork');
  const bytes=await response.blob();
  // The same local image encoding works in both documents. During history
  // navigation Safari can re-request CSS blob URLs as connections, which
  // are intentionally disallowed by connect-src 'self'. No network exception.
  const src=await dataUri(bytes);
  const image=new Image();image.src=src;
  await image.decode();
  return src;
 }
 return function paint(target,name,width,height=0,property){
  if(!width||!catalogue[name])return;
  const [pixels,,path]=choose(name,width,height);
  const current=targets.get(target);
  if(current?.path===path)return;
  // Do not downgrade the same print when the magnifier closes.
  if(current?.name===name&&current.pixels>=pixels&&current.painted)return;
  const request={name,path,pixels,painted:false};
  targets.set(target,request);
  if(!cache.has(path))cache.set(path,load(path,!publicNames.has(name)));
  const job=cache.get(path);
  job.then(src=>{
   if(!target.isConnected||targets.get(target)!==request)return;
   if(property)target.style.setProperty(property,'url("'+src+'")');
   else if(target instanceof SVGImageElement)target.setAttribute('href',src);
   else if(name==='capture-preview'){
    // Preserve the actual PNG as the image and download target. Never alter its src.
    target.parentElement.style.setProperty('--capture-art','url("'+src+'")');
   }
   else target.src=src;
   request.painted=true;
   target.dataset.artPixels=String(pixels);
  }).catch(()=>{
   if(cache.get(path)===job)cache.delete(path);
   if(targets.get(target)===request)targets.delete(target);
  });
 };
}
function watchScreen(refresh){
 window.addEventListener('resize',refresh);
 window.visualViewport?.addEventListener('resize',refresh);
 window.addEventListener('online',refresh);
 window.addEventListener('pageshow',refresh);
 function densityChanged(){
  matchMedia('(resolution: '+devicePixelRatio+'dppx)').addEventListener('change',densityChanged,{once:true});
  refresh();
 }
 densityChanged();
}

export function paintGate(launcher){
 const yard=document.querySelector('.watch-yard'),room=document.querySelector('.watch-indoors');
 const paint=loader();
 function refresh(){
  const opening=document.body.hasAttribute('data-watch-opening');
  const home=launcher.querySelector('.home-actions');
  if(opening||home)paint(room,'study',room.clientWidth,room.clientHeight,'--nw-study');
  if(!opening&&!launcher.querySelector('#card-login'))return;
  const w=yard.clientWidth,h=yard.clientHeight,short=w<=555;
  const imageW=short?Math.max(w,Math.min(h*.78,h-122,w*1.7)*16/9):Math.max(w,h*16/9);
  const imageH=imageW*9/16;
  const x=short ? .82 : w/h<=1.2 ? .72 : .64,y=short?0:.48;
  // Both the spill and the move into the window refer to its painted coordinates.
  const lightX=(w-imageW)*x+imageW*.757,lightY=(h-imageH)*y+imageH*.50;
  for(const [key,value] of Object.entries({x:lightX,y:lightY,w:imageW,h:imageH})){
   yard.style.setProperty('--yard-'+key,value+'px');
  }
  const zoom=opening&&!matchMedia('(prefers-reduced-motion: reduce)').matches?2.85:1;
  paint(yard,'courtyard',imageW*zoom,imageH*zoom,'--nw-courtyard');
 }
 const observer=new MutationObserver(refresh);
 observer.observe(launcher,{childList:true,subtree:true});
 observer.observe(document.body,{attributes:true,attributeFilter:['data-watch-opening']});
 watchScreen(refresh);
}

export function paintGame(scope){
 const paint=loader({scope});
 let chapter=0;
 const tracked=new Set(),root=document.documentElement;
 const backgrounds={archive:'--conversation-art',paths:'--paths-art'};
 function draw(el){
  if(!el.isConnected||el.closest('details:not([open]),[hidden]'))return;
  const name=el.dataset.watchArt;
  if(!name||chapterFor(name)>chapter)return;
  const plate=el.closest('.nw-plate');
  const width=el.clientWidth||el.getBoundingClientRect().width;
  if(!width)return;
  const zoom=plate?.classList.contains('magnified')?2:1;
  const property=name.startsWith('plate-')?'--nw-picture':backgrounds[name];
  paint(plate||el,name,width*zoom,(el.clientHeight||0)*zoom,property);
 }
 function refresh(){
  paint(root,'study',root.clientWidth,root.clientHeight,'--nw-study');
  for(const el of tracked)draw(el);
 }
 const size=new ResizeObserver(entries=>{for(const entry of entries)draw(entry.target);});
 const tree=new MutationObserver(records=>{
  for(const record of records){
   if((record.attributeName==='open'&&record.target.open)||(record.attributeName==='hidden'&&!record.target.hidden)){
    record.target.querySelectorAll('[data-watch-art]').forEach(draw);
   }
   if(record.type==='attributes'&&record.target.matches('.nw-plate')){
    const art=record.target.querySelector('.nw-art');
    if(art)draw(art);
   }
  }
  if(!records.some(record=>record.type==='childList'))return;
  for(const el of tracked){
   if(!el.isConnected){size.unobserve(el);tracked.delete(el);}
  }
  for(const el of document.querySelectorAll('[data-watch-art]')){
   if(!tracked.has(el)){tracked.add(el);size.observe(el);draw(el);}
  }
 });
 tree.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class','open','hidden']});
 watchScreen(refresh);
 return {
  confirmed(state){
   chapter=state.finaleConfirmed?9:state.started?Math.min(8,state.completed.length+1):0;
   refresh();
  }
 };
}
