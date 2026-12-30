import {e} from './html.js';
import {amberBulb,amberCableMarkup,amberCableY,amberDrop,amberSwing,amberTone,drawAmberCable} from './amber-garland.js';
const COLORS=['amber','red','green','amber','red','green'];
const LAMP_PREFERENCE='quest:lamp-preference';
const ARCHIVE_PREFERENCE='quest:archive-lamps';
const ARCHIVE_SIZES=[7,8,12,18];
const ARCHIVE_COUNT=ARCHIVE_SIZES.at(-1);
export function readLampPreference(expanded=false){
 const defaults=Array(expanded?ARCHIVE_COUNT:COLORS.length).fill(true);
 try{
  const legacy=sessionStorage.getItem(LAMP_PREFERENCE);
  if(expanded){
   const bits=localStorage.getItem(ARCHIVE_PREFERENCE);
   if(/^[01]{18}$/.test(bits))return [...bits].map(bit=>bit==='1');
  }
  if(/^[01]{6}$/.test(legacy))defaults.splice(0,COLORS.length,...[...legacy].map(bit=>bit==='1'));
 }catch{}
 return defaults;
}
function writeLampPreference(lit){
 const expanded=lit.length===ARCHIVE_COUNT;
 try{(expanded?localStorage:sessionStorage).setItem(expanded?ARCHIVE_PREFERENCE:LAMP_PREFERENCE,lit.map(Number).join(''));}catch{}
}
function lampPosition(index,count){
 const fraction=(index+.5)/count;
 return {x:fraction*100,y:amberCableY(fraction)};
}
function archiveLamp(n){
 const position=ARCHIVE_SIZES.map(count=>{
  const {x,y}=lampPosition(n,count);
  return `--x${count}:${x}%;--y${count}:${y}px`;
 }).join(';')+`;--amber-drop:${amberDrop(n)}px`;
 return {position,art:amberBulb(n)};
}
const lampTone=(n,expanded)=>expanded?'amber-tone-'+amberTone(n):'holiday-'+COLORS[n%COLORS.length];
function mountLightSpots(layer,bulbs,className,id,expanded){
 if(!layer)return [];
 return bulbs.map((bulb,index)=>{
  const spot=document.createElement('span');
  spot.className=className+' '+lampTone(index,expanded);
  spot.dataset[id]=index;spot.style.cssText=bulb.style.cssText;
  layer.append(spot);
  return spot;
 });
}
export function renderGarland(lit,labels,{individualOnly=false}={}){
 const expanded=lit.length===ARCHIVE_COUNT;
 const lamps=lit.map((on,n)=>{
  const key=on?'OFF':'ON';
  const x=(n+.5)/COLORS.length,y=2+83*x*(1-x);
  const {position,art}=expanded?archiveLamp(n):{position:'--lamp-x:'+x*100+'%;--lamp-y:'+y+'px',art:'<svg viewBox="0 0 44 48"><path d="M22 0v10" fill="none" stroke="#737375" stroke-width="1.4"/><path class="lamp-glow" d="M13 22c0-11 18-11 18 0v8a9 9 0 0 1-18 0Z"/><path class="lamp-glass" d="M17 22a5 7 0 0 1 10 0v6a5 7 0 0 1-10 0Z"/><path class="lamp-shine" d="M20 22v5" stroke="#fff4d6" stroke-width="1.2"/><path d="M18 10h8v7h-8z" fill="#807465" stroke="#454248"/></svg>'};
  return '<button type="button" id="holiday-bulb-'+n+'" data-holiday-bulb="'+n+'" class="holiday-bulb '+lampTone(n,expanded)+(on?' is-lit':'')+'" style="'+position+'" data-text-id="NY.LIGHTS.BULB.'+key+'" aria-label="'+e((on?labels.off:labels.on).replace('{n}',String(n+1)))+'" aria-pressed="'+on+'" tabindex="'+(n===0?0:-1)+'"><span class="holiday-hanger" aria-hidden="true">'+art+'</span></button>';
 });
 const cable=expanded?amberCableMarkup:'<path d="M0 3 Q500 51 1000 3" fill="none" stroke="#77736a" vector-effect="non-scaling-stroke"/>';
 return '<div class="holiday-garland'+(expanded?' archive-garland':'')+'" role="group" aria-label="Гирлянда"><svg class="holiday-cable" viewBox="0 0 1000 50" preserveAspectRatio="none" aria-hidden="true"'+(expanded?' data-amber-cord fill="none"':'')+'>'+cable+'</svg><div class="holiday-bulbs" role="toolbar" aria-label="Лампочки">'+lamps.join('')+'</div>'+(individualOnly?'':'<button type="button" class="holiday-all" data-holiday-action="all-lights">'+(lit.some(Boolean)?'Выключить гирлянду':'Включить гирлянду')+'</button>')+'</div>';
}
export class HolidayLights{
 constructor({labels,lit=Array(6).fill(true),canAct=()=>true,swing}={}){this.labels=labels;this.lit=lit;this.canAct=canAct;this.swing=swing;this.root=null;this.animations=new Set();this.query=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');this.query?.addEventListener('change',()=>{if(this.query.matches)for(const a of this.animations)a.cancel();});}
 mount(root,reflectionLayer){
  this.viewport?.disconnect();this.root=root;
  const bulbs=[...root.querySelectorAll('[data-holiday-bulb]')];
  const cable=root.querySelector('[data-amber-cord]');
  let cordWidth=0;
  this.desk=reflectionLayer?.closest('.night-stage');
  let wall;
  if(cable){
   wall=document.createElement('div');wall.className='amber-wall-wash';wall.setAttribute('aria-hidden','true');
   root.prepend(wall);
  }
  this.wallLights=mountLightSpots(wall,bulbs,'amber-wall-light','amberWallLight',true);
  this.reflections=mountLightSpots(reflectionLayer,bulbs,'night-reflection','nightReflection',Boolean(cable));
  const visible=()=>bulbs.filter(bulb=>bulb.getClientRects().length);
  const setTabStop=node=>{for(const bulb of bulbs)bulb.tabIndex=bulb===node?0:-1;};
  root.addEventListener('focusin',event=>{if(bulbs.includes(event.target))setTabStop(event.target);});
  root.addEventListener('click',event=>{
   const button=event.target.closest('[data-holiday-bulb],[data-holiday-action=all-lights]');
   if(!button)return;
   event.preventDefault();event.stopPropagation();if(!this.canAct())return;
   const n=bulbs.indexOf(button);
   if(n>=0){
    this.lit[n]=!this.lit[n];
    const pendant=button.querySelector('.amber-pendant');
    this.sway(pendant||button.querySelector('.holiday-hanger svg'),pendant&&amberSwing);
   }
   else this.lit.fill(!visible().some(bulb=>this.lit[Number(bulb.dataset.holidayBulb)]));
   writeLampPreference(this.lit);this.sync();
  });
  root.addEventListener('keydown',event=>{
   const available=visible(),index=available.indexOf(event.target);
   if(index<0||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)||!this.canAct())return;
   event.preventDefault();event.stopPropagation();
   const next=event.key==='Home'?0:event.key==='End'?available.length-1:(index+(event.key==='ArrowLeft'?-1:1)+available.length)%available.length;
   setTabStop(available[next]);available[next].focus();
  });
  const layout=()=>{
   if(cable){
    const width=root.getBoundingClientRect().width;
    if(width&&width!==cordWidth){drawAmberCable(cable,width);cordWidth=width;}
   }
   const available=visible();
   if(!available.some(node=>node.tabIndex===0))setTabStop(available[0]);
   this.sync();
  };
  this.viewport=new ResizeObserver(layout);
  this.viewport.observe(root);layout();
 }
 sync(){
  if(!this.root)return;
  let visibleCount=0,litCount=0;
  for(const bulb of this.root.querySelectorAll('[data-holiday-bulb]')){
   const index=Number(bulb.dataset.holidayBulb),on=this.lit[index],visible=!!bulb.getClientRects().length;
   for(const spot of [this.wallLights[index],this.reflections[index]]){
    if(spot){spot.hidden=!visible;spot.classList.toggle('is-lit',on);}
   }
   bulb.classList.toggle('is-lit',on);bulb.setAttribute('aria-pressed',String(on));
   bulb.dataset.textId=on?'NY.LIGHTS.BULB.OFF':'NY.LIGHTS.BULB.ON';
   bulb.setAttribute('aria-label',(on?this.labels.off:this.labels.on).replace('{n}',String(index+1)));
   if(visible){visibleCount++;if(on)litCount++;}
  }
  this.desk?.style.setProperty('--night-ambient',String(litCount/Math.max(1,visibleCount)));
  const all=this.root.querySelector('[data-holiday-action=all-lights]');
  if(all)all.textContent=litCount?'Выключить гирлянду':'Включить гирлянду';
 }
 sway(node,motion){const frames=motion?.frames||[{transform:'rotate(0deg)'},{transform:'rotate(9deg)'},{transform:'rotate(-6deg)'},{transform:'rotate(3deg)'},{transform:'rotate(0deg)'}],options=motion?.options||{duration:660,easing:'ease-out'};if(!node)return;if(this.swing){this.swing(node,frames,options);return;}if(this.query?.matches||globalThis.document?.hidden)return;for(const a of node.getAnimations())a.cancel();const a=node.animate(frames,options);this.animations.add(a);void a.finished.catch(()=>{}).finally(()=>this.animations.delete(a));}
}
