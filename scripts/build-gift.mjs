import { readFile, writeFile, mkdir, stat, rename } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateKeyPairSync, sign, randomBytes, createHash } from 'node:crypto';
import { WARNING, REPORT_A, REPORT_B, AUDIT_ROWS, BACKUP_DATA, PORTAL_SOURCE, PASSPHRASE } from '../src/content/chapters.js';
import {DIALOGUES,COURTYARD_NOTE,CIPHER_ANNOTATION} from '../src/content/dialogue.js';
import {MUSIC_FILES,normalizeMusicScenes} from '../src/content/scenes.js';
import {AUTH_TEXT,HOLD_TEXT,RELEASE_TEXT,MEASUREMENT,PASSPORT_TEXT} from '../src/content/chronology.js';
import {SUPPLY_RECORDS,SUPPLY_POLICY,SUPPLY_REVOCATIONS} from '../src/content/supply.js';
import {QUEST_CAPTURE,ROUTE_RULES} from '../src/content/route.js';
import {T,SCENARIO_SHA256} from '../src/content/scenario-rework.js';
import { crc32 } from '../src/tools/tools.js';
import { validateConfig,optionalKeepsake } from './personalization.mjs';
import { verifyDocument } from '../src/crypto/verify.js';
import {WARM_HANDOFF_SHA256} from '../src/content/warm-moments.js';
import {holidayAssets} from './holiday-assets.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const configPath = path.resolve(root, process.argv[2] || 'personalization.example.json');
const personal = JSON.parse(await readFile(configPath,'utf8'));
const onlineSeed=process.env.QUEST_ONLINE_SEED==='1';
const redesign=onlineSeed&&process.env.QUEST_REDESIGN_ENTRY==='1';
validateConfig(personal,{onlineSeed,redesign});
if(!redesign&&personal.recipientCallsign.trim().toUpperCase()!=='ИСКРА')throw new Error('Текущая бумажная загадка даёт ИСКРА. При смене позывного сначала измените буквы пяти отметок.');
if(!onlineSeed)throw Error('Use npm start');
const buildId = `${personal.buildMode.toUpperCase()}-${new Date().toISOString().slice(0,10).replaceAll('-','')}-${randomBytes(3).toString('hex').toUpperCase()}`;
const destination=path.resolve(root,process.argv[3]||'release');
const relativeDestination=path.relative(root,destination);
if(relativeDestination!=='release'&&!relativeDestination.startsWith('.work'+path.sep))throw new Error('Каталог сборки: release или отдельная подпапка .work');
const out=path.join(root,'.work','build-'+buildId), player=path.join(out,'Письмо_которого_ещё_не_было'), organizer=path.join(out,'organizer'), priv=path.join(root,'private',buildId);
await mkdir(priv,{recursive:true,mode:0o700});
if(!onlineSeed)await Promise.all([mkdir(player,{recursive:true}),mkdir(organizer,{recursive:true})]);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const keys={}, certificates={};
for(const id of ['ROOT','RELAY','RESERVE','K','L','M','X','Y','AUDIT','R-09','ARCHIVIST-07']) {
  const pair=generateKeyPairSync('ec',{namedCurve:'prime256v1'}), jwk=pair.publicKey.export({format:'jwk'});
  keys[id]={privateKey:pair.privateKey, publicKey:'04'+Buffer.from(jwk.x,'base64url').toString('hex')+Buffer.from(jwk.y,'base64url').toString('hex')};
}
const signPayload=(payload,id)=>sign('sha256',Buffer.from(payload,'utf8'),{key:keys[id].privateKey,dsaEncoding:'ieee-p1363'}).toString('hex');
for(const [id,k] of Object.entries(keys)) {
  const issuer=id==='ROOT'?'ROOT':'ROOT';
  const payload=JSON.stringify({id,publicKey:k.publicKey,issuer,scope:id==='ARCHIVIST-07'?'ARCHIVE-READ':id==='AUDIT'?'AUDIT-SIGN':id==='R-09'?'BRANCH-MESSAGE':id==='RELAY'?'RELAY-MESSAGE':id==='ROOT'?'TRUST-ROOT':'UNREGISTERED'});
  certificates[id]={id,publicKey:k.publicKey,issuer,payload,signature:signPayload(payload,issuer)};
}
const rootFingerprint=hash(Buffer.from(keys.ROOT.publicKey,'hex'));
const documents={};
function doc(id,title,unlock,body,signer='ROOT',type='text',extra={}) {
  const payload=typeof body==='string'?body:JSON.stringify(body,null,2);
  documents[id]={id,title,unlock,type,payload,signer,signature:signPayload(payload,signer),...extra};
}
doc('order-registration','Выписка происхождения приказов',1,{registeredAt:'D1 09:30',orders:[{id:'relay-original',issuedAt:'D1 08:05'},{id:'relay-reserve',issuedAt:'D1 08:19'}]},'ROOT','registration');
doc('n17','Записка без отправителя',0,{id:'N-17',source:'ветвь R-09',timeStatus:'В пакете при открытии дела D1; время составления не установлено',text:WARNING},'R-09','n17');
doc('relay-original','Приказ A / снабжение',1,{displayName:'Армин Арлерт',issuedAt:'D1 08:05',senderId:'relay-original',point:'Северный двор',contact:'Северный журнал',message:T('C1.orderA')},'RELAY','message');
doc('relay-reserve','Приказ B / снабжение',1,{displayName:'Армин Арлерт',issuedAt:'D1 08:19',senderId:'relay-reserve',point:'Восточный двор',contact:'Восточный журнал',message:T('C1.orderB')},'RESERVE','message');

doc('r12','r12 · запись отзыва',1,{id:'r12',scope:'supply-orders',issuedAt:'D1 08:20',entries:SUPPLY_REVOCATIONS},'ROOT','supply-revocations');
doc('HOLD-04','HOLD-04 · задержка поставки',1,{id:'HOLD-04',issuedAt:'D1 08:25',text:HOLD_TEXT},'ROOT','notice');
doc('RELEASE-04','RELEASE-04 · разрешение отправления',7,{id:'RELEASE-04',issuedAt:'D1 10:15',condition:'afterSuccessfulF',point:'Северный двор',channel:'Северный журнал',text:RELEASE_TEXT},'ROOT','notice');
const supply={records:{}};
for(const record of SUPPLY_RECORDS){
 const payload=JSON.stringify({...record,subjectFingerprint:hash(Buffer.from(keys[record.to].publicKey,'hex'))});
 supply.records[record.id]={id:record.id,title:'Сертификат полномочий '+record.id,type:'supply-certificate',payload,signer:record.from,signature:signPayload(payload,record.from)};
}
doc('supply-policy','Правило подтверждения поставки',1,{...SUPPLY_POLICY,text:T('C1.policy')},'ROOT','supply-policy');
doc('AUTH-04','AUTH-04 · полномочия на 08:30',1,{id:'AUTH-04',at:'D1 08:30',scope:'supply-orders',complete:true,text:AUTH_TEXT,recordHashes:Object.fromEntries(Object.values(supply.records).map(d=>[d.id,hash(Buffer.from(d.payload))])),revocationHashes:{r12:hash(Buffer.from(documents.r12.payload))}},'ROOT','supply-manifest');
const sharp=(await import('sharp')).default;
const courtyardSource=personal.courtyard?.image?path.resolve(path.dirname(configPath),personal.courtyard.image):path.join(root,'assets/aot/courtyard.png');
const courtyardInfo=await stat(courtyardSource);if(!courtyardInfo.isFile()||courtyardInfo.size>15*1024*1024)throw new Error('Для courtyard.image нужен файл изображения до 15 МБ.');
// Decoding/re-encoding strips EXIF, XMP, GPS and original timestamps. Only game iTXt is added below.
const png=await sharp(courtyardSource).rotate().resize({width:1200}).png().toBuffer();
const art={},artSummary=[];
for(const name of ['wall','armin','notebook','archive','paths']){
  const file='assets/aot/'+name+'.png',original=await readFile(path.join(root,file));
  const bytes=await sharp(original).resize({width:name==='armin'?560:1440,withoutEnlargement:true}).webp({quality:86}).toBuffer();
  art[name]='data:image/webp;base64,'+bytes.toString('base64');artSummary.push({id:name,path:file,sha256:hash(original),embeddedSha256:hash(bytes),origin:'original generated fan illustration'});
}

const txt=Buffer.concat([Buffer.from('QuestCapture\0\0\0\0\0'),Buffer.from(JSON.stringify(QUEST_CAPTURE),'utf8')]);
const type=Buffer.from('iTXt'), length=Buffer.alloc(4), crc=Buffer.alloc(4);
length.writeUInt32BE(txt.length); crc.writeUInt32BE(crc32(Buffer.concat([type,txt])));
const courtyard=Buffer.concat([png.subarray(0,png.length-12),length,type,txt,crc,png.subarray(png.length-12)]);
artSummary.push({id:'courtyard',path:personal.courtyard?.image?'courtyard.image':'assets/aot/courtyard.png',sha256:hash(await readFile(courtyardSource)),embeddedSha256:hash(courtyard),origin:personal.courtyard?.image?'configured image; original metadata stripped; game QuestCapture added':'original generated fan illustration; original metadata stripped; game QuestCapture added'});
await writeFile(path.join(priv,'courtyard.png'),courtyard);
doc('route-sheet','ML-17 · журнал переходов Моблита',2,ROUTE_RULES,'ROOT','route-sheet');
doc('courtyard','Q-17 · снимок и паспорт',2,{registeredAt:'D1 09:24',...MEASUREMENT,text:PASSPORT_TEXT,authDocument:'AUTH-04',routeSheetSha256:hash(Buffer.from(documents['route-sheet'].payload)),filename:'courtyard.png',sha256:hash(courtyard),captureId:QUEST_CAPTURE.CaptureId,application:'QuestCapture',note:personal.courtyard?.image?'Снимок, выбранный организатором':COURTYARD_NOTE},'ROOT','image',{dataUrl:'data:image/png;base64,'+courtyard.toString('base64'),byteHash:hash(courtyard)});

doc('cipher-note','Записная книжка / черновик Ханджи',3,'XYNW VNVXAH OXDA\n\nХанджи: '+DIALOGUES[2].intro[0].text+'\n'+CIPHER_ANNOTATION+'\n\nАрхивный лист; приложен к делу D1','ROOT','cipher');
doc('report-a','Донесение A / C-04',4,REPORT_A,'ARCHIVIST-07','report');
doc('report-b','Донесение B / C-04',4,REPORT_B,'ARCHIVIST-07','report');
doc('report-registration','Карточка регистрации C-04',4,{registeredAt:'D1 09:30',note:'Регистрация копий в пакете расследования. Период донесения указан в самом тексте.',files:['report-a','report-b'].map(id=>({id,sha256:hash(Buffer.from(documents[id].payload))}))},'ROOT','registration');
doc('archive-manifest','Опись первоначальных материалов',4,{record:'C-04',encoding:'UTF-8',lineEndings:'LF',trailingLF:true,sha256:hash(Buffer.from(REPORT_A,'utf8')),registeredAt:'D1 08:00',supplyPoint:'Северный двор',relayContact:'Северный журнал'},'ROOT','manifest');
doc('timeline','Хронология передачи силы',4,'До операции по возвращению Шиганшины\nНоситель Колоссального титана — Бертольт Гувер.\n\nПосле событий операции\nАрмин Арлерт наследует силу Бертольта.\n\nИз штабной хронологии. Даты относятся к передаче силы, а не к изготовлению этой выписки.');
doc('audit-log','Журнал аудита / независимая подпись',5,{issuer:'AUDIT',registeredAt:'D1 09:30',coverage:{from:'D1 08:00',until:'D1 09:30'},rows:AUDIT_ROWS,n17Changes:[],note:'Выписка сохраняет изменения C-04 и адреса выдачи. Записей об изменении N-17 в журнале нет.'},'AUDIT','audit');
doc('travel-sheet','Путевой лист / внешний пост',5,'Зарегистрирован D1 08:00\nARCHIVIST-07\nВнешний пост, с 08:00 до 12:00.\nУстройство: FIELD-2.\nМаршрут: Внешний пост ↔ Центральный архив.\nПеший переход с грузом: минимум 40 минут.\nУдалённый вход с FIELD-2 не предусмотрен.','ROOT');
doc('access-policy','Допуск сотрудника / прежний порядок',5,'Зарегистрирован D1 08:00\nРабочий сертификат ARCHIVIST-07: только ARCHIVE-READ.\nИзменения требуют отдельной роли SUPPLY-WRITE.\nСтарое правило migration-reserve: (P ∧ S) ∨ R.\nP — действительный основной пропуск; S — обычное разрешение снабжения; R — действительный резервный токен.\nВетка migration-reserve выдаёт роль SUPPLY-WRITE; её условие допуска приведено выше.\nРоль SUPPLY-WRITE разрешает сервису подписывать изменения как ARCHIVIST-07. Приватный ключ хранится в сервисе, его утечки журнал не показывает.\nBACKUP создаёт плановую копию; его сеанс S-20 не связан с токеном сотрудника.');
doc('access-requirement','Приказ о доступе · действующая политика',6,{variables:{P:'Предъявлен действительный основной пропуск',S:'Сотруднику разрешён обычный маршрут снабжения',R:'Предъявлен действительный резервный токен'},requirement:'Основной пропуск обязателен всегда. Дополнительно требуется обычное разрешение снабжения или действительный резервный токен.',scope:'После исправления — только ARCHIVE-READ. Проект из лаборатории применяется после сохранения аудита.'},'ROOT','policy');
doc('portal','Старый портал снабжения',6,'<!-- Сохранено D1 09:30 -->\n'+PORTAL_SOURCE,'ROOT','portal');
doc('portal-requests','Запросы S-17',6,{registeredAt:'D1 09:30',session:'S-17',device:'RELAY-9',credentialId:'RESERVE-03',conditions:{P:false,S:false,R:true},rule:'(P ∧ S) ∨ R',actions:['activate SUPPLY-WRITE','write C-04','write dispatch-address','create S-18'],modifiedSupplyPoint:'Восточный двор',modifiedRelayContact:'Восточный журнал'},'AUDIT','json');
doc('backup','dispatch-03.json / раскрытая копия',6,BACKUP_DATA,'ROOT','backup');
const alphabet='23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const code=personal.buildMode==='demo'&&!onlineSeed?'DEMO-WINGS-7N2K-9R4A':'WINGS-'+[0,1].map(()=>Array.from(randomBytes(4),n=>alphabet[n%alphabet.length]).join('')).join('-');
const finalPayload=JSON.stringify({letter:personal.finalLetter,contact:personal.trustedContactDisplay,organizer:personal.organizerName,code});
const epilogue={id:'final-letter',title:'Второе письмо',unlock:9,type:'final',payload:finalPayload,signer:'RELAY',signature:signPayload(finalPayload,'RELAY')};
const media={photos:[],music:[],voice:null,soundEffects:[]};
let mediaBytes=0;
async function mediaFile(entry,kind) {
  const item=typeof entry==='string'?{path:entry,title:path.basename(entry)}:entry;
  if(!item||typeof item.path!=='string'||typeof item.title!=='string'||item.title.length>160) throw new Error('Материал задаётся путём или объектом {path,title}; название до 160 символов');
  const p=path.resolve(path.dirname(configPath),item.path);
  const info=await stat(p); if(!info.isFile()||info.size>15*1024*1024) throw new Error('Нужен обычный файл до 15 МБ: '+item.path);
  mediaBytes+=info.size;if(mediaBytes>35*1024*1024)throw new Error('Суммарный размер личных материалов — до 35 МБ');
  const formats={'.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.mp3':'audio/mpeg','.wav':'audio/wav','.ogg':'audio/ogg','.m4a':'audio/mp4'};
  const mime=formats[path.extname(p).toLowerCase()]; if(!mime||!mime.startsWith(kind+'/')) throw new Error('Неподдерживаемый формат '+item.path);
  if(kind==='image'){const clean=await sharp(await readFile(p)).rotate().webp({quality:92}).toBuffer();return {title:item.title,dataUrl:'data:image/webp;base64,'+clean.toString('base64')};}
  return {title:item.title,dataUrl:`data:${mime};base64,`+(await readFile(p)).toString('base64')};
}
for(const entry of personal.photoAssets) media.photos.push(await mediaFile(entry,'image'));
for(const [n,entry] of personal.musicAssets.entries()){
  const id=typeof entry==='object'&&entry.id?entry.id:(MUSIC_FILES[n]?.id||'track-'+(n+1));
  if(!/^[a-z][a-z0-9-]{0,59}$/.test(id)||media.music.some(track=>track.id===id))throw new Error('Музыкальные id должны быть уникальными: '+id);
  media.music.push({id,...await mediaFile(entry,'audio')});
}
for(const [id,entry] of Object.entries(personal.soundEffects||{}))media.soundEffects.push({id,...await mediaFile(entry,'audio')});
const musicScenes=normalizeMusicScenes(personal.musicScenes,media.music);
if(!onlineSeed&&personal.voiceMessageAsset) media.voice={...await mediaFile({path:personal.voiceMessageAsset,title:'Записанное сообщение организатора'},'audio'),transcript:personal.voiceTranscript};
// Copy only fields used by the UI. Extra configuration data must not enter the gift.
// Keep the intimate letter with the encoded epilogue instead of duplicating it on the initial page.
const safePersonal=Object.fromEntries(['buildMode','recipientName','recipientCallsign','organizerName','trustedContactDisplay','trustedContactUrl',...(!onlineSeed?['personalNote']:[]),'siteUrl'].map(key=>[key,personal[key]??'']));
const data={schemaVersion:8,holiday:await holidayAssets(root,process.env.QUEST_HOLIDAY_MODE||'off'),keepsake:onlineSeed?undefined:optionalKeepsake(personal),supply,scenarioSha256:SCENARIO_SHA256,art,musicScenes,buildId,rootFingerprint,rootCandidates:[hash(Buffer.from(keys.K.publicKey,'hex')),rootFingerprint,hash(Buffer.from(keys.AUDIT.publicKey,'hex'))],personal:safePersonal,certificates,documents,media,epilogueB64:Buffer.from(JSON.stringify(epilogue),'utf8').toString('base64')};
for(const document of [...Object.values(documents),epilogue])if(!verifyDocument(document,certificates,rootFingerprint).valid)throw new Error('Сборка не прошла проверку подписи: '+document.id);
await writeFile(path.join(priv,'game-data.json'),JSON.stringify(data,null,2),{mode:0o600});
if(onlineSeed){
  // The online build consumes signed data, not a disposable copy of the offline player.
  await mkdir(path.join(destination,'organizer'),{recursive:true,mode:0o700});
  await writeFile(path.join(destination,'organizer','build-manifest.json'),JSON.stringify({
    buildId,scenarioSha256:SCENARIO_SHA256,warmHandoffSha256:WARM_HANDOFF_SHA256
  },null,2),{mode:0o600});
  process.exit(0);
}
throw new Error('Use npm start for this edition.');
