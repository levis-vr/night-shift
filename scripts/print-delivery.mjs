export function validatePrintDelivery(delivery){
 if(delivery.mode!=='online')throw new Error('This print workflow supports online delivery only');
 let url;try{url=new URL(delivery.siteUrl);}catch{throw new Error('Configure the release siteUrl before printing');}
 const local=['127.0.0.1','localhost','[::1]'].includes(url.hostname);
 if(url.username||url.password||url.search||url.hash||!(url.protocol==='https:'||local&&url.protocol==='http:'))throw new Error('Use HTTPS, or loopback HTTP for local review; no credentials, query or fragment in siteUrl');
 if(delivery.authMode==='password-only')return {local,siteUrl:url.href};
 const card=delivery.invitation;
 for(const [key,max]of [['inviteId',128],['accessSecret',512]])if(typeof card?.[key]!=='string'||!card[key].trim()||card[key].length>max||/[\r\n\x00-\x1f]/.test(card[key]))throw new Error('A specific invitation is required for the personal print set');
 return {local,siteUrl:url.href};
}
