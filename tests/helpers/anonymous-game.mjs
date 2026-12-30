import {readFile,readdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';

// TEST_DEMO_GAMES points to the games/ folder of an anonymous online build.
// Never read a live invite, organizer files or a player's saved progress.
async function anonymousGame(){
 const explicit=process.env.TEST_DEMO_GAMES||process.env.TIME_DEMO_GAMES;
 const folders=explicit?[explicit]:['.work/review/games','.work/rest-implementation/lab/.work/review/games','.work/c1-implementation/lab/.work/chapter-i/games','online-release/games'];
 for(const location of folders){
  const folder=resolve(location);
  const names=await readdir(folder).catch(error=>{if(!explicit&&error.code==='ENOENT')return [];throw error;});
  const id=names.find(name=>/^ONLINE-DEMO-[A-Z0-9-]+$/.test(name));
  if(!id)continue;
  const data=JSON.parse(await readFile(join(folder,id,'validation-data.json'),'utf8'));
  if(data.buildId!==id||data.media?.photos?.length)throw Error('Expected anonymous game data');
  // Legacy validation bundles omit the original callsign. Supply a synthetic
  // name to the fixture in memory only, never to the game or its stored data.
  if(!data.entryCapability&&data.personal&&!data.personal.recipientCallsign)
   data.personal.recipientCallsign='Проверка';
  return data;
 }
 if(explicit)throw Error('Missing anonymous game in TEST_DEMO_GAMES');
 return null;
}
export const demo=await anonymousGame();
export const demoOptions={skip:demo?false:'Set TEST_DEMO_GAMES to an anonymous online games directory'};
