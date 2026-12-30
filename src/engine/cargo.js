import {newSupply,ORDER_IDS,SERVICES} from '../content/supply.js';
import {allSupplyPaths,checkSupplyDocuments,evaluateSupply} from './supply.js';

// These are the physical profiles of the approved stencils. The first two
// contacts on the rim run clockwise. A third, where present, faces the centre.
const profiles=['33','312','11','133','31','121','21','130','02','222','20','032','30','001','03','300','2310','2210'];
const contacts=profiles.map(code=>{
 const p=Array.from(code,Number);
 const side=(n,reverse=false)=>[n>>1,reverse?2-n%2:1+n%2];
 if(p.length===2)return [null,side(p[1]),side(p[0],true),null];
 if(p.length===3)return [null,side(p[1]),side(p[2],true),side(p[0],true)];
 return p.map(n=>side(n));
});
const initialItems=[0,1,null,11,null,null,4,5,2,6,15,17,16,7,12,8,9,10,null,null,3,null,13,14];
const initialAngles=[0,0,0,3,1,3,1,0,0,0,3,2,0,1,2,2,3,1];

function validBoard({items,angles,side,rejected}){
 if(!Array.isArray(items)||items.length!==24||!Array.isArray(angles)||angles.length!==18||
    typeof side!=='boolean'||typeof rejected!=='boolean'||items[0]!==0||items[15]!==8||angles[0]!==0||angles[8]!==0)return false;
 const seen=new Set();
 for(const id of items){
  if(id===null)continue;
  if(!Number.isInteger(id)||id<0||id>=18||seen.has(id))return false;
  seen.add(id);
 }
 for(const turn of angles)if(!Number.isInteger(turn)||turn<0||turn>3)return false;
 return seen.size===18;
}
const full=({items})=>items.slice(9,15).every(id=>id===null);
function fits({items,angles}){
 // Only called after checking inventory and empty reserve. Each side is
 // measured clockwise on its own crate, so opposite cord positions sum to 3.
 const edge=(pos,d)=>contacts[items[pos]][(d+4-angles[items[pos]])%4];
 function meet(pos,d,other){
  const a=edge(pos,d),b=edge(other,d+2);
  return a&&b&&a[0]===b[0]&&a[1]+b[1]===3;
 }
 for(const start of [0,15]){
  for(let i=0;i<9;i++){
   const pos=start+i,col=i%3;
   if((col===0&&edge(pos,3))||(col===2&&edge(pos,1))||(i<3&&edge(pos,0))||(i>=6&&edge(pos,2)))return false;
   if((col<2&&!meet(pos,1,pos+1))||(i<6&&!meet(pos,2,pos+3)))return false;
  }
 }
 return true;
}

// One replaceable event in the existing schema, including the reserve slots.
// RC3.3 keeps these bytes even when a player finishes the old task on rollback.
const namespace='C1.cargo';
const isCargo=id=>id===namespace||id.startsWith(namespace+'.');
export const cargoEvent=s=>s.investigation.events.find(isCargo);
function decode(event){
 const match=/^C1\.cargo\.([0-9a-h-]{24})\.([0-3]{18})\.([01])([drf])$/.exec(event);
 if(!match)return null;
 const board={items:Array.from(match[1],id=>id==='-'?null:parseInt(id,18)),angles:Array.from(match[2],Number),
  side:match[3]==='1',rejected:match[4]==='r',filed:match[4]==='f'};
 return validBoard(board)?board:null;
}
function store(s,board,stage){
 const ids=board.items.map(id=>id===null?'-':id.toString(18)).join('');
 const event=namespace+'.'+ids+'.'+board.angles.join('')+'.'+Number(board.side)+stage;
 const events=s.investigation.events,index=events.findIndex(isCargo);
 if(index>=0)events[index]=event;
 else if(events.length<120)events.push(event);
 else return false;
 return true;
}
export function cargoState(s){
 const board=decode(cargoEvent(s)),done=s.completed.includes(1),legacy=done&&!board?.filed;
 return {items:board?.items??[...initialItems],angles:board?.angles??[...initialAngles],side:!!board?.side,
  rejected:!done&&!!board?.rejected,done,legacy};
}
function active(s){
 return s.started&&s.investigation.noteSaved&&!s.completed.length;
}
export function enterCargo(s,d){
 if(!active(s))return false;
 return cargoEvent(s)?!!decode(cargoEvent(s)):store(s,cargoState(s),'d');
}
export function setCargo(s,d,board){
 if(!active(s)||!board||!validBoard(board))return false;
 if(board.rejected&&(!full(board)||fits(board)))return false;
 return store(s,board,board.rejected?'r':'d');
}
export function validCargo(s){
 const events=s.investigation.events.filter(isCargo);
 if(!events.length)return true;
 if(events.length!==1||!s.started||!s.investigation.noteSaved)return false;
 const board=decode(events[0]);
 if(!board)return false;
 if(board.filed)return s.completed.includes(1)&&full(board)&&fits(board);
 // An unfiled cargo draft can coexist with an accepted *old* proof after
 // rollback. The transition validator never permits a new filing this way.
 return !board.rejected||(full(board)&&!fits(board));
}
export function cargoFiled(s){
 const board=decode(cargoEvent(s));
 return !!board?.filed&&s.started&&s.investigation.noteSaved&&full(board)&&fits(board);
}
export function assertCargoTransition(old,next){
 // The trusted prior save distinguishes a real RC3.3 completion from a
 // new submission which only supplies the old signed evidence.
 const before=cargoEvent(old),after=cargoEvent(next);
 if(old.completed.includes(1)){
  if(before!==after)throw Error('Accepted cargo changed');
 }else if(next.completed.includes(1)){
  if(!cargoFiled(next))throw Error('Missing cargo proof');
 }else if(before&&!after)throw Error('Missing cargo draft');
}

// RC3.3 validates a signed supply conclusion on every read. Derive the
// compatible evidence from the original signed file only after both frames
// fit. Leave visits, manual checks, saved paths and working selections alone.
function supplyProof(s,d){
 const pack=checkSupplyDocuments(d,d.rootFingerprint);
 if(!pack.ok)return null;
 const paths=Object.fromEntries(ORDER_IDS.map(id=>[id,allSupplyPaths(d.documents[id].signer,d,d.rootFingerprint)]));
 const positive=id=>SERVICES.map(service=>paths[id].find(p=>p.firstService===service&&p.ok)).filter(Boolean);
 const eligible=ORDER_IDS.filter(id=>positive(id).length>=pack.policy.independentServices);
 if(eligible.length!==1)return null;
 const [order]=eligible,other=ORDER_IDS.find(id=>id!==order);
 const q=structuredClone(s.investigation.supply);
 q.decision=order;
 q.checked=true;
 q.positive[order]=positive(order).slice(0,pack.policy.independentServices).map(p=>p.path);
 const negative=newSupply().negative[other];
 let count=0;
 for(const service of SERVICES){
  const group=paths[other].filter(p=>p.firstService===service),row=negative.rows[service];
  if(!group.length)return null;
  row.paths=group.map(p=>p.path);
  const failure=group.find(p=>!p.ok);
  if(!failure){
   count++;
   row.reason=group.length>1?'SHARED_FIRST':'USABLE';
   if(group.length>1)row.first=service;
  }else{
   row.reason={time:'EXPIRED',revoked:'REVOKED',rights:'NO_ORDER_RIGHT'}[failure.reason];
   row.basis=failure.edge;
   if(failure.reason==='revoked')row.revocation=pack.revocations.find(r=>r.certificateId===failure.edge)?.id;
  }
 }
 negative.count=String(count);
 negative.conclusion='insufficient';
 q.negative[other]=negative;
 const sample={...s,rootFingerprint:d.rootFingerprint,investigation:{...s.investigation,supply:q}};
 return evaluateSupply(sample,d).ok?q:null;
}
export function fileCargo(s,d){
 const board=decode(cargoEvent(s));
 if(!active(s)||!board||!full(board))return {error:'CHECK'};
 if(!fits(board)){
  store(s,board,'r');
  return {error:'MISS'};
 }
 const proof=supplyProof(s,d);
 if(!proof)return {error:'CHECK'};
 store(s,board,'f');
 s.rootFingerprint=d.rootFingerprint;
 s.investigation.supply=proof;
 return {answer:{root:d.rootFingerprint,message:proof.decision}};
}
