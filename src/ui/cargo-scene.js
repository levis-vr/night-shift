import {saveAndExitButton} from '../online/player-controls.js';
import {cargoState} from '../engine/cargo.js';
import {mountCargo} from './cargo-board.js';

export const oldSupply=id=>['relay-original','relay-reserve','r12','AUTH-04','supply-policy','order-registration'].includes(id);
export const cargoRoute=id=>id==='orders-workspace'||id==='trust-graph'||oldSupply(id);
const release='Леви разрешил отправление в Северный двор.';
const waiting='Груз остаётся у штаба до разрешения на выезд.';
const filed='На ящиках груза 04 — герб Северного двора. В утреннем приказе для того же груза указан Восточный.';
export const priorSupply='По проверенным распоряжениям первоначальный адрес поставки 04 — Северный двор.';

export function cargoPage(s,caller,archive){
 const state=cargoState(s);
 const back=caller?'<button type="button" data-action="back-to-caller">'+(archive?'К материалам':'Назад')+'</button>':'';
 const controls='<nav slot="controls" aria-label="Навигация">'+back+'<button type="button" data-action="return-chat">К столу</button>'+
  (state.done?'':'<button type="button" data-open="n17">Записка N-17</button>')+saveAndExitButton+'</nav>';
 const legacy='<article class="cargo-prior">'+controls+'<h1>Поставка 04</h1><p>'+priorSupply+'</p><p>'+(s.incident.oldTokenRejected?release:waiting)+'</p></article>';
 return '<div id="main" class="cargo-scene" data-chapter="1">'+(state.legacy?legacy:'<div id="cargo-host" data-workspace="orders-workspace" tabindex="-1">'+controls+'</div>')+'</div>';
}

export function cargoDesk(host,s,d,handlers,first,justFiled){
 const root=host.attachShadow({mode:'open'});
 const state=cargoState(s);
 root.innerHTML='<style>'+d.cargo.css+'</style>'+d.cargo.markup;
 if(first){
  const note=document.createElement('p');
  note.className='cargo-update';
  note.textContent='Первое дело изменилось. Теперь нужно собрать две партии на складе. Записка и позывной сохранены.';
  root.querySelector('.brief').prepend(note);
 }
 const cleanup=mountCargo(root,{graphics:d.cargo,state,...handlers,
  hold:s.incident.oldTokenRejected?release:waiting,replyText:justFiled?undefined:filed,
  canAdvance:justFiled&&s.completed.length===1});
 if(!state.done)host.focus({preventScroll:true});
 return cleanup;
}
