// Transitions describe a committed action. No game mutation waits for animation.
export class QuestMotion {
 constructor({reduced=()=>false,onAction=()=>{}}={}){this.reduced=reduced;this.onAction=onAction;this.running=new Map();this.ghosts=new Set();this.seenMessages=new Set();this.seenMemories=new Set();this.pathVisits=new Set();this.media=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');this.media?.addEventListener('change',()=>{if(this.isReduced())this.cancel();});}
 isReduced(){return this.reduced()||!!this.media?.matches;}
 play(node,frames,duration,id){
  if(!node||this.isReduced()||typeof node.animate!=='function')return;
  this.running.get(node)?.cancel();
  let animation;
  try{animation=node.animate(frames,{duration,easing:'cubic-bezier(.2,.7,.2,1)',fill:'none'});}catch{return;}
  if(!animation)return;
  animation.id='quest:'+id;this.running.set(node,animation);
  animation.finished.then(()=>{if(this.running.get(node)===animation)this.running.delete(node);},()=>{if(this.running.get(node)===animation)this.running.delete(node);});return animation;
 }
 cancel(){for(const animation of this.running.values())animation.cancel();this.running.clear();for(const ghost of this.ghosts)ghost.remove();this.ghosts.clear();}
 before(action=''){
  this.cancel();const frame={action,positions:new Map()};
  if(action==='journal-event')frame.marker=document.querySelector('.journal-events .selected-row button')?.getBoundingClientRect();
  if(action==='plan-move')for(const el of document.querySelectorAll('[data-plan-item]'))frame.positions.set(el.dataset.planItem,el.getBoundingClientRect());
  // Archive documents depend on #app styles and the folio has no filing target.
  if((action==='document-return'||action==='case-filed')&&document.body.classList.contains('archive-ui'))return frame;
  if(['envelope-open','document-return','case-filed','folder-open'].includes(action)&&!this.isReduced()){
   const source=document.querySelector(action==='envelope-open'?'.sealed-letter':action==='folder-open'?'.desk-folder':'.attachment-panel');
   if(source){const box=source.getBoundingClientRect(),ghost=source.cloneNode(true);for(const el of [ghost,...ghost.querySelectorAll('*')])for(const attr of [...el.attributes])if(attr.name==='id'||attr.name.startsWith('data-'))el.removeAttribute(attr.name);ghost.setAttribute('aria-hidden','true');ghost.inert=true;ghost.classList.add('motion-ghost');Object.assign(ghost.style,{position:'fixed',left:box.left+'px',top:box.top+'px',width:box.width+'px',height:box.height+'px',margin:'0',pointerEvents:'none',zIndex:'12'});document.body.append(ghost);this.ghosts.add(ghost);frame.ghost=ghost;}
  }return frame;
 }
 returnDocument({action,ghost}){
  if(!this.ghosts.has(ghost))return;
  const remove=()=>{if(this.ghosts.delete(ghost))ghost.remove();};
  let animation;
  try{
   if(action==='document-return'){
    animation=this.play(ghost,[{opacity:.8,transform:'translateY(0)'},{opacity:0,transform:'translateY(18px) scale(.99)'}],210,'document-return');
   }else{
    const target=document.querySelector('.desk-filed');
    if(!target)return;
    const a=ghost.getBoundingClientRect(),b=target.getBoundingClientRect();
    animation=this.play(ghost,[{opacity:.7,transform:'translate(0,0) scale(1)',transformOrigin:'top left'},{opacity:0,transform:'translate('+(b.x-a.x)+'px,'+(b.y-a.y)+'px) scale(.12)',transformOrigin:'top left'}],330,'case-to-folder');
   }
  }finally{
   if(animation)animation.finished.then(remove,remove);
   else remove();
  }
 }
 after(frame={action:''}){
  const action=frame.action;this.onAction(action);const documentPanel=document.querySelector('.attachment-panel');
  if(action==='login-success'){
   this.play(document.querySelector('.participant-mark'),[{opacity:.2,transform:'translateY(32px) scale(1.4)'},{opacity:1,transform:'translateY(0) scale(1)'}],420,'credentials-to-participant');
   this.play(document.querySelector('.conversation'),[{opacity:.25,transform:'translateY(20px)'},{opacity:1,transform:'translateY(0)'}],420,'room-arrival');
  }
  if(action==='order-unfold')this.play(document.querySelector('.order-letter'),[{opacity:.35},{opacity:1}],320,'order-unfold');
   if(action==='folder-open'&&frame.ghost){const ghost=frame.ghost,a=this.play(ghost,[{opacity:.7,transform:'translate(0,0)'},{opacity:0,transform:'translate(-12px,4px)'}],220,'folder-aside');a?.finished.finally(()=>{ghost.remove();this.ghosts.delete(ghost);}).catch(()=>{});}
   if(action==='folder-open')for(const body of document.querySelectorAll('.authority-body'))this.play(body,[{opacity:.35},{opacity:1}],180,'authority-received');
   if(action==='folder-open')this.play(document.querySelector('.desk-note'),[{opacity:.2},{opacity:1}],300,'note-from-folder');
   if(action==='case-filed'){
    this.returnDocument(frame);
    this.play(document.querySelector('.desk-active')||document.querySelector('.nw-papers .nw-material.primary'),[{opacity:.4},{opacity:1}],260,'new-material');
   }
   if(action==='story')this.play(document.querySelector('.desk-talk'),[{opacity:.4,transform:'translateY(5px)'},{opacity:1,transform:'translateY(0)'}],180,'desk-conversation');
   if(action==='orders-unfold')for(const [n,node] of [...document.querySelectorAll('.order-leaf')].entries())this.play(node,[{opacity:.3,transform:'translateY(12px) rotate('+(n?3:-3)+'deg)'},{opacity:1,transform:'translateY(0) rotate(0)'}],330,'order-unfold');
  if(action==='metadata-open')this.play(document.querySelector('#metadata-output'),[{opacity:.3,clipPath:'inset(0 0 100% 0)'},{opacity:1,clipPath:'inset(0 0 0 0)'}],250,'metadata-unfold');
  if(action==='map-pick')for(const node of document.querySelectorAll('.post-selected,.map-selection li'))this.play(node,[{opacity:.5},{opacity:1}],160,'selected-post');
  if(action==='orders-filed')for(const node of document.querySelectorAll('.filed-order-slip'))this.play(node,[{opacity:.4,transform:'translateY(-30px) rotate(-4deg)'},{opacity:1,transform:'translateY(0) rotate(0)'}],280,'order-to-folder');
   if(action==='case-envelope-open'){this.play(document.querySelector('.case-envelope .envelope-flap'),[{transform:'rotateX(0deg)'},{transform:'rotateX(-150deg)'}],350,'case-envelope-flap');
   this.play(document.querySelector('.case-finished'),[{opacity:.2},{opacity:1}],400,'notebook-from-envelope');
  }
  if(action==='audit-stage')this.play(document.querySelector('.audit-stage'),[{opacity:.5},{opacity:1}],200,'audit-stage');
  if(action==='timeline-compare')this.play(document.querySelector('.interval-band i'),[{transform:'scaleX(0)',transformOrigin:'left'},{transform:'scaleX(1)',transformOrigin:'left'}],240,'timeline-interval');
  if(action==='access-linked')this.play(document.querySelector('.access-link'),[{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0 0 0)'}],300,'access-linked');
  if(action==='logic-results')for(const row of document.querySelectorAll('.truth-table tbody tr'))this.play(row,[{opacity:.25,transform:'translateX(5px)'},{opacity:1,transform:'translateX(0)'}],200,'calculated-row');
  if(action==='envelope-open'){
   if(frame.ghost){const ghost=frame.ghost;this.play(ghost.querySelector('.envelope-fold'),[{transform:'rotateX(0)'},{transform:'rotateX(-165deg)'}],540,'envelope-flap');const a=this.play(ghost,[{opacity:1,transform:'rotate(-4deg)'},{opacity:0,transform:'translateY(35px) rotate(-2deg)'}],600,'envelope-open');a?.finished.finally(()=>{ghost.remove();this.ghosts.delete(ghost);}).catch(()=>{});}
   this.play(document.querySelector('.arrival-paper'),[{opacity:.2,transform:'translateY(35px) rotate(-.6deg)'},{opacity:1,transform:'translateY(0) rotate(-.6deg)'}],560,'letter-arrival');
  }else if(action==='document-return'){
   this.returnDocument(frame);
  }else if(action==='document-open')this.play(documentPanel,[{opacity:.4},{opacity:1}],230,'document-open');
  else if(action==='personal-open')this.play(document.querySelector('.personal-letter'),[{opacity:.25},{opacity:1}],340,'personal-open');
  else if(action==='paths-open'&&!this.pathVisits.has('paths')){this.pathVisits.add('paths');this.play(document.querySelector('.paths-stage'),[{opacity:.35},{opacity:1}],850,'paths-open');this.branches();}
  if(action==='recovery-phase')this.play(document.querySelector('.execution-phase .execution-desk,.preparation-phase .plan-desk'),[{opacity:.5},{opacity:1}],200,'recovery-phase');
  if(action==='plan-move')for(const el of document.querySelectorAll('[data-plan-item]')){const old=frame.positions.get(el.dataset.planItem),now=el.getBoundingClientRect();if(old&&Math.abs(old.y-now.y)>1)this.play(el,[{transform:'translateY('+(old.y-now.y)+'px)'},{transform:'translateY(0)'}],220,'plan-move');}
  if(action==='journal-event'||action==='journal-source')this.play(document.querySelector('.journal-context'),[{opacity:.5,transform:'translateX(5px)'},{opacity:1,transform:'translateX(0)'}],160,'journal-source');
  if(action==='journal-event'&&frame.marker){const target=document.querySelector('.journal-events .selected-row button');if(target&&!this.isReduced()){const box=target.getBoundingClientRect(),marker=document.createElement('span');marker.setAttribute('aria-hidden','true');marker.className='journal-marker-travel';Object.assign(marker.style,{position:'fixed',left:(box.left-4)+'px',top:box.top+'px',width:'3px',height:box.height+'px',background:'#9b6938',pointerEvents:'none',zIndex:'10'});document.body.append(marker);this.ghosts.add(marker);const a=this.play(marker,[{transform:'translateY('+(frame.marker.top-box.top)+'px)'},{transform:'translateY(0)'}],170,'journal-marker');a?.finished.finally(()=>{marker.remove();this.ghosts.delete(marker);}).catch(()=>{});}}
  if(action==='journal-event')this.play(document.querySelector('.selected-row button'),[{boxShadow:'inset 4px 0 #9b6938',backgroundColor:'#dfc49e'},{boxShadow:'inset 4px 0 #9b6938',backgroundColor:'#f7efdf'}],170,'journal-marker');
  if(action==='graph-add'){const line=frame.path?.length>1?document.querySelector('.certificate-map line[data-edge-from="'+frame.path.at(-2)+'"][data-edge-to="'+frame.path.at(-1)+'"]'):null;if(line){const length=Math.hypot(Number(line.getAttribute('x2'))-Number(line.getAttribute('x1')),Number(line.getAttribute('y2'))-Number(line.getAttribute('y1')));this.play(line,[{strokeDasharray:length,strokeDashoffset:length},{strokeDasharray:length,strokeDashoffset:0}],180,'graph-edge');}}
  if(action==='remediation')this.play(document.querySelector('.execution-entry.just-executed'),[{backgroundColor:'#dbe3cc'},{backgroundColor:'transparent'}],220,'operation-result');
  const visible=[...document.querySelectorAll('[data-message-id]')],fresh=visible.filter(el=>!this.seenMessages.has(el.dataset.messageId));
  if(action==='story'&&fresh.length){const group=document.createElement('div');group.className='meaning-part';fresh[0].before(group);for(const el of fresh)group.append(el);this.play(group,[{opacity:.35,transform:'translateY(7px)'},{opacity:1,transform:'translateY(0)'}],190,'story-part');const papers=group.querySelector('.message-attachments');this.play(papers,[{transform:'translateY(6px) rotate(-.3deg)'},{transform:'translateY(0) rotate(0)'}],200,'handed-papers');}
  for(const el of visible)this.seenMessages.add(el.dataset.messageId);
  if(document.querySelector('.paths-stage'))this.pathVisits.add('paths');const selected=document.querySelector('[data-memory][aria-pressed=true]');if(selected)this.seenMemories.add(Number(selected.dataset.memory));
 }
 branches(){for(const path of document.querySelectorAll('.paths-art path')){const length=path.getTotalLength();this.play(path,[{strokeDasharray:length,strokeDashoffset:length},{strokeDasharray:length,strokeDashoffset:0}],850,'paths-branch');}}
 signature(target,trusted){const node=target?.querySelector('.signature-verdict');this.play(node,[{opacity:.4,transform:'translateY(3px)'},{opacity:1,transform:'translateY(0)'}],180,trusted?'signature-confirmed':'signature-result');}
 cipher(delta=1){const row=document.querySelector('#cipher-alphabet tr:last-child'),cell=row?.querySelector('td'),width=cell?.getBoundingClientRect().width||20;this.play(row,[{transform:'translateX('+((((delta+39)%26)-13)*width)+'px)'},{transform:'translateX(0)'}],220,'alphabet-shift');this.play(document.getElementById('cipher-output'),[{opacity:.6},{opacity:1}],180,'cipher-reading');}
 verifyGraph(path,result){
  const edges=result?.trace||path.slice(1).map((to,n)=>({from:path[n],to,valid:true}));
  for(const edge of edges){const line=document.querySelector('.certificate-map line[data-edge-from="'+edge.from+'"][data-edge-to="'+edge.to+'"]');if(!line)continue;line.classList.toggle('edge-failed',!edge.valid);const length=Math.hypot(Number(line.getAttribute('x2'))-Number(line.getAttribute('x1')),Number(line.getAttribute('y2'))-Number(line.getAttribute('y1')));this.play(line,[{strokeDasharray:length,strokeDashoffset:length},{strokeDasharray:length,strokeDashoffset:0}],220,'verified-edge');}
 }
 memory(id){const first=!this.seenMemories.has(id);this.seenMemories.add(id);this.play(document.getElementById('memory-output'),[{opacity:.35,transform:'translateY(7px)'},{opacity:1,transform:'translateY(0)'}],first?290:150,'memory-open');}
 compare(){for(const [n,copy] of [...document.querySelectorAll('.report-copy')].entries())this.play(copy,[{opacity:.55},{opacity:1}],280,'align-copies');for(const row of document.querySelectorAll('.line-changed'))this.play(row,[{backgroundColor:'#e3c8a5'},{backgroundColor:'#f0e6d1'}],230,'comparison-result');}
}
