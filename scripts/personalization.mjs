export function validateConfig(config,{onlineSeed=false,redesign=false}={}) {
  if(!config||typeof config!=='object'||Array.isArray(config))throw new Error('Конфигурация должна быть JSON-объектом');
  const limits={recipientName:90,...(!redesign?{recipientCallsign:80}:{}),organizerName:90,trustedContactDisplay:160,...(!onlineSeed?{personalNote:240}:{}),finalLetter:12000};
  if(!['demo','gift'].includes(config.buildMode))throw new Error('buildMode должен быть demo или gift');
  for(const [field,limit] of Object.entries(limits))if(typeof config[field]!=='string'||!config[field].trim()||config[field].length>limit)throw new Error(`Заполни ${field}: непустой текст, до ${limit} символов`);
  if(config.buildMode==='gift'){
    for(const field of Object.keys(limits)){
      const value=config[field];
      if(/\[[^\]]*(?:имя|контакт|личн|фраз|подпис|замен|name|contact|insert)[^\]]*\]|демоверси|демонстраци|ДЕМО\s*[—:-]|\bDEMO\b/i.test(value))throw new Error(`Плейсхолдер в gift-поле ${field}`);
    }
    if(config.organizerName.trim()==='Твой связной'||config.trustedContactDisplay.trim()==='ДЕМО — привычный личный контакт связного')throw new Error('Замени демо-имя и контакт организатора');
  }
  if(config.trustedContactUrl){
    let valid=false;try{valid=typeof config.trustedContactUrl==='string'&&config.trustedContactUrl.length<=1000&&/^https:\/\/[^\s<>"']+$/.test(config.trustedContactUrl)&&new URL(config.trustedContactUrl).protocol==='https:';}catch{}
    if(!valid)throw new Error('Ссылка на контакт должна быть корректным https:// адресом');
  }
  if(config.siteUrl){let valid=false;try{valid=typeof config.siteUrl==='string'&&config.siteUrl.length<=1000&&/^https:\/\/[^\s<>"']+$/.test(config.siteUrl)&&new URL(config.siteUrl).protocol==='https:';}catch{}if(!valid)throw new Error('Адрес сайта должен быть корректным https:// адресом');}
  if(!onlineSeed&&config.voiceMessageAsset&&(typeof config.voiceTranscript!=='string'||!config.voiceTranscript.trim()))throw new Error('Для голосового сообщения нужна voiceTranscript');
  for(const field of ['photoAssets','musicAssets'])if(!Array.isArray(config[field])||config[field].length>10)throw new Error(`${field} должен быть массивом, до 10 файлов`);
  if(config.courtyard!==undefined&&(!config.courtyard||typeof config.courtyard!=='object'||Object.keys(config.courtyard).some(k=>k!=='image')||typeof config.courtyard.image!=='string'||!config.courtyard.image.trim()))throw new Error('courtyard задаётся как {image: путь к изображению}');
  if(config.handwrittenPhrase!==undefined&&(typeof config.handwrittenPhrase!=='string'||config.handwrittenPhrase.length>240))throw new Error('handwrittenPhrase: текст до 240 символов или пустая строка');
  if(config.soundEffects!==undefined){
    if(!config.soundEffects||typeof config.soundEffects!=='object'||Array.isArray(config.soundEffects)||Object.keys(config.soundEffects).some(id=>!['paper','envelope','stamp'].includes(id)))throw new Error('soundEffects: только paper, envelope и stamp');
    for(const entry of Object.values(config.soundEffects))if(!(typeof entry==='string'&&entry.trim()||entry&&typeof entry==='object'&&typeof entry.path==='string'&&entry.path.trim()&&typeof entry.title==='string'))throw new Error('Для эффекта нужен путь или {path,title}');
  }
  return true;
}

export function optionalKeepsake(config){
 const text=config.handwrittenPhrase?.trim();
 if(text)return {text,preview:false};
 return null;
}
