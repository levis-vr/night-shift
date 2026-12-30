/* A private reading surface. The caller owns authorization, photo URLs and their lifetime. */
(() => {
  'use strict';
  const mounts = new WeakMap();
  let opened = false;
  const make = (name, cls, parent, text) => {
    const n = document.createElement(name);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    if (parent) parent.append(n);
    return n;
  };
  const button = (parent, cls, label) => {
    const b = make('button', cls, parent);
    b.type = 'button';
    b.setAttribute('aria-label', label);
    return b;
  };
  const svgNS = 'http://www.w3.org/2000/svg';
  function draw(parent, tag, attrs) {
    const el = document.createElementNS(svgNS, tag);
    for (const [k,v] of Object.entries(attrs)) el.setAttribute(k, v);
    parent.append(el);
    return el;
  }
  function icon(parent, name) {
    const svg = draw(parent, 'svg', {viewBox:'0 0 24 24',width:24,height:24,'aria-hidden':'true',fill:'none',stroke:'currentColor','stroke-width':1.65,'stroke-linecap':'round','stroke-linejoin':'round'});
    draw(svg,'path',{d:{
      close:'M5 5l14 14M19 5L5 19', minus:'M5 12h14', plus:'M5 12h14M12 5v14',
      reset:'M9 4H4v5m11-5h5v5M9 20H4v-5m11 5h5v-5',
      arrow:'M2 12h19m-6-6 6 6-6 6',
      retry:'M5 4v5h5M5 9a8 8 0 1 1-.2 6',
      look:'M16.4 16.4 22 22M17.8 10.4a7.4 7.4 0 1 1-14.8 0 7.4 7.4 0 0 1 14.8 0ZM7 10.4h6.8M10.4 7v6.8'
    }[name]});
  }

  // An engraving drawn from stems, individually shaped leaves and five-petal flowers.
  function sprig(parent, cls) {
    const svg = draw(parent,'svg',{viewBox:'0 0 300 154',class:'gr-sprig '+cls,fill:'none','aria-hidden':'true',focusable:'false'});
    const stroke = (p,d,color,w=1) => draw(p,'path',{d,stroke:color,'stroke-width':w,'stroke-linecap':'round'});
    const point = (p,x,y,r,s=1) => draw(p,'g',{transform:'translate('+x+' '+y+') rotate('+r+') scale('+s+')'});
    const dot = (p,cx,cy,r,fill) => draw(p,'circle',{cx,cy,r,fill});
    const gold = '#ae7e39', ink='#476363';
    const leaf = (p,x,y,r,s,c) => {
      const g = point(p,x,y,r,s);
      draw(g,'path',{d:'M0 0Q-12-10-6-25Q-4-30 2-38C3-27 13-15 0 0',fill:c});
      draw(g,'path',{d:'M0 0 Q1-15 2-37 Q15-17 0 0',fill:'#294e58','fill-opacity':.27});
      stroke(g,'M0 2Q-1-16 2-36M0-10l-5-8M0-15l5-10M.7-22l-3-7','#e4d6ab',.68);
    };
    const flower = (x,y,r,s,pale) => {
      const g = point(svg,x,y,r,s);
      for(let i=0;i<5;i++){
        const petal = point(g,0,0,i*72, [1,.93,1.08,1,.97][i]);
        const color = (pale ? ['#839bab','#b5bfc2','#788fa3','#99a7af','#94a6b0'] : ['#415f81','#587a96','#748fa6','#557692','#395b7b'])[i];
        draw(petal,'path',{d:'M0 2C-4-3-16-13-10-21Q-6-27 0-22Q7-27 11-20C15-12 5-4 0 2Z',fill:color});
        draw(petal,'path',{d:'M0 1Q-9-10-6-18Q-1-15 0-21Q9-19 6-13L0 1Z',fill:'#193e62',opacity:.22});
        stroke(petal,'M0-5Q-4-13-2-19M1-7Q5-13 6-19M-2-6Q-8-12-9-16','#f5e1b4',.55);
        draw(petal,'path',{d:'M-1-3Q-7-8-3-9L0-7L3-10Q6-8 1-2Z',fill:'#f6e5bb'});
      }
      dot(g,0,0,5,'#c38d35');dot(g,0,0,2.25,'#4b3828');
      for(let j=0;j<7;j++)dot(g,Math.cos(j*.898)*4,Math.sin(j*.898)*4,1.15,'#f3d37e');
    };
    stroke(svg,'M8 135C66 117 98 82 158 89S240 139 292 57',gold,.8);
    stroke(svg,'M13 140C65 114 106 88 164 79Q236 75 277 19',ink,1.6);
    stroke(svg,'M39 126Q81 109 88 52M65 114Q102 105 145 129M106 95Q166 71 161 29M167 79Q213 75 242 103M190 74Q208 58 208 33',ink,1);
    stroke(svg,'M38 124Q85 115 131 42M99 100Q165 112 186 131M198 69Q232 88 268 73M132 84Q174 45 191 20',gold,1.15);
    const colors=['#718b80','#385d62','#93a699','#546d6b'];
    [[45,123,7,.8],[59,116,82,.61],[73,105,-22,.82],[82,87,-37,.56],[86,69,32,.56],[78,112,130,.63],[101,113,143,.74],[118,117,90,.52],[109,92,28,.77],[138,80,-25,.8],[156,55,43,.54],[160,44,-26,.65],[177,76,15,.8],[194,72,114,.73],[208,53,-10,.65],[225,62,18,.59],[240,51,60,.77],[261,36,13,.64],[233,77,122,.54],[246,78,59,.55]].forEach(([x,y,a,s],i)=>leaf(svg,x,y,a,s,colors[i%4]));
    for(const [x,y,a,s] of [[85,110,45,1.04],[157,80,40,.98],[119,101,110,.97],[213,70,97,.76],[181,76,18,.8]]){
      const g=point(svg,x,y,a,s);
      stroke(g,'M0 0Q-3-22 0-56M-2-23l-9-12M-1-33l9-10M-1-43l-7-7',gold,.9);
      for(const [u,v] of [[-11,-35],[8,-43],[-8,-50],[0,-56]]){dot(g,u,v,2.8,gold);dot(g,u-.7,v-.8,.95,'#ffe9a7')}
    }
    flower(90,65,21,.68,true);flower(120,80,4,1.02,false);flower(149,99,44,.68,true);
    flower(206,65,24,.75,false);flower(233,92,15,.45,true);
    for (const [x,y,s] of [[73,32,.65],[146,18,.45],[248,118,.57],[264,59,.36],[54,144,.4],[185,117,.8]]){
      draw(point(svg,x,y,0,s),'path',{d:'M0-11Q.8-.8 7 0Q.8.8 0 11Q-.8.8-7 0Q-.8-.8 0-11',fill:gold});
    }
  }

  // A single winter star between the letter and the first pair of prints.
  function interlude(body) {
    const s=draw(body,'svg',{viewBox:'0 0 270 44',class:'gr-winter',fill:'none','aria-hidden':'true',focusable:'false'});
    for(const dir of [1,-1]){
      const arm=draw(s,'g',{transform:'translate(135 22) scale('+dir+' 1)'});
      draw(arm,'path',{d:'M24 0Q52 -3 90 -1T132 -2Q109 2 80 0T24 0',fill:'#b28749'});
      draw(arm,'path',{d:'M34 0Q45 -10 53 -6Q44 -1 34 0M48 -1Q63 0 66 6Q55 6 48 -1',fill:'#899381'});
      draw(arm,'circle',{cx:73,cy:-6,r:1.55,fill:'#b1833d'});
      draw(arm,'path',{d:'M23 -5Q23 0 27 0Q23 0 23 5Q23 0 19 0Q23 0 23 -5',fill:'#b1833d'});
      draw(arm,'path',{d:'M0 0L11 -11 3 0 11 11Z',fill:'#bd965c'});
    }
    draw(s,'path',{d:'M135 1Q137 20 151 22Q137 24 135 43Q133 24 119 22Q133 20 135 1',fill:'#a27130'});
    draw(s,'path',{d:'M135 10L137.5 22 135 34 132.5 22Z',fill:'#fff6d7'});
  }

  // The promise may outlive either a zoom or the complete reader.
  async function source(photo,large) {
    const url = photo.load ? await photo.load(large) : large ? photo.large : photo.src;
    if (typeof url !== 'string' || !url) throw new Error('Empty image');
    const u = new URL(url,location.href);
    if (u.origin !== location.origin || !['https:','http:','blob:'].includes(u.protocol) || u.username || u.password) throw new Error('Invalid image');
    return u.href;
  }
  function openViewer(root,trigger,photo,preview) {
    const host = make('dialog','gr-view',root);
    host.setAttribute('aria-label',photo.alt||'Фотография');
    const stage = make('div','gr-stage',host);
    const img = make('img','gr-detail',stage);
    img.alt = photo.alt||'';
    img.draggable = false;
    img.decoding='async';
    const close = button(host,'gr-dismiss','Закрыть фотографию');
    icon(close,'close');
    const controls = make('div','gr-tools',host);
    const minus=button(controls,'gr-tool','Уменьшить'), reset=button(controls,'gr-tool','Вернуть исходный размер'),plus=button(controls,'gr-tool','Увеличить');
    icon(minus,'minus');icon(reset,'reset');icon(plus,'plus');
    const retry=button(host,'gr-try','Загрузить фотографию повторно');
    icon(retry,'retry');make('span','',retry,'Повторить загрузку');
    retry.hidden=true;
    const pos=root.scrollTop;
    let active=true, scale=1, x=0, y=0, fitW=0, fitH=0, lastTap, baseline, moved, sequence=0;
    const points=new Map();
    const clamp=(n,m)=>Math.max(-m,Math.min(m,n));
    function paint(){
      x=clamp(x,Math.max(0,(fitW*scale-stage.clientWidth)/2));
      y=clamp(y,Math.max(0,(fitH*scale-stage.clientHeight)/2));
      img.style.transform='translate3d('+x+'px,'+y+'px,0) scale('+scale+')';
      stage.classList.toggle('gr-large',scale>1.001);
      minus.setAttribute('aria-disabled',String(scale<=1));
      plus.setAttribute('aria-disabled',String(scale>=5));
    }
    function fit(){
      const factor=Math.min(stage.clientWidth/photo.width,stage.clientHeight/photo.height);
      fitW=photo.width*factor; fitH=photo.height*factor;
      img.style.width=fitW+'px';img.style.height=fitH+'px';
      paint();
    }
    function zoom(value,anchor={x:0,y:0}){
      const next=Math.max(1,Math.min(5,value));
      x=anchor.x+(x-anchor.x)*next/scale;
      y=anchor.y+(y-anchor.y)*next/scale;
      scale=next;paint();
    }
    const coords=e=>{
      const r=stage.getBoundingClientRect();
      return {x:e.clientX-r.left-r.width/2,y:e.clientY-r.top-r.height/2};
    };
    function frame(){
      const [a,b]=points.values();
      if(!a)return null;
      const mid=b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2}:a;
      return {mid,distance:b?Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)):0,x,y,scale};
    }
    stage.onpointerdown=e=>{
      if(e.button!==0||points.size>=2)return;
      points.set(e.pointerId,coords(e));
      stage.setPointerCapture(e.pointerId);
      baseline=frame();moved=points.size>1;
    };
    stage.onpointermove=e=>{
      if(!points.has(e.pointerId)||!baseline)return;
      points.set(e.pointerId,coords(e));const now=frame();
      const dx=now.mid.x-baseline.mid.x,dy=now.mid.y-baseline.mid.y;
      if(Math.hypot(dx,dy)>4)moved=true;
      if(!moved)return;
      x=baseline.x+dx;y=baseline.y+dy;scale=baseline.scale;
      if(baseline.distance)zoom(scale*now.distance/baseline.distance,now.mid);else paint();
    };
    stage.onpointercancel=stage.onlostpointercapture=e=>{
      if(points.delete(e.pointerId)){moved=true;baseline=frame();}
    };
    stage.onpointerup=e=>{
      if(!points.delete(e.pointerId))return;
      baseline=frame();const p=coords(e),t=performance.now();
      if(moved||points.size){lastTap=null;return;}
      if(scale===1&&(Math.abs(p.x)>fitW/2||Math.abs(p.y)>fitH/2)){dispose();return;}
      if(e.pointerType==='mouse'||(lastTap&&t-lastTap.t<330&&Math.hypot(p.x-lastTap.x,p.y-lastTap.y)<34)){
        zoom(scale>1.01?1:2.4,p);lastTap=null;
      }else lastTap={...p,t};
    };
    stage.addEventListener('wheel',e=>{
      if(e.ctrlKey||e.metaKey||scale>1){
        e.preventDefault();
        if(e.ctrlKey||e.metaKey)zoom(scale*Math.exp(-e.deltaY*.012),coords(e));
        else{x-=e.deltaX;y-=e.deltaY;paint();}
      }
    },{passive:false});
    function keyboard(e){
      if(!active)return;
      if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();dispose();return;}
      if(e.ctrlKey||e.metaKey||e.altKey)return;
      if(e.key==='Tab'){
        // A pointer press on the picture can leave WebKit with no focused control.
        const items=[close,minus,reset,plus,retry].filter(b=>!b.hidden&&b.getAttribute('aria-disabled')!=='true');
        const i=items.indexOf(document.activeElement);
        const j=i<0?(e.shiftKey?items.length-1:0):(i+(e.shiftKey?-1:1)+items.length)%items.length;
        e.preventDefault();e.stopPropagation();
        items[j].focus({preventScroll:true});
        return;
      }
      if(e.key==='+'||e.key==='=')zoom(scale*1.6);
      else if(e.key==='-')zoom(scale/1.6);
      else if(e.key==='0'||e.key==='Home')zoom(1);
      else if(e.key.startsWith('Arrow')){
        if(e.key==='ArrowLeft')x+=64;
        if(e.key==='ArrowRight')x-=64;
        if(e.key==='ArrowUp')y+=64;
        if(e.key==='ArrowDown')y-=64;
        paint();
      }else return;
      e.preventDefault();e.stopPropagation();
    }
    function dispose(restore=true){
      if(!active)return;
      active=false;points.clear();
      observer.disconnect();
      window.removeEventListener('keydown',keyboard,true);
      img.onload=img.onerror=null;
      img.removeAttribute('src');
      if(host.open)host.close();
      host.remove();
      if(restore&&trigger.isConnected){
        trigger.focus({preventScroll:true});root.scrollTop=pos;
      }
    }
    close.onclick=()=>dispose();
    host.oncancel=e=>{e.preventDefault();e.stopPropagation();dispose();};
    host.onclose=()=>dispose();
    minus.onclick=()=>zoom(scale/1.6);
    plus.onclick=()=>zoom(scale*1.6);
    reset.onclick=()=>zoom(1);
    const observer=new ResizeObserver(fit);
    host.showModal();
    observer.observe(stage);fit();
    window.addEventListener('keydown',keyboard,true);
    close.focus({preventScroll:true});
    const load=async()=>{
      const generation=++sequence;
      if(!retry.hidden)close.focus({preventScroll:true});
      retry.hidden=true;
      try{
        const url=await source(photo,true);
        if(!active||sequence!==generation)return;
        const sharp=new Image();
        sharp.src=url;
        await sharp.decode();
        if(!active||sequence!==generation)return;
        img.src=url;
      }catch{if(active&&sequence===generation)retry.hidden=false;}
    };
    img.src=preview.src;
    retry.onclick=load;load();
    return dispose;
  }

  window.mountGiftReader = (root, {text,photos,title,byline,instant=false}) => {
    mounts.get(root)?.();
    let live=true,closeZoom=null;
    const restoreTab=root.getAttribute('tabindex');
    root.classList.add('gift-reader');
    root.replaceChildren();
    root.setAttribute('tabindex','0');
    const page=make('article','gr-page',root);
    page.lang='ru';
    const intro=!opened&&!instant;
    if(intro)page.classList.add('gr-first');
    opened=true;
    const paper=make('div','gr-paper',page);
    const head=make('header','gr-mast',paper);
    sprig(head,'gr-print');
    const heading=make('div','gr-headings',head);
    if(byline)make('div','gr-byline',heading,byline);
    if(title)make('h2','gr-title',heading,title);
    const body=make('div','gr-copy',paper);
    const tasks=new Map();
    const reveal=intro&&typeof IntersectionObserver==='function'&&!matchMedia('(prefers-reduced-motion: reduce)').matches
      ?new IntersectionObserver(entries=>{
        for(const entry of entries){
          if(!live||!entry.isIntersecting)continue;
          entry.target.classList.add('gr-seen');
          reveal.unobserve(entry.target);
        }
      },{root,threshold:.025}):null;
    const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
      for(const entry of entries){
        if(!live||!entry.isIntersecting)continue;
        observer.unobserve(entry.target);
        tasks.get(entry.target)?.();
      }
    },{root,rootMargin:'650px 0px'}):null;
    function picture(group,id){
      const photo=photos[id];
      const b=button(group,'gr-photo gr-photo-'+id,'Открыть фотографию'+(photo.alt?' — '+photo.alt:''));
      b.dataset.giftPhoto=id;
      b.setAttribute('aria-haspopup','dialog');
      const mount=make('span','gr-frame',b);
      const well=make('span','gr-well',mount);
      well.style.aspectRatio=photo.width+' / '+photo.height;
      const image=make('img','gr-image',well);
      image.width=photo.width;image.height=photo.height;
      image.alt=photo.alt||'';image.draggable=false;image.decoding='async';
      icon(make('span','gr-glass',mount),'look');
      let state='idle';
      const originalLabel=b.getAttribute('aria-label');
      const status=make('span','gr-status',well);
      status.setAttribute('role','status');
      function fail(){
        if(!live)return;
        state='error';
        b.removeAttribute('aria-busy');
        b.classList.add('gr-error');
        b.setAttribute('aria-label','Загрузить фотографию повторно');
        status.textContent='Повторить загрузку';
      }
      async function load(){
        if(!live||state==='loading'||state==='ready')return;
        observer?.unobserve(b);
        state='loading';
        b.classList.remove('gr-error');
        b.setAttribute('aria-busy','true');
        b.setAttribute('aria-label',originalLabel);
        status.textContent='';
        try{
          const url=await source(photo,false);
          if(!live)return;
          image.src=url;
          await image.decode();
          if(!live)return;
          state='ready';
          b.classList.add('gr-loaded');
          b.removeAttribute('aria-busy');
        }catch{fail();}
      }
      b.onclick=()=>{
        if(state!=='ready'){load();return;}
        closeZoom?.(false);
        closeZoom=openViewer(root,b,photo,image);
      };
      tasks.set(b,load);
      reveal?.observe(b);
      if(observer)observer.observe(b);else load();
    }
    function pictures(cls,ids){
      const spread=make('div','gr-photos gr-'+cls,body);
      for(const id of ids)picture(spread,id);
      if(cls==='opening'||cls==='last')sprig(spread,'gr-flourish');
    }
    function write(raw,n,part=''){
      const p=make('p','gr-line gr-p'+n+(part?' gr-'+part:''),body);
      p.setAttribute('data-gift-text','');
      p.dataset.paragraph=n;
      // Preserve the actual separators in the DOM. Inter-paragraph spacing belongs to the layout.
      const content=raw.replace(/[\r\n]+$/,'');
      const tail=n===25?content.match(/\S+[ \t]+\S+[ \t]*$/):null;
      if(tail){
        p.append(document.createTextNode(content.slice(0,tail.index)));
        make('span','gr-keep',p,tail[0]);
      }else p.textContent=content;
      if(content.length<raw.length)make('span','gr-break',p,raw.slice(content.length));
    }
    const chunks=text.match(/(?:[^\r\n]+|^)(?:\r\n|[\r\n])*/g)||[];
    if(chunks.length&&/^[\r\n]+$/.test(chunks[0])&&chunks.length>1)chunks.splice(0,2,chunks[0]+chunks[1]);
    const placed=new Set();
    function place(cls,ids){
      const present=ids.filter(id=>photos?.[id]&&!placed.has(id));
      if(!present.length)return;
      pictures(cls,present);present.forEach(id=>placed.add(id));
    }
    chunks.forEach((s,i)=>{
      const n=i+1;
      if(n===12)interlude(body);
      if(n===18&&s.length>=342){
        write(s.slice(0,74),n,'before');
        place('landscape',['6298']);
        write(s.slice(74,341),n,'memory');
        place('together',['7024','8886']);
        write(s.slice(341),n,'after');
      }else write(s,n);
      if(n===13)place('opening',['7052','6251']);
      if(n===14)place('play',['7553','7556']);
    });
    // Short, synthetic letters can still exercise every photo and the viewer.
    place('opening',['7052','6251']);
    place('play',['7553','7556']);
    place('landscape',['6298']);
    place('together',['7024','8886']);
    place('last',['4672']);
    const foot=make('footer','gr-end',body.querySelector('.gr-last')||page);
    const back=button(foot,'gr-return','К вручению');
    make('span','',back,'К вручению');icon(back,'arrow');
    back.onclick=()=>root.dispatchEvent(new CustomEvent('gift-return',{bubbles:true}));
    root.scrollTop=0;
    function cleanup(){
      if(!live)return;
      live=false;
      observer?.disconnect();reveal?.disconnect();closeZoom?.(false);closeZoom=null;
      tasks.forEach((_,b)=>{b.onclick=null;});
      tasks.clear();
      back.onclick=null;
      page.querySelectorAll('img').forEach(img=>img.removeAttribute('src'));
      page.remove();
      if(restoreTab===null)root.removeAttribute('tabindex');else root.setAttribute('tabindex',restoreTab);
      window.removeEventListener('pagehide',cleanup);
      mounts.delete(root);
    }
    window.addEventListener('pagehide',cleanup);
    mounts.set(root,cleanup);
    return cleanup;
  };
})();

