import {createHash} from 'node:crypto';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';

const directory=root=>path.join(root,'src/online/art/responsive');
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const publicArt=new Set(['courtyard','study']);
const known=/^(?:courtyard|study|plate-0[1-9]|archive|notebook|paths|portrait|capture-preview)$/u;
const tiers=new Set(['4k','compact','thumb']);
// A known, signed PNG whose decoded RGB was compared with the source of the WebP.
// A new document must be reviewed before its visual preview can be substituted.
const capture='583dc1408d0cc5fde9ef90b33c5553896e5ac55dfdf3c699fb7707c7dbd19955';
export function matchesCapture(data){
 const url=data.documents?.courtyard?.dataUrl;
 return Boolean(url?.startsWith('data:image/png;base64,')&&digest(Buffer.from(url.slice(22),'base64'))===capture);
}
async function entries(root){
 const rows=JSON.parse(await readFile(path.join(directory(root),'index.json'),'utf8'));
 const files=new Set();
 for(const [name,size,width,height,hash] of rows){
  const key=size+'/'+name;
  if(!known.test(name)||!tiers.has(size)||files.has(key)||!Number.isInteger(width)||!Number.isInteger(height)||!/^[a-f0-9]{64}$/.test(hash))throw Error('Invalid artwork index');
  files.add(key);
 }
 if(files.size!==48)throw Error('Incomplete artwork index');
 return rows;
}
export async function watchArt(root,publicGate=false){
 const index={};
 for(const [name,size,width,height,hash] of await entries(root)){
  if(publicGate&&!publicArt.has(name)||!publicGate&&name==='courtyard')continue;
  const variants=index[name]??=[];
  variants.push([width,height,'/api/v1/art/'+size+'/'+name+'.'+hash.slice(0,16)+'.webp']);
 }
 for(const variants of Object.values(index))variants.sort((a,b)=>a[0]-b[0]);
 return JSON.stringify(index);
}
export async function watchFiles(root){
 const files=new Map();
 for(const [name,size,,,hash] of await entries(root)){
  const file=path.join(size,name+'.webp');
  const bytes=await readFile(path.join(directory(root),file));
  if(digest(bytes)!==hash)throw Error('Artwork changed: '+file);
  files.set('art/'+file,bytes);
 }
 return files;
}
export async function writeWatchArt(root,out){
 const files={};
 for(const [name,bytes] of await watchFiles(root)){
  const target=path.join(out,name);
  await mkdir(path.dirname(target),{recursive:true});
  await writeFile(target,bytes,{flag:'wx',mode:0o600});
  files[name]=digest(bytes);
 }
 return files;
}
