export const amberTone=index=>['gold','honey','champagne','gold'][index%4];
export const amberDrop=index=>[7,11,8,6,9,10][index%6];

const clips=[1/4,7/12,11/12];
const curvature=1.1,arcTop=Math.cosh(curvature/2),arcDepth=arcTop-1;
const clampShoulder=.022;
const sag=t=>(arcTop-Math.cosh(curvature*(.5-t)))/arcDepth;
const shoulderDepth=sag(clampShoulder);
const shoulderSlope=curvature*Math.sinh(curvature*(.5-clampShoulder))/arcDepth;

export function amberCableY(t){
 const turn=3*t+.25,span=turn-Math.floor(turn);
 const distance=Math.min(span,1-span);
 if(distance>=clampShoulder)return 7+30*sag(distance);
 // Round the turn inside the clamp without flattening the suspended span.
 const u=distance/clampShoulder;
 return 7+30*u*u*(shoulderDepth*(3-2*u)+shoulderSlope*clampShoulder*(u-1));
}

export const amberSwing={
 options:{duration:1120,easing:'linear'},
 frames:Array.from({length:29},(_,index)=>{
  const progress=index/28,t=progress*1.12;
  const angle=7*Math.exp(-3.8*t)*Math.sin(4*Math.PI*progress);
  return {transform:`rotate(${angle.toFixed(3)}deg)`};
 }),
};

const strands=[
 ['#080608a8',5.2,1.8,0,0],
 ['#2b2020',3.8,0,0,0],
 ['#986247',1.6,-.25,0,.94],
 ['#c1966b',1.05,.2,Math.PI,.88],
 ['#f5d1a284',.65,-1.1,0,.54],
];

export const amberCableMarkup=strands.map(([color,width])=>
 `<path class="amber-strand" stroke="${color}" stroke-width="${width}"/>`,
).join('')+clips.map(()=>`<g class="amber-clip">
 <path d="M-3.5 1v-3.4Q0-7 3.5-2.4V1" stroke="#221819" stroke-width="2.8"/>
 <path d="M-3.5 .7v-3.5Q0-7.4 3.5-2.8V.7" stroke="#c59b6b" stroke-width="1.25"/>
 <circle cy="-4.9" r="1.3" fill="#d9bc87" stroke="#352925" stroke-width=".4"/>
 <path d="M-.65-5.1h1.3" stroke="#6a4f35" stroke-width=".45"/>
</g>`).join('');

export function drawAmberCable(svg,width){
 svg.setAttribute('viewBox',`0 0 ${width} 52`);
 // Resolve the highlights along the copper twist at every display density.
 const steps=Math.ceil(width/1.12);
 const samples=[...Array.from({length:steps+1},(_,i)=>i/steps),...clips,...clips.map(t=>t-1/6)].sort((a,b)=>a-b);
 svg.querySelectorAll('.amber-strand').forEach((line,index)=>{
  const [,,offset,phase,twist]=strands[index];
  const points=samples.map(t=>{
   const x=t*width,y=amberCableY(t)+offset+twist*Math.sin(x*.77+phase);
   return `${x.toFixed(2)} ${y.toFixed(2)}`;
  });
  line.setAttribute('d','M'+points.join('L'));
 });
 svg.querySelectorAll('.amber-clip').forEach((clip,index)=>{
  const t=clips[index];clip.setAttribute('transform',`translate(${t*width} ${amberCableY(t)})`);
 });
}

export function amberBulb(index){
 const drop=amberDrop(index);
 const brass='amber-brass-'+index,glass='amber-glass-'+index,light='amber-light-'+index;
 const filament='M-3.3 21.5l.9-3.2 .9 3.6 .9-3.5 .9 3.5 .9-3.6 .9 3.5 .9-2.9';
 return `<svg class="amber-bulb-art" viewBox="0 0 44 45">
  <defs>
   <linearGradient id="${brass}">
    <stop stop-color="#302524"/><stop offset=".23" stop-color="#65513d"/><stop offset=".46" stop-color="#b3986d"/><stop offset=".65" stop-color="#72583e"/><stop offset="1" stop-color="#322628"/>
   </linearGradient>
   <linearGradient id="${glass}" x1="0" y1="0" x2="1" y2="1" gradientUnits="objectBoundingBox">
    <stop stop-color="#f4d9af" stop-opacity=".46"/><stop offset=".33" stop-color="#ca975d" stop-opacity=".08"/><stop offset=".63" stop-color="#e0ae70" stop-opacity=".19"/><stop offset="1" stop-color="#5b3727" stop-opacity=".7"/>
   </linearGradient>
   <radialGradient id="${light}" class="amber-light">
    <stop stop-opacity="1"/><stop offset=".37" stop-opacity=".62"/><stop offset=".72" stop-opacity=".21"/><stop offset="1" stop-opacity="0"/>
   </radialGradient>
  </defs>
  <g class="amber-pendant">
   <path d="M22 0v${drop}m-1-3v-2.2" stroke="#846848" stroke-width="1.2" fill="none"/>
   <g transform="translate(22 ${drop})">
   <ellipse class="amber-halo" cy="19" rx="21" ry="18" fill="url(#${light})"/>
   <path class="amber-glass" fill="url(#${glass})" d="M-3.8 6C-5 9-9.4 12-9.4 18.4-9.4 32.5 9.4 32.5 9.4 18.4 9.4 12 5 9 3.8 6Z"/>
   <ellipse class="amber-hot-glass" cy="20" rx="7.7" ry="7.4" fill="url(#${light})"/>
   <path d="M-1.7 8.5q0 6.1-1.6 13m5-13q0 6.1 1.6 13" stroke="#956c48" stroke-width=".73" fill="none"/>
   <path class="amber-hot-filament" d="${filament}"/>
   <path class="amber-filament" d="${filament}"/>
   <path class="amber-glint" d="M-4.6 11.4C-8 15-8.2 20.1-6.1 24.5m11.2-2.8q-.6 4.4-4.7 5"/>
   <path d="M-5-1.6h10v9h-10zm-1.2 6.5h12.4v2.7h-12.4z" fill="url(#${brass})" stroke="#362526" stroke-width=".5"/>
   <path d="M-4.4-.5H4m-8.2 2h8.2m-8.2 2h8.2m-9.3 2H5.3" stroke="#d6b17c" stroke-opacity=".66" stroke-width=".6"/>
   </g>
  </g>
  <ellipse cx="22" cy="1.2" rx="3.2" ry="2" fill="none" stroke="#b98c62" stroke-width=".9"/>
 </svg>`;
}
