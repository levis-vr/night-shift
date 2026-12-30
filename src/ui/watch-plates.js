// Read-only views of already accessible evidence. No story events, storage or navigation.
import {auditComparison} from '../engine/investigation.js';
import {auditSourceTrusted} from './new-player-clarity.js';
import {OLD_RULE,parseFormula,evaluateFormula} from '../math/logic.js';
import {e} from './html.js';

export const editions=[
 ['Два больших герба','Два конверта с алой и зелёной печатями'],
 ['Следы на снегу','Зимняя дорога вдоль стены и сторожевые башни'],
 ['Книжка Ханджи','Раскрытый полевой блокнот с зарисовками и цветком'],
 ['Две копии','Донесения под увеличительным стеклом'],
 ['События одного утра','Часы на фоне арки Центрального архива'],
 ['Старый вход','Ключ в приоткрытой двери хранилища'],
 ['Снова на связи','Распределительный щит с лампами и проводами'],
 ['Последняя записка','Светящееся дерево на заснеженном поле'],
 ['Рассвет','Свёрток у окна на рассвете']
];
export function node(tag,name='',text){
 const el=document.createElement(tag);el.className=name;
 if(text!=null)el.textContent=text;
 return el;
}
export function imageCell(n){
 const picture=node('span','nw-art');
 picture.dataset.watchArt='plate-'+String(n).padStart(2,'0');
 return picture;
}
function toggle(label,reset,onChange){
 const button=node('button','nw-toggle',label);
 button.type='button';button.setAttribute('aria-pressed','false');
 button.addEventListener('click',event=>{
  event.stopPropagation();
  const active=button.getAttribute('aria-pressed')!=='true';
  button.textContent=active?reset:label;
  button.setAttribute('aria-pressed',String(active));onChange(active);
 });
 return button;
}
function optic(pic,x,y,r){
 const lens=node('span','nw-lens');
 // Position against the plate's border box. The centre of the optic and
 // its sampled pixel coincide, even as the book and border change size.
 const scale=2/r;
 const align=point=>(scale*point-.5)/(scale-1)*100+'%';
 Object.assign(lens.style,{left:(x-r/2)*100+'%',top:(y-r/2)*100+'%',width:r*100+'%',
  backgroundSize:scale*100+'% auto',backgroundPosition:align(x)+' '+align(y)});
 pic.append(lens);
}
function trail(pic,posts){
 if(!posts.length)return;
 const points=[[47,82],[80,60],[57,46]];
 const paths=['M42 99 Q42 92 47 82','M47 82 C51 67 74 68 80 60','M80 60 C86 51 65 50 57 46'];
 // Each footprint belongs to a position in the draft, even if it is later rejected.
 const ink=posts.map((post,i)=>`<path d="${paths[i]}" class="nw-foot"/><circle cx="${points[i][0]}" cy="${points[i][1]}" r="6.4"/><text x="${points[i][0]}" y="${points[i][1]+2.1}">${e(post)}</text>`);
 pic.insertAdjacentHTML('beforeend',`<svg class="nw-trace" viewBox="0 0 100 100">${ink.join('')}</svg>`);
 pic.dataset.posts=posts.join(' ');
}
function scales(S,D){
 if(S.investigation.auditPair.length!==2)return;
 const {comparable,gap,minimum}=auditComparison(S,D);
 if(!comparable||!Number.isFinite(gap)||!(minimum>0)||!auditSourceTrusted(S,D,'travel-sheet'))return;
 const box=node('div','nw-scales');
 const max=Math.max(gap,minimum);
 for(const [title,minutes] of [['Между записями',gap],['На дорогу не менее',minimum]]){
  const line=node('div','nw-reading');
  const label=node('span','',title);
  const number=node('strong','',minutes+' мин.');
  const track=node('div','nw-track'),bar=node('i');
  bar.style.width=minutes/max*100+'%';bar.dataset.minutes=minutes;
  track.append(bar);line.append(label,number,track);box.append(line);
 }
 return box;
}
function wiring(pic,plan){
 const points=[[20.86,30.92],[33.24,31.97],[43.86,32.98],[52.69,33.57],[60.46,34.83],[67.09,35.79]];
 const order=plan.executed;
 for(const [idx,[left,top]] of points.entries()){
  const lamp=node('i','nw-contact'+(idx<order.length?' lit':''));
  lamp.style.width=[5.55,5.05,4.52,4.15,3.8,3.48][idx]+'%';
  lamp.style.left=left+'%';lamp.style.top=top+'%';
  if(order[idx])lamp.dataset.receipt=order[idx];
  pic.append(lamp);
 }
 if(order.length){
  const wire=node('span','nw-circuit');
  wire.innerHTML=`<svg viewBox="0 0 100 100"><path pathLength="6" stroke-dasharray="${order.length} 6" d="M32.4 55.9 C44.3 60.8 40.9 79.45 51.1 86.33 C60.8 93.3 74.4 90.2 86 88.44 C91.1 87.78 95.56 87 100 86.67"/></svg>`;
  pic.append(wire);
 }
}
function thread(pic,S){
 const length=S.finaleConfirmed?1:S.branchReady ? .86 : S.investigation.events.includes('C8.checked') ? .65 : .28;
 pic.insertAdjacentHTML('beforeend',`<svg class="nw-thread" viewBox="0 0 100 100"><path pathLength="1" stroke-dasharray="${length} 1" d="M31 100 C41 92 79 90 61 85 C43 82 42 79 56 76 Q64 74 51 68 C49 64 54 55 51 48 Q49 46 55 41 T63 34 Q67 30 73 30 L79 26"/></svg>`);
}
function doorPhase(S){
 if(S.investigation.legacyTested&&S.math.logic.counterexample&&!S.investigation.events.includes('C6.tried'))return 'open';
 if(S.investigation.events.includes('C6.tried'))return evaluateFormula(parseFormula(OLD_RULE),S.math.logic.experiment)?'open':'closed';
 return S.investigation.events.includes('C6.linked')?'key':S.facts.includes('backup-open')?'found':'idle';
}
export function printScene(n,S,D,{small=false}={}){
 const mount=node('div','nw-print'+(small?' nw-mini':''));
 const picture=node('div','nw-plate');
 picture.dataset.scene=n;picture.setAttribute('role','img');
 if(n===1&&D.archiveTheme&&D.cargo?.imgs?.[0]){
  const lid=node('img','nw-art');
  lid.alt='';lid.draggable=false;lid.src='data:image/webp;base64,'+D.cargo.imgs[0];
  lid.style.width=lid.style.height='100%';
  picture.setAttribute('aria-label','Крышка ящика с фрагментом герба');
  picture.append(lid);mount.append(picture);
  return mount;
 }
 picture.setAttribute('aria-label',editions[n-1][1]);
 picture.append(imageCell(n));mount.append(picture);
 if(n===1||n===3){
  if(n===1){optic(picture,.390,.397,.407);optic(picture,.708,.645,.38);}
  else optic(picture,.666,.518,.60);
  mount.append(toggle(n===1?'Рассмотреть печати':'Приглядеться','Отложить лупу',on=>picture.classList.toggle('magnified',on)));
 }
 if(n===2)trail(picture,S.investigation.posts);
 if(n===4&&S.facts.includes('comparison')){
  picture.append(node('span','nw-proof',S.drafts.comparison?.manifest==='1'?'C-04 · Опись открыта':'C-04 · Различия отмечены'));
 }
 if(n===5){
  const times=scales(S,D);
  if(times){mount.append(times);picture.classList.add('nw-time');}
 }
 if(n===6){
  picture.dataset.door=doorPhase(S);
  picture.append(node('span','nw-ray'));
 }
 if(n===7){
  wiring(picture,S.math.plan);
  if(S.math.plan.executed.length&&!small)mount.append(node('div','nw-badge','Квитанции · '+S.math.plan.executed.join('  →  ')));
 }
 if(n===8)thread(picture,S);
 return mount;
}

// Reading aid only. Copy the text that is already displayed, never run compare or mark evidence.
function tracingTable(area){
 const pair=area.querySelector('.report-pair');
 if(!pair)return;
 const groups=['a','b'].map(id=>[...pair.querySelectorAll('[data-report-scroll='+id+'] li')]);
 if(!groups[0].length||groups[0].length!==groups[1].length)return;
 const overlay=node('section','nw-lightbox');
 overlay.hidden=true;
 const label=node('label','nw-transparency');
 const range=node('input');range.type='range';range.min='0';range.max='100';range.value='50';
 range.setAttribute('aria-label','Прозрачность копии A');
 label.append(node('span','','Копия A'),range,node('span','','Копия B'));
 const lines=node('div','nw-transcript');lines.tabIndex=0;
 lines.setAttribute('aria-label','Совмещённые строки донесений');
 for(const [idx,a] of groups[0].entries()){
  const row=node('div','nw-overprint');
  const number=a.querySelector('.line-number')?.textContent||String(idx+1);
  row.append(node('span','',number));
  for(const copy of [a,groups[1][idx]])row.append(node('span','',copy.querySelector('div')?.textContent||''));
  lines.append(row);
 }
 const blend=()=>{
  lines.style.setProperty('--copy-b',range.value/100);
  range.setAttribute('aria-valuetext','A '+(100-range.value)+'%, B '+range.value+'%');
 };
 range.addEventListener('input',event=>{event.stopPropagation();blend();});
 range.addEventListener('change',event=>event.stopPropagation());blend();
 const control=toggle('Совместить на просвет','Развести листы',on=>{overlay.hidden=!on;pair.hidden=on;});
 control.setAttribute('aria-controls','nw-lightbox');overlay.id='nw-lightbox';
 overlay.append(label,lines);pair.before(overlay);
 area.querySelector('.material-heading .inline-actions')?.append(control);
 if(!control.isConnected)overlay.before(control);
}
export function instrumentViews(main,S,D){
 const panel=main.querySelector('[data-workspace]');
 if(!panel)return;
 const mini=n=>printScene(n,S,D,{small:true});
 switch(panel.dataset.workspace){
  case 'map':{
   panel.querySelector('.atlas-photo')?.append(mini(2));
   const filed=panel.querySelector('.case-finished');
   if(filed)panel.querySelector('.atlas-east')?.append(filed);
   break;
  }
  case 'comparison':{
   const compare=panel.querySelector('.comparison-workspace');
   if(compare)tracingTable(compare);break;
  }
  case 'audit-log':
   for(const readout of panel.querySelectorAll('.time-comparison')){
    const chart=scales(S,D);
    if(chart){chart.setAttribute('aria-hidden','true');readout.append(chart);}
   }
   break;
  case 'portal-workspace':{
   const form=panel.querySelector('#legacy-form');
   if(form){
    const lens=mini(6);
    form.prepend(lens);
    form.addEventListener('nw-access',event=>{lens.firstChild.dataset.door=event.detail===null?'idle':event.detail?'open':'closed';});
    form.addEventListener('input',()=>{lens.firstChild.dataset.door='idle';});
   }
   break;
  }
  case 'recovery-plan':panel.querySelector('.recovery-workspace .material-heading')?.prepend(mini(7));break;
  case 'n17':if(S.completed.length>=7)panel.querySelector('.note-investigation')?.prepend(mini(8));break;
  case 'paths-workspace':{
   const table=panel.querySelector('.paths-first-table');
   if(table){
    const stitch=node('span','nw-stitch');
    stitch.setAttribute('aria-hidden','true');
    stitch.innerHTML='<svg class="nw-thread" viewBox="0 0 300 18" preserveAspectRatio="none"><path d="M1 14 C41 -8 140 25 183 8 S238 19 299 4"/></svg>';
    table.before(stitch);
   }
   break;
  }
 }
}
