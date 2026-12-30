import {NY} from '../content/holiday-writing.js';
export const HOLIDAY_CALM_SCENES=['desk','final-letter','warm-two','warm-four','warm-seven'];
export const NY_SCENES={
 window:{open:'NY.S3.WINDOW.OPEN',lines:[['NY.S3.WINDOW.01','armin',''],['NY.S3.WINDOW.02','armin','']]},
 branch:{open:'NY.C3.BRANCH.OPEN',lines:[['NY.C3.BRANCH.01','hange','записка'],['NY.C3.BRANCH.02','moblit','ниже'],['NY.C3.BRANCH.03','hange','на полях']]},
 lights:{open:'NY.C4.LIGHTS.OPEN',lines:[['NY.C4.LIGHTS.01','armin',''],['NY.C4.LIGHTS.02','armin','']]},
 'second-glass':{open:'NY.C5.SECOND_GLASS.OPEN',lines:[['NY.C5.SECOND_GLASS.01','armin',''],['NY.C5.SECOND_GLASS.02','armin','']]},
 mug:{open:'NY.MUG.USE',lines:[['NY.MUG.LEVI.01','levi','приписка']]},
 box:{open:'NY.BOX.PLAY',lines:[['NY.BOX.ARMIN.01','armin','']]},
 'parcel-arrival':{open:'NY.F.PARCEL.OPEN',lines:[['NY.F.PARCEL.01','armin','']]},
 envelope:{open:'NY.F.PARCEL.OPEN',lines:[]}
};
export function holidayScene(s){if(s.branchReady&&!s.finaleConfirmed)return null;return !s.started?'entry':HOLIDAY_CALM_SCENES.includes(s.chat.attachment)?s.chat.attachment:null;}
export function holidayEnabled(data){return data.holiday?.enabled===true;}
export function holidayViewed(s,id){try{return JSON.parse(s.drafts.seasonal?.seen||'[]').includes(id);}catch{return false;}}
export function seasonalConversationAllowed(s){return s.started&&s.investigation.events.includes('C1.greeting-answer')&&!s.branchReady&&!s.finaleConfirmed;}
export function holidayAvailable(s,id,reread=false){return reread?seasonalConversationAllowed(s)&&holidayViewed(s,id)&&(!['box','mug','lights'].includes(id)||s.completed.length<7):holidayEligible(s,id);}
export function holidayEligible(s,id){
 const ready=s.started&&s.investigation.events.includes('C1.greeting-answer');
 if(['parcel-arrival','envelope'].includes(id))return s.finaleConfirmed&&(id!=='envelope'||parcelStage(s)>=2);
 if(!ready||!seasonalConversationAllowed(s))return false;
 if(id==='window')return s.completed.length===0;
 if(id==='box')return s.completed.length<7;
 if(id==='branch')return s.completed.includes(3);
 if(id==='lights')return s.completed.includes(4)&&s.completed.length<7;
 if(id==='second-glass')return s.completed.includes(5);
 if(id==='mug')return s.drafts.seasonal?.leviRead==='1'&&s.completed.length<7;
 return false;
}
export function markHolidayViewed(s,id){if(!holidayEligible(s,id)||holidayViewed(s,id))return false;const seen=JSON.parse(s.drafts.seasonal?.seen||'[]');s.drafts.seasonal={...s.drafts.seasonal,edition:'ny1',seen:JSON.stringify([...seen,id])};return true;}
export function holidayItemVisible(id,s,data){
 if(!holidayEnabled(data)||holidayScene(s)!=='desk'||!s.started)return false;
 if(id==='tea')return true;
 if(id==='musicbox')return s.investigation.events.includes('C1.greeting-answer');
 if(id==='sprig')return s.completed.includes(3);
 if(id==='second-cup')return s.completed.includes(5);
 if(id==='closed-parcel')return s.finaleConfirmed;
 return false;
}
export function parcelStage(s){if(s.finalContactConfirmed)return 3;if(s.drafts.delivery?.parcel!==undefined)return Number(s.drafts.delivery.parcel);return Object.hasOwn(s.drafts,'delivery')?3:0;}
export function setParcelStage(s,stage){if(!s.finaleConfirmed||!s.completed.includes(8)||!Number.isInteger(stage)||stage<0||stage>3)return false;s.drafts.delivery={...s.drafts.delivery,parcel:String(Math.max(parcelStage(s),stage))};return true;}
export function validateHolidaySave(s,data){
 const draft=s.drafts.seasonal;
 if(data.holiday?.enabled&&!draft)throw Error('Не указана сезонная редакция сохранения.');
 if(!draft)return;
 if(draft.edition!=='ny1'||typeof draft.seen!=='string')throw Error('Неизвестная сезонная редакция.');
 if(draft.leviRead!==undefined&&(draft.leviRead!=='1'||!s.completed.includes(4)))throw Error('Записка Леви ещё не прочитана.');
 let seen;try{seen=JSON.parse(draft.seen);}catch{throw Error('Повреждены отметки приписок.');}
 if(!Array.isArray(seen)||seen.length>8||new Set(seen).size!==seen.length||seen.some(id=>!Object.hasOwn(NY_SCENES,id)))throw Error('Неизвестная приписка.');
 // Completed notes remain readable after their original availability window.
 for(const id of seen){const ready=s.started&&s.investigation.events.includes('C1.greeting-answer');if(!ready||id==='branch'&&!s.completed.includes(3)||id==='lights'&&!s.completed.includes(4)||id==='second-glass'&&!s.completed.includes(5)||id==='mug'&&s.drafts.seasonal?.leviRead!=='1'||['parcel-arrival','envelope'].includes(id)&&!s.finaleConfirmed||id==='envelope'&&parcelStage(s)<2)throw Error('Приписка относится к недоступному событию.');}
}
export function holidayLines(s,id,reread=false){return holidayAvailable(s,id,reread)?NY_SCENES[id]?.lines.map(([textId,speakerId,source])=>({textId,speakerId,source,text:NY(textId)}))||[]:[];}
