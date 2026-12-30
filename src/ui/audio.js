// One music element outside render(). Transitions are sequential, never crossfades.
export class SceneAudioController {
  constructor({tracks=[],cues={},audio,onStatus=()=>{},clock=()=>performance.now(),delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))}={}){
    this.tracks=new Map(tracks.map(track=>[track.id,track]));this.cues=cues;
    this.audio=audio;this.onStatus=onStatus;this.clock=clock;this.delay=delay;
    this.sceneId='';this.trackId='';this.cue=null;this.userVolume=.35;this.enabled=false;
    this.ducked=false;this.duckGains=new Map();this.currentGain=0;this.epoch=0;this.positions=new Map();this.error='';this.finished=false;this.transitioning=false;
    audio.preload='none';audio.loop=false;
    audio.addEventListener('error',()=>{this.enabled=false;this.error='Не удалось воспроизвести этот файл. Можно продолжать без музыки.';this.emit();});
    audio.addEventListener('ended',()=>{this.finished=true;this.emit();});
    audio.addEventListener('timeupdate',()=>{
      if(this.activeCue?.end!==null&&this.activeCue?.end!==undefined&&audio.currentTime>=this.activeCue.end){audio.pause();this.finished=true;this.emit();}
    });
    audio.addEventListener('loadedmetadata',()=>{
      if(this.activeCue&&Number.isFinite(audio.duration)&&this.activeCue.start>=audio.duration){
        audio.pause();this.enabled=false;this.error='Начало музыкального фрагмента находится за пределами файла. Прохождение доступно без музыки.';this.emit();
      }
    });
    for(const type of ['playing','pause'])audio.addEventListener(type,()=>this.emit());
  }
  snapshot(){return {sceneId:this.sceneId,trackId:this.trackId,title:this.tracks.get(this.trackId)?.title||'',available:!!this.tracks.get(this.cue?.trackId),playing:!this.audio.paused,enabled:this.enabled,volume:this.userVolume,ducked:this.ducked,finished:this.finished,transitioning:this.transitioning,error:this.error,currentTime:this.audio.currentTime||0};}
  emit(){this.onStatus(this.snapshot());}
  applyGain(value=this.currentGain){this.currentGain=Math.max(0,Math.min(1,value));this.audio.volume=this.currentGain*this.userVolume*Math.min(1,...this.duckGains.values());}
  async fadeTo(target,ms,epoch){
    const from=this.currentGain,start=this.clock();
    if(!ms){this.applyGain(target);return epoch===this.epoch;}
    for(;;){
      if(epoch!==this.epoch)return false;
      const ratio=Math.min(1,(this.clock()-start)/ms);
      this.applyGain(from+(target-from)*ratio);
      if(ratio===1)return true;
      await this.delay(40);
    }
  }
  remember(){if(this.trackId&&!this.finished)this.positions.set(this.trackId,this.audio.currentTime||0);}
  async setScene(sceneId){
    if(sceneId===this.sceneId)return;
    const epoch=++this.epoch,previous=this.cue;
    this.sceneId=sceneId;this.cue=this.cues[sceneId]||{trackId:null,gain:0,transition:0,start:0,end:null};
    const track=this.tracks.get(this.cue.trackId);this.error='';
    if(track&&track.id===this.trackId&&previous?.start===this.cue.start&&previous?.end===this.cue.end){
      if(!this.audio.paused)await this.fadeTo(this.cue.gain,this.cue.transition,epoch);
      this.emit();return;
    }
    this.transitioning=true;this.emit();
    if(!this.audio.paused&&!(await this.fadeTo(0,this.cue.transition,epoch)))return;
    if(epoch!==this.epoch)return;
    this.remember();this.audio.pause();this.trackId=track?.id||'';this.finished=false;
    if(!track){this.activeCue=null;this.audio.removeAttribute('src');this.audio.load();this.transitioning=false;this.emit();return;}
    this.activeCue=this.cue;this.audio.src=track.dataUrl;this.applyGain(0);
    const position=this.positions.get(track.id),start=this.cue.start;
    this.audio.currentTime=position!==undefined&&position>=start&&(this.cue.end===null||position<this.cue.end)?position:start;
    this.transitioning=false;this.emit();
    if(this.enabled)await this.play(epoch);
  }
  async play(epoch=this.epoch){
    if(!this.trackId)return false;
    if(Number.isFinite(this.audio.duration)&&this.cue.start>=this.audio.duration){this.enabled=false;this.error='Начало музыкального фрагмента находится за пределами файла. Прохождение доступно без музыки.';this.emit();return false;}
    try{
      if(this.finished){this.audio.currentTime=this.cue.start;this.finished=false;}
      await this.audio.play();
      if(epoch!==this.epoch)return false;
      await this.fadeTo(this.cue.gain,this.cue.transition,epoch);this.emit();return true;
    }catch{
      if(epoch===this.epoch){this.enabled=false;this.error='Нажми «Продолжить музыку». Браузер ждёт твоего действия или не поддерживает файл.';this.emit();}
      return false;
    }
  }
  async enable(){
    this.enabled=true;this.error='';
    if(this.transitioning){this.emit();return false;}
    if(this.tracks.has(this.cue?.trackId)&&(this.trackId!==this.cue.trackId||this.activeCue?.start!==this.cue.start||this.activeCue?.end!==this.cue.end)){
      const desired=this.sceneId;this.sceneId='';await this.setScene(desired);return !this.audio.paused;
    }
    if(!this.trackId){this.emit();return false;}
    return this.play();
  }
  async preview(id){if(!this.tracks.has(id))return false;const scene='preview-'+id;this.cues[scene]={trackId:id,gain:.3,transition:600,start:0,end:null};this.enabled=false;await this.setScene(scene);return this.enable();}
  pause(){++this.epoch;this.remember();this.enabled=false;this.audio.pause();this.transitioning=false;this.emit();}
  setVolume(value){if(!Number.isFinite(value))return;const volume=Math.max(0,Math.min(1,value));if(volume===this.userVolume)return;this.userVolume=volume;this.applyGain();this.emit();}
  duck(value,reason='voice',gain=.12){const next=Math.max(0,Math.min(1,gain));if(value&&this.duckGains.get(reason)===next||!value&&!this.duckGains.has(reason))return;if(value)this.duckGains.set(reason,next);else this.duckGains.delete(reason);this.ducked=this.duckGains.has('voice');this.applyGain();this.emit();}
  reset(){this.pause();this.positions.clear();this.sceneId='';this.trackId='';this.cue=null;this.activeCue=null;this.audio.removeAttribute('src');this.audio.load();this.error='';this.finished=false;this.emit();}
}
