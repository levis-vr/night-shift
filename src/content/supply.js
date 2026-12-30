// Message certificates identify keys; these separate records authorize supply orders.
export const ORDER_IDS=['relay-original','relay-reserve'];
export const SERVICES=['K','L','M'];
export const SUPPLY_NAMES={ROOT:'Штаб',K:'Канцелярия',L:'Снабжение',M:'Дежурная служба',X:'Смена 1',Y:'Смена 2',RELAY:'Отправитель A',RESERVE:'Отправитель B'};
export const SERVICE_ACCUSATIVE={K:'Канцелярию',L:'Снабжение',M:'Дежурную службу'};
const edge=(id,from,to,rights,fromTime='08:00',until='10:00')=>({id,from,to,rights,validFrom:fromTime,validUntil:until,day:'D1',scope:'supply-orders',delegation:true});
export const SUPPLY_RECORDS=[
 edge('e01','ROOT','K',['orders','read'],'07:00','12:00'),
 edge('e02','ROOT','L',['orders','read'],'07:00','12:00'),
 edge('e03','ROOT','M',['orders','read'],'07:00','12:00'),
 edge('e04','K','RELAY',['orders']),edge('e05','L','RELAY',['orders']),
 edge('e06','M','RELAY',['orders'],'07:00','08:00'),
 edge('e07','K','X',['orders']),edge('e08','X','RESERVE',['orders']),
 edge('e09','K','Y',['orders']),edge('e10','Y','RESERVE',['orders']),
 edge('e11','L','RESERVE',['read']),edge('e12','M','RESERVE',['orders'])
];
export const SUPPLY_TIME='08:30';
export const SUPPLY_REVOCATIONS=[{id:'r12',certificateId:'e12',effectiveAt:'D1 08:20'}];
export const SUPPLY_POLICY={scope:'supply-orders',day:'D1',issuedAt:'D1 07:50',checkTime:SUPPLY_TIME,requiredRight:'orders',independentServices:2};
export const SUPPLY_REASONS={
 USABLE:'Есть действующий путь: службу можно учесть',
 SHARED_FIRST:'Пути действуют, но начинаются с одной службы: учитываю её один раз',
 NO_ORDER_RIGHT:'Путь не разрешает приказы',
 EXPIRED:'Разрешение закончилось к моменту проверки',
 REVOKED:'Подтверждение отозвано к моменту проверки',
 BAD_SIGNATURE:'Подпись документа не подтвердилась',
 NO_PATH:'В полном пакете нет пути от этой службы к отправителю'
};
export function newSupply(){
 const row=()=>({paths:[],reason:'',basis:'',revocation:'',first:'',verified:false});
 const negative=()=>({open:false,rows:Object.fromEntries(SERVICES.map(id=>[id,row()])),count:'',conclusion:''});
 return {paths:Object.fromEntries(ORDER_IDS.map(id=>[id,[[],[]]])),saved:Object.fromEntries(ORDER_IDS.map(id=>[id,[]])),positive:Object.fromEntries(ORDER_IDS.map(id=>[id,[[],[]]])),negative:Object.fromEntries(ORDER_IDS.map(id=>[id,negative()])),selected:'',decision:'',activePath:0,checked:false,view:{rule:false,tab:'branch',service:'',expanded:[],revocations:[],filter:'all',conclusion:false}};
}
