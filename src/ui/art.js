// Offline documents keep their inline image. Online scenes request a density-matched source.
export function artSource(src,name){
 return src?'src="'+src+'"':'data-watch-art="'+name+'"';
}
// Original vector adaptation of the crossed Wings of Freedom; decoration is not proof.
export function wings(){
  const feathers=[[-20,-32],[-21,-23],[-18,-14],[-14,-5],[-9,4],[-4,13]].map(([x,y],n)=>'<path d="M'+x+' '+y+'L'+(x+32-n*2)+' '+(y+10)+'L'+(x+15)+' '+(y+18)+'Z"/>').join('');
  return '<svg class="wings" viewBox="-44 -44 88 96" aria-hidden="true"><path d="M-34-38H34V25L0 45-34 25Z" fill="none" stroke="#c5bfac" stroke-width="2"/><g fill="#dddaca" stroke="#535c62" stroke-width="1.4" transform="rotate(-24)">'+feathers+'</g><g fill="#70869b" stroke="#d4d9d4" stroke-width="1.2" transform="scale(-1 1) rotate(-24)">'+feathers+'</g></svg>';
}
export function fileIcon(kind){
  const paths={letter:'M3 6h26v20H3z M3 6l13 11L29 6',photo:'M4 3h24v26H4z M8 23l7-10 5 7 4-4 M20 8h1',map:'M3 7l8-3 10 3 8-3v23l-8 3-10-3-8 3z M11 4v23 M21 7v23',book:'M5 3h21v26H5z M9 3v26 M13 10h8 M13 16h8',table:'M3 5h26v23H3z M3 12h26 M3 20h26 M12 5v23',graph:'M5 6h6v6H5z M22 6h6v6h-6z M13 23h6v6h-6z M11 9h11 M8 12l8 11 M25 12l-9 11'};
  return '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="'+(paths[kind]||paths.book)+'" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>';
}

// Equally sized drawings of finds. No drawing carries puzzle values.
export function memoryArtwork(id,photo=''){
 const drawings={
  1:'<path d="M26 61q20-7 40 0t40 0t40 0M26 70q20-7 40 0t40 0t40 0M25 51l28-28 22 25 21-16 22 19"/><circle cx="127" cy="24" r="8"/>',
  2:'<path d="M35 17h105v62H35z M48 32h77M48 43h49M48 54h70M48 65h42"/><path d="M118 61l16-12M119 66l17-12"/>',
  3:'<path d="M42 12h86l16 64H28z M42 12l44 35 42-35M28 76l58-29 58 29M86 47v29"/>',
  4:'<path d="M26 29h52l10-10h46l14 58H26z M40 36h90M40 47h71M40 58h81"/><path d="M40 29v-8h26"/>',
  5:'<path d="M35 13l12 5 13-4 14 5 12-4 17 4 14-3 21 6-9 54-13-4-14 5-17-4-15 4-18-5-19 3z M52 33h64M48 46h50M46 59h65"/>',
  6:'<path d="M39 13h94v64H39z M47 21h78v47H47z M86 21v47M47 45h78 M40 78h98M53 60l17-9 14 8 15-5 22 6"/>'
 };
 const picture=id===2&&(photo||photo===null)?'<rect x="29" y="9" width="114" height="76" fill="#f5ead4" stroke="currentColor"/><image '+(photo?'href="'+photo+'"':'data-watch-art="notebook"')+' x="35" y="15" width="102" height="58" preserveAspectRatio="xMidYMid slice"/>':'';
 return '<svg class="find-drawing" viewBox="0 0 172 92" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">'+(picture||drawings[id])+'</g></svg>';
}
