$(function(){
 const stage=document.querySelector('#stage'),music=document.querySelector('#music'),dark=document.querySelector('#darkness'),word=document.querySelector('#kinetic span');
 const ART_SCALE=911/1080,ART_LEFT=(1920-1920*ART_SCALE)/2;
 const wakeOrder=['eye_bottom','eye_left','eye_right','hero_small'];
 let pendingStage=null,holdRemaining=0,wake=null;
 let cameraDuration=0,started=false,paused=false,reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,muted=false,entry=0,last=-1,lastAdvance=0,frame,introStep=0;
 const clamp=x=>Math.max(0,Math.min(1,x));
 window.__introActive=true;window.__awakeEyes=new Set();window.__wakeState=null;window.__transitionHold=false;
 // The stage is genuinely 1920×911. Only the artwork keeps its original 1920×1080 coordinate system.
 const camera=document.createElement('div');camera.id='camera';
 const artPlane=document.createElement('div');artPlane.id='art-plane';camera.append(artPlane);stage.prepend(camera);
 ['art','art-r','art-c'].forEach(id=>artPlane.append(document.getElementById(id)));
 Object.assign(stage.style,{transform:'none',left:'0px',top:'0px'});
 // Only clicks change scenes. Audio time updates the progress line, never the scene or eye count.
 $('#stage').off('click');$(document).off('keydown');$('#motion,#replay,#strength').off('click');stage.classList.add('waiting','intro-active','intro-text-only');
 const centers=new Map(),holes=new Map(),holeGroup=document.querySelector('#eye-holes');holeGroup.replaceChildren();
 // V8: the reveal now follows the eye's lashes, pink frame and surrounding pixels. The aperture path still draws the tracking pupil;
 // a feathered ellipse (clipped by the part's own alpha, so the outline is the real cut-out edge) reveals the artwork around it.
 const SVGNS='http://www.w3.org/2000/svg',defsEl=document.querySelector('#awake-mask').parentNode;
 const mk=(n,a)=>{const e=document.createElementNS(SVGNS,n);Object.entries(a||{}).forEach(([k,v])=>e.setAttribute(k,v));return e;};
 const fAlpha=mk('filter',{id:'rv-alpha-black',x:0,y:0,width:'100%',height:'100%','color-interpolation-filters':'sRGB'});
 fAlpha.append(mk('feColorMatrix',{type:'matrix',values:'0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 14 0'}));
 const fFeather=mk('filter',{id:'rv-feather',x:'-40%',y:'-40%',width:'180%',height:'180%'});
 fFeather.append(mk('feGaussianBlur',{stdDeviation:13}));
 defsEl.append(fAlpha,fFeather);
 // ellipse (part-local px) covering lashes, eyelid and pink frame; sized from the area the closed-eye frames change
 const reveal={eye_left:{cx:251,cy:139,rx:168,ry:128,src:'assets/parts/eye_left.png'},eye_right:{cx:205,cy:127,rx:178,ry:128,src:'assets/parts/eye_right.png'},eye_bottom:{cx:240,cy:125,rx:150,ry:98,src:'assets/parts/eye_bottom.png'},hero_small:{cx:112,cy:340,rx:100,ry:74,src:'assets/parts/hero_face.png'}};
 window.__eyes.forEach(eye=>{
   const g=mk('g',{'data-eye':eye.id});g.style.opacity=0;
   const path=mk('path',{d:eye.c.path});
   // Include the face wrapper offset for hero_small instead of using screen-coordinate approximations.
   let x=0,y=0,node=eye.wrap;
   while(node&&node.id!=='art'){x+=parseFloat(node.style.left)||0;y+=parseFloat(node.style.top)||0;node=node.parentElement;}
   const width=parseFloat(eye.wrap.style.width),height=parseFloat(eye.wrap.style.height);
   g.setAttribute('transform',`translate(${ART_LEFT+x*ART_SCALE} ${y*ART_SCALE}) scale(${ART_SCALE*width/eye.c.w} ${ART_SCALE*height/eye.c.h})`);
   g.append(path);
   const r=reveal[eye.id];
   if(r){
     const m=mk('mask',{id:'rv-'+eye.id,maskUnits:'userSpaceOnUse',x:-60,y:-60,width:eye.c.w+120,height:eye.c.h+120});
     m.append(mk('ellipse',{cx:r.cx,cy:r.cy,rx:r.rx,ry:r.ry,fill:'#fff',filter:'url(#rv-feather)'}));
     defsEl.append(m);
     const rg=mk('g',{mask:'url(#rv-'+eye.id+')'});
     rg.append(mk('image',{href:r.src,x:0,y:0,width:eye.c.w,height:eye.c.h,filter:'url(#rv-alpha-black)'}));
     g.append(rg);
   }
   holeGroup.append(g);holes.set(eye.id,g);
   centers.set(eye.id,{x:ART_LEFT+(x+eye.c.cx*width/eye.c.w)*ART_SCALE,y:(y+eye.c.cy*height/eye.c.h)*ART_SCALE});
 });
 const effects=document.createElement('div');effects.id='click-effects';effects.innerHTML='<i class="orbit-burst"></i>'+Array.from({length:6},(_,i)=>`<i class="slice" style="--i:${i};--y:${12+i*13}%"></i>`).join('')+'<img class="rush a" src="assets/parts/slash_cyan.png" alt=""><img class="rush b" src="assets/parts/ribbon_yellow.png" alt="">';stage.insertBefore(effects,document.getElementById('info'));
 const signal=document.createElement('div');signal.id='wake-signal';signal.setAttribute('aria-hidden','true');signal.innerHTML='<i></i><i></i><i></i>';stage.append(signal);
 function hold(active){window.__transitionHold=active;stage.classList.toggle('transition-hold',active);document.querySelectorAll('svg').forEach(svg=>{if(svg.pauseAnimations){active||paused?svg.pauseAnimations():svg.unpauseAnimations();}});}
 function clearSequence(){pendingStage=null;holdRemaining=0;wake=null;window.__wakeState=null;hold(false);signal.style.opacity=0;stage.classList.remove('final-title-one','final-title-two','final-copy');}
 function labels(){ $('#motion').text(paused?'動きを再開':'動きを止める').attr('aria-pressed',paused);$('#strength').text(reduced?'強い効果':'効果を抑える').attr('aria-pressed',reduced);$('#sound').text(muted?'音声 ON':'音声 OFF').attr('aria-pressed',muted);}
 function strength(){stage.classList.toggle('reduced-motion',reduced);labels();}strength();
 function setIntroStep(step){
   introStep=step;window.__introActive=step<5;
   wake=step>0&&step<5?{id:wakeOrder[step-1],age:0}:null;window.__wakeState=wake;
   if(wake){const pt=centers.get(wake.id);signal.style.left=pt.x+'px';signal.style.top=pt.y+'px';}
   else signal.style.opacity=0;
   window.__awakeEyes.clear();wakeOrder.slice(0,Math.min(step,4)).forEach(id=>window.__awakeEyes.add(id));
   stage.classList.toggle('intro-active',window.__introActive);stage.classList.toggle('intro-text-only',step===0);stage.dataset.introStep=step;
   document.querySelectorAll('#art > .part').forEach(el=>el.style.translate='0 0');
 }
 async function begin(){
   if(started)return;clearSequence();started=true;paused=false;window.teaserPaused=false;setIntroStep(0);
   stage.classList.remove('waiting','motion-paused','final-settled');document.querySelectorAll('svg').forEach(s=>s.unpauseAnimations?.());stage.classList.add('playing');
   window.__setStage(0);last=-1;lastAdvance=performance.now();music.currentTime=0;
   try{await music.play();}catch(e){$('#timecode').text('音声 OFF / 音声ボタンで再試行');}
 }
 function next(){
   const now=performance.now();if(!started){begin();return;}
   const n=window.__getStage();if(paused||pendingStage!==null||n>=5||now-lastAdvance<300)return;lastAdvance=now;
   if(window.__introActive){
     if(introStep<4)setIntroStep(introStep+1);
     else{setIntroStep(5);window.__setStage(1);}
     return;
   }
   if(!reduced&&[2,4,5].includes(n+1)){pendingStage=n+1;holdRemaining=n===1?180:220;hold(true);}
   else window.__setStage(n+1);
 }
 $('#begin').on('click',e=>{e.stopPropagation();begin();});
 $('#stage').on('click',e=>{if(e.target.closest('#controls,#info,.eye-part'))return;next();});
 window.addEventListener('eye-impact',()=>{if(started)next();});
 $('#replay').on('click',e=>{
   e.stopPropagation();clearSequence();music.pause();music.currentTime=0;started=false;paused=false;window.teaserPaused=false;window.teaserClose=0;window.teaserWink=0;
   stage.classList.remove('playing','motion-paused','final-settled');stage.classList.add('waiting');setIntroStep(0);window.__setStage(0);
   last=-1;lastAdvance=0;cameraDuration=0;camera.style.transform='none';document.querySelectorAll('svg').forEach(s=>s.unpauseAnimations?.());labels();
 });
 $('#motion').on('click',async e=>{e.stopPropagation();if(!started)return;paused=!paused;window.teaserPaused=paused;stage.classList.toggle('motion-paused',paused);document.querySelectorAll('svg').forEach(s=>{if(s.pauseAnimations){paused||window.__transitionHold?s.pauseAnimations():s.unpauseAnimations();}});if(paused){music.pause();if(window.__getStage()===5)window.__setStage(6);}else if(!music.ended){try{await music.play();}catch(e){}}labels();});
 $('#strength').on('click',e=>{e.stopPropagation();reduced=!reduced;strength();});
 $('#sound').on('click',async e=>{e.stopPropagation();muted=!muted;music.muted=muted;if(!muted&&started&&!paused&&music.paused){if(music.ended)music.currentTime=0;try{await music.play();}catch(e){}}labels();});
 document.addEventListener('keydown',e=>{if(e.target.closest('button,.eye-part'))return;if(e.key===' '||e.key==='Enter'||e.key==='ArrowRight'){e.preventDefault();next();}if(e.key.toLowerCase()==='r')$('#replay').trigger('click');});
 const names=['覚醒 / 目が、あなたを見つけた','浮遊 / 視線を動かして','干渉 / SIGNAL ERROR','変容 / 私が、ほどける','崩壊 / もう、隠せない','解放 / こっち見て','見ないで、こっち見て。'];
 const darkness=[1,0,0,.12,0,0,0];let prev=performance.now(),elapsed=0;
 function render(now){
   const dt=Math.min(250,Math.max(0,now-prev));prev=now;
   if(!paused&&!document.hidden){
     elapsed+=dt;
     if(wake)wake.age+=dt;
     if(pendingStage!==null){holdRemaining-=dt;if(holdRemaining<=0){const target=pendingStage;pendingStage=null;hold(false);window.__setStage(target);}}
   }
   const n=window.__getStage();if(n!==last){last=n;entry=now;elapsed=0;if(n===6)cameraDuration=2.25;}
   if(!started){dark.style.opacity=1;holes.forEach(e=>e.style.opacity=0);word.textContent='';word.style.opacity=0;$('#step-label').text('');}
   else if(window.__introActive){
     dark.style.opacity=1;holes.forEach((e,id)=>{
       const a=wake&&wake.id===id?wake.age:1000;
       const reveal=reduced?1:clamp((a-150)/240);
       e.style.opacity=window.__awakeEyes.has(id)?reveal:0;
     });
     if(wake&&!reduced&&wake.age<420){
       const a=wake.age;signal.style.opacity=a<60?0:a<150?.9:1-clamp((a-150)/270);
       signal.style.transform=`translate(-50%,-50%) translateX(${a<150?9:-3}px) scaleX(${a<150?.8:1.25})`;
     }else signal.style.opacity=0;
     word.textContent=introStep===0?'まだ、見ないで。':'';word.style.opacity=introStep===0?1:0;
     $('#step-label').text(introStep===0?'PROLOGUE — まだ、見ないで。':`AWAKENING ${String(introStep).padStart(2,'0')} / 04`);
     $('#hint span').text(introStep===0?'クリックして、ひとつ目を覚ます':introStep<4?'もう一度クリックして、次の目を覚ます':'クリックして、世界をひらく');
   }else{
     dark.style.opacity=darkness[n];holes.forEach(e=>e.style.opacity=1);
     word.textContent=n===3?'見ないで。':n===4?'こっち見て。':'';word.style.opacity=n===3?.45:n===4?.65:0;
     $('#step-label').text(`${String(n+1).padStart(2,'0')} / 07 — ${names[n]}`);$('#hint span').text(n===6?'目をクリック / マウスで揺らす / もう一度':'クリックで次の変化へ');
   }
   const progress=cameraDuration>0?clamp(elapsed/1000/cameraDuration):1,cameraActive=n===6&&!reduced&&progress<1,travel=cameraActive?Math.sin(Math.PI*progress):0;
   camera.style.transform=`translate(${travel*-36}px,${travel*22}px) scale(${1+travel*.2}) rotate(${travel*-1.4}deg)`;
   stage.classList.toggle('final-settled',n===6&&!cameraActive);
   const titleAt=reduced?0:2250;
   stage.classList.toggle('final-title-one',n===6&&elapsed>=titleAt);
   stage.classList.toggle('final-title-two',n===6&&elapsed>=titleAt+(reduced?0:520));
   stage.classList.toggle('final-copy',n===6&&elapsed>=titleAt+(reduced?0:1040));
   window.teaserWink=started&&!window.__introActive&&n===3?.65:0;window.teaserClose=0;
   $('#timeline i').css('width',clamp(music.currentTime/(music.duration||32.725))*100+'%');$('#timecode').text(`SOUND ${String(Math.floor(music.currentTime)).padStart(2,'0')} / 32`);
   frame=requestAnimationFrame(render);
 }
 stage.addEventListener('pointermove',e=>{if(paused||reduced||window.__transitionHold||!started||window.__introActive)return;const n=window.__getStage();if(n<1||n===5)return;const r=stage.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;document.querySelectorAll('#art > .part').forEach((el,i)=>{const edgeSensitive=/^(eye_|debris_)/.test(el.dataset.part||'');const amount=n===6?(edgeSensitive?6:22):12;el.style.translate=`${x*amount*(i%2?1:-1)}px ${y*amount*.65}px`;});});
 stage.addEventListener('pointerleave',()=>{document.querySelectorAll('#art > .part').forEach(el=>el.style.translate='0 0');});
 window.__interactive={next,state:()=>({stage:window.__getStage(),introStep,pendingStage,holdRemaining,wake:wake?{...wake}:null,sceneElapsed:elapsed,awakeEyes:[...window.__awakeEyes],started,paused,reduced,audioEnded:music.ended}),begin};
 window.addEventListener('pagehide',()=>cancelAnimationFrame(frame));setIntroStep(0);labels();render(performance.now());
});
