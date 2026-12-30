import {HolidayLights,renderGarland,readLampPreference} from './holiday-lights.js';
import {NY} from '../content/holiday-writing.js';
import {T} from '../content/scenario-rework.js';
import {syncChat} from '../engine/chat.js';
import {holidayScene,holidayEnabled,holidayItemVisible,parcelStage,setParcelStage,holidayLines,holidayViewed,markHolidayViewed,holidayAvailable,seasonalConversationAllowed,NY_SCENES} from '../engine/holiday.js';
import {SPEAKERS} from '../content/dialogue.js';
import {e} from './html.js';
import {HolidayAudio} from './holiday-audio.js';
import {winterParcel} from './winter-parcel.js';
function noteButton(s,id,subject){
 const def=NY_SCENES[id],seen=holidayViewed(s,id);
 if(!holidayAvailable(s,id,seen))return '';
 const key=seen?'NY.COMMON.REREAD':def.open;
 if(seen&&subject)return '<button type="button" class="holiday-note-button" data-holiday-note="'+id+'" data-holiday-reread aria-label="'+e(NY(key)+' · '+subject)+'">'+e(subject)+'</button>';
 return '<button type="button" class="holiday-note-button" data-holiday-note="'+id+'" '+(seen?'data-holiday-reread ':'')+'data-text-id="'+key+'">'+e(NY(key))+'</button>';
}
function roomNotes(s,archive=false){
 const fresh=[],reread=[];
 for(const [id,label] of [['box','Шкатулка'],['branch','Ветка'],['lights','Гирлянда']]){
  const seen=holidayViewed(s,id);
  if(id==='box'&&(archive||!seen))continue;
  if(archive&&seen){
   if(holidayAvailable(s,id,true))reread.push({id,label});
   continue;
  }
  const html=noteButton(s,id);
  if(html)(seen?reread:fresh).push('<div class="holiday-note-access"><span class="holiday-note-caption">'+label+'</span>'+html+'</div>');
 }
 // The folio needs one action per note. The shared label is never a second control.
 if(archive){
  if(reread.length===1)return fresh.join('')+noteButton(s,reread[0].id);
  if(!reread.length)return fresh.join('');
  return fresh.join('')+'<div class="holiday-reread-group" role="group" aria-labelledby="holiday-reread-title"><span id="holiday-reread-title" data-text-id="NY.COMMON.REREAD">'+e(NY('NY.COMMON.REREAD'))+'</span>'+
   reread.map(({id,label})=>noteButton(s,id,label)).join('')+'</div>';
 }
 return fresh.join('')+(reread.length?'<details class="holiday-reread-drawer"><summary data-text-id="NY.COMMON.REREAD">'+e(NY('NY.COMMON.REREAD'))+'</summary><div class="holiday-reread-list">'+reread.join('')+'</div></details>':'');
}
function seasonalDeskControls(s,data){
 const box=!data.archiveTheme&&holidayItemVisible('musicbox',s,data)&&holidayAvailable(s,'box',holidayViewed(s,'box'))
  ?'<button type="button" id="holiday-musicbox" data-holiday-action="musicbox" data-text-id="NY.BOX.PLAY" aria-expanded="false"><span class="holiday-object-name">'+e(NY('NY.BOX.PLAY'))+'</span></button><span data-holiday-audio-status role="status"></span>':'';
 return '<section class="holiday-desk-tools" aria-label="Сезонные приписки">'+box+'<div class="holiday-room-notes">'+roomNotes(s,data.archiveTheme)+'</div></section>';
}
export function parcelArt(){return '<div class="holiday-parcel" role="img" aria-label="Свёрток"><span class="holiday-parcel-shadow"></span><span class="parcel-envelope"></span><span class="parcel-base"></span><span class="parcel-paper parcel-paper-left"></span><span class="parcel-paper parcel-paper-right"></span><span class="parcel-paper parcel-paper-top"></span><span class="parcel-ribbon parcel-ribbon-horizontal"></span><span class="parcel-ribbon parcel-ribbon-vertical"></span><span class="parcel-bow parcel-bow-left"></span><span class="parcel-bow parcel-bow-right"></span><span class="parcel-knot"></span></div>';}
export function renderHolidayParcel(s){const stage=parcelStage(s);return '<article class="personal-letter holiday-parcel-panel" data-parcel-stage="'+stage+'">'+winterParcel()+'<div data-holiday-envelope-line></div><div class="holiday-parcel-controls">'+(stage<2?'<button type="button" class="primary" id="holiday-parcel-next" data-holiday-action="parcel-next" data-text-id="NY.F.PARCEL.OPEN">'+e(NY('NY.F.PARCEL.OPEN'))+'</button><button type="button" data-holiday-action="parcel-skip" data-text-id="NY.F.PARCEL.SKIP">'+e(NY('NY.F.PARCEL.SKIP'))+'</button>':'<button type="button" class="primary" id="holiday-letter-open" data-holiday-action="letter-open">Открыть письмо</button>')+'</div></article>';}
export function renderDeskParcel(s){const stage=parcelStage(s);return stage>=2?'<button class="desk-object desk-personal" data-open="final-letter"'+(stage>=3?' data-desk-delivery':'')+'><span class="desk-object-title">Этот — тебе</span><span class="desk-fold" aria-hidden="true"></span><span class="desk-object-action">'+(stage>=3?'К вручению':'К конверту')+'</span></button>':'<button type="button" class="desk-holiday-parcel" data-holiday-action="parcel-enter" data-text-id="NY.F.PARCEL.OPEN" data-parcel-stage="'+stage+'">'+parcelArt()+'<span>'+e(NY('NY.F.PARCEL.OPEN'))+'</span></button>';}
function lineMarkup(line){return '<p class="holiday-story-line" data-text-id="'+line.textId+'"><span class="message-author">'+e(SPEAKERS[line.speakerId]?.short||'Армин')+(line.source?' · '+e(line.source):'')+'</span>'+e(line.text)+'</p>';}
export class HolidayController{
 constructor({data,getState,capture,render,persist,music,setSound,openAttachment,showDialog}){
  Object.assign(this,{data,getState,capture,render,persist,music,setSound,openAttachment,showDialog});this.enabled=holidayEnabled(data);this.lit=readLampPreference(document.body.classList.contains('archive-ui'));this.activeScene='';this.pauses=new Set();this.motionQuery=matchMedia('(prefers-reduced-motion: reduce)');this.animations=new Set();this.note=null;this.parcelTimer=0;
  if(!this.enabled)return;
  this.lights=new HolidayLights({lit:this.lit,labels:{off:NY('NY.LIGHTS.BULB.OFF'),on:NY('NY.LIGHTS.BULB.ON')},canAct:()=>this.canAct(),swing:(...args)=>this.animate(...args)});
  this.sound=new HolidayAudio({music,assets:data.holiday.assets,settings:()=>getState().settings,paperAllowed:()=>this.canAct(),allowed:()=>!document.getElementById('app')?.inert&&!getState().paused&&!document.hidden&&!this.pauses.size&&holidayScene(getState())==='desk'&&holidayAvailable(getState(),'box',holidayViewed(getState(),'box')),onChange:()=>this.updateObjects()});
  document.addEventListener('click',event=>this.click(event),true);document.addEventListener('keydown',event=>this.key(event),true);document.addEventListener('visibilitychange',()=>{if(document.hidden)this.pause('hidden');else this.resume('hidden');});this.motionQuery.addEventListener('change',()=>this.syncMotion());document.addEventListener('play',event=>{if(event.target.matches?.('audio[data-voice]'))this.sound.close(false);},true);
 }
 reduced(){return !!this.getState().settings.reducedMotion||this.motionQuery.matches;}
 canAct(){return this.enabled&&!document.getElementById('app')?.inert&&!this.getState().paused&&!document.hidden&&!this.pauses.size&&!document.querySelector('dialog[open]');}
 calm({final=false}={}){const s=this.getState();return this.canAct()&&s.chat.attachment==='desk'&&!this.note&&!document.getElementById('automatic-recap')&&!document.querySelector('.motion-ghost')&&(final?s.finaleConfirmed:seasonalConversationAllowed(s));}
 sceneKey(){const s=this.getState();return (holidayScene(s)||s.chat.attachment||'other')+':'+s.completed.length+':'+s.investigation.events.includes('C1.greeting-answer')+':'+s.branchReady;}
 beforeRender(){if(!this.enabled)return;clearTimeout(this.parcelTimer);this.parcelTimer=0;this.closeNote(false);const next=this.sceneKey();if(next!==this.activeScene){this.activeScene=next;this.sound.close(false);for(const a of this.animations)a.cancel();this.animations.clear();}}
 mount(){
  if(!this.enabled)return;
  const s=this.getState(),scene=holidayScene(s),main=document.getElementById('main');
  const showLights=Boolean(scene&&main&&!(scene==='final-letter'&&parcelStage(s)>=3));
  document.getElementById('app').classList.toggle('holiday-framed',showLights);
  if(!showLights)return;
  if(s.completed.includes(4)&&s.drafts.seasonal?.leviRead!=='1'&&(s.chat.attachment==='levi-order'||[...main.querySelectorAll('.desk-talk p')].some(p=>p.textContent===T('C5.levi')))){s.drafts.seasonal.leviRead='1';this.persist(true);}
  main.classList.add('holiday-scene');
  const rail=document.createElement('div');rail.className='holiday-rail';rail.innerHTML=renderGarland(this.lit,this.lights.labels,{individualOnly:this.data.archiveTheme});
  if(this.data.archiveTheme)(main.querySelector('.night-stage')||main).prepend(rail);
  else main.before(rail);
  this.lights.mount(rail.firstElementChild,main.querySelector('.night-reflections'));
  if(scene==='desk'&&!this.data.archiveTheme)main.querySelector('.desk-voice').insertAdjacentHTML('beforeend',seasonalDeskControls(s,this.data));
  this.updateObjects();this.syncMotion();
  if(scene==='desk'&&s.finaleConfirmed&&!holidayViewed(s,'parcel-arrival'))this.deferArrival();
 }
 deferArrival(){clearTimeout(this.arrivalTimer);const attempt=()=>{if(this.getState().chat.attachment!=='desk')return;if(!this.calm({final:true})){if(this.canAct())this.arrivalTimer=setTimeout(attempt,100);return;}const s=this.getState();if(markHolidayViewed(s,'parcel-arrival')){const talk=document.querySelector('.desk-talk');talk.insertAdjacentHTML('beforeend',holidayLines(s,'parcel-arrival').map(lineMarkup).join(''));this.persist(true);}};this.arrivalTimer=setTimeout(attempt,0);}
 syncMotion(){if(!this.enabled)return;if(!this.getState().paused)this.pauses.delete('manual');for(const root of document.querySelectorAll('.holiday-scene')){root.classList.toggle('holiday-reduced',this.reduced());root.classList.toggle('holiday-suspended',!this.canAct());}if(this.reduced())for(const a of this.animations)a.cancel();}
 pause(reason='connection'){if(!this.enabled)return;this.pauses.add(reason);clearTimeout(this.parcelTimer);this.parcelTimer=0;clearTimeout(this.arrivalTimer);this.closeNote(false);const panel=document.querySelector('[data-parcel-stage]');if(panel)panel.dataset.parcelStage=String(parcelStage(this.getState()));this.sound.close(false);for(const a of this.animations)a.cancel();this.animations.clear();this.syncMotion();}
 resume(reason='connection'){if(!this.enabled)return;this.pauses.delete(reason);this.syncMotion();if(this.getState().chat.attachment==='desk'&&this.getState().finaleConfirmed&&!holidayViewed(this.getState(),'parcel-arrival'))this.deferArrival();}
 settingsChanged({gesture=false}={}){if(!this.enabled)return;this.sound.changed({gesture});this.syncMotion();this.updateObjects();}
 animate(node,frames,options){if(!node||this.reduced()||!this.canAct())return;for(const a of node.getAnimations())a.cancel();const animation=node.animate(frames,options);this.animations.add(animation);void animation.finished.catch(()=>{}).finally(()=>this.animations.delete(animation));}
 updateObjects(){
  if(!this.enabled)return;const box=document.getElementById('holiday-musicbox');if(box){const id=this.sound.open?'NY.BOX.STOP':'NY.BOX.PLAY';box.classList.toggle('is-open',this.sound.open);box.classList.toggle('is-playing',this.sound.playing);box.setAttribute('aria-expanded',String(this.sound.open));box.setAttribute('aria-label',NY(id));box.dataset.textId=id;box.querySelector('.holiday-object-name').textContent=NY(id);}const s=this.getState();const status=document.querySelector('[data-holiday-audio-status]');if(status){const id=this.sound.open?(!s.settings.sound?'NY.BOX.MUTED':this.sound.unavailable||!this.data.holiday.assets.musicBox?'NY.BOX.UNAVAILABLE':null):null;status.textContent=id?NY(id):'';if(id)status.dataset.textId=id;else delete status.dataset.textId;}
 }
 refreshNotes(){const s=this.getState(),notes=document.querySelector('.holiday-room-notes');if(notes){const open=!!notes.querySelector('.holiday-reread-drawer')?.open;notes.innerHTML=roomNotes(s,this.data.archiveTheme);const drawer=notes.querySelector('.holiday-reread-drawer');if(drawer)drawer.open=open;}}
 openNote(id,reread=false){
  const s=this.getState(),folio=this.data.archiveTheme&&(id==='branch'||id==='lights');
  if(folio&&s.chat.attachment==='archive'){
   if(!this.canAct()||!this.showDialog||!seasonalConversationAllowed(s))return false;
   const source=document.querySelector('.af-folder [data-holiday-note="'+id+'"]');
   const lines=holidayLines(s,id,holidayViewed(s,id));
   if(!source||!lines.length)return false;
   source.focus({preventScroll:true});
   if(markHolidayViewed(s,id)){
    source.setAttribute('data-holiday-reread','');
    source.querySelector('span').textContent='Перечитать приписку';
    this.persist(true);
   }
   this.showDialog(id==='branch'?'Ветка':'Гирлянда','<div class="af-reading">'+lines.map(lineMarkup).join('')+'</div>');
   return true;
  }
  // A deliberate click on the live desk may replace a note during the return animation.
  // Keep the stricter calm check for ambient scenes and the music box.
  if(folio?(!this.canAct()||s.chat.attachment!=='desk'||!seasonalConversationAllowed(s)):!this.calm())return false;
  if(!holidayAvailable(s,id,reread)||(!reread&&holidayViewed(s,id)))return false;
  const lines=holidayLines(s,id,reread);
  const main=document.getElementById('main'),voice=main?.querySelector('.desk-voice'),talk=voice?.querySelector('.desk-talk');
  if(!lines.length||!talk)return false;
  if(folio){
   document.getElementById('automatic-recap')?.remove();
   for(const ghost of document.querySelectorAll('.motion-ghost[inert]')){
    for(const animation of ghost.getAnimations())if(animation.id.startsWith('quest:'))animation.finish();
   }
  }
  if(!this.note){
   this.capture();
   this.note={mainTop:main.scrollTop,readingTop:talk.scrollTop};
   for(const part of voice.querySelectorAll('.desk-talk,.desk-reply'))part.hidden=true;
  }
  this.note.id=id;
  this.note.focus=folio?voice.querySelector('[data-holiday-note="'+id+'"]'):document.activeElement;
  const node=document.createElement('section');
  node.className='holiday-note';
  node.setAttribute('aria-label',NY(NY_SCENES[id].open));
  node.innerHTML='<div class="holiday-note-lines">'+lines.map(lineMarkup).join('')+'</div><button type="button" data-holiday-action="note-close" data-text-id="NY.COMMON.CLOSE">'+e(NY('NY.COMMON.CLOSE'))+'</button>';
  const previous=voice.querySelector('.holiday-note');
  if(previous)previous.replaceWith(node);else voice.prepend(node);
  if(markHolidayViewed(s,id)){this.persist(true);this.refreshNotes();}
  node.tabIndex=-1;node.focus({preventScroll:true});node.scrollIntoView({block:'nearest'});
  return true;
 }
 closeNote(focus=true){if(!this.note)return;const prior=this.note;this.note=null;document.querySelector('.holiday-note')?.remove();for(const part of document.querySelectorAll('.desk-talk,.desk-reply'))part.hidden=false;const talk=document.querySelector('.desk-talk'),main=document.getElementById('main');if(talk)talk.scrollTop=prior.readingTop;const drawer=document.querySelector('.holiday-reread-drawer');if(drawer)drawer.open=false;if(main)main.scrollTop=prior.mainTop;if(focus){let target=prior.focus?.isConnected?prior.focus:document.querySelector('[data-holiday-note="'+prior.id+'"]');if(target?.closest('.holiday-reread-drawer'))target=drawer?.querySelector('summary');target?.focus({preventScroll:true});}}
 showEnvelope(){const s=this.getState();if(!document.querySelector('[data-holiday-envelope-line]')||!markHolidayViewed(s,'envelope'))return;const wasEnd=s.presentation.cursor===s.chat.messageIds.length;syncChat(s);if(wasEnd)s.presentation.cursor=s.chat.messageIds.length;document.querySelector('[data-holiday-envelope-line]')?.insertAdjacentHTML('beforeend','<p class="holiday-envelope-line" data-text-id="F.envelope"><span class="message-author">Армин</span>'+e(T('F.envelope'))+'</p>');this.persist(true);}
 finishParcel(){if(!this.canAct())return;const s=this.getState();setParcelStage(s,2);this.capture();this.persist(true);this.render(false,'holiday-unwrapped');this.showEnvelope();document.getElementById('holiday-letter-open')?.focus({preventScroll:true});}
 unwrap(skip=false){if(this.parcelTimer||!this.canAct())return;const s=this.getState();if(!s.finaleConfirmed||s.chat.attachment!=='final-letter'||parcelStage(s)>=2)return;this.sound.rustle();if(skip||this.reduced()){this.finishParcel();return;}setParcelStage(s,1);this.persist(true);const panel=document.querySelector('[data-parcel-stage]');if(panel)panel.dataset.parcelStage='1';this.parcelTimer=setTimeout(()=>{if(!this.canAct())return;const panel=document.querySelector('[data-parcel-stage]');if(panel)panel.dataset.parcelStage='2';this.parcelTimer=setTimeout(()=>{this.parcelTimer=0;this.finishParcel();},660);},300);}
 click(event){
  if(event.target.closest('.holiday-garland'))return;
  const button=event.target.closest('[data-holiday-action],[data-holiday-bulb],[data-holiday-note]');if(!button)return;event.preventDefault();event.stopImmediatePropagation();if(!this.canAct())return;
  if(button.dataset.holidayNote){this.openNote(button.dataset.holidayNote,button.hasAttribute('data-holiday-reread'));return;}
  switch(button.dataset.holidayAction){
   case 'note-close':this.closeNote();break;
   case 'musicbox':if(this.note?.id!=='box'&&!this.calm())return;if(!holidayViewed(this.getState(),'box'))this.openNote('box');this.sound.toggle();break;
   case 'parcel-enter':this.openAttachment('final-letter');this.unwrap();break;
   case 'parcel-next':this.unwrap();break;
   case 'parcel-skip':clearTimeout(this.parcelTimer);this.parcelTimer=0;this.unwrap(true);break;
   case 'letter-open':{const s=this.getState();if(!s.finaleConfirmed||parcelStage(s)!==2)return;this.capture();setParcelStage(s,3);this.persist(true);this.render(false,'holiday-letter-open');const heading=document.querySelector('.personal-letter h2');if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}break;}
  }
 }
 key(event){if(event.key==='Escape'&&this.note){event.preventDefault();event.stopImmediatePropagation();this.closeNote();}}
}
