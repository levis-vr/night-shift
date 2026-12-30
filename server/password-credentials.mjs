import {randomBytes} from 'node:crypto';
// Selector is exposed within the password and contributes no claimed secret entropy.
export function generatePassword(){const selector=randomBytes(8).toString('base64url');return {selector,password:`Q2.${selector}.${randomBytes(16).toString('base64url')}`};}
export function parsePassword(raw){
 if(typeof raw!=='string')return null;
 const password=raw.replace(/^\p{White_Space}+|\p{White_Space}+$/gu,''),parts=/^Q2\.([A-Za-z0-9_-]{11})\.([A-Za-z0-9_-]{22})$/.exec(password);
 if(!parts)return null;
 for(const [part,length] of [[parts[1],8],[parts[2],16]]){const bytes=Buffer.from(part,'base64url');if(bytes.length!==length||bytes.toString('base64url')!==part)return null;}
 return {password,selector:parts[1]};
}
