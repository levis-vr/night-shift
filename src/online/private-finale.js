import {finalLetterCheck} from '../engine/state.js';
import {holidayEnabled,parcelStage} from '../engine/holiday.js';

import {createLetterHost} from './letter/host.js';
export function privateFinale({api,data,sync,onUpdate}) {
 const reader=createLetterHost(api,sync);
 let request, wanted=false, deliveryFromDesk=false;
 // A return from the desk can go straight to delivery. Rereading stays available there.
 document.addEventListener('click',e=>{
  if(e.target.closest?.('[data-open="final-letter"]'))deliveryFromDesk=!!e.target.closest('[data-desk-delivery]');
 },true);
 document.addEventListener('click',e=>{
  if(data.hasKeepsake&&wanted&&e.target.closest?.('[data-read-gift]'))void reader.open();
 });
 const opened=state=>state?.finaleConfirmed&&(!holidayEnabled(data)||parcelStage(state)>=3);

 function clear(){
  reader.close();
  delete data.hasKeepsake;
  delete data.videoScope;
  for(const video of document.querySelectorAll('video[data-demo-video][src]')){
   video.pause();
   video.removeAttribute('src');
   video.load();
  }
  request?.abort();
  request=null;
  for(const photo of data.media.photos)URL.revokeObjectURL(photo.dataUrl);
  data.media.photos=[];
  delete data.epilogueB64;
  delete data.finalLetterLoadState;
 }

 async function load(){
  const connection=sync();
  if(!wanted||request||data.epilogueB64||data.finalLetterLoadState||connection?.phase!=='ready')return;
  const controller=new AbortController();
  request=controller;
  try{
   // The render that opened the letter may have queued the final save in this turn.
   await Promise.resolve();
   if(controller.signal.aborted||!await connection.drain())return;
   const saved=connection.base;
   if(controller.signal.aborted||!opened(saved?.state))return;
   let hasKeepsake=false,videoScope=null;
   const epilogueB64=await api.getFinalLetter(controller.signal,(value,scope)=>{hasKeepsake=value;videoScope=scope;});
   if(!finalLetterCheck(saved.state,{...data,epilogueB64}).trusted)throw Error('Untrusted final letter');
   const photos=await Promise.all((data.privatePhotoIds??[]).map(id=>api.getPrivatePhoto(id,controller.signal)));
   if(controller.signal.aborted||!opened(connection.base?.state)||connection.base?.serverEpoch!==saved.serverEpoch)return;
   data.media.photos=photos.map((blob,index)=>({title:`Личный снимок ${index+1}`,dataUrl:URL.createObjectURL(blob)}));
   data.epilogueB64=epilogueB64;
   data.hasKeepsake=hasKeepsake;
   if(/^[a-f0-9]{64}$/.test(videoScope))data.videoScope=videoScope;
  }catch(error){
   if(controller.signal.aborted)return;
   data.finalLetterLoadState=error.status===403&&error.code==='content_locked'?'pending':'failed';
   controller.abort();
  }finally{
   if(request===controller){
    request=null;
    if(data.epilogueB64||data.finalLetterLoadState)onUpdate();
    if(data.hasKeepsake&&wanted&&!deliveryFromDesk)void reader.open();
   }
  }
 }

 return {
  update(state){
   wanted=state.chat.attachment==='final-letter'&&opened(state);
   if(!wanted){clear();deliveryFromDesk=false;}
   else void load();
  },
  resume(){
   if(!wanted)return;
   if(data.epilogueB64||data.finalLetterLoadState)onUpdate();
   else void load();
  },
  retry(){
   if(!data.finalLetterLoadState)return;
   delete data.finalLetterLoadState;
   onUpdate();
   void load();
  },
  hide:()=>reader.close(),clear
 };
}
