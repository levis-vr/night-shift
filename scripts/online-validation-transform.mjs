import {readFile} from 'node:fs/promises';import path from 'node:path';
// Online autosaves repeatedly validate the same immutable signed file bytes.
// Keep every original proof check; cache only pure byte-dependent operations.
export function onlineValidationPlugin(){return {name:'online-verified-data-cache',setup(build){
 build.onLoad({filter:/[/\\]src[/\\]crypto[/\\]verify\.js$/},async args=>{
  let source=await readFile(args.path,'utf8');
  const original='export function verifySignature(payload, signature, publicKey) {';
  if(!source.includes(original))throw Error('Signature cache anchor changed');
  source="import {cachedSignature,cachedImage} from '../online/verified-data-cache.js';\n"+source.replace(original,'export function verifySignature(payload,signature,publicKey){return cachedSignature(payload,signature,publicKey,()=>uncachedSignature(payload,signature,publicKey));}\nfunction uncachedSignature(payload, signature, publicKey) {');
  const image="const bytes=Uint8Array.from(atob(document.dataUrl.split(',')[1]),c=>c.charCodeAt(0));\n      if(hashBytes(bytes)!==expected)";
  if(!source.includes(image))throw Error('Image verification cache anchor changed');
  source=source.replace(image,"if(!cachedImage(document.dataUrl,expected,()=>hashBytes(Uint8Array.from(atob(document.dataUrl.split(',')[1]),c=>c.charCodeAt(0)))===expected))");
  return {contents:source,loader:'js',resolveDir:path.dirname(args.path)};
 });
 build.onLoad({filter:/[/\\]src[/\\]engine[/\\]capture\.js$/},async args=>{
  let source=await readFile(args.path,'utf8');const original="const bytes=Uint8Array.from(atob(photo.dataUrl.split(',')[1]),c=>c.charCodeAt(0)),png=readPNG(bytes),record=png.fields.find(f=>f.key==='QuestCapture');";
  if(!source.includes(original))throw Error('PNG parsing cache anchor changed');
  source="import {cachedPNG} from '../online/verified-data-cache.js';\n"+source.replace(original,"const png=cachedPNG(photo.dataUrl,()=>readPNG(Uint8Array.from(atob(photo.dataUrl.split(',')[1]),c=>c.charCodeAt(0)))),record=png.fields.find(f=>f.key==='QuestCapture');");return {contents:source,loader:'js',resolveDir:path.dirname(args.path)};
 });
 }};}
