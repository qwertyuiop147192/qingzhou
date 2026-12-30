import React, {useRef,useState} from 'react';

// Surface, reflections, and the translucent bands behind the daily planner.
export const Background=React.memo(function Background(){
 return <div aria-hidden="true" className="air">
   <svg viewBox="0 0 480 920" preserveAspectRatio="none" focusable="false">
    <defs>
      <linearGradient id="lagoon" x1="0" y1="0" x2=".9" y2="1">
        <stop stopColor="var(--l0)"/><stop offset=".42" stopColor="var(--l1)"/><stop offset=".78" stopColor="var(--l2)"/><stop offset="1" stopColor="var(--l3)"/>
      </linearGradient>
      <radialGradient id="sunspot" cx=".8" cy=".22" r=".67" gradientTransform="translate(.24 0) scale(.93 .84)">
        <stop stopColor="var(--rose)" stopOpacity=".94"/><stop offset=".51" stopColor="var(--rose)" stopOpacity=".28"/><stop offset="1" stopColor="var(--rose)" stopOpacity="0"/>
      </radialGradient>
      <linearGradient id="shore" x1=".25" y1=".12" x2=".84" y2=".95">
        <stop stopColor="var(--ice)" stopOpacity=".46"/><stop offset=".5" stopColor="var(--water)" stopOpacity=".8"/><stop offset="1" stopColor="var(--wave)" stopOpacity=".87"/>
      </linearGradient>
      <linearGradient id="tide" x1=".25" y1="0" x2=".69" y2="1">
        <stop stopColor="var(--wave)" stopOpacity=".05"/><stop offset=".38" stopColor="var(--wave)" stopOpacity=".46"/><stop offset=".77" stopColor="var(--ice)" stopOpacity=".8"/><stop offset="1" stopColor="var(--water)" stopOpacity=".58"/>
      </linearGradient>
      <linearGradient id="pearl" x1=".95" y1=".05" x2=".1" y2=".89">
        <stop stopColor="var(--glint)" stopOpacity=".92"/><stop offset=".28" stopColor="var(--glint)" stopOpacity=".04"/><stop offset=".62" stopColor="var(--glint)" stopOpacity=".48"/><stop offset="1" stopColor="var(--glint)" stopOpacity="0"/>
      </linearGradient>
      <linearGradient id="ripple" x1="0" y1=".75" x2=".95" y2=".28">
        <stop stopColor="var(--glint)" stopOpacity=".78"/><stop offset=".38" stopColor="var(--glint)" stopOpacity=".18"/><stop offset="1" stopColor="var(--glint)" stopOpacity=".58"/>
      </linearGradient>
    </defs>
    <path fill="url(#lagoon)" d="M0 0H480V920H0Z"/>
    <path fill="url(#sunspot)" d="M0 0H480V920H0Z"/>
    <path fill="url(#shore)" opacity=".58" d="M-40-54C-31 130 215 151 214 304S-103 568-82 717L-93 4Z"/>
    <path fill="url(#pearl)" opacity=".9" d="M-50 36C10 179 260 166 232 352C217 448 52 581-50 615C52 461 373 281-50 153Z"/>
    <path fill="url(#shore)" d="M588 192C376 300 489 436 179 573C25 641-8 684-30 798V970H577Z"/>
    <path fill="url(#pearl)" d="M488 270C388 449 286 533 144 588S-7 726-60 880C-21 705 14 659 170 612C371 550 468 402 488 270Z"/>
    <path fill="url(#tide)" d="M-42 472C112 509 73 692 330 723S490 850 575 951H-40Z"/>
    <path fill="url(#tide)" d="M584 500C444 692 109 655-100 858V975H550Z"/>
    <path fill="url(#ripple)" d="M520 597C393 800 37 655-44 908C54 701 393 856 520 597Z"/>
    <path fill="url(#pearl)" d="M501 687C363 902 111 701-34 989H544Z"/>
   </svg>
 </div>
});

// Press or slide along the tab bar. Only a release on the bar changes sections.
export function GlassDock({items,value,onSet,finish}){
 const ref=useRef(null),drag=useRef(null),blockUntil=useRef(0);
 const [preview,show]=useState(-1);
 const sel=Math.max(0,items.findIndex(it=>it[0]===value));
 const glass=finish!=='plain';
 function down(e){
   if(!glass||!e.isPrimary||e.button!==0)return;
   const dock=ref.current;
   const nodes=dock.querySelectorAll('button');
   const a=nodes[0].getBoundingClientRect(),b=nodes[1].getBoundingClientRect();
   const target=e.target.closest('button');
   if(!target)return;
   blockUntil.current=0;
   drag.current={x:e.clientX,y:e.clientY,id:e.pointerId,from:a.left+a.width/2,step:b.left-a.left,held:false,index:sel};
   target.setPointerCapture?.(e.pointerId);
 }
 function move(e){
   const d=drag.current;if(!d||e.pointerId!==d.id)return;
   if(!d.held&&Math.abs(e.clientX-d.x)<7)return;
   const dx=Math.min(items.length-1,Math.max(0,(e.clientX-d.from)/d.step));
   d.held=true;d.index=Math.round(dx);
   ref.current.style.setProperty('--slide',dx.toFixed(3));
   show(d.index);
 }
 function end(e,cancel=false){
   const d=drag.current;if(!d||e.pointerId!==d.id)return;
   if(d.held){
     blockUntil.current=Date.now()+380;
     const rect=ref.current.getBoundingClientRect();
     if(!cancel&&e.clientY>=rect.top-15&&e.clientY<rect.bottom+15&&e.clientX>=rect.left-12&&e.clientX<rect.right+12&&sel!==d.index)onSet(items[d.index][0]);
   }
   ref.current.style.removeProperty('--slide');show(-1);drag.current=null;
 }
 return <nav ref={ref} className={'navitems'+(preview>=0?' dragging':'')} style={{'--pos':sel}}
    onPointerDown={down} onPointerMove={move} onPointerUp={e=>end(e)} onPointerCancel={e=>end(e,true)} onLostPointerCapture={e=>end(e,true)} aria-label="主导航">
    {items.map(([k,n,Icon],i)=>{
      const active=i===(preview>=0?preview:sel);
      return <button key={k} className={active?'active':''} aria-current={k===value?'page':undefined} onClick={e=>{if(e.detail&&Date.now()<blockUntil.current)return;onSet(k)}}><Icon size={20} strokeWidth={active?2.35:1.9}/><span>{n}</span></button>
    })}
 </nav>
}
