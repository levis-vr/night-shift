import test from 'node:test';
import assert from 'node:assert/strict';
import {readLampPreference,renderGarland} from '../src/ui/holiday-lights.js';
import {NY} from '../src/content/holiday-writing.js';

const labels={off:NY('NY.LIGHTS.BULB.OFF'),on:NY('NY.LIGHTS.BULB.ON')};

test('archive lighting uses its full mask, with the six-light preference as fallback',()=>{
 const globals=['sessionStorage','localStorage'];
 const prior=globals.map(key=>Object.getOwnPropertyDescriptor(globalThis,key));
 const oldMask='010101';
 const archiveMask='100101110011110010';
 let saved=archiveMask;
 const layers=[{getItem:key=>key==='quest:lamp-preference'?oldMask:null},{getItem:key=>key==='quest:archive-lamps'?saved:null}];
 globals.forEach((key,index)=>Object.defineProperty(globalThis,key,{configurable:true,value:layers[index]}));
 const bits=value=>[...value].map(bit=>bit==='1');
 try{
  assert.deepEqual(readLampPreference(false),bits(oldMask));
  assert.deepEqual(readLampPreference(true),bits(archiveMask));
  saved='invalid';
  assert.deepEqual(readLampPreference(true),[...bits(oldMask),...Array(12).fill(true)]);
 }finally{
  globals.forEach((key,index)=>{
   const descriptor=prior[index];
   if(descriptor)Object.defineProperty(globalThis,key,descriptor);
   else delete globalThis[key];
  });
 }
});

test('legacy garland keeps independent labels and the historical group control',()=>{
 const html=renderGarland([false,true,true,true,true,true],labels);
 assert.equal((html.match(/data-holiday-bulb=/g)||[]).length,6);
 assert.ok(html.includes('aria-label="Зажечь лампочку 1"'));
 assert.ok(html.includes('aria-label="Погасить лампочку 6"'));
 assert.ok(html.includes('class="lamp-glass"'));
 assert.ok(html.includes('data-holiday-action="all-lights"'));
});

test('the Night Shift configuration has only individual lamps',()=>{
 const html=renderGarland(Array(18).fill(true),labels,{individualOnly:true});
 assert.equal((html.match(/data-holiday-bulb=/g)||[]).length,18);
 assert.ok(html.includes('data-amber-cord'));
 assert.ok(!html.includes('data-holiday-action="all-lights"'));
});
