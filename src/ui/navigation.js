import {auditStage,auditStages} from '../engine/investigation.js';
// A history entry describes a place, never a snapshot of progress.
export function routeFromState(s) {
  if (!s.started) return {view:'entry'};
  return s.chat.attachment ? {view:'item',id:s.chat.attachment,...(s.chat.attachment==='portal-workspace'?{stage:s.investigation.portalStage}:s.chat.attachment==='audit-log'?{stage:auditStage(s)}:{})} : {view:'chat'};
}
export function routeHash(route) {
  return '#quest/'+(route.view==='item'?'item/'+encodeURIComponent(route.id)+(route.stage?'/'+route.stage:''):route.view==='dialog'?'dialog/'+encodeURIComponent(route.id):route.view==='entry'?'entry':'chat');
}
export function parseRoute(hash) {
  if(hash==='#quest/entry')return {view:'entry'};
  if(hash==='#quest/chat'||!hash)return {view:'chat'};
  const match=/^#quest\/(item|dialog)\/([^/]+)(?:\/([1-4]))?$/.exec(hash);
  if(!match)return null;
  try{return {view:match[1],id:decodeURIComponent(match[2]),...(match[3]?{stage:Number(match[3])}:{})};}catch{return null;}
}
export function permittedRoute(route,s,allowed) {
  if(route?.view==='dialog'&&route.base)return {...route,base:permittedRoute(route.base,s,allowed)};
  if(!s.started)return {view:'entry'};
  if(route?.view==='item'&&allowed.includes(route.id)){
    if(route.id==='audit-log'){
      if(!route.stage)return {...route,stage:auditStage(s)};
      const stages=auditStages(s);
      // A history entry can still point at the report after its time pair changed.
      if(route.stage===4&&!stages[3]&&stages[2])return {...route,stage:3};
      return {...route,stage:stages[route.stage-1]?route.stage:1};
    }
    if(route.id==='portal-workspace'&&route.stage){const stage=route.stage,ok=stage===1||stage===2&&s.facts.includes('backup-open')||stage===3&&s.investigation.events.includes('C6.linked')||stage===4&&s.math.logic.counterexample;return {...route,stage:ok?stage:1};}
    return route;
  }
  return {view:'chat'};
}
export class QuestNavigation {
  constructor({window:win,buildId,state,allowed,capture,apply,focus=()=>null}) {
    Object.assign(this,{win,buildId,state,allowed,capture,apply,focus});
    this.epoch=0;this.restoring=false;this.last='';
    this.onPop=()=>this.restore();
    win.addEventListener('popstate',this.onPop);
    // Safari also emits hashchange for a pop. Ignore the duplicate route.
    win.addEventListener('hashchange',this.onPop);
  }
  entry(route){return {quest:true,buildId:this.buildId,epoch:this.epoch,route,chatScroll:this.state().chat.scrollTop,focus:this.focus()};}
  start(){
    const parsed=parseRoute(this.win.location.hash);
    // Dialog contents are ephemeral. A reload resumes their saved calling document.
    const route=permittedRoute(parsed?.view==='dialog'?routeFromState(this.state()):parsed||routeFromState(this.state()),this.state(),this.allowed());
    this.current=route;this.win.history.replaceState(this.entry(route),'',routeHash(route));this.last=routeHash(route);this.apply(route,{initial:true});
  }
  remember(){
    this.capture();
    const route=this.current||routeFromState(this.state());
    this.win.history.replaceState({...this.entry(route),from:this.win.history.state?.from||null},'',routeHash(route));this.last=routeHash(route);
  }
  go(route,{replace=false}={}){
    if(this.restoring)return;
    this.remember();
    const next=permittedRoute(route,this.state(),this.allowed()),hash=routeHash(next);
    if(hash===this.last){this.apply(next,{});return;}
    this.win.history[replace?'replaceState':'pushState']({...this.entry(next),from:replace?this.win.history.state?.from||null:this.current},'',hash);this.last=hash;this.current=next;
    this.apply(next,{});
  }
  restore(){
    const hash=this.win.location.hash;if(hash===this.last)return;
    this.capture();this.restoring=true;
    try{
      const h=this.win.history.state;
      const valid=h?.quest&&h.buildId===this.buildId&&h.epoch===this.epoch;
      const route=permittedRoute(valid?h.route:parseRoute(hash),this.state(),this.allowed());
      if(valid&&Number.isFinite(h.chatScroll)&&route.view==='chat')this.state().chat.scrollTop=h.chatScroll;
      this.last=routeHash(route);
      this.current=route;
      // Invalid/deep links are replaced, never bounced with another Back entry.
      if(this.last!==hash||!valid)this.win.history.replaceState(this.entry(route),'',this.last);
      this.apply(route,{history:true,focus:valid?h.focus:null});
    }finally{this.restoring=false;}
  }
  reset(){this.epoch++;const route=routeFromState(this.state());this.current=route;this.win.history.replaceState(this.entry(route),'',routeHash(route));this.last=routeHash(route);}
  hasCaller(){
    const h=this.win.history.state;
    if(!h?.quest||h.buildId!==this.buildId||h.epoch!==this.epoch||!h.from||
       h.route?.view!=='item'||routeHash(h.route)!==this.win.location.hash)return false;
    const from=h.from;
    if(from.view==='chat'||from.view==='dialog')return true;
    // The existing desk button already covers this destination.
    return from.view==='item'&&from.id!=='desk'&&this.allowed().includes(from.id);
  }
  backToCaller(){
    if(!this.hasCaller())return false;
    this.win.history.back();
    return true;
  }
  dispose(){this.win.removeEventListener('popstate',this.onPop);this.win.removeEventListener('hashchange',this.onPop);}
}
