import {NY_HANDOFF_SHA256} from '../src/content/holiday-writing.js';
import {readFile} from 'node:fs/promises';import path from 'node:path';import {createHash} from 'node:crypto';
export async function holidayAssets(root,mode='off'){
 if(mode==='off')return undefined;if(!['review','release'].includes(mode))throw Error('Holiday mode: off, review or release');
 const box=await readFile(path.join(root,'assets/holiday/jingle-bells-music-box.wav')),paper=await readFile(path.join(root,'assets/holiday/parcel-paper.wav')),info=JSON.parse(await readFile(path.join(root,'assets/holiday/audio-info.json')));
 return {enabled:true,reviewProps:false,writingStatus:'approved',writingSha256:NY_HANDOFF_SHA256,assets:{musicBox:'data:audio/wav;base64,'+box.toString('base64'),paper:'data:audio/wav;base64,'+paper.toString('base64')},audio:{...info,deliveryFormat:'PCM WAV, 24 kHz stereo, 16-bit',musicBoxSha256:createHash('sha256').update(box).digest('hex'),paperSha256:createHash('sha256').update(paper).digest('hex')}};
}
