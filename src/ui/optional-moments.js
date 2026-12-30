import {ARCHIVE_NOTES} from '../content/dialogue.js';
import {W} from '../content/warm-moments.js';
import {e} from './html.js';
export function optionalMoments(S,{filed=false}={}){
 const entries=[
  ['warm-two',S.completed.includes(2)],
  ['warm-four',S.completed.includes(4)],
  ['judge-memory',filed&&S.completed.includes(5)],
  ['hange-experiments',S.investigation.events.includes('C6.experiment')],
  ['warm-seven',S.completed.includes(7)&&S.math.plan.executed.includes('F')&&S.incident.oldTokenRejected],
  ['levi-memory',S.completed.includes(7)]
 ];
 return entries.filter(([,open])=>open).map(([id])=>({id,title:ARCHIVE_NOTES[id].title,openId:ARCHIVE_NOTES[id].openId}));
}
export function momentLinks(S,{filed=false}={}){
 return optionalMoments(S,{filed})
  .filter(n=>n.id!=='warm-seven'||['desk','archive'].includes(S.chat.attachment))
  .map(({id,openId,title})=>{
   const label=openId?W(openId):title;
   return '<button data-open="'+e(id)+'"'+(openId?' data-text-id="'+e(openId)+'"':'')+'>'+e(label)+'</button>';
  }).join('');
}
export function momentsMarkup(S){
 return '<section class="optional-moments"><p>Здесь собраны приписки и воспоминания из открытых дел. Загляни, если хочется передохнуть.</p>'+momentLinks(S)+'</section>';
}
export function keepsakeMarkup(D,callback=false){const note=D.keepsake;if(callback||!note?.text||note.preview)return '';return '<aside class="personal-keepsake"><span class="document-label">На обороте конверта</span><p class="handwritten-phrase">'+e(note.text)+'</p><p class="small">Личная приписка. К расследованию и кодам она не относится.</p></aside>';}
