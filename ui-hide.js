/* V8: 모든 단계 UI 자동 숨김. 마우스 이동 시 2.2초간 표시, 상단 70px / 하단 110px 영역에 있으면 계속 표시. */
(function(){
  var stage=document.getElementById('stage'),timer=null,zone=false;
  function hide(){if(!zone&&!stage.querySelector('#controls:focus-within'))stage.classList.remove('ui-on');}
  function show(){stage.classList.add('ui-on');clearTimeout(timer);timer=setTimeout(hide,2200);}
  stage.addEventListener('pointermove',function(e){
    var r=stage.getBoundingClientRect(),y=(e.clientY-r.top)*911/r.height;
    zone=y>911-110||y<70;
    show();
  });
  stage.addEventListener('pointerleave',function(){zone=false;clearTimeout(timer);timer=setTimeout(hide,600);});
  stage.addEventListener('focusin',function(e){if(e.target.closest('#controls'))show();});
  document.addEventListener('keydown',function(e){if(e.key==='Tab')show();});
})();
