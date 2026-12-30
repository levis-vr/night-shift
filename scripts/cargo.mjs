import {readFile} from 'node:fs/promises';
import {join,dirname,relative} from 'node:path';

export async function cargoAssets(root){
 const file=(name,encoding='utf8')=>readFile(join(root,'src/online/cargo',name),encoding);
 const picture=name=>file(name+'.webp','base64');
 const all=(n,load)=>Promise.all(Array.from({length:n},(_,i)=>load(i)));
 const markup=await file('room.html');
 const css=(await file('room.css')).replace('%%DESK%%',await picture('desk'));
 return {markup,css,imgs:await all(18,i=>picture('lid-'+i)),
  lights:await all(18,i=>all(4,k=>picture('light-'+i+'-'+k))),
  turns:[0,0,0,3,1,3,1,0,0,0,3,2,0,1,2,2,3,1]};
}

// Keep the fallback player separate from paper-callsign builds.
export function legacyPlayer(root){
 return {name:'pinned-legacy-player',setup(build){
  const base=join(root,'src/online');
  build.onLoad({filter:/[/\\]online[/\\](?:game-runtime|redesign-entry-view|letter[/\\]host)\.js$/}, async args=>{
   const name=relative(base,args.path);
   if(name.startsWith('..'))return;
   return {contents:await readFile(join(base,'legacy-player',name),'utf8'),loader:'js',resolveDir:dirname(args.path)};
  });
 }};
}
