// Cache pure verification work by every byte-bearing argument, never by an ID,
// chapter, state flag or object identity. Changed bytes always require verification.
const signatures=new Map(),images=new Map(),pngs=new Map();
function cached(map,key,compute,limit){if(map.has(key))return map.get(key);const value=compute();if(map.size>=limit)map.delete(map.keys().next().value);map.set(key,value);return value;}
export function cachedSignature(payload,signature,publicKey,compute){return cached(signatures,JSON.stringify([payload,signature,publicKey]),compute,512);}
export function cachedImage(dataUrl,expected,compute){return cached(images,JSON.stringify([dataUrl,expected]),compute,4);}
export function cachedPNG(dataUrl,compute){return structuredClone(cached(pngs,dataUrl,compute,4));}
