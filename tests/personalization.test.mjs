import test from 'node:test';
import assert from 'node:assert/strict';
import { validateConfig } from '../scripts/personalization.mjs';
const fixture={buildMode:'gift',recipientName:'Получательница тестовой сборки',recipientCallsign:'ИСКРА',organizerName:'Организатор тестовой сборки',trustedContactDisplay:'Тестовый привычный контакт',trustedContactUrl:'',personalNote:'Тестовая приписка для проверки печати.',finalLetter:'Проверка личного письма. Твой связной.',photoAssets:[],musicAssets:[],voiceMessageAsset:'',voiceTranscript:''};
test('Персонализация принимает обычное письмо и отсекает незаполненный подарок',()=>{
  assert.ok(validateConfig(fixture));
  for(const patch of [{recipientName:'[имя]'},{organizerName:'Твой связной'},{personalNote:'ДЕМО — заменить приписку'},{finalLetter:''},{trustedContactUrl:'javascript:alert(1)'},{voiceMessageAsset:'voice.mp3',voiceTranscript:''},{photoAssets:Array(11).fill('a.png')},{recipientCallsign:'a'.repeat(81)}])assert.throws(()=>validateConfig({...fixture,...patch}));
});
