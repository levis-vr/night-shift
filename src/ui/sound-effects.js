// One optional effects channel; missing assets never fall back to generated sound.
export class PaperSounds{
 constructor({tracks=[],audio,now=()=>performance.now(),gesture=()=>!!globalThis.navigator?.userActivation?.isActive}={}){Object.assign(this,{audio,now,gesture});this.tracks=new Map(tracks.map(t=>[t.id,t]));this.last=-Infinity;this.serial=0;audio.preload='none';audio.loop=false;audio.addEventListener('error',()=>this.stop());}
 stop(){++this.serial;this.audio.pause();}
 play(id,{enabled=false,volume=.35,reduced=false}={}){
  const track=this.tracks.get(id);if(!enabled||reduced||!track||!this.gesture()||this.now()-this.last<180)return false;
  this.stop();const serial=this.serial;this.last=this.now();this.audio.src=track.dataUrl;this.audio.volume=Math.max(0,Math.min(1,volume))*.22;
  try{const result=this.audio.play();result?.catch(()=>{if(serial===this.serial)this.stop();});return true;}catch{this.stop();return false;}
 }
}
export const paperSoundFor=action=>({'order-unfold':'paper','document-open':'paper','document-return':'paper','folder-open':'envelope','personal-open':'envelope','orders-filed':'stamp','case-filed':'stamp','remediation':'stamp'}[action]||'');
