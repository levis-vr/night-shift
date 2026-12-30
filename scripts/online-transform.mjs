import {readFile} from 'node:fs/promises';
import path from 'node:path';
// Apply narrow, checked hooks at build time. The offline UI sources stay untouched.
export function transformMessenger(source,{unified=false,passwordOnly=true}={}){
 function replace(a,b){if(!source.includes(a))throw Error('Offline UI integration anchor changed: '+a.slice(0,100));source=source.replace(a,b);}
 source="import {createGameRuntime} from '../online/game-runtime.js';\nimport {mountArchiveDesk} from './archive-desk.js';\nimport {saveAndExitButton} from '../online/player-controls.js';\nimport {U2} from '../content/password-entry-writing.js';\n"+source;
 replace('const D=__BUILD_DATA__,app=document.getElementById(\'app\'),messages=catalogue();',"const D=__BUILD_DATA__,app=document.getElementById('app'),messages=catalogue();\nconst online=createGameRuntime({data:D,validate:s=>validateSave(JSON.stringify(s),D,{verifyFinalLetter:false})});\nconst onlineBoot=await online.boot();");
 replace("let storage;try{storage=window.localStorage;}catch{storage=null;}\nconst saved=storage?loadLocal(storage,D):{state:null};","const storage=null;\nconst saved={state:onlineBoot.state};");
 replace('let S=saved.state||newState(D)', 'let S=saved.state');
 replace("const returnPresence=new ReturnPresence({storage,key:'letter-quest:return:'+D.buildId});","const returnPresence=new ReturnPresence({storage:null,key:''});\nif(performance.getEntriesByType('navigation')[0]?.type!=='reload'&&Number.isFinite(Date.parse(onlineBoot.savedAt)))returnPresence.last=Date.parse(onlineBoot.savedAt);");
 replace("function persist(){refreshCaseGuidance(S,D);if(D.archiveTheme)refreshSupplyConclusion(S);syncChat(S);storageFailed=!storage||!saveLocal(storage,S);const indicator=document.getElementById('save-state');if(indicator)indicator.textContent=storageFailed?'Сохрани в файл':'Сохранено';}","function persist(immediate=false){refreshCaseGuidance(S,D);if(D.archiveTheme)refreshSupplyConclusion(S);syncChat(S);online.stage(S,{immediate});}");
 // The physical invitation belongs outside the player bundle, including synthetic games.
 replace("import {openingPaper} from '../content/paper.js';",'');
 const paper='+(D.personal.buildMode===\'demo\'?\'<button class="primary" data-action="demo-paper">Открыть приглашение</button>\':\'\')+';
 replace(paper,'+');
 source=source.replace(/^  case 'demo-paper':.*\n/m,'');
 const utilityStart=source.indexOf('function utilityMenu(){'),utilityEnd=source.indexOf('function intro(){',utilityStart);
 source=source.slice(0,utilityStart)+`function utilityMenu(){
 if(!S.started||S.chat.attachment&&S.chat.attachment!=='desk')return '';
 return '<div class="utility player-controls">'+saveAndExitButton+'</div>';
}
`+source.slice(utilityEnd);
 replace('<button data-action="close">Закрыть ×</button></header>',
  `<div class="dialog-controls"><button type="button" class="player-action" data-action="close" autofocus>Закрыть</button></div></header>`);
 const settingsStart=source.indexOf('function showSettings(){'),settingsEnd=source.indexOf('function soundPlaying(){',settingsStart);
 if(settingsStart<0||settingsEnd<0)throw Error('Settings template anchor moved');
 source=source.slice(0,settingsStart)+source.slice(settingsEnd);
 source=source.replace(/^  case 'settings':.*\n/m,'');
 replace('<input type="file" id="import-file" accept=".json,application/json" hidden>','');
 // Remove transfer/reset entry points rather than hiding their controls with CSS.
 source=source.replace(/^function exportSave\(\).*\n/m,'');
 source=source.replace(/^  case '(?:export|import|reset-dialog|reset-confirm)':.*\n/gm,'');
 replace("case 'pause':effects.stop();capture();resumeAfterPause=soundPlaying();music.pause();S.paused=true;persist();showDialog('Можно сделать паузу',`<p>${storageFailed?'Сохрани прогресс в файл.':'Разговор, черновик и открытое вложение сохранены.'} Архив не торопит тебя.</p><button data-action=\"export\">Сохранить прохождение</button><button data-action=\"close\">Продолжить</button>`);break;", "case 'pause':effects.stop();capture();resumeAfterPause=soundPlaying();music.pause();S.paused=true;persist();showDialog('Можно сделать паузу','<p>Разговор подождёт тебя.</p><button data-action=\"close\">Продолжить</button>');break;\n  case 'online-menu':void online.saveAndExit();break;");
 source=source.replace(/^ if\(input.id==='import-file'.*\n/m,'');
 replace('draftTimer=setTimeout(()=>{capture();persist();},200);','capture();persist(true);');
 if(passwordOnly&&!unified){
  replace('<p class="opening-guide">Начни с приглашения из конверта. Пять отметок помогут заполнить пропуск.</p>',
   `<p class="opening-guide" data-text-id="U2.GAME.ENTRY_GUIDE">'+e(U2("U2.GAME.ENTRY_GUIDE"))+'</p>`);
  replace('data-required-message="Впиши позывной из букв" required','aria-describedby="login-feedback"');
  replace('name="phrase" type="text" inputmode="numeric" pattern="[0-9]{5}"','name="phrase" type="text" inputmode="numeric"');
  replace('data-required-message="Впиши пять цифр из письма" data-format-message="Укажи пять цифр из бумажного письма" required',
   'aria-describedby="login-feedback"');
  replace('<p class="small">Данные получатся из пяти отметок в бумажном письме</p><button type="submit" class="primary">Войти</button>',
   `<div class="actions player-entry-actions"><button type="submit" class="primary player-action">Войти</button>'+saveAndExitButton+'</div>`);
 }
 if(unified){
  const a=source.indexOf('function intro(){'),b=source.indexOf('function replyText(',a);if(a<0||b<0)throw Error('Story entry template anchor changed');
  source=source.slice(0,a)+"function intro(){return '';}\n"+source.slice(b);
  source=source.replace(/^ if\(form.id==='login-form'\).*\n else if\(form.id==='answer-form'\)/m," if(form.id==='answer-form')");
  if(source.includes("if(form.id==='login-form')")||source.includes('id="login-form"')||source.includes("case 'demo-paper':"))throw Error('Second story login survived unified conversion');
 }
 replace("if(S.settings.sound)toast('Нажми «Продолжить музыку», когда будешь готова.');",'');
 replace('hydrateMaterialViews(S);holiday.mount();','hydrateMaterialViews(S);mountArchiveDesk(app,S,D);holiday.mount();');
 replace("if(saved.error&&!S.started)toast(saved.error);","if(saved.error&&!S.started)toast(saved.error);online.finale.update(S);");
 replace("  case 'contact-start':","  case 'retry-final-letter':online.finale.retry();break;\n  case 'contact-start':");
 replace('installPlan(deskContext);','installPlan({...deskContext,confirmPlanStep:online.confirmPlanStep});');
 if(unified)replace('updateCipher:updateCipherDOM});','updateCipher:updateCipherDOM,confirmPaths:online.confirmPaths});');
 replace('function capture(){', 'function capture(){if(app.inert)return;');
 replace('function recapBlocked(){return !S.started', 'function recapBlocked(){return app.inert||!S.started');
 // Persist input synchronously in RAM, then debounce only the network request.
 replace("syncChat(S);navigation.start();",`let connectionMusicResume=false;
online.attach({cargoConfirmed(state){noteAcknowledged(S,state);cargoConfirmed(state);},finale(){if(!app.inert&&S.chat.attachment==='final-letter'){const focus=document.activeElement.closest('[data-final-letter-pending]');render(false);if(focus){const heading=document.querySelector('.personal-letter h2');if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}}}},capture(){capture();persist(true);},pause(){noteInterrupted(S);holiday.pause('connection');connectionMusicResume=connectionMusicResume||soundPlaying();motion.cancel();music.pause();effects.stop();for(const media of document.querySelectorAll('audio[data-voice],video'))media.pause();document.getElementById('modal')?.close();document.getElementById('automatic-recap')?.remove();},resume({manualAuth=false}={}){holiday.resume('connection');navigation.reset();if(!manualAuth&&connectionMusicResume&&(D.archiveTheme||S.settings.sound)&&!S.paused)void music.enable();connectionMusicResume=false;},apply(state){motion.cancel();waitingCargo=null;S=state;atBottom=false;returnOriginRoute=null;warmDeskFocus=null;dialogRoutes.clear();returnPresence.reset();renderedIds=[...S.chat.messageIds];for(const id of S.chat.messageIds)motion.seenMessages.add(id);navigation.reset();render(false);}});
syncChat(S);navigation.reset();applyRoute(routeFromState(S),{initial:true});await online.playerReady();`);
 if(/data-action=["'](?:export|import|reset|demo-paper)|id="import-file"|storage\.setItem|storage\?loadLocal/u.test(source))throw Error('File transfer or local storage hook survived online conversion');
 return source;
}
export function onlinePlugin(root,options){return {name:'online-only-ui',setup(build){
 build.onLoad({filter:/[/\\]src[/\\]content[/\\]holiday-writing\.js$/},async args=>{
  const source=await readFile(args.path,'utf8');
  const retired=/^  "NY\.(?:S3\.WINDOW\.(?:OPEN|02)|C5\.SECOND_GLASS\.[^"]+|MUG\.[^"]+)": "[^"\n]*",\n/gm;
  const contents=source.replace(retired,'');
  if(retired.test(contents))throw Error('Retired seasonal copy survived online conversion');
  return {contents,loader:'js',resolveDir:path.dirname(args.path)};
 });
 build.onLoad({filter:/[/\\]src[/\\]ui[/\\]messenger\.js$/},async args=>({contents:transformMessenger(await readFile(args.path,'utf8'),options),loader:'js',resolveDir:path.dirname(args.path)}));
 build.onLoad({filter:/[/\\]src[/\\]ui[/\\]final-letter\.js$/},async args=>{
  const source=await readFile(args.path,'utf8');
  const anchor=' const result=finalLetterCheck(S,D);';
  if(!source.includes(anchor))throw Error('Final letter UI anchor changed');
  const loading=` if(!D.epilogueB64){
  if(holidayEnabled(D)&&S.finaleConfirmed&&parcelStage(S)<3)return renderHolidayParcel(S,D);
  const status=D.finalLetterLoadState;
  return '<article class="personal-letter" data-final-letter-pending><h2>Личное письмо</h2><p role="status">'+
   (status==='failed'?'Письмо пока не открылось.':status==='pending'?"Письмо пока недоступно. Попробуй открыть его чуть позже.":'Открываем письмо…')+'</p>'+
   (status?'<button data-action="retry-final-letter">Попробовать снова</button>':'')+'</article>';
 }\n`;
  return {contents:source.replace(anchor,loading+anchor).replace('<button data-action="export">Сохранить прохождение</button>',''),loader:'js',resolveDir:path.dirname(args.path)};
 });
 build.onLoad({filter:/[/\\]src[/\\]content[/\\]chapters\.js$/},async args=>{let s=await readFile(args.path,'utf8');const a='«Сохранить прохождение» создаёт JSON текущего выпуска. После переноса HTML загрузите этот файл. Чужая сборка и прежняя схема не заменяют текущее прохождение. Для прошлой игры сохранён её собственный HTML.';if(!s.includes(a))throw Error('Online guide anchor changed');s=s.replace(a,'Прогресс и черновики автоматически отправляются на сервер. Для продолжения открой ту же ссылку. На другом устройстве введи пароль сайта. При обрыве связи игра подождёт восстановления сигнала.');return {contents:s,loader:'js',resolveDir:path.dirname(args.path)};});
 }};}
