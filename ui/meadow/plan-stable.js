// This observer is scoped to the original dialog that owns #setupForm.
// It never edits settings or cancels keyboard, focus, close or submit events.
export function watchSettings(node=document.getElementById('app')){
  if(!node)return ()=>{};
  let dialog, raf=0, lastH=-1, lastY=-1;
  const vv=window.visualViewport;
  function resize(){
    raf=0;if(!dialog?.open)return;
    const height=Math.round(vv?.height || innerHeight);
    const y=Math.round(vv?.offsetTop||0);
    if(height<1)return;
    // Keep Save beside the title in a short landscape window, including
    // before the IME opens. A 159 CSS px visual viewport cannot fit two
    // action rows plus the focused number field. Also cover split screens.
    const compact=height<246 || (innerWidth>=480 && height<462);
    dialog.toggleAttribute('data-compact',compact);
    if(lastH!==height){
      dialog.style.setProperty('--qv',height+'px');
      lastH=height;
    }
    if(lastY!==y){dialog.style.setProperty('--qoffset',y+'px');lastY=y}
    const active=document.activeElement;
    if(!dialog.contains(active)||!active.matches('input,textarea,select'))return;
    const body=dialog.querySelector('.sheetbody');
    if(!body?.contains(active))return;
    const a=active.getBoundingClientRect(),b=body.getBoundingClientRect();
    if(a.bottom>b.bottom-8)body.scrollTop+=Math.ceil(a.bottom-b.bottom+8);
    else if(a.top<b.top+8)body.scrollTop-=Math.ceil(b.top+8-a.top);
  }
  function schedule(){if(!raf)raf=requestAnimationFrame(resize)}
  function release(){
    if(!dialog)return;
    cancelAnimationFrame(raf);raf=0;
    vv?.removeEventListener('resize',schedule);vv?.removeEventListener('scroll',schedule);
    window.removeEventListener('resize',schedule);dialog.removeEventListener('focusin',schedule);
    dialog=null;lastH=lastY=-1;
  }
  function check(){
    const current=node.querySelector('dialog.sheet[open] #setupForm')?.closest('dialog');
    if(current===dialog)return;
    release();if(!current)return;
    dialog=current;dialog.classList.add('qzPlan');resize();
    vv?.addEventListener('resize',schedule);vv?.addEventListener('scroll',schedule);
    window.addEventListener('resize',schedule);dialog.addEventListener('focusin',schedule);
  }
  const monitor=new MutationObserver(records=>{
    if((dialog&&(!dialog.open||!dialog.isConnected))||records.some(r=>r.type==='attributes'||[...r.addedNodes].some(n=>n.nodeType===1&&(n.matches('dialog,#setupForm')||n.querySelector('dialog,#setupForm')))))check();
  });
  monitor.observe(node,{childList:true,attributes:true,attributeFilter:['open'],subtree:true});
  check();return ()=>{monitor.disconnect();release()};
}

