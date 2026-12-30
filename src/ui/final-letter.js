import {NS} from '../content/night-shift-writing.js';
import {brief,paperText} from './night-shift-copy.js';
import {archiveTitle} from './archive-display.js';
import {keepsakeMarkup} from './optional-moments.js';
import {e,decode64,feedbackSlot} from './html.js';
import {finalLetterCheck} from '../engine/state.js';
import {holidayEnabled,parcelStage} from '../engine/holiday.js';
import {renderHolidayParcel} from './holiday.js';

function confirmedDelivery(code){
 return `<section class="final-confirmed" aria-labelledby="contact-confirmed"><div class="delivery-body">
  <h3 id="contact-confirmed" class="final-code-heading" tabindex="-1" data-text-id="NS.F.CODE.TITLE">${e(NS('NS.F.CODE.TITLE'))}</h3>
  <div class="final-code">${e(code)}</div>
  <p data-text-id="NS.F.SEND_NOTE">${e(NS('NS.F.SEND_NOTE'))}</p>
 </div></section>`;
}

export function renderFinalLetter(S,D){
 const result=finalLetterCheck(S,D);
 if(!result.trusted)return '<article class="personal-letter"><h2>Личное письмо</h2><p>Подпись личного письма не подтвердилась. Код пока скрыт.</p><p>'+e(result.reason)+'</p></article>';
 if(holidayEnabled(D)&&S.finaleConfirmed&&parcelStage(S)<3)return renderHolidayParcel(S,D);
 const p=JSON.parse(JSON.parse(decode64(D.epilogueB64)).payload),open=S.drafts.delivery?.open==='1';
 const title=archiveTitle('final-letter',D,'Теперь — тебе');
 const contactHeading=D.archiveTheme?e(paperText('NS.F.CONTACT.TITLE',D)):'Сверь контакт с бумажным листом';
 const contact=`<h3>${contactHeading}</h3>${D.archiveTheme?brief('NS.F.CONTACT.GUIDE','',paperText('NS.F.CONTACT.GUIDE',D)):''}<p class="delivery-contact">${e(p.contact)}</p>`;
 const confirm=`<div class="actions" data-contact-actions><button class="primary" data-action="confirm-contact">${D.archiveTheme?NS('NS.F.CONTACT.MATCH'):'Совпадает'}</button><button data-action="contact-mismatch">Не совпадает</button></div>${feedbackSlot('contact-feedback')}${D.archiveTheme?
   '<button data-action="contact-retry" hidden>'+NS('NS.F.CONTACT.RETRY')+'</button>':''}`;
 const video=S.finaleConfirmed&&/^[a-f0-9]{64}$/.test(D.videoScope)
  ? '<video data-demo-video controls muted playsinline preload="none" aria-label="Видео к письму" style="display:block;width:100%;max-height:60vh;margin:1.25rem 0;background:#211b16;border-radius:6px" src="/api/v1/content/final-video/'+D.videoScope+'/video.mp4"></video>'
  : '';
 const letter=(D.hasKeepsake?'<button type="button" data-read-gift>Перечитать письмо</button>':'<div class="letter-text">'+e(p.letter)+'</div>')+video+keepsakeMarkup(D,true)+D.media.photos.map(photo=>'<figure><img src="'+photo.dataUrl+'" alt="'+e(photo.title)+'"><figcaption>'+e(photo.title)+'</figcaption></figure>').join('')+(D.media.voice?'<audio data-voice controls preload="none" src="'+D.media.voice.dataUrl+'"></audio><details><summary>Текст записанного сообщения</summary><p class="voice-transcript">'+e(D.media.voice.transcript)+'</p></details>':'');
 const state='<footer class="final-state"><h3>История завершена</h3><div class="actions"><button data-open="archive">Перечитать материалы</button><button data-action="export">Сохранить прохождение</button></div></footer>';
 const heading='<span class="document-label">Личное письмо · '+e(p.organizer)+'</span><h2>'+e(title)+'</h2>';
 if(S.finaleConfirmed&&S.finalContactConfirmed){
  return '<article class="personal-letter">'+heading+letter+confirmedDelivery(p.code)+state+'</article>';
 }
 const delivery=D.archiveTheme
  ? `<div class="final-contact-check">${open?'':`<button class="primary" data-action="contact-start" data-text-id="NS.F.CONTACT.OPEN"
     aria-controls="contact-review" aria-expanded="false">${NS('NS.F.CONTACT.OPEN')}</button>`}
    <section id="contact-review" tabindex="-1" class="delivery-body"${open?'':' hidden'}>${contact}${confirm}</section></div>`
  : `<details class="delivery" ${open?'open':''}><summary>Когда будешь готова — контакт и вручение</summary><div class="delivery-body">${contact}${confirm}</div></details>`;
 return '<article class="personal-letter">'+heading+letter+delivery+'</article>';
}
