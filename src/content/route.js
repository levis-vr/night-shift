import {MEASUREMENT,ROUTE_HEADER} from './chronology.js';
// One dataset drives the SVG, accessible tables, print and route validator.
export const WALL_MAP=[
 {id:'M',name:'Мария',values:[2,7,4]},
 {id:'R',name:'Роза',values:[6,1,3]},
 {id:'S',name:'Сина',values:[9,5,8]}
];
export const ROUTE_EDGES=[
 ['M1','R1',4],['M1','R2',7],['M2','R1',6],['M2','R3',5],['M3','R2',5],['M3','R3',4],
 ['R1','S1',6],['R1','S3',8],['R2','S2',5],['R2','S3',7],['R3','S1',7],['R3','S2',9]
];
export const QUEST_CAPTURE={CaptureId:'Q-17',CapturedAt:'09:26:00',GameDay:'D1',ClockOffsetMinutes:4,RouteCount:3,WallOrder:'M,R,S',RouteCheckModulus:7,RouteCheckRemainder:0,RouteCheckAlgorithm:'sum(postValue) mod 7',CameraLabel:'Полевая камера Моблита',Caption:'Снимок на последнем посту Сины',Software:'Quest fixture'};
export const ROUTE_RULES={id:'ML-17',registeredAt:'D1 09:24',header:ROUTE_HEADER,...MEASUREMENT,departure:'09:08',noStops:true,wallOrder:['M','R','S'],values:WALL_MAP,edges:ROUTE_EDGES};
export const postValue=id=>WALL_MAP.find(w=>w.id===id?.[0])?.values[Number(id?.[1])-1];
export const minutes=value=>{const m=/^(?:D1 )?(\d{2}):(\d{2})(?::\d{2})?$/.exec(value||'');return m&&Number(m[1])<24&&Number(m[2])<60?Number(m[1])*60+Number(m[2]):NaN;};
