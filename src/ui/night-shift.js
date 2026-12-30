import {artSource} from './art.js';
import {wallsInset} from '../content/map.js';
import {RD} from '../content/redesign-writing.js';
import {NS} from '../content/night-shift-writing.js';
import {e} from './html.js';

export function nightShiftDesk({stage, callsign, portrait, conversation, reply, holdTitle}) {
 const address=e(RD('RD.NAME.PREVIEW').replace('{callsign}',()=>callsign));
 const greeting=stage==='greeting', sealed=stage==='case-closed';
 const action=greeting?'data-open="HOLD-04" data-text-id="RD.HOLD.OPEN"':sealed?'data-action="opening-case" data-text-id="OPEN.S3.CASE"':'data-open="n17"';
 const caption=greeting?RD('RD.HOLD.OPEN'):sealed?NS('NS.OPEN.ACTION'):'Открыть записку';
 // The inset shows the headquarters and walls only. No post, route or puzzle value is exposed here.
 return `<main id="main" class="scene scene-desk scene-night-shift" data-chapter="1" data-desk-stage="${stage}">
  <div class="night-stage">
   <div class="night-reflections" aria-hidden="true"></div>
   <div class="night-room">
    <header class="night-heading">
     <h1>Ночная смена<br>в штабе</h1>
    </header>
    <div class="night-case">
     <span class="night-map-shadow" aria-hidden="true"></span>
     <div class="night-map" aria-hidden="true">${wallsInset()}</div>
     <button type="button" id="night-envelope" class="night-envelope" tabindex="0" aria-labelledby="night-envelope-label" aria-describedby="night-envelope-address" ${action}>
      <span class="night-envelope-shadow" aria-hidden="true"></span>
      <span class="night-envelope-paper">
       <span class="night-envelope-seam" aria-hidden="true"></span><span class="night-envelope-stamp" aria-hidden="true"><svg viewBox="0 0 62 62" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
          <circle cx="31" cy="31" r="27"/><circle cx="31" cy="31" r="23" stroke-dasharray="1 3"/>
          <path d="m31 10 4 17 17 4-17 4-4 17-4-17-17-4 17-4zM17 17l9 6m19-6-9 6M17 45l9-6m19 6-9-6"/>
          <path d="M31 10v21l4-4zM31 52V31l-4 4z" fill="currentColor"/>
        </svg></span>
       <span id="night-envelope-address" data-text-id="RD.NAME.PREVIEW">${address}</span>
      </span>
      <span class="night-envelope-caption" id="night-envelope-label">${e(caption)}</span>
     </button>
    </div>
    <aside class="desk-voice night-voice">
     <img ${artSource(portrait,'portrait')} alt="" width="42" height="46">
     <div class="desk-talk" id="chat-log" tabindex="0" aria-label="Текущий разговор">${conversation}</div>
     ${greeting?'<div class="desk-reply">'+reply+'</div>':''}
    </aside>
    <nav class="night-links" aria-label="Стол Армина">
     <button type="button" data-open="archive">Все материалы</button>
    </nav>
   </div>
  </div>
 </main>`;
}
