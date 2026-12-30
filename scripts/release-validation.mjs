import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { unzipSync } from 'fflate';
export const PLAYER_DIR='Письмо_которого_ещё_не_было';
export const sha256=bytes=>createHash('sha256').update(bytes).digest('hex');
export async function collectTree(directory,prefix='',files={}) {
  for(const entry of (await readdir(directory,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name,'en'))){
    if(entry.name.startsWith('.'))continue;
    const key=prefix?prefix+'/'+entry.name:entry.name,full=path.join(directory,entry.name);
    if(entry.isDirectory())await collectTree(full,key,files);
    else if(entry.isFile())files[key]=await readFile(full);
  }
  return files;
}
export async function sourceDigest(root) {
  const files={};for(const dir of ['src','scripts','tests','assets','server'])await collectTree(path.join(root,dir),dir,files);
  for(const file of ['package.json','package-lock.json'])files[file]=await readFile(path.join(root,file));
  return sha256(Buffer.from(Object.keys(files).sort().map(key=>key+'\0'+sha256(files[key])).join('\n')));
}
