export const MUSIC_FILES = [
  {id:'opening',title:'Второй опенинг первого сезона',path:'personal-assets/music/opening-2.mp3'},
  {id:'memory',title:'Call of Silence',path:'personal-assets/music/call-of-silence.mp3'},
  {id:'interference',title:'The Rumbling',path:'personal-assets/music/the-rumbling.mp3'},
  {id:'letter',title:'Akuma no Ko',path:'personal-assets/music/akuma-no-ko.mp3'}
];
// Start/end are provisional until the organizer's actual files have been listened to.
export const MUSIC_SCENES = {
  entry:{trackId:'opening',gain:.20,transition:900,start:0,end:null},
  operation:{trackId:'opening',gain:.10,transition:900,start:0,end:null},
  memory:{trackId:'memory',gain:.15,transition:1000,start:0,end:null},
  investigation:{trackId:null,gain:0,transition:900,start:0,end:null},
  recovery:{trackId:null,gain:0,transition:900,start:0,end:null},
  'recovery-done':{trackId:'interference',gain:.15,transition:1000,start:0,end:24},
  paths:{trackId:'letter',gain:.18,transition:1200,start:0,end:null},
  letter:{trackId:'letter',gain:.12,transition:1200,start:0,end:null}
};
export const SCENE_NAMES = {entry:'Штаб разведкорпуса',operation:'Ночной склад',memory:'Записки и воспоминания',investigation:'Расследование доступа',recovery:'Восстановление', 'recovery-done':'Проверка завершена',paths:'Пути',letter:'Личное письмо'};
export function musicScene(state){
  if(!state.started)return 'entry';
  if(state.chat.attachment==='final-letter')return 'letter';
  if(state.chat.attachment==='paths-workspace'&&state.branchReady)return 'paths';
  if(state.chat.attachment==='cipher-lab'||state.chat.attachment==='cipher-note'||state.chat.attachment==='hange-note'||state.chat.attachment==='comparison'||state.chat.attachment==='archive')return 'memory';
  if(state.finaleConfirmed)return 'letter';
  if(state.incident.oldTokenRejected&&!state.branchReady)return 'recovery-done';
  if(state.completed.length>=6)return 'recovery';
  if(state.completed.length>=4)return 'investigation';
  if(state.completed.length>=2)return 'memory';
  return 'operation';
}
export function normalizeMusicScenes(config={},tracks=[]){
  if(!config||typeof config!=='object'||Array.isArray(config))throw new Error('musicScenes должен быть объектом назначений сцен.');
  const cues=structuredClone(MUSIC_SCENES),ids=new Set(tracks.map(track=>track.id));
  for(const [scene,entry] of Object.entries(config)){
    if(!Object.hasOwn(cues,scene)||!entry||typeof entry!=='object'||Array.isArray(entry)||Object.keys(entry).some(key=>!['trackId','gain','transition','start','end'].includes(key)))throw new Error('Неизвестное назначение музыкальной сцены: '+scene);
    cues[scene]={...cues[scene],...entry};
    if(cues[scene].trackId!==null&&!ids.has(cues[scene].trackId))throw new Error('Сцена '+scene+' ссылается на отсутствующий trackId.');
  }
  for(const [scene,cue] of Object.entries(cues)){
    if(cue.trackId!==null&&(typeof cue.trackId!=='string'||cue.trackId.length>60))throw new Error('Некорректный trackId: '+scene);
    if(!Number.isFinite(cue.gain)||cue.gain<0||cue.gain>1||!Number.isFinite(cue.transition)||cue.transition<0||cue.transition>5000||!Number.isFinite(cue.start)||cue.start<0||cue.start>7200||(cue.end!==null&&(!Number.isFinite(cue.end)||cue.end<=cue.start||cue.end>7200)))throw new Error('Проверь громкость, переход и границы фрагмента сцены '+scene);
  }
  return cues;
}
