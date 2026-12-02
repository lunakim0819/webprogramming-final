/* V7 — registered blink frames and independent, frame-rate-independent eye behavior. */
$(function () {
  const $stage=$('#stage'), stageEl=$stage[0];
  let stage=0,locked=false,paused=false,reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let transitionTimer=null,barTimer=null,raf=0,last=0,blinkClock=0;
  const actions=new Set(), eyes=[], pointer={x:960,y:540,active:false};
  let eyeClock=0;const pointerHistory=[];
  const motionProfiles={
    eye_left:{tau:135,delay:0,wakeX:-.82,wakeY:.36},
    eye_right:{tau:245,delay:35,wakeX:.72,wakeY:-.42},
    eye_bottom:{tau:62,delay:0,wakeX:-.9,wakeY:-.3},
    hero_small:{tau:145,delay:120,wakeX:.68,wakeY:.5}
  };
  const smoothstep=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
  const hints=['CLICK TO BEGIN','마우스를 움직여보세요 · 눈을 누르면 깜빡입니다','CLICK · SIGNAL ERROR','CLICK · IDENTITY OVERFLOW','CLICK · BREAK THE FRAME','','눈을 눌러 반응시키세요 · 다시 보기는 오른쪽 버튼'];
  $('#art-r').html($('#art').html());$('#art-c').html($('#art').html());
  // Blink art is registered to each original local canvas. No stretched eyelid stickers.
  const configs={
    eye_left:{w:456,h:367,cx:275,cy:155,rx:58,ry:57,fill:'#c1cdd7',path:'M158 177 C151 138 177 97 218 83 C261 66 313 81 337 113 C353 135 359 172 362 208 C323 213 287 216 249 211 C209 208 176 195 158 177 Z',patch:'M134 166 L145 103 L142 56 L193 70 L195 27 L238 51 C278 40 317 53 334 77 C355 111 371 163 380 222 C346 241 236 239 172 211 Z',dx:13,dy:9},
    eye_right:{w:470,h:391,cx:188,cy:150,rx:68,ry:69,fill:'#d5dce0',path:'M84 210 C82 169 109 115 150 89 C193 61 255 63 292 87 C307 102 297 135 278 162 C249 199 207 219 162 219 C129 220 105 214 84 210 Z',patch:'M68 220 C64 171 85 118 112 86 L145 49 L170 17 L170 48 L216 40 L268 17 L258 47 L294 49 L338 65 L364 75 L320 98 C303 149 268 199 216 224 C155 241 107 233 68 220 Z',dx:13,dy:10},
    eye_bottom:{w:390,h:277,cx:230,cy:131,rx:54,ry:46,fill:'#cbd1d9',path:'M137 172 C166 139 201 110 233 98 C269 87 300 94 325 105 C317 137 282 159 246 170 C208 182 169 174 137 172 Z',patch:'M115 180 C149 138 185 104 218 88 L247 62 L244 80 L270 64 L266 80 L310 79 L364 76 L345 100 C329 144 285 177 239 185 C196 191 148 187 115 180 Z',dx:9,dy:7},
    hero_small:{w:689,h:800,cx:142,cy:346,rx:38,ry:40,fill:'#e8e5e1',path:'M65 345 C69 321 88 307 110 304 C132 300 148 315 164 329 L182 341 C155 364 123 381 98 387 C76 384 61 368 65 345 Z',patch:'M37 315 L43 288 L63 300 L86 289 L110 287 C129 293 151 314 176 324 L190 338 C166 367 128 391 96 404 L57 396 L41 372 Z',dx:7,dy:6}
  };
  // Character's LEFT (viewer-right large) eye is deliberately never animated.
  const face=document.querySelector('#art [data-part="hero_face"]');
  const group=document.createElement('div');group.className=face.className;group.dataset.part='hero_face';group.style.cssText=face.style.cssText;
  face.replaceWith(group);face.className='face-pixels';face.removeAttribute('data-part');face.style.cssText='width:100%;height:100%;display:block';group.append(face);
  const smallPlaceholder=document.createElement('img');smallPlaceholder.className='layer central-eye';smallPlaceholder.dataset.part='hero_small';smallPlaceholder.src='assets/parts/hero_face.png';smallPlaceholder.style.cssText='left:0;top:0;width:645.94px;height:750px';group.append(smallPlaceholder);
  Object.entries(configs).forEach(([id,c])=>{
    const old=document.querySelector('#art [data-part="'+id+'"]');
    const wrap=document.createElement('div');wrap.className=old.className+' eye-part';wrap.dataset.part=id;wrap.style.cssText=old.style.cssText;
    wrap.setAttribute('role','button');wrap.tabIndex=0;wrap.setAttribute('aria-label',id==='hero_small'?'右目を瞬かせる':'目を瞬かせる');
    const url=old.getAttribute('src'),irisImage=id==='hero_small'?'<image href="assets/original.webp" x="-736" y="-204" width="2048" height="1152"/>':`<image href="${url}" width="${c.w}" height="${c.h}"/>`,closedURL='assets/parts/'+(id==='hero_small'?'hero_face':id)+'-closed-final.png';
    wrap.innerHTML=`${id==='hero_small'?'':`<img class="eye-original" src="${url}" alt="">`}<svg viewBox="0 0 ${c.w} ${c.h}" aria-hidden="true"><defs><clipPath id="${id}-ap"><path d="${c.path}"/></clipPath><clipPath id="${id}-iris"><ellipse cx="${c.cx}" cy="${c.cy}" rx="${c.rx}" ry="${c.ry}"/></clipPath><clipPath id="${id}-patch"><path d="${c.patch}"/></clipPath><pattern id="${id}-grain" width="7" height="9" patternUnits="userSpaceOnUse"><circle cx="2" cy="3" r=".5" fill="#566778" opacity=".12"/><circle cx="6" cy="8" r=".35" fill="#fff" opacity=".3"/></pattern></defs>${id==='hero_small'?`<g clip-path="url(#${id}-ap)">${irisImage}</g>`:''}<g class="tracking-frame" clip-path="url(#${id}-ap)" opacity="0"><path fill="${c.fill}" d="${c.path}"/><path fill="url(#${id}-grain)" d="${c.path}"/><g class="pupil-motion"><g clip-path="url(#${id}-iris)"><g clip-path="url(#${id}-ap)">${irisImage}</g></g></g></g><g class="closed-frame" style="opacity:0"><image href="${closedURL}" width="${c.w}" height="${c.h}"/></g><path class="eye-trigger" d="${c.path}" fill="transparent"/></svg>`;
    old.replaceWith(wrap);
    const eye={id,c,wrap,closed:wrap.querySelector('.closed-frame'),tracking:wrap.querySelector('.tracking-frame'),pupil:wrap.querySelector('.pupil-motion'),x:0,y:0,scale:1,blink:0,forceClosed:false,profile:motionProfiles[id],wakeStarted:false,lastWakeAge:-1};eyes.push(eye);
    function activate(e){e.stopPropagation();if(window.teaserPaused||window.__transitionHold)return;window.dispatchEvent(new Event('eye-impact'));if(!locked&&!window.__introActive){blinkEye(eye);ripple(eye);}}
    wrap.addEventListener('click',activate);wrap.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();activate(e);}});
  });
  function blinkEye(e){e.blink=180;}
  function ripple(eye){
    if(window.__introActive)return;
    const rect=eye.wrap.getBoundingClientRect(),base=stageEl.getBoundingClientRect(),r=document.createElement('i');r.className='eye-ring';
    r.style.left=((rect.left-base.left+rect.width*eye.c.cx/eye.c.w)*1920/base.width)+'px';r.style.top=((rect.top-base.top+rect.height*eye.c.cy/eye.c.h)*911/base.height)+'px';
    $('#eye-ripple')[0].append(r);const id=setTimeout(()=>{r.remove();actions.delete(id);},750);actions.add(id);
  }
  function tick(now){
    const dt=Math.min(80,Math.max(0,now-last||16));last=now;
    if(!window.teaserPaused&&!window.__transitionHold&&!document.hidden){
      eyeClock+=dt;
      pointerHistory.push({t:eyeClock,x:pointer.x,y:pointer.y,active:pointer.active});
      while(pointerHistory.length>1&&pointerHistory[1].t<eyeClock-500)pointerHistory.shift();
      const active=eyes.filter(e=>!window.__introActive||window.__awakeEyes?.has(e.id));
      const soft=stageEl.classList.contains('reduced-motion');
      blinkClock-=dt;if(blinkClock<=0){blinkClock=2800+Math.random()*2500;if(!locked&&!window.__introActive&&active.length)blinkEye(active[Math.floor(Math.random()*active.length)]);}
      eyes.forEach(e=>{
        const awake=active.includes(e),r=e.wrap.getBoundingClientRect(),cx=r.left+r.width*e.c.cx/e.c.w,cy=r.top+r.height*e.c.cy/e.c.h;
        let sample=pointerHistory[0]||pointer;
        for(let i=pointerHistory.length-1;i>=0;i--){if(pointerHistory[i].t<=eyeClock-e.profile.delay){sample=pointerHistory[i];break;}}
        const vx=sample.x-cx,vy=sample.y-cy,d=Math.hypot(vx,vy)||1,f=sample.active&&awake&&!locked?Math.min(1,d/400):0;
        let tx=vx/d*e.c.dx*f,ty=vy/d*e.c.dy*f;
        const wake=window.__wakeState,age=wake?.id===e.id?Math.max(0,wake.age):null,waking=awake&&age!==null&&age<900&&!soft;
        if(waking){
          // A newly visible eye searches off-axis before catching the pointer.
          if(!e.wakeStarted||age<e.lastWakeAge){e.x=e.c.dx*e.profile.wakeX;e.y=e.c.dy*e.profile.wakeY;}
          const catchUp=smoothstep((age-240)/400);
          tx=e.c.dx*e.profile.wakeX*(1-catchUp)+tx*catchUp;
          ty=e.c.dy*e.profile.wakeY*(1-catchUp)+ty*catchUp;
          e.scale=1+.08*(1-smoothstep((age-240)/610));
          e.wakeStarted=true;e.lastWakeAge=age;
        }else{e.scale=1;e.wakeStarted=false;e.lastWakeAge=-1;}
        if(!awake){tx=0;ty=0;e.scale=1;}
        const mix=1-Math.exp(-dt/(waking?Math.min(e.profile.tau,90):e.profile.tau));
        e.x+=(tx-e.x)*mix;e.y+=(ty-e.y)*mix;
        // Bounded pursuit and scaling are confined to the iris, never the eyelid.
        e.x=Math.max(-e.c.dx,Math.min(e.c.dx,e.x));e.y=Math.max(-e.c.dy,Math.min(e.c.dy,e.y));
        e.pupil.setAttribute('transform',`translate(${e.x.toFixed(2)} ${e.y.toFixed(2)}) translate(${e.c.cx} ${e.c.cy}) scale(${e.scale.toFixed(4)}) translate(${-e.c.cx} ${-e.c.cy})`);
        e.blink=Math.max(0,e.blink-dt);
        const closed=awake&&(e.forceClosed||(e.blink>35&&e.blink<145));
        e.closed.style.opacity=closed?'1':'0';e.tracking.setAttribute('opacity',!closed&&awake&&(sample.active||waking)?'1':'0');
        e.wrap.classList.toggle('is-blinking',closed);
        // Both character states share the same alpha; draw only one face frame.
        if(e.id==='hero_small')face.style.visibility=closed?'hidden':'';
      });
      eyes.forEach(e=>{const cloneId=e.id==='hero_small'?'hero_face':e.id;document.querySelectorAll('.clone [data-part="'+cloneId+'"]').forEach(el=>el.style.visibility=e.wrap.classList.contains('is-blinking')?'hidden':'');});
    }
    raf=requestAnimationFrame(tick);
  }
  raf=requestAnimationFrame(tick);
  $stage.on('pointermove',e=>{pointer.x=e.clientX;pointer.y=e.clientY;pointer.active=true;});$stage.on('pointerleave',()=>pointer.active=false);
  function makeBars(){
    const el=$('#glitch-bars')[0];el.replaceChildren();if(paused||window.teaserPaused||window.__transitionHold||reduced||stageEl.classList.contains('reduced-motion'))return;
    for(let i=0;i<12;i++){const b=document.createElement('i');b.className='gbar '+['hot','ice','cut','blk'][i%4];b.style.cssText=`top:${Math.random()*100}%;height:${3+Math.random()*24}px;margin-left:${Math.random()*120-60}px`;el.append(b);}
  }
  function stopBars(){clearInterval(barTimer);barTimer=null;$('#glitch-bars').empty();}
  function startBars(){stopBars();if(!paused&&!reduced){makeBars();barTimer=setInterval(makeBars,180);}}
  function resetActions(){pointerHistory.length=0;eyeClock=0;blinkClock=2800;face.style.visibility='';clearTimeout(transitionTimer);transitionTimer=null;actions.forEach(clearTimeout);actions.clear();$('#eye-ripple').empty();eyes.forEach(e=>{e.blink=0;e.x=0;e.y=0;e.forceClosed=false;e.scale=1;e.wakeStarted=false;e.lastWakeAge=-1;e.closed.style.opacity=0;e.tracking.setAttribute('opacity','0');e.pupil.removeAttribute('transform');e.wrap.classList.remove('is-blinking');});}
  function setStage(n){
    if(!Number.isInteger(n)||n<0||n>6)return;
    resetActions();locked=false;stage=n;$stage.attr('data-stage',n).removeClass('stage-0 stage-1 stage-2 stage-3 stage-4 stage-5 stage-6').addClass('stage-'+n);
    if(n===2||n===4)startBars();else stopBars();$('#hint span').text(hints[n]);
    if(n===5){locked=true;transitionTimer=setTimeout(()=>{transitionTimer=null;locked=false;setStage(6);},reduced?200:1150);}
  }
  $stage.on('click',e=>{if($(e.target).closest('#controls,#info,.eye-part').length||locked||paused||stage===6)return;setStage(stage+1);});
  $('#replay').on('click',e=>{e.stopPropagation();setStage(0);});
  $('#info').css('pointer-events','auto').on('click',e=>e.stopPropagation());
  // 숨겨진 정보 영역은 앞 장면의 클릭을 가로채지 않습니다.
  const info=$('#info')[0];
  const observer=new MutationObserver(()=>{info.style.pointerEvents=stage===6?'auto':'none';info.setAttribute('aria-hidden',stage!==6);});observer.observe(stageEl,{attributes:true,attributeFilter:['data-stage']});info.style.pointerEvents='none';
  $('#motion').on('click',e=>{e.stopPropagation();paused=!paused;$stage.toggleClass('motion-paused',paused);$(e.currentTarget).attr('aria-pressed',paused).text(paused?'움직임 재개':'움직임 정지');
    document.querySelectorAll('svg').forEach(s=>{if(s.pauseAnimations){if(paused)s.pauseAnimations();else s.unpauseAnimations();}});
    if(paused){stopBars();if(stage===5)setStage(6);}else if(stage===2||stage===4)startBars();});
  function applyReduced(){ $stage.toggleClass('reduced-motion',reduced);$('#strength').attr('aria-pressed',reduced).text(reduced?'강한 효과 켜기':'효과 줄이기');if(reduced)stopBars();else if(stage===2||stage===4)startBars(); }
  $('#strength').on('click',e=>{e.stopPropagation();reduced=!reduced;applyReduced();});applyReduced();
  $(document).on('keydown',e=>{if(/BUTTON|INPUT|SELECT/.test(e.target.tagName)||$(e.target).closest('.eye-part').length)return;if(e.key===' '||e.key==='Enter'||e.key==='ArrowRight'){e.preventDefault();if(!locked&&!paused&&stage<6)setStage(stage+1);}if(e.key.toLowerCase()==='r')setStage(0);});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){stopBars();if(stage===5)setStage(6);}else if(stage===2||stage===4)startBars();});
  for(let i=0;i<20;i++){const s=document.createElement('i');s.className='fx-shard';s.style.cssText=`--x:${250+Math.random()*1180}px;--y:${Math.random()*1080}px;--w:${7+Math.random()*21}px;--h:${14+Math.random()*34}px;--c:${['#ff269b','#25e9ea','#f2fc3c'][i%3]};--dur:${3+Math.random()*4}s;--delay:${-Math.random()*5}s`;$('#final-fx')[0].append(s);}
  window.__eyes=eyes;window.__blinkAll=()=>eyes.forEach(blinkEye);window.__setStage=setStage;window.__getStage=()=>stage;window.__posterDebug=()=>({stage,locked,paused,reduced,eyeCount:eyes.length,pupils:eyes.map(e=>[e.x,e.y]),barTimer:!!barTimer});
  window.addEventListener('pagehide',()=>{cancelAnimationFrame(raf);stopBars();resetActions();observer.disconnect();});
  setStage(0);
});
