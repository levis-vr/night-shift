import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {demo,demoOptions} from './helpers/anonymous-game.mjs';
import {fixture} from '../scripts/online-contract-fixtures.mjs';
import {cargoEvent,cargoState,cargoFiled,assertCargoTransition,validCargo,setCargo,fileCargo,enterCargo} from '../src/engine/cargo.js';
import {versionValidator} from '../src/online/server-validation.js';
import {completeChapter} from '../src/engine/state.js';
import {cargoLink} from '../src/ui/case-guidance.js';
import {archiveFolder} from '../src/ui/archive-folder.js';
import {pendingChecks} from '../src/ui/verification-status.js';

const start=()=>({started:true,completed:[],investigation:{noteSaved:true,events:[]}});
test('Warehouse · wide and short windows keep the compact actions past the clipping boundary',async()=>{
 const css=await readFile(new URL('../src/online/cargo/room.css',import.meta.url),'utf8');
 const rule=css.split('@media').find(part=>part.includes('min-aspect-ratio'));
 assert.ok(rule);
 const [,width,x,y,short]=rule.replace(/\s/g,'').match(/\(min-width:(\d+)px\)and\(min-aspect-ratio:(\d+)\/(\d+)\),\(min-width:\1px\)and\(max-height:(\d+)em\)/);
 const compact=(w,h)=>w>=width&&(w*y>=h*x||h<=short*16);
 for(const [w,h] of [[1152,607],[1600,607],[1728,704],[1728,823],[1728,824],[1920,820]])assert.ok(compact(w,h),w+'×'+h);
 for(const [w,h] of [[980,580],[1280,650],[1470,724],[1470,820]])assert.ok(!compact(w,h),w+'×'+h);
 assert.match(rule,/--step:clamp\(0px,.*var\(--cell\)/);
 assert.match(rule,/:is\(#check,#hint\)\s*\{\s*min-height:calc\(44px \+ var\(--step\)\)/);
 assert.doesNotMatch(rule,/automatic-recap|aria-expanded|--cell:/);
});

test('Warehouse · inventory, lamp and two fixed crates survive a round trip',()=>{
 const s=start();
 assert.ok(enterCargo(s));
 const b=cargoState(s);
 assert.equal(b.items.length,24);
 assert.equal(new Set(b.items.filter(id=>id!==null)).size,18);
 for(const slot of [0,15]){
  const broken=structuredClone(b);
  broken.angles[broken.items[slot]]=1;
  assert.equal(setCargo(s,null,broken),false);
 }
 [b.items[2],b.items[10]]=[b.items[10],b.items[2]];
 b.side=true;b.angles[b.items[2]]=2;
 assert.ok(setCargo(s,null,b));
 assert.deepEqual(cargoState(JSON.parse(JSON.stringify(s))),b);
 assert.equal(s.investigation.events.length,1);
 assert.deepEqual(pendingChecks(1,s),['Заполнить обе рамы']);
 const bad=structuredClone(s);
 bad.investigation.events.push(cargoEvent(bad));
 assert.equal(validCargo(bad),false);
 assert.throws(()=>assertCargoTransition(s,start()));
});

test('Warehouse · swapped roses fail together, correction and archive retain the actual proof',demoOptions,()=>{
 const d={...demo,archiveTheme:true},v=versionValidator(d);
 const s=fixture(d,0,{ready:true});
 const b=cargoState(s);
 assert.deepEqual(pendingChecks(1,s),['Проверить обе партии']);
 const swap=()=>{[b.items[4],b.items[19]]=[b.items[19],b.items[4]];};
 swap();b.side=true;
 assert.ok(setCargo(s,d,b));
 assert.equal(fileCargo(s,d).error,'MISS');
 const saved=v.validate(s);
 assert.ok(cargoState(saved).rejected);
 assert.ok(cargoState(saved).side);
 assert.deepEqual(cargoState(saved).items,b.items);
 const draft=structuredClone(saved);
 swap();assert.ok(setCargo(saved,d,b));
 const result=fileCargo(saved,d);
 assert.ok(completeChapter(1,result.answer,saved,d).ok);
 v.validateTransition(draft,saved);
 assert.ok(cargoFiled(saved));
 assert.equal(cargoLink(saved),'Груз 04 и утренний приказ');
 assert.match(archiveFolder(saved,d),/Два больших герба/);
 assert.doesNotMatch(archiveFolder(saved,d),/data-open="relay-/);
 const old=structuredClone(saved);
 old.investigation.events=old.investigation.events.filter(e=>e!==cargoEvent(saved));
 assert.equal(cargoState(v.validate(old)).legacy,true);
 assert.equal(cargoLink(old),'Перечитать вывод');
 assert.throws(()=>v.validateTransition(draft,old));
 assert.throws(()=>v.validateTransition(saved,old));
 v.validateTransition(old,old);
});

test('Warehouse · all synthetic checkpoints retain a validated first chapter',demoOptions,()=>{
 const v=versionValidator(demo);
 for(let n=1;n<=8;n++){
  const state=v.validate(fixture(demo,n));
  assert.equal(state.completed.length,n);
  assert.ok(cargoFiled(state));
 }
});
