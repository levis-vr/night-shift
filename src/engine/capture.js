import {verifyDocument,hashText} from '../crypto/verify.js';
import {readPNG} from '../tools/tools.js';
import {ROUTE_RULES,postValue,minutes} from '../content/route.js';
export function captureSources(data,root){
 const photo=data.documents.courtyard,sheet=data.documents['route-sheet'];
 for(const d of [photo,sheet]){const r=verifyDocument(d,data.certificates,root);if(!r.trusted)return {ok:false,message:'Подпись не подтвердилась: '+d.title+'. '+r.reason};}
 try{
  const bytes=Uint8Array.from(atob(photo.dataUrl.split(',')[1]),c=>c.charCodeAt(0)),png=readPNG(bytes),record=png.fields.find(f=>f.key==='QuestCapture');
  if(!record)throw new Error('В исходном PNG нет записи QuestCapture.');
  const capture=JSON.parse(record.text),passport=JSON.parse(photo.payload),rules=JSON.parse(sheet.payload);
  if(passport.routeSheetSha256!==hashText(sheet.payload)||passport.routeSheetId!==rules.id||passport.startAt!==rules.startAt||passport.startBoundary!=='departure_from_first_M_post'||passport.endBoundary!=='arrival_at_last_S_post'||passport.captureDelayMinutes!==0||passport.waitingMinutes!==0||passport.authDocument!=='AUTH-04')throw new Error('Правила измерения не совпали с подписанным маршрутным листом.');
  if(capture.CaptureId!==passport.captureId||!Number.isFinite(minutes(capture.CapturedAt))||!Number.isInteger(capture.ClockOffsetMinutes)||capture.RouteCount!==3||capture.WallOrder!=='M,R,S'||capture.RouteCheckModulus!==7||!Number.isInteger(capture.RouteCheckRemainder)||capture.RouteCheckAlgorithm!=='sum(postValue) mod 7'||JSON.stringify(rules)!==JSON.stringify(ROUTE_RULES))throw new Error('Сведения файла не совпали с подписанным паспортом или маршрутным листом.');
  return {ok:true,capture,png,rules,passport,message:'PNG совпал с подписанным паспортом. Источник маршрутного листа проверен.'};
 }catch(error){return {ok:false,message:error.message};}
}
export function routeCalculation(posts,data,root){
 const sources=captureSources(data,root);if(!sources.ok)return sources;
 if(posts.length!==3)return {ok:false,message:'Выбери по одному посту у каждой стены.'};
 if(posts.some((id,n)=>id[0]!==sources.rules.wallOrder[n]||postValue(id)===undefined))return {ok:false,message:'Порядок обхода: Мария, Роза, Сина. Номер поста выбираешь сама.'};
 const edges=[];
 for(let n=1;n<posts.length;n++){
  const edge=sources.rules.edges.find(([from,to])=>from===posts[n-1]&&to===posts[n]);
  if(!edge)return {ok:false,message:'В журнале нет перехода '+posts[n-1]+' → '+posts[n]+'.'};
  edges.push(edge);
 }
 const duration=edges.reduce((n,e)=>n+e[2],0),sum=posts.reduce((n,id)=>n+postValue(id),0),remainder=sum%sources.capture.RouteCheckModulus;
 return {ok:true,duration,sum,remainder,code:posts.map(postValue).join(''),edges,sources};
}
export function evaluateCapture(state,data){
 if(!state.facts.includes('metadata-read'))return {ok:false,message:'Открой сведения исходного PNG и проверь его по паспорту.'};
 const sources=captureSources(data,state.rootFingerprint);if(!sources.ok)return sources;
 const entered=minutes(state.investigation.capture.time),actual=minutes(sources.capture.CapturedAt)-sources.capture.ClockOffsetMinutes;
 if(!Number.isFinite(entered))return {ok:false,reason:'clock-empty',message:'Запиши настоящее время снимка, чтобы сравнить длительность'};
 if(entered<minutes(sources.rules.departure))return {ok:false,message:'По этой записи снимок сделан до начала обхода. Проверь время'};
 if(entered!==actual)return {ok:false,reason:'clock',message:'Камера спешит, поэтому показывает время позже настоящего. Проверь поправку.'};
 const r=routeCalculation(state.investigation.posts,data,state.rootFingerprint);if(!r.ok)return r;
 const expected=entered-minutes(sources.rules.departure);
 if(r.duration!==expected)return {...r,ok:false,reason:'time',message:'Выбранный маршрут занимает '+r.duration+' мин.; по твоей записи времени нужно '+expected+' мин.'};
 if(r.remainder!==sources.capture.RouteCheckRemainder)return {...r,ok:false,reason:'remainder',message:'Время подходит. Остаток суммы — '+r.remainder+', в файле — '+sources.capture.RouteCheckRemainder+'.'};
 return {...r,ok:true,message:'Время и контрольная отметка выбранного маршрута совпали.'};
}
