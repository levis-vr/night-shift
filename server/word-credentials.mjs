import {readFileSync} from 'node:fs';
import {createHash,randomBytes} from 'node:crypto';
export const normalizePhrase=value=>value.normalize('NFC').toLowerCase().replace(/\p{White_Space}+/gu,' ').replace(/^ | $/g,'');
export function dictionary(file,manifestFile){
 const bytes=readFileSync(file),m=JSON.parse(readFileSync(manifestFile,'utf8')),words=bytes.toString('utf8').split('\n');if(words.at(-1)==='')words.pop();
 const hash=createHash('sha256').update(bytes).digest('hex');
 if(m.approvedForIssuance!==true||m.status!=='language-approved'||m.count!==256||m.phraseWords!==16||m.entropyBits!==128||m.sha256!==hash||words.length!==256||new Set(words.map(normalizePhrase)).size!==256||words.some(w=>!/^([а-я]+)$/u.test(w)||normalizePhrase(w)!==w))throw Error('Dictionary not approved or invalid');
 return Object.freeze({words:Object.freeze(words),version:m.version,hash,maxWordLength:Math.max(...words.map(w=>w.length))});
}
export function generatePhrase(dict){return [...randomBytes(16)].map(i=>dict.words[i]).join(' ');}
export function canonicalSecret(raw,format,dict){
 if(format==='legacy-exact-v0')return raw;
 if(format!=='ru-words16-v1'||!dict)return null;
 const phrase=normalizePhrase(raw),words=phrase.split(' ');
 return words.length===16&&words.every(w=>dict.words.includes(w))?phrase:null;
}
export const canonicalId=id=>id.replace(/^[\t\n\r ]+|[\t\n\r ]+$/g,'').toUpperCase();
