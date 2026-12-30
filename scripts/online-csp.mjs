import {createHash} from 'node:crypto';

export function inlineScript(source) {
 const text = source.replace(/\r\n?/gu, '\n').replace(/<\/script/giu, '<\\/script');
 const digest = createHash('sha256').update(text, 'utf8').digest('base64');
 return {text, hash: `'sha256-${digest}'`};
}

export function htmlScriptHashes(html) {
 const open = /<script(?: type="module")?>/u.exec(html);
 const end = open && html.indexOf('</script>', open.index + open[0].length);
 if (!open || end < 0 || html.indexOf('</script>', end + 9) !== -1) {
  throw Error('Expected one inline script in online HTML');
 }
 return [inlineScript(html.slice(open.index + open[0].length, end)).hash];
}

export function onlineCsp(hash, {player = false, imageData = false, cinema = false} = {}) {
 const assets = player ? ' img-src data: blob:; media-src data: blob: \'self\'; font-src data:;' : imageData ? ' img-src data:;' : '';
 const frames=player&&cinema?"'self'":"'none'";
 return `default-src 'none'; script-src ${hash}; style-src 'unsafe-inline';${assets} connect-src 'self'; worker-src 'none'; form-action 'self'; base-uri 'none'; frame-src ${frames}; object-src 'none'`;
}

export function verifiedScriptSources(manifest,file,html) {
 if(manifest.scriptHashes===undefined)return undefined;
 const declared=manifest.scriptHashes[file],actual=htmlScriptHashes(html);
 if(!Array.isArray(declared)||declared.length!==actual.length||actual.some(hash=>!declared.includes(hash))) {
  throw Error('Invalid CSP script hashes for '+file);
 }
 return actual;
}
