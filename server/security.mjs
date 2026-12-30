import {randomBytes, scrypt as derive, timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
const scrypt=promisify(derive);
export const COST={N:131072,r:8,p:1,maxmem:192*1024*1024};
const LEGACY={N:16384,r:8,p:1,maxmem:48*1024*1024};
export const safeEqual=(a,b)=>typeof a==='string'&&typeof b==='string'&&Buffer.byteLength(a)===Buffer.byteLength(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
export const error=(status,code,retryAfter)=>Object.assign(new Error(code),{status,code,retryAfter});
// Fair bounded scheduler: one source cannot occupy every waiting slot.
export class KdfQueue{
 constructor(){this.active=0;this.waiting=[];this.last='';}
 run(key,work){return new Promise((resolve,reject)=>{if(this.active>=2&&(this.waiting.length>=8||this.waiting.filter(x=>x.key===key).length>=2)){reject(error(429,'try_later',2));return;}this.waiting.push({key,work,resolve,reject});this.pump();});}
 pump(){while(this.active<2&&this.waiting.length){let i=this.waiting.findIndex(x=>x.key!==this.last);if(i<0)i=0;const task=this.waiting.splice(i,1)[0];this.last=task.key;this.active++;Promise.resolve().then(task.work).then(task.resolve,task.reject).finally(()=>{this.active--;this.pump();});}}
}
export const kdfQueue=new KdfQueue();
const lowDummy={salt:'a1'.repeat(16),hash:'00'.repeat(32)};
const highDummy={salt:'b2'.repeat(16),hash:'00'.repeat(32)};
export function parseHash(value){
 let m=/^scrypt\$v1\$131072\$8\$1\$([a-f0-9]{32})\$([a-f0-9]{64})$/.exec(value||'');if(m)return {salt:m[1],hash:m[2],legacy:false};
 m=/^([a-f0-9]{32}):([a-f0-9]{64})$/.exec(value||'');return m?{salt:m[1],hash:m[2],legacy:true}:null;
}
export async function hashSecret(secret,key='admin'){
 return kdfQueue.run(key,async()=>{const salt=randomBytes(16).toString('hex');const hash=Buffer.from(await scrypt(secret,salt,32,COST)).toString('hex');return `scrypt$v1$131072$8$1$${salt}$${hash}`;});
}
export async function verifySecret(secret,encoded,key){
 return kdfQueue.run(key,async()=>{
  const parsed=parseHash(encoded);
  // Every path performs the same low+high KDF costs, including unknown/disabled IDs.
  const low=parsed?.legacy?parsed:lowDummy,high=parsed&&!parsed.legacy?parsed:highDummy;
  const l=Buffer.from(await scrypt(secret,low.salt,32,LEGACY)).toString('hex');
  const h=Buffer.from(await scrypt(secret,high.salt,32,COST)).toString('hex');
  return !!parsed&&safeEqual(parsed.legacy?l:h,parsed.hash);
 });
}
