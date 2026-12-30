// Optional object audio, separate from the scene soundtrack and voice channel.
export class HolidayAudio{
 constructor({music,assets={},settings,allowed=()=>true,paperAllowed=allowed,onChange=()=>{}}){Object.assign(this,{music,assets,settings,allowed,paperAllowed,onChange});this.open=false;this.playing=false;this.unavailable=false;this.epoch=0;this.mixEpoch=0;this.boxFrame=0;this.mixFrame=0;this.audio=new Audio();this.paper=new Audio();this.audio.id='holiday-musicbox-audio';this.paper.id='holiday-paper-audio';for(const a of [this.audio,this.paper]){a.preload='none';a.loop=false;a.hidden=true;document.body.append(a);}this.audio.addEventListener('ended',()=>{this.playing=false;this.restoreMix(true);this.onChange();});this.audio.addEventListener('error',()=>{this.unavailable=true;this.stop(false);});}
 volume(){return Math.max(0,Math.min(1,this.settings().volume))*.38;}
 fadeBox(target,ms,done){cancelAnimationFrame(this.boxFrame);const from=this.audio.volume,start=performance.now(),epoch=this.epoch;const frame=()=>{if(epoch!==this.epoch)return;const p=ms?Math.min(1,(performance.now()-start)/ms):1;this.audio.volume=from+(target-from)*p;if(p<1)this.boxFrame=requestAnimationFrame(frame);else done?.();};frame();}
 mix(target,animate,release=false){cancelAnimationFrame(this.mixFrame);const epoch=++this.mixEpoch,from=this.music.duckGains?.get('holiday-box')??1,start=performance.now();const frame=()=>{if(epoch!==this.mixEpoch)return;const p=animate?Math.min(1,(performance.now()-start)/280):1;this.music.duck(true,'holiday-box',from+(target-from)*p);if(p<1)this.mixFrame=requestAnimationFrame(frame);else if(release)this.music.duck(false,'holiday-box');};frame();}
 restoreMix(animate){this.mix(1,animate,true);}
 async play(){
  if(!this.open||!this.allowed()||!this.settings().sound||!this.assets.musicBox)return;
  this.unavailable=false;const epoch=++this.epoch;this.audio.pause();this.audio.src=this.assets.musicBox;this.audio.currentTime=0;this.audio.volume=0;this.mix(.22,true);
  try{await this.audio.play();if(epoch!==this.epoch)return;this.playing=true;this.fadeBox(this.volume(),200);this.onChange();}catch{if(epoch===this.epoch){this.unavailable=true;this.playing=false;this.restoreMix(false);this.onChange();}}
 }
 toggle(){this.open=!this.open;if(this.open)void this.play();else this.stop(true);this.onChange();}
 stop(animate=false){++this.epoch;this.playing=false;this.fadeBox(0,animate?85:0,()=>{this.audio.pause();this.audio.currentTime=0;});this.paper.pause();this.restoreMix(animate);this.onChange();}
 close(animate=false){this.open=false;this.stop(animate);}
 changed({gesture=false}={}){if(!this.settings().sound||!this.allowed())this.stop(false);else if(this.playing)this.fadeBox(this.volume(),80);else if(gesture&&this.open)void this.play();this.onChange();}
 rustle(){if(!this.paperAllowed()||!this.settings().sound||!this.assets.paper)return;this.paper.pause();this.paper.src=this.assets.paper;this.paper.currentTime=0;this.paper.volume=Math.min(1,this.settings().volume)*.35;void this.paper.play().catch(()=>{});}
 dispose(){this.close(false);cancelAnimationFrame(this.boxFrame);cancelAnimationFrame(this.mixFrame);this.audio.remove();this.paper.remove();}
}
