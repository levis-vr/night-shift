import {syncChat} from '../engine/chat.js';
export const ENTRY_POLICY='server-entry-v1';
// Server-only story transition. Authentication belongs to Hosting, never this helper.
export function entryAuthorizer({validate,validateTransition}){
 return function authorizeEntry(state){
  const before=validate(structuredClone(state));
  if(before.started)return structuredClone(before);
  const next=structuredClone(before);
  next.started=true;next.chat.attachment='desk';syncChat(next);
  next.presentation={entry:'card',replyOpen:false,cursor:1};
  const result=validate(next);validateTransition(before,result);
  return result;
 };
}
