import { p256 } from '@noble/curves/nist.js';
import { sha256 } from '@noble/hashes/sha2.js';

export const utf8 = text => new TextEncoder().encode(text);
export const hex = bytes => Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
export const unhex = value => {
  if (typeof value !== 'string' || value.length % 2 || !/^[a-f\d]+$/i.test(value)) throw new Error('Неверный формат байтов');
  return Uint8Array.from(value.match(/../g), part => parseInt(part, 16));
};
export const hashBytes = bytes => hex(sha256(bytes));
export const hashText = text => hashBytes(utf8(text));
export const fingerprint = publicKey => hashBytes(unhex(publicKey));
export function verifySignature(payload, signature, publicKey) {
  try { return p256.verify(unhex(signature), utf8(payload), unhex(publicKey), { prehash: true, lowS: false }); }
  catch { return false; }
}
export function verifyDocument(document, certificates, trustedRoot = '') {
  if (!document) return { valid: false, trusted: false, chain: [], reason: 'Документ отсутствует' };
  const signer = certificates[document.signer];
  if (!signer || !verifySignature(document.payload, document.signature, signer.publicKey)) return { valid: false, trusted: false, chain: [], reason: 'Подпись документа не совпадает с его байтами' };
  if(document.type==='image') {
    try {
      const expected=JSON.parse(document.payload).sha256;
      const bytes=Uint8Array.from(atob(document.dataUrl.split(',')[1]),c=>c.charCodeAt(0));
      if(hashBytes(bytes)!==expected) return {valid:false,trusted:false,chain:[],reason:'Байты PNG не совпадают с подписанным отпечатком'};
    } catch {return {valid:false,trusted:false,chain:[],reason:'Подписанная запись PNG повреждена'};}
  }
  const chain = [];
  let cert = signer;
  const visited = new Set();
  while (cert) {
    if (visited.has(cert.id) || chain.length > 8) return { valid: true, trusted: false, chain, reason: 'Цепочка зациклена' };
    visited.add(cert.id);
    const issuer = certificates[cert.issuer];
    let fields;
    try { fields = JSON.parse(cert.payload); } catch { return { valid: true, trusted: false, chain, reason: 'Сертификат повреждён' }; }
    if (fields.id !== cert.id || fields.publicKey !== cert.publicKey || fields.issuer !== cert.issuer || !issuer || !verifySignature(cert.payload, cert.signature, issuer.publicKey)) return { valid: true, trusted: false, chain, reason: 'Подпись сертификата не подтверждена' };
    chain.push({ id: cert.id, fingerprint: fingerprint(cert.publicKey), issuer: cert.issuer });
    if (cert.issuer === cert.id) {
      const rootFingerprint = fingerprint(cert.publicKey);
      return { valid: true, trusted: Boolean(trustedRoot && rootFingerprint === trustedRoot), chain, rootFingerprint, reason: rootFingerprint === trustedRoot ? 'Байты и цепочка подтверждены выбранным корнем' : 'Подпись верна; корень не подтверждён бумажной карточкой' };
    }
    cert = issuer;
  }
  return { valid: true, trusted: false, chain, reason: 'Цепочка не ведёт к корню' };
}
