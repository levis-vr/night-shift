// The parcel is drawn entirely from public geometry. No letter or recipient data.
const range=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('');
const paint=(id,colors,axis='x2="0" y2="1"',kind='linear')=>
 '<'+kind+'Gradient id="wp-'+id+'" '+axis+'>'+colors.split(' ').map((color,i,all)=>{
  const [hex,alpha=1]=color.split('/');
  return '<stop offset="'+i/(all.length-1)+'" stop-color="#'+hex+'" stop-opacity="'+alpha+'"/>';
 }).join('')+'</'+kind+'Gradient>';
const radial=(id,colors,axis='')=>paint(id,colors,axis,'radial');
const use=(id,pose,attrs='')=>'<use href="#wp-'+id+'" transform="'+pose+'" '+attrs+'/>';
const star=(x,y,n=1)=>use('spark','translate('+x+' '+y+') scale('+n+')');
function materials(){
 const diag='x2="0.84" y2="1"';
 return `<defs>
 ${paint('wood','3c2620 59321f 45251c 643a24 492a20 271d1c',diag)}
 ${paint('kraft','bb8245 eac380 c99456 af733b 895033',diag)}
 ${paint('sheet','ffeece f5daaa e7bd83 c89351',diag)}
 ${paint('left','fff5cc f9dfac e6bf83 c69758',diag)}
 ${paint('right','dca960 f4d6a0 edc78a d6a66b ba844b',diag)}
 ${paint('lower','c79758 f2ce94 fbe2b1 edc587 d0a367','x1="0" y1=".15" x2="1" y2=".6"')}
 ${paint('flap','fff1c7 ffeaba f8d8a1 eac182 d4a666','x1="0" y1=".1" x2=".95" y2=".62"')}
 ${paint('brass','6d360d e3a03d fff1a6 ca8024 7d4215 e6ae52 fbeab0 a8661e',diag)}
 ${paint('gilt','6a3117 b87929 edc776 fff1b6 c48a39 884711',diag)}
 ${paint('wine','390810 9b1125 d64343 b61927 8a081a 6b0c1c 380812')}
 ${paint('silk','400917 961026 e44041 bd1a29 780f1d 4f0a1a 310810','x2="1" y2="0"')}
 ${paint('ribbon','380815 ba1828 f05550 911124 430718 d52836 760b21 290918','x1="0" y1=".4" x2="1" y2=".6"')}
 ${radial('lamp','fff9cb ffd385 f59e45/.42 df5716/.12 b34711/0')}
 ${radial('light','ffdb83/.52 ffa436/.26 f67927/.09 ff7712/0')}
 ${radial('dark','09131f/0 0e1621/.03 080e1a/.55 030916/.94')}
 ${radial('wax','f3573a bf1d21 800b1a 420515 2b0710','cx=".29" cy=".21" r=".87"')}
 ${radial('emboss','c73528 9a1217 80081a 5b0815 320512','cx=".6" cy=".64" r=".72"')}
 ${paint('ridge','ff9c6a ef4336 972027 49050e 9a1222 ca3426',diag)}
 ${radial('berry','fff3cd e54a23 a01c12 5c0a10 260712','cx=".26" cy=".22" r=".8"')}
 <filter id="wp-grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".48 .61" numOctaves="3" seed="91" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>
 <pattern id="wp-stock" width="174" height="174" patternUnits="userSpaceOnUse"><rect width="174" height="174" filter="url(#wp-grain)" opacity=".37"/></pattern>
 <pattern id="wp-weave" width="4" height="4" patternTransform="rotate(32)" patternUnits="userSpaceOnUse"><path d="M1 0V4" stroke="#ffb57e" stroke-width=".8" opacity=".32"/><path d="M3 0V4" stroke="#33010c" opacity=".4"/></pattern>
 <filter id="wp-soft" x="-35%" y="-45%" width="180%" height="200%"><feGaussianBlur stdDeviation="10"/></filter>
 <filter id="wp-near" x="-35%" y="-45%" width="180%" height="200%"><feGaussianBlur stdDeviation="2.3"/></filter>
 <path id="wp-spark" d="M0 -14Q1 -1 11 0Q1 1 0 14Q-1 1 -11 0Q-1 -1 0 -14" fill="#ffefac"/>
 <g id="wp-bulb"><circle r="48" fill="url(#wp-lamp)"/><circle r="4.3" fill="#fffada"/>${star(0,0,.94)}</g>
 </defs>`;
}

// Fine irregular fibres and knots follow the grain of each board.
function table(random){
 const line=(i)=>{
  const y=-52+i*1.41,x=~~(random()*1670)-240,w=42+~~(random()*770),wobble=~~(random()*15)-7;
  return `<path d="M${x} ${y.toFixed(1)}q${w/3|0} ${wobble} ${w} 0q-${w*.6|0} ${-wobble*.72} -${w} 0" fill="${i%4?'#180d10':'#ebaf6a'}" opacity="${(.08+random()*.23).toFixed(2)}"/>`;
 };
 return `<rect width="1440" height="500" fill="url(#wp-wood)"/>
 <g transform="rotate(-4 720 250)">${range(438,line)}
 ${range(4,i=>`<path d="M-50 ${i*155+10}l420 -1 411 1 480 -2 240 3" fill="none" stroke="#1b0f0f" stroke-width="4"/><path d="M-50 ${i*155+13}h1560" stroke="#e9b568" opacity=".32"/>`)}
 ${[[359,72],[104,369],[1122,315],[1237,122],[615,435]].map(([x,y])=>`<g transform="translate(${x} ${y})" stroke="#1f0f0a" fill="none" opacity=".28">${range(8,i=>`<ellipse rx="${10+i*i*2}" ry="${3+i*1.6}"/>`)}</g>`).join('')}</g>
 <rect width="1440" height="500" fill="url(#wp-stock)" style="mix-blend-mode:overlay"/>
 <rect width="1440" height="500" fill="url(#wp-dark)"/>
 <ellipse cx="320" cy="65" rx="760" ry="540" fill="url(#wp-light)"/>
 <g transform="translate(144 -46) rotate(-17)">
 <ellipse cy="34" rx="154" ry="139" fill="#140b0b" filter="url(#wp-soft)"/>
 <circle r="148" fill="#28150e" stroke="url(#wp-gilt)" stroke-width="6"/><circle r="139" fill="url(#wp-brass)"/>
 <circle r="134" fill="#31180d" stroke="#733b13" stroke-width="4"/><circle r="129" fill="url(#wp-gilt)"/>
 <circle r="119" fill="#362316" stroke="#ffd681" stroke-width="2"/><circle r="103" fill="#85421a" stroke="#0a1112" stroke-width="10" stroke-dasharray="3 4"/>
 <circle r="93" fill="url(#wp-brass)"/><circle r="84" fill="#753409"/><circle r="79" fill="#ffdc72"/>
 <circle r="71" fill="#fff6bb"/><circle r="295" fill="url(#wp-lamp)" opacity=".83"/></g>`;
}
function pine(random){
 const twig=(lit)=>`<path d="M0 0 Q84 1 152 -25" fill="none" stroke="#53351d" stroke-width="4"/>
 ${range(92,i=>{
  const x=i*1.55,y=-.001*x*x,side=i%2?1:-1,length=(37+random()*26)*(1-.0049*x);
  const a=length*(.45+random()*.72),b=length*side*(.35+random()*.65)-8;
  const palette=lit?['606741','536039','264133','46563a','939252','b19955']:['0d2928','28473c','2a4332','46725a','142d29','698463'];
  return `<path fill="#${palette[~~(random()*6)]}" d="M${~~x} ${~~y}q${~~(a*.48)} ${~~(b*.63)-2} ${~~a} ${~~b}q-${~~(a*.57)} ${~~(-b*.38)+2} -${~~a} ${~~-b}"/>`;
 })}`;
 const sprig=([x,y,a,z],lit)=>`<g transform="translate(${x} ${y}) rotate(${a}) scale(${z})">
 <path d="M0 0Q68 10 248 -40" fill="none" stroke="#503224" stroke-width="7"/>
 ${range(9,i=>use(lit&&i%3!==0?'goldtip':'tip',`translate(${i*21} ${-i*i*.46}) rotate(${i===8?0:(i%2?1:-1)*(57-i*2.7)}) scale(${1.08-i*.04})`))}
 <g transform="translate(128 -15)">${range(4,i=>`<circle cx="${i*13}" cy="${i%2*13}" r="${7+i%2}" fill="url(#wp-berry)"/>`)}</g></g>`;
 return `<defs><g id="wp-tip">${twig(false)}</g><g id="wp-goldtip">${twig(true)}</g></defs>
 ${[[65,570,-41,1.3],[-38,487,-7,1.18],[-71,342,-32,.96],[-48,257,17,.88],[1456,108,171,1.23],[1360,-66,142,1.1],[1497,272,-138,.85],[1400,569,-153,1.05],[1536,430,-173,1.08]].map((pose,i)=>sprig(pose,i===2||i===3)).join('')}
 ${[[142,312,1.1],[257,443,.72],[45,389,1.9],[1212,68,.93],[1355,191,1.2],[1325,402,.85],[1130,12,.64],[156,214,.65]].map(([x,y,s])=>use('bulb',`translate(${x} ${y}) scale(${s})`)).join('')}`;
}
function seal(){
 const edge='M-60 -9C-54 -17 -63 -24 -49 -36S-35 -51 -24 -56Q-15 -62 -7 -59C6 -57 8 -64 20 -56S35 -54 43 -42S58 -30 59 -16Q64 -8 59 7C57 15 64 18 54 28S50 43 34 48Q26 60 17 58C0 57 -4 67 -21 59S-35 60 -45 43Q-61 36 -56 21C-60 12 -66 6 -60 -9Z';
 return `<g transform="translate(720 264) rotate(4)">
 <path d="${edge}" transform="translate(4 9)" fill="#461809" opacity=".67" filter="url(#wp-near)"/>
 <path d="${edge}" transform="translate(1 4)" fill="#450913" stroke="#360912" stroke-width="2"/>
 <path d="${edge}" fill="url(#wp-wax)" stroke="url(#wp-ridge)" stroke-width="2.5"/>
 <circle r="50" fill="#510710" stroke="url(#wp-ridge)" stroke-width="7"/>
 <circle r="47" fill="url(#wp-emboss)" stroke="#2d0412" stroke-width="2"/>
 <path d="M-55 -13Q-53 -25 -44 -33M-31 -45Q-26 -51 -15 -52M-3 -55L7 -55M27 48Q43 42 46 31" fill="none" stroke="#ffbb82" opacity=".67" stroke-linecap="round" stroke-width="2.5"/>
 <circle r="42.7" fill="none" stroke="url(#wp-brass)" stroke-width="1.6"/>
 <circle r="39" fill="none" stroke="#efae51" stroke-width="2.2" stroke-dasharray="1 4.1"/>
 ${range(8,i=>`<g transform="rotate(${i*45}) scale(${i%2?.72:1})"><path d="M0 -36L10 2L-10 2Z" fill="#420913" stroke="#3b0710" stroke-width="4"/>
 <path d="M0 -36L9 0H-9Z" fill="url(#wp-brass)" stroke="#f8d78a" stroke-width="1.1"/><path d="M0 -34L-8 0H0Z" fill="${i<4?'#ffe9a7':'#9f5319'}"/></g>`)}
 <circle r="9" fill="#652016" stroke="#ffdf91" stroke-width="2"/><circle r="5" fill="url(#wp-brass)"/>
 <path d="${edge}" fill="url(#wp-stock)" opacity=".3" style="mix-blend-mode:soft-light"/>
 </g>`;
}
function envelope(random){
 const flap='M396 78Q395 75 401 75H1039Q1046 75 1043 79L741 278Q722 290 701 279Z';
 return `<g class="wp-envelope">
 <g transform="rotate(-5 720 250)">
 <rect x="406" y="95" width="651" height="349" rx="8" fill="#190c09" filter="url(#wp-soft)" opacity=".8"/>
 <rect x="398" y="81" width="650" height="347" rx="5" fill="#592b0f" filter="url(#wp-near)"/>
 <rect x="396" y="80" width="648" height="345" rx="4" fill="#935b2d"/>
 <rect x="396" y="77" width="648" height="345" rx="4" fill="url(#wp-sheet)" stroke="#ffdfa1" stroke-width="2"/>
 <path d="M398 78L723 259L399 419Q393 383 396 302L395 82Z" fill="url(#wp-left)" stroke="#fef0c2" stroke-width="2"/>
 <path d="M1043 76L730 253L1042 420L1045 417L1043 86Z" fill="url(#wp-right)" stroke="#a67742" stroke-width="1.2"/>
 <path d="M397 417L692 213Q721 193 749 214L1043 418Z" fill="#713811" opacity=".55" filter="url(#wp-near)"/>
 <path d="M396 420L696 216Q720 199 749 219L1044 420Z" fill="url(#wp-lower)" stroke="#ffedc1" stroke-width="2"/>
 <path d="M397 77L705 303Q735 317 760 294L1040 84Z" fill="#86460d" opacity=".46" filter="url(#wp-soft)"/>
 <path d="${flap}" transform="translate(2 5)" fill="#582712" opacity=".8" filter="url(#wp-near)"/>
 <path d="${flap}" fill="url(#wp-flap)" stroke="#fff1bc" stroke-width="2"/>
 <path d="M421 79L711 267Q723 274 734 267L1021 78M433 79L713 262Q723 269 732 262L1009 79" fill="none" stroke="#996126" opacity=".61" stroke-width="1.1"/>
 <path d="M407 413L654 248M1034 412L786 248M400 89L402 399M402 416H1028" stroke="#fff5ce" stroke-width="2" opacity=".78"/>
 <path d="M395 165L398 187L396 280M589 421l54 -1 82 1M825 76l71 2 80 -2" fill="none" stroke="#c49b58" opacity=".56"/>
 <g fill="#85511e" opacity=".53">${range(168,i=>{
  const x=400+~~(random()*636),y=78+~~(random()*337);
  return `<path d="M${x} ${y}l${~~(random()*6)-2} ${~~(random()*5)-3} -2 1z" opacity="${.2+i%4*.1}"/>`;
 })}</g>
 <rect x="396" y="76" width="648" height="345" fill="url(#wp-stock)" style="mix-blend-mode:multiply" opacity=".78"/>
 <ellipse cx="568" cy="127" rx="183" ry="49" fill="url(#wp-light)" opacity=".37"/>
 ${seal()}</g></g>`;
}
function ribbon(){
 const silk=(d,border)=>`<path d="${d}" transform="translate(4 9)" fill="#18090d" opacity=".8" filter="url(#wp-near)"/>
 <path d="${d}" fill="url(#wp-ribbon)" stroke="#5b0d1d" stroke-width="2"/>
 <path d="${d}" fill="url(#wp-weave)"/>
 <path d="${border}" fill="none" stroke="#ffaf75" stroke-width="1.6" opacity=".8"/>`;
 return silk('M-25 172C146 157 181 327 284 272C350 242 268 83 389 46C500 10 573 80 703 103L640 125C532 119 458 64 392 91C319 124 408 268 295 319C166 373 114 197 -14 223Z','M-17 179C147 163 174 334 286 279C358 245 274 89 391 52Q436 39 471 50M-2 215C110 191 188 365 293 312C401 263 309 120 392 85')+
 silk('M861 343C1003 385 1054 504 1143 379C1180 327 1110 231 1151 194C1212 139 1268 318 1469 254L1451 311C1295 365 1200 220 1190 245C1177 280 1245 362 1181 439C1107 536 1013 476 909 430Z','M904 366C1030 420 1075 490 1149 381C1186 326 1119 237 1156 199C1214 146 1264 329 1460 264M1458 301C1296 360 1200 211 1185 241C1169 284 1238 365 1176 434Q1143 483 1087 476');
}
function wrapping(){
 const fold=(name,d,edge)=>`<g class="wp-fold wp-${name}"><path d="${d}" fill="url(#wp-kraft)" stroke="#71411e" stroke-width="3"/><path d="${d}" fill="url(#wp-stock)" style="mix-blend-mode:multiply"/><path d="${edge}" fill="none" stroke="#ffe0a2" stroke-width="2" opacity=".8"/></g>`;
 return `<g transform="rotate(-3 720 250)">
 ${fold('left','M389 70H740L750 185L736 431H390L387 248Z','M393 75L537 212L390 420M394 77L400 429M395 414L738 400')}
 ${fold('right','M1052 70H699L693 430L1052 432Z','M704 77L698 428M1046 77L906 188L1046 423M1041 406L693 405')}
 ${fold('top','M387 68H1050L973 154L897 181L512 179Z','M391 70H1045M402 74L515 171H906L975 150')}
 <g class="wp-ties">
 <path d="M385 226H1054V274H385Z" fill="url(#wp-wine)"/><path d="M386 230H1052M386 269H1052" stroke="#ed945e" stroke-width="2"/>
 <path d="M696 66H746V435H696Z" fill="url(#wp-silk)"/><path d="M701 68V432M741 68V432" stroke="#f6af83" stroke-width="2"/>
 <path d="M385 226H1054V274H385ZM696 66H746V435H696Z" fill="url(#wp-weave)"/>
 ${range(2,i=>`<g transform="translate(720 248) scale(${i?1:-1} 1) rotate(${i?6:-9})">
 <path d="M0 10Q66 -56 112 -14C148 33 53 24 0 15Z" fill="#270710" stroke="#871324" stroke-width="14"/>
 <path d="M0 6C46 -37 126 -102 140 -21Q151 40 95 17Q139 7 110 -16Q85 -37 12 20Z" fill="url(#wp-ribbon)" stroke="#ef634e" stroke-width="2"/>
 <path d="M1 0Q41 17 102 87L65 77L54 109Q40 44 -16 18Z" fill="url(#wp-wine)" stroke="#721019"/></g>`)}
 <rect x="696" y="222" width="49" height="58" rx="14" fill="url(#wp-silk)" stroke="#7b101e"/>
 </g></g>`;
}
let scene;
export function winterParcel(){
 if(scene)return scene;
 let seed=1879;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 scene=`<div class="winter-parcel" role="img" aria-label="Свёрток">
 <svg viewBox="0 0 1440 500" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">
 ${materials()}${table(random)}
 <g transform="rotate(-3 720 250)"><rect x="390" y="78" width="666" height="362" rx="5" fill="#150e0b" filter="url(#wp-soft)"/>
 <rect x="389" y="70" width="663" height="360" fill="url(#wp-kraft)"/></g>
 ${ribbon()}${pine(random)}${envelope(random)}${wrapping()}
 <ellipse cx="202" cy="20" rx="410" ry="260" fill="url(#wp-light)" opacity=".66"/>
 ${range(80,i=>{
  const x=i%2?~~(random()*350):1090+~~(random()*350),y=~~(random()*500);
  return i%7===0?star(x,y,.4):`<circle cx="${x}" cy="${y}" r="${i%3*.56+.5}" fill="#ffda92" opacity=".69"/>`;
 })}
 </svg></div>`;
 return scene;
}
