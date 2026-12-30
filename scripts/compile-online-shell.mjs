import {watchArt} from './night-watch-assets.mjs';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {build} from 'esbuild';
import {inlineScript,onlineCsp} from './online-csp.mjs';
import {NY_TEXTS} from '../src/content/holiday-writing.js';

export async function compileOnlineShell(data,{root=process.cwd()}={}){
 const styles=['src/online/style.css','src/ui/holiday-lights.css','src/online/archive-theme.css','src/online/main-menu.css','src/online/watch-gate.css'];
 const css=(await Promise.all(styles.map(file=>readFile(path.join(root,file),'utf8')))).join('\n');
 const publicGarland={enabled:!!data.holiday?.enabled,individualOnly:true,labels:{off:NY_TEXTS['NY.LIGHTS.BULB.OFF'],on:NY_TEXTS['NY.LIGHTS.BULB.ON']}};
 const result=await build({entryPoints:[path.join(root,'src/online/shell.js')],bundle:true,write:false,platform:'browser',
  format:'iife',target:['chrome100','safari15.4'],minify:true,define:{__WATCH_ART__:await watchArt(root,true),__PUBLIC_GARLAND__:JSON.stringify(publicGarland)}});
 const script=inlineScript(result.outputFiles[0].text);
 const policy=onlineCsp(script.hash,{imageData:true});
 return '<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
  '<meta http-equiv="Content-Security-Policy" content="'+policy+'"><title>Ночная смена · Архив разведкорпуса</title>'+
  '<style>'+css+'</style><body class="online-page archive-ui watch-gate"><div class="watch-backdrop" aria-hidden="true"><div class="watch-yard"><div class="watch-snow"></div></div><div class="watch-indoors"></div></div><main class="online-shell" id="launcher"></main>'+
  '<noscript>Для игры нужен JavaScript и связь с сервером.</noscript><script>'+script.text+'</script></body></html>';
}
