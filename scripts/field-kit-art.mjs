// Original vector engravings. All type and game data live outside the ornaments.
import {crc32,deflateSync} from 'node:zlib';
const repeated=(count,draw)=>Array.from({length:count},(_,i)=>draw(i)).join('');
const svg=(kind,box,marks)=>`<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" class="${kind}" viewBox="${box}" stroke-linecap="round" stroke-linejoin="round">${marks}</svg>`;
function noise(seed){
 return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
// Small monochrome grain at print resolution, no raster text.
export function ragPaper(){
 const random=noise(117),n=320;
 const u32=v=>{const b=Buffer.alloc(4);b.writeUInt32BE(v);return b;};
 const block=(name,data)=>{const bytes=Buffer.concat([Buffer.from(name),data]);return Buffer.concat([u32(data.length),bytes,u32(crc32(bytes))]);};
 const pixels=Buffer.alloc(n*(n+1));
 for(let y=0;y<n;y++)for(let x=0;x<n;x++)pixels[y*(n+1)+x+1]=Math.round(250+(random()+random()-1)*5);
 for(let i=0;i<1300;i++){
  const x=random()*n,y=random()*n,theta=random()*Math.PI,size=1+9*random(),ink=5+14*random();
  for(let k=0;k<size;k++){
   const j=(Math.floor(y+k*Math.sin(theta))%n)*(n+1)+1+Math.floor(n+x+k*Math.cos(theta))%n;
   pixels[j]-=Math.round(ink*Math.sin(Math.PI*k/size));
  }
 }
 return 'url(data:image/png;base64,'+Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
  block('IHDR',Buffer.concat([u32(n),u32(n),Buffer.from([8,0,0,0,0])])),block('IDAT',deflateSync(pixels)),block('IEND',Buffer.alloc(0))]).toString('base64')+')';
}
function star(x,y,r){
 return `<g transform="translate(${x} ${y}) scale(${r/14})" stroke="currentColor" fill="none" stroke-width="1.7">${repeated(6,i=>`<path transform="rotate(${60*i})" d="M0 0V-14M-4-10L0-6 4-10"/>`)}</g>`;
}
export function flake(){return svg('ice','-16 -16 32 32',star(0,0,14));}
export function seal(){
 const rim=repeated(84,i=>`<path d="M0 -43v${i%7===0?4:2}" transform="rotate(${i*360/84})"/>`);
 const wreath=[1,-1].map(s=>`<g transform="scale(${s} 1)" fill="currentColor"><path d="M0 34Q39 23 29-8" fill="none" stroke="currentColor" stroke-width="1.7"/>${repeated(7,i=>`<path transform="rotate(${76-i*11}) translate(30 0)" d="M0 0Q-7-2-6-9Q-1-8 0 0M0 0Q2-8 6-9Q7-4 0 0"/>`)}</g>`).join('');
 return svg('field-seal','-50 -50 100 100',`<circle r="46" stroke="currentColor" stroke-width="2.2" fill="none"/><circle r="38" stroke="currentColor" stroke-width="1.2" fill="none"/><g stroke="currentColor" stroke-width="1.4">${rim}</g>${wreath}
 <path d="M-21 17H21L13 13L11-8H15V-11L0-24L-15-11V-8H-11L-13 13Z" fill="currentColor"/>
 <path d="M-8 -7H8V-1H-8ZM-3 15V9a3 3 0 0 1 6 0v6Z" fill="#fffaec"/>
 <path d="M0-8V0M-13 2h7M6 2h7M0-24V-34L9-31 0-28M-14 21L-4 23M4 23L14 21" stroke="currentColor" stroke-width="2" fill="none"/>
 ${star(-21,-18,6)}${star(21,-18,6)}`);
}
export function fir(x,y,h,ink='#2e504c',seed=0){
 const rand=noise(seed+19),lines=[];
 for(let i=0;i<13;i++){
  const t=(i+1)/15;
  for(const s of [-1,1]){
   const w=s*(.8+(.6+rand()*.45)*t*9),b=t*40-42;
   lines.push(`M0 ${b.toFixed(1)}q${(w*.38).toFixed(1)} 4 ${w.toFixed(1)} ${(4+rand()*2).toFixed(1)}l${(-w*.54).toFixed(1)} -.8 .5 1.4 L0 ${(b+3).toFixed(1)}Z`);
  }
 }
 return `<g transform="translate(${x} ${y}) scale(${h/43})" fill="${ink}"><path d="M-1 0L0-43 1 0Z${lines.join('')}"/></g>`;
}
export function house(x,y,s){return `<g transform="translate(${x} ${y}) scale(${s})" stroke="#45554e" stroke-width=".8"><path d="M-21-3V-17H14V-3" fill="#c6bd9f"/><path d="M-23-16L-13-26H13L21-16L-1-15L-12-23Z" fill="#344b46"/>
<path d="M-23 -16L-13-26H13L15-24H-12Z" fill="#fffdf3"/><path d="M-21 -15L-12-23L-3 -15V-4H-21Z" fill="#efe9d9"/>
<path d="M-14 -5V-12H-10V-5M1-9V-12H4V-9M9-9V-12H12V-9M6-25V-31H9V-25" fill="#46524a"/></g>`;}
function ridge(seed,pts,ink){
 const rng=noise(seed),trace=[],lines=[];
 for(let k=0;k<pts.length-1;k++){
  const [x,y]=pts[k],[x2,y2]=pts[k+1],dx=x2-x,dy=y2-y;
  for(let j=0;j<dx;j+=2){
   const b=y+dy*j/dx+2.7*rng();
   trace.push((k||j?'L':'M')+(x+j)+' '+b.toFixed(1));
   if(dy>0&&j%4===0)lines.push(`M${x+j} ${b}l${-Math.round(9*rng())} ${Math.round(8+rng()*13)}`);
  }
 }
 return `<g stroke="${ink}" fill="none"><path d="${trace.join('')}" stroke-width="1.2"/><path d="${lines.join('')}" stroke-width=".7"/></g>`;
}

// The same watchtower appears on the postmark and the skyline.
export function winter(){
 const rng=noise(48);
 return svg('winter-head','0 0 350 108',`<circle cx="238" cy="35" r="23" fill="#e0c596"/><path d="M12 88Q77 73 123 76T312 63L335 91Q203 105 12 88" fill="#e4e6d9"/>
 ${ridge(12,[[12,83],[67,54],[80,60],[111,37],[128,49],[166,21],[204,55],[221,45],[241,55],[279,40],[325,78]],'#80958c')}
 ${ridge(23,[[0,93],[74,79],[120,56],[150,70],[184,47],[245,76],[313,48],[348,85]],'#516e68')}
 ${repeated(60,i=>fir(40+4.83*i,85+Math.sin(i/5)*3,6+24*rng(),'#87988a',i))}
 <g transform="translate(203 84)" stroke="#2d4443" stroke-width="1.3">
 <path d="M-17 0L-14-42H14L17 0Z" fill="#d1c5a5"/><path d="M3 0L4-40H14L17 0" fill="#5a6761"/>
 <path d="M-18-43V-54H18V-43Z" fill="#364b4b"/><path d="M-23-54L0-76 23-54Z" fill="#57685c"/>
 <path d="M0-75V-82L16-80L0-78" fill="#984e3e"/><path d="M-20-54L0-75L5-69H-2L-15-54Z" fill="#fffdf1" stroke="none"/>
 ${repeated(5,i=>`<path d="M${-13+i*6.4} -50v4" stroke="#ffdda0" stroke-width="2.6"/>`)}
 <path d="M-10-33v6M-3-33v6M-10-16v6M-3-16v6M2-32h11M2-28h11M2-24h11M2-20h11M2-16h11" fill="none"/>
 </g>${house(172,88,.87)}${house(235,90,1.14)}${house(135,91,.76)}
 ${[28,54,76,88,102,151,257,269,290,304,317,327,336].map((x,i)=>fir(x,91+i%3*2,[14,21,30,47,38,25,42,64,88,53,64,29,25][i],'#2d4d47',i+11)).join('')}
 <path d="M0 96Q64 85 111 92T221 92T349 90M65 98L112 96M160 102Q230 94 297 99M242 103L308 101" fill="none" stroke="#445850" stroke-width="1.4"/>
 <g fill="#627c75">${repeated(30,()=>`<circle cx="${Math.round(38+295*rng())}" cy="${Math.round(5+37*rng())}" r="${rng()+.38}"/>`)}</g>`);
}
export function sprig(){
 const branch=(x,y,r,s)=>`<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})" stroke="#476759" fill="none">
 <path stroke-width="2" d="M0 0Q46 0 77-6"/>${repeated(26,i=>`<path stroke-width="1.1" d="M${3+i*2.7} ${-i*i/120}l9 ${-5-5*Math.sin(i*.126)}M${i*2.7} ${-i*i/120}l10 ${3+6*Math.sin(i*.126)}"/>`)}</g>`;
 return svg('sprig','0 0 160 60',branch(5,49,-20,1.15)+branch(35,38,9,1.3)+branch(64,29,-10,1.1)+branch(39,37,-31,.8)+
  '<g fill="#964937" stroke="#faf3de" stroke-width="1"><circle cx="81" cy="28" r="5"/><circle cx="93" cy="31" r="5"/><circle cx="87" cy="37" r="5"/></g>');
}
export function candle(){
 return svg('candle-sketch','0 0 116 156',`<g stroke="#704b34" stroke-width="1.8" fill="none">
 <path d="M31 138q10 8 50 0l-7 6H38Z" fill="#b9a372"/>
 <path d="M8 115Q5 84 26 94Q36 98 32 111L21 114Q23 101 17 102Q14 110 21 117M77 130Q89 123 103 119" fill="#c9aa72"/>
 <path d="M10 114Q22 144 69 139Q92 137 105 114Z" fill="#bc905d"/><ellipse cx="57" cy="114" rx="48" ry="9" fill="#e3ca93"/>
 <path d="M32 113l4-16h42l5 16q-24 6-51 0Z" fill="#b99863"/>
 <path d="M41 101V51H74V101Q62 105 41 101Z" fill="#fff3cd"/>
 <path d="M66 54L68 93L73 100V53M35 51Q37 45 45 46Q60 54 68 45Q79 43 77 57T72 68Q66 68 67 57Q59 55 59 72T53 77L51 58Q44 54 42 65Q37 67 38 60Z" fill="#fcf3d9"/>
 <path d="M56 50l-2-14M54 40C40 36 42 23 59 3C53 24 82 24 54 40Z" fill="#dca257"/>
 <path d="M54 36Q47 31 56 21Q65 34 54 36" fill="#fff5ce" stroke="none"/>
 <path d="M12 33l20 1M14 13l20 11M32 7l7 11M72 12L80 2M77 26l20-13M80 34l21-1M78 40l12 6M34 41L18 48" stroke-width="1"/>
 <path d="M31 130L42 135H62M39 109H71M8 149l86-2M33 153l62-3M84 146l21-2"/>
 ${repeated(8,i=>`<path stroke-width=".85" d="M${60+i*3} 125l-8 9"/>`)}
 </g>`);
}
export function watch(){
 return svg('watch-sketch','0 0 100 116',`<g stroke="#405c65" fill="none" stroke-width="2">
 <circle cx="50" cy="12" r="10"/><path d="M45 23V13H55V23M20 33l-6-7 7-5 5 7" fill="#879b99"/>
 <circle cx="50" cy="67" r="43" fill="#cfceba"/><circle cx="50" cy="66" r="39" fill="#fff9e8"/>
 <circle cx="50" cy="66" r="35" stroke-width=".85"/>
 ${repeated(60,i=>`<path d="M50 33v${i%5===0?6:2}" stroke-width="${i%5===0?2:1}" transform="rotate(${6*i} 50 66)"/>`)}
 
 <g style="color:#496d68">${star(50,66,21)}</g>
 <circle cx="50" cy="66" r="2" fill="#f3e8cb" stroke-width=".7"/>
 </g>`);
}
