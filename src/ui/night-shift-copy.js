import {actionText} from './action-labels.js';
import {PAPER_CALLSIGN} from '../content/redesign-callsign.js';
import {NS} from '../content/night-shift-writing.js';
import {e} from './html.js';

export function paperText(id,data){
 const text=NS(id);
 if(data.entryCapability===PAPER_CALLSIGN)return text;
 // In the legacy print set the contact and ROOT are on the invitation sheet.
 return text.replace('На бумажной карте','В бумажном письме')
   .replace('на бумажной карте из конверта','в бумажном письме')
   .replace('на бумажной карте','в бумажном письме')
   .replace('с бумажной карты','из бумажного письма');
}

export function brief(id, speaker = '', text=NS(id)) {
 const credit = speaker ? '<span class="message-author">'+e(speaker)+'</span>' : '';
 return '<div class="investigation-brief" data-text-id="'+id+'">'+credit+
   text.split('\n\n').map(paragraph=>'<p>'+actionText(paragraph)+'</p>').join('')+'</div>';
}
