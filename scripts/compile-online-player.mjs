import {cargoAssets,legacyPlayer} from './cargo.mjs';
import {matchesCapture,watchArt} from './night-watch-assets.mjs';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {build} from 'esbuild';
import {onlinePlayerData} from './online-private-content.mjs';
import {inlineScript,onlineCsp} from './online-csp.mjs';
import {onlinePlugin} from './online-transform.mjs';
import {onlineValidationPlugin} from './online-validation-transform.mjs';
import {PAPER_CALLSIGN} from '../src/content/redesign-callsign.js';
export async function compileOnlinePlayer(data,{root=process.cwd()}={}){
 const redesign=data.entryCapability===PAPER_CALLSIGN;
 const runtimeData={...onlinePlayerData(data),art:{},cargo:await cargoAssets(root),capturePreview:matchesCapture(data),authMode:'password-only',archiveTheme:true};
 const uiStyles=['style.css','materials.css','rework.css','remarks.css','play-feel.css','return-moments.css','holiday-lights.css','holiday.css'].map(file=>'src/ui/'+file);
 const styles=[...uiStyles,'src/online/style.css','src/online/archive-theme.css'];
 styles.push('src/online/night-shift.css','src/online/player-workspace.css','src/online/watch-room.css','src/online/watch-album.css',redesign?'src/online/letter/host.css':'src/online/legacy-player/letter/host.css','src/online/letter/reader.css','src/ui/field-notes.css','src/ui/folio-desk.css','src/ui/time-desk.css','src/ui/experiment-desk.css','src/ui/plan-desk.css','src/ui/archive-folder.css','src/online/cargo-scene.css');
 let css=(await Promise.all(styles.map(file=>readFile(path.join(root,file),'utf8')))).join('\n');
 const result=await build({entryPoints:[path.join(root,'src/ui/app.js')],bundle:true,write:false,format:'esm',platform:'browser',target:['chrome100','safari15.4'],minify:true,legalComments:'inline',define:{__WATCH_ART__:await watchArt(root),__BUILD_DATA__:JSON.stringify(runtimeData)},plugins:[...(redesign?[]:[legacyPlayer(root)]),onlinePlugin(root,{unified:redesign,passwordOnly:!redesign}),onlineValidationPlugin()]});
 const script=inlineScript(result.outputFiles[0].text);
 let template=await readFile(path.join(root,'src/ui/index.html'),'utf8');template=template.replace("<body>",'<body class="archive-ui">').replace(/(<meta http-equiv="Content-Security-Policy" content=")[^"]+"/u,'$1'+onlineCsp(script.hash,{player:true})+'"').replace('<script>/*__BUNDLE__*/','<script type="module">/*__BUNDLE__*/').replace('и открой этот HTML в Safari, Chrome или Edge.','и открой ссылку игры в Safari, Chrome или Edge.');
 return template.replace('/*__STYLES__*/',()=>css).replace('/*__BUNDLE__*/',()=>script.text);
}
