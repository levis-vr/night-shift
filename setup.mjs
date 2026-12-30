// Run from npm. Files selected by the organizer stay in the local workspace.
import {createInterface} from 'node:readline';
import {homedir} from 'node:os';
import {resolve,join} from 'node:path';
import {readFile, writeFile, rename, mkdir, stat, copyFile, constants} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
import {validateConfig} from './scripts/personalization.mjs';

process.umask(0o077);
const root=fileURLToPath(new URL('.',import.meta.url));
const file=join(root,'personalization.local.json');
const readJSON=async name=>JSON.parse(await readFile(name,'utf8'));
const lines=createInterface({input:process.stdin,output:process.stdout,crlfDelay:Infinity});
const answers=lines[Symbol.asyncIterator]();
async function ask(question) {
  process.stdout.write(question+' ');
  const {done,value}=await answers.next();
  if(done) throw Error('Настройка прервана.');
  return value.trim();
}
function localPath(input) {
  const clean=input.replace(/^(['"])(.*)\1$/,'$2').replaceAll('\\ ',' ');
  return clean.startsWith('~/') ? resolve(homedir(),clean.slice(2)) : resolve(clean);
}
async function configure(){
  const defaults=await readJSON(join(root,'personalization.example.json'));
  console.log('Ночная смена · Новая партия\nEnter оставляет стандартное значение. Прежние партии сохранятся.');
  const config={};
  for(const [key,label] of [['recipientName','Как обратиться к игроку на бумаге?'],['organizerName','Кто подписывает приглашение?'],['trustedContactDisplay','Какой контакт указать на карте и в финале?']]){
    config[key]=(await ask(label+' ['+defaults[key]+']'))||defaults[key];
  }
  const letter=await ask('Путь к письму в TXT (UTF-8). Enter для стандартного финала.');
  config.finalLetter=defaults.finalLetter;
  if(letter){
    const src=localPath(letter),info=await stat(src);
    if(!info.isFile()||info.size>60000||!src.toLowerCase().endsWith('.txt'))throw Error('Выбери текстовый файл .txt до 12 000 символов.');
    config.finalLetter=new TextDecoder('utf-8',{fatal:true}).decode(await readFile(src)).replaceAll('\r\n','\n');
  }
  validateConfig({...config,buildMode:'demo',photoAssets:[],musicAssets:[]},{onlineSeed:true,redesign:true});
  const video=await ask('Путь к видео MP4. Enter для игры без видео.');
  const media=join(root,'personal-assets'),dest=join(media,'video.mp4');
  const previous=await stat(file).catch(e=>{if(e.code!=='ENOENT')throw e});
  if(previous && !/^(?:да|yes|y)$/i.test(await ask('Заменить локальные настройки для новых партий? [да/нет]')))return;
  const nonce=randomUUID();
  await mkdir(media,{recursive:true});
  if(video){
    const src=localPath(video),info=await stat(src);
    if(!info.isFile()||!info.size||!src.toLowerCase().endsWith('.mp4'))throw Error('Выбери непустой MP4.');
    await copyFile(src,join(media,nonce+'.mp4'),constants.COPYFILE_EXCL);
  }
  const stage=join(media,nonce+'.json');
  await writeFile(stage,JSON.stringify(config,null,2)+'\n',{flag:'wx',mode:0o600});
  await rename(dest,join(media,nonce+'-previous.mp4')).catch(e=>{if(e.code!=='ENOENT')throw e});
  if(video) await rename(join(media,nonce+'.mp4'),dest);
  await rename(stage,file);
  console.log('Настройки сохранены. Запусти новую партию командой npm start -- --new');
}
try { await configure(); } catch(error) {
  console.error(error.code?'Не удалось прочитать или сохранить файл. Проверь путь и права доступа.':error.message);
  process.exitCode=1;
} finally {lines.close()}
