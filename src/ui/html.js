export const e=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const fp=value=>e(String(value).match(/.{1,8}/g)?.join(' ')||value);
export const bytesFromData=url=>Uint8Array.from(atob(url.split(',')[1]),c=>c.charCodeAt(0));
export const decode64=value=>new TextDecoder().decode(Uint8Array.from(atob(value),c=>c.charCodeAt(0)));
export const feedbackSlot=id=>`<p id="${id}" class="feedback" role="status" tabindex="-1" hidden></p>`;
export function clearFeedback(...ids){for(const id of ids){const node=document.getElementById(id);if(node){node.textContent='';node.hidden=true;node.classList.remove('success');}}}
export function focusSection(selector){const node=document.querySelector(selector);if(node){node.setAttribute('tabindex','-1');node.focus({preventScroll:true});node.scrollIntoView({block:'start',behavior:'instant'});}}
